# Theme Kits and Coordinated Pieces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each theme becomes a kit of movable illustrated pieces composed per format, and pieces sharing a kit form a "festa" set from which the missing formats are created in one tap.

**Architecture:** Two new data modules: `js/theme-kits.js` holds the kit registry, the per-format recipes and the runtime template builder, and `js/festas.js` holds festa storage. Three new code-drawn or image editor elements: kit piece, age badge and lettering. They follow the photo element pattern in `js/editor.js` and reuse its handle classes, so print and export already hide the handles. A Node script, `scripts/kit-build.js`, built on `sharp`, checks the owner's PNGs and writes WebP files plus the list of ready kits.

**Tech Stack:** Vanilla JS with no bundler (scripts load from `index.html`), Jest 29 + jsdom (`tests/helpers/load-app.js`), ESLint 9, Node + `sharp` (new devDependency, scripts only).

**Spec:** `docs/superpowers/specs/2026-12-03-theme-kits-design.md`

## Global Constraints

- Branch `feat/theme-kits`, based on `feat/wood-table-redesign`.
- Never commit `docs/theme-kit-production.md`, `redesign-mockup.html`, `temi.PNG`, `wizard_cards/` or `theme_art/`.
- Kit ids: `birthday`, `christmas`, `animals`, `space`, `unicorn`, plus `test` for test mode only. Each kit's Italian label equals the old theme `nome`: `Compleanno`, `Natale`, `Animali`, `Spazio`, `Unicorno`.
- Required pieces: `hero`, `sidekick`, `garland`, `tall`, `corner`, `scatter-1`, `scatter-2`, `scatter-3`. Optional piece: `ground`.
- App assets go in `assets/themes/<id>/<piece>.webp`. Owner originals stay in `theme_art/<id>/<piece>.png`.
- SMG-9 UI rules: `--ui-*` tokens, one CSS file per screen, icons from `UiIcons`, and no emoji in the chrome. This covers the new kit sticker tabs too.
- SMG-8 print: one A4 sheet at real size. Print output for old templates and old drafts stays identical.
- Kit pieces store `kitId` and `piece`, never a dataURL.
- Test mode is on only with the URL query `?kit=test`.
- No code comments, except JSDoc on public functions. All identifiers in English. User-facing copy is in Italian, exactly as written in this plan.
- Module pattern for new files is the IIFE from `js/pointer-drag.js:1,103-106`: it uses `module.exports` under jest and `root.<Name>` in the browser.
- Subtask gates: `npx eslint <changed files>` plus `npx jest --findRelatedTests <changed source files> <new test files>`. Run the full `npx jest` only in the final review, before the push.
- Commit messages follow Conventional Commits with the `(SMG-3)` suffix. Never add a Co-Authored-By trailer.

## Review Focus

1. **Old drafts and old user templates have none of the new keys** (`kitPieces`, `badges`, `letterings`, `kitId`, `festaId`, `age`). They must open and print exactly as before, with no exceptions. Test owner: Task 3.
2. **A kit WebP fails to load** (missing file, or test kit off). The element must stay selectable and deletable, and the editor must not throw. Test owner: Task 3.
3. **Age input** `""`, `"0"`, `"100"`, `"5.5"`, `"abc"`, `" 7 "` gives `null`, `null`, `null`, `null`, `null`, `7`. Test owner: Task 5.
4. **Draft save fails** because localStorage is full and `saveDraft`/`updateDraft` returns `false`. The festa record must not be written or updated, and the user sees today's error toast. Test owner: Task 9.
5. **Undo and redo** after adding, moving or deleting a kit piece, badge or lettering restore the exact previous array. Today `renderAll` does not re-render photos. The new elements must re-render on undo. Test owner: Task 3, and Task 5 for the badge.

---

## File Structure

| File | Responsibility |
|---|---|
| `scripts/kit-build.js` (new) | Check `theme_art/<id>/*.png`, write WebP, rewrite `js/theme-kits-ready.js`. CLI: `node scripts/kit-build.js <id>…` |
| `scripts/make-test-kit.js` (new) | Draw the `test` kit's simple shapes into `theme_art/test/*.png` at the minimum sizes |
| `js/theme-kits-ready.js` (new, generated) | `window.THEME_KITS_READY = [...]`, the ids of the ready real kits |
| `js/theme-kits.js` (new) | `window.ThemeKits`: registry, recipes, template builder, presets, age parsing |
| `js/festas.js` (new) | `window.Festas`: festa storage and set queries |
| `js/editor.js` | Kit piece, badge and lettering elements; empty text zones; festa save; "Fai il coordinato"; festa sets on the drafts screen |
| `js/wizard.js` | Kit cards in step 2; age field in step 3; exports `CAMPI_PER_TIPO` and `FORMAT_LABELS` |
| `js/tools.js` | Kit tabs in the sticker panel |
| `js/templates.js` | `window.updateDraft(draft)` |
| `css/canvas.css` | `.kitpiece-el`, `.badge-el`, `.lettering-el`, `.empty-zone` |
| `css/gallery.css` | Festa set cards on the drafts screen |
| `css/print.css` | Hide `.empty-zone` in print and export |
| `index.html` | New script tags, the zone text panel, the festa rename/delete UI |

---

### Task 1: Asset pipeline and test kit

**Files:**
- Create: `scripts/kit-build.js`, `scripts/make-test-kit.js`, `js/theme-kits-ready.js`, `assets/themes/test/*.webp` (9 files)
- Modify: `package.json` (devDependency `sharp`; scripts `"kit:build": "node scripts/kit-build.js"` and `"kit:test-art": "node scripts/make-test-kit.js"`; change `lint` to `eslint js tests scripts`), `eslint.config.*` (Node globals for `scripts/**`), `.gitignore` (add `theme_art/`)
- Test: `tests/kit-build.test.js`

**Interfaces:**
- Produces: `module.exports = { PIECE_SPECS, checkPiece, isKitReady, renderReadyFile, buildKit }` from `scripts/kit-build.js`.
  - `PIECE_SPECS` maps piece name to `{ minWidth, minHeight, required, maxLongSide }`.
  - `checkPiece({ name, width, height, hasAlpha, cornersTransparent }) → string[]` returns Italian error messages; `[]` means OK.
  - `isKitReady(results: {name, errors}[]) → boolean`.
  - `renderReadyFile(ids: string[]) → string` returns the full text of `js/theme-kits-ready.js`.
  - `async buildKit(id, { srcRoot, outRoot }) → {name, errors}[]`.
- Produces: `window.THEME_KITS_READY: string[]`, never containing `test`.

**PIECE_SPECS values** (minimums from the production sheet; `maxLongSide` is the WebP resize cap):

| Piece | minWidth × minHeight | Required | maxLongSide |
|---|---|---|---|
| hero | long side ≥ 2000 | yes | 1600 |
| sidekick | long side ≥ 1400 | yes | 1200 |
| garland | 3000 × 750 | yes | 2400 |
| tall | 700 × 2100 | yes | 1600 |
| corner | 1000 × 1000 | yes | 1000 |
| scatter-1/2/3 | 400 × 400 | yes | 400 |
| ground | 3000 × 500 | no | 2400 |

For hero and sidekick, encode the size as `minWidth = minHeight = 0` plus `minLongSide`. Add `minLongSide` to those two entries only. WebP output uses quality 85.

- [ ] **Step 1: Write the failing tests** in `tests/kit-build.test.js`:
  - `checkPiece` on `{name:'hero', width:2000, height:1800, hasAlpha:true, cornersTransparent:true}` returns `[]`.
  - `hero` at 1999×1999 returns one error containing `"2000"`.
  - `garland` at 3000×700 returns one error containing `"750"`.
  - `hasAlpha:false` returns an error containing `"trasparen"`.
  - `cornersTransparent:false` returns an error containing `"angoli"`.
  - `name:'Hero'` returns an error containing `"nome"`.
  - `isKitReady` is `false` when a required piece is missing or has errors, and `true` when only `ground` is missing.
  - `renderReadyFile(['birthday'])` contains `window.THEME_KITS_READY = ["birthday"];`.
  - Integration: `buildKit('fixture', …)` on a tmpdir. Use `sharp` to create `hero.png` at 2000×2000 RGBA with transparent corners. The result is the hero OK, the other required pieces reported missing, and `hero.webp` exists in `outRoot/fixture/` with a long side of 1600.
- [ ] **Step 2: Run it.** `npx jest tests/kit-build.test.js`. Expected: FAIL, module not found.
- [ ] **Step 3: Install and implement.** Run `npm i -D sharp`, then implement `scripts/kit-build.js`.
  - For transparency, read raw RGBA with `sharp(...).ensureAlpha().raw()`. The 4 corner pixels must have alpha 0.
  - The CLI prints one line per piece: `OK hero` or `ERRORE hero: <msg>`. It then rewrites `js/theme-kits-ready.js` with the union of the previously ready ids and the newly ready ids. `test` is always excluded.
  - Exit code is 1 if any kit is not ready.
- [ ] **Step 4: Implement `scripts/make-test-kit.js`.**
  - Draw one flat SVG shape per piece with sharp from an SVG string, at exactly the minimum size, on a transparent background, into `theme_art/test/`.
  - Shapes: hero is a pink circle, sidekick a blue circle, garland a row of coloured triangles, tall a pink rounded bar, corner a purple quarter circle, scatter-1/2/3 a yellow star, dot and square, ground a green strip.
- [ ] **Step 5: Run** `npm run kit:test-art && npm run kit:build test`. Expected: 9 `OK` lines and the files in `assets/themes/test/`. `js/theme-kits-ready.js` still has `[]` for the real kits.
- [ ] **Step 6: Run** `npx jest tests/kit-build.test.js` (PASS) and `npm run lint` (clean).
- [ ] **Step 7: Commit:** `feat(kits): asset pipeline and test kit (SMG-3)`. Stage `scripts/`, `assets/themes/test/`, `js/theme-kits-ready.js`, `package.json`, `package-lock.json`, the eslint config, `.gitignore` and `tests/kit-build.test.js`.

---

### Task 2: Kit registry, recipes and runtime template

**Files:**
- Create: `js/theme-kits.js`
- Modify: `index.html` (before `wizard.js`, add `theme-kits-ready.js` then `theme-kits.js`)
- Test: `tests/theme-kits.test.js`

**Interfaces:**
- Produces `window.ThemeKits`:
  - `KITS: Kit[]`, where `Kit = { id, label, palette: string[5], accent, background, font }`. Palettes come from the production sheet; `accent = palette[0]`.
    - birthday: `#FF6B9D, #FFD93D, #5BC0EB, #9BE564, #C77DFF`
    - christmas: `#1E5F3F, #2E7D5A, #E63946, #F4D35E, #FFFFFF`
    - animals: `#FF9A3C, #A8DCFF, #C8F0D8, #FFD93D, #8B5E3C`
    - space: `#0F1438, #1A1F4E, #7E3FA8, #FFD93D, #5BC0EB`
    - unicorn: `#FFB5D8, #C77DFF, #A8DCFF, #FFFFFF, #FFD93D`
    - test: label `Prova`, birthday palette.
  - `background` is a soft CSS colour or gradient of the palette (builder's value). `font` is `'Baloo 2'` for every kit.
  - `isTestMode(search: string) → boolean`: true when the query has `kit=test`.
  - `availableKits(search = location.search) → Kit[]`: the ready kits from `THEME_KITS_READY` in `KITS` order, plus `test` last in test mode.
  - `getKit(id) → Kit | null`.
  - `kitForThemeName(nome, search) → Kit | null`: the available kit whose `label === nome`.
  - `pieceSrc(kitId, piece) → 'assets/themes/<kitId>/<piece>.webp'`.
  - `RECIPES: { [tipo]: { viewBox: [w, h], pieces: Placement[], zones: Zone[], badge: {xPct, yPct, widthPct} } }`.
    - `Placement = { piece, xPct, yPct, widthPct, rotation, z }`.
    - `Zone = { fields: string[], x, y, width, height }`, in viewBox units.
  - `buildKitTemplate(kitId, tipo) → { nome, kitId, background, coloreAccento, svg }`. `svg` is `<svg xmlns=… viewBox="0 0 w h" class="template-svg" preserveAspectRatio="none">` with one `<rect data-text-zone="f1|f2" fill="none" …>` per zone.
  - `buildRecipePieces(kitId, tipo, makeId: () => string) → KitPiece[]`. It drops placements whose piece is `ground`, so the scene stands on the bottom edge (spec: ground optional; no kit ships it yet).
  - `letteringPresets(kitId) → string[]`.
  - `parseAge(input) → number | null`.
- `KitPiece = { id, kitId, piece, xPct, yPct, widthPct, rotation, z }`.

**Recipe rules** (the exact numbers are the builder's call): the layout table in the spec, "Recipes". Viewboxes: invito 800×566, biglietto 800×533, certificato 566×800, segnalibro 267×800, striscione 1200×300. Zones must cover exactly the fields of `CAMPI_PER_TIPO[tipo]` (`js/wizard.js:32`).

- [ ] **Step 1: Write the failing tests** in `tests/theme-kits.test.js` (require the module, and set `global.THEME_KITS_READY`):
  - `isTestMode('?kit=test')` is true; `isTestMode('')` and `isTestMode('?kit=x')` are false.
  - With `THEME_KITS_READY = ['space']`:
    - `availableKits('')` maps to `['space']`;
    - `availableKits('?kit=test')` maps to `['space', 'test']`;
    - `kitForThemeName('Spazio', '')` has id `'space'`;
    - `kitForThemeName('Natale', '')` is `null`.
  - For each of the 5 formats, the union of `RECIPES[tipo].zones[].fields`, sorted, equals the sorted field ids listed in this test. Copy them from `CAMPI_PER_TIPO`: biglietto `a_chi, messaggio, firma`; striscione `principale, secondario`; certificato `premiato, motivazione, firmato_da`; segnalibro `nome, frase`; invito per `CAMPI_PER_TIPO.invito`.
  - Every placement and the badge have `xPct`, `yPct` in [0, 100] and `widthPct` in (0, 100].
  - Invito and biglietto: the `hero` placement has `xPct < 50` and `yPct > 50`, and every zone has `x >= viewBox[0] / 2`.
  - Segnalibro has a `tall` placement and no `hero`.
  - `buildKitTemplate('test', 'invito').svg` contains `viewBox="0 0 800 566"` and one `data-text-zone` per zone. `.kitId` is `'test'`.
  - `buildRecipePieces('test', 'biglietto', idGen)` has no `ground` entry, and each id comes from `idGen`.
  - `letteringPresets('birthday')` equals `['Auguri!', 'Sei invitato!', 'Grazie!', 'Evviva!', 'Bravo!', 'Buon compleanno!']`. `christmas` ends with `'Buon Natale!'`. `space` has length 5.
  - `parseAge`: the Review Focus 3 cases, plus `'1'` gives 1 and `'99'` gives 99.
- [ ] **Step 2: Run** `npx jest tests/theme-kits.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `js/theme-kits.js` with the IIFE pattern. In the browser it reads `root.THEME_KITS_READY || []`.
- [ ] **Step 4: Run** the test (PASS). Then run `npx jest --findRelatedTests index.html tests/theme-kits.test.js` and a load-app smoke test, `tests/gallery-screens.test.js`, to prove the new script tags load.
- [ ] **Step 5: Commit:** `feat(kits): kit registry and per-format recipes (SMG-3)`.

---

### Task 3: Kit piece element

**Files:**
- Modify: `js/editor.js`:
  - `init` defaults (206-304) and its render order (360-397);
  - `renderAll` (2349-2386);
  - a new block next to the photo code (864-1139);
  - `_useDraft` (3993-4019).
- Modify: `css/canvas.css`.
- Test: `tests/kit-piece.test.js`

**Interfaces:**
- Consumes: `ThemeKits.pieceSrc`.
- Produces, on `window.editor`:
  - `addKitPiece(kitId, piece) → KitPiece`: centre 50/50, `widthPct` 30, z = max kit-piece z + 1;
  - `renderKitPieces()`;
  - `_removeKitPiece(id)`.
- Produces state: `APP_STATE.kitPieces: KitPiece[]`, default `[]`.

**Decisions:**
- The DOM is `div.kitpiece-el[data-id]` > `img[draggable=false]`, with the same handle markup and classes as photos: `.photo-handle-*`, `.photo-rotate-handle` and `.photo-delete-btn`. Existing print and export rules then hide them with no CSS change.
- Generalise the photo handlers `_attachPhotoMoveDrag`, `_attachPhotoResize`, `_attachPhotoRotate`, `_applyPhotoStyle` and `_selectPhoto` to take the data object and its collection key (`'photos'` or `'kitPieces'`). Do not copy them. Photo behaviour stays byte-identical, and the existing `tests/editor-pointer.test.js` proves it.
- Layering (spec, fixed stack): `.kitpiece-el` sits above `svg.template-svg` and below every text layer, photos and stickers. Read the current z-indexes in `css/canvas.css`. Give kit pieces a z-index band under the lowest text z-index, with `--kp-z` ordering inside the band.
- `kitPieces` must re-render from both `init` and `renderAll`. Rendering photos in `renderAll` too is out of scope; do not change it.

- [ ] **Step 1: Write the failing tests** in `tests/kit-piece.test.js` with `loadApp()`, following `tests/editor-pointer.test.js:130-195`:
  - `addKitPiece('test', 'hero')` adds one `.kitpiece-el` whose img `src` ends with `assets/themes/test/hero.webp`. The state entry has no `src` key.
  - Dragging the element changes `xPct`/`yPct`. The corner handle changes `widthPct`. The rotate handle changes `rotation`. The delete button removes it from the DOM and from the state.
  - Undo after add gives `kitPieces` of length 0. Redo gives it back with the same id (Review Focus 5).
  - Firing the img `error` event leaves the element in the DOM and still deletable, with no console error (Review Focus 2).
  - Old draft (Review Focus 1): `_useDraft` a draft whose `state` has no `kitPieces`, `badges`, `letterings`, `kitId`, `festaId` or `age`. `init` does not throw, `APP_STATE.kitPieces` is `[]`, and `#card-canvas` holds no `.kitpiece-el`.
- [ ] **Step 2: Run** `npx jest tests/kit-piece.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the decisions above.
- [ ] **Step 4: Run** `npx jest --findRelatedTests js/editor.js tests/kit-piece.test.js`. Expected: PASS, including the existing photo tests.
- [ ] **Step 5: Commit:** `feat(editor): movable kit piece element (SMG-3)`.

---

### Task 4: Kits in the wizard

**Files:**
- Modify: `js/wizard.js`:
  - `renderStep2` (175-206), `selectTemplate` (321-326), `renderStep3` (351-452);
  - the `restartWizard` reset (764-785);
  - export `CAMPI_PER_TIPO` and `FORMAT_LABELS` on `window.wizard` (805).
- Modify: `js/editor.js`, `init`: place the recipe on a fresh kit card.
- Test: `tests/wizard-kits.test.js`

**Interfaces:**
- Consumes: `ThemeKits.kitForThemeName`, `availableKits`, `buildKitTemplate`, `buildRecipePieces`, `parseAge`, `pieceSrc`, `getKit`.
- Produces state keys: `APP_STATE.kitId: string | null`, `APP_STATE.festaId: string | null`, `APP_STATE.age: number | null`. `restartWizard` sets all three to `null`.
- Produces: `window.wizard.FORMAT_LABELS = { invito: 'Invito', biglietto: 'Biglietto', certificato: 'Certificato', segnalibro: 'Segnalibro', striscione: 'Striscione' }`, and `window.wizard.CAMPI_PER_TIPO`.

**Decisions:**
- **Step 2.** For each base template, if `kitForThemeName(t.nome)` returns a kit, the card stands for the kit: `data-kit-id` is set and the thumbnail is `MiniSheet.render` of the kit template's background. The SVG adds an `<image href="pieceSrc(kit, 'hero')">` at the recipe's hero placement. In test mode, also add a `Prova` card.
- **Selecting a kit card** sets these keys:
  - `template = buildKitTemplate(kitId, tipo)`;
  - `kitId`;
  - `font = kit.font`;
  - `festaId = 'fst_' + Date.now().toString(36) + random5`. The id only; the record is written on first save (Task 9).
- **Selecting a normal card** sets `kitId`, `festaId` and `age` to `null`.
- **Step 3.** When `kitId` is set, add the input `.wizard-input[data-field="age"]`, `type="number"`, `min=1`, `max=99`, `inputmode="numeric"`, label `Quanti anni compie?`, placeholder `Es: 5`. On input it writes `APP_STATE.age = ThemeKits.parseAge(value)`. It does not write to `testi`.
- **Editor `init`.** When `kitId` is set, `_restoredFromDraft` is false and `kitPieces` is empty, set `kitPieces = buildRecipePieces(kitId, tipo, idGen)`. When `age` is set, also add one badge at the recipe badge position; this needs Task 5, so wire it there.

- [ ] **Step 1: Write the failing tests** in `tests/wizard-kits.test.js`. Use `loadApp()` and set `window.THEME_KITS_READY = []` plus a `?kit=test` URL; if needed, use the JSDOM `url` option in `createAppWindow`.
  - Step 2 for `invito` shows 5 base cards plus one `[data-kit-id="test"]`.
  - Without `?kit=test` there is no `[data-kit-id]` card.
  - Selecting the test card gives `APP_STATE.kitId === 'test'`, `festaId` matching `/^fst_/`, and `template.kitId === 'test'`.
  - Step 3 then shows `[data-field="age"]`. Typing `"6"` gives `APP_STATE.age === 6`. Selecting a normal card hides the field and resets `age` to `null`.
  - After `#btn-start-editor`, the canvas holds one `.kitpiece-el` per non-ground recipe placement.
  - Old flow unchanged: picking `TEMPLATES.invito[0]` gives a canvas with zero `.kitpiece-el`, and `kitId === null`.
- [ ] **Step 2: Run** `npx jest tests/wizard-kits.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest --findRelatedTests js/wizard.js js/editor.js tests/wizard-kits.test.js`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(wizard): kit cards and age field (SMG-3)`.

---

### Task 5: Age badge element

**Files:**
- Modify: `js/editor.js` (new badge block; the `init` badge placement from Task 4), `css/canvas.css`
- Test: `tests/age-badge.test.js`

**Interfaces:**
- Consumes: `ThemeKits.getKit`, `RECIPES[tipo].badge`, `parseAge`.
- Produces: `editor.addAgeBadge(value: number, placement?: {xPct, yPct, widthPct}) → Badge`, `editor.renderBadges()`, `editor._setBadgeValue(id, value)`.
- Produces state: `APP_STATE.badges: Badge[]`, default `[]`. `Badge = { id, value, xPct, yPct, widthPct, rotation, z, editedAt }`.

**Decisions:**
- Markup: `div.badge-el[data-id]` holds an inline `<svg viewBox="0 0 100 100">` with:
  - a circle `r=44` filled with the kit `accent`, or `#5BC0EB` when no kit is set, with a white stroke of 6;
  - `<text>` for the number, font-size 46, in the card font `APP_STATE.font`;
  - `<text>anni!</text>`, font-size 14;
  - a CSS `filter: drop-shadow` for the soft shadow.
- Handles: the photo handle classes, through the generalised handlers from Task 3, with collection key `'badges'`.
- Layer: the sticker layer, z from the same `max(40, …) + 1` rule as `addSticker` (`js/editor.js:720-731`), computed over stickers, badges and letterings together.
- **Edit.** A tap without drag (`PointerDrag` `onEnd` with no movement) opens an inline `input[type=number][min=1][max=99]` over the badge. Enter or blur calls `_setBadgeValue(id, parseAge(value))`, which updates `value` and sets `editedAt = Date.now()`. A `null` result keeps the old value. Each edit is one undo step.
- `editedAt` is set on create too. It feeds the festa age rule in Task 9.

- [ ] **Step 1: Write the failing tests** in `tests/age-badge.test.js`:
  - `addAgeBadge(5)` creates a `.badge-el` whose SVG text contents are `5` and `anni!`. The circle fill equals the test kit accent when `APP_STATE.kitId = 'test'`.
  - A tap opens the input. Typing `12` and pressing Enter gives `value === 12` and a larger `editedAt`. Typing `abc` keeps `12`.
  - Undo restores 5 (Review Focus 5).
  - Task 4 wiring: wizard kit card plus `age = 6`, then the editor shows one `.badge-el` with `6` at the recipe badge `xPct`/`yPct`. With `age = null` there is no `.badge-el`.
  - Print hides the badge handles: `body.printing` plus a computed style check is not available in jsdom. Instead assert that the handles carry the photo handle classes.
- [ ] **Step 2: Run** `npx jest tests/age-badge.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest --findRelatedTests js/editor.js tests/age-badge.test.js`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(editor): age badge element (SMG-3)`.

---

### Task 6: Lettering stickers

**Files:**
- Modify: `js/editor.js`, `css/canvas.css`
- Test: `tests/lettering.test.js`

**Interfaces:**
- Produces: `editor.addLettering(text: string, style: 'ribbon' | 'bubble', colorIndex: number) → Lettering`, `editor.renderLetterings()`, `editor._setLetteringText(id, text)`.
- Produces state: `APP_STATE.letterings: Lettering[]`, default `[]`. `Lettering = { id, text, style, colorIndex, xPct, yPct, widthPct, rotation, z }`.

**Decisions:**
- Markup: `div.lettering-el[data-id][data-style]` holds an inline SVG:
  - `ribbon` is a banner path with notched ends;
  - `bubble` is a rounded speech bubble with a tail.
  - The fill is the kit `palette[colorIndex % 5]`, or the birthday palette when no kit is set. The text is white `<text>` in `Fredoka`, with `textLength` capped to the shape width so long phrases shrink instead of overflowing.
- Handles, layer and z follow the badge pattern (Task 5), with collection key `'letterings'`.
- **Edit.** A tap without drag opens an inline `input[type=text][maxlength=40]`. Empty text on confirm keeps the old text.

- [ ] **Step 1: Write the failing tests:**
  - `addLettering('Evviva!', 'ribbon', 1)` renders `[data-style="ribbon"]` whose text is `Evviva!` and whose fill is `palette[1]` of the active kit.
  - The edit flow changes the text, and empty input keeps it.
  - Move, resize and delete work.
  - Undo after add removes the lettering.
- [ ] **Step 2: Run** `npx jest tests/lettering.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest --findRelatedTests js/editor.js tests/lettering.test.js`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(editor): lettering stickers (SMG-3)`.

---

### Task 7: Kit tabs in the sticker panel

**Files:**
- Modify: `js/tools.js` (`_buildPanelHTML` 180-202, `_bindPanelEvents` 204-230), `css/editor.css`
- Test: `tests/sticker-kit-tabs.test.js`

**Interfaces:**
- Consumes: `ThemeKits.availableKits`, `pieceSrc`, `letteringPresets`, `editor.addKitPiece`, `editor.addLettering`, `editor.addAgeBadge`.

**Decisions:**
- **Tabs.** One `.sticker-tab[data-kit]` per available kit, placed before the 6 emoji tabs. The kit of `APP_STATE.kitId` comes first. Each tab icon is an `<img>` of the kit's `hero` WebP, never an emoji.
- **Grid content of a kit tab:**
  1. `button.sticker-item[data-kit-piece="<piece>"]` per required piece, each showing its WebP;
  2. `button.sticker-item[data-lettering="<text>"]` per preset, showing the text as a small ribbon;
  3. one `button.sticker-item[data-badge]` showing the medal with `5`.
- **Clicks.**
  - A piece calls `addKitPiece(kitId, piece)`.
  - A lettering calls `addLettering(text, i % 2 ? 'bubble' : 'ribbon', i)`, where `i` is the preset index.
  - The badge calls `addAgeBadge(APP_STATE.age || 5)`.
- The tabs show wherever the panel shows: kit cards, old templates and the free sheet. Adding never changes `kitId` or `festaId`.
- The panel is built once per editor open. Make sure the kit order is computed when the panel opens, so a new card with another kit reorders it. Read how `tools.sticker.init` runs on each `editor.init`.

- [ ] **Step 1: Write the failing tests** (`loadApp`, `?kit=test`):
  - The panel has a `[data-kit="test"]` tab with 8 `[data-kit-piece]`, 5 `[data-lettering]` and 1 `[data-badge]`.
  - A click on `[data-kit-piece="hero"]` adds one `.kitpiece-el`.
  - On an old `TEMPLATES.biglietto[0]` card, the test tab still exists. After adding a piece, `APP_STATE.festaId` is still `null`.
  - The panel markup contains no emoji. Use `tests/helpers/emoji.js`.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest --findRelatedTests js/tools.js tests/sticker-kit-tabs.test.js`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(stickers): kit tabs with pieces, lettering and badge (SMG-3)`.

---

### Task 8: Empty text zones and the zone text panel

**Files:**
- Modify: `js/editor.js` (`_renderTextsInSvgZones` 576-643), `index.html` (`#zone-text-panel`), `css/canvas.css`, `css/editor.css`, `css/print.css`
- Test: `tests/empty-zones.test.js`

**Interfaces:**
- Consumes: `window.wizard.CAMPI_PER_TIPO`.
- Produces: `editor._openZonePanel(fields: string[])`, `editor._applyZoneTexts(values: {[field]: string})`.

**Decisions:**
- Only on kit templates (`APP_STATE.template.kitId`): a zone whose fields are all empty renders `div.empty-zone` at the zone rect, with a dashed border and the field labels from `CAMPI_PER_TIPO`, for example `A chi?`. Old templates are unchanged.
- **Hiding.** Add `.empty-zone` to every hide list in `css/print.css`: `body.printing`, `body.exporting-png #card-canvas` and `@media print`.
- **Panel.** Tapping `.empty-zone` opens `#zone-text-panel`. It is a `ui-slip` sheet in the SMG-9 style with one labelled input per field (textarea when the field type is `textarea`), plus the buttons `Fatto` and `Annulla`.
- **Fatto.** Write the values into `APP_STATE.testi`, then run the same text path the wizard path uses (`renderTexts` plus `_materializeWizardTexts`). Read that function first. The filled zone must end up identical to a zone filled in the wizard. Clear `wizardTextsMaterialized` for those fields if needed. The whole change is one undo step.

- [ ] **Step 1: Write the failing tests:**
  - A kit card with empty `testi` shows one `.empty-zone` per recipe zone, with label text from `CAMPI_PER_TIPO`.
  - An old template with empty `testi` shows zero `.empty-zone`.
  - Tap, fill `a_chi = "Marco"` and press `Fatto`: the zone is gone, and the canvas shows `Marco` the same way as a wizard-filled `a_chi`. Compare against a second app instance filled through the wizard, by text content and by the element class.
  - Undo brings the empty zone back.
  - `css/print.css` text contains `.empty-zone` inside each of the three hide blocks. Use `tests/helpers/read-css.js`.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest --findRelatedTests js/editor.js tests/empty-zones.test.js`, plus the print CSS tests by name (`npx jest print`). Expected: PASS.
- [ ] **Step 5: Commit:** `feat(editor): tappable empty text zones on kit cards (SMG-3)`.

---

### Task 9: Festa storage and festa-aware save

**Files:**
- Create: `js/festas.js`
- Modify:
  - `index.html` (script after `templates.js`);
  - `js/templates.js` (`window.updateDraft`, after `saveDraft` 1966);
  - `js/editor.js`: the save-draft button handler (2863-2873), `saveAsDraft` (3835-3869), `_useDraft` (3993-4019), `saveAsTemplate` (3548-3585), `_useUserTemplate` (3720-3727), and draft delete in `_renderDraftsGrid`.
- Test: `tests/festas.test.js`, `tests/festa-save.test.js`

**Interfaces:**
- Produces `window.updateDraft(draft) → boolean`: replaces the draft with the same id; returns `false` if the id is missing or storage throws.
- Produces `window.Festas`, storage key `studiomagico_festas`:
  - `getFestas() → Festa[]`
  - `getFesta(id) → Festa | null`
  - `upsertFesta(festa) → boolean`
  - `deleteFesta(id, { deleteDraft }) → void`: deletes the festa and every draft whose `state.festaId === id`.
  - `festaName(testi, kitLabel) → string`: the first non-empty of `testi.festeggiato`, `a_chi`, `premiato`, `nome`, trimmed; otherwise `'Festa ' + kitLabel`.
  - `draftsOf(festaId, drafts) → { [tipo]: draft }`
  - `missingFormats(festaId, drafts, allTipi) → string[]`: in `allTipi` order.
  - `pruneEmpty(drafts) → void`: deletes the festas that have no drafts.
- `Festa = { id, nome, kitId, background, font, age, updatedAt }`.
- Produces `editor.saveFestaPiece() → boolean`.
- Produces transient state `APP_STATE._openDraftId`. It is `_`-prefixed, so it is never serialised.

**Decisions:**
- **Opening a draft.** `_useDraft` sets `_openDraftId = draft.id`, and so does `saveFestaPiece` after its first save. Any path that resets the state clears it.
- **Save routing.** The save-draft button calls `saveFestaPiece()` when `APP_STATE.festaId` is set. Otherwise it calls today's modal flow, so loose drafts are unchanged.
- **`saveFestaPiece`:**
  1. Load the festa, or create it in memory as `{ id: festaId, nome: festaName(testi, kit.label), kitId, … }`.
  2. Find the target draft: `_openDraftId`, else `draftsOf(festaId)[tipo]`. Overwrite it with `updateDraft`, else `saveDraft` a new one. Its name is `` `${festa.nome} · ${FORMAT_LABELS[tipo]}` ``.
  3. Only if step 2 returned `true`: set the festa's `background = template.background`, `font = APP_STATE.font`, and `age` = the `value` of the badge with the highest `editedAt`, or `null` when there is no badge. Set `updatedAt` and call `upsertFesta`.
  4. Show the same success or error toasts as `saveAsDraft` (Review Focus 4).
- **Drafts screen delete.** After `deleteDraft`, call `Festas.pruneEmpty(getDrafts())`.
- **User templates.** `saveAsTemplate` also stores `kitId` and copies `kitPieces`, `badges` and `letterings` into `snapshot`. It never stores `festaId`. `_useUserTemplate` with a `kitId` restores them and assigns a fresh `festaId`. Without `kitId`, it sets `festaId = null`.

- [ ] **Step 1: Write the failing tests** in `tests/festas.test.js`, the pure module:
  - `festaName({a_chi: ' Marco '}, 'Compleanno')` is `'Marco'`; `festaName({}, 'Spazio')` is `'Festa Spazio'`.
  - `draftsOf` and `missingFormats` work on a fixture with an invito and a biglietto: missing gives `['certificato', 'segnalibro', 'striscione']` for the 5-format order.
  - `pruneEmpty` removes a festa with no drafts and keeps one with drafts.
  - `deleteFesta` calls `deleteDraft` once per festa draft.
- [ ] **Step 2: Write the failing tests** in `tests/festa-save.test.js` (`loadApp`, `?kit=test`, wizard kit card for invito with `festeggiato = 'Marco'` and `age = 5`):
  - Save gives no modal, 1 draft named `Marco · Invito`, and 1 festa `{ nome: 'Marco', kitId: 'test', age: 5 }`.
  - Saving again gives still 1 draft (overwritten) with a new `updatedAt`.
  - Edit the badge to 6, then save: the festa `age` is 6. Delete the badge, then save: the festa `age` is `null`.
  - Leaving the wizard after picking the kit, without saving, gives zero festas.
  - Make `saveDraft` return `false`: zero festas and the error toast is shown (Review Focus 4).
  - A loose old-template save still opens `#modal-save-draft`.
  - Deleting the only draft of a festa from the drafts screen gives zero festas.
  - A user template saved from a kit piece has no `festaId`. Using it gives `APP_STATE.festaId` matching `/^fst_/`, different from the original, and the kit pieces restored.
- [ ] **Step 3: Run** both tests. Expected: FAIL.
- [ ] **Step 4: Implement.**
- [ ] **Step 5: Run** `npx jest --findRelatedTests js/festas.js js/templates.js js/editor.js tests/festas.test.js tests/festa-save.test.js`. Expected: PASS.
- [ ] **Step 6: Commit:** `feat(festa): festa storage and in-place save of festa pieces (SMG-3)`.

---

### Task 10: "La mia festa" sets, "+" slots and "Fai il coordinato"

**Files:**
- Modify:
  - `js/editor.js`: `_renderDraftsGrid` 3913-3990, `_setupActionButtons` 2756-2902, and the new `openFestaFormat`;
  - `js/mobile-shell.js`: tray list at l.3-8;
  - `js/ui-icons.js`: add an icon if needed, and update `tests/ui-icons.test.js` `REQUIRED`;
  - `index.html`;
  - `css/gallery.css`.
- Test: `tests/festa-sets.test.js`

**Interfaces:**
- Consumes: `Festas.*`, `ThemeKits.buildKitTemplate`, `buildRecipePieces`, `RECIPES`, `pieceSrc`, `editor.addAgeBadge`, `wizard.FORMAT_LABELS`, `wizard.FORMATS`.
- Produces: `editor.openFestaFormat(festaId, tipo)`, `editor.coordinate()`.

**Decisions:**
- **Drafts screen.** Festas come first, as `div.festa-set.ui-slip[data-festa-id]`, sorted by `updatedAt` descending. Then the loose drafts follow, in today's grid with today's markup. Loose drafts are the drafts without `state.festaId`, plus any whose festa is missing.
- **Set header.**
  - The festa name is a button. A tap renames it: an inline input saved with `upsertFesta`, which keeps the draft names as they are.
  - A delete button uses the existing confirm dialog (`#confirm-overlay`), with the text `Cancellare tutta la festa e i suoi pezzi?`. On confirm it calls `deleteFesta`.
- **Set body.** One slot per format, in the `wizard.FORMATS` order:
  - **Made piece:** `button.festa-piece[data-tipo]` in the format's proportions. The background is the festa background with the kit `hero` image centred-bottom, plus the format label. A tap calls `_useDraft`.
  - **Missing format:** `button.festa-slot-add[data-tipo]` with a dashed border and the text `+ <FORMAT_LABELS[tipo]>`. A tap calls `openFestaFormat`.
- **`openFestaFormat(festaId, tipo)`.** Build a fresh `APP_STATE`:
  - `tipo`;
  - `template = buildKitTemplate(kitId, tipo)` with `background` = festa background;
  - `font` = festa font;
  - `kitId`, `festaId`, `age` from the festa;
  - `testi = {}`;
  - `kitPieces` from the recipe.
  Then `init()`, and add one badge when `age` is set. No wizard step runs. The empty zones from Task 8 show.
- **"Fai il coordinato".**
  - A new tray button `action-btn-coordinate` with the label `Fai il coordinato`, a `UiIcons` icon, and placement in the tray right after save-draft.
  - It shows only when `APP_STATE.festaId` is set, toggled in `init`.
  - Click: `saveFestaPiece()`. If that returns `true`, open the drafts screen with the festa set scrolled into view and briefly highlighted.

- [ ] **Step 1: Write the failing tests** in `tests/festa-sets.test.js` (`loadApp`, `?kit=test`):
  - A saved invito festa on the drafts screen shows 1 `.festa-set`, with 1 `.festa-piece[data-tipo="invito"]` and 4 `.festa-slot-add`. Loose old drafts render after the set with their old classes.
  - Tapping `+ Biglietto` opens the editor with these results:
    - `tipo === 'biglietto'`;
    - same `festaId`;
    - template `background` = festa background;
    - `font` = festa font;
    - one `.badge-el` with the festa age;
    - `.empty-zone` elements present;
    - `.kitpiece-el` count = biglietto recipe count without ground.
  - Saving it gives the drafts screen 2 `.festa-piece` and 3 `.festa-slot-add`, and the draft name `Marco · Biglietto`.
  - Renaming the festa to `Luca` gives `getFesta().nome === 'Luca'`.
  - Deleting the set with confirm removes the festa and both drafts.
  - Tray: `.action-btn-coordinate` is hidden on an old-template card and visible on a kit card. Clicking it saves, then shows `#screen-drafts`.
  - No emoji in the new markup.
- [ ] **Step 2: Run** the test. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npx jest --findRelatedTests js/editor.js js/mobile-shell.js js/ui-icons.js tests/festa-sets.test.js`, plus `npx jest gallery-screens mobile-shell`. Expected: PASS.
- [ ] **Step 5: Commit:** `feat(festa): festa sets with + slots and Fai il coordinato (SMG-3)`.

---

### Task 11: Final gates and print check

**Files:** none new, unless a fix is needed.

- [ ] **Step 1: Run** the full `npx jest` and `npm run lint`. Expected: all green, with the count above the 602 baseline.
- [ ] **Step 2: Run the print baseline.** Print an old-template card and an old draft and compare with `%TEMP%/sm-baseline/`; they must be identical, with the known invito 1 px exception. Also print the test-kit festa in all 5 formats and confirm visually (screenshots via the `browser` agent at `?kit=test`) that:
  - the pieces are sharp;
  - nothing is stretched;
  - the empty-zone boxes are absent.
- [ ] **Step 3: Owner check.** Add the spec's "Owner check" checklist to SMG-3's Definition of Done, and move SMG-3 to in-review with the evidence.
