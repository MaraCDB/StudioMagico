# Consegna A — Layout mobile, touch e schermo intero — Design Spec

**Data:** 2026-11-26
**Stato:** in revisione
**Progetto board:** SMG (Studio Magico)
**Anteprima approvata:** `.superpowers/brainstorm/62946-1795702202/content/mobile-layout.html`

## Perché

Su telefono (browser reale o finestra stretta) Studio Magico è scomodo:

- nell'editor la colonna strumenti e i 7 pulsanti azione stanno sopra il foglio e lo spingono fuori schermo;
- nel wizard le card del tema sono sproporzionate e il testo ha poco contrasto;
- sticker, testi, washi, foto e forme non si trascinano col dito: drag, resize e rotate ascoltano solo `mousedown`/`mousemove` (`js/editor.js` ~813-1351, ~1687-1911). Solo il pennello ha eventi touch (`js/tools.js:1443`).

Obiettivo: su mobile il foglio è sempre visibile e protagonista, tutto si usa col dito, e si può lavorare a schermo intero in orizzontale.

Questa è la prima di tre consegne: A (questa), B (kit coordinati per tema e cambio formato), C (qualità grafica ed export).

## Obiettivi

1. Editor mobile a schermo intero (`100dvh`) con header compatto, foglio al centro, dock strumenti in basso e pannelli a scomparsa (bottom sheet).
2. Tutti gli elementi manipolabili funzionano con touch, penna e mouse (Pointer Events).
3. Zoom e pan del solo foglio (pinch, due dita, pulsanti ＋ － ⤢).
4. Pulsante "Schermo intero orizzontale" con Fullscreen API, blocco orientamento e fallback per iOS.
5. Wizard leggibile su mobile: griglia card uniforme, contrasto, input senza zoom automatico iOS, CTA sempre raggiungibile.
6. Stile visivo del `redesign-mockup.html` (token `--magic-*`, font Baloo 2 + Quicksand, pill, angoli morbidi) applicato a header, wizard ed editor, su mobile e desktop.

## Non obiettivi

- Kit coordinati, palette condivise, cornici generate, cambio formato: consegna B.
- Ridisegno di cornici, sfondi, illustrazioni e sticker: consegna C.
- Nuovi strumenti o nuove funzioni.
- Riscrittura del layout desktop: sopra 760px resta la colonna strumenti laterale. Cambiano colori e font, e si aggiungono i controlli di zoom (vedi "Touch, zoom e pan").

## Anti-obiettivi (fallimento anche se "funziona")

- Il desktop regredisce (strumenti, pannelli, stampa o export si comportano diversamente da oggi).
- Su mobile la pagina scorre o fa pull-to-refresh mentre si disegna o si trascina.
- Il pinch ingrandisce l'intera interfaccia invece del solo foglio.
- Export PNG o stampa escono zoomati, tagliati o con l'interfaccia dentro.
- Bozze e template salvati prima della modifica non si riaprono più.

## Vincoli

- Vanilla HTML/CSS/JS, script globali caricati da `index.html:350-356`, deploy statico su GitHub Pages. Nessun bundler.
- Il DOM dell'app è unico: il layout mobile riorganizza gli stessi elementi via CSS (approccio 1). Niente DOM mobile duplicato.
- Gli elementi sul foglio sono posizionati in percentuale del rettangolo di `#card-canvas` (`getBoundingClientRect`). Un `transform: scale` su `#card-canvas` resta quindi coerente con le conversioni esistenti; va verificato su ogni handler (in particolare brush canvas e handle di rotazione).
- Safari iOS su iPhone non ha `Element.requestFullscreen` e non supporta `screen.orientation.lock`.
- Testi visibili all'utente in italiano. Identificatori nuovi in inglese; gli identificatori italiani dentro le funzioni toccate si rinominano in inglese (regola globale), senza estendere il rename al resto del file.

## Approcci considerati

1. **Riflusso CSS sul DOM esistente (scelto).** Stessi strumenti e pannelli di `tools.js`; sotto 760px il CSS li dispone in dock e bottom sheet, le azioni vanno in header e menu ⋯. Poco codice nuovo, desktop intatto, una sola fonte di stato. Costo: due layout in `style.css`, `_setupToolPanelPositioning` da adattare.
2. **Shell mobile separata in JS.** UI mobile pulita ma controlli duplicati, stato da sincronizzare, doppia manutenzione. Scartato.
3. **Riscrittura completa sullo stile del mockup.** Rischio alto di regressioni desktop e sovrapposizione con la consegna C. Scartato.

Scelto il 1 dall'utente il 2026-11-26.

## Design

### Breakpoint e modalità

- **Mobile**: `max-width: 760px` (stesso breakpoint di oggi), oppure `max-height: 500px` in orizzontale (telefono ruotato).
- **Mobile orizzontale**: `(orientation: landscape) and (max-height: 500px)` → dock sul lato destro.
- **Desktop**: tutto il resto, layout attuale.
- La logica JS che oggi controlla `window.innerWidth <= 760` usa una sola funzione condivisa basata su `matchMedia`, con la stessa query del CSS.

### Editor mobile — struttura (vedi anteprima, sezione 1)

```
┌──────────────────────────────┐
│ ✨ [🎂 Invito]   ↩ ↪ ⛶ ⋯     │  header 46px
├──────────────────────────────┤
│                              │
│          [ foglio ]          │  stage: flex 1, touch-action:none
│ 100%                 ＋ － ⤢ │
├──────────────────────────────┤
│ 🖌 ⭐ 🔤 🎀 🖼 🔷 📷 →        │  dock 64px, scorre in orizzontale
└──────────────────────────────┘
```

- `body.mode-editor-*` su mobile: `height: 100dvh; overflow: hidden`. L'header dell'app diventa la barra compatta dell'editor. La step-bar del wizard non compare nell'editor.
- **Header**: logo (home, come oggi), chip con modalità/formato corrente, Undo, Redo, Schermo intero, ⋯.
- **Menu ⋯** (tendina dall'alto a destra, con sfondo scurito): Salva bozza, Salva template (nascosto in Colora come oggi), Esporta PNG, Stampa, Ricomincia, Cancella tutto. Cancella tutto e Ricomincia mantengono le conferme attuali.
- I pulsanti azione si creano una volta sola in `_setupActionButtons`. Su desktop restano nella colonna come oggi; su mobile il CSS mostra la versione in header/menu. La scelta tra spostare i nodi o usare due contenitori resta al builder, purché i listener restino unici.
- **Stage**: occupa tutto lo spazio rimasto e centra il foglio con un adattamento iniziale ("fit"). Indicatore di zoom in basso a sinistra, ＋ － ⤢ in basso a destra.
- **Dock**: i `.tool-btn` di `#toolbar` in fila, icona più etichetta corta, tocco minimo 44×44 px, scorrimento orizzontale col dito.

### Pannelli strumenti → bottom sheet (anteprima, sezione 1, secondo telefono)

- `#panel-sticker`, `#panel-text`, `#panel-tape`, `#panel-color`, `#panel-background`, `#panel-shape` su mobile diventano un foglio che sale dal bordo inferiore, sopra il dock. Altezza massima circa 45dvh, angoli superiori arrotondati, maniglia, pulsante ✕.
- Il contenuto lungo (colori, sticker, washi) è disposto in strisce orizzontali scorrevoli; tab interni (es. Secchiello / Pennello / Gradienti) restano come oggi.
- Con un pannello aperto lo stage si restringe, il foglio resta visibile (ri-fit automatico se non entra).
- Chiusura: ✕, nuovo tocco sullo stesso strumento, oppure tocco sul foglio, con questa regola (scelta del designer):
  - se lo strumento attivo agisce con un tocco o un trascinamento sul foglio (oggi: secchiello, pennello, washi, testo in modalità "aggiungi"; il builder verifica nel codice quali altri), il tocco esegue lo strumento e il pannello resta aperto;
  - altrimenti (strumenti che aggiungono dal pannello: es. sfondo, forme, sticker se oggi si aggiungono dal pannello) il tocco sul foglio chiude il pannello e poi si comporta come oggi;
  - il tocco su un elemento esistente lo seleziona sempre (e chiude il pannello) invece di aggiungerne uno nuovo.
- Il popup washi oggi appeso a `body` (`tools.js` ~754) segue la stessa regola.
- `closeAllExcept` resta l'unico punto che apre e chiude i pannelli.

### Barre di scorrimento

- Su dispositivi touch (`pointer: coarse`): barre nascoste (`scrollbar-width: none` / `::-webkit-scrollbar`), scorrimento col dito, sfumatura sul bordo quando c'è altro contenuto.
- Con mouse: barra sottile visibile, e la rotella verticale scorre le strisce orizzontali.
- Dock e sheet stanno fuori dallo stage: il loro `touch-action` resta `pan-x`/`auto`.

### Mobile orizzontale e schermo intero (anteprima, sezione 2)

- In orizzontale il dock diventa una colonna sul lato destro e i pannelli si aprono come colonna laterale accanto al dock invece che dal basso.
- **Pulsante ⛶** (solo mobile; su desktop facoltativo e lasciato al builder):
  1. `document.documentElement.requestFullscreen()` con fallback `webkitRequestFullscreen`;
  2. poi `screen.orientation.lock('landscape')` in `try/catch` (la promessa può rifiutare);
  3. se la Fullscreen API manca (iPhone), attiva una **pseudo-fullscreen**: classe su `body` che nasconde tutto tranne l'editor e usa `100dvh`;
  4. stato e icona (⛶ entra / ⤡ esci) si aggiornano su `fullscreenchange`, `webkitfullscreenchange`, `screen.orientation` `change` e `matchMedia('(orientation: portrait)')`;
  5. uscita con ⤡ o con l'uscita nativa (Esc, gesto di sistema): sblocca l'orientamento e torna allo stato normale.
- **Overlay "Gira il telefono!"**: compare se la modalità è attiva e il dispositivo è in verticale. Sparisce da solo quando si ruota. "Continua in verticale" lo chiude per la sessione di schermo intero corrente, senza uscire dalla modalità.
- La logica sta in un modulo nuovo `js/fullscreen.js`, con le API del browser iniettabili per i test.

### Touch, zoom e pan

- **Pointer Events** sostituiscono mouse e touch per: drag, resize e rotate di sticker, testi, foto e forme; maniglie del washi; tocco-per-aggiungere testo; pennello e gomma (la logica touch attuale del pennello confluisce nei pointer). Usano `setPointerCapture`, `pointerup` e `pointercancel`. Un solo puntatore primario manipola. Se un secondo dito tocca durante una manipolazione (scelta del designer), il gesto conta come mai avvenuto: l'elemento torna dov'era all'inizio, il tratto di pennello in corso viene scartato, non si crea una voce di undo e parte lo zoom/pan. Motivo: un pinch inizia quasi sempre con un dito che tocca un attimo prima dell'altro.
- `touch-action: none` e `overscroll-behavior: none` su stage, `#card-canvas` ed elementi manipolabili. Viewport meta aggiornato a `width=device-width, initial-scale=1, viewport-fit=cover`. Lo zoom del browser non viene bloccato a livello di pagina (accessibilità); il blocco vale solo sullo stage.
- Eccezione per i puntatori precisi (`@media (pointer: fine)`, ad esempio un portatile con touchscreen): lo stage non zoomato usa `touch-action: pan-x pan-y`, così la pagina scorre anche partendo dal foglio. Con lo zoom attivo e per gli elementi manipolabili resta `none`.
- **Dimensione di riferimento del foglio** (scelta del designer): il foglio ha sempre la stessa misura in px, indipendente dal viewport. È la misura desktop di oggi: il `max-width` delle classi `.ratio-*` (`css/style.css:1006-1012`), e per Libero `ratio * 600px` senza `min(90vw, …)` (`js/editor.js:358`). Sullo schermo si adatta solo con `scale`.
  - Motivo: testi e sticker salvano la dimensione in px (`editor.js:514`, `:766`, `:1676`). Con un foglio a larghezza variabile, una bozza fatta su telefono si riapre con proporzioni diverse su PC. Con la misura fissa le proporzioni sono identiche ovunque, e il PNG esportato da telefono ha la stessa risoluzione di quello da desktop.
  - I `fontSize` in `clamp(…, Nvw, …)` di `TEXT_LAYOUTS` (`editor.js:54-187`, `:653`, `:674`) passano a unità relative al foglio (`cqw` con `container-type: inline-size` su `#card-canvas`), tarate perché sul desktop di oggi la resa non cambi.
  - "Zoom 1" significa misura di riferimento. "Fit" vale `min(1, spazio disponibile / misura di riferimento)`. L'indicatore mostra lo zoom relativo al fit ("100%" = adattato).
  - Per export e stampa il transform si rimuove, così il foglio è a misura di riferimento. Il builder verifica che html2canvas catturi il foglio intero anche se sporge dallo stage (es. clone fuori dallo stage o `overflow` visibile durante la cattura).
- **Desktop** (scelta del designer): ha lo stesso stage, ma su uno schermo largo il fit vale 1, quindi l'aspetto è quello di oggi. Lo zoom va da fit a 4×, con Ctrl+rotella e pulsanti. Su finestre basse il fit scende sotto 1 e il foglio si rimpicciolisce invece di uscire dallo schermo.
- **Zoom/pan**: `transform: translate() scale()` su `#card-canvas` (o su un wrapper interno allo stage, a scelta del builder), con scala tra "fit" e 4×.
  - Pinch con due dita: zoom centrato fra le dita; due dita che si muovono: pan.
  - ＋ e − a passi fissi; ⤢ torna a "fit".
  - Con un dito: usa lo strumento attivo, non fa pan.
  - Su desktop: Ctrl+rotella per lo zoom; i pulsanti esistono anche lì.
- Lo stato dello zoom non entra in undo, bozze o template.
- Le conversioni da coordinate client a percentuali del foglio si basano già su `getBoundingClientRect` e restano corrette col transform. La matematica nuova (fit, clamp della scala, punto focale del pinch, limiti del pan) va in funzioni pure testabili.

### Wizard mobile (anteprima, sezione 3)

- Step 1 (Tipo) e Step 2 (Tema): griglia a 2 colonne con card della stessa misura (anteprima `aspect-ratio` 4:3 più etichetta su fondo bianco). L'ultima card dispari resta a mezza larghezza.
- Testo delle card sempre su fondo pieno: niente testo direttamente su gradienti.
- Step 3 (Testi): campi con `font-size` ≥ 16px, placeholder con contrasto sufficiente (WCAG AA sul fondo del campo), anteprima piccola del foglio in alto.
- La CTA "Avanti" è fissa in basso (sticky) e solo la griglia scorre. Non c'è scroll lungo per raggiungerla.
- Step-bar compatta a segmenti su mobile.
- Stessi principi (griglia uniforme, contrasto) per Colora, Bozze e I miei template, senza ristrutturarle.

### Stile dal mockup

- Token del mockup (`--magic-*`, `--ink*`, `--paper*`, raggi, ombre, `--grad-magic`, font) introdotti in `:root` di `style.css`.
- Variabili italiane esistenti (`--viola`, `--menta`, `--rosa`…), scelta del designer: restano come alias dei token nuovi (`--viola: var(--magic-violet)`), così le regole non toccate cambiano colore senza riscrittura. Le regole CSS scritte o modificate in questa consegna usano solo i nomi inglesi. Togliere gli alias e rinominare il resto è un task separato, fuori da questa consegna.
- Font: si aggiungono Baloo 2 e Quicksand al link Google Fonts esistente. I font dei testi sul foglio non cambiano.

### Export, stampa, bozze, template

- Prima di Esporta PNG e Stampa lo zoom torna a 1 e il transform viene rimosso; dopo viene ripristinato. Pannelli, dock e menu non entrano nella cattura.
- `@media print` deve nascondere le nuove parti (header compatto, dock, sheet, overlay) come oggi nasconde la toolbar.
- Bozze e template: formato dati invariato. Quelli salvati prima di questa consegna si riaprono identici su desktop. Quelli salvati da telefono prima di questa consegna avevano un foglio più stretto: possono riaprirsi con testi e sticker proporzionalmente più piccoli. È accettato, perché oggi il mobile è poco usabile.
  - Decisione (SMG-5): bozze salvate da telefono prima della consegna A non vengono corrette.
  - Motivo: le bozze non registrano versione, larghezza del foglio né viewport; la larghezza del vecchio foglio dipendeva dalla finestra, quindi anche alcune bozze desktop sono interessate; una correzione a tentativi ingrandirebbe bozze giuste; i template utente hanno lo stesso limite.
  - Formato dati: invariato.

## Test e strumenti

- Il repo oggi non ha `package.json` in root, né lint né test. Si aggiunge un `package.json` di sviluppo (non serve al deploy) con ESLint (flat config, globali browser) e Jest + jsdom.
- Gate: ESLint su `js/` e i test unitari passano. Non c'è un build: il controllo è che `index.html` si apra senza errori in console.
- Violazioni ESLint già presenti nel codice: un primo task meccanico le corregge. Se sono così tante da cambiare molto codice, il builder si ferma e lo segnala prima di procedere.
- Moduli nuovi (fullscreen, matematica di zoom/pan, helper pointer) esportano anche per CommonJS (`if (typeof module !== 'undefined') module.exports = …`), così Jest li importa senza bundler.
- Test unitari: transizioni di stato del fullscreen con API finte (supportato, non supportato, lock rifiutato, verticale → overlay, uscita nativa); fit, clamp e punto focale dello zoom; helper pointer (cattura, annullamento con secondo dito).
- Verifica manuale nel browser (agente `browser`) a 390×844, 844×390 e 1280×800: editor in ogni modalità, pannelli, menu, wizard, export e stampa. Verifica su desktop che nulla sia cambiato oltre allo stile.

## Lasciato al builder

- Spostare i nodi azione tra contenitori oppure duplicarne solo la presentazione.
- Transform su `#card-canvas` o su un wrapper interno.
- Animazioni di apertura e chiusura dei pannelli (brevi, rispettando `prefers-reduced-motion`).
- Pulsante schermo intero anche su desktop.
- Ordine dei task, purché i Pointer Events vengano prima di zoom e pan.
