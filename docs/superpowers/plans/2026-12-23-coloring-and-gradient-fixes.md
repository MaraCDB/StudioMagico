# Colouring, sheet panning and "Sfumatura" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Children can colour with the whole sheet in view on a phone, reach every part of a zoomed sheet with a mouse, and swap the two colours of a "Sfumatura".

**Architecture:** Three independent changes, one commit each. The gradient panel exists twice (editor tool in `js/tools.js`, Crea libero in `index.html` + `js/editor.js`) and both get the same button. Mouse panning lives in `js/stage.js`, shared by every section, and intercepts events in the capture phase so that no tool sees them. The colour tool gets a third state, "active with the panel collapsed", used on phone layouts only.

**Tech Stack:** Vanilla JS (UMD scripts), CSS, Jest + jsdom, ESLint. No build step.

**Spec:** board cards SMG-46, SMG-45, SMG-44. Solutions approved by the owner on 2026-12-23. The decisions are copied below.

## Global Constraints

- Branch `feat/wood-table-redesign` only, no worktree. Stage files by name. Never commit `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`.
- No `Co-Authored-By` trailer. No code comments except JSDoc on public functions. English identifiers, Italian UI text.
- Run `npm run stamp` after any edit in `css/` or `js/`, before the commit, and stage `index.html`.
- Per task: `npm run lint`, the new tests, `npx jest --findRelatedTests <changed js files>`, and by name the suites that read CSS or HTML as text (`git grep -l <basename> tests`). The full suite runs only in Task 4.
- Touch targets ≥ 44px (`--ui-touch-target`). Text contrast ≥ 4.5:1. No new motion under `prefers-reduced-motion`.
- Colours come from existing `--ui-*` tokens (`tests/no-legacy-style.test.js`).
- Saved data does not change: `gradient` stays the stored and internal name.
- Print and PDF do not change.
- Never run gates while a browser agent is running.

## Review Focus

1. Drawing with a finger while the hand is on (laptop with touch screen): the finger pans and leaves no stroke. Task 2.
2. Zooming back to fit with the hand on: the hand switches off, otherwise the sheet looks frozen. Task 2.
3. Android Back with the colour bar visible: it stops colouring and does not ask to leave the editor. Task 3.
4. Tapping zoom buttons or the cork while the bar is visible: colouring stays on. Task 3.
5. Rotating the phone, or passing to the desktop layout, with the bar visible: the tool is never left on without a visible control. Task 3.

---

### Task 1: "Sfumatura" and the swap button (SMG-46)

**Files:**
- Modify: `js/tools.js:1711` (tab text), `:1722-1732` (row markup), `_bindPanelEvents` of the background tool
- Modify: `index.html:202` (tab text), `:219-228` (row markup)
- Modify: `js/editor.js:4651-4675` (Crea libero handlers)
- Modify: `css/editor.css:975-989`
- Test: create `tests/gradient-swap.test.js`

**Interfaces:**
- Produces: `button.bg-gradient-swap` in both places, between the two `.bg-gradient-color` labels, `type="button"`, `aria-label="Inverti i colori"`, `title="Inverti i colori"`, icon `arrows-counter-clockwise` (already in `js/ui-icons.js`).

- [ ] **Step 1: Write the failing tests** with `loadApp` from `tests/helpers/load-app.js`
  - `the tab is called Sfumatura in the editor and in Crea libero`: the text of both `[data-bg-mode="gradient"].bg-mode-tab` is `Sfumatura`; neither `index.html` nor `js/tools.js` contains `>Gradiente<`.
  - `swap exchanges the colours in the editor`: set `.bg-grad-1` to `#3300dd` and `.bg-grad-2` to `#33e0d0` by `input` + `change`, click the swap button; inputs read `#33e0d0` and `#3300dd`, and the sheet background has the colours in the new order with the same direction.
  - `one undo restores the colours`: after the swap, one undo restores the background from before it.
  - `two swaps give the starting background`.
  - `swap works in Crea libero`: same input values, click; inputs, `#bg-grad-preview` and the `bg` passed to `editor.initFree` on start use the swapped order.
- [ ] **Step 2: Run** `npx jest tests/gradient-swap.test.js`. Expected: FAIL, no swap button, text `Gradiente`.
- [ ] **Step 3: Implement**
  - Editor handler: exchange `_gradColor1` and `_gradColor2`, set `_mode = 'gradient'`, then `_applyBackground(true)` and `_syncPanel()`, as the direction buttons do.
  - Crea libero handler: exchange `localState.gradColor1` and `localState.gradColor2`, write both input values, call `recomputeBg()`.
  - CSS: `.bg-gradient-row` becomes `flex-wrap: nowrap`, `.bg-gradient-color` gets `min-width: 0`. The button is 44x44px, `flex: 0 0 auto`, `align-self: flex-end`, with the look of `.bg-dir-btn`.
- [ ] **Step 4: Run** the per-task checks from Global Constraints, including `gallery-screens` and `board-css`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(background): rename Gradiente to Sfumatura and add a colour swap button (SMG-46)`

---

### Task 2: Move the zoomed sheet with the mouse (SMG-45)

**Files:**
- Modify: `js/stage.js` (`applyView`, `handlePointerDown`, `handlePointerMove`, `handlePointerEnd`, `handleWheel`, `handleControlClick`, `bindStageListeners`)
- Modify: `index.html:262-269` (hand button, before `data-zoom-action="out"`)
- Modify: `js/ui-icons.js` (add `hand`, Phosphor duotone `hand-duotone.svg`, same source and format as the other icons)
- Modify: `css/canvas.css`
- Test: `tests/stage.test.js`

**Interfaces:**
- Produces: `button.zoom-button.pan-button[data-zoom-action="pan"]`, `aria-pressed="false"`, `aria-label` and `title` `Sposta il foglio`. Class `pan-mode` on `#canvas-wrapper` while the hand is on, `is-panning` during a drag. No new public function on `SheetStage`.

**Behaviour**
- Wheel without Ctrl on a zoomed sheet: `preventDefault`, move by `-deltaY` vertically and `-deltaX` horizontally. With Shift and `deltaX === 0`, `deltaY` moves horizontally. `deltaMode === 1` uses `wheelLineHeight`. At fit: unchanged, no `preventDefault`.
- Every movement goes through `ZoomMath.clampPan(view, availableStage(), sheetSize)`.
- Hand on: any primary pointer with button 0 that starts outside `.zoom-controls` pans. A second touch ends the pan and starts the existing pinch.
- Hand on: `pointerdown`, `mousedown`, `click` and `dblclick` outside `.zoom-controls` are stopped in the capture phase on the stage, with `preventDefault`. The active tool and colour do not change.
- `applyView` at fit switches the hand off. So does `mount`.
- CSS: `.pan-button` is `display: none`; it shows only inside `@media (pointer: fine)` under `#canvas-wrapper.is-zoomed`. Cursor `grab` on `#canvas-wrapper.pan-mode #card-canvas` and its descendants, `grabbing` with `is-panning`. Pressed look = the active look of `.tool-btn`.

- [ ] **Step 1: Write the failing tests** in `tests/stage.test.js`
  - `plain wheel pans a zoomed sheet`: after two `zoomIn()`, `deltaY: 50` lowers `view.y` by 50 and is `defaultPrevented`; scale unchanged.
  - `shift wheel pans sideways`: `shiftKey`, `deltaY: 50` lowers `view.x` by 50, `view.y` unchanged.
  - `wheel pan stops at the sheet edges`: `deltaY: 100000` gives the `ZoomMath.clampPan` limit.
  - `plain wheel at fit is left to the page`: `defaultPrevented` is `false` and the view is unchanged.
  - `the hand drags the sheet and hides the gesture from the tools`: hand on, mouse pointerdown, move by (-30, -20), up; the view moves by (-30, -20) and a `pointerdown` and a `click` listener on `#card-canvas` are never called.
  - `hand off gives the pointer back to the tools`: the same listeners are called.
  - `a finger pans while the hand is on`: `pointerType: 'touch'`, same assertions. A second finger then changes the scale.
  - `back at fit the hand switches off`: `resetToFit()` gives `aria-pressed="false"` and no `pan-mode` class.
  - `the zoom buttons work while the hand is on`.
- [ ] **Step 2: Run** `npx jest tests/stage.test.js`. Expected: the new tests FAIL, the old ones pass.
- [ ] **Step 3: Implement** as described in Behaviour.
- [ ] **Step 4: Run** the per-task checks, including `desktop-workspace`, `selection-layer`, `brush-pointer` and `editor-pointer`. Expected: PASS.
- [ ] **Step 5: Commit** `fix(stage): move the zoomed sheet with the hand button and the wheel (SMG-45)`

---

### Task 3: Colour stays on with the menu closed (SMG-44)

**Files:**
- Modify: `js/tools.js:955-1090` and `_syncPanelSelection` (colour tool)
- Modify: `js/mobile-shell.js:11` (`openSheetSelector` gains `#color-bar`), `:351` (layout change)
- Modify: `js/editor.js:3936-3940` (Back)
- Modify: `css/mobile.css` (portrait and landscape bar), `css/print.css:11`
- Test: create `tests/color-bar.test.js`; update `tests/panel-close-rule.test.js` only where the phone rule changes on purpose

**Interfaces:**
- Produces on `window.tools.color`: `collapsed: boolean`; `collapse(): void` (panel hidden, bar shown, `active` stays `true`); `expand(): void` (panel shown, bar hidden). `_setActive(false)` hides both and sets `collapsed = false`.
- Produces: `#color-bar`, child of `#toolbar`, `hidden` unless collapsed. It holds `.color-bar-swatch` (background = `APP_STATE.currentColor`, `aria-label="Cambia colore"`), two `.color-bar-tool` buttons with `data-tab="brush"` and `data-tab="bucket"` (icons `paint-brush` and `paint-bucket`, `aria-label` `Pennello` and `Secchiello`, `aria-pressed`), and `.color-bar-done` with the text `Fine`.

**Behaviour (only when `LayoutMode.isMobile()`)**
- The X, a tap outside the sheet and the Colore button collapse an open panel.
- With the bar visible: the swatch and the Colore button expand; the tool buttons call `_showTab`; `Fine` calls `_setActive(false)`; any other tool closes it through `closeAllExcept`; taps elsewhere do nothing.
- Back: an open panel collapses first, then Back with the bar visible calls `_setActive(false)`, then the existing leave flow.
- A layout change to `desktop` with the bar visible calls `expand()`.
- Desktop: the X and a click outside switch the tool off, as today.
- `syncSheetInset` counts the bar, so the sheet fits beside it and is never covered.
- Portrait: fixed row above the dock, same `left`, `right` and `bottom` as `#tape-popup` in `css/mobile.css`. Landscape: vertical column left of the dock, same `right` offset as the panels. All buttons ≥ 44x44px.

- [ ] **Step 1: Write the failing tests** in `tests/color-bar.test.js`, for 390x844 and 844x390
  - `closing the menu keeps the brush on`: after the X, the panel is hidden, the bar visible, `active` is `true`, `#brush-canvas` has `brush-tab-active`, and a pointer stroke adds one stroke.
  - `closing the menu keeps the bucket on`: a click on a `.colorable` still fills it with `currentColor`.
  - `the bar shows the current colour and tool`, also after a colour change made in the reopened panel.
  - `the swatch reopens the menu`, `Fine stops colouring`, `another tool stops colouring and hides the bar`.
  - `zoom buttons and cork taps keep colouring on`.
  - `Back collapses, then stops, then leaves`: three calls, one state change each.
  - `the desktop layout never shows the bar`: at 1280x800 the X gives `active === false`; a change from phone to desktop with the bar visible opens the panel.
  - `the stage inset follows the bar`: with a stubbed `offsetHeight` of 60, `SheetStage.getInsets()` reports 60 at the bottom in portrait, and 0 after `Fine`.
- [ ] **Step 2: Run** `npx jest tests/color-bar.test.js`. Expected: FAIL, `#color-bar` missing.
- [ ] **Step 3: Implement** as described in Behaviour.
- [ ] **Step 4: Run** the per-task checks, including `mobile-shell`, `panel-close-rule`, `color-default-tab`, `brush-pointer`, `back-navigation-editor` and `print-css`. Expected: PASS.
- [ ] **Step 5: Commit** `fix(color): keep colouring with the menu closed on phones (SMG-44)`

---

### Task 4: Verification and publishing

- [ ] **Step 1: Browser, defects on the old build** (`c185dcd`, exported to a new folder in `$TEMP`): SMG-44 at 390x844; SMG-45 in Colora, Crea libero and a template editor at 1366x657. Record what happens.
- [ ] **Step 2: Browser, new build.** Every Definition of Done line of the three cards, at 360x640, 390x844, 844x390, 667x375 (touch), 1366x657 and 1920x1080 (mouse). Real strokes and fills, not only classes. Open a draft with a gradient saved by the old build. Compare the print layout with the old build.
- [ ] **Step 3: Final review** of the whole range by a fresh reviewer, then one fix wave if needed.
- [ ] **Step 4: Full gates** through `gate-runner`: `npm run lint` and `npx jest --maxWorkers=1`. Expected: exit 0 for both, at least 1607 tests.
- [ ] **Step 5: Publish.** Push the branch, fast-forward `main` to the same commit, push `main`, compare the two remote hashes.
- [ ] **Step 6: Board and memory.** Tick the cards only with evidence, move them to in-review, add the owner's phone and desktop test list as a comment, update `MEMORY.md` and Archivist.
