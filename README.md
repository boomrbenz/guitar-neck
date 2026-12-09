# Guitar Neck Visualization

A practice tool for improvising over chord changes. It shows scales, modes, and chords on a guitar neck, **limited to just the fret window you're playing in**, and lets you switch between chords with a single keypress.

A self-contained, single-file web app ([guitar_neck.html](guitar_neck.html)) with nothing to install.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshot-dark.png">
  <img alt="A minor pentatonic shown only in the frets 5–8 window, with the rest of the neck dimmed" src="screenshot.png">
</picture>

## Why a Fret Window?

A full neck covered with every note of a scale is sensory overload: dozens of dots, and no clear idea where to put your fingers. When you improvise, you play in one area of the neck at a time.

This app lets you narrow the view to a small **fret window** (for example, frets 5–8 above). Everything outside it is dimmed and hidden, so you see only the notes under your hand. The color coding shows which of those notes are the root, third, fifth, and seventh, the chord tones that sound strongest on each chord.

## A Practice Tool, Not a Real-Time Assistant

This app doesn't listen to you or to a backing track, and it doesn't follow the music by itself. It's a study aid. The goal is for you to **memorize** where the chord tones are, so that eventually you don't need it at all:

1. **Set up:** create one preset per chord in the progression (or per scale you want over each chord), all in the same fret window. Save them as a config so you can reload them later, or start from one of the [example configs](#example-configs).
2. **Study:** step through the presets with `1`–`8` and learn the shapes. Notice where each chord's root, third, fifth, and seventh sit in the window, and how little they move from one chord to the next.
3. **Play with it as a reference (optional):** while playing along with a backing track or a looper, glance at the neck and press `1`–`8` as the chords change to check the target notes for the new chord.
4. **Memorize:** play the changes without looking. When you can follow the chords from memory, move on to a new fret window, key, or progression.

Knowing the target notes for each chord, in the position you're already playing in, is what makes it easier to follow the changes while improvising.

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
* **Theme (Auto / Light / Dark):** The switch in the bottom row sets the color theme. **Auto** (the default) follows your system or browser dark-mode setting; **Light** and **Dark** override it. Your choice is remembered in `localStorage` and is not part of saved config files.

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

### 5. Strings (Mute)
* Click **Strings** to open the strings drawer and turn individual strings on or off. A muted string shows no markers: it is drawn dashed, with an `×` at the nut, as on a chord chart. The button shows how many strings are on (e.g. `Strings 5/6`).
* **Shortcut:** click a string's name left of the nut to mute or unmute it.
* **Bass (low 4):** shows only the low four strings. A 4-string bass in standard tuning (EADG) has the same notes as the guitar's low four strings, an octave lower, so this view works for bass.
* **5-string:** hides the lowest string, for five-string setups such as Keith Richards' open G (**Open G** tuning with the low string removed).
* **All on** turns every string back on. Muted strings are remembered in `localStorage` and saved in config files; they apply to all presets.

### 6. Quick-Select Presets (`1–8`)
* Two rows of 4 preset buttons (**1–4** and **5–8**) let you switch chords/scales rapidly while practicing or improvising.
* **Switch:** Click a slot or press keys **`1`–`8`** on your keyboard. The number keys are ignored while Shift, Ctrl, Alt, or Cmd is held, so browser shortcuts like `Ctrl+1` still work.
* **Overwrite a slot:** Dial in your `Root`, `Type`, and fret region, then **Shift+click** or **right-click** any slot to save it there. Presets persist in `localStorage`.

### 7. Fret Region Slider
* Drag the left and right handles above the fretboard to focus on a specific fret box (`0–15`). This is the main way to use the app; see [Why a Fret Window?](#why-a-fret-window)
* Each preset slot remembers its own fret window, so switching chords can keep you in the same position or move you to a new one.
* Open strings (and capoed open strings) remain visible and labeled even when the fret region is narrowed.
* Click **Full neck** to reset back to `0–15`.

### 8. Save, Load & Reload Configs
* **Save config:** Exports your tuning, custom tuning, capo setup, muted strings, toggles, fret region, and all 8 preset slots to a `.json` file.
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
Teaches how to play all seven diatonic triads of C major **with minimal hand movement up and down the neck**: every chord is in the same fret `4–9` window, so your hand stays in one position while you go from I to vii°. Slot 8 shows the parent C major scale in the same window, so you can see how each triad comes from it.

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
| `mutedStrings` | 6 booleans | Optional. `true` hides that string's markers, from string 6 to string 1. If missing, all strings are on |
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
