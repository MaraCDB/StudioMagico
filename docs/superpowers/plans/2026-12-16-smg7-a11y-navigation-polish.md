# SMG-7 Accessibility and Navigation Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the SMG-7 items that are still open in the code: keyboard and focus handling for the choice dialog, the overflow menu and the rotate hint; step bar and disabled button accessibility; back-navigation edge cases.

**Architecture:** Vanilla JS modules on `window` (no bundler). Every change stays inside the module that owns the element: `editor._showChoiceDialog` for dialogs, `MobileShell` for the overflow menu and the rotate hint, `BackNavigation` for history, `wizard.js` for the step bar, `css/base.css` for the disabled button. No new modules.

**Tech Stack:** Vanilla JS, CSS, jest + jsdom (`tests/helpers/load-app.js` boots `index.html` with the real scripts), ESLint.

**Spec:** board task SMG-7 plus its sources `.superpowers/sdd/2026-11-26-mobile-layout/progress.md` and `.superpowers/sdd/2026-11-28-back-navigation/progress.md` (git-ignored). Code status checked on 2026-12-16 at 8913781.

## Global Constraints

- Branch `feat/wood-table-redesign`; never create another branch.
- English identifiers; no code comments except JSDoc on public functions.
- After any edit in `css/`, `js/` or `index.html`: run `npm run stamp` and commit the updated `index.html` with the change (SMG-6 asset versions; `tests/asset-versions.test.js` fails otherwise).
- User-facing copy is Italian and fixed by this plan: `"Esci da schermo intero"` (rotate hint button).
- `jest --findRelatedTests` finds nothing for `js/` files (tests load source text). Per task, run the listed suites by name. The full suite and `npm run lint` run only in the final review.
- No new dependencies.

## Already fixed, no work (verified 2026-12-16)

| SMG-7 / ledger item | Evidence |
|---|---|
| ⋯ menu `aria-haspopup` | `index.html:36` |
| Rotate hint `aria-modal` | `index.html:388` (SMG-4) |
| Step 3 placeholder contrast 2.04:1 | `css/wizard.css:290-292` now `--ui-ink-soft` #5c5a6e, opacity 1 (SMG-9) |
| Back with delete confirm open (M1) | `js/back-navigation.js:40-42` (SMG-4) |
| Exit dialog under rotate hint (M2) | confirm z 1160/1161 above hint 1150 (SMG-4) |
| Back ignores save-template modal (I2) | `js/editor.js:3284-3292` |
| `beforeunload` warning | `js/back-navigation.js:86-90` |
| Unused `handle` arg of `_attachTextDrag` | `js/editor.js:2284` |
| Selected tape id kept after exit | `tools.tape.init()` calls `destroy()` -> `_closePopup()` (`js/tools.js:594-595, 914`) on every editor entry |
| Pen `pointerdown` ignored like touch | correct per HTML spec: pointerdown activates only for `mouse`, pointerup for the rest. Task 3 pins it with a test |

Test-helper minors from the mobile-layout ledger (`load-app` internals) are out of scope: not user-facing.

## Review Focus

1. Escape in an open dialog inside the editor must not also trigger other Escape handlers (deselect, tool sheet close): Task 1 test `escape does not reach document listeners`.
2. A dialog opened while focus is on `<body>` or on an element removed meanwhile: closing must not throw and must not move focus to a detached node: Task 1 test `close survives a removed opener`.
3. Hidden or disabled overflow menu items (e.g. template save in colora mode) must be skipped by arrow keys: Task 2 test `arrow keys skip hidden and disabled items`.
4. Rotate hint hidden by rotating the phone while focus is inside it: focus goes to `#btn-fullscreen`, not lost on `<body>`; on desktop the hint never steals focus: Task 4 tests `hint hide returns focus` and `no focus change when hint never shows`.
5. Delete confirms on my-tpls/drafts and the clear-all confirm keep working after `_showConfirmDialog` delegates: Task 1 runs `back-navigation.test.js`, `clear-all.test.js`, `festa-save.test.js`, `festa-sets.test.js`, `final-fixes.test.js`.

---

### Task 1: Choice dialog keyboard and focus; confirm dialog reuses it

**Files:**
- Modify: `js/editor.js:3146-3246` (`_showConfirmDialog`, `_showChoiceDialog`)
- Test: `tests/choice-dialog-a11y.test.js` (create)

**Interfaces:**
- Consumes: nothing new.
- Produces: `editor._showChoiceDialog(message, choices, onDismiss)` same signature, now with keyboard support. `editor._showConfirmDialog(message, yesLabel, noLabel, onYes)` same signature, implemented as `_showChoiceDialog(message, [{ label: noLabel, className: 'confirm-btn-no' }, { label: yesLabel, className: 'confirm-btn-yes', onSelect: onYes }])`. DOM ids and classes unchanged: `#confirm-overlay`, `#confirm-dialog`, `.confirm-message`, `.confirm-actions`, `.confirm-btn`.

- [ ] **Step 1: Write the failing tests** in `tests/choice-dialog-a11y.test.js` (boot with `loadApp({ width: 390, height: 844 })`):
  - `focuses the first button on open`: open with choices `Resta`/`Esci`; `document.activeElement.textContent === 'Resta'`.
  - `escape closes and calls onDismiss`: dispatch `keydown` `{ key: 'Escape', bubbles: true }` on the focused button; `#confirm-dialog` is gone, `onDismiss` called once, no `onSelect` called.
  - `escape does not reach document listeners`: a `document` keydown spy registered before opening is not called for that Escape.
  - `tab wraps inside the dialog`: focus last button, `keydown` Tab -> first button focused, default prevented; Shift+Tab on first -> last.
  - `focus returns to the opener on close`: focus a header button, open, click `Resta` -> that header button is `document.activeElement`.
  - `close survives a removed opener`: focus a temporary button, open, remove the button, press Escape -> no throw, `document.activeElement` is not the removed node.
  - `dialog is described by its message`: `#confirm-dialog` has `aria-describedby` equal to the `.confirm-message` id `confirm-message`.
  - `confirm dialog keeps no/yes order and calls onYes`: `_showConfirmDialog('Eliminare?', 'Sì', 'No', onYes)` -> buttons in order `No`, `Sì` with classes `confirm-btn-no`, `confirm-btn-yes`; Escape does not call `onYes`; click `Sì` calls it once.

- [ ] **Step 2: Run** `npx jest tests/choice-dialog-a11y.test.js` — expected: FAIL (no focus, no Escape).

- [ ] **Step 3: Implement** in `js/editor.js`: `_showChoiceDialog` captures `document.activeElement` at open; sets `messageEl.id = 'confirm-message'` and `aria-describedby`; a `keydown` listener on the dialog element handles Escape (close, `onDismiss`, `stopPropagation`) and Tab/Shift+Tab wrap over the dialog buttons; focuses the first button after appending; `close()` restores focus to the opener only if `opener.isConnected` and it is not `document.body`. Overlay click keeps calling `onDismiss`. `_showConfirmDialog` becomes the one-line delegation above.

- [ ] **Step 4: Run** `npx jest tests/choice-dialog-a11y.test.js tests/back-navigation.test.js tests/back-navigation-editor.test.js tests/clear-all.test.js tests/festa-save.test.js tests/festa-sets.test.js tests/final-fixes.test.js tests/dialog-layers.test.js tests/editor-top-bar.test.js` — expected: PASS.

- [ ] **Step 5: Stamp and commit**

```bash
npm run stamp
git add js/editor.js index.html tests/choice-dialog-a11y.test.js
git commit -m "fix(a11y): choice and confirm dialogs get focus, Escape and Tab wrap (SMG-7)"
```

### Task 2: Overflow menu as an ARIA menu

**Files:**
- Modify: `index.html:58` (`#more-menu-items` role), `js/mobile-shell.js:43-55` (`relocateActionButtons`), `js/mobile-shell.js:66-133` (open/close, `wireMoreMenu`)
- Test: `tests/more-menu-a11y.test.js` (create)

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces: `MobileShell.openMoreMenu()` now also focuses the first available item; `MobileShell.closeMoreMenu()` unchanged (no focus move; callers that close by user action move focus to `#btn-more`). Available item = `[role="menuitem"]` inside `#more-menu-items`, not `disabled`, with no `[hidden]` ancestor.

- [ ] **Step 1: Write the failing tests** in `tests/more-menu-a11y.test.js` (enter the editor as `tests/mobile-shell.test.js` does, viewport 390x844):
  - `menu container is role menu`: `#more-menu-items` has `role="menu"`.
  - `every action button is a menuitem`: each `button` inside `#more-menu-items` has `role="menuitem"`; the separator has `role="separator"`; wrapper elements between the menu and the buttons have `role="none"`.
  - `opening focuses the first available item`.
  - `arrow keys move and wrap`: ArrowDown on last -> first; ArrowUp on first -> last; Home -> first; End -> last.
  - `arrow keys skip hidden and disabled items`: hide one wrap, disable one button -> neither is ever focused.
  - `item click closes and returns focus to the trigger`: click the first item -> menu hidden, `#btn-more` focused.

- [ ] **Step 2: Run** `npx jest tests/more-menu-a11y.test.js` — expected: FAIL.

- [ ] **Step 3: Implement**: `index.html` `role="menu"` on `#more-menu-items`; `relocateActionButtons` sets the roles above on the nodes it moves; `openMoreMenu` focuses the first available item; `wireMoreMenu` adds a `keydown` listener on `#more-menu-items` for ArrowDown/ArrowUp/Home/End (`preventDefault`) and, in the existing capture click listener, focuses `trigger` after `closeMoreMenu()`.

- [ ] **Step 4: Run** `npx jest tests/more-menu-a11y.test.js tests/mobile-shell.test.js tests/editor-top-bar.test.js tests/back-navigation.test.js tests/desktop-workspace.test.js` — expected: PASS.

- [ ] **Step 5: Stamp and commit**

```bash
npm run stamp
git add index.html js/mobile-shell.js tests/more-menu-a11y.test.js
git commit -m "fix(a11y): overflow menu with menu roles, arrow keys and focus return (SMG-7)"
```

### Task 3: Back-navigation edge cases and explicit editor exit

**Files:**
- Modify: `js/back-navigation.js:13-14, 48-51, 80-84, 92-99`; `js/editor.js:3252-3262` (`exitEditor`)
- Test: `tests/back-navigation.test.js`, `tests/back-navigation-editor.test.js` (extend)

**Interfaces:**
- Consumes: nothing from Tasks 1-2.
- Produces: `BackNavigation` public API unchanged. Internal `previousWizardStep = { 'wizard-2': 1, 'wizard-3': 2 }` replaces `Number(screen.slice(-1)) - 1`. `handlePopState(event)` reads `event.state`.

- [ ] **Step 1: Write the failing tests**:
  - in `tests/back-navigation.test.js`:
    - `forward onto the sentinel does nothing`: on wizard step 2, dispatch `popstate` with `state: { studioMagicoSentinel: true }` -> still step 2, `pushState` not called.
    - `escape does not arm the sentinel`: fresh boot, `keydown` Escape on `document` -> `pushState` not called; then `keydown` `a` -> called once.
    - `pen pointerdown does not arm, pen pointerup does`: `pointerdown` with `pointerType: 'pen'` -> not called; `pointerup` with `pointerType: 'pen'` -> called once.
    - `unknown screen leaves`: remove all `mode-*` classes from `body` -> `BackNavigation.currentScreen() === 'unknown'` and `handleBack() === 'leave'`.
  - in `tests/back-navigation-editor.test.js`:
    - `exitEditor from an unknown editor mode shows the menu`: body with no `mode-editor-*` class, call `editor.exitEditor()` -> `body.mode-menu`, wizard not shown.
    - `exitEditor from the wizard editor returns to step 3` (existing behaviour, keep green).

- [ ] **Step 2: Run** `npx jest tests/back-navigation.test.js tests/back-navigation-editor.test.js` — expected: the forward, Escape and exitEditor tests FAIL; pen and unknown pass (they pin current behaviour).

- [ ] **Step 3: Implement**: `handlePopState(event)` returns early with `sentinelArmed = true` when `event.state && event.state.studioMagicoSentinel`; `armOnUserGesture` returns when `event.type === 'keydown' && event.key === 'Escape'`; `handleBack` uses `previousWizardStep[screen]`; `exitEditor` branches `mode-editor-free` -> free screen, `mode-editor-colora` -> colora, `mode-editor-wizard` -> wizard step 3, else `this._showMenu()`.

- [ ] **Step 4: Run** `npx jest tests/back-navigation.test.js tests/back-navigation-editor.test.js tests/final-fixes.test.js tests/mobile-shell.test.js` — expected: PASS.

- [ ] **Step 5: Stamp and commit**

```bash
npm run stamp
git add js/back-navigation.js js/editor.js index.html tests/back-navigation.test.js tests/back-navigation-editor.test.js
git commit -m "fix(navigation): ignore forward onto the sentinel and Escape arming, explicit editor exit (SMG-7)"
```

### Task 4: Step bar, disabled button and rotate hint

**Files:**
- Modify: `js/wizard.js:841-855` (step bar render), `index.html:39` (initial active step), `css/base.css:139-144` (`.btn.ui-sticker:disabled`), `index.html:389-393` (rotate hint card), `js/mobile-shell.js:210-226` (fullscreen wiring)
- Test: `tests/a11y-polish.test.js` (create)

**Interfaces:**
- Consumes: `FullscreenMode` controller from `js/fullscreen.js` (`exit()`, `onChange(listener)`, `getState().showRotateHint`), unchanged.
- Produces: new button `#rotate-hint-exit` (class `btn btn-primary ui-sticker`, text `Esci da schermo intero`) after `#rotate-hint-dismiss`.

- [ ] **Step 1: Write the failing tests** in `tests/a11y-polish.test.js`:
  - `active step has aria-current`: after `wizard.goToStep(2)`, only `.step[data-step="2"]` has `aria-current="step"`; the initial markup has it on step 1.
  - `disabled sticker button is readable`: the `.btn.ui-sticker:disabled` rule in `css/base.css` (read as text, as `tests/base-css.test.js` does) has no `opacity` below 1 and sets `color: var(--ui-ink-soft)`, `background: var(--ui-sticker)` and `border-style: dashed`.
  - `rotate hint offers exit`: `#rotate-hint-exit` exists inside `#rotate-hint` with text `Esci da schermo intero`; clicking it calls the controller `exit` (pseudo fullscreen ends: `body.fullscreen-active` removed).
  - `hint show focuses dismiss`: enter pseudo fullscreen in portrait -> `#rotate-hint-dismiss` focused.
  - `hint hide returns focus`: with focus in the hint, switch the portrait media query to landscape -> `#btn-fullscreen` focused.
  - `no focus change when hint never shows`: desktop viewport 1280x800, enter fullscreen -> focus unchanged.

- [ ] **Step 2: Run** `npx jest tests/a11y-polish.test.js` — expected: FAIL.

- [ ] **Step 3: Implement**: step bar adds `aria-current="step"` on the active step; `index.html` step 1 gets it too. Disabled rule: drop `opacity`, set the three values above, keep `cursor`, `box-shadow`, `transform`. Rotate hint: add the button in `index.html`; in the fullscreen wiring, click on `#rotate-hint-exit` calls `controller.exit()`; the `onChange` listener tracks the previous `showRotateHint`: false -> true focuses `#rotate-hint-dismiss`; true -> false with focus inside `#rotate-hint` focuses `#btn-fullscreen`.

- [ ] **Step 4: Run** `npx jest tests/a11y-polish.test.js tests/mobile-shell.test.js tests/base-css.test.js tests/wizard-css.test.js tests/no-legacy-style.test.js tests/chrome-no-emoji.test.js tests/dialog-layers.test.js` — expected: PASS.

- [ ] **Step 5: Stamp and commit**

```bash
npm run stamp
git add js/wizard.js js/mobile-shell.js css/base.css index.html tests/a11y-polish.test.js
git commit -m "fix(a11y): step bar aria-current, readable disabled buttons, rotate hint exit and focus (SMG-7)"
```

### Final review

- [ ] Whole-branch review of the four commits.
- [ ] Gates via `gate-runner`: `npm run lint`, full `npx jest` (baseline 1076 tests, all green).
- [ ] Browser check at 390x844 and 1280x800: dialog Escape/Tab, ⋯ menu arrows, step bar, disabled Avanti, rotate hint buttons.
- [ ] Push `feat/wood-table-redesign`, fast-forward `main`, push; SMG-7 to in-review with evidence; owner test on own phone + desktop (no iPhone).
