# Print on A4 at Real Size Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every format prints on one A4 sheet at its real size, centered, never stretched, with corner crop marks (board bug SMG-8).

**Architecture:** A pure `printLayout` function in `js/stage.js` gives, per card type, the A4 orientation, printed size in mm, crop-mark flag and the uniform scale from the editor reference sheet to that size. The editor writes `@page` from it, and at print time sets a CSS variable `--print-scale` on `#card-canvas` and adds a `#print-crop-marks` frame; `@media print` centers the sheet at its reference px size and applies `scale(var(--print-scale))` instead of stretching it to 100% × 100%.

**Tech Stack:** vanilla JS (UMD-style modules on `window`), CSS, Jest 29 + jsdom, ESLint 9.

**Spec:** `docs/superpowers/specs/2026-11-29-print-a4-real-size-design.md`

## Global Constraints

- Branch: create `fix/print-a4` from `main` (88f2cb1) before Task 1. Do not stage `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`.
- Page is always `@page { size: A4 portrait|landscape; margin: 0; }`.
- Real sizes (mm, width × height) and A4 orientation: invito 148 × (148 × 210 / 297) ≈ 148 × 104.6 portrait (A6 width; height follows the editor's 297:210 sheet so nothing stretches); biglietto 150 × 100 portrait; segnalibro 50 × 150 portrait; striscione 280 × 70 landscape; certificato 200 × (200 × 297 / 210) portrait; crop marks on all five.
- libero: size = freeSize cm × 10; landscape when w > h, else portrait; printable area 200 × 287 mm (portrait) / 287 × 200 mm (landscape); scale down only, never up, proportions kept; crop marks yes.
- colora: full A4 page in the template orientation (210 × 297 or 297 × 210), no crop marks.
- Scale: `scale = widthMm × 96 / 25.4 / referenceWidthPx`.
- Certificate reference sheet: 500 × 500 × 297 / 210 px; `.ratio-certificato` is `210 / 297`.
- Code in English; no comments except JSDoc on public functions. Leave existing Italian comments untouched.
- Subtask runs: `npx jest <new/changed test files>` plus `npx jest --findRelatedTests <changed js files>`; code-reading CSS tests (`tests/export-print-hides-selection-ui.test.js`, `tests/print-css.test.js`) are run by name. Full suite + `npm run lint` only at final review.

## Review Focus

- Ctrl+P (browser menu print) without the Stampa button: `beforeprint` must still set the scale and crop marks — covered because both go in `_prePrint`; test in Task 2 calls `_prePrint` directly, and the existing listener wiring is unchanged.
- Repeated print: two `_prePrint` / `_postPrint` cycles must not leave two `#print-crop-marks` or a stale `--print-scale` — Task 2 test `second print cycle leaves one crop frame`.
- Switching format after a print (striscione then certificato): `@page` orientation must follow the new format — Task 2 test `page style follows the format`.
- libero far larger than A4 (e.g. 100 × 10 cm): must shrink to the printable width, not spill to a second page — Task 1 test `libero larger than A4 shrinks to fit`.
- Old certificate drafts: positions are %, so they reopen without errors; covered by the unchanged draft restore and by the reference-size test in Task 1.

---

### Task 1: Print layout per format and A4 certificate sheet

**Files:**
- Modify: `js/stage.js` (`fixedSheetSizes` line 17; new `printLayout` after `sheetReferenceSize`, line 77; export in `api`, line 403)
- Modify: `css/style.css:1097` (`.ratio-certificato`)
- Test: `tests/stage.test.js` (reference sizes test, lines 31-50; new `describe('print layout')`)

**Interfaces:**
- Produces: `SheetStage.printLayout(cardType: string, options?: { orientation?: 'portrait'|'landscape', freeSize?: { w: number, h: number } }) => { pageOrientation: 'portrait'|'landscape', widthMm: number, heightMm: number, cropMarks: boolean, scale: number }`. Same options and defaults as `sheetReferenceSize`; unknown types fall back to biglietto like `sheetReferenceSize`.

- [ ] **Step 1: Write the failing tests**

In the existing `reference sizes` test, add:
```js
const certificato = SheetStage.sheetReferenceSize('certificato');
expect(certificato.width).toBe(500);
expect(certificato.height).toBeCloseTo(707.14, 2);
```
New block:
```js
describe('print layout', () => {
  const pxPerMm = 96 / 25.4;

  test.each([
    ['invito', 'portrait', 148, 148 * 210 / 297],
    ['biglietto', 'portrait', 150, 100],
    ['segnalibro', 'portrait', 50, 150],
    ['striscione', 'landscape', 280, 70],
    ['certificato', 'portrait', 200, 200 * 297 / 210],
  ])('%s prints at real size on A4 %s', (cardType, pageOrientation, widthMm, heightMm) => {
    const layout = SheetStage.printLayout(cardType);
    expect(layout.pageOrientation).toBe(pageOrientation);
    expect(layout.widthMm).toBeCloseTo(widthMm, 2);
    expect(layout.heightMm).toBeCloseTo(heightMm, 2);
    expect(layout.cropMarks).toBe(true);
    const reference = SheetStage.sheetReferenceSize(cardType);
    expect(layout.scale).toBeCloseTo(widthMm * pxPerMm / reference.width, 4);
    expect(reference.height * layout.scale).toBeCloseTo(heightMm * pxPerMm, 1);
  });

  test('libero that fits prints at its real size', () => {
    const layout = SheetStage.printLayout('libero', { freeSize: { w: 15, h: 10 } });
    expect(layout).toMatchObject({ pageOrientation: 'landscape', widthMm: 150, heightMm: 100, cropMarks: true });
  });

  test('libero taller than wide uses a portrait page', () => {
    expect(SheetStage.printLayout('libero', { freeSize: { w: 10, h: 20 } }).pageOrientation).toBe('portrait');
  });

  test('libero larger than A4 shrinks to fit', () => {
    const wide = SheetStage.printLayout('libero', { freeSize: { w: 100, h: 10 } });
    expect(wide.pageOrientation).toBe('landscape');
    expect(wide.widthMm).toBeCloseTo(287, 2);
    expect(wide.heightMm).toBeCloseTo(28.7, 2);
    const tall = SheetStage.printLayout('libero', { freeSize: { w: 30, h: 40 } });
    expect(tall.pageOrientation).toBe('portrait');
    expect(tall.widthMm).toBeCloseTo(200, 2);
    expect(tall.heightMm).toBeCloseTo(266.67, 2);
  });

  test('colora fills the A4 page without crop marks', () => {
    expect(SheetStage.printLayout('colora', { orientation: 'portrait' }))
      .toMatchObject({ pageOrientation: 'portrait', widthMm: 210, heightMm: 297, cropMarks: false });
    expect(SheetStage.printLayout('colora', { orientation: 'landscape' }))
      .toMatchObject({ pageOrientation: 'landscape', widthMm: 297, heightMm: 210, cropMarks: false });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx jest tests/stage.test.js`
Expected: FAIL — certificate height 666.67, `SheetStage.printLayout is not a function`.

- [ ] **Step 3: Implement**

- `fixedSheetSizes.certificato` → `{ width: 500, height: 500 * 297 / 210 }`.
- `css/style.css:1097` → `.ratio-certificato { aspect-ratio: 210 / 297; }`.
- `printLayout` in `js/stage.js`, with JSDoc. A `fixedPrintSizes` table next to `fixedSheetSizes` holds the five formats' `{ widthMm, heightMm, pageOrientation }`. libero: real mm from freeSize, then factor `Math.min(1, areaWidth / widthMm, areaHeight / heightMm)` against the printable area of its orientation. `scale` is always `widthMm × 96 / 25.4 / sheetReferenceSize(cardType, options).width`. Add `printLayout` to `api`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx jest tests/stage.test.js tests/editor-stage.test.js`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/stage.js css/style.css tests/stage.test.js
git commit -m "feat(print): real-size print layout per format, A4 certificate sheet"
```

---

### Task 2: Print on A4 with scale and crop marks

**Files:**
- Modify: `js/editor.js:2631-2655` (`_injectPrintPageStyle`), `js/editor.js:2669-2716` (`_prePrint`, `_postPrint`)
- Modify: `css/style.css` `@media print` block (`#canvas-wrapper` 2403-2415, `#card-canvas` 2417-2432) and a screen rule hiding `#print-crop-marks`
- Test: `tests/print-layout-editor.test.js` (new, jsdom via `tests/helpers/load-app.js`), `tests/print-css.test.js` (new, code-reading, same parser pattern as `tests/export-print-hides-selection-ui.test.js`)

**Interfaces:**
- Consumes: `SheetStage.printLayout(cardType, { orientation, freeSize })` from Task 1.
- Produces: inline custom property `--print-scale` on `#card-canvas` while printing; element `#print-crop-marks` (child of `#canvas-wrapper`, inline `width`/`height` in mm, e.g. `150mm`) while printing when `cropMarks` is true; `<style id="print-page-style">` containing `@page { size: A4 <orientation>; margin: 0; }`.

- [ ] **Step 1: Write the failing tests**

`tests/print-layout-editor.test.js` — open the editor like `tests/editor-stage.test.js` `openEditor` (set `APP_STATE.tipo`, `APP_STATE.template = TEMPLATES[tipo][0]`, `editor.init()`); for libero set `APP_STATE.freeSize` and `freeMode`; for colora use a biglietto template with `orientation: 'landscape'` like `tests/print-body-class.test.js`.
- `page style follows the format`: init `striscione` → `#print-page-style` text contains `size: A4 landscape`; then init `certificato` → contains `size: A4 portrait`.
- `libero page orientation follows its shape`: freeSize `{ w: 10, h: 20 }` → `A4 portrait`.
- `print scales the sheet and adds crop marks`: biglietto, `_prePrint()` → `canvas.style.getPropertyValue('--print-scale')` parses to `printLayout('biglietto').scale` (toBeCloseTo 4); `#print-crop-marks` exists with `style.width === '150mm'` and `style.height === '100mm'`; `_postPrint()` → property is `''` and `#print-crop-marks` is gone.
- `colora prints without crop marks`: `_prePrint()` → `--print-scale` set, no `#print-crop-marks`.
- `second print cycle leaves one crop frame`: two `_prePrint`/`_postPrint` cycles, then a third `_prePrint` → exactly one `#print-crop-marks`.

`tests/print-css.test.js` — parse rules from `@media print` onward:
- `#card-canvas` print rule has no `width: 100%` and no `height: 100%`, has `transform: scale(var(--print-scale` and `transform-origin: center`.
- `#canvas-wrapper` print rule centers its content (`display: flex`, `align-items: center`, `justify-content: center`) and keeps `height: 100vh` and `overflow: hidden`.
- A rule outside `@media print` sets `#print-crop-marks` to `display: none`; the print rule sets it visible.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx jest tests/print-layout-editor.test.js tests/print-css.test.js`
Expected: FAIL — page style still `A5 landscape`/`A6 landscape`, no `--print-scale`, CSS still `width: 100% !important`.

- [ ] **Step 3: Implement**

- `_injectPrintPageStyle(tipo)`: read `orientation` (`APP_STATE.template.orientation`, default `portrait`) and `APP_STATE.freeSize`, call `SheetStage.printLayout`, write `@page { size: A4 ${pageOrientation}; margin: 0; }`. Remove the old `SIZES` table and the libero/colora branches.
- `_prePrint`: after `neutralize()`, compute the layout for the current `APP_STATE`, set `--print-scale` on `#card-canvas`; when `cropMarks`, append one `#print-crop-marks` to `#canvas-wrapper` sized `${widthMm}mm` × `${heightMm}mm`, holding four corner elements. `_postPrint`: remove the property and the element.
- CSS `@media print`:
  - `#canvas-wrapper`: keep `height: 100vh`, `overflow: hidden`, add `position: relative; display: flex; align-items: center; justify-content: center;`.
  - `#card-canvas`: drop `width/height: 100% !important` and `transform: none !important`; add `transform: scale(var(--print-scale, 1)) !important; transform-origin: center center !important; flex: none;` and keep `aspect-ratio: auto`, `overflow: hidden`, no border/shadow. The inline px width/height from SheetStage now sizes the sheet.
  - `#print-crop-marks`: absolutely centered in `#canvas-wrapper` (`left: 50%; top: 50%; transform: translate(-50%, -50%)`), no background, `pointer-events: none`. Each corner element draws two lines 3 mm long, 0.2 mm, `#999`, starting 1 mm outside the piece's edge, never over the piece. Screen rule: `#print-crop-marks { display: none; }`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx jest tests/print-layout-editor.test.js tests/print-css.test.js tests/export-print-hides-selection-ui.test.js tests/print-body-class.test.js` and `npx jest --findRelatedTests js/editor.js js/stage.js`
Expected: PASS (including `tests/editor-stage.test.js` `print neutralizes the sheet and restores it afterwards`).

- [ ] **Step 5: Manual print-preview check**

Open `index.html` in Chrome, create each of the 5 formats, plus libero 15 × 10 and a colora page, and open Stampa. Expected: A4 page in the table's orientation, card centered, not stretched, crop marks at the corners (none on colora), one page only. Record one line per format.

- [ ] **Step 6: Commit**

```bash
git add js/editor.js css/style.css tests/print-layout-editor.test.js tests/print-css.test.js
git commit -m "fix(print): A4 page, real-size centered sheet, crop marks"
```

---

## Final review (after both tasks)

- Full suite `npm test` and `npm run lint` via gate-runner.
- Whole-branch review against the spec.
- Owner prints the 5 formats on paper, one by one (SMG-8 DoD); these boxes stay open until the owner confirms.
