# v-signature: robustness fixes, events and pressure: design

**Status:** approved 2026-12-07
**Size:** small change (one library file, its type definitions, tests and docs)

## Why

v-signature is the most used of the maintainer's packages (about 220 npm downloads a month). It already has a rich feature set (brush presets, velocity-sensitive strokes, watermark, guideline, autocrop, SVG/PNG/JPEG export, undo/redo, `toData`/`fromData`, live demo). What it lacks is robustness: several real bugs, and `test.js` is a demo script with no assertions, so nothing guards against regressions. The goal is to make it dependable for production use (forms, React/Vue apps, tablets), then add a few features that make it more attractive.

## Goals

Fix these bugs, each with a test that fails before the fix:

1. **Multi-touch and right-click.** Every `pointerdown` restarts the current stroke, so a second finger or palm discards the stroke being drawn, and right-click draws. Only the primary pointer may start or continue a stroke; ignore non-primary pointers and mouse buttons other than the main one.
2. **`destroy()` leaves listeners attached.** Pointer and button listeners are anonymous and never removed, so a destroyed pad keeps drawing and leaks in SPAs. `destroy()` must remove every listener `init()` added.
3. **`toData()` returns the internal array.** Callers can mutate the signature. Return a deep copy.
4. **`fromData()` accepts any array.** Invalid data draws garbage or throws. Validate: an array of strokes, each an array of points with finite numeric `x` and `y`. Invalid input is rejected (returns `false`, leaves the pad unchanged); valid input returns `true`.
5. **Resizing does not scale the signature.** Strokes keep old coordinates and get clipped when the pad shrinks. When the logical size changes and strokes exist, scale stroke coordinates proportionally to the new size.

Add these features:

6. **Undoable `clear()`.** Clearing a non-empty pad can be undone: `undo()` after `clear()` restores all strokes. Redo after that clears again.
7. **Events API.** `on(event, cb)` supports `'begin'`, `'end'` and `'change'`, with any number of listeners per event, and returns the pad for chaining. Add `off(event, cb)`. The existing `onBegin`/`onEnd` config callbacks and `on('change')` keep working.
8. **Stylus pressure.** When a pointer event has `pointerType === 'pen'` and a pressure value between 0 and 1, factor it into the stroke width. Mouse and touch behave as today. Controlled by a new option `pressure` (default `true`), so it can be turned off.
9. **Real tests** using Node's built-in test runner (`node --test`) with small fake canvas/DOM objects. `npm test` runs them; the old demo script is no longer the test.

## Non-goals

- Pixel-level rendering tests or a real browser in CI (possible later with Playwright).
- React/Vue wrappers, typed signatures, new brush presets.
- Changing the drawing algorithm, export output or existing defaults.

## Anti-goals

- Breaking existing users: every current option, method and callback keeps working with the same defaults.
- Adding runtime dependencies (the "zero dependencies" pitch stays true). Dev dependencies are also avoided.

## Constraints

- Plain ES modules, no build step; `src/v-signature.js` is the library.
- `src/v-signature.d.ts` must be updated for every public API change.
- CI runs `npm test` on Node 18, 20, 22 and 24, so the test runner usage must work on Node 18.

## Approaches considered

- **A. Node's built-in test runner with fake canvas/DOM objects (chosen).** No dependencies, fast, matches the zero-dependency pitch. Cannot check pixels, but every bug above is about logic.
- **B. jsdom.** More realistic DOM events, but adds a dev dependency and still fakes the canvas.
- **C. Playwright in a real browser.** Most realistic, including pixels, but heavy (about 100 MB) and slow in CI. Deferred.

The maintainer picked A.

## Left to the builder

- The exact pressure-to-width formula (keep it gentle, so pen strokes look like today's at medium pressure).
- How the fake DOM is structured, as long as tests stay readable.
- Whether the old demo `test.js` is removed or kept as an example (it must not be the test).
- README and `docs.html` wording for the new APIs; CHANGELOG-style notes in the README if there is no CHANGELOG.
