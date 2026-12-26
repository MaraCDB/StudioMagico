# Sticker Drag from the Panel (SMG-42) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every item of the Sticker panel can be dragged onto the sheet with a mouse or a finger and lands where it is released, while tap, click and keyboard keep working as today.

**Architecture:** `js/pointer-drag.js` gets an optional start condition, so one gesture engine can wait and see whether a press becomes a drag. `js/editor.js` gets an optional placement on its four insertion methods and one function that turns client coordinates into a sheet point. The sticker tool in `js/tools.js` joins the two and owns the preview, the release rules and the click guard. CSS `touch-action` lets the browser separate scrolling from dragging.

**Tech Stack:** plain browser JavaScript and CSS, Jest with jsdom, no new dependency and no new script file.

**Spec:** `docs/superpowers/specs/2026-12-26-sticker-drag-design.md` (commit 6755733). Read it before any task.

## Global Constraints

- Branch `feat/wood-table-redesign`, no worktree, no other branch.
- `PointerDrag` callers that do not pass the start condition behave exactly as today.
- Without a placement, the four insertion methods behave as today: position, size, selection, return value.
- The panel stays open and still during the drag and after the release. No visual hint, no long press.
- Only `.sticker-grid` changes layout or `touch-action`. The other strips keep theirs.
- Keep `.layer-handle:active` and `overflow: hidden` on `#selection-layer` in `css/canvas.css`.
- English identifiers. No code comments, except JSDoc on public functions.
- Code first, then its tests, then one run of the named suites before the commit. No red-green loop.
- After any change in `js/` or `css/`: `npm run stamp`, then stage `index.html`.
- Stage files by name. Never stage `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG` or `wizard_cards/`.
- No `Co-Authored-By` trailer that names Claude or Anthropic.
- Lint and tests run only through the `gate-runner` agent, never while a browser agent is working. Shell commands that contain the word "jest" are blocked by a hook: use `npm test -- <files>`. `--findRelatedTests` finds nothing in this repo: name the suites.
- The server on port 8765 is already running: do not start or stop it.

## Decisions taken in this plan

- **`lostpointercapture`:** ignored only when it comes from a descendant of the gesture target, and only for gestures that use the start condition. The spec says "only from the element that owns the gesture". A captured element that is removed fires the event on `document`, and that must still cancel.
- **`onEnd` receives `{dx, dy}`** as a second argument, for the 16 px rule. Existing callers ignore it.
- **The preview goes on `body`.** Fullscreen is requested on `document.documentElement` (`js/fullscreen.js:59`), so the preview stays visible there.
- **Preview z-index 1100:** above the frame (1000) and the header menu (1050), below the rotate hint (1150) and the modals (1160).

## Review Focus

1. A drop on top of an element already on the sheet must insert (Task 4, "drop on an existing sticker").
2. A mouse button released outside the browser window must not leave a preview stuck to the pointer (Task 4, "move without buttons").
3. A release outside the window, where a zoomed sheet still extends, must insert nothing (Task 2, "no element at the point").
4. If the panel closes between the press and the first move, no drag starts and the next drag works (Task 4, "panel closed before the first move").
5. An emoji dropped on the sheet edge must stay whole inside the sheet, also when zoomed (Task 2, "clamped at the edges").

---

### Task 1: Optional start condition in PointerDrag

**Files:**
- Modify: `js/pointer-drag.js:18-76`, `js/pointer-drag.js:96-101` (`isActive` documentation)
- Modify: `index.html` (only through `npm run stamp`)
- Test: `tests/pointer-drag.test.js`

**Interfaces:**
- Produces: handler `shouldStart?: (event: PointerEvent, delta: {dx: number, dy: number}) => boolean` in `PointerDrag.attach(target, handlers)`.
- Produces: `onEnd?: (event: PointerEvent, delta: {dx: number, dy: number}) => void`, for every gesture.

- [ ] **Step 1: Implement the start condition**

With `shouldStart`, `pointerdown` registers the gesture as `activeGesture` with its four window listeners, but does not call `onStart`, `preventDefault` or `setPointerCapture`. Then:

- Each move of the same pointer with a button pressed calls `shouldStart(event, {dx, dy})`, with the distance from `pointerdown`. The first `true` calls `onStart(event)`, then `setPointerCapture`, then `onMove(event, {dx, dy})` for that same move.
- `onStart` returning `false` at that point drops the gesture silently.
- Up, cancel, a move with `buttons === 0`, and `cancelActive()` before the start release the gesture and call no handler.
- `lostpointercapture` is ignored when `event.target !== target && event.target instanceof root.Node && target.contains(event.target)`. The `Node` check is needed because `contains(window)` throws. Gestures without `shouldStart` keep today's handling.

Update the JSDoc of `attach` with both handler signatures. `isActive` documentation becomes "true while a gesture is running or waiting for its start condition".

- [ ] **Step 2: Add the tests**, in a new `describe('PointerDrag with a start condition')` with its own `target`, containing a child `inner`, and `shouldStart: jest.fn((event, { dy }) => Math.abs(dy) >= 6)`

| Test | Assertions |
|---|---|
| the press alone starts nothing | `down.defaultPrevented` false, `setPointerCapture` and `onStart` not called, `isActive()` true |
| the first accepted move starts the drag | after moves with dy 3 and dy 10: `onStart` once, `onMove` once with `{ dx: 0, dy: 10 }`, `setPointerCapture` called once |
| later moves do not ask again | after the start, a move with dy 1 calls `onMove` again and `shouldStart` no more |
| a release before the start is silent | no `onStart`, `onEnd` or `onCancel`; `isActive()` false |
| a cancel before the start is silent | the same, after `pointercancel` |
| `cancelActive` before the start is silent | the same; a later move does not call `onStart` |
| a move without buttons before the start ends the gesture | the same; a later press and accepted move starts normally |
| `onStart` false drops the gesture | `onMove` and `onEnd` not called, `isActive()` false |
| the end reports the distance | `onEnd.mock.calls[0][1]` equals `{ dx: 4, dy: 20 }` |
| lost capture of a descendant is ignored | started gesture, `lostpointercapture` on `inner`: `onCancel` not called, `isActive()` true |
| lost capture on the target or on `document` cancels | `test.each`, started gesture: `onCancel` once |
| suspended ignores the press | `setSuspended(true)`, press and move: `shouldStart` not called |

In the existing `describe`, add two tests: `onEnd` receives `{ dx, dy }`, and without `shouldStart` a lost capture from a child still cancels. The existing tests stay unchanged.

- [ ] **Step 3: Stamp and run**

Run: `npm run stamp`
Run (gate-runner): `npm run lint`, then `npm test -- tests/pointer-drag.test.js tests/stage.test.js tests/editor-pointer.test.js tests/selection-layer.test.js tests/undo-drag-snapshots.test.js tests/asset-versions.test.js`
Expected: lint exits 0, every suite passes.

- [ ] **Step 4: Commit**

```bash
git add js/pointer-drag.js index.html tests/pointer-drag.test.js
git commit -m "feat(gestures): let a drag wait for a start condition (SMG-42)"
```

---

### Task 2: Placement and sheet point in the editor

**Files:**
- Modify: `js/editor.js:1020` (`addSticker`), `:1790` (used, not changed), `:1882` (`addKitPiece`), `:1981` (`addAgeBadge`), `:2005` (`_createBadgeData`), `:2161` (`addLettering`)
- Modify: `index.html` (only through `npm run stamp`)
- Create: `tests/sticker-placement.test.js`

**Interfaces:**
- Produces, on `window.editor`, with `placement` always `{xPct: number, yPct: number}`, the centre in sheet percent:
  - `addSticker(emoji, placement?)`, returns nothing as today
  - `addKitPiece(kitId, piece, placement?)`
  - `addLettering(text, style, colorIndex, placement?)`
  - `addAgeBadge(value, placement?)`, where `placement.widthPct` stays optional, default 16
  - `sheetPointFromClient(clientX: number, clientY: number): {xPct: number, yPct: number} | null`

- [ ] **Step 1: Add the placement to the four methods**

- `addKitPiece` and `addLettering`: default parameter `{ xPct: 50, yPct: 50 }`.
- `_createBadgeData(value, { xPct = 50, yPct = 50, widthPct = 16 } = {})`. The other caller, line 345, passes complete recipe badges and is not affected.
- `addSticker`: still created at `x: 45, y: 45`. With a placement, it is then centred: read the size with `_topLeftElementBox('stickers', id)` (layout pixels, so zoom does not matter), convert the centre to the top-left corner, and clamp `x` to `0..max(0, 100 - width)` and `y` to `0..max(0, 100 - height)`. Both sizes are percentages of their own sheet side: the box's `heightPct` refers to the sheet width, so take the height as `2 * (box.yPct - data.y)`. Write `data.x`, `data.y`, `style.left` and `style.top`.
- One `saveSnapshot()` per insertion, as today. Update the JSDoc of the four methods. Translate the Italian JSDoc of `addSticker`.

- [ ] **Step 2: Add `sheetPointFromClient`**

Returns `null` when the rectangle of `#card-canvas` has no width or height, when the point is outside it, or when `document.elementFromPoint(clientX, clientY)` is not inside `#canvas-wrapper` (this includes `null`). Otherwise the percentages come from that rectangle.

- [ ] **Step 3: Write `tests/sticker-placement.test.js`**

Setup as `openEditor` in `tests/undo-drag-snapshots.test.js`, with sheet rectangle `{ left: 100, top: 50, right: 500, bottom: 650, width: 400, height: 600 }`. Layout sizes come from `offsetWidth` and `offsetHeight` getters on `window.HTMLElement.prototype`: `#card-canvas` 400x600, `.sticker-el` 60x60 (15% by 10%), everything else 0.

```js
test.each([
  ['centred on the point', { xPct: 50, yPct: 50 }, { x: 42.5, y: 45 }],
  ['clamped at the edges, top left', { xPct: 0, yPct: 0 }, { x: 0, y: 0 }],
  ['clamped at the edges, bottom right', { xPct: 100, yPct: 100 }, { x: 85, y: 90 }],
])('an emoji is %s', (name, placement, expected) => {
  window.editor.addSticker('A', placement);
  const [sticker] = window.APP_STATE.stickers;
  expect(sticker.x).toBeCloseTo(expected.x, 5);
  expect(sticker.y).toBeCloseTo(expected.y, 5);
  const element = document.querySelector('.sticker-el');
  expect(parseFloat(element.style.left)).toBeCloseTo(expected.x, 5);
  expect(parseFloat(element.style.top)).toBeCloseTo(expected.y, 5);
});
```

Other tests:

| Test | Assertions |
|---|---|
| a zoomed sheet gives the same emoji position | sheet rectangle three times larger, placement 100/100: `x` 85, `y` 90 |
| an emoji without placement | `x` 45, `y` 45 |
| kit piece, lettering and badge take the placement | `test.each`, `{ xPct: 20, yPct: 70 }`: the stored item has those values; the badge has `widthPct` 16 |
| kit piece, lettering and badge without placement | 50/50 |
| one undo removes a placed element | `test.each` over the four kinds: after `editor.undo()` its list is empty |
| selection is the same as for a tap | after a placed kit piece `selectedKitPieceId` is its id; after a placed emoji `selectedStickerId` is unchanged |
| a point on the sheet | `sheetPointFromClient(200, 500)` equals `{ xPct: 25, yPct: 75 }`, with `elementFromPoint` returning `#card-canvas` |
| a point on a zoom button over the sheet | `elementFromPoint` returns a child of `.zoom-controls`: same result |
| a point outside the rectangle | `(50, 500)`: `null` |
| the panel is above the sheet | point inside the rectangle, `elementFromPoint` returns `#panel-sticker`: `null` |
| no element at the point | point inside the rectangle, `elementFromPoint` returns `null`: `null` |
| a sheet without size | empty rectangle: `null` |

- [ ] **Step 4: Stamp and run**

Run: `npm run stamp`
Run (gate-runner): `npm run lint`, then `npm test -- tests/sticker-placement.test.js tests/sticker-kit-tabs.test.js tests/sticker-stacking.test.js tests/age-badge.test.js tests/lettering.test.js tests/kit-piece.test.js tests/selection-layer-kinds.test.js tests/asset-versions.test.js`
Expected: lint exits 0, every suite passes, existing tests unchanged.

- [ ] **Step 5: Commit**

```bash
git add js/editor.js index.html tests/sticker-placement.test.js
git commit -m "feat(editor): insert stickers at a given point of the sheet (SMG-42)"
```

---

### Task 3: Scroll axis, landscape grid and preview style

**Files:**
- Modify: `css/editor.css:485-592`, `css/mobile.css:279-292` (new rule after it), `css/mobile.css:494` (landscape block)
- Modify: `index.html` (only through `npm run stamp`)
- Create: `tests/helpers/css-rules.js`, `tests/sticker-grid-css.test.js`

**Interfaces:**
- Produces: class `.sticker-drag-preview`, used by Task 4 for an element whose `left` and `top` are the pointer's client coordinates in px.

- [ ] **Step 1: `css/editor.css`**

- `.sticker-grid`: add `touch-action: pan-y`.
- `.sticker-item > *`: `pointer-events: none`.
- `.sticker-drag-preview`: `position: fixed; z-index: 1100; display: grid; place-items: center; font-size: 24px; line-height: 1; pointer-events: none; transform: translate(-50%, -50%) scale(1.5);`. No background, border, transition or animation.

- [ ] **Step 2: `css/mobile.css`, portrait.** After the shared strip rule, which stays unchanged:

```css
body[class*="mode-editor-"] #toolbar .sticker-grid:not([hidden]) {
  touch-action: pan-x;
}
```

Keep `:not([hidden])` here and below: it gives the specificity of the shared rule, and without it the hidden grids would show.

- [ ] **Step 3: `css/mobile.css`, landscape block**

```css
body[class*="mode-editor-"] #toolbar #panel-sticker:not([hidden]) {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

body[class*="mode-editor-"] #toolbar .sticker-grids {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-height: 0;
}

body[class*="mode-editor-"] #toolbar .sticker-grid:not([hidden]) {
  flex: 0 1 auto;
  flex-wrap: wrap;
  align-content: flex-start;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-mask-image: none;
  mask-image: none;
  touch-action: pan-y;
}
```

- [ ] **Step 4: Tests.** `tests/helpers/css-rules.js` exports `mediaBlock(css, query)` and `ruleBody(css, selector)`, with the logic of the same functions in `tests/desktop-touch-action.test.js`. Leave the existing copies in the other test files. In `tests/sticker-grid-css.test.js`:

| Test | Assertions |
|---|---|
| desktop | `.sticker-grid` in `editor.css` has `touch-action: pan-y` |
| portrait | in the first mobile block the new rule has `touch-action: pan-x` and no `flex-wrap` |
| landscape | in the block `@media screen and (orientation: landscape) and (max-height: 500px)` the rule has `flex-wrap: wrap`, `overflow-y: auto`, `mask-image: none` and `touch-action: pan-y` |
| the landscape panel does not scroll | `#panel-sticker:not([hidden])` has `overflow: hidden` there |
| the other strips are unchanged | the shared `:is(.sticker-grid, .color-palette, .color-grid, .bg-palette, .tape-preview-grid, .shape-grid, .font-grid):not([hidden])` rule still has `flex-wrap: nowrap` and `touch-action: pan-x pan-y` (match the full text, `ruleBody` splits on commas) |
| inner content | `.sticker-item > *` has `pointer-events: none` |
| preview | `position: fixed`, `pointer-events: none`, `z-index: 1100`, no `transition` or `animation` |

- [ ] **Step 5: Stamp and run**

Run: `npm run stamp`
Run (gate-runner): `npm run lint`, then `npm test -- tests/sticker-grid-css.test.js tests/desktop-touch-action.test.js tests/wizard-text-centering.test.js tests/mobile-shell.test.js tests/editor-tools-chrome.test.js tests/no-legacy-style.test.js tests/chrome-no-emoji.test.js tests/asset-versions.test.js`
Expected: lint exits 0, every suite passes.

- [ ] **Step 6: Commit**

```bash
git add css/editor.css css/mobile.css index.html tests/helpers/css-rules.js tests/sticker-grid-css.test.js
git commit -m "feat(stickers): scroll the panel on one axis and wrap it in phone landscape (SMG-42)"
```

---

### Task 4: Drag in the sticker tool

**Files:**
- Modify: `js/tools.js:112-308` (`window.tools.sticker`)
- Modify: `index.html` (only through `npm run stamp`)
- Create: `tests/sticker-panel-drag.test.js`

**Interfaces:**
- Consumes: `shouldStart` and the `onEnd` delta (Task 1), the placements and `editor.sheetPointFromClient` (Task 2), `.sticker-drag-preview` (Task 3), `editor._blurActiveTextContent()`, `LayoutMode.getMode()` which returns `'desktop' | 'mobile' | 'mobile-landscape'`.
- Produces: nothing for later tasks.

- [ ] **Step 1: Insertion with a placement.** Rename `_handleItemClick(item)` to `_insertItem(item, placement)` and pass the placement to the four editor methods. Without a placement the calls keep today's exact arguments: `tests/sticker-kit-tabs.test.js` checks that `addLettering` receives three. Kit item images get `draggable="false"`; the tab icons do not change.

- [ ] **Step 2: Start rule.** In `_bindPanelEvents`, attach `PointerDrag` to each `.sticker-item`. `shouldStart` returns true when all of these hold:

- the panel exists, is open and contains the item;
- `Math.hypot(dx, dy) >= 6`;
- the pointer is a mouse, or the movement across the scroll axis is strictly larger than the movement along it. The scroll axis is horizontal in mode `'mobile'` and vertical in the other modes. Pen follows the touch rule.

- [ ] **Step 3: Preview.** `onStart` calls `editor._blurActiveTextContent()` and creates `this._dragPreviewEl`; `onMove` moves it.

- A `div` on `body` with `aria-hidden="true"`, class `sticker-drag-preview` plus the item's classes other than `sticker-item` (the image and badge size rules depend on them), and clones of the item's child nodes.
- Width and height from the item's `offsetWidth` and `offsetHeight`, not from its rectangle: the hover style scales the item.
- Copy the inline `--ui-kit-accent` when the item has it.
- `left` and `top` are `clientX` and `clientY` in px.

- [ ] **Step 4: Release.** `onEnd(event, {dx, dy})` removes the preview, then applies the spec's rules in this order:

1. The item contains `document.elementFromPoint(clientX, clientY)`: return.
2. `point = editor.sheetPointFromClient(clientX, clientY)`. No point and `Math.hypot(dx, dy) <= 16`: return.
3. Arm the click guard. With a point, `_insertItem(item, point)`.

The click guard is a one-shot capture listener for `click` on `window` that calls `stopImmediatePropagation()` and `preventDefault()`. A `setTimeout(0)` removes it if no click came.

- [ ] **Step 5: Cancel.** `onCancel` removes the preview. `_setOpen(false)` and `destroy()` call `PointerDrag.cancelActive()` only while `this._dragPreviewEl` exists, because `closeAllExcept` also closes this panel during gestures that belong to other elements. `destroy()` does it before removing the panel.

- [ ] **Step 6: Write `tests/sticker-panel-drag.test.js`**

Setup: `openEditor` from `tests/sticker-kit-tabs.test.js`, copied with `width` and `height` options, then `tools.sticker._setOpen(true)`. Sheet rectangle as in Task 2. `document.elementFromPoint` is stubbed in every test. `afterEach` calls `PointerDrag.cancelActive()`. A helper `dragTo(item, { to, over, pointerType })` presses at (800, 300), moves to `to` and releases there, with `elementFromPoint` returning `over`.

```js
test.each([
  ['desktop', 'mouse', [0, 6], true],
  ['desktop', 'mouse', [-6, 0], true],
  ['desktop', 'mouse', [3, 4], false],
  ['desktop', 'touch', [-10, 0], true],
  ['desktop', 'touch', [0, 10], false],
  ['portrait', 'touch', [0, -10], true],
  ['portrait', 'touch', [-10, 0], false],
  ['portrait', 'touch', [10, -10], false],
  ['portrait', 'pen', [-10, 0], false],
  ['landscape', 'touch', [-10, 0], true],
  ['landscape', 'touch', [0, -10], false],
])('%s, %s, move %j: preview %s', (layout, pointerType, [dx, dy], starts) => {
  const { document } = openPanel(viewports[layout]);
  const item = document.querySelector('[data-emoji]');
  firePointer(item, 'pointerdown', { clientX: 200, clientY: 200, pointerType });
  firePointer(item, 'pointermove', { clientX: 200 + dx, clientY: 200 + dy, pointerType });
  expect(document.querySelector('.sticker-drag-preview') !== null).toBe(starts);
});
```

`viewports`: desktop 1280x800, portrait 390x844, landscape 844x390.

| Test | Assertions |
|---|---|
| each kind lands at the release point | `test.each` over the four kinds, release at (200, 500) over `#card-canvas`: one item, centre 25/75 (emoji `x` 25, `y` 75, size 0 in jsdom), no preview left, panel open |
| drop on an existing sticker | `over` is a `.sticker-el`: inserted |
| one undo removes a dropped sticker | after `editor.undo()` the list is empty |
| the preview follows the pointer | after a move to (300, 200): `left` `300px`, `top` `200px`, `aria-hidden` `true`, parent is `body` |
| the preview shows the item's content | piece: contains the `img`; badge: contains the `svg` and has the item's `--ui-kit-accent`; no `sticker-item` class |
| a text being edited is closed at the start | spy on `editor._blurActiveTextContent`: not called at the press, called once at the start (jsdom cannot focus a contenteditable) |
| released outside the sheet | nothing in any list, undo stack length unchanged, no preview |
| released under the panel with a zoomed sheet | point inside the sheet rectangle, `over` is `#panel-sticker`: nothing inserted |
| released on the starting item | no insertion from the release; a click on the item right after inserts one |
| released in the gap within 16 px | move of (0, 12), `over` is the grid: a click right after inserts one |
| released off the sheet at more than 16 px | a click on the item right after inserts nothing |
| a mouse drop inserts once | a click on the item right after the release: still one sticker |
| the click after a drop does not close the panel | a click on `#editor` right after the release: panel open |
| Enter right after a touch drop | wait one `setTimeout(0)`, then `item.click()`: two stickers |
| `pointercancel` | no preview, nothing inserted |
| move without buttons | after the start, a move with `buttons: 0`: no preview, nothing inserted, `PointerDrag.isActive()` false |
| closing the panel during a drag | `_setOpen(false)`: no preview; the later release inserts nothing |
| destroying the tool during a drag | `destroy()`: no preview, `isActive()` false |
| closing the panel does not cancel another gesture | drag of a `.sticker-el` on the sheet running, `_setOpen(false)`: `isActive()` true |
| panel closed before the first move | press, `_setOpen(false)`, move: no preview; release, reopen, new drag inserts |
| kit images are not natively draggable | every `.sticker-item-piece img` has `draggable="false"` |

- [ ] **Step 7: Stamp and run**

Run: `npm run stamp`
Run (gate-runner): `npm run lint`, then `npm test -- tests/sticker-panel-drag.test.js tests/sticker-placement.test.js tests/pointer-drag.test.js tests/sticker-kit-tabs.test.js tests/panel-close-rule.test.js tests/mobile-shell.test.js tests/editor-tools-chrome.test.js tests/no-legacy-style.test.js tests/chrome-no-emoji.test.js tests/asset-versions.test.js`
Expected: lint exits 0, every suite passes.

- [ ] **Step 8: Commit**

```bash
git add js/tools.js index.html tests/sticker-panel-drag.test.js
git commit -m "feat(stickers): drag stickers from the panel to the sheet (SMG-42)"
```

---

### Task 5: Verification and publication

**Files:** none, unless the checks find a defect.

- [ ] **Step 1: Review the whole diff** from the plan commit to HEAD against the spec and this plan. Fix Critical and Important findings before going on. No security review: the change touches no route, token, user text or external call.

- [ ] **Step 2: Browser check** with a new `browser` agent, using real pointer input: mouse at 1440x900, touch through CDP at 390x844, 844x390 and 1024x768 (desktop layout).
  - Drag an emoji, a kit piece, a lettering and the badge, at fit zoom and zoomed in: the centre is under the release point, one Annulla removes it, the panel stays open and the sheet does not move.
  - The preview follows the pointer above panel, toolbar and header, also in fullscreen. With the mouse no text gets selected and no native image drag starts.
  - Scroll the stickers along their axis: they scroll, no preview flashes, nothing is inserted.
  - Tap and click insert one element. Enter on a focused item inserts one, also right after a drag.
  - Release on the toolbar, on the header, on the panel and outside the sheet: nothing is inserted, no undo step.
  - Landscape grid at 844x390, 667x375, 740x360 and 932x430: 5 items per row, letterings on one line, last row fully reachable in every tab, no fade on the right edge, close button and tabs in place.
  - The colour, shape, tape, background and font strips scroll as before in both phone orientations.
  - No console errors.

- [ ] **Step 3: Full gates** with `gate-runner`, after the browser agent has finished: `npm run lint`, then `npm test -- --maxWorkers=1`.
Expected: lint exits 0 and the whole suite passes. The baseline on `a286e9c` is 93 suites and 1753 tests; this plan adds 3 suites. The repo has no build or type check.

- [ ] **Step 4: Save the state** in the project memory and in Archivist `sticker-panel-drag`.

- [ ] **Step 5: Publish**, only if Steps 1 to 3 are all green: push `feat/wood-table-redesign`, fast-forward `main` to it and push `main`. Check that the live site serves the new asset versions.

- [ ] **Step 6: Board.** Move SMG-42 to `in-review` with commits, tests and browser evidence, and a comment with the owner's test steps on phone and computer, including drags near 45 degrees in landscape. If those annoy the children, the fallback is approach 3 of the spec.
