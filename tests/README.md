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

1. **Defaults, Help & Label Toggles:** Verifies the page title (`Guitar Neck Visualization`), that **Help** opens `manual.html` in a new tab, 15 frets, and all 4 combinations of `Degrees` and `Note names`.
2. **512-Case Combinatorial Matrix:** Tests 4 tunings (including `Custom…`) × 4 capo setups (off, full, partial, mixed) × 4 fret regions (`0–15`, `5–8`, `15–15`, `0–0`) × 8 scales/chords.
3. **Preset Slots (`1–8`), Editing & Persistence:** Clicks a slot, edits its Root, Type and fret region in place, verifies the change is auto-saved to that slot only (other slots untouched), tests keyboard shortcuts `1–8`, and `localStorage` persistence of the slots and the selected slot across page reloads.
4. **Muted Strings:** Tests the Strings drawer (per-string toggles, **Bass (low 4)**, **5-string**, **All on**), clicking string labels on the neck, muted strings combined with capos, `localStorage` persistence, and inclusion in saved configs.
5. **Config Load, Legacy Compatibility & Reload:** Loads a legacy 4-slot `.json` config (without `capos`, `customTuning` or `mutedStrings`), verifies slots `1–4` load and `capos` and muted strings reset cleanly, mutates state, and verifies **Reload last** restores the config. Also loads configs with no selected slot (`activePreset: null`) and checks that the matching slot is selected, or slot 1 (left unchanged) if none matches.
6. **Examples Menu:** Checks that the configs built into the page match the seven `.json` files on disk (run `node tools/embed-examples.mjs` if not), that Cancel in the confirmation changes nothing, that each example loads fully, and that **Reload last** returns to the last example.
7. **150-Step Seeded Random-Walk Fuzzing:** Executes 150 randomized UI transitions (including random muted strings) and checks DOM/SVG/music-theory invariants (dot positions, no dots on muted strings, capo exclusions, open-string 5th coloring, capo bars, control states, the selected slot holding the Root/Type menus and matching the view, and zero `pageerror` / `console.error` events) after every step.
8. **Phone Layouts:** Opens the app at phone size, upright (390×844) and sideways (844×390), and checks that the page is no wider than the screen, the slider and neck scale (the whole neck fits sideways; upright it scrolls at the minimum scale), the selected slot's Type menu has room, and a fret window at the high end of the neck is scrolled into view with both handles visible.
