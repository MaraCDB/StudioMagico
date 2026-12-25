# Bookmark Ground Size (SMG-43) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the bookmark (`segnalibro`) sheet a kit ground enters at 300% of the sheet width and can be resized up to 400%, so it is in proportion with the other kit pieces.

**Architecture:** `js/editor.js` gets one function that returns the insertion width and the resize limits of a kit piece from the sheet format and the piece name. `addKitPiece` and the `kitPieces` selection descriptor both read it. In `js/selection-layer.js` the optional `scaleLimits` of a descriptor changes from a fixed object to a function of the element id, because two pieces of the same kind can now have different limits.

**Tech Stack:** plain browser JavaScript, Jest with jsdom, no new dependency.

**Spec:** board card SMG-43 (cause reproduced in the browser on 2026-12-25, sizes chosen by the owner the same day).

## Measurements

Kit piece width is a percentage of the sheet width, every `ground.webp` is 2400x400 (6:1), and the bookmark sheet is 220x660. Measured with the Animals kit at 390x844 and 1366x657:

| Ground width | Height on the 660px sheet | Share of the sheet height |
|---|---|---|
| 30% (insertion today) | 11px | 1.67% |
| 130% (maximum today) | 48px | 7.22% |
| 300% (new insertion) | 110px | 16.67% |
| 400% (new maximum) | 147px | 22.22% |

At 300% and 400% the four corner handles, the rotate control and the delete control were all reachable in both viewports.

## Global Constraints

- Branch `feat/wood-table-redesign`, no worktree, no other branch.
- The new sizes apply only when the format is `segnalibro` and the piece is `ground`. Every other piece and every other format keeps insertion 30 and limits 5 to 130.
- The minimum width stays 5 everywhere.
- Photos, badges and letterings keep the default limits, 5 to 95.
- The `.layer-handle:active` rule in `css/canvas.css` stays as it is.
- English identifiers. No code comments, except documentation of public functions.
- After any change in `js/` or `css/`: `npm run stamp`, then stage `index.html`.
- Stage files by name. Never stage `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG` or `wizard_cards/`.
- No `Co-Authored-By` trailer that names Claude or Anthropic.
- Lint and tests run only through the `gate-runner` agent, never while the browser agent is working. Shell commands that contain the word "jest" are blocked by a hook: use `npm test -- ...`.
- The server on port 8765 is already running: do not start or stop it.

## Out of Scope

- The ground still enters at the centre of the sheet and in front of the other pieces.
- The transparent rows below the drawing in some `ground.webp` files (26% of the height for Animals) stay: the child drags the ground slightly past the bottom edge.
- Grounds already placed in saved projects keep their width. They can now be enlarged up to 400%.
- Custom-size (`libero`) sheets keep the current sizes, even when they are narrow.

## Review Focus

1. A ground placed before this change, at 130% or less, must grow up to 400% on the bookmark (Task 1, resize test).
2. A new ground must shrink smoothly from 300%, with no jump to 130% on the first move (Task 1, shrink test).
3. Other pieces on the bookmark must still stop at 130% (Task 1, hero test).
4. Ground on every other format must still enter at 30% (Task 1, format test).
5. A ground wider than the sheet must be cut at the sheet edge in the print view and in the PNG (Task 2, browser check: jsdom has no layout).

---

### Task 1: Bookmark ground sizing

**Files:**
- Modify: `js/editor.js:210` (constants), `js/editor.js:1686-1689` (descriptor), `js/editor.js:1876-1895` (`addKitPiece`)
- Modify: `js/selection-layer.js:145-152` (descriptor documentation), `js/selection-layer.js:268` (limits lookup)
- Modify: `index.html` (only through `npm run stamp`)
- Test: `tests/selection-layer-kinds.test.js`, `tests/kit-piece.test.js`

**Interfaces:**
- Consumes: `ShapeGeometry.scaleFromCentre(startBox, startPointer, pointer, centre, limits)`, unchanged. `this._elementData(kind, id)` in the editor, which returns the state item.
- Produces: `kitPieceSizing(piece: string): { insertWidthPct: number, scaleLimits: { min: number, max: number } }`, private to `js/editor.js`. Descriptor field `scaleLimits?: function(string): {min: number, max: number}`, which receives the element id.

- [ ] **Step 1: Write the insertion tests in `tests/kit-piece.test.js`**, inside `describe('kit piece element')`

```js
test('on the bookmark a ground enters at 300 and the other pieces at 30', () => {
  const { window } = app;
  window.APP_STATE.tipo = 'segnalibro';
  expect(window.editor.addKitPiece('animals', 'ground').widthPct).toBe(300);
  expect(window.editor.addKitPiece('animals', 'hero').widthPct).toBe(30);
});

test.each(['biglietto', 'striscione', 'certificato', 'invito', 'libero'])('on the %s sheet a ground enters at 30', (format) => {
  const { window } = app;
  window.APP_STATE.tipo = format;
  expect(window.editor.addKitPiece('animals', 'ground').widthPct).toBe(30);
});
```

- [ ] **Step 2: Write the resize tests in `tests/selection-layer-kinds.test.js`**, after the existing test "a kit piece corner handle scales past the sheet width, up to 130"

```js
describe('kit pieces on the bookmark sheet', () => {
  const bookmarkRect = { left: 0, top: 0, right: 220, bottom: 660, width: 220, height: 660 };
  const centre = { x: 110, y: 330 };

  function dragCornerBy(factor, data) {
    const { window, layer } = app;
    const corner = window.ShapeGeometry.handlePoints(
      { xPct: 50, yPct: 50, widthPct: data.widthPct, heightPct: data.widthPct, rotation: 0 }, bookmarkRect,
    ).se;
    drag(layer.querySelector('.layer-handle-se'), corner, {
      x: centre.x + factor * (corner.x - centre.x),
      y: centre.y + factor * (corner.y - centre.y),
    });
  }

  beforeEach(() => {
    app.window.APP_STATE.tipo = 'segnalibro';
    app.canvas.getBoundingClientRect = () => bookmarkRect;
  });

  test('a ground placed at 130 grows up to 400', () => {
    const data = app.window.editor.addKitPiece('animals', 'ground');
    data.widthPct = 130;
    dragCornerBy(10, data);
    expect(data.widthPct).toBe(400);
  });

  test('a new ground shrinks from 300 without jumping to 130', () => {
    const data = app.window.editor.addKitPiece('animals', 'ground');
    dragCornerBy(0.8, data);
    expect(data.widthPct).toBeCloseTo(240, 5);
  });

  test('a hero still stops at 130', () => {
    const data = app.window.editor.addKitPiece('animals', 'hero');
    dragCornerBy(10, data);
    expect(data.widthPct).toBe(130);
  });
});
```

If `app` is not in scope where the block is added, put the block inside the `describe` that declares it.

- [ ] **Step 3: Run the two files and wait for the result before touching the source**

Run (gate-runner): `npm test -- tests/kit-piece.test.js tests/selection-layer-kinds.test.js`
Expected: 3 failures. Insertion receives 30 instead of 300. Growth receives 130 instead of 400. The shrink test does not receive 240. The hero test and the five format tests pass already: they protect today's behaviour.

- [ ] **Step 4: Read the limits per element in `js/selection-layer.js`**

`attachResize` uses `start.descriptor.scaleLimits?.(start.id) || centreScaleLimits`. Update the `registerKind` documentation: type `scaleLimits?: function(string): {min: number, max: number}`, text "scaleLimits returns the widthPct range of a centre resize for an element id, default 5 to 95".

- [ ] **Step 5: Add the sizing in `js/editor.js`**

Replace `KIT_PIECE_SCALE_LIMITS` with:

```js
const KIT_PIECE_SIZING = { insertWidthPct: 30, scaleLimits: { min: 5, max: 130 } };
const BOOKMARK_GROUND_SIZING = { insertWidthPct: 300, scaleLimits: { min: 5, max: 400 } };

function kitPieceSizing(piece) {
  const isBookmarkGround = piece === 'ground' && window.APP_STATE.tipo === 'segnalibro';
  return isBookmarkGround ? BOOKMARK_GROUND_SIZING : KIT_PIECE_SIZING;
}
```

- In the `kitPieces` descriptor: `scaleLimits: (id) => kitPieceSizing(this._elementData('kitPieces', id).piece).scaleLimits`.
- In `addKitPiece`: `widthPct: kitPieceSizing(piece).insertWidthPct`.

- [ ] **Step 6: Stamp and run the related tests**

Run: `npm run stamp`
Run (gate-runner): `npm run lint`, then `npm test -- --findRelatedTests js/editor.js js/selection-layer.js`, then `npm test -- tests/kit-piece.test.js tests/selection-layer-kinds.test.js`
Expected: lint exits 0 and every test passes, including the existing 95 and 130 limit tests, unchanged.

- [ ] **Step 7: Commit**

```bash
git add js/editor.js js/selection-layer.js index.html tests/kit-piece.test.js tests/selection-layer-kinds.test.js
git commit -m "fix(kits): size the bookmark ground in proportion with the other pieces (SMG-43)"
```

---

### Task 2: Verification and publication

**Files:** none, unless the checks find a defect.

- [ ] **Step 1: Review the Task 1 diff** against this plan and the global constraints. Fix Critical and Important findings before going on.

- [ ] **Step 2: Browser check** with the `browser` agent, at 390x844 with touch and at 1366x657 with the mouse, using real pointer input:
  - Bookmark, Animals kit, Sticker panel, tap the ground: `widthPct` is 300 and the height is 16.67% of the sheet height.
  - Dragging a corner outwards stops at 400. Dragging inwards shrinks from the first move.
  - At 400 the four corners, rotate and delete are reachable. A tap on a handle does not delete the ground.
  - The ground can be dragged to the bottom edge, sent behind the other pieces, and removed with one Annulla step after insertion.
  - A second kit (Christmas) gives the same insertion size.
  - Print view and exported PNG: the ground is cut at the sheet edge and the sheet keeps its size.
  - Biglietto: the ground enters at 30 and stops at 130.
  - No console errors.

- [ ] **Step 3: Full gates** with `gate-runner`, after the browser agent has finished: `npm run lint`, then `npm test -- --maxWorkers=1`.
Expected: lint exits 0 and the whole suite passes, with 9 more tests than the 1741 on `29e6050`.

- [ ] **Step 4: Save the state** in the project memory and on Archivist, then commit this plan if it is not committed yet.

- [ ] **Step 5: Publish**, only if Steps 1 to 3 are all green: push `feat/wood-table-redesign`, fast-forward `main` to it and push `main`. Check that the live site serves the new asset versions.

- [ ] **Step 6: Board.** Move SMG-43 to `in-review` with commits, tests and browser evidence, and a comment with the owner's test steps. "Test del proprietario ok" stays unchecked until the owner confirms.
