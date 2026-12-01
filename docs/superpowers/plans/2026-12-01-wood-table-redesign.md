# Wood-table UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the pastel "AI template" look with one wood-table language across every screen, without changing flows, print or the phone layout.

**Architecture:** Approach C from the spec. Task 1 lays a shared layer (`--ui-*` tokens, wood, sticker button, inline SVG icons). Task 2 moves print, canvas and mobile rules verbatim out of `css/style.css`. Tasks 3-9 then restyle one area each into its own file, deleting that area's old rules in the same task. Task 10 deletes `css/style.css`.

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
- Per-task test runs: `npx jest --findRelatedTests <changed js files> <new test files>`, plus every code-reading test that reads a CSS file the task touched (listed per task), plus `npx eslint js tests`. The full suite runs only in Task 10 and before push.
- Serving for visual checks: run any static server from the repo root (e.g. `npx --yes http-server -p 8080 -c-1`). `file://` does not work, because the colouring gallery fetches `colouring_pages/index.json`.

## Review Focus

1. **Wood leaking into print.** `body` gets a wood background in Task 1. A print without `background: none` puts wood on the A4 sheet. Pinned in Task 1 (`base.css print override`).
2. **Phone landscape (height ≤ 500 px) with side dock.** The top bar (Home, Undo, Redo, fullscreen, Finito!) and the Finito tray must fit, with nothing hidden behind the dock or the notch. Task 8 visual check at 844×390, plus the safe-area tests kept green in `tests/mobile-editor-safe-area.test.js`.
3. **User templates with `svg: null` or an old saved shape** in wizard step 2/3. The miniature falls back to `background` and still shows text. Pinned in Task 5 (`renders a user template without svg`) and Task 6 (`falls back to one full-sheet zone`).
4. **Very long text in the step 3 live preview.** The text must stay clipped inside its zone and never stretch the miniature. Pinned in Task 6 (code-reading test on `.mini-sheet-zone` `overflow: hidden`).
5. **Double tap and keyboard on the new cards and pedine.** Double tap on `type-card`/`template-card`/`colora-card` still advances. Enter/Space on a pedina opens its path. Under `prefers-reduced-motion` it opens immediately. Kept by the existing `wizard-double-tap` tests, and pinned in Task 4 (`PedinaTap` tests).

---

## File map

| File | Role | Created in |
|---|---|---|
| `assets/ui/wood.jpg`, `logo.png`, `pedina-wizard.png`, `pedina-colora.png`, `pedina-free.png` | app images | T1 |
| `js/ui-icons.js` | inline SVG icon set (`window.UiIcons`) | T1 |
| `js/mini-sheet.js` | miniature sheet markup and text zones (`window.MiniSheet`) | T5 |
| `js/pedina-tap.js` | swing-then-open behaviour (`window.PedinaTap`) | T4 |
| `css/base.css` | `--ui-*` tokens, reset, wood, typography, sticker button, slip, icons, shared chrome | T1, T3 |
| `css/canvas.css` | `#canvas-wrapper`, `#card-canvas` and everything drawn on the card | T2 |
| `css/print.css` | printing / exporting-png states and `@media print` | T2 |
| `css/mobile.css` | the two mobile `@media` blocks and the mobile-shell defaults | T2 |
| `css/home.css`, `css/wizard.css`, `css/gallery.css`, `css/editor.css` | per-area styles | T4, T5, T7, T8 |
| `tests/helpers/read-css.js` | `readCss(name)` for code-reading tests | T1 |
| `tests/helpers/emoji.js` | `findEmoji(text)` | T1 |

`index.html` stylesheet order, final state: `base`, `canvas`, `home`, `wizard`, `gallery`, `editor`, `mobile`, `print`. `style.css` sits right after `base` until Task 10 removes it. Script order: add `ui-icons.js` first among local scripts, then `mini-sheet.js` and `pedina-tap.js` right before `wizard.js`.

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
- Modify: `css/style.css` (rules removed), `index.html` (links in the final order; `style.css` right after `base.css`), and the tests: `print-css`, `export-print-hides-selection-ui`, `sticker-stacking`, `desktop-touch-action`, `mobile-editor-safe-area`, `mobile-editor-prevents-min-height-overflow` (switch to `readCss(...)`)

**Interfaces:**
- Produces: the three files below, the same selectors as today.

Move by banner title (line numbers at `ee250cb`, they shift as you go):
- **print.css**, in this order: "Stato printing" (2340-2368); "Stato exporting-png" (2996-3039); the `body.printing` rules inside "FOTO" (4451-4455) and "FORME" (4558-4561); then "Print stylesheet" `@media print` (2369-2541) last. `print-css.test.js` reads screen rules before `@media print` and print rules after it.
- **canvas.css**: from "Editor", the `#canvas-wrapper`/`#card-canvas` rules and the `@media (pointer: fine)` block (1021-1045); "Sticker sul canvas"; "Tool TESTO LIBERO"; "Tool WASHI TAPE"; "Tool COLORE"; the element rules of "FOTO" and "FORME". Panels and toolbar stay in `style.css`.
- **mobile.css**: the top-level mobile-shell defaults (3284-3383), the block `@media screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)` (3385-4146) and the block `@media screen and (orientation: landscape) and (max-height: 500px)` (4148-4225). Keep the media strings byte-identical; the tests search for them.

- [ ] **Step 1 (controller, before any edit): baseline screenshots.** Use the browser agent on the served app at commit `ee250cb` plus Task 1. Take print-emulated screenshots (`page.emulateMedia({ media: 'print' })`) of the editor for biglietto, invito, segnalibro, certificato and striscione. Also take normal screenshots of the editor at 1280×800, 390×844 and 844×390. Also save the PNG export (`.action-btn-export`, "Esporta PNG", `exportPNG()` in `js/editor.js`; keep the downloaded file) of the same five formats. Every print screenshot and every PNG export has one sticker and one text on the sheet, so the comparison covers the elements drawn on the card. Save them to `%TEMP%/sm-baseline/`.
- [ ] **Step 2: Move the rules** and repoint each test to `readCss('print'|'canvas'|'mobile')`. `desktop-touch-action` reads `canvas`. `sticker-stacking` reads `canvas`. The two mobile tests read `mobile`. In `mobile-editor-safe-area`, the check "rest of file has no `safe-area-inset`" now applies to `mobile.css` minus its two blocks: the defaults section has none.
- [ ] **Step 3: Run.** `npx jest tests/print-css.test.js tests/export-print-hides-selection-ui.test.js tests/sticker-stacking.test.js tests/desktop-touch-action.test.js tests/mobile-editor-safe-area.test.js tests/mobile-editor-prevents-min-height-overflow.test.js` + lint. Expected: PASS.
- [ ] **Step 4 (controller): compare screenshots** against the baseline. Expected: identical (pixel diff 0 or anti-aliasing only).
- [ ] **Step 5: Commit** `refactor(css): move print, canvas and mobile rules to their own files (SMG-9)`.

---

### Task 3: Shared chrome — header, step bar, dialogs, modals, toasts

**Files:**
- Modify: `css/base.css` (add chrome), `css/style.css` (delete "Reset minimo", "Header", "Step bar", "Dialog di conferma", "Modal Salva come template", "Modal piccolo", "Toast", the header/modal/toast parts of "Responsive" 3210-3282), `index.html` (header, modals), `js/wizard.js` (`updateStepBar`), `js/editor.js` (`_showToast`, toast callers, `_TEMPLATE_CATEGORIES`, `_TIPO_LABELS`), `js/mobile-shell.js` (`decorateSheet` close ✕, `wireFullscreen` ⛶/⤡)
- Test: `tests/chrome-no-emoji.test.js` (new), `tests/mobile-shell.test.js`

**Interfaces:**
- Consumes: `UiIcons.svg`, `UiIcons.hydrate`, `.ui-sticker` (T1).
- Produces: `editor._showToast(message: string, duration?: number, iconName?: string)`. The icon is rendered before the text; the existing callers pass the icon instead of the emoji prefix (✅→`check-circle`, ❌→`x-circle`, 🗑️→`trash`, 💾→`floppy-disk`, ▶️→`play`, ⏳→`hourglass`, 🖼️→`image`).
  - `_TEMPLATE_CATEGORIES` / `_TIPO_LABELS` entries carry `icon` (Phosphor names: cake, tree-evergreen, paw-print, rocket, horse, sparkle) instead of emoji. `_TIPO_LABELS` also gains `invito`.

- [ ] **Step 1: Write the failing test** `tests/chrome-no-emoji.test.js`, using `loadApp` at 1280×800 and at 390×844:
  - `header has the logo image and no emoji`: `#header-logo img[src$="assets/ui/logo.png"]` exists; `findEmoji(header.textContent)` is `[]`.
  - `step bar has no emoji`.
  - `toast shows an icon, not an emoji`: `editor._showToast('Salvato', 100, 'check-circle')` → `.toast svg.ui-icon-check-circle` exists; `findEmoji(toast.textContent)` is `[]`.
  - `confirm dialog has no emoji`: open via `editor.clearAll()`; `findEmoji` on `#confirm-dialog` is `[]`.
  - `save modals have no emoji`: `#modal-save-template`, `#modal-save-draft`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Header: `#header-logo` becomes the logo sticker (`<img src="assets/ui/logo.png" alt="Studio Magico">`). The `.logo-text` and both `.logo-icon` spans are removed. The click handler stays.
  - Step bar: three small `.ui-sticker`s; `.active` is lifted.
  - Dialogs, modals and toast use the paper/sticker language. Static emoji in `index.html` become `<span data-icon="…">`, hydrated once at boot (call `UiIcons.hydrate(document)` from the existing `DOMContentLoaded` path in `editor.js`).
  - The sheet-close ✕ and the fullscreen glyphs become `x`, `corners-out` and `corners-in`. Update the `mobile-shell.test.js` assertions that read those glyphs to check the icon class.
- [ ] **Step 4: Run.** `npx jest tests/chrome-no-emoji.test.js tests/mobile-shell.test.js --findRelatedTests js/editor.js js/wizard.js js/mobile-shell.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** with the browser agent at 1280×800, 390×844 and 844×390: header, step bar, a toast, the clear-all dialog, both save modals.
- [ ] **Step 6: Commit** `feat(ui): wood-table header, step bar, dialogs, modals, toasts (SMG-9)`.

---

### Task 4: Home with the three pedine

**Files:**
- Create: `js/pedina-tap.js`, `css/home.css`, `tests/pedina-tap.test.js`, `tests/home-screen.test.js`
- Modify: `index.html` (`#screen-menu` markup, scripts, link), `js/editor.js` (`_setupMenuScreen` L3131), `css/style.css` (delete "Schermata MENU principale" and "Bottoni extra nel menu principale"), `eslint.config.js` (global `PedinaTap`)

**Interfaces:**
- Produces: `PedinaTap.bind(button: HTMLElement, onOpen: () => void, options?: { delayMs?: number, prefersReducedMotion?: () => boolean }) => void`.
  - On click: if reduced motion, call `onOpen()` at once. Otherwise add class `is-swinging` and call `onOpen()` after `delayMs` (default 450). A second click while swinging is ignored. The class is removed when it opens.
  - Default `prefersReducedMotion` reads `matchMedia('(prefers-reduced-motion: reduce)')`. Note: the `load-app` helper's `evaluateMediaQuery` throws on `prefers-*`, so tests always pass the option.

- [ ] **Step 1: Write the failing tests.**
  - `tests/pedina-tap.test.js` (jest fake timers):
    - `swings then opens after 450 ms`: class `is-swinging` is present right after the click; `onOpen` is not called at 449 ms and is called once at 450 ms; the class is gone afterwards.
    - `second click while swinging is ignored`: `onOpen` is called once.
    - `reduced motion opens at once, no class`.
    - `keyboard Enter on a button triggers click path`: the button element dispatches `click` on Enter natively; assert via `button.click()`.
  - `tests/home-screen.test.js` (`loadApp` 1280×800):
    - `three pedine images`: `#path-wizard img[src$="pedina-wizard.png"]`, `#path-colora img[src$="pedina-colora.png"]`, `#path-free img[src$="pedina-free.png"]`, each with an `alt`.
    - `one word each`: `.path-name` texts are `['Magia Wizard', 'Colora', 'Foglio libero']`; `.path-desc` and `.path-emoji` are gone.
    - `extras are stickers`: `#path-drafts` and `#path-my-tpls` have class `ui-sticker` and contain `img[src$="icon-drafts.png"]` / `img[src$="icon-templates.png"]` (3D icons, `alt=""` because the label is next to them); their `.menu-extra-text` texts are `Riprendi bozza` / `I miei modelli`; the counters `#drafts-count` and `#my-tpls-count` still exist.
    - `no emoji on home`: `findEmoji(#screen-menu.textContent)` is `[]`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Markup as in the spec sketch: the title "Cosa creiamo oggi?", the three `button.path-card.pedina` with `<img>` and `.path-name`, and the extras at the bottom.
  - In `_setupMenuScreen`, `PedinaTap.bind(...)` replaces the direct click handlers for the three paths.
  - CSS: hover lifts and plays the bell swing (`transform-origin` at the base), and the shadow ellipse under the pedina widens while lifted. Pedina width is `clamp(110px, 18vw, 150px)`. Below 760 px the pedine stay in one row when they fit, otherwise they stack.
- [ ] **Step 4: Run.** `npx jest tests/pedina-tap.test.js tests/home-screen.test.js --findRelatedTests js/editor.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** at the three viewports against `home.jpg`, including hover and tap.
- [ ] **Step 6: Commit** `feat(home): three pedine on the wood table (SMG-9)`.

---

### Task 5: Wizard steps 1-2 — miniature sheets

**Files:**
- Create: `js/mini-sheet.js`, `css/wizard.css`, `tests/mini-sheet.test.js`
- Modify: `js/wizard.js` (`FORMATS` L13-19, `renderStep1` L72, `renderCardParts` L166, `renderStep2` L182), `js/mobile-shell.js` (`chipLabel`), `css/style.css` (delete "Wizard" Step 1 + Step 2 parts, "Wizard step 2 — separatore e card template utente"), `css/mobile.css` (move the wizard step 1-2 rules of the mobile block into `wizard.css` under the same media query string), `tests/mobile-shell.test.js` (mode chip strings), `tests/wizard-user-template-filter.test.js` (`readCss('wizard')`), `index.html`, `eslint.config.js` (global `MiniSheet`)

**Interfaces:**
- Consumes: `SheetStage.sheetReferenceSize(cardType)` (`js/stage.js` L82).
- Produces (`window.MiniSheet`, UMD):
  - `aspectRatio(format: string): { width: number, height: number }`, the reference size from SheetStage.
  - `textZones(svg: string | null): Array<{ fields: string[], left: number, top: number, width: number, height: number }>`. Percentages of the viewBox, read from `rect[data-text-zone]` (`fields` = value split on `|`), in document order. Returns `[]` for null or empty input.
  - `render({ format, svg?, background?, texts?, fields?, font? }): string`. Returns `<div class="mini-sheet" style="aspect-ratio: W / H; background: …">`.
    - The art comes as `<img class="mini-sheet-art" alt="" src="data:image/svg+xml;charset=utf-8,…">`, never inline: inline copies would duplicate the template's gradient ids and break the editor canvas. Add `xmlns="http://www.w3.org/2000/svg"` when missing.
    - A text layer is added only when `texts` is given (Task 6).
  - `FORMATS` entries become `{ id, nome }`, with the emoji removed. The mode chip shows just `nome`.

- [ ] **Step 1: Write the failing tests** `tests/mini-sheet.test.js`:
  - `aspect ratio per format`: striscione `{900, 225}`, segnalibro `{220, 660}`, biglietto `{700, 466.67}` (toBeCloseTo).
  - `text zones of the certificato Compleanno template`: `textZones(TEMPLATES.certificato[0].svg)` has 3 zones with fields `['premiato']`, `['motivazione']`, `['firmato_da']`, all percentages within 0-100.
  - `text zones of a biglietto`: one zone with fields `['a_chi','messaggio','firma']`.
  - `art is an img data uri, never inline svg`: `render({format:'biglietto', svg: TEMPLATES.biglietto[0].svg})` contains `<img class="mini-sheet-art"` and no `<svg`.
  - `renders a user template without svg` (Review Focus 3): `render({format:'invito', svg:null, background:'linear-gradient(…)'})` has no `<img` and has the background in its style.
  - In `tests/wizard-double-tap.test.js` (existing), the format and theme double-tap tests must still pass unchanged.
  - `tests/mobile-shell.test.js` mode chip: expects `'Biglietto'`, `'Invito'`, `'Striscione'`, and `'Crea libero'`, `'Colora'` (free-mode labels also lose their emoji).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Step 1: each `type-card` holds `MiniSheet.render({format})` (blank white, tape) and the name under it, slightly tilted per `:nth-child`.
  - Step 2: `renderCardParts` uses `MiniSheet.render({ format: APP_STATE.tipo, svg: t.svg, background: t.background })`; the ⭐ for user templates becomes `UiIcons.svg('star')`, and the `template-badge` and delete button use icons.
  - Subtitles lose their emoji. The nav buttons are stickers with `arrow-left` / `arrow-right` icons.
- [ ] **Step 4: Run.** `npx jest tests/mini-sheet.test.js tests/wizard-user-template-filter.test.js tests/mobile-shell.test.js --findRelatedTests js/wizard.js js/mini-sheet.js js/mobile-shell.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** of steps 1-2 at the three viewports, with a saved user template present.
- [ ] **Step 6: Commit** `feat(wizard): format and theme choice as miniature sheets (SMG-9)`.

---

### Task 6: Wizard step 3 — paper strips and live preview

**Files:**
- Modify: `js/mini-sheet.js`, `js/wizard.js` (`renderStep3` L360, input handler L421-425), `css/wizard.css`, `css/style.css` (delete the "Step 3 testi" and nav-button parts of "Wizard"), `css/mobile.css` (step 3 mobile rules → `wizard.css`)
- Test: `tests/mini-sheet.test.js`, `tests/wizard-live-preview.test.js` (new), `tests/wizard-css.test.js` (new)

**Interfaces:**
- Produces:
  - `MiniSheet.render(...)` with `texts` adds `<div class="mini-sheet-zone" style="left:%;top:%;width:%;height:%">`, one per zone, each with `<span class="mini-sheet-line" data-field="<field>">` per field, text escaped. With no zones it falls back to one zone `{ fields, left: 10, top: 10, width: 80, height: 80 }`.
  - `MiniSheet.updateTexts(root: ParentNode, texts: Record<string,string>) => void`: sets `textContent` of each `[data-field]` line.
  - Step 3 preview container: the existing `div.sheet-preview` in `renderStep3` (L366-369, rendered only when `APP_STATE.template` is set) keeps its class and drops `template-card`, `getCardStyle` and `renderCardParts`. It wraps one `MiniSheet.render({ format: APP_STATE.tipo, svg: chosenTemplate.svg, background: chosenTemplate.background, texts: APP_STATE.testi, fields: CAMPI_PER_TIPO[tipo] ids, font: APP_STATE.font })` output. The form inputs also carry `data-field`, so the live-preview test must query `.sheet-preview [data-field]`, never bare `[data-field]`. The font picker sets `font-family` on `.sheet-preview .mini-sheet`.

- [ ] **Step 1: Write the failing tests.**
  - `mini-sheet`: `places each field in its zone` (certificato: the `premiato` line sits inside the first zone div). `falls back to one full-sheet zone` (svg null, fields `['a','b']` → one zone at 10/10/80/80 with two lines). `escapes text` (`<b>` is rendered as text).
  - `tests/wizard-live-preview.test.js` (`loadApp` 1280×800; choose biglietto + Compleanno; go to step 3): typing in `#field-messaggio` (set value and dispatch `input`) updates `.sheet-preview [data-field="messaggio"]` and `APP_STATE.testi.messaggio`. The font picker choice sets the preview's `font-family`.
  - `tests/wizard-css.test.js` (Review Focus 4): in `readCss('wizard')`, `.mini-sheet-zone` has `overflow:\s*hidden`, and `.mini-sheet` has `overflow:\s*hidden`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Fields look like paper strips; the preview sits beside the fields on desktop and above them on phone.
  - The input handler keeps writing `APP_STATE.testi` and also calls `MiniSheet.updateTexts`.
  - Font-picker titles lose their emoji. "Inizia a decorare!" becomes a big sticker.
- [ ] **Step 4: Run.** `npx jest tests/mini-sheet.test.js tests/wizard-live-preview.test.js tests/wizard-css.test.js --findRelatedTests js/wizard.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** of step 3 for all five formats at the three viewports, typing a 200-character message.
- [ ] **Step 6: Commit** `feat(wizard): text strips with live miniature preview (SMG-9)`.

---

### Task 7: Colouring gallery, drafts, favourites, free-sheet setup

**Files:**
- Create: `css/gallery.css`, `tests/gallery-screens.test.js`
- Modify: `js/wizard.js` (`renderScreenColora` L456, `renderColoraGallery` L520), `js/editor.js` (`_renderMyTemplatesGrid` L3650, `_renderDraftsGrid` L3905, draft counters L3931-3934, fallbacks L3663/L3922), `index.html` (`#screen-my-templates`, `#screen-drafts`, `#screen-free`), `css/style.css` (delete "Sezione COLORA", "Card bozze", "Schermata I miei template", "Schermata Crea libero" except its "Tab modalità sfondo" and "Controlli gradiente" subsections, which are shared with the colour panel and stay for Task 9; also the my-tpls part of "Responsive"), `css/mobile.css` (colora/drafts/my-tpls/free rules → `gallery.css`)

**Interfaces:**
- Consumes: `.ui-slip`, `.ui-sticker`, `UiIcons.svg`.
- Produces: `COLORA_CATEGORY_ICONS` in `wizard.js`, a map from category name to icon name for each category present in `colouring_pages/index.json`. Unknown categories get no icon.

- [ ] **Step 1: Write the failing test** `tests/gallery-screens.test.js` (`loadApp`; stub `fetch` for `colouring_pages/index.json` with two drawings in two categories):
  - `colora cards are slips`: each `.colora-card` has class `ui-slip`.
  - `colora filters are stickers`: each `.colora-filter` has class `ui-sticker`; a known category has an `svg.ui-icon`.
  - `no emoji on colora, drafts, my templates, free setup`: `findEmoji` on each screen's text after rendering it with one saved draft and one saved user template in `localStorage`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Slips are slightly tilted by `:nth-child`. Upload becomes a sticker with `upload-simple`.
  - Draft counters use icons (`sticker`, `text-aa`, `tape`, `paint-brush`).
  - The free setup's format chips and size/direction controls become big stickers (gradient arrows → `arrow-*` icons).
- [ ] **Step 4: Run.** `npx jest tests/gallery-screens.test.js tests/wizard-double-tap.test.js --findRelatedTests js/wizard.js js/editor.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** of the four screens at the three viewports.
- [ ] **Step 6: Commit** `feat(ui): gallery, drafts, favourites and free setup on the table (SMG-9)`.

---

### Task 8: Editor top bar and the "Finito!" tray

This task carries the delivery's one desktop behaviour change.

**Files:**
- Create: `css/editor.css`, `tests/editor-top-bar.test.js`
- Modify: `index.html` (`#editor-bar`: add `#btn-editor-home` first; `#btn-more` content → icon `check-fat` + label "Finito!"; `#btn-restart` → icon + "Ricomincia"), `js/mobile-shell.js` (`relocateActionButtons`, `menuActionClasses`, `init`), `js/editor.js` (`_setupActionButtons` L2756: labels, icons, no `.action-divider`; wire `#btn-editor-home` → `_showMenu()`), `css/mobile.css` (move the "mobile-shell defaults" section's editor-bar/more-menu/icon-button rules → `editor.css`), `css/style.css` (delete "Toolbar — divider + bottoni d'azione"), `tests/mobile-shell.test.js`

**Interfaces:**
- Produces:
  - `MobileShell.relocateActionButtons(mode)` behaves the same in every mode: undo and redo wraps go to `#editor-bar-actions`. The `#more-menu-items` order is `print, save-draft, save-tpl, export`, then a `div.more-menu-separator`, then `#btn-restart` and the clear wrap. The signature is unchanged.
  - `#editor-bar` is visible in every `mode-editor-*` on every layout. The header logo and step bar are hidden in editor modes.
  - `#btn-fullscreen` stays mobile-only (current `init` logic).

- [ ] **Step 1: Write the failing tests.**
  - `tests/editor-top-bar.test.js` (`loadApp` at 1280×800 and 390×844; start the editor via `editor.initFree('libero', '#fff', 15, 10)`):
    - `top bar order`: children of `#editor-bar` include `#btn-editor-home`, then `#editor-bar-actions` (containing `.action-btn-undo`, `.action-btn-redo`), then `#btn-more`.
    - `desktop tray order`: the classes/ids of `#more-menu-items` children are `[action-btn-print, action-btn-save-draft, action-btn-save-tpl, action-btn-export, more-menu-separator, btn-restart, action-btn-clear]`.
    - `same order on phone`.
    - `Home keeps the work`: add a sticker to `APP_STATE.stickers`, click `#btn-editor-home` → body has `mode-menu`, `APP_STATE.stickers.length` unchanged.
    - `labels`: the tray labels are `Stampa, Salva, Modello, Immagine, Ricomincia, Cancella tutto`; `#btn-more` text is `Finito!`; no emoji in `#editor-bar` or `#more-menu`.
    - `#toolbar has no action buttons on desktop`: `#toolbar .action-btn-wrap` count 0.
  - `tests/mobile-shell.test.js`: update the relocation expectations L73-169 to the new order, and drop the desktop "back to toolbar after divider" expectation.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - The Finito tray is `#more-menu`, styled as a tray of big stickers (the four main ones in a 2×2 grid, the separator, then the two small, quiet stickers).
  - On desktop it opens anchored under `#btn-more`; on phone it keeps today's sheet position. All existing close rules stay.
- [ ] **Step 4: Run.** `npx jest tests/editor-top-bar.test.js tests/mobile-shell.test.js tests/back-navigation-editor.test.js tests/mobile-editor-safe-area.test.js tests/mobile-editor-prevents-min-height-overflow.test.js --findRelatedTests js/mobile-shell.js js/editor.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** at 1280×800, 390×844 and **844×390** (Review Focus 2): tray open, every item reachable, nothing under the dock or notch, Ctrl+P still prints without chrome.
- [ ] **Step 6: Commit** `feat(editor): top bar and Finito! tray on every layout (SMG-9)`.

---

### Task 9: Editor tool tray and panels

**Files:**
- Modify: `js/tools.js` (7 tool buttons L107-1940: icons `sticker, text-aa, tape, paint-brush, paint-roller, camera, shapes`; labels Sticker, Testo, Nastro, Colore, Sfondo, Foto, Forme; sticker tab icons `STICKER_CATEGORIES` L45-80 → `paw-print, pizza, heart, sparkle, confetti, globe`; colour panel L1018-1042 → `paint-bucket`, `paint-brush`, `eraser`; background tabs L1602-1603 → `palette`, `gradient`; tape popup delete L790 → `trash`; gradient arrows L1454-1457 → `arrow-down`, `arrow-down-right`, `arrow-right`, `arrow-up-right`), `css/editor.css` (the bottom tray on desktop, panels opening above it), `css/style.css` (delete "Editor" leftovers, "Tools — bottoni toolbar", "Pannello sticker", "Pannello testo", "Pannello tape", "Popup di modifica tape", "Pannello colore", "Pannello tool Forme", plus "Tab modalità sfondo" and "Controlli gradiente"), `css/mobile.css` (panel/sheet rules stay; only colours and tokens change), `tests/` (any `data-tool`/label assertion in `panel-close-rule`, `back-navigation-editor`)
- Test: `tests/editor-tools-chrome.test.js` (new)

**Interfaces:**
- Consumes: the `#toolbar` structure (unchanged ids and `data-tool`).

- [ ] **Step 1: Write the failing test** `tests/editor-tools-chrome.test.js` (`loadApp` 1280×800 and 390×844, editor started):
  - `seven tools with icon and short label`: `[data-tool]` labels are `['Sticker','Testo','Nastro','Colore','Sfondo','Foto','Forme']`, each with an `svg.ui-icon`.
  - `no emoji in tool buttons and panel chrome`: run `findEmoji` on each `.tool-btn` and each panel after removing its content grids. Excluded are `.sticker-grid` (sticker content) and `.font-grid` (font samples).
  - `sticker tabs use icons`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Desktop `#toolbar` becomes a horizontal tray at the bottom with the sheet centred above it and wood around it.
  - Panels open above the tray as paper cards. Phone and landscape docks keep their delivery-A geometry; only the look changes.
- [ ] **Step 4: Run.** `npx jest tests/editor-tools-chrome.test.js tests/panel-close-rule.test.js tests/back-navigation-editor.test.js tests/mobile-editor-safe-area.test.js tests/sticker-stacking.test.js tests/desktop-touch-action.test.js --findRelatedTests js/tools.js` + lint. Expected: PASS.
- [ ] **Step 5 (controller): visual check** of every panel at the three viewports. Compare editor print/export against the Task 2 baseline: it must be identical.
- [ ] **Step 6: Commit** `feat(editor): tool tray and panels in the wood-table look (SMG-9)`.

---

### Task 10: Remove `style.css` and the old tokens, full gates

**Files:**
- Delete: `css/style.css`
- Modify: `index.html` (drop the link), `css/canvas.css`, `css/print.css`, `css/mobile.css` (replace any remaining legacy token with its `--ui-*` equivalent), every remaining emoji in chrome
- Test: `tests/no-legacy-style.test.js` (new)

- [ ] **Step 1: Write the failing test** `tests/no-legacy-style.test.js`:
  - `style.css is gone`: `fs.existsSync('css/style.css')` is false and `index.html` has no `style.css` link.
  - `no legacy tokens in any css file`: every `css/*.css` has no match of the legacy-token regex from Task 1.
  - `no UI fonts from the old look`: no css file sets `font-family` to `'Baloo 2'` or `'Quicksand'` (card text is set inline by JS, so it is not affected).
  - `no gradients or coloured glows in the new look`: `readCss` of `base`, `home`, `wizard`, `gallery` and `editor` has no `gradient(`, and every `box-shadow` colour in them comes only from a `--ui-` token (`var(--ui-…)`; no literal `#hex`, `rgb(`/`rgba(` or `hsl(` in `box-shadow` values). The `--ui-*` shadow tokens are defined in `:root` of `base.css`, which is exempt for its own token definitions.
  - `whole-app emoji sweep`: with `loadApp` at 1280×800 and 390×844, visit menu, wizard 1-3, colora, drafts, my-tpls, free and the editor, collecting `findEmoji` on the text of `body` minus `.sticker-grid`, `.font-grid` and `#card-canvas`. The result is `[]`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement.** Move whatever is still in `style.css` into its owner file: `:root` legacy tokens are dropped, and anything else goes to the area its banner names. Replace the legacy tokens in the moved files. Delete `style.css`.
- [ ] **Step 4: Full gates (gate-runner).** `npx eslint js tests` and `npx jest`. Expected: lint clean, all suites green; the test count is 374 plus the new tests.
- [ ] **Step 5 (controller): final visual pass** at the three viewports on every screen. Print-emulated and PNG export of the five formats must be identical to the Task 2 baseline.
- [ ] **Step 6: Commit** `refactor(css): drop style.css and legacy tokens (SMG-9)`.
