# Back Navigation Guard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The browser back button moves inside StudioMagico (wizard steps, screens → menu) and asks before leaving the editor; closing or reloading the tab in the editor shows the browser prompt.

**Architecture:** New IIFE module `js/back-navigation.js` (pattern of `js/mobile-shell.js`) keeps one "sentinel" history entry. On `popstate` it reads the current screen from the body `mode-*` class and the active wizard step, performs the in-app back by calling the existing screen functions of `window.editor` and `window.wizard`, and re-arms the sentinel. The editor exit uses a new three-button dialog in `js/editor.js`.

**Tech Stack:** vanilla JS (browser globals, no bundler), Jest + jsdom via `tests/helpers/load-app.js`, ESLint.

**Spec:** `docs/superpowers/specs/2026-11-28-back-navigation-design.md`

**Board:** Codepress SMG-2. Branch `feat/mobile-layout`.

## Global Constraints

- Conventional Commits, **no** `Co-Authored-By` trailer. Stage explicit paths only. Never touch `redesign-mockup.html` or `wizard_cards/`.
- New identifiers and CSS names in English. UI texts in Italian, exactly: dialog message `Vuoi uscire? Il lavoro non salvato andrà perso`; buttons `Resta`, `Salva bozza ed esci`, `Esci senza salvare`.
- No code comments, except JSDoc on the public functions of the new module.
- Do not rename persisted keys or `APP_STATE` fields (`tipo`, `testi`, `sfondo`, draft/template fields).
- Existing callers of `editor._showConfirmDialog` stay unchanged.
- Gates per task: `npx eslint js tests` (0 errors, 0 warnings) + the task's test files by name (`--findRelatedTests` finds nothing in this repo, tests load via `loadApp`). Full `npx jest` only at the end and before push; run by the `gate-runner` agent.

## Review Focus

1. **Chrome skips history entries pushed without user activation.** A sentinel pushed at boot can be skipped by the back button, so back would still leave the site. Expected: the sentinel is (re)pushed on the first user interaction and after each handled back. Test in Task 1 (`arms the sentinel on first pointerdown, not before`).
2. **Two quick back presses in the editor.** Expected: the first opens the exit dialog, the second closes it (same as Resta), never leaves the site. Test in Task 2.
3. **Back with a modal, sheet or menu open** (save-draft modal, tool sheet, ⋯ menu). Expected: back closes that layer and stays on the screen. Tests in Task 2 (editor layers) and Task 1 (more menu).
4. **"Salva bozza ed esci" then cancel in the save modal.** Expected: stays in the editor, no exit later on an unrelated save. Test in Task 2.
5. **beforeunload outside the editor.** Expected: no prompt on menu/wizard/other screens; prompt only in `mode-editor-*`. Test in Task 2.

---

### Task 1: Back navigation module for non-editor screens

**Files:**
- Create: `js/back-navigation.js`
- Modify: `index.html` (add `<script src="js/back-navigation.js"></script>` right after `js/tools.js`, line ~389)
- Test: `tests/back-navigation.test.js`

**Interfaces:**
- Consumes: `window.editor._showMenu()`, `window.wizard.goToStep(n)`, `window.MobileShell.isMoreMenuOpen()` / `closeMoreMenu()`; body classes `mode-menu`, `mode-wizard`, `mode-free`, `mode-colora`, `mode-my-tpls`, `mode-drafts`, `mode-editor-wizard`, `mode-editor-free`, `mode-editor-colora`; active wizard step = `.wizard-step.active` with id `step1|step2|step3`.
- Produces `window.BackNavigation` with:
  - `currentScreen(): string` — one of `'menu' | 'wizard-1' | 'wizard-2' | 'wizard-3' | 'free' | 'colora' | 'my-tpls' | 'drafts' | 'editor-wizard' | 'editor-free' | 'editor-colora' | 'unknown'`.
  - `handleBack(): 'handled' | 'leave'` — performs the in-app back for the current screen; `'leave'` only on `'menu'` and `'unknown'`.
  - `armSentinel(): void` — `history.pushState({ studioMagicoSentinel: true }, '')` unless the current `history.state` already is the sentinel.
  - `registerEditorBackHandler(handler: () => void): void` — Task 2 registers the editor behaviour; until then editor screens return `'handled'` and do nothing.
  - `init(): void` — wires listeners; called on `DOMContentLoaded`.

- [ ] **Step 1: Write the failing tests** in `tests/back-navigation.test.js`, using `loadApp({ width: 390, height: 844 })` and a helper `pressBack(window)` that dispatches `new window.PopStateEvent('popstate', { state: null })` on `window`:
  - `currentScreen maps body mode and wizard step` — after `wizard.goToStep(2)` with `mode-wizard` → `'wizard-2'`; after `editor._showMenu()` → `'menu'`; body `mode-editor-colora` → `'editor-colora'`.
  - `back on wizard step 3 goes to step 2 and keeps choices` — set `APP_STATE.tipo = 'biglietto'`, `template = TEMPLATES.biglietto[0]`, `testi = { titolo: 'Ciao' }`, show wizard step 3; `pressBack` → `.wizard-step.active` id `step2`; `APP_STATE.tipo`, `template`, `testi.titolo` unchanged.
  - `back on wizard step 2 goes to step 1`.
  - `back on wizard step 1, free, colora, my-tpls, drafts shows the menu` — `describe.each` over the five; after `pressBack`, `#screen-menu` not hidden and body has `mode-menu`.
  - `back on the menu leaves the site` — spy `window.history.back`; `pressBack` → `history.back` called once, menu still shown.
  - `back with the more menu open only closes it` — `MobileShell.openMoreMenu()` on the editor or menu; `pressBack` → `isMoreMenuOpen()` false, screen unchanged.
  - `arms the sentinel on first pointerdown, not before` — spy `history.pushState` before boot; after load: 0 calls; dispatch `pointerdown` on `document` → 1 call with `{ studioMagicoSentinel: true }`; second `pointerdown` → still 1 call.
  - `re-arms the sentinel after a handled back` — after `pressBack` on wizard step 3 → `pushState` called again; after `pressBack` on menu → not called again.
- [ ] **Step 2: Run** `npx jest tests/back-navigation.test.js` — expected FAIL (`BackNavigation` undefined).
- [ ] **Step 3: Implement `js/back-navigation.js`** as `(function (root) { ... })(window);`. `init` adds: one-shot-per-arming `pointerdown` and `keydown` listeners on `document` (capture) that call `armSentinel()` when not armed; `popstate` listener that marks the sentinel as consumed, calls `handleBack()`, and on `'handled'` calls `armSentinel()`, on `'leave'` calls `history.back()`. `handleBack` order: more menu open → close it; wizard step n>1 → `goToStep(n-1)`; wizard-1, free, colora, my-tpls, drafts → `editor._showMenu()`; editor-* → registered handler; menu/unknown → `'leave'`. Add the script tag to `index.html`.
- [ ] **Step 4: Run** `npx jest tests/back-navigation.test.js tests/app-smoke.test.js tests/wizard-double-tap.test.js` and `npx eslint js tests` — expected PASS, 0/0.
- [ ] **Step 5: Commit** `git add js/back-navigation.js index.html tests/back-navigation.test.js` — `feat(nav): browser back moves through wizard steps and screens`.

### Task 2: Editor exit dialog, save-and-exit, beforeunload

**Files:**
- Modify: `js/editor.js` (new `_showChoiceDialog` next to `_showConfirmDialog` ~2464; draft-save hook in the save handler ~3611-3623; new `exitEditor()`; registration call at boot ~3947-3960)
- Modify: `js/back-navigation.js` (beforeunload)
- Test: `tests/back-navigation-editor.test.js`

**Interfaces:**
- Consumes: Task 1 `BackNavigation.registerEditorBackHandler`, `currentScreen`; existing `editor._showWizard()`, `_showScreenFree()`, `_showColora()`, `_showSaveDraftModal()`, `_hideSaveDraftModal()`, `saveAsDraft(name)`.
- Produces on `window.editor`:
  - `_showChoiceDialog(message: string, choices: Array<{ label: string, className: string, onSelect?: () => void }>, onDismiss?: () => void): void` — same DOM ids/classes as `_showConfirmDialog` (`#confirm-overlay`, `#confirm-dialog`, `.confirm-message`, `.confirm-actions`, buttons `.confirm-btn` + `className`); overlay click calls `onDismiss`.
  - `exitEditor(): void` — `mode-editor-wizard` → `_showWizard()` then `wizard.goToStep(3)`; `mode-editor-free` → `_showScreenFree()`; `mode-editor-colora` → `_showColora()`.
  - `_afterDraftSave: (() => void) | null` — called once after a successful save from the save-draft modal, cleared on cancel/overlay.
  - `_handleEditorBack(): void` — registered with `BackNavigation`: if `#confirm-dialog` is open → remove it (same as Resta); else if `#modal-save-draft` is visible → `_hideSaveDraftModal()` and clear `_afterDraftSave`; else if a tool sheet is open (`[data-sheet-decorated]:not([hidden])`: the `#panel-<tool>` panels that `js/tools.js` appends to `#toolbar`, plus `#tape-popup`, which `js/tools.js` `_selectTape` appends to `body` when a tape is selected and removes on close) → click that sheet's `.sheet-close` button (added by `MobileShell.decorateSheet`); else show the exit dialog with buttons `Resta` (`confirm-btn-no`, closes), `Salva bozza ed esci` (`confirm-btn-save`, sets `_afterDraftSave = () => this.exitEditor()` and opens `_showSaveDraftModal()`), `Esci senza salvare` (`confirm-btn-yes`, `exitEditor()`).

- [ ] **Step 1: Write the failing tests** in `tests/back-navigation-editor.test.js` (open the editor via `APP_STATE` + `editor.init()` like `tests/editor-stage.test.js`; `pressBack` as in Task 1):
  - `back in the editor opens the exit dialog` — `.confirm-message` text `Vuoi uscire? Il lavoro non salvato andrà perso`; buttons in order `Resta`, `Salva bozza ed esci`, `Esci senza salvare`; editor still visible.
  - `Resta keeps the editor and its content` — add a sticker to `APP_STATE.stickers`, click Resta → dialog gone, body still `mode-editor-wizard`, sticker count unchanged.
  - `second back closes the dialog and stays` — `pressBack` twice → no `#confirm-dialog`, still in editor, `history.back` not called.
  - `Esci senza salvare returns to the entry screen` — `describe.each`: wizard → `.wizard-step.active` id `step3` and `mode-wizard`; free (`APP_STATE.freeMode = true`) → `mode-free`; colora (`tipo: 'colora'`) → `mode-colora`.
  - `Salva bozza ed esci exits only after a successful save` — click it → `#modal-save-draft` visible; stub `window.saveDraft = () => true`; fill `#draft-name`, click the modal's save button → editor exited to step 3.
  - `cancelling the save modal stays and does not exit later` — click Salva bozza ed esci, then the modal's cancel → still in editor; open the save modal normally and save → still in editor.
  - `back with the save modal open closes it`.
  - `back with a tool sheet open closes it` — click `#toolbar .tool-btn[data-tool="sticker"]` → `#panel-sticker` visible; `pressBack` → `#panel-sticker` hidden, no `#confirm-dialog`, body still `mode-editor-wizard`.
  - `beforeunload prompts only in the editor` — dispatch `new window.Event('beforeunload', { cancelable: true })`: in editor → `defaultPrevented` true; on menu and wizard step 2 → false.
- [ ] **Step 2: Run** `npx jest tests/back-navigation-editor.test.js` — expected FAIL.
- [ ] **Step 3: Implement** the interfaces above in `js/editor.js`; register `_handleEditorBack` at boot (`window.BackNavigation.registerEditorBackHandler(() => window.editor._handleEditorBack())` guarded by `if (window.BackNavigation)`); in the save handler, on `ok`: read and clear `_afterDraftSave`, hide the modal, then call it; cancel and overlay listeners clear `_afterDraftSave`. In `js/back-navigation.js` add a `beforeunload` listener: when `currentScreen()` starts with `editor-`, call `event.preventDefault()` and set `event.returnValue = ''`. Add `.confirm-btn-save` styling next to `#confirm-dialog .confirm-btn` in `css/style.css` only if the existing classes do not already give it a distinct look (reuse existing colours/tokens).
- [ ] **Step 4: Run** `npx jest tests/back-navigation-editor.test.js tests/back-navigation.test.js tests/editor-stage.test.js tests/app-smoke.test.js` and `npx eslint js tests` — expected PASS, 0/0.
- [ ] **Step 5: Commit** `git add js/editor.js js/back-navigation.js tests/back-navigation-editor.test.js` (+ `css/style.css` if changed) — `feat(nav): confirm before leaving the editor with back`.

### Task 3: Verification and delivery

- [ ] **Step 1:** `gate-runner`: `npx eslint js tests` 0/0 and full `npx jest` green.
- [ ] **Step 2:** `browser` agent at 390x844 (touch) and 1280x800: walk wizard 1→3 and back with `page.goBack()` after a tap; editor back → dialog; Resta / Esci / Salva bozza ed esci; menu back leaves to `about:blank` start page; reload in editor shows the `beforeunload` dialog. Results to the SDD `shots/` folder.
- [ ] **Step 3:** Push `feat/mobile-layout`, fast-forward `main`; ask the user to test on the phone in incognito (Android back gesture; iPhone swipe if available). Evidence on SMG-2.
