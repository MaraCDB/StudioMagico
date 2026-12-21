# Home cork board + one wooden frame (SMG-28) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the home "Cosa creiamo oggi?" as a pinned cork board and give the whole app one CSS-gradient wooden frame on every device.

**Architecture:** Touch devices (everything below `FRAME_QUERY`) get a fixed 6px border drawn by `#app-frame::before` and a matching `--frame-edge` inset on the body and on fixed UI; the window keeps scrolling as today. Desktop keeps today's scroll-container frame with a 14px gradient border instead of `frame.webp`. The home is a size container whose sizes interpolate between the phone board (832x378) and the tablet board (1168x728) through one length variable, `--board-t`; shared board/paper/pin/tape styles live in a new `css/board.css` for SMG-29.

**Tech Stack:** Vanilla HTML/CSS/JS, no build step; Jest 29 + jsdom (tests read CSS text with `readCss` and regexes, and load the app with `tests/helpers/load-app.js`); ESLint 9 (`npm run lint`); `npm run stamp` for `?v=` asset hashes.

**Spec:** `docs/superpowers/specs/2026-12-21-home-cork-frame-design.md` (approved 2026-12-21). Visual reference: `docs/superpowers/specs/2026-12-17-home-redesign-reference.png`, `...-reference-landscape.png`.

## Global Constraints

- Frame look: `linear-gradient(135deg, #ecd0a4 0%, #d8ae78 45%, #e9c999 100%)`. Touch 6px, desktop (`FRAME_QUERY`) 14px, `border-radius: 6px` and `box-shadow: 0 10px 30px rgba(40,20,0,.25)` on desktop.
- `--frame-edge` is `6px` on touch and `0px` (with the unit: a unitless `0` is invalid inside `calc()` additions) in `FRAME_QUERY`, on `body.fullscreen-active`, on `body.pseudo-fullscreen` and in print.
- Touch frame z-index 1000: above panels (60), tape popup (61/200) and header; below `.more-menu` (1050), `.rotate-hint` (1150), dialogs (1160-1171), `.toast` (1200).
- No frame in native fullscreen, pseudo-fullscreen, print or PDF. Print output identical to before.
- The editor sheet loses no more than the frame thickness against the Task 1 baseline.
- Phone behaviour unchanged: page scroll, address-bar hiding, pseudo-fullscreen, dock, tool panels, more menu, back button.
- Home: nothing cut off, overlapping or scrolling, in landscape and in portrait.
- No new image assets. `frame.webp` is no longer referenced. No logic change except the two menu counts (Task 9). `js/pedina-tap.js` unchanged.
- Colours: ink #26274A, navy #2B2D5C, cream text #FFF6DF, paper #FFF8EA, note #FFF3C4. Font `var(--ui-font-title)` (Fredoka), weight 700 unless stated.
- `prefers-reduced-motion: reduce`: no transitions, no swing. Touch targets at least 44px. Text contrast at least 4.5:1.
- Every css/ or js/ edit is followed by `npm run stamp`. Lint is `npm run lint` (never `eslint .`).
- Per task: run only the new tests and `npx jest --findRelatedTests <changed js files>` plus the CSS test files named in the task. Full suite only at the end, serially (`npx jest --maxWorkers=1`), via the `gate-runner` agent, never while the `browser` agent runs.
- Browser checks go through the `browser` agent (dispatched by the controller). Serve the repo root with a tiny Node static server script kept outside the repo (node v22; Python is not available). Never commit the server script.
- Never commit `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`. Commits carry no Co-Authored-By trailer; write the message to a file outside the repo and use `git commit -F <file>`.
- No code comments except JSDoc on public functions. English identifiers.

## Review Focus

1. **Dialogs and toasts opened from the home** ("Continua / Nuovo progetto" dialog, toasts) must still cover the whole viewport, even though `body.mode-menu` (touch) and `body.mode-menu #app-frame` (desktop) become size containers. Browser check in Task 6.
2. **Unitless zero in `calc()`**: when fullscreen or print sets the edge to zero, every `calc(... + var(--frame-edge))` must stay valid. Test in Task 2.
3. **Home rules leaking to other screens**: the fixed body height, `overflow: hidden` and container on the home must not stop the wizard, galleries or editor from scrolling on a phone. Test in Task 6.
4. **The absolute header swallowing taps** on the board (cards, notes) while the logo and `#btn-fullscreen-exit` stay tappable. Test in Task 6.
5. **Notch / safe areas**: in landscape next to a notch the cork still reaches the frame and no card or note sits under the notch. Test in Task 6; small portrait phone (360x640) fit in Task 7.

---

### Task 1: Baseline of the editor sheet area (no code)

**Files:**
- Create: `docs/superpowers/plans/2026-12-21-home-cork-frame-baseline.md`

**Interfaces:**
- Produces: a table (viewport x format → `#card-canvas` rendered width x height in CSS px) that Task 10 compares against.

- [ ] **Step 1: Start the static server** from the repo root on a free port, with a Node script outside the repo.
- [ ] **Step 2: Measure** with the `browser` agent at 1180x740, 844x390, 667x375 and 1366x657: for each, open the home, tap "Crea", open each of the four formats (Biglietto, Striscione, Certificato, Segnalibro), wait for the fit, and read `document.getElementById('card-canvas').getBoundingClientRect()` width and height (2 decimals). Also save one home screenshot per viewport to the agent's temp dir (not the repo).
- [ ] **Step 3: Write the baseline file**: commit sha (`git rev-parse --short HEAD`), date, one table row per viewport x format.
- [ ] **Step 4: Stop the server** (by its process id) and commit.

```powershell
git add docs/superpowers/plans/2026-12-21-home-cork-frame-baseline.md
git commit -F <msg-file>   # docs(smg-28): editor sheet area baseline before the frame
```

### Task 2: Touch frame layer, `--frame-edge` and fixed-UI insets

**Files:**
- Modify: `css/frame.css` (rules outside the media blocks; `:root` and `#app-frame::before` in the `FRAMED` block)
- Modify: `css/mobile.css:36-38, 119-163, 444-447, 471-490`
- Modify: `css/editor.css:125-128, 200-204` (`.more-menu-items` top/right)
- Modify: `css/base.css:582-585` (`.toast` bottom)
- Modify: `css/print.css` (inside `@media print`)
- Create: `tests/touch-frame.test.js`
- Modify: `tests/print-css.test.js`

**Interfaces:**
- Produces: custom property `--frame-edge` (length, readable on `body`); `#app-frame::before` as the touch border. Tasks 3 and 6 rely on `var(--frame-edge)`.

- [ ] **Step 1: Write the failing tests** in `tests/touch-frame.test.js` (reuse `readCss`, and copy `extractMediaBlock` / `ruleBody` / `removeMediaBlocks` from `tests/desktop-frame.test.js`):

```js
test('touch edge is 6px outside the frame query and 0px inside it', () => {
  expect(ruleBody(frameCssOutsideMedia, ':root')).toMatch(/--frame-edge:\s*6px/);
  expect(ruleBody(framedBlock, ':root')).toMatch(/--frame-edge:\s*0px/);
});
test('body is inset by the edge', () => {
  expect(ruleBody(frameCssOutsideMedia, 'body')).toMatch(/padding:\s*var\(--frame-edge\)/);
});
test('the border is a fixed, inert gradient layer at z-index 1000', () => {
  const layer = ruleBody(frameCssOutsideMedia, '#app-frame::before');
  expect(layer).toMatch(/position:\s*fixed/);
  expect(layer).toMatch(/inset:\s*0/);
  expect(layer).toMatch(/pointer-events:\s*none/);
  expect(layer).toMatch(/z-index:\s*1000/);
  expect(layer).toMatch(/border:\s*var\(--frame-edge\) solid transparent/);
  expect(layer).toMatch(/border-image:\s*linear-gradient\(135deg,\s*#ecd0a4 0%,\s*#d8ae78 45%,\s*#e9c999 100%\)\s*1/);
});
test('fullscreen zeroes the edge and hides the border', () => {
  // body.fullscreen-active and body.pseudo-fullscreen: --frame-edge: 0px; their #app-frame::before: display: none
});
test('the desktop frame has no touch border', () => {
  expect(ruleBody(framedBlock, '#app-frame::before')).toMatch(/content:\s*none/);
});
test('every zero edge carries a unit', () => {
  for (const file of ['frame', 'print']) expect(readCss(file)).not.toMatch(/--frame-edge:\s*0\s*[;}!]/);
});
test.each([
  ['mobile', 'body[class*="mode-editor-"] #panel-photo', ['right', 'bottom', 'left']],
  ['mobile', 'body[class*="mode-editor-"] #tape-popup', ['right', 'bottom', 'left']],
  ['mobile', 'body[class*="mode-editor-"] .toast', ['bottom']],
  ['editor', '.more-menu-items', ['top', 'right']],
  ['base', '.toast', ['bottom']],
])('%s %s offsets include the edge', (file, selector, sides) => { /* each side's value contains var(--frame-edge) */ });
```

Add the landscape block of `mobile.css` (`screen and (orientation: landscape) and (max-height: 500px)`) to the same check: `#toolbar [id^="panel-"]` top/right/bottom, `#tape-popup` right/bottom, `.toast` bottom. In `tests/print-css.test.js` add `print zeroes the edge and hides the touch border` (`--frame-edge: 0px`, `#app-frame::before` → `display: none !important`).

- [ ] **Step 2: Run** `npx jest tests/touch-frame.test.js tests/print-css.test.js` → FAIL (no `--frame-edge`).
- [ ] **Step 3: Implement.** `frame.css`: `:root { --frame-edge: 6px }`, `body { padding: var(--frame-edge) }`, the `#app-frame::before` layer (`content: ""` plus the tested properties), the fullscreen rules; inside `FRAMED`: `--frame-edge: 0px` and `#app-frame::before { content: none }`. Fixed UI: add `+ var(--frame-edge)` to each listed offset (`0` becomes `var(--frame-edge)`; `auto` stays `auto`). `print.css`: zero the edge on `:root, body` and hide the layer.
- [ ] **Step 4: Run** the same tests plus `tests/desktop-frame.test.js tests/base-css.test.js tests/mobile-shell.test.js tests/mobile-editor-safe-area.test.js tests/mobile-editor-prevents-min-height-overflow.test.js tests/more-menu-a11y.test.js` → PASS. (`ruleBody` matches the last selector of a list, so the panel list is checked through `#panel-photo`.)
- [ ] **Step 5:** `npm run stamp`, `npm run lint`, commit (`feat(frame): thin gradient frame on touch devices with matching insets (SMG-28)`).

### Task 3: `LayoutMode.frameEdge()` and the sheet fit

**Files:**
- Modify: `js/layout-mode.js` (new function + export)
- Modify: `js/stage.js:138-146` (`desktopAvailableHeight`, unframed branch)
- Test: `tests/layout-mode.test.js`, `tests/stage.test.js`

**Interfaces:**
- Consumes: `--frame-edge` on `body` (Task 2).
- Produces: `LayoutMode.frameEdge(): number` — px value of `--frame-edge` on `document.body`, `0` when missing or unparsable. `isFramed()` keeps its meaning (desktop scroll container).

- [ ] **Step 1: Write the failing tests.**
  - `layout-mode.test.js`: `frameEdge reads --frame-edge from the body` (`document.body.style.setProperty('--frame-edge', '6px')` → `6`); `frameEdge is 0 without the property` (→ `0`).
  - `stage.test.js`, next to the existing unframed fit tests (around line 102): `unframed fit leaves room for the bottom frame edge`. Fit once with `innerHeight: H` and `--frame-edge: 6px` on the body, once with `innerHeight: H - 6` and no property; the sheet transform (and stage height) must be equal.
- [ ] **Step 2: Run** `npx jest tests/layout-mode.test.js tests/stage.test.js` → FAIL.
- [ ] **Step 3: Implement** `frameEdge()` with `parseFloat(getComputedStyle(document.body).getPropertyValue('--frame-edge')) || 0`; in `desktopAvailableHeight()` unframed branch subtract `LayoutMode.frameEdge()` once (the top edge is already in `stageTop` through the body padding). The framed branch is unchanged.
- [ ] **Step 4: Run** the same tests + `npx jest --findRelatedTests js/layout-mode.js js/stage.js` → PASS.
- [ ] **Step 5:** stamp, lint, commit (`feat(stage): the sheet fit leaves room for the touch frame edge (SMG-28)`).

### Task 4: Desktop gradient frame replaces `frame.webp`

**Files:**
- Modify: `css/frame.css` (`FRAMED` and `COMPACT` blocks)
- Modify: `tests/desktop-frame.test.js`
- Delete: `assets/ui/frame.webp` only if `git grep -n frame.webp` finds no reference outside tests and docs

**Interfaces:**
- Produces: `--frame-border: 14px` in `FRAMED`; the `COMPACT` block no longer sets `--frame-border`.

- [ ] **Step 1: Update the tests first.**
  - `frame variables use the spec values`: `--frame-border: 14px`, wall top/side unchanged (24px / 32px).
  - Replace `frame draws the sliced image around cork and scrolls inside` with `frame draws a 14px gradient border around cork and scrolls inside`: `border: var(--frame-border) solid transparent`; background layers end with `linear-gradient(135deg, #ecd0a4 0%, #d8ae78 45%, #e9c999 100%) border-box`; cork (`url("../assets/ui/cork.svg")`) on `padding-box`; `border-radius: 6px`; box-shadow contains `0 10px 30px rgba(40, 20, 0, 0.25)` (match the rgba with optional spaces); scroll rules as today.
  - `compact frame shrinks wall, border and footer` → `compact frame shrinks wall and footer` (no `--frame-border` in the compact block).
  - Delete `frame image keeps the slice proportions`. Add `no stylesheet references frame.webp`.
- [ ] **Step 2: Run** `npx jest tests/desktop-frame.test.js` → FAIL.
- [ ] **Step 3: Implement** in `frame.css`. Keep the existing inset shadow `inset 0 3px 8px rgba(60, 30, 5, 0.3)` after the new outer shadow. Check `css/editor.css:1120-1131` still reads `--frame-border` correctly (it now resolves to 14px).
- [ ] **Step 4: Run** `npx jest tests/desktop-frame.test.js tests/touch-frame.test.js` → PASS.
- [ ] **Step 5:** stamp, lint, commit (`feat(frame): desktop frame is a 14px CSS gradient, frame.webp retired (SMG-28)`).

### Task 5: Shared board styles (`css/board.css`)

**Files:**
- Create: `css/board.css`
- Modify: `index.html:15-16` (link right after `base.css`)
- Create: `tests/board-css.test.js`

**Interfaces:**
- Produces (used by Tasks 6-8 and later by SMG-29):
  - `:root` tokens `--board-ink: #26274A`, `--board-navy: #2B2D5C`, `--board-cream: #FFF6DF`, `--board-paper: #FFF8EA`, `--board-note: #FFF3C4`.
  - `.board` — cork surface: `border-radius: 3px`, `background: radial-gradient(ellipse 75% 70% at 50% 42%, #e9c493 0%, #d9a768 55%, #bf8449 100%)`, `box-shadow: inset 0 8px 22px rgba(70,35,0,.5), inset 0 0 0 2px rgba(120,70,20,.35)`, `position: relative`.
  - `.board-grain` — `position: absolute; inset: 0; width: 100%; height: 100%; mix-blend-mode: multiply; opacity: .6; pointer-events: none`.
  - `.paper` — `background: var(--board-paper)`, `box-shadow: 0 16px 24px -10px rgba(60,30,0,.55), inset 0 -3px 0 rgba(150,110,60,.12)`.
  - `.pin` — `position: absolute; width/height: var(--pin-size, 22px); border-radius: 50%; background: radial-gradient(circle at 35% 30%, var(--pin-highlight) 0 18%, var(--pin-colour) 45%, var(--pin-shadow) 100%); box-shadow: 0 5px 5px rgba(60,30,0,.45)`; modifiers `.pin-red` (#ff9d9d / #e5484d / #b3262c), `.pin-blue` (#b9e3ff / #2f8fe0 / #1a5ca3), `.pin-green` (#d4ffe6 / #2fbf7a / #178351), `.pin-yellow` (#fff0a0 / #f5b82e / #c98300) set the three variables.
  - `.tape` — `position: absolute; top: -12px; left: 50%; width: var(--tape-width, 92px); height: var(--tape-height, 24px); background: rgba(255,226,120,.78); transform: translateX(-50%) rotate(-3deg); box-shadow: 0 2px 3px rgba(60,30,0,.25); pointer-events: none`.

- [ ] **Step 1: Write the failing tests** in `tests/board-css.test.js`: one test per class above asserting the listed values (regexes tolerant to spaces after commas); `pin modifiers set highlight, colour and shadow`; `board.css loads right after base.css with a version stamp` (regex on `index.html`: `base\.css\?v=[0-9a-f]{8}" \/>\s*<link rel="stylesheet" href="css\/board\.css\?v=[0-9a-f]{8}"`); `board.css has no media query` (it stays device-neutral).
- [ ] **Step 2: Run** `npx jest tests/board-css.test.js` → FAIL.
- [ ] **Step 3: Implement** `css/board.css` and the link; run `npm run stamp` and check it wrote the `?v=` on the new link.
- [ ] **Step 4: Run** `npx jest tests/board-css.test.js` + `tests/asset-versions.test.js` → PASS.
- [ ] **Step 5:** lint, commit (`feat(board): shared cork, paper, pin and tape styles (SMG-28)`).

### Task 6: Home board layout (landscape, tablet, desktop) and the logo card

**Files:**
- Modify: `index.html:26-31` (logo pin), `index.html:64-94` (home markup)
- Modify: `css/home.css` (rewrite of the home rules; the portrait block is Task 7, the swing is Task 8)
- Modify: `css/base.css` only if a header rule blocks the overlay
- Modify: `tests/home-screen.test.js:136-228` (update the rules pinning today's clamps, ellipse shadow and framed cqh values; keep tests whose rule still holds)

**Interfaces:**
- Consumes: `.board`, `.board-grain`, `.paper`, `.pin*`, `.tape`, tokens (Task 5); `--frame-edge` (Task 2).
- Produces markup (Tasks 7-9 rely on these hooks):
  - `#screen-menu.board` > `svg.board-grain` (first child) + `.menu-container`.
  - `.menu-banner` > `span.pin.pin-yellow` x2 + `h1.menu-title`.
  - Each `.path-card.pedina` button (ids unchanged) > `span.pin.pin-red|pin-blue|pin-green.card-pin` + `span.pedina-box` > `img` + `span.path-name`; buttons also get class `paper`.
  - Each `.menu-extra-btn` (ids unchanged, `ui-sticker` class replaced by `note`) > `span.tape` + icon + text + count + `svg.note-chevron`.
  - `#header-logo` > `span.pin.pin-red.logo-pin` (hidden outside `body.mode-menu`) + `img`.
- Produces CSS: `--board-t` on `body.mode-menu`; size containers `body.mode-menu` (touch, `height: 100vh; height: 100dvh; overflow: hidden; position: relative; container-type: size`) and `body.mode-menu #app-frame` (inside `FRAMED`: `container-type: size; position: relative`).

Size rule. `--board-t: min(calc((100cqh - 378px) / 350), calc((100cqw - 832px) / 336))`: 0px at the phone board 832x378, 1px at the tablet board 1168x728. Each size below is `clamp(<floor>px, calc(<phone>px + (<tablet> - <phone>) * var(--board-t)), <cap>px)`, with floor = round(0.8 x phone) and cap = round(1.4 x tablet). Use cq-based values only on descendants of the container.

| Element | Phone | Tablet |
|---|---|---|
| Board padding top / sides / bottom (plus `env(safe-area-inset-*)` on each side) | 12 / 16 / 10 | 34 / 40 / 30 |
| Logo card size, left, top | 60, 16, 12 | 96, 34, 30 |
| Banner width x height, text size | 380 x 50, 27 | 580 x 88, 46 |
| Banner V depth (in the `clip-path`) | 17 | 26 |
| Pin: logo and banner / cards | 14 / 16 | 22 / 24 |
| Cards `margin-top` below the banner | 14 | 44 |
| Card width, gap | 190, 30 | 290, 52 |
| Card padding | 22 13 16 | 34 20 24 |
| Card radius | 12 | 16 |
| Pedina box height (img `max-height: 100%`, width auto) | 120 | 236 |
| Label size, padding, margin-top | 22, 4 17 3, 8 | 34, 6 26 4, 12 |
| Card offsets (`margin-top`) Wizard / Colora / Crea | 6 / 0 / 8 | 10 / -6 / 14 |
| Note padding, gap, radius | 9 17 9 9, 10, 8 | 14 26 14 14, 16, 12 |
| Note icon, text | 40, 20 | 60, 28 |
| Count pill height = min-width, number size | 28, 16 | 38, 22 |
| Chevron, tape width x height | 20, 64 x 18 | 28, 92 x 24 |

Fixed values (spec): banner `h1` background navy, text cream, `letter-spacing: .3px`, `clip-path: polygon(0 0, 100% 0, calc(100% - <V>) 50%, 100% 100%, 0 100%, <V> 50%)`; `.menu-banner` `filter: drop-shadow(0 10px 8px rgba(60,30,0,.42))`, `rotate(-1deg)`, pins at `top: -8px`, `left/right: 34px` (phone 22px by the rule). Card: `.paper`, rotations via `--card-tilt` (Task 8 owns the swing; here set `transform: rotate(var(--card-tilt))` and `#path-wizard { --card-tilt: -3deg }`, `#path-colora { 2deg }`, `#path-free { -2deg }`), pin centred at `top: -10px` with `box-shadow: 0 6px 6px rgba(60,30,0,.45)` (red card pin highlight #ffa7a7), pedina `drop-shadow(0 10px 8px rgba(40,30,80,.22))` / `rgba(80,50,0,.22)` / `rgba(20,70,50,.22)`, `.pedina-box { display: flex; align-items: flex-end; justify-content: center }`. Label uppercase, colour ink, `letter-spacing: 1px`, radius 999px, pills #CFE1F7 / #FBE3A0 / #BFEBD6. Notes: `.note` background `var(--board-note)`, shadow `0 14px 18px -8px rgba(60,30,0,.55)`, `rotate(-2deg)`, `line-height: 1`, text ink; `.menu-extras { margin-top: auto }`, notes side by side; icon `drop-shadow(0 4px 3px rgba(60,30,0,.25))`; count pill navy with cream number; chevron `<svg class="note-chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="#26274A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`. Logo card (only `body.mode-menu #header-logo`): paper background, `padding: 8px` (phone 5 by the rule), radius 18px (phone 12), `rotate(-4deg)`, shadow `0 10px 14px -6px rgba(60,30,0,.5)`, red pin at `top: -9px`. Grain SVG: `<filter id="board-grain-noise"><feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .42  0 0 0 0 .24  0 0 0 0 .08  0 0 0 1.3 -.4"/></filter>` + full-size `rect` using it, `aria-hidden="true" focusable="false"`.

Header on the home: `body.mode-menu .app-header` is `position: absolute; top/left/right: var(--frame-edge)`, no background, border, shadow or padding, `pointer-events: none`, `z-index: 2`; its visible children (`#header-logo`, `#btn-fullscreen-exit`) get `pointer-events: auto`. `#btn-fullscreen-exit` stays at the right end with its 44px target. `#screen-menu` on the home: `flex: 1; max-width: none; margin: 0; overflow: hidden`, padding from the table; content above the grain (`position: relative; z-index: 1` on `.menu-container`).

- [ ] **Step 1: Write the failing tests** in `tests/home-screen.test.js`:
  - `home is a cork board with grain` (`#screen-menu` has `board`; first child `svg.board-grain` with the `feTurbulence` attributes above).
  - `banner holds the title and two yellow pins`.
  - `each path card is paper with its pin colour` (wizard red, colora blue, free green; ids, `aria-label`s and pedina `src`s unchanged).
  - `notes carry tape and a chevron, not the sticker style` (`#path-drafts`, `#path-my-tpls`: class `note`, no `ui-sticker`, one `.tape`, one `svg.note-chevron`).
  - `logo pin shows only on the home` (CSS: `.logo-pin` `display: none` outside `body.mode-menu`).
  - `board sizes interpolate between phone and tablet` (CSS: `--board-t` formula verbatim on `body.mode-menu`; `.path-card` width `clamp(152px, calc(190px + 100 * var(--board-t)), 406px)`; pedina box height `clamp(96px, calc(120px + 116 * var(--board-t)), 330px)`; banner text `clamp(22px, calc(27px + 19 * var(--board-t)), 64px)`).
  - Review Focus 3 — `home-only layout rules stay on the home`: every rule in `home.css` that sets `container-type`, `overflow: hidden` or a `100dvh` height has a selector starting with `body.mode-menu`.
  - Review Focus 4 — `home header lets taps through to the board`: `body.mode-menu .app-header` has `pointer-events: none`; `body.mode-menu #header-logo` and `body.mode-menu #btn-fullscreen-exit` have `pointer-events: auto`.
  - Review Focus 5 — `board padding adds the safe areas`: the `#screen-menu` padding on the home uses `env(safe-area-inset-top`, `-right`, `-bottom`, `-left`.
  - Update the old tests at 136-228 to the new values; delete only those whose rule no longer exists (ellipse `::after`, framed cqh `min(...)` values).
- [ ] **Step 2: Run** `npx jest tests/home-screen.test.js` → new tests FAIL.
- [ ] **Step 3: Implement** markup and CSS. Remove the old landscape (`max-height: 500px`), `max-width: 760px` (landscape part) and framed home blocks of `home.css` that the board rules replace; the framed block keeps only the container on `#app-frame`.
- [ ] **Step 4: Run** `npx jest tests/home-screen.test.js tests/board-css.test.js tests/desktop-frame.test.js tests/touch-frame.test.js` + `npx jest --findRelatedTests js/editor.js` (markup is shared) → PASS.
- [ ] **Step 5: Browser check** (controller, `browser` agent) at 1180x740, 844x390, 667x375, 1366x657, 1920x1080: nothing cut off or overlapping, no scroll, pedine sharp; side by side with the reference PNG at 1180x740. Review Focus 1: with a saved project, tap a pedina at 844x390 and at 1366x657 so the "Continua / Nuovo progetto" dialog opens; its backdrop must cover the full viewport (wall and footer included on desktop). If it is confined to the container, move the size container to `#screen-menu` and size the logo with its own viewport-based clamp, then re-check.
- [ ] **Step 6:** stamp, lint, commit (`feat(home): cork board with pinned cards, banner, notes and logo (SMG-28)`).

### Task 7: Portrait phone column

**Files:**
- Modify: `css/home.css` (`@media (max-width: 760px) and (orientation: portrait)` block)
- Test: `tests/home-screen.test.js`

**Interfaces:**
- Consumes: Task 6 markup and classes.

Column rules (portrait only): `.menu-paths` column, cards centred, vertical offsets 0, rotations and pins as in the row. Sizes from the container height so nothing scrolls: card width `min(62cqw, 240px)`, pedina box `clamp(56px, 13cqh, 120px)`, label `clamp(16px, 2.6cqh, 22px)`, card gap `clamp(6px, 1.6cqh, 16px)`, logo `clamp(40px, 6cqh, 60px)`, banner text `clamp(18px, 5.6cqw, 27px)` with width set by its text plus the V ends, beside the logo when it fits, below it otherwise. Notes use the phone values from the Task 6 table, scaled down by `cqh` only if 360x640 needs it. Only the `cqh` coefficients may be tuned at the browser check.

- [ ] **Step 1: Write the failing tests**: `portrait phone stacks the cards in a column` (`flex-direction: column`, no `flex-wrap: wrap`); `portrait sizes follow the screen height` (the three clamps above verbatim); `portrait cards drop the vertical offsets` (`margin-top: 0` on the three ids).
- [ ] **Step 2: Run** `npx jest tests/home-screen.test.js` → FAIL.
- [ ] **Step 3: Implement** the block.
- [ ] **Step 4: Run** the test file → PASS.
- [ ] **Step 5: Browser check** at 390x844 and 360x640 (Review Focus 5): no scroll, nothing cut, logo and banner do not overlap, both notes visible when seeded.
- [ ] **Step 6:** stamp, commit (`feat(home): portrait phone column on the cork board (SMG-28)`).

### Task 8: Card swing from the pin, focus, reduced motion

**Files:**
- Modify: `css/home.css` (pedina hover/swing/focus/reduced-motion rules)
- Test: `tests/home-screen.test.js`

**Interfaces:**
- Consumes: `--card-tilt` per card (Task 6); class `is-swinging` added by `js/pedina-tap.js` (unchanged, 450ms).

- [ ] **Step 1: Write the failing tests**:
  - `the tapped card swings from its pin`: `.pedina` has `transform-origin: 50% 0`; `.pedina.is-swinging` has `animation: card-swing-tap 0.45s ease-in-out`; `@keyframes card-swing-tap` goes `rotate(var(--card-tilt))` → `rotate(calc(var(--card-tilt) - 7deg))` → `+ 5deg` → `- 2deg` → `rotate(var(--card-tilt))`.
  - `hover still lifts the pedina`: inside `@media (hover: hover)`, `.pedina:hover img` keeps `translateY(-8px)` and `pedina-swing` (today's hover).
  - `no ellipse shadow under the pedina` (no `.pedina::after` rule).
  - `keyboard focus outlines the paper`: `.pedina:focus-visible` → `outline: 4px solid #26274A` (or `var(--board-ink)`), `outline-offset: 4px`; same for `.note:focus-visible`.
  - `reduced motion stops swing and transitions`: inside `@media (prefers-reduced-motion: reduce)`, `.pedina.is-swinging` → `animation: none`, `.pedina img` and `.pedina` → `transition: none`.
- [ ] **Step 2: Run** `npx jest tests/home-screen.test.js` → FAIL.
- [ ] **Step 3: Implement**; delete `pedina-swing-tap` and the `.pedina.is-swinging img` rules.
- [ ] **Step 4: Run** the test file + `npx jest --findRelatedTests js/pedina-tap.js` → PASS.
- [ ] **Step 5:** stamp, commit (`feat(home): cards swing from their pin on tap (SMG-28)`).

### Task 9: Bare counts and aria-labels on the notes

**Files:**
- Modify: `js/editor.js:5089-5097` (`_refreshMyTemplatesMenuButton`), `js/editor.js:5602-5609` (`_refreshDraftsMenuButton`)
- Test: `tests/home-screen.test.js`

**Interfaces:**
- Consumes: `window.getDrafts()`, `window.getUserTemplates()` (existing).
- Produces: count text `${n}`; `aria-label` on `#path-drafts` = `Riprendi bozza, 1 bozza salvata` / `Riprendi bozza, N bozze salvate`; on `#path-my-tpls` = `I miei modelli, 1 modello salvato` / `I miei modelli, N modelli salvati`; no `aria-label` when the list is empty (button hidden as today).

- [ ] **Step 1: Write the failing tests** (repro, must fail before the fix): `drafts note shows the bare count and says it`: stub `window.getDrafts` with 1 then 3 items, call `editor._refreshDraftsMenuButton()`, expect `#drafts-count` text `1` / `3` and the two labels; `templates note shows the bare count and says it`: same with `window.getUserTemplates`, 1 and 2; `empty lists hide the notes without a label`.
- [ ] **Step 2: Run** `npx jest tests/home-screen.test.js -t "count"` → FAIL (text is `(1)`).
- [ ] **Step 3: Implement** in both methods (one shared private helper is fine if it removes duplication).
- [ ] **Step 4: Run** `npx jest --findRelatedTests js/editor.js` → PASS.
- [ ] **Step 5:** stamp, lint, commit (`feat(home): notes show a bare count with a spoken label (SMG-28)`).

### Task 10: Final verification

**Files:**
- Modify: `docs/superpowers/plans/2026-12-21-home-cork-frame-baseline.md` (add the "after" column)

- [ ] **Step 1: Editor sheet vs baseline** (`browser` agent, same procedure as Task 1): every `#card-canvas` size is at most the frame thickness smaller than the baseline (touch: up to 12px in each dimension it is constrained by; desktop 1366x657: border 26px → 14px, so equal or larger).
- [ ] **Step 2: Phone behaviour** at 844x390 and 390x844: page scroll on the wizard and galleries, bottom dock, a tool panel, the more menu (above the frame), back navigation, pseudo-fullscreen (no frame, no inset) behave as before.
- [ ] **Step 3: Home screenshots** at 1180x740, 844x390, 667x375, 390x844, 1366x657, 1920x1080; print preview of a card identical to before (no frame, no inset).
- [ ] **Step 4: Gates** via `gate-runner`, never alongside the browser agent: `npm run lint`, `npx jest --maxWorkers=1` (all suites green; expected count 1506 + new tests), and `git status` showing only intended files.
- [ ] **Step 5:** commit the baseline update; then final whole-branch review (subagent-driven flow), push, board evidence.
