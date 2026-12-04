# Desktop Workspace Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On desktop the editor top bar, sheet stage and tool dock share one centred column at most 1280 px wide, and the sheet fit respects the viewport height.

**Architecture:** CSS only for the column (desktop media query in `css/editor.css`). `js/stage.js` desktop `fit()` passes a real available height to `ZoomMath.computeFitScale` instead of `Infinity`.

**Tech Stack:** plain JS (IIFE modules on `window`), CSS, Jest + jsdom, ESLint. No build step.

**Spec:** `docs/superpowers/specs/2026-12-04-desktop-workspace-design.md`

## Global Constraints

- Desktop = existing query `@media screen and (min-width: 761px) and (min-height: 501px)`. Phone layout (portrait and landscape) must not change.
- Table width: `1280px` max, centred.
- Sheet internal sizes (`fixedSheetSizes` in `js/stage.js`) untouched: print, PNG export, drafts unchanged.
- Identifiers and comments in English; no code comments except JSDoc on public functions.
- Never stage owner files: `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`, `theme_art/`. Stage by explicit path only. No Co-Authored-By trailer.
- Tests: run single files with `npx jest tests/<file>` (`--findRelatedTests` finds nothing in this repo). Full suite and lint run via the `gate-runner` agent, not in the main session.

## Review Focus

- Very short desktop window (e.g. 800×520): the sheet shrinks but never below `ZoomMath` minimum scale, and nothing throws. Test in Task 2.
- Page scrolled when the fit runs: the available height uses the stage's document offset, not its scrolled viewport offset. Test in Task 2.
- Window height change on desktop (browser resize, devtools open): sheet refits through the existing `resize` listener. Test in Task 2.
- Print/export neutralize (`SheetStage.neutralize()`) still postpones the refit as today. Covered by existing `tests/stage.test.js`.
- Phone portrait/landscape: column rules sit only inside the desktop query. Test in Task 1.

---

### Task 1: Centred 1280 px column on desktop

**Files:**
- Modify: `css/editor.css` (base `#editor:not([hidden])` rule at ~269-278; desktop media block at ~986-1031)
- Test: `tests/desktop-workspace.test.js` (create)

**Interfaces:**
- Produces: nothing used by Task 2.

- [ ] **Step 1: Write the failing test** in `tests/desktop-workspace.test.js`, using `readCss` from `tests/helpers/read-css` (see `tests/home-screen.test.js` for usage) to read `css/editor.css`. Slice the block starting at `@media screen and (min-width: 761px) and (min-height: 501px)` up to the next `@media`.
  - `test('desktop editor column is at most 1280 px and centred')`: block's `#editor:not([hidden])` rule matches `/max-width:\s*1280px/` and `/margin:\s*0 auto/`.
  - `test('desktop editor top bar shares the centred column')`: block contains a rule for `body[class*="mode-editor-"] .app-header` matching `/max-width:\s*1280px/`, `/margin:\s*0 auto/`, `/box-sizing:\s*border-box/`.
  - `test('column width lives only in the desktop query')`: the whole file outside the desktop block does not match `/max-width:\s*1400px/`, and `1280px` appears only inside the desktop block.
- [ ] **Step 2: Run** `npx jest tests/desktop-workspace.test.js` — expect FAIL.
- [ ] **Step 3: Implement.** Remove `max-width: 1400px` from the base `#editor:not([hidden])` rule (keep `margin: 0 auto`). In the desktop block add `max-width: 1280px;` and `margin: 0 auto;` to `#editor:not([hidden])`, and a new rule `body[class*="mode-editor-"] .app-header { max-width: 1280px; margin: 0 auto; box-sizing: border-box; padding-right: 36px; padding-left: 36px; }` so the bar edges line up with the editor's 36 px side padding. Leave `#toolbar` as is (already centred, fixed).
- [ ] **Step 4: Run** `npx jest tests/desktop-workspace.test.js tests/editor-tools-chrome.test.js tests/final-review-fixes.test.js` — expect PASS.
- [ ] **Step 5: Commit** `git add css/editor.css tests/desktop-workspace.test.js` then `git commit -m "feat(editor): centred 1280 px workspace on desktop (SMG-10)"`.

### Task 2: Desktop fit respects the viewport height

**Files:**
- Modify: `js/stage.js` (constants ~7-8, `fit()` ~136-164, `availableStage()` ~166-170)
- Test: `tests/stage.test.js` (rewrite `desktop fit depends on stage width only` at ~67-76; add tests)

**Interfaces:**
- Consumes: `ZoomMath.computeFitScale(stage, sheet, padding)` (`js/zoom-math.js:11`), floors at the module's minimum scale.
- Produces: private `desktopAvailableHeight(): number` in `js/stage.js` = `Math.max(0, root.innerHeight - documentTop(stageEl) - desktopDockReserve)`, where `documentTop` = `stageEl.getBoundingClientRect().top + (root.scrollY || 0)` and new constant `desktopDockReserve = 128` (matches `#editor` `padding-bottom: 128px` in the desktop query).

- [ ] **Step 1: Write the failing tests** in `tests/stage.test.js` (desktop mounts use `mountStage({ mobile: false, ... })`; stub `stageEl.getBoundingClientRect = () => ({ top, left: 0 })`; set `window.innerHeight`, `window.scrollY`; restore both in `afterEach`):
  - Rewrite `desktop fit depends on stage width only` as `desktop fit uses the width when the viewport is tall`: `innerHeight = 2000`, top 0, width 946; sheet 500×666.67 → `scale(1)`, stage height `666.67 + 96`; sheet 900×225 → `getFitScale()` ≈ `850 / 900`.
  - `desktop fit respects the viewport height`: `innerHeight = 600`, top 100, width 1000, sheet 500×666.67 → available 372; `getFitScale()` ≈ `(372 - 96) / 666.67` (3 decimals); `stageEl.style.height` = `${666.67 * scale + 96}px` (compare numerically, 2 decimals).
  - `desktop fit uses the document offset when the page is scrolled`: as above but top 40 and `scrollY = 60` → same scale as the previous test.
  - `very short desktop window floors the fit scale`: `innerHeight = 520`, top 400 → `getFitScale()` equals `ZoomMath.computeFitScale({ width: 1000, height: 0 }, { width: 500, height: 666.67 }, 48)` and no throw.
  - `desktop window height change refits`: mount with `innerHeight = 2000`, record scale; set `innerHeight = 600`, `window.dispatchEvent(new window.Event('resize'))` → scale decreases.
- [ ] **Step 2: Run** `npx jest tests/stage.test.js` — expect the new/rewritten tests FAIL.
- [ ] **Step 3: Implement.** In `fit()` desktop branch replace `height: Infinity` with `height: desktopAvailableHeight()`. `availableStage()` desktop branch unchanged (still `sheetSize.height * fitScale + 2 * desktopPadding`). Do not change `handleStageResize` (desktop height-only stage changes still do not refit; viewport changes refit via the `resize` listener). Update the `fit()` JSDoc: desktop fit uses stage width and viewport height.
- [ ] **Step 4: Run** `npx jest tests/stage.test.js tests/zoom-math.test.js tests/load-app.test.js` and any `tests/*stage*`/`tests/*zoom*` file — expect PASS. Fix existing desktop tests only where they assumed an unbounded height (jsdom default `innerHeight` 768).
- [ ] **Step 5: Commit** `git add js/stage.js tests/stage.test.js` then `git commit -m "feat(stage): desktop sheet fit respects viewport height (SMG-10)"`.

### Final

- [ ] `gate-runner`: `npx eslint js tests` 0/0 and full `npx jest` green.
- [ ] Push `feat/wood-table-redesign`, then fast-forward main (`git push origin feat/wood-table-redesign:main`) — owner asked for it on 2026-12-04.
