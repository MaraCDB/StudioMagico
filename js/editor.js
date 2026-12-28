/* =======================================================
   Studio Magico — Editor
   ======================================================= */

const SHAPE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const SHAPE_HIT_WIDTH = 14;
let tapePatternSeed = 0;

/**
 * Catalogo delle forme inseribili dal tool Forme.
 * Ogni voce: label, d= di un path nello spazio 100x100 e box [x, y, w, h], il
 * riquadro che racchiude il path (misurato con getBBox). La forma si disegna
 * con viewBox = box, così riempie l'elemento. quadrato e rettangolo sono
 * generated: il path si ricalcola con gli angoli arrotondati.
 * Il path riceve class="colorable" così il secchiello può colorarlo via il
 * fast-path .colorable esistente in tools.color.
 */
const SHAPES = {
  cerchio: { label: 'Cerchio', path: 'M50,5 a45,45 0 1,0 0,90 a45,45 0 1,0 0,-90 Z', box: [5, 5, 90, 90] },
  quadrato: { label: 'Quadrato', path: 'M10,10 H90 V90 H10 Z', box: [10, 10, 80, 80], generated: true },
  rettangolo: { label: 'Rettangolo', path: 'M5,30 H95 V70 H5 Z', box: [5, 30, 90, 40], generated: true },
  triangolo: { label: 'Triangolo', path: 'M50,10 L90,85 L10,85 Z', box: [10, 10, 80, 75] },
  ovale: { label: 'Ovale', path: 'M50,20 a40,30 0 1,0 0,60 a40,30 0 1,0 0,-60 Z', box: [10, 20, 80, 60] },
  rombo: { label: 'Rombo', path: 'M50,5 L95,50 L50,95 L5,50 Z', box: [5, 5, 90, 90] },
  pentagono: { label: 'Pentagono', path: 'M50,8 L92,38 L76,88 L24,88 L8,38 Z', box: [8, 8, 84, 80] },
  esagono: { label: 'Esagono', path: 'M50,8 L88,28 L88,72 L50,92 L12,72 L12,28 Z', box: [12, 8, 76, 84] },
  ottagono: { label: 'Ottagono', path: 'M30,8 H70 L92,30 V70 L70,92 H30 L8,70 V30 Z', box: [8, 8, 84, 84] },
  cuore: { label: 'Cuore', path: 'M50,85 C20,65 5,45 18,28 C28,15 45,18 50,32 C55,18 72,15 82,28 C95,45 80,65 50,85 Z', box: [13, 19.5, 74, 65.5] },
  stella: { label: 'Stella', path: 'M50,8 L61,38 L93,38 L67,57 L77,88 L50,69 L23,88 L33,57 L7,38 L39,38 Z', box: [7, 8, 86, 80] },
  stellina4: { label: 'Stellina', path: 'M50,10 L58,42 L90,50 L58,58 L50,90 L42,58 L10,50 L42,42 Z', box: [10, 10, 80, 80] },
  fiore: { label: 'Fiore', path: 'M50,15 C58,5 75,12 70,28 C85,22 90,40 75,46 C90,52 85,70 70,64 C75,80 58,87 50,77 C42,87 25,80 30,64 C15,70 10,52 25,46 C10,40 15,22 30,28 C25,12 42,5 50,15 Z M50,40 a8,8 0 1,0 0,16 a8,8 0 1,0 0,-16 Z', box: [15.5, 10, 69, 72] },
  sole: { label: 'Sole', path: 'M50,30 a20,20 0 1,0 0,40 a20,20 0 1,0 0,-40 Z M50,5 L52,18 H48 Z M50,82 L52,95 H48 Z M5,50 L18,52 V48 Z M82,50 L95,52 V48 Z M18,18 L28,26 L26,28 Z M72,72 L82,82 L80,74 Z M82,18 L72,28 L74,26 Z M18,82 L28,72 L26,74 Z', box: [5, 5, 90, 90] },
  nuvola: { label: 'Nuvola', path: 'M25,70 C10,70 8,55 22,52 C20,38 38,32 45,42 C50,32 70,32 72,46 C88,46 90,68 75,70 Z', box: [12.5, 34.5, 73, 35.5] },
  luna: { label: 'Luna', path: 'M65,15 C40,15 22,35 22,55 C22,75 40,90 65,90 C50,82 42,70 42,52 C42,34 50,22 65,15 Z', box: [22, 15, 43, 75] },
  fulmine: { label: 'Fulmine', path: 'M55,5 L25,50 L45,52 L35,95 L75,40 L52,38 Z', box: [25, 5, 50, 90] },
  goccia: { label: 'Goccia', path: 'M50,8 C32,38 22,55 22,70 C22,85 35,95 50,95 C65,95 78,85 78,70 C78,55 68,38 50,8 Z', box: [22, 8, 56, 87] },
  freccia: { label: 'Freccia', path: 'M50,8 L80,38 H62 V92 H38 V38 H20 Z', box: [20, 8, 60, 84] },
  spunta: { label: 'Spunta', path: 'M15,50 L40,75 L88,22 L78,12 L40,55 L25,40 Z', box: [15, 12, 73, 63] }
};

/**
 * Layout di testo per ciascun tipo di creazione.
 * Ogni voce descrive dove e come posizionare un campo
 * compilato nello step 3 all'interno del canvas.
 *
 * I valori di font-size sono in px: il foglio ha misura fissa
 * di riferimento e viene scalato con transform.
 */
const TEXT_LAYOUTS = {
  biglietto: [
    {
      field: 'a_chi',
      prefix: 'Per ',
      style: {
        top: '14%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '86%',
        fontSize: '38px',
        fontWeight: '800',
        color: 'white',
        textShadow: '0 3px 10px rgba(0,0,0,0.18)'
      }
    },
    {
      field: 'messaggio',
      style: {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '78%',
        fontSize: '22px',
        fontWeight: '500',
        color: 'white',
        lineHeight: '1.45',
        textShadow: '0 2px 8px rgba(0,0,0,0.15)'
      }
    },
    {
      field: 'firma',
      style: {
        bottom: '12%',
        right: '8%',
        maxWidth: '50%',
        fontSize: '22px',
        fontWeight: '700',
        color: 'white',
        fontStyle: 'italic',
        textShadow: '0 2px 8px rgba(0,0,0,0.18)',
        textAlign: 'right'
      }
    }
  ],

  striscione: [
    {
      field: 'principale',
      style: {
        top: '38%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '92%',
        fontSize: '72px',
        fontWeight: '800',
        color: 'white',
        letterSpacing: '-1px',
        textShadow: '0 4px 14px rgba(0,0,0,0.22)'
      }
    },
    {
      field: 'secondario',
      style: {
        top: '72%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '88%',
        fontSize: '26px',
        fontWeight: '600',
        color: 'white',
        textShadow: '0 2px 10px rgba(0,0,0,0.2)'
      }
    }
  ],

  certificato: [
    {
      field: 'premiato',
      style: {
        top: '32%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '85%',
        fontSize: '40px',
        fontWeight: '800',
        color: '#2A2438',
        letterSpacing: '-0.5px'
      }
    },
    {
      field: 'motivazione',
      style: {
        top: '52%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '78%',
        fontSize: '18px',
        fontWeight: '500',
        color: '#2A2438',
        lineHeight: '1.5',
        opacity: '0.85'
      }
    },
    {
      field: 'firmato_da',
      prefix: '— ',
      style: {
        bottom: '12%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '80%',
        fontSize: '18px',
        fontWeight: '600',
        color: '#2A2438',
        fontStyle: 'italic',
        opacity: '0.8'
      }
    }
  ],

  segnalibro: [
    {
      field: 'nome',
      style: {
        top: '7%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '90%',
        fontSize: '22px',
        fontWeight: '800',
        color: 'white',
        textShadow: '0 2px 8px rgba(0,0,0,0.22)',
        letterSpacing: '0.5px'
      }
    },
    {
      field: 'frase',
      style: {
        bottom: '9%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: '84%',
        fontSize: '14px',
        fontWeight: '500',
        color: 'white',
        fontStyle: 'italic',
        lineHeight: '1.5',
        textShadow: '0 2px 8px rgba(0,0,0,0.2)'
      }
    }
  ]
};

const EDITABLE_COLLECTIONS = {
  photos: { selectedKey: 'selectedPhotoId', selector: '.photo-el' },
  kitPieces: { selectedKey: 'selectedKitPieceId', selector: '.kitpiece-el' },
  badges: { selectedKey: 'selectedBadgeId', selector: '.badge-el' },
  letterings: { selectedKey: 'selectedLetteringId', selector: '.lettering-el' }
};

const KIT_PIECE_SIZING = { insertWidthPct: 30, scaleLimits: { min: 5, max: 130 } };
const BOOKMARK_GROUND_SIZING = { insertWidthPct: 300, scaleLimits: { min: 5, max: 400 } };
const BADGE_FALLBACK_COLOR = '#5BC0EB';
const LETTERING_MAX_LENGTH = 40;
const LETTERING_DEFAULT_WIDTH_PCT = 40;
const LETTERING_MAX_WIDTH_PCT = 90;
const LETTERING_MIN_VIEW_WIDTH = 200;
const LETTERING_VIEW_HEIGHT = 60;
const LETTERING_TEXT_PADDING = 26;
const LETTERING_PALETTE_SIZE = 5;
const LETTERING_DARK_TEXT_COLOR = '#2b2a3a';
const LETTERING_LIGHT_FILL_LUMINANCE = 0.5;
const LETTERING_SHAPES = {
  ribbon: {
    buildPath: width => `M0 6 H${width} L${width - 16} 30 L${width} 54 H0 L16 30 Z`,
    textY: 39,
    fontFamily: "'Fredoka', 'Baloo 2', sans-serif",
    fontSize: 26,
    glyphWidthRatio: 0.55
  },
  pill: {
    buildPath: width => `M30 6 H${width - 30} A24 24 0 0 1 ${width - 30} 54 H30 A24 24 0 0 1 30 6 Z`,
    textY: 38,
    fontFamily: "'Pacifico', cursive",
    fontSize: 24,
    glyphWidthRatio: 0.6
  }
};
const LETTERING_LEGACY_STYLES = { bubble: 'pill' };
const LAYER_NODE_SELECTORS = {
  photos: '.photo-el',
  kitPieces: '.kitpiece-el',
  badges: '.badge-el',
  letterings: '.lettering-el',
  textElements: '.text-el',
  stickers: '.sticker-el',
  shapes: '.shape-el',
  tapes: '.tape-el'
};
const KINDS_PAINTED_ABOVE_TEXT = new Set(['stickers', 'badges', 'letterings']);
const TAPE_THICKNESS_PX = 28;
const CENTRE_TOLERANCE_PCT = 0.01;
const UNSAVED_SELECTION_KEYS = new Set([
  'selectedPhotoId',
  'selectedKitPieceId',
  'selectedBadgeId',
  'selectedLetteringId',
  'selectedShapeId',
  'selectedTextId',
  'selectedStickerId',
  'tapeInProgress'
]);
const TAP_SLOP_PX = 5;
const TEXT_EL_SIDE_CHROME_PX = 10;
const TEXT_EL_MIN_WIDTH_PX = 80;

function kitPieceSizing(piece) {
  const isBookmarkGround = piece === 'ground' && window.APP_STATE.tipo === 'segnalibro';
  return isBookmarkGround ? BOOKMARK_GROUND_SIZING : KIT_PIECE_SIZING;
}

window.editor = {
  // catalogo forme esposto per il pannello tools.shape (legge da qui per
  // costruire i preview del pannello)
  _SHAPES: SHAPES,

  /**
   * Avvia l'editor: nasconde il wizard, mostra il canvas
   * con il template scelto e i testi inseriti.
   */
  init() {
    const state = window.APP_STATE;
    if (!state || !state.tipo || !state.template) {
      // stato incompleto: in genere significa che il wizard è ancora su una
      // step "vecchia" (es. step 3) dopo un reset di APP_STATE. Riporta
      // l'utente a step 1 invece di restare bloccato su un bottone inerte.
      console.warn('[editor] stato incompleto, riporto al wizard step 1.');
      if (window.wizard && typeof window.wizard.goToStep === 'function') {
        window.wizard.goToStep(1);
      }
      return;
    }
    state.editorOpened = true;

    // assicura che lo stato degli sticker esista
    if (!Array.isArray(state.stickers)) {
      state.stickers = [];
    }

    // assicura che lo stato dei testi liberi esista
    if (!Array.isArray(state.textElements)) {
      state.textElements = [];
    }
    if (!state.currentTextSettings) {
      state.currentTextSettings = {
        font: 'Baloo 2',
        size: 24,
        color: '#2A2438',
        bold: false,
        italic: false
      };
    }
    state.selectedTextId = null;
    state.selectedStickerId = null;

    // assicura che lo stato dei tape esista
    if (!Array.isArray(state.tapes)) {
      state.tapes = [];
    }
    if (typeof state.currentTapeType !== 'number') {
      state.currentTapeType = 0;
    }
    state.tapeInProgress = null;

    // assicura che lo stato delle foto esista
    if (!Array.isArray(state.photos)) {
      state.photos = [];
    }
    state.selectedPhotoId = null;

    if (!Array.isArray(state.kitPieces)) {
      state.kitPieces = [];
    }
    state.selectedKitPieceId = null;
    if (state.kitId && !state._restoredFromDraft && state.kitPieces.length === 0) {
      delete state.layerOrderVersion;
      delete state.brushLayerZ;
      state.kitPieces = window.ThemeKits.buildRecipePieces(state.kitId, state.tipo, () => this._newKitPieceId());
      if (!state.photos.some(photo => photo.fromRecipe)) {
        state.photos.push(...window.ThemeKits.buildRecipeFrames(state.kitId, state.tipo, () => this._newPhotoId()));
      }
      const recipe = window.ThemeKits.RECIPES[state.tipo];
      state.badges = typeof state.age === 'number' && recipe
        ? [this._createBadgeData(state.age, recipe.badge)]
        : [];
    }
    if (!Array.isArray(state.badges)) {
      state.badges = [];
    }
    if (state.kitId && typeof state.age === 'number') {
      state.badges.forEach(badge => {
        if (badge.createdAt === badge.editedAt) badge.value = state.age;
      });
    }
    if (!Array.isArray(state.filledZoneFields)) {
      state.filledZoneFields = [];
    }
    state.selectedBadgeId = null;

    if (!Array.isArray(state.letterings)) {
      state.letterings = [];
    }
    state.selectedLetteringId = null;
    if (document.fonts && typeof document.fonts.load === 'function') {
      Object.values(LETTERING_SHAPES).forEach(shape => {
        document.fonts.load(this._letteringFont(shape)).catch(() => {});
      });
    }

    // assicura che lo stato delle forme esista
    if (!Array.isArray(state.shapes)) {
      state.shapes = [];
    }
    state.selectedShapeId = null;

    // assicura che lo stato di colore/pennello esista
    if (!state.coloredZones || typeof state.coloredZones !== 'object') {
      state.coloredZones = {};
    }
    if (!Array.isArray(state.brushStrokes)) {
      state.brushStrokes = [];
    }
    if (typeof state.currentColor !== 'string') {
      state.currentColor = '#FF6B9D';
    }
    if (typeof state.currentBrushSize !== 'number') {
      state.currentBrushSize = 10;
    }

    // assicura che gli stack di undo/redo esistano (max 30 snapshot per stack)
    state.undoStack = [];
    state.redoStack = [];
    this._historyTruncated = false;
    this._latestSnapshot = null;

    // se il template scelto è un template utente, sovrascrivi lo stato
    // con lo snapshot salvato (sticker, testi liberi, tape, zone colorate).
    // I campi testo dello step 3 vengono ignorati: il template ha già
    // i suoi elementi testo.
    // ECCEZIONE: se arriviamo da una bozza ripristinata, lo stato è già
    // popolato con le modifiche dell'utente — NON ricaricare lo snapshot.
    if (!state._restoredFromDraft && state.template && state.template.isUserTemplate &&
        state.template.snapshot && typeof state.template.snapshot === 'object') {
      const snap = state.template.snapshot;
      state.stickers     = JSON.parse(JSON.stringify(snap.stickers     || []));
      state.textElements = JSON.parse(JSON.stringify(snap.textElements || []));
      state.tapes        = JSON.parse(JSON.stringify(snap.tapes        || []));
      state.coloredZones = JSON.parse(JSON.stringify(snap.coloredZones || {}));
      state.photos       = JSON.parse(JSON.stringify(snap.photos       || []));
      state.shapes       = JSON.parse(JSON.stringify(snap.shapes       || []));
      state.kitPieces    = JSON.parse(JSON.stringify(snap.kitPieces    || []));
      state.badges       = JSON.parse(JSON.stringify(snap.badges       || []));
      state.letterings   = JSON.parse(JSON.stringify(snap.letterings   || []));
      state.filledZoneFields = JSON.parse(JSON.stringify(snap.filledZoneFields || []));
      state.layerOrderVersion = snap.layerOrderVersion;
      state.brushLayerZ = snap.brushLayerZ;
      state.testi = {};
      state.selectedTextId = null;
      state.tapeInProgress = null;
      state.selectedPhotoId = null;
      state.selectedShapeId = null;
      state.selectedStickerId = null;
    }
    // consuma il flag (non deve persistere oltre questa init)
    delete state._restoredFromDraft;
    window.LayerOrder.normalize(state);

    // intercetta i push diretti su tapes e brushStrokes (fatti da tools.js)
    // per registrare uno snapshot prima della mutazione
    this._patchLayerArrays();

    // classe sul body per ricetta @page stampa + iniezione regola @page
    Array.from(document.body.classList).filter(name => name.startsWith('print-')).forEach(name => document.body.classList.remove(name));
    document.body.classList.add('print-' + state.tipo);
    const printLayout = this._currentPrintLayout(state.tipo);
    this._injectPrintPageStyle(printLayout);
    this._applyPrintLayout(printLayout);

    // body mode: editor da wizard vs editor da "crea libero" vs editor da "colora"
    document.body.classList.remove(
      'mode-menu', 'mode-wizard', 'mode-free', 'mode-colora',
      'mode-editor-wizard', 'mode-editor-free', 'mode-editor-colora',
      'mode-my-tpls', 'mode-drafts'
    );
    let editorMode = 'mode-editor-wizard';
    if (state.freeMode)             editorMode = 'mode-editor-free';
    else if (state.tipo === 'colora') editorMode = 'mode-editor-colora';
    document.body.classList.add(editorMode);
    if (window.MobileShell) window.MobileShell.setModeChip(state.freeMode ? 'libero' : state.tipo);

    // 1. nascondi tutte le altre schermate, mostra editor
    //    (l'editor è raggiungibile da wizard / screen-colora / screen-free /
    //    bozze / i miei template — qualsiasi screen visibile prima
    //    deve sparire altrimenti l'editor si apre "sotto")
    const screenMenu    = document.getElementById('screen-menu');
    const screenFree    = document.getElementById('screen-free');
    const screenColora  = document.getElementById('screen-colora');
    const screenMyTpl   = document.getElementById('screen-my-templates');
    const screenDrafts  = document.getElementById('screen-drafts');
    const wizard        = document.getElementById('wizard');
    const editorEl      = document.getElementById('editor');
    if (screenMenu)   screenMenu.hidden   = true;
    if (screenFree)   screenFree.hidden   = true;
    if (screenColora) screenColora.hidden = true;
    if (screenMyTpl)  screenMyTpl.hidden  = true;
    if (screenDrafts) screenDrafts.hidden = true;
    if (wizard)       wizard.hidden       = true;
    if (editorEl)     editorEl.hidden     = false;

    // 2. dimensione canvas: classe ratio-* per i 4 tipi standard,
    //    'colora' (A4) con orientamento variabile, 'libero' con misura custom
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.className = '';
    const orientation = (state.template && state.template.orientation) || 'portrait';
    if (state.tipo === 'colora') {
      canvas.classList.add('ratio-colora-' + orientation);
    } else if (state.tipo !== 'libero') {
      canvas.classList.add(`ratio-${state.tipo}`);
    }
    const stageEl = document.getElementById('canvas-wrapper');
    window.SheetStage.mount({ stageEl, sheetEl: canvas });
    window.SelectionLayer.mount(stageEl, canvas, {
      onChange: () => this._updateLayerButtons(),
      discardSnapshot: () => this.discardLastSnapshot(),
    });
    this._registerSelectionKinds();
    this._bindLayerButtons();
    this._bindCentreControl();
    this._attachZoomRowGuard();
    this._attachSelectingTapGuard();
    window.SheetStage.setSheetSize(
      window.SheetStage.sheetReferenceSize(state.tipo, { orientation, freeSize: state.freeSize })
    );

    // 3. iniezione dell'SVG del template come sfondo del canvas
    //    (oppure fallback al background CSS se l'svg non è disponibile)
    this._installTemplateBackground();

    // 4. renderizza i testi (zone SVG se presenti, altrimenti TEXT_LAYOUTS)
    this.renderTexts();

    // 4-bis. converti i testi del wizard in elementi testo editabili
    //        (così l'utente può modificarli/spostarli nell'editor)
    this._materializeWizardTexts();

    // 5. renderizza gli sticker già presenti nello stato
    this.renderStickers();

    // 6. renderizza eventuali testi liberi già presenti nello stato
    this.renderTextElements();

    // 7. renderizza i tape già presenti nello stato
    this.renderTapes();

    // 7-bis. renderizza le foto caricate dall'utente
    this.renderPhotos();

    this.renderKitPieces();

    this.renderBadges();

    this.renderLetterings();

    // 7-ter. renderizza le forme geometriche inserite dall'utente
    this.renderShapes();

    // 8. (rimosso) forme colorabili di test — ora vengono dal template SVG

    // 9. riapplica i colori salvati alle zone colorabili
    this.applyColoredZones();

    // 10. crea il canvas del pennello in cima al biglietto
    this.initBrushCanvas();

    // 11. click sul canvas vuoto: crea testo (se tool attivo) o deseleziona
    this._attachCanvasClickHandler();

    // 12. barra step: tutti completati
    document.querySelectorAll('.step-bar .step').forEach(s => {
      s.classList.remove('active');
      s.classList.add('completed');
    });

    // 13. inizializza gli strumenti (idempotente)
    if (window.tools && window.tools.sticker && typeof window.tools.sticker.init === 'function') {
      window.tools.sticker.init();
    }
    if (window.tools && window.tools.text && typeof window.tools.text.init === 'function') {
      window.tools.text.init();
    }
    if (window.tools && window.tools.tape && typeof window.tools.tape.init === 'function') {
      window.tools.tape.init();
    }
    if (window.tools && window.tools.color && typeof window.tools.color.init === 'function') {
      window.tools.color.init();
    }
    if (window.tools && window.tools.shape && typeof window.tools.shape.init === 'function') {
      window.tools.shape.init();
    }
    if (window.tools && window.tools.background && typeof window.tools.background.init === 'function') {
      window.tools.background.init();
    }
    if (window.tools && window.tools.photo && typeof window.tools.photo.init === 'function') {
      window.tools.photo.init();
    }
    window.MobileShell.syncSheetInset();

    // 14. bottoni Undo / Cancella tutto / Stampa (dopo i tools, perché
    //     sticker.init() svuota la toolbar quando si re-inizializza)
    this._setupActionButtons();
    this._updateUndoRedoBadges();

    // 15. shortcut Ctrl+Z → undo (idempotente)
    this._attachUndoShortcut();
    this._attachKeyboardFocusIntent();

    // scroll all'inizio dell'editor
    window.LayoutMode.scrollToTop('smooth');
  },

  /**
   * Genera i div di testo dentro #card-canvas in base
   * al tipo e ai valori inseriti nello step 3.
   */
  renderTexts() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    // rimuove solo i testi del wizard, preservando sticker, testi liberi,
    // tape, SVG template, forme colorabili e #brush-canvas
    canvas.querySelectorAll('.canvas-text, .empty-zone').forEach(el => el.remove());

    // se è presente un SVG template con zone data-text-zone, posiziona
    // i testi dentro le rispettive zone; altrimenti fallback a TEXT_LAYOUTS
    const svg = canvas.querySelector('svg.template-svg');
    const zones = svg ? svg.querySelectorAll('[data-text-zone]') : [];
    if (svg && zones.length > 0) {
      this._renderTextsInSvgZones(svg, zones);
    } else {
      this._renderTextsByLayout();
    }
  },

  /**
   * Converte i testi inseriti dal wizard (rendererizzati come
   * .canvas-text statici) in elementi testo liberi editabili
   * (.text-el con contenteditable, font/size/color
   * modificabili dal pannello).
   *
   * Idempotente: dopo la prima esecuzione svuota state.testi e
   * marca state.wizardTextsMaterialized così che ulteriori init()
   * (es. re-render da undo) non duplichino gli elementi.
   *
   * Posizione, font-size, colore e peso vengono letti dagli stili
   * computati dei .canvas-text (così sia la modalità "layout legacy"
   * che la modalità "SVG zone" producono coordinate coerenti).
   * @private
   */
  _materializeWizardTexts() {
    const state = window.APP_STATE;
    if (!state || state.wizardTextsMaterialized) return;

    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;

    const canvasTexts = canvas.querySelectorAll('.canvas-text');
    if (canvasTexts.length === 0) return;

    const canvasRect = canvas.getBoundingClientRect();
    if (!canvasRect.width || !canvasRect.height) return;

    if (!Array.isArray(state.textElements)) state.textElements = [];

    const defaultFont = state.font || 'Baloo 2';
    const scale = canvas.offsetWidth ? canvasRect.width / canvas.offsetWidth : 1;
    const layerOrder = window.LayerOrder.currentOrder(state);
    const firstAboveTextIndex = layerOrder.findIndex(entry => KINDS_PAINTED_ABOVE_TEXT.has(entry.kind));
    const zoneTextInsertIndex = firstAboveTextIndex === -1 ? layerOrder.length : firstAboveTextIndex;
    const zoneTextEntries = [];

    canvasTexts.forEach((el, idx) => {
      const cs = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();

      // top-left in percentuale del canvas (coerente con il modello
      // di .text-el, che ancora il box top-left a (data.x%, data.y%))
      const textWidth = this._renderedTextWidth(el);
      const boxWidth = Math.max(textWidth + TEXT_EL_SIDE_CHROME_PX * 2 * scale, TEXT_EL_MIN_WIDTH_PX * scale);
      const left = textWidth ? rect.left + (rect.width - boxWidth) / 2 : rect.left;
      const xPct = ((left - canvasRect.left) / canvasRect.width) * 100;
      const yPct = ((rect.top  - canvasRect.top)  / canvasRect.height) * 100;

      const size = Math.round(parseFloat(cs.fontSize) || 24);
      const family = (cs.fontFamily || '').split(',')[0].replace(/['"]/g, '').trim();
      const weightNum = parseInt(cs.fontWeight, 10);
      const bold = !isNaN(weightNum) ? weightNum >= 600 : /bold/i.test(cs.fontWeight || '');
      const italic = (cs.fontStyle || '').toLowerCase() === 'italic';
      const color = cs.color || '#2A2438';

      const id = 'tx_' + Date.now().toString(36) + '_' + idx + '_' +
                 Math.random().toString(36).slice(2, 6);

      state.textElements.push({
        id,
        x: xPct,
        y: yPct,
        testo: el.textContent || '',
        font: family || defaultFont,
        size,
        color,
        bold,
        italic
      });
      zoneTextEntries.push({ kind: 'textElements', id });
    });
    layerOrder.splice(zoneTextInsertIndex, 0, ...zoneTextEntries);
    window.LayerOrder.applyOrder(state, layerOrder);

    // rimuovi i .canvas-text statici: ora i loro contenuti vivono
    // in state.textElements e verranno renderizzati come .text-el
    canvasTexts.forEach(el => el.remove());

    // svuota i campi testo del wizard così che renderTexts() (chiamato
    // da renderAll) non li ridipinga, e marca lo stato come materializzato
    const filledFields = Object.keys(state.testi || {}).filter(field => String(state.testi[field]).trim());
    state.filledZoneFields = [...new Set([...(state.filledZoneFields || []), ...filledFields])];
    if (state.festaId && !state.festaName) {
      state.festaName = window.Festas.nameFromTexts(state.testi) || undefined;
    }
    state.testi = {};
    state.wizardTextsMaterialized = true;
  },

  /**
   * Measures the width of the text drawn inside an element, without its box.
   * @param {HTMLElement} el
   * @returns {number} width in screen pixels, 0 when the browser cannot measure it
   */
  _renderedTextWidth(el) {
    if (typeof document.createRange !== 'function') return 0;
    const range = document.createRange();
    range.selectNodeContents(el);
    return typeof range.getBoundingClientRect === 'function' ? range.getBoundingClientRect().width : 0;
  },

  /**
   * Renderizza i testi del wizard secondo TEXT_LAYOUTS (modalità
   * "legacy", per template senza SVG / senza zone data-text-zone).
   * @private
   */
  _renderTextsByLayout() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    const { tipo, testi, font } = window.APP_STATE;
    const layout = TEXT_LAYOUTS[tipo] || [];

    layout.forEach(item => {
      const raw = (testi && testi[item.field]) || '';
      const value = raw.trim();
      if (!value) return;

      const el = document.createElement('div');
      el.className = 'canvas-text';
      el.textContent = (item.prefix || '') + value;
      el.style.fontFamily = `'${font}', 'Baloo 2', sans-serif`;

      Object.entries(item.style).forEach(([prop, val]) => {
        el.style[prop] = val;
      });

      canvas.appendChild(el);
    });
  },

  /**
   * Renderizza i testi del wizard dentro le zone data-text-zone
   * dell'SVG template. Ogni zona può ospitare uno o più campi
   * (separati da "|"), che vengono impilati verticalmente e
   * centrati orizzontalmente nel rect.
   * @private
   */
  _renderTextsInSvgZones(svg, zones) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;

    const vb = svg.viewBox && svg.viewBox.baseVal;
    if (!vb || !vb.width || !vb.height) return;
    const vbW = vb.width, vbH = vb.height;

    const { tipo, testi, font } = window.APP_STATE;
    const layoutList = TEXT_LAYOUTS[tipo] || [];

    zones.forEach(zone => {
      const fields = (zone.getAttribute('data-text-zone') || '')
        .split('|').map(s => s.trim()).filter(Boolean);
      if (fields.length === 0) return;

      const x = parseFloat(zone.getAttribute('x')) || 0;
      const y = parseFloat(zone.getAttribute('y')) || 0;
      const w = parseFloat(zone.getAttribute('width'))  || vbW;
      const h = parseFloat(zone.getAttribute('height')) || vbH;

      // raccoglie i campi non vuoti con la rispettiva style del layout
      const items = fields.map(f => {
        const raw = (testi && testi[f]) || '';
        const value = raw.trim();
        if (!value) return null;
        const layoutEntry = layoutList.find(L => L.field === f);
        return {
          field: f,
          value: (layoutEntry && layoutEntry.prefix ? layoutEntry.prefix : '') + value,
          style: this._textStyleForSvgZone(layoutEntry)
        };
      }).filter(Boolean);
      if (items.length === 0) {
        if (this._isEmptyKitZone(fields)) {
          this._appendEmptyZone(canvas, fields, { x: x / vbW, y: y / vbH, width: w / vbW, height: h / vbH });
        }
        return;
      }

      // distribuisce verticalmente i campi nella zona
      const slotH = h / items.length;
      items.forEach((item, i) => {
        const slotCenterY = y + slotH * i + slotH / 2;
        const xPct = (x + w / 2) / vbW * 100;
        const yPct = slotCenterY / vbH * 100;
        const wPct = (w * 0.92)  / vbW * 100;

        const el = document.createElement('div');
        el.className = 'canvas-text';
        el.textContent = item.value;
        el.style.position = 'absolute';
        el.style.left = xPct + '%';
        el.style.top  = yPct + '%';
        el.style.transform = 'translate(-50%, -50%)';
        el.style.width = wPct + '%';
        el.style.textAlign = 'center';
        el.style.fontFamily = `'${font}', 'Baloo 2', sans-serif`;
        Object.entries(item.style).forEach(([prop, val]) => {
          el.style[prop] = val;
        });
        canvas.appendChild(el);
      });
    });
  },

  _isEmptyKitZone(fields) {
    const state = window.APP_STATE;
    if (!state.template || !state.template.kitId) return false;
    const filledFields = state.filledZoneFields || [];
    return !fields.some(field => filledFields.includes(field));
  },

  _zoneFieldDefinitions(fields) {
    const definitions = (window.wizard && window.wizard.CAMPI_PER_TIPO[window.APP_STATE.tipo]) || [];
    return definitions.filter(definition => fields.includes(definition.id));
  },

  _appendEmptyZone(canvas, fields, box) {
    const labels = this._zoneFieldDefinitions(fields).map(definition => definition.label);
    const zone = document.createElement('div');
    zone.className = 'empty-zone';
    zone.setAttribute('role', 'button');
    zone.tabIndex = 0;
    zone.setAttribute('aria-label', labels.join(', '));
    zone.style.left = box.x * 100 + '%';
    zone.style.top = box.y * 100 + '%';
    zone.style.width = box.width * 100 + '%';
    zone.style.height = box.height * 100 + '%';
    labels.forEach(label => {
      const line = document.createElement('span');
      line.textContent = label;
      zone.appendChild(line);
    });
    zone.addEventListener('click', () => this._openZonePanel(fields));
    zone.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      this._openZonePanel(fields);
    });
    canvas.appendChild(zone);
  },

  _openZonePanel(fields) {
    this.clearSelection();
    const panel = document.getElementById('zone-text-panel');
    const overlay = document.getElementById('zone-text-overlay');
    const container = document.getElementById('zone-text-fields');
    if (!panel || !container) return;
    this._wireZoneTextPanel();
    container.replaceChildren();
    this._zoneFieldDefinitions(fields).forEach(definition => {
      const section = document.createElement('div');
      section.className = 'modal-section';
      const label = document.createElement('label');
      label.className = 'modal-label';
      label.htmlFor = 'zone-field-' + definition.id;
      label.textContent = definition.label;
      const input = document.createElement(definition.type === 'textarea' ? 'textarea' : 'input');
      if (definition.type === 'textarea') input.rows = 3;
      else input.type = 'text';
      input.id = label.htmlFor;
      input.className = 'modal-input';
      input.dataset.field = definition.id;
      input.placeholder = definition.placeholder || '';
      section.append(label, input);
      container.appendChild(section);
    });
    if (overlay) overlay.hidden = false;
    panel.hidden = false;
    document.body.classList.add('modal-open');
    const firstInput = container.querySelector('.modal-input');
    if (firstInput) firstInput.focus();
  },

  _closeZonePanel() {
    const panel = document.getElementById('zone-text-panel');
    const overlay = document.getElementById('zone-text-overlay');
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    if (overlay) overlay.hidden = true;
    document.body.classList.remove('modal-open');
  },

  _wireZoneTextPanel() {
    if (this._zonePanelWired) return;
    const panel = document.getElementById('zone-text-panel');
    if (!panel) return;
    this._zonePanelWired = true;
    document.getElementById('zone-text-cancel').addEventListener('click', () => this._closeZonePanel());
    document.getElementById('zone-text-overlay').addEventListener('click', () => this._closeZonePanel());
    document.getElementById('zone-text-done').addEventListener('click', () => {
      const values = {};
      panel.querySelectorAll('[data-field]').forEach(input => {
        values[input.dataset.field] = input.value;
      });
      this._applyZoneTexts(values);
      this._closeZonePanel();
    });
    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape') this._closeZonePanel();
      else if (event.key === 'Enter' && event.target.tagName === 'INPUT') {
        event.preventDefault();
        document.getElementById('zone-text-done').click();
      }
    });
  },

  _applyZoneTexts(values) {
    const state = window.APP_STATE;
    const filledEntries = Object.entries(values).filter(([, value]) => String(value).trim());
    if (filledEntries.length === 0) return false;
    this.saveSnapshot();
    if (!state.testi) state.testi = {};
    filledEntries.forEach(([field, value]) => {
      state.testi[field] = value;
    });
    delete state.wizardTextsMaterialized;
    this.renderTexts();
    this._materializeWizardTexts();
    this.renderAll();
    return true;
  },

  /**
   * Costruisce lo stile (font-size, weight, italic, ecc.) per un
   * testo posizionato in una zona SVG. Riusa lo stile di
   * TEXT_LAYOUTS rimuovendo le proprietà di posizione e adattando
   * il colore al fondo bianco-trasparente delle zone.
   * @private
   */
  _textStyleForSvgZone(layoutEntry) {
    const base = {
      fontSize: '22px',
      fontWeight: '500',
      color: '#2A2438',
      lineHeight: '1.3',
      textShadow: '0 1px 2px rgba(255,255,255,0.55)'
    };
    if (!layoutEntry || !layoutEntry.style) return base;
    const POSITIONAL = new Set([
      'top', 'bottom', 'left', 'right',
      'transform', 'width', 'maxWidth', 'textAlign'
    ]);
    const out = {};
    Object.entries(layoutEntry.style).forEach(([k, v]) => {
      if (POSITIONAL.has(k)) return;
      out[k] = v;
    });
    // sulle zone bianche-trasparenti il colore scuro è più leggibile
    out.color = '#2A2438';
    out.textShadow = '0 1px 2px rgba(255,255,255,0.55)';
    if (!out.lineHeight) out.lineHeight = '1.3';
    if (!out.fontWeight) out.fontWeight = '500';
    if (!out.fontSize)   out.fontSize   = '22px';
    return out;
  },

  /**
   * Inietta nello #card-canvas l'SVG del template (se presente),
   * altrimenti applica il background CSS come fallback. Rimuove
   * eventuali SVG template precedenti.
   * @private
   */
  _installTemplateBackground() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    const tpl = window.APP_STATE && window.APP_STATE.template;
    if (!tpl) return;

    // rimuovi eventuali svg template precedenti (idempotente)
    canvas.querySelectorAll('svg.template-svg').forEach(el => el.remove());
    canvas.classList.toggle('coloring-page', Boolean(tpl.isColoringPage));

    const convertedSvg = tpl.isColoringPage && window.ColoringLines
      ? window.ColoringLines.cachedColoringSvg(tpl.svg)
      : null;
    const safeSvg = (convertedSvg && window.SafeValues.buildSafeSvg(convertedSvg, document))
      || window.SafeValues.buildSafeSvg(tpl.svg, document);
    if (safeSvg) {
      canvas.style.background = (tpl.kitId || tpl.isColoringPage)
        ? window.SafeValues.sanitizeBackground(tpl.background, '')
        : '';
      // l'SVG va inserito come PRIMO figlio così sta dietro a tutto il resto
      canvas.prepend(safeSvg);
      const svg = canvas.querySelector('svg.template-svg');
      if (svg) {
        svg.style.position = 'absolute';
        svg.style.inset = '0';
        svg.style.width = '100%';
        svg.style.height = '100%';
        svg.style.zIndex = tpl.isColoringPage ? '1' : '0';
        svg.style.pointerEvents = 'none';
        // le forme .colorable devono comunque catturare il click
        svg.querySelectorAll('.colorable').forEach(el => {
          el.style.pointerEvents = 'auto';
        });
        // memorizza i fill originali per il futuro reset (undo/clearAll)
        this._captureOriginalFills();
      }
    } else {
      // fallback al gradiente CSS
      canvas.style.background = window.SafeValues.sanitizeBackground(tpl.background, '');
    }

    if (tpl.isColoringPage && !convertedSvg && window.ColoringLines) {
      const sourceSvg = tpl.svg;
      window.ColoringLines.convertColoringSvg(sourceSvg).then((resultSvg) => {
        const current = window.APP_STATE && window.APP_STATE.template;
        if (!resultSvg || !current || !current.isColoringPage || current.svg !== sourceSvg) return;
        if (!window.SafeValues.buildSafeSvg(resultSvg, document)) return;
        this._installTemplateBackground();
      });
    }
  },

  /* =====================================================
     STICKER — aggiungi / rimuovi / drag
     ===================================================== */

  /**
   * Adds an emoji sticker to the sheet.
   * @param {string} emoji emoji to show
   * @param {{xPct: number, yPct: number}} [placement] centre in sheet percent, kept inside the sheet;
   *   without it the top-left corner is at 45/45
   */
  addSticker(emoji, placement) {
    if (!emoji) return;
    this.saveSnapshot();
    if (!Array.isArray(window.APP_STATE.stickers)) {
      window.APP_STATE.stickers = [];
    }
    const id = 'sk_' + Date.now().toString(36) + '_' +
               Math.random().toString(36).slice(2, 7);
    const data = { id, emoji, x: 45, y: 45, z: window.LayerOrder.nextZ(window.APP_STATE) };
    window.APP_STATE.stickers.push(data);
    const el = this._createStickerEl(data);
    if (el && placement) this._centreStickerEl(el, data, placement);
  },

  _centreStickerEl(el, data, { xPct, yPct }) {
    const box = this._topLeftElementBox('stickers', data.id);
    const heightOfSheetPct = 2 * (box.yPct - data.y);
    data.x = Math.max(0, Math.min(100 - box.widthPct, xPct - box.widthPct / 2));
    data.y = Math.max(0, Math.min(100 - heightOfSheetPct, yPct - heightOfSheetPct / 2));
    el.style.left = data.x + '%';
    el.style.top = data.y + '%';
  },

  /**
   * Converts a point of the window to sheet percentages, zoom and pan included.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{xPct: number, yPct: number}|null} null when the point is off the sheet or something covers it there
   */
  sheetPointFromClient(clientX, clientY) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return null;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return null;
    const xPct = (clientX - left) / width * 100;
    const yPct = (clientY - top) / height * 100;
    if (xPct < 0 || xPct > 100 || yPct < 0 || yPct > 100) return null;
    const topmost = document.elementFromPoint(clientX, clientY);
    return document.getElementById('canvas-wrapper').contains(topmost) ? { xPct, yPct } : null;
  },

  /**
   * Paints an element at its saved layer number.
   * @param {HTMLElement} el element on the sheet
   * @param {{z: number}} data the element's state entry
   */
  _applyLayerZ(el, data) {
    if (!Number.isFinite(data.z)) data.z = window.LayerOrder.nextZ(window.APP_STATE);
    el.style.zIndex = String(data.z);
  },

  /**
   * Paints the brush sheet at its saved layer number; on a colouring page the stylesheet keeps it under the drawing.
   */
  _applyBrushZ() {
    const canvas = document.getElementById('card-canvas');
    const brushCanvas = document.getElementById('brush-canvas');
    if (!canvas || !brushCanvas) return;
    const brushLayerZ = window.APP_STATE && window.APP_STATE.brushLayerZ;
    brushCanvas.style.zIndex = canvas.classList.contains('coloring-page') || typeof brushLayerZ !== 'number'
      ? ''
      : String(brushLayerZ);
  },

  /**
   * Lifts the brush sheet above every element while a stroke is being drawn, without touching the state.
   */
  _previewBrushOnTop() {
    const canvas = document.getElementById('card-canvas');
    const brushCanvas = document.getElementById('brush-canvas');
    if (!canvas || !brushCanvas || canvas.classList.contains('coloring-page')) return;
    brushCanvas.style.zIndex = String(window.LayerOrder.nextZ(window.APP_STATE));
  },

  /**
   * Re-applies the saved layer number to every element on the sheet and to the brush sheet.
   */
  _applyLayerOrder() {
    const canvas = document.getElementById('card-canvas');
    const state = window.APP_STATE;
    if (!canvas || !state) return;
    Object.entries(LAYER_NODE_SELECTORS).forEach(([kind, selector]) => {
      const dataById = new Map((Array.isArray(state[kind]) ? state[kind] : []).map(item => [item.id, item]));
      canvas.querySelectorAll(selector).forEach(el => {
        const data = dataById.get(el.dataset.id || el.dataset.tapeId);
        if (data) this._applyLayerZ(el, data);
      });
    });
    this._applyBrushZ();
  },

  _raiseBrushLayer() {
    const state = window.APP_STATE;
    const layerOrder = window.LayerOrder.currentOrder(state);
    const topEntry = layerOrder[layerOrder.length - 1];
    if (!topEntry || topEntry.kind !== 'brush') state.brushLayerZ = window.LayerOrder.nextZ(state);
    this._applyBrushZ();
    this._updateLayerButtons();
  },

  _isColoringPage() {
    const canvas = document.getElementById('card-canvas');
    return Boolean(canvas && canvas.classList.contains('coloring-page'));
  },

  _brushStrokeBoxes(strokes, sheetSize) {
    return (Array.isArray(strokes) ? strokes : [])
      .filter((stroke) => stroke && stroke.type !== 'fill' && Array.isArray(stroke.points) && stroke.points.length > 0)
      .map((stroke) => {
        const xs = stroke.points.map((point) => point.x * sheetSize.width);
        const ys = stroke.points.map((point) => point.y * sheetSize.height);
        const padding = (stroke.size || 10) / 2;
        const left = Math.min(...xs) - padding;
        const right = Math.max(...xs) + padding;
        const top = Math.min(...ys) - padding;
        const bottom = Math.max(...ys) + padding;
        return { cx: (left + right) / 2, cy: (top + bottom) / 2, width: right - left, height: bottom - top, rotation: 0 };
      });
  },

  /**
   * Boxes in sheet pixels used to decide which elements overlap; the brush is left out on a colouring page.
   * @returns {Map<string, Array<{cx: number, cy: number, width: number, height: number, rotation: number}>>}
   *   keyed kind:id, the brush sheet as brush:brush with one box per painted stroke
   */
  _layerBoxes() {
    const boxes = new Map();
    const canvas = document.getElementById('card-canvas');
    const state = window.APP_STATE;
    if (!canvas || !state) return boxes;
    const sheetSize = window.SheetStage.layoutSize(canvas);
    const sheetRect = canvas.getBoundingClientRect();
    window.LayerOrder.currentOrder(state).forEach(({ kind, id }) => {
      if (kind === 'brush') return;
      const box = window.SelectionLayer.boxOf(kind, id, sheetRect);
      boxes.set(`${kind}:${id}`, box ? [{
        cx: box.xPct / 100 * sheetSize.width,
        cy: box.yPct / 100 * sheetSize.height,
        width: box.widthPct / 100 * sheetSize.width,
        height: box.heightPct / 100 * sheetSize.width,
        rotation: box.rotation || 0
      }] : []);
    });
    if (!this._isColoringPage()) boxes.set('brush:brush', this._brushStrokeBoxes(state.brushStrokes, sheetSize));
    return boxes;
  },

  _layerStep(direction, boxes) {
    const selected = this.selectedElement();
    if (!selected) return null;
    const boxesByKey = boxes || this._layerBoxes();
    const boxesOf = (entry) => boxesByKey.get(`${entry.kind}:${entry.id}`) || [];
    const overlaps = (first, second) => boxesOf(first).some((firstBox) =>
      boxesOf(second).some((secondBox) => window.LayerOrder.boxesOverlap(firstBox, secondBox)));
    const order = window.LayerOrder.currentOrder(window.APP_STATE);
    const fixedBrushIndex = this._isColoringPage() ? order.findIndex((entry) => entry.kind === 'brush') : -1;
    const movable = order.filter((_, index) => index !== fixedBrushIndex);
    const stepped = window.LayerOrder.step(movable, selected, direction, overlaps);
    if (stepped && fixedBrushIndex !== -1) stepped.splice(fixedBrushIndex, 0, order[fixedBrushIndex]);
    return stepped;
  },

  /**
   * Moves the selected element just past the nearest overlapping element, as one undo step.
   * @param {'up'|'down'} direction
   * @returns {boolean} true when the order changed
   */
  moveLayer(direction) {
    const stepped = this._layerStep(direction);
    if (!stepped) return false;
    this.saveSnapshot();
    window.LayerOrder.applyOrder(window.APP_STATE, stepped);
    this._applyLayerOrder();
    this._updateLayerButtons();
    return true;
  },

  /**
   * Moves the centre of the selected element to the middle of the sheet on one axis, as one undo step.
   * The other coordinate is kept, and the element may stick out of the sheet when it is larger than it.
   * @param {'horizontal'|'vertical'} axis
   * @returns {boolean} true when the element moved
   */
  centreSelected(axis) {
    const selected = this.selectedElement();
    const canvas = document.getElementById('card-canvas');
    if (!selected || !canvas) return false;
    const { kind, id } = selected;
    const box = window.SelectionLayer.boxOf(kind, id, canvas.getBoundingClientRect());
    if (!box) return false;
    const coordinate = axis === 'horizontal' ? 'x' : 'y';
    const shift = kind === 'textElements' && coordinate === 'x'
      ? this._textCentringShift(id, canvas)
      : 50 - box[`${coordinate}Pct`];
    if (Math.abs(shift) < CENTRE_TOLERANCE_PCT) return false;
    this._moveToCentre(kind, id, coordinate, shift);
    window.SelectionLayer.refresh();
    this._updateLayerButtons();
    return true;
  },

  _textCentringShift(id, canvas) {
    const el = this._elementNode('textElements', id);
    const { left } = el.style;
    el.style.left = '0';
    const widthPct = el.offsetWidth / window.SheetStage.layoutSize(canvas).width * 100;
    el.style.left = left;
    return 50 - widthPct / 2 - this._elementData('textElements', id).x;
  },

  _moveToCentre(kind, id, coordinate, shift) {
    const centrePatch = { [`${coordinate}Pct`]: 50 };
    if (kind === 'shapes') this.updateShape(id, centrePatch);
    else if (kind === 'tapes') this._shiftTape(id, coordinate, shift);
    else if (kind === 'stickers' || kind === 'textElements') this._shiftTopLeftElement(kind, id, coordinate, shift);
    else this._updatePhotoFamilyElement(kind, id, centrePatch);
  },

  _shiftTopLeftElement(kind, id, coordinate, shift) {
    this.saveSnapshot();
    const data = this._elementData(kind, id);
    data[coordinate] += shift;
    this._placeNode(this._elementNode(kind, id), data.x, data.y);
    if (kind === 'textElements') this._styleSnapshotTextId = null;
  },

  _shiftTape(id, coordinate, shift) {
    this.saveSnapshot();
    const tape = this._elementData('tapes', id);
    tape[`${coordinate}1`] += shift;
    tape[`${coordinate}2`] += shift;
    const node = document.querySelector(`#card-canvas .tape-el[data-tape-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
    if (node) this._placeNode(node, tape.x1, tape.y1);
  },

  _placeNode(el, xPct, yPct) {
    el.style.left = xPct + '%';
    el.style.top = yPct + '%';
  },

  /** Shows the "Porta su" / "Porta giù" buttons with a selection and disables a direction with nothing to pass. */
  _updateLayerButtons() {
    const buttons = document.querySelectorAll('[data-layer-action]');
    if (buttons.length === 0) return;
    const hasSelection = Boolean(window.APP_STATE && this.selectedElement());
    this._syncCentreControl(hasSelection);
    const boxes = hasSelection ? this._layerBoxes() : null;
    const isDisabled = (button) => button.getAttribute('aria-disabled') === 'true';
    const focusedButton = [...buttons].find((button) => button === document.activeElement);
    const wasDisabled = Boolean(focusedButton) && isDisabled(focusedButton);
    buttons.forEach((button) => {
      button.hidden = !hasSelection;
      button.setAttribute('aria-disabled', String(!hasSelection || !this._layerStep(button.dataset.layerAction, boxes)));
    });
    if (focusedButton && (focusedButton.hidden || (!wasDisabled && isDisabled(focusedButton)))) {
      const enabledButton = [...buttons].find((button) => !isDisabled(button));
      const focusTarget = enabledButton || document.querySelector('[data-zoom-action="fit"]');
      if (focusTarget) focusTarget.focus();
    }
  },

  _bindLayerButtons() {
    document.querySelectorAll('[data-layer-action]').forEach((button) => {
      button.onclick = (event) => {
        event.stopPropagation();
        this.moveLayer(button.dataset.layerAction);
      };
    });
    this._updateLayerButtons();
  },

  _attachZoomRowGuard() {
    if (this._zoomRowGuardAttached) return;
    this._zoomRowGuardAttached = true;
    document.addEventListener('click', (event) => {
      const row = event.target.closest && event.target.closest('.zoom-controls');
      if (!row) return;
      const press = window.SelectionLayer.ownPress(row, event);
      const isZoomAction = Boolean(event.target.closest('[data-zoom-action]'));
      const continuesTextTap = press !== null && !isZoomAction && this._continuesTextDoubleTap(press);
      if (press && !continuesTextTap) return;
      event.stopPropagation();
      if (continuesTextTap) this._openTextForEditing(this.selectedElement().id);
    }, true);
  },

  _attachSelectingTapGuard() {
    if (this._selectingTapGuardAttached) return;
    this._selectingTapGuardAttached = true;
    document.addEventListener('click', (event) => {
      const selected = this.selectedElement();
      if (!selected || !event.target.closest || !event.target.closest('#card-canvas')) return;
      const node = this._elementNode(selected.kind, selected.id);
      if (!node || node.contains(event.target)) return;
      const press = window.SelectionLayer.ownPress(node, event);
      if (press && press.clickCount > 0) event.stopPropagation();
    }, true);
  },

  _continuesTextDoubleTap({ startedAt, clickCount }) {
    const selected = this.selectedElement();
    if (!selected || selected.kind !== 'textElements') return false;
    const text = this._elementNode('textElements', selected.id);
    return DoubleTap.continuesDoubleTap(text, { startedAt, clickCount: Math.min(clickCount, 1) });
  },

  _setCentreOptionsOpen(isOpen) {
    const toggle = document.querySelector('[data-centre-toggle]');
    if (toggle) toggle.setAttribute('aria-expanded', String(isOpen));
  },

  _syncCentreControl(hasSelection) {
    const control = document.querySelector('.centre-control');
    if (!control) return;
    const hadFocus = control.contains(document.activeElement);
    control.hidden = !hasSelection;
    control.closest('.zoom-controls').classList.toggle('has-selection', hasSelection);
    if (hasSelection) return;
    this._setCentreOptionsOpen(false);
    if (hadFocus) document.querySelector('[data-zoom-action="fit"]')?.focus();
  },

  _bindCentreControl() {
    const control = document.querySelector('.centre-control');
    if (!control) return;
    control.onclick = (event) => {
      event.stopPropagation();
      const toggle = event.target.closest('[data-centre-toggle]');
      if (toggle) {
        this._setCentreOptionsOpen(toggle.getAttribute('aria-expanded') !== 'true');
        return;
      }
      const axisButton = event.target.closest('[data-centre-axis]');
      if (!axisButton) return;
      this._blurActiveTextContent();
      this.centreSelected(axisButton.dataset.centreAxis);
    };
    this._attachCentreDismiss();
  },

  _attachCentreDismiss() {
    if (this._centreDismissAttached) return;
    this._centreDismissAttached = true;
    document.addEventListener('pointerdown', (event) => {
      const control = document.querySelector('.centre-control');
      if (control && !control.contains(event.target)) this._setCentreOptionsOpen(false);
    }, true);
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      const toggle = document.querySelector('[data-centre-toggle][aria-expanded="true"]');
      if (!toggle || window.getComputedStyle(toggle).display === 'none') return;
      event.stopPropagation();
      event.preventDefault();
      this._setCentreOptionsOpen(false);
      toggle.focus();
    }, true);
  },

  /**
   * Rimuove gli sticker dal DOM e li ricrea a partire da
   * APP_STATE.stickers[]. Utile per undo/redo futuri.
   */
  renderStickers() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.sticker-el').forEach(el => el.remove());
    const list = Array.isArray(window.APP_STATE.stickers)
      ? window.APP_STATE.stickers
      : [];
    list.forEach(data => this._createStickerEl(data));
  },

  /**
   * Builds the sticker element and attaches its drag, which selects it at pointer start.
   * @private
   */
  _createStickerEl(data) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return null;

    const el = document.createElement('div');
    el.className = 'sticker-el';
    el.dataset.id = data.id;
    el.style.position = 'absolute';
    el.style.fontSize = '48px';
    el.style.left = data.x + '%';
    el.style.top = data.y + '%';
    this._applyLayerZ(el, data);
    el.textContent = data.emoji;

    // drag
    this._attachDrag(el, data);

    canvas.appendChild(el);
    return el;
  },

  /**
   * Collega gli handler di drag a uno sticker. Aggiorna
   * left/top in % rispetto al canvas, clampando ai bordi.
   * @private
   */
  _attachDrag(el, data) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;

    let startX = 0, startY = 0;
    let canvasWidth = 0, canvasHeight = 0;
    let stickerWidthPct = 0, stickerHeightPct = 0;
    let snapshotTaken = false;
    let farthestTravel = 0;

    PointerDrag.attach(el, {
      onStart: () => {
        this._blurActiveTextContent();
        this.selectElement('stickers', data.id);
        snapshotTaken = false;
        farthestTravel = 0;
        const rect = canvas.getBoundingClientRect();
        canvasWidth = rect.width;
        canvasHeight = rect.height;
        const stickerRect = el.getBoundingClientRect();
        stickerWidthPct = (stickerRect.width / canvasWidth) * 100;
        stickerHeightPct = (stickerRect.height / canvasHeight) * 100;
        startX = data.x;
        startY = data.y;
        el.classList.add('dragging');
      },
      onMove: (event, { dx, dy }) => {
        farthestTravel = Math.max(farthestTravel, Math.hypot(dx, dy));
        if (!snapshotTaken && farthestTravel < TAP_SLOP_PX) return;
        if (!snapshotTaken) {
          this.saveSnapshot();
          snapshotTaken = true;
        }
        const dxPct = canvasWidth ? (dx / canvasWidth) * 100 : 0;
        const dyPct = canvasHeight ? (dy / canvasHeight) * 100 : 0;
        const maxX = Math.max(0, 100 - stickerWidthPct);
        const maxY = Math.max(0, 100 - stickerHeightPct);
        const newX = Math.max(0, Math.min(maxX, startX + dxPct));
        const newY = Math.max(0, Math.min(maxY, startY + dyPct));
        el.style.left = newX + '%';
        el.style.top = newY + '%';
        data.x = newX;
        data.y = newY;
        window.SelectionLayer.refresh();
      },
      onEnd: () => {
        el.classList.remove('dragging');
        if (snapshotTaken) this._updateLayerButtons();
      },
      onCancel: () => {
        data.x = startX;
        data.y = startY;
        el.style.left = startX + '%';
        el.style.top = startY + '%';
        el.classList.remove('dragging');
        if (snapshotTaken) this.discardLastSnapshot();
        window.SelectionLayer.refresh();
      },
    });
  },

  _applyStickerSelection(id) {
    window.APP_STATE.selectedStickerId = id;
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.sticker-el').forEach(el => {
      el.classList.toggle('selected', el.dataset.id === id);
    });
  },

  _deselectAllStickers() {
    window.APP_STATE.selectedStickerId = null;
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.sticker-el.selected').forEach(el => {
      el.classList.remove('selected');
    });
  },

  /**
   * Rimuove uno sticker dal DOM e dallo stato.
   * @private
   */
  _removeSticker(id) {
    this.saveSnapshot();
    const canvas = document.getElementById('card-canvas');
    if (canvas) {
      const el = canvas.querySelector(`.sticker-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
      if (el) el.remove();
    }
    if (Array.isArray(window.APP_STATE.stickers)) {
      window.APP_STATE.stickers = window.APP_STATE.stickers.filter(s => s.id !== id);
    }
    if (window.APP_STATE.selectedStickerId === id) {
      this.clearSelection();
    }
  },

  /* =====================================================
     FOTO — caricate da PC, drag + resize + rotate
     ===================================================== */

  /**
   * Aggiunge una foto al canvas e allo stato. Chiamata da tools.js
   * dopo aver compresso il file caricato dall'utente.
   * @param {string} src   dataURL della foto (già compressa)
   * @param {number} aspect rapporto W/H dell'immagine originale (per height auto)
   */
  addPhoto(src, aspect) {
    if (!src) return;
    this.saveSnapshot();
    if (!Array.isArray(window.APP_STATE.photos)) {
      window.APP_STATE.photos = [];
    }
    const id = this._newPhotoId();
    // larghezza default 35% del canvas, centrata
    const defaultWPct = 35;
    const safeAspect = (typeof aspect === 'number' && aspect > 0) ? aspect : 1;
    const data = {
      id,
      src,
      aspect: safeAspect,
      widthPct: defaultWPct,
      // x,y posizione del CENTRO della foto in % del canvas
      xPct: 50,
      yPct: 50,
      rotation: 0,
      z: window.LayerOrder.nextZ(window.APP_STATE)
    };
    window.APP_STATE.photos.push(data);
    this._createPhotoEl(data);
    this._selectPhoto(id);
  },

  _newPhotoId() {
    return 'ph_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  },

  /**
   * Adds an empty photo frame at the centre of the canvas and selects it.
   * @param {string} [frameId] frame id
   * @returns {string} the id of the new frame
   */
  addEmptyFrame(frameId = 'polaroid') {
    this.saveSnapshot();
    if (!Array.isArray(window.APP_STATE.photos)) {
      window.APP_STATE.photos = [];
    }
    const id = this._newPhotoId();
    const data = {
      id,
      frame: frameId,
      src: null,
      aspect: 1,
      widthPct: 35,
      xPct: 50,
      yPct: 50,
      rotation: 0,
      z: window.LayerOrder.nextZ(window.APP_STATE)
    };
    window.APP_STATE.photos.push(data);
    this._createPhotoEl(data);
    this._selectPhoto(id);
    return id;
  },

  /**
   * Ricrea i .photo-el dal DOM in base a APP_STATE.photos.
   */
  renderPhotos() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.photo-el').forEach(el => el.remove());
    const list = Array.isArray(window.APP_STATE.photos)
      ? window.APP_STATE.photos : [];
    list.forEach(data => this._createPhotoEl(data));
  },

  /**
   * Costruisce il div .photo-el con img + handle resize + handle rotate
   * + bottone elimina, e collega i listener.
   * @private
   */
  _createPhotoEl(data) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return null;

    const frame = window.PhotoFrames.getFrame(data.frame);
    if (!frame && !data.src) return null;

    const el = document.createElement('div');
    el.className = 'photo-el';
    el.dataset.id = data.id;
    this._applyPhotoStyle(el, data);
    this._applyLayerZ(el, data);

    if (frame) {
      this._appendFramedContent(el, frame, data);
    } else {
      const img = document.createElement('img');
      img.draggable = false;
      img.src = data.src;
      img.alt = '';
      el.appendChild(img);
    }

    const isFilledFrame = Boolean(frame) && Boolean(el.querySelector('image'));
    const onTap = frame && !isFilledFrame ? () => window.tools.photo.pickFor(data.id) : null;
    this._attachPhotoMoveDrag(el, data, 'photos', onTap);

    if (data.fromRecipe) {
      el.classList.add('is-recipe-frame');
      this._placeRecipeFrame(canvas, el);
    } else {
      canvas.appendChild(el);
    }
    return el;
  },

  _placeRecipeFrame(canvas, el) {
    const recipeFrames = canvas.querySelectorAll('.photo-el.is-recipe-frame');
    const anchor = recipeFrames.length
      ? recipeFrames[recipeFrames.length - 1]
      : canvas.querySelector('svg.template-svg');
    if (anchor) anchor.after(el);
    else canvas.prepend(el);
  },

  /**
   * Replaces the photo of an existing entry in place, keeping its frame and
   * its position, size and rotation.
   * @param {string} id photo id
   * @param {string} src raster data URI of the new photo
   * @param {number} aspect width over height of the new photo
   */
  setPhotoSource(id, src, aspect) {
    const data = (window.APP_STATE.photos || []).find(photo => photo.id === id);
    if (!data) return;
    this.saveSnapshot();
    data.src = src;
    data.aspect = (typeof aspect === 'number' && aspect > 0) ? aspect : 1;
    const canvas = document.getElementById('card-canvas');
    const previous = canvas && canvas.querySelector(`.photo-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
    const replacement = this._createPhotoEl(data);
    if (previous && replacement) previous.replaceWith(replacement);
    else if (previous) previous.remove();
    this._selectPhoto(id);
  },

  /**
   * Sets or removes the frame of an existing photo in place, keeping its
   * source, position, size, rotation, recipe flag and selection.
   * Removing the frame (null) does nothing when the entry has no photo, and
   * releases a recipe frame into a plain photo.
   * @param {string} id photo id
   * @param {string|null} frameId new frame id, or null for no frame
   */
  setPhotoFrame(id, frameId) {
    const data = (window.APP_STATE.photos || []).find(photo => photo.id === id);
    if (!data) return;
    if (frameId === null ? !window.SafeValues.isSafeRasterDataUri(data.src) : !window.PhotoFrames.getFrame(frameId)) return;
    if (data.frame === (frameId === null ? undefined : frameId)) return;
    this.saveSnapshot();
    if (frameId === null) {
      delete data.frame;
      delete data.fromRecipe;
    } else {
      data.frame = frameId;
    }
    const canvas = document.getElementById('card-canvas');
    const previous = canvas && canvas.querySelector(`.photo-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
    const replacement = this._createPhotoEl(data);
    if (previous && replacement) previous.replaceWith(replacement);
    else if (previous) previous.remove();
    this._selectPhoto(id);
  },

  _appendFramedContent(el, frame, data) {
    el.classList.add('is-framed');
    el.style.aspectRatio = frame.viewBox[0] + ' / ' + frame.viewBox[1];
    const svg = window.PhotoFrames.buildFrameSvg(document, frame.id, data.src, window.PhotoFrames.newClipId());
    svg.classList.add('photo-frame-svg');
    el.appendChild(svg);
    if (svg.querySelector('image')) return;

    const placeholder = document.createElement('div');
    placeholder.className = 'frame-placeholder';
    placeholder.style.left = (frame.window.x / frame.viewBox[0] * 100) + '%';
    placeholder.style.top = (frame.window.y / frame.viewBox[1] * 100) + '%';
    placeholder.style.width = (frame.window.width / frame.viewBox[0] * 100) + '%';
    placeholder.style.height = (frame.window.height / frame.viewBox[1] * 100) + '%';
    placeholder.innerHTML = window.UiIcons.svg('camera');
    const label = document.createElement('span');
    label.textContent = 'Tocca per aggiungere una foto';
    placeholder.appendChild(label);
    el.appendChild(placeholder);
  },

  /**
   * Applica left/top/width/transform al .photo-el in base ai dati.
   * @private
   */
  _applyPhotoStyle(el, data) {
    // left/top puntano al top-left dell'elemento, ma noi tracciamo il CENTRO.
    // L'elemento è position:absolute, width in %, height auto.
    // Calcoliamo top-left in % a partire da centro e width.
    // L'altezza in % dipende dal canvas: heightPx = widthPx / aspect →
    //   heightPct = widthPct * (canvasW / canvasH) / aspect.
    // Per semplicità usiamo transform translate(-50%, -50%) così
    //   left/top corrispondono al centro e non dobbiamo calcolare l'altezza.
    el.style.position = 'absolute';
    el.style.left = data.xPct + '%';
    el.style.top  = data.yPct + '%';
    el.style.width = data.widthPct + '%';
    el.style.transform = `translate(-50%, -50%) rotate(${data.rotation || 0}deg)`;
  },

  /**
   * Gestisce il drag del corpo foto: aggiorna xPct/yPct (centro).
   * Seleziona la foto all'inizio del gesto (non sulle maniglie).
   * @private
   */
  _attachPhotoMoveDrag(el, data, collectionKey = 'photos', onTap = null) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    let canvasWidth = 0, canvasHeight = 0;
    let startX = 0, startY = 0;
    let moved = false;
    let farthestTravel = 0;

    PointerDrag.attach(el, {
      onStart: (event) => {
        event.stopPropagation();
        this._blurActiveTextContent();
        this._selectPhoto(data.id, collectionKey);
        const rect = canvas.getBoundingClientRect();
        canvasWidth = rect.width;
        canvasHeight = rect.height;
        startX = data.xPct;
        startY = data.yPct;
        moved = false;
        farthestTravel = 0;
      },
      onMove: (event, { dx, dy }) => {
        farthestTravel = Math.max(farthestTravel, Math.hypot(dx, dy));
        if (onTap && !moved && farthestTravel < TAP_SLOP_PX) return;
        if (!moved) this.saveSnapshot();
        const dxPct = canvasWidth ? (dx / canvasWidth) * 100 : 0;
        const dyPct = canvasHeight ? (dy / canvasHeight) * 100 : 0;
        data.xPct = Math.max(0, Math.min(100, startX + dxPct));
        data.yPct = Math.max(0, Math.min(100, startY + dyPct));
        this._applyPhotoStyle(el, data);
        window.SelectionLayer.refresh();
        moved = true;
      },
      onEnd: () => {
        if (onTap && !moved) onTap();
        if (moved) this._updateLayerButtons();
      },
      onCancel: () => {
        data.xPct = startX;
        data.yPct = startY;
        this._applyPhotoStyle(el, data);
        if (moved) this.discardLastSnapshot();
        window.SelectionLayer.refresh();
      },
    });
  },

  /**
   * Selects one element of any type and clears every other selection.
   * @param {string} kind state array name: photos, kitPieces, badges, letterings, shapes, textElements, stickers or tapes
   * @param {string} id element id
   */
  selectElement(kind, id) {
    if (kind === 'tapes') {
      if (window.tools && window.tools.tape) window.tools.tape._selectTape(id, 0, 0);
      return;
    }
    this._clearSelectionExcept(kind);
    if (EDITABLE_COLLECTIONS[kind]) this._applyCollectionSelection(kind, id);
    else if (kind === 'shapes') this._applyShapeSelection(id);
    else if (kind === 'textElements') this._applyTextSelection(id);
    else if (kind === 'stickers') this._applyStickerSelection(id);
    window.SelectionLayer.show(kind, id);
  },

  /** Clears the selection of every element type, including the tape popup. */
  clearSelection() {
    this._clearSelectionExcept(null);
    this._updateLayerButtons();
  },

  /**
   * Reads the current selection from the state fields.
   * @returns {{kind: string, id: string}|null} the selected element or null
   */
  selectedElement() {
    const state = window.APP_STATE;
    const tapeId = window.tools && window.tools.tape ? window.tools.tape.selectedTapeId : null;
    const selections = [
      ['photos', state.selectedPhotoId],
      ['kitPieces', state.selectedKitPieceId],
      ['badges', state.selectedBadgeId],
      ['letterings', state.selectedLetteringId],
      ['shapes', state.selectedShapeId],
      ['textElements', state.selectedTextId],
      ['stickers', state.selectedStickerId],
      ['tapes', tapeId]
    ];
    const selected = selections.find(([, id]) => id);
    return selected ? { kind: selected[0], id: selected[1] } : null;
  },

  _clearSelectionExcept(keptKind) {
    const clearers = {
      photos: () => this._deselectAllPhotos(),
      kitPieces: () => this._deselectAllKitPieces(),
      badges: () => this._deselectAllBadges(),
      letterings: () => this._deselectAllLetterings(),
      shapes: () => this._deselectAllShapes(),
      textElements: () => this.deselectAllTextElements(),
      stickers: () => this._deselectAllStickers(),
      tapes: () => {
        if (window.tools && window.tools.tape) window.tools.tape._closePopup();
      }
    };
    Object.entries(clearers).forEach(([kind, clear]) => {
      if (kind !== keptKind) clear();
    });
    const shown = window.SelectionLayer.current();
    if (shown && shown.kind !== keptKind) window.SelectionLayer.hide();
  },

  _registerSelectionKinds() {
    const layer = window.SelectionLayer;
    const photoFamily = (kind, removeElement, extraButtons) => ({
      getBox: (id) => this._photoFamilyBox(kind, id),
      handles: 'corners',
      resize: 'centre',
      rotate: true,
      remove: true,
      update: (id, patch, options) => this._updatePhotoFamilyElement(kind, id, patch, options),
      removeElement,
      extraButtons
    });
    layer.registerKind('photos', photoFamily('photos', (id) => this._removePhoto(id), [{
      className: 'photo-change-btn',
      label: window.UiIcons.svg('camera'),
      ariaLabel: 'Cambia foto',
      visible: (id) => this._isFilledFrame(id),
      onClick: (id) => window.tools.photo.pickFor(id)
    }]));
    layer.registerKind('kitPieces', {
      ...photoFamily('kitPieces', (id) => this._removeKitPiece(id)),
      scaleLimits: (id) => kitPieceSizing(this._elementData('kitPieces', id)?.piece).scaleLimits
    });
    layer.registerKind('badges', photoFamily('badges', (id) => this._removeBadge(id)));
    layer.registerKind('letterings', photoFamily('letterings', (id) => this._removeLettering(id)));
    layer.registerKind('shapes', {
      getBox: (id) => {
        const shape = this.getShape(id);
        return shape && {
          xPct: shape.xPct,
          yPct: shape.yPct,
          widthPct: shape.widthPct,
          heightPct: shape.heightPct,
          rotation: shape.rotation || 0
        };
      },
      handles: 'sides',
      resize: 'anchored',
      rotate: true,
      remove: true,
      update: (id, patch, options) => this.updateShape(id, patch, options),
      removeElement: (id) => this._removeShape(id)
    });
    layer.registerKind('textElements', {
      getBox: (id) => this._topLeftElementBox('textElements', id),
      handles: 'none',
      rotate: false,
      remove: true,
      removeElement: (id, press) => {
        if (DoubleTap.continuesDoubleTap(this._elementNode('textElements', id), press)) this._openTextForEditing(id);
        else this._removeTextElement(id);
      }
    });
    layer.registerKind('stickers', {
      getBox: (id) => this._topLeftElementBox('stickers', id),
      handles: 'none',
      rotate: false,
      remove: true,
      removeElement: (id) => this._removeSticker(id)
    });
    layer.registerKind('tapes', {
      getBox: (id, sheetRect) => this._tapeBox(id, sheetRect),
      handles: 'none',
      rotate: false,
      remove: false
    });
  },

  _elementData(kind, id) {
    const list = window.APP_STATE[kind];
    return Array.isArray(list) ? list.find(element => element.id === id) : undefined;
  },

  _elementNode(kind, id) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return null;
    return [...canvas.querySelectorAll(LAYER_NODE_SELECTORS[kind])].find(el => el.dataset.id === id) || null;
  },

  _isFilledFrame(id) {
    const data = this._elementData('photos', id);
    const el = data && this._elementNode('photos', id);
    return Boolean(el && window.PhotoFrames.getFrame(data.frame) && el.querySelector('image'));
  },

  _photoFamilyBox(kind, id) {
    const data = this._elementData(kind, id);
    if (!data) return undefined;
    let heightOverWidth = 1;
    const frame = kind === 'photos' && window.PhotoFrames.getFrame(data.frame);
    if (frame) {
      heightOverWidth = frame.viewBox[1] / frame.viewBox[0];
    } else if (kind === 'photos') {
      heightOverWidth = 1 / (data.aspect || 1);
    } else {
      const el = this._elementNode(kind, id);
      if (el && el.offsetWidth) heightOverWidth = el.offsetHeight / el.offsetWidth;
    }
    return {
      xPct: data.xPct,
      yPct: data.yPct,
      widthPct: data.widthPct,
      heightPct: data.widthPct * heightOverWidth,
      rotation: data.rotation || 0
    };
  },

  _updatePhotoFamilyElement(kind, id, patch, { snapshot = true } = {}) {
    const data = this._elementData(kind, id);
    if (!data) return false;
    const changedKeys = ['xPct', 'yPct', 'widthPct', 'rotation']
      .filter(key => key in patch && patch[key] !== data[key]);
    if (changedKeys.length === 0) return false;
    if (snapshot) this.saveSnapshot();
    changedKeys.forEach(key => { data[key] = patch[key]; });
    const el = this._elementNode(kind, id);
    if (el) this._applyPhotoStyle(el, data);
    return true;
  },

  _topLeftElementBox(kind, id) {
    const data = this._elementData(kind, id);
    const el = data && this._elementNode(kind, id);
    if (!el) return undefined;
    const sheetSize = window.SheetStage.layoutSize(document.getElementById('card-canvas'));
    const widthPct = sheetSize.width ? el.offsetWidth / sheetSize.width * 100 : 0;
    const heightPct = sheetSize.width ? el.offsetHeight / sheetSize.width * 100 : 0;
    const heightOfSheetPct = sheetSize.height ? el.offsetHeight / sheetSize.height * 100 : 0;
    return { xPct: data.x + widthPct / 2, yPct: data.y + heightOfSheetPct / 2, widthPct, heightPct, rotation: 0 };
  },

  _tapeBox(id, sheetRect) {
    const tape = this._elementData('tapes', id);
    if (!tape) return undefined;
    const sheetSize = window.SheetStage.layoutSize(document.getElementById('card-canvas'));
    const spanX = (tape.x2 - tape.x1) / 100 * sheetRect.width;
    const spanY = (tape.y2 - tape.y1) / 100 * sheetRect.height;
    return {
      xPct: (tape.x1 + tape.x2) / 2,
      yPct: (tape.y1 + tape.y2) / 2,
      widthPct: sheetRect.width ? Math.hypot(spanX, spanY) / sheetRect.width * 100 : 0,
      heightPct: sheetSize.width ? TAPE_THICKNESS_PX / sheetSize.width * 100 : 0,
      rotation: Math.atan2(spanY, spanX) * 180 / Math.PI
    };
  },

  _restoreSelectionLayer() {
    const selected = this.selectedElement();
    if (!selected) window.SelectionLayer.hide();
    else if (this._elementData(selected.kind, selected.id)) {
      this._clearSelectionExcept(selected.kind);
      window.SelectionLayer.show(selected.kind, selected.id);
    } else this.clearSelection();
  },

  _applyCollectionSelection(collectionKey, id) {
    const { selectedKey, selector } = EDITABLE_COLLECTIONS[collectionKey];
    window.APP_STATE[selectedKey] = id;
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll(selector).forEach(el => {
      el.classList.toggle('selected', el.dataset.id === id);
    });
  },

  /**
   * Mostra le maniglie sulla foto selezionata e nasconde sulle altre.
   * @private
   */
  _selectPhoto(id, collectionKey = 'photos') {
    this.selectElement(collectionKey, id);
  },

  /**
   * Deseleziona tutte le foto.
   * @private
   */
  _deselectAllPhotos() {
    window.APP_STATE.selectedPhotoId = null;
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.photo-el.selected').forEach(el => {
      el.classList.remove('selected');
    });
  },

  /**
   * Rimuove una foto dallo stato e dal DOM.
   * @private
   */
  _removePhoto(id) {
    this.saveSnapshot();
    const canvas = document.getElementById('card-canvas');
    if (canvas) {
      const el = canvas.querySelector(`.photo-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
      if (el) el.remove();
    }
    if (Array.isArray(window.APP_STATE.photos)) {
      window.APP_STATE.photos = window.APP_STATE.photos.filter(p => p.id !== id);
    }
    if (window.APP_STATE.selectedPhotoId === id) {
      this.clearSelection();
    }
  },

  /**
   * Adds a kit piece above the other pieces, at the centre of the canvas unless placed, and selects it.
   * The piece is marked as added by the child, so Clear all removes it.
   * @param {string} kitId id of the theme kit
   * @param {string} piece piece name, for example 'hero'
   * @param {{xPct: number, yPct: number}} [placement] centre in canvas percent
   * @returns {object} the created kit piece
   */
  addKitPiece(kitId, piece, { xPct, yPct } = { xPct: 50, yPct: 50 }) {
    const state = window.APP_STATE;
    if (!Array.isArray(state.kitPieces)) state.kitPieces = [];
    this.saveSnapshot();
    const data = {
      id: this._newKitPieceId(),
      kitId,
      piece,
      xPct,
      yPct,
      widthPct: kitPieceSizing(piece).insertWidthPct,
      rotation: 0,
      z: window.LayerOrder.nextZ(state),
      childAdded: true
    };
    state.kitPieces.push(data);
    this._createKitPieceEl(data);
    this._selectPhoto(data.id, 'kitPieces');
    return data;
  },

  _newKitPieceId() {
    return 'kp_' + Date.now().toString(36) + '_' +
           Math.random().toString(36).slice(2, 7);
  },

  /**
   * Redraws every .kitpiece-el from APP_STATE.kitPieces, in z order.
   */
  renderKitPieces() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.kitpiece-el').forEach(el => el.remove());
    const list = Array.isArray(window.APP_STATE.kitPieces)
      ? window.APP_STATE.kitPieces : [];
    [...list]
      .sort((a, b) => (a.z || 0) - (b.z || 0))
      .forEach(data => this._createKitPieceEl(data));
  },

  _createKitPieceEl(data) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return null;

    const el = document.createElement('div');
    el.className = 'kitpiece-el';
    el.dataset.id = data.id;
    this._applyPhotoStyle(el, data);
    this._applyLayerZ(el, data);

    const img = document.createElement('img');
    img.draggable = false;
    img.src = window.ThemeKits.pieceSrc(data.kitId, data.piece);
    img.alt = '';
    img.addEventListener('error', () => el.classList.add('is-broken'));
    el.appendChild(img);

    this._attachPhotoMoveDrag(el, data, 'kitPieces');

    const pieces = canvas.querySelectorAll('.kitpiece-el');
    const recipeFrames = canvas.querySelectorAll('.photo-el.is-recipe-frame');
    const anchor = pieces.length
      ? pieces[pieces.length - 1]
      : recipeFrames.length ? recipeFrames[recipeFrames.length - 1] : canvas.querySelector('svg.template-svg');
    if (anchor) anchor.after(el);
    else canvas.prepend(el);
    return el;
  },

  _deselectAllKitPieces() {
    window.APP_STATE.selectedKitPieceId = null;
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.kitpiece-el.selected').forEach(el => {
      el.classList.remove('selected');
    });
  },

  _removeKitPiece(id) {
    this.saveSnapshot();
    const canvas = document.getElementById('card-canvas');
    if (canvas) {
      const el = canvas.querySelector(`.kitpiece-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
      if (el) el.remove();
    }
    if (Array.isArray(window.APP_STATE.kitPieces)) {
      window.APP_STATE.kitPieces = window.APP_STATE.kitPieces.filter(p => p.id !== id);
    }
    if (window.APP_STATE.selectedKitPieceId === id) {
      this.clearSelection();
    }
  },

  /**
   * Adds an age badge on top of the sticker layer and selects it.
   * @param {number} value age shown on the badge
   * @param {{xPct: number, yPct: number, widthPct?: number}} [placement] centre and width in canvas percent,
   *   by default the centre of the canvas and a width of 16
   * @returns {object} the created badge
   */
  addAgeBadge(value, placement) {
    const state = window.APP_STATE;
    if (!Array.isArray(state.badges)) state.badges = [];
    this.saveSnapshot();
    const data = { ...this._createBadgeData(value, placement), childAdded: true };
    state.badges.push(data);
    this._createBadgeEl(data);
    this._selectPhoto(data.id, 'badges');
    return data;
  },

  /**
   * Redraws every .badge-el from APP_STATE.badges, in z order.
   */
  renderBadges() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.badge-el').forEach(el => el.remove());
    const list = Array.isArray(window.APP_STATE.badges) ? window.APP_STATE.badges : [];
    [...list]
      .sort((a, b) => (a.z || 0) - (b.z || 0))
      .forEach(data => this._createBadgeEl(data));
  },

  _createBadgeData(value, { xPct = 50, yPct = 50, widthPct = 16 } = {}) {
    const createdAt = Date.now();
    return {
      id: 'bd_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
      value,
      xPct,
      yPct,
      widthPct,
      rotation: 0,
      z: window.LayerOrder.nextZ(window.APP_STATE),
      createdAt,
      editedAt: createdAt
    };
  },

  _createBadgeEl(data) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return null;

    const state = window.APP_STATE;
    const kit = state.kitId ? window.ThemeKits.getKit(state.kitId) : null;
    const el = document.createElement('div');
    el.className = 'badge-el';
    el.dataset.id = data.id;
    this._applyPhotoStyle(el, data);
    this._applyLayerZ(el, data);

    el.innerHTML =
      '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
        '<circle class="colorable" cx="50" cy="50" r="44" stroke="#fff" stroke-width="6"></circle>' +
        '<text x="50" y="53" text-anchor="middle" font-size="46" font-weight="700" fill="#fff"></text>' +
        '<text x="50" y="78" text-anchor="middle" font-size="21" font-weight="700" fill="#fff">anni!</text>' +
      '</svg>';
    const circle = el.querySelector('circle');
    circle.id = this._badgeFillId(data.id);
    const fillColor = (state.coloredZones && state.coloredZones[circle.id]) || (kit ? kit.accent : BADGE_FALLBACK_COLOR);
    circle.setAttribute('fill', fillColor);
    el.querySelectorAll('text').forEach(text => {
      text.style.fontFamily = `'${state.font || 'Baloo 2'}', 'Baloo 2', sans-serif`;
    });
    this._applyFillTextContrast(el, fillColor);
    el.querySelector('text').textContent = data.value;

    this._attachPhotoMoveDrag(el, data, 'badges', () => {
      if (!this._isBucketActive()) this._openBadgeEditor(data.id);
    });

    canvas.appendChild(el);
    return el;
  },

  /**
   * Builds the id of the colourable circle of a badge, the key of its colour in coloredZones.
   * @param {string} badgeId
   * @returns {string}
   */
  _badgeFillId(badgeId) {
    return `${badgeId}-fill`;
  },

  /**
   * Builds the id of the colourable shape of a lettering, the key of its colour in coloredZones.
   * @param {string} letteringId
   * @returns {string}
   */
  _letteringFillId(letteringId) {
    return `${letteringId}-fill`;
  },

  _applyFillTextContrast(filledEl, fillColor) {
    const textColor = this._relativeLuminance(fillColor) > LETTERING_LIGHT_FILL_LUMINANCE ? LETTERING_DARK_TEXT_COLOR : '#fff';
    filledEl.querySelectorAll('text').forEach(text => text.setAttribute('fill', textColor));
  },

  _isBucketActive() {
    const colorTool = window.tools && window.tools.color;
    return Boolean(colorTool && colorTool.active && colorTool.activeTab === 'bucket');
  },

  _openBadgeEditor(id) {
    const canvas = document.getElementById('card-canvas');
    const data = (window.APP_STATE.badges || []).find(badge => badge.id === id);
    if (!canvas || !data || canvas.querySelector('.badge-input')) return;

    const input = document.createElement('input');
    input.type = 'number';
    input.min = '1';
    input.max = '99';
    input.className = 'badge-input';
    input.value = data.value;
    input.style.left = data.xPct + '%';
    input.style.top = data.yPct + '%';

    let finished = false;
    const finish = (shouldCommit) => {
      if (finished) return;
      finished = true;
      const typedValue = input.value;
      input.remove();
      if (shouldCommit) this._setBadgeValue(id, window.ThemeKits.parseAge(typedValue));
    };
    input.addEventListener('pointerdown', (event) => event.stopPropagation());
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') finish(true);
      else if (event.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));

    canvas.appendChild(input);
    input.focus();
    input.select();
  },

  _setBadgeValue(id, value) {
    if (value === null) return;
    const data = (window.APP_STATE.badges || []).find(badge => badge.id === id);
    if (!data) return;
    this.saveSnapshot();
    data.value = value;
    data.editedAt = Date.now();
    const canvas = document.getElementById('card-canvas');
    const text = canvas && canvas.querySelector(`.badge-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"] text`);
    if (text) text.textContent = value;
  },

  _deselectAllBadges() {
    window.APP_STATE.selectedBadgeId = null;
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.badge-el.selected').forEach(el => {
      el.classList.remove('selected');
    });
  },

  _removeBadge(id) {
    this.saveSnapshot();
    const canvas = document.getElementById('card-canvas');
    if (canvas) {
      const el = canvas.querySelector(`.badge-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
      if (el) el.remove();
    }
    if (Array.isArray(window.APP_STATE.badges)) {
      window.APP_STATE.badges = window.APP_STATE.badges.filter(badge => badge.id !== id);
    }
    if (window.APP_STATE.selectedBadgeId === id) {
      this.clearSelection();
    }
  },

  /**
   * Adds a lettering sticker on top of the sticker layer and selects it.
   * @param {string} text phrase shown on the sticker
   * @param {'ribbon'|'pill'} style shape of the sticker
   * @param {number} colorIndex index in the five-colour palette, wrapped
   * @param {{xPct: number, yPct: number}} [placement] centre in canvas percent, by default the centre of the canvas
   * @returns {object} the created lettering
   */
  addLettering(text, style, colorIndex, { xPct, yPct } = { xPct: 50, yPct: 50 }) {
    const state = window.APP_STATE;
    if (!Array.isArray(state.letterings)) state.letterings = [];
    this.saveSnapshot();
    const styleKey = this._letteringStyleKey(style);
    const shape = Object.hasOwn(LETTERING_SHAPES, styleKey) ? LETTERING_SHAPES[styleKey] : null;
    const viewWidth = shape ? this._letteringViewWidth(text, shape) : LETTERING_MIN_VIEW_WIDTH;
    const data = {
      id: 'lt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
      text,
      style,
      colorIndex,
      xPct,
      yPct,
      widthPct: Math.min(LETTERING_MAX_WIDTH_PCT, LETTERING_DEFAULT_WIDTH_PCT * viewWidth / LETTERING_MIN_VIEW_WIDTH),
      rotation: 0,
      z: window.LayerOrder.nextZ(state)
    };
    state.letterings.push(data);
    this._createLetteringEl(data);
    this._selectPhoto(data.id, 'letterings');
    return data;
  },

  /**
   * Redraws every .lettering-el from APP_STATE.letterings, in z order, and closes an open text input.
   */
  renderLetterings() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.lettering-input').forEach(input => input.closeWithoutSaving());
    canvas.querySelectorAll('.lettering-el').forEach(el => el.remove());
    const list = Array.isArray(window.APP_STATE.letterings) ? window.APP_STATE.letterings : [];
    [...list]
      .sort((a, b) => (a.z || 0) - (b.z || 0))
      .forEach(data => this._createLetteringEl(data));
  },

  _createLetteringEl(data) {
    const canvas = document.getElementById('card-canvas');
    const styleKey = this._letteringStyleKey(data.style);
    const shape = Object.hasOwn(LETTERING_SHAPES, styleKey) ? LETTERING_SHAPES[styleKey] : null;
    if (!canvas || !shape) return null;

    const state = window.APP_STATE;
    const palette = (window.ThemeKits.getKit(state.kitId) || window.ThemeKits.getKit('birthday')).palette;
    const el = document.createElement('div');
    el.className = 'lettering-el';
    el.dataset.id = data.id;
    el.dataset.style = styleKey;
    this._applyPhotoStyle(el, data);
    this._applyLayerZ(el, data);

    el.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg">' +
        '<path class="lettering-shape colorable" stroke="#fff" stroke-width="4" stroke-linejoin="round"></path>' +
        `<text y="${shape.textY}" text-anchor="middle" font-size="${shape.fontSize}" font-weight="700" fill="#fff"></text>` +
      '</svg>';
    const colorIndex = Number.isInteger(data.colorIndex) && data.colorIndex >= 0 ? data.colorIndex % LETTERING_PALETTE_SIZE : 0;
    const shapeEl = el.querySelector('.lettering-shape');
    shapeEl.id = this._letteringFillId(data.id);
    const fillColor = (state.coloredZones && state.coloredZones[shapeEl.id]) || palette[colorIndex];
    shapeEl.setAttribute('fill', fillColor);
    this._applyFillTextContrast(el, fillColor);
    el.querySelector('text').style.fontFamily = shape.fontFamily;
    this._drawLettering(el, data.text, shape);

    this._attachPhotoMoveDrag(el, data, 'letterings', () => {
      if (!this._isBucketActive()) this._openLetteringEditor(data.id);
    });

    canvas.appendChild(el);
    return el;
  },

  _relativeLuminance(hexColor) {
    const [red, green, blue] = [1, 3, 5]
      .map(offset => parseInt(hexColor.slice(offset, offset + 2), 16) / 255)
      .map(channel => (channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  },

  _letteringStyleKey(style) {
    return Object.hasOwn(LETTERING_LEGACY_STYLES, style) ? LETTERING_LEGACY_STYLES[style] : style;
  },

  _letteringFont(shape) {
    return `700 ${shape.fontSize}px ${shape.fontFamily}`;
  },

  _measureLetteringText(text, shape) {
    const font = this._letteringFont(shape);
    if (document.fonts && document.fonts.check(font)) {
      if (this._letteringMeasureContext === undefined) {
        this._letteringMeasureContext = document.createElement('canvas').getContext('2d');
      }
      const context = this._letteringMeasureContext;
      if (context) {
        context.font = font;
        return context.measureText(text).width;
      }
    }
    return text.length * shape.fontSize * shape.glyphWidthRatio;
  },

  _letteringViewWidth(text, shape) {
    const textWidth = this._measureLetteringText(text, shape);
    return Math.ceil(Math.max(LETTERING_MIN_VIEW_WIDTH, textWidth + 2 * LETTERING_TEXT_PADDING));
  },

  _drawLettering(el, text, shape) {
    const viewWidth = this._letteringViewWidth(text, shape);
    el.querySelector('svg').setAttribute('viewBox', `0 0 ${viewWidth} ${LETTERING_VIEW_HEIGHT}`);
    el.querySelector('.lettering-shape').setAttribute('d', shape.buildPath(viewWidth));
    const textNode = el.querySelector('text');
    textNode.setAttribute('x', viewWidth / 2);
    textNode.textContent = text;
  },

  _openLetteringEditor(id) {
    const canvas = document.getElementById('card-canvas');
    const data = (window.APP_STATE.letterings || []).find(lettering => lettering.id === id);
    if (!canvas || !data || canvas.querySelector('.lettering-input')) return;

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = LETTERING_MAX_LENGTH;
    input.className = 'lettering-input';
    input.value = data.text;
    input.style.left = data.xPct + '%';
    input.style.top = data.yPct + '%';

    let finished = false;
    const finish = (shouldCommit) => {
      if (finished) return;
      finished = true;
      const typedText = input.value;
      input.remove();
      if (shouldCommit) this._setLetteringText(id, typedText);
    };
    input.closeWithoutSaving = () => finish(false);
    input.addEventListener('pointerdown', (event) => event.stopPropagation());
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') finish(true);
      else if (event.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));

    canvas.appendChild(input);
    input.focus();
    input.select();
  },

  _setLetteringText(id, text) {
    const data = (window.APP_STATE.letterings || []).find(lettering => lettering.id === id);
    const nextText = String(text).trim().slice(0, LETTERING_MAX_LENGTH);
    if (!data || !nextText || nextText === data.text) return;
    this.saveSnapshot();
    const styleKey = this._letteringStyleKey(data.style);
    const shape = Object.hasOwn(LETTERING_SHAPES, styleKey) ? LETTERING_SHAPES[styleKey] : null;
    if (shape) {
      const oldViewWidth = this._letteringViewWidth(data.text, shape);
      const newViewWidth = this._letteringViewWidth(nextText, shape);
      data.widthPct = Math.min(LETTERING_MAX_WIDTH_PCT, data.widthPct * newViewWidth / oldViewWidth);
    }
    data.text = nextText;
    const canvas = document.getElementById('card-canvas');
    const el = canvas && canvas.querySelector(`.lettering-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
    if (!el || !shape) return;
    this._drawLettering(el, nextText, shape);
    this._applyPhotoStyle(el, data);
    if (window.SelectionLayer.currentId() === id) window.SelectionLayer.refresh();
  },

  _deselectAllLetterings() {
    window.APP_STATE.selectedLetteringId = null;
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.lettering-el.selected').forEach(el => {
      el.classList.remove('selected');
    });
  },

  _removeLettering(id) {
    this.saveSnapshot();
    const canvas = document.getElementById('card-canvas');
    if (canvas) {
      const el = canvas.querySelector(`.lettering-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
      if (el) el.remove();
    }
    if (Array.isArray(window.APP_STATE.letterings)) {
      window.APP_STATE.letterings = window.APP_STATE.letterings.filter(lettering => lettering.id !== id);
    }
    if (window.APP_STATE.selectedLetteringId === id) {
      this.clearSelection();
    }
  },

  /* =====================================================
     FORME — geometriche, inseribili dal pannello, drag +
     resize + rotate + delete + coloring tramite secchiello
     ===================================================== */

  /**
   * Aggiunge una forma al canvas e allo stato. Chiamata da tools.js
   * quando l'utente clicca una forma nel pannello Forme.
   * @param {string} shapeKey id della forma in SHAPES (es: 'cerchio')
   */
  addShape(shapeKey) {
    if (!SHAPES[shapeKey]) return;
    this.saveSnapshot();
    if (!Array.isArray(window.APP_STATE.shapes)) {
      window.APP_STATE.shapes = [];
    }
    const id = this._newShapeId();
    const [, , boxWidth, boxHeight] = SHAPES[shapeKey].box;
    const widthPct = shapeKey === 'rettangolo' ? 40 : 20;
    const heightPct = shapeKey === 'rettangolo' ? 20 : widthPct * boxHeight / boxWidth;
    const data = this._normalizeShape({
      id,
      shape: shapeKey,
      xPct: 50,
      yPct: 50,
      widthPct,
      heightPct,
      rotation: 0,
      z: window.LayerOrder.nextZ(window.APP_STATE)
    });
    window.APP_STATE.shapes.push(data);
    this._createShapeEl(data);
    this._selectShape(id);
  },

  /** @private */
  _newShapeId() {
    return 'sh_' + Date.now().toString(36) + '_' +
           Math.random().toString(36).slice(2, 7);
  },

  /**
   * Height over width of the current sheet.
   * @returns {number}
   */
  _sheetAspect() {
    const state = window.APP_STATE;
    const orientation = (state.template && state.template.orientation) || 'portrait';
    const { width, height } = window.SheetStage.sheetReferenceSize(
      state.tipo, { orientation, freeSize: state.freeSize }
    );
    return width > 0 && height > 0 ? height / width : 1;
  },

  /**
   * Clean copy of a stored shape: validates the id, the geometry and the colours.
   * Drafts and templates are untrusted, so an unsafe id is replaced.
   * @param {object} raw stored shape
   * @returns {object|null} the normalised shape, or null when it cannot be drawn
   * @private
   */
  _normalizeShape(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const state = window.APP_STATE;
    const id = typeof raw.id === 'string' && SHAPE_ID_PATTERN.test(raw.id) ? raw.id : this._newShapeId();
    const zones = state.coloredZones && typeof state.coloredZones === 'object' ? state.coloredZones : {};
    const isSafeColor = window.SafeValues.isSafeShapeColor;
    const shape = window.ShapeGeometry.normalizeShape({ ...raw, id }, SHAPES, isSafeColor, {
      sheetAspect: this._sheetAspect(),
      fill: window.ShapeGeometry.normalizeFill(zones[id], isSafeColor),
    });
    if (shape && Number.isFinite(raw.z)) shape.z = raw.z;
    return shape;
  },

  /**
   * Finds a stored shape.
   * @param {string} id shape id
   * @returns {object|undefined}
   */
  getShape(id) {
    const list = window.APP_STATE.shapes;
    return Array.isArray(list) ? list.find(shape => shape.id === id) : undefined;
  },

  /**
   * Changes the properties of a shape and redraws its element, keeping the selection.
   * The fill is not a shape property: it lives in coloredZones (see colorZone).
   * @param {string} id shape id
   * @param {object} patch properties to change
   * @param {{snapshot?: boolean}} [options] snapshot false skips the undo step
   * @returns {boolean} true when the shape changed
   */
  updateShape(id, patch, { snapshot = true } = {}) {
    const current = this.getShape(id);
    if (!current) return false;
    const next = this._normalizeShape({ ...current, ...patch });
    if (!next) return false;
    if (Object.keys(next).every(key => next[key] === current[key])) return false;
    if (snapshot) this.saveSnapshot();
    Object.assign(current, next);
    const canvas = document.getElementById('card-canvas');
    const el = canvas && canvas.querySelector(`.shape-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
    if (el) this._refreshShapeEl(el, current);
    if (window.SelectionLayer.currentId() === id) window.SelectionLayer.refresh();
    return true;
  },

  /** Ricrea tutti gli .shape-el dal DOM in base a APP_STATE.shapes. */
  renderShapes() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.shape-el').forEach(el => el.remove());
    const state = window.APP_STATE;
    const stored = Array.isArray(state.shapes) ? state.shapes : [];
    state.shapes = stored.map(data => this._normalizeShape(data)).filter(Boolean);
    state.shapes.forEach(data => this._createShapeEl(data));
    // riapplica i colori salvati alle nuove forme (i loro id sono in coloredZones)
    this.applyColoredZones();
    if (state.selectedShapeId && this.getShape(state.selectedShapeId)) {
      this._selectShape(state.selectedShapeId);
    } else {
      state.selectedShapeId = null;
      const shown = window.SelectionLayer.current();
      if (shown && shown.kind === 'shapes') window.SelectionLayer.hide();
    }
    this._syncShapePanel();
  },

  /** Refreshes the Forme panel after the selection or the shapes changed. @private */
  _syncShapePanel() {
    if (window.tools && window.tools.shape && typeof window.tools.shape.syncPanel === 'function') {
      window.tools.shape.syncPanel();
    }
  },

  /**
   * Costruisce il div .shape-el (un wrapper posizionato) contenente un SVG
   * con il path .colorable della forma. Le maniglie stanno nel selection layer.
   * @private
   */
  _createShapeEl(data) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return null;
    const spec = SHAPES[data.shape];
    if (!spec) return null;

    const el = document.createElement('div');
    el.className = 'shape-el';
    el.dataset.id = data.id;
    this._applyShapeStyle(el, data);
    this._applyLayerZ(el, data);

    // SVG con il path .colorable. L'id sul path è quello che coloredZones
    // userà, così salva-bozza/template/undo del color tool funzionano subito.
    // Il bordo è interno: si disegna il doppio dello spessore e lo si ritaglia
    // con la clipPath, così schermo, stampa e PNG coincidono.
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.classList.add('shape-svg');
    const defs = document.createElementNS(svgNS, 'defs');
    const clipPath = document.createElementNS(svgNS, 'clipPath');
    clipPath.id = 'shape-clip-' + data.id;
    clipPath.setAttribute('clipPathUnits', 'userSpaceOnUse');
    clipPath.appendChild(document.createElementNS(svgNS, 'path'));
    defs.appendChild(clipPath);
    svg.appendChild(defs);
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('vector-effect', 'non-scaling-stroke');
    path.setAttribute('clip-path', `url(#shape-clip-${data.id})`);
    path.classList.add('colorable');
    path.id = data.id;
    const zones = window.APP_STATE.coloredZones;
    path.setAttribute('fill', window.ShapeGeometry.normalizeFill(zones && zones[data.id], window.SafeValues.isSafeShapeColor));
    svg.appendChild(path);
    const hitPath = document.createElementNS(svgNS, 'path');
    hitPath.setAttribute('fill', 'none');
    hitPath.setAttribute('stroke', 'transparent');
    hitPath.setAttribute('stroke-linejoin', 'round');
    hitPath.setAttribute('vector-effect', 'non-scaling-stroke');
    hitPath.dataset.shapeId = data.id;
    hitPath.classList.add('shape-hit');
    svg.appendChild(hitPath);
    el.appendChild(svg);
    this._applyShapeGeometry(el, data);

    this._attachShapeMoveDrag(el, data);

    canvas.appendChild(el);
    return el;
  },

  /** Applica le trasformazioni (posizione, dimensione, rotazione) al DOM.
   *  Tracciamo il CENTRO della forma; translate(-50%,-50%) sposta l'origine
   *  così left/top corrispondono al centro e non bisogna calcolare l'altezza.
   *  L'altezza segue da aspect-ratio = widthPct / heightPct.
   *  @private */
  _applyShapeStyle(el, data) {
    el.style.position = 'absolute';
    el.style.left  = data.xPct + '%';
    el.style.top   = data.yPct + '%';
    el.style.width = data.widthPct + '%';
    el.style.aspectRatio = `${data.widthPct} / ${data.heightPct}`;
    el.style.transform = `translate(-50%, -50%) rotate(${data.rotation || 0}deg)`;
  },

  /**
   * Aggiorna viewBox, path, bordo e angoli dell'SVG di una forma.
   * Le forme generate (quadrato, rettangolo) ricalcolano il path nel loro
   * spazio "0 0 100 altezza"; le altre usano il riquadro del catalogo.
   * @private
   */
  _applyShapeGeometry(el, data) {
    const spec = SHAPES[data.shape];
    const svg = el.querySelector('.shape-svg');
    const path = el.querySelector('.colorable');
    if (!spec || !svg || !path) return;
    let viewBox = spec.box.join(' ');
    let pathData = spec.path;
    if (spec.generated) {
      const viewHeight = Math.round(100 * data.heightPct / data.widthPct * 1000) / 1000;
      viewBox = `0 0 100 ${viewHeight}`;
      pathData = window.ShapeGeometry.roundedRectPath(100, viewHeight, data.cornerRadius);
    }
    svg.setAttribute('viewBox', viewBox);
    svg.querySelector('clipPath path').setAttribute('d', pathData);
    path.setAttribute('d', pathData);
    path.setAttribute('stroke', data.stroke);
    path.setAttribute('stroke-width', String(2 * data.strokeWidth));
    const hitPath = el.querySelector('.shape-hit');
    hitPath.setAttribute('d', pathData);
    hitPath.setAttribute('stroke-width', String(Math.max(SHAPE_HIT_WIDTH, 2 * data.strokeWidth)));
  },

  /** @private */
  _refreshShapeEl(el, data) {
    this._applyShapeStyle(el, data);
    this._applyShapeGeometry(el, data);
  },

  /**
   * Drag del corpo: aggiorna xPct/yPct del centro.
   * Con il secchiello attivo non seleziona né trascina: il click arriva al canvas
   * così il bucket handler colora il path .colorable.
   * @private
   */
  _attachShapeMoveDrag(el, data) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    let canvasWidth = 0, canvasHeight = 0;
    let startX = 0, startY = 0;
    let moved = false;

    PointerDrag.attach(el, {
      onStart: (event) => {
        const colorTool = window.tools && window.tools.color;
        if (colorTool && colorTool.active && colorTool.activeTab === 'bucket') {
          return false;
        }
        event.stopPropagation();
        this._blurActiveTextContent();
        this._selectShape(data.id);
        const rect = canvas.getBoundingClientRect();
        canvasWidth = rect.width;
        canvasHeight = rect.height;
        startX = data.xPct;
        startY = data.yPct;
        moved = false;
      },
      onMove: (event, { dx, dy }) => {
        if (!moved) this.saveSnapshot();
        const dxPct = canvasWidth ? (dx / canvasWidth) * 100 : 0;
        const dyPct = canvasHeight ? (dy / canvasHeight) * 100 : 0;
        data.xPct = Math.max(0, Math.min(100, startX + dxPct));
        data.yPct = Math.max(0, Math.min(100, startY + dyPct));
        this._applyShapeStyle(el, data);
        window.SelectionLayer.refresh();
        moved = true;
      },
      onEnd: () => {
        if (moved) this._updateLayerButtons();
      },
      onCancel: () => {
        data.xPct = startX;
        data.yPct = startY;
        this._applyShapeStyle(el, data);
        if (moved) this.discardLastSnapshot();
        window.SelectionLayer.refresh();
      },
    });
  },

  /** Mostra le maniglie sulla forma selezionata. @private */
  _selectShape(id) {
    this.selectElement('shapes', id);
  },

  _applyShapeSelection(id) {
    window.APP_STATE.selectedShapeId = id;
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.shape-el').forEach(el => {
      el.classList.toggle('selected', el.dataset.id === id);
    });
    this._syncShapePanel();
  },

  /** Deseleziona tutte le forme. @private */
  _deselectAllShapes() {
    window.APP_STATE.selectedShapeId = null;
    this._syncShapePanel();
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.shape-el.selected').forEach(el => {
      el.classList.remove('selected');
    });
  },

  /** Rimuove una forma da DOM, stato shapes e dal map dei colori. @private */
  _removeShape(id) {
    this.saveSnapshot();
    const canvas = document.getElementById('card-canvas');
    if (canvas) {
      const el = canvas.querySelector(`.shape-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
      if (el) el.remove();
    }
    if (Array.isArray(window.APP_STATE.shapes)) {
      window.APP_STATE.shapes = window.APP_STATE.shapes.filter(s => s.id !== id);
    }
    if (window.APP_STATE.coloredZones && window.APP_STATE.coloredZones[id]) {
      delete window.APP_STATE.coloredZones[id];
    }
    if (window.APP_STATE.selectedShapeId === id) {
      this.clearSelection();
    }
    this._syncShapePanel();
  },

  /* =====================================================
     TESTI LIBERI — aggiungi / sposta / modifica / rimuovi
     ===================================================== */

  /**
   * Crea un nuovo elemento di testo libero alle coordinate
   * espresse in percentuale rispetto al canvas.
   * Chiamato da tools.js quando il tool testo è attivo e
   * l'utente clicca sul canvas.
   * @returns {string} id of the new text element
   */
  addTextElement(x, y) {
    this.saveSnapshot();
    if (!Array.isArray(window.APP_STATE.textElements)) {
      window.APP_STATE.textElements = [];
    }
    const settings = window.APP_STATE.currentTextSettings || {
      font: 'Baloo 2', size: 24, color: '#2A2438', bold: false, italic: false
    };
    const id = 'tx_' + Date.now().toString(36) + '_' +
               Math.random().toString(36).slice(2, 7);
    const data = {
      id,
      x: typeof x === 'number' ? x : 45,
      y: typeof y === 'number' ? y : 45,
      testo: '',
      font: settings.font,
      size: settings.size,
      color: settings.color,
      bold: !!settings.bold,
      italic: !!settings.italic,
      z: window.LayerOrder.nextZ(window.APP_STATE)
    };
    window.APP_STATE.textElements.push(data);
    this._createTextEl(data);
    this.selectTextElement(id);
    return id;
  },

  /**
   * Ricrea tutti gli elementi testo dal DOM a partire dallo
   * stato. Utile a init() per ripristinare la situazione.
   */
  renderTextElements() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.text-el').forEach(el => el.remove());
    const list = Array.isArray(window.APP_STATE.textElements)
      ? window.APP_STATE.textElements
      : [];
    list.forEach(data => this._createTextEl(data));
  },

  /**
   * Aggiorna nello stato e nel DOM l'elemento testo
   * attualmente selezionato. Chiamato dai controlli del
   * pannello quando cambiano font/size/color/bold/italic.
   */
  updateSelectedTextElement(partial) {
    const id = window.APP_STATE.selectedTextId;
    if (!id) return;
    const data = (window.APP_STATE.textElements || []).find(t => t.id === id);
    if (!data) return;
    if (this._styleSnapshotTextId !== id) {
      this.saveSnapshot();
      this._styleSnapshotTextId = id;
    }
    Object.assign(data, partial);
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    const el = canvas.querySelector(`.text-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
    if (!el) return;
    const content = el.querySelector('.text-content');
    if (content) this._applyTextStyles(content, data);
    window.SelectionLayer.refresh();
    this._updateLayerButtons();
  },

  /**
   * Imposta selectedTextId, evidenzia l'elemento nel DOM,
   * sincronizza currentTextSettings e il pannello.
   */
  selectTextElement(id) {
    this.selectElement('textElements', id);
  },

  _applyTextSelection(id) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    this._styleSnapshotTextId = null;
    window.APP_STATE.selectedTextId = id;
    canvas.querySelectorAll('.text-el').forEach(el => {
      const isSel = el.dataset.id === id;
      el.classList.toggle('selected', isSel);
      if (!isSel) {
        el.classList.remove('editing');
        const content = el.querySelector('.text-content');
        if (content && document.activeElement === content) content.blur();
      }
    });
    const data = (window.APP_STATE.textElements || []).find(t => t.id === id);
    if (data) {
      window.APP_STATE.currentTextSettings = {
        font: data.font,
        size: data.size,
        color: data.color,
        bold: !!data.bold,
        italic: !!data.italic
      };
      if (window.tools && window.tools.text && typeof window.tools.text.syncPanel === 'function') {
        window.tools.text.syncPanel();
      }
    }
  },

  /**
   * Deseleziona tutti gli elementi testo e chiude eventuale
   * editing in corso (salvando il contenuto).
   */
  deselectAllTextElements() {
    this._styleSnapshotTextId = null;
    window.APP_STATE.selectedTextId = null;
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.text-el').forEach(el => {
      el.classList.remove('selected');
      el.classList.remove('editing');
      const content = el.querySelector('.text-content');
      if (content && document.activeElement === content) content.blur();
    });
  },

  _blurActiveTextContent() {
    const active = document.activeElement;
    if (active && active.classList.contains('text-content')) active.blur();
  },

  /**
   * Entra in modalità editing per un elemento testo
   * (lo seleziona, aggiunge classe .editing, mette focus
   * sul contenteditable con cursore alla fine).
   */
  startEditingTextElement(id) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    this.selectTextElement(id);
    const el = canvas.querySelector(`.text-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
    if (!el) return;
    el.classList.add('editing');
    const content = el.querySelector('.text-content');
    if (!content) return;
    content.focus();
    try {
      const range = document.createRange();
      range.selectNodeContents(content);
      range.collapse(false);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch { /* selection può fallire se vuoto */ }
  },

  _openTextForEditing(id) {
    if (window.tools && window.tools.text) window.tools.text.openForEditing();
    this.startEditingTextElement(id);
  },

  /**
   * Builds the .text-el div with its contenteditable content
   * and attaches every handler.
   * @private
   */
  _createTextEl(data) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return null;

    const el = document.createElement('div');
    el.className = 'text-el';
    el.dataset.id = data.id;
    el.style.position = 'absolute';
    el.style.left = data.x + '%';
    el.style.top = data.y + '%';
    this._applyLayerZ(el, data);

    const content = document.createElement('div');
    content.className = 'text-content';
    content.contentEditable = 'true';
    content.spellcheck = false;
    content.dataset.placeholder = 'Scrivi qui...';
    content.textContent = data.testo || '';
    this._applyTextStyles(content, data);
    el.appendChild(content);

    const updateEmptyState = () => {
      const isEmpty = (content.textContent || '').trim() === '';
      content.classList.toggle('is-empty', isEmpty);
    };
    updateEmptyState();

    content.addEventListener('focus', () => {
      if (el.classList.contains('editing')) return;
      if (this._keyboardFocusIntent) this.startEditingTextElement(data.id);
      else content.blur();
    });

    let typingSnapshotTaken = false;

    content.addEventListener('input', () => {
      if (!typingSnapshotTaken) {
        this.saveSnapshot();
        typingSnapshotTaken = true;
      }
      data.testo = content.textContent;
      updateEmptyState();
      window.SelectionLayer.refresh();
    });

    content.addEventListener('blur', () => {
      typingSnapshotTaken = false;
      data.testo = content.textContent;
      el.classList.remove('editing');
      updateEmptyState();
    });

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.selectTextElement(data.id);
    });

    // doppio click o doppio tap → entra in editing
    DoubleTap.onDoubleTap(el, (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._openTextForEditing(data.id);
    });

    this._attachTextDrag(el, data);

    canvas.appendChild(el);
    return el;
  },

  /**
   * Applica font/size/color/bold/italic al contenteditable.
   * @private
   */
  _applyTextStyles(contentEl, data) {
    contentEl.style.fontFamily = `'${data.font}', 'Baloo 2', sans-serif`;
    contentEl.style.fontSize = data.size + 'px';
    contentEl.style.color = data.color;
    contentEl.style.fontWeight = data.bold ? '800' : '500';
    contentEl.style.fontStyle = data.italic ? 'italic' : 'normal';
  },

  /**
   * Drags the text element from its body. Updates x%,y% in data and in the
   * DOM, clamped to the canvas edges (same pattern as stickers).
   * @private
   */
  _attachTextDrag(el, data) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;

    let canvasWidth = 0, canvasHeight = 0;
    let elementWidthPct = 0, elementHeightPct = 0;
    let startX = 0, startY = 0;
    let snapshotTaken = false;

    PointerDrag.attach(el, {
      onStart: () => {
        if (el.classList.contains('editing')) return false;
        snapshotTaken = false;
        const rect = canvas.getBoundingClientRect();
        canvasWidth = rect.width;
        canvasHeight = rect.height;
        const elementRect = el.getBoundingClientRect();
        elementWidthPct = canvasWidth ? (elementRect.width / canvasWidth) * 100 : 0;
        elementHeightPct = canvasHeight ? (elementRect.height / canvasHeight) * 100 : 0;
        startX = data.x;
        startY = data.y;
        el.classList.add('dragging');
      },
      onMove: (event, { dx, dy }) => {
        if (!snapshotTaken) {
          this.saveSnapshot();
          snapshotTaken = true;
        }
        const dxPct = canvasWidth ? (dx / canvasWidth) * 100 : 0;
        const dyPct = canvasHeight ? (dy / canvasHeight) * 100 : 0;
        const maxX = Math.max(0, 100 - elementWidthPct);
        const maxY = Math.max(0, 100 - elementHeightPct);
        const newX = Math.max(0, Math.min(maxX, startX + dxPct));
        const newY = Math.max(0, Math.min(maxY, startY + dyPct));
        el.style.left = newX + '%';
        el.style.top = newY + '%';
        data.x = newX;
        data.y = newY;
        window.SelectionLayer.refresh();
      },
      onEnd: () => {
        el.classList.remove('dragging');
        if (snapshotTaken) this._updateLayerButtons();
      },
      onCancel: () => {
        data.x = startX;
        data.y = startY;
        el.style.left = startX + '%';
        el.style.top = startY + '%';
        el.classList.remove('dragging');
        if (snapshotTaken) this.discardLastSnapshot();
        window.SelectionLayer.refresh();
      },
    });
  },

  /**
   * Rimuove un elemento testo dal DOM e dallo stato.
   * @private
   */
  _removeTextElement(id) {
    this.saveSnapshot();
    const canvas = document.getElementById('card-canvas');
    if (canvas) {
      const el = canvas.querySelector(`.text-el[data-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
      if (el) el.remove();
    }
    if (Array.isArray(window.APP_STATE.textElements)) {
      window.APP_STATE.textElements =
        window.APP_STATE.textElements.filter(t => t.id !== id);
    }
    if (window.APP_STATE.selectedTextId === id) {
      this.clearSelection();
    }
  },

  /**
   * Click sul canvas:
   *  - target === canvas (cioè non un elemento figlio)
   *  - se text tool attivo → addTextElement alle coords %
   *  - altrimenti → deselectAllTextElements
   * @private
   */
  _attachCanvasClickHandler() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    if (canvas._textCanvasHandlerAttached) return;
    canvas._textCanvasHandlerAttached = true;

    canvas.addEventListener('click', (e) => {
      if (e.target !== canvas) return;
      const textTool = window.tools && window.tools.text;
      if (textTool && textTool.active && !textTool.editOnly) {
        const rect = canvas.getBoundingClientRect();
        const x = rect.width  ? ((e.clientX - rect.left) / rect.width)  * 100 : 50;
        const y = rect.height ? ((e.clientY - rect.top)  / rect.height) * 100 : 50;
        this.startEditingTextElement(this.addTextElement(x, y));
      } else {
        this.clearSelection();
        if (textTool && textTool.editOnly) textTool._setActive(false);
      }
    });
  },

  /* =====================================================
     WASHI TAPE — striscia SVG ruotata tra due punti
     ===================================================== */

  /**
   * Disegna una striscia SVG dentro #card-canvas dato un
   * oggetto tape = {id, x1,y1,x2,y2 (%), tipo (0..7)}.
   * Lo SVG è posizionato a (x1%, y1%), ruotato dell'angolo
   * corretto con transform-origin sul punto iniziale.
   * pointer-events solo sulla striscia stessa.
   */
  renderTape(tapeObj) {
    if (!tapeObj || !tapeObj.id) return null;
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return null;

    // rimuovi eventuale versione precedente di questo tape
    canvas.querySelectorAll(`.tape-el[data-tape-id="${window.SafeValues.escapeSelectorValue(tapeObj.id)}"]`)
      .forEach(el => el.remove());

    const sheetSize = window.SheetStage.layoutSize(canvas);
    const cw = sheetSize.width  || 1;
    const ch = sheetSize.height || 1;
    const x1px = (tapeObj.x1 / 100) * cw;
    const y1px = (tapeObj.y1 / 100) * ch;
    const x2px = (tapeObj.x2 / 100) * cw;
    const y2px = (tapeObj.y2 / 100) * ch;
    const dx = x2px - x1px;
    const dy = y2px - y1px;
    const length = Math.sqrt(dx * dx + dy * dy);
    const angle  = Math.atan2(dy, dx) * 180 / Math.PI;

    // wrapper ruotato con origine sul punto A
    const wrapper = document.createElement('div');
    wrapper.className = 'tape-el';
    wrapper.dataset.tapeId = tapeObj.id;
    wrapper.style.position = 'absolute';
    wrapper.style.left = tapeObj.x1 + '%';
    wrapper.style.top  = tapeObj.y1 + '%';
    wrapper.style.width  = '0';
    wrapper.style.height = '0';
    wrapper.style.transformOrigin = '0 0';
    wrapper.style.transform = `rotate(${angle}deg)`;
    wrapper.style.pointerEvents = 'none';
    this._applyLayerZ(wrapper, tapeObj);

    // svg posizionato in alto a sinistra del wrapper, traslato in alto di TAPE_THICKNESS_PX/2
    // così che la linea A-B passi al centro verticale della striscia
    const svgNS = 'http://www.w3.org/2000/svg';
    const patternId = `tape-pat-${++tapePatternSeed}`;
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width',  String(length));
    svg.setAttribute('height', String(TAPE_THICKNESS_PX));
    svg.setAttribute('viewBox', `0 0 ${length} ${TAPE_THICKNESS_PX}`);
    svg.style.position = 'absolute';
    svg.style.left = '0';
    svg.style.top  = (-TAPE_THICKNESS_PX / 2) + 'px';
    svg.style.overflow = 'visible';
    svg.style.pointerEvents = 'none';

    svg.innerHTML = `
      <defs>${this._buildTapePatternDef(patternId, tapeObj.tipo)}</defs>
      <rect class="tape-strip"
            x="0" y="0"
            width="${length}" height="${TAPE_THICKNESS_PX}"
            fill="url(#${patternId})" />
    `;

    // click sulla striscia → seleziona via il tool
    const strip = svg.querySelector('rect.tape-strip');
    if (strip) {
      strip.addEventListener('click', (e) => {
        e.stopPropagation();
        if (window.tools && window.tools.tape &&
            typeof window.tools.tape._selectTape === 'function') {
          window.tools.tape._selectTape(tapeObj.id, e.clientX, e.clientY);
        }
      });

      // drag della striscia (sposta i due endpoint mantenendo angolo e lunghezza)
      this._attachTapeDrag(wrapper, strip, tapeObj);
    }

    wrapper.appendChild(svg);
    canvas.appendChild(wrapper);
    return wrapper;
  },

  _attachTapeDrag(wrapper, strip, tapeObj) {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;

    let moved = false;
    let snapshotTaken = false;
    let canvasWidth = 0, canvasHeight = 0;
    let startX1 = 0, startY1 = 0, startX2 = 0, startY2 = 0;

    const applyTapePosition = () => {
      wrapper.style.left = tapeObj.x1 + '%';
      wrapper.style.top  = tapeObj.y1 + '%';
    };

    PointerDrag.attach(strip, {
      onStart: (event) => {
        event.stopPropagation();
        this._blurActiveTextContent();
        const rect = canvas.getBoundingClientRect();
        canvasWidth = rect.width;
        canvasHeight = rect.height;
        startX1 = tapeObj.x1;
        startY1 = tapeObj.y1;
        startX2 = tapeObj.x2;
        startY2 = tapeObj.y2;
        moved = false;
        snapshotTaken = false;
        wrapper.classList.add('dragging');
      },
      onMove: (event, { dx, dy }) => {
        if (!snapshotTaken) {
          this.saveSnapshot();
          snapshotTaken = true;
        }
        if (!moved && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) moved = true;
        const dxPct = canvasWidth ? (dx / canvasWidth) * 100 : 0;
        const dyPct = canvasHeight ? (dy / canvasHeight) * 100 : 0;

        const minX = -Math.min(startX1, startX2);
        const maxX =  100 - Math.max(startX1, startX2);
        const minY = -Math.min(startY1, startY2);
        const maxY =  100 - Math.max(startY1, startY2);
        const clampedDx = Math.max(minX, Math.min(maxX, dxPct));
        const clampedDy = Math.max(minY, Math.min(maxY, dyPct));

        tapeObj.x1 = startX1 + clampedDx;
        tapeObj.y1 = startY1 + clampedDy;
        tapeObj.x2 = startX2 + clampedDx;
        tapeObj.y2 = startY2 + clampedDy;
        applyTapePosition();
        window.SelectionLayer.refresh();
      },
      onEnd: () => {
        wrapper.classList.remove('dragging');
        if (!moved) return;
        this._updateLayerButtons();
        const swallowClick = (clickEvent) => {
          clickEvent.stopPropagation();
          clickEvent.preventDefault();
        };
        strip.addEventListener('click', swallowClick, { once: true, capture: true });
        setTimeout(() => strip.removeEventListener('click', swallowClick, true), 100);
      },
      onCancel: () => {
        tapeObj.x1 = startX1;
        tapeObj.y1 = startY1;
        tapeObj.x2 = startX2;
        tapeObj.y2 = startY2;
        applyTapePosition();
        wrapper.classList.remove('dragging');
        if (snapshotTaken) this.discardLastSnapshot();
        window.SelectionLayer.refresh();
      },
    });
  },

  /**
   * Ricrea tutti i tape nel DOM a partire dallo stato.
   */
  renderTapes() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.tape-el').forEach(el => el.remove());
    const list = Array.isArray(window.APP_STATE.tapes)
      ? window.APP_STATE.tapes
      : [];
    list.forEach(t => this.renderTape(t));
  },

  /**
   * Rimuove un tape dal DOM e dallo stato.
   */
  removeTape(id) {
    if (!id) return;
    this.saveSnapshot();
    const canvas = document.getElementById('card-canvas');
    if (canvas) {
      const el = canvas.querySelector(`.tape-el[data-tape-id="${window.SafeValues.escapeSelectorValue(id)}"]`);
      if (el) el.remove();
    }
    if (Array.isArray(window.APP_STATE.tapes)) {
      window.APP_STATE.tapes =
        window.APP_STATE.tapes.filter(t => t.id !== id);
      this._patchLayerArrays();
    }
    if (window.tools && window.tools.tape && window.tools.tape.selectedTapeId === id) {
      this.clearSelection();
    }
  },

  /**
   * Aggiorna il tipo di pattern di un tape esistente e
   * lo ridisegna.
   */
  updateTapeType(id, tipoIndex) {
    if (!id) return;
    const tape = (window.APP_STATE.tapes || []).find(t => t.id === id);
    if (!tape) return;
    this.saveSnapshot();
    tape.tipo = tipoIndex | 0;
    this.renderTape(tape);
  },

  /**
   * Restituisce il markup <pattern> per il tipo richiesto.
   * Usato sia dal tape sul canvas che dalle anteprime nel
   * pannello e nel popup.
   * @internal
   */
  _buildTapePatternDef(patternId, tipo) {
    switch (tipo | 0) {
      case 0: // Rosa tinta unita
        return `<pattern id="${patternId}" patternUnits="userSpaceOnUse" width="10" height="10">
          <rect width="10" height="10" fill="#FF6B9D"/>
        </pattern>`;
      case 1: // Giallo tinta unita
        return `<pattern id="${patternId}" patternUnits="userSpaceOnUse" width="10" height="10">
          <rect width="10" height="10" fill="#FFD93D"/>
        </pattern>`;
      case 2: // Menta tinta unita
        return `<pattern id="${patternId}" patternUnits="userSpaceOnUse" width="10" height="10">
          <rect width="10" height="10" fill="#5ECFB1"/>
        </pattern>`;
      case 3: // Pois bianchi su blu
        return `<pattern id="${patternId}" patternUnits="userSpaceOnUse" width="10" height="10">
          <rect width="10" height="10" fill="#6BAEFF"/>
          <circle cx="5" cy="5" r="3" fill="white"/>
        </pattern>`;
      case 4: // Righe diagonali giallo/arancio
        return `<pattern id="${patternId}" patternUnits="userSpaceOnUse" width="14" height="14" patternTransform="rotate(45)">
          <rect width="14" height="14" fill="#FFD93D"/>
          <rect x="0" y="0" width="7" height="14" fill="#FF9A3C"/>
        </pattern>`;
      case 5: // Cuoricini rossi su bianco (ogni 14px)
        return `<pattern id="${patternId}" patternUnits="userSpaceOnUse" width="14" height="14">
          <rect width="14" height="14" fill="#FFFFFF"/>
          <path d="M 7,11 C 1.5,7.5 1,4 4,3 C 5.5,2.5 6.5,3.5 7,4.5 C 7.5,3.5 8.5,2.5 10,3 C 13,4 12.5,7.5 7,11 Z" fill="#FF3B5C"/>
        </pattern>`;
      case 6: // Stelline viola su rosa (ogni 12px)
        return `<pattern id="${patternId}" patternUnits="userSpaceOnUse" width="12" height="12">
          <rect width="12" height="12" fill="#FFB8D4"/>
          <path d="M 6,1.5 L 7.2,4.6 L 10.6,4.8 L 7.9,6.9 L 8.7,10.1 L 6,8.3 L 3.3,10.1 L 4.1,6.9 L 1.4,4.8 L 4.8,4.6 Z" fill="#9B59B6"/>
        </pattern>`;
      case 7: // Fiori su verde menta (ogni 16px)
        return `<pattern id="${patternId}" patternUnits="userSpaceOnUse" width="16" height="16">
          <rect width="16" height="16" fill="#A8E6D1"/>
          <circle cx="8" cy="3.5"  r="2"   fill="#FFFFFF"/>
          <circle cx="8" cy="12.5" r="2"   fill="#FFFFFF"/>
          <circle cx="3.5" cy="8"  r="2"   fill="#FFFFFF"/>
          <circle cx="12.5" cy="8" r="2"   fill="#FFFFFF"/>
          <circle cx="8" cy="8"    r="2.2" fill="#FFD93D"/>
        </pattern>`;
      default:
        return `<pattern id="${patternId}" patternUnits="userSpaceOnUse" width="10" height="10">
          <rect width="10" height="10" fill="#FF6B9D"/>
        </pattern>`;
    }
  },

  /* =====================================================
     COLORE — secchiello (zone SVG) + pennello (canvas 2D)
     ===================================================== */

  /**
   * Colora una zona SVG con id `elementId`. Salva la scelta
   * in APP_STATE.coloredZones così da poter ridisegnare dopo
   * un reset del canvas.
   */
  colorZone(elementId, color, silent) {
    if (!elementId || !color || !window.SafeValues.isSafeShapeColor(color)) return;
    const shape = this.getShape(elementId);
    if (shape && color === 'none' && shape.stroke === 'none') return;
    if (!silent && window.APP_STATE.coloredZones && window.APP_STATE.coloredZones[elementId] === color) return;
    if (!silent) this.saveSnapshot();
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    const el = canvas.querySelector(`[id="${window.SafeValues.escapeSelectorValue(elementId)}"]`);
    if (el) {
      el.setAttribute('fill', color);
      const filledEl = el.closest('.badge-el, .lettering-el');
      if (filledEl) this._applyFillTextContrast(filledEl, color);
    }
    if (!window.APP_STATE.coloredZones || typeof window.APP_STATE.coloredZones !== 'object') {
      window.APP_STATE.coloredZones = {};
    }
    window.APP_STATE.coloredZones[elementId] = color;
    if (shape && !silent) this._syncShapePanel();
  },

  /**
   * Riapplica tutte le colorazioni salvate in coloredZones
   * alle zone presenti nel canvas. Le voci che non trovano
   * elemento corrispondente rimangono in stato (potranno
   * essere applicate se il template viene cambiato).
   */
  applyColoredZones() {
    const zones = window.APP_STATE.coloredZones || {};
    Object.keys(zones).forEach(id => {
      this.colorZone(id, zones[id], true);
    });
  },

  /**
   * Crea (o ricrea) un <canvas id="brush-canvas"> sopra il
   * #card-canvas. Stesse dimensioni del card-canvas, gestite
   * via ResizeObserver. Di default pointer-events:none — viene
   * abilitato solo quando il tab pennello è attivo.
   */
  initBrushCanvas() {
    const cardCanvas = document.getElementById('card-canvas');
    if (!cardCanvas) return;

    // rimuovi eventuali brush canvas già presenti (idempotenza)
    cardCanvas.querySelectorAll('#brush-canvas').forEach(el => el.remove());

    const brushCanvas = document.createElement('canvas');
    brushCanvas.id = 'brush-canvas';
    cardCanvas.appendChild(brushCanvas);
    this._applyBrushZ();

    // adatta subito le dimensioni se il canvas è già stato layoutato
    const setSize = () => {
      const size = window.SheetStage.layoutSize(cardCanvas);
      if (size.width <= 0 || size.height <= 0) return false;
      // evita reset inutili se la dimensione non è cambiata
      if (brushCanvas.width !== size.width ||
          brushCanvas.height !== size.height) {
        brushCanvas.width  = size.width;
        brushCanvas.height = size.height;
        this.redrawBrush();
      }
      return true;
    };
    setSize();

    // ResizeObserver per seguire il card-canvas
    if (this._brushResizeObserver) {
      try { this._brushResizeObserver.disconnect(); } catch {}
    }
    if (typeof ResizeObserver !== 'undefined') {
      this._brushResizeObserver = new ResizeObserver(() => setSize());
      this._brushResizeObserver.observe(cardCanvas);
    }
  },

  /**
   * Pulisce il brush-canvas e ridisegna tutti i tratti in
   * APP_STATE.brushStrokes. I tratti possono essere line-strokes
   * ({color, size, points[]}) oppure flood fill ({type:'fill', x, y, color}).
   * Async perché il replay dei fill richiede il rendering offscreen dell'SVG.
   */
  async redrawBrush() {
    const brushCanvas = document.getElementById('brush-canvas');
    if (!brushCanvas) return;
    const ctx = brushCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, brushCanvas.width, brushCanvas.height);

    const strokes = Array.isArray(window.APP_STATE.brushStrokes)
      ? window.APP_STATE.brushStrokes
      : [];
    for (const stroke of strokes) {
      if (stroke && stroke.type === 'fill') {
        await this._replayFillStroke(brushCanvas, stroke);
      } else {
        this._drawBrushStroke(ctx, stroke);
      }
    }
  },

  /**
   * Riesegue un fill stroke sul brush canvas. Usa il flood fill di
   * window.tools.color con il reference canvas pre-renderizzato.
   * @private
   */
  async _replayFillStroke(brushCanvas, stroke) {
    if (!window.tools || !window.tools.color) return;
    const color = window.tools.color;
    if (typeof color._ensureReferenceCanvas !== 'function') return;
    const ref = await color._ensureReferenceCanvas();
    if (!ref) return;
    const w = brushCanvas.width, h = brushCanvas.height;
    const px = Math.floor((stroke.x || 0) * w);
    const py = Math.floor((stroke.y || 0) * h);
    color._doFloodFill(brushCanvas, ref, px, py, stroke.color || '#FF6B9D');
  },

  /**
   * Disegna un singolo tratto sul context 2D.
   * @private
   */
  _drawBrushStroke(ctx, stroke) {
    if (!stroke || stroke.type === 'fill') return; // i fill stroke sono gestiti in _replayFillStroke
    if (!Array.isArray(stroke.points) || stroke.points.length === 0) return;
    const cw = ctx.canvas.width;
    const ch = ctx.canvas.height;

    ctx.lineCap  = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke.color || '#FF6B9D';
    ctx.lineWidth   = stroke.size  || 10;

    if (stroke.points.length === 1) {
      // tap singolo: disegna un pallino del colore del tratto
      const p = stroke.points[0];
      ctx.fillStyle = stroke.color || '#FF6B9D';
      ctx.beginPath();
      ctx.arc(p.x * cw, p.y * ch, (stroke.size || 10) / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.beginPath();
    stroke.points.forEach((p, i) => {
      const x = p.x * cw;
      const y = p.y * ch;
      if (i === 0) ctx.moveTo(x, y);
      else         ctx.lineTo(x, y);
    });
    ctx.stroke();
  },

  /* =====================================================
     UNDO — snapshot dello stato + ripristino
     ===================================================== */

  /**
   * Patcha il push() di un array per chiamare saveSnapshot()
   * prima di ogni mutazione. Usato per tapes e brushStrokes
   * che vengono modificati direttamente da tools.js.
   * @param {Array} arr array to patch
   * @param {function(object): void} [onPush] runs on each pushed item after the snapshot, before the push
   * @private
   */
  _patchArrayPush(arr, onPush) {
    if (!Array.isArray(arr) || arr._undoPatched) return;
    Object.defineProperty(arr, '_undoPatched', {
      value: true, writable: true, configurable: true, enumerable: false
    });
    const origPush = Array.prototype.push;
    const self = this;
    Object.defineProperty(arr, 'push', {
      value: function (...items) {
        self.saveSnapshot();
        if (onPush) items.forEach(onPush);
        return origPush.apply(this, items);
      },
      writable: true,
      configurable: true,
      enumerable: false
    });
  },

  _patchLayerArrays() {
    const state = window.APP_STATE;
    this._patchArrayPush(state.tapes, tape => {
      if (typeof tape.z !== 'number') tape.z = window.LayerOrder.nextZ(window.APP_STATE);
    });
    this._patchArrayPush(state.brushStrokes, () => this._raiseBrushLayer());
  },

  /**
   * Salva uno snapshot profondo di APP_STATE (senza undoStack/redoStack).
   * Mantiene al massimo 30 snapshot. Azzera anche redoStack perché una
   * nuova azione invalida la "timeline futura" del redo.
   * Rispetta il flag interno _suppressSnapshot usato durante
   * undo/redo/renderAll/clearAll.
   */
  saveSnapshot() {
    this._latestSnapshot = null;
    if (this._suppressSnapshot) return;
    const state = window.APP_STATE;
    if (!state) return;
    if (!Array.isArray(state.undoStack)) state.undoStack = [];
    if (!Array.isArray(state.redoStack)) state.redoStack = [];

    // separa gli stack dallo snapshot (non vogliamo serializzarli)
    const undo = state.undoStack;
    const redo = state.redoStack;
    state.undoStack = undefined;
    state.redoStack = undefined;
    let snap = null;
    try {
      snap = JSON.parse(JSON.stringify(state));
    } catch {
      snap = null;
    }
    state.undoStack = undo;
    state.redoStack = redo;
    if (!snap) return;

    this._latestSnapshot = {
      undoStack: [...undo],
      redoStack: redo,
      historyTruncated: this._historyTruncated,
    };
    state.undoStack.push(snap);
    if (state.undoStack.length > 30) {
      state.undoStack.shift();
      this._historyTruncated = true;
    }
    // nuova azione → invalida la timeline futura
    state.redoStack = [];
    this._updateUndoRedoBadges();
  },

  /**
   * Takes back the latest saveSnapshot(): undo and redo return to the steps they had before it.
   * Does nothing when that snapshot was already taken back.
   */
  discardLastSnapshot() {
    const state = window.APP_STATE;
    const latest = this._latestSnapshot;
    this._latestSnapshot = null;
    if (!latest) return;
    state.undoStack = latest.undoStack;
    state.redoStack = latest.redoStack;
    this._historyTruncated = latest.historyTruncated;
    this._updateUndoRedoBadges();
  },

  _cancelGestureWithSnapshot() {
    const state = window.APP_STATE;
    const { undoStack } = state;
    PointerDrag.cancelActive();
    return state.undoStack !== undoStack;
  },

  /**
   * Pop dell'ultimo snapshot da undoStack, spinge lo stato corrente
   * in redoStack e ripristina i campi su APP_STATE.
   * A drag that already changed an element is only cancelled.
   */
  undo() {
    const state = window.APP_STATE;
    if (!state) return;
    if (this._cancelGestureWithSnapshot()) return;
    if (!Array.isArray(state.undoStack) || state.undoStack.length === 0) return;
    if (!Array.isArray(state.redoStack)) state.redoStack = [];

    this._styleSnapshotTextId = null;
    // cattura lo stato corrente come futuro snap di redo
    const currentSnap = this._snapshotForHistory(state);

    const snap = state.undoStack.pop();

    this._suppressSnapshot = true;
    try {
      Object.keys(snap).forEach(k => {
        if (k === 'undoStack' || k === 'redoStack') return;
        state[k] = snap[k];
      });
      // spingi lo stato pre-undo nel redoStack
      if (currentSnap) {
        if (!Array.isArray(state.redoStack)) state.redoStack = [];
        state.redoStack.push(currentSnap);
        if (state.redoStack.length > 30) state.redoStack.shift();
      }
      // re-patcha gli array ricostruiti dal JSON
      this._patchLayerArrays();
      this.renderAll();
    } finally {
      this._suppressSnapshot = false;
    }
    this._updateUndoRedoBadges();
  },

  /**
   * Pop dell'ultimo snapshot da redoStack, spinge lo stato corrente
   * in undoStack e ripristina i campi su APP_STATE. È l'inverso di undo().
   * A drag that already changed an element is only cancelled.
   */
  redo() {
    const state = window.APP_STATE;
    if (!state) return;
    if (this._cancelGestureWithSnapshot()) return;
    if (!Array.isArray(state.redoStack) || state.redoStack.length === 0) return;
    if (!Array.isArray(state.undoStack)) state.undoStack = [];

    this._styleSnapshotTextId = null;
    // cattura lo stato corrente per poter tornare indietro
    const currentSnap = this._snapshotForHistory(state);

    const snap = state.redoStack.pop();

    this._suppressSnapshot = true;
    try {
      Object.keys(snap).forEach(k => {
        if (k === 'undoStack' || k === 'redoStack') return;
        state[k] = snap[k];
      });
      if (currentSnap) {
        if (!Array.isArray(state.undoStack)) state.undoStack = [];
        state.undoStack.push(currentSnap);
        if (state.undoStack.length > 30) state.undoStack.shift();
      }
      this._patchLayerArrays();
      this.renderAll();
    } finally {
      this._suppressSnapshot = false;
    }
    this._updateUndoRedoBadges();
  },

  /**
   * Helper interno: serializza APP_STATE per metterlo in cronologia
   * (undoStack o redoStack), escludendo gli stack stessi.
   * @private
   */
  _snapshotForHistory(state) {
    const undo = state.undoStack;
    const redo = state.redoStack;
    state.undoStack = undefined;
    state.redoStack = undefined;
    let snap = null;
    try {
      snap = JSON.parse(JSON.stringify(state));
    } catch {
      snap = null;
    }
    state.undoStack = undo;
    state.redoStack = redo;
    return snap;
  },

  /**
   * Ridisegna tutto a partire da APP_STATE: testi del wizard,
   * sticker, testi liberi, tape, zone colorate, tratti pennello.
   */
  renderAll() {
    this._closeZonePanel();
    this._suppressSnapshot = true;
    try {
      const canvas = document.getElementById('card-canvas');
      if (!canvas) return;

      // garantisce la presenza dell'SVG template (può essere stato
      // rimosso solo in casi estremi: lo reinstalla se manca)
      if (!canvas.querySelector('svg.template-svg')) {
        this._installTemplateBackground();
      }

      // tiene allineato lo sfondo CSS del canvas a state.template.background
      // (così l'undo/redo del tool Sfondo ripristina il bg sotto agli SVG
      // trasparenti e in modalità free creation)
      const tpl = window.APP_STATE && window.APP_STATE.template;
      if (tpl) canvas.style.background = window.SafeValues.sanitizeBackground(tpl.background, '');

      // renderTexts rimuove solo .canvas-text, preserva tutto il resto
      this.renderTexts();
      this.renderStickers();
      this.renderTextElements();
      this.renderTapes();
      this.renderPhotos();
      this.renderKitPieces();
      this.renderBadges();
      this.renderLetterings();
      this.renderShapes();

      // ripristina i fill originali delle .colorable PRIMA di
      // applicare i colori salvati nello stato (così l'undo torna pulito)
      this._resetColorableFills();
      this.applyColoredZones();

      // se per qualche motivo il brush-canvas non c'è più, ricrealo
      if (!canvas.querySelector('#brush-canvas')) {
        this.initBrushCanvas();
      }
      this.redrawBrush();
      this._applyLayerOrder();
      this._restoreSelectionLayer();
      window.tools.color._syncPanelSelection();
      const backgroundTool = window.tools.background;
      if (backgroundTool.panelEl && !backgroundTool.panelEl.hidden) {
        backgroundTool._readStateFromTemplate();
        backgroundTool._syncPanel();
      }
    } finally {
      this._suppressSnapshot = false;
    }
  },

  /**
   * Memorizza i fill SVG originali di tutti gli elementi .colorable
   * in un attributo data-orig-fill. Chiamato subito dopo
   * l'iniezione del template SVG, prima che l'utente possa
   * cambiarne i colori. Idempotente: salta gli elementi già marcati.
   * @private
   */
  _captureOriginalFills() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.colorable').forEach(el => {
      if (el.hasAttribute('data-orig-fill')) return;
      const f = el.getAttribute('fill');
      if (f != null) el.setAttribute('data-orig-fill', f);
    });
  },

  /**
   * Riporta tutti gli .colorable al fill originale memorizzato in
   * data-orig-fill. Usato prima di applyColoredZones() per evitare
   * colori sporchi dopo un undo o un clearAll.
   * @private
   */
  _resetColorableFills() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    canvas.querySelectorAll('.colorable').forEach(el => {
      const orig = el.getAttribute('data-orig-fill');
      if (orig != null) el.setAttribute('fill', orig);
    });
  },

  /* =====================================================
     CANCELLA TUTTO — svuota tutte le decorazioni
     ===================================================== */

  /**
   * Shows the confirm dialog. On confirm it removes only what the child added:
   * stickers, texts (free texts and texts typed in the template zones, whose
   * empty-zone placeholders come back), tapes, brush strokes, coloured zones,
   * kit pieces added from the tool, and the badges, photos, frames, shapes and
   * letterings the child added. Kit recipe pieces, the recipe badge and everything
   * seeded by a user template stay; the recipe photo frame stays but is emptied.
   * Saves an undo snapshot before clearing.
   */
  clearAll() {
    this._showConfirmDialog(
      'Vuoi cancellare tutte le decorazioni?',
      'Sì, cancella',
      'No, torna indietro',
      () => this._doClearAll()
    );
  },

  /** @private */
  _doClearAll() {
    this.saveSnapshot();
    const state = window.APP_STATE;
    const templateSnapshot = this._userTemplateSnapshot();
    state.stickers = this._keepTemplateItems('stickers', () => false);
    state.textElements = this._keepTemplateItems('textElements', () => false);
    state.filledZoneFields = templateSnapshot && Array.isArray(templateSnapshot.filledZoneFields)
      ? [...templateSnapshot.filledZoneFields]
      : [];
    state.tapes = this._keepTemplateItems('tapes', () => false);
    state.kitPieces = this._keepTemplateItems('kitPieces', piece => piece.childAdded !== true);
    state.badges = this._keepTemplateItems('badges', badge => badge.childAdded !== true);
    state.photos = this._keepTemplateItems('photos', photo => photo.fromRecipe === true)
      .map(photo => (photo.fromRecipe ? { ...photo, src: null } : photo));
    state.shapes = this._keepTemplateItems('shapes', () => false);
    state.letterings = this._keepTemplateItems('letterings', () => false);
    state.brushStrokes = [];
    state.coloredZones = JSON.parse(JSON.stringify((templateSnapshot && templateSnapshot.coloredZones) || {}));
    state.selectedTextId = null;
    state.selectedKitPieceId = null;
    state.selectedBadgeId = null;
    state.selectedPhotoId = null;
    state.selectedShapeId = null;
    state.selectedLetteringId = null;
    state.selectedStickerId = null;
    state.tapeInProgress = null;
    window.LayerOrder.resetBrushLayer(state);
    // i nuovi array sono "puliti": ri-patcha il push
    this._patchLayerArrays();
    this.renderAll();
  },

  _userTemplateSnapshot() {
    const template = window.APP_STATE.template;
    const snapshot = template && template.isUserTemplate ? template.snapshot : null;
    return snapshot && typeof snapshot === 'object' ? snapshot : null;
  },

  _keepTemplateItems(collectionKey, isSeeded) {
    const snapshot = this._userTemplateSnapshot();
    const snapshotItems = snapshot && Array.isArray(snapshot[collectionKey]) ? snapshot[collectionKey] : [];
    const snapshotIds = new Set(snapshotItems.filter(item => item && item.id).map(item => item.id));
    const items = window.APP_STATE[collectionKey];
    return (Array.isArray(items) ? items : []).filter(item => isSeeded(item) || snapshotIds.has(item.id));
  },

  /**
   * Costruisce e mostra un dialog di conferma centrato con
   * overlay scuro. Pulisce sé stesso alla chiusura.
   * @private
   */
  _showConfirmDialog(message, yesLabel, noLabel, onYes) {
    this._showChoiceDialog(message, [
      { label: noLabel, className: 'confirm-btn-no' },
      { label: yesLabel, className: 'confirm-btn-yes', onSelect: onYes },
    ]);
  },

  /**
   * Shows a centered dialog with any number of buttons, in the order given.
   * @param {string} message
   * @param {Array<{label: string, className: string, onSelect?: () => void}>} choices
   * @param {() => void} [onDismiss] called when the overlay is clicked or Escape is pressed
   */
  _showChoiceDialog(message, choices, onDismiss) {
    document.querySelectorAll('#confirm-dialog, #confirm-overlay').forEach(el => el.remove());
    const opener = document.activeElement;

    const overlay = document.createElement('div');
    overlay.id = 'confirm-overlay';

    const dialog = document.createElement('div');
    dialog.id = 'confirm-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');

    const messageEl = document.createElement('div');
    messageEl.className = 'confirm-message';
    messageEl.id = 'confirm-message';
    messageEl.textContent = message;
    dialog.setAttribute('aria-labelledby', messageEl.id);
    dialog.appendChild(messageEl);

    const actions = document.createElement('div');
    actions.className = 'confirm-actions';
    dialog.appendChild(actions);

    const close = () => {
      overlay.remove();
      dialog.remove();
      if (this._dismissOpenChoiceDialog === dismiss) this._dismissOpenChoiceDialog = null;
      if (opener && opener !== document.body && opener.isConnected) opener.focus();
    };

    const dismiss = () => {
      close();
      if (typeof onDismiss === 'function') onDismiss();
    };
    this._dismissOpenChoiceDialog = dismiss;

    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        dismiss();
        return;
      }
      if (event.key !== 'Tab') return;
      const buttons = dialog.querySelectorAll('.confirm-btn');
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      const leavingEdge = event.shiftKey ? document.activeElement === first : document.activeElement === last;
      if (leavingEdge) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    });

    choices.forEach(({ label, className, onSelect }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `confirm-btn ${className}`;
      button.textContent = label;
      button.addEventListener('click', () => {
        close();
        if (typeof onSelect === 'function') onSelect();
      });
      actions.appendChild(button);
    });

    overlay.addEventListener('click', dismiss);

    document.body.appendChild(overlay);
    document.body.appendChild(dialog);
    const firstButton = actions.querySelector('.confirm-btn');
    if (firstButton) firstButton.focus();
  },

  /**
   * Leaves the editor and returns to the screen it was opened from:
   * wizard step 3, the free-size screen or the colora gallery.
   */
  exitEditor() {
    const bodyClasses = document.body.classList;
    if (bodyClasses.contains('mode-editor-free')) {
      this._showScreenFree();
    } else if (bodyClasses.contains('mode-editor-colora')) {
      this._showColora();
    } else if (bodyClasses.contains('mode-editor-wizard')) {
      this._showWizard();
      window.wizard.goToStep(3);
    } else {
      this._showMenu();
    }
  },

  _afterDraftSave: null,
  _historyTruncated: false,
  _latestSnapshot: null,
  _styleSnapshotTextId: null,

  /**
   * Handles the browser back button inside the editor: closes the topmost
   * open layer (zone panel, save modals, tool sheet, colour bar) or asks to leave.
   */
  _handleEditorBack() {
    const zoneTextPanel = document.getElementById('zone-text-panel');
    if (zoneTextPanel && !zoneTextPanel.hidden) {
      this._closeZonePanel();
      return;
    }
    const saveDraftModal = document.getElementById('modal-save-draft');
    if (saveDraftModal && !saveDraftModal.hidden) {
      this._afterDraftSave = null;
      this._hideSaveDraftModal();
      return;
    }
    const saveTemplateModal = document.getElementById('modal-save-template');
    if (saveTemplateModal && !saveTemplateModal.hidden) {
      this._hideSaveTemplateModal();
      return;
    }
    const openSheetCloseButton = document.querySelector('[data-sheet-decorated]:not([hidden]) > .sheet-close');
    if (openSheetCloseButton) {
      openSheetCloseButton.click();
      return;
    }
    const colorTool = window.tools && window.tools.color;
    if (colorTool && colorTool.collapsed) {
      colorTool._setActive(false);
      return;
    }
    const undoStack = window.APP_STATE && window.APP_STATE.undoStack;
    if ((!Array.isArray(undoStack) || undoStack.length === 0) && !this._historyTruncated) {
      this.exitEditor();
      return;
    }
    this._showChoiceDialog(
      'Vuoi uscire? Il lavoro non salvato andrà perso',
      [
        { label: 'Resta', className: 'confirm-btn-no' },
        {
          label: 'Salva bozza ed esci',
          className: 'confirm-btn-save',
          onSelect: () => {
            if (window.APP_STATE.festaId) {
              if (this.saveFestaPiece()) this.exitEditor();
              return;
            }
            this._afterDraftSave = () => this.exitEditor();
            this._showSaveDraftModal();
          },
        },
        { label: 'Esci senza salvare', className: 'confirm-btn-yes', onSelect: () => this.exitEditor() },
      ]
    );
  },

  /* =====================================================
     STAMPA — prepara DOM, chiama window.print, ripristina
     ===================================================== */

  /**
   * Inietta una regola @page dinamica corrispondente al tipo
   * (biglietto/striscione/certificato/segnalibro). Sostituisce
   * eventuali regole iniettate in precedenza.
   * @private
   */
  _injectPrintPageStyle({ pageOrientation }) {
    const size = `A4 ${pageOrientation}`;
    let styleEl = document.getElementById('print-page-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'print-page-style';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `@page { size: ${size}; margin: 0; }`;
  },

  /**
   * A4 print layout of the current piece, computed from APP_STATE.
   * @param {string} cardType
   * @returns {{pageOrientation: string, widthMm: number, heightMm: number, cropMarks: boolean, scale: number}}
   * @private
   */
  _currentPrintLayout(cardType) {
    const state = window.APP_STATE || {};
    const orientation = (state.template && state.template.orientation) || 'portrait';
    return window.SheetStage.printLayout(cardType, { orientation, freeSize: state.freeSize });
  },

  /**
   * Sets the print scale on the sheet and replaces the crop marks frame.
   * Runs when the editor opens so printing never depends on timing.
   * @param {{widthMm: number, heightMm: number, cropMarks: boolean, scale: number}} layout
   * @private
   */
  _applyPrintLayout(layout) {
    const canvas = document.getElementById('card-canvas');
    if (canvas) canvas.style.setProperty('--print-scale', String(layout.scale));
    const wrapper = document.getElementById('canvas-wrapper');
    if (!wrapper) return;
    this._removePrintCropMarks();
    if (!layout.cropMarks) return;
    const frame = document.createElement('div');
    frame.id = 'print-crop-marks';
    frame.style.width = `${layout.widthMm}mm`;
    frame.style.height = `${layout.heightMm}mm`;
    ['tl', 'tr', 'bl', 'br'].forEach(corner => {
      const cornerEl = document.createElement('div');
      cornerEl.className = `print-crop-corner print-crop-${corner}`;
      frame.appendChild(cornerEl);
    });
    wrapper.appendChild(frame);
  },

  /** @private */
  _removePrintCropMarks() {
    document.querySelectorAll('#print-crop-marks').forEach(frame => frame.remove());
  },

  /**
   * Avvia la procedura di stampa: prepara DOM, chiama
   * window.print(), poi ripristina lo stato originale.
   */
  print() {
    this._prePrint();
    window.print();
    // fallback se onafterprint non scatta (es. alcuni browser)
    setTimeout(() => this._postPrint(), 800);
  },

  /** @private */
  _prePrint() {
    if (this._printing) return;
    this._printing = true;

    document.body.classList.add('printing');
    this._restoreStage = window.SheetStage.neutralize();

    // memorizza ed elimina .selected da text-el e tape-el
    this._printSelectedTexts = Array.from(
      document.querySelectorAll('.text-el.selected')
    );
    this._printSelectedTapes = Array.from(
      document.querySelectorAll('.tape-el.selected')
    );
    this._printEditingTexts = Array.from(
      document.querySelectorAll('.text-el.editing')
    );
    this._printSelectedTexts.forEach(el => el.classList.remove('selected'));
    this._printSelectedTapes.forEach(el => el.classList.remove('selected'));
    this._printEditingTexts.forEach(el => el.classList.remove('editing'));

    // chiudi i pannelli aperti (toggle delle tool-btn attive)
    if (window.tools.color.active) window.tools.color._setActive(false);
    this._printToggledTools = [];
    document.querySelectorAll('#toolbar .tool-btn.active').forEach(btn => {
      this._printToggledTools.push(btn);
      btn.click();
    });
  },

  /** @private */
  _postPrint() {
    if (!this._printing) return;
    this._printing = false;

    document.body.classList.remove('printing');
    if (this._restoreStage) {
      this._restoreStage();
      this._restoreStage = null;
    }

    (this._printSelectedTexts || []).forEach(el => el.classList.add('selected'));
    (this._printSelectedTapes || []).forEach(el => el.classList.add('selected'));
    (this._printEditingTexts  || []).forEach(el => el.classList.add('editing'));
    this._printSelectedTexts = null;
    this._printSelectedTapes = null;
    this._printEditingTexts  = null;
    this._printToggledTools  = null;
  },

  /* =====================================================
     BOTTONI TOOLBAR (undo, cancella, stampa) e shortcut
     ===================================================== */

  /**
   * Builds the editor action buttons (undo, redo, clear, print, save draft, save template, export)
   * and appends them to the toolbar. Idempotent: removes previous instances first.
   * @private
   */
  _setupActionButtons() {
    const toolbar = document.getElementById('toolbar');
    if (!toolbar) return;

    // rimuovi eventuali bottoni d'azione già presenti
    document.querySelectorAll('.action-btn-wrap').forEach(el => el.remove());

    // UNDO con badge contatore
    const undoWrap = document.createElement('div');
    undoWrap.className = 'action-btn-wrap';
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'action-btn action-btn-undo ui-sticker ui-sticker-icon-only';
    undoBtn.title = 'Annulla ultima azione (Ctrl+Z)';
    undoBtn.setAttribute('aria-label', 'Annulla');
    undoBtn.innerHTML =
      window.UiIcons.svg('arrow-counter-clockwise') +
      '<span class="tool-btn-label">Annulla</span>';
    undoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.undo();
    });
    const badge = document.createElement('span');
    badge.className = 'undo-badge';
    badge.textContent = '0';
    undoWrap.appendChild(undoBtn);
    undoWrap.appendChild(badge);
    toolbar.appendChild(undoWrap);
    this._undoBadgeEl = badge;
    this._undoBtnEl = undoBtn;

    // RIPRISTINA (redo) con badge contatore
    const redoWrap = document.createElement('div');
    redoWrap.className = 'action-btn-wrap';
    const redoBtn = document.createElement('button');
    redoBtn.type = 'button';
    redoBtn.className = 'action-btn action-btn-redo ui-sticker ui-sticker-icon-only';
    redoBtn.title = 'Ripeti (Ctrl+Y o Ctrl+Shift+Z)';
    redoBtn.setAttribute('aria-label', 'Ripeti');
    redoBtn.innerHTML =
      window.UiIcons.svg('arrow-clockwise') +
      '<span class="tool-btn-label">Ripeti</span>';
    redoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.redo();
    });
    const redoBadge = document.createElement('span');
    redoBadge.className = 'undo-badge redo-badge';
    redoBadge.textContent = '0';
    redoWrap.appendChild(redoBtn);
    redoWrap.appendChild(redoBadge);
    toolbar.appendChild(redoWrap);
    this._redoBadgeEl = redoBadge;
    this._redoBtnEl = redoBtn;

    // CANCELLA TUTTO
    const clearWrap = document.createElement('div');
    clearWrap.className = 'action-btn-wrap';
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'action-btn action-btn-clear ui-sticker';
    clearBtn.title = 'Cancella tutte le decorazioni';
    clearBtn.innerHTML =
      window.UiIcons.svg('trash') +
      '<span class="tool-btn-label">Cancella tutto</span>';
    clearBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.clearAll();
    });
    clearWrap.appendChild(clearBtn);
    toolbar.appendChild(clearWrap);

    // STAMPA
    const printWrap = document.createElement('div');
    printWrap.className = 'action-btn-wrap';
    const printBtn = document.createElement('button');
    printBtn.type = 'button';
    printBtn.className = 'action-btn action-btn-print ui-sticker';
    printBtn.title = 'Stampa';
    printBtn.innerHTML =
      window.UiIcons.svg('printer') +
      '<span class="tool-btn-label">Stampa</span>';
    printBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.print();
    });
    printWrap.appendChild(printBtn);
    toolbar.appendChild(printWrap);

    // ESPORTA PNG
    const exportWrap = document.createElement('div');
    exportWrap.className = 'action-btn-wrap';
    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'action-btn action-btn-export ui-sticker';
    exportBtn.title = 'Esporta come immagine PNG';
    exportBtn.innerHTML =
      window.UiIcons.svg('image') +
      '<span class="tool-btn-label">Immagine</span>';
    exportBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.exportPNG();
    });
    exportWrap.appendChild(exportBtn);
    toolbar.appendChild(exportWrap);

    // SALVA BOZZA
    const saveDraftWrap = document.createElement('div');
    saveDraftWrap.className = 'action-btn-wrap';
    const saveDraftBtn = document.createElement('button');
    saveDraftBtn.type = 'button';
    saveDraftBtn.className = 'action-btn action-btn-save-draft ui-sticker';
    saveDraftBtn.title = 'Salva (per riprenderla più tardi)';
    saveDraftBtn.innerHTML =
      window.UiIcons.svg('floppy-disk') +
      '<span class="tool-btn-label">Salva</span>';
    saveDraftBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (window.APP_STATE.festaId) this.saveFestaPiece();
      else this._showSaveDraftModal();
    });
    saveDraftWrap.appendChild(saveDraftBtn);
    toolbar.appendChild(saveDraftWrap);

    const coordinateWrap = document.createElement('div');
    coordinateWrap.className = 'action-btn-wrap';
    coordinateWrap.hidden = !(window.APP_STATE && window.APP_STATE.festaId);
    const coordinateBtn = document.createElement('button');
    coordinateBtn.type = 'button';
    coordinateBtn.className = 'action-btn action-btn-coordinate ui-sticker';
    coordinateBtn.title = 'Fai il coordinato';
    coordinateBtn.innerHTML =
      window.UiIcons.svg('sparkle') +
      '<span class="tool-btn-label">Fai il coordinato</span>';
    coordinateBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.coordinate();
    });
    coordinateWrap.appendChild(coordinateBtn);
    toolbar.appendChild(coordinateWrap);

    // SALVA COME TEMPLATE — nascosto in modalità Colora: i template utente
    // sono mostrati nello Step 2 del wizard, che è saltato per il tipo 'colora',
    // quindi un template di tipo colora non sarebbe mai selezionabile.
    const state = window.APP_STATE;
    const saveTplWrap = document.createElement('div');
    saveTplWrap.className = 'action-btn-wrap';
    saveTplWrap.hidden = Boolean(state && state.tipo === 'colora');
    const saveTplBtn = document.createElement('button');
    saveTplBtn.type = 'button';
    saveTplBtn.className = 'action-btn action-btn-save-tpl ui-sticker';
    saveTplBtn.title = 'Salva come modello';
    saveTplBtn.innerHTML =
      window.UiIcons.svg('star') +
      '<span class="tool-btn-label">Modello</span>';
    saveTplBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this._showSaveTemplateModal();
    });
    saveTplWrap.appendChild(saveTplBtn);
    toolbar.appendChild(saveTplWrap);

    this._updateUndoBadge();
    if (window.MobileShell) window.MobileShell.relocateActionButtons();
  },

  /**
   * Aggiorna i badge "(n)" sui bottoni Annulla/Ripristina e
   * il loro stato disabled quando lo stack è vuoto.
   * @private
   */
  _updateUndoRedoBadges() {
    const state = window.APP_STATE;
    if (this._undoBadgeEl && this._undoBtnEl) {
      const n = (state && Array.isArray(state.undoStack)) ? state.undoStack.length : 0;
      this._undoBadgeEl.textContent = String(n);
      this._undoBtnEl.classList.toggle('is-disabled', n === 0);
    }
    if (this._redoBadgeEl && this._redoBtnEl) {
      const n = (state && Array.isArray(state.redoStack)) ? state.redoStack.length : 0;
      this._redoBadgeEl.textContent = String(n);
      this._redoBtnEl.classList.toggle('is-disabled', n === 0);
    }
  },

  /**
   * Alias retro-compatibile: alcune chiamate interne usavano
   * il nome vecchio _updateUndoBadge.
   * @private
   */
  _updateUndoBadge() {
    this._updateUndoRedoBadges();
  },

  _attachKeyboardFocusIntent() {
    if (this._keyboardFocusIntentAttached) return;
    this._keyboardFocusIntentAttached = true;
    this._keyboardFocusIntent = false;
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') this._keyboardFocusIntent = true;
    }, true);
    document.addEventListener('pointerdown', () => {
      this._keyboardFocusIntent = false;
    }, true);
  },

  /**
   * Aggancia Ctrl+Z → editor.undo(), Ctrl+Y / Ctrl+Shift+Z → editor.redo()
   * e onbeforeprint/onafterprint per cleanup automatico. Idempotente.
   * @private
   */
  _attachUndoShortcut() {
    if (!this._undoShortcutAttached) {
      this._undoShortcutAttached = true;
      document.addEventListener('keydown', (e) => {
        if (!(e.ctrlKey || e.metaKey)) return;
        // se l'utente sta editando un testo libero/input, lascia che
        // il browser gestisca undo/redo nativi del contenteditable
        const ae = document.activeElement;
        if (ae && (ae.isContentEditable ||
                   ae.tagName === 'INPUT' ||
                   ae.tagName === 'TEXTAREA')) return;
        const k = (e.key || '').toLowerCase();
        if (k === 'z' && !e.shiftKey) {
          e.preventDefault();
          this.undo();
        } else if ((k === 'z' && e.shiftKey) || k === 'y') {
          e.preventDefault();
          this.redo();
        }
      });
    }
    if (!this._printHooksAttached) {
      this._printHooksAttached = true;
      window.addEventListener('beforeprint', () => this._prePrint());
      window.addEventListener('afterprint',  () => this._postPrint());
    }
  },

  /* =====================================================
     CREA LIBERO — entry-point alternativo al wizard
     ===================================================== */

  /**
   * Avvia l'editor in modalità "crea libero". Salta il wizard:
   * imposta direttamente tipo, sfondo e — per il tipo 'libero' —
   * dimensioni custom in cm.
   *
   * @param {string} tipo - 'biglietto' | 'striscione' | 'certificato'
   *                        | 'segnalibro' | 'libero'
   * @param {string} sfondo - colore CSS del fondo (es. '#FFF8F0')
   * @param {number} [w] - larghezza in cm (solo per tipo 'libero')
   * @param {number} [h] - altezza in cm (solo per tipo 'libero')
   */
  initFree(tipo, sfondo, w, h) {
    const state = window.APP_STATE = window.wizard.newDocumentState();
    state.tipo = tipo;
    state.template = { nome: 'Libero', svg: null, background: sfondo };
    state.freeMode = true;
    if (tipo === 'libero') {
      const ww = (typeof w === 'number' && w > 0) ? w : 15;
      const hh = (typeof h === 'number' && h > 0) ? h : 10;
      state.freeSize = { w: ww, h: hh };
    } else {
      state.freeSize = null;
    }

    const screenMenu = document.getElementById('screen-menu');
    const screenFree = document.getElementById('screen-free');
    const wizard     = document.getElementById('wizard');
    const editorEl   = document.getElementById('editor');
    if (screenMenu) screenMenu.hidden = true;
    if (screenFree) screenFree.hidden = true;
    if (wizard)     wizard.hidden     = true;
    if (editorEl)   editorEl.hidden   = false;

    this.init();
  },

  /* =====================================================
     NAVIGAZIONE TRA SCHERMATE (menu / wizard / free)
     ===================================================== */

  /** Mostra il menu principale e nasconde tutto il resto. */
  _showMenu() {
    const screenMenu   = document.getElementById('screen-menu');
    const screenFree   = document.getElementById('screen-free');
    const screenColora = document.getElementById('screen-colora');
    const screenMyTpl  = document.getElementById('screen-my-templates');
    const screenDrafts = document.getElementById('screen-drafts');
    const wizard       = document.getElementById('wizard');
    const editorEl     = document.getElementById('editor');
    if (screenFree)   screenFree.hidden   = true;
    if (screenColora) screenColora.hidden = true;
    if (screenMyTpl)  screenMyTpl.hidden  = true;
    if (screenDrafts) screenDrafts.hidden = true;
    if (wizard)       wizard.hidden       = true;
    if (editorEl)     editorEl.hidden     = true;
    if (screenMenu)   screenMenu.hidden   = false;
    this._setBodyMode('menu');
    this._refreshMyTemplatesMenuButton();
    this._refreshDraftsMenuButton();
  },

  /** Mostra il wizard (lo stato è già renderizzato da wizard.js). */
  _showWizard() {
    const screenMenu   = document.getElementById('screen-menu');
    const screenFree   = document.getElementById('screen-free');
    const screenColora = document.getElementById('screen-colora');
    const screenMyTpl  = document.getElementById('screen-my-templates');
    const screenDrafts = document.getElementById('screen-drafts');
    const wizard       = document.getElementById('wizard');
    const editorEl     = document.getElementById('editor');
    if (screenMenu)   screenMenu.hidden   = true;
    if (screenFree)   screenFree.hidden   = true;
    if (screenColora) screenColora.hidden = true;
    if (screenMyTpl)  screenMyTpl.hidden  = true;
    if (screenDrafts) screenDrafts.hidden = true;
    if (editorEl)     editorEl.hidden     = true;
    if (wizard)       wizard.hidden       = false;
    this._setBodyMode('wizard');
  },

  /** Mostra la schermata "crea libero". */
  _showScreenFree() {
    const screenMenu   = document.getElementById('screen-menu');
    const screenFree   = document.getElementById('screen-free');
    const screenColora = document.getElementById('screen-colora');
    const screenMyTpl  = document.getElementById('screen-my-templates');
    const screenDrafts = document.getElementById('screen-drafts');
    const wizard       = document.getElementById('wizard');
    const editorEl     = document.getElementById('editor');
    if (screenMenu)   screenMenu.hidden   = true;
    if (screenColora) screenColora.hidden = true;
    if (screenMyTpl)  screenMyTpl.hidden  = true;
    if (screenDrafts) screenDrafts.hidden = true;
    if (wizard)       wizard.hidden       = true;
    if (editorEl)     editorEl.hidden     = true;
    if (screenFree)   screenFree.hidden   = false;
    this._setBodyMode('free');
  },

  /** Mostra la schermata "Colora" (galleria disegni + upload da PC). */
  _showColora() {
    const screenMenu   = document.getElementById('screen-menu');
    const screenFree   = document.getElementById('screen-free');
    const screenColora = document.getElementById('screen-colora');
    const screenMyTpl  = document.getElementById('screen-my-templates');
    const screenDrafts = document.getElementById('screen-drafts');
    const wizard       = document.getElementById('wizard');
    const editorEl     = document.getElementById('editor');
    if (screenMenu)   screenMenu.hidden   = true;
    if (screenFree)   screenFree.hidden   = true;
    if (screenMyTpl)  screenMyTpl.hidden  = true;
    if (screenDrafts) screenDrafts.hidden = true;
    if (wizard)       wizard.hidden       = true;
    if (editorEl)     editorEl.hidden     = true;
    if (screenColora) screenColora.hidden = false;
    this._setBodyMode('colora');
    if (window.wizard && typeof window.wizard.renderScreenColora === 'function') {
      window.wizard.renderScreenColora();
    }
  },

  /**
   * Replaces the body mode classes with the requested one and leaves fullscreen,
   * unless it was started from the home, which stays on.
   * The mode-* classes let the CSS hide the step bar outside the wizard flow.
   * @param {string} mode Mode name without the "mode-" prefix.
   */
  _setBodyMode(mode) {
    document.body.classList.remove(
      'mode-menu', 'mode-wizard', 'mode-free', 'mode-colora',
      'mode-editor-wizard', 'mode-editor-free', 'mode-editor-colora',
      'mode-my-tpls', 'mode-drafts'
    );
    if (mode) document.body.classList.add('mode-' + mode);
    if (window.MobileShell) {
      window.MobileShell.exitFullscreenOnScreenChange();
      const state = window.APP_STATE;
      window.MobileShell.setModeChip(state && state.freeMode ? 'libero' : state && state.tipo);
    }
  },

  /* =====================================================
     WIRE-UP DELLE NUOVE SCHERMATE (menu + screen-free)
     ===================================================== */

  /** Aggancia i listener alla schermata menu. Idempotente. */
  _setupMenuScreen() {
    const pathOpeners = {
      'path-wizard': () => this._showWizard(),
      'path-colora': () => this._showColora(),
      'path-free': () => this._showScreenFree()
    };
    Object.entries(pathOpeners).forEach(([id, openPath]) => {
      const button = document.getElementById(id);
      if (!button || button._menuWired) return;
      button._menuWired = true;
      PedinaTap.bind(button, () => this._openPathFromMenu(openPath));
    });
  },

  /**
   * Opens a home path. When a document is still open in memory, asks first
   * whether to continue it in the editor or to start a new, empty project.
   * @param {Function} openPath shows the screen of the chosen path
   */
  _openPathFromMenu(openPath) {
    const state = window.APP_STATE;
    if (!state || !state.editorOpened) {
      openPath();
      return;
    }
    this._showChoiceDialog('Hai un lavoro aperto', [
      { label: 'Continua il lavoro', className: 'confirm-btn-save', onSelect: () => this.init() },
      {
        label: 'Nuovo progetto',
        className: 'confirm-btn-yes',
        onSelect: () => {
          window.wizard.startNewDocument();
          openPath();
        },
      },
    ]);
  },

  /** Aggancia i listener della schermata "crea libero". Idempotente. */
  _setupFreeScreen() {
    const root = document.getElementById('screen-free');
    if (!root || root._freeWired) return;
    root._freeWired = true;

    const localState = {
      tipo: null,
      bg: '#FFFFFF',
      bgMode: 'solid',       // 'solid' | 'gradient'
      solidBg: '#FFFFFF',
      gradColor1: '#FFB5D8',
      gradColor2: '#C77DFF',
      gradDir: '135deg',
      w: 15,
      h: 10
    };

    const sizeSection  = root.querySelector('#free-size-section');
    const widthInput   = root.querySelector('#free-width');
    const heightInput  = root.querySelector('#free-height');
    const previewEl    = root.querySelector('#free-size-preview');
    const previewLabel = root.querySelector('.free-size-preview-label');
    const btnStart     = root.querySelector('#btn-free-start');
    const btnBack      = root.querySelector('#btn-free-back');
    const customColor  = root.querySelector('#bg-custom');
    const grad1        = root.querySelector('#bg-grad-1');
    const grad2        = root.querySelector('#bg-grad-2');
    const gradPreview  = root.querySelector('#bg-grad-preview');

    const updateStartBtn = () => {
      if (btnStart) btnStart.disabled = !localState.tipo;
    };

    const updatePreview = () => {
      const wRaw = parseFloat(widthInput && widthInput.value);
      const hRaw = parseFloat(heightInput && heightInput.value);
      const w = (isFinite(wRaw) && wRaw > 0) ? wRaw : localState.w;
      const h = (isFinite(hRaw) && hRaw > 0) ? hRaw : localState.h;
      localState.w = w;
      localState.h = h;
      const MAX = 120;
      let pw, ph;
      if (w >= h) { pw = MAX;            ph = MAX * (h / w); }
      else        { ph = MAX;            pw = MAX * (w / h); }
      if (previewEl) {
        previewEl.style.width  = Math.max(30, Math.round(pw)) + 'px';
        previewEl.style.height = Math.max(30, Math.round(ph)) + 'px';
      }
      if (previewLabel) {
        const fmt = (n) => Number.isInteger(n) ? String(n) : n.toFixed(1);
        previewLabel.textContent = fmt(w) + ' × ' + fmt(h) + ' cm';
      }
    };

    // selezione formato (4 standard + 'libero')
    const formatCards = root.querySelectorAll('.type-card[data-free-tipo]');
    const selectFormat = (card) => {
      formatCards.forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');
      localState.tipo = card.dataset.freeTipo;
      if (sizeSection) {
        sizeSection.hidden = (localState.tipo !== 'libero');
      }
      if (localState.tipo === 'libero') updatePreview();
      updateStartBtn();
    };
    formatCards.forEach(card => {
      card.addEventListener('click', () => selectFormat(card));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectFormat(card);
        }
      });
    });

    if (widthInput)  widthInput.addEventListener('input', updatePreview);
    if (heightInput) heightInput.addEventListener('input', updatePreview);

    // ricalcola la stringa CSS del background in base alla modalità corrente
    const recomputeBg = () => {
      if (localState.bgMode === 'gradient') {
        localState.bg =
          `linear-gradient(${localState.gradDir}, ${localState.gradColor1} 0%, ${localState.gradColor2} 100%)`;
      } else {
        localState.bg = localState.solidBg;
      }
      if (gradPreview) gradPreview.style.background = localState.bg;
    };

    // tab mode: tinta unita / gradiente
    root.querySelectorAll('.bg-mode-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.bgMode;
        if (mode !== 'solid' && mode !== 'gradient') return;
        localState.bgMode = mode;
        root.querySelectorAll('.bg-mode-tab').forEach(t =>
          t.classList.toggle('active', t.dataset.bgMode === mode));
        root.querySelectorAll('.bg-mode-content').forEach(c => {
          c.hidden = c.dataset.bgMode !== mode;
        });
        recomputeBg();
      });
    });

    // palette sfondi (tinta unita)
    root.querySelectorAll('.bg-swatch').forEach(sw => {
      sw.addEventListener('click', () => {
        root.querySelectorAll('.bg-swatch').forEach(s => s.classList.remove('selected'));
        sw.classList.add('selected');
        localState.solidBg = sw.dataset.bg || '#FFFFFF';
        if (customColor) customColor.value = localState.solidBg;
        recomputeBg();
      });
    });

    if (customColor) {
      customColor.addEventListener('input', () => {
        root.querySelectorAll('.bg-swatch').forEach(s => s.classList.remove('selected'));
        localState.solidBg = customColor.value;
        recomputeBg();
      });
    }

    // gradiente: colori
    if (grad1) {
      grad1.addEventListener('input', () => {
        localState.gradColor1 = grad1.value;
        recomputeBg();
      });
    }
    if (grad2) {
      grad2.addEventListener('input', () => {
        localState.gradColor2 = grad2.value;
        recomputeBg();
      });
    }

    const swapButton = root.querySelector('.bg-gradient-swap');
    if (swapButton) {
      swapButton.addEventListener('click', () => {
        [localState.gradColor1, localState.gradColor2] = [localState.gradColor2, localState.gradColor1];
        if (grad1) grad1.value = localState.gradColor1;
        if (grad2) grad2.value = localState.gradColor2;
        recomputeBg();
      });
    }

    // gradiente: direzione
    root.querySelectorAll('.bg-dir-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        root.querySelectorAll('.bg-dir-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        localState.gradDir = btn.dataset.dir || '135deg';
        recomputeBg();
      });
    });

    // valore iniziale anteprima
    recomputeBg();

    if (btnBack) {
      btnBack.addEventListener('click', () => this._showMenu());
    }

    if (btnStart) {
      btnStart.addEventListener('click', () => {
        if (!localState.tipo) return;
        const w = localState.tipo === 'libero' ? localState.w : undefined;
        const h = localState.tipo === 'libero' ? localState.h : undefined;
        this.initFree(localState.tipo, localState.bg, w, h);
      });
    }
  },

  /**
   * Aggancia un secondo listener a #btn-restart così che, oltre
   * al restartWizard di wizard.js, l'utente venga riportato alla
   * schermata del menu principale. Idempotente.
   */
  _setupRestartToMenu() {
    const btn = document.getElementById('btn-restart');
    if (!btn || btn._menuRestartWired) return;
    btn._menuRestartWired = true;
    btn.addEventListener('click', () => {
      // wizard.js mostra il wizard a step 1 e resetta APP_STATE;
      // qui lo nascondiamo e mostriamo il menu come "vera home".
      this._showMenu();
    });
  },

  /**
   * Il logo "Studio Magico" in header funziona come bottone Home universale:
   * click / Enter / Spazio → torna al menu principale da qualunque schermata
   * (editor incluso). Non resetta APP_STATE: l'utente che vuole svuotare
   * tutto usa "Ricomincia" nell'editor. Anche #btn-editor-home porta al menu. Idempotente.
   */
  _setupHeaderLogo() {
    const logo = document.getElementById('header-logo');
    if (!logo || logo._homeWired) return;
    logo._homeWired = true;
    const goHome = () => this._showMenu();
    const editorHome = document.getElementById('btn-editor-home');
    if (editorHome) editorHome.addEventListener('click', goHome);
    logo.addEventListener('click', goHome);
    logo.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        goHome();
      }
    });
  },

  /* =====================================================
     SALVA COME TEMPLATE — modal, anteprima, persistenza
     ===================================================== */

  /** Costanti delle 6 categorie disponibili nel modal. */
  _TEMPLATE_CATEGORIES: [
    { id: 'Compleanno', label: 'Compleanno', emoji: '🎂' },
    { id: 'Natale',     label: 'Natale',     emoji: '🎄' },
    { id: 'Animali',    label: 'Animali',    emoji: '🐾' },
    { id: 'Spazio',     label: 'Spazio',     emoji: '🚀' },
    { id: 'Unicorno',   label: 'Unicorno',   emoji: '🦄' },
    { id: 'Altro',      label: 'Altro',      emoji: '✨' }
  ],

  /** Etichette per i 4 tipi base (riusate nel modal e in #screen-my-templates). */
  _TIPO_LABELS: {
    biglietto:   { label: 'Biglietto',   icon: 'envelope-simple' },
    invito:      { label: 'Invito',      icon: 'envelope-open' },
    striscione:  { label: 'Striscione',  icon: 'flag-banner' },
    certificato: { label: 'Certificato', icon: 'certificate' },
    segnalibro:  { label: 'Segnalibro',  icon: 'bookmark-simple' }
  },

  /** Aggancia i listener del modal salva-template. Idempotente. */
  _setupSaveTemplateModal() {
    const modal = document.getElementById('modal-save-template');
    if (!modal || modal._wired) return;
    modal._wired = true;

    const overlay = document.getElementById('modal-save-template-overlay');
    const btnCancel = modal.querySelector('#tpl-cancel');
    const btnSave   = modal.querySelector('#tpl-save');
    const nameInput = modal.querySelector('#tpl-name');

    if (btnCancel) btnCancel.addEventListener('click', () => this._hideSaveTemplateModal());
    if (overlay)   overlay.addEventListener('click',   () => this._hideSaveTemplateModal());

    if (btnSave) {
      btnSave.addEventListener('click', () => {
        const nome = (nameInput && nameInput.value || '').trim();
        const tipo = (modal.querySelector('input[name="tpl-tipo"]:checked') || {}).value;
        const cat  = (modal.querySelector('input[name="tpl-categoria"]:checked') || {}).value;
        if (!nome) {
          if (nameInput) nameInput.focus();
          this._showToast('Scegli un nome per il modello');
          return;
        }
        if (!tipo) {
          this._showToast('Seleziona un tipo');
          return;
        }
        const ok = this.saveAsTemplate(nome, tipo, cat || 'Altro');
        if (ok) this._hideSaveTemplateModal();
      });
    }

    // Esc chiude il modal
    if (!this._modalEscHandlerAttached) {
      this._modalEscHandlerAttached = true;
      document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (modal.hidden) return;
        e.preventDefault();
        this._hideSaveTemplateModal();
      });
    }
  },

  /** Apre il modal precompilando tipo corrente, categoria 'Altro' e anteprima. */
  _showSaveTemplateModal() {
    const overlay = document.getElementById('modal-save-template-overlay');
    const modal   = document.getElementById('modal-save-template');
    if (!modal || !overlay) return;

    const state = window.APP_STATE || {};
    const nameInput = modal.querySelector('#tpl-name');
    if (nameInput) nameInput.value = '';

    // preseleziona il tipo corrente (se è uno dei 4 standard)
    const radios = modal.querySelectorAll('input[name="tpl-tipo"]');
    radios.forEach(r => { r.checked = (r.value === state.tipo); });
    // se nessuno è selezionato (es. 'libero'), default a biglietto
    if (![...radios].some(r => r.checked) && radios.length > 0) {
      radios[0].checked = true;
    }

    // categoria default: Altro
    modal.querySelectorAll('input[name="tpl-categoria"]').forEach(r => {
      r.checked = (r.value === 'Altro');
    });

    this._renderTemplatePreview();

    overlay.hidden = false;
    modal.hidden = false;
    document.body.classList.add('modal-open');

    if (nameInput) setTimeout(() => nameInput.focus(), 60);
  },

  /** Chiude il modal e ripulisce l'anteprima. */
  _hideSaveTemplateModal() {
    const overlay = document.getElementById('modal-save-template-overlay');
    const modal   = document.getElementById('modal-save-template');
    if (overlay) overlay.hidden = true;
    if (modal)   modal.hidden = true;
    document.body.classList.remove('modal-open');
    const preview = document.getElementById('tpl-preview');
    if (preview) preview.innerHTML = '';
  },

  /**
   * Costruisce l'anteprima miniaturizzata del canvas corrente:
   * clona #card-canvas, lo scala con transform e lo inserisce
   * in #tpl-preview.
   */
  _renderTemplatePreview() {
    const previewEl = document.getElementById('tpl-preview');
    const canvas    = document.getElementById('card-canvas');
    if (!previewEl || !canvas) return;
    previewEl.innerHTML = '';

    const sheetSize = window.SheetStage.layoutSize(canvas);
    if (!sheetSize.width || !sheetSize.height) return;

    const MAX_W = 300;
    const MAX_H = 180;
    const scale = Math.min(MAX_W / sheetSize.width, MAX_H / sheetSize.height);

    const wrap = document.createElement('div');
    wrap.className = 'tpl-preview-wrap';
    wrap.style.width  = Math.round(sheetSize.width  * scale) + 'px';
    wrap.style.height = Math.round(sheetSize.height * scale) + 'px';

    const clone = canvas.cloneNode(true);
    clone.id = '';
    clone.removeAttribute('class');
    // copia le classi necessarie per ratio/background (anche se lo scaling sovrasta)
    clone.style.position = 'absolute';
    clone.style.top  = '0';
    clone.style.left = '0';
    clone.style.transformOrigin = 'top left';
    clone.style.transform = `scale(${scale})`;
    clone.style.width  = sheetSize.width  + 'px';
    clone.style.height = sheetSize.height + 'px';
    clone.style.margin = '0';
    clone.style.boxShadow = 'none';

    wrap.appendChild(clone);
    previewEl.appendChild(wrap);
  },

  /**
   * Costruisce un oggetto template a partire dallo stato corrente
   * e lo salva in localStorage. Mostra un toast all'utente.
   * @returns {boolean} true se il salvataggio è andato a buon fine
   */
  saveAsTemplate(nome, tipo, categoria) {
    if (!nome || !tipo) return false;
    const state = window.APP_STATE;
    if (!state) return false;

    const tpl = {
      id: 'utpl_' + Date.now().toString(36) + '_' +
           Math.random().toString(36).slice(2, 6),
      nome: String(nome).trim(),
      tipo: tipo,
      categoria: categoria || 'Altro',
      isUserTemplate: true,
      background: (state.template && state.template.background) || '',
      svg: (tipo === state.tipo && state.template && typeof state.template.svg === 'string' && state.template.svg) || null,
      snapshot: {
        stickers:     JSON.parse(JSON.stringify(state.stickers     || [])),
        textElements: JSON.parse(JSON.stringify(state.textElements || [])),
        tapes:        JSON.parse(JSON.stringify(state.tapes        || [])),
        coloredZones: JSON.parse(JSON.stringify(state.coloredZones || {})),
        photos:       JSON.parse(JSON.stringify(state.photos       || [])),
        shapes:       JSON.parse(JSON.stringify(state.shapes       || []))
        // brushStrokes intenzionalmente escluso (troppo pesante)
      }
    };
    tpl.snapshot.kitPieces = JSON.parse(JSON.stringify(state.kitPieces || []));
    tpl.snapshot.badges = JSON.parse(JSON.stringify(state.badges || []));
    tpl.snapshot.letterings = JSON.parse(JSON.stringify(state.letterings || []));
    tpl.snapshot.filledZoneFields = JSON.parse(JSON.stringify(state.filledZoneFields || []));
    tpl.snapshot.layerOrderVersion = state.layerOrderVersion;
    tpl.snapshot.brushLayerZ = state.brushLayerZ;
    if (state.kitId) tpl.kitId = state.kitId;

    const ok = (typeof window.saveUserTemplate === 'function') &&
               window.saveUserTemplate(tpl);
    if (ok) {
      this._showToast('Modello salvato!', undefined, 'check-circle');
      this._refreshMyTemplatesMenuButton();
    } else {
      this._showToast('Salvataggio fallito', undefined, 'x-circle');
    }
    return ok;
  },

  /* =====================================================
     TOAST — notifica temporanea bottom-center
     ===================================================== */

  /**
   * Shows a temporary toast at the bottom center.
   * @param {string} message Toast text.
   * @param {number} [duration] Milliseconds before it fades, 2400 by default.
   * @param {string} [iconName] UiIcons name rendered before the text.
   */
  _showToast(message, duration, iconName) {
    document.querySelectorAll('.toast').forEach(t => t.remove());
    const toast = document.createElement('div');
    toast.className = 'toast';
    if (iconName) toast.innerHTML = window.UiIcons.svg(iconName);
    toast.appendChild(document.createTextNode(message));
    document.body.appendChild(toast);
    // forza un reflow per far partire l'animazione
    toast.offsetHeight;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 320);
    }, duration || 2400);
  },

  /* =====================================================
     SCHERMATA "I MIEI TEMPLATE"
     ===================================================== */

  /** Aggancia listener della schermata my-templates. Idempotente. */
  _setupMyTemplatesScreen() {
    const screen = document.getElementById('screen-my-templates');
    if (!screen || screen._wired) return;
    screen._wired = true;

    const btnBack = screen.querySelector('#btn-my-tpls-back');
    if (btnBack) btnBack.addEventListener('click', () => this._showMenu());

    // bottone nel menu principale
    const btnOpen = document.getElementById('path-my-tpls');
    if (btnOpen && !btnOpen._wired) {
      btnOpen._wired = true;
      btnOpen.addEventListener('click', () => {
        if (!PedinaTap.hasPendingOpen()) this._showMyTemplates();
      });
    }
  },

  /** Mostra la schermata #screen-my-templates con la griglia rigenerata. */
  _showMyTemplates() {
    const screenMenu   = document.getElementById('screen-menu');
    const screenFree   = document.getElementById('screen-free');
    const screenColora = document.getElementById('screen-colora');
    const screenMyTpl  = document.getElementById('screen-my-templates');
    const screenDrafts = document.getElementById('screen-drafts');
    const wizard       = document.getElementById('wizard');
    const editorEl     = document.getElementById('editor');
    if (screenMenu)   screenMenu.hidden   = true;
    if (screenFree)   screenFree.hidden   = true;
    if (screenColora) screenColora.hidden = true;
    if (screenDrafts) screenDrafts.hidden = true;
    if (wizard)       wizard.hidden       = true;
    if (editorEl)     editorEl.hidden     = true;
    if (screenMyTpl)  screenMyTpl.hidden  = false;
    this._setBodyMode('my-tpls');
    this._renderMyTemplatesGrid();
  },

  /** Costruisce le card dei template salvati nella griglia. */
  _renderMyTemplatesGrid() {
    const grid    = document.getElementById('my-tpls-grid');
    const emptyEl = document.getElementById('my-tpls-empty');
    if (!grid) return;
    grid.innerHTML = '';

    const list = (typeof window.getUserTemplates === 'function')
      ? window.getUserTemplates() : [];

    if (emptyEl) emptyEl.hidden = list.length > 0;
    if (list.length === 0) return;

    list.forEach(tpl => {
      const tipoInfo = Object.hasOwn(this._TIPO_LABELS, tpl.tipo)
        ? this._TIPO_LABELS[tpl.tipo]
        : { label: tpl.tipo || '?', icon: 'file' };
      const card = document.createElement('div');
      card.className = 'my-tpl-card ui-slip';
      card.dataset.id = tpl.id;
      card.innerHTML = `
        <div class="my-tpl-swatch" style="background:${this._escapeAttr(window.SafeValues.sanitizeBackground(tpl.background))}">
          <span class="my-tpl-swatch-icon">${window.UiIcons.svg(tipoInfo.icon)}</span>
        </div>
        <div class="my-tpl-body">
          <div class="my-tpl-name">${this._escapeHtml(tpl.nome || 'Template')}</div>
          <div class="my-tpl-meta">
            <span class="my-tpl-tag">${window.UiIcons.svg(tipoInfo.icon)}${this._escapeHtml(tipoInfo.label)}</span>
            <span class="my-tpl-tag my-tpl-tag-cat">${this._escapeHtml(tpl.categoria || 'Altro')}</span>
          </div>
          <div class="my-tpl-actions">
            <button type="button" class="btn btn-primary ui-sticker my-tpl-use"><span>Usa questo</span>${window.UiIcons.svg('arrow-right')}</button>
            <button type="button" class="my-tpl-delete ui-sticker ui-sticker-icon-only" title="Elimina" aria-label="Elimina">${window.UiIcons.svg('trash')}</button>
          </div>
        </div>
      `;

      card.querySelector('.my-tpl-use').addEventListener('click', () => {
        this._useUserTemplate(tpl);
      });
      card.querySelector('.my-tpl-delete').addEventListener('click', () => {
        this._showConfirmDialog(
          `Vuoi eliminare il modello "${tpl.nome || 'senza nome'}"?`,
          'Sì, elimina',
          'Annulla',
          () => {
            if (window.deleteUserTemplate && window.deleteUserTemplate(tpl.id)) {
              this._showToast('Modello eliminato', undefined, 'trash');
              this._renderMyTemplatesGrid();
              this._refreshMyTemplatesMenuButton();
            }
          }
        );
      });

      grid.appendChild(card);
    });
  },

  /**
   * Apre l'editor direttamente con un template utente.
   * Salta il wizard: resetta APP_STATE a uno stato pulito e
   * lascia che init() carichi lo snapshot dal template.
   */
  _useUserTemplate(tpl) {
    if (!tpl) return;
    // reset completo per evitare residui di sessioni precedenti
    window.APP_STATE = {
      tipo: tpl.tipo,
      template: tpl,
      testi: {},
      font: 'Baloo 2',
      freeMode: false,
      freeSize: null,
      kitId: tpl.kitId || null,
      festaId: tpl.kitId ? window.Festas.newFestaId() : null
    };

    const screenMyTpl = document.getElementById('screen-my-templates');
    const editorEl    = document.getElementById('editor');
    if (screenMyTpl) screenMyTpl.hidden = true;
    if (editorEl)    editorEl.hidden   = false;

    this.init();
  },

  /**
   * Mostra/nasconde il pulsante "I miei template" nel menu in base
   * alla presenza di template salvati. Aggiorna il contatore.
   */
  _refreshMyTemplatesMenuButton() {
    const btn = document.getElementById('path-my-tpls');
    if (!btn) return;
    const list = (typeof window.getUserTemplates === 'function')
      ? window.getUserTemplates() : [];
    this._refreshCountNote(btn, '#my-tpls-count', list.length, 'I miei modelli', ['modello salvato', 'modelli salvati']);
  },

  /** Shows a note with a bare count and a spoken label, or hides it when empty. @private */
  _refreshCountNote(btn, countSelector, total, name, [singular, plural]) {
    btn.hidden = total === 0;
    const countEl = btn.querySelector(countSelector);
    if (countEl) countEl.textContent = total > 0 ? String(total) : '';
    if (total > 0) btn.setAttribute('aria-label', `${name}, ${total} ${total === 1 ? singular : plural}`);
    else btn.removeAttribute('aria-label');
  },

  /* =====================================================
     SALVA BOZZA — multi-slot, work-in-progress
     ===================================================== */

  /** Aggancia i listener del modal salva-bozza. Idempotente. */
  _setupSaveDraftModal() {
    const modal = document.getElementById('modal-save-draft');
    if (!modal || modal._wired) return;
    modal._wired = true;

    const overlay   = document.getElementById('modal-save-draft-overlay');
    const btnCancel = modal.querySelector('#draft-cancel');
    const btnSave   = modal.querySelector('#draft-save');
    const nameInput = modal.querySelector('#draft-name');

    const dismissModal = () => {
      this._afterDraftSave = null;
      this._hideSaveDraftModal();
    };
    if (btnCancel) btnCancel.addEventListener('click', dismissModal);
    if (overlay)   overlay.addEventListener('click',   dismissModal);

    if (btnSave) {
      btnSave.addEventListener('click', () => {
        const nome = (nameInput && nameInput.value || '').trim();
        if (!nome) {
          if (nameInput) nameInput.focus();
          this._showToast('Scegli un nome per la bozza');
          return;
        }
        const ok = this.saveAsDraft(nome);
        if (!ok) return;
        const afterSave = this._afterDraftSave;
        this._afterDraftSave = null;
        this._hideSaveDraftModal();
        if (afterSave) afterSave();
      });
    }

    if (nameInput) {
      nameInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && btnSave) btnSave.click();
      });
    }
  },

  /** Apre il modal precompilato con un nome di default ('Bozza del DD/MM/YYYY'). */
  _showSaveDraftModal() {
    const overlay = document.getElementById('modal-save-draft-overlay');
    const modal   = document.getElementById('modal-save-draft');
    if (!modal || !overlay) return;

    const nameInput = modal.querySelector('#draft-name');
    if (nameInput) {
      const d = new Date();
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      nameInput.value = `Bozza del ${dd}/${mm}/${yyyy} ${hh}:${mi}`;
    }

    overlay.hidden = false;
    modal.hidden = false;
    document.body.classList.add('modal-open');

    if (nameInput) setTimeout(() => { nameInput.focus(); nameInput.select(); }, 60);
  },

  /** Chiude il modal salva-bozza. */
  _hideSaveDraftModal() {
    const overlay = document.getElementById('modal-save-draft-overlay');
    const modal   = document.getElementById('modal-save-draft');
    if (overlay) overlay.hidden = true;
    if (modal)   modal.hidden = true;
    document.body.classList.remove('modal-open');
  },

  _serializableState() {
    const state = window.APP_STATE;
    const snap = {};
    Object.keys(state).forEach(k => {
      if (k === 'undoStack' || k === 'redoStack') return;
      if (k.charAt(0) === '_' || UNSAVED_SELECTION_KEYS.has(k)) return;
      try {
        snap[k] = JSON.parse(JSON.stringify(state[k]));
      } catch {}
    });
    return snap;
  },

  /**
   * Saves the current festa piece in place: updates the draft already open
   * or already stored for this format, otherwise creates it, then refreshes
   * the festa record. The festa is written only when the draft save succeeds.
   * @returns {boolean} true when the draft and the festa were saved
   */
  saveFestaPiece() {
    const state = window.APP_STATE;
    if (!state || !state.tipo || !state.template || !state.festaId) {
      this._showToast('Nulla da salvare', undefined, 'x-circle');
      return false;
    }
    const kit = window.ThemeKits.getKit(state.kitId);
    const storedFesta = window.Festas.getFesta(state.festaId);
    const festa = storedFesta || {
      id: state.festaId,
      nome: state.festaName || window.Festas.festaName(state.testi, kit ? kit.label : '')
    };
    const drafts = window.getDrafts();
    const target = drafts.find(draft => draft.id === state._openDraftId)
      || window.Festas.draftsOf(state.festaId, drafts)[state.tipo];
    const draft = {
      id: target ? target.id : 'dft_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      nome: `${festa.nome} · ${window.wizard.FORMAT_LABELS[state.tipo]}`,
      updatedAt: Date.now(),
      state: this._serializableState()
    };
    let saved = target ? window.updateDraft(draft) : window.saveDraft(draft);
    if (saved) {
      const newestBadge = (state.badges || []).reduce(
        (latest, badge) => (!latest || badge.editedAt > latest.editedAt ? badge : latest),
        null
      );
      state._openDraftId = draft.id;
      festa.kitId = state.kitId;
      festa.background = state.template.background;
      festa.font = state.font;
      festa.age = newestBadge ? newestBadge.value : null;
      festa.updatedAt = draft.updatedAt;
      saved = window.Festas.upsertFesta(festa);
    }
    if (saved) {
      this._showToast('Bozza salvata!', undefined, 'floppy-disk');
      this._refreshDraftsMenuButton();
    } else {
      this._showToast('Salvataggio fallito', undefined, 'x-circle');
    }
    return saved;
  },

  /**
   * Salva l'intero APP_STATE corrente come bozza in localStorage.
   * Crea sempre una nuova entry (slot multi-bozza).
   * @returns {boolean} true se ok
   */
  saveAsDraft(nome) {
    if (!nome) return false;
    const state = window.APP_STATE;
    if (!state || !state.tipo || !state.template) {
      this._showToast('Nulla da salvare', undefined, 'x-circle');
      return false;
    }

    const draft = {
      id: 'dft_' + Date.now().toString(36) + '_' +
           Math.random().toString(36).slice(2, 6),
      nome: String(nome).trim(),
      updatedAt: Date.now(),
      state: this._serializableState()
    };

    const ok = (typeof window.saveDraft === 'function') && window.saveDraft(draft);
    if (ok) {
      this._showToast('Bozza salvata!', undefined, 'floppy-disk');
      this._refreshDraftsMenuButton();
    } else {
      this._showToast('Salvataggio fallito', undefined, 'x-circle');
    }
    return ok;
  },

  /* =====================================================
     SCHERMATA "BOZZE"
     ===================================================== */

  /** Aggancia listener di #screen-drafts e del bottone nel menu. Idempotente. */
  _setupDraftsScreen() {
    const screen = document.getElementById('screen-drafts');
    if (screen && !screen._wired) {
      screen._wired = true;
      const btnBack = screen.querySelector('#btn-drafts-back');
      if (btnBack) btnBack.addEventListener('click', () => this._showMenu());
    }
    const btnOpen = document.getElementById('path-drafts');
    if (btnOpen && !btnOpen._wired) {
      btnOpen._wired = true;
      btnOpen.addEventListener('click', () => {
        if (!PedinaTap.hasPendingOpen()) this._showDrafts();
      });
    }
  },

  /** Mostra #screen-drafts con la griglia rigenerata. */
  _showDrafts() {
    const screenMenu    = document.getElementById('screen-menu');
    const screenFree    = document.getElementById('screen-free');
    const screenColora  = document.getElementById('screen-colora');
    const screenMyTpl   = document.getElementById('screen-my-templates');
    const screenDrafts  = document.getElementById('screen-drafts');
    const wizard        = document.getElementById('wizard');
    const editorEl      = document.getElementById('editor');
    if (screenMenu)   screenMenu.hidden   = true;
    if (screenFree)   screenFree.hidden   = true;
    if (screenColora) screenColora.hidden = true;
    if (screenMyTpl)  screenMyTpl.hidden  = true;
    if (wizard)       wizard.hidden       = true;
    if (editorEl)     editorEl.hidden     = true;
    if (screenDrafts) screenDrafts.hidden = false;
    this._setBodyMode('drafts');
    this._renderDraftsGrid();
  },

  /** Costruisce le card delle bozze nella griglia. */
  _renderDraftsGrid() {
    const grid    = document.getElementById('drafts-grid');
    const emptyEl = document.getElementById('drafts-empty');
    if (!grid) return;
    grid.innerHTML = '';

    const allDrafts = (typeof window.getDrafts === 'function') ? window.getDrafts() : [];
    const festas = window.Festas.getFestas();
    const festaIds = new Set(festas.map(festa => festa.id));
    const list = allDrafts.filter(draft => !(draft && draft.state && festaIds.has(draft.state.festaId)));
    // ordina dalla più recente alla più vecchia
    list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    this._renderFestaSets(festas, allDrafts);

    if (emptyEl) emptyEl.hidden = allDrafts.length > 0 || festas.length > 0;
    if (list.length === 0) return;

    list.forEach(draft => {
      const s = (draft && draft.state) || {};
      const tipo = s.tipo || '?';
      const tipoInfo = Object.hasOwn(this._TIPO_LABELS, tipo)
        ? this._TIPO_LABELS[tipo]
        : { label: tipo === 'libero' ? 'Misura libera' : tipo, icon: 'ruler' };
      const bg = window.SafeValues.sanitizeBackground(s.template && s.template.background);
      const swatchStyle = `background:${this._escapeAttr(bg)}`;
      const dateStr = draft.updatedAt
        ? this._formatDraftDate(draft.updatedAt)
        : '';
      const counts = [
        ['stickers', 'sticker'],
        ['textElements', 'text-aa'],
        ['tapes', 'tape'],
        ['brushStrokes', 'paint-brush']
      ]
        .filter(([key]) => Array.isArray(s[key]) && s[key].length)
        .map(([key, icon]) => `<span class="draft-count">${window.UiIcons.svg(icon)}${s[key].length}</span>`)
        .join('');

      const card = document.createElement('div');
      card.className = 'my-tpl-card draft-card ui-slip';
      card.dataset.id = draft.id;
      card.innerHTML = `
        <div class="my-tpl-swatch" style="${swatchStyle}">
          <span class="my-tpl-swatch-icon">${window.UiIcons.svg(tipoInfo.icon)}</span>
        </div>
        <div class="my-tpl-body">
          <div class="my-tpl-name">${this._escapeHtml(draft.nome || 'Bozza')}</div>
          <div class="my-tpl-meta">
            <span class="my-tpl-tag">${window.UiIcons.svg(tipoInfo.icon)}${this._escapeHtml(tipoInfo.label)}</span>
            ${dateStr ? `<span class="my-tpl-tag my-tpl-tag-date">${this._escapeHtml(dateStr)}</span>` : ''}
          </div>
          ${counts ? `<div class="draft-counts">${counts}</div>` : ''}
          <div class="my-tpl-actions">
            <button type="button" class="btn btn-primary ui-sticker my-tpl-use"><span>Riprendi</span>${window.UiIcons.svg('arrow-right')}</button>
            <button type="button" class="my-tpl-delete ui-sticker ui-sticker-icon-only" title="Elimina" aria-label="Elimina">${window.UiIcons.svg('trash')}</button>
          </div>
        </div>
      `;

      card.querySelector('.my-tpl-use').addEventListener('click', () => {
        this._useDraft(draft);
      });
      card.querySelector('.my-tpl-delete').addEventListener('click', () => {
        this._showConfirmDialog(
          `Vuoi eliminare la bozza "${draft.nome || 'senza nome'}"?`,
          'Sì, elimina',
          'Annulla',
          () => {
            if (window.deleteDraft && window.deleteDraft(draft.id)) {
              window.Festas.pruneEmpty(window.getDrafts());
              this._showToast('Bozza eliminata', undefined, 'trash');
              this._renderDraftsGrid();
              this._refreshDraftsMenuButton();
            }
          }
        );
      });

      grid.appendChild(card);
    });
  },

  _renderFestaSets(festas, drafts) {
    const container = document.getElementById('drafts-festas');
    if (!container) return;
    container.innerHTML = '';
    [...festas]
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .forEach(festa => container.appendChild(this._buildFestaSet(festa, drafts)));
  },

  _buildFestaSet(festa, drafts) {
    const set = document.createElement('div');
    set.className = 'festa-set ui-slip';
    set.dataset.festaId = festa.id;

    const header = document.createElement('div');
    header.className = 'festa-set-header';
    const nameButton = document.createElement('button');
    nameButton.type = 'button';
    nameButton.className = 'festa-name';
    nameButton.title = 'Cambia nome';
    nameButton.textContent = festa.nome;
    nameButton.addEventListener('click', () => this._startFestaRename(festa, nameButton));
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'festa-delete ui-sticker ui-sticker-icon-only';
    deleteButton.title = 'Elimina';
    deleteButton.setAttribute('aria-label', 'Elimina');
    deleteButton.innerHTML = window.UiIcons.svg('trash');
    deleteButton.addEventListener('click', () => {
      this._showConfirmDialog(
        'Cancellare tutta la festa e i suoi pezzi?',
        'Sì, elimina',
        'Annulla',
        () => {
          window.Festas.deleteFesta(festa.id);
          this._showToast('Festa eliminata', undefined, 'trash');
          this._renderDraftsGrid();
          this._refreshDraftsMenuButton();
        }
      );
    });
    header.append(nameButton, deleteButton);

    const body = document.createElement('div');
    body.className = 'festa-set-body';
    const madePieces = window.Festas.draftsOf(festa.id, drafts);
    const kit = window.ThemeKits.getKit(festa.kitId);
    const heroImage = kit ? `url("${window.ThemeKits.pieceSrc(kit.id, 'hero')}")` : 'none';
    window.wizard.FORMATS.forEach(({ id: tipo }) => {
      const { width, height } = window.MiniSheet.aspectRatio(tipo);
      const label = window.wizard.FORMAT_LABELS[tipo];
      const isMade = Boolean(madePieces[tipo]);
      const slot = document.createElement(isMade ? 'div' : 'button');
      if (!isMade) slot.type = 'button';
      slot.dataset.tipo = tipo;
      slot.style.setProperty('--festa-ratio', `${width} / ${height}`);
      if (isMade) {
        slot.className = 'festa-piece';
        slot.setAttribute('role', 'button');
        slot.tabIndex = 0;
        slot.style.setProperty('--festa-bg', window.SafeValues.sanitizeBackground(festa.background));
        slot.style.setProperty('--festa-hero', heroImage);
        slot.innerHTML = `<span class="festa-piece-label">${this._escapeHtml(label)}</span>` +
          `<button type="button" class="festa-piece-delete" aria-label="Cancella pezzo">${window.UiIcons.svg('trash')}</button>`;
        const openPiece = () => this._useDraft(madePieces[tipo]);
        slot.addEventListener('click', openPiece);
        slot.addEventListener('keydown', (event) => {
          if (event.target !== slot || (event.key !== 'Enter' && event.key !== ' ')) return;
          event.preventDefault();
          openPiece();
        });
        slot.querySelector('.festa-piece-delete').addEventListener('click', (event) => {
          event.stopPropagation();
          this._showConfirmDialog(
            'Cancellare questo pezzo della festa?',
            'Sì, elimina',
            'Annulla',
            () => {
              if (window.deleteDraft && window.deleteDraft(madePieces[tipo].id)) {
                window.Festas.pruneEmpty(window.getDrafts());
                this._renderDraftsGrid();
                this._refreshDraftsMenuButton();
              }
            }
          );
        });
      } else {
        slot.className = 'festa-slot-add';
        slot.textContent = `+ ${label}`;
        slot.addEventListener('click', () => this.openFestaFormat(festa.id, tipo));
      }
      body.appendChild(slot);
    });

    set.append(header, body);
    return set;
  },

  _startFestaRename(festa, nameButton) {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'festa-name-input';
    input.value = festa.nome;
    input.setAttribute('aria-label', 'Nome della festa');
    let finished = false;
    const finish = (shouldSave) => {
      if (finished) return;
      finished = true;
      const newName = input.value.trim();
      if (shouldSave && newName && newName !== festa.nome) {
        window.Festas.upsertFesta({ ...festa, nome: newName });
      }
      this._renderDraftsGrid();
    };
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') finish(true);
      else if (event.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
    nameButton.replaceWith(input);
    input.focus();
    input.select();
  },

  /**
   * Opens a fresh editor for one more format of an existing festa, with the festa kit,
   * background, font and age. Does nothing when the festa or its kit is missing.
   * @param {string} festaId
   * @param {string} tipo format id
   */
  openFestaFormat(festaId, tipo) {
    const festa = window.Festas.getFesta(festaId);
    const template = festa && window.ThemeKits.buildKitTemplate(festa.kitId, tipo);
    if (!template) return;
    template.background = festa.background || template.background;
    window.APP_STATE = {
      tipo,
      template,
      testi: {},
      font: festa.font,
      kitId: festa.kitId,
      festaId: festa.id,
      age: Number.isInteger(festa.age) ? festa.age : null,
      kitPieces: []
    };
    const screenDrafts = document.getElementById('screen-drafts');
    const editorEl = document.getElementById('editor');
    if (screenDrafts) screenDrafts.hidden = true;
    if (editorEl) editorEl.hidden = false;
    this.init();
  },

  /**
   * Saves the current festa piece and goes back to the drafts screen,
   * where the festa set is scrolled into view and briefly highlighted.
   */
  coordinate() {
    const festaId = window.APP_STATE && window.APP_STATE.festaId;
    if (!this.saveFestaPiece()) return;
    this._showDrafts();
    const set = document.querySelector(`.festa-set[data-festa-id="${window.SafeValues.escapeSelectorValue(festaId)}"]`);
    if (!set) return;
    set.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    set.classList.add('is-highlighted');
    setTimeout(() => set.classList.remove('is-highlighted'), 1800);
  },

  /** Ripristina lo stato della bozza in APP_STATE e apre l'editor. */
  _useDraft(draft) {
    if (!draft || !draft.state) return;
    const snap = draft.state;

    // ricostruisci APP_STATE dalla snapshot
    window.APP_STATE = {};
    Object.keys(snap).forEach(k => {
      try {
        window.APP_STATE[k] = JSON.parse(JSON.stringify(snap[k]));
      } catch { /* skip */ }
    });
    // reset di campi che non vanno persistiti
    window.APP_STATE.undoStack = [];
    window.APP_STATE.selectedTextId = null;
    window.APP_STATE.tapeInProgress = null;
    // flag: dice a init() di non ricaricare lo snapshot del template
    // (la bozza contiene già le modifiche dell'utente)
    window.APP_STATE._restoredFromDraft = true;
    window.APP_STATE._openDraftId = draft.id;
    if (!Number.isInteger(window.APP_STATE.age)) window.APP_STATE.age = null;
    const restoredTemplate = window.APP_STATE.template;
    if (restoredTemplate && typeof restoredTemplate === 'object' && restoredTemplate.background !== undefined) {
      restoredTemplate.background = window.SafeValues.sanitizeBackground(restoredTemplate.background, '');
    }

    const screenDrafts = document.getElementById('screen-drafts');
    const editorEl     = document.getElementById('editor');
    if (screenDrafts) screenDrafts.hidden = true;
    if (editorEl)     editorEl.hidden     = false;

    this.init();
    this._showToast('Bozza ripresa', undefined, 'play');
  },

  /**
   * Mostra/nasconde il pulsante "Bozze" nel menu e aggiorna il contatore.
   */
  _refreshDraftsMenuButton() {
    const btn = document.getElementById('path-drafts');
    if (!btn) return;
    const list = (typeof window.getDrafts === 'function') ? window.getDrafts() : [];
    this._refreshCountNote(btn, '#drafts-count', list.length, 'Bozze', ['bozza salvata', 'bozze salvate']);
  },

  /** Format compatto DD/MM HH:MM di un timestamp. @private */
  _formatDraftDate(ts) {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${dd}/${mm} ${hh}:${mi}`;
  },

  /* =====================================================
     ESPORTA PNG — rasterizza #card-canvas via html2canvas
     ===================================================== */

  /**
   * Cattura #card-canvas come PNG (2x scale) e avvia il download.
   * Usa html2canvas caricato via CDN da index.html. Se la libreria
   * non è disponibile, mostra un toast di errore.
   */
  async exportPNG() {
    if (typeof window.html2canvas !== 'function') {
      this._showToast('Libreria di esportazione non disponibile', undefined, 'x-circle');
      return;
    }
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;

    // disattiva tool attivi e nascondi handle/X durante la cattura
    document.body.classList.add('exporting-png');
    if (window.tools.color.active) window.tools.color._setActive(false);
    const prevPanelsOpen = [];
    document.querySelectorAll('#toolbar .tool-btn.active').forEach(btn => {
      prevPanelsOpen.push(btn);
      btn.click(); // chiude il pannello
    });

    this._showToast('Sto generando l\'immagine...', undefined, 'hourglass');

    try {
      const out = await window.SheetStage.withNeutralTransform(() => window.html2canvas(canvas, {
        backgroundColor: null,
        scale: 2,
        useCORS: true,
        logging: false,
        // tagliato esattamente alle dimensioni del card-canvas
        width: canvas.offsetWidth,
        height: canvas.offsetHeight
      }));
      const dataURL = out.toDataURL('image/png');
      const cardType = (window.APP_STATE && window.APP_STATE.tipo) || 'studiomagico';
      const a = document.createElement('a');
      a.href = dataURL;
      a.download = `studiomagico-${cardType}-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      this._showToast('Immagine scaricata!', undefined, 'image');
    } catch (e) {
      console.error('exportPNG fallito:', e);
      this._showToast('Esportazione fallita', undefined, 'x-circle');
    } finally {
      document.body.classList.remove('exporting-png');
    }
  },

  /* =====================================================
     HTML escape helpers (uso interno)
     ===================================================== */
  _escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  },
  _escapeAttr(s) {
    return this._escapeHtml(s);
  }
};

/* =====================================================
   BOOT — al DOMContentLoaded aggancia i nuovi schermi e
   imposta la modalità iniziale a "menu". wizard.js gira
   in parallelo e renderizza step1 nel #wizard nascosto.
   ===================================================== */
document.addEventListener('DOMContentLoaded', () => {
  if (!window.editor) return;
  window.UiIcons.hydrate(document);
  window.editor._setupMenuScreen();
  window.editor._setupFreeScreen();
  window.editor._setupRestartToMenu();
  window.editor._setupHeaderLogo();
  window.editor._setupSaveTemplateModal();
  window.editor._setupSaveDraftModal();
  window.editor._setupMyTemplatesScreen();
  window.editor._setupDraftsScreen();
  window.editor._refreshMyTemplatesMenuButton();
  window.editor._refreshDraftsMenuButton();
  window.editor._setBodyMode('menu');
  if (window.BackNavigation) {
    window.BackNavigation.registerEditorBackHandler(() => window.editor._handleEditorBack());
  }
});
