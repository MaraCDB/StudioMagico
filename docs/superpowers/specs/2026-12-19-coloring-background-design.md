# Colouring pages: the background shows behind the line drawing (SMG-30)

Approved by the owner 2026-12-19.

## Intent

In "Colora" mode the Sfondo tool should colour the whole sheet around the lines of the drawing. Today the colour shows only in the strips the drawing leaves free (screenshot: elephant with butterflies, portrait, "Tinta unita" mint, colour only in two side strips). Zones coloured with the bucket or the brush must stay visible on top of the background.

## Cause (verified on code and files 2026-12-19)

- 73 of the 76 PNGs in `colouring_pages/` are opaque palette PNGs (no `tRNS`). Only `gatto`, `gufo` and `torta_semplice` carry transparency.
- `rasterFileToColoringSvg` (`js/wizard.js`) wraps the PNG in `<svg class="template-svg"><image href="data:image/png;base64,...">` with `preserveAspectRatio="xMidYMid meet"`. The opaque white covers the `#card-canvas` background, which the Sfondo tool sets (`tools.background._applyBackground`).
- The colora sheet is A4 (ratio 1.414). 67 drawings are 1.5, others 1.75, 1.83 or 1.0. The drawing is letterboxed, so the background shows only in the side (or top/bottom) strips.
- User uploads ("Carica il tuo disegno") use the same function, so they have the same problem.
- Bucket and brush paint on `#brush-canvas` (z-index 10) with `mix-blend-mode: multiply`, above the drawing (z-index 0). If the drawing white became transparent and that blend stayed, bucket colours would mix with the background colour.
- For colouring pages `_installTemplateBackground` sets an empty inline background, so the sheet shows the CSS default cream `#FFF8F0`, not `template.background`.

## Goals

1. The chosen background shows on the whole sheet, around the lines, in every colouring page and in user uploads.
2. Bucket and brush colours look pure (not mixed with the background) and the black lines always stay on top of them.
3. Works in the editor, in print and in the PNG export, and for colora drafts saved before this change.

## Non-goals

- No change to the files in `colouring_pages/` and no change to `scripts/optimize-coloring-pages.mjs`.
- No "fill only outside the figures" mode. The background also tints the inside of the figures until the child colours them (the owner accepted this on 2026-12-19).
- No change to wizard/free/kit documents.

## Anti-goals

- The lines must never look washed out, thinner or broken compared to today.
- A colora draft must never fail to open or lose its colouring.

## Approaches

1. **Make the white transparent in the browser at load time, lines layered above the colours** (chosen). Works for gallery drawings, user uploads and old drafts. Needs no CSS blend mode, so html2canvas export and print behave the same as the editor.
2. Re-process the PNG files offline with transparency. Rejected: does not fix user uploads or saved drafts.
3. `mix-blend-mode: multiply` on the drawing. Rejected: bucket colours would mix with the background, and html2canvas 1.4.1 is not expected to support blend modes in the PNG export.

## Design

### Transparent line art

A pure pixel function turns the image white into transparency while keeping exactly what the eye sees over white ("unmultiply white"), so coloured or grey lines in user uploads keep their look:

- composite the source pixel over white: `c = rgb * a + 255 * (1 - a)` (with `a` in 0..1);
- `alpha = 1 - min(c.r, c.g, c.b) / 255`;
- if `alpha == 0`: fully transparent pixel; else `rgb' = (c - 255 * (1 - alpha)) / alpha`.

The function is idempotent: applied to an already converted image it returns the same pixels. It works on a `Uint8ClampedArray` in RGBA order, so jest can test it without a real canvas.

A browser wrapper draws the image on an offscreen canvas, applies the function and returns a new `data:image/png;base64,` URL (allowed by `SafeValues.buildSafeSvg`). The conversion runs in one place, `_installTemplateBackground`, for every colouring template: gallery drawings, user uploads, old drafts and saved user templates all go through it. The converted drawing lives only on screen: `ColoringLines` keeps the last conversion in a module memo (`cachedColoringSvg(source)`), and `_installTemplateBackground` shows the memoized markup when there is one. The document state, undo snapshots and drafts keep the original drawing in `template.svg`. The drawing is shown at once as today, then swapped for the transparent one when the conversion is done (the default background is white, so the swap is not visible).

### Layers for colouring pages

`#card-canvas` gets a class for colouring pages (set in `_installTemplateBackground`). With that class, from bottom to top:

1. sheet background: inline `template.background` (default `#FFFFFF`, or the Sfondo choice), instead of the empty inline value;
2. `#brush-canvas` (bucket and brush colour), with no blend mode;
3. `svg.template-svg` with the transparent lines, still `pointer-events: none`;
4. shapes (4), photos (5), then tape, stickers, texts and badges as today.

Builder's call: photos and shapes stay above the drawing, as today; bucket and brush colour now goes under them instead of over them. Strokes started on a photo or a shape while the brush tab is active must still draw: add `.photo-el` and `.shape-el` to the existing `#card-canvas.brush-tab-active` pointer-events rule (this has no effect on other modes, where the brush canvas is already above them).

The `multiply` line in `initBrushCanvas` goes away for colouring pages.

### Bucket fill

`_ensureReferenceCanvas` already composites `tpl.svg` over `#FFFFFF`, so border detection sees the same pixels as before. No change expected. The implementation must check on a real drawing that the bucket still stops at the lines (anti-aliased edges).

### Old drafts

Every colora draft, old or new, holds the original opaque PNG, so `_installTemplateBackground` converts it on screen when it opens. If the conversion fails, the drawing stays as today (opaque) and nothing is lost. If the open template is no longer a colouring page with the same drawing when the conversion ends, the result is not shown.

## Constraints

- Vanilla JS, no build, jest + jsdom, `canvas` npm package not installed: pixel logic must be testable on plain arrays; canvas calls are stubbed in tests.
- `npm run stamp` after every change to `css/` or `js/`.
- Draft size: drafts are not affected, because the converted drawing is never stored (the browser PNG is ~3.4x the original, elefante 357k chars). The conversion canvas is capped at 1754 px on the long side (A4 at ~150 DPI, as `scripts/optimize-coloring-pages.mjs`), never upscaled, and gives up (keeps the drawing) if the image does not load within 10 s.
- `js/theme-kits-ready.js` local edits are never committed.

## Left to the builder

- Name and home of the pixel function (new small module or `js/safe-values.js`-style helper) and the exact flag name.
- Exact z-index values, as long as the order above holds and tape/stickers/texts stay above.

## Verification

- Jest: pixel function (white to transparent, black kept, grey and coloured lines kept over white, idempotent); colouring-page class and layer order in CSS; no `multiply` on the brush canvas for colouring pages; inline background equals `template.background`; old-draft conversion path and its failure fallback.
- Browser check (agent `browser`): elephant portrait with mint background covers the whole sheet; bucket fill stays inside the lines and its colour is pure; PNG export shows lines above colours.
- Owner test on phone and desktop.
