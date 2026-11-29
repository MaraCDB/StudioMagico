# Print on A4 at real size — design

Date: 2026-11-29. Status: awaiting approval. Board bug SMG-8. Must land before SMG-3 (theme kits), which reuses this print path.

## Intent

Printing stretches the card to fill the page: a banner printed today fills a whole A4 sheet and is deformed. The owner prints at home on A4 paper (Epson ET-2870). Every format must come out on one A4 sheet, at its real size, with the same proportions as in the editor, ready to cut out.

## How it works today

- The editor sheet has a fixed reference size in px (`fixedSheetSizes` in `js/stage.js`, e.g. biglietto 700 × 466.67) and is scaled on screen with a CSS transform (`SheetStage.fit`).
- Positions and widths of user elements are in % of the sheet; font sizes, sticker size, tape thickness and brush line width are px of the reference sheet. The template SVG uses `preserveAspectRatio="none"`.
- `_injectPrintPageStyle` (`js/editor.js`) sets `@page` to A5/A6/A4 per format, or `w cm × h cm` for libero. `@media print` (`css/style.css`) forces `#card-canvas` to `100%` × `100%` of the page, so the sheet takes the page shape: positions move, fonts do not, the SVG stretches.
- `_prePrint` / `_postPrint` already run on both the Stampa button and the browser print (Ctrl+P) via `beforeprint` / `afterprint`; `_prePrint` calls `SheetStage.neutralize()`.

## Decisions (owner)

| Format | Real size | A4 orientation | Crop marks |
|---|---|---|---|
| Invito | 148 × 104.6 mm (A6 width, editor's 297:210 ratio) | portrait, centered | yes |
| Biglietto | 150 × 100 mm | portrait, centered | yes |
| Segnalibro | 50 × 150 mm | portrait, centered | yes |
| Striscione | 280 × 70 mm | landscape, centered | yes |
| Certificato | 200 × 282.8 mm (A4 ratio) | portrait, centered | yes |
| Libero | entered size in cm; if larger than the printable area, scaled down to fit, proportions kept | landscape when wider than tall, else portrait | yes |

- Never stretched: the printed piece always has the editor sheet's proportions.
- Approach A chosen: scale the whole editor sheet as one block at print time (see Approaches).

## Approaches

- **A. Scale the reference sheet at print (chosen).** Page is always A4; the sheet keeps its px reference size and gets a uniform `scale()` to its real size in mm, centered on the page. Everything inside (text, stickers, tapes, brush, SVG) stays proportional; output stays vector; saved drafts are untouched. Trade-off: the brush layer is a bitmap and is upscaled about 1.5× on the certificate, slightly softer.
- **B. Reference sheets at real size in px (96 dpi).** No scaling at print, but font sizes are px of the reference sheet, so every saved draft would reopen with wrong text sizes. Rejected.
- **C. Print the PNG export.** Simplest, but raster and blurry, and html2canvas sometimes drops elements. Rejected.

## Design

1. **Print layout per format** — a pure function next to `sheetReferenceSize` in `js/stage.js` returns, for a card type and its options (`orientation`, `freeSize`): page orientation, printed width and height in mm, and whether crop marks are drawn. Values as in the table above, plus `colora` → full A4 page in its template orientation, no crop marks (it is already a full sheet to colour). Printable area for libero: A4 minus 5 mm per side (200 × 287 mm portrait, 287 × 200 mm landscape); scale down only, never up.
2. **Page** — `@page { size: A4 portrait|landscape; margin: 0 }` for every format, from that function.
3. **Sheet** — at print, `#card-canvas` keeps its inline reference size (drop the `100%` width/height rules) and gets `scale(k)`, with `k = widthMm × 96 / 25.4 / referenceWidthPx`, centered on the page. It must never spill onto a second page. Applied in `_prePrint`, removed in `_postPrint`, so both the button and Ctrl+P work.
4. **Crop marks** — short thin grey lines at the four corners, outside the piece, a small gap from its edge, never over the artwork. Present only while printing. On the certificate they sit in the 5 mm margin; the owner's paper test will show whether the printer clips them.
5. **Certificate ratio** — reference sheet becomes A4 ratio, 500 × 707.14 px (width kept, so text sizes are unchanged), and `.ratio-certificato` becomes `210 / 297`. This matches its SVG (566 × 800). Old certificate drafts reopen with elements shifted proportionally downward by about 6%, no data lost.

## Goals

- No deformation on paper for any format; printed proportions equal editor proportions.
- Real size as in the table, measurable with a ruler.
- PNG export unchanged, except the certificate's new A4 proportion.

## Non-goals

- Several copies per sheet; borderless printing; multi-sheet banners.
- Any change to themes or theme art (SMG-3).

## Anti-goals

- Any stretched output; a blank second page; crop marks drawn over the card.

## Verification

- Unit tests: print layout for every format, libero that fits and libero too big (both orientations), colora; certificate reference size; `@page` is A4 with the right orientation; `_prePrint` applies the scale and adds crop marks, `_postPrint` removes them and restores the editor view.
- ESLint clean, full suite green.
- Owner prints and checks each of the 5 formats on paper, one by one (DoD of SMG-8).

## Left to the builder

DOM and CSS for centering and crop marks, the exact mark length, gap and colour, and the function name.
