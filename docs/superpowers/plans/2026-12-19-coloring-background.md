# Colouring background behind the lines (SMG-30) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In colora mode the Sfondo colour covers the whole sheet around the lines, bucket/brush colours stay pure, and the black lines stay on top.

**Architecture:** A new module `js/coloring-lines.js` turns the opaque white of a colouring PNG into transparency (pure pixel function plus a canvas wrapper). `editor._installTemplateBackground` runs it once per colouring template (flag `template.transparentLines`), and colouring pages get a layer order: sheet background, then `#brush-canvas` with no blend mode, then the line drawing, then photos/shapes/stickers/texts.

**Tech Stack:** vanilla JS (IIFE modules on `window`, CommonJS export for jest), CSS, jest 29 + jsdom (no `canvas` npm package).

**Spec:** `docs/superpowers/specs/2026-12-19-coloring-background-design.md`

## Global Constraints

- Code, names and comments in English; comments only to document public functions.
- After every change to `css/` or `js/` (and `index.html` script tags): `npm run stamp`.
- Gates: `npm run lint` and jest. Per task run only the related tests (`npx jest --findRelatedTests <changed js files>` plus the new test files plus `tests/asset-versions.test.js`); full suite only in the final review.
- `js/theme-kits-ready.js` has local edits that are never committed. Before gates: copy it to `.superpowers/tmp/theme-kits-ready.local.js`, `git checkout -- js/theme-kits-ready.js`, run gates, then copy it back.
- Never touch: `assets/themes/{animals,birthday,christmas}/`, `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`, `theme_art/`, the files in `colouring_pages/`, `scripts/optimize-coloring-pages.mjs`.
- One branch only: `feat/wood-table-redesign`. No Co-Authored-By trailer.

## Review Focus

1. Anti-aliased grey edge pixels of the lines: after conversion they must look identical over white (no thinner or lighter lines) — pinned by the "grey pixel composites back to the same grey" test in Task 1.
2. Drawings that already carry transparency (`gatto`, `gufo`, `torta_semplice`, `tRNS`): a transparent source pixel must stay fully transparent, not turn black — pinned by the "transparent source stays transparent" test in Task 1.
3. The user leaves the document (home, another drawing) before the async conversion ends: the stale result must not overwrite the new document's template — pinned by the "drops a stale conversion" test in Task 2.
4. Brush tab active and the stroke starts on a photo or shape lying above the colours: the stroke must draw, not grab the photo — pinned by the CSS pointer-events test in Task 2.
5. Wizard/free/kit documents must keep today's look (`svg.template-svg` z-index 0, brush above photos, kit background rule) — pinned by the "non-colouring template keeps z-index 0 and no class" test in Task 2.

---

### Task 1: `js/coloring-lines.js` — white to transparency

**Files:**
- Create: `js/coloring-lines.js`
- Modify: `index.html` (script tag right after `js/safe-values.js`, line ~404)
- Test: `tests/coloring-lines.test.js`

**Interfaces:**
- Produces (on `window.ColoringLines`, and `module.exports` under jest, same pattern as `js/shape-geometry.js`):
  - `whiteToAlpha(pixels: Uint8ClampedArray): void` — in place, RGBA order.
  - `extractImageHref(svgMarkup: string): string | null` — the first `<image href="data:image/(png|jpeg|gif|webp);base64,...">` value, else `null`.
  - `convertColoringSvg(svgMarkup: string): Promise<string | null>` — the same markup with that href replaced by the transparent PNG data URL; `null` when there is no data-URL image, the image fails to load, `getContext('2d')` is unavailable, or anything throws. Never rejects.

- [ ] **Step 1: Write the failing tests** in `tests/coloring-lines.test.js` (require `../js/coloring-lines.js`):
  - `white becomes fully transparent`: `[255,255,255,255]` becomes `[0,0,0,0]`.
  - `black stays opaque black`: `[0,0,0,255]` stays `[0,0,0,255]`.
  - `grey pixel composites back to the same grey`: `[128,128,128,255]` gives alpha `127` (`Math.round((1 - 128/255) * 255)`), and `rgb*alpha/255 + 255*(1-alpha/255)` is within 1 of 128 for each channel.
  - `coloured pixel keeps its look over white`: `[255,0,0,255]` gives alpha 255 and rgb `[255,0,0]`; `[255,128,128,255]` composites back within 1 of the source.
  - `transparent source stays transparent`: `[0,0,0,0]` and `[255,255,255,0]` become `[0,0,0,0]`.
  - `is idempotent`: a mixed array of 6 pixels (white, black, grey 128, red, pink 255/128/128, half-alpha black `[0,0,0,128]`) converted twice equals converted once (each channel within 1).
  - `extractImageHref`: returns the href from the markup `rasterFileToColoringSvg` builds (`<svg class="template-svg" ...><image href="data:image/png;base64,AAAA" x="0" .../></svg>`); returns `null` for `<svg></svg>` and for `href="https://x/y.png"`.
  - `convertColoringSvg resolves null when there is no data-URL image`: `await convertColoringSvg('<svg></svg>')` is `null`.
  - `convertColoringSvg swaps the href`: in the jsdom environment stub `window.Image` with a class whose `src` setter sets `naturalWidth = 2`, `naturalHeight = 1` and calls `onload` on a microtask; stub `HTMLCanvasElement.prototype.getContext` to return `{ drawImage(){}, getImageData: () => ({ data: new Uint8ClampedArray([255,255,255,255, 0,0,0,255]) }), putImageData: jest.fn() }` and `HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,BBBB'`. Expect the result to contain `href="data:image/png;base64,BBBB"`, not `AAAA`, and `putImageData` called with data `[0,0,0,0, 0,0,0,255]`.
  - `convertColoringSvg resolves null when the canvas has no 2d context`: same Image stub, `getContext` returns `null`; result is `null`.

- [ ] **Step 2: Run the tests, expect FAIL** — `npx jest tests/coloring-lines.test.js` → "Cannot find module '../js/coloring-lines.js'".

- [ ] **Step 3: Implement `js/coloring-lines.js`.** Per pixel (spec, "unmultiply white"), with `a = A/255`:

```js
const composited = [R, G, B].map((channel) => channel * a + 255 * (1 - a));
const alpha = 1 - Math.min(...composited) / 255;
// alpha <= 0 → [0,0,0,0]; else rgb' = (c - 255 * (1 - alpha)) / alpha, alpha' = alpha * 255 (rounded, clamped by the array)
```

  `convertColoringSvg` loads the href into `new Image()`, draws it on a `document.createElement('canvas')` of `naturalWidth × naturalHeight`, runs `whiteToAlpha` on `getImageData(...).data`, `putImageData`, then replaces the old href with `canvas.toDataURL('image/png')` (plain string replace of the extracted href). Write a JSDoc block for each public function.

- [ ] **Step 4: Add the script tag** `<script src="js/coloring-lines.js"></script>` after the `js/safe-values.js` tag in `index.html`, then `npm run stamp` (adds `?v=`).

- [ ] **Step 5: Run the tests, expect PASS** — `npx jest tests/coloring-lines.test.js tests/asset-versions.test.js` and `npx eslint js/coloring-lines.js tests/coloring-lines.test.js`.

- [ ] **Step 6: Commit**

```bash
git add js/coloring-lines.js tests/coloring-lines.test.js index.html
git commit -m "feat(colora): convert the white of a colouring drawing to transparency (SMG-30)"
```

---

### Task 2: Colouring-page layers and the one-time conversion in the editor

**Files:**
- Modify: `js/editor.js` — `_installTemplateBackground` (~903-936), `initBrushCanvas` (~2979-2983)
- Modify: `css/canvas.css` — `#brush-canvas` block (~339-348) and the `#card-canvas.brush-tab-active` pointer-events rule (~359-363)
- Test: `tests/coloring-background.test.js`

**Interfaces:**
- Consumes: `window.ColoringLines.convertColoringSvg(svgMarkup): Promise<string | null>` (Task 1).
- Produces: class `coloring-page` on `#card-canvas` while the template has `isColoringPage: true`; template flag `transparentLines: true` after a successful conversion.

- [ ] **Step 1: Write the failing tests** in `tests/coloring-background.test.js`, using `loadApp({ width: 390, height: 844 })` like `tests/user-template-svg.test.js` (`window.scrollTo = () => {}`, `window.fetch = jest.fn(() => Promise.resolve({ ok: false }))`, `localStorage.clear()`). A helper opens a colouring page: `APP_STATE.tipo = 'colora'`, `APP_STATE.template = { nome: 'Colora', background: '#FFFFFF', svg: '<svg class="template-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 3"><image href="data:image/png;base64,AAAA" x="0" y="0" width="2" height="3"/></svg>', isColoringPage: true, orientation: 'portrait', hasColorable: false }`, with `window.ColoringLines.convertColoringSvg` replaced by a `jest.fn` before `editor.init()`. Tests:
  - `marks the sheet as a colouring page`: `#card-canvas` has class `coloring-page`; `svg.template-svg` has `style.zIndex === '2'`.
  - `shows the template background on the sheet`: with `background: 'rgb(170, 230, 200)'`, `#card-canvas` `style.background` contains `rgb(170, 230, 200)`.
  - `brush canvas has no blend mode`: `#brush-canvas` `style.mixBlendMode` is `''` (call `editor.initBrushCanvas()` if init does not create it).
  - `swaps in the converted drawing once`: the stub resolves `'<svg class="template-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 3"><image href="data:image/png;base64,BBBB" x="0" y="0" width="2" height="3"/></svg>'`; after `await new Promise((r) => setTimeout(r, 0))`, `APP_STATE.template.svg` contains `BBBB`, `APP_STATE.template.transparentLines === true`, the DOM `svg.template-svg image` href contains `BBBB`, there is exactly one `svg.template-svg`, the stub was called once.
  - `skips the conversion when already done`: template with `transparentLines: true` → stub not called.
  - `keeps the drawing when the conversion fails`: stub resolves `null` → template svg still contains `AAAA`, no `transparentLines`.
  - `drops a stale conversion`: stub returns a promise you resolve manually; before resolving, set `window.APP_STATE.template = window.TEMPLATES.biglietto[0]` (and `APP_STATE.tipo = 'biglietto'`, `editor.init()`); then resolve with the `BBBB` markup and flush → `APP_STATE.template` is still the biglietto template, `TEMPLATES.biglietto[0].svg` does not contain `BBBB`.
  - `non-colouring template keeps z-index 0 and no class`: open `TEMPLATES.biglietto[0]` → no `coloring-page` class, `svg.template-svg` `style.zIndex === '0'`, stub not called.
  - CSS (`readCss('canvas')` from `tests/helpers/read-css.js`): a rule `#card-canvas.coloring-page #brush-canvas` with `z-index: 1`; the `#card-canvas.brush-tab-active` pointer-events: none rule also lists `.photo-el` and `.shape-el`.

- [ ] **Step 2: Run the tests, expect FAIL** — `npx jest tests/coloring-background.test.js`.

- [ ] **Step 3: Change `_installTemplateBackground`.** Toggle `coloring-page` on `#card-canvas` from `Boolean(tpl.isColoringPage)` (also in the no-svg branch). Inline background: `sanitizeBackground(tpl.background, '')` when `tpl.kitId || tpl.isColoringPage`, else `''` as today. `svg.style.zIndex = tpl.isColoringPage ? '2' : '0'`. When `tpl.isColoringPage && !tpl.transparentLines && window.ColoringLines`: call `convertColoringSvg(tpl.svg)`; on a non-null result, only if `window.APP_STATE.template === tpl`, set `tpl.svg = result`, `tpl.transparentLines = true`, and call `this._installTemplateBackground()` again. No snapshot (not a user action).

- [ ] **Step 4: Remove the `multiply` line** in `initBrushCanvas` and its comment (the brush canvas keeps no blend mode in every mode).

- [ ] **Step 5: CSS in `css/canvas.css`:** add `#card-canvas.coloring-page #brush-canvas { z-index: 1; }` after the `#brush-canvas` block; add `#card-canvas.brush-tab-active .photo-el` and `#card-canvas.brush-tab-active .shape-el` to the existing pointer-events: none selector list. Then `npm run stamp`.

- [ ] **Step 6: Run the tests, expect PASS** — `npx jest tests/coloring-background.test.js tests/asset-versions.test.js` plus `npx jest --findRelatedTests js/editor.js` (covers `tests/brush-pointer.test.js`, `tests/bucket-cursor.test.js`, `tests/kit-sheet-background.test.js`, `tests/user-template-svg.test.js`, `tests/new-project-from-home.test.js`, `tests/photo-frames-recipe.test.js`), then `npx eslint js/editor.js tests/coloring-background.test.js`.

- [ ] **Step 7: Commit**

```bash
git add js/editor.js css/canvas.css index.html tests/coloring-background.test.js
git commit -m "fix(colora): background shows behind the line drawing, lines above the colours (SMG-30)"
```

---

### Final verification (controller, after the whole-branch review)

- [ ] Full gates via `gate-runner`: `npm run lint`, `npx jest` (all green; baseline 1375 + new tests), stamp clean (`npm run stamp` leaves no diff).
- [ ] Browser check via agent `browser` on a local static server: open Colora → Elefante (portrait), Sfondo → Tinta unita menta → whole sheet mint around the lines; bucket on the elephant body → pure colour inside the lines, lines black on top; brush stroke over a line → line stays on top; export PNG → lines above colours; reopen a colora draft saved before the change → converted. Report the data-URL size of the converted elefante (spec constraint on draft size).
