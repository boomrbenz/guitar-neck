# Guitar Neck Visualization

A self-contained, single-file web app ([guitar_neck.html](guitar_neck.html)) for visualizing scales, modes, and chords across a 15-fret guitar neck.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshot-dark.png">
  <img alt="A minor pentatonic across the full neck in standard tuning" src="screenshot.png">
</picture>

## Getting Started

Open `guitar_neck.html` in any modern web browser (Chrome, Edge, Firefox, Safari). There is nothing to install or build.

> **Tip for Save/Load folder memory:** Opening `guitar_neck.html` over a local server (for example, `python -m http.server` in this folder and visiting `http://localhost:8000/guitar_neck.html`) allows Chrome/Edge to remember your last Save/Load directory across page refreshes.

## Files

| File | Purpose |
|------|---------|
| [guitar_neck.html](guitar_neck.html) | The entire app: HTML, CSS, and JavaScript in one file |
| [Adom-blues.json](Adom-blues.json) | Example config: A dominant blues practice set |
| [C-diatonic.json](C-diatonic.json) | Example config: the diatonic chords of C major |
| [screenshot.png](screenshot.png), [screenshot-dark.png](screenshot-dark.png) | Light and dark screenshots used in this README (GitHub shows the one matching your theme) |
| [tests/](tests/) | Automated Playwright test suite (optional; see [tests/README.md](tests/README.md)) |

---

## Features & Controls

### 1. Root, Type & Tuning
* **Root:** Select the root pitch (`C` through `B`).
* **Type:** Choose from 14 scales/modes and 16 chords (full list below).
* **Tuning:** Pick a preset tuning (Standard, Drop D/C, Open G/D/E/A, DADGAD, Half/Full step down) or select **`Custom…`** to open a 6-string note selector (`6` down to `1`). Click **Done** to collapse it, or **Edit** to reopen it later.

#### Available Types

| Scales & Modes | Chords |
|----------------|--------|
| Major scale | Major triad |
| Natural minor scale | Minor triad |
| Harmonic minor scale | Augmented triad |
| Melodic minor scale | Diminished triad |
| Pentatonic major | Power chord |
| Pentatonic minor | Sus2 chord |
| Blues scale | Sus4 chord |
| Dorian mode | Major 7th |
| Phrygian mode | Minor 7th |
| Lydian mode | Dominant 7th |
| Mixolydian mode | Minor maj7 |
| Locrian mode | Half-dim 7th |
| Whole tone scale | Diminished 7th |
| Diminished scale | Major 9th |
| | Minor 9th |
| | Add9 |

### 2. Display Toggles
* **Degrees / Note names:** Toggle scale/chord degrees (e.g., `1`, `♭3`, `5`, `♭7`) and note names independently to show combined labels (`1A`), notes only (`A`), degrees only (`1`), or dots only.

### 3. Color Legend
* **Blue:** Root note (`1`)
* **Red:** Third degree (`3` / `♭3`)
* **Amber / Gold:** Seventh degree (`7` / `♭7`)
* **Green:** Fifth degree (`5`, including on open/capoed strings) and other fretted scale/chord tones
* **Grey:** Other open-string tones (e.g., `2`, `4`, `6`)

### 4. Capo (Full & Per-String)
* Click **Capo** to open the capo drawer (hidden when not in use):
  * **All:** Set a standard capo across all 6 strings (`Off` or frets `1–12`).
  * **Per-string selectors:** Set individual capo frets per string for partial/specialty capos (e.g., `0 2 2 2 0 0`).
* Notes behind a capo are hidden, a clamp bar is drawn at the capo fret, and capoed open strings are labeled in place.

### 5. Quick-Select Presets (`1–8`)
* Two rows of 4 preset buttons (**1–4** and **5–8**) let you switch chords/scales rapidly while practicing or improvising.
* **Switch:** Click a slot or press keys **`1`–`8`** on your keyboard. The number keys are ignored while Shift, Ctrl, Alt, or Cmd is held, so browser shortcuts like `Ctrl+1` still work.
* **Overwrite a slot:** Dial in your `Root`, `Type`, and fret region, then **Shift+click** or **right-click** any slot to save it there. Presets persist in `localStorage`.

### 6. Fret Region Slider
* Drag the left and right handles above the fretboard to focus on a specific fret box (`0–15`).
* Open strings (and capoed open strings) remain visible and labeled even when the fret region is narrowed.
* Click **Full neck** to reset back to `0–15`.

### 7. Save, Load & Reload Configs
* **Save config:** Exports your tuning, custom tuning, capo setup, toggles, fret region, and all 8 preset slots to a `.json` file.
* **Load config:** Loads a saved `.json` configuration (existing 4-slot config files are supported and keep defaults for slots `5–8`).
* **Reload last:** Re-reads the last saved/loaded config file from disk (or restores the last saved snapshot from `localStorage`), undoing unsaved tweaks.

---

## Example Configs

Load either file with **Load config**, then use keys `1`–`8` to step through its presets.

### `Adom-blues.json`: A dominant blues
A practice set for a blues in A, with all slots set to the fret `4–9` box or the full neck:

| Slot | Preset | Use |
|------|--------|-----|
| 1 | A Mixolydian | Scale over the I chord |
| 2 | D Mixolydian | Scale over the IV chord |
| 3 | E Mixolydian | Scale over the V chord |
| 4 | A Blues scale | One scale over the whole progression |
| 5 | A7 (full neck) | I chord |
| 6 | D7 (full neck) | IV chord |
| 7 | E7 (full neck) | V chord |
| 8 | B7 (full neck) | V of V (turnaround) |

### `C-diatonic.json`: diatonic chords of C major
The seven triads built on each degree of C major, plus the scale itself, all in the fret `4–9` box:

| Slot | Preset | Roman numeral |
|------|--------|---------------|
| 1 | C Major triad | I |
| 2 | D Minor triad | ii |
| 3 | E Minor triad | iii |
| 4 | F Major triad | IV |
| 5 | G Major triad | V |
| 6 | A Minor triad | vi |
| 7 | B Diminished triad | vii° |
| 8 | C Major scale | (the parent scale; loads as the active preset) |

---

## Config File Format

Config files are plain JSON, so you can write or edit them by hand. Pitches are numbers from `0` to `11`:

| `0` | `1` | `2` | `3` | `4` | `5` | `6` | `7` | `8` | `9` | `10` | `11` |
|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|------|------|
| C | C♯ | D | D♯ | E | F | F♯ | G | G♯ | A | A♯ | B |

| Field | Type | Meaning |
|-------|------|---------|
| `version` | number | Format version; currently `1` |
| `tuning` | string | Tuning name exactly as shown in the menu, e.g. `"Standard (EADGBe)"`, `"DADGAD"`, or `"Custom…"` (with the `…` ellipsis character) |
| `customTuning` | 6 numbers | Open-string pitches for `Custom…`, from string 6 (low) to string 1 (high). Standard tuning is `[4, 9, 2, 7, 11, 4]` |
| `capos` | 6 numbers | Capo fret per string, from string 6 to string 1; `0` means no capo |
| `root` | number | Root pitch (`0`–`11`) |
| `type` | string | Scale/chord name exactly as listed in [Available Types](#available-types) |
| `minFret`, `maxFret` | numbers | Fret region, `0`–`15` |
| `showDegrees`, `showNames` | booleans | Label toggles |
| `activePreset` | number or `null` | Preset slot to select on load, counted from `0` (slot 1) to `7` (slot 8). When set, that preset's root, type, and fret region replace the top-level values |
| `presets` | list of 8 objects | Each has `root`, `type`, `minFret`, and `maxFret` |

---

## Testing

An automated end-to-end suite lives in [tests/](tests/). It drives the app in your installed Chrome or Edge using `playwright-core`. Setup instructions and a description of what it covers are in [tests/README.md](tests/README.md). In short:

```powershell
cd tests
npm install
npm test
```

The app itself does not depend on anything in `tests/`.
