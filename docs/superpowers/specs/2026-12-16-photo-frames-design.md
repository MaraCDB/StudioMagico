# Photo frames (SMG-21, SMG-22, SMG-23)

Approved by the owner 2026-12-17.

## Intent

The owner wants Canva-like photo frames: a shape that crops the photo, with its own decoration. A frame can sit on the sheet empty, showing "Tocca per aggiungere una foto", so a theme kit can place it in the right spot and the child fills it with their own picture. Target picture (owner screenshot, 2026-12-16, Biglietto, kit test): a tilted photo frame left of centre, with the cake and the gift covering its bottom edge, the text zone on the right and the age badge at the top right.

Owner decisions (2026-12-16):
- Frames live inside the **Foto** tool. No new toolbar button (the toolbar is full).
- Six simple frames, from an owner reference picture: map pin (inverted drop with a red border), circle, postage stamp (white perforated edge), polaroid (white card, taller bottom band), rounded rectangle (thin border), puzzle piece.
- Phase **A** first: one frame working end to end for the kits (empty frame, fill, change photo, recipe placement). Phase **B** after: the remaining frames of the catalogue.
- An empty frame **prints its border** (and exports it to PNG): the child can draw inside it or glue a real photo. The placeholder icon and text never print.

## Goals

Phase A
- New photo field `frame`. A photo with `frame` renders through an inline SVG: the photo is clipped by the frame shape and the frame decoration is drawn on top.
- A framed photo can be empty (`src: null`). In the editor it shows the frame plus a light placeholder (camera icon + "Tocca per aggiungere una foto").
- Tapping an empty frame opens the file picker. The chosen image fills the frame (cover, centred) without changing position, size, rotation or frame.
- "Cambia foto" on a selected framed photo replaces the image the same way.
- The Foto tool opens a small panel: "Aggiungi foto" (today's flow, unchanged result) and "Aggiungi cornice vuota".
- Frames move, resize (proportional), rotate, delete, undo/redo like photos today.
- Recipes get a `frames` field. On a fresh kit sheet the editor creates those empty frames, like it creates kit pieces today.
- Biglietto recipe places one tilted empty frame left of centre (about x 30%, y 50%, width 27%, rotation about +10°), under the cake and the gift.
- Print A4 and Esporta PNG: filled frames show the clipped photo and the decoration; empty frames show only the decoration/border.

Phase B
- Add the rest of the six frames. The frame picker shows them as small previews.
- A selected photo (framed or plain) can switch frame from the panel; "no frame" returns the plain photo.

## Non-goals

- Moving or zooming the photo inside the frame (photo always cover + centred). Later task.
- Border colour/thickness controls (SMG-20). Each frame has a fixed look in this work.
- Frames on the Colora section.
- Migrating old drafts: they have no `frame` field and must open identical.

## Anti-goals

- A frame that looks right in the editor but prints or exports as the full uncropped rectangle.
- Old photos changing look, size or position.
- An empty placeholder icon/text on paper or in the exported PNG.

## Constraints

- Esporta PNG uses html2canvas 1.4.1 (CDN), which ignores CSS `clip-path` and `mask`. Cropping must happen inside SVG (`<clipPath>`), which html2canvas rasterises as an image. **First step of the plan: a spike proving an SVG-clipped data-URL photo shows correctly in the editor, Print A4 and Esporta PNG.** If it fails, fall back to approach 2 below without changing what the owner sees.
- Photo `src` is a data URL produced by `tools._compressImage` (JPEG, or PNG when transparent). The SVG `<image href>` must accept only `data:image/(png|jpeg|gif|webp);base64,` values; reuse the check in js/safe-values.js.
- Drafts restore photos unsanitized today (`_useDraft`). New fields (`frame`, `src` on framed photos) must be validated where they are read for rendering: unknown `frame` → plain photo; bad `src` → empty frame.
- Every state mutation calls `saveSnapshot()` first (undo rule, see SMG-4).
- After any css/ or js/ edit run `npm run stamp` (with js/theme-kits-ready.js at HEAD).
- Kit pieces have no z-index and paint under photos (`.photo-el` z-index 5). Recipe frames must paint **under** the recipe pieces so the cake and the gift overlap the frame, as in the owner picture.
- Clear all (SMG-11/13 rules): recipe items stay, child-added items go. A recipe frame stays but is emptied; a child-added frame is removed.
- Mobile and desktop: tap targets as large as today's photo handles.

## Approaches

1. **Inline SVG frame (chosen).** The frame element holds an `<svg>` with a `<clipPath>` of the frame shape, an `<image preserveAspectRatio="xMidYMid slice">` for the photo and the decoration paths on top. Change photo or frame at any time, full image quality, no extra data in the draft. Risk: html2canvas export, settled by the spike.
2. **Bake the cropped image.** Draw the clipped photo into a canvas and store the result as a new PNG. Export is safe for sure, but every frame change re-bakes, drafts carry two images per photo and thin borders lose sharpness. Fallback only.
3. **CSS `clip-path` / `mask-image`.** Simplest, rejected: Esporta PNG would show the whole uncropped photo.

## Design

Data (one collection, `APP_STATE.photos`):
```
{ id, src, aspect, widthPct, xPct, yPct, rotation,        // today
  frame?: 'polaroid' | 'rounded' | 'circle' | 'pin' | 'stamp' | 'puzzle',
  fromRecipe?: true }                                      // recipe frames (Clear all rule)
```
- No `frame` → today's `<img>` rendering, untouched.
- With `frame`, the element's aspect ratio comes from the frame definition (fixed per frame), not from the photo. It is not stored in the photo object.
- `src: null` is allowed only with `frame`.

Frame catalogue: one table (js file of the builder's choosing) with, per frame: id, label, viewBox/aspect, clip path, decoration markup (paths, fills, strokes), the photo window. Phase A ships only `polaroid` (used by the kit and by "Aggiungi cornice vuota"); phase B adds `rounded`, `circle`, `pin`, `stamp`, `puzzle` and the picker.

Tap on an empty frame: a tap without drag selects the frame (handles appear) **and** opens the file picker. A drag moves it as today. If the child cancels the picker, the frame stays selected, so it can still be moved, rotated or deleted. A tap on a filled frame only selects it, as for photos today.

Panel: the Foto toolbar button opens a small panel instead of the file picker directly: "Aggiungi foto", "Aggiungi cornice vuota" (phase A: polaroid; phase B: frame previews). With a framed photo selected: "Cambia foto" (phase B also "Forma").

Recipes: `RECIPES[tipo].frames = [{ frame, xPct, yPct, widthPct, rotation }]`. Like the kit pieces, recipes are per format and shared by every kit (today only the test kit is live). `editor.init` creates them as empty framed photos with `fromRecipe: true` when the sheet has a kit, is not restored from a draft, and holds no `fromRecipe` photo yet (child photos do not block it).

Kit change in the wizard (js/wizard.js, where `kitPieces` and `badges` are reset): empty `fromRecipe` frames are removed; filled ones stay and lose `fromRecipe`, because they hold the child's photo. The new kit then seeds its own frames.

## Calls made by Claude (owner to check)

- Recipe frames on every kit, like kit pieces.
- Tap on an empty frame selects it and opens the picker; cancel leaves it selected.
- Kit change: empty recipe frames removed, filled ones kept.
- Phase A has only the polaroid; the picker comes in phase B.
- Clear all empties a recipe frame and removes a child-added one.

## Left to the builder

- Exact SVG paths and proportions of each frame, matching the owner reference picture.
- How the placeholder overlay is built and hidden in print/export (`body.printing`, `body.exporting-png`).
- How the "Cambia foto" control is shown on a selected frame (button in the panel or a handle).
- How recipe frames are kept under kit pieces (z order).
- Test layout, following the existing jsdom tests.
