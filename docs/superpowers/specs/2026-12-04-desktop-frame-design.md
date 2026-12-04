# Desktop frame: the app inside a wooden picture frame (SMG-10, piece 4)

Status: approved by the owner on 2026-12-04.

## Intent

On a large desktop monitor (owner's 2560×1440, browser viewport about 2550×1321) the app reads as "two things thrown on a table": wood runs edge to edge, the home pedine are small and float in the middle, the title floats far above them, and the eye has nothing to hold on to. Piece 3 (`docs/superpowers/specs/2026-12-04-desktop-workspace-design.md`) centred the editor in an invisible 1280 px column, but without a visible edge the problem stays.

The owner wants the whole app **delimited** on desktop, like the kids' game sites they showed: a clear area the eye locks onto. After several mockups (bands, tablet, decorated frame, pencils frame) the owner chose:

- a **simple light-wood picture frame** (owner-supplied image) around the whole app;
- **cork** inside the frame instead of the current wood;
- a **pale wall** outside the frame;
- a playful **"Torna alle demo"** link **below** the frame, back to the owner's demo site.

Mockups in `.superpowers/brainstorm/142260-1796409775/content/` (git-ignored, local only): `prova-elastica.html` is the approved look; `prova-elastica-v2.html` is the same with the owner's final frame image.

## Goals

- Large screens only: the frame applies from **1200 px** viewport width (and `min-height: 501px`), i.e. laptops and monitors. Owner decision: tablets (iPad portrait and landscape) and narrow desktop windows (761 to 1199 px) stay exactly as today, wood full-screen with the piece 3 layout. The frame query is nested inside the existing desktop condition (`screen and (min-width: 761px) and (min-height: 501px)`); JS that needs to know (the fit) checks the same 1200 px query alongside `js/layout-mode.js`.
- The page background becomes a pale wall, `#f6f5f2`.
- One frame wraps **every** screen: home (`#screen-menu`), wizard, my templates, drafts, free, colora, editor. It also wraps the `.app-header` (logo, editor bar, step bar). The whole app lives inside the frame.
- The frame is **elastic**: drawn with CSS `border-image` from the cropped frame image, sliced 9 ways. Corners stay as in the image, and the four sides stretch along the grain. The frame always fills the viewport minus the wall margins and the footer, so there are no wall bands whose size depends on the window's aspect ratio.
- Inside the frame the background is the cork texture (`cork.svg`, tiled at 400 px) instead of `wood.jpg`.
- Below the frame, on the wall, a centred pill link **"Torna alle demo"** points to `https://demo.maramelchiori.it/`. The URL is defined in exactly one place in the code, because the owner is rebuilding that site and it may change.
- Home inside the frame: the title and the three pedine form one centred group. The pedine scale with the frame instead of being capped at 150 px; the mockup uses about 15% of the frame's inner width, bounded by height. The three labels (WIZARD, COLORA, CREA) sit on one baseline. Today they land at three heights, because the images have different heights and the row aligns at the top (`css/home.css:50`).
- Editor inside the frame: top bar at the top of the frame, the sheet in the middle, the tool dock floating at the **bottom of the frame** (not the bottom of the viewport). The Finito tray opens under its button. Panels open above the dock as today. The desktop fit (`js/stage.js` `fit()`) measures the frame's inner area, not `window.innerHeight`.
- Content taller than the frame (wizard steps, galleries) scrolls **inside** the frame. The frame itself never scrolls away.

## Non-goals

- Phone layout, portrait and landscape: unchanged. No frame, no wall, no footer link, and the phone keeps the wood background.
- Tablets and windows narrower than 1200 px: unchanged (owner). Trying cork instead of wood there is a possible later piece, not part of this one.
- The pencils frame and the tablet ideas: rejected by the owner.
- Redesign of the screens' contents beyond the home grouping and pedine sizing above.
- Further frame artwork: the owner supplied the final image (3840×2160 source, see Constraints).

## Anti-goals (failure even if it "works")

- Print, PNG export, drafts or element sizes change. The sheet keeps its fixed internal size. Print output must be identical: print hides the frame, wall, footer and cork, as it hides the wood today (`css/print.css:99-111`, `css/base.css:690-693`).
- A child accidentally leaves a drawing. The demo link opens in a **new tab** (`target="_blank" rel="noopener"`) and sits outside the frame, away from the tools.
- The frame scrolls off-screen, or the dock or Finito tray stays glued to the viewport instead of the frame.
- On a small laptop the sheet becomes unusably small (see Constraints).

## Constraints

- **Assets.**
  - Frame: owner's reworked image, cropped to the frame edges: `.superpowers/brainstorm/142260-1796409775/content/frame-v2-crop.png`. It is 3359×1911 RGBA with transparent centre, 1.15 MB, straight uniform sides. Border thickness in source pixels (the `border-image-slice` values): top 100, right 107, bottom 103, left 110. Ship it as `assets/ui/frame.png` or an optimised equivalent. Size or format can change (e.g. WebP, lossless or high quality), as long as the slice proportions still match.
  - Cork: `.../content/cork.svg`, 700 bytes, an SVG `feTurbulence` texture over `#d4a46c`. Ship it as `assets/ui/cork.svg`. The owner explicitly approved this texture.
- **Rendered frame thickness:** `clamp(26px, 2.8vw, 72px)` as in the mockup. Wall margins: 24 px top, 32 px sides. The footer sits below the frame. Its 24 px top margin comes from the mockup and was not discussed with the owner.
- **Small laptops.** At a 1366×657 viewport (1366×768 laptop minus browser chrome) the frame, wall and footer take about 150 px of height that today belongs to the sheet. The builder must keep the editor sheet usable there. Success criterion: on a 1366×657 desktop viewport the fitted A4 portrait sheet is at least **85%** of the height it gets today at the same viewport. Allowed levers, on short framed viewports only: thinner wall margins and frame, a more compact footer, a more compact editor top bar and `#editor` top padding, a smaller `desktopDockReserve` / `desktopPadding` in `js/stage.js` (builder call: the frame plus footer alone cost about 100 px and cannot reach 85% by themselves). The frame must stay visible.
- Elements appended to `document.body` at runtime (`.toast`, `#confirm-overlay`/`#confirm-dialog`, `#tape-popup`, `js/editor.js:3142-3195, 4265`, `js/tools.js:835-845`) and the full-screen overlays (`.modal-overlay`, `.more-menu`) must keep working. Modals and confirms may cover the whole viewport, wall included. `#tape-popup` positions with viewport `clientX/clientY` and must stay aligned with the pointer.
- Print rules rely on the direct-child structure: `body > *:not(main)` and `main > *:not(#editor)` (`css/print.css:110-111`). Any new wrapper must keep print output identical, with the selectors updated if needed.
- Desktop-only behaviour stays inside the existing desktop media query. JS uses the existing `layout-mode.js` desktop/phone split.

## Approaches

1. **Elastic frame, CSS `border-image` (chosen by the owner).** The frame follows any window shape and uses all the screen space. Corners are crisp, and the sides stretch along the grain. This works only with a plain frame, which is why the pencils frame would not work. The owner chose this after a live full-page prototype ("bella, molto meglio").
2. **Fixed-ratio frame image scaled to fit.** Identical to the source image, but it leaves wall bands whose size depends on the window's aspect ratio. On 1366×768 the sheet gets smaller, and on 2560 the image is slightly blurry. Rejected.
3. **Frame drawn in pure CSS.** Always sharp, but looks fake and loses the real wood. Rejected.

## Design decided with the owner

- Wall `#f6f5f2`, simple wood frame image, cork inside, "Torna alle demo" pill below the frame (mockup style: purple `#6b5bc4` pill, white bold uppercase text, ◀ arrow, 3D bottom shadow).
- Every desktop screen lives inside the frame, the editor included, with the dock at the bottom of the frame.
- Link target `https://demo.maramelchiori.it/`.

## Builder calls, made by me and not yet discussed with the owner

- The link opens in a new tab.
- The 1280 px editor column from piece 3 is dropped. The frame is now the boundary, so the editor uses the frame's full inner width. The sheet is still fitted by height and centred. Tests that pin `1280px` and `.more-menu-items` `right: calc((100vw - 1280px) / 2 + 36px)` (`tests/desktop-workspace.test.js`) change accordingly.
- The phone keeps the wood background, since the phone is unchanged.
- The drop shadow under the frame is soft, as in the mockup: `drop-shadow(0 8px 18px rgba(60,40,20,.18))`.

## Left to the builder

- DOM and CSS mechanics: wrapper element vs body styling, how the dock and tray are made relative to the frame, scroll container choice, z-index.
- Exact home sizes, within the goals above.
- How `fit()` measures the frame's inner area, and the dock reserve.
- Test updates: `tests/base-css.test.js` (wood on body), `tests/desktop-workspace.test.js`, `tests/stage.test.js` desktop fit, `tests/home-screen.test.js`, `tests/editor-tools-chrome.test.js` (desktop `#toolbar` fixed), and any other CSS-text test the change touches. Phone and print assertions must keep passing unchanged.
