# Small Element Handles (SMG-47) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A small selected element can always be dragged from its centre, because its resize handles no longer cover it.

**Architecture:** A new pure function, `ShapeGeometry.controlBox`, returns the box on which the handles are placed: the real box for large elements, a larger one for small elements. `SelectionLayer.refresh()` places the handles on that box and draws the outline on the real one. The resize maths and `ShapeGeometry.handlePoints` stay as they are.

**Tech Stack:** plain browser JavaScript, Jest with jsdom, no new dependency.

**Spec:** board card SMG-47 (cause reproduced in the browser on 2026-12-23).

## Global Constraints

- Branch `feat/wood-table-redesign` only, no worktree. Stage files by name. Never commit `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`.
- No `Co-Authored-By` trailer. No code comments except JSDoc on public functions. English identifiers.
- Run `npm run stamp` after any edit in `js/`, before the commit, and stage `index.html`.
- Lint and tests run only through the `gate-runner` agent, never while a browser agent is running. No code edits while a browser agent is running. The server on :8765 is not started or stopped.
- The full suite runs only in Task 2.
- The touch area of every handle stays 44px. `css/canvas.css` does not change.
- `handlePoints`, `resizeFromHandle`, `scaleFromCentre`, `pinPoint` and `separatePoint` do not change.
- Saved data, print and PNG export do not change.

## Decisions

All sizes are on-screen pixels, zoom included. "Half" means half of the element's width or height.

1. **Free centre.** No visible resize handle has its centre closer than 44px to the element's centre, measured on the larger of the horizontal and vertical distances. Each touch area reaches 22px, so a 44x44px zone stays free.
2. **Corner handles only** (photos, kit pieces, badges, letterings):
   - `halfWidth' = max(halfWidth, min(44, 88 - halfHeight))`
   - `halfHeight' = max(halfHeight, min(44, 88 - halfWidth))`
   - There is no jump while resizing. Nothing changes when width + height is 176px or more, so an 88x88px piece and a 300x40px lettering keep today's handles.
3. **Corner and side handles** (shapes): `reach = 44 / max(|cos r|, |sin r|)`, `halfWidth' = max(halfWidth, reach)`, `halfHeight' = max(halfHeight, reach)`. Unrotated shapes with both sides at 88px or more do not change. At 45 degrees the limit is 125px.
4. **Stage edges.** `pinPoint` can push a moved handle back over the element. Such a handle is hidden. In the simulation at least 2 corner handles, or 4 shape handles, always stay visible.
5. **The handle being dragged is never hidden.** Hiding it releases the pointer capture, and `PointerDrag` treats that as a cancel and restores the old size. It is hidden after the gesture ends.
6. **Rotate, delete and change photo** start from the enlarged box and also keep clear of the element's centre. This applies only when the box was enlarged.
7. **Stickers, tapes and texts** have no resize handles and do not change.

**Accepted limits**
- While a small kit piece, photo, badge or lettering grows, the handle trails behind the pointer, because it starts farther from the centre. The size still follows the drag.
- For a small shape at the stage edge a side handle can lie under a corner handle. The corner handle wins.
- The element itself keeps its real touch area: a 17px piece must still be touched on the piece. Zooming in makes it easier.
- Deselecting with Esc or with a tap on the cork is a separate request.

The rules were simulated with the real geometry module on 46,656 combinations of size, rotation, position and stage. For elements under 88px, handles closer than 44px to the centre went from 29,276 cases to 0 with corner handles, and from 30,816 to 0 with shapes.

## Review Focus

1. Shrinking an element with a handle near the stage edge: the drag must not stop or restore the old size. Task 1, test `the dragged handle stays visible`.
2. An element in a corner of the sheet: it can still be moved and enlarged. Task 1, test `handles pinned over a small element are hidden`.
3. A small rotated element: the centre is free at every angle. Task 1, geometry property test.
4. Zooming in after shrinking: handles return to the real corners and hidden ones reappear. Task 1, test `zooming in brings the handles back`.
5. A small photo with the change photo button: a press on the centre does not open the file picker. Task 1, test `the controls of a small photo keep clear of its centre`.

---

### Task 1: Handles outside small elements

**Files:**
- Modify: `js/shape-geometry.js` (new function after `handlePoints`, line 240, and the `api` object)
- Modify: `js/selection-layer.js` (`refresh`, line 77; `attachGesture`, line 206)
- Modify: `index.html` (stamp only)
- Test: `tests/shape-geometry.test.js`, `tests/selection-layer-kinds.test.js`, `tests/selection-layer.test.js`

**Interfaces:**
- Consumes: `toPixels(box, sheet)`, `minTouchDistance` (44), `handlePoints(box, sheetRect)`.
- Produces: `ShapeGeometry.controlBox(box, sheetRect, hasSideHandles) -> box`. It returns the same object when nothing changes, otherwise a copy with new `widthPct` and `heightPct`. As in `handlePoints`, `heightPct` is in sheet-width units.

- [ ] **Step 1: Write the failing geometry tests** in `tests/shape-geometry.test.js`, `describe('controlBox')`, with `sheetRect = { left: 0, top: 0, width: 1000, height: 700 }`

| Box (`widthPct` x `heightPct`, rotation) | `hasSideHandles` | Expected |
|---|---|---|
| 8.8 x 8.8, 0 | false | the same object (`toBe`) |
| 30 x 4, 0 | false | the same object |
| 3.5 x 3.5, 0 | false | 8.8 x 8.8 |
| 12 x 2, 0 | false | 12 x 5.6 |
| 8.8 x 8.8, 0 | true | the same object |
| 2 x 2, 0 | true | 8.8 x 8.8 |
| 2 x 2, 45 | true | 12.4451 x 12.4451 |
| 30 x 4, 0 | true | 30 x 8.8 |

  Property test, for both modes: widths and heights 10, 35, 60, 87, 120, 200px, rotations 0 to 345 in steps of 15. For each handle in `handlePoints(controlBox(...), sheetRect)`, `Math.max(|dx|, |dy|)` from the box centre is at least `44 - 1e-6`. Use the 4 corners when `hasSideHandles` is false, all 8 points when it is true.

- [ ] **Step 2: Write the failing layer tests**

  In `tests/selection-layer-kinds.test.js` (sheet 700x466, stage 700x500, kit piece from `addKitPiece('animals', 'ground')`, geometry set on the element data and followed by `window.SelectionLayer.refresh()`):
  - `a small kit piece leaves its centre free`: `xPct 50, yPct 50, widthPct 5`. Handle centres: nw (306, 189), ne (394, 189), se (394, 277), sw (306, 277). The outline is still 35px wide.
  - `handles pinned over a small element are hidden`: `xPct 3, yPct 5, widthPct 5`. `nw.hidden` is true; ne, se and sw are visible. The rotate handle and the delete button are at least 44px from (21, 23.3).
  - `the dragged handle stays visible`: `xPct 5, yPct 10, widthPct 30`. Press nw at (22, 22), move to (33, 43): `widthPct` is 5 and `nw.hidden` is false. After `pointerup`, `widthPct` is still 5 and `nw.hidden` is true.
  - `a small kit piece still grows from its handle`: `xPct 50, yPct 50, widthPct 5`. Drag se from (394, 277) to (438, 321): `widthPct` is close to 10, centre unchanged, one undo step.
  - `zooming in brings the handles back`: `xPct 3, yPct 5, widthPct 5`, then sheet rect 2800x1864 and `refresh()`. No handle is hidden and se is at (154, 163.2).
  - `the controls of a small photo keep clear of its centre`: photo with a source, `widthPct 5`, at (50, 50), (3, 5) and (97, 95). The rotate handle, the delete button and `.photo-change-btn` are at least 44px from the photo centre.
  - `a large kit piece keeps its handles`: `widthPct 30`. Handle centres equal `handlePoints` of the real box and none is hidden.

  In `tests/selection-layer.test.js`:
  - `a small shape leaves its centre free`: circle at (50, 50), `widthPct 5, heightPct 5`. All 8 handles are visible and at least 44px from the centre on the larger axis.

- [ ] **Step 3: Run the three files and confirm the failures**

  Run: `npx jest tests/shape-geometry.test.js tests/selection-layer.test.js tests/selection-layer-kinds.test.js --maxWorkers=1`
  Expected: the `controlBox` tests and the small-element tests fail. `a large kit piece keeps its handles` and `a small kit piece still grows from its handle` pass already: they guard behaviour that must not change. If an expected number is wrong, stop and report it. Do not adapt the number to the code.

- [ ] **Step 4: Implement `controlBox`** in `js/shape-geometry.js` with the formulas of Decisions 2 and 3, JSDoc included, and export it.

- [ ] **Step 5: Implement the layer change** in `js/selection-layer.js`
  - `refresh()`: handles, rotate, delete and extra buttons use `handlePoints(controlBox(...))`. The outline uses `handlePoints(box)`. `hasSideHandles` is `descriptor.handles === 'sides'`. With `handles: 'none'`, use the real box.
  - When `controlBox` returned an enlarged box: set `hidden` on every handle whose placed point is closer than 44px (tolerance 1e-6) to the element's centre on the larger axis, except the handle being dragged. Add the element's centre and only the visible handles to `placedPoints`.
  - Otherwise every handle gets `hidden = false` and `placedPoints` is built as today.
  - `attachGesture`: remember the control element from `onStart` until `onEnd` or `onCancel`, clear it before the last `refresh()`, and call `refresh()` in `onEnd` before `notifyChange()`.
  - Update the JSDoc of `refresh()`.

- [ ] **Step 6: Run the tests of Step 3 again.** Expected: all pass, with no change to existing assertions.

- [ ] **Step 7: Stamp, lint and related tests**

  Run: `npm run stamp`, then through `gate-runner`: `npm run lint`, `npx jest --findRelatedTests js/shape-geometry.js js/selection-layer.js --maxWorkers=1`, and by name `age-badge`, `asset-versions`, `desktop-touch-action`, `editor-pointer`, `export-print-hides-selection-ui`, `final-review-fixes`, `kit-piece`, `layer-buttons`, `lettering`, `photo-frames`, `photo-frames-editor`, `shape-panel`, `shapes-render`, `single-selection`, `stage`, `undo-drag-snapshots`.
  Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git add js/shape-geometry.js js/selection-layer.js index.html tests/shape-geometry.test.js tests/selection-layer.test.js tests/selection-layer-kinds.test.js
git commit -m "fix(selection): keep resize handles off small elements so they can be moved (SMG-47)"
```

### Task 2: Verification and publishing

**Files:** none, unless a check fails.

- [ ] **Step 1: Final review** of the Task 1 commit by a fresh reviewer. Fix every Critical and Important finding, then have the fix reviewed.

- [ ] **Step 2: Browser check** with the `browser` agent on :8765, at 1366x657 with the mouse and at 390x844 with emulated touch. Start from `C:\Users\Mara\AppData\Local\Temp\smg-repro\caseC.js` and `caseC2.js`.
  - Kit piece at 5%, small badge, photo, lettering, and circle at minimum size: a drag from the centre moves the element and leaves its size unchanged.
  - The same elements can be enlarged, rotated and deleted.
  - The same in the four corners of the sheet, and with the sheet zoomed.
  - Shrinking a piece near the stage edge in one drag: the size is kept on release.
  - A small photo: pressing its centre does not open the file picker.
  - A large element: handle positions equal those of commit `2c1ff8c`.
  - No console errors.

- [ ] **Step 3: Full gates** through `gate-runner`, after the browser agent ends: `npm run lint` and `npx jest --maxWorkers=1`. Expected: all pass, at least 93 suites, more than 1696 tests.

- [ ] **Step 4: Record and publish.** Update MEMORY.md and Archivist, then push the branch, fast-forward `main` and push it. Approval of this plan covers this push only when Steps 1 to 3 are green.

- [ ] **Step 5: Board.** Add evidence to SMG-47, tick only the DoD items that have proof, move it to in-review and comment in Italian with the owner's tests for phone and computer.
