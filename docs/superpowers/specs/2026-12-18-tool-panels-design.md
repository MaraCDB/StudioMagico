# Tool panels: right column on desktop, close button everywhere (SMG-32)

Date: 2026-12-18. Board: SMG-32. Size: small change.

## Why

The owner reported that tool panels "do not close and sit in the middle", covering the lower part of the drawing (screenshot: Sfondo panel). The owner saw it on the **computer**.

Reproduction (browser agent, 2026-12-18):
- Desktop layout applies at `(min-width: 761px) and (min-height: 501px)`. There every panel is `position: absolute; bottom: calc(100% + 16px)` above the floating `#toolbar`, centred, 360px wide. On 1280x800 it covers the lower sheet. On 960x540 it covers 83-100% of the sheet.
- On desktop `.sheet-close` is `display: none` (css/mobile.css), so no panel has a visible close button.
- On desktop, `closeAllExcept` (js/tools.js) skips the shape panel (`LayoutMode.isMobile()` guard). Opening another tool leaves Forme open, and two tool buttons show as active.
- Phone portrait (390x844) and landscape (844x390) are fine: the sheet moves or shrinks and is never covered at fit zoom.

## Goals

- On desktop every panel opens as a **right column** (owner decision). The sheet shrinks to the left so the panel never covers it at fit zoom. This is the same pattern as the phone in landscape.
- Every panel shows the **close X on every layout** (owner decision).
- Colore, Testo and Nastro **stay open** when the sheet is tapped, because they are used on the sheet (owner decision, unchanged behaviour). Sticker, Sfondo, Forme and Foto keep closing on a sheet tap.
- Opening any tool closes every other panel on every layout, Forme included.

## Non-goals

- No change to phone portrait or phone landscape layouts.
- No change to which panels close on a sheet tap.
- No drag-to-dismiss on the handle, no Escape handling (not requested).
- When the user has zoomed in, a panel may still cover part of the zoomed sheet (today's `refitKeepingZoom` rule). Not changed.

## Approaches

- **A, picked:** reuse the landscape side column on desktop. CSS turns the desktop panels into a right column between the header and the floating toolbar. `MobileShell.syncSheetInset` measures `offsetWidth` on desktop as in landscape, so it calls `SheetStage.setRightInset` and sets `--sheet-inset-right` (zoom controls move left of the column). Small change that reuses code already in use and tested.
- B: right column overlaid on the sheet without shrinking it. Rejected: small laptops (960 wide) would still have the drawing covered.
- C: move the whole toolbar to a right dock on desktop. Rejected: redesigns the desktop frame the owner approved (SMG-10).

## Design

- `css/editor.css` desktop media query: panels become `position: fixed`, `right: 16px`, `top` below the header, `bottom` above the floating toolbar, width `min(360px, 40vw)`, `overflow-y: auto`. The tape panel uses the same column.
- `#tape-popup` on desktop keeps its current tap-anchored position (not a tool panel; out of scope).
- `css/mobile.css`: `.sheet-close` visible on every layout; `.sheet-handle` stays hidden on desktop (it is a phone drag cue).
- `js/mobile-shell.js` `syncSheetInset`: desktop behaves like `mobile-landscape` (right inset = widest open panel + its right gap).
- Desktop zoom controls follow `--sheet-inset-right` as in landscape.
- `js/tools.js` `closeAllExcept`: close shape on every layout.
- `js/editor.js` `_setupToolPanelPositioning` (`reposition` sets `style.top = btn.offsetTop` on desktop): remove it if it only served the old floating position. Builder checks that nothing else needs it.

## Tests

- Update `tests/mobile-shell.test.js` ("desktop gets no inset") and `tests/editor-tools-chrome.test.js` (desktop `bottom: calc(100% + 16px)` rule) to the new behaviour.
- Add: desktop right inset when a panel opens and 0 when it closes; close X shown on desktop; opening another tool closes Forme on desktop; second tap and X close the photo panel (missing today).

## Verification

Browser agent on 1280x800, 960x540 (touch) and 1440x900: every panel opens as a right column and the sheet is not covered at fit zoom. The X closes it. Forme closes when another tool opens. Phone 390x844 and 844x390 unchanged (same numbers as the 2026-12-18 run). Screenshots of Sfondo, Colore and Forme open on each size.

## Left to the builder

Exact `top`/`bottom` offsets of the column from the header and toolbar heights. Animation for the column (reuse `sheetSlide` if it fits).
