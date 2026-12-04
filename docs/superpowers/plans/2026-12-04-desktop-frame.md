# Desktop Frame Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On viewports at least 1200 px wide and 501 px tall, the whole app sits inside an elastic light-wood picture frame with cork inside, a pale wall outside and a "Torna alle demo" pill below; every other viewport stays as today.

**Architecture:** A new wrapper `div#app-frame` around `header.app-header`, `#more-menu` and `main` is `display: contents` everywhere except the framed query, where it becomes the frame: `border-image` plus a cork background clipped to the padding box, and the app's only scroll container (body gets `overflow: hidden`). The frame carries no `filter`, `transform` or containment, so `position: fixed` children (dock, Finito tray, panels) stay relative to the viewport and are placed with CSS variables for wall, frame border and footer. `js/layout-mode.js` gains the frame queries; `js/stage.js` measures the frame's inner area for the desktop fit.

**Tech Stack:** Static HTML/CSS/vanilla JS (IIFE modules exporting through `module.exports` or `window`), Jest 29 with jsdom, ESLint 9, `sharp` (devDependency) for the image conversion.

**Spec:** `docs/superpowers/specs/2026-12-04-desktop-frame-design.md`

## Global Constraints

- Frame query, CSS: `@media screen and (min-width: 1200px) and (min-height: 501px)`. Compact frame (short laptops): `@media screen and (min-width: 1200px) and (min-height: 501px) and (max-height: 820px)`. JS uses the same queries without the `screen and ` prefix (the jsdom media helper rejects `screen`).
- Below 1200 px wide, below 501 px tall, on phones and in print, rendering must stay identical to commit `f09bf39`. Phone and print tests pass unchanged.
- Wall `#f6f5f2`. Wall margins 24 px top, 32 px sides. Frame thickness `clamp(26px, 2.8vw, 72px)`. Footer 24 px gap above the pill (mockup).
- Frame image: `border-image-slice` `100 107 103 110` on a 3359×1911 image. Cork: `cork.svg` tiled at 400 px over `#d4a46c`.
- Shadow: the spec's `drop-shadow(0 8px 18px rgba(60,40,20,.18))` is drawn as `box-shadow: 0 8px 18px rgba(60, 40, 20, 0.18)`. A `filter` on the frame would make it the containing block of every fixed child and repaint the filter on each canvas stroke. The frame sides are straight, so the two look the same.
- Demo link: `https://demo.maramelchiori.it/`, written once in the repo (in `index.html`), `target="_blank" rel="noopener"`, text "Torna alle demo", outside the frame.
- Acceptance on small laptops: at a 1366×657 viewport the fitted A4 portrait sheet must be at least **292 px** tall (85% of the 343 px measured at `f09bf39`, Crea > Misura libera 21 × 29.7 cm and Colora > "Gatto a casa").
- Print output identical: print hides wall, frame, cork and footer.
- Code style (owner's rules): English identifiers, no code comments except JSDoc on public functions, no Co-Authored-By trailer in commits, `git add` by explicit path only. Never stage `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`, `theme_art/`.
- Tests: `npx jest <files>` for the tests named in each task (`--findRelatedTests` finds nothing in this repo). Lint: `npx eslint js tests scripts`.

## Review Focus

1. **Fixed children escaping the frame.** Dock, Finito tray, tool panels and `#tape-popup` (placed with viewport `clientX/clientY`) must stay viewport-relative. Any `filter`, `transform`, `contain`, `container-type`, `will-change`, `perspective` or `backdrop-filter` on `#app-frame` breaks them. Task 1 pins their absence.
2. **Printing from a framed desktop.** The new wrapper must not hide the sheet: `body > *:not(main)` would hide `#app-frame` and blank the page. Task 1 updates and pins the print selectors.
3. **Resizing across 1200 px with the editor open.** The fit must switch between window-based and frame-based height on the next resize. Task 3 tests it.
4. **Opening the editor from a scrolled gallery or wizard.** The fit must not depend on the frame's scroll position, and opening a screen must reset the frame's scroll. Tasks 3 and 4 test both.
5. **A modal over scrolled frame content.** `body.modal-open` locks only the body today. The frame must stop scrolling under a modal too. Task 4 pins it.

---

## Controller step before Task 1: baseline

Already measured at `f09bf39` (browser agent, DPR 1): `#card-canvas` height 343 px at 1366×657, 454 px at 1366×768, 600 px (Crea A4) / 792 px (Colora) at 2550×1321. Stage element is `#canvas-wrapper`. The fit transform sits on `#card-canvas`.

- [ ] Dispatch the `browser` agent once more at `f09bf39`. Take screenshots of home, the wizard step 1 and the Crea editor (Misura libera 21 × 29.7) at 1100×800 and 390×844. Save them in `.superpowers/sdd/2026-12-04-desktop-frame/baseline/`, which is git-ignored. They are the "unchanged" reference for the final check.

---

### Task 1: Frame shell

**Files:**
- Create: `assets/ui/frame.webp`, `assets/ui/cork.svg`, `css/frame.css`, `tests/desktop-frame.test.js`
- Modify: `index.html` (head stylesheet list; wrapper around lines 23-380; footer after `</main>` wrapper), `css/print.css:110`, `js/layout-mode.js`
- Test: `tests/desktop-frame.test.js`, `tests/layout-mode.test.js`, `tests/print-css.test.js`

**Interfaces:**
- Produces, `js/layout-mode.js`: `FRAME_QUERY = '(min-width: 1200px) and (min-height: 501px)'`, `COMPACT_FRAME_QUERY = '(min-width: 1200px) and (min-height: 501px) and (max-height: 820px)'`, `isFramed(): boolean`, `isCompactFrame(): boolean`, all on the exported api.
- Produces, CSS custom properties on `:root` inside the frame blocks: `--frame-wall-top`, `--frame-wall-side`, `--frame-border`, `--frame-footer-height`, `--frame-menu-top`. Regular values: `24px`, `32px`, `clamp(26px, 2.8vw, 72px)`, `80px`, `72px`. Compact values: `12px`, `24px`, `26px`, `44px`, `58px`.
- Produces, DOM: `body > div#app-frame.app-frame` containing, in order, `header.app-header`, `#more-menu`, `main`. Directly after it comes `body > footer.frame-footer > a#back-to-demos.frame-back-link`.

- [ ] **Step 1: Write the failing tests**

`tests/desktop-frame.test.js`. Reuse the `extractMediaBlock` / `ruleBody` helpers by copying them from `tests/desktop-workspace.test.js`; the repo has no shared helper for them.

```js
const FRAMED = 'screen and (min-width: 1200px) and (min-height: 501px)';
const COMPACT = `${FRAMED} and (max-height: 820px)`;

test('wrapper is inert outside the frame query', () => {
  expect(ruleBody(frameCssOutsideMedia, '#app-frame')).toMatch(/display:\s*contents/);
  expect(ruleBody(frameCssOutsideMedia, '.frame-footer')).toMatch(/display:\s*none/);
});
test('framed body is the pale wall and does not scroll', () => {
  const body = ruleBody(framedBlock, 'body');
  expect(body).toMatch(/background:\s*#f6f5f2/);
  expect(body).toMatch(/overflow:\s*hidden/);
});
test('frame variables use the spec values', () => {
  const root = ruleBody(framedBlock, ':root');
  expect(root).toMatch(/--frame-border:\s*clamp\(26px,\s*2\.8vw,\s*72px\)/);
  expect(root).toMatch(/--frame-wall-top:\s*24px/);
  expect(root).toMatch(/--frame-wall-side:\s*32px/);
});
test('frame draws the sliced image around cork and scrolls inside', () => {
  const frame = ruleBody(framedBlock, '#app-frame');
  expect(frame).toMatch(/border-image:\s*url\("\.\.\/assets\/ui\/frame\.webp"\)\s+100 107 103 110/);
  expect(frame).toMatch(/border-width:\s*var\(--frame-border\)/);
  expect(frame).toMatch(/url\("\.\.\/assets\/ui\/cork\.svg"\)[^;]*400px/);
  expect(frame).toMatch(/background-clip:\s*padding-box/);
  expect(frame).toMatch(/overflow-y:\s*auto/);
  expect(frame).toMatch(/box-shadow:[^;]*0 8px 18px rgba\(60, 40, 20, 0\.18\)/);
});
test('frame never becomes the containing block of fixed children', () => {
  const frame = ruleBody(framedBlock, '#app-frame');
  expect(frame).not.toMatch(/(^|[;\s])(filter|transform|contain|container-type|will-change|perspective|backdrop-filter)\s*:/);
});
test('compact frame shrinks wall, border and footer', () => {
  const root = ruleBody(compactBlock, ':root');
  expect(root).toMatch(/--frame-border:\s*26px/);
  expect(root).toMatch(/--frame-footer-height:\s*44px/);
});
test('wrapper holds header, more menu and main; footer follows it', () => { /* JSDOM on index.html */
  // body > #app-frame children ids/tags in order: header.app-header, #more-menu, main
  // #app-frame.nextElementSibling is footer.frame-footer
});
test('demo link opens the demo site in a new tab', () => {
  // a#back-to-demos: href 'https://demo.maramelchiori.it/', target '_blank', rel contains 'noopener',
  // textContent.trim() === 'Torna alle demo', and it is not inside #app-frame
});
test('demo URL is written exactly once', () => {
  // count 'demo.maramelchiori.it' over index.html + every js/*.js + css/*.css === 1
});
test('frame.css loads after mobile.css and before print.css', () => { /* index of css/<name>.css in index.html */ });
test('frame image keeps the slice proportions', async () => {
  const { width, height } = await require('sharp')('assets/ui/frame.webp').metadata();
  expect([width, height]).toEqual([3359, 1911]);
});
test('every 1200px media query in css/ is one of the two frame queries', () => {
  // over css/*.css: every '@media ...{' header containing 'min-width: 1200px' equals FRAMED or COMPACT
});
```

`tests/layout-mode.test.js`, using the existing query-aware `matchMedia` fake in that file:

```js
expect(LayoutMode.FRAME_QUERY).toBe('(min-width: 1200px) and (min-height: 501px)');
expect(LayoutMode.COMPACT_FRAME_QUERY).toBe('(min-width: 1200px) and (min-height: 501px) and (max-height: 820px)');
// isFramed: 1366x657 true, 2550x1321 true, 1199x800 false, 1300x500 false, 390x844 false
// isCompactFrame: 1366x657 true, 1366x820 true, 1366x821 false, 2550x1321 false, 1100x700 false
```

`tests/print-css.test.js`:

```js
test('print hides everything except the sheet through the frame wrapper', () => {
  expect(printBlock).toMatch(/body > \*:not\(#app-frame\),\s*#app-frame > \*:not\(main\)\s*\{\s*display:\s*none !important;?\s*\}/);
  expect(printBlock).not.toMatch(/body > \*:not\(main\)/);
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx jest tests/desktop-frame.test.js tests/layout-mode.test.js tests/print-css.test.js`
Expected: FAIL (missing `css/frame.css`, `FRAME_QUERY` undefined, old print selector).

- [ ] **Step 3: Assets**

Convert the image without resizing, then copy the cork with its BOM stripped:

```bash
node -e "require('sharp')('.superpowers/brainstorm/142260-1796409775/content/frame-v2-crop.png').webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile('assets/ui/frame.webp').then(console.log)"
node -e "const fs=require('fs');fs.writeFileSync('assets/ui/cork.svg',fs.readFileSync('.superpowers/brainstorm/142260-1796409775/content/cork.svg','utf8').replace(/^\uFEFF/,''))"
```

Expected: `width: 3359, height: 1911`. Report the file size; anything under 1.15 MB is fine.

- [ ] **Step 4: Markup**

In `index.html`, wrap `<header class="app-header">` through `</main>` in `<div id="app-frame" class="app-frame">`. After it add `<footer class="frame-footer"><a id="back-to-demos" class="frame-back-link" href="https://demo.maramelchiori.it/" target="_blank" rel="noopener"><span data-icon="arrow-left" aria-hidden="true"></span>Torna alle demo</a></footer>`. Do not use the mockup's ◀ character, because `tests/chrome-no-emoji.test.js` guards the chrome. Add `<link rel="stylesheet" href="css/frame.css" />` between `mobile.css` and `print.css`.

- [ ] **Step 5: `css/frame.css`**

Outside any media query, write the two inert rules from the test. In the framed block:
- `:root` with the regular variables.
- `body`: flex column, `height: 100vh; height: 100dvh; min-height: 0; overflow: hidden; background: #f6f5f2`. The shorthand drops `wood.jpg`.
- `#app-frame`: flex column, `flex: 1 1 auto; min-height: 0; margin: var(--frame-wall-top) var(--frame-wall-side) 0; border-style: solid; border-width: var(--frame-border); border-image: url("../assets/ui/frame.webp") 100 107 103 110 stretch`. Background `#d4a46c url("../assets/ui/cork.svg") repeat center / 400px`, `background-clip: padding-box`. `box-shadow: 0 8px 18px rgba(60, 40, 20, 0.18), inset 0 3px 8px rgba(60, 30, 5, 0.3)`. `overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain`. Do not use the `fill` keyword: the image centre is transparent and the cork is the background.
- `.frame-footer`: `display: flex; flex: 0 0 var(--frame-footer-height); box-sizing: border-box; padding-top: 24px; align-items: flex-start; justify-content: center` (compact block: `padding-top: 6px`).
- `.frame-back-link`: inline-flex with a gap of 8px. Mockup style: `padding: 10px 26px; border-radius: var(--ui-radius-pill); background: #6b5bc4; color: #fff; font-family: var(--ui-font-title); font-weight: 700; font-size: 17px; letter-spacing: 0.5px; text-transform: uppercase; box-shadow: 0 4px 0 #4a3e94; text-decoration: none`. Add a `:focus-visible` outline `3px solid var(--ui-purple)`.
- `.toast { bottom: calc(var(--frame-footer-height) + var(--frame-border) + 32px); }` keeps the toast inside the frame.

In the compact block: the compact `:root` values, and `.frame-back-link { padding: 6px 20px; font-size: 14px; }`.

- [ ] **Step 6: `js/layout-mode.js` and `css/print.css`**

Add the two queries and `isFramed()` / `isCompactFrame()` (both `matches(...)`, with JSDoc like the existing helpers) to the api. Replace `css/print.css:110` with `body > *:not(#app-frame), #app-frame > *:not(main) { display: none !important; }`. Print media never matches the framed block, so `#app-frame` is `display: contents` there and the print layout stays as today.

- [ ] **Step 7: Run tests to verify they pass, plus the guards around the touched files**

Run: `npx jest tests/desktop-frame.test.js tests/layout-mode.test.js tests/print-css.test.js tests/base-css.test.js tests/chrome-no-emoji.test.js tests/app-smoke.test.js tests/home-screen.test.js tests/gallery-screens.test.js tests/print-layout-editor.test.js tests/print-body-class.test.js` and `npx eslint js tests scripts`
Expected: all PASS, lint clean.

- [ ] **Step 8: Commit**

```bash
git add assets/ui/frame.webp assets/ui/cork.svg css/frame.css css/print.css index.html js/layout-mode.js tests/desktop-frame.test.js tests/layout-mode.test.js tests/print-css.test.js
git commit -m "feat(frame): wooden frame, cork and wall on large screens (SMG-10)"
```

---

### Task 2: Home inside the frame

**Files:**
- Modify: `css/home.css` (new framed block at the end of the file)
- Test: `tests/home-screen.test.js`

**Interfaces:**
- Consumes: the framed query literal from Task 1. Container query units resolve against `#screen-menu`.

- [ ] **Step 1: Write the failing tests** (in `tests/home-screen.test.js`, on the `screen and (min-width: 1200px) and (min-height: 501px)` block of `css/home.css`)

```js
expect(ruleBody(framed, 'body.mode-menu #screen-menu:not([hidden])')).toMatch(/container-type:\s*size/);
expect(ruleBody(framed, 'body.mode-menu #screen-menu:not([hidden])')).toMatch(/max-width:\s*none/);
expect(ruleBody(framed, '.menu-container')).toMatch(/justify-content:\s*center/);
expect(ruleBody(framed, '.menu-container')).toMatch(/gap:\s*8cqh/);
expect(ruleBody(framed, '.menu-title')).toMatch(/font-size:\s*min\(7cqh,\s*4\.5cqw\)/);
expect(ruleBody(framed, '.menu-paths')).toMatch(/align-items:\s*flex-end/);
expect(ruleBody(framed, '.menu-paths')).toMatch(/flex:\s*0 0 auto/);
expect(ruleBody(framed, '.menu-paths')).toMatch(/gap:\s*5cqw/);
expect(ruleBody(framed, '.pedina img')).toMatch(/width:\s*min\(15cqw,\s*30cqh\)/);
expect(ruleBody(framed, '.path-name')).toMatch(/font-size:\s*min\(3\.4cqh,\s*2\.2cqw\)/);
```

The existing assertions stay as they are, including `.pedina img` `clamp(110px, 18vw, 150px)` outside the block.

- [ ] **Step 2: Run** `npx jest tests/home-screen.test.js`. Expected: FAIL on the new assertions.

- [ ] **Step 3: Implement the framed block in `css/home.css`** with exactly those declarations. Add `margin: 0` on `#screen-menu` and on `.menu-title`. The container goes on `#screen-menu` and never on `#app-frame`, because size containment there would capture the fixed dock (Review Focus 1). `.menu-extras` stays inside the centred group, below the pedine.

- [ ] **Step 4: Run** `npx jest tests/home-screen.test.js tests/desktop-frame.test.js` and lint. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add css/home.css tests/home-screen.test.js
git commit -m "feat(home): centred title and pedine scaled to the frame (SMG-10)"
```

---

### Task 3: Editor inside the frame

**Files:**
- Modify: `css/editor.css:985-1044` (desktop block), plus new framed and compact blocks right after it; `js/stage.js:7-9, 131-134, 148-176`
- Test: `tests/desktop-workspace.test.js`, `tests/stage.test.js`, `tests/editor-tools-chrome.test.js` (must still pass unchanged)

**Interfaces:**
- Consumes: `LayoutMode.isFramed()`, `LayoutMode.isCompactFrame()`, the `--frame-*` variables, `#app-frame`.
- Produces, in `js/stage.js`: `compactFramePadding = 24` and the private `desktopStagePadding(): number`, which returns `compactFramePadding` when `LayoutMode.isCompactFrame()`, else `desktopPadding` (48). `fit()` and `availableStage()` use it on desktop.

- [ ] **Step 1: Write the failing tests**

`tests/desktop-workspace.test.js`: delete the two tests that pin `1280px` (the editor column and the `.more-menu-items` `right: max(20px, calc((100vw - 1280px) / 2 + 36px))`). Keep the dock-reserve test (`desktopDockReserve = 128`, `padding-bottom: 128px`). Add:

```js
test('the 1280 px column is gone', () => expect(desktopBlock).not.toMatch(/1280px/));
// framed block of css/editor.css:
expect(ruleBody(framed, '#editor:not([hidden])')).toMatch(/min-height:\s*0/);
expect(ruleBody(framed, '#toolbar')).toMatch(/bottom:\s*calc\(var\(--frame-footer-height\)\s*\+\s*var\(--frame-border\)\s*\+\s*16px\)/);
expect(ruleBody(framed, '#toolbar')).toMatch(/max-width:\s*calc\(100vw\s*-\s*2\s*\*\s*\(var\(--frame-wall-side\)\s*\+\s*var\(--frame-border\)\)\s*-\s*32px\)/);
expect(ruleBody(framed, '.more-menu-items')).toMatch(/top:\s*calc\(var\(--frame-wall-top\)\s*\+\s*var\(--frame-border\)\s*\+\s*var\(--frame-menu-top\)\)/);
expect(ruleBody(framed, '.more-menu-items')).toMatch(/right:\s*calc\(var\(--frame-wall-side\)\s*\+\s*var\(--frame-border\)\s*\+\s*36px\)/);
expect(ruleBody(framed, '#panel-sticker')).toMatch(/max-height:\s*calc\([^;]*var\(--frame-footer-height\)/);
// compact block of css/editor.css:
expect(ruleBody(compact, '#editor:not([hidden])')).toMatch(/padding-top:\s*8px/);
expect(ruleBody(compact, '.app-header')).toMatch(/padding-top:\s*6px/);
expect(ruleBody(compact, '.app-header')).toMatch(/padding-bottom:\s*6px/);
```

`tests/stage.test.js`: add `describe('framed desktop fit')`. It needs a query-aware `matchMedia` built on `evaluateMediaQuery` from `tests/helpers/load-app.js`, with a mutable viewport. The existing `() => ({ matches: mobile })` mock answers every query the same way, so the existing tests do not cover the frame. Mount `#app-frame` in `document.body` with `getBoundingClientRect` → `{ top }`, and `clientTop`, `clientHeight` and `scrollTop` set through `Object.defineProperty`. The stage is mounted as in `mountDesktopStage` (sheet 500 × 666.67, width 1000).

```js
test('framed fit measures the frame inner area, not the window', () => {
  // viewport 1920x1000, window.innerHeight 5000; frame top 24, clientTop 54, clientHeight 800; stage top 170
  expect(SheetStage.getFitScale()).toBe(ZoomMath.computeFitScale({ width: 1000, height: 24 + 54 + 800 - 170 - 128 }, sheet, 48));
});
test('framed fit ignores the frame scroll position', () => {
  // same frame, scrollTop 100, stage top 70: same scale as above
});
test('compact frame uses 24 px stage padding', () => {
  // viewport 1366x657: frame top 12, clientTop 26, clientHeight 549; stage top 104
  // scale === computeFitScale({ width: 1000, height: 12 + 26 + 549 - 104 - 128 }, sheet, 24)
  // stageEl.style.height === `${666.67 * scale + 48}px`
});
test('unframed desktop below 1200 px still uses the window height', () => {
  // viewport 1100x800, innerHeight 800, stage top 90, scrollY 0, no frame needed
  // scale === computeFitScale({ width: 1000, height: 800 - 90 - 128 }, sheet, 48)
});
test('resize across 1200 px switches to the frame measure', () => {
  // start 1100x800 (window-based), resize the fake viewport to 1366x800, dispatch window 'resize':
  // scale equals the frame-based expectation for the mounted frame
});
```

- [ ] **Step 2: Run** `npx jest tests/desktop-workspace.test.js tests/stage.test.js`. Expected: FAIL on the new tests only.

- [ ] **Step 3: `css/editor.css`**

In the desktop block, drop `max-width: 1280px` and `margin: 0 auto` from `#editor:not([hidden])` (the base rule already centres it). Drop `max-width: 1280px` and `margin: 0 auto` from `body[class*="mode-editor-"] .app-header`, keeping `box-sizing` and the 36px side padding. Delete the `.more-menu-items` rule. Below 1280 px these rules had no effect, so 761-1199 px windows render as before.

Add the framed block with the asserted declarations. The panel `max-height` becomes `calc(100vh - 220px - var(--frame-footer-height) - var(--frame-wall-top) - 2 * var(--frame-border))`, on the same six panel selectors as the desktop block. Add the compact block with the asserted paddings.

- [ ] **Step 4: `js/stage.js`**

`desktopAvailableHeight()`: when `LayoutMode.isFramed()` and `#app-frame` exists, return `max(0, frameRect.top + frame.clientTop + frame.clientHeight - (stageRect.top + frame.scrollTop) - desktopDockReserve)`. Otherwise keep today's window formula. Use `desktopStagePadding()` in place of `desktopPadding` in the desktop branches of `fit()` and `availableStage()`. Call `isFramed()` / `isCompactFrame()` only on desktop paths: the mobile tests' mock answers `true` to every query. Update the `fit()` JSDoc sentence about "viewport height" to say "frame or viewport height".

- [ ] **Step 5: Run** `npx jest tests/desktop-workspace.test.js tests/stage.test.js tests/editor-tools-chrome.test.js tests/desktop-frame.test.js tests/mobile-editor-prevents-min-height-overflow.test.js tests/final-review-fixes.test.js tests/print-layout-editor.test.js` and lint. Expected: PASS.

- [ ] **Step 6: Controller: browser acceptance check** (implementers have no browser; the controller dispatches the `browser` agent on the task's working tree)

At DPR 1, using the click paths from the baseline (Crea > "Misura libera" 21 × 29.7 > Inizia!; Colora > "Gatto a casa" > Avanti):
- 1366×657: `#card-canvas` height **≥ 292 px** for both sheets.
- 1366×768 and 2550×1321: record the heights.
- In the editor at each size: `#app-frame.scrollHeight <= #app-frame.clientHeight`, so the editor does not scroll. The `#toolbar` bounding box lies fully inside the frame's inner box. With the Finito tray open, `#more-menu-items` top is ≥ `#btn-more` bottom, and its right edge is within 40 px of `#btn-more`'s right edge.
- Open the tape tool, drag a strip, and check that `#tape-popup` follows the pointer.
- Screenshots of the editor and home at 1366×657 and 2550×1321.

If 1366×657 is below 292 px: add `compactFrameDockReserve = 112` to `js/stage.js` and use it when `isCompactFrame()`. Set `padding-bottom: 112px` on `#editor:not([hidden])` in the compact block. Extend the dock-reserve test to pin both pairs, then measure again.

- [ ] **Step 7: Commit**

```bash
git add css/editor.css js/stage.js tests/desktop-workspace.test.js tests/stage.test.js
git commit -m "feat(editor): editor, dock and fit inside the desktop frame (SMG-10)"
```

---

### Task 4: Scrolling inside the frame

**Files:**
- Modify: `js/layout-mode.js`, `js/editor.js:513`, `js/wizard.js:824`, `css/frame.css`
- Test: `tests/layout-mode.test.js`, `tests/desktop-frame.test.js`

**Interfaces:**
- Produces: `LayoutMode.scrollToTop(behavior: 'auto' | 'smooth' = 'auto'): void`. It scrolls the window and `#app-frame` (when present) to the top. It uses `frame.scrollTo({ top: 0, behavior })` when that exists, else `frame.scrollTop = 0`. It works below 1200 px too, where the `display: contents` frame does not scroll and the call is harmless.

- [ ] **Step 1: Write the failing tests**

`tests/layout-mode.test.js`:

```js
test('scrollToTop scrolls the window and the frame', () => {
  window.scrollTo = jest.fn();
  const frame = document.createElement('div'); frame.id = 'app-frame'; frame.scrollTo = jest.fn();
  document.body.appendChild(frame);
  LayoutMode.scrollToTop('smooth');
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  expect(frame.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
});
test('scrollToTop without a frame only scrolls the window', () => { /* no #app-frame: no throw, window.scrollTo called once */ });
```

`tests/desktop-frame.test.js`:

```js
test('screens scroll through the layout helper', () => {
  for (const file of ['js/editor.js', 'js/wizard.js']) {
    const source = fs.readFileSync(file, 'utf8');
    expect(source).not.toMatch(/window\.scrollTo\(/);
    expect(source).toMatch(/LayoutMode\.scrollToTop\(/);
  }
});
test('an open modal locks the frame scroll', () => {
  expect(ruleBody(framedBlock, 'body.modal-open #app-frame')).toMatch(/overflow:\s*hidden/);
});
```

- [ ] **Step 2: Run** `npx jest tests/layout-mode.test.js tests/desktop-frame.test.js`. Expected: FAIL on the new tests.

- [ ] **Step 3: Implement**

Add `scrollToTop` with JSDoc to `js/layout-mode.js`. Replace `js/editor.js:513` with `window.LayoutMode.scrollToTop('smooth')` and `js/wizard.js:824` with `window.LayoutMode.scrollToTop()`. `wizard.js` loads before `layout-mode.js`, but the call runs after boot, so the lookup must happen at call time. Add the `body.modal-open #app-frame` rule to the framed block of `css/frame.css`.

- [ ] **Step 4: Run** `npx jest tests/layout-mode.test.js tests/desktop-frame.test.js tests/wizard-mobile.test.js tests/wizard-live-preview.test.js tests/wizard-double-tap.test.js tests/wizard-css.test.js tests/gallery-screens.test.js tests/app-smoke.test.js tests/back-navigation.test.js tests/back-navigation-editor.test.js` and lint. Expected: PASS.

- [ ] **Step 5: Controller: browser check** at 1366×657:
- Wizard step 3 and the Colora gallery scroll inside the frame. The frame and footer stay put, and the sticky `.nav-buttons` stay visible at the frame's bottom edge.
- Scroll the Colora gallery down, open a drawing, and check that the editor starts at the top and the sheet meets the 292 px criterion.
- Open a modal over scrolled content: the wheel does not scroll the frame.

- [ ] **Step 6: Commit**

```bash
git add js/layout-mode.js js/editor.js js/wizard.js css/frame.css tests/layout-mode.test.js tests/desktop-frame.test.js
git commit -m "feat(frame): wizard and galleries scroll inside the frame (SMG-10)"
```

---

## Final phase (controller)

- [ ] `gate-runner`: `npx eslint js tests scripts` and the full `npx jest`. Expected: lint clean and every suite green, with more tests than the 857 at `f09bf39`.
- [ ] `browser` agent: compare home, wizard step 1 and the Crea editor at 1100×800 and 390×844 with the baseline screenshots; they must be identical. With print media emulated at 1366×657 in the editor, only the sheet is visible and no frame, wall or footer shows. The demo pill opens `https://demo.maramelchiori.it/` in a new tab.
- [ ] Whole-branch review (`f09bf39..HEAD`) against the spec and the Review Focus list.
- [ ] Update MEMORY.md, Archivist `delivery-c-graphics` and an SMG-10 comment with the commits, gates and measurements. Then push (the owner's rule: verified work is pushed without asking).
