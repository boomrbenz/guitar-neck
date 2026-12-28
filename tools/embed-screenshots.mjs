// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 boomrbenz
// Embeds the screenshots (screenshot*.png) into manual.html as data URIs,
// so the manual is a single file. Run again after updating the screenshots:
//   node tools/embed-screenshots.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const manualPath = path.join(root, 'manual.html');
const dataUri = (file) =>
  'data:image/png;base64,' + fs.readFileSync(path.join(root, file)).toString('base64');

let html = fs.readFileSync(manualPath, 'utf8');
for (const [cls, file] of [
  ['shot-light', 'screenshot.png'], ['shot-dark', 'screenshot-dark.png'],
  ['shot-light play', 'screenshot-play.png'], ['shot-dark play', 'screenshot-play-dark.png'],
]) {
  const re = new RegExp(`(<img class="${cls}" src=")[^"]*(")`);
  if (!re.test(html)) throw new Error(`No <img class="${cls}"> found in manual.html`);
  const uri = dataUri(file);
  html = html.replace(re, (_, a, b) => a + uri + b);
}
fs.writeFileSync(manualPath, html);
console.log(`Embedded screenshots into manual.html (${Math.round(html.length / 1024)} KB)`);
