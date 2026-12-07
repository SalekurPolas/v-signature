# v-signature Robustness, Events and Pressure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix five real bugs in v-signature and add undoable clear, a multi-listener events API and stylus pressure, all covered by real automated tests.

**Architecture:** All library changes stay in `src/v-signature.js` (one class, no build step) with matching updates to `src/v-signature.d.ts`. Tests use Node's built-in runner (`node --test`) against a small fake DOM/canvas in `tests/helpers/fake-dom.js`, driving the pad through dispatched pointer events like a browser would.

**Tech Stack:** Plain ES modules, Node `node:test` + `node:assert/strict`, no dependencies.

**Spec:** `docs/superpowers/specs/2026-12-07-robustness-events-pressure-design.md`

## Global Constraints

- No runtime or dev dependencies.
- Every existing option, method and callback keeps working with the same defaults (`onBegin`, `onEnd`, `on('change')`, `onChange`, `toData`, `fromData`, `undo`, `redo`, `clear`, exports).
- Tests must run on Node 18, 20, 22 and 24 with `npm test`.
- Update `src/v-signature.d.ts` in the same task as any public API change.
- Commits use Conventional Commits and carry only the maintainer as author (no co-author lines).

## Review Focus

- A pen reporting `pressure: 0` (common for unsupported hardware): width is unchanged, not zero. Test in Task 8.
- `fromData([])`: valid, empties the pad, returns `true`. Test in Task 4.
- Resize while hidden (0×0 rect): strokes are not scaled to zero. Test in Task 5.
- `destroy()` called twice: no error. Test in Task 3.
- A listener that calls `off()` on itself during an emit: the other listeners for that emit still run. Test in Task 7.

---

## File Structure

- Modify: `src/v-signature.js`: all behaviour changes.
- Modify: `src/v-signature.d.ts`: public types.
- Create: `tests/helpers/fake-dom.js`: fake `document`, `window`, canvas, 2D context and input element.
- Create: `tests/pointer.test.js`, `tests/lifecycle.test.js`, `tests/data.test.js`, `tests/resize.test.js`, `tests/history.test.js`, `tests/events.test.js`, `tests/pressure.test.js`.
- Delete: `test.js` (demo script with no assertions).
- Modify: `package.json` (`"test": "node --test"`), `README.md`, `docs.html`.

`node --test` with no arguments finds `tests/**/*.test.js` on Node 18 through 24. Do not pass a directory or glob (behaviour differs between versions).

---

### Task 1: Test harness

**Files:**
- Create: `tests/helpers/fake-dom.js`
- Create: `tests/pointer.test.js` (smoke test only in this task)
- Delete: `test.js`
- Modify: `package.json` scripts.test

**Interfaces:**
- Produces: `setupDom({ width = 300, height = 150, dpr = 1 } = {}) => { input, canvas, ctx, makeButton() }`. Installs `globalThis.document` (`querySelector` returns `null`, `createElement('canvas')` returns a new fake canvas), `globalThis.window` (`devicePixelRatio`, `addEventListener`/`removeEventListener` recording into `window.listeners`), and deletes `globalThis.ResizeObserver`.
- Produces: fake element API used by all later tasks: `el.addEventListener(type, fn)`, `el.removeEventListener(type, fn)`, `el.listenerCount(type) => number`, `el.dispatch(type, props) => void` (calls listeners with `{ preventDefault() {}, target: el, ...props }`), `el.style` (plain object), `el.parentNode.insertBefore()`.
- Produces: fake canvas extras: `canvas.setRect(width, height)` changes what `getBoundingClientRect()` returns (`{ left: 0, top: 0, width, height }`); `canvas.width`/`canvas.height` settable numbers; `setPointerCapture()` no-op; `toDataURL()` returns `'data:image/png;base64,FAKE'`; `getContext('2d')` returns the same `ctx`.
- Produces: `ctx` is a Proxy: any method call is recorded in `ctx.calls` as `[name, ...args]` and returns `undefined`; property sets are stored. `ctx.reset()` empties `calls`.
- Produces: `pointer(canvas, type, { x, y, id = 1, primary = true, button = 0, pointerType = 'mouse', pressure = 0.5 })` helper that dispatches `{ clientX: x, clientY: y, pointerId: id, isPrimary: primary, button, pointerType, pressure }`.
- Produces: `drawStroke(canvas, points, opts)` helper: `pointerdown` at the first point, `pointermove` for each following point, `pointerup` at the last, all with the same `opts`.

- [ ] **Step 1: Write the smoke test** in `tests/pointer.test.js`:

```js
test('draws one stroke from pointer events', () => {
    const { input, canvas } = setupDom();
    const pad = new vSignature(input, { canvas });
    drawStroke(canvas, [[10, 10], [20, 20], [30, 25]]);
    assert.equal(pad.strokes.length, 1);
    assert.equal(pad.isEmpty(), false);
    assert.equal(input.value, 'data:image/png;base64,FAKE');
});
```

- [ ] **Step 2: Set `"test": "node --test"`, delete `test.js`, run `npm test`.** Expected: FAIL until the helper exists.
- [ ] **Step 3: Implement `tests/helpers/fake-dom.js`** per the Interfaces block.
- [ ] **Step 4: Run `npm test`.** Expected: 1 passing test, 0 failing.
- [ ] **Step 5: Commit** `test: add node test runner with fake canvas and DOM`.

---

### Task 2: Only the primary pointer draws (bug 1)

**Files:** Modify `src/v-signature.js` (`init` pointer listeners, `startDrawing`, `draw`, `stopDrawing`), Test `tests/pointer.test.js`.

**Interfaces:**
- Consumes: Task 1 helpers.
- Produces: `this._activePointerId` (number | null). `stopDrawing(e?)` accepts an optional event; calling it with no argument still ends the stroke (back-compat).

- [ ] **Step 1: Write failing tests**
  - `second finger does not discard the current stroke`: `pointerdown` id 1 at (10,10), `pointermove` id 1 at (20,20), `pointerdown` id 2 `primary: false` at (50,50), `pointermove` id 1 at (30,30), `pointerup` id 1. Assert `pad.strokes.length === 1` and `pad.strokes[0].length === 3`.
  - `pointerup from another pointer does not end the stroke`: `pointerdown` id 1, `pointerup` id 2 `primary: false`, `pointermove` id 1, `pointerup` id 1. Assert one stroke of 2 points.
  - `right click does not draw`: `drawStroke(canvas, [[1,1],[5,5]], { button: 2 })`. Assert `pad.isEmpty()`.
  - `stopDrawing() with no event still finishes the stroke`.
- [ ] **Step 2: Run `npm test`.** Expected: the first three FAIL.
- [ ] **Step 3: Implement.** In `startDrawing`: return if `e.isPrimary === false`, if `e.pointerType === 'mouse' && e.button !== 0`, or if already drawing; set `_activePointerId = e.pointerId`. In `draw`: return if `e.pointerId !== this._activePointerId` (when both are defined). Pass the event to `stopDrawing` from the `pointerup`/`pointercancel` listeners; ignore it if its `pointerId` differs from `_activePointerId`; reset `_activePointerId` to `null` when the stroke ends.
- [ ] **Step 4: Run `npm test`.** Expected: all pass.
- [ ] **Step 5: Commit** `fix: ignore secondary pointers and non-primary mouse buttons`.

---

### Task 3: `destroy()` removes every listener (bug 2)

**Files:** Modify `src/v-signature.js` (`init`, `destroy`), Test `tests/lifecycle.test.js`.

**Interfaces:**
- Produces: private `this._domListeners` array of `[target, type, handler]` and `_listen(target, type, handler)` which adds the listener and records it. `init()` registers every canvas, button and window listener through `_listen`.
- Produces: after `destroy()`, `this.isDrawing === false` and pointer events no longer change the pad.

- [ ] **Step 1: Write failing tests**
  - `destroy removes canvas, button and window listeners`: create the pad with `clear`, `undo`, `redo`, `save` buttons from `makeButton()`; call `destroy()`; assert `canvas.listenerCount(t) === 0` for `pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `pointerleave`, `pointerenter`; each button's `listenerCount('click') === 0`; `window.listeners.resize` is empty.
  - `destroyed pad ignores drawing`: `destroy()`, then `drawStroke(...)`; assert `pad.isEmpty()`.
  - `destroy twice does not throw`.
- [ ] **Step 2: Run `npm test`.** Expected: the first two FAIL.
- [ ] **Step 3: Implement** `_listen` and make `destroy()` remove all recorded listeners, empty `_domListeners`, disconnect the ResizeObserver and set `isDrawing = false`.
- [ ] **Step 4: Run `npm test`.** Expected: all pass.
- [ ] **Step 5: Commit** `fix: remove all event listeners on destroy`.

---

### Task 4: Safe `toData()` and validated `fromData()` (bugs 3 and 4)

**Files:** Modify `src/v-signature.js` (`toData`, `fromData`), `src/v-signature.d.ts` (`fromData(data): boolean`), Test `tests/data.test.js`.

**Interfaces:**
- Produces: `toData(): Point[][]` returns a deep copy. `fromData(data: unknown): boolean` returns `true` and loads valid data, or returns `false` and leaves the pad unchanged. Valid means: an array; every stroke is an array; every point is an object with finite numeric `x` and `y`.

- [ ] **Step 1: Write failing tests**
  - `toData returns a copy`: draw a stroke, `const d = pad.toData(); d[0][0].x = 999; d.push([])`; assert `pad.strokes[0][0].x !== 999` and `pad.strokes.length === 1`.
  - `fromData round-trips`: draw two strokes, `const d = pad.toData()`, new pad, `assert.equal(pad2.fromData(d), true)`, `assert.deepEqual(pad2.toData(), d)`.
  - `fromData rejects invalid data and keeps the pad`: draw a stroke, then for each of `null`, `'x'`, `[1]`, `[[{ x: 'a', y: 1 }]]`, `[[{ x: NaN, y: 1 }]]`, `[[{ y: 1 }]]`: `assert.equal(pad.fromData(bad), false)` and `pad.strokes.length === 1`.
  - `fromData([]) empties the pad`: returns `true`, `pad.isEmpty()`.
- [ ] **Step 2: Run `npm test`.** Expected: copy and reject tests FAIL.
- [ ] **Step 3: Implement** with a private `_isValidData(data): boolean`.
- [ ] **Step 4: Run `npm test`.** Expected: all pass.
- [ ] **Step 5: Commit** `fix: copy data in toData and validate input in fromData`.

---

### Task 5: Scale strokes when the pad is resized (bug 5)

**Files:** Modify `src/v-signature.js` (`resize`), Test `tests/resize.test.js`.

**Interfaces:**
- Consumes: `canvas.setRect(width, height)` from Task 1.
- Produces: when the logical size changes and strokes exist, every stored point's `x` is multiplied by `newWidth / oldWidth` and `y` by `newHeight / oldHeight`. Logical size = canvas pixel size / devicePixelRatio. No scaling when the old logical size is 0 or when only the device pixel ratio changed. Point `width` values are not scaled.

- [ ] **Step 1: Write failing tests**
  - `shrinking the pad scales strokes`: `setupDom({ width: 400, height: 200 })`, draw a stroke through (200, 100), `canvas.setRect(200, 100)`, `pad.resize()`; assert the same point is now (100, 50).
  - `hidden pad does not scale strokes`: draw, `canvas.setRect(0, 0)`, `pad.resize()`; points unchanged.
  - `same size does not change strokes`: `pad.resize()` twice; points unchanged.
- [ ] **Step 2: Run `npm test`.** Expected: the first test FAILS.
- [ ] **Step 3: Implement** in `resize()`: read the old logical size before updating `canvas.width`/`height`, then scale stored strokes and redo-stack strokes before `_redraw()`.
- [ ] **Step 4: Run `npm test`.** Expected: all pass.
- [ ] **Step 5: Commit** `fix: scale the signature when the pad is resized`.

---

### Task 6: Undoable `clear()`

**Files:** Modify `src/v-signature.js` (`startDrawing`, `stopDrawing`, `undo`, `redo`, `clear`, `fromData`, constructor), `src/v-signature.d.ts`, Test `tests/history.test.js`.

**Interfaces:**
- Produces: private undo stack `this._history` of entries `{ type: 'stroke' }` or `{ type: 'clear', strokes: Point[][] }`. `redoStack` becomes an array of `{ type: 'stroke', stroke: Point[] }` or `{ type: 'clear', strokes: Point[][] }`. Update its type in the `.d.ts` as `HistoryEntry[]`.
- Behaviour: finishing a stroke pushes `{ type: 'stroke' }` and empties `redoStack`. `clear()` on a non-empty pad pushes `{ type: 'clear', strokes: <previous strokes> }`, empties `strokes` and `redoStack`. `clear()` on an empty pad changes no history. `undo()` of a `stroke` entry pops the last stroke into `redoStack`; undo of a `clear` restores its strokes. `redo()` reverses each. `fromData()` empties both stacks.

- [ ] **Step 1: Write failing tests**
  - `undo after clear restores the signature`: two strokes, `clear()`, `undo()`; `strokes.length === 2`.
  - `redo after undoing clear clears again`: continue, `redo()`; `isEmpty()`.
  - `history across clear`: stroke A, `clear()`, stroke B; `undo()` → only B removed (`isEmpty()`); `undo()` → A back (`strokes.length === 1`).
  - `stroke undo/redo still works`: 2 strokes, `undo()` → 1, `redo()` → 2.
  - `clear on empty pad adds no history`: `clear()`, `undo()`; still empty, no throw.
  - `undo after fromData does nothing`: `fromData(d)` with two strokes, `undo()`, `pad.strokes.length === 2`.
- [ ] **Step 2: Run `npm test`.** Expected: the clear tests FAIL.
- [ ] **Step 3: Implement** per the behaviour above.
- [ ] **Step 4: Run `npm test`.** Expected: all pass.
- [ ] **Step 5: Commit** `feat: make clear undoable`.

---

### Task 7: Events API

**Files:** Modify `src/v-signature.js` (constructor, `on`, new `off`, `_emit`, `startDrawing`, `stopDrawing`, `_updateValue`, `clear`), `src/v-signature.d.ts`, Test `tests/events.test.js`.

**Interfaces:**
- Produces: `on(event: 'begin' | 'end' | 'change', cb): this` and `off(event, cb?): this` (without `cb`, removes all listeners for the event). Unknown event names are ignored and still return `this`.
- Produces: private `_emit(event, ...args)` that iterates over a copy of the listener list. `begin` receives the pointer event; `end` receives nothing; `change` receives the data URL or `null` (same as today).
- Back-compat: `onBegin`/`onEnd` config callbacks and the `onChange` property are still called, once per event, in addition to `on()` listeners.

- [ ] **Step 1: Write failing tests**
  - `multiple change listeners all fire`: two `on('change')` listeners, draw a stroke; each called once with `'data:image/png;base64,FAKE'`.
  - `begin and end fire once per stroke`: counts equal 1 after one stroke.
  - `off removes one listener`: `off('change', a)`; draw; `a` not called, `b` called.
  - `off without callback removes all`.
  - `on returns the pad`: `assert.equal(pad.on('change', () => {}), pad)`.
  - `listener removing itself does not skip others`: `a` calls `pad.off('change', a)`; `b` still called on that emit.
  - `config onBegin/onEnd still called`.
- [ ] **Step 2: Run `npm test`.** Expected: the new-API tests FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test`.** Expected: all pass.
- [ ] **Step 5: Commit** `feat: support multiple listeners and begin/end events`.

---

### Task 8: Stylus pressure

**Files:** Modify `src/v-signature.js` (defaults, `draw`), `src/v-signature.d.ts` (`pressure?: boolean`), Test `tests/pressure.test.js`.

**Interfaces:**
- Produces: option `pressure` (default `true`). When on, and `e.pointerType === 'pen'` and `0 < e.pressure <= 1`, the width from `_resolvePenParams` is multiplied by `0.5 + e.pressure` (so 0.5 = unchanged, 1.0 = 1.5×, 0.1 = 0.6×) before it is stored in `point.width`. `lastWidth` keeps the unscaled width, so smoothing is unaffected.

- [ ] **Step 1: Write failing tests** (style `'gel'` gives a constant base width equal to `lineWidth`, so use `{ style: 'gel', lineWidth: 2 }`):
  - `firm pen pressure widens the stroke`: `pointerType: 'pen', pressure: 1` → last point `width === 3`.
  - `light pen pressure narrows the stroke`: `pressure: 0.1` → `width` ≈ `1.2`.
  - `pressure 0 is ignored`: `pressure: 0` → `width === 2`.
  - `mouse ignores pressure`: `pointerType: 'mouse', pressure: 1` → `width === 2`.
  - `pressure option can be turned off`: `{ pressure: false }`, pen at `pressure: 1` → `width === 2`.
- [ ] **Step 2: Run `npm test`.** Expected: the first two FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test`.** Expected: all pass.
- [ ] **Step 5: Commit** `feat: use stylus pressure for stroke width`.

---

### Task 9: Documentation

**Files:** Modify `README.md`, `docs.html`.

- [ ] **Step 1: Update `README.md`:** add `pressure` to Configuration Options; document `on('begin' | 'end' | 'change')`, `off()`, undoable `clear()`, `fromData()` returning a boolean and `toData()` returning a copy; add a "Testing" line (`npm test`).
- [ ] **Step 2: Update `docs.html`** with the same API changes wherever it lists methods and options.
- [ ] **Step 3: Run `npm test`.** Expected: all pass.
- [ ] **Step 4: Commit** `docs: document events, pressure and undoable clear`.
