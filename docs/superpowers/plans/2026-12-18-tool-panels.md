# Tool panels: right column on desktop, close button everywhere (SMG-32) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On desktop every tool panel opens as a right column and the sheet shrinks to its left; every panel shows the close X on every layout; opening any tool closes every other panel, Forme included.

**Architecture:** Reuse the phone-landscape side column. `MobileShell.syncSheetInset` also measures the open panel width on desktop and hands it to `SheetStage.setRightInset`, which the desktop fit now subtracts. CSS turns the desktop panels into a fixed right column, shows `.sheet-close`, and moves the zoom controls left of the column. `tools.closeAllExcept` loses its mobile-only guard for Forme.

**Tech Stack:** Vanilla JS (browser globals), plain CSS, Jest + jsdom, ESLint.

**Spec:** `docs/superpowers/specs/2026-12-18-tool-panels-design.md`

## Global Constraints

- Desktop layout = `@media screen and (min-width: 761px) and (min-height: 501px)`; framed desktop = `(min-width: 1200px) and (min-height: 501px) and (hover: hover) and (pointer: fine)`.
- Phone portrait (390x844) and phone landscape (844x390) must not change.
- Colore, Testo, Nastro stay open on a sheet tap; Sticker, Sfondo, Forme, Foto close on a sheet tap. Do not change this.
- `css/editor.css` may use only `--ui-*` and `--frame-*` custom properties and no gradients (guard in `tests/editor-tools-chrome.test.js`).
- No code comments except JSDoc on public functions. English identifiers.
- Never stage `js/theme-kits-ready.js` or the other untracked owner files (`assets/themes/{animals,birthday,christmas}/`, `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`, `theme_art/`). Always `git add` explicit paths.
- Before running tests or lint: `git checkout -- js/theme-kits-ready.js`; afterwards copy `.superpowers/tmp/theme-kits-ready.local.js` back over `js/theme-kits-ready.js`.
- After any edit in `css/` or `js/`, run `npm run stamp` and commit the stamped files with the task.
- Subtask test runs: `npx jest --findRelatedTests <changed source files>` plus the task's test files. Full suite only in the final review.
- Commit with `git commit -F <message file>`; never a Co-Authored-By trailer.

## Review Focus

1. Window resized between desktop and phone landscape with a panel open: the inset and `--sheet-inset-right` follow the new mode (Task 3 browser check, step 6).
2. Tape popup (`#tape-popup`) open on desktop: it floats and must not shrink the sheet (Task 1 test `desktop ignores the tape popup`).
3. User zoomed in on desktop, then opens a panel: zoom stays, pan stays inside the narrower stage (Task 1 test `desktop zoom survives a right inset`).
4. Small touch laptop 960x540 (not framed): column fits between header and toolbar, its content scrolls inside it, sheet not covered (Task 3 browser check).
5. Framed desktop 1440x900: column sits inside the wooden frame, not over the frame border or footer (Task 3 browser check).

---

### Task 1: Desktop right inset in stage and mobile shell

**Files:**
- Modify: `js/stage.js:154-188` (`fit`, `availableStage`), JSDoc of `setRightInset` (~273-276)
- Modify: `js/mobile-shell.js:180-204` (`syncSheetInset`), JSDoc of `decorateSheet` (~206-209)
- Test: `tests/stage.test.js`, `tests/mobile-shell.test.js`

**Interfaces:**
- Consumes: nothing new.
- Produces: on desktop, `--sheet-inset-right` on `#canvas-wrapper` = open panel `offsetWidth + 16` px (removed when no panel is open); `SheetStage.setRightInset(px)` honoured on desktop. Task 3 CSS reads `--sheet-inset-right`.

- [ ] **Step 1: Write the failing stage tests** in `tests/stage.test.js`, inside `describe('desktop viewport height')`, using `setViewport({ innerHeight: 2000 })` before `mountDesktopStage({ top: 0, width: 500 })` (sheet 500x666.67, desktop padding 48):

```js
test('desktop right inset narrows the fit width and keeps the sheet left of the panel', () => {
  setViewport({ innerHeight: 2000 });
  mountDesktopStage({ top: 0, width: 500 });
  expect(SheetStage.getFitScale()).toBeCloseTo((500 - 96) / 500, 3);
  SheetStage.setRightInset(200);
  expect(SheetStage.getFitScale()).toBeCloseTo((300 - 96) / 500, 3);
  const view = SheetStage.getView();
  expect(view.x + 500 * view.scale / 2).toBeCloseTo(300 / 2, 3);
  SheetStage.setRightInset(0);
  expect(SheetStage.getFitScale()).toBeCloseTo((500 - 96) / 500, 3);
});

test('desktop zoom survives a right inset', () => {
  setViewport({ innerHeight: 2000 });
  mountDesktopStage({ top: 0, width: 500 });
  for (let step = 0; step < 3; step += 1) SheetStage.zoomIn();
  const zoomedScale = SheetStage.getView().scale;
  SheetStage.setRightInset(200);
  expect(SheetStage.getView().scale).toBe(zoomedScale);
  expect(SheetStage.getFitScale()).toBeCloseTo((300 - 96) / 500, 3);
});
```

- [ ] **Step 2: Write the failing mobile-shell tests** in `tests/mobile-shell.test.js` `describe('tool sheets')`. Replace `desktop sheets never inset the stage from the right` with:

```js
test('desktop panel insets the stage from the right by its width plus 16px and clears it on close', () => {
  const { window, document } = openEditor('biglietto', { width: 1280, height: 800 });
  const rightSpy = jest.spyOn(window.SheetStage, 'setRightInset');
  const bottomSpy = jest.spyOn(window.SheetStage, 'setBottomInset');
  const wrapper = document.getElementById('canvas-wrapper');
  const panel = document.getElementById('panel-sticker');
  Object.defineProperty(panel, 'offsetWidth', { configurable: true, value: 360 });
  document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
  expect(rightSpy).toHaveBeenLastCalledWith(376);
  expect(bottomSpy).toHaveBeenLastCalledWith(0);
  expect(wrapper.style.getPropertyValue('--sheet-inset-right')).toBe('376px');
  document.querySelector('#toolbar .tool-btn[data-tool="sticker"]').click();
  expect(rightSpy).toHaveBeenLastCalledWith(0);
  expect(wrapper.style.getPropertyValue('--sheet-inset-right')).toBe('');
});

test('desktop ignores the tape popup', () => {
  const { window, document } = openEditor('biglietto', { width: 1280, height: 800 });
  const rightSpy = jest.spyOn(window.SheetStage, 'setRightInset');
  const popup = document.createElement('div');
  popup.id = 'tape-popup';
  document.body.appendChild(popup);
  Object.defineProperty(popup, 'offsetWidth', { configurable: true, value: 300 });
  window.MobileShell.syncSheetInset();
  expect(rightSpy).toHaveBeenLastCalledWith(0);
});
```

`#tape-popup` is created lazily by `tools.js:843`, so the test appends a stub.

- [ ] **Step 3: Run the tests and see them fail**

Run: `npx jest tests/stage.test.js tests/mobile-shell.test.js`
Expected: the four new tests FAIL (desktop fit ignores the inset; desktop inset is 0).

- [ ] **Step 4: Implement the stage change in `js/stage.js`**

- `fit()`: `stageWidth = Math.max(0, stageEl.clientWidth - rightInset)` on both layouts. On desktop, the final `observedSize` keeps the raw `stageEl.clientWidth` (not `stageWidth`), otherwise `handleStageResize` sees a fake width change on every resize callback.
- `availableStage()`: subtract `rightInset` from the width on desktop too.
- Update the `setRightInset` JSDoc: the inset is the panel column on the right in phone landscape and on desktop.

- [ ] **Step 5: Implement `syncSheetInset()` in `js/mobile-shell.js`**

- Add `const desktopSheetSelector = '#toolbar > [id^="panel-"]';` next to `openSheetSelector` (desktop measures only the tool panels; `#tape-popup` floats).
- Mode `mobile`: bottom inset = max visible `offsetHeight` over `openSheetSelector`, right inset 0 (unchanged).
- Mode `mobile-landscape`: right inset = max visible `offsetWidth` over `openSheetSelector` (unchanged).
- Mode `desktop`: right inset = max visible `offsetWidth` over `desktopSheetSelector`, plus `16` when greater than 0; bottom inset 0.
- `--sheet-inset-right` is set to `${rightInset}px` whenever the right inset is greater than 0, removed otherwise.
- Update the JSDoc of `syncSheetInset` and `decorateSheet` (handle and close button are no longer phone-only: the X shows on every layout).

- [ ] **Step 6: Run the tests and see them pass**

Run: `npx jest --findRelatedTests js/stage.js js/mobile-shell.js`
Expected: PASS, including the existing landscape and portrait inset tests.

- [ ] **Step 7: Lint, stamp, commit**

Run: `npx eslint js/stage.js js/mobile-shell.js tests/stage.test.js tests/mobile-shell.test.js` (expected: no errors), then `npm run stamp`.

```bash
git add js/stage.js js/mobile-shell.js tests/stage.test.js tests/mobile-shell.test.js <stamped files>
git commit -F <msg>   # feat(stage): desktop tool panels inset the sheet from the right
```

---

### Task 2: Every tool closes Forme, close rule on phone and desktop

**Files:**
- Modify: `js/tools.js:18-59` (`closeAllExcept`)
- Test: `tests/panel-close-rule.test.js`

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces: `window.tools.closeAllExcept(except)` closes the shape panel on every layout.

- [ ] **Step 1: Restructure the test file**

`openEditor(size)` takes the viewport; wrap the existing `describe` in `describe.each([['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]])('panel close rule (%s)', (_name, size) => { ... })`. Every existing test runs on both layouts.

- [ ] **Step 2: Add the missing cases**

- Add `['photo', 'photo']` to `closes` (sheet tap closes Foto).
- Add `'photo'` to the `%s panel closes with the close button` list and to the `%s panel closes with a second tap on its tool button` list.
- New test:

```js
test.each(['sticker', 'text', 'tape', 'color', 'background', 'photo'])(
  'opening %s closes the shape panel',
  (tool) => {
    const { document } = app;
    toolButton(document, 'shape').click();
    expect(panelOf(document, 'shape').hidden).toBe(false);
    toolButton(document, tool).click();
    expect(panelOf(document, 'shape').hidden).toBe(true);
    expect(panelOf(document, tool).hidden).toBe(false);
  }
);
```

- [ ] **Step 3: Run the tests and see them fail**

Run: `npx jest tests/panel-close-rule.test.js`
Expected: `opening %s closes the shape panel` FAILS on desktop only. If any photo case fails, stop and report it: the spec says those already work, so a failure is a finding, not something to change silently.

- [ ] **Step 4: Implement in `js/tools.js`**

In `closeAllExcept`, drop `window.LayoutMode.isMobile()` from the shape branch and add the `typeof t.shape._setOpen === 'function'` check like the other branches. Rewrite the Italian JSDoc of `closeAllExcept` in English (list all seven tool names).

- [ ] **Step 5: Run the tests and see them pass**

Run: `npx jest --findRelatedTests js/tools.js` plus `npx jest tests/panel-close-rule.test.js`
Expected: PASS.

- [ ] **Step 6: Lint, stamp, commit**

```bash
npx eslint js/tools.js tests/panel-close-rule.test.js
npm run stamp
git add js/tools.js tests/panel-close-rule.test.js <stamped files>
git commit -F <msg>   # fix(tools): opening any tool closes Forme on every layout
```

---

### Task 3: Desktop right column, close X, zoom controls

**Files:**
- Modify: `css/editor.css:1063-1109` (desktop and framed panel rules), add `@keyframes panelSlide` next to `@keyframes panelRise` (~352)
- Modify: `css/canvas.css:21-29` (`.zoom-controls`)
- Modify: `css/mobile.css:458-460` (delete the landscape zoom-controls rule)
- Modify: `js/editor.js:4288-4330` (delete `_setupToolPanelPositioning`) and `:5341` (delete its call)
- Test: `tests/editor-tools-chrome.test.js:124-132`

**Interfaces:**
- Consumes: `--sheet-inset-right` on `#canvas-wrapper` from Task 1.
- Produces: final desktop layout.

- [ ] **Step 1: Write the failing CSS guards** in `tests/editor-tools-chrome.test.js`. Replace `desktop panels open above the tray only on desktop` with:

```js
test('desktop panels open as a right column with a close button, only on desktop', () => {
  const desktopStart = editorCss.indexOf('@media screen and (min-width: 761px) and (min-height: 501px)');
  expect(desktopStart).toBeGreaterThan(-1);
  const outside = editorCss.slice(0, desktopStart);
  expect(outside).not.toMatch(/#panel-sticker[^{]*\{[^}]*position:\s*(absolute|fixed)/);
  const desktop = editorCss.slice(desktopStart);
  expect(desktop).not.toMatch(/bottom:\s*calc\(100% \+ 16px\)/);
  expect(desktop).toMatch(/#panel-photo\s*\{[^}]*position:\s*fixed[^}]*right:/);
  expect(desktop).toMatch(/#toolbar > \[id\^="panel-"\] \.sheet-close\s*\{[^}]*display:\s*block/);
  expect(ruleBody(desktop.replace(/^[^{]*\{/, ''), '#toolbar')).toMatch(/position:\s*fixed/);
});

test('zoom controls move left of any open side panel on every layout', () => {
  expect(ruleBody(canvasCss, '.zoom-controls')).toMatch(/right:\s*calc\(12px \+ var\(--sheet-inset-right, 0px\)\)/);
  expect(readCss('mobile')).not.toMatch(/\.zoom-controls/);
});
```

- [ ] **Step 2: Run and see them fail**

Run: `npx jest tests/editor-tools-chrome.test.js`
Expected: the two new tests FAIL.

- [ ] **Step 3: CSS**

- Desktop query, the seven `#panel-*` rule: `position: fixed; top: 88px; right: 16px; bottom: 128px; left: auto; box-sizing: border-box; width: 360px; max-height: none; margin: 0; overflow-y: auto; overscroll-behavior: contain; animation-name: panelSlide;` (drop `max-width`). Keep `#panel-tape { width: 280px; }`. Starting offsets: header is about 72px tall, toolbar reserve is 128px (`desktopDockReserve`); adjust in the browser check if the column touches the header or the toolbar.
- Desktop query, new rule `#toolbar > [id^="panel-"] .sheet-close`: `display: block; position: sticky; top: -16px; z-index: 3; width: 36px; height: 36px; margin: -8px -8px 0 auto; padding: 0; border: 0; background: transparent; color: var(--ui-ink); cursor: pointer;`. `#tape-popup` stays without X on desktop.
- Framed query (`min-width: 1200px ... pointer: fine`): replace the `max-height` rule at 1101-1109 with the same seven selectors and `top: calc(var(--frame-wall-top) + var(--frame-border) + var(--frame-menu-top)); right: calc(var(--frame-wall-side) + var(--frame-border) + 16px); bottom: calc(var(--frame-footer-height) + var(--frame-border) + 128px);`.
- `@keyframes panelSlide` at top level of `editor.css`: from `opacity: 0; transform: translateX(24px)` to `opacity: 1; transform: translateX(0)`. The existing reduced-motion rule already disables it.
- `css/canvas.css` `.zoom-controls`: `right: calc(12px + var(--sheet-inset-right, 0px));`. Delete `css/mobile.css:458-460`.

- [ ] **Step 4: Remove the inline positioning**

Delete `_setupToolPanelPositioning` from `js/editor.js` and its call at ~5341 (it writes `panel.style.top` on desktop and would override the column `top`).
Run: `grep -rn "_setupToolPanelPositioning\|_toolPanelPositioningWired" js tests` → no output.

- [ ] **Step 5: Run tests and lint**

Run: `npx jest --findRelatedTests js/editor.js` plus `npx jest tests/editor-tools-chrome.test.js tests/mobile-shell.test.js tests/panel-close-rule.test.js`, then `npx eslint js/editor.js tests/editor-tools-chrome.test.js`.
Expected: PASS, no lint errors.

- [ ] **Step 6: Browser check** (agent `browser`, static server on the repo root, editor open on a biglietto)

- 1280x800, 1440x900 (framed, fine pointer), 960x540 (touch): open Sfondo, Colore, Forme in turn. Each opens as a right column below the header and above the toolbar; at fit zoom the sheet is fully left of the column; zoom controls sit left of the column; the X closes the panel and the sheet grows back; opening Sticker with Forme open closes Forme; at 960x540 the panel content scrolls inside the column.
- With Sfondo open at 1280x800, resize to 844x390: landscape column, inset follows; resize back: desktop column.
- 390x844 and 844x390: same layout as before (bottom sheet / landscape column, X visible as before).
- Screenshots of Sfondo, Colore and Forme open on each size, saved under `.superpowers/tmp/smg32/`.
Expected: all points true. A failing point means fix CSS offsets and repeat.

- [ ] **Step 7: Stamp, commit**

```bash
npm run stamp
git add css/editor.css css/canvas.css css/mobile.css js/editor.js tests/editor-tools-chrome.test.js <stamped files>
git commit -F <msg>   # feat(editor): desktop tool panels open as a right column with a close button
```
