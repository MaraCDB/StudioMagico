# Layers: one stacking order for every free element (SMG-24)

Approved by the owner 2026-12-19.

## Intent

The owner asked how layers are handled (2026-12-16). Today the stacking order is fixed per element type and the child cannot change it. A shape can never sit above a photo, a sticker always covers a text, and so on. The child needs to move any element above or below the others, as in Canva, without a layers panel.

Owner decisions, 2026-12-18 (board comment on SMG-24):
- Only two buttons, "Porta su" and "Porta giù". No layers panel. They sit next to the zoom controls (`index.html` `.zoom-controls`). They show only while an element is selected.
- Each tap moves the element past the first element above (or below) it that really overlaps it, so every tap has a visible effect.
- Handles are always on top of everything. A selected element does NOT rise to the top: the rule that lifts a selected recipe frame to z-index 1 (`css/canvas.css` `.photo-el.is-recipe-frame.selected`) goes away.
- Print A4, exported PNG, Annulla/Ripeti and drafts respect the order. Old drafts open identical to today.
- Brush: one sheet, not selectable, with its own place in the order. Template background and template zone texts always stay at the bottom.
- Brush on a new stroke (owner decision, 2026-12-19): every new brush stroke puts the brush sheet on top of all free elements, so painting is always visible. The child can then move other elements above the paint with "Porta su". Starting value on a fresh card and after "Cancella tutto": the place it has in today's order (see Old drafts and templates).
- Stickers become selectable with one tap and get a × to delete them (today a double tap deletes them). My call: the double tap stops deleting, so two quick taps to select cannot remove a sticker by accident. The × is the only way. Existing sticker tests change accordingly.
- One selection at a time across all element types (the browser check saw the garland and the card frame selected together).
- Approach: a layer number saved on every element and applied as z-index. Reordering the DOM and fixed bands per type are discarded.

Owner decision, 2026-12-19: one handle layer for all element types (see Approaches).

## Goals

- **One order.** Free elements (recipe frames and kit pieces, shapes, photos, tapes, stickers, badges, decorative lettering, texts, the brush) share one saved order. Any of them can pass any other, also across types.
- **Two buttons.** "Porta su" / "Porta giù" in the zoom-controls area, visible only with a selection.
  - Each tap passes the nearest element in that direction that overlaps the selected one for real (rule below).
  - A button is disabled when no overlapping element exists in that direction (my call: this reads the owner's "spenti in cima o in fondo" so that an enabled button always changes something visible).
- **Single selection.** One place selects an element of any type and clears every other selection. A tap on empty sheet or on a text zone clears it. This closes the open finding F1 (tapping a kit text zone leaves a shape selected) and F7 (shape and photo selected together) from SMG-20.
- **One handle layer.** Resize, rotate, delete and the other controls of every element type are drawn in `#selection-layer`, above the sheet, not clipped by the sheet, not affected by the stacking order, and never printed or exported.
- **Sticker selection.** Tap selects a sticker and shows its ×. Dragging still moves it.
- **Same result everywhere.** Screen, Print A4 and Esporta PNG show the same order.
- **Undo.** Every order change is one undo step.
- **Old drafts.** A draft or user template saved before this work opens with exactly the order it has today.

## Non-goals

- Layers panel, "in primo piano / in fondo" buttons, multi-select, groups.
- Letting the child reorder the template background or template zone texts. They stay at the bottom.
- New resize handles for photos (side handles) or end-point handles for tapes. Controls keep the behaviour they have today, only their place changes.
- Recipes choosing the order of boxes and photos (SMG-23). This work only defines the saved number they will write.
- Finding F6 and F9 of SMG-20 (own backlog items).

## Anti-goals

- No element may jump to the top when selected.
- No visible change to an existing draft, print or PNG.
- No handle or × that can be covered by another element.
- No new toolbar button.

## Order model

- Every free element has an integer `z`. Elements that already have one (`stickers`, `badges`, `letterings`, `kitPieces`) keep the field name; `photos` (including recipe frames), `shapes`, `textElements` and `tapes` gain it. The brush gets one number in the state (`brushLayerZ`, my name).
- Draw order is ascending `z`. A tie is broken by today's type order and then array order, so ties never flicker.
- The order is applied as inline numeric `z-index` on each element (the brush canvas included). Every free element is already `position: absolute` inside `#card-canvas`, so numeric values compare with each other.
- The fixed bottom band keeps its own values under all free elements: template svg and unmaterialised template zone texts (`.canvas-text`). On a colouring page the brush stays in this band, under the drawing, as today (`.coloring-page` rule), and is not in the order.
- Transient layers (an element being dragged or edited, `.empty-zone` prompts, `.badge-input`, `.lettering-input`) stay above every free element. Their fixed values (100, 90, 200 today) must be raised above any possible `z`, because a sheet can hold more than 100 stickers.
- Each reorder renumbers all free elements densely (1..N) in the new order and writes `z` to each. New elements get `max z + 1`. This replaces `_nextStickerLayerZ`.
- Materialised zone texts are ordinary `textElements`: free elements, as today. When a zone text is materialised it does not go on top (my call, so a themed card looks as today): it is placed just below the lowest element that today paints above text (stickers, badges, letterings with a `z`), or on top when there is none. Text typed in a free text tool goes on top like any new element.

### Where a new element lands (my call)

A new element goes on top, whatever its type. Today a new shape lands under every photo and a kit piece added from the kit lands in the bottom band. On top is what a Canva-like order implies and what a child expects. Kit pieces and frames placed by a recipe keep the recipe's order at the bottom, so a fresh themed card looks like today.

### Old drafts and templates

- A new state field marks a normalised order (`layerOrderVersion: 1`, my name). Without it, the order is rebuilt from today's effective painting order and every `z` is overwritten. Existing `z` values cannot be trusted as they are: stickers and badges count from 41, kit pieces from 0, so the scales differ.
- Today's painting order, bottom to top: recipe frames (array order) → kit pieces (by `z`, then array order) → shapes (array order) → photos (array order) → brush → tapes → stickers without `z` (effective 30) → text elements → stickers, badges and letterings with `z` (by `z`, then array order).
- The user-template snapshot (`studiomagico_templates`) and the festa sets must carry the flag and `brushLayerZ`, or a saved order would be rebuilt on load.
- Drafts must not store a selection. Old drafts that hold `selected*Id` values must open with nothing selected.

## "Overlaps for real" (my call)

Two elements overlap when their rectangles, rotation included, intersect with non-zero area. Rotated rectangles, not axis-aligned bounds, so a 45 degree element does not count its empty corners.
- Rectangle of each element: centre, width and rotation from state; height from state (shapes), the image aspect or element size (photos, kit pieces, badges, letterings), the measured size (texts, stickers), or the strip between the end points (tapes).
- Brush: overlaps an element when the bounding box of at least one stroke, padded by its width, intersects the element rectangle. A brush with no strokes is skipped.
- Transparent parts inside a rectangle (a heart's corners) still count. A pixel test is too heavy and cannot run in jsdom.
- This is pure geometry on numbers so it is unit-testable.

## Handle layer

`js/selection-layer.js` today draws handles only for shapes and calls `editor.getShape`, `updateShape`, `_removeShape`. It already pins off-screen handles into the visible stage, keeps clear of the zoom controls, refreshes on view change, and takes one undo snapshot per gesture. It becomes a layer driven by a per-type descriptor: the element's box, its rotation, which controls exist, and the callbacks that write state.

| Type | Controls in the layer (as today unless noted) |
|---|---|
| Shape | 4 corner + 4 side handles, rotate, × (unchanged) |
| Photo, recipe frame, kit piece, badge, lettering | 4 corner handles with uniform resize around the centre, clamp 5..95 as today; rotate; ×; "change photo" button on filled photos |
| Text | outline, ×, move handle ⠿ |
| Sticker (new) | outline, × |
| Tape | outline only. The popup keeps its delete and type buttons |

- Resize of the photo family stays as today (scales around the centre). The shape rule (the opposite corner stays fixed) does not spread to them. This is my call so that nothing the owner did not ask for changes.
- The handles inside elements (`_appendPhotoControls`, `_attachPhotoResize`, `_attachPhotoRotate`, the `.photo-*` handle CSS, the `.remove-btn` and `.drag-handle` of texts and stickers) are removed. Print and export CSS selectors for them go.
- Side effect (free fix): the template preview clone (`editor.js` near 4471) no longer copies the handles of a selected element.
- The zoom-controls rect grows by the two buttons; the layer already avoids that rect.

## Approaches considered

**Stacking mechanism**
1. Saved number per element applied as z-index (chosen by the owner on 2026-12-18). Cost: a number on every type and a migration for old drafts. Print and html2canvas read inline numeric z-index.
2. Reorder the DOM. Discarded: the stored order would be implicit in the array order of seven different arrays and in `renderAll` order.
3. Fixed bands per type with a small range each. Discarded: cannot put a shape above a photo.

**Handles**
1. One handle layer for all types (chosen by the owner on 2026-12-19). Cost: extend `selection-layer.js` with descriptors, delete about 120 lines of in-element handle code and about 90 lines of CSS, rewrite about 33 test assertions in 8 files. Benefit: handles never covered, never clipped by the sheet, constant size at any zoom.
2. Layer only for shapes and photos, the rest later. Discarded: leaves badges, lettering and kit pieces with a × that other elements cover.
3. Keep handles inside elements and raise the selected one. Discarded: the owner wants selected elements to stay where they are.

**Overlap test**
1. Rotated rectangles (chosen, my call).
2. Axis-aligned bounds of the rotated element. Simpler, but a tap can hop over an element that visually does not touch it.
3. Pixel test on the painted result. Exact, but heavy and untestable in jsdom.

## Constraints

- Vanilla JS, no build step. After any `css/` or `js/` edit run `npm run stamp`.
- Every mutation of the sheet calls `saveSnapshot` first.
- jsdom has no layout: overlap and order logic must run on state numbers so tests can cover it. Element size comes from a function a test can stub.
- Real painting (Print A4, PNG order, handles above everything) is checked in a real browser at phone and desktop sizes. html2canvas 1.4.1 respects inline numeric z-index, but only a browser run confirms it.
- Sticker taps must not break dragging (a tap selects, a move drags).

## Definition of done (acceptance)

- Any free element moves above or below any other, including across types, with two buttons; each enabled tap changes the picture.
- A new shape can be put above a photo and a text above a sticker, and the result prints and exports the same.
- An old draft and a themed card from a recipe open exactly as today.
- Selecting any element never changes its order. Its handles and × are visible even when other elements cover it.
- Only one element is selected at a time across types, and tapping a kit text zone or the empty sheet clears it.
- Stickers select with one tap and delete with ×.
- Undo and Redo walk through order changes.
- Unit tests for order, migration, overlap, single selection and the layer descriptors; lint, build and the full suite green; owner test on phone and desktop.

## Left to the builder

- The module split (one pure order/overlap module plus editor wiring is expected).
- Where the two buttons sit in the zoom area at 360 px width, and whether they use text or icons with `aria-label` ("Porta su", "Porta giù").
- The exact shape of the selection state (one `{type, id}` instead of six `selected*Id` is welcome if drafts stay compatible).
- The raised values for transient layers.
- The order of work (single selection, then the handle layer, then the order and the buttons is suggested, each shippable).
