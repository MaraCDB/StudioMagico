# Consegna A — Layout mobile, touch e schermo intero — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Studio Magico usabile su telefono: foglio sempre visibile, tutto manipolabile col dito, zoom/pan del foglio, schermo intero orizzontale, wizard leggibile; desktop invariato salvo stile e zoom.

**Architecture:** Stesso DOM, riorganizzato dal CSS sotto il breakpoint mobile (approccio 1 dello spec). Moduli nuovi piccoli e testabili, caricati come script globali prima di `editor.js`: `pointer-drag.js` (gesti a un dito), `zoom-math.js` (funzioni pure), `stage.js` (misura fissa del foglio, fit, zoom/pan), `layout-mode.js`, `mobile-shell.js` (header compatto, menu ⋯, bottom sheet), `fullscreen.js`. `editor.js` e `tools.js` vengono modificati solo nei punti indicati.

**Tech Stack:** HTML/CSS/JS vanilla senza bundler, GitHub Pages. Dev: ESLint 9 (flat config), Jest 29 + jest-environment-jsdom.

**Spec:** `docs/superpowers/specs/2026-11-26-mobile-layout-design.md` (leggerlo prima di ogni task).

## Global Constraints

- Branch di lavoro: `feat/mobile-layout`. Commit locali per task; push solo a fine consegna dopo la suite completa.
- Messaggi di commit Conventional Commits, **senza** trailer `Co-Authored-By`.
- Breakpoint mobile: `(max-width: 760px), (orientation: landscape) and (max-height: 500px)`. Mobile orizzontale: `(orientation: landscape) and (max-height: 500px)`. Una sola definizione JS in `layout-mode.js`, stessa query nel CSS.
- Header mobile editor 46px; dock 64px; bottom sheet max `45dvh`; target touch minimo 44×44px.
- Zoom: da fit a scala assoluta 4 (1 = misura di riferimento del foglio); passo pulsanti ×1.25; indicatore = `round(scale / fit × 100)%`.
- Misure di riferimento del foglio (px, larghezza × altezza): biglietto 700×466.67; striscione 900×225; certificato 500×666.67; segnalibro 220×660; invito 600×424.24; colora portrait 560×792; colora landscape 800×565.66; libero `600×ratio` × 600 (ratio = `freeSize.w / freeSize.h`).
- Testi UI in italiano. Identificatori nuovi in inglese. Dentro le funzioni modificate le variabili/funzioni locali italiane si rinominano in inglese; **non** si rinominano chiavi di dati persistiti o di `APP_STATE` (`tipo`, `testi`, `sfondo`, campi di bozze e template), perché romperebbe bozze e template salvati.
- CSS nuovo usa solo nomi inglesi; le variabili italiane esistenti restano come alias.
- Nessun commento nel codice tranne JSDoc delle funzioni pubbliche dei moduli nuovi.
- Pattern modulo (tutti i file nuovi in `js/`):
  ```js
  (function (root) {
    const api = { /* ... */ };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.ModuleName = api;
  })(typeof window !== 'undefined' ? window : globalThis);
  ```
  Dipendenze tra moduli: `const ZoomMath = (typeof module !== 'undefined' && module.exports) ? require('./zoom-math.js') : window.ZoomMath;`
- Regola delle coordinate col foglio scalato: le conversioni client → percentuale usano `getBoundingClientRect()` (coerente con `clientX`); ogni misura in px **dentro** `#card-canvas` usa `offsetWidth`/`offsetHeight` (non scalate).
- Gate per subtask: `npx eslint js tests` + `npx jest --findRelatedTests <file sorgente toccati>` + i test nuovi. Suite completa (`npx jest`) solo nel Task 11 e prima del push. I gate li esegue l'agente `gate-runner`.

## Review Focus

1. **Foglio zoomato + misure in px dentro il foglio** (washi `renderTape` `editor.js:1820`, `initBrushCanvas` `editor.js:2140`, anteprima template `editor.js:3405`): con scala ≠ 1 non devono raddoppiare la scala. → test `tape geometry ignores stage scale` nel Task 5.
2. **Esporta PNG / Stampa con zoom attivo o pannello aperto**: l'output è identico a quello a scala 1; il transform si ripristina anche se l'export fallisce. → test `withNeutralTransform restores after rejection` nel Task 5.
3. **Rotazione del telefono o tastiera iOS che apre** (lo stage cambia misura): se si era a fit si rifà il fit; se si era zoomati la scala resta e il pan viene riportato nei limiti. → test `resize keeps zoom and clamps pan` nel Task 6.
4. **Modifica di un testo (contenteditable) su touch**: toccare dentro un testo in modifica posiziona il cursore; il gesto non chiama `preventDefault` e non trascina. → test `editing text element is not dragged` nel Task 3.
5. **Gesto interrotto dal sistema** (`pointercancel`: notifica, gesto di sistema, chiamata): l'elemento torna alla posizione iniziale, niente stato "dragging" bloccato, niente voce di undo. → test `pointercancel restores start state` nel Task 3.

---

### Task 1: Tooling di sviluppo e harness di test

**Files:**
- Create: `package.json`, `eslint.config.js`, `tests/helpers/load-app.js`, `tests/helpers/pointer.js`, `tests/app-smoke.test.js`
- Modify: `.gitignore`, violazioni ESLint esistenti in `js/*.js`

**Interfaces:**
- Produces:
  - `loadApp({ width = 1280, height = 800, onError = null } = {}) → { window, document, editor, tools }` in `tests/helpers/load-app.js`: carica il `<body>` di `index.html` in jsdom ed esegue con `window.eval` gli script locali nell'ordine di `index.html` (esclusi quelli da CDN), poi lancia `DOMContentLoaded`. Stub di `window.matchMedia` controllato da `width`/`height` (valuta le query `max-width`, `max-height`, `orientation`, `pointer: coarse`).
  - `firePointer(target, type, { pointerId = 1, clientX = 0, clientY = 0, pointerType = 'touch', isPrimary = true, button = 0 })` in `tests/helpers/pointer.js`: crea un `MouseEvent` di tipo `type` con le proprietà pointer definite via `Object.defineProperty`, `bubbles: true, cancelable: true`; ritorna l'evento.

- [ ] **Step 1:** `git switch -c feat/mobile-layout`.
- [ ] **Step 2:** Crea `package.json` (`"private": true`, script `"lint": "eslint js tests"`, `"test": "jest"`, `"jest": { "testEnvironment": "jsdom" }`) e installa devDependencies: `eslint@9 @eslint/js globals jest@29 jest-environment-jsdom@29`.
- [ ] **Step 3:** `eslint.config.js` flat: `js.configs.recommended`; per `js/**/*.js` `sourceType: 'script'`, globals `browser` + `module`, `require`, `html2canvas` readonly; per `tests/**/*.js` globals `node` + `jest`.
- [ ] **Step 4:** Aggiungi `.superpowers/` a `.gitignore`.
- [ ] **Step 5:** Scrivi `tests/app-smoke.test.js`:
  ```js
  test('app boots without errors', () => {
    const errors = [];
    const { window } = loadApp({ onError: (e) => errors.push(e) });
    expect(typeof window.editor.init).toBe('function');
    expect(typeof window.tools.closeAllExcept).toBe('function');
    expect(window.document.getElementById('card-canvas')).not.toBeNull();
    expect(errors).toEqual([]);
  });
  ```
  (`loadApp` accetta anche `onError`, agganciato a `window.onerror` e agli errori di `window.eval`.)
- [ ] **Step 6:** `npx jest tests/app-smoke.test.js` → PASS.
- [ ] **Step 7:** `npx eslint js tests`. Correggi le violazioni esistenti senza cambiare comportamento. **Stop:** se servono più di 60 correzioni o una correzione cambia comportamento, fermati e riporta l'elenco invece di procedere.
- [ ] **Step 8:** Ricontrolla `npx eslint js tests` (0 errori) e `npx jest` (PASS). Commit `chore: add eslint and jest tooling with app test harness`.

### Task 2: Token di stile del mockup

**Files:**
- Modify: `css/style.css` (`:root` e regole di header, menu, card, toolbar desktop), `index.html:5`

**Interfaces:**
- Produces: custom properties `--magic-pink #FF6B9D`, `--magic-coral #FF8A5B`, `--magic-gold #FFC93D`, `--magic-mint #5EE0B0`, `--magic-sky #6BC5FF`, `--magic-violet #B57BFF`, `--magic-rose #FF9EC7`, più `--ink`, `--ink-soft`, `--ink-faint`, `--paper`, `--paper-warm`, `--surface`, `--surface-tint`, raggi `--r-*`, ombre `--shadow-*`, `--grad-magic`, `--font-display`, `--font-body` copiati da `redesign-mockup.html:16-63`. Usate da tutti i task CSS successivi.

- [ ] **Step 1:** Aggiungi i token in `:root`. Le variabili italiane esistenti diventano alias dei token più vicini (es. `--viola: var(--magic-violet)`, `--rosa: var(--magic-pink)`, `--menta: var(--magic-mint)`, `--crema: var(--paper)`); quelle senza equivalente restano invariate.
- [ ] **Step 2:** Font UI: `body` usa `var(--font-body)`, i titoli `var(--font-display)` (sono già caricati in `index.html:10`). I font dei testi sul foglio non cambiano.
- [ ] **Step 3:** Viewport meta: `width=device-width, initial-scale=1, viewport-fit=cover`.
- [ ] **Step 4:** Verifica con l'agente `browser` a 1280×800: menu, wizard, editor biglietto e Colora. Il layout è uguale a prima, cambiano solo colori, pill e font. Nessun errore in console.
- [ ] **Step 5:** Lint, poi commit `style: adopt redesign mockup design tokens`.

### Task 3: Pointer Events per sticker, testi, foto, forme

**Files:**
- Create: `js/pointer-drag.js`, `tests/pointer-drag.test.js`, `tests/editor-pointer.test.js`
- Modify: `index.html` (script prima di `editor.js`), `js/editor.js`: `_attachDrag` (803), rimozione sticker (775), `_createPhotoEl` (934-997), `_attachPhotoMoveDrag` (1017), `_attachPhotoResize` (1053), `_attachPhotoRotate` (1093), `_createShapeEl` (1216-1302), `_attachShapeMoveDrag` (1312), `_attachShapeResize` (1343), `_attachShapeRotate` (1373), `_attachTextDrag` (1687); CSS `touch-action: none` su `.sticker`, `.text-el`, `.photo-el`, `.shape-el` e sulle loro maniglie.

**Interfaces:**
- Produces `window.PointerDrag`:
  - `attach(target: Element, handlers): () => void`. Ritorna il detach. `handlers`:
    - `onStart(event) → false | void`: `false` = non iniziare (nessun `preventDefault`);
    - `onMove(event, { dx, dy })`: delta in px client dall'inizio;
    - `onEnd(event)`: fine normale;
    - `onCancel()`: gesto annullato, il chiamante ripristina lo stato iniziale.
    Ascolta `pointerdown` sul target (solo `isPrimary` e `button === 0`). Poi ascolta `pointermove`, `pointerup` e `pointercancel` su `window`, filtrati per `pointerId`. Chiama `setPointerCapture` se esiste. `pointercancel` → `onCancel`.
  - `cancelActive(): void`: annulla il gesto in corso (chiama `onCancel` e rilascia).
  - `setSuspended(flag: boolean): void`: se attivo, i `pointerdown` vengono ignorati.
  - `isActive(): boolean`.
- Consumes: `firePointer`, `loadApp` (Task 1).

- [ ] **Step 1:** Scrivi `tests/pointer-drag.test.js` con questi test:
  - `reports deltas from start`: down (10,10) → move (40,25) → `onMove` riceve `{dx:30, dy:15}`; up → `onEnd` una volta.
  - `onStart false skips gesture`: `onStart` ritorna false → niente `onMove`/`onEnd`, `event.defaultPrevented === false`.
  - `pointercancel restores start state`: down, move, `pointercancel` → `onCancel` una volta, `onEnd` mai, `isActive() === false`.
  - `cancelActive cancels running gesture`: down, `cancelActive()` → `onCancel`; un move successivo non chiama `onMove`.
  - `suspended ignores new gestures`: `setSuspended(true)`, down → niente `onStart`.
  - `ignores other pointer ids`: down id 1, move id 2 → nessun `onMove`.
- [ ] **Step 2:** `npx jest tests/pointer-drag.test.js` → FAIL (modulo mancante).
- [ ] **Step 3:** Implementa `js/pointer-drag.js` e aggiungilo a `index.html`.
- [ ] **Step 4:** Rilancia il test → PASS.
- [ ] **Step 5:** Migra i gestori elencati in Files da `mousedown`/`mousemove`/`mouseup` a `PointerDrag.attach`. Regole per ogni sito:
  - la logica di calcolo resta quella attuale e usa i `clientX/Y` dell'evento pointer;
  - `onCancel` ripristina i valori salvati all'inizio del gesto (x/y, w/h, rotazione) e riapplica lo stile;
  - `onEnd` fa quello che fa oggi il `mouseup`, compresa l'eventuale registrazione per l'undo;
  - i pulsanti ✕/elimina restano esclusi (`stopPropagation` su `pointerdown`);
  - il testo in modifica (`contenteditable` attivo) → `onStart` ritorna `false`.
- [ ] **Step 6:** Scrivi `tests/editor-pointer.test.js` usando `loadApp` con un template biglietto inizializzato via `editor.init()`. Stub di `getBoundingClientRect` del canvas a `{left:0, top:0, width:700, height:466.67}`. Test:
  - `sticker follows touch drag`: sticker a x=50 → down al centro, move +70px → `data.x` ≈ 60;
  - `pointercancel restores start state` (sticker): dopo cancel `data.x === 50` e la classe `dragging` è rimossa;
  - `editing text element is not dragged`: testo in modifica, down + move → posizione invariata, `defaultPrevented === false`;
  - `photo resize via handle works with touch`: `pointerType 'touch'` sulla maniglia → `data.w` cresce.
- [ ] **Step 7:** `npx jest tests/pointer-drag.test.js tests/editor-pointer.test.js` e `--findRelatedTests js/editor.js` → PASS; lint pulito.
- [ ] **Step 8:** Commit `feat(editor): pointer events for sticker, text, photo and shape gestures`.

### Task 4: Pointer Events per washi e pennello

**Files:**
- Modify: `js/editor.js` `_attachTapeDrag` (1897), `js/tools.js` gestori pennello (1340-1447)
- Test: `tests/brush-pointer.test.js`, aggiunte in `tests/editor-pointer.test.js`

**Interfaces:**
- Consumes: `PointerDrag` (Task 3).

- [ ] **Step 1:** Test in `tests/brush-pointer.test.js` (Colora o biglietto con pennello attivo, stub rect del `#brush-canvas` 700×466.67):
  - `touch stroke is recorded`: down, 3 move, up → `APP_STATE.brushStrokes` ha 1 tratto con ≥3 punti normalizzati in [0,1];
  - `cancelled stroke is discarded`: down, move, `PointerDrag.cancelActive()` → `brushStrokes` invariato, nessuno snapshot di undo in più.
  - Test in `tests/editor-pointer.test.js`: `tape handle drag with touch` → `x2` cambia; cancel → `x2` torna al valore iniziale.
- [ ] **Step 2:** Esegui → FAIL.
- [ ] **Step 3:** Sostituisci i blocchi mouse + touch del pennello con un solo `PointerDrag.attach(brushCanvas, …)` (`startStroke`/`addPoint`/`endStroke` invariati). `onCancel` scarta `_currentStroke` e ridisegna i tratti salvati. Migra `_attachTapeDrag`. `touch-action: none` su `#brush-canvas` e sulle maniglie washi.
- [ ] **Step 4:** Test → PASS; lint; `--findRelatedTests js/tools.js js/editor.js`.
- [ ] **Step 5:** Commit `feat(editor): pointer events for brush and washi handles`.

### Task 5: Foglio a misura fissa, fit e transform neutro per export/stampa

**Files:**
- Create: `js/zoom-math.js`, `js/stage.js`, `tests/zoom-math.test.js`, `tests/stage.test.js`
- Modify: `index.html` (script), `js/editor.js`: dimensionamento in `init` (350-370), `TEXT_LAYOUTS` fontSize (54-187, 653, 674), `renderTape` (1820), `initBrushCanvas` (2140), `_renderTemplatePreview` (3405), `_prePrint`/`_postPrint` (2610/2639), `exportPNG` (3923); `css/style.css` `#canvas-wrapper`, `#card-canvas`, `.ratio-*` (980-1012), `@media print` (2256)
- Test: `tests/editor-stage.test.js`

**Interfaces:**
- Produces `window.ZoomMath`:
  - `computeFitScale(stage: {width, height}, sheet: {width, height}, padding = 16): number` = `min(1, (stage.width − 2p)/sheet.width, (stage.height − 2p)/sheet.height)`, minimo 0.05.
  - `centerView(stage, sheet, scale): {scale, x, y}`, con `x = (stage.width − sheet.width·scale)/2` e analogo per y.
- Produces `window.SheetStage`:
  - `sheetReferenceSize(tipo: string, { orientation, freeSize } = {}): {width, height}`, con i valori dei Global Constraints.
  - `mount({ stageEl, sheetEl, indicatorEl = null }): void`: `sheetEl` diventa `position:absolute; left:0; top:0; transform-origin:0 0`. Nessun `transform` CSS su `#card-canvas` oltre a questo.
  - `setSheetSize({width, height}): void`: imposta `style.width/height` del foglio in px ed esegue `fit()`.
  - `fit(): void`: calcola il fit sulla misura disponibile dello stage. Su desktop (non mobile) la misura disponibile in altezza è `window.innerHeight − stageEl.getBoundingClientRect().top − 24`, minimo 320, e lo stage riceve `style.height = sheet.height·scale + 2·padding` (così su schermo largo appare come oggi). Su mobile lo stage è flex e si usa la sua `clientHeight`.
  - `getView(): {scale, x, y}`, `getFitScale(): number`, `isAtFit(): boolean`.
  - `neutralize(): () => void`: porta a scala 1 e x/y 0, mette `overflow: visible` sullo stage e ritorna la funzione che ripristina.
  - `withNeutralTransform(fn: () => Promise<T>|T): Promise<T>`: `neutralize`, `await fn()`, ripristino in `finally`.
  - `layoutSize(el): {width: el.offsetWidth, height: el.offsetHeight}`.
- Consumes: niente dai task precedenti.

- [ ] **Step 1:** `tests/zoom-math.test.js`:
  - `fit on phone`: `computeFitScale({width:390,height:600},{width:700,height:466.67})` ≈ 0.5114 (3 decimali);
  - `fit capped at 1 on desktop`: `({width:1000,height:800},{width:700,height:466.67})` = 1;
  - `centerView`: `({width:400,height:400},{width:200,height:100},1)` = `{scale:1, x:100, y:150}`.
- [ ] **Step 2:** `tests/stage.test.js`:
  - `reference sizes`: biglietto `{700, 466.67}` (toBeCloseTo 2); segnalibro `{220, 660}`; colora landscape `{800, 565.66}`; libero `{freeSize:{w:15,h:10}}` → `{900, 600}`;
  - `fit writes transform`: stage stub `clientWidth 390 / clientHeight 600`, mobile, `setSheetSize({700,466.67})` → `sheetEl.style.transform` contiene `scale(0.511`;
  - `withNeutralTransform restores after rejection`: dopo una `fn` che rigetta, il transform è uguale a prima e la promessa rigetta;
  - `neutralize sets scale 1`: durante neutralize, `transform` contiene `scale(1)` e `stageEl.style.overflow === 'visible'`.
- [ ] **Step 3:** Esegui → FAIL. Implementa i due moduli, aggiungili a `index.html` prima di `editor.js` → PASS.
- [ ] **Step 4:** In `editor.init`: `SheetStage.mount` (una volta, `stageEl = #canvas-wrapper`) e `SheetStage.setSheetSize(SheetStage.sheetReferenceSize(state.tipo, {orientation, freeSize}))`. Togli `min(90vw, …)` e il `width: 100%` dipendente dal viewport. Le classi `.ratio-*` perdono `max-width`.
- [ ] **Step 5:** `TEXT_LAYOUTS` e `_textStyleForSvgZone`: ogni `clamp(a, Nvw, b)` diventa `b` (in px). Su desktop ≥1000px di oggi il valore massimo era già quello attivo e la larghezza del foglio ora è fissa: è equivalente alle unità `cqw` tarate richieste dallo spec, senza container query.
- [ ] **Step 6:** Applica la regola delle coordinate (Global Constraints): `renderTape`, `initBrushCanvas` e `_renderTemplatePreview` usano `SheetStage.layoutSize(canvas)`. Controlla con grep ogni altro `getBoundingClientRect` di `editor.js` e `tools.js` e correggi quelli che producono px dentro il foglio.
- [ ] **Step 7:** `exportPNG` esegue la cattura dentro `SheetStage.withNeutralTransform`. `_prePrint` salva `this._restoreStage = SheetStage.neutralize()` e `_postPrint` lo chiama. In `@media print`, `#card-canvas` torna `position: static; transform: none`.
- [ ] **Step 8:** `tests/editor-stage.test.js`:
  - `tape geometry ignores stage scale`: tape `{x1:10,y1:10,x2:60,y2:10}` renderizzato con stub rect scalato ×0.5 (350×233) e `offsetWidth 700`. La larghezza px dello SVG del tape è uguale a quella con rect 700×466.67;
  - `export captures unscaled sheet`: stub `window.html2canvas` che registra `sheetEl.style.transform` al momento della chiamata → contiene `scale(1)`; dopo l'export il transform è quello di prima.
- [ ] **Step 9:** Test nuovi + `--findRelatedTests js/editor.js` → PASS; lint.
- [ ] **Step 10:** `browser` a 1280×800: biglietto, striscione, certificato, segnalibro, invito, Colora e Libero hanno la stessa misura e gli stessi testi di prima. A 390×844 il foglio entra nello schermo. Esporta PNG su desktop dà un'immagine identica a prima.
- [ ] **Step 11:** Commit `feat(editor): fixed reference sheet size with fit-to-stage scaling`.

### Task 6: Zoom e pan (pinch, pulsanti, Ctrl+rotella)

**Files:**
- Modify: `js/zoom-math.js`, `js/stage.js`, `index.html` (controlli zoom dentro `#canvas-wrapper`), `css/style.css`
- Test: `tests/zoom-math.test.js`, `tests/stage.test.js`

**Interfaces:**
- Produces in `ZoomMath`:
  - `clampScale(scale, fitScale, maxScale = 4): number`, tra `fitScale` e `maxScale`;
  - `zoomAt(view, newScale, focal: {x, y}): view`, che tiene fermo il punto sotto `focal`: `x' = focal.x − (focal.x − x)·newScale/scale`;
  - `clampPan(view, stage, sheet): view`: sull'asse dove il foglio scalato è più piccolo dello stage centra; altrimenti `x ∈ [stage.width − sheet.width·scale, 0]`;
  - `pinchView(startView, startPoints: [p1, p2], currentPoints: [p1, p2], { minScale, maxScale }): view`: scala = `start.scale · dist(cur)/dist(start)` con clamp, zoom attorno al punto medio iniziale, più lo spostamento del punto medio;
  - `stepScale(scale, direction: 1 | -1, fitScale, maxScale = 4): number`: ×1.25 o ÷1.25 con clamp;
  - `zoomPercentLabel(scale, fitScale): string`.
- Produces in `SheetStage`: `zoomIn()`, `zoomOut()`, `resetToFit()`, `setBottomInset(px: number)` (riduce l'altezza disponibile al fit; se `isAtFit()` rifà il fit).
- Consumes: `PointerDrag.cancelActive`, `PointerDrag.setSuspended` (Task 3).

- [ ] **Step 1:** Test in `tests/zoom-math.test.js`:
  - `zoomAt`: `({scale:1,x:0,y:0}, 2, {x:100,y:100})` = `{scale:2, x:-100, y:-100}`;
  - `clampPan` con stage 400×400 e sheet 200×200: `{scale:1, x:500, y:0}` → x 100, y 100; `{scale:4, x:50, y:0}` → x 0; `{scale:4, x:-1000, y:0}` → x −400;
  - `pinchView` da `[(0,0),(100,0)]` a `[(0,0),(200,0)]`, view `{1,0,0}` → `{scale:2, x:0, y:0}`; da `[(0,0),(100,0)]` a `[(10,10),(110,10)]` → `{scale:1, x:10, y:10}`;
  - `stepScale(1, 1, 0.5)` = 1.25; `stepScale(0.5, -1, 0.5)` = 0.5; `stepScale(4, 1, 0.5)` = 4;
  - `zoomPercentLabel(0.5114, 0.5114)` = `'100%'`; `(1.0228, 0.5114)` = `'200%'`.
- [ ] **Step 2:** Test in `tests/stage.test.js`:
  - `pinch zooms and cancels active drag`: un `PointerDrag` attivo su un elemento; due `pointerdown` touch sullo stage poi move divergenti → `onCancel` chiamato, scala > fit;
  - `one finger does not pan`: un solo touch che si muove sullo stage → view invariata;
  - `ctrl+wheel zooms at cursor`: `wheel` con `ctrlKey`, `deltaY −100` → scala aumenta, `preventDefault` chiamato; senza ctrl → niente;
  - `resize keeps zoom and clamps pan`: zoom 2× con pan, lo stage passa da 390×600 a 844×300 → scala uguale, view entro `clampPan`; se a fit → nuovo fit;
  - `indicator shows percent`: dopo `zoomIn()` da fit, `indicatorEl.textContent === '125%'`.
- [ ] **Step 3:** Esegui → FAIL.
- [ ] **Step 4:** Implementa. Pinch: listener `pointerdown/move/up/cancel` in **capture** su `stageEl`, con conteggio dei puntatori touch. Al secondo puntatore: `PointerDrag.cancelActive()`, `setSuspended(true)`, inizio pinch. Quando i puntatori tornano a 0: `setSuspended(false)`. `ResizeObserver` sullo stage per il comportamento di resize (fallback `resize` su window). Controlli `＋ − ⤢` e indicatore dentro lo stage (bottoni con `touch-action: manipulation`), visibili su mobile e desktop, con `aria-label` "Ingrandisci", "Rimpicciolisci", "Adatta allo schermo". `overscroll-behavior: none` e `touch-action: none` sullo stage.
- [ ] **Step 5:** Test → PASS; lint; `--findRelatedTests js/stage.js js/zoom-math.js`.
- [ ] **Step 6:** `browser` a 390×844 (emulazione touch): pinch-zoom e pan del solo foglio, header e dock fermi; ⤢ torna a 100%. A 1280×800 Ctrl+rotella zooma.
- [ ] **Step 7:** Commit `feat(editor): pinch, button and ctrl-wheel zoom with pan on the sheet`.

### Task 7: Header compatto e menu ⋯ dell'editor mobile

**Files:**
- Create: `js/layout-mode.js`, `js/mobile-shell.js`, `tests/layout-mode.test.js`, `tests/mobile-shell.test.js`
- Modify: `index.html` (dentro `.app-header`: `#editor-bar` con `#editor-mode-chip`, `#editor-bar-actions`, `#btn-fullscreen`, `#btn-more`; `#more-menu` con `#more-menu-items`; script), `js/editor.js` `_setupActionButtons` (2663), `_setupToolPanelPositioning` (3211, sostituisci `window.innerWidth <= 760`), `_setBodyMode` (3006), `js/wizard.js` (esponi i formati), `css/style.css`

**Interfaces:**
- Produces `window.LayoutMode`:
  - `MOBILE_QUERY = '(max-width: 760px), (orientation: landscape) and (max-height: 500px)'`, `MOBILE_LANDSCAPE_QUERY = '(orientation: landscape) and (max-height: 500px)'`;
  - `isMobile(): boolean`, `isMobileLandscape(): boolean`;
  - `onChange(listener: (mode: 'desktop' | 'mobile' | 'mobile-landscape') => void): () => void`.
- Produces `window.MobileShell`:
  - `relocateActionButtons(mode): void`: su mobile sposta gli `.action-btn-wrap` di undo e redo in `#editor-bar-actions`, gli altri (stampa, export, salva bozza, salva template, cancella) e `#btn-restart` in `#more-menu-items`, in questo ordine: Salva bozza, Salva template, Esporta PNG, Stampa, Ricomincia, Cancella tutto. Su desktop li rimette in `#toolbar` dopo `.action-divider`, nell'ordine originale. Sposta i nodi senza clonarli.
  - `openMoreMenu()`, `closeMoreMenu()`, `isMoreMenuOpen(): boolean`.
  - `setModeChip(tipo: string): void`, con testo `emoji + nome` da `window.wizard.FORMATS`; `colora` → `🎨 Colora`, `libero` → `✏️ Crea libero`.
- `js/wizard.js`: rinomina `TIPI` in `FORMATS` ed esponilo in `window.wizard`.
- Consumes: `SheetStage.fit` (Task 5).

- [ ] **Step 1:** `tests/layout-mode.test.js` (stub `matchMedia`): 390×844 → mobile; 844×390 → mobile-landscape; 1280×800 → desktop; `onChange` notifica al cambio.
- [ ] **Step 2:** `tests/mobile-shell.test.js` con `loadApp({width:390,height:844})` ed editor biglietto:
  - `actions move to header and menu on mobile`: `#editor-bar-actions` contiene `.action-btn-undo` e `.action-btn-redo`; `#more-menu-items` contiene, in ordine, save-draft, save-tpl, export, print, `#btn-restart`, clear;
  - `actions return to toolbar on desktop`: `relocateActionButtons('desktop')` → tutti di nuovo in `#toolbar`, nessun duplicato nel documento;
  - `undo from header still works`: click su undo in header → `editor.undo` chiamato una volta;
  - `more menu closes on backdrop and Escape`;
  - `save template hidden in colora`: in Colora la voce save-tpl è `hidden`;
  - `mode chip`: biglietto → `'📨 Biglietto'`.
- [ ] **Step 3:** Esegui → FAIL. Implementa. `_setupActionButtons` chiama `relocateActionButtons` alla fine; `LayoutMode.onChange` la richiama. `_setBodyMode` e `init` aggiornano il chip.
- [ ] **Step 4:** CSS mobile per `body[class*="mode-editor-"]`: `height: 100dvh; overflow: hidden`; `#editor` a colonna flex (header 46px, stage flex 1, dock 64px — il dock è nel Task 8); `.step-bar` nascosta nell'editor; `#editor-bar` visibile solo su mobile. Il menu ⋯ è una tendina in alto a destra con sfondo scurito (vedi anteprima, sezione 1, terzo telefono). Le conferme esistenti di Cancella e Ricomincia restano.
- [ ] **Step 5:** Test → PASS; `--findRelatedTests js/editor.js js/wizard.js`; lint.
- [ ] **Step 6:** Commit `feat(mobile): compact editor header with overflow menu`.

### Task 8: Dock strumenti e bottom sheet

**Files:**
- Modify: `js/mobile-shell.js`, `js/editor.js` `_setupToolPanelPositioning` (3211), `js/tools.js` gestori di chiusura dei pannelli (`_docClickHandler` dei tool) solo dove violano la regola, `css/style.css` (sostituisce le regole del pannello in `@media (max-width:760px)` da 3088 in poi)
- Test: `tests/mobile-shell.test.js`, `tests/panel-close-rule.test.js`

**Interfaces:**
- Produces in `MobileShell`: `decorateSheet(panelEl, onClose: () => void): void` (aggiunge, una volta sola, maniglia e pulsante ✕ con `aria-label "Chiudi"`, visibili solo su mobile) e `syncSheetInset(): void` (misura il pannello aperto e chiama `SheetStage.setBottomInset`; 0 se nessun pannello è aperto).
- Consumes: `SheetStage.setBottomInset` (Task 6), `LayoutMode` (Task 7), `tools.closeAllExcept` (esistente, resta l'unico punto di apertura e chiusura).

- [ ] **Step 1:** `tests/panel-close-rule.test.js` (mobile, editor biglietto). Apri ogni pannello col suo `.tool-btn`, poi `click` diretto su `#card-canvas`:
  - colore (secchiello e pennello), testo, washi → pannello ancora aperto;
  - sticker, sfondo, forme → pannello chiuso;
  - con il pannello sticker aperto, click su uno sticker esistente → sticker selezionato, pannello chiuso, nessuno sticker nuovo;
  - ✕ e secondo tocco sul `.tool-btn` chiudono.
  Oggi testo e washi restano già aperti al tocco sul foglio e sticker si chiude. Cambia solo i tool che il test trova diversi.
- [ ] **Step 2:** In `tests/mobile-shell.test.js`: `opening a sheet sets stage inset` (pannello aperto con `offsetHeight` stub 300 → `setBottomInset(300)`; chiuso → `setBottomInset(0)`).
- [ ] **Step 3:** Esegui → FAIL. Implementa: `decorateSheet` su tutti i `#panel-*` e sul popup washi; `syncSheetInset` dopo ogni `closeAllExcept` e su `ResizeObserver` del pannello aperto; su mobile `_setupToolPanelPositioning` non imposta `top`.
- [ ] **Step 4:** CSS mobile:
  - `#toolbar` diventa dock a fila singola con scroll orizzontale; `.tool-btn` 50×50 con icona ed etichetta corta;
  - pannelli `position: fixed`, sopra il dock, `max-height: 45dvh`, `border-radius: 22px 22px 0 0`, con il contenuto in strisce `display:flex; flex-wrap:nowrap; overflow-x:auto`. I tab interni restano.
  - Mobile orizzontale: dock in colonna sul lato destro (62px), pannelli come colonna laterale accanto al dock.
  - Scrollbar: con `(pointer: coarse)` nascoste (`scrollbar-width: none`, `::-webkit-scrollbar { display: none }`) e sfumatura sul bordo con `mask-image`; con mouse barra sottile (`scrollbar-width: thin`). La rotella verticale scorre il dock orizzontale (listener `wheel` in `mobile-shell.js`, solo se `deltaX === 0`).
  - `touch-action: pan-x` sul dock, `pan-y` sui pannelli; `touch-action: manipulation` su tutti i bottoni.
  - Animazioni brevi, spente con `prefers-reduced-motion`.
- [ ] **Step 5:** Test → PASS; `--findRelatedTests js/tools.js js/editor.js js/mobile-shell.js`; lint.
- [ ] **Step 6:** `browser` a 390×844 e 844×390: ogni pannello si apre dal basso o di lato, il foglio resta visibile e si rifà il fit, il dock scorre col dito. A 1280×800 i pannelli sono identici a prima.
- [ ] **Step 7:** Commit `feat(mobile): bottom dock and sliding tool sheets`.

### Task 9: Schermo intero orizzontale

**Files:**
- Create: `js/fullscreen.js`, `tests/fullscreen.test.js`
- Modify: `index.html` (overlay `#rotate-hint` con "Gira il telefono!", testo "In orizzontale il foglio è più grande e si lavora meglio.", pulsante "Continua in verticale"; script), `js/mobile-shell.js` (collega `#btn-fullscreen`), `css/style.css`

**Interfaces:**
- Produces `window.FullscreenMode`:
  - `create({ doc = document, screenObj = window.screen, matchMediaFn = window.matchMedia.bind(window), bodyEl = document.body }) → controller`. `controller`:
    - `enter(): Promise<void>`: prova `doc.documentElement.requestFullscreen` o `webkitRequestFullscreen`; se mancano o rigettano usa la pseudo-fullscreen (classe `pseudo-fullscreen` su body). Poi `screenObj.orientation.lock('landscape')` in try/catch;
    - `exit(): Promise<void>`: `exitFullscreen`/`webkitExitFullscreen` se nativa, `orientation.unlock()` se esiste, toglie le classi;
    - `toggle(): Promise<void>`;
    - `getState(): { active, native, pseudo, showRotateHint }`;
    - `dismissRotateHint(): void`, valido fino alla prossima `enter`;
    - `onChange(listener: (state) => void): () => void`.
  - Classi su body: `fullscreen-active` quando attivo, `pseudo-fullscreen`, `rotate-hint-visible` quando `showRotateHint`.
  - `showRotateHint = active && portrait && !dismissed`, aggiornato su `fullscreenchange`, `webkitfullscreenchange`, `screenObj.orientation` `change` e sul `change` di `matchMediaFn('(orientation: portrait)')`.
- Consumes: `MobileShell` (Task 7), `SheetStage.fit` dopo ogni cambio.

- [ ] **Step 1:** `tests/fullscreen.test.js` con oggetti finti:
  - `native fullscreen and lock`: `enter()` chiama `requestFullscreen` e `lock('landscape')` → `{active:true, native:true, pseudo:false}`;
  - `lock rejection is tolerated`: `lock` rigetta → resta `active`, nessuna eccezione;
  - `no fullscreen api uses pseudo mode`: `requestFullscreen` assente → `pseudo:true`, body ha `pseudo-fullscreen`;
  - `portrait shows rotate hint`: attivo e portrait → `showRotateHint:true`; evento portrait→landscape → `false`;
  - `dismiss hides hint until next enter`;
  - `native exit resets state`: si simula l'uscita del browser (`fullscreenElement = null` e `fullscreenchange`) → `active:false`, `unlock` chiamato, classi rimosse;
  - `listener notified on change`.
- [ ] **Step 2:** Esegui → FAIL. Implementa → PASS.
- [ ] **Step 3:** Collega `#btn-fullscreen`: icona `⛶` con `aria-label "Schermo intero"` quando inattivo; `⤡` con `aria-label "Esci da schermo intero"` quando attivo. Il bottone è visibile solo su mobile. In pseudo-fullscreen e fullscreen l'header dell'editor resta e il resto della pagina è nascosto. Overlay come nell'anteprima, sezione 2.
- [ ] **Step 4:** Lint; `--findRelatedTests js/mobile-shell.js js/fullscreen.js`.
- [ ] **Step 5:** `browser` a 390×844: ⛶ → modalità attiva e overlay visibile (il viewport resta verticale); "Continua in verticale" chiude l'overlay; ⤡ esce. A 844×390 nessun overlay e dock laterale.
- [ ] **Step 6:** Commit `feat(mobile): landscape fullscreen mode with rotate hint`.

### Task 10: Wizard e schermate elenco su mobile

**Files:**
- Modify: `css/style.css` (step 1/2/3 del wizard, `.path-card`, griglie di Colora, Bozze e I miei template, step-bar), `js/wizard.js` `renderStep1` (61), `renderStep2` (136), `renderStep3` (286) solo per la struttura card e la CTA
- Test: `tests/wizard-mobile.test.js`

**Interfaces:**
- Consumes: `LayoutMode` (Task 7).

- [ ] **Step 1:** `tests/wizard-mobile.test.js` (`loadApp` 390×844):
  - `theme cards have image and label parts`: in step 2 ogni card ha `.card-thumb` e `.card-label`, e il nome del tema sta in `.card-label`;
  - `step 3 inputs keep 16px`: ogni `input` e `textarea` ha la classe `wizard-input` (la regola CSS `font-size: 16px` è verificata nel browser);
  - `cta stays outside the scroll area`: il bottone Avanti è fratello del contenitore scrollabile `.wizard-scroll`, non suo figlio.
- [ ] **Step 2:** Esegui → FAIL. Adatta il markup generato (anteprima 4:3 in `.card-thumb`, etichetta su fondo bianco in `.card-label` con pallino del colore accento). Ristruttura ogni step in `.wizard-scroll` più barra CTA.
- [ ] **Step 3:** CSS mobile:
  - griglia 2 colonne con card uguali; l'ultima card dispari resta a mezza riga;
  - CTA `position: sticky; bottom: 0`;
  - input `font-size: 16px`, con placeholder `color: var(--ink-soft)` (contrasto AA su bianco);
  - step-bar a segmenti;
  - Colora, Bozze e I miei template: griglia uniforme a 2 colonne con le stesse regole di contrasto, senza ristrutturare il markup.
- [ ] **Step 4:** Test → PASS; `--findRelatedTests js/wizard.js`; lint.
- [ ] **Step 5:** `browser` a 390×844: step 1→3 senza card giganti o orfane, testo leggibile, Avanti sempre visibile; desktop 1280×800 invariato salvo stile.
- [ ] **Step 6:** Commit `feat(mobile): uniform wizard cards, readable inputs and sticky CTA`.

### Task 11: Verifica finale end-to-end

**Files:**
- Modify: solo se la verifica trova difetti (ogni correzione con il suo test).

- [ ] **Step 1:** Suite completa `npx jest` e `npx eslint js tests` (tramite `gate-runner`) → tutto verde.
- [ ] **Step 2:** `browser` a 390×844, 844×390 e 1280×800. Per biglietto, striscione, certificato, segnalibro, invito, Colora e Libero: apertura; sticker, testo, foto e forma trascinati, ridimensionati e ruotati; pennello e secchiello; washi; undo/redo; zoom e pan; Esporta PNG (stesse dimensioni e contenuto a qualunque zoom, senza interfaccia dentro); anteprima di stampa (nessun header, dock, sheet o overlay); Salva bozza e riapertura; Salva template e riapertura.
- [ ] **Step 3:** Compatibilità: crea in `localStorage` una bozza e un template col formato di oggi (`studiomagico_drafts`, `studiomagico_templates`, fixture ricavata da `saveAsDraft`/`saveAsTemplate` sul commit `dd0c128`) e verifica che si riaprano su desktop con gli stessi valori.
- [ ] **Step 4:** Con dispositivo touch emulato, la pagina non scorre né fa pull-to-refresh durante disegno e trascinamento.
- [ ] **Step 5:** Commit delle eventuali correzioni: `fix(mobile): …`.
