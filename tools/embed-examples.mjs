// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 boomrbenz
// Builds the example configs into guitar_neck.html, so its Examples menu works
// even when the page is opened from disk. Run again after changing any of them:
//   node tools/embed-examples.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Menu order and labels.
export const EXAMPLES = [
  ['Cowboy-chords.json', 'Cowboy chords (open chords)'],
  ['Adom-blues.json', 'A dominant blues'],
  ['C-diatonic.json', 'C major diatonic chords'],
  ['C-diatonic-7ths.json', 'C major diatonic 7th chords'],
  ['Keith-open-G.json', 'Keith Richards open G (5-string)'],
  ['Kashmir-DADGAD.json', 'Kashmir riff in DADGAD'],
  ['Kashmir-DADGAD-bridge.json', 'Kashmir descending riff and bridge'],
  ['Bass-5-string-C-diatonic.json', '5-string bass: C major chords'],
  ['Mandolin-G-diatonic.json', 'Mandolin: G major chords'],
  ['Banjo-G-diatonic.json', 'Banjo (open G): G major chords'],
];

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const appPath = path.join(root, 'guitar_neck.html');

const data = EXAMPLES.map(([file, label]) => ({
  file,
  label,
  config: JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')),
}));
// Escape "<" so no config text can close the <script> element.
const json = JSON.stringify(data).replace(/</g, '\\u003c');

const html = fs.readFileSync(appPath, 'utf8');
const re = /(<script type="application\/json" id="example-configs">)[\s\S]*?(<\/script>)/;
if (!re.test(html)) throw new Error('No <script id="example-configs"> found in guitar_neck.html');
fs.writeFileSync(appPath, html.replace(re, (_, a, b) => `${a}\n${json}\n${b}`));
console.log(`Embedded ${data.length} example configs into guitar_neck.html`);
