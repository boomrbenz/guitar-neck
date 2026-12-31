# Guitar Neck Visualization

A practice tool for improvising over chord changes. It shows scales, modes, and chords on a guitar neck, **limited to just the fret window you're playing in**, and lets you switch between chords with a single keypress.

**Use it online:** [boomrbenz.github.io/guitar-neck/](https://boomrbenz.github.io/guitar-neck/), on a computer or phone, with nothing to download.

A self-contained, single-file web app ([guitar_neck.html](guitar_neck.html)) with nothing to install. A player's manual ([manual.html](manual.html)) opens from the app's menu (**Menu → Help**).

**To share it with someone,** give them these files in one folder: `guitar_neck.html`, `manual.html`, `LICENSE` and the example configs (`Adom-blues.json`, `C-diatonic.json`, `C-diatonic-7ths.json`, `Keith-open-G.json`, `Kashmir-DADGAD.json`, `Kashmir-DADGAD-bridge.json`, `Kashmir-lessons.json`, `Cowboy-chords.json`, `Bass-5-string-C-diatonic.json`, `Mandolin-G-diatonic.json`, `Banjo-G-diatonic.json`). They open the app by double-clicking it; no install or internet connection is needed.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshot-play-dark.png">
  <img alt="Play view on a phone held sideways: eight chord buttons in one row, with the whole guitar neck below" src="screenshot-play.png">
</picture>

**Play view** (above) shows only the chords and the neck, for use while you play. The **edit view** has the controls for setting them up. A guitar teacher can set up a config and send the file to a student, who loads it and works entirely in Play view.

## Why a Fret Window?

A full neck covered with every note of a scale is sensory overload: dozens of dots, and no clear idea where to put your fingers. When you improvise, you play in one area of the neck at a time.

This app lets you narrow the view to a small **fret window** (for example, frets 4–9 above). Everything outside it is dimmed and hidden, so you see only the notes under your hand. The color coding shows which of those notes are the root, third, fifth, and seventh, the chord tones that sound strongest on each chord.

## A Practice Tool, Not a Real-Time Assistant

This app doesn't listen to you or to a backing track, and it doesn't follow the music by itself. It's a study aid. The goal is for you to **memorize** where the chord tones are, so that eventually you don't need it at all:

1. **Set up:** create one preset per chord in the progression (or per scale you want over each chord), all in the same fret window. Save them as a config so you can reload them later, or start from one of the [example configs](#example-configs).
2. **Study:** step through the presets with `1`–`8` and learn the shapes. Notice where each chord's root, third, fifth, and seventh sit in the window, and how little they move from one chord to the next.
3. **Play with it as a reference (optional):** while playing along with a backing track or a looper, glance at the neck and press `1`–`8` as the chords change to check the target notes for the new chord.
4. **Memorize:** play the changes without looking. When you can follow the chords from memory, move on to a new fret window, key, or progression.

Knowing the target notes for each chord, in the position you're already playing in, is what makes it easier to follow the changes while improvising.

## Getting Started

Open `guitar_neck.html` in any modern web browser (Chrome, Edge, Firefox, Safari). There is nothing to install or build.

**On a phone or small screen:** held sideways, a phone shows the whole neck, with the slider and neck shrunk to fit; held upright, the neck stays full size so the notes are easy to read, scrolls sideways and jumps to your fret window when you pick a slot or let go of a slider handle.

> **Tip for Save/Load folder memory:** Opening `guitar_neck.html` over a local server (for example, `python -m http.server` in this folder and visiting `http://localhost:8000/guitar_neck.html`) allows Chrome/Edge to remember your last Save/Load directory across page refreshes.

## Files

| File | Purpose |
|------|---------|
| [guitar_neck.html](guitar_neck.html) | The entire app: HTML, CSS, and JavaScript in one file |
| [manual.html](manual.html) | The player's manual, opened by **Menu → Help** in the app. A single file with the screenshots embedded; open it in a browser (GitHub shows its source code instead) |
| [Adom-blues.json](Adom-blues.json) | Example config: A dominant blues practice set |
| [C-diatonic.json](C-diatonic.json) | Example config: the diatonic chords of C major |
| [C-diatonic-7ths.json](C-diatonic-7ths.json) | Example config: the diatonic 7th chords of C major |
| [Keith-open-G.json](Keith-open-G.json) | Example config: Keith Richards-style 5-string open G |
| [Kashmir-DADGAD.json](Kashmir-DADGAD.json) | Example config: the *Kashmir* riff in DADGAD |
| [Kashmir-DADGAD-bridge.json](Kashmir-DADGAD-bridge.json) | Example config: *Kashmir*'s descending riff and bridge in DADGAD |
| [Kashmir-lessons.json](Kashmir-lessons.json) | Example lesson pack: both *Kashmir* setups, to load with **Load config** |
| [Cowboy-chords.json](Cowboy-chords.json) | Example config: the eight open "cowboy" chords |
| [Bass-5-string-C-diatonic.json](Bass-5-string-C-diatonic.json) | Example config: the diatonic chords of C major on a 5-string bass |
| [Mandolin-G-diatonic.json](Mandolin-G-diatonic.json) | Example config: the diatonic chords of G major on a mandolin |
| [Banjo-G-diatonic.json](Banjo-G-diatonic.json) | Example config: the diatonic chords of G major on a 5-string banjo in open G |
| [screenshot.png](screenshot.png), [screenshot-dark.png](screenshot-dark.png), [screenshot-play.png](screenshot-play.png), [screenshot-play-dark.png](screenshot-play-dark.png) | Light and dark screenshots used in this README (GitHub shows the one matching your theme) |
| [index.html](index.html) | Forwards the website's main address to `guitar_neck.html` (only needed for the hosted site) |
| [.nojekyll](.nojekyll) | Tells GitHub Pages to publish the files as they are |
| [LICENSE](LICENSE) | The GNU General Public License, version 3 |
| [tools/embed-examples.mjs](tools/embed-examples.mjs) | Builds the example configs into `guitar_neck.html` for its **Menu → Examples** list. Run `node tools/embed-examples.mjs` after changing any of them (the tests fail if they are out of date) |
| [tools/embed-screenshots.mjs](tools/embed-screenshots.mjs) | Copies the screenshots into `manual.html`. Run `node tools/embed-screenshots.mjs` after updating them |
| [tests/](tests/) | Automated Playwright test suite (optional; see [tests/README.md](tests/README.md)) |

---

## Features & Controls

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshot-dark.png">
  <img alt="A minor pentatonic shown only in the frets 5–8 window, with the rest of the neck dimmed" src="screenshot.png">
</picture>

### 1. Root, Type & Tuning
* **Root:** Select the root pitch (`C` through `B`).
* **Type:** Choose from 14 scales/modes and 16 chords (full list below).
* The **Root** and **Type** menus sit inside the selected preset slot (see [Presets](#6-quick-select-presets-18)), so whatever you pick is saved to that slot.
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
* **Labels:** Choose what the dots show: degrees and notes (`1A`), degrees only (`1`, `♭3`, `5`, `♭7`), notes only (`A`), or no labels.
* **Play view:** Shows just the 8 slots and the neck, as large as fits, for playing along. Tap a slot or press `1`–`8` to switch chords; they can't be edited until you click **Edit**. **Load** opens a config file or an example without leaving Play view, and **Undo load** appears for 20 seconds in case it was the wrong one. If a capo, muted strings or another tuning is in use, the top line says so. A phone turned sideways shows the slots in one row with the whole neck below, and the screen stays on where the browser allows it. The app remembers which view you used last.

* **Sharps and flats:** Notes are spelled to suit the scale or chord: E♭ major shows `E♭`, `A♭`, `B♭`, and E major shows `F♯`, `G♯`. For roots with two names (`C♯`/`D♭`), all 8 slots are considered together so that a progression uses one or the other. Some keys properly contain notes such as `E♯` (F♯ major) or `C♭` (G♭ major). Double sharps and flats are shown as the plain note (`A`, not `B♭♭`).
* **Help** (in the **Menu**): Opens `manual.html` in a new tab. It must be in the same folder as the app.
* **Left-handed neck:** This button in the **Menu** mirrors the neck and the fret slider, with the nut on the right and the low E still at the bottom. It's remembered in your browser like the theme, and isn't saved in configs, so a shared config looks right for everyone.
* **Theme (Auto / Light / Dark):** The switch in the **Menu** sets the color theme (the manual uses the same choice). **Auto** (the default) follows your system or browser dark-mode setting; **Light** and **Dark** override it. Your choice is remembered in `localStorage` and is not part of saved config files.

### 3. Color Legend
* **Blue:** Root note (`1`)
* **Red:** Third degree (`3` / `♭3`)
* **Yellow:** Seventh degree (`7` / `♭7`)
* **Teal:** Fifth degree (`5`, including on open/capoed strings) and other fretted scale/chord tones
* **Grey:** Other open-string tones (e.g., `2`, `4`, `6`)
* The colors were chosen to stay distinguishable for the common types of color blindness. With degrees shown (see **Labels**), every dot is also labeled with its role (`1`, `♭3`, `5`, `♭7`), so color is never the only clue.

### 4. Capo (Full & Per-String)
* Click **Capo** to open the capo drawer (hidden when not in use):
  * **All:** Set a standard capo across all 6 strings (`Off` or frets `1–12`).
  * **Per-string selectors:** Set individual capo frets per string for partial/specialty capos (e.g., `0 2 2 2 0 0`).
* Notes behind a capo are hidden, a clamp bar is drawn at the capo fret, and capoed open strings are labeled in place.

### 5. Strings (Mute)
* Click **Strings** to open the strings drawer and turn individual strings on or off. A muted string shows no markers: it is drawn dashed, with an `×` at the nut, as on a chord chart. The button shows how many strings are on (e.g. `Strings 5/6`).
* **Shortcut:** click a string's name beside the nut to mute or unmute it.
* **Bass (low 4):** shows only the low four strings. A 4-string bass in standard tuning (EADG) has the same notes as the guitar's low four strings, an octave lower, so this view works for bass.
* **5-string:** hides the lowest string, for five-string setups such as Keith Richards' open G (**Open G** tuning with the low string removed).
* **All on** turns every string back on. Muted strings are remembered in `localStorage` and saved in config files; they apply to all presets.

### 6. Quick-Select Presets (`1–8`)
* Two rows of 4 preset slots (**1–4** and **5–8**) let you switch chords/scales rapidly while practicing or improvising.
* **Switch:** Click a slot or press keys **`1`–`8`** on your keyboard. The number keys are ignored while Shift, Ctrl, Alt, or Cmd is held, so browser shortcuts like `Ctrl+1` still work.
* **Edit:** The selected slot is highlighted and holds the **Root** and **Type** menus. Changing either one, or the fret region, saves the change to that slot straight away; there is no separate save step. To try something without losing a slot, use a spare slot.
* Presets and the selected slot persist in `localStorage`, as do the tuning and labels.

### 7. Fret Region Slider
* Drag the left and right handles above the fretboard to focus on a specific fret box (`0–15`). This is the main way to use the app; see [Why a Fret Window?](#why-a-fret-window)
* Each preset slot remembers its own fret window, so switching chords can keep you in the same position or move you to a new one.
* Open strings (and capoed open strings) remain visible and labeled even when the fret region is narrowed.
* Click **Full neck** to reset back to `0–15`.

### 8. Save, Load & Reload Configs
These are in the **Menu** at the top right. The name of the current config appears below the neck.
* **Save config:** Exports your tuning, custom tuning, capo setup, muted strings, toggles, fret region, and all 8 preset slots to a `.json` file. Chrome and Edge on a computer let you choose the folder and name; other browsers, which don't offer that to web pages, ask for a name and save to your Downloads folder.
* **Examples:** Loads one of the eight [example configs](#example-configs). They are built into the app, so the menu works even if you only have `guitar_neck.html`. You are asked to confirm first, because an example replaces your tuning, capo, strings and all 8 slots.
* **Load config:** Loads a saved `.json` configuration (existing 4-slot config files are supported and keep defaults for slots `5–8`). It also opens a lesson pack (see [Lessons](#11-lessons-for-teachers)).
* **Reload last:** Re-reads the last saved/loaded config file from disk (or restores the last saved snapshot from `localStorage`), undoing unsaved tweaks.
* **Lessons:** Opens the Lessons panel (see [Lessons](#11-lessons-for-teachers)).

### 9. Transpose
* Click **Transpose** to move all 8 preset slots to a new key together, so a chord progression stays intact (e.g. C–F–G becomes E♭–A♭–B♭).
* The panel reads **Change C to …**, where C is the selected slot's root. Pick the new key and every slot moves by the same distance.
* Then choose what happens to the fret windows (shown with the actual frets for the selected slot):
  * **Stay at frets 4–9** (the default): the windows stay put and the shapes change, so you learn the new key without moving your hand.
  * **Same shapes, frets 7–12:** the windows slide with the key, so the fingerings stay the same. They go up or down, whichever is shorter and fits on the neck; if neither fits every slot, the button is grayed out. Full-neck windows don't move.
* Tuning, capo and muted strings don't change. Open strings can't slide, so open-position shapes need a barre or a capo.
* The button shows how far you've moved (e.g. `Transpose +3`), and **Original key** puts the key and the windows back. The count restarts when you load a config or refresh the page; the transposed slots themselves are remembered.
* To change the key of just one slot, use its **Root** menu.
* The new key is spelled correctly, with sharps or flats as needed (see [Display Toggles](#2-display-toggles)).

---

### 10. Undo & Redo
* **Undo** and **Redo** are at the top of the **Menu**, with a note saying what the last change was (e.g. `slot 3 type`). The menu stays open so you can step back several times. Shortcuts: `Ctrl+Z` and `Ctrl+Shift+Z` (or `Ctrl+Y`), or `Cmd+Z` and `Cmd+Shift+Z` on a Mac.
* They cover slot edits, fret windows, tuning, capo, strings, labels, Transpose, and loading a config, example or lesson. Switching slots isn't a step, but Undo returns to the slot it changes. The theme, the left-handed view and the lesson list aren't included.
* The last 100 changes are kept until you close or refresh the page.

### 11. Lessons (for Teachers)
A teacher can put together a list of lessons and send them all to a student at once, as one file or as a link. The student finds them under **Load** in Play view, ready to tap.

**The teacher** opens **Menu → Lessons**:
* **Add current setup** stores the tuning, capo, strings, labels and all 8 slots as a lesson, under a name you type (such as `Week 3: ii–V–I in C`). The student sees the name.
* Click a lesson's name to load it. **Update** replaces it with the current setup, and **Rename**, **Up**, **Down** and **Remove** do what they say. The list is kept in your browser.
* **Save lesson pack** saves all the lessons in one `.json` file, to send by email or a shared folder.
* **Copy link** copies a web address that holds all the lessons, to paste into a text message or an email. **Share…** (on phones, tablets and some computers) opens the device's share menu. A link from a downloaded copy of the app leads to the website, [boomrbenz.github.io/guitar-neck](https://boomrbenz.github.io/guitar-neck/).

**The student** opens the link, or loads the file with **Load** (in Play view) or **Load config** (in the Menu). The app lists the lessons and asks before adding them. It then opens the first one; **Undo load** goes back. From then on, the lessons are listed under **Load** in Play view, above the examples, until a new pack replaces them.

* The lessons are kept in the browser, so a student who uses a phone and a laptop opens the link on each.
* Links stay short: about 700 characters for 4 lessons. If one gets very long (over 8,000 characters, roughly 40 lessons), the app suggests sending the file instead, as some apps cut off very long links.
* The lessons ride in the part of the link after `#`, which browsers never send to the website. Neither GitHub nor the visit counter sees them.
* Undo doesn't change the lesson list.

## Example Configs

Pick any of these from **Menu → Examples** (or load the file with **Menu → Load config**), then use keys `1`–`8` to step through its presets.

### `Cowboy-chords.json`: the eight open "cowboy" chords
The first chords most guitarists learn, all in open position (window `0–3`, standard tuning). Each preset shows every note of the chord in that window: the familiar open shape is there, along with extra notes you can add or leave out, such as the G on fret 3 of the low E string for a fuller C.

Slots 1–4 are I, IV, V and vi in G, the progression behind countless songs. The rest fill out the other common open-chord keys: A minor (Am, Dm, E), D (D, G, A) and A (A, D, E).

| Slot | Preset | Use |
|------|--------|-----|
| 1 | G | I in G (loads as the active preset) |
| 2 | C | IV in G |
| 3 | D | V in G |
| 4 | Em | vi in G |
| 5 | Am | i in A minor |
| 6 | Dm | iv in A minor |
| 7 | E | V in A minor and A |
| 8 | A | I in A, V in D |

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

### `C-diatonic-7ths.json`: diatonic 7th chords of C major
The same idea as `C-diatonic.json`, one step further: each chord adds its 7th, the sound of jazz and much pop. The window is again frets `4–9`. The 7th shows in yellow, so you can see which note turns each triad into a 7th chord. Only G7, the V chord, has a ♭7, which is what pulls it back to C.

| Slot | Preset | Chord | Roman numeral |
|------|--------|-------|---------------|
| 1 | C Major 7th | Cmaj7 | Imaj7 |
| 2 | D Minor 7th | Dm7 | ii7 |
| 3 | E Minor 7th | Em7 | iii7 |
| 4 | F Major 7th | Fmaj7 | IVmaj7 |
| 5 | G Dominant 7th | G7 | V7 |
| 6 | A Minor 7th | Am7 | vi7 |
| 7 | B Half-dim 7th | Bm7♭5 | viiø7 |
| 8 | C Major scale | | (the parent scale; loads as the active preset) |

### `Keith-open-G.json`: Keith Richards-style 5-string open G
**Open G** tuning with the low string muted (G D G B D, low to high), the five-string setup Keith Richards uses on many Rolling Stones songs. Strumming the open strings gives a G chord, and a barre at fret 5 gives C. Keith's signature move is to add the IV chord on top of either one: the shape on frets 1–2 near the nut turns open G into C, and the same shape on frets 6–7 turns the fret-5 C into F.

The presets cover two positions, for songs in G (such as *Honky Tonk Women*) and songs in C (such as *Brown Sugar*):

| Slot | Preset | Window | Use |
|------|--------|--------|-----|
| 1 | G Major triad | 0–4 | I in G: the open strings (loads as the active preset) |
| 2 | C Major triad | 0–4 | IV in G: the Keith shape on frets 1–2 over open G |
| 3 | D Major triad | 0–4 | V in G |
| 4 | G Mixolydian | 0–4 | Fills in G, with the ♭7 (F) for the ♭VII chord the Stones often use |
| 5 | C Major triad | 5–9 | I in C: the fret-5 barre |
| 6 | F Major triad | 5–9 | IV in C: the Keith shape on frets 6–7 over the barre |
| 7 | G Major triad | 5–9 | V in C |
| 8 | C Blues scale | 5–9 | Riffs and fills in C |

### `Kashmir-DADGAD.json`: the *Kashmir* riff in DADGAD
**DADGAD** tuning, which Jimmy Page uses on Led Zeppelin's *Kashmir*. Almost the whole song sits on a D drone from the open strings, while a line above it climbs a half step at a time from A: A, A♯, B, C. Over the drone that spells D, D augmented, D6 and D7, which are presets 2–5 (the app has no 6th chord type, so preset 4 is B minor 7th, which has the same notes as D6). Every preset uses frets 0–7, so the open strings are in the window.

| Slot | Preset | Window | Use |
|------|--------|--------|-----|
| 1 | D Power chord | 0–7 | The drone the whole song sits on (loads as the active preset) |
| 2 | D Major triad | 0–7 | Start of the riff's climb: A on top |
| 3 | D Augmented triad | 0–7 | The climb's next step: A♯ (B♭) |
| 4 | B Minor 7th | 0–7 | The same notes as D6: the climb reaches B |
| 5 | D Dominant 7th | 0–7 | The top of the climb: C |
| 6 | D Mixolydian | 0–7 | The scale the riff and melody come from |
| 7 | D Blues scale | 0–7 | Fills and improvising over the drone |
| 8 | A Major triad | 0–7 | The sections that move away from D lean on A |

### `Kashmir-DADGAD-bridge.json`: *Kashmir*'s descending riff and bridge
The song's other guitar parts, in the same tuning. In the descending riff, the open A string drones while a line on the G string falls a fret at a time from fret 12 to fret 2, over octaves on D, C, A, G and F. Pressing presets 3 to 8 in order follows it down the neck. Each preset shows the chord a step lands on; some steps pass through notes outside it on the way. The bridge and outro swing between the two chords in presets 1 and 2.

| Slot | Preset | Window | Use |
|------|--------|--------|-----|
| 1 | G Power chord | 0–7 | Bridge and outro, first chord: G and D, with G in the bass (loads as the active preset) |
| 2 | A Major triad | 0–7 | Bridge and outro, second chord: A, with the open D on top |
| 3 | D Major triad | 11–12 | Descending riff, step 1 (Dsus4, then D) |
| 4 | F Major triad | 9–10 | Step 2 |
| 5 | A Minor triad | 9–10 | Step 3 |
| 6 | A Major triad | 6–7 | Step 4 (Asus4, then A) |
| 7 | G Major triad | 4–5 | Step 5 |
| 8 | F Major triad | 2–3 | Step 6; then the bass walks F, E, D on the D string, back into the main riff |

`Kashmir-lessons.json` is a [lesson pack](#11-lessons-for-teachers) with both setups, as "Kashmir 1: main riff" and "Kashmir 2: descending riff and bridge". Load it with **Load config**, and both appear under **Load** in Play view.

### Other instruments: `Bass-5-string-C-diatonic.json`, `Mandolin-G-diatonic.json`, `Banjo-G-diatonic.json`
The same layout as `C-diatonic.json`, set up for three other instruments. The neck always has six strings, so each config uses a **Custom** tuning and turns off the strings the instrument doesn't have (see [Strings](#5-strings-mute)).

| Config | Tuning (low to high) | Key | Window |
|--------|----------------------|-----|--------|
| `Bass-5-string-C-diatonic.json` | B E A D G (lowest row off) | C major | 1–5 |
| `Mandolin-G-diatonic.json` | G D A E (two lowest rows off) | G major | 0–7 |
| `Banjo-G-diatonic.json` | open G: g D G B D (lowest row off) | G major | 0–5 |

On the banjo, the short 5th string starts at fret 5. It is shown as a D string with a capo at fret 5, so its open note (g) appears at fret 5 and the frets above it are correct; its label by the nut reads D.

| Slot | Bass (C) | Mandolin, banjo (G) | Roman numeral |
|------|----------|---------------------|---------------|
| 1 | C | G | I |
| 2 | Dm | Am | ii |
| 3 | Em | Bm | iii |
| 4 | F | C | IV |
| 5 | G | D | V |
| 6 | Am | Em | vi |
| 7 | B° | F♯° | vii° |
| 8 | C Major scale | G Major scale | (the parent scale; loads as the active preset) |

---

## Config File Format

Config files are plain JSON, so you can write or edit them by hand. Pitches are numbers from `0` to `11`:

| `0` | `1` | `2` | `3` | `4` | `5` | `6` | `7` | `8` | `9` | `10` | `11` |
|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|------|------|
| C | C♯/D♭ | D | D♯/E♭ | E | F | F♯/G♭ | G | G♯/A♭ | A | A♯/B♭ | B |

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
| `showDegrees`, `showNames` | booleans | What the **Labels** menu shows |
| `activePreset` | number or `null` | Preset slot to select on load, counted from `0` (slot 1) to `7` (slot 8). When set, that preset's root, type, and fret region replace the top-level values. If `null` (possible in files saved by older versions), the slot matching `root`, `type` and the fret region is selected; if none matches, slot 1 is selected |
| `presets` | list of 8 objects | Each has `root`, `type`, `minFret`, and `maxFret` |

A **lesson pack** (see [Lessons](#11-lessons-for-teachers)) holds several configs, each with a name:

```json
{ "version": 1, "lessons": [ { "name": "Week 1: open chords", "config": { "version": 1, "tuning": "Standard (EADGBe)", "...": "..." } } ] }
```

A lesson link holds the same pack after `#lessons=`, compressed (`z`, then raw DEFLATE) or not (`j`), and then in base64url.

---

## Testing

An automated end-to-end suite lives in [tests/](tests/). It drives the app in your installed Chrome or Edge using `playwright-core`. Setup instructions and a description of what it covers are in [tests/README.md](tests/README.md). In short:

```powershell
cd tests
npm install
npm test
```

The app itself does not depend on anything in `tests/`.

---

## Privacy

The app never sends your settings or presets anywhere; they stay in your browser. Lesson links carry their lessons after the `#`, which browsers never send to the website. The hosted site counts visits anonymously with [GoatCounter](https://www.goatcounter.com) (no cookies, nothing that identifies you; it records the page, the referring site, the browser and screen size, and the country, which is worked out from the IP address; the IP address itself is not stored). The online version is served by GitHub Pages, which may log requests as described in [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). The counter runs only on `boomrbenz.github.io`, so a downloaded copy counts nothing and never goes online.

---

## Disclaimer

Guitar Neck Visualization is a free learning tool, provided **as is**, without any warranty of any kind, express or implied, including any warranty that it is accurate, fit for a particular purpose, or free of errors. You use it at your own risk. To the fullest extent permitted by law, the author is not liable for any loss or damage arising from its use or from being unable to use it, including lost settings, lessons or files. Nothing here limits any right that the law where you live does not allow to be limited.

---

## License

Copyright © 2026 boomrbenz.

Guitar Neck Visualization, its manual and the example configs are free software: you can redistribute and/or modify them under the terms of the [GNU General Public License](LICENSE) as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.

In short: anyone may use, copy, change and share it, even commercially, but anyone who distributes it or a modified version must include the license and make the full source available under the same terms. It is provided as is, **without any warranty**; see [LICENSE](LICENSE) for the full terms.
