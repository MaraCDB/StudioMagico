# Back navigation guard — design

Date: 2026-11-28. Status: approved by the user. Part of delivery A (mobile layout), branch `feat/mobile-layout`.

## Intent

On a phone, the browser back button (Android button or gesture, iOS swipe back) leaves StudioMagico entirely and the card in progress is lost. The user finds this frustrating. Back must move inside the app, and leaving the editor must ask first.

## How the app works today

Single page. Screens are shown and hidden by `js/editor.js` (`_showMenu`, `_showWizard`, `_showScreenFree`, `_showColora`, `_showMyTemplates`, `_showDrafts`, `init` for the editor) and `js/wizard.js` (`goToStep(1..3)`). The current screen is recorded as a body class: `mode-menu`, `mode-wizard`, `mode-free`, `mode-colora`, `mode-my-tpls`, `mode-drafts`, `mode-editor-wizard`, `mode-editor-free`, `mode-editor-colora`. The URL never changes, so the browser history has one entry and back leaves the site. A confirm dialog already exists (`editor._showConfirmDialog(message, yesLabel, noLabel, onYes)`), and drafts are saved manually (`editor._showSaveDraftModal`, `window.saveDraft`).

## Goals

- Back on wizard step 3 → step 2; step 2 → step 1. Choices and texts already entered are kept.
- Back on wizard step 1, Colora, Crea libero, I miei template, Bozze → main menu.
- Back in the editor → confirm dialog: "Vuoi uscire? Il lavoro non salvato andrà perso" with three buttons: **Resta** (nothing happens), **Salva bozza ed esci** (existing save-draft flow, then exit), **Esci senza salvare** (exit). Exit returns to the screen the editor belongs to: `mode-editor-wizard` → wizard step 3, `mode-editor-free` → Crea libero, `mode-editor-colora` → Colora.
- Back on the main menu → the browser leaves the site as usual.
- Closing or reloading the tab while in the editor → standard browser `beforeunload` prompt. Its text cannot be customised; iOS Safari does not show it. Outside the editor, no prompt.
- Works with Android back button/gesture, iOS swipe back, and desktop back button/Alt+Left.

## Non-goals

- No URL routes or deep links per screen.
- No autosave of drafts (user chose not to include it now).
- No change to the existing in-app buttons (Indietro, Ricomincia, menu).

## Anti-goals

- Back must never silently discard editor work.
- Back must never trap the user: on the main menu it leaves the site.
- No double dialog (in-app confirm and browser prompt together) for the same back press.

## Approaches

1. **History sentinel (chosen).** On boot push one history entry. On `popstate`, re-push the sentinel and act on the current screen read from the body mode class. One new module, existing screen functions reused, no change to every navigation call site. Trade-off: forward button does nothing useful (acceptable).
2. **One history entry per screen.** Every screen change pushes state; back restores it. Natural forward/back, but every navigation call site in `editor.js` and `wizard.js` must change, with risk of desync between history and screens. Rejected: more risk, same result for the user.
3. **`beforeunload` only.** One line, but generic non-customisable text, absent on iOS Safari, on Android only after a user gesture, and back still leaves the app. Rejected by the user.

## Design decisions

- New module `js/back-navigation.js`, English identifiers, JSDoc on its public functions, loaded after `editor.js` and `wizard.js`. Exposes a small API (e.g. `window.BackNavigation`) for tests.
- Screen detection by body mode class; wizard step from the visible `.wizard-step.active` id.
- The sentinel is re-pushed after every handled back, except on the main menu, where the handler lets the browser go back past the sentinel.
- `beforeunload` is armed only while a `mode-editor-*` class is on the body.
- The confirm dialog reuses the existing dialog look; a third button is needed, so `_showConfirmDialog` is extended or a sibling is added (builder's call, keep the existing callers unchanged).
- UI texts in Italian, as above.

## Left to the builder

- Exact API shape of the module and how it calls the screen functions.
- Whether "Salva bozza ed esci" exits only after a successful save (recommended) or also on cancel of the save modal (then it stays in the editor).
- Tests: Jest with the existing `loadApp` harness; simulate `popstate` and assert screen transitions, dialog buttons and `beforeunload` arming.
