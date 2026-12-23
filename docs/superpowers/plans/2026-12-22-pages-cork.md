# One cork surface + banner titles + logo card on every page (SMG-29) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The home cork becomes the one surface inside the frame on every page and device, page titles become navy banners, and the logo becomes the pinned paper card everywhere.

**Architecture:** The cork (gradient + grain + inset shadow) becomes custom properties in `css/board.css`. On desktop it paints as the padding-box background of `#app-frame`, and on touch as a fixed `body::before` layer bounded by the frame edge. The home's `#screen-menu` stops painting its own cork. The banner moves from `css/home.css` to a shared `.banner` component in `css/board.css`, sized by custom properties: the home feeds its existing `--board-t` clamps, other pages feed viewport clamps.

**Tech Stack:** Vanilla HTML/CSS/JS, Jest + jsdom (tests read CSS source text via `tests/helpers/read-css`, the DOM via `tests/helpers/load-app`), `npm run stamp` for asset versions.

**Spec:** `docs/superpowers/specs/2026-12-22-pages-cork-design.md` (approved 2026-12-22, commit f38ef28).

**Start condition:** do not start Task 1 until SMG-28 is `done` on the board (owner decision 6). If the owner's SMG-28 test changed the home, update this plan first.

**Update 2026-12-23 (SMG-28 done at 49f889f):** the owner test added a `@media screen and (hover: hover) and (pointer: fine)` block to `css/home.css` (centred `.menu-paths`, `.path-card` max 340px, pedine capped at 219/230/200px). It touches no banner, logo or cork rule, so the tasks stand; that block must stay as it is. The visual reference for the home is now 49f889f, and image checks also run at devicePixelRatio 1.25 and 1.5. `.board` also gave `#screen-menu` its `position: relative`: Task 1 moves that declaration to `body.mode-menu #screen-menu:not([hidden])`.

## Global Constraints

- No logic change; no copy change; no new image assets.
- Frame untouched: `css/frame.css` touch edge (`--frame-edge: 6px`, `#app-frame::before`, z-index 1000) and the desktop 14px gradient border, wall `#f6f5f2` and footer stay as they are. Only the `cork.svg` background layer of `#app-frame` changes.
- Cork values, verbatim: gradient `radial-gradient(ellipse 75% 70% at 50% 42%, #e9c493 0%, #d9a768 55%, #bf8449 100%)`; inset shadow `inset 0 8px 22px rgba(70,35,0,.5), inset 0 0 0 2px rgba(120,70,20,.35)`; grain feTurbulence `fractalNoise`, `baseFrequency 0.95`, `numOctaves 2`, `seed 7`, colour matrix `0 0 0 0 .42  0 0 0 0 .24  0 0 0 0 .08  0 0 0 1.3 -.4`, multiply, opacity .6.
- The home must show no visible change at any size, and keep the SMG-28 "after" measurements (`docs/superpowers/plans/2026-12-21-home-cork-frame-baseline.md`).
- Print and PDF unchanged; print `#card-canvas` 566.93x377.94.
- Sizes with `clamp()`/viewport units; `prefers-reduced-motion` respected; touch targets ≥ 44px; text on the cork ≥ 4.5:1.
- Run `npm run stamp` after every edit in `css/` or `js/`, before committing.
- Gates go through the `gate-runner` agent: `npm run lint`, `npx jest --maxWorkers=1`. Never alongside the browser agent. In a task, run only the touched suites by name (`npx jest tests/<file>.test.js`); `--findRelatedTests` finds nothing for CSS. Full suite only in Task 5 and before the push.
- No code comments (except public JS functions). English identifiers.

## Review Focus

1. **Desktop scroll inside the frame** (long wizard step 3, many saved templates): the cork must stay still and must not end where the first screen ends. Test in Task 1 pins the default `background-attachment` (no `local`, no `fixed`) on `#app-frame`; Task 5 scrolls to the bottom at 1366x657.
2. **Touch fullscreen and pseudo-fullscreen** (`--frame-edge: 0px`): cork fills the screen edge to edge, no wall or white strip. Test in Task 1 pins `inset: var(--frame-edge)` on `body::before`; Task 5 checks both modes on 844x390.
3. **Logo hover/active**: `.ui-sticker:hover` sets `transform: translateY(-2px)`, which would drop the -4deg tilt. Test in Task 4 pins a hover rule on `#header-logo` that keeps `rotate(-4deg)`.
4. **Long banner at 360px** ("Scegli un disegno da colorare"): wraps inside the banner with both V-ends visible, never off-screen. Test in Task 3 pins `white-space: normal` and `max-width: 100%` on `.page-banner .banner-title`; Task 5 checks 360x640.
5. **Dialog/menu over the cork**: `body::before` must stay under the overlays (1050-1200) and under every page's content. Test in Task 1 pins `z-index: -1` and `pointer-events: none`.

---

### Task 1: One cork surface on the frame

**Files:**
- Modify: `css/board.css` (tokens; remove `.board`, `.board-grain`)
- Modify: `css/base.css:58-61` (drop `wood.jpg`), add `body::before`
- Modify: `css/frame.css:75-78` (cork layers on `#app-frame`; `body::before` off in `FRAME_QUERY`)
- Modify: `css/print.css` (hide `body::before`)
- Modify: `index.html:66-67` (`#screen-menu` loses class `board` and the `<svg class="board-grain">`)
- Delete: `assets/ui/cork.svg`, `assets/ui/wood.jpg`
- Test: `tests/board-css.test.js`, `tests/base-css.test.js`, `tests/desktop-frame.test.js`, `tests/home-screen.test.js:60-90`, `tests/print-css.test.js`, new `tests/cork-surface.test.js`

**Interfaces:**
- Produces: `:root` custom properties `--cork-gradient`, `--cork-grain`, `--cork-shadow` in `css/board.css`. Nothing else may paint cork.

- [ ] **Step 1: Write the failing tests** in `tests/cork-surface.test.js` (same `ruleBody`/`declaration` helpers as `tests/board-css.test.js`):
  - `board.css :root carries the cork tokens`: `--cork-gradient` equals the spec gradient verbatim; `--cork-shadow` equals the spec inset shadow; `--cork-grain` is a `url("data:image/svg+xml,...")` containing `baseFrequency='0.95'`, `numOctaves='2'`, `seed='7'`, `stitchTiles='stitch'` and the alpha row `0 0 0 .78 -.24` (opacity .6 baked in: .6 × (1.3a − .4)).
  - `touch body::before is the fixed cork layer`: in `base.css` outside `@media print`, `body::before` has `content: ""`, `position: fixed`, `inset: var(--frame-edge)`, `z-index: -1`, `pointer-events: none`, `background: var(--cork-grain), var(--cork-gradient)`, `background-blend-mode: multiply, normal`, `box-shadow: var(--cork-shadow)`.
  - `desktop frame paints the cork on its padding box`: in the `FRAME_QUERY` block of `frame.css`, `body::before` has `content: none`; `#app-frame` background lists `var(--cork-grain)` and `var(--cork-gradient)` with `padding-box` before the border-box gradient, `background-blend-mode: multiply, normal, normal`, no `background-attachment`; its `box-shadow` keeps both existing values and adds `var(--cork-shadow)`.
  - `print hides the cork layer`: `@media print` in `print.css` sets `body::before` to `display: none !important`.
  - `old cork assets are gone`: `git grep`-equivalent over `css/`, `js/`, `index.html` finds neither `cork.svg` nor `wood.jpg`, and `fs.existsSync` is false for both files.
- [ ] **Step 2: Update the old tests:** `base-css.test.js` "body uses the wood image" → body has no `background-image`; `desktop-frame.test.js:98` → expects `var(--cork-gradient)` padding-box instead of `cork.svg`; `board-css.test.js` `.board`/`.board-grain` tests → assert the rules no longer exist; `home-screen.test.js` grain-SVG test → `#screen-menu` has no `.board` class and no `svg.board-grain`, and `ruleBody(home, 'body.mode-menu #screen-menu:not([hidden])')` sets no `background`.
- [ ] **Step 3: Run** `npx jest tests/cork-surface.test.js tests/base-css.test.js tests/desktop-frame.test.js tests/board-css.test.js tests/home-screen.test.js tests/print-css.test.js` → new/updated assertions FAIL.
- [ ] **Step 4: Implement** the tokens, `body::before`, the `#app-frame` layers, the print rule and the home markup change; delete both asset files. The `body` keeps `background-color: #c79050` only as the colour under the frame edge; nothing else.
- [ ] **Step 5: Run** the same command → PASS. Then `npm run stamp`.
- [ ] **Step 6: Commit** `feat(cork): one cork surface on the frame for every page, old cork assets removed (SMG-29)`.

### Task 2: Shared banner component, home migrated with identical values

**Files:**
- Modify: `css/board.css` (add `.banner`, `.banner .pin`, `.banner-title`)
- Modify: `css/home.css:97-136, 400-414` (`.menu-banner`/`.menu-title` keep only custom-property values)
- Modify: `index.html:69-72` (`.menu-banner` gains `banner`, `h1.menu-title` gains `banner-title`)
- Test: `tests/board-css.test.js`, `tests/home-screen.test.js:92-96, 226-240, 320-345`

**Interfaces:**
- Produces: `.banner` (wrapper: `position: relative`, `width: var(--banner-width, fit-content)`, `max-width: 100%`, `margin: 0 auto`, drop shadow `drop-shadow(0 10px 8px rgba(60,30,0,.42))`, `rotate(-1deg)`); children `.pin.pin-yellow` ×2 then `.banner-title`. Custom properties read: `--banner-width`, `--banner-height`, `--banner-font-size`, `--banner-notch`, `--banner-pin-size`, `--banner-pin-inset`, `--banner-pad-y` (default `0px`).
- `.banner-title`: flex centred, `min-height: var(--banner-height)`, `padding: var(--banner-pad-y) var(--banner-notch)`, `margin: 0`, Fredoka 700, `font-size: var(--banner-font-size)`, `line-height: 1`, `letter-spacing: .3px`, `color: var(--board-cream)`, `background: var(--board-navy)`, `text-align: center`, and the existing `clip-path` written with `var(--banner-notch)`.
- `.banner .pin`: `z-index: 1`, `top: -8px`, `--pin-size: var(--banner-pin-size)`; first child `left: var(--banner-pin-inset)`, second `right: var(--banner-pin-inset)`.

- [ ] **Step 1: Write the failing tests:** `board-css.test.js` asserts the `.banner`, `.banner .pin`, `.banner .pin:first-child`, `.banner .pin:nth-child(2)`, `.banner-title` declarations listed above. `home-screen.test.js`: the banner markup is `.menu-banner.banner > span.pin.pin-yellow ×2 + h1.menu-title.banner-title`; `.menu-banner` sets `--banner-width: clamp(304px, calc(380px + 200 * var(--board-t)), 812px)`, `--banner-pin-size: clamp(11px, calc(14px + 8 * var(--board-t)), 31px)`, `--banner-pin-inset: clamp(18px, calc(22px + 12 * var(--board-t)), 48px)`; `.menu-banner` also sets `--banner-notch: clamp(14px, calc(17px + 9 * var(--board-t)), 36px)`, `--banner-height: clamp(40px, calc(50px + 38 * var(--board-t)), 123px)`, `--banner-font-size: clamp(22px, calc(27px + 19 * var(--board-t)), 64px)`; the portrait block keeps `--banner-width: fit-content`, `--banner-font-size: clamp(18px, 5.6cqw, 27px)`, `white-space: nowrap` and the `margin-top` rules. Rewrite the existing assertions on `.menu-title font-size` and `.menu-banner width` to these properties instead of deleting them.
- [ ] **Step 2: Run** `npx jest tests/board-css.test.js tests/home-screen.test.js` → FAIL.
- [ ] **Step 3: Implement.** `--banner-notch` must be set on the element that owns the `clip-path` or an ancestor (every `--banner-*` property of the home is set on `.menu-banner`, in the portrait block too). Every computed home value stays the same as at 49f889f.
- [ ] **Step 4: Run** the same command → PASS; `npm run stamp`.
- [ ] **Step 5: Commit** `refactor(board): shared banner component, home banner unchanged (SMG-29)`.

### Task 3: Banner titles and ink text on the other pages

**Files:**
- Modify: `css/board.css` (add `.page-banner`)
- Modify: `index.html:115, 130, 144` (wrap `.my-tpls-title` ×2 and `#screen-free .step-title`)
- Modify: `js/wizard.js:81, 283, 449, 570` (wrap `.step-title` in the step and Colora templates)
- Modify: `css/wizard.css:21-38, 584-595`, `css/gallery.css:116-124, 482-488, 709-711, 773-776, 835-841` (drop every declaration the banner now owns: font, colour, size, line-height, letter-spacing and margin, because these files load after `board.css` and would win; text on the cork → `--board-ink`)
- Test: `tests/board-css.test.js`, `tests/wizard-css.test.js:59-60`, `tests/gallery-screens.test.js`, new `tests/page-banners.test.js`

**Interfaces:**
- Consumes: `.banner`, `.banner-title` and their custom properties from Task 2.
- Produces: markup `<div class="banner page-banner"><span class="pin pin-yellow"></span><span class="pin pin-yellow"></span><h2 class="<existing classes> banner-title">…</h2></div>`. Existing classes (`step-title`, `my-tpls-title`), ids and text are kept.

- [ ] **Step 1: Write the failing tests** in `tests/page-banners.test.js` using `loadApp`: after `wizard.goToStep(1)`, `(2)`, `(3)` (render each step the way the existing wizard tests do), after `wizard.renderScreenColora()`, and in static `#screen-free`, `#screen-my-templates`, `#screen-drafts`: each `.step-title`/`.my-tpls-title` is an `h2.banner-title` whose parent is `.banner.page-banner` with exactly two `span.pin.pin-yellow` before it, text unchanged. In `board-css.test.js`: `.page-banner` sets `--banner-height: clamp(44px, calc(24px + 4vw), 72px)`, `--banner-font-size: clamp(20px, calc(14px + 1.6vw), 36px)`, `--banner-notch: clamp(14px, calc(10px + 1.2vw), 26px)`, `--banner-pin-size: clamp(12px, calc(8px + 1vw), 22px)`, `--banner-pin-inset: clamp(16px, calc(8px + 2vw), 36px)`, `--banner-pad-y: 8px`, `margin: 0 auto 12px`; `.page-banner .banner-title` sets `white-space: normal`, `line-height: 1.1`, `max-width: 100%`. In `wizard-css.test.js`/`gallery-screens.test.js`: `.step-title`, `.my-tpls-title` set no `color`/`font-size`/`font-family`; `.step-subtitle`, `.free-section-title` and the `:is(#wizard, #screen-colora) .step-subtitle` mobile rule set `color: var(--board-ink)` and `font-weight: 700`.
- [ ] **Step 2: Run** `npx jest tests/page-banners.test.js tests/board-css.test.js tests/wizard-css.test.js tests/gallery-screens.test.js` → FAIL.
- [ ] **Step 3: Implement** the markup in `index.html` and the four `js/wizard.js` templates, `.page-banner` in `board.css`, and the CSS cleanup. Keep every `margin` rule on the old title selectors (layout), remove only what the banner owns. `.my-tpls-header` grid unchanged; the banner sits in its middle column.
- [ ] **Step 4: Run** the same command plus `npx jest tests/wizard-new-document.test.js tests/back-navigation.test.js tests/new-project-from-home.test.js` (they query titles) → PASS; `npm run stamp`.
- [ ] **Step 5: Commit** `feat(pages): banner titles and board ink text on every page (SMG-29)`.

### Task 4: Logo card on every page

**Files:**
- Modify: `css/base.css:184-194` (`.logo.ui-sticker` → card look on `#header-logo`)
- Modify: `css/home.css:55-65` (remove `.logo-pin { display: none }`; keep the `body.mode-menu` overrides)
- Test: `tests/home-screen.test.js:226-240`, new cases in `tests/base-css.test.js`

**Interfaces:**
- Produces: `#header-logo` card outside the home: `position: relative`, `padding: 6px`, `border: 0`, `border-radius: 12px`, `background: var(--board-paper)`, `box-shadow: 0 10px 14px -6px rgba(60,30,0,.5)`, `transform: rotate(-4deg)`; `.logo-pin` (single class in `css/base.css`, so `body.mode-menu .logo-pin` still wins on the home) `top: -9px`, `left: 50%`, `--pin-size: 16px`, `transform: translateX(-50%)`. Image stays 40×40 (card 52px ≥ 44px).

- [ ] **Step 1: Write the failing tests:** `base-css.test.js` asserts the `#header-logo` and `.logo-pin` declarations above, and that `#header-logo:hover` sets `transform: rotate(-4deg) translateY(-2px)` while the reduced-motion block sets `#header-logo:hover` to `transform: rotate(-4deg)`. `home-screen.test.js`: replace the `.logo-pin display: none` assertion with "no rule hides `.logo-pin`"; `body.mode-menu #header-logo` and `body.mode-menu .logo-pin` keep their `--board-t` values.
- [ ] **Step 2: Run** `npx jest tests/base-css.test.js tests/home-screen.test.js` → FAIL.
- [ ] **Step 3: Implement.** Check that `body.mode-menu #header-logo` (higher specificity) still wins every property on the home; the editor keeps the logo hidden (`editor.css:5-7`).
- [ ] **Step 4: Run** the same command plus `npx jest tests/mobile-shell.test.js tests/chrome-no-emoji.test.js` → PASS; `npm run stamp`.
- [ ] **Step 5: Commit** `feat(pages): pinned paper logo card on every page (SMG-29)`.

### Task 5: Browser verification, contrast fixes, full gates

**Files:**
- Create: `docs/superpowers/plans/2026-12-22-pages-cork-verification.md` (results table)
- Modify (only if a check fails): the CSS file owning the failing element; a `.paper` strip behind text under 4.5:1

- [ ] **Step 1: Browser pass** (browser agent, server on `http://localhost:8765/`, gate-runner idle): at 1180x740, 844x390, 667x375, 390x844, 360x640 and desktop 1366x657 screenshot home, wizard steps 1-3, Colora, Crea libero, I miei modelli (empty and with one item), Le mie bozze, editor in each mode, one dialog, the "Finito!" menu. Record: anything off-screen or overlapping; network requests for `cork.svg`/`wood.jpg` (must be 0).
- [ ] **Step 2: Home equivalence:** compare home screenshots at each size side by side with a `git worktree` of 49f889f served on a second port (remove the worktree afterwards); record the four "after" measurements from `2026-12-21-home-cork-frame-baseline.md` → must match.
- [ ] **Step 3: Editor and print:** editor sheet size unchanged at every size vs the SMG-28 "after" column; print preview `#card-canvas` 566.93x377.94; no cork or banner in print.
- [ ] **Step 4: Review Focus checks:** desktop wizard step 3 and a long template list scrolled to the bottom (cork still, no seam); 844x390 fullscreen and pseudo-fullscreen (cork edge to edge); logo hover keeps its tilt; "Scegli un disegno da colorare" at 360x640 wraps with both V-ends; a dialog and the more menu sit above the cork.
- [ ] **Step 5: Contrast:** measure every text sitting directly on the cork at its real position with grain (subtitles, section titles, any plain label found). Any value under 4.5:1 → add a `.paper` strip behind that text, add a test pinning it, re-measure.
- [ ] **Step 6: Reduced motion:** with `prefers-reduced-motion: reduce`, no new animation or transition.
- [ ] **Step 7: Full gates** via gate-runner: `npm run lint`, `npx jest --maxWorkers=1` → all green.
- [ ] **Step 8: Commit** `docs(smg-29): browser verification of the cork pages` (plus any fix commits).
