# Navigation and dialog fixes (SMG-4) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Back closes a pending confirm on every screen, the editor exits without asking when nothing changed, confirms and modals sit above the rotate hint, leaving the editor leaves fullscreen, and the rotate hint is `aria-modal`.

**Architecture:** `BackNavigation.handleBack` closes `#confirm-dialog` / `#confirm-overlay` before choosing a screen (the same code leaves `_handleEditorBack`). `editor.init` always resets the undo/redo stacks, so an empty `undoStack` means "no changes" and `_handleEditorBack` calls `exitEditor()` directly. `MobileShell` keeps the fullscreen controller in module scope and exposes `exitFullscreen()`; `editor._setBodyMode` (used only for non-editor screens) calls it. CSS z-index of confirms and modals moves above `.rotate-hint` (1150) and below `.toast` (1200).

**Tech Stack:** vanilla JS (window globals), jest + jsdom (`tests/helpers/load-app`, `tests/helpers/read-css`).

**Spec:** board task SMG-4 (`task_get SMG-4`), description + DoD refined 2026-12-06. No separate spec file.

## Global Constraints

- Work stays on branch `feat/wood-table-redesign`.
- After any edit in `css/` or `js/`: run `npm run stamp`, else `tests/asset-versions.test.js` fails. Stage `index.html` with it.
- Code, names and tests in English; no code comments except JSDoc on public functions.
- Never stage: `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`, `theme_art/`. `git add` only with explicit paths.
- Out of scope (SMG-7): `beforeunload` warning, Escape/focus handling in `_showChoiceDialog`.
- Commit messages: Conventional Commits ending with `(SMG-4)`; no Co-Authored-By trailer.
- Per task run only related tests: `npx jest --findRelatedTests <changed js files>` + the test files touched + `npx jest tests/asset-versions.test.js`. Full suite and ESLint only at the end.
- Known flake: "frame image keeps the slice proportions" (`tests/desktop-frame.test.js`) may time out at 5000 ms; re-run it.

## Review Focus

- A user action that mutates the sheet without calling `saveSnapshot()` first would now exit with no warning and lose work. Task 2 Step 5 audits mutating paths in `js/editor.js` and `js/tools.js`; any gap found is reported to the controller, not fixed silently.
- Reopening the editor after a session with changes (wizard path reuses `APP_STATE`): back must exit at once. Test in Task 2.
- Back pressed while a confirm is open *and* the more-menu is open: the confirm closes first, the menu stays. Test in Task 1.
- Leaving the editor in native fullscreen (Android): `document.exitFullscreen` is called, not only the pseudo classes removed. Test in Task 4.
- Desktop: `_setBodyMode` with no active fullscreen must not throw and must not call `exit` (no orientation unlock spam). Test in Task 4.

---

### Task 1: Back closes a pending confirm on every screen

**Files:**
- Modify: `js/back-navigation.js` — `handleBack` (lines 39-54)
- Modify: `js/editor.js` — `_handleEditorBack` (lines 3252-3257, remove the confirm block)
- Test: `tests/back-navigation.test.js`

**Interfaces:**
- Consumes: `editor._showConfirmDialog(message, yesLabel, noLabel, onYes)`, `MobileShell.openMoreMenu()`, `MobileShell.isMoreMenuOpen()`, existing helpers `showScreen`, `pressBack`.
- Produces: `handleBack()` returns `'handled'` when it closed a confirm.

- [ ] **Step 1: Write the failing tests** in `tests/back-navigation.test.js`:
  - `test.each(['my-tpls', 'drafts'])('back on %s with a confirm open closes it and stays', ...)`: `showScreen(window, screen)`; `window.editor._showConfirmDialog('Eliminare?', 'Sì', 'No', jest.fn())`; `pressBack(window)`; expect `#confirm-dialog` and `#confirm-overlay` null, `BackNavigation.currentScreen()` toBe `screen`, the screen element not hidden, `onYes` not called. A second `pressBack` returns to `'menu'`.
  - `'back with confirm and more menu open closes only the confirm'`: open editor in mobile viewport (reuse the `openEditor` pattern from `tests/back-navigation-editor.test.js`), `MobileShell.openMoreMenu()`, show a confirm, `pressBack` → confirm gone, `MobileShell.isMoreMenuOpen()` true.
- [ ] **Step 2: Run** `npx jest tests/back-navigation.test.js` — expected FAIL (confirm still present / screen is `menu`).
- [ ] **Step 3: Implement.** First statement of `handleBack`: if `#confirm-dialog` exists, remove every `#confirm-dialog, #confirm-overlay` and return `'handled'`. Delete the same block from `_handleEditorBack`; update its JSDoc ("closes the topmost open layer (zone panel, save modals, tool sheet) or asks to leave").
- [ ] **Step 4: Run** `npx jest tests/back-navigation.test.js tests/back-navigation-editor.test.js` — expected PASS (the existing editor test for closing a confirm still passes through `handleBack`).
- [ ] **Step 5:** `npm run stamp`, then `npx jest tests/asset-versions.test.js` — PASS.
- [ ] **Step 6: Commit**
```bash
git add js/back-navigation.js js/editor.js index.html tests/back-navigation.test.js
git commit -m "fix(nav): back closes a pending confirm on every screen (SMG-4)"
```

### Task 2: Editor exits without asking when nothing changed

**Files:**
- Modify: `js/editor.js` — `init` (lines 336-342), `_handleEditorBack` (lines ~3279-3297)
- Test: `tests/back-navigation-editor.test.js`

**Interfaces:**
- Consumes: `editor.saveSnapshot()`, `editor.exitEditor()`, `editor.undo()`.
- Produces: after `editor.init()`, `APP_STATE.undoStack` and `APP_STATE.redoStack` are new empty arrays.

- [ ] **Step 1: Update existing tests.** Tests in `tests/back-navigation-editor.test.js` that mutate state and expect the exit dialog (e.g. `'Resta keeps the editor and its content'`, line 47) must call `window.editor.saveSnapshot()` before the mutation, as the real tools do. The test `'back in the editor opens the exit dialog'` (line 38) also needs a `saveSnapshot()` + mutation first.
- [ ] **Step 2: Write the failing tests:**
  - `'back with no changes leaves the editor at once'`: fresh `openEditor()`, `pressBack` → no `#confirm-dialog`, `#editor` hidden, `activeStepId` is `'step3'`. Same with `openEditor({ freeMode: true })` → `#screen-free` visible.
  - `'back after a change shows the exit dialog'`: `saveSnapshot()`, push a sticker, `pressBack` → dialog with the 3 labels.
  - `'back after undoing every change leaves at once'`: `saveSnapshot()`, push sticker, `editor.undo()`, `pressBack` → no dialog, editor hidden.
  - `'reopening the editor resets undo and redo'`: `saveSnapshot()`, push sticker, `editor.undo()` (redo non-empty), `editor.exitEditor()`, `editor.init()` → `undoStack` and `redoStack` length 0; `pressBack` → no dialog.
- [ ] **Step 3: Run** `npx jest tests/back-navigation-editor.test.js` — expected FAIL on the new tests.
- [ ] **Step 4: Implement.** In `init`, replace the two `Array.isArray` guards with unconditional `state.undoStack = []; state.redoStack = [];` and make sure `_updateUndoRedoBadges()` runs after it during `init` (add the call if `init` does not reach one). In `_handleEditorBack`, right before `_showChoiceDialog`: if `APP_STATE.undoStack` is empty (or missing), call `this.exitEditor()` and return.
- [ ] **Step 5: Audit.** Grep `js/editor.js` and `js/tools.js` for functions that mutate `APP_STATE` sheet content (`stickers`, `textElements`, `tapes`, `coloredZones`, `brushStrokes`, `photos`, `shapes`, `letterings`, `badges`, `kitPieces`, `background`) without a preceding `saveSnapshot()`. List each gap (file:line) in the task report. Do not fix gaps in this task.
- [ ] **Step 6: Run** `npx jest --findRelatedTests js/editor.js` + `npx jest tests/back-navigation-editor.test.js` — PASS.
- [ ] **Step 7:** `npm run stamp`, `npx jest tests/asset-versions.test.js` — PASS.
- [ ] **Step 8: Commit**
```bash
git add js/editor.js index.html tests/back-navigation-editor.test.js
git commit -m "fix(editor): leave at once when the sheet has no changes (SMG-4)"
```

### Task 3: Dialog layers above the rotate hint; rotate hint is aria-modal

**Files:**
- Modify: `css/base.css` — `#confirm-overlay` (291-293), `.modal-overlay` (295-297), `#confirm-dialog` (313-314), `.modal` (391-392)
- Modify: `index.html` — `#rotate-hint` (line 387)
- Test: create `tests/dialog-layers.test.js`

**Interfaces:**
- Consumes: `readCss(name)` from `tests/helpers/read-css`, `loadApp(viewport)`.
- Produces: z-index values `#confirm-overlay` 1160, `#confirm-dialog` 1161, `.modal-overlay` 1170, `.modal` 1171. Relative order unchanged (confirm < modal); all between `.rotate-hint` 1150 and `.toast` 1200; all above `.more-menu` 1050.

- [ ] **Step 1: Write the failing tests** in `tests/dialog-layers.test.js`:
  - helper `zIndexOf(css, selector)`: finds the rule whose selector list is exactly `selector` and that declares `z-index`, returns the number.
  - `'confirms and modals sit above the rotate hint and below the toast'`: for each of `#confirm-overlay`, `#confirm-dialog`, `.modal-overlay`, `.modal` from `readCss('base')`: value > rotate-hint z-index read from `readCss('mobile')` (rule containing `.rotate-hint`, currently 1150) and < `.toast` value.
  - `'confirm stays under modals'`: `#confirm-dialog` < `.modal-overlay`.
  - `'rotate hint is a modal dialog'`: `loadApp({ width: 390, height: 844 })`, `#rotate-hint` has `role="dialog"` and `aria-modal="true"`.
- [ ] **Step 2: Run** `npx jest tests/dialog-layers.test.js` — expected FAIL.
- [ ] **Step 3: Implement** the four z-index values above and `aria-modal="true"` on `#rotate-hint`.
- [ ] **Step 4: Run** `npx jest tests/dialog-layers.test.js` — PASS.
- [ ] **Step 5:** `npm run stamp`, `npx jest tests/asset-versions.test.js` — PASS.
- [ ] **Step 6: Commit**
```bash
git add css/base.css index.html tests/dialog-layers.test.js
git commit -m "fix(ui): confirms and modals above the rotate hint, rotate hint aria-modal (SMG-4)"
```

### Task 4: Leaving the editor leaves fullscreen

**Files:**
- Modify: `js/mobile-shell.js` — `wireFullscreen` / `init` (lines 211-242), `root.MobileShell` export (246-254)
- Modify: `js/editor.js` — `_setBodyMode` (~3804) and its JSDoc
- Test: `tests/mobile-shell.test.js`

**Interfaces:**
- Consumes: `FullscreenMode.create()` controller: `getState().active`, `exit()`.
- Produces: `MobileShell.exitFullscreen(): void` — exits when a controller exists and its state is active; no-op otherwise. `_setBodyMode(mode)` calls it on every call (it is only used for non-editor screens; the editor sets its body class in `init`).

- [ ] **Step 1: Write the failing tests** in `tests/mobile-shell.test.js`, `describe('leaving the editor exits fullscreen')`, mobile viewport, `openEditor()`, click `#btn-fullscreen`, flush promises (`await new Promise(r => setTimeout(r, 0))`); assert body has `fullscreen-active` and `pseudo-fullscreen` (jsdom has no Fullscreen API):
  - `test.each` over leave paths: click `#header-logo`; click `#btn-editor-home`; click `#btn-restart` (no confirm: `restartWizard` resets state and calls `_showMenu`); `window.editor.exitEditor()`. After each, flush, then body has none of `fullscreen-active`, `pseudo-fullscreen`, `rotate-hint-visible`, and `#btn-fullscreen` aria-label is `'Schermo intero'`.
  - `'native fullscreen is exited when leaving the editor'`: before clicking the button stub `document.documentElement.requestFullscreen` (sets `document.fullscreenElement = document.documentElement`, resolves) and `document.exitFullscreen = jest.fn(...)` (clears it, resolves); after `exitEditor()` + flush, `exitFullscreen` called once.
  - `'showing a screen without fullscreen does not call exit'`: desktop viewport `loadApp({ width: 1280, height: 800 })`, spy `document.exitFullscreen`, `editor._showMenu()` → no throw, spy not called, no fullscreen classes.
- [ ] **Step 2: Run** `npx jest tests/mobile-shell.test.js` — expected FAIL.
- [ ] **Step 3: Implement.** Keep the controller returned by `wireFullscreen()` in a module-level `let fullscreenController = null` (set in `init`, still used by the `LayoutMode.onChange` desktop exit). Add `exitFullscreen()` with JSDoc and export it. In `_setBodyMode`, after the class swap: `if (window.MobileShell) window.MobileShell.exitFullscreen();`. Update `_setBodyMode` JSDoc to say it also leaves fullscreen.
- [ ] **Step 4: Run** `npx jest --findRelatedTests js/mobile-shell.js js/editor.js` + `npx jest tests/mobile-shell.test.js tests/fullscreen.test.js` — PASS.
- [ ] **Step 5:** `npm run stamp`, `npx jest tests/asset-versions.test.js` — PASS.
- [ ] **Step 6: Commit**
```bash
git add js/mobile-shell.js js/editor.js index.html tests/mobile-shell.test.js
git commit -m "fix(fullscreen): leaving the editor exits real and pseudo fullscreen (SMG-4)"
```

### Final (controller)

- [ ] Whole-branch review of `b63ef9a..HEAD`.
- [ ] `gate-runner`: `npx eslint .` clean, full `npx jest` green (re-run the known flake if it times out).
- [ ] Update MEMORY.md + Archivist, push, SMG-4 to `in-review` with commits, test files, changed files. DoD left open: "Provato dal proprietario".
