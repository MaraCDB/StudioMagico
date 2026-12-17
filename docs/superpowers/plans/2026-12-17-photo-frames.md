# Photo Frames Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Canva-like photo frames inside the Foto tool: a polaroid frame that can sit empty on the sheet, be filled or changed, be placed by kit recipes (phase A), then five more frames and frame switching (phase B).

**Architecture:** A framed photo is a normal entry of `APP_STATE.photos` with a `frame` id; its element holds an inline SVG built in code (`<clipPath>` + `<image preserveAspectRatio="xMidYMid slice">` + decoration). A new UMD module `js/photo-frames.js` owns the frame catalogue and the SVG builder; js/editor.js renders and mutates; js/tools.js owns the Foto panel and the file picker; js/theme-kits.js gives recipe frames.

**Tech Stack:** plain browser JS (UMD modules), Jest + jsdom 20 (`tests/helpers/load-app.js`), ESLint, html2canvas 1.4.1 (CDN) for Esporta PNG.

**Spec:** docs/superpowers/specs/2026-12-16-photo-frames-design.md

## Global Constraints

- Photos without `frame` render and behave exactly as today (`<img>` path untouched).
- `src: null` is allowed only with `frame`.
- Framed `src` is used only if it matches `^data:image/(png|jpeg|gif|webp);base64,`; otherwise the frame renders empty.
- Unknown `frame` id → the photo renders as a plain photo if it has a `src`, and is skipped if it has none.
- Every state mutation calls `this.saveSnapshot()` first.
- Placeholder copy, verbatim: "Tocca per aggiungere una foto". Panel copy: "Aggiungi foto", "Aggiungi cornice vuota"; change button title "Cambia foto".
- The placeholder never prints and never exports; the frame decoration does (empty frame = border only).
- Recipe frames paint under kit pieces; child frames paint like photos (z-index 5).
- Code identifiers and comments in English; no comments except JSDoc on public functions.
- After any css/ or js/ edit: `npm run stamp`, with js/theme-kits-ready.js at HEAD (local copy backed up in .superpowers/tmp/theme-kits-ready.local.js; restore after gates).
- Subtasks run only the related tests (`npx jest --findRelatedTests <changed files>` + new test files); the full suite runs in the final task of each phase, through the `gate-runner` agent.

## Review Focus

1. Draft saved before this feature, with plain photos → opens identical (no `frame` key, same DOM: `.photo-el > img`). Test in Task 3.
2. Draft with a tampered framed photo (`src: "javascript:..."` or `frame: "nope"`) → empty frame / plain-or-skipped, never an `<image href>` with that value. Test in Task 3.
3. Child cancels the file picker on an empty frame, then taps "Aggiungi foto" in the panel → a new plain photo is added, the frame stays empty (picker target reset). Test in Task 4.
4. Undo after filling a frame → frame empty again; redo → filled. Test in Task 4.
5. Undo/redo or `renderAll` on a kit sheet → recipe frame still paints under the cake (DOM order: template svg, recipe frames, kit pieces). Test in Task 6.

---

## Phase A

### Task 1: Spike — SVG clipPath survives Esporta PNG (throwaway, no commit)

**Files:**
- Create (not committed): `.superpowers/tmp/frame-spike.html`

- [ ] **Step 1:** Write a standalone page: html2canvas 1.4.1 from the same CDN URL as index.html:398; a 300×360 `div` with an inline `<svg viewBox="0 0 100 120">` holding a white polaroid card, a `<clipPath>` with a rotated star path, and an `<image href="data:image/png;base64,...">` (a 64×64 red PNG generated in-page via canvas `toDataURL`) clipped by it; the div rotated 10°. A button runs html2canvas on the div (`backgroundColor: null, scale: 2`) and appends the result canvas.
- [ ] **Step 2:** Dispatch the `browser` agent to open the page (served by `node .superpowers/kit-prep/serve.js . 8765`), click the button, and report: pixel at the card centre is red, pixel inside the card but outside the star is white (not red), screenshot of both renders.
- [ ] **Step 3:** Expected: clip respected in the html2canvas output. If not, stop and report to the owner: the plan switches to approach 2 (baked image) and Tasks 2-4 need rewriting.

### Task 2: Frame catalogue and SVG builder

**Files:**
- Create: `js/photo-frames.js`
- Modify: `js/safe-values.js` (export `isSafeRasterDataUri`), `index.html` (script after `js/theme-kits.js`)
- Test: `tests/photo-frames.test.js`

**Interfaces:**
- Produces:
  - `SafeValues.isSafeRasterDataUri(value: unknown) → boolean` (reuses `rasterDataUriPattern`).
  - `PhotoFrames.FRAMES: Array<{ id, label, viewBox: [w, h], window: {x, y, width, height}, clipPath: string (path d in viewBox units), decoration: Array<{tag: 'rect'|'path', attrs: object}>, emptyOutline: {tag, attrs} }>`; phase A has only `polaroid`.
  - `PhotoFrames.getFrame(id: unknown) → frame | null`.
  - `PhotoFrames.frameAspect(id) → number` (viewBox width / height; `NaN`-free, 1 for unknown).
  - `PhotoFrames.buildFrameSvg(document, frameId: string, src: string|null, clipId: string) → SVGSVGElement|null`: decoration under and over the photo as the frame needs; with a safe `src` an `<image>` with `href=src`, `preserveAspectRatio="xMidYMid slice"`, sized to `window`, `clip-path="url(#clipId)"`; without `src` the `emptyOutline` instead of the image. Built only with `createElementNS`; never sets `href` on an unsafe value.
  - `PhotoFrames.newClipId() → string` (`photo-frame-clip-<counter>`, safe for `url(#…)`).

Polaroid values: `viewBox [100, 120]`, window `{x: 6, y: 6, width: 88, height: 88}`, clip = window rectangle, decoration = white card `rect 0,0,100,120 rx 2 fill #FFFFFF stroke #E2D8C6 stroke-width 0.8`, empty outline = window `rect` with `fill none stroke #C9BFAE stroke-width 0.8 stroke-dasharray 3 2`.

- [ ] **Step 1: Write the failing tests** (`tests/photo-frames.test.js`, `require('../js/photo-frames.js')` in a jsdom test environment):

```js
test('isSafeRasterDataUri accepts raster data URIs only', () => {
  expect(SafeValues.isSafeRasterDataUri('data:image/jpeg;base64,AAAA')).toBe(true);
  expect(SafeValues.isSafeRasterDataUri('data:image/svg+xml;base64,AAAA')).toBe(false);
  expect(SafeValues.isSafeRasterDataUri('javascript:alert(1)')).toBe(false);
  expect(SafeValues.isSafeRasterDataUri(null)).toBe(false);
});
test('polaroid is in the catalogue with a 100x120 viewBox', () => {
  expect(PhotoFrames.getFrame('polaroid').viewBox).toEqual([100, 120]);
  expect(PhotoFrames.frameAspect('polaroid')).toBeCloseTo(100 / 120);
  expect(PhotoFrames.getFrame('nope')).toBeNull();
});
test('filled frame clips the photo with slice', () => {
  const svg = PhotoFrames.buildFrameSvg(document, 'polaroid', 'data:image/png;base64,AAAA', 'photo-frame-clip-1');
  const image = svg.querySelector('image');
  expect(image.getAttribute('href')).toBe('data:image/png;base64,AAAA');
  expect(image.getAttribute('preserveAspectRatio')).toBe('xMidYMid slice');
  expect(image.getAttribute('clip-path')).toBe('url(#photo-frame-clip-1)');
  expect(svg.querySelector('clipPath#photo-frame-clip-1')).not.toBeNull();
});
test('empty or unsafe src draws the outline and no image', () => {
  [null, 'javascript:alert(1)'].forEach(src => {
    const svg = PhotoFrames.buildFrameSvg(document, 'polaroid', src, 'photo-frame-clip-2');
    expect(svg.querySelector('image')).toBeNull();
    expect(svg.querySelector('[stroke-dasharray]')).not.toBeNull();
  });
});
test('unknown frame builds nothing', () => {
  expect(PhotoFrames.buildFrameSvg(document, 'nope', null, 'photo-frame-clip-3')).toBeNull();
});
test('clip ids are unique', () => {
  expect(PhotoFrames.newClipId()).not.toBe(PhotoFrames.newClipId());
});
```

- [ ] **Step 2:** `npx jest tests/photo-frames.test.js` → FAIL (module missing).
- [ ] **Step 3:** Implement `js/photo-frames.js` in the UMD pattern of js/theme-kits.js (`module.exports` / `root.PhotoFrames`, SafeValues via `require('./safe-values.js')` in CommonJS like js/festas.js:6). Add `isSafeRasterDataUri` to the safe-values api. Add `<script src="js/photo-frames.js">` after theme-kits.js in index.html.
- [ ] **Step 4:** `npx jest tests/photo-frames.test.js` → PASS; `npm run lint` → PASS.
- [ ] **Step 5:** `npm run stamp`, commit `feat(photos): frame catalogue with the polaroid and a safe svg builder`.

### Task 3: Editor renders framed photos and adds empty frames

**Files:**
- Modify: `js/editor.js` (`_createPhotoEl` ~1135, new `addEmptyFrame`), `css/canvas.css` (`.photo-el.is-framed`, `.frame-placeholder`), `css/print.css` (hide `.frame-placeholder` in `body.printing` and `body.exporting-png #card-canvas`)
- Test: `tests/photo-frames-editor.test.js`

**Interfaces:**
- Consumes: Task 2 `PhotoFrames.*`, `SafeValues.isSafeRasterDataUri`.
- Produces:
  - `editor.addEmptyFrame(frameId = 'polaroid') → string` (new id): saveSnapshot, pushes `{id, frame, src: null, aspect: 1, widthPct: 35, xPct: 50, yPct: 50, rotation: 0}`, creates the element, selects it.
  - Framed element: `div.photo-el.is-framed[data-id]` with `style.aspectRatio = frameAspect` (as `"<w> / <h>"`), child `svg.photo-frame-svg` from `buildFrameSvg`, and — only when the frame is empty — child `div.frame-placeholder` with the camera icon (`window.UiIcons`, same icon as the Foto button) and the text "Tocca per aggiungere una foto". Same handles as photos (`_appendPhotoControls`).
  - Rule in `_createPhotoEl`: `const frame = PhotoFrames.getFrame(data.frame)`; frame → framed path; no frame and a `src` → today's `<img>` path unchanged; no frame and no `src` → return null without adding anything.

- [ ] **Step 1: Write the failing tests** (boot with `loadApp()` like tests/clear-all.test.js `startKitEditor`, but `tipo = 'biglietto'`, no kit):
  - `addEmptyFrame adds a selected empty polaroid with the placeholder`: one new `APP_STATE.photos` entry `{frame: 'polaroid', src: null}`; element has class `is-framed`, `selected`; `.frame-placeholder` text is "Tocca per aggiungere una foto"; no `<image>`.
  - `undo removes the empty frame`: `editor.undo()` → photos length back, element gone.
  - `old plain photo renders as before`: state photo `{id:'p1', src:'data:image/jpeg;base64,AAAA', aspect:1.5, widthPct:35, xPct:50, yPct:50, rotation:0}` → `renderPhotos()` → `.photo-el[data-id="p1"] > img` with that src, no `is-framed`, no `svg.photo-frame-svg`.
  - `tampered framed photo renders empty`: `{frame:'polaroid', src:'javascript:alert(1)'}` → no `<image>`, placeholder present.
  - `unknown frame without src is skipped`: `{frame:'nope', src:null}` → no element.
  - `an empty frame has the photo handles and the delete button removes it` (four `.photo-handle`, `.photo-rotate-handle`, `.photo-delete-btn`; click delete → entry gone).
  - `placeholder is hidden in print and export` (code-reading guard): `fs.readFileSync('css/print.css')` contains `.frame-placeholder` inside a `body.printing` rule and inside a `body.exporting-png #card-canvas` rule.
- [ ] **Step 2:** `npx jest tests/photo-frames-editor.test.js` → FAIL.
- [ ] **Step 3:** Implement. Placeholder: centred over the photo window, pointer-events none (the tap is handled by the element in Task 4), font `var(--ui-font-title)`, colour `var(--ui-ink-soft)`.
- [ ] **Step 4:** `npx jest tests/photo-frames-editor.test.js tests/photo-frames.test.js` + `npx jest --findRelatedTests js/editor.js` → PASS; lint PASS.
- [ ] **Step 5:** stamp, commit `feat(photos): editor renders framed photos and empty frames`.

### Task 4: Fill and change a frame

**Files:**
- Modify: `js/tools.js` (`window.tools.photo`: `pickFor`, `_onFileChange` ~1946, `_openPicker`), `js/editor.js` (`setPhotoSource`, tap handler, change button in `_appendPhotoControls` for framed photos), `css/canvas.css` (`.photo-change-btn`, shown only on `.photo-el.is-framed.selected`), `css/print.css` (hide `.photo-change-btn` with the other photo handles in both states)
- Test: `tests/photo-frames-editor.test.js`

**Interfaces:**
- Consumes: Task 3 `addEmptyFrame`, framed element.
- Produces:
  - `tools.photo.pickFor(photoId: string) → void`: stores `targetPhotoId`, opens the file input.
  - `tools.photo._openPicker()` clears `targetPhotoId` before opening.
  - `_onFileChange`: after compression, `targetPhotoId` set and still in `APP_STATE.photos` → `editor.setPhotoSource(targetPhotoId, src, aspect)`, else `editor.addPhoto(src, aspect)`; always clears `targetPhotoId`.
  - `editor.setPhotoSource(id: string, src: string, aspect: number) → void`: saveSnapshot; sets `src`, `aspect`; keeps `frame`, `xPct`, `yPct`, `widthPct`, `rotation`; replaces the element in place (same DOM position); keeps it selected.
  - Tap (no drag) on an empty framed photo: selects it and calls `tools.photo.pickFor(id)` (`_attachPhotoMoveDrag(el, data, 'photos', onTap)`). Tap on a filled frame: only selects.
  - `button.photo-change-btn[title="Cambia foto"]` on filled framed photos → `tools.photo.pickFor(id)`.

- [ ] **Step 1: Write the failing tests** (stub `tools.photo._compressImage` to resolve `{src:'data:image/png;base64,BBBB', aspect: 2}`; trigger `_onFileChange({target:{files:[{size:10, name:'a.png'}], value:''}})`):
  - `tap on an empty frame opens the picker for it`: spy `fileInputEl.click`; pointer tap on the element → spy called, `tools.photo.targetPhotoId === id`.
  - `chosen file fills the frame without moving it`: set position `{xPct:30, yPct:50, widthPct:27, rotation:10}`, `pickFor(id)`, file change → same entry has `src` BBBB, same four values, `frame` polaroid; `<image href>` BBBB; no placeholder; photos length unchanged.
  - `cancelled picker does not leak into Aggiungi foto`: `pickFor(id)`, no change event, then `_openPicker()` + file change → a new plain photo is added; the frame is still empty.
  - `undo empties the frame, redo fills it`.
  - `Cambia foto replaces the image and keeps the frame`: filled frame selected, click `.photo-change-btn`, file change with CCCC → `src` CCCC, `frame` polaroid.
  - `change button exists only on framed photos`: plain photo has no `.photo-change-btn`.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** `npx jest tests/photo-frames-editor.test.js tests/photo-encoding.test.js` + `--findRelatedTests js/tools.js js/editor.js` → PASS; lint PASS.
- [ ] **Step 5:** stamp, commit `feat(photos): tap an empty frame or Cambia foto to fill it`.

### Task 5: Foto panel

**Files:**
- Modify: `js/tools.js` (`window.tools.photo.init` ~1906: panel `#panel-photo`; `closeAllExcept` ~26: close it), `css/editor.css` (panel styles, reuse the shape panel look), `css/print.css` (`body.printing #panel-photo` hidden)
- Test: `tests/photo-panel.test.js`

**Interfaces:**
- Consumes: Task 3 `editor.addEmptyFrame`, `tools.photo._openPicker`.
- Produces: `tools.photo.panelEl`, `tools.photo._setOpen(open: boolean)`, `tools.photo.togglePanel()`. The Foto button toggles the panel (no longer opens the picker directly). Panel buttons: `[data-photo-action="add-photo"]` "Aggiungi foto" → close panel + `_openPicker()`; `[data-photo-action="add-frame"]` "Aggiungi cornice vuota" → close panel + `editor.addEmptyFrame('polaroid')`. Mobile: `window.MobileShell.decorateSheet(panel, () => this._setOpen(false))` as tools.shape. Opening another tool closes it (`closeAllExcept`).

- [ ] **Step 1: Write the failing tests:**
  - `Foto button opens the panel with the two actions` (labels verbatim).
  - `Aggiungi foto opens the file picker` (spy on `fileInputEl.click`, `targetPhotoId` null).
  - `Aggiungi cornice vuota adds an empty polaroid and closes the panel`.
  - `opening the shape panel closes the photo panel` (desktop and mobile via `LayoutMode.isMobile` stub, following existing tool tests).
- [ ] **Step 2:** run → FAIL. Then update any existing test that expected the Foto button to open the picker directly (search `data-tool="photo"` in tests/).
- [ ] **Step 3:** implement.
- [ ] **Step 4:** `npx jest tests/photo-panel.test.js` + `--findRelatedTests js/tools.js` → PASS; lint PASS.
- [ ] **Step 5:** stamp, commit `feat(photos): Foto panel with Aggiungi foto and Aggiungi cornice vuota`.

### Task 6: Recipe frames, kit change, Clear all

**Files:**
- Modify: `js/theme-kits.js` (`RECIPES.biglietto.frames`, `buildRecipeFrames`), `js/editor.js` (seeding in `init` ~293, DOM order of recipe frames in `_createPhotoEl`/`renderPhotos` and of kit pieces in `_createKitPieceEl` ~1443, `_doClearAll` ~3153), `js/wizard.js` (`selectTemplate` ~380)
- Test: `tests/theme-kits.test.js`, `tests/photo-frames-recipe.test.js`

**Interfaces:**
- Consumes: Task 2 `PhotoFrames.getFrame`, Task 3 framed rendering.
- Produces:
  - `RECIPES.biglietto.frames = [{ frame: 'polaroid', xPct: 30, yPct: 50, widthPct: 27, rotation: 10 }]`.
  - `ThemeKits.buildRecipeFrames(kitId, tipo, makeId) → Array<{id, frame, src: null, aspect: 1, xPct, yPct, widthPct, rotation, fromRecipe: true}>` (`[]` for unknown kit/tipo or no `frames`).
  - Seeding: inside the existing `if (state.kitId && !state._restoredFromDraft && state.kitPieces.length === 0)` block, push `buildRecipeFrames(...)` into `state.photos` only when no photo has `fromRecipe`. Ids from a new `_newPhotoId()` (same format as `addPhoto`: `ph_<time36>_<rand5>`; refactor `addPhoto` to use it).
  - DOM order on every render path: `svg.template-svg` → recipe frames (`.photo-el.is-recipe-frame`, CSS `z-index: auto`) → kit pieces. Child photos/frames keep z-index 5.
  - `ThemeKits.releaseRecipeFrames(photos) → photos`: removes `fromRecipe` entries without `src`; filled ones are kept with `fromRecipe` deleted. Called in `selectTemplate` when `kitChanged`.
  - `_doClearAll`: `state.photos = this._keepTemplateItems('photos', p => p.fromRecipe === true).map(p => (p.fromRecipe ? { ...p, src: null } : p))`; update the `clearAll` JSDoc.

- [ ] **Step 1: Write the failing tests:**
  - theme-kits.test.js: `buildRecipeFrames gives the biglietto polaroid` (exact object with `id-0`), `[]` for `invito` and for unknown kit; frame placement within 0-100 like the existing bounds test.
  - photo-frames-recipe.test.js (boot like `startKitEditor`, `tipo = 'biglietto'`):
    - `a fresh kit sheet gets one empty recipe frame` (`fromRecipe`, polaroid, values above).
    - `recipe frame comes before the kit pieces in the DOM`, also after `editor.undo()` following any mutation and after `editor.renderAll()` (Review Focus 5).
    - `a draft restore does not add a second frame`.
    - `kit change drops the empty recipe frame and keeps a filled one without fromRecipe`.
    - `Clear all empties the recipe frame and removes a child frame`.
- [ ] **Step 2:** run → FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** new tests + `npx jest tests/clear-all.test.js tests/wizard-kits.test.js tests/kit-piece.test.js tests/theme-kits.test.js` + `--findRelatedTests js/editor.js js/wizard.js js/theme-kits.js` → PASS; lint PASS.
- [ ] **Step 5:** stamp, commit `feat(kits): biglietto recipe places an empty polaroid frame`.

### Task 7: Phase A verification and release

- [ ] **Step 1:** `git checkout -- js/theme-kits-ready.js` (backup exists), `npm run stamp`, then `gate-runner`: `npm run lint` + full `npm test` → all green.
- [ ] **Step 2:** `browser` agent on `node .superpowers/kit-prep/serve.js . 8765`, `/?kit=test`, Biglietto: screenshot of the empty tilted polaroid under cake and gift; the real file dialog cannot be automated, so fill the frame with `editor.setPhotoSource` from the console; run Esporta PNG and check the downloaded PNG shows the clipped photo and no handles; empty frame export shows the dashed outline and no placeholder text. Desktop 1280×800 and phone 390×844.
- [ ] **Step 3:** Restore `.superpowers/tmp/theme-kits-ready.local.js`. Push branch, fast-forward `main`, push. Board: SMG-21 and SMG-22 evidence + `in-review`. Owner checks online at `?kit=test` (Pages cache up to 10 minutes), including Stampa A4 on paper or print preview, which the agent cannot automate.

## Phase B

### Task 8: Five more frames

**Files:**
- Modify: `js/photo-frames.js`
- Test: `tests/photo-frames.test.js`

**Interfaces:**
- Produces: catalogue entries `rounded`, `circle`, `pin`, `stamp`, `puzzle` (order in `FRAMES`: polaroid, rounded, circle, pin, stamp, puzzle). Looks from the owner reference picture:
  - `rounded`: viewBox `[100, 100]`, clip = rect rx 12, decoration = same rect `stroke #5BC0EB stroke-width 3`.
  - `circle`: `[100, 100]`, clip = circle r 48, decoration = circle `stroke #FFFFFF stroke-width 3`.
  - `pin`: `[100, 125]`, clip = inverted drop (circle top + point at the bottom), decoration = same path `stroke #E63946 stroke-width 4`.
  - `stamp`: `[100, 120]`, decoration = white card with perforated edge (semicircle bites every ~8 units), clip = inner rect inset 10.
  - `puzzle`: `[100, 100]`, clip and decoration = puzzle piece with one knob out on top and right, one socket on left, `stroke #9BE564 stroke-width 3`.

- [ ] **Step 1:** Tests: `each frame builds a filled svg with a clip and an empty svg with no image` (loop over the six ids); `FRAMES ids are in catalogue order`.
- [ ] **Step 2:** run → FAIL. **Step 3:** implement paths. **Step 4:** run → PASS; lint.
- [ ] **Step 5:** `browser` agent screenshot of the six frames filled and empty, compared by eye with the owner reference picture (paths tuned until they read clearly at 25% sheet width). stamp, commit `feat(photos): rounded, circle, pin, stamp and puzzle frames`.

### Task 9: Frame picker and frame switching

**Files:**
- Modify: `js/tools.js` (panel grid), `js/editor.js` (`setPhotoFrame`), `css/editor.css`
- Test: `tests/photo-panel.test.js`, `tests/photo-frames-editor.test.js`

**Interfaces:**
- Consumes: Task 8 catalogue, Task 5 panel.
- Produces:
  - Panel grid `.frame-grid` with `button[data-frame-id]` per frame (small preview from `buildFrameSvg(document, id, null, newClipId())`), replacing the single "Aggiungi cornice vuota" button: title "Cornici".
  - With no photo selected when the panel opens: tapping a frame → `editor.addEmptyFrame(id)`.
  - With a photo selected (`APP_STATE.selectedPhotoId`) when the panel opens: title "Cambia la cornice"; tapping a frame → `editor.setPhotoFrame(selectedId, id)`; extra button `[data-frame-id=""]` "Nessuna cornice", shown only if the selected photo has a `src`.
  - `editor.setPhotoFrame(id: string, frameId: string|null) → void`: saveSnapshot; sets or deletes `frame` (null only when `src` exists); keeps position, size, rotation, `src`, `fromRecipe`; re-renders in place; keeps selection.

- [ ] **Step 1: Write the failing tests:**
  - `frame grid lists the six frames`.
  - `tapping a frame with nothing selected adds that empty frame`.
  - `a selected plain photo can get a frame and lose it again` (same src and position both ways).
  - `Nessuna cornice is hidden for an empty frame`.
  - `undo restores the previous frame`.
  - `the photo stays selected after tapping the Foto button` (pins the selection the panel relies on).
- [ ] **Step 2:** run → FAIL. **Step 3:** implement. **Step 4:** run new + related → PASS; lint.
- [ ] **Step 5:** stamp, commit `feat(photos): choose and switch photo frames from the Foto panel`.

### Task 10: Phase B verification and release

- [ ] Same as Task 7, with screenshots of all six frames and one Esporta PNG per frame. Board: SMG-21 evidence updated, owner test on phone and desktop.
