// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 boomrbenz
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HTML_PATH = path.join(__dirname, '..', 'guitar_neck.html');

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      if (req.url === '/' || req.url === '/guitar_neck.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(HTML_PATH).pipe(res);
      } else if (req.url === '/manual.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(path.join(__dirname, '..', 'manual.html')).pipe(res);
      } else if (req.url === '/favicon.ico') {
        res.writeHead(204);
        res.end();
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/guitar_neck.html` });
    });
  });
}

async function launchBrowser() {
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch {}
  }
  throw new Error('Could not launch Chrome or Edge via playwright-core.');
}

async function assertInvariants(page, contextLabel = '') {
  const report = await page.evaluate(() => {
    const errors = [];
    const svg = document.getElementById('neck');
    if (!svg) return ['Missing #neck SVG'];

    const root = parseInt(document.getElementById('root').value);
    const type = document.getElementById('type').value;
    const tuningKey = document.getElementById('tuning').value;
    const pattern = PATTERNS[type];
    const { pitches: openNotes } = getCurrentTuning();

    // 1. Check 15 fret numbers & 8 preset buttons
    const texts = Array.from(svg.querySelectorAll('text'));
    const fretNums = texts
      .filter(t => t.getAttribute('font-size') === '10')
      .map(t => t.textContent);
    if (fretNums.join(',') !== '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15') {
      errors.push(`Unexpected fret numbers: ${fretNums.join(',')}`);
    }

    // Seven slot buttons plus one editor (the selected slot) holding Root and Type
    const presetBtns = document.querySelectorAll('#preset-bar .preset-btn');
    const editors = document.querySelectorAll('#preset-bar .preset-edit');
    if (presetBtns.length !== 7 || editors.length !== 1) {
      errors.push(`Expected 7 slot buttons + 1 editor, got ${presetBtns.length} + ${editors.length}`);
    } else {
      const ed = editors[0];
      const slotChildren = Array.from(document.getElementById('preset-bar').children);
      if (slotChildren.indexOf(ed) !== activePreset) errors.push(`Editor at position ${slotChildren.indexOf(ed)}, activePreset=${activePreset}`);
      if (!ed.contains(document.getElementById('root')) || !ed.contains(document.getElementById('type'))) {
        errors.push('Root/Type menus are not inside the selected slot');
      }
      if (ed.querySelector('.preset-key').textContent !== String(activePreset + 1)) errors.push('Editor key badge mismatch');
    }
    const sel = presets[activePreset];
    if (!sel || sel.root !== root || sel.type !== type || sel.minFret !== minFret || sel.maxFret !== maxFret) {
      errors.push(`Selected slot ${JSON.stringify(sel)} does not match view ${root}/${type}/${minFret}-${maxFret}`);
    }
    const storedPresets = localStorage.getItem('guitar_neck_presets_v1');
    if (storedPresets !== null && JSON.stringify(JSON.parse(storedPresets)) !== JSON.stringify(presets)) {
      errors.push('Stored presets differ from in-memory presets');
    }

    // 2. Region UI consistency
    const regionLabel = document.getElementById('region-label').textContent;
    const resetDisabled = document.getElementById('reset-region').disabled;
    const expectedDisabled = (minFret === 0 && maxFret === 15);
    if (resetDisabled !== expectedDisabled) {
      errors.push(`reset-region disabled=${resetDisabled}, expected ${expectedDisabled}`);
    }
    if (minFret === 0 && maxFret === 15 && regionLabel !== 'All (0–15)') {
      errors.push(`Bad regionLabel ${regionLabel}`);
    }

    // 3. Capo button & Custom tuning Edit button consistency
    const capoBtn = document.getElementById('toggle-capo');
    const anyCapo = capos.some(c => c > 0);
    const allSameCapo = capos.every(c => c === capos[0]);
    const expectedCapoText = !anyCapo ? 'Capo' : (allSameCapo ? `Capo ${capos[0]}` : 'Capo Custom');
    if (capoBtn.textContent !== expectedCapoText) {
      errors.push(`Capo button text="${capoBtn.textContent}", expected "${expectedCapoText}"`);
    }
    if (capoBtn.classList.contains('active') !== anyCapo) {
      errors.push(`Capo active mismatch`);
    }

    const editCustomHidden = document.getElementById('edit-custom-tuning').hidden;
    if (editCustomHidden !== (tuningKey !== CUSTOM_TUNING_OPTION)) {
      errors.push(`edit-custom-tuning hidden=${editCustomHidden} for tuning=${tuningKey}`);
    }

    // 4. Verify every note dot (r=12.5) position, color, and label
    const scaleNotes = new Set(pattern.map(i => ((root + i) % 12 + 12) % 12));
    const thirdInt = pattern.find(i => i === 3 || i === 4) ?? null;
    const thirdPitch = thirdInt !== null ? ((root + thirdInt) % 12 + 12) % 12 : null;
    const fifthInt = pattern.find(i => i === 7) ?? null;
    const fifthPitch = fifthInt !== null ? ((root + fifthInt) % 12 + 12) % 12 : null;
    const sevInt = pattern.find(i => i === 10 || i === 11) ?? null;
    const sevPitch = sevInt !== null ? ((root + sevInt) % 12 + 12) % 12 : null;

    const leftPad = 48, topPad = 30, fretW = 50, stringH = 30;
    const dots = Array.from(svg.querySelectorAll('circle[r="12.5"]'));
    const seenCoords = new Set();

    for (const dot of dots) {
      const cx = parseFloat(dot.getAttribute('cx'));
      const cy = parseFloat(dot.getAttribute('cy'));
      const s = Math.round((cy - topPad) / stringH);
      if (s < 0 || s > 5 || Math.abs(cy - (topPad + stringH * s)) > 0.1) {
        errors.push(`Dot at invalid cy=${cy}`);
        continue;
      }
      const strIdx = 5 - s;
      const cFret = capos[strIdx];
      if (mutedStrings[strIdx]) {
        errors.push(`Dot drawn on muted string ${strIdx}`);
        continue;
      }
      let fret;
      if (Math.abs(cx - (leftPad - 32)) < 0.5) {
        fret = 0;
      } else {
        fret = Math.round((cx - leftPad + fretW / 2) / fretW);
        if (Math.abs(cx - (leftPad + fretW * fret - fretW / 2)) > 0.5) {
          errors.push(`Dot at invalid cx=${cx}`);
          continue;
        }
      }

      const key = `${strIdx}:${fret}`;
      if (seenCoords.has(key)) errors.push(`Duplicate dot at ${key}`);
      seenCoords.add(key);

      if (fret === 0 && cFret > 0) {
        errors.push(`Nut open dot drawn despite capo=${cFret} on string ${strIdx}`);
      }
      if (fret > 0 && fret < cFret) {
        errors.push(`Dot drawn behind capo at fret=${fret} < capo=${cFret}`);
      }
      const isOpenRole = (cFret === 0 && fret === 0) || (cFret > 0 && fret === cFret);
      if (!isOpenRole && (fret < minFret || fret > maxFret)) {
        errors.push(`Fretted dot outside region [${minFret},${maxFret}] at fret=${fret}`);
      }

      const pitch = ((openNotes[strIdx] + fret) % 12 + 12) % 12;
      if (!scaleNotes.has(pitch)) {
        errors.push(`Out-of-scale dot pitch=${pitch} at ${key}`);
      }

      const fill = dot.getAttribute('fill');
      const isRoot = pitch === root;
      const isThird = !isRoot && thirdPitch !== null && pitch === thirdPitch;
      const isFifth = !isRoot && !isThird && fifthPitch !== null && pitch === fifthPitch;
      const isSev = !isRoot && !isThird && (!isOpenRole || !isFifth) && sevPitch !== null && pitch === sevPitch;

      let expectedFill;
      if (isRoot) expectedFill = '#005AB5';
      else if (isThird) expectedFill = '#DC3220';
      else if (isSev) expectedFill = '#F0C808';
      else if (isOpenRole && !isFifth) expectedFill = '#444441';
      else expectedFill = '#1AA7A1';

      if (fill !== expectedFill) {
        errors.push(`Dot at ${key} fill=${fill}, expected=${expectedFill}`);
      }
    }

    // 5. Verify all open/capo-open strings in scale ARE rendered
    for (let strIdx = 0; strIdx < 6; strIdx++) {
      if (mutedStrings[strIdx]) continue;
      const cFret = capos[strIdx];
      const pitch = ((openNotes[strIdx] + cFret) % 12 + 12) % 12;
      if (scaleNotes.has(pitch) && !seenCoords.has(`${strIdx}:${cFret}`)) {
        errors.push(`Missing open/capo-open dot at string=${strIdx}, fret=${cFret}`);
      }
    }

    // 6. Verify capo bars count matches contiguous capoed string groups
    const capoBars = svg.querySelectorAll('rect[width="5"]');
    let expectedBars = 0;
    for (let s = 0; s < 6; ) {
      const cFret = capos[5 - s];
      if (cFret <= 0) { s++; continue; }
      expectedBars++;
      while (s < 6 && capos[5 - s] === cFret) s++;
    }
    if (capoBars.length !== expectedBars) {
      errors.push(`Capo bars=${capoBars.length}, expected=${expectedBars}`);
    }

    // 7. Verify dot label visibility matches toggles
    const dotLabels = texts.filter(t => t.getAttribute('dominant-baseline') === 'central');
    if (!showNames && !showDegrees && dotLabels.length !== 0) {
      errors.push(`Expected 0 dot labels when both toggles off, got ${dotLabels.length}`);
    }
    if ((showNames || showDegrees) && dotLabels.length !== dots.length) {
      errors.push(`Dot labels (${dotLabels.length}) !== dots (${dots.length})`);
    }

    // 8. Muted strings: one × per muted string, 6 click targets, Strings button + toggles in sync
    const mutedCount = mutedStrings.filter(Boolean).length;
    const xMarks = svg.querySelectorAll('text.muted-x').length;
    if (xMarks !== mutedCount) errors.push(`Muted × marks=${xMarks}, expected=${mutedCount}`);
    const hits = svg.querySelectorAll('rect.string-hit').length;
    if (hits !== 6) errors.push(`String click targets=${hits}, expected 6`);
    const strBtn = document.getElementById('toggle-strings');
    const expectedStrText = mutedCount ? `Strings ${6 - mutedCount}/6` : 'Strings';
    if (strBtn.textContent !== expectedStrText) {
      errors.push(`Strings button text="${strBtn.textContent}", expected "${expectedStrText}"`);
    }
    if (strBtn.classList.contains('active') !== mutedCount > 0) errors.push('Strings active mismatch');
    const toggles = Array.from(document.querySelectorAll('#string-toggles .string-toggle'));
    if (toggles.length !== 6 || toggles.some((b, i) => b.classList.contains('active') === mutedStrings[i])) {
      errors.push(`String toggle buttons out of sync with mutedStrings=${mutedStrings}`);
    }

    return errors;
  });

  assert.deepEqual(report, [], `Invariant failure (${contextLabel}): ${report.join('; ')}`);
}

function makePrng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

async function runTests() {
  const { server, url } = await startStaticServer();
  const browser = await launchBrowser();
  const runtimeErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    page.on('pageerror', err => runtimeErrors.push(`pageerror: ${err.message}`));
    page.on('console', msg => {
      if (msg.type() === 'error') runtimeErrors.push(`console.error: ${msg.text()}`);
    });

    await page.goto(url);
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    // Suite 1: Defaults & Title
    assert.equal(await page.title(), 'Guitar Neck Visualization');
    assert.equal(await page.locator('h1').textContent(), 'Guitar Neck Visualization');
    await assertInvariants(page, 'initial default');

    // Help button opens manual.html in a new tab
    const [helpPage] = await Promise.all([context.waitForEvent('page'), page.click('#help-link')]);
    await helpPage.waitForLoadState();
    assert.match(helpPage.url(), /\/manual\.html$/);
    assert.equal(await helpPage.title(), 'Guitar Neck Visualization — Manual');
    await helpPage.close();

    // Toggle Degrees / Note names (4 combinations)
    for (const [deg, nam] of [[true, false], [false, true], [false, false], [true, true]]) {
      const degActive = await page.locator('#toggle-degrees').evaluate(e => e.classList.contains('active'));
      if (degActive !== deg) await page.click('#toggle-degrees');
      const namActive = await page.locator('#toggle-names').evaluate(e => e.classList.contains('active'));
      if (namActive !== nam) await page.click('#toggle-names');
      await assertInvariants(page, `toggles deg=${deg} nam=${nam}`);
    }

    // Suite 2: Combinatorial Matrix
    const testTunings = ['Standard (EADGBe)', 'Drop D (DADGBe)', 'DADGAD', 'Custom…'];
    const testCapos = [
      [0, 0, 0, 0, 0, 0],
      [2, 2, 2, 2, 2, 2],
      [0, 2, 2, 2, 0, 0],
      [3, 0, 2, 0, 3, 0],
    ];
    const testRegions = [[0, 15], [5, 8], [15, 15], [0, 0]];
    const testPatterns = [
      'Pentatonic minor', 'Major scale', 'Lydian mode',
      'Power chord', 'Sus4 chord', 'Dominant 7th', 'Diminished 7th', 'Major 9th'
    ];

    for (const tuning of testTunings) {
      await page.selectOption('#tuning', tuning);
      if (tuning === 'Custom…') {
        await page.evaluate(() => {
          customTuning = [2, 9, 2, 6, 9, 2]; // Open D
          updateCustomTuningUI();
          updateCapoUI();
          draw();
        });
      }
      for (const capoArr of testCapos) {
        await page.evaluate((arr) => {
          capos = [...arr];
          updateCapoUI();
          draw();
        }, capoArr);
        for (const [minF, maxF] of testRegions) {
          await page.evaluate(([a, b]) => {
            minFret = a; maxFret = b;
            updateRegionUI();
            saveActiveSlot();
            draw();
          }, [minF, maxF]);
          for (const pat of testPatterns) {
            await page.selectOption('#type', pat);
            await assertInvariants(page, `${tuning} | capo=${capoArr} | ${minF}-${maxF} | ${pat}`);
          }
        }
      }
    }

    // Suite 3: Slot editing (click a slot, edit in place, auto-save) & localStorage persistence
    await page.selectOption('#tuning', 'Standard (EADGBe)');
    await page.evaluate(() => {
      capos = [0, 2, 2, 2, 0, 0];
      saveCaposToStorage();
      updateCapoUI();
      draw();
    });
    const before = await page.evaluate(() => presets.map(p => ({ ...p })));
    await page.locator('#preset-bar > *').nth(5).click(); // Slot 6 button
    assert.equal(await page.evaluate(() => activePreset), 5);
    await assertInvariants(page, 'select slot 6');
    await page.selectOption('#root', '2'); // D
    await assertInvariants(page, 'slot 6 root D');
    await page.selectOption('#type', 'Lydian mode');
    await assertInvariants(page, 'slot 6 Lydian');
    await page.locator('#fret-min').fill('4');
    await page.locator('#fret-max').fill('9');
    await assertInvariants(page, 'slot 6 frets 4-9');
    const after = await page.evaluate(() => presets.map(p => ({ ...p })));
    assert.deepEqual(after[5], { root: 2, type: 'Lydian mode', minFret: 4, maxFret: 9 });
    after.forEach((p, i) => { if (i !== 5) assert.deepEqual(p, before[i], `slot ${i + 1} changed`); });
    assert.equal(await page.locator('#region-label').textContent(), 'Frets 4–9');
    await page.click('#reset-region');
    await assertInvariants(page, 'slot 6 reset region');
    assert.equal(await page.evaluate(() => presets[5].maxFret), 15);
    await page.locator('#fret-min').fill('4');
    await page.locator('#fret-max').fill('9');

    await page.keyboard.press('1');
    await assertInvariants(page, 'keyboard 1');
    await page.keyboard.press('8');
    await assertInvariants(page, 'keyboard 8');
    await page.keyboard.press('6');
    await assertInvariants(page, 'keyboard 6');

    await page.reload();
    assert.equal(await page.evaluate(() => activePreset), 5, 'selected slot persists across reload');
    assert.equal(await page.locator('#root').inputValue(), '2');
    assert.equal(await page.locator('#type').inputValue(), 'Lydian mode');
    assert.equal(await page.locator('#region-label').textContent(), 'Frets 4–9');
    assert.equal(await page.locator('#toggle-capo').textContent(), 'Capo Custom');
    await assertInvariants(page, 'after reload persistence');

    // Suite 3b: Muted strings (panel, quick buttons, label click, persistence, config round-trip)
    await page.click('#toggle-strings');
    assert.equal(await page.locator('#strings-panel').isHidden(), false);
    await page.click('#strings-bass');
    assert.deepEqual(await page.evaluate(() => mutedStrings), [false, false, false, false, true, true]);
    await assertInvariants(page, 'bass (low 4)');
    await page.click('#strings-five');
    assert.deepEqual(await page.evaluate(() => mutedStrings), [true, false, false, false, false, false]);
    await assertInvariants(page, '5-string');
    await page.locator('#string-toggles .string-toggle').nth(3).click(); // mute G
    assert.deepEqual(await page.evaluate(() => mutedStrings), [true, false, false, true, false, false]);
    await assertInvariants(page, 'panel toggle G');
    await page.locator('svg#neck rect.string-hit[data-string="0"]').click(); // unmute low E via label
    assert.deepEqual(await page.evaluate(() => mutedStrings), [false, false, false, true, false, false]);
    await assertInvariants(page, 'label click low E');
    // Muted strings across the matrix of capos and patterns
    for (const capoArr of [[0, 0, 0, 0, 0, 0], [2, 2, 2, 2, 2, 2], [3, 0, 2, 0, 3, 0]]) {
      for (const muted of [[true, true, true, true, true, true], [false, true, false, true, false, true]]) {
        await page.evaluate(([c, m]) => { capos = [...c]; updateCapoUI(); setMutedStrings([...m]); }, [capoArr, muted]);
        for (const pat of ['Pentatonic minor', 'Major 9th']) {
          await page.selectOption('#type', pat);
          await assertInvariants(page, `muted=${muted} capo=${capoArr} ${pat}`);
        }
      }
    }
    await page.evaluate(() => setMutedStrings([false, false, false, false, true, true]));
    assert.equal((await page.evaluate(() => buildConfig())).mutedStrings.join(), 'false,false,false,false,true,true');
    await page.reload();
    assert.deepEqual(await page.evaluate(() => mutedStrings), [false, false, false, false, true, true]);
    assert.equal(await page.locator('#toggle-strings').textContent(), 'Strings 4/6');
    await assertInvariants(page, 'muted after reload');
    await page.locator('#toggle-strings').click();
    await page.click('#strings-all');
    assert.deepEqual(await page.evaluate(() => mutedStrings), [false, false, false, false, false, false]);
    await page.click('#strings-done');
    assert.equal(await page.locator('#strings-panel').isHidden(), true);
    await page.evaluate(() => setMutedStrings([true, false, false, false, false, false])); // legacy load must reset this

    // Suite 4: Legacy 4-slot config load + Reload last
    const legacyConfig = {
      version: 1,
      tuning: 'Drop D (DADGBe)',
      root: 7,
      type: 'Mixolydian mode',
      minFret: 3,
      maxFret: 10,
      showDegrees: true,
      showNames: true,
      activePreset: 1,
      presets: [
        { root: 7, type: 'Major scale', minFret: 0, maxFret: 15 },
        { root: 7, type: 'Mixolydian mode', minFret: 3, maxFret: 10 },
        { root: 0, type: 'Major 7th', minFret: 0, maxFret: 12 },
        { root: 2, type: 'Minor 7th', minFret: 5, maxFret: 9 },
      ],
    };
    const tmpCfgPath = path.join(__dirname, '.tmp_legacy_test_config.json');
    fs.writeFileSync(tmpCfgPath, JSON.stringify(legacyConfig, null, 2));
    try {
      await page.setInputFiles('#config-file', tmpCfgPath);
      await page.waitForFunction(() => document.getElementById('config-name').textContent === '.tmp_legacy_test_config');
      assert.equal(await page.locator('#tuning').inputValue(), 'Drop D (DADGBe)');
      assert.equal(await page.locator('#toggle-capo').textContent(), 'Capo');
      assert.deepEqual(await page.evaluate(() => mutedStrings), [false, false, false, false, false, false]);
      assert.equal(await page.locator('#reload-config').evaluate(b => b.disabled), false);
      await assertInvariants(page, 'after legacy 4-slot config load');

      assert.equal(await page.evaluate(() => activePreset), 1);

      // Mutate state and click Reload last
      await page.selectOption('#root', '0');
      await page.selectOption('#type', 'Whole tone scale');
      await page.click('#reload-config');
      await page.waitForFunction(() => document.getElementById('root').value === '7');
      assert.equal(await page.locator('#root').inputValue(), '7');
      assert.equal(await page.locator('#type').inputValue(), 'Mixolydian mode');
      await assertInvariants(page, 'after reload-config');
    } finally {
      if (fs.existsSync(tmpCfgPath)) fs.unlinkSync(tmpCfgPath);
    }

    // Suite 4b: Config saved with no slot selected (older versions allowed this)
    for (const [label, view, expectSlot] of [
      ['matching view', { root: 0, type: 'Major 7th', minFret: 0, maxFret: 12 }, 2],
      ['unmatched view', { root: 4, type: 'Phrygian mode', minFret: 1, maxFret: 5 }, 0],
    ]) {
      await page.evaluate((cfg) => applyConfig(cfg), {
        version: 1, tuning: 'Standard (EADGBe)', ...view, activePreset: null,
        presets: [
          { root: 7, type: 'Major scale', minFret: 0, maxFret: 15 },
          { root: 7, type: 'Mixolydian mode', minFret: 3, maxFret: 10 },
          { root: 0, type: 'Major 7th', minFret: 0, maxFret: 12 },
        ],
      });
      assert.equal(await page.evaluate(() => activePreset), expectSlot, label);
      const slotNow = await page.evaluate((i) => presets[i], expectSlot);
      if (label === 'matching view') assert.deepEqual(slotNow, view, label);
      else assert.deepEqual(slotNow, { root: 7, type: 'Major scale', minFret: 0, maxFret: 15 }, `${label}: slot 1 left unchanged`);
      await assertInvariants(page, `no-slot config: ${label}`);
    }

    // Suite 4c: Examples menu (configs built into the page)
    const embedded = await page.evaluate(() => EXAMPLE_CONFIGS);
    assert.equal(embedded.length, 7, 'seven built-in examples');
    for (const ex of embedded) {
      const onDisk = JSON.parse(fs.readFileSync(path.join(__dirname, '..', ex.file), 'utf8'));
      assert.deepEqual(ex.config, onDisk, `${ex.file} built into the page is out of date: run node tools/embed-examples.mjs`);
    }
    assert.deepEqual(
      await page.locator('#examples option').allTextContents(),
      ['Examples…', ...embedded.map(ex => ex.label)]
    );
    // Cancel leaves everything as it was
    const presetsBefore = await page.evaluate(() => JSON.stringify(presets));
    page.once('dialog', d => d.dismiss());
    await page.selectOption('#examples', '0');
    assert.equal(await page.evaluate(() => JSON.stringify(presets)), presetsBefore);
    assert.equal(await page.locator('#examples').inputValue(), '');
    for (let i = 0; i < embedded.length; i++) {
      const ex = embedded[i];
      page.once('dialog', d => d.accept());
      await page.selectOption('#examples', String(i));
      const name = ex.file.replace(/\.json$/, '');
      await page.waitForFunction((n) => document.getElementById('config-name').textContent === n, name);
      assert.equal(await page.locator('#examples').inputValue(), '');
      assert.equal(await page.locator('#tuning').inputValue(), ex.config.tuning);
      assert.equal(await page.evaluate(() => activePreset), ex.config.activePreset);
      assert.deepEqual(await page.evaluate(() => presets), ex.config.presets);
      assert.deepEqual(await page.evaluate(() => mutedStrings), ex.config.mutedStrings || [false, false, false, false, false, false]);
      await assertInvariants(page, `example ${ex.file}`);
    }
    // Reload last returns to the last example after changes
    await page.keyboard.press('3');
    await page.selectOption('#root', '1');
    await page.click('#reload-config');
    await page.waitForFunction((p) => JSON.stringify(presets) === p, JSON.stringify(embedded[embedded.length - 1].config.presets));
    assert.equal(await page.evaluate(() => activePreset), embedded[embedded.length - 1].config.activePreset);
    await assertInvariants(page, 'reload last after example');

    // Suite 5: Seeded Random-Walk Fuzzing (150 transitions)
    const rand = makePrng(20261206);
    const allPatternKeys = Object.keys(PATTERNS_FOR_FUZZ());
    const allTuningKeys = ['Standard (EADGBe)', 'Drop D (DADGBe)', 'DADGAD', 'Custom…'];

    for (let step = 0; step < 150; step++) {
      const action = Math.floor(rand() * 11);
      if (action === 0) {
        await page.selectOption('#root', `${Math.floor(rand() * 12)}`);
      } else if (action === 1) {
        const pat = allPatternKeys[Math.floor(rand() * allPatternKeys.length)];
        await page.selectOption('#type', pat);
      } else if (action === 2) {
        const tun = allTuningKeys[Math.floor(rand() * allTuningKeys.length)];
        await page.selectOption('#tuning', tun);
      } else if (action === 3) {
        const a = Math.floor(rand() * 16);
        const b = Math.floor(rand() * 16);
        await page.evaluate(([lo, hi]) => {
          minFret = lo; maxFret = hi;
          saveActiveSlot();
          updateRegionUI();
          draw();
        }, [Math.min(a, b), Math.max(a, b)]);
      } else if (action === 4) {
        await page.click('#reset-region', { force: true });
      } else if (action === 5) {
        await page.keyboard.press(`${1 + Math.floor(rand() * 8)}`);
      } else if (action === 6) {
        const slot = Math.floor(rand() * 7);
        await page.locator('#preset-bar .preset-btn').nth(slot).click();
      } else if (action === 7) {
        await page.click('#toggle-degrees');
      } else if (action === 8) {
        await page.click('#toggle-names');
      } else if (action === 10) {
        const randMuted = Array.from({ length: 6 }, () => rand() < 0.3);
        await page.evaluate((arr) => setMutedStrings(arr), randMuted);
      } else {
        const randCapos = Array.from({ length: 6 }, () => (rand() < 0.5 ? 0 : Math.floor(rand() * 8)));
        await page.evaluate((arr) => {
          capos = arr;
          saveCaposToStorage();
          updateCapoUI();
          draw();
        }, randCapos);
      }
      await assertInvariants(page, `fuzz step ${step}`);
    }

    // Suite 6: Phone layouts (portrait and landscape)
    for (const [label, w, h] of [['portrait', 390, 844], ['landscape', 844, 390]]) {
      const phone = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
      const pp = await phone.newPage();
      pp.on('pageerror', err => runtimeErrors.push(`pageerror (${label}): ${err.message}`));
      await pp.goto(url);
      await pp.evaluate(() => { localStorage.clear(); });
      await pp.reload();
      const m = await pp.evaluate(() => {
        const sc = document.querySelector('.neck-scroll');
        return { docW: document.documentElement.scrollWidth, innerW: innerWidth,
          zoom: parseFloat(document.getElementById('neck-stage').style.zoom) || 1,
          fits: sc.scrollWidth <= sc.clientWidth + 1,
          typeW: document.getElementById('type').getBoundingClientRect().width };
      });
      assert.equal(m.docW, m.innerW, `${label}: page is wider than the screen`);
      if (label === 'landscape') assert.ok(m.fits && m.zoom < 1, `${label}: whole neck should fit, scaled (zoom ${m.zoom})`);
      else assert.equal(m.zoom, 0.8, `${label}: neck should scale to the minimum and scroll`);
      if (label === 'portrait') assert.ok(m.typeW > 120, `${label}: Type menu too narrow (${m.typeW}px)`);
      // A window at the high end of the neck is scrolled into view, with both handles visible
      await pp.evaluate(() => { minFret = 11; maxFret = 14; saveActiveSlot(); applyPreset(activePreset); });
      const vis = await pp.evaluate(() => {
        const sc = document.querySelector('.neck-scroll').getBoundingClientRect();
        const st = document.getElementById('neck-stage');
        const z = parseFloat(st.style.zoom) || 1;
        // thumb centres: track runs from 8px to 758px of the 766px slider wrap, in stage units
        const wrap = document.querySelector('.region-slider-wrap').getBoundingClientRect();
        const thumbX = (f) => wrap.left + (8 + (f / 15) * 750) * z;
        return { left: sc.left, right: sc.right, a: thumbX(minFret), b: thumbX(maxFret) };
      });
      assert.ok(vis.a >= vis.left && vis.b <= vis.right, `${label}: fret window handles not in view ${JSON.stringify(vis)}`);
      await phone.close();
    }

    assert.deepEqual(runtimeErrors, [], `Runtime errors detected: ${runtimeErrors.join(' | ')}`);
    console.log('ALL TESTS PASSED: defaults, 512-case combinatorial matrix, slot editing + auto-save, muted strings, legacy 4-slot config + reload, no-slot configs, built-in examples, 150-step random-walk fuzzing, and phone layouts.');
  } finally {
    await browser.close();
    server.close();
  }
}

function PATTERNS_FOR_FUZZ() {
  return {
    'Major scale': 1, 'Natural minor scale': 1, 'Pentatonic minor': 1,
    'Blues scale': 1, 'Lydian mode': 1, 'Power chord': 1,
    'Sus4 chord': 1, 'Dominant 7th': 1, 'Diminished 7th': 1, 'Major 9th': 1
  };
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
