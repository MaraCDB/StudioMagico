# Editor and Wizard Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the eight defects of board task SMG-5 (editor and wizard) without changing any saved data format, Sfondo/catalog isolation first because it blocks SMG-3.

**Architecture:** Eight small, independent fixes in existing modules (`js/tools.js`, `js/wizard.js`, `js/editor.js`, `css/style.css`). No new modules. Each fix gets its own test file or an addition to the closest existing test. Point 4 (old phone drafts) is decided as "document, do not correct".

**Tech Stack:** vanilla JS (browser globals, no bundler), Jest + jsdom via `tests/helpers/load-app.js`, ESLint.

**Spec:** board task SMG-5 (description = requirements, Definition of Ready, Definition of Done). No separate spec document. Investigation evidence below is from reading the code on 2026-11-28; the live-browser reproduction was not run (see Review Focus 5).

**Board:** Codepress SMG-5. Branch `feat/mobile-layout`.

## Global Constraints

- Conventional Commits, **no** `Co-Authored-By` trailer. Stage explicit paths only. Never touch or stage `redesign-mockup.html`, `wizard_cards/`, `temi.PNG`, `docs/theme-kit-production.md`.
- Code and identifiers in English. UI texts in Italian. No code comments, except JSDoc on public functions of new modules (none are new here).
- Do not rename persisted keys or `APP_STATE` fields. Drafts and templates saved before this plan (including user templates with `svg: null`) must reopen identically. Adding an optional key is allowed.
- Gates per task: `npx eslint js tests` (0 errors, 0 warnings) + the task's test files by name. `--findRelatedTests` finds nothing in this repo. Everything runs through the `gate-runner` agent, never `npx jest` in the main session. Full suite only in Task 8 and before any push.
- Tests that read `css/style.css` text are not found by any related-tests mechanism: run them by name.
- Playwright does not reproduce `100vh` vs `100dvh`, and DevTools touch emulation reports `pointer: coarse`: the user verifies Tasks 5 and 7 on a real device.

## Review Focus

1. **Catalog identity after the Sfondo fix.** `wizard.js` matches the selected base theme by reference (`includes`, `indexOf`). After the copy-on-write, going back to step 2 must still show the card selected, and clicking the same format again must not wipe the template and texts. Test in Task 1.
2. **Old user template saved as another Tipo.** The save modal lets the user pick a Tipo different from the open piece; copying a 800x533 biglietto svg onto a segnalibro would stretch. Expected: svg copied only when the chosen Tipo equals the open piece's. Test in Task 2.
3. **Filter hides the selected card.** In step 2, selecting a user template then filtering to a category that excludes it must not leave Avanti enabled with no visible selection. Test in Task 4.
4. **`freeMode` sticking across sessions.** The chip fix reads `state.freeMode`; a wizard piece started after a free piece must not show "Crea libero". Test in Task 3.
5. **Live reproduction not run.** The browser agent was denied by the permission classifier. The repro steps in each task come from code reading. Expected: the user confirms visually; do not tick "riprodotto" on the board from code reading alone.

---

## File Structure

| File | Change |
|---|---|
| `js/tools.js` (~1742) | copy-on-write of `state.template` in `_applyBackground` |
| `js/wizard.js` (~129, ~316, ~205-223) | base-theme match by `nome`; category chips for user templates |
| `js/editor.js` (~312-315, ~329, ~3086, ~3530, ~728, ~755-762, ~1626) | print class cleanup, free-mode chip, svg on save, sticker z, Tab editing |
| `css/style.css` (~1283, ~1033) | sticker z via custom property; `touch-action` for fine pointers |
| `docs/superpowers/specs/2026-11-26-mobile-layout-design.md` | note on point 4 decision and the `touch-action` amendment |

---

### Task 1: Sfondo must not change `window.TEMPLATES` (point 1)

**Files:**
- Modify: `js/tools.js` (`_applyBackground`, line 1742), `js/wizard.js` (lines ~129 and ~316)
- Test: `tests/background-tool-template-isolation.test.js` (new)

**Interfaces:**
- Consumes: `window.tools.background._applyBackground(takeSnapshot)`, `_mode`, `_solidColor`, `window.editor.init()`, `window.editor.undo()`, `window.wizard.goToStep(n)`, setup pattern of `tests/back-navigation-editor.test.js:11-14`.
- Produces: invariant "`window.TEMPLATES` entries are never written"; wizard identifies a base theme by `nome` within the format.

- [ ] **Step 1: Write the failing test** `tests/background-tool-template-isolation.test.js`:
  - `'changing the background leaves the catalog entry untouched'`: `APP_STATE.tipo='biglietto'`, `APP_STATE.template=TEMPLATES.biglietto[0]`, `editor.init()`, `tools.background._mode='solid'`, `_solidColor='#123456'`, `_applyBackground(true)`. Expect `TEMPLATES.biglietto[0].background` equals its value before; `APP_STATE.template.background === '#123456'`; `APP_STATE.template.svg === TEMPLATES.biglietto[0].svg`.
  - `'undo restores the original background'`: after the above, `editor.undo()`; expect `APP_STATE.template.background` equals the original.
  - `'step 2 keeps the base theme selected after a background change'`: after the first test's setup, `_showWizard()`, `wizard.goToStep(2)`; expect `[data-index="0"]` to have class `selected`.
  - `'clicking the same format again keeps template and texts'`: same setup with `APP_STATE.testi={a:'x'}`, go to step 1, click the same format; expect `APP_STATE.template` not null and `testi` unchanged.
- [ ] **Step 2: Run it by name via gate-runner; expect the first and third tests to FAIL.**
- [ ] **Step 3: Fix.** In `tools.js` `_applyBackground` replace `state.template.background = bg;` with `state.template = Object.assign({}, state.template, { background: bg });`. In `wizard.js` `renderStep2` restore branch use `allTemplates.findIndex(t => !t.isUserTemplate && t.nome === cur.nome)` instead of `indexOf(cur)`, and in the `stillValid` check use `baseList.some(t => t.nome === tpl.nome)` instead of `includes(tpl)`. The shallow copy shares the svg string.
- [ ] **Step 4: Run the new file, `tests/back-navigation.test.js`, `tests/back-navigation-editor.test.js`, `tests/wizard-mobile.test.js`, `tests/wizard-double-tap.test.js` by name; ESLint. Expect PASS.** (`back-navigation.test.js:62` asserts `toBe(TEMPLATES.biglietto[0])` without opening the editor: it must still pass.)
- [ ] **Step 5: Commit** `fix(tools): background tool no longer mutates the theme catalog`

---

### Task 2: User templates keep the theme drawing (point 2)

**Files:**
- Modify: `js/editor.js` (`saveAsTemplate`, line ~3530)
- Test: `tests/user-template-svg.test.js` (new)

**Interfaces:**
- Consumes: `window.editor.saveAsTemplate(nome, tipo, categoria)`, `window.getUserTemplates()`, `window.editor._useUserTemplate(tpl)`, `_installTemplateBackground` (injects `tpl.svg` when a non-empty string, else falls back to `background`).
- Produces: new user templates store `svg` as the string copy of the open base theme when `tipo === state.tipo`, else `null`.

- [ ] **Step 1: Write the failing tests** (clear localStorage in `beforeEach`):
  - `'saves the base theme svg when the type matches'`: init with `TEMPLATES.biglietto[0]`, `saveAsTemplate('x','biglietto','Altro')`; expect `getUserTemplates()[0].svg === TEMPLATES.biglietto[0].svg`.
  - `'saves null svg when the chosen type differs'`: `saveAsTemplate('x','segnalibro')` from a biglietto piece; expect `svg === null`.
  - `'a new template reopens with the drawing'`: save, `_useUserTemplate(saved)`, expect `#card-canvas svg.template-svg` to exist.
  - `'a legacy template with svg null reopens with the gradient only'`: store `{id:'utpl_old', nome:'old', tipo:'biglietto', isUserTemplate:true, background:'red', svg:null, snapshot:{...empty}}`, open it; expect no svg in canvas and `canvas.style.background` contains `red`.
  - `'free mode and colora save null svg'`: `initFree('biglietto','#fff')` then save; expect `svg === null`.
- [ ] **Step 2: Run by name; expect tests 1 and 3 to FAIL.**
- [ ] **Step 3: Fix.** `svg: (tipo === state.tipo && state.template && typeof state.template.svg === 'string' && state.template.svg) || null,`.
- [ ] **Step 4: Run new file + `tests/app-smoke.test.js` by name; ESLint. Expect PASS.**
- [ ] **Step 5: Commit** `fix(editor): user templates keep the theme drawing`

---

### Task 3: Print class cleanup and free-mode chip (points 8 and 7)

**Files:**
- Modify: `js/editor.js` (lines ~312-315, ~329, ~3086)
- Test: `tests/print-body-class.test.js` (new); `tests/mobile-shell.test.js` (add to the `mode chip` describe, ~455-480)

**Interfaces:**
- Consumes: `window.editor.init()`, `window.editor.initFree(tipo, sfondo)`, `MobileShell.setModeChip(tipo)`.
- Produces: after any `editor.init`/`initFree`, `document.body` has exactly one `print-*` class.

- [ ] **Step 1: Write the failing tests.**
  - `print-body-class.test.js`: `'init invito then biglietto leaves only print-biglietto'`; `'init colora then biglietto leaves only print-biglietto'` (setup as `back-navigation-editor.test.js:11-14`); `'removes print-* classes without touching other body classes'` (add `printing` and `custom` first, both survive).
  - `mobile-shell.test.js`: `'free mode with a fixed format shows Crea libero'`: `editor.initFree('biglietto','#FFF8F0')`, expect chip text `✏️ Crea libero`. `'wizard piece after a free piece shows the format name'`: free piece, then restart the wizard and init a biglietto; expect `📨 Biglietto`. Keep the existing wizard assertion at line ~457.
- [ ] **Step 2: Run by name; expect the invito, colora and free-mode tests to FAIL.** If the "wizard after free" test fails, `freeMode` is not reset on wizard start: reset it where `APP_STATE` is reset for a new wizard session (`js/wizard.js` ~724) and keep the test.
- [ ] **Step 3: Fix.** Replace the fixed class list at ~312-315 with `Array.from(document.body.classList).filter(name => name.startsWith('print-')).forEach(name => document.body.classList.remove(name));`. At ~329 and ~3086 use `setModeChip(state.freeMode ? 'libero' : state.tipo)`.
- [ ] **Step 4: Run both files, `tests/layout-mode.test.js`, `tests/editor-stage.test.js` by name; ESLint. Expect PASS.**
- [ ] **Step 5: Commit** `fix(editor): clear every print class and label free mode`

---

### Task 4: Category chips for user templates in step 2 (point 3)

**Files:**
- Modify: `js/wizard.js` (`renderStep2`, lines ~205-223 and the click wiring), `css/style.css` (reuse the mobile chip rule at ~4030-4034; add `overflow-x: auto; flex-wrap: nowrap` for the row)
- Test: `tests/wizard-user-template-filter.test.js` (new, pattern of `tests/wizard-double-tap.test.js` `openStep`)

**Interfaces:**
- Consumes: `window.getUserTemplates()` (stubbed in tests), existing Colora chip pattern `wizard.js:506-552` (`.colora-filter`, `data-cat`, `card.hidden`).
- Produces: `.user-template-card[data-category]`; a row `.user-template-filter` with one `button.filter-chip[data-category]` per category plus "Tutti", rendered only when there are 2 or more distinct categories (`t.categoria || 'Altro'`). Works on desktop and phone. The `.template-category` tag stays hidden on phone.

- [ ] **Step 1: Write the failing tests** (mobile viewport, stub `getUserTemplates` with 3 templates: 2 "Compleanno", 1 "Altro"):
  - `'renders chips for 2+ categories'`; `'renders no chip row with a single category'`.
  - `'clicking a chip hides cards of other categories'`; `'Tutti shows all cards again'`.
  - `'hiding the selected card clears the selection and disables Avanti'`: select a user card, filter to the other category; expect `APP_STATE.template` null and `#btn-next-2.disabled`.
  - `'card data-index values still match allTemplates after filtering'`: click a visible card; `APP_STATE.template` is the right template.
- [ ] **Step 2: Run by name; expect FAIL (no chips).**
- [ ] **Step 3: Implement** the chip row between the separator and `.user-template-grid`, `data-category` on each user card, click handler toggling `card.hidden`, and the selection clear when the selected card becomes hidden (reuse the existing deselect path used when `APP_STATE.template` is set to null in step 2).
- [ ] **Step 4: Run the new file, `tests/wizard-mobile.test.js`, `tests/wizard-double-tap.test.js` by name; ESLint. Expect PASS.**
- [ ] **Step 5: Commit** `feat(wizard): filter user templates by category`

---

### Task 5: New sticker above the template texts (point 5)

**Files:**
- Modify: `js/editor.js` (`addSticker` ~728, `_createStickerEl` ~755-762), `css/style.css` (`.sticker-el` ~1283)
- Test: `tests/sticker-stacking.test.js` (new)

**Interfaces:**
- Consumes: `window.editor.addSticker(emoji)`, `APP_STATE.stickers[]`.
- Produces: new optional field `z` (number) on sticker data. New sticker gets `z = Math.max(40, ...APP_STATE.stickers.map(s => s.z || 0)) + 1`. Rendering sets the custom property `--sticker-z` on the element; CSS `.sticker-el { z-index: var(--sticker-z, 30); }`. Stickers without `z` (all existing drafts and templates) keep level 30, so they reopen identically. `.sticker-el.dragging` (z-index 100) must still win: do not use an inline `z-index`.

- [ ] **Step 1: Write the failing tests:**
  - `'the first new sticker gets z above the text level'`: `addSticker('A')`; expect `APP_STATE.stickers[0].z === 41` and the element style property `--sticker-z` equals `41`.
  - `'a second sticker stacks above the first'`: `z === 42`.
  - `'a sticker without z gets no custom property'`: render `{id:'old', emoji:'B', x:10, y:10}` through `renderStickers`; expect `getPropertyValue('--sticker-z') === ''`.
  - `'z survives undo and draft copy'`: add, `saveSnapshot` round trip via `undo`/`redo`; expect the `z` kept.
  - code-reading guard: read `css/style.css`, expect the `.sticker-el` rule contains `z-index: var(--sticker-z, 30)` and the `.sticker-el.dragging` rule still has `z-index: 100`. Update the stack comment at ~1282 (existing comment, keep wording otherwise).
- [ ] **Step 2: Run by name; expect FAIL.**
- [ ] **Step 3: Implement** as in Interfaces.
- [ ] **Step 4: Run the new file, `tests/editor-pointer.test.js`, `tests/pointer-drag.test.js`, `tests/export-print-hides-selection-ui.test.js` by name; ESLint. Expect PASS.**
- [ ] **Step 5: Commit** `fix(editor): new stickers stack above template texts`

User check on device: a sticker dropped on the message text covers it and takes the tap; the text stays reachable by moving the sticker. Accepted by SMG-5 DoD ("sticker nuovo sopra i testi").

---

### Task 6: Tab enters text editing on desktop (point 6a)

**Files:**
- Modify: `js/editor.js` (focus handler ~1626-1628; new idempotent keyboard-intent setup, same style as `_attachUndoShortcut`)
- Test: `tests/editor-pointer.test.js` (next to the test at line ~282, same `content.tabIndex = 0` jsdom workaround)

**Interfaces:**
- Consumes: `window.editor.startEditingTextElement(id)` (adds `.editing` before `focus()`).
- Produces: `window.editor._keyboardFocusIntent` boolean. Capture `keydown` with `key === 'Tab'` sets it true; capture `pointerdown` sets it false. Focus handler: if `.editing` return; if intent true call `startEditingTextElement(data.id)`; else `content.blur()`.

- [ ] **Step 1: Write the failing tests:**
  - `'Tab then focus enters editing'`: dispatch `keydown` Tab on `document`, `content.focus()`; expect `document.activeElement === content`, `.editing` and `.selected` on the element.
  - `'pointerdown after Tab cancels the intent'`: Tab, `firePointer(pointerdown)`, `content.focus()`; expect blurred, not editing.
  - Keep `'a single click on a non-editing text does not focus or edit it'` and the double-tap tests green.
- [ ] **Step 2: Run by name; expect the first FAIL.**
- [ ] **Step 3: Implement** as in Interfaces; remove the dead `mousedown` guard at ~1620-1624 only if no test depends on it.
- [ ] **Step 4: Run `tests/editor-pointer.test.js`, `tests/editor-double-tap.test.js`, `tests/pointer-drag.test.js` by name; ESLint. Expect PASS.**
- [ ] **Step 5: Commit** `fix(editor): Tab enters text editing`

---

### Task 7: Page scrolls from the sheet on touch laptops (point 6b)

**Files:**
- Modify: `css/style.css` (after the base `#canvas-wrapper` rule, line ~1033)
- Test: `tests/desktop-touch-action.test.js` (new, helpers `mediaBlock`/`ruleBody` as in `tests/mobile-editor-safe-area.test.js`)

**Interfaces:**
- Produces: `@media (pointer: fine) { #canvas-wrapper:not(.is-zoomed) { touch-action: pan-x pan-y; } }`. Base `#canvas-wrapper` keeps `touch-action: none` (phones and tablets report `pointer: coarse`); the zoomed stage keeps `none`; element rules at ~1301-1309 keep `none`.

- [ ] **Step 1: Write the failing code-reading test:** the `(pointer: fine)` block contains `#canvas-wrapper:not(.is-zoomed)` with `touch-action: pan-x pan-y`; base `#canvas-wrapper` still `touch-action: none`; `.is-zoomed` rule still `none`; the draggable element rule still `none`.
- [ ] **Step 2: Run by name; expect FAIL.**
- [ ] **Step 3: Add the media rule.** Amend `docs/superpowers/specs/2026-11-26-mobile-layout-design.md` (~line 123, "touch-action:none su stage") with one line: fine pointers use `pan-x pan-y` while not zoomed.
- [ ] **Step 4: Run the new file, `tests/mobile-editor-safe-area.test.js`, `tests/stage.test.js` by name; ESLint. Expect PASS.**
- [ ] **Step 5: Commit** `fix(css): allow page scroll from the sheet with a fine pointer`

User check on a real touch laptop (Windows, Chrome, window wider than 760px): vertical swipe starting on the sheet scrolls the page; two-finger pinch at fit may be taken by the browser as a pan: if so, zoom buttons and ctrl+wheel still work.

---

### Task 8: Point 4 decision, full gate, closing

**Files:**
- Modify: `docs/superpowers/specs/2026-11-26-mobile-layout-design.md` (near line ~157)
- Update: `MEMORY.md`, Archivist keyword `theme-kits-delivery-b` (append) and a new `editor-wizard-fixes-smg5` entry; board SMG-5

**Decision (point 4, evidence in the investigation):** pre-delivery-A phone drafts are not corrected. Drafts store no version, sheet width or viewport (`studiomagico_drafts` entries are `{id, nome, updatedAt, state}`; delivery A added no persisted key), the old sheet width depended on window width so some desktop drafts are also affected, and a wrong guess would enlarge correct drafts. User templates share the problem. Data format unchanged.

- [ ] **Step 1:** Add the decision to the spec section (3 lines: decision, reason, no format change).
- [ ] **Step 2:** `gate-runner`: `npx eslint js tests` and full `npx jest`. Expect 0 errors and all suites green.
- [ ] **Step 3:** Final review of the whole diff (`superpowers:requesting-code-review`), with a security pass skipped: no HTTP, auth, tokens or external calls are touched.
- [ ] **Step 4:** Update `MEMORY.md` and Archivist before committing; tick board DoR/DoD boxes that are verified; leave "Provato dall'utente" and "riprodotto" to the user's confirmation. Move SMG-5 to `in-review`.
- [ ] **Step 5: Commit** `docs: record the old phone drafts decision`
