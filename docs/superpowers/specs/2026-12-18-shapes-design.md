# Shapes: free rectangle, side handles, colour and border (SMG-20)

Approved by the owner 2026-12-18.

## Intent

The owner finds shapes hard to use ("funzionano ancora male") and wants them to work as boxes too, for example the box under the texts of a theme kit (SMG-23). Problems the owner named on 2026-12-18:

1. Shapes resize from the centre: dragging a corner moves every edge, so a shape drifts away from the edge the child wanted to keep.
2. When a shape goes off the sheet its resize handle is clipped and can no longer be reached.
3. The rectangle behaves like a square: it cannot be stretched or shortened on one side.

Owner decisions (2026-12-18):
- Shapes may go off the sheet on purpose (for example a big circle poking out of a corner). Handles must stay visible and reachable.
- Like Canva: a corner handle scales in proportion, a handle in the middle of a side stretches in that direction only. The opposite corner/side stays fixed. No lock toggle.
- Both "outline only" and "fill only" shapes are needed.
- Solution 1 for the handles: a selection layer above the sheet that is not clipped.
- An outline-only shape is picked and moved by its border only, also when selected. Its hollow inside always lets taps through to the elements underneath. The selection layer adds no drag target inside the shape.

## Goals

- **Free size.** Every shape has its own width and height. A rectangle is a true rectangle with no empty bands around it.
- **Handles.** Selected shape shows 4 corner handles (proportional scale), 4 side handles (one-axis stretch), a rotate handle and a delete button. The edge or corner opposite the dragged handle stays fixed on screen, also when the shape is rotated.
- **Reachable handles.** Handles, rotate handle and delete button live in a new selection layer above the sheet, so the sheet's `overflow: hidden` never clips them. If a handle's real position falls outside the visible stage area, it is pinned to the nearest point inside the stage area.
- **Colour and border.** Per shape: fill colour or none, border colour or none, border width, corner roundness (square and rectangle only). New shapes start as today: white fill, dark `#2A2438` border, width 2.
- **Hit area = painted area.** A shape reacts to taps only where it is painted. Empty corners of a heart, star or triangle, and the hollow inside an outline-only shape, let the tap through to the element underneath or to the sheet. An outline-only shape is picked by touching its border (hit zone wider than the visible stroke).
- **Bucket tool still works.** Colouring a shape with the bucket changes its fill; the shape's panel shows the same fill colour.
- **Same result everywhere.** What the child sees is what prints and what Esporta PNG produces, rounded corners included. Handles and the selection layer never print or export.
- **Old drafts open identical.** Shapes saved before this work look and behave as before, except that taps in their empty bands now pass through (intended).

## Non-goals

- Layers / z-order and single selection across element types: SMG-24. Today a shape and a photo can both show handles; that stays until SMG-24.
- Moving photo, sticker, kit-piece or text handles into the selection layer. The layer is built so they can move later.
- Gradients, shadows, flip, text inside a shape, multi-select, snapping or guides.
- Changing the type of an existing shape (heart to star). The grid still adds a new shape.
- Recipes placing boxes (SMG-23). The data model below is what recipes will write.
- Fixing how tool panels open and close on mobile (SMG-32). This work must still be checked on a phone because the shape controls live in a panel.

## Anti-goals

- No new toolbar button (the toolbar is full).
- No visible change to existing drafts, prints or PNG exports beyond the pass-through taps.
- No handle that can be hidden behind the sheet edge, the toolbar or the screen edge.

## Constraints

- Esporta PNG uses html2canvas, which ignores CSS `clip-path`. Shapes are SVG already, so keep all drawing in SVG attributes; the selection layer sits outside `#card-canvas`, so it is never captured.
- Every sheet mutation calls `saveSnapshot` first; a drag records one undo step on its first move, a plain tap records none (SMG-17 rule).
- `npm run stamp` after any change in `css/` or `js/`, always with `js/theme-kits-ready.js` at HEAD.
- Drafts and templates restore raw JSON with no shape validation today. New fields become SVG attributes, so they must be validated (see Data model). The change touches user input and drafts: run a security review before push (user rule).
- Code-reading guard tests exist for print CSS, rotate-handle style, bucket crosshair, touch-action and card radius (list under Tests). Update them in the same step as the CSS they read.

## Current state (facts found in the code)

- `js/editor.js`: `SHAPES` catalog (:12), `addShape` (:1965), `_createShapeEl` (:2004), `_applyShapeStyle` (:2071, forces `aspect-ratio: 1 / 1`), `_attachShapeMoveDrag` (:2086), `_attachShapeResize` (:2133, centre-based, clamp 3..95), `_attachShapeRotate` (:2164), `_selectShape` (:2195), `_removeShape` (:2215).
- Shape DOM: `div.shape-el` > `svg.shape-svg` (viewBox 100x100, `preserveAspectRatio` meet) > `path.colorable` (id = shape id, fill `#FFFFFF`, stroke `#2A2438` 2, `vector-effect: non-scaling-stroke`), plus handle children. `rettangolo` path is `M5,30 H95 V70 H5 Z`, a strip inside the square box.
- Move drag clamps the centre to 0..100 of the sheet. Resize is a copy of the photo resize.
- Fill is stored in `APP_STATE.coloredZones[shapeId]`, written by `editor.colorZone` as the `fill` attribute and re-applied by `applyColoredZones` after each render. `colorZone` does not validate the colour.
- Zoom: `js/stage.js` puts `translate(x,y) scale(s)` on `#card-canvas`; `#canvas-wrapper` is the stage and gets `overflow: hidden` only when zoomed. There is no overlay layer today. Drags compute percentages from `canvas.getBoundingClientRect()`, which already includes the zoom.
- Print/export: `css/print.css:63-103` hides shape handles and outline for `body.exporting-png` and `body.printing`, and again in `@media print` (:264-281).
- No recipe or template creates shapes. No shape-specific tests exist beyond pointer tests listed under Tests.

## Approaches considered for the handles

1. **Selection layer above the sheet, not clipped (chosen).** Handles are drawn in screen space over `#canvas-wrapper` from the shape's state and the sheet's on-screen rectangle. Cost: new layer and a view-change hook in `stage.js`. Benefit: solves clipping for good, handles keep a constant touch size at any zoom, and SMG-24 (one selection at a time) and later photo/sticker handles reuse it.
2. Remove the sheet clip while working: parts outside the sheet would show over the cork board and cover other UI, and the screen would stop matching the print. Rejected.
3. Move handles inside the sheet when they would be clipped: quick, but on big or rotated shapes handles pile up and it is unclear which does what. Rejected.

## Design

### Data model (`APP_STATE.shapes[i]`)

```
{ id, shape, xPct, yPct, widthPct, heightPct, rotation, stroke, strokeWidth, cornerRadius }
```

- `xPct`, `yPct`: centre as % of sheet width / sheet height (unchanged).
- `widthPct`: width as % of sheet width (unchanged).
- `heightPct`: height as % of sheet **width** (not height). A square has `heightPct === widthPct`. This keeps old shapes trivially migratable without knowing the sheet format. Builder: name it clearly in code (builder's call if a clearer name is better).
- `stroke`: `#hex` or `'none'`. Default `#2A2438`.
- `strokeWidth`: number, 1..12, default 2. Ignored when `stroke` is `'none'`.
- `cornerRadius`: 0..50, only for `quadrato` and `rettangolo`, default 0. Percent of the shorter side; 50 gives a pill or circle.
- Fill stays in `coloredZones[id]` (one source of truth, already covered by undo, drafts, templates, clear-all). Value is `#hex` or `'none'`; missing means white.
- Rule: fill and stroke are never both `'none'`.
- Limits: width and height min 3, max 300; centre stays on the sheet (0..100) so the shape can always be grabbed.
- When a resize and the centre limit conflict (builder-check answer, my call): the fixed side/corner wins, and the resize **stops growing** at the point where the centre would leave the sheet. The centre limit is also applied on move. So "opposite side stays fixed" always holds, and a shape can poke out of a corner by up to half its size.
- Defaults for new shapes: all 20x20 as today, except `rettangolo` 40 wide, 20 high (a usable box). With tight boxes a new `quadrato` and `cerchio` are 20 wide as painted.

**Legacy and validation.** One `normalizeShape(data)` function, idempotent, runs whenever shapes are rendered or restored:
- Missing `heightPct` is the marker for a legacy shape. Legacy shapes were square boxes with the painted path inset inside them (square 80% of the box, circle 90%, rectangle 90% x 40%, triangle y10..85, and so on).
- **Tight boxes (builder-check answer, my call).** Each `SHAPES` entry gets `box: [x, y, w, h]`, the bounding box of its path in the 100x100 space. The shape's SVG `viewBox` is that box, so the painted shape fills the element exactly and outline, handles and `widthPct`/`heightPct` match what the child sees. For `rettangolo` and `quadrato` the box is the whole generated rectangle (no inset).
- Legacy migration: `widthPct = oldWidthPct * box.w / 100`, `heightPct = oldWidthPct * box.h / 100`, centre moved to the centre of the old painted box (`xPct`/`yPct` shifted by the offset of the box centre from 50, in sheet-width units; for the symmetric shapes this is zero). The shape then looks exactly as before. Examples: legacy `rettangolo` becomes `0.9 x 0.4` of its old width; legacy `quadrato` becomes `0.8 x 0.8`.
- Missing stroke fields get the defaults above.
- Every number is checked finite and clamped. `stroke` and the fill from `coloredZones` must pass a colour validator (`#rgb`/`#rrggbb`/`#rrggbbaa` or `'none'`); anything else falls back to the default. Add the validator to `js/safe-values.js` (export the hex check; today it is private). Unknown `shape` keys are dropped, using `Object.hasOwn` instead of `SHAPES[key]`.

### Drawing

- The `rettangolo` and `quadrato` path is generated from the box proportion and `cornerRadius`: the SVG viewBox is `0 0 100 (100 * heightPct / widthPct)` with `preserveAspectRatio="none"`, so corners stay circular when the box is stretched.
- Other shapes keep their catalog path in a `0 0 100 100` viewBox with `preserveAspectRatio="none"`: stretching deforms them (a stretched heart is expected).
- The `rettangolo` catalog path becomes the full box (no bands). Its preview in the grid keeps a rectangular look.
- Box size is set with `width: widthPct%` and `aspect-ratio: widthPct / heightPct`; position and rotation as today (`translate(-50%,-50%) rotate()`).
- Stroke stays `non-scaling-stroke` so the border stays even when a shape is stretched. **Risk to check first in a spike:** the border thickness must look the same on screen (also zoomed), in print and in Esporta PNG (html2canvas at scale 2). If it does not, switch the border width to sheet-relative units and say so in the plan.
- `.shape-el` gets `pointer-events: none`. Inside it, the visible path `.colorable` keeps `pointer-events: auto` (painted area only; with fill `none` that means the border only). For outline-only shapes (and always, for simplicity) a second invisible path `.shape-hit` with transparent stroke, `pointer-events: stroke`, width `max(strokeWidth, ~14)` px gives a comfortable touch zone. The bucket handler must resolve a tap on `.shape-hit` to its `.colorable` sibling. The drag handler stays attached to `.shape-el`; events from the path bubble to it.
- The bucket hover rule (`.bucket-tab-active .colorable:hover`, stroke 3) must not overwrite a custom stroke; builder picks a hover cue that does not (for example opacity).

### Selection layer

- New element `#selection-layer` inside `#canvas-wrapper`, above the sheet, `pointer-events: none` (its handles opt in), not clipped by the sheet. Hidden in print and export by CSS (`body.printing`, `body.exporting-png`, `@media print`) and absent from template previews.
- Contents, built for the selected shape only: a dashed outline box (rotated), 4 corner handles, 4 side handles, rotate handle, delete button. Positions come from the shape state plus the sheet's `getBoundingClientRect()` (centre, width, height, rotation), so they follow zoom, pan and rotation. Handles keep a constant size on screen: visible about 16 px, touch area at least 44 px.
- Pinning: each handle's screen point is clamped into the **usable** stage rectangle (with a small margin) so it is always reachable. The outline stays at its true position. The usable rectangle is the stage rectangle minus what covers it: the open tool panel on a phone (bottom inset in portrait, side inset in landscape, from the same value `MobileShell.syncSheetInset` uses) and the zoom controls at the top right. The clamp function takes these insets as input (builder-check answer, my call).
- Redraw triggers: select / deselect, any shape change, zoom or pan, window or layout resize, undo/redo, draft restore, tool or panel changes that resize the stage. `js/stage.js` gets a small `onViewChange(callback)` hook called from `applyView` and from its fit/layout code.
- Selecting a shape shows the layer; a tap on the bare sheet or on another element deselects and hides it (existing rule: only a click whose target is the bare `#card-canvas` deselects; with `pointer-events: none` shapes, taps in empty or hollow areas now reach it).
- Existing class names guarded by tests (`.shape-handle`, `.shape-rotate-handle`, `.shape-delete-btn`) are kept for the new elements where possible so the guards change as little as possible; the guards that read `print.css` are updated to the new selectors.

### Resize and move

- Geometry is a small pure module (builder's call: `js/shape-geometry.js` or inside `editor.js`; if new, add the script tag in `index.html` and re-stamp) with testable functions: resize from a handle with a fixed anchor, pinning a point into a rectangle, handle positions from a shape state.
- **Corner handle:** proportional scale; the opposite corner stays fixed on screen. **Side handle:** only that dimension changes; the opposite side stays fixed. Works for rotated shapes: the anchor is fixed in sheet space, the centre moves to keep it there. Min and max size as in Data model.
- **Move:** as today (dx/dy over the sheet rectangle, zoom-aware), centre clamped to the sheet.
- **Rotate:** as today (angle around the centre), now driven from the selection layer.
- Each gesture: `saveSnapshot` on first move (not on tap); cancel restores the start values.
- Gestures use the existing `PointerDrag` helper (`onStart`/`onMove`/`onCancel`, pointer capture, pinch suspension).
- With the bucket tool active the shape does not select or drag (existing rule), so the tap reaches the canvas bucket handler.

### Shape controls in the Forme panel

- Flow (builder-check answer, my call; the existing panel close rule is not changed, SMG-32 owns it): select a shape first, then open Forme. When the panel opens with a shape selected, a "Forma selezionata" block shows above the grid; the grid below is headed "Aggiungi una forma" (pattern: `tools.photo` switches its panel to "Cambia la cornice" when a photo is selected). One exception to the close rule: after the child adds a new shape from the grid, the panel stays open and shows that shape's controls, so colouring a new box does not need a second tap on Forme. It closes on the next outside tap as today. Update `panel-close-rule.test.js` for this. The panel refreshes on select, deselect, undo/redo and delete while it is open; it does not need to react to handle drags (a drag click closes it, as today).
- Controls: **Interno** (palette swatches + custom colour + "Nessuno"), **Bordo** (same), **Spessore del bordo** (slider 1..12), **Angoli arrotondati** (slider 0..50, only for quadrato and rettangolo).
- "Nessuno" is disabled on whichever of Interno/Bordo would leave both empty. Palette: the 20 colours used by the Colora panel plus the picker (builder may offer the kit palette first).
- Interno writes through `editor.colorZone` (so bucket and panel stay in sync). Bordo, spessore and angoli write to the shape data and re-render that shape. Each change is one undo step; a slider records one step per gesture.
- Italian labels, plain wording, no jargon (owner reads the UI).
- Tool panels have known open/close and position problems on mobile (SMG-32). Do not fix them here, but check these controls on a phone and note what is off in SMG-32.

## Tests (by name; `--findRelatedTests` finds none)

New: pure geometry (resize with anchor, rotated shapes, pinning, limits); `normalizeShape` (legacy square, legacy rectangle, invalid colours, out-of-range numbers); validator in `safe-values`; rendering (rectangle path with radius, fill none, stroke none, hit path); selection layer (appears on select, hides on deselect, handles pinned inside the stage, hidden in print CSS); panel controls (sync with selection, "Nessuno" disabled rule, undo steps); legacy draft opens identical; draft and template round trip with the new fields.

Existing tests to update: `editor-pointer.test.js:198-232` (handles move into the layer), `undo-drag-snapshots.test.js:25-84`, `export-print-hides-selection-ui.test.js` (print selectors), `editor-tools-chrome.test.js:101-108` (rotate handle style), `clear-all.test.js:174-251` (fixtures), `panel-close-rule.test.js`, `mobile-shell.test.js`, `bucket-cursor.test.js` and `desktop-touch-action.test.js` if their selectors change. Gates through the gate-runner agent; `asset-versions.test.js` needs the stamp.

## Open items left to the builder

- Name of the height field and where the geometry lives.
- Exact look of handles, outline and the hover cue for the bucket.
- Stroke-width fallback if the spike shows a mismatch between screen, print and PNG.
- How to split the work (suggested order: data model and drawing, then hit area, then selection layer and resize, then panel controls, then phone and desktop check).

## Definition of done

- Rectangle can be stretched and shortened freely; corner handle scales in proportion, side handle stretches one side, opposite side fixed, also when rotated.
- A shape dragged or enlarged off the sheet keeps every handle visible and reachable, on desktop and on a phone, at any zoom.
- Fill, border colour, border width and corner roundness work, including outline-only and fill-only; bucket and panel agree.
- Taps pass through empty parts; outline-only shapes are easy to pick.
- Print A4 and Esporta PNG match the screen (border thickness and rounded corners included); no handles in either.
- Old drafts open identical; new fields survive draft, template and undo.
- ESLint, tests, build and stamp are green; security review done; owner test on phone and desktop.
