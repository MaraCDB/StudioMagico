# Home cork board + one wooden frame for the whole app (SMG-28)

Approved by the owner 2026-12-21.

## Intent

The owner finds the home screen ("Cosa creiamo oggi?") empty and flat: the cork texture looks noisy, the pedine look like loose stickers, and "Riprendi bozza" is tiny and isolated. The new home is a cork board where everything is pinned or taped: a logo card, a title banner, three paper cards holding the pedine, and yellow taped notes.

The wooden frame becomes the one wrapper of the whole app on every device, so the app looks like one object. Today the frame exists only on desktop.

Visual reference: `docs/superpowers/specs/2026-12-17-home-redesign-reference.png` (tablet landscape) and `docs/superpowers/specs/2026-12-17-home-redesign-reference-landscape.png` (tablet and phone landscape). Exact values come from the owner's HTML mockup (1180x740), copied below. The mockup file lives outside the repo and is never committed: `C:\Users\Mara\Workspace\_materiale\lab\Studio Magico\Home tablet orizzontale-html\Main.dc.html`. Its `assets/` images are different files and are not used.

## Goals

1. Home restyled as a pinned cork board, same layout on tablet and phone landscape, portrait phone as a column.
2. One wooden frame with the same look on every page and device; very thin on touch devices.
3. Board, paper and pins written as shared styles (CSS custom properties + reusable classes) that SMG-29 reuses on the other pages.

## Non-goals

- No logic change on any screen. Other screens keep their content and their current background (desktop: `cork.svg`; tablet and phone: `wood.jpg`) until SMG-29.
- No new assets: keep `assets/ui/pedina-wizard.png`, `pedina-colora.png`, `pedina-free.png`, `logo.png`, `icon-drafts.png`, `icon-templates.png`.
- No thumbnail of the last draft on "Riprendi bozza".

## Anti-goals (failure even if it "works")

- The phone behaves differently from today: page scroll, address bar hiding, pseudo-fullscreen, the bottom dock, the tool panels, the back button.
- The editor sheet loses more space than the frame thickness.
- The frame shows in print, in the PDF or in fullscreen.
- Anything on the home is cut off, overlaps, or needs scrolling in landscape.

## Owner decisions

2026-12-17:
- The frame is built in this task, not in SMG-29.
- Frame look: CSS gradient from the mockup. It replaces `frame.webp` on desktop too.
- Portrait phone: the pedine stay in a column, restyled as paper cards with pins, banner and notes. No "Gira il telefono!" on the home.
- Pedina interactions unchanged: hover = lift; tap = bell swing, then open (`js/pedina-tap.js`, class `is-swinging`). The mockup's `.card:hover` / `.note:hover` rules (straighten, rise, bounce) are NOT used.

2026-12-21:
- "I miei modelli" is a second yellow note next to "Riprendi bozza", same style, shown only when at least one template exists.
- Other pages keep their current background until SMG-29. On phone this means a wooden frame around the wooden table for a while: accepted.
- The logo is a pinned card only on the home (`body.mode-menu`); on other screens it stays as it is. It remains the "Torna al menu" button.
- In fullscreen (native or pseudo) the frame disappears.
- Frame mechanism: approach B below, "very thin" border on touch devices.

## Approaches considered

**A. Frame as a box that contains the app on every device.** Today's desktop mechanism (`#app-frame` is the scroll container) extended to touch. One mechanism everywhere, but the phone stops scrolling the window: address bar hiding, pseudo-fullscreen, fixed dock, panels and back navigation all change and need re-testing. Rejected: high risk on the part of the app that works well today.

**B. Frame as a fixed border drawn over the screen edges on touch devices (chosen).** Below the desktop threshold the window keeps scrolling as today. The frame is a fixed, non-interactive border along the viewport edges; the content gets an inset equal to the border thickness, so nothing useful hides under it. Desktop keeps today's scroll-container frame, with the new gradient look. Trade-off: two mechanisms (desktop and touch), as today; while scrolling, content slides under the border like behind a window.

**C. Frame drawn inside each page.** Rejected: the owner wants one frame, identical on every page.

## Design

### Frame

Look (mockup): `background: linear-gradient(135deg, #ecd0a4 0%, #d8ae78 45%, #e9c999 100%)`, `border-radius: 6px`, `box-shadow: 0 10px 30px rgba(40,20,0,.25)`.

Thickness:
- Touch devices (everything below `FRAME_QUERY`, phone and tablet): 6px. My call on "molto fino"; the owner can tune it at the browser check.
- Desktop (`FRAME_QUERY`, `js/layout-mode.js`): 14px, as in the mockup. Wall `#f6f5f2`, the "Torna alle demo" pill and scrolling inside the frame stay as today. `frame.webp` is no longer used.

Touch mechanism (approach B):
- `#app-frame` keeps `display: contents` below the threshold. The border is a fixed, `pointer-events: none` layer covering the viewport edges (for example a pseudo-element of `#app-frame`, which is still rendered under `display: contents`).
- The page content is inset by the thickness on all four sides. Fixed UI (bottom dock, tool panels, more menu, toasts) is inset by the same amount so no tappable area sits under the border. Dialogs and their backdrop stay above the frame.
- The available-height calculation for the sheet in `js/stage.js` (unframed branch) subtracts the frame thickness, so the sheet still fits without scrolling.
- Hidden in native fullscreen and in pseudo-fullscreen, and in print (`css/print.css`).
- Safe areas (notch, landscape phone): the border sits on the physical screen edge; content insets add the thickness to any existing safe-area inset.

### Cork (home only)

Applies to the home screen (`#screen-menu`), inside the frame, on every device.
- `border-radius: 3px`, `background: radial-gradient(ellipse 75% 70% at 50% 42%, #e9c493 0%, #d9a768 55%, #bf8449 100%)`, `box-shadow: inset 0 8px 22px rgba(70,35,0,.5), inset 0 0 0 2px rgba(120,70,20,.35)`.
- Grain: static inline SVG over the board, `mix-blend-mode: multiply`, `opacity: .6`, `pointer-events: none`. Filter `feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves="2" seed="7"` + `feColorMatrix values="0 0 0 0 .42  0 0 0 0 .24  0 0 0 0 .08  0 0 0 1.3 -.4"`. No texture images. `js/safe-values.js` does not apply (static UI markup).

### Pins (shared)

Circle with `radial-gradient(circle at 35% 30%, <highlight> 0 18%, <colour> 45%, <shadow> 100%)`, `box-shadow: 0 5px 5px rgba(60,30,0,.45)` (cards: `0 6px 6px`).
- Red #ff9d9d / #e5484d / #b3262c (card: highlight #ffa7a7). Blue #b9e3ff / #2f8fe0 / #1a5ca3. Green #d4ffe6 / #2fbf7a / #178351. Yellow #fff0a0 / #f5b82e / #c98300.
- Tablet sizes: 22px (logo, banner), 24px (cards).

### Layout

Reference viewports: tablet 1180x740 (mockup values) and phone 844x390. Same layout on both: logo top left, title top centre, three cards in a row in the middle, notes at the bottom centre. Sizes scale continuously between the two with `clamp()`/`vmin` (the values below are the two ends). No scroll in landscape. Tablet content: column with `padding: 34px 40px 30px`; cards `margin-top: 44px` below the title; notes pushed to the bottom (`margin-top: auto`).

Portrait phone (`max-width: 760px` and portrait, as today): column of cards, nothing off screen.

Calls made after the builder check (owner can correct at review):
- **Board fills the frame interior on the home.** On `body.mode-menu` the header takes no row of its own: the cork covers the whole area inside the frame and `#header-logo` sits on it (top left), by CSS overlay, no DOM move. Portrait phone: logo top left, banner beside or under it, whichever fits.
- **Portrait phone never scrolls.** "Nothing off screen" (owner, 2026-12-17) wins over the phone reference values: in the column, cards, pedine and banner shrink with viewport height (as today's `clamp(90px,16vh,130px)` pedina). Rotations and pins as in the row; vertical offsets dropped if they cost height.
- **Below the phone reference** (e.g. 667x375) values keep shrinking: no scroll, no different arrangement.
- **Portrait tablet and narrow windows wider than 760px**: same row of three cards, scaled down by width until it fits. The column stays phone-only (`max-width: 760px` and portrait), as today.
- **Above the tablet reference** (desktop 1920x1080, iPad Pro 1366x1024) sizes keep scaling with the board area (container units, as today's framed home in `css/home.css`), capped at 1.4x the mockup values.
- **1180x740 is a touch-sized viewport**: it gets the 6px touch frame, so the mockup comparison there differs from the mockup's 14px frame by design. The comparison checks the board, not the frame thickness.

### Title banner

`h1` #2B2D5C, text #FFF6DF, Fredoka 700, `letter-spacing: .3px`. V ends: `clip-path: polygon(0 0, 100% 0, calc(100% - 26px) 50%, 100% 100%, 0 100%, 26px 50%)`. Wrapper `filter: drop-shadow(0 10px 8px rgba(60,30,0,.42))` and `rotate(-1deg)`. Two yellow pins at `top: -8px`, `left/right: 34px`. Tablet 580x88 with 46px text; phone 380x50 with 27px text.

### Cards (Wizard, Colora, Crea)

- Paper #FFF8EA, `padding: 34px 20px 24px`, radius 16px (tablet) / 12px (phone). Shadow `0 16px 24px -10px rgba(60,30,0,.55), inset 0 -3px 0 rgba(150,110,60,.12)`.
- Tablet: width 290px, gap 52px, pedina ~226-232px in a 236px-high box (`align-items: flex-end`), label 34px. Phone: width 190px, gap 30px, pedina ~116px in a 120px box, label 22px.
- Rotations -3deg, +2deg, -2deg. Vertical offsets (`margin-top`): tablet 10, -6, 14px; phone 6, 0, 8px.
- Pin centred at `top: -10px`: red (Wizard), blue (Colora), green (Crea).
- Pedina drop-shadow tinted: `drop-shadow(0 10px 8px rgba(40,30,80,.22))` Wizard, `rgba(80,50,0,.22)` Colora, `rgba(20,70,50,.22)` Crea.
- Label uppercase, Fredoka 700, #26274A, `letter-spacing: 1px`, `margin-top: 12px`, `padding: 6px 26px 4px`, radius 999px. Pill #CFE1F7 (Wizard), #FBE3A0 (Colora), #BFEBD6 (Crea).
- Each card stays the existing `<button>` (`#path-wizard`, `#path-colora`, `#path-free`) with its aria-label. During the swing the card swings from its pin. Keyboard focus: outline 4px #26274A on the paper, `outline-offset: 4px`.

### Notes ("Riprendi bozza", "I miei modelli")

- Note #FFF3C4, radius 12px, `padding: 14px 26px 14px 14px`, `gap: 16px`, shadow `0 14px 18px -8px rgba(60,30,0,.55)`, `rotate(-2deg)`, bottom centre, side by side when both show.
- Tape: 92x24px, `top: -12px`, centred, `rgba(255,226,120,.78)`, `rotate(-3deg)`, shadow `0 2px 3px rgba(60,30,0,.25)`.
- Existing icon 60px (tablet) / 40px (phone), `drop-shadow(0 4px 3px rgba(60,30,0,.25))`.
- Text Fredoka 700, #26274A, `line-height: 1`, 28px (tablet) / 20px (phone).
- Count: pill #2B2D5C, 38px high (tablet) / 28px (phone), `min-width` equal to height; number #FFF6DF Fredoka 700, 22px on tablet. Then an SVG chevron 28px, stroke #26274A width 3.
- Each note shows only when its count is at least 1, keeps today's click behaviour (opens the drafts list / my templates; ignored while a pedina swing is pending) and gets an aria-label with the number ("Riprendi bozza, 1 bozza salvata").

### Logo (home only)

Card #FFF8EA, `padding: 8px`, radius 18px, `rotate(-4deg)`, shadow `0 10px 14px -6px rgba(60,30,0,.5)`, red pin 22px at `top: -9px`. Tablet 96x96 at `left: 34px; top: 30px`; phone 60x60. Still `#header-logo`, "Torna al menu".

### Accessibility

`prefers-reduced-motion`: no transitions, no swing. Text contrast at least 4.5:1. Touch targets at least 44px. Font Fredoka 500/600/700 (`--ui-font-title`, already loaded).

## Constraints

- Print and PDF identical to before.
- `npm run stamp` after any css/ or js/ edit.
- Existing tests that pin today's frame (`tests/desktop-frame.test.js`: `frame.webp` slice and size; `tests/layout-mode.test.js`: exact `FRAME_QUERY`; `tests/stage.test.js`; `tests/home-screen.test.js`; `tests/base-css.test.js`; `tests/print-css.test.js`) are updated to the new rules, not deleted. Rules that still hold keep their test.
- Before any change, measure the baseline A4 sheet area in the editor at 1180x740, 844x390, 667x375 and 1366x657, to compare afterwards.

## Verification

- Home screenshots at 1180x740, 844x390, 667x375, 390x844, 1366x657 and 1920x1080: nothing off screen, no overlap, pedine sharp. At 1180x740, side-by-side visual comparison with the mockup.
- Editor inside the frame at the same viewports: sheet area against the baseline, smaller only by the frame thickness.
- Phone checks: page scroll, bottom dock, tool panels, more menu, back navigation, pseudo-fullscreen behave as today.
- Fullscreen: no frame. Print and PDF: identical to before.

## Left to the builder

- Exact CSS structure of the touch frame layer and of the shared board/paper/pin classes, and the CSS file that hosts them.
- How the inset reaches fixed UI (custom property, wrapper padding or per-component offsets).
- The `clamp()`/`vmin` formulas between the two reference viewports.
- Whether `isFramed()` keeps its name and meaning (desktop scroll container) or a new helper is added for "frame visible".
