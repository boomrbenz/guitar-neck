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

async function launchBrowser(options = {}) {
  for (const channel of ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel, headless: true, ...options });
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
      .filter(t => t.classList.contains('fret-number'))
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

    // 4. Verify every note dot (r=14) position, color, and label
    const scaleNotes = new Set(pattern.map(i => ((root + i) % 12 + 12) % 12));
    const thirdInt = pattern.find(i => i === 3 || i === 4) ?? null;
    const thirdPitch = thirdInt !== null ? ((root + thirdInt) % 12 + 12) % 12 : null;
    const fifthInt = pattern.find(i => i === 7) ?? null;
    const fifthPitch = fifthInt !== null ? ((root + fifthInt) % 12 + 12) % 12 : null;
    const sevInt = pattern.find(i => i === 10 || i === 11) ?? null;
    const sevPitch = sevInt !== null ? ((root + sevInt) % 12 + 12) % 12 : null;

    const leftPad = 48, topPad = 30, fretW = 50, stringH = 30;
    const dots = Array.from(svg.querySelectorAll('circle[r="14"]'));
    const seenCoords = new Set();

    for (const dot of dots) {
      const rawCx = parseFloat(dot.getAttribute('cx'));
      const cx = leftHanded ? parseFloat(svg.getAttribute('width')) - rawCx : rawCx;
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
    await openMenu(page);
    const [helpPage] = await Promise.all([context.waitForEvent('page'), page.click('#help-link')]);
    await helpPage.waitForLoadState();
    assert.match(helpPage.url(), /\/manual\.html$/);
    assert.equal(await helpPage.title(), 'Guitar Neck Visualization — Manual');
    await helpPage.close();

    // Toggle Degrees / Note names (4 combinations)
    for (const [deg, nam] of [[true, false], [false, true], [false, false], [true, true]]) {
      await page.selectOption('#labels', deg ? (nam ? 'both' : 'degrees') : (nam ? 'names' : 'none'));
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
      await openMenu(page);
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
    assert.equal(embedded.length, 10, 'ten built-in examples');
    // The Kashmir lesson pack holds the two Kashmir examples, in order
    const kashmirPack = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'Kashmir-lessons.json'), 'utf8'));
    assert.deepEqual(kashmirPack.lessons.map(l => l.config), ['Kashmir-DADGAD.json', 'Kashmir-DADGAD-bridge.json'].map(f => embedded.find(x => x.file === f).config), 'Kashmir-lessons.json matches the Kashmir examples');
    for (const ex of embedded) {
      const onDisk = JSON.parse(fs.readFileSync(path.join(__dirname, '..', ex.file), 'utf8'));
      assert.deepEqual(ex.config, onDisk, `${ex.file} built into the page is out of date: run node tools/embed-examples.mjs`);
    }
    assert.deepEqual(
      await page.locator('#examples option').allTextContents(),
      ['Examples…', ...embedded.map(ex => ex.label)]
    );
    // Opening and closing the menu
    const menuOpen = async () => {
      const visible = await page.locator('#menu-panel').isVisible();
      assert.equal(await page.locator('#menu-button').getAttribute('aria-expanded'), String(visible));
      return visible;
    };
    assert.equal(await menuOpen(), false, 'menu starts closed');
    await page.click('#menu-button');
    assert.equal(await menuOpen(), true);
    for (const choice of ['dark', 'light', 'auto']) await page.click(`[data-theme-choice="${choice}"]`);
    assert.equal(await menuOpen(), true, 'choosing a theme leaves the menu open');
    await page.keyboard.press('Escape');
    assert.equal(await menuOpen(), false, 'Escape closes the menu');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'menu-button');
    await page.click('#menu-button');
    await page.click('h1');
    assert.equal(await menuOpen(), false, 'a click elsewhere closes the menu');
    await page.click('#menu-button');
    await page.click('#menu-button');
    assert.equal(await menuOpen(), false, 'the button closes the menu');
    // Cancel leaves everything as it was
    const presetsBefore = await page.evaluate(() => JSON.stringify(presets));
    await openMenu(page);
    await page.selectOption('#examples', '0');
    assert.match(await page.locator('#message-text').textContent(), /all 8 slots/);
    await page.keyboard.press('5'); // slot keys do nothing while a message is open
    await page.click('#message-cancel');
    await openMenu(page);
    await page.selectOption('#examples', '0');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => JSON.stringify(presets)), presetsBefore);
    assert.equal(await page.locator('#examples').inputValue(), '');
    for (let i = 0; i < embedded.length; i++) {
      const ex = embedded[i];
      await openMenu(page);
      await page.selectOption('#examples', String(i));
      await page.click('#message-ok');
      const name = ex.file.replace(/\.json$/, '');
      await page.waitForFunction((n) => document.getElementById('config-name').textContent === n, name);
      assert.equal(await page.locator('#examples').inputValue(), '');
      assert.equal(await page.locator('#tuning').inputValue(), ex.config.tuning);
      assert.equal(await page.evaluate(() => activePreset), ex.config.activePreset);
      assert.deepEqual(await page.evaluate(() => presets), ex.config.presets);
      assert.deepEqual(await page.evaluate(() => mutedStrings), ex.config.mutedStrings || [false, false, false, false, false, false]);
      await assertInvariants(page, `example ${ex.file}`);
    }
    // Embedded previews block the browser's own pop-ups: Examples must still work there
    const embed = await context.newPage();
    await embed.goto(url);
    await embed.evaluate((src) => {
      document.body.innerHTML = '<iframe sandbox="allow-scripts" style="width:900px;height:800px"></iframe>';
      document.querySelector('iframe').src = src;
    }, url);
    const frame = embed.frameLocator('iframe');
    await openMenu(frame);
    await frame.locator('#examples').selectOption('2');
    await frame.locator('#message-ok').click();
    await frame.locator('#config-name', { hasText: embedded[2].file.replace(/\.json$/, '') }).waitFor({ timeout: 5000 });
    await embed.close();
    // A file that isn't a config shows a message and changes nothing
    const slotsBefore = await page.evaluate(() => JSON.stringify(presets));
    await page.setInputFiles('#config-file', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('not json') });
    await page.locator('#message-text', { hasText: 'Could not load configuration' }).waitFor();
    assert.equal(await page.locator('#message-cancel').isHidden(), true);
    await page.click('#message-ok');
    assert.equal(await page.evaluate(() => JSON.stringify(presets)), slotsBefore);
    // Reload last returns to the last example after changes
    await page.keyboard.press('3');
    await page.selectOption('#root', '1');
    await openMenu(page);
    await page.click('#reload-config');
    await page.waitForFunction((p) => JSON.stringify(presets) === p, JSON.stringify(embedded[embedded.length - 1].config.presets));
    assert.equal(await page.evaluate(() => activePreset), embedded[embedded.length - 1].config.activePreset);
    await assertInvariants(page, 'reload last after example');

    // Suite 4d: Transpose (all slots move together; windows stay put or slide)
    const setup = () => page.evaluate(() => {
      const { tuning, customTuning: t, capos: c, mutedStrings: m, showDegrees: d, showNames: n, activePreset: a } = buildConfig();
      return JSON.stringify([tuning, t, c, m, d, n, a]);
    });
    const getSlots = () => page.evaluate(() => presets.map(p => ({ ...p })));
    const shifted = (slots, n, slide = 0) => slots.map(p => {
      const by = p.minFret === 0 && p.maxFret === 15 ? 0 : slide;
      return { ...p, root: (((p.root + n) % 12) + 12) % 12, minFret: p.minFret + by, maxFret: p.maxFret + by };
    });
    const text = (id) => page.locator(id).textContent();
    // Dots in the window as string:fret from its start (open strings count as fret 0;
    // colors are left out because open strings have their own, checked by the invariants)
    const shape = () => page.evaluate(() => [...document.querySelectorAll('#neck circle[r="14"]')]
      .map(c => ({ y: c.getAttribute('cy'), f: +c.getAttribute('cx') === 16 ? 0 : (+c.getAttribute('cx') - 23) / 50 }))
      .filter(d => d.f >= minFret && d.f <= maxFret)
      .map(d => `${d.y}:${d.f - minFret}`).sort());
    for (const file of ['C-diatonic.json', 'Keith-open-G.json']) {
      const ex = embedded.find(x => x.file === file);
      await page.evaluate((cfg) => applyConfig(cfg), ex.config);
      const slots0 = await getSlots();
      const setup0 = await setup();
      const active = ex.config.activePreset;
      const key = slots0[active].root;
      await page.click('#toggle-transpose');
      assert.equal(await page.locator('#transpose-choice').isHidden(), true, 'nothing to choose before a new key is picked');
      const shape0 = await shape();
      for (let to = 0; to < 12; to++) {
        if (to === key) continue;
        await page.selectOption('#transpose-to', String(to));
        assert.deepEqual(await getSlots(), shifted(slots0, to - key), `${file} to ${to}`);
        for (const k of [2, 7, 8, 1, active + 1]) {
          await page.keyboard.press(String(k));
          await assertInvariants(page, `${file} to ${to}, slot ${k}`);
        }
        if (await page.locator('#transpose-shapes').isEnabled()) {
          await page.click('#transpose-shapes');
          const now = await getSlots();
          const slide = now[active].minFret - slots0[active].minFret;
          assert.equal((((slide - (to - key)) % 12) + 12) % 12, 0, `${file} to ${to}: slid ${slide}`);
          assert.deepEqual(now, shifted(slots0, to - key, slide));
          assert.deepEqual(await shape(), shape0, `${file} to ${to}: same shape`);
          await assertInvariants(page, `${file} to ${to}, same shapes`);
          await page.click('#transpose-stay');
          assert.deepEqual(await getSlots(), shifted(slots0, to - key), 'back to staying put');
          await page.click('#transpose-shapes');
        }
        assert.equal(await setup(), setup0);
        await page.click('#transpose-reset');
        assert.deepEqual(await getSlots(), slots0, `${file}: Original key`);
        assert.equal(await text('#toggle-transpose'), 'Transpose');
        await page.evaluate(() => applyTranspose(0, false));
      }
      await page.click('#transpose-done');
      assert.equal(await page.locator('#transpose-panel').isHidden(), true);
    }
    // Known results: C major set, frets 4–9
    await page.evaluate((cfg) => applyConfig(cfg), diatonicConfig(embedded));
    await page.click('#toggle-transpose');
    assert.equal(await text('#transpose-from'), 'C');
    await page.selectOption('#transpose-to', '3');
    assert.equal(await text('#toggle-transpose'), 'Transpose +3');
    assert.equal(await text('#transpose-stay'), 'Stay at frets 4–9');
    assert.equal(await text('#transpose-shapes'), 'Same shapes, frets 7–12');
    await page.keyboard.press('2');
    assert.equal(await text('#transpose-from'), 'D', 'the panel follows the selected slot');
    await page.selectOption('#transpose-to', '7'); // D to G: up 5
    assert.equal((await getSlots())[0].root, 5, 'C moved to F as well');
    await page.click('#transpose-shapes');
    assert.equal(await text('#region-label'), 'Frets 9–14');
    await page.selectOption('#transpose-to', '9'); // D to A: up 7 has no room, down 5 neither
    assert.equal(await page.locator('#transpose-shapes').isDisabled(), true);
    assert.equal(await text('#region-label'), 'Frets 4–9');
    await page.selectOption('#transpose-to', '0'); // D to C: down 2, still set to same shapes
    assert.equal(await text('#region-label'), 'Frets 2–7');
    // Editing a window while slid: Original key puts it back where it belongs
    await page.locator('#fret-max').fill('5');
    await assertInvariants(page, 'window edited while slid');
    await page.click('#transpose-reset');
    assert.equal(await text('#region-label'), 'Frets 4–7');
    assert.equal((await getSlots())[0].maxFret, 9);
    // A capo the window was in front of stays behind it
    await page.selectOption('#transpose-to', '0');
    await page.evaluate(() => { capos = [3, 3, 3, 3, 3, 3]; saveCaposToStorage(); updateCapoUI(); draw(); });
    await page.selectOption('#transpose-to', '1'); // down 1: 4 to 3, just fits
    assert.equal(await page.locator('#transpose-shapes').isEnabled(), true);
    await page.selectOption('#transpose-to', '0'); // down 2 would go behind the capo; up 10 is off the neck
    assert.equal(await page.locator('#transpose-shapes').isDisabled(), true);
    // Full-neck windows don't slide; with nothing else there is nothing to choose
    await page.evaluate(() => applyConfig({ version: 1, tuning: 'Standard (EADGBe)', activePreset: 0,
      presets: DEFAULT_PRESETS }));
    await page.selectOption('#transpose-to', '0');
    assert.equal(await page.locator('#transpose-choice').isHidden(), true);
    // Open-position shapes get a note about open strings; persistence; reset on load
    await page.evaluate((cfg) => applyConfig(cfg), embedded.find(x => x.file === 'Cowboy-chords.json').config);
    await page.selectOption('#transpose-to', '10');
    assert.equal(await page.locator('#transpose-note').isHidden(), true);
    await page.click('#transpose-shapes');
    assert.equal(await text('#region-label'), 'Frets 3–6');
    assert.equal(await page.locator('#transpose-note').isHidden(), false);
    const saved = await getSlots();
    await page.reload();
    assert.deepEqual(await getSlots(), saved, 'transposed slots persist');
    await page.evaluate(() => applyTranspose(11));
    assert.equal(await text('#toggle-transpose'), 'Transpose −1');
    await page.evaluate((cfg) => applyConfig(cfg), embedded[0].config);
    assert.equal(await text('#toggle-transpose'), 'Transpose', 'loading a config resets the count');
    assert.deepEqual(await getSlots(), embedded[0].config.presets);

    // Suite 4f: Save config, without and with the browser's save window
    const sp = await context.newPage();
    sp.on('pageerror', err => runtimeErrors.push(`pageerror (save): ${err.message}`));
    let downloads = 0;
    sp.on('download', () => downloads++);
    await sp.goto(url);
    await sp.evaluate(async () => { window.showSaveFilePicker = undefined; await loadExample(EXAMPLE_CONFIGS[2]); });
    await openMenu(sp);
    await sp.click('#save-config');
    assert.equal(await sp.locator('#message-input').inputValue(), embedded[2].file.replace(/\.json$/, ''));
    await sp.click('#message-cancel');
    await sp.waitForTimeout(200);
    assert.equal(downloads, 0, 'Cancel saves nothing');
    for (const [typed, expected] of [['My song 1', 'My song 1.json'], ['a/b: c.json', 'a-b- c.json'], ['  ', 'a-b- c.json']]) {
      await openMenu(sp);
      await sp.click('#save-config');
      await sp.keyboard.press('Backspace'); // the old name is selected, ready to type over
      await sp.keyboard.type(typed);
      const [dl] = await Promise.all([sp.waitForEvent('download'), sp.keyboard.press('Enter')]);
      assert.equal(dl.suggestedFilename(), expected);
      assert.deepEqual(JSON.parse(fs.readFileSync(await dl.path(), 'utf8')), await sp.evaluate(() => buildConfig()));
      await sp.waitForFunction((n) => document.getElementById('config-name').textContent === n, expected.replace(/\.json$/, ''));
    }
    assert.equal(await sp.evaluate(() => activePreset), embedded[2].config.activePreset, 'digits in a name do not switch slots');
    await openMenu(sp);
    await sp.selectOption('#examples', '0');
    assert.equal(await sp.locator('#message-input').isHidden(), true, 'no name box when confirming an example');
    await sp.click('#message-cancel');
    await sp.evaluate(() => {
      window.showSaveFilePicker = async (o) => { window.asked = o.suggestedName; throw new DOMException('x', 'AbortError'); };
    });
    await openMenu(sp);
    await sp.click('#save-config');
    await sp.waitForFunction(() => window.asked === 'a-b- c.json');
    assert.equal(await sp.evaluate(() => document.getElementById('message').open), false, 'save window used, not the name box');
    await sp.close();

    // Suite 4e: Note spelling
    const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const pitchOf = (n) => (LETTER[n[0]] + (n[1] === '♯' ? 1 : n[1] === '♭' ? 11 : 0)) % 12;
    // One view on its own (the other slots hold C major, which has no sharps or flats)
    const alone = (root, type) => page.evaluate(([r, t]) => {
      const c = { root: 0, type: 'Major scale', minFret: 0, maxFret: 15 };
      applyConfig({ version: 1, tuning: 'Standard (EADGBe)', showDegrees: false, showNames: true, activePreset: 0,
        presets: [{ ...c, root: r, type: t }, c, c, c, c, c, c, c] });
      return [...new Set([...document.querySelectorAll('#neck text[dominant-baseline]')].map(e => e.textContent))];
    }, [root, type]);
    for (const [root, type, expected] of [
      [0, 'Major scale', 'C D E F G A B'], [2, 'Major scale', 'D E F♯ G A B C♯'],
      [4, 'Major scale', 'E F♯ G♯ A B C♯ D♯'], [5, 'Major scale', 'F G A B♭ C D E'],
      [10, 'Major scale', 'B♭ C D E♭ F G A'], [3, 'Major scale', 'E♭ F G A♭ B♭ C D'],
      [8, 'Major scale', 'A♭ B♭ C D♭ E♭ F G'], [1, 'Major scale', 'D♭ E♭ F G♭ A♭ B♭ C'],
      [6, 'Major scale', 'F♯ G♯ A♯ B C♯ D♯ E♯'], [0, 'Natural minor scale', 'C D E♭ F G A♭ B♭'],
      [1, 'Natural minor scale', 'C♯ D♯ E F♯ G♯ A B'], [9, 'Harmonic minor scale', 'A B C D E F G♯'],
      [0, 'Pentatonic minor', 'C E♭ F G B♭'], [9, 'Blues scale', 'A C D E♭ E G'],
      [5, 'Lydian mode', 'F G A B C D E'], [2, 'Mixolydian mode', 'D E F♯ G A B C'],
      [5, 'Minor triad', 'F A♭ C'], [0, 'Augmented triad', 'C E G♯'], [11, 'Dominant 7th', 'B D♯ F♯ A'],
      [0, 'Diminished 7th', 'C E♭ G♭ A'], [3, 'Dominant 7th', 'E♭ G B♭ D♭'], [0, 'Minor 9th', 'C E♭ G B♭ D'],
    ]) {
      assert.deepEqual((await alone(root, type)).sort(), expected.split(' ').sort(), `spelling of ${expected[0]} ${type}`);
    }
    // Every type on every root: right pitches, and the slot, menu and neck agree
    for (const type of await page.evaluate(() => Object.keys(PATTERNS).filter(k => PATTERNS[k]))) {
      for (let root = 0; root < 12; root++) {
        const names = await alone(root, type);
        const want = await page.evaluate(([r, t]) => [...new Set(PATTERNS[t].map(i => (r + i) % 12))], [root, type]);
        assert.deepEqual(names.map(pitchOf).sort(), want.sort(), `${root} ${type}: ${names}`);
        const shown = await page.evaluate(() => document.getElementById('root').selectedOptions[0].textContent);
        assert.ok(names.includes(shown) && pitchOf(shown) === root, `${root} ${type}: menu shows ${shown}`);
      }
    }
    // The chords of a key use its own accidentals throughout
    const diatonic = embedded.find(x => x.file === 'C-diatonic.json').config;
    const KEYS = ['C D E F G A B C', 'D♭ E♭ F G♭ A♭ B♭ C D♭', 'D E F♯ G A B C♯ D', 'E♭ F G A♭ B♭ C D E♭',
      'E F♯ G♯ A B C♯ D♯ E', 'F G A B♭ C D E F', 'G♭ A♭ B♭ B D♭ E♭ F G♭', 'G A B C D E F♯ G',
      'A♭ B♭ C D♭ E♭ F G A♭', 'A B C♯ D E F♯ G♯ A', 'B♭ C D E♭ F G A B♭', 'B C♯ D♯ E F♯ G♯ A♯ B'];
    for (let key = 0; key < 12; key++) {
      const got = await page.evaluate(([cfg, n]) => {
        applyConfig(cfg);
        applyTranspose(n);
        const names = [...document.querySelectorAll('#preset-bar .preset-text')].map(e => e.textContent.split(' ')[0]);
        return [...names, document.getElementById('root').selectedOptions[0].textContent].join(' ');
      }, [diatonic, key]);
      assert.equal(got, KEYS[key]);
    }
    await assertInvariants(page, 'after spelling checks');

    // Suite 4g: Undo and redo
    const upContext = await browser.newContext({ viewport: { width: 1100, height: 800 } });
    const up = await upContext.newPage();
    up.on('pageerror', err => runtimeErrors.push(`pageerror (undo): ${err.message}`));
    await up.goto(url);
    await up.evaluate(() => localStorage.clear());
    await up.reload();
    const state = () => up.evaluate(() => JSON.stringify([captureState().key, activePreset, document.getElementById('config-name').textContent, localStorage.getItem(PRESETS_STORAGE_KEY) ?? JSON.stringify(DEFAULT_PRESETS)]));
    const settled = () => up.waitForFunction(() => new Promise(r => setTimeout(() => r(!loadingConfig), 20)));
    const note = () => up.locator('#undo-note').textContent();
    await openMenu(up);
    assert.equal(await up.locator('#undo').isDisabled(), true);
    assert.equal(await note(), 'Nothing to undo yet');
    await up.keyboard.press('Escape');
    const trail = [];
    const step = async (label, change) => {
      const before = await state();
      await change();
      await settled();
      assert.equal(await note(), `Last change: ${label}`);
      trail.push({ label, before, after: await state() });
      await assertInvariants(up, `undo: ${label}`);
    };
    await step('slot 1 root', () => up.selectOption('#root', '3'));
    await step('slot 1 type', () => up.selectOption('#type', 'Major scale'));
    await up.keyboard.press('3');
    await settled();
    assert.equal(await note(), 'Last change: slot 1 type', 'switching slots is not a step');
    trail.at(-1).after = null; // the slot has changed since, which Undo doesn't track
    await step('slot 3 frets', async () => {
      const box = await up.locator('#fret-max').boundingBox();
      await up.mouse.move(box.x + box.width - 8, box.y + box.height / 2);
      await up.mouse.down();
      for (const x of [100, 200, 300]) await up.mouse.move(box.x + box.width - x, box.y + box.height / 2);
      await up.mouse.up();
    });
    await step('tuning', () => up.selectOption('#tuning', 'DADGAD'));
    await step('labels', () => up.selectOption('#labels', 'degrees'));
    await step('strings', async () => { await up.click('#toggle-strings'); await up.locator('.string-toggle').first().click(); });
    await step('capo', async () => { await up.click('#toggle-capo'); await up.locator('#capo-all').selectOption('2'); });
    await step('load C-diatonic', async () => {
      await openMenu(up);
      await up.selectOption('#examples', { label: embedded.find(x => x.file === 'C-diatonic.json').label });
      await up.click('#message-ok');
    });
    await step('transpose', async () => { await up.click('#toggle-transpose'); await up.selectOption('#transpose-to', '3'); });
    await step('transpose', () => up.click('#transpose-shapes'));
    await step('slot 8 type', () => up.selectOption('#type', 'Lydian mode'));
    await step('load Cowboy-chords', async () => {
      await openMenu(up);
      await up.selectOption('#examples', { label: embedded.find(x => x.file === 'Cowboy-chords.json').label });
      await up.click('#message-ok');
    });
    await openMenu(up);
    for (const how of ['buttons', 'keys']) {
      for (let i = trail.length - 1; i >= 0; i--) {
        if (how === 'buttons') await up.click('#undo'); else await up.keyboard.press('Control+z');
        await settled();
        assert.equal(await state(), trail[i].before, `${how}: undo ${trail[i].label}`);
        await assertInvariants(up, `after undoing ${trail[i].label}`);
      }
      assert.equal(await up.locator('#menu-panel').isVisible(), true, 'the menu stays open');
      assert.equal(await up.locator('#undo').isDisabled(), true);
      assert.equal(await note(), 'Nothing more to undo');
      for (let i = 0; i < trail.length; i++) {
        if (how === 'buttons') await up.click('#redo'); else await up.keyboard.press(i % 2 ? 'Control+y' : 'Control+Shift+z');
        await settled();
        if (trail[i].after) assert.equal(await state(), trail[i].after, `${how}: redo ${trail[i].label}`);
      }
      assert.equal(await up.locator('#redo').isDisabled(), true);
    }
    // Transpose still knows the original key and windows after an undo
    await up.click('#undo');
    await up.click('#undo');
    await settled();
    await up.keyboard.press('Escape');
    await up.click('#transpose-reset');
    assert.deepEqual(await up.evaluate(() => presets), embedded.find(x => x.file === 'C-diatonic.json').config.presets);
    // A new change clears Redo; a saved name survives undoing an older edit
    await settled();
    assert.equal(await up.locator('#redo').isDisabled(), true);
    await up.evaluate(() => { rememberFile(null, 'My song.json'); });
    await up.keyboard.press('Control+z');
    await settled();
    assert.equal(await up.locator('#config-name').textContent(), 'My song');
    // No more than 100 steps
    await up.evaluate(() => { for (let i = 0; i < 130; i++) { presets[0].root = i % 12; recordStep(); } });
    assert.equal(await up.evaluate(() => undoSteps.length), 100);
    await upContext.close();

    // Suite 4h: Left-handed neck
    const lhContext = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const lp = await lhContext.newPage();
    lp.on('pageerror', err => runtimeErrors.push(`pageerror (left-handed): ${err.message}`));
    await lp.goto(url);
    await lp.evaluate((cfg) => { applyConfig(cfg); capos = [2, 2, 2, 0, 0, 0]; saveCaposToStorage(); updateCapoUI();
      setMutedStrings([true, false, false, false, false, false]); draw(); recordStep(); }, diatonicConfig(embedded));
    const drawing = () => lp.evaluate(() => [...document.querySelectorAll('#neck > *')].map(e => {
      const b = e.getBBox();
      return { tag: e.tagName, text: e.textContent, mid: b.x + b.width / 2, y: b.y, width: b.width, flipped: e.hasAttribute('transform') };
    }));
    const handle = (id) => lp.evaluate((id) => { // where the slider's handle is, from its value and direction
      const r = document.getElementById(id).getBoundingClientRect(), v = document.getElementById(id).value / 15;
      return { x: r.left + 8 + (document.getElementById('neck-stage').classList.contains('left-handed') ? 1 - v : v) * (r.width - 16), y: r.top + r.height / 2 };
    }, id);
    const fretX = (f) => lp.evaluate((f) => { // the middle of a fret on screen, from its number under the neck
      const r = [...document.querySelectorAll('#neck .fret-number')].find(t => t.textContent === String(f)).getBoundingClientRect();
      return r.left + r.width / 2;
    }, f);
    const muteByName = async () => { // click the B string's name beside the nut, then click it back on
      const label = await lp.evaluate(() => {
        const r = [...document.querySelectorAll('#neck text')].find(t => t.textContent === 'B' && !t.hasAttribute('dominant-baseline')).getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
      await lp.mouse.click(label.x, label.y);
      assert.equal(await lp.evaluate(() => mutedStrings[4]), true, 'clicking a string name mutes it');
      await lp.mouse.click(label.x, label.y);
      assert.equal(await lp.evaluate(() => mutedStrings[4]), false, 'clicking it again unmutes it');
      await lp.waitForTimeout(30);
    };
    await muteByName();
    const righty = await drawing();
    const config0 = await lp.evaluate(() => JSON.stringify(buildConfig()));
    const undo0 = await lp.evaluate(() => undoSteps.length);
    await openMenu(lp);
    await lp.click('#left-handed');
    assert.equal(await lp.locator('#menu-panel').isVisible(), true);
    assert.equal(await lp.locator('#left-handed').getAttribute('aria-pressed'), 'true');
    await assertInvariants(lp, 'left-handed');
    const lefty = await drawing();
    assert.equal(lefty.length, righty.length);
    lefty.forEach((e, i) => {
      const r = righty[i];
      assert.ok(e.tag === r.tag && e.text === r.text && !e.flipped && Math.abs(e.y - r.y) < 0.01 &&
        Math.abs(e.width - r.width) < 0.01 && Math.abs(e.mid + r.mid - 856) < 1, `mirror of ${JSON.stringify(r)} is ${JSON.stringify(e)}`);
    });
    assert.equal(await lp.evaluate(() => JSON.stringify(buildConfig())), config0, 'not part of a config');
    await lp.waitForTimeout(30);
    assert.equal(await lp.evaluate(() => undoSteps.length), undo0, 'not an undo step');
    await lp.keyboard.press('Escape');
    await muteByName();
    // The handles sit over their frets, and drag and step the way they look
    for (const [id, f] of [['fret-min', 4], ['fret-max', 9]]) {
      assert.ok(Math.abs((await handle(id)).x - await fretX(f)) < 1.5, `${id} is over fret ${f}`);
    }
    let at = await handle('fret-max');
    await lp.mouse.move(at.x, at.y);
    await lp.mouse.down();
    await lp.mouse.move(await fretX(12), at.y, { steps: 5 });
    await lp.mouse.up();
    assert.equal(await lp.locator('#region-label').textContent(), 'Frets 4–12');
    at = await handle('fret-min');
    await lp.mouse.move(at.x, at.y);
    await lp.mouse.down();
    await lp.mouse.move(await fretX(2), at.y, { steps: 5 });
    await lp.mouse.up();
    assert.equal(await lp.locator('#region-label').textContent(), 'Frets 2–12');
    await lp.focus('#fret-min');
    await lp.keyboard.press('ArrowLeft');
    assert.equal(await lp.locator('#region-label').textContent(), 'Frets 3–12', 'left arrow moves the handle left');
    const fill = await lp.evaluate(() => { const r = document.getElementById('region-range').getBoundingClientRect(); return [r.left, r.right]; });
    assert.ok(Math.abs(fill[0] - await fretX(12)) < 1.5 && Math.abs(fill[1] - await fretX(3)) < 1.5, 'the bar joins the handles');
    await lp.reload();
    assert.equal(await lp.evaluate(() => leftHanded), true, 'remembered');
    await assertInvariants(lp, 'left-handed after a reload');
    await openMenu(lp);
    await lp.click('#left-handed');
    await assertInvariants(lp, 'right-handed again');
    await lhContext.close();

    // Suite 4i: Play view
    const pvContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await pvContext.addInitScript(() => { // stand in for the screen lock, which headless browsers refuse
      window.locks = 0;
      Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => {
        window.locks++;
        return { released: false, async release() { if (!this.released) { this.released = true; window.locks--; } } };
      } } });
    });
    const pv = await pvContext.newPage();
    pv.on('pageerror', err => runtimeErrors.push(`pageerror (play view): ${err.message}`));
    await pv.goto(url);
    await pv.evaluate((cfg) => { applyConfig(cfg); recordStep(); }, diatonicConfig(embedded));
    await pv.selectOption('#labels', 'names');
    const pvSetup = () => pv.evaluate(() => captureState().key);
    const pvSetup0 = await pvSetup();
    const neckWidth = () => pv.evaluate(() => document.getElementById('neck').getBoundingClientRect().width);
    const editWidth = await neckWidth();
    await pv.click('#play-button');
    const visible = await pv.evaluate(() => [...document.querySelectorAll('button, select, input, h1, footer, label')].filter(e => e.offsetParent).map(e => e.id || e.className));
    assert.deepEqual(visible, ['play-load', 'edit-button', ...Array.from({ length: 8 }, (_, i) => i === 7 ? 'preset-btn active' : 'preset-btn')]);
    assert.ok(await neckWidth() > editWidth * 1.2, 'the neck is larger on a computer');
    assert.equal(await pv.evaluate(() => window.locks), 1, 'the screen stays on');
    await pv.locator('#preset-bar .preset-btn').nth(1).click();
    assert.deepEqual(await pv.evaluate(() => [activePreset, document.querySelector('.preset-btn.active .preset-text').innerText.replace(/\s+/g, ' ')]), [1, 'D Minor triad']);
    await pv.keyboard.press('5');
    assert.equal(await pv.evaluate(() => activePreset), 4);
    assert.ok((await pv.evaluate(() => [...document.querySelectorAll('#neck circle[r="14"]')].length)) > 0);
    const eName = await pv.evaluate(() => { const r = [...document.querySelectorAll('#neck text')].find(t => t.textContent === 'E').getBoundingClientRect(); return [r.left + 3, r.top + 6]; });
    await pv.mouse.click(...eName);
    await pv.keyboard.press('Control+z');
    assert.equal(await pvSetup(), pvSetup0, 'nothing changes the setup');
    // Load in Play view: every example and a file, each undone
    const pvSeen = () => pv.evaluate(() => JSON.stringify([captureState().key, activePreset, document.getElementById('play-status').textContent]));
    const pvReady = () => pv.waitForFunction(() => new Promise(r => setTimeout(() => r(!loadingConfig), 20)));
    const pvSeen0 = await pvSeen();
    await pv.click('#play-load');
    await pv.keyboard.press('Escape');
    assert.equal(await pv.locator('#play-load-panel').isHidden(), true, 'Escape closes the list');
    await pv.click('#play-load');
    await pv.mouse.click(300, 700);
    assert.equal(await pv.locator('#play-load-panel').isHidden(), true, 'a click elsewhere closes the list');
    for (const ex of embedded) {
      await pv.click('#play-load');
      await pv.locator('#play-load-panel button', { hasText: ex.label }).click();
      await pvReady();
      assert.deepEqual(await pv.evaluate(() => presets), ex.config.presets, ex.label);
      assert.ok((await pv.locator('#play-status').textContent()).startsWith(ex.file.replace(/\.json$/, '')));
      assert.equal(await pv.locator('.preset-btn').count(), 8, 'still in Play view');
      if (await pv.locator('#play-undo').isVisible()) await pv.click('#play-undo');
      await pvReady();
      assert.equal(await pvSeen(), pvSeen0, `${ex.label}: Undo load`);
      assert.equal(await pv.locator('#play-undo').isHidden(), true);
    }
    const lesson = JSON.stringify(embedded.find(x => x.file === 'Keith-open-G.json').config);
    for (const how of ['window', 'fallback']) {
      await pv.evaluate(([how, text]) => {
        window.showOpenFilePicker = how === 'window' ? async () => [{ getFile: async () => new File([text], 'Lesson 4.json') }] : undefined;
      }, [how, lesson]);
      await pv.click('#play-load');
      if (how === 'window') {
        // (a stand-in for a file handle can't be stored, which the app ignores)
        await pv.click('#play-load-file');
      } else {
        const [chooser] = await Promise.all([pv.waitForEvent('filechooser'), pv.click('#play-load-file')]);
        await chooser.setFiles({ name: 'Lesson 4.json', mimeType: 'application/json', buffer: Buffer.from(lesson) });
      }
      await pv.waitForFunction(() => document.getElementById('play-status').textContent === 'Lesson 4 · Open G (DGDGBd) · 1 string off');
      await pv.click('#play-undo');
      await pvReady();
      assert.equal(await pvSeen(), pvSeen0, `Undo load of a file (${how})`);
    }
    await pv.click('#play-load');
    const [badChooser] = await Promise.all([pv.waitForEvent('filechooser'), pv.click('#play-load-file')]);
    await badChooser.setFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('oops') });
    await pv.locator('#message-text', { hasText: 'Could not load configuration' }).waitFor();
    await pv.click('#message-ok');
    await pvReady();
    assert.equal(await pvSeen(), pvSeen0, 'a bad file changes nothing');
    assert.equal(await pv.locator('#play-undo').isHidden(), true);
    await pv.reload();
    assert.equal(await pv.evaluate(() => document.documentElement.classList.contains('play')), true, 'remembered');
    assert.equal(await pv.evaluate(() => window.locks), 1);
    await pv.click('#edit-button');
    assert.equal(await pv.locator('#tuning').isVisible(), true);
    assert.equal(await pv.evaluate(() => window.locks), 0, 'the screen may go dark again');
    assert.equal(await neckWidth(), editWidth);
    await assertInvariants(pv, 'after Play view');
    await pv.reload();
    assert.equal(await pv.locator('#play-button').isVisible(), true);
    // Hidden settings that change the neck are mentioned
    for (const [change, expected] of [
      [{}, ''], [{ capos: [2, 2, 2, 2, 2, 2] }, 'Capo 2'], [{ capos: [0, 2, 2, 2, 0, 0] }, 'Partial capo'],
      [{ capos: [0, 3, 3, 3, 3, 3], mutedStrings: [true, false, false, false, false, false] }, 'Capo 3 · 1 string off'],
      [{ tuning: 'DADGAD', mutedStrings: [true, true, false, false, false, false] }, 'DADGAD · 2 strings off'],
      [{ tuning: 'Custom…', customTuning: [2, 9, 2, 7, 11, 4] }, 'Tuning D A D G B e'],
    ]) {
      await pv.evaluate(([cfg, c]) => applyConfig({ ...cfg, ...c }), [diatonicConfig(embedded), change]);
      await pv.click('#play-button');
      assert.equal(await pv.locator('#play-status').textContent(), expected);
      await pv.click('#edit-button');
    }
    await pvContext.close();
    // On phones held sideways everything fits, with no scrolling either way
    for (const [w, h] of [[844, 390], [740, 360], [667, 375]]) {
      const c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
      const p = await c.newPage();
      await p.goto(url);
      await p.evaluate((cfg) => applyConfig(cfg), diatonicConfig(embedded));
      await p.click('#play-button');
      const m = await p.evaluate(() => {
        const sc = document.querySelector('.neck-scroll'), n = document.getElementById('neck').getBoundingClientRect();
        return { side: sc.scrollWidth - sc.clientWidth, pageW: document.documentElement.scrollWidth, bottom: n.bottom,
          rows: new Set([...document.querySelectorAll('.preset-btn')].map(b => b.offsetTop)).size,
          cut: [...document.querySelectorAll('.preset-btn')].filter(b => b.scrollWidth > b.clientWidth + 1).length };
      });
      assert.ok(m.side <= 1 && m.pageW === w && m.bottom <= h && m.rows === 1 && m.cut === 0, `Play view at ${w}x${h}: ${JSON.stringify(m)}`);
      await checkReadable(p, `Play view at ${w}x${h}`);
      await p.click('#play-load');
      await checkReadable(p, `Load list at ${w}x${h}`);
      const list = await p.locator('#play-load-panel').boundingBox();
      assert.ok(list.x >= 0 && list.x + list.width <= w && list.y + list.height <= h, `Load list at ${w}x${h}: ${JSON.stringify(list)}`);
      await p.locator('#play-load-panel button').last().click(); // reached by scrolling the list
      await p.locator('#play-undo').waitFor();
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), w);
      await c.close();
    }

    // Suite 4j: A lesson from a teacher: load it, choose Play view, and it's all there next time
    for (const ex of embedded) {
      const lc = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
      const st = await lc.newPage();
      st.on('pageerror', err => runtimeErrors.push(`pageerror (lesson ${ex.file}): ${err.message}`));
      await st.goto(url);
      await st.selectOption('#labels', 'names');
      await openMenu(st);
      await st.setInputFiles('#config-file', { name: 'Lesson 3.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(ex.config)) });
      await st.waitForFunction(() => document.getElementById('config-name').textContent === 'Lesson 3');
      await st.click('#play-button');
      const seen = () => st.evaluate(() => JSON.stringify([buildConfig(), document.getElementById('play-status').textContent,
        document.documentElement.classList.contains('play'), document.getElementById('labels').value, document.getElementById('neck').innerHTML]));
      const before = await seen();
      await st.waitForTimeout(150); // let the browser store it
      await st.reload();
      assert.equal(await seen(), before, `${ex.file}: the same lesson after reopening`);
      await st.click('#edit-button');
      await assertInvariants(st, `lesson ${ex.file}`);
      await lc.close();
    }

    // Suite 4k: Lessons: a teacher builds a list and sends it as a link or a file
    const origin = new URL(url).origin;
    const tc = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
    await tc.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const te = await tc.newPage();
    te.on('pageerror', err => runtimeErrors.push(`pageerror (teacher): ${err.message}`));
    const message = async (p, text) => { try { await p.locator('#message-text', { hasText: text }).waitFor({ timeout: 5000 }); } catch (e) { throw new Error('wanted ' + text + ', open=' + await p.evaluate(() => document.getElementById('message').open) + ' text=' + await p.locator('#message-text').innerText() + ' hash=' + await p.evaluate(() => location.hash.slice(0, 30)) + ' errors=' + runtimeErrors.join(' | ')); } return p.locator('#message-text').innerText(); };
    const answer = (p, ok) => p.click(ok ? '#message-ok' : '#message-cancel');
    const lessonNames = (p) => p.locator('#lessons-list .lesson-name').allTextContents();
    await te.goto(url);
    await openMenu(te);
    assert.equal(await te.locator('#lessons-button').textContent(), 'Lessons');
    await te.click('#lessons-button');
    assert.equal(await te.locator('#lessons-panel').isVisible(), true);
    assert.equal(await te.locator('#lessons-empty').isVisible(), true);
    for (const id of ['#lessons-save', '#lessons-link', '#lessons-clear']) assert.equal(await te.locator(id).isDisabled(), true, `${id} needs a lesson`);
    // Add three: the suggested name is the config's name, which can be typed over
    const picks = ['C-diatonic.json', 'Keith-open-G.json', 'Cowboy-chords.json'].map(f => embedded.find(x => x.file === f));
    for (const [i, ex] of picks.entries()) {
      await te.evaluate((f) => loadExample(EXAMPLE_CONFIGS.find(x => x.file === f)), ex.file);
      await te.click('#lessons-add');
      await message(te, 'Name this lesson');
      assert.equal(await te.locator('#message-input').inputValue(), ex.file.replace(/\.json$/, ''));
      if (i === 2) await te.keyboard.type('  Week 3: <b>open</b>\tchords  ');
      await te.keyboard.press('Enter');
    }
    assert.deepEqual(await lessonNames(te), ['C-diatonic', 'Keith-open-G', 'Week 3: <b>open</b> chords']);
    assert.equal(await te.locator('#lessons-button').textContent(), 'Lessons (3)');
    assert.deepEqual(await te.evaluate(() => lessons.map(l => l.config.presets)), picks.map(ex => ex.config.presets));
    // Cancel adds nothing; reorder, rename, update, and a cancelled remove
    await te.click('#lessons-add');
    await answer(te, false);
    await te.locator('#lessons-list li').nth(0).locator('[data-action="Down"]').click();
    assert.deepEqual(await lessonNames(te), ['Keith-open-G', 'C-diatonic', 'Week 3: <b>open</b> chords']);
    assert.equal(await te.evaluate(() => document.activeElement.dataset.action), 'Down', 'focus follows the moved lesson');
    await te.locator('#lessons-list li').nth(2).locator('[data-action="Up"]').click();
    assert.deepEqual(await lessonNames(te), ['Keith-open-G', 'Week 3: <b>open</b> chords', 'C-diatonic']);
    await te.locator('#lessons-list li').nth(0).locator('[data-action="Rename"]').click();
    await message(te, 'Rename this lesson');
    await te.keyboard.type('Open G riffs');
    await te.keyboard.press('Enter');
    await te.evaluate(() => applyConfig({ ...EXAMPLE_CONFIGS[1].config, tuning: 'DADGAD' }));
    await te.locator('#lessons-list li').nth(2).locator('[data-action="Update"]').click();
    await message(te, 'Replace the lesson "C-diatonic"');
    await answer(te, true);
    assert.deepEqual(await te.evaluate(() => lessons[2].config), await te.evaluate(() => buildConfig()));
    await te.locator('#lessons-list li').nth(1).locator('[data-action="Remove"]').click();
    await answer(te, false);
    assert.deepEqual(await lessonNames(te), ['Open G riffs', 'Week 3: <b>open</b> chords', 'C-diatonic']);
    const teacherLessons = await te.evaluate(() => lessons);
    await te.reload();
    assert.deepEqual(await te.evaluate(() => lessons), teacherLessons, 'the list is remembered');
    // Copy link
    await openMenu(te);
    await te.click('#lessons-button');
    await te.click('#lessons-link');
    assert.ok((await message(te, 'Link copied')).includes('3 lessons'));
    await answer(te, true);
    const link = await te.evaluate(() => navigator.clipboard.readText());
    assert.ok(link.startsWith(`${url}#lessons=z`), link.slice(0, 80));
    assert.ok(link.length < 2500, `a short link for 3 lessons: ${link.length}`);
    // Without the clipboard the link is shown to copy by hand
    await te.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw new Error('no'); } } }); });
    await te.click('#lessons-link');
    await message(te, 'Copy this link (3 lessons)');
    assert.equal(await te.locator('#message-input').inputValue(), link);
    assert.deepEqual(await te.evaluate(() => { const i = document.getElementById('message-input'); return [i.selectionStart, i.selectionEnd, i.readOnly]; }), [0, link.length, true], 'selected, ready to copy');
    await answer(te, true);
    assert.equal(await te.locator('#message-input').isHidden(), true);
    // Save lesson pack, as a download
    await te.evaluate(() => { window.showSaveFilePicker = undefined; });
    await te.click('#lessons-save');
    assert.equal(await te.locator('#message-input').inputValue(), 'Lessons');
    await te.keyboard.type('Term 1');
    const [packDl] = await Promise.all([te.waitForEvent('download'), te.keyboard.press('Enter')]);
    assert.equal(packDl.suggestedFilename(), 'Term 1.json');
    const packText = fs.readFileSync(await packDl.path(), 'utf8');
    assert.deepEqual(JSON.parse(packText), { version: 1, lessons: teacherLessons });
    // A link made where the browser can't compress still works
    const plainLink = await te.evaluate(async () => { window.CompressionStream = undefined; return lessonLink(); });
    assert.ok(plainLink.startsWith(`${url}#lessons=j`));

    // The student opens the link
    const sc = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
    const st = await sc.newPage();
    st.on('pageerror', err => runtimeErrors.push(`pageerror (student): ${err.message}`));
    await st.goto(url);
    const setup0 = await st.evaluate(() => captureState().key);
    await st.goto(link);
    const offer = await message(st, 'This link has 3 lessons');
    assert.ok(offer.includes('1. Open G riffs\n2. Week 3: <b>open</b> chords\n3. C-diatonic'), offer);
    assert.ok(!offer.includes('replace'), 'nothing to replace yet');
    await answer(st, false);
    assert.equal(await st.evaluate(() => lessons.length), 0);
    assert.equal(await st.evaluate(() => captureState().key), setup0, 'Cancel changes nothing');
    assert.equal(await st.evaluate(() => location.hash), '', 'the lessons leave the address');
    await st.goto(link);
    await message(st, 'This link has 3 lessons');
    await answer(st, true);
    await st.waitForFunction(() => document.getElementById('config-name').textContent === 'Open G riffs');
    assert.deepEqual(await st.evaluate(() => lessons), teacherLessons);
    assert.deepEqual(await st.evaluate(() => presets), teacherLessons[0].config.presets);
    assert.equal(await st.evaluate(() => document.getElementById('tuning').value), teacherLessons[0].config.tuning);
    await st.reload();
    await st.waitForTimeout(200);
    assert.equal(await st.evaluate(() => document.getElementById('message').open), false, 'not offered again after a refresh');
    assert.deepEqual(await st.evaluate(() => lessons), teacherLessons, 'kept');
    // In Play view, Load lists the lessons above the examples
    await st.click('#play-button');
    await st.click('#play-load');
    const loadList = await st.evaluate(() => [...document.querySelectorAll('#play-load-panel > *')].filter(e => e.offsetParent).map(e => e.textContent));
    assert.deepEqual(loadList.slice(0, 7), ['Choose a file…', '', 'Lessons', 'Open G riffs', 'Week 3: <b>open</b> chords', 'C-diatonic', '']);
    assert.equal(loadList[7], 'Examples');
    assert.match(loadList.at(-1), /© 2026 boomrbenz[\s\S]*no warranty[\s\S]*Disclaimer[\s\S]*Privacy/, 'the copyright line ends the Load list');
    assert.deepEqual(await st.evaluate(() => [...document.querySelectorAll('#play-legal a')].map(a => a.getAttribute('href'))),
      ['https://www.gnu.org/licenses/gpl-3.0.html', 'manual.html#disclaimer', 'manual.html#privacy']);
    await checkReadable(st, 'Load list with lessons');
    const before3 = await st.evaluate(() => captureState().key);
    await st.locator('#play-load-panel button', { hasText: 'C-diatonic' }).first().click();
    await st.waitForFunction(() => document.getElementById('play-status').textContent.startsWith('C-diatonic · DADGAD'));
    assert.deepEqual(await st.evaluate(() => presets), teacherLessons[2].config.presets);
    await st.click('#play-undo');
    await st.waitForFunction((k) => captureState().key === k, before3); // the link below waits for the rest of the undo
    // The plain link works too, and an existing different list is mentioned
    await st.evaluate(() => { lessons = [{ name: 'Old', config: EXAMPLE_CONFIGS[0].config }]; saveLessons(); });
    await st.goto(plainLink);
    assert.ok((await message(st, 'This link has 3 lessons')).includes('It replaces the lesson in your list now.'));
    await answer(st, true);
    await st.waitForFunction(() => lessons.length === 3);
    assert.deepEqual(await st.evaluate(() => lessons), teacherLessons);
    // A link opened while the app is already open
    await st.evaluate((h) => { location.hash = h; }, new URL(link).hash);
    await message(st, 'This link has 3 lessons');
    await answer(st, false);
    // A damaged link
    await st.goto(link.slice(0, link.length - 40));
    await message(st, "This lesson link doesn't work");
    await answer(st, true);
    assert.deepEqual(await st.evaluate(() => lessons), teacherLessons, 'a damaged link changes nothing');
    await sc.close();

    // Another student gets the file instead, and loads it with Load config
    const fc = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const fs2 = await fc.newPage();
    fs2.on('pageerror', err => runtimeErrors.push(`pageerror (pack file): ${err.message}`));
    await fs2.goto(url);
    await fs2.evaluate(() => { window.showOpenFilePicker = undefined; });
    const fileSetup0 = await fs2.evaluate(() => captureState().key);
    for (const ok of [false, true]) {
      await openMenu(fs2);
      const [chooser] = await Promise.all([fs2.waitForEvent('filechooser'), fs2.click('#load-config')]);
      await chooser.setFiles({ name: 'Term 1.json', mimeType: 'application/json', buffer: Buffer.from(packText) });
      await message(fs2, 'This file has 3 lessons');
      await answer(fs2, ok);
    }
    await fs2.waitForFunction(() => document.getElementById('config-name').textContent === 'Open G riffs');
    assert.deepEqual(await fs2.evaluate(() => lessons), teacherLessons);
    assert.equal(await fs2.evaluate(() => document.getElementById('undo-note').textContent), 'Last change: load Open G riffs');
    await fs2.keyboard.press('Control+z');
    await fs2.waitForFunction((k) => captureState().key === k && !loadingConfig, fileSetup0);
    await openMenu(fs2);
    assert.equal(await fs2.locator('#lessons-button').textContent(), 'Lessons (3)');
    await fs2.click('#lessons-button');
    await fs2.locator('#lessons-list .lesson-name').nth(1).click();
    await fs2.waitForFunction(() => document.getElementById('config-name').textContent === 'Week 3- -b-open--b- chords');
    await fs2.click('#lessons-clear');
    await answer(fs2, true);
    assert.equal(await fs2.evaluate(() => lessons.length), 0);
    assert.equal(await fs2.locator('#play-load-panel .play-lesson').count(), 0);
    await assertInvariants(fs2, 'after lessons');
    await fc.close();
    await tc.close();

    // Suite 4l: Hostile configs and the Content Security Policy
    const hc = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await hc.addInitScript(() => {
      window.cspViolations = [];
      document.addEventListener('securitypolicyviolation', e => window.cspViolations.push(e.violatedDirective + ' ' + e.blockedURI));
    });
    const hp = await hc.newPage();
    hp.on('pageerror', err => runtimeErrors.push(`pageerror (hostile config): ${err.message}`));
    await hp.goto(url);
    const policy = await hp.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || '');
    assert.match(policy, /script-src 'self' 'unsafe-inline' https:\/\/gc\.zgo\.at;/);
    assert.match(policy, /connect-src https:\/\/guitar-neck\.goatcounter\.com;/);
    const counter = fs.readFileSync(HTML_PATH, 'utf8').match(/gc\.src = '([^']+)'[\s\S]*?gc\.integrity = '([^']+)'/);
    assert.ok(counter && counter[1] === 'https://gc.zgo.at/count.v5.js' && /^sha384-[A-Za-z0-9+/]{64}$/.test(counter[2]), 'the counter script is pinned and checked');
    const manualSrc = fs.readFileSync(path.join(__dirname, '..', 'manual.html'), 'utf8');
    assert.ok(manualSrc.includes(policy) && manualSrc.includes(counter[2]), 'the manual has the same policy and counter check');
    // Names every object inherits must not pass as a chord, scale or tuning
    const bad = { version: 1, tuning: 'constructor', type: 'toString', activePreset: 0,
      presets: [{ root: 0, type: 'constructor', minFret: 0, maxFret: 5 }, { root: 2, type: '__proto__' }, { root: 4, type: 'hasOwnProperty' }, { root: 5, type: 'Major triad' }] };
    const badLink = await hp.evaluate(async (cfg) => `${appAddress()}#lessons=${await encodeLessonPack({ version: 1, lessons: [{ name: 'Bad', config: cfg }] })}`, bad);
    await hp.goto(badLink.replace(/^.*#/, url + '#'));
    await message(hp, 'This link has 1 lesson');
    await answer(hp, true);
    await hp.waitForFunction(() => document.getElementById('config-name').textContent === 'Bad');
    const checkSane = async (label) => {
      const s = await hp.evaluate(() => ({ types: presets.map(p => p.type), tuning: document.getElementById('tuning').value,
        dots: document.querySelectorAll('#neck circle[r="14"]').length }));
      assert.deepEqual(s.types.slice(0, 4), ['Pentatonic minor', 'Minor 7th', 'Minor 7th', 'Major triad'], `${label}: ${JSON.stringify(s)}`);
      assert.equal(s.tuning, 'Standard (EADGBe)', label);
      assert.ok(s.dots > 0, `${label}: the neck is drawn`);
      await assertInvariants(hp, label);
    };
    await checkSane('hostile lesson');
    await hp.reload();
    await checkSane('hostile lesson after a reload');
    // A copy whose storage was already damaged works again
    await hp.evaluate((k) => localStorage.setItem(k, JSON.stringify([{ root: 0, type: 'constructor', minFret: 0, maxFret: 5 }, { root: 2, type: 'toString' }, { root: 4, type: 'valueOf' }, { root: 5, type: 'Major triad' }])), 'guitar_neck_presets_v1');
    await hp.reload();
    await checkSane('damaged storage');
    // The policy is in force: a request to any other site is refused
    assert.equal(await hp.evaluate(() => window.cspViolations.length), 0, 'nothing the app does breaks the policy');
    assert.equal(await hp.evaluate(() => fetch('https://example.com/').then(() => 'sent', () => 'blocked')), 'blocked');
    assert.ok(await hp.evaluate(() => window.cspViolations.some(v => v.startsWith('connect-src'))), 'the request was refused by the policy');
    await hc.close();

    // Suite 5: Seeded Random-Walk Fuzzing (150 transitions)
    const rand = makePrng(20261206);
    const allPatternKeys = Object.keys(PATTERNS_FOR_FUZZ());
    const allTuningKeys = ['Standard (EADGBe)', 'Drop D (DADGBe)', 'DADGAD', 'Custom…'];

    const setupKey = () => page.evaluate(() => { recordStep(); return captureState().key; });
    await page.evaluate(() => { undoSteps = []; redoSteps = []; });
    const keys = [await setupKey()];
    for (let step = 0; step < 150; step++) {
      if (step === 75) await page.evaluate(() => document.getElementById('left-handed').click());
      const action = Math.floor(rand() * 12);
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
        await page.selectOption('#labels', ['both', 'degrees', 'names', 'none'][Math.floor(rand() * 4)]);
      } else if (action === 8) {
        await page.selectOption('#labels', rand() < 0.5 ? 'both' : 'names');
      } else if (action === 11) {
        const n = Math.floor(rand() * 12);
        const shapes = rand() < 0.5;
        const prev = await getSlots();
        await page.evaluate(([k, sh]) => applyTranspose(mod12(transposeOffset + k), sh), [n, shapes]);
        const next = await getSlots();
        next.forEach((p, i) => {
          assert.equal(p.root, (prev[i].root + n) % 12, `fuzz step ${step} transpose ${n}`);
          assert.equal(p.maxFret - p.minFret, prev[i].maxFret - prev[i].minFret, `fuzz step ${step} window width`);
          assert.ok(p.minFret >= 0 && p.maxFret <= 15, `fuzz step ${step} window on the neck`);
        });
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
      const k = await setupKey();
      if (k !== keys.at(-1)) keys.push(k);
    }
    // Undo the whole walk (up to the limit), then redo it
    const steps = await page.evaluate(() => undoSteps.length);
    assert.equal(steps, Math.min(100, keys.length - 1), 'one undo step per change');
    for (let i = 1; i <= steps; i++) {
      await page.evaluate(() => undo());
      assert.equal(await setupKey(), keys.at(-1 - i), `undo ${i} of ${steps}`);
      await assertInvariants(page, `undo ${i} of ${steps}`);
    }
    for (let i = steps - 1; i >= 0; i--) {
      await page.evaluate(() => redo());
      assert.equal(await setupKey(), keys.at(-1 - i), `redo, ${i} left`);
    }

    // Suite 5b: Resizing the window, with visible scroll bars: no "ResizeObserver loop"
    // errors, and the neck settles instead of flickering between two sizes
    const barBrowser = await launchBrowser({ ignoreDefaultArgs: ['--hide-scrollbars'] });
    try {
      const rp = await barBrowser.newPage();
      await rp.goto(url);
      await rp.evaluate(() => {
        window.resizeErrors = [];
        window.addEventListener('error', e => window.resizeErrors.push(e.message));
        window.neckResizes = 0;
        new MutationObserver(m => { window.neckResizes += m.length; })
          .observe(document.getElementById('neck-stage'), { attributes: true, attributeFilter: ['style'] });
      });
      for (let w = 960; w >= 700; w -= 20) {
        for (let h = 660; h <= 720; h += 10) {
          await rp.setViewportSize({ width: w, height: h });
          await rp.waitForTimeout(50);
          await rp.evaluate(() => { window.neckResizes = 0; });
          await rp.waitForTimeout(60);
          assert.equal(await rp.evaluate(() => window.neckResizes), 0, `${w}x${h}: the neck keeps resizing`);
          assert.ok(await rp.evaluate(() => {
            const sc = document.querySelector('.neck-scroll');
            return sc.scrollWidth <= sc.clientWidth + 1 || document.getElementById('neck-stage').style.zoom === '';
          }), `${w}x${h}: the neck fits`);
        }
      }
      assert.deepEqual(await rp.evaluate(() => window.resizeErrors), []);
    } finally { await barBrowser.close(); }

    // Suite 5c: At any width, the Menu shares the first row with the tuning and its panel stays on screen
    for (const touch of [false, true]) {
      const c = await browser.newContext({ viewport: { width: 1200, height: 800 }, hasTouch: touch, isMobile: touch });
      const p = await c.newPage();
      await p.goto(url);
      await p.evaluate((cfg) => { applyConfig(cfg); applyTranspose(3); }, diatonicConfig(embedded));
      await openMenu(p);
      for (const w of [360, 390, 430, 600, 700, 768, 820, 844, 900, 932, 961, 980, 1024, 1200]) {
        await p.setViewportSize({ width: w, height: 800 });
        const m = await p.evaluate(() => {
          const r = (id) => document.getElementById(id).getBoundingClientRect();
          return { left: r('menu-panel').left, right: r('menu-panel').right, sameRow: r('menu-button').top < r('tuning').bottom,
            pageW: document.documentElement.scrollWidth, w: document.documentElement.clientWidth };
        });
        assert.ok(m.left >= 0 && m.right <= m.w && m.sameRow && m.pageW <= m.w, `menu at ${w}px${touch ? ', touch' : ''}: ${JSON.stringify(m)}`);
      }
      await c.close();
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
      else assert.equal(m.zoom, 1, `${label}: neck should scroll at full size`);
      if (label === 'portrait') assert.ok(m.typeW > 120, `${label}: Type menu too narrow (${m.typeW}px)`);
      await checkReadable(pp, label);
      await pp.click('#menu-button');
      await checkReadable(pp, `${label}, menu open`);
      const box = await pp.locator('#menu-panel').boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= w, `${label}: menu past the edge of the screen`);
      await pp.keyboard.press('Escape');
      await pp.click('#toggle-transpose');
      await pp.evaluate((cfg) => applyConfig(cfg), embedded.find(x => x.file === 'Cowboy-chords.json').config);
      await pp.selectOption('#transpose-to', '10');
      await pp.click('#transpose-shapes');
      await checkReadable(pp, `${label}, Transpose open`);
      const cut = await pp.evaluate((w) => [...document.querySelectorAll('.controls button, .controls select, #transpose-panel button, #transpose-panel select')]
        .filter(e => e.offsetParent && e.getBoundingClientRect().right > w).map(e => e.id), w);
      assert.deepEqual(cut, [], `${label}: controls past the edge of the screen`);
      await pp.click('#transpose-done');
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
      await pp.click('#play-button');
      await checkReadable(pp, `${label}, Play view`);
      assert.equal(await pp.evaluate(() => document.documentElement.scrollWidth), w, `${label}: Play view is wider than the screen`);
      await pp.click('#play-load');
      const list = await pp.locator('#play-load-panel').boundingBox();
      assert.ok(list.x >= 0 && list.x + list.width <= w, `${label}: Load list past the edge`);
      await pp.locator('#play-load-panel button', { hasText: 'Keith' }).click();
      await pp.locator('#play-undo').waitFor();
      await checkReadable(pp, `${label}, after loading in Play view`);
      assert.equal(await pp.evaluate(() => document.documentElement.scrollWidth), w, `${label}: Undo load fits`);
      assert.ok(await pp.evaluate(() => { const e = document.getElementById('play-status'); return e.textContent.includes('Open G') && e.scrollHeight <= e.clientHeight + 1; }), `${label}: the tuning isn't cut off`);
      await pp.click('#play-undo');
      await pp.click('#edit-button');
      // Left-handed: windows at both ends of the neck are scrolled into view
      await openMenu(pp);
      await pp.click('#left-handed');
      await checkReadable(pp, `${label}, left-handed`);
      await pp.keyboard.press('Escape');
      for (const [lo, hi] of [[11, 14], [0, 3], [5, 9]]) {
        const seen = await pp.evaluate(([lo, hi]) => {
          minFret = lo; maxFret = hi; saveActiveSlot(); applyPreset(activePreset);
          const sc = document.querySelector('.neck-scroll').getBoundingClientRect();
          return [...document.querySelectorAll('#neck .fret-number')].filter(t => +t.textContent >= lo && +t.textContent <= hi)
            .every(t => { const r = t.getBoundingClientRect(); return r.left >= sc.left && r.right <= sc.right; });
        }, [lo, hi]);
        assert.ok(seen, `${label}, left-handed: frets ${lo}–${hi} in view`);
        await assertInvariants(pp, `${label}, left-handed ${lo}–${hi}`);
      }
      await phone.close();
    }

    assert.deepEqual(runtimeErrors, [], `Runtime errors detected: ${runtimeErrors.join(' | ')}`);
    console.log('ALL TESTS PASSED: defaults, 512-case combinatorial matrix, slot editing + auto-save, muted strings, legacy 4-slot config + reload, no-slot configs, built-in examples, transpose, saving, note spelling, undo, left-handed neck, Play view, lessons, lesson packs and links, hostile configs, content security policy, 150-step random-walk fuzzing, window resizing, and phone layouts.');
  } finally {
    await browser.close();
    server.close();
  }
}

// Touch targets of at least 44px, text contrast of at least 4.5:1 in both themes
// (WCAG AA), and note labels that fit inside their dots at a readable size.
async function checkReadable(p, label) {
  for (const theme of ['light', 'dark']) {
    await p.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await p.waitForTimeout(250); // buttons fade between colors
    const problems = await p.evaluate(() => {
      const rgba = (s) => { const m = s.match(/[\d.]+/g).map(Number); return m.length < 4 ? [...m, 1] : m; };
      const over = (f, b) => [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3]));
      const lum = (c) => c.map(x => x / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
        .reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0);
      const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
      const backdrop = (e) => {
        const layers = [];
        for (; e; e = e.parentElement) { layers.push(rgba(getComputedStyle(e).backgroundColor)); if (layers.at(-1)[3] === 1) break; }
        return layers.reverse().reduce((b, c) => over(c, b), [255, 255, 255]);
      };
      const out = [];
      document.querySelectorAll('button, select').forEach(e => {
        if (e.offsetParent && e.getBoundingClientRect().height < 43.9) out.push(`${e.id || e.textContent}: ${e.getBoundingClientRect().height}px tall`);
      });
      document.querySelectorAll('.card *, h1, footer').forEach(e => {
        if (!e.offsetParent || e.matches('option, :disabled') || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
        const bg = backdrop(e), c = contrast(over(rgba(getComputedStyle(e).color), bg), bg);
        if (c < 4.5) out.push(`"${e.textContent.trim().slice(0, 30)}": contrast ${c.toFixed(2)}`);
      });
      const neckBg = backdrop(document.querySelector('.card'));
      document.querySelectorAll('#neck .fret-number').forEach(e => {
        const c = contrast(rgba(getComputedStyle(e).fill).slice(0, 3), neckBg);
        if (c < 4.5) out.push(`fret number: contrast ${c.toFixed(2)}`);
      });
      document.querySelectorAll('#neck text[dominant-baseline]').forEach(e => {
        const size = +e.getAttribute('font-size');
        const room = 2 * Math.sqrt(14 ** 2 - (size * 0.36) ** 2);
        if (e.getComputedTextLength() > room) out.push(`${e.textContent}: ${e.getComputedTextLength().toFixed(1)} wide, room for ${room.toFixed(1)}`);
        const dot = e.previousElementSibling;
        const c = contrast(rgba(getComputedStyle(e).fill).slice(0, 3), rgba(getComputedStyle(dot).fill).slice(0, 3));
        if (dot.tagName === 'circle' && c < 4.5) out.push(`${e.textContent}: contrast ${c.toFixed(2)} on its dot`);
      });
      return [...new Set(out)];
    });
    assert.deepEqual(problems, [], `${label}, ${theme}`);
  }
  await p.emulateMedia({ colorScheme: null, reducedMotion: null });
}

async function openMenu(p) {
  if (await p.locator('#menu-panel').isHidden()) await p.locator('#menu-button').click();
}

function diatonicConfig(examples) {
  return examples.find(x => x.file === 'C-diatonic.json').config;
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
