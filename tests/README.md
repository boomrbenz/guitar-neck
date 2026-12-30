# Guitar Neck Visualization — Test Suite

Automated end-to-end and invariant tests for [../guitar_neck.html](../guitar_neck.html) using `playwright-core` and your locally installed Chrome or Edge browser.

> The main app (`guitar_neck.html`) has **no dependency** on this folder; `tests/` and `node_modules/` are only used to run automated verification.

## Prerequisites

* **Node.js** (tested on v26.1.0)
* **Google Chrome** or **Microsoft Edge** installed on the machine

If `node_modules/` is not present yet, install dependencies from this folder:

```powershell
cd tests
npm install
```

## Running the Tests

```powershell
cd tests
npm test
```

## What `test_guitar_neck.mjs` Covers

1. **Defaults, Help & Labels:** Verifies the page title (`Guitar Neck Visualization`), that **Help** opens `manual.html` in a new tab, 15 frets, and all 4 choices in the labels menu.
2. **512-Case Combinatorial Matrix:** Tests 4 tunings (including `Custom…`) × 4 capo setups (off, full, partial, mixed) × 4 fret regions (`0–15`, `5–8`, `15–15`, `0–0`) × 8 scales/chords.
3. **Preset Slots (`1–8`), Editing & Persistence:** Clicks a slot, edits its Root, Type and fret region in place, verifies the change is auto-saved to that slot only (other slots untouched), tests keyboard shortcuts `1–8`, and `localStorage` persistence of the slots and the selected slot across page reloads.
4. **Muted Strings:** Tests the Strings drawer (per-string toggles, **Bass (low 4)**, **5-string**, **All on**), clicking string labels on the neck, muted strings combined with capos, `localStorage` persistence, and inclusion in saved configs.
5. **Config Load, Legacy Compatibility & Reload:** Loads a legacy 4-slot `.json` config (without `capos`, `customTuning` or `mutedStrings`), verifies slots `1–4` load and `capos` and muted strings reset cleanly, mutates state, and verifies **Reload last** restores the config. Also loads configs with no selected slot (`activePreset: null`) and checks that the matching slot is selected, or slot 1 (left unchanged) if none matches.
6. **Menu & Examples:** Checks that the menu opens, closes after an action, on Escape and on a click elsewhere, and stays open while choosing a theme. Checks that the configs built into the page match the eight `.json` files on disk (run `node tools/embed-examples.mjs` if not), that Cancel in the confirmation changes nothing, that the menu also works in an embedded preview (where browser pop-ups are blocked), that each example loads fully, and that **Reload last** returns to the last example.
7. **Transpose:** Moves the C major and open G examples to all 12 keys, with the windows staying put and with the same shapes. Checks that every slot shifts by the same interval, that the setup doesn't change, that sliding keeps exactly the same shapes, and that **Original key** restores everything. Also checks known results, windows that don't fit, full-neck windows, capos, editing a window after sliding, persistence, and that loading a config resets the count.
8. **Saving:** With no save window available (as in Safari and Firefox), checks that **Save config** asks for a name, that Cancel saves nothing, that the file and its contents are right, and that unsafe characters are replaced. With one available, checks that it is used instead.
9. **Note Spelling:** Compares the labels on the neck with known spellings of scales and chords, checks the slot names of a diatonic progression in all 12 keys, and checks that every scale and chord on every root names each note at the right pitch.
10. **Undo & Redo:** Makes one change of each kind and checks the note, that Undo and Redo restore every step exactly (including the config name after loading an example), the keyboard shortcuts, that switching slots isn't a step, that a new change clears Redo, that dragging a slider is one step, and the 100-step limit. The random walk below is also undone and redone in full.
11. **Left-Handed Neck:** Checks that every dot, fret and label is an exact mirror image with readable text, that the slider handles drag and respond to arrow keys in the right direction, that the choice is remembered but stays out of configs and Undo, and that it scrolls correctly on a phone. Half of the random walk below runs left-handed.
12. **Play View:** Checks that only the slots and neck show, that slots and keys `1`–`8` switch while Undo and the string shortcut do nothing, the status line, that **Load** opens examples and files (with and without the browser's file window) and **Undo load** reverses them, that a bad file changes nothing, that the view is remembered and the screen is kept on, and that the whole view fits without scrolling on a phone held sideways.
13. **Lessons:** For each example, loads it as a teacher's file, switches to Play view and reopens the app, and checks that everything (tuning, capo, strings, labels, name and the notes on the neck) comes back the same.
14. **Lesson Packs & Links:** A teacher adds, renames, reorders, updates and removes lessons, then sends them as a link (copied, or shown for copying by hand when there is no clipboard) and as a saved file. Students open the link (compressed and plain), and load the file with **Load config**, and the test checks the offer and its Cancel, that the lessons and the first lesson arrive exactly, that the address is cleared and nothing is offered again on refresh, that **Load** in Play view lists the lessons above the examples, Undo, replacing an existing list, a link opened while the app is open, a damaged link, and that names show as plain text.
15. **Hostile Configs & Security Policy:** Opens a lesson link whose chord, scale and tuning names are ones every JavaScript object inherits (such as `constructor` and `toString`), and checks that the app falls back to safe values, still draws the neck, and still works after a refresh and with slots already damaged in storage. Also checks that the app and the manual carry the same Content Security Policy, that the visit counter script is a fixed version with an integrity hash, that nothing the app does breaks the policy, and that a request to another website is refused.
16. **150-Step Seeded Random-Walk Fuzzing:** Executes 150 randomized UI transitions (including random muted strings) and checks DOM/SVG/music-theory invariants (dot positions, no dots on muted strings, capo exclusions, open-string 5th coloring, capo bars, control states, the selected slot holding the Root/Type menus and matching the view, and zero `pageerror` / `console.error` events) after every step.
17. **Window Resizing:** With visible scroll bars, checks at many window sizes that the neck settles instead of flickering, and that no `ResizeObserver` errors appear.
18. **Phone Layouts:** Opens the app at phone size, upright (390×844) and sideways (844×390), and checks that the page is no wider than the screen, the slider and neck scale (the whole neck fits sideways; upright it scrolls at full size), the selected slot's Type menu has room, and a fret window at the high end of the neck is scrolled into view with both handles visible. Also checks, in light and dark, that every control is at least 44px tall on touch screens, that text has a contrast of at least 4.5:1, and that note labels fit inside their dots.
