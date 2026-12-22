# One cork surface for the whole app + banner titles and logo card on every page (SMG-29)

Approved by the owner 2026-12-22.

## Intent

SMG-28 restyled the home as a pinned cork board and made the wooden gradient frame the one wrapper of the app. The other pages still show the old backgrounds (desktop: `cork.svg` inside `#app-frame`; touch: `wood.jpg` on `body`) and the old page titles, so the app looks like two products. This task makes every page look like the home: the same cork, the same navy banner titles, the same pinned logo card.

The owner sees the cork as part of the fixed frame, not of a page: one cork surface inside the frame, identical on the home and on every other page.

## Owner decisions (2026-12-22)

1. **Cork everywhere.** The cork of the home (the `.board` radial gradient + grain in `css/board.css`) replaces `cork.svg` and `wood.jpg` on every page. This overrides the 2026-12-17 decision "cork stays on the home only".
2. **One cork, on the frame.** Desktop: the cork is the padding-box background of `#app-frame`, so the home and every other page show the same surface. Touch (phone, tablet): the same cork fills the viewport inside the existing 6px frame edge. The home no longer paints its own cork.
3. **Scope = background + titles + logo** (option 2 of 3):
   - page titles become the navy banner with V ends and two pins, like "Cosa creiamo oggi?";
   - the logo becomes the paper card with a red pin, rotated, on every page that shows it;
   - buttons, step bar, wizard cards, Colora/Libero cards, dialogs, "Finito!" menu, editor bars, panels and dock keep their current style.
4. The cork stays still while a page scrolls (it is not stretched over the page height).
5. Approach 2 below.
6. **Wait for SMG-28.** Spec and plan can be written now; no code change for SMG-29 starts until the owner's SMG-28 test is done and SMG-28 is closed. If that test changes the home, the plan is updated first (home baseline, banner and logo extraction).

## Goals

1. One cork surface, same look as the home today, behind every page on every device, editor included (around the sheet), fullscreen included.
2. Banner titles on: wizard steps 1-3, Colora picker, Crea libero, I miei modelli, Le mie bozze.
3. Logo card on every page where the logo is visible today (all modes except `mode-editor-*`, where it is hidden).
4. `assets/ui/cork.svg` and `assets/ui/wood.jpg` deleted, with every reference.
5. Banner and logo-card styles shared in `css/board.css` and used by the home too, so there is one definition of each.

## Non-goals

- No logic change on any screen; no new screens; no content or copy change.
- No change to buttons, dialogs, menus, editor chrome, wizard/gallery cards.
- The frame (desktop 14px gradient border, touch 6px `#app-frame::before` edge), the desktop wall `#f6f5f2` and the "Torna alle demo" footer are untouched.
- No new image assets.

## Anti-goals (failure even if it "works")

- The home looks visibly different from today at any size (cork, grain, banner, logo, cards, notes). The SMG-28 owner test is still pending. The bar is "no visible change" in a side-by-side screenshot plus unchanged layout measurements, not an identical pixel diff: the grain noise may be redrawn with the same parameters (my call).
- The editor sheet loses any space, or the sheet stops standing out from the background.
- Cork, grain or banners show in print or in the PDF; the printed sheet changes.
- Scrolling becomes janky on phones because of a full-screen background repaint.
- Text placed directly on the cork drops below 4.5:1 anywhere along the gradient.
- Anything off-screen or overlapping at the DoD sizes.

## Constraints

- Vanilla HTML/CSS/JS, no build step. Run `npm run stamp` after any edit in `css/` or `js/`.
- Sizes with `clamp()` and viewport units; `prefers-reduced-motion` respected; touch targets ≥ 44px; text contrast ≥ 4.5:1.
- Print and PDF unchanged (`css/print.css`; `body` background is already `none !important` in print).
- Gates: `npm run lint`, `npx jest --maxWorkers=1`. Many tests read CSS source text, so `jest --findRelatedTests` finds nothing for CSS: run suites by name (`git grep -l <basename> tests`).
- Task DoR: SMG-28 must be closed before SMG-29 moves to `todo`. SMG-28 is in-review, owner test pending.

## Approaches

1. **Two corks.** Keep the home's own `.board`; add a second, identical cork under every other page. Lowest risk for the home, but two surfaces. Rejected by the owner: the cork belongs to the fixed frame, so there is one.
2. **One cork on the frame surface (chosen).** The cork moves from `#screen-menu` to the surface inside the frame: `#app-frame` padding-box on desktop, a fixed full-viewport layer behind the content on touch. The home's `#screen-menu` keeps its layout but loses its own background and grain. One definition, identical everywhere. Cost: the home's structure changes while its owner test is pending, so the home must be re-measured against the SMG-28 "after" values.
3. **`.board` class on each screen container.** Rejected: screens do not fill the viewport, they scroll, and in the editor the cork would have to go into `#canvas-wrapper`; too many touch points.

## Design

### Cork surface

- `css/board.css` becomes the single source of the cork: gradient `radial-gradient(ellipse 75% 70% at 50% 42%, #e9c493 0%, #d9a768 55%, #bf8449 100%)`, the grain (today the inline `<svg class="board-grain">` in `index.html:67`: feTurbulence `baseFrequency 0.95`, `numOctaves 2`, `seed 7`, the same colour matrix, `multiply`, opacity .6) and the inset shadow `inset 0 8px 22px rgba(70,35,0,.5), inset 0 0 0 2px rgba(120,70,20,.35)`.
- Desktop (`FRAME_QUERY`): the cork replaces the `cork.svg` layer of `#app-frame` (`css/frame.css:75-77`); the gradient border-box layer stays. `#app-frame` scrolls (`overflow-y: auto`), and its background must not scroll with the content.
- Touch: the cork replaces `wood.jpg` on `body` (`css/base.css:58-61`) as a fixed layer bounded by the frame edge (`inset: var(--frame-edge)`), so the gradient ellipse and the inset shadow are measured from the same inner box as the home's `#screen-menu` today (my call). It stays still while the page scrolls, below all content and below `#app-frame::before` (z 1000). In fullscreen and pseudo-fullscreen (`--frame-edge: 0px`) it fills the whole screen. Whatever shows in the 6px edge strip is hidden by the frame.
- Home: `#screen-menu` drops its cork background, inset shadow and grain element; layout, padding and every child stay as they are. Result must match the SMG-28 "after" measurements and look (`docs/superpowers/plans/2026-12-21-home-cork-frame-baseline.md`).
- Editor: `#canvas-wrapper` stays transparent, so the cork shows around the sheet. The sheet keeps its colour `#FFF8F0` and shadow.
- Print: the surface layer and grain are hidden.

### Banner titles

- The banner (navy `--board-navy`, cream `--board-cream` Fredoka 700 text, V-notch `clip-path`, two yellow pins outside the clipped shape, `rotate(-1deg)`, drop shadow) moves from `css/home.css` (`.menu-banner`, `.menu-title`) to a shared component in `css/board.css` driven by custom properties (height, font size, notch, pin size and offset, width).
- The home sets those properties from `--board-t` with today's exact clamps (computed values unchanged). Other pages set them with viewport-based clamps (no container queries on their `body`).
- Markup: each converted title gets a wrapper holding two `.pin.pin-yellow` spans and the existing heading (same element, same text, same id/class hooks kept for code and tests). Titles live in `index.html` (`.my-tpls-title` x2, `#screen-free .step-title`) and in `js/wizard.js` templates (`.step-title` at 81, 283, 449, 570).
- Long titles ("Scegli un disegno da colorare") must fit at 360px width: one line, or two lines with the notches intact. Never cut or off-screen.
- `.my-tpls-header` keeps its 3-column grid (back button / banner / spacer); on phone it stays a single column.

### Logo card

- The paper card look of the home logo (`--board-paper`, no border, rotation -4deg, `0 10px 14px -6px` shadow, red `.logo-pin` visible) moves from `body.mode-menu #header-logo` to every non-editor mode. The home keeps its `--board-t` size and position; other pages keep the logo in `.app-header` where it is today (phone: above the step bar), at a fixed clamp size close to today's 40px image with padding.
- The logo stays a 44px+ touch target with the current focus style and click behaviour.

### Text on the cork

- Text sitting directly on the cork (`.step-subtitle`, `.free-section-title`, `.my-tpls-empty`, and any other plain text found during the build) uses `--board-ink`, bold enough to read on the grain.
- `--board-ink` on the darkest cork stop `#bf8449` is ~4.49:1, under the limit. The builder must measure each such text at its real position (with grain). Where it falls under 4.5:1, that text gets a paper backing (`.paper` strip) rather than a darker colour scheme.

## Verification

- Browser screenshots at 1180x740, 844x390, 667x375, 390x844 and desktop 1366x657 for: home, wizard steps 1-3, Colora picker, Crea libero, I miei modelli (empty and with items), Le mie bozze, editor (each mode), one dialog. Nothing off-screen, no overlap.
- Home: same measurements as the SMG-28 "after" column; side-by-side screenshot against 35d97c7 shows no visible change.
- Editor sheet size unchanged at every DoD size; print `#card-canvas` 566.93x377.94 unchanged.
- Contrast ≥ 4.5:1 for every text on the cork, measured at its position.
- No request for `cork.svg` or `wood.jpg` anywhere (network log); `git grep` finds no reference.
- Gates green: lint, full jest. Tests updated, not deleted: `tests/desktop-frame.test.js` (cork.svg regex), `tests/base-css.test.js` (wood.jpg), `tests/board-css.test.js`, `tests/home-screen.test.js`; new tests for the shared banner, the logo card outside the home and the absence of the old assets.

## Left to the builder

- How the touch layer is made (pseudo-element vs. element) and how the grain is drawn on the surface (inline SVG moved vs. data-URI background), as long as it looks the same as the home today and does not repaint on scroll.
- Exact viewport clamps for banners and logo outside the home.
- Whether `.board` stays a class or becomes custom properties used by the surface selectors.
