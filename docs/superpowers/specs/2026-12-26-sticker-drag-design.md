# Drag stickers from the panel to the sheet (SMG-42)

Date: 2026-12-26. Board: SMG-42. Size: project. Baseline: commit a286e9c.

## Why

The owner watched children use the app. They do not understand that a click inserts a sticker; they try to drag it onto the sheet on their own. Today that drag does nothing.

Reproduction (Chrome 159, mouse at 1440x900, emulated touch at 390x844 and 844x390):

| Layout | What a drag towards the sheet does today |
|---|---|
| Desktop, emoji | Inserts nothing. The release produces a click on `#editor`, and the document click handler of the sticker tool closes the panel |
| Desktop, kit piece | The native image drag starts on the `<img>`, then `pointercancel` |
| Phone portrait | Nothing. `pointercancel` after about 16 px |
| Phone landscape | The strip scrolls sideways instead |

The open panel covers none of the sheet at fit zoom in any layout. Opening or closing it moves the sheet by 93 to 188 px.

## Goals

- Every item of the Sticker panel (emoji, kit pieces, letterings, badge) can be dragged onto the sheet with a mouse or a finger, and lands where it is released, at any zoom.
- A preview follows the pointer during the drag.
- Tap, click and keyboard insert exactly as today.
- One undo removes a dragged sticker.

## Owner decisions

1. On the phone the drag starts as soon as the finger moves towards the sheet. No long press.
2. The panel stays open and still during the drag and after the release.
3. In phone landscape the stickers are a wrapped grid that scrolls up and down, instead of a sideways strip. The rule is the same in both orientations: towards the sheet drags, along the panel scrolls.
4. No visual hint. The children already try to drag.
5. The gesture extends `js/pointer-drag.js` (approach 1 below).

## Non-goals

- Dragging from other panels (shapes, tape, photos, backgrounds).
- Dragging a sticker from the sheet back to the panel to delete it.
- Changing the size, order or selection rules of inserted elements.
- Any layout change in phone portrait or on desktop.

## Anti-goals

- A sloppy tap that inserts nothing.
- A preview that flashes every time a child scrolls the stickers.
- A sticker inserted twice, or inserted when released outside the sheet.

## Approaches

1. **Picked: a delayed start in `js/pointer-drag.js`.** One gesture engine for mouse and touch. It touches a module the whole editor uses, so callers that do not ask for the delayed start must behave exactly as today.
2. A separate gesture module for the panel. Rejected: duplicates pointer tracking, cancel and capture handling.
3. Read touch events directly and decide the angle ourselves. Rejected for now: more code, separate mouse and touch paths, and scrolling could become less smooth. It is the fallback if drags near 45 degrees annoy the children on a real phone.

## Design

### Scroll or drag: the browser decides

`touch-action` on the sticker grid allows only the axis along which the panel scrolls. The browser then scrolls on that axis and leaves every other movement to the app.

| Layout | Grid | `touch-action` on the sticker grid |
|---|---|---|
| Phone portrait | horizontal strip, as today | `pan-x` |
| Phone landscape | wrapped grid, vertical scroll | `pan-y` |
| Desktop layout (also tablets and touch laptops) | grid, as today | `pan-y` |

Measured with injected styles: up to 30 degrees off the direct line to the sheet, the drag is kept to the end with exact release coordinates. At 60 degrees the strip scrolls. At 45 degrees the drag is kept in portrait and unreliable in landscape. This is accepted.

Only the sticker grid changes. The other strips that share its CSS rule (colours, shapes, tape, backgrounds, fonts) keep their current layout and `touch-action`.

### Delayed start in PointerDrag

`attach` gets an optional start condition. When a caller passes it:

- `pointerdown` does not call `preventDefault`, so taps, clicks, focus and scrolling work as today. `onStart` is not called yet.
- Pointer moves are evaluated by the condition, which receives the event and the distance from the start. The first move that satisfies it starts the drag: `onStart`, then `onMove`.
- A release or cancel before that ends the gesture silently: none of the caller's handlers run.
- After the start, move, end and cancel work as in a normal gesture.
- `cancelActive` also drops a gesture that has not started yet. `setSuspended` applies at `pointerdown`, as today.
- `lostpointercapture` cancels only when it comes from the element that owns the gesture. Touch captures implicitly on the inner element, and moving the capture to the item fires `lostpointercapture` on that inner element in the middle of the drag.

Without the option nothing changes.

### When a panel drag starts

- **Mouse:** 6 px of movement in any direction.
- **Touch and pen:** 6 px of movement, and the movement across the scroll axis is larger than the movement along it. Chrome delivers a few moves before it takes over a scroll (measured: `pointercancel` at 20 px), so without the second condition the preview would flash on every scroll.

The scroll axis is horizontal in the `mobile` layout mode and vertical in the other modes (`LayoutMode.getMode()`).

Moving away from the sheet (down in portrait, right in landscape) also starts a drag. That is harmless: releasing there inserts nothing.

At the start of the drag a text being edited on the sheet is closed, as every sheet drag does (`_blurActiveTextContent`).

### Preview

- A copy of the item's content (emoji, piece image, ribbon or badge), without the tile background, centred under the pointer, about 1.5 times its size in the panel. It does not show the final size on the sheet.
- One element appended to `body`, `position: fixed`, `pointer-events: none`, `aria-hidden="true"`, above the panel, toolbar and header.
- It follows the pointer without transition, and is removed at release or cancel without animation. There is no motion to reduce, so `prefers-reduced-motion` is respected by construction.
- The item in the panel stays where it is.

### Release

Checked in this order, with the coordinates of `pointerup`:

1. **On the item the drag started from, or off the sheet within 16 px of the start point:** not a drop. The browser's own click, if there is one, inserts as today. This protects sloppy taps, also those that end in the gap beside the item.
2. **On the sheet:** the point is inside the rectangle of `#card-canvas` and the topmost element there belongs to `#canvas-wrapper`. The sticker is inserted with its centre at that point. A zoomed sheet that extends under the panel, toolbar or header does not count there. The zoom buttons belong to `#canvas-wrapper`, so a release on one of them over the sheet does insert.
3. **Anywhere else:** nothing is inserted and no undo step is added.

In cases 2 and 3 the click that a mouse release may produce is swallowed, wherever the browser sends it. In Chrome with pointer capture it goes to the item and would insert a second sticker; without capture it goes to `#editor` and would close the panel. Only that click is swallowed: a later tap, click or Enter on the same item works. A touch drag produces no click, so the guard must expire on its own.

A `pointercancel` inserts nothing and removes the preview. Closing or destroying the sticker panel during a drag cancels the drag.

### Insertion in the editor

- `addSticker`, `addKitPiece`, `addLettering` and `addAgeBadge` accept an optional placement with the centre in sheet percentages (`xPct`, `yPct`). `addAgeBadge` already has a placement that also carries `widthPct`; a placement without `widthPct` uses the default 16.
- Without placement each method behaves as today, including position, size, selection and return value.
- Emoji store the top-left corner (`x`, `y`), the others the centre. For an emoji the centre is converted with the measured element size in layout pixels, and clamped so the emoji stays inside the sheet, with the same limits as dragging it on the sheet.
- Client coordinates become sheet percentages through `getBoundingClientRect()` of `#card-canvas`, which includes zoom and pan. The conversion is one editor function that returns the point, or nothing when it is not on the sheet.
- Selection after a drop is the same as after a tap: kit piece, lettering and badge are selected, an emoji is not.
- Each insertion already takes one snapshot, and it happens only at release, so one undo removes it.

### Panel items

- Kit images get `draggable="false"`, so no native image drag starts.
- The inner content of a sticker item ignores pointer events, so the item is always the target. This also avoids the image menu that a long press on an `<img>` can open on Android.

### Phone landscape grid

- Rows wrap, 48x48 items, 5 per row in the current 320 px panel. Letterings keep their full text on one line.
- The grid scrolls vertically and the panel itself does not scroll. At 844x390 the measured grid height is 206 px, for 228 px of emoji and up to 340 px of kit content.
- It must also work at 667x375, 740x360 and 932x430, with the last row fully reachable.
- The sideways fade on the right edge (`mask-image` for coarse pointers) and its padding do not apply to the wrapped sticker grid.

## Files

`js/pointer-drag.js`, `js/tools.js` (sticker tool), `js/editor.js` (insertion methods and point conversion), `css/editor.css`, `css/mobile.css`, `index.html` (only through `npm run stamp`). No new script file.

## Constraints

- Keep `.layer-handle:active` and `overflow: hidden` on `#selection-layer` in `css/canvas.css`.
- Work on `feat/wood-table-redesign`. No comments in code except JSDoc on public functions. English names.
- `npm run stamp` after any change in `css/` or `js/`, and stage `index.html`.
- jsdom has no layout and no `elementFromPoint`: tests stub geometry, and real touch is verified only in the browser.

## Tests

- **PointerDrag:** existing tests stay green unchanged. New: no `preventDefault` and no `onStart` before the condition; start on the first move that satisfies it; silent end before the start; `cancelActive` before the start; `lostpointercapture` from another element is ignored.
- **Start rule:** mouse in any direction; touch across and along the scroll axis, in both phone modes and on desktop.
- **Release:** each of the four kinds lands at the release point; outside the sheet; under the panel with a zoomed sheet; back on the starting item; in the gap beside it within 16 px; no double insertion with a mouse; Enter works right after a touch drag; the panel stays open.
- **Insertion:** each method with and without placement; emoji centring and clamping at the edges; one undo step.
- **Cancel:** preview removed and nothing inserted on `pointercancel` and on panel close.
- **CSS:** `touch-action` of the sticker grid per layout; the other strips unchanged; wrapped grid only in phone landscape.

## Verification in the browser

Mouse at 1440x900 and touch through CDP at 390x844, 844x390 and a tablet size in the desktop layout (1024x768): drag each of the four kinds at fit zoom and zoomed in; scroll the panel along its axis and check that no preview flashes; tap; release outside; undo once. Check the landscape grid at the four sizes above. Then the owner tests on their own phone and computer. The owner has no iPhone, so iOS Safari stays untested.

## Risks

- Chrome's emulated threshold and its behaviour at 45 degrees may differ on a real phone. The owner's phone test decides whether approach 3 is needed.
- A second finger on the sheet during a panel drag does not cancel it. The release point is converted at the end, so the sticker still lands under the finger even if the sheet has moved. Two fingers on the sheet do cancel it, through the existing pinch handling.

## Left to the builder

Name and exact signature of the start condition, how the click guard expires, the preview class name and z-index, the CSS that gives the landscape grid its height, and how tests are split across files.
