# Wood-table UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the pastel "AI template" look with one wood-table language across every screen, without changing flows, print or the phone layout.

**Architecture:** Approach C from the spec. Task 1 lays a shared layer (`--ui-*` tokens, wood, sticker button, inline SVG icons). Task 2 moves print, canvas and mobile rules verbatim out of `css/style.css` (the only verbatim move; later tasks restyle what they move). Tasks 3-9 then restyle one area each into its own file, deleting that area's old rules in the same task. Task 10 deletes `css/style.css`.

**Tech Stack:** Plain HTML/CSS/JS, no build, globals on `window` (UMD with `module.exports` for Jest where a file is unit-tested), Jest 29 + jsdom, ESLint 9 flat config.

**Spec:** `docs/superpowers/specs/2026-11-30-wood-table-redesign-design.md` (approved 2026-12-01). Board: SMG-9. Branch: `feat/wood-table-redesign`, stacked on `fix/print-a4` (SMG-8, PR #1 not merged yet).

## Global Constraints

- Owner asset sources: `C:\Users\Mara\Workspace\_materiale\lab\Studio Magico\` (`LOGO.png` 602×580, `pedine_home.png` 1041×1024, `legno.jpg` 1024×1024). App copies go in `assets/ui/`.
- No system emoji in UI chrome. Card content is exempt: sticker emoji in the sticker panel grid and emoji inside `js/templates.js` SVG art.
- Keep every existing id and class that JS or tests use (`type-card`, `template-card`, `colora-card`, `path-card`, `#path-*`, `action-btn-*`, `.action-btn-wrap`, `#btn-more`, `#more-menu`, `#more-menu-items`, `#btn-restart`, `#editor-bar*`, `#btn-fullscreen`, `data-tool`, `panel-*`, `mode-*` body classes, `#step1-3`, `.wizard-step`). Add new classes next to them; do not rename.
- New CSS custom properties use the `--ui-` prefix only. Old tokens (`--magic-*`, `--grad-*`, `--rosa` and the other aliases, `--shadow-*`, `--r-*`, `--font-display`, `--font-body`) are never used in new rules and are gone after Task 10.
- UI fonts: Fredoka (titles, labels) and Nunito (running text). Card-text fonts stay loaded and offered: Baloo 2 (default), Quicksand, Pacifico, Fredoka One, Patrick Hand, Caveat, Schoolbell, Bangers, Permanent Marker, Princess Sofia, Sarina.
- Labels: Washi tape → **Nastro**, Carica → **Foto**, Ripristina → **Ripeti**, Salva bozza → **Salva**, Salva template → **Modello**, home "I miei template" → **I miei modelli** (owner, 2026-12-01: a user template is a reusable model offered again in wizard step 2; behaviour unchanged), Esporta PNG → **Immagine**, Cancella → **Cancella tutto**, ⋯ → **Finito!**, ← Ricomincia → **Ricomincia**.
- Print and PNG output must not change: no wood, chrome or pedine in them.
- Code style (owner): English identifiers; no comments except JSDoc on public functions; no new npm dependencies.
- Never `git add` the owner's untracked files: `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/`. Stage explicit paths only.
- Commits: no Co-Authored-By trailer.
- Per-task test runs: `npx jest <named test files>` plus `npx eslint js tests`. The full suite runs only in Task 10 and before push. `--findRelatedTests` finds only tests that `require` a UMD module (`ui-icons`, `mini-sheet`, `pedina-tap`, `stage`, …): for `wizard.js`, `editor.js`, `tools.js` and `mobile-shell.js` it selects 0 tests, because `loadApp` tests `eval` the scripts and code-reading tests read files through `fs`. So each task's Run step **names** every `loadApp` test that covers a screen the task touches and every code-reading test that reads a file the task touches. Sets (grep of `tests/` at `e207b1a`; a task adds the sets of every area it touches, plus its own new tests):
  - boot (any change to `index.html` or a script): `tests/app-smoke.test.js`, `tests/helpers/load-app.test.js`.
  - home and screen navigation: `tests/back-navigation.test.js`.
  - wizard: `tests/wizard-double-tap.test.js`, `tests/wizard-mobile.test.js`, `tests/wizard-user-template-filter.test.js`, `tests/background-tool-template-isolation.test.js`, `tests/back-navigation.test.js`.
  - colora, drafts, my templates, free setup: `tests/back-navigation.test.js`, `tests/wizard-double-tap.test.js` (`.colora-card`), `tests/user-template-svg.test.js`, `tests/back-navigation-editor.test.js`.
  - modals and confirm dialog: `tests/back-navigation-editor.test.js`, `tests/mobile-shell.test.js`.
  - editor (top bar, tray, tools, panels, canvas): `tests/mobile-shell.test.js`, `tests/panel-close-rule.test.js`, `tests/back-navigation-editor.test.js`, `tests/back-navigation.test.js`, `tests/editor-double-tap.test.js`, `tests/editor-pointer.test.js`, `tests/brush-pointer.test.js`, `tests/editor-stage.test.js`, `tests/print-body-class.test.js`, `tests/print-layout-editor.test.js`, `tests/sticker-stacking.test.js`.
  - code-reading, by the file they read (before Task 2 all read `style.css`): `base` → `tests/base-css.test.js`; `print` → `tests/print-css.test.js`, `tests/export-print-hides-selection-ui.test.js`; `canvas` → `tests/sticker-stacking.test.js`, `tests/desktop-touch-action.test.js`; `mobile` → `tests/mobile-editor-safe-area.test.js`, `tests/mobile-editor-prevents-min-height-overflow.test.js`; `style` (until Task 5) then `wizard` → `tests/wizard-user-template-filter.test.js`; `wizard` (from Task 6) → `tests/wizard-css.test.js`.
- "Verbatim" applies only to the Task 2 move into `print.css`, `canvas.css` and `mobile.css`. When Tasks 5-9 move a rule out of `mobile.css` or `canvas.css` into an area file, they restyle it in the same step: `--ui-*` tokens only, no literal colour in `box-shadow`, no legacy token, same media string.
- Print and PNG export stay identical (spec line 142): every custom property that `#card-canvas`, the elements drawn on the sheet or the print rules read survives Task 10, or its value is inlined unchanged. Today `#card-canvas` reads `--sheet-paper` (`#FFF8F0`) and `--r-md` (`20px`); html2canvas exports with `backgroundColor: null` (`exportPNG`, `js/editor.js`), so the sheet colour is in the PNG.
- Shared rules have one owner. A rule that two screens share goes to the task named in its task's Files list; anything still in `style.css` at Task 10 goes to Task 10.
- Icons ship as the inline JS module `UiIcons` (spec line 138 says "one SVG sprite"; builder's call: same pictures, no extra request, unit-testable). Reported to the owner; if vetoed, swap the module for a sprite later, the icon names stay.
- Serving for visual checks: run any static server from the repo root (e.g. `npx --yes http-server -p 8080 -c-1`). `file://` does not work, because the colouring gallery fetches `colouring_pages/index.json`.

## Review Focus

1. **Wood leaking into print.** `body` gets a wood background in Task 1. A print without `background: none` puts wood on the A4 sheet. Pinned in Task 1 (`base.css print override`).
2. **Phone landscape (height ≤ 500 px) with side dock.** The top bar (Home, Undo, Redo, fullscreen, Finito!) and the Finito tray must fit, with nothing hidden behind the dock or the notch. Task 8 visual check at 844×390, plus the safe-area tests kept green in `tests/mobile-editor-safe-area.test.js`.
3. **User templates with `svg: null` or an old saved shape** in wizard step 2/3. The miniature falls back to `background` and still shows text. Pinned in Task 5 (`renders a user template without svg`) and Task 6 (`falls back to one full-sheet zone`).
4. **Very long text in the step 3 live preview.** The text must stay clipped inside its zone and never stretch the miniature. Pinned in Task 6 (code-reading test on `.mini-sheet-zone` `overflow: hidden`).
5. **Double tap and keyboard on the new cards and pedine.** Double tap on `type-card`/`template-card`/`colora-card` still advances. Enter/Space on a pedina opens its path (native `<button>` activation fires `click`; no test of ours, Task 4). Under `prefers-reduced-motion` it opens immediately. Kept by the existing `wizard-double-tap` tests, and pinned in Task 4 (`PedinaTap` tests).

---

## File map

| File | Role | Created in |
|---|---|---|
| `assets/ui/wood.jpg`, `logo.png`, `pedina-wizard.png`, `pedina-colora.png`, `pedina-free.png`, `icon-drafts.png`, `icon-templates.png` (7 images) | app images | T1 |
| `js/ui-icons.js` | inline SVG icon set (`window.UiIcons`) | T1 |
| `js/mini-sheet.js` | miniature sheet markup and text zones (`window.MiniSheet`) | T5 |
| `js/pedina-tap.js` | swing-then-open behaviour (`window.PedinaTap`) | T4 |
| `css/base.css` | `--ui-*` tokens, reset, wood, typography, sticker button, slip, icons, shared chrome | T1, T3 |
| `css/canvas.css` | `#canvas-wrapper`, zoom controls, `#card-canvas`, `.ratio-*`, `.canvas-text` and everything drawn on the card | T2 (T9 restyles the wrapper and removes the old look) |
| `css/print.css` | printing / exporting-png states and `@media print` | T2 |
| `css/mobile.css` | the two mobile `@media` blocks and the mobile-shell defaults | T2 |
| `css/home.css`, `css/wizard.css`, `css/gallery.css`, `css/editor.css` | per-area styles | T4, T5, T7, T8 |
| `tests/helpers/read-css.js` | `readCss(name)` for code-reading tests | T1 |
| `tests/helpers/emoji.js` | `findEmoji(text)` | T1 |

`index.html` stylesheet order, final state: `base`, `canvas`, `home`, `wizard`, `gallery`, `editor`, `mobile`, `print`. `style.css` sits right after `base` until Task 10 removes it. A task links only files that exist after it: Task 2 links `canvas`, `mobile`, `print`; Tasks 4, 5, 7 and 8 each add their own file's link in its final position. Script order: add `ui-icons.js` first among local scripts, then `mini-sheet.js` and `pedina-tap.js` right before `wizard.js`.

---

### Task 1: Shared layer — assets, tokens, wood, sticker button, icons

**Files:**
- Create: `assets/ui/*` (7 images), `js/ui-icons.js`, `css/base.css`, `tests/helpers/read-css.js`, `tests/helpers/emoji.js`, `tests/ui-icons.test.js`, `tests/base-css.test.js`, `assets/ui/ICONS-LICENSE.txt`
- Modify: `index.html` (font link, `base.css` link before `style.css`, `ui-icons.js` script), `eslint.config.js` (readonly global `UiIcons`)

**Interfaces:**
- Produces:
  - `UiIcons.svg(name: string, extraClass?: string) => string`: inline `<svg class="ui-icon ui-icon-<name> [extraClass]" viewBox="0 0 256 256" aria-hidden="true" focusable="false">…</svg>`. Throws `Error('Unknown icon: <name>')` for a name not in the set.
  - `UiIcons.names: string[]`.
  - `UiIcons.hydrate(root: ParentNode) => void`: replaces every `[data-icon]` element's content with `UiIcons.svg(el.dataset.icon)`.
  - CSS classes `.ui-sticker` (sticker button), `.ui-sticker-icon-only`, `.ui-slip` (paper slip with tape), `.ui-icon`.
  - `readCss(name) => string` (comment-stripped `css/<name>.css`); `findEmoji(text) => string[]` (matches of `/\p{Extended_Pictographic}/gu`).

- [ ] **Step 1: Prepare the images (one-off, tool not committed).** Copy `legno.jpg` → `assets/ui/wood.jpg` and `LOGO.png` → `assets/ui/logo.png`. Split `pedine_home.png` into its three pieces using the alpha channel (column gaps between pieces). Crop each to its bounding box plus 8 px transparent margin and save as `pedina-wizard.png` (hat), `pedina-colora.png` (brush and pot) and `pedina-free.png` (pencil on paper). Check: each PNG is RGBA and about 290 px wide. Also prepare the two 3D icons of the secondary home buttons from the owner's `bozza.png` → `assets/ui/icon-drafts.png` and `preferiti.png` → `assets/ui/icon-templates.png` (both 1024×1024 on an opaque white background): make the background transparent by flood-filling near-white from the image border (the paper in `bozza.png` is cream and must stay opaque; keep the soft contact shadow as semi-transparent if feasible, otherwise drop it), crop to the bounding box plus 8 px margin, resize to 160 px on the longest side. Check: both are RGBA, the corners are fully transparent, no white halo on the wood background.

- [ ] **Step 2: Write the failing tests** `tests/ui-icons.test.js`:
  - `every name renders an svg with its class`: for each `UiIcons.names` entry, `svg(n)` contains `class="ui-icon ui-icon-${n}"` and `aria-hidden="true"`.
  - `unknown name throws`: `expect(() => UiIcons.svg('nope')).toThrow('Unknown icon: nope')`.
  - `hydrate fills data-icon elements`: `<span data-icon="house"></span>` → contains `svg.ui-icon-house`.
  - `names cover the plan's icon list`: `expect(UiIcons.names).toEqual(expect.arrayContaining(REQUIRED))`, where REQUIRED is the list in Step 3.

  `tests/base-css.test.js`:
  - `body uses the wood image`: the `body` rule contains `url("../assets/ui/wood.jpg")` and `background-repeat: repeat`.
  - `print removes the wood`: inside `@media print`, `body` has `background:\s*none\s*!important`.
  - `no legacy tokens`: `readCss('base')` matches no `var\(--(magic|grad|rosa|giallo|menta|blu|viola|arancio|dark|crema|sh-|shadow-|r-|font-display|font-body)`.
  - `sticker has a soft shadow, not a black outline`: the `.ui-sticker` rule has `box-shadow`; its `border` colour is not `#000`/`black`/`var(--ui-ink)`.

- [ ] **Step 3: Run them.** `npx jest tests/ui-icons.test.js tests/base-css.test.js`. Expected: FAIL (modules and files missing).

- [ ] **Step 4: Implement `js/ui-icons.js`.** Same UMD shape as `js/stage.js` L2/L474-475. Path data is taken from Phosphor Icons **duotone** (MIT, https://github.com/phosphor-icons/core, `assets/duotone/<name>-duotone.svg`). The 20%-opacity background shape gets class `ui-icon-duo`, the outline shape `ui-icon-line`; both use `currentColor` (the CSS gives `.ui-icon-duo` the accent colour). Copy the MIT licence text into `assets/ui/ICONS-LICENSE.txt`. Required names (Phosphor name = our name): `house, arrow-counter-clockwise, arrow-clockwise, check-fat, printer, floppy-disk, star, image, arrows-counter-clockwise, trash, sticker, text-aa, tape, paint-brush, shapes, paint-roller, camera, corners-out, corners-in, notebook, x, arrow-left, arrow-right, arrow-down, arrow-down-right, arrow-up-right, paint-bucket, eraser, check-circle, x-circle, play, hourglass, paw-print, pizza, heart, sparkle, confetti, globe, cake, tree-evergreen, rocket, horse, tree, car, magic-wand, file, ruler, upload-simple, palette, gradient`.

- [ ] **Step 5: Implement `css/base.css`.**
  - `:root` `--ui-*` tokens. Starting values from the pedine and the logo: ink `#2B2A3A`, ink-soft `#5C5A6E`, paper `#FFFDF8`, sticker `#FFFBF3`, rim `#EFE6D6`, blue `#7FB3E6`, purple `#6B5BC4`, yellow `#F2C14E`, mint `#7FD8B5`, pink `#F28AB2`, red `#E5604D`. Also radii, three shadows (rest, lift, press: warm brown `rgba(92,64,32,…)`, never coloured glows) and `--ui-font-title: 'Fredoka'`, `--ui-font-text: 'Nunito'`.
  - `body`: wood background, font Nunito, colour ink.
  - `@media print { body { background: none !important; } }`.
  - `.ui-sticker`: pill; rest/hover (lift)/active (press) states; `:focus-visible` ring; min 44 px touch target.
  - `.ui-slip`: white sheet, tape strip via `::before`.
  - `.ui-icon` sizing.
  - `@media (prefers-reduced-motion: reduce)` drops transforms.

- [ ] **Step 6: Wire `index.html`.** Add `Fredoka:wght@400;500;600;700` and `Nunito:wght@400;600;700` to the Google Fonts URL, keeping every existing family. Link `css/base.css` before `css/style.css`. Add `<script src="js/ui-icons.js">` as the first local script. Add `UiIcons` to the eslint readonly globals.

- [ ] **Step 7: Run tests and lint.** `npx jest tests/ui-icons.test.js tests/base-css.test.js tests/helpers/load-app.test.js` and `npx eslint js tests`. Expected: PASS. Note: `load-app.test.js` mocks only files matching `/[\\/]js[\\/][a-z]+\.js$/`; `ui-icons.js` is hyphenated, which is fine.

- [ ] **Step 8: Commit.** `git add assets/ui js/ui-icons.js css/base.css index.html eslint.config.js tests/helpers/read-css.js tests/helpers/emoji.js tests/ui-icons.test.js tests/base-css.test.js` and commit `feat(ui): wood-table base layer, sticker button, inline icon set (SMG-9)`.

---

### Task 2: Move print, canvas and mobile rules verbatim

Pure move, zero visual change. This isolates the risky rules before any restyle.

**Files:**
- Create: `css/print.css`, `css/canvas.css`, `css/mobile.css`
- Modify: `css/style.css` (rules removed), `index.html` (link only the three new files, in their final positions: `base`, `style`, `canvas`, `mobile`, `print`; later tasks add their own links), and the tests: `print-css`, `export-print-hides-selection-ui`, `sticker-stacking`, `desktop-touch-action`, `mobile-editor-safe-area`, `mobile-editor-prevents-min-height-overflow` (switch to `readCss(...)`)

**Interfaces:**
- Produces: the three files below, the same selectors as today.

Move by banner title (line numbers at `ee250cb`, they shift as you go):
- **print.css**, in this order: "Stato printing" (2340-2368); "Stato exporting-png" (2996-3039); the `body.printing` rules inside "FOTO" (4451-4455) and "FORME" (4558-4561); then "Print stylesheet" `@media print` (2369-2541) last. `print-css.test.js` reads screen rules before `@media print` and print rules after it.
- **canvas.css**: from "Editor", every rule from `#canvas-wrapper` to `.canvas-text` (about 1021-1112; find them by selector, not by line): `#canvas-wrapper`, `#canvas-wrapper.is-zoomed`, the `@media (pointer: fine)` block, `.zoom-controls`, `.zoom-indicator`, `.zoom-button`, `#card-canvas`, `.ratio-*`, `.canvas-text`; "Sticker sul canvas"; "Tool TESTO LIBERO"; "Tool WASHI TAPE"; "Tool COLORE"; the element rules of "FOTO" and "FORME". Panels and toolbar stay in `style.css`.
- **mobile.css**: the top-level mobile-shell defaults (3284-3383), the block `@media screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)` (3385-4146) and the block `@media screen and (orientation: landscape) and (max-height: 500px)` (4148-4225). Keep the media strings byte-identical; the tests search for them.

- [ ] **Step 1 (controller, before any edit): baseline screenshots.** Use the browser agent on the served app at commit `ee250cb` plus Task 1. Take print-emulated screenshots (`page.emulateMedia({ media: 'print' })`) of the editor for biglietto, invito, segnalibro, certificato and striscione. Also take normal screenshots of the editor at 1280×800, 390×844 and 844×390. Also save the PNG export (`.action-btn-export`, "Esporta PNG", `exportPNG()` in `js/editor.js`; keep the downloaded file) of the same five formats. Every print screenshot and every PNG export has one sticker and one text on the sheet, so the comparison covers the elements drawn on the card. Save them to `%TEMP%/sm-baseline/`.
- [ ] **Step 2: Move the rules** and repoint each test to `readCss('print'|'canvas'|'mobile')`. `desktop-touch-action` reads `canvas`. `sticker-stacking` reads `canvas`. The two mobile tests read `mobile`. In `mobile-editor-safe-area`, the check "rest of file has no `safe-area-inset`" now applies to `mobile.css` minus its two blocks: the defaults section has none.
- [ ] **Step 3: Run.** `npx jest tests/print-css.test.js tests/export-print-hides-selection-ui.test.js tests/sticker-stacking.test.js tests/desktop-touch-action.test.js tests/mobile-editor-safe-area.test.js tests/mobile-editor-prevents-min-height-overflow.test.js tests/wizard-user-template-filter.test.js tests/app-smoke.test.js tests/helpers/load-app.test.js` + lint. Expected: PASS.
- [ ] **Step 4 (controller): compare screenshots** against the baseline. Expected: identical (pixel diff 0 or anti-aliasing only).
- [ ] **Step 5: Commit** `refactor(css): move print, canvas and mobile rules to their own files (SMG-9)`.

---

### Task 3: Shared chrome — header, step bar, dialogs, modals, toasts

**Files:**
- Modify: `css/base.css` (add chrome), `css/style.css` (delete "Reset minimo", "Header", "Step bar", "Dialog di conferma", "Modal Salva come template", "Modal piccolo", "Toast"; from "Responsive" `@media (max-width: 760px)` (3210-3282) the `.app-header`, `.step-label`, `.step`, `.step-line`, `.modal*` and `.toast` rules; the step-bar hide rule `body.mode-menu .step-bar, … body.mode-editor-colora .step-bar { display: none; }` inside "Schermata MENU principale" (325-332) **moves** to `base.css` next to the step bar, because Task 4 deletes that banner), `index.html` (header, step bar, modals incl. the save-template radios ~254-334), `js/wizard.js` (`updateStepBar`), `js/editor.js` (`_showToast`, toast callers, boot hydrate), `js/mobile-shell.js` (`decorateSheet` close ✕, `wireFullscreen` ⛶/⤡), `js/ui-icons.js` (add `envelope-simple`, `envelope-open`, `flag-banner`, `certificate`, `bookmark-simple`, same Phosphor duotone source as Task 1)
- Test: `tests/chrome-no-emoji.test.js` (new), `tests/mobile-shell.test.js`, `tests/ui-icons.test.js` (add the five names to REQUIRED)
- Not in this task: `_TIPO_LABELS` (editor.js `_TIPO_LABELS:`) keeps its `emoji` key; Task 7 replaces it together with its readers in `_renderMyTemplatesGrid` / `_renderDraftsGrid` (smaller diff than rewriting the readers here; the grids never render "undefined" in between).

**Interfaces:**
- Consumes: `UiIcons.svg`, `UiIcons.hydrate`, `.ui-sticker` (T1).
- Produces: `editor._showToast(message: string, duration?: number, iconName?: string)`. The icon is rendered before the text; the existing callers pass the icon instead of the emoji prefix (✅→`check-circle`, ❌→`x-circle`, 🗑️→`trash`, 💾→`floppy-disk`, ▶️→`play`, ⏳→`hourglass`, 🖼️→`image`).
  - Save-template modal radios (`#modal-save-template`, static in `index.html`): each `.modal-radio-emoji` span keeps its class, loses its emoji and gets `data-icon`. `input[name="tpl-categoria"]`: Compleanno `cake`, Natale `tree-evergreen`, Animali `paw-print`, Spazio `rocket`, Unicorno `horse`, Altro `sparkle`. `input[name="tpl-tipo"]`: biglietto `envelope-simple`, striscione `flag-banner`, certificato `certificate`, segnalibro `bookmark-simple`. `envelope-open` is for invito (Task 7).

- [ ] **Step 1: Write the failing test** `tests/chrome-no-emoji.test.js`, using `loadApp` at 1280×800 and at 390×844:
  - `header has the logo image and no emoji`: `#header-logo img[src$="assets/ui/logo.png"]` exists; `findEmoji(header.textContent)` is `[]`.
  - `step bar steps are stickers`: after `wizard.goToStep(2)`, every `.step-bar .step` has class `ui-sticker` and exactly one has `active` (fails today: `updateStepBar` renders plain `step`).
  - `toast shows an icon, not an emoji`: `editor._showToast('Salvato', 100, 'check-circle')` → `.toast svg.ui-icon-check-circle` exists; `findEmoji(toast.textContent)` is `[]`.
  - `save-template radios show icons`: in `#modal-save-template`, the label of each of the 6 `input[name="tpl-categoria"]` and 4 `input[name="tpl-tipo"]` contains `svg.ui-icon-<name>` (names in Interfaces); `findEmoji` on each label is `[]` (fails today: the static radios carry 🎂🎄🐾🚀🦄✨ and 📨🎉🏆🔖).
  - `save modals have no emoji`: `#modal-save-template`, `#modal-save-draft`.
  - `step bar hidden outside the wizard`: `readCss('base')` contains the `body.mode-menu .step-bar` hide rule with `display:\s*none`, and `readCss('style')` no longer does.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Header: `#header-logo` becomes the logo sticker (`<img src="assets/ui/logo.png" alt="Studio Magico">`). The `.logo-text` and both `.logo-icon` spans are removed. The click handler stays.
  - Step bar: three small `.ui-sticker`s; `.active` is lifted.
  - Dialogs, modals and toast use the paper/sticker language. Static emoji in `index.html` become `<span data-icon="…">`, hydrated once at boot (call `UiIcons.hydrate(document)` from the existing `DOMContentLoaded` path in `editor.js`).
  - The sheet-close ✕ and the fullscreen glyphs become `x`, `corners-out` and `corners-in`. Update the `mobile-shell.test.js` assertions that read those glyphs to check the icon class.
- [ ] **Step 4: Run.** `npx jest tests/chrome-no-emoji.test.js tests/ui-icons.test.js tests/base-css.test.js tests/mobile-shell.test.js tests/back-navigation-editor.test.js tests/back-navigation.test.js tests/panel-close-rule.test.js tests/wizard-double-tap.test.js tests/wizard-mobile.test.js tests/wizard-user-template-filter.test.js tests/background-tool-template-isolation.test.js tests/app-smoke.test.js tests/helpers/load-app.test.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** with the browser agent at 1280×800, 390×844 and 844×390: header, step bar, a toast, the clear-all dialog, both save modals.
- [ ] **Step 6: Commit** `feat(ui): wood-table header, step bar, dialogs, modals, toasts (SMG-9)`.

---

### Task 4: Home with the three pedine

**Files:**
- Create: `js/pedina-tap.js`, `css/home.css`, `tests/pedina-tap.test.js`, `tests/home-screen.test.js`
- Modify: `index.html` (`#screen-menu` markup, scripts, link), `js/editor.js` (`_setupMenuScreen` L3131), `css/style.css` (delete "Schermata MENU principale" and "Bottoni extra nel menu principale"; the step-bar hide rule inside it already moved to `base.css` in Task 3; from "Responsive" `@media (max-width: 760px)` the `#screen-menu`, `.menu-subtitle`, `.menu-paths`, `.path-card`, `.path-emoji`, `.path-name` rules), `eslint.config.js` (global `PedinaTap`)

**Interfaces:**
- Produces: `PedinaTap.bind(button: HTMLElement, onOpen: () => void, options?: { delayMs?: number, prefersReducedMotion?: () => boolean }) => void`.
  - On click: if reduced motion, call `onOpen()` at once. Otherwise add class `is-swinging` and call `onOpen()` after `delayMs` (default 450). A second click while swinging is ignored. The class is removed when it opens.
  - Default `prefersReducedMotion` reads `matchMedia('(prefers-reduced-motion: reduce)').matches` inside `try/catch`; a throw or a missing `matchMedia` returns `false`. Note: the `load-app` helper's `evaluateMediaQuery` throws on `prefers-*`, so with the default the `loadApp` click path swings and opens after 450 ms. Unit tests still pass the option.
  - Later `loadApp` tests (Tasks 6, 7, 10 and any other) reach a screen by calling `editor._showWizard()`, `_showColora()`, `_showScreenFree()`, `_showDrafts()` or `_showMyTemplates()` directly. A test that must click a pedina uses `jest.useFakeTimers()` and advances 450 ms.

- [ ] **Step 1: Write the failing tests.**
  - `tests/pedina-tap.test.js` (jest fake timers):
    - `swings then opens after 450 ms`: class `is-swinging` is present right after the click; `onOpen` is not called at 449 ms and is called once at 450 ms; the class is gone afterwards.
    - `second click while swinging is ignored`: `onOpen` is called once.
    - `reduced motion opens at once, no class`.
    - `default options survive a throwing matchMedia`: `window.matchMedia = () => { throw new Error('x'); }`; `bind(button, onOpen)` with no options; click → `is-swinging` present, `onOpen` called once at 450 ms.
    - No keyboard test: Enter/Space on a `<button>` fires `click` natively; nothing of ours to test.
  - `tests/home-screen.test.js` (`loadApp` 1280×800):
    - `three pedine images`: `#path-wizard img[src$="pedina-wizard.png"]`, `#path-colora img[src$="pedina-colora.png"]`, `#path-free img[src$="pedina-free.png"]`, each with an `alt`.
    - `one word each`: `.path-name` texts are `['Magia Wizard', 'Colora', 'Foglio libero']`; `.path-desc` and `.path-emoji` are gone.
    - `extras are stickers`: `#path-drafts` and `#path-my-tpls` have class `ui-sticker` and contain `img[src$="icon-drafts.png"]` / `img[src$="icon-templates.png"]` (3D icons, `alt=""` because the label is next to them); their `.menu-extra-text` texts are `Riprendi bozza` / `I miei modelli`; the counters `#drafts-count` and `#my-tpls-count` still exist.
    - `no emoji on home`: `findEmoji(#screen-menu.textContent)` is `[]`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Markup as in the spec sketch: the title "Cosa creiamo oggi?", the three `button.path-card.pedina` with `<img>` and `.path-name`, and the extras at the bottom.
  - In `_setupMenuScreen`, `PedinaTap.bind(...)` replaces the direct click handlers for the three paths.
  - CSS: hover lifts and plays the bell swing (`transform-origin` at the base), and the shadow ellipse under the pedina widens while lifted. Pedina width is `clamp(110px, 18vw, 150px)`. Below 760 px the pedine stay in one row when they fit, otherwise they stack. Under `@media (prefers-reduced-motion: reduce)` there is no swing animation; hover keeps a plain lift (spec line 59).
  - `index.html`: link `css/home.css` right after `css/canvas.css`.
- [ ] **Step 4: Run.** `npx jest tests/pedina-tap.test.js tests/home-screen.test.js tests/back-navigation.test.js tests/wizard-user-template-filter.test.js tests/app-smoke.test.js tests/helpers/load-app.test.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** at the three viewports against `home.jpg`, including hover and tap.
- [ ] **Step 6: Commit** `feat(home): three pedine on the wood table (SMG-9)`.

---

### Task 5: Wizard steps 1-2 — miniature sheets

**Files:**
- Create: `js/mini-sheet.js`, `css/wizard.css`, `tests/mini-sheet.test.js`
- Modify: `js/wizard.js` (`FORMATS` L13-19, `renderStep1` L72, `renderCardParts` L166, `renderStep2` L182; the user-template filter chips L222/L224 drop the `colora-filter` class and get `ui-sticker`, keeping `filter-chip`), `js/mobile-shell.js` (`chipLabel`), `css/style.css` (delete the "Wizard" general rules 633-668 — `#wizard`, `.wizard-step`, `.wizard-step.active`, `@keyframes fadeUp`, `.step-title`, `.step-subtitle` — which move to `wizard.css`, restyled; delete "Wizard" Step 1 + Step 2 parts, "Wizard step 2 — separatore e card template utente"; from "Sezione COLORA" **move** `.user-template-filter`, `.user-template-filter .filter-chip` and `#wizard .user-template-card[hidden]` (about 4271-4283) to `wizard.css`; from "Responsive" `@media (max-width: 760px)` the `#wizard` and `.user-tpls-separator*` rules), `css/mobile.css` (move the wizard step 1-2 rules of the mobile block into `wizard.css` under the same media query string, restyled with `--ui-*` tokens per Global Constraints), `tests/mobile-shell.test.js` (mode chip strings), `tests/wizard-user-template-filter.test.js` (`readCss('wizard')`), `tests/wizard-mobile.test.js` (step 1-2 assertions to the MiniSheet markup), `index.html` (link `css/wizard.css` after `home.css`; `<script src="js/mini-sheet.js">` right before `wizard.js`), `eslint.config.js` (global `MiniSheet`)
- `.step-title` / `.step-subtitle` are also used on `#screen-free` and `#screen-colora`; `wizard.css` keeps them unscoped and Task 7 overrides per screen only if needed. The `:is(#wizard, #screen-colora)` rules of `mobile.css` belong to Task 6.

**Interfaces:**
- Consumes: `SheetStage.sheetReferenceSize(cardType)` (`js/stage.js` L82).
- Produces (`window.MiniSheet`, UMD): the wrapper of `js/stage.js` (IIFE from L1, export at L474-475), except that `SheetStage` is resolved **at call time** inside each function (`isCommonJs ? require('./stage.js') : root.SheetStage`), never captured at load as stage.js L3 does: `mini-sheet.js` loads before `stage.js` in `index.html`.
  - `aspectRatio(format: string): { width: number, height: number }`, the reference size from SheetStage.
  - `textZones(svg: string | null): Array<{ fields: string[], left: number, top: number, width: number, height: number }>`. Percentages of the viewBox, read from `rect[data-text-zone]` (`fields` = value split on `|`), in document order. Returns `[]` for null or empty input.
  - `render({ format, svg?, background?, texts?, fields?, font? }): string`. Returns `<div class="ui-slip mini-sheet-slip"><div class="mini-sheet" style="aspect-ratio: W / H; background: …">…</div></div>`. The tape is the `.ui-slip::before` of `base.css` (one tape object for wizard and gallery, spec line 77): `wizard.css` adds no tape rule and only sets `.mini-sheet-slip { padding: 0; }`. The art and text layers live inside `.mini-sheet`, so its `overflow: hidden` (Task 6) never clips the tape.
    - The art comes as `<img class="mini-sheet-art" alt="" src="data:image/svg+xml;charset=utf-8,…">`, never inline: inline copies would duplicate the template's gradient ids and break the editor canvas. Add `xmlns="http://www.w3.org/2000/svg"` when missing.
    - A text layer is added only when `texts` is given (Task 6).
  - `FORMATS` entries become `{ id, nome }`, with the emoji removed. The mode chip shows just `nome`.

- [ ] **Step 1: Write the failing tests** `tests/mini-sheet.test.js`:
  - `aspect ratio per format`: striscione `{900, 225}`, segnalibro `{220, 660}`, biglietto `{700, 466.67}` (toBeCloseTo).
  - `text zones of the certificato Compleanno template`: `textZones(TEMPLATES.certificato[0].svg)` has 3 zones with fields `['premiato']`, `['motivazione']`, `['firmato_da']`, all percentages within 0-100.
  - `text zones of a biglietto`: one zone with fields `['a_chi','messaggio','firma']`.
  - `art is an img data uri, never inline svg`: `render({format:'biglietto', svg: TEMPLATES.biglietto[0].svg})` contains `<img class="mini-sheet-art"` and no `<svg`.
  - `renders a user template without svg` (Review Focus 3): `render({format:'invito', svg:null, background:'linear-gradient(…)'})` has no `<img` and has the background in its style.
  - `uses the shared slip and tape`: the root element of `render({format:'biglietto'})` has classes `ui-slip` and `mini-sheet-slip`; `readCss('wizard')` has no `::before` rule containing `mini-sheet`.
  - `resolves SheetStage at call time` (`loadApp` 1280×800, which `window.eval`s the scripts in page order, so `mini-sheet.js` runs before `stage.js`): `window.MiniSheet.aspectRatio('biglietto')` returns `{700, 466.67}`.
  - In `tests/wizard-double-tap.test.js` (existing), the format and theme double-tap tests must still pass unchanged.
  - `tests/wizard-mobile.test.js` (existing, update): step 1 `.card-thumb .type-emoji` → `.type-card .mini-sheet`, `.type-name` still not empty; step 2 `.card-thumb` → `.template-card .mini-sheet`, `.template-name` still equals `nome`; the `--card-bg` check → the `.mini-sheet` inline style contains the template `background`. Steps 1-2 keep the `.type-name` / `.template-name` classes for the names.
  - `tests/wizard-user-template-filter.test.js` (existing, update): the stylesheet test reads `readCss('wizard')`; chip queries stay on `.user-template-filter .filter-chip` and pass unchanged.
  - `tests/mobile-shell.test.js` mode chip: expects `'Biglietto'`, `'Invito'`, `'Striscione'`, and `'Crea libero'`, `'Colora'` (free-mode labels also lose their emoji).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Step 1: each `type-card` holds `MiniSheet.render({format})` (blank white, tape) and the name under it, slightly tilted per `:nth-child`.
  - Step 2: `renderCardParts` uses `MiniSheet.render({ format: APP_STATE.tipo, svg: t.svg, background: t.background })`; the ⭐ for user templates becomes `UiIcons.svg('star')`, and the `template-badge` and delete button use icons.
  - Subtitles lose their emoji. The nav buttons are stickers with `arrow-left` / `arrow-right` icons.
- [ ] **Step 4: Run.** `npx jest tests/mini-sheet.test.js tests/wizard-double-tap.test.js tests/wizard-mobile.test.js tests/wizard-user-template-filter.test.js tests/background-tool-template-isolation.test.js tests/back-navigation.test.js tests/mobile-shell.test.js tests/mobile-editor-safe-area.test.js tests/mobile-editor-prevents-min-height-overflow.test.js tests/app-smoke.test.js tests/helpers/load-app.test.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** of steps 1-2 at the three viewports, with a saved user template present.
- [ ] **Step 6: Commit** `feat(wizard): format and theme choice as miniature sheets (SMG-9)`.

---

### Task 6: Wizard step 3 — paper strips and live preview

**Files:**
- Modify: `js/mini-sheet.js`, `js/wizard.js` (`renderStep3` L360, input handler L421-425), `css/wizard.css`, `css/style.css` (delete the "Step 3 testi" and nav-button parts of "Wizard"; from "Responsive" `@media (max-width: 760px)` the `.form-container` rule), `css/mobile.css` (step 3 mobile rules → `wizard.css`; also **every** `:is(#wizard, #screen-colora)` / `:is(#screen-colora, #wizard)` rule of the mobile block — `.step-title`, `.step-subtitle`, `.nav-buttons` with its `env(safe-area-inset-bottom, 0px)`, `.nav-buttons .btn`, `.nav-buttons .btn-primary`, `.colora-filter` — moves to `wizard.css` under the same media string, keeping both ids in the selector, restyled with `--ui-*` tokens; Task 7's `gallery.css` does not repeat them)
- Test: `tests/mini-sheet.test.js`, `tests/wizard-live-preview.test.js` (new), `tests/wizard-css.test.js` (new), `tests/wizard-mobile.test.js` (step 3 assertion)

**Interfaces:**
- Produces:
  - `MiniSheet.render(...)` with `texts` adds `<div class="mini-sheet-zone" style="left:%;top:%;width:%;height:%">`, one per zone, each with `<span class="mini-sheet-line" data-field="<field>">` per field, text escaped. With no zones it falls back to one zone `{ fields, left: 10, top: 10, width: 80, height: 80 }`.
  - `MiniSheet.updateTexts(root: ParentNode, texts: Record<string,string>) => void`: sets `textContent` of each `.mini-sheet-line[data-field]` under `root` (never bare `[data-field]`: the step 3 inputs carry `data-field` too).
  - Step 3 preview container: the existing `div.sheet-preview` in `renderStep3` (L366-369, rendered only when `APP_STATE.template` is set) keeps its class and drops `template-card`, `getCardStyle` and `renderCardParts`. It wraps one `MiniSheet.render({ format: APP_STATE.tipo, svg: chosenTemplate.svg, background: chosenTemplate.background, texts: APP_STATE.testi, fields: CAMPI_PER_TIPO[tipo] ids, font: APP_STATE.font })` output. The form inputs also carry `data-field`, so the live-preview test must query `.sheet-preview [data-field]`, never bare `[data-field]`. The font picker sets `font-family` on `.sheet-preview .mini-sheet`.

- [ ] **Step 1: Write the failing tests.**
  - `mini-sheet`: `places each field in its zone` (certificato: the `premiato` line sits inside the first zone div). `falls back to one full-sheet zone` (svg null, fields `['a','b']` → one zone at 10/10/80/80 with two lines). `escapes text` (`<b>` is rendered as text). `updateTexts leaves other data-field elements alone`: a root holding the render output and an `<input data-field="a" value="x">` → after `updateTexts(root, {a: 'y'})` the line reads `y` and the input value is still `x`.
  - `tests/wizard-live-preview.test.js` (`loadApp` 1280×800; set `APP_STATE.tipo = 'biglietto'` and the Compleanno template, then `wizard.goToStep(3)`, as `wizard-mobile.test.js` does; no pedina click): typing in `#field-messaggio` (set value and dispatch `input`) updates `.sheet-preview [data-field="messaggio"]` and `APP_STATE.testi.messaggio`. The font picker choice sets the preview's `font-family`.
  - `tests/wizard-css.test.js` (Review Focus 4): in `readCss('wizard')`, `.mini-sheet-zone` has `overflow:\s*hidden`, and `.mini-sheet` has `overflow:\s*hidden`. Safe-area guard for the moved nav rule (`mobile-editor-safe-area.test.js` reads only `mobile.css`): inside the block of `@media screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)` in `wizard.css`, the `:is(#wizard, #screen-colora) .nav-buttons` rule contains `env(safe-area-inset-bottom, 0px)`; outside that block `wizard.css` has no `safe-area-inset`; no `env(safe-area-inset-…)` without a `0px` fallback.
  - `tests/wizard-mobile.test.js` (existing, update): step 3 `.sheet-preview .card-thumb` / `.template-name` → `.sheet-preview .mini-sheet` exists and holds one `.mini-sheet-line[data-field]` per biglietto field.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Fields look like paper strips; the preview sits beside the fields on desktop and above them on phone.
  - The input handler keeps writing `APP_STATE.testi` and also calls `MiniSheet.updateTexts`.
  - Font-picker titles lose their emoji. "Inizia a decorare!" becomes a big sticker.
- [ ] **Step 4: Run.** `npx jest tests/mini-sheet.test.js tests/wizard-live-preview.test.js tests/wizard-css.test.js tests/wizard-mobile.test.js tests/wizard-double-tap.test.js tests/wizard-user-template-filter.test.js tests/background-tool-template-isolation.test.js tests/back-navigation.test.js tests/mobile-editor-safe-area.test.js tests/mobile-editor-prevents-min-height-overflow.test.js tests/app-smoke.test.js tests/helpers/load-app.test.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** of step 3 for all five formats at the three viewports, typing a 200-character message.
- [ ] **Step 6: Commit** `feat(wizard): text strips with live miniature preview (SMG-9)`.

---

### Task 7: Colouring gallery, drafts, favourites, free-sheet setup

**Files:**
- Create: `css/gallery.css`, `tests/gallery-screens.test.js`
- Modify: `js/wizard.js` (`renderScreenColora` L456, `renderColoraGallery` L520), `js/editor.js` (`_TIPO_LABELS` (`_TIPO_LABELS:` key, ~L3410): each entry's `emoji` becomes `icon` — biglietto `envelope-simple`, striscione `flag-banner`, certificato `certificate`, segnalibro `bookmark-simple`, plus a new `invito: { label: 'Invito', icon: 'envelope-open' }`; its readers change in the same step: `_renderMyTemplatesGrid` L3650 (swatch and tag, fallback `file` instead of 📄 at L3663), `_renderDraftsGrid` L3905 (swatch and tag, fallback `ruler` instead of 📐 at L3922), draft counters L3931-3934; no `.emoji` read remains), `index.html` (`#screen-my-templates`, `#screen-drafts`, `#screen-free` incl. its title `#screen-free .step-title` ✏️, its subtitle 🎨 and the bg-mode tabs `.bg-mode-tab[data-bg-mode="solid"]` 🎨 / `[data-bg-mode="gradient"]` 🌈 → `data-icon="palette"` / `data-icon="gradient"`), `css/style.css` (delete "Sezione COLORA" (its user-template filter rules already moved in Task 5), "Card bozze", "Schermata I miei template", "Schermata Crea libero" except its "Tab modalità sfondo" and "Controlli gradiente" subsections, which are shared with the colour panel and stay for Task 9; from "Responsive" `@media (max-width: 760px)` the `#screen-free`, `.free-section-title`, `#free-size-section`, `.free-size-inputs*`, `.free-x`, `.free-size-preview` rules and the "I miei template" group `#screen-my-templates`, `.my-tpls-*`), `css/mobile.css` (colora/drafts/my-tpls/free rules → `gallery.css`, restyled with `--ui-*` tokens; the `:is(#wizard, #screen-colora)` rules already went to `wizard.css` in Task 6 and are not repeated), `index.html` (link `css/gallery.css` after `wizard.css`)
- Test: `tests/gallery-screens.test.js` (new), `tests/wizard-double-tap.test.js` (unchanged, must pass)

**Interfaces:**
- Consumes: `.ui-slip`, `.ui-sticker`, `UiIcons.svg`.
- Produces: `COLORA_CATEGORY_ICONS` in `wizard.js`, a map from category name to icon name for each category present in `colouring_pages/index.json`. Unknown categories get no icon.

- [ ] **Step 1: Write the failing test** `tests/gallery-screens.test.js` (`loadApp`; stub `fetch` for `colouring_pages/index.json` with two drawings in two categories):
  - `colora cards are slips`: each `.colora-card` has class `ui-slip`.
  - `colora filters are stickers`: each `#screen-colora .colora-filter` has class `ui-sticker`; a known category has an `svg.ui-icon`. (Scoped to `#screen-colora`: the wizard chips lost `colora-filter` in Task 5.)
  - `type tags use icons`: with one saved user template (`tipo: 'invito'`) and one draft (`tipo: 'libero'`), each `.my-tpl-card` swatch holds an `svg.ui-icon` (`ui-icon-envelope-open`, `ui-icon-ruler`) and no card text contains `undefined`.
  - `no emoji on colora, drafts, my templates, free setup`: `findEmoji` on each screen's text after rendering it with one saved draft and one saved user template in `localStorage`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Slips are slightly tilted by `:nth-child`. Upload becomes a sticker with `upload-simple`.
  - Draft counters use icons (`sticker`, `text-aa`, `tape`, `paint-brush`).
  - The free setup's format chips and size/direction controls become big stickers (gradient arrows → `arrow-*` icons).
  - Free screen markup: drop the title ✏️ and subtitle 🎨; the bg-mode tabs show `UiIcons` `palette` / `gradient` through `data-icon`.
  - Remove `emoji` from `_TIPO_LABELS` in the same step that rewrites its two readers (Ruling A1: no task leaves a reader on a missing key).
- [ ] **Step 4: Run.** `npx jest tests/gallery-screens.test.js tests/back-navigation.test.js tests/wizard-double-tap.test.js tests/user-template-svg.test.js tests/back-navigation-editor.test.js tests/wizard-user-template-filter.test.js tests/mobile-shell.test.js tests/mobile-editor-safe-area.test.js tests/mobile-editor-prevents-min-height-overflow.test.js tests/app-smoke.test.js tests/helpers/load-app.test.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** of the four screens at the three viewports.
- [ ] **Step 6: Commit** `feat(ui): gallery, drafts, favourites and free setup on the table (SMG-9)`.

---

### Task 8: Editor top bar and the "Finito!" tray

This task carries the delivery's one desktop behaviour change.

**Files:**
- Create: `css/editor.css`, `tests/editor-top-bar.test.js`
- Modify: `index.html` (`#editor-bar`: add `#btn-editor-home` first, an icon-only button with `data-icon="house"` and `aria-label="Home"`; `#btn-more` content → icon `check-fat` + label "Finito!"; `#btn-restart` → icon + "Ricomincia"; link `css/editor.css` after `gallery.css`, before `mobile.css`), `js/mobile-shell.js` (`relocateActionButtons` creates the separator, `menuActionClasses`, `init`), `js/editor.js` (`_setupActionButtons`: labels, icons, no `.action-divider`; undo/redo get `aria-label` "Annulla" / "Ripeti"; wire `#btn-editor-home` → `_showMenu()`), `css/mobile.css` (move the "mobile-shell defaults" section's editor-bar/more-menu/icon-button rules → `editor.css`, restyled with `--ui-*` tokens; delete the dead `body[class*="mode-editor-"] #toolbar .action-divider` rule), `css/print.css` (drop `.action-divider` from the hide list; keep `.action-btn-wrap`), `css/style.css` (delete "Toolbar — divider + bottoni d'azione"), `tests/mobile-shell.test.js`
- Decision (Ruling T8, separator): `relocateActionButtons` creates `div.more-menu-separator` in `#more-menu-items` when it is missing, so `index.html` carries no separator and repeated calls never duplicate it.
- Decision (Ruling T8, `.action-divider`): after this task no code creates `.action-divider` (`_setupActionButtons` stops at the `document.querySelectorAll('.action-btn-wrap, .action-divider')` cleanup, which keeps only `.action-btn-wrap`). The print.css and mobile.css selectors then match nothing, so removing them leaves print output unchanged. The controller confirms this in Step 5 against the Task 2 print baseline.

**Interfaces:**
- Produces:
  - `MobileShell.relocateActionButtons(mode)` behaves the same in every mode: undo and redo wraps go to `#editor-bar-actions`. The `#more-menu-items` order is `print, save-draft, save-tpl, export`, then a `div.more-menu-separator`, then `#btn-restart` and the clear wrap. The signature is unchanged.
  - `#editor-bar` is visible in every `mode-editor-*` on every layout. The header logo and step bar are hidden in editor modes.
  - Home, Undo and Redo are icon-only on every layout (spec line 95, Ruling S5): `editor.css` visually hides `#editor-bar .tool-btn-label` (clip pattern, not `display: none`, so the text stays in the accessibility tree), and each button keeps an `aria-label`.
  - `#btn-fullscreen` stays mobile-only (current `init` logic).

- [ ] **Step 1: Write the failing tests.**
  - `tests/editor-top-bar.test.js` (`loadApp` at 1280×800 and 390×844; start the editor via `editor.initFree('libero', '#fff', 15, 10)`):
    - `top bar order`: children of `#editor-bar` include `#btn-editor-home`, then `#editor-bar-actions` (containing `.action-btn-undo`, `.action-btn-redo`), then `#btn-more`.
    - `desktop tray order`: the classes/ids of `#more-menu-items` children are `[action-btn-print, action-btn-save-draft, action-btn-save-tpl, action-btn-export, more-menu-separator, btn-restart, action-btn-clear]`.
    - `same order on phone`.
    - `Home keeps the work`: add a sticker to `APP_STATE.stickers`, click `#btn-editor-home` → body has `mode-menu`, `APP_STATE.stickers.length` unchanged.
    - `labels`: the tray labels are `Stampa, Salva, Modello, Immagine, Ricomincia, Cancella tutto`; `#btn-more` text is `Finito!`; no emoji in `#editor-bar` or `#more-menu`.
    - `#toolbar has no action buttons on desktop`: `#toolbar .action-btn-wrap` count 0.
    - `home is an icon with a name`: `#btn-editor-home` has `aria-label="Home"` and contains `svg.ui-icon-house`.
    - `undo and redo are icon-only with names`: at 1280×800, `.action-btn-undo` / `.action-btn-redo` have `aria-label` `Annulla` / `Ripeti` and an `svg.ui-icon`; `readCss('editor')` has a rule for `#editor-bar .tool-btn-label` outside any `@media` block that hides it visually.
    - `separator is created once`: call `MobileShell.relocateActionButtons('desktop')`, then `('mobile')`, then `('desktop')` → `#more-menu-items .more-menu-separator` count 1.
    - `no action-divider left`: `document.querySelectorAll('.action-divider')` count 0; `readCss('print')` and `readCss('mobile')` do not contain `action-divider`.
  - `tests/mobile-shell.test.js`: update the relocation expectations L73-169 to the new order, and drop the desktop "back to toolbar after divider" expectation (L87-90).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The Finito tray is `#more-menu`, styled as a tray of big stickers (the four main ones in a 2×2 grid, the separator, then the two small, quiet stickers).
  - On desktop it opens anchored under `#btn-more`; on phone it keeps today's sheet position. All existing close rules stay.
  - Rules moved from `mobile.css` into `editor.css` are restyled with `--ui-*` tokens (Ruling A4); the dock and safe-area rules that stay in `mobile.css` are untouched.
- [ ] **Step 4: Run.** `npx jest tests/editor-top-bar.test.js tests/mobile-shell.test.js tests/panel-close-rule.test.js tests/back-navigation-editor.test.js tests/back-navigation.test.js tests/editor-double-tap.test.js tests/editor-pointer.test.js tests/brush-pointer.test.js tests/editor-stage.test.js tests/print-body-class.test.js tests/print-layout-editor.test.js tests/sticker-stacking.test.js tests/print-css.test.js tests/export-print-hides-selection-ui.test.js tests/mobile-editor-safe-area.test.js tests/mobile-editor-prevents-min-height-overflow.test.js tests/ui-icons.test.js tests/app-smoke.test.js tests/helpers/load-app.test.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** at 1280×800, 390×844 and **844×390** (Review Focus 2): tray open, every item reachable, nothing under the dock or notch, Ctrl+P still prints without chrome.
- [ ] **Step 6: Commit** `feat(editor): top bar and Finito! tray on every layout (SMG-9)`.

---

### Task 9: Editor tool tray and panels

**Files:**
- Modify: `js/tools.js` (7 tool buttons L107-1940, in spec order: Sticker `sticker`, Testo `text-aa`, Nastro `tape`, Colore `paint-brush`, Forme `shapes`, Sfondo `paint-roller`, Foto `camera`; sticker tab icons `STICKER_CATEGORIES` L45-80 → `paw-print, pizza, heart, sparkle, confetti, globe`; colour panel L1018-1042 → `paint-bucket`, `paint-brush`, `eraser`; background tabs L1602-1603 → `palette`, `gradient`; tape popup delete L790 → `trash`; gradient arrows L1454-1457 → `arrow-down`, `arrow-down-right`, `arrow-right`, `arrow-up-right`), `css/editor.css` (the bottom tray on desktop, panels opening above it), `css/style.css` (delete "Editor" leftovers, "Tools — bottoni toolbar", "Pannello sticker", "Pannello testo", "Pannello tape", "Popup di modifica tape", "Pannello colore", "Pannello tool Forme", plus "Tab modalità sfondo" and "Controlli gradiente"), `css/mobile.css` (panel/sheet rules stay; only colours and tokens change; remove the `#toolbar` scroll-shade `linear-gradient` backgrounds; the `mask-image` fades on the `#toolbar` content grids stay, they are not a visible gradient), `css/canvas.css` (Ruling A6: `#canvas-wrapper` loses its white background, the radial-gradient dot grid and its shadow, so the wood shows around the sheet; `#card-canvas` loses the `--sh-lg` glow; `#card-canvas` background, size and radius stay unchanged; `.photo-rotate-handle` and `.shape-rotate-handle` lose their gradient for a flat `--ui-*` fill), `js/editor.js` (`init` step 13: tool `init()` calls reordered to sticker, text, tape, color, shape, background, photo), `tests/` (any `data-tool`/label assertion in `panel-close-rule`, `back-navigation-editor`)
- Decision (Ruling S3, tool order): each tool's `init()` appends its button to `#toolbar`, and `relocateActionButtons` moves only action wraps and `#btn-restart`, never `.tool-btn`. So the spec order comes from reordering the `init()` calls in `editor.init`, not from CSS `order`. No test or CSS rule depends on the current tool order.
- Decision (Ruling A4/S4, spec line 27): this task removes the dot grid, the card glow, the rotate-handle gradients and the scroll shades. Task 10's guard then finds none of them.
- Test: `tests/editor-tools-chrome.test.js` (new)

**Interfaces:**
- Consumes: the `#toolbar` structure (unchanged ids and `data-tool`).

- [ ] **Step 1: Write the failing test** `tests/editor-tools-chrome.test.js` (`loadApp` 1280×800 and 390×844, editor started):
  - `seven tools with icon and short label`: `#toolbar .tool-btn[data-tool]` labels, in DOM order, are `['Sticker','Testo','Nastro','Colore','Forme','Sfondo','Foto']` (spec line 92), each with an `svg.ui-icon`.
  - `wood shows around the sheet`: `readCss('canvas')` rules for `#canvas-wrapper` and `#card-canvas` contain no `gradient(` and no `--sh-`; the `#card-canvas` rule still reads the same background and radius as before.
  - `no emoji in tool buttons and panel chrome`: run `findEmoji` on each `.tool-btn` and each panel after removing its content grids. Excluded are `.sticker-grid` (sticker content) and `.font-grid` (font samples).
  - `sticker tabs use icons`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Desktop `#toolbar` becomes a horizontal tray at the bottom with the sheet centred above it and wood around it.
  - Panels open above the tray as paper cards. Phone and landscape docks keep their delivery-A geometry; only the look changes.
  - Rules moved out of `mobile.css` or `canvas.css` into `editor.css` are restyled with `--ui-*` tokens (Ruling A4).
- [ ] **Step 4: Run.** `npx jest tests/editor-tools-chrome.test.js tests/editor-top-bar.test.js tests/mobile-shell.test.js tests/panel-close-rule.test.js tests/back-navigation-editor.test.js tests/back-navigation.test.js tests/editor-double-tap.test.js tests/editor-pointer.test.js tests/brush-pointer.test.js tests/editor-stage.test.js tests/print-body-class.test.js tests/print-layout-editor.test.js tests/sticker-stacking.test.js tests/desktop-touch-action.test.js tests/background-tool-template-isolation.test.js tests/print-css.test.js tests/export-print-hides-selection-ui.test.js tests/mobile-editor-safe-area.test.js tests/mobile-editor-prevents-min-height-overflow.test.js tests/app-smoke.test.js tests/helpers/load-app.test.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** of every panel at the three viewports. Compare editor print/export against the Task 2 baseline: it must be identical.
- [ ] **Step 6: Commit** `feat(editor): tool tray and panels in the wood-table look (SMG-9)`.

---

### Task 10: Remove `style.css` and the old tokens, full gates

**Files:**
- Delete: `css/style.css`
- Modify: `index.html` (drop the link), `css/canvas.css`, `css/print.css`, `css/mobile.css` (replace any remaining legacy token with its `--ui-*` equivalent), `css/base.css` (`:root`: new `--ui-*` shadow tokens listed in Step 3; `.ui-slip::before` box-shadow → token), every remaining emoji in chrome
- Decision (Ruling A5): `#card-canvas` keeps today's paper and corners by inlining the values: `background: #FFF8F0` (today `var(--sheet-paper)`) and `border-radius: 20px` (today `var(--r-md)`). Print rules read no legacy token (only `--print-scale`, a runtime property that stays). The legacy rules on elements drawn on the card read `--font-display`, `--viola` and `--rosa` only in selection and editing UI (`.remove-btn`, `.drag-handle`, `.text-el.editing`, `.tape-el.selected`, `.tape-point-indicator`, `.colorable:hover`), which `body.printing` / `body.exporting-png` hide, so they take `--ui-*` tokens.
- Runtime custom properties are not legacy tokens and stay: `--sticker-z`, `--print-scale`, `--sheet-pad-top`, `--sheet-inset-right`, `--dock-size`, `--card-bg`, `--card-accent`, `--card-columns`.
- Test: `tests/no-legacy-style.test.js` (new)

- [ ] **Step 1: Write the failing test** `tests/no-legacy-style.test.js`:
  - `style.css is gone`: `fs.existsSync('css/style.css')` is false and `index.html` has no `style.css` link.
  - `no legacy tokens in any css file`: every `css/*.css` has no match of the legacy-token regex from Task 1 (`tests/base-css.test.js` `no legacy tokens`), extended with the other old `:root` names (Ruling A5): `/var\(--(magic|grad|rosa|giallo|menta|blu|viola|arancio|dark|crema|sh-|shadow-|r-|font-display|font-body|ink|paper|surface|sheet-paper|spring|ease|font-script|font-hand)/`. After Step 3 no remaining rule reads any of these names, so the regex only targets tokens nobody reads.
  - `sheet paper unchanged`: the `#card-canvas` rule in `readCss('canvas')` has `background: #FFF8F0` and `border-radius: 20px` (today's `--sheet-paper` and `--r-md` values; PNG export runs html2canvas with `backgroundColor: null`, so this colour is the exported paper).
  - `no UI fonts from the old look`: no css file sets `font-family` to `'Baloo 2'` or `'Quicksand'` (card text is set inline by JS, so it is not affected).
  - `no gradients or coloured glows in the new look`: `readCss` of `base`, `home`, `wizard`, `gallery`, `editor`, `canvas` and `mobile` (not `print`; Ruling A4/T10, spec line 27) has no `gradient(` outside `mask-image` / `-webkit-mask-image` declarations, and every `box-shadow` colour in them comes only from a `--ui-` token (`var(--ui-…)`; no literal `#hex`, `rgb(`/`rgba(` or `hsl(` in `box-shadow` values). The `--ui-*` shadow tokens are defined in `:root` of `base.css`, which is exempt for its own token definitions.
  - `whole-app emoji sweep`: with `loadApp` at 1280×800 and 390×844, visit menu, wizard 1-3, colora, drafts, my-tpls, free and the editor through `editor._showMenu()`, `_showWizard()` + `wizard.goToStep(n)`, `_showColora()`, `_showDrafts()`, `_showMyTemplates()`, `_showScreenFree()` and `editor.initFree(...)` (Ruling A8: no pedina clicks, no 450 ms timers), collecting `findEmoji` on the text of `body` minus `.sticker-grid`, `.font-grid` and `#card-canvas`. The result is `[]`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Move whatever is still in `style.css` into its owner file: `:root` legacy tokens are dropped, and anything else goes to the area its banner names (Ruling A3/A7/A10: anything no earlier task owned lands here). Replace the legacy tokens in the moved files. Delete `style.css`.
  - `#card-canvas`: inline `background: #FFF8F0` and `border-radius: 20px` (Decision above).
  - Literal `box-shadow` colours left in `canvas.css`, `mobile.css` and `base.css` become `--ui-*` tokens. An element drawn in print or PNG keeps the exact value through a new token of identical value: `.photo-el img` `0 4px 14px rgba(0, 0, 0, 0.18)` → `--ui-shadow-photo`. Chrome hidden in print/PNG (`.sticker-el .remove-btn`, `.text-el .drag-handle`, `.text-el .remove-btn`, `.tape-point-indicator`, `.photo-handle`, `.photo-delete-btn`, `.shape-handle`, `.shape-delete-btn`, `.photo-rotate-handle`, `.shape-rotate-handle`, `.zoom-button`) uses `--ui-shadow-rest` / `--ui-shadow-press`. `.ui-slip::before` `0 1px 2px rgba(92, 64, 32, 0.2)` → `--ui-shadow-tape` of identical value.
  - `mobile.css`: replace `--ink`, `--ink-soft`, `--ink-faint`, `--paper`, `--paper-warm`, `--surface`, `--surface-tint` and the other legacy names with `--ui-*` tokens; dock geometry and safe-area insets stay unchanged.
- [ ] **Step 4: Full gates (gate-runner).** `npx eslint js tests` and `npx jest`. Expected: lint clean, all suites green; the test count is 374 plus the new tests.
- [ ] **Step 5 (controller): final visual pass** at the three viewports on every screen. Print-emulated and PNG export of the five formats must be identical to the Task 2 baseline.
- [ ] **Step 6: Commit** `refactor(css): drop style.css and legacy tokens (SMG-9)`.
