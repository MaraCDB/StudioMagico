/* =======================================================
   Studio Magico — Tools
   ======================================================= */

window.tools = window.tools || {};

/**
 * Builds the inner markup of a toolbar tool button.
 * @param {string} iconName UiIcons icon name.
 * @param {string} label Short visible label.
 * @returns {string} Icon and label markup.
 */
function buildToolButtonContent(iconName, label) {
  return `<span class="tool-btn-icon" aria-hidden="true">${window.UiIcons.svg(iconName)}</span>` +
    `<span class="tool-btn-label">${label}</span>`;
}

/**
 * Closes every tool panel except the given one, so opening a tool closes the others on every layout.
 *
 * @param {string} except name of the tool to leave untouched
 *                        ('sticker' | 'text' | 'tape' | 'color' | 'background' | 'shape' | 'photo')
 */
window.tools.closeAllExcept = function (except) {
  const t = window.tools;
  if (except !== 'sticker' && t.sticker && t.sticker.panelEl &&
      !t.sticker.panelEl.hidden &&
      typeof t.sticker._setOpen === 'function') {
    t.sticker._setOpen(false);
  }
  if (except !== 'text' && t.text && t.text.active &&
      typeof t.text._setActive === 'function') {
    t.text._setActive(false);
  }
  if (except !== 'tape' && t.tape && t.tape.active &&
      typeof t.tape._setActive === 'function') {
    t.tape._setActive(false);
  }
  if (except !== 'color' && t.color && t.color.active &&
      typeof t.color._setActive === 'function') {
    t.color._setActive(false);
  }
  if (except !== 'background' && t.background && t.background.panelEl &&
      !t.background.panelEl.hidden &&
      typeof t.background._setOpen === 'function') {
    t.background._setOpen(false);
  }
  if (except !== 'shape' && t.shape && t.shape.panelEl &&
      !t.shape.panelEl.hidden &&
      typeof t.shape._setOpen === 'function') {
    t.shape._setOpen(false);
  }
  if (except !== 'photo' && t.photo && t.photo.panelEl &&
      !t.photo.panelEl.hidden &&
      typeof t.photo._setOpen === 'function') {
    t.photo._setOpen(false);
  }
};

const STICKER_CATEGORIES = [
  {
    id: 'animali',
    label: 'Animali',
    icon: 'paw-print',
    stickers: ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐙','🦋','🐢','🦄']
  },
  {
    id: 'cibo',
    label: 'Cibo',
    icon: 'pizza',
    stickers: ['🍕','🍔','🍟','🌮','🍩','🍪','🎂','🍰','🧁','🍭','🍬','🍫','🍓','🍉','🍦','🧃','🍿','🥞']
  },
  {
    id: 'cuori',
    label: 'Cuori',
    icon: 'heart',
    stickers: ['💖','💝','💘','💗','💓','💞','💕','❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💫','⭐']
  },
  {
    id: 'magia',
    label: 'Magia',
    icon: 'sparkle',
    stickers: ['✨','🌟','💫','⭐','🌈','🦄','🧚','🧙‍♀️','🔮','🌙','☀️','🌸','🌺','🌻','🌼','💐','🍀','🌿']
  },
  {
    id: 'festa',
    label: 'Festa',
    icon: 'confetti',
    stickers: ['🎉','🎊','🎈','🎁','🎀','🏆','🥇','🎖️','🎗️','🪅','🎆','🎇','🧨','🎠','🎡','🎢','🎪','🎭']
  },
  {
    id: 'natura',
    label: 'Natura',
    icon: 'globe',
    stickers: ['🌍','🌊','🏔️','🌋','🌅','🌄','🦋','🐝','🌞','🌝','🍄','🌲','🌴','🌵','🎋','🎍','🍁','🍂']
  }
];

const KIT_PANEL_PIECES = ['hero', 'sidekick', 'garland', 'tall', 'corner', 'scatter-1', 'scatter-2', 'scatter-3', 'ground'];
const KIT_PIECE_LABELS = {
  hero: 'Protagonista',
  sidekick: 'Amico',
  garland: 'Festone',
  tall: 'Pezzo alto',
  corner: 'Angolo',
  'scatter-1': 'Decorazione 1',
  'scatter-2': 'Decorazione 2',
  'scatter-3': 'Decorazione 3',
  ground: 'Prato'
};

const STICKER_DRAG_START_PX = 6;
const STICKER_TAP_SLOP_PX = 16;

function swallowClick(event) {
  event.stopImmediatePropagation();
  event.preventDefault();
}

window.tools.sticker = {
  buttonEl: null,
  panelEl: null,
  _docClickHandler: null,
  _dragPreviewEl: null,
  _clickGuardTimer: null,

  /**
   * Adds the sticker button to the toolbar and builds the hidden sticker panel.
   * Idempotent: previous instances are removed.
   */
  init() {
    this.destroy();

    const toolbar = document.getElementById('toolbar');
    if (!toolbar) return;

    // svuota eventuale contenuto residuo
    toolbar.textContent = '';

    // bottone
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn ui-sticker';
    btn.dataset.tool = 'sticker';
    btn.title = 'Sticker';
    btn.innerHTML =
      buildToolButtonContent('sticker', 'Sticker');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePanel();
    });
    toolbar.appendChild(btn);
    this.buttonEl = btn;

    // pannello
    const panel = document.createElement('div');
    panel.id = 'panel-sticker';
    panel.hidden = true;
    panel.innerHTML = this._buildPanelHTML();
    window.MobileShell.decorateSheet(panel, () => this._setOpen(false));
    panel.addEventListener('click', (e) => e.stopPropagation());
    toolbar.appendChild(panel);
    this.panelEl = panel;

    this._bindPanelEvents();

    // click esterno chiude il pannello
    this._docClickHandler = () => {
      if (this.panelEl && !this.panelEl.hidden) {
        this._setOpen(false);
      }
    };
    document.addEventListener('click', this._docClickHandler);
  },

  /**
   * Rimuove bottone, pannello e listener globali.
   */
  destroy() {
    this._cancelDrag();
    if (this.buttonEl) {
      this.buttonEl.remove();
      this.buttonEl = null;
    }
    if (this.panelEl) {
      this.panelEl.remove();
      this.panelEl = null;
    }
    if (this._docClickHandler) {
      document.removeEventListener('click', this._docClickHandler);
      this._docClickHandler = null;
    }
  },

  togglePanel() {
    if (!this.panelEl) return;
    this._setOpen(this.panelEl.hidden);
  },

  _setOpen(open) {
    if (!this.panelEl || !this.buttonEl) return;
    if (!open) this._cancelDrag();
    this.panelEl.hidden = !open;
    this.buttonEl.classList.toggle('active', open);
    if (open) window.tools.closeAllExcept('sticker');
    window.MobileShell.syncSheetInset();
  },

  _buildPanelHTML() {
    const kits = this._orderedKits();
    const activeKitId = kits.length && kits[0].id === window.APP_STATE.kitId ? kits[0].id : null;

    const kitTabs = kits.map(kit => `
      <button type="button"
              class="sticker-tab sticker-tab-kit${kit.id === activeKitId ? ' active' : ''}"
              data-kit="${kit.id}"
              data-cat="kit-${kit.id}"
              title="${kit.label}">
        <img src="${window.ThemeKits.pieceSrc(kit.id, 'hero')}" alt="">
      </button>
    `).join('');

    const emojiTabs = STICKER_CATEGORIES.map((cat, i) => `
      <button type="button"
              class="sticker-tab ${i === 0 && !activeKitId ? 'active' : ''}"
              data-cat="${cat.id}"
              title="${cat.label}">
        ${window.UiIcons.svg(cat.icon)}
      </button>
    `).join('');

    const kitGrids = kits.map(kit => `
      <div class="sticker-grid sticker-grid-kit" data-cat="kit-${kit.id}"${kit.id === activeKitId ? '' : ' hidden'}>
        ${this._buildKitItemsHTML(kit)}
      </div>
    `).join('');

    const emojiGrids = STICKER_CATEGORIES.map((cat, i) => `
      <div class="sticker-grid" data-cat="${cat.id}"${i === 0 && !activeKitId ? '' : ' hidden'}>
        ${cat.stickers.map(s =>
          `<button type="button" class="sticker-item" data-emoji="${s}">${s}</button>`
        ).join('')}
      </div>
    `).join('');

    return `
      <div class="sticker-tabs">${kitTabs}${emojiTabs}</div>
      <div class="sticker-grids">${kitGrids}${emojiGrids}</div>
    `;
  },

  _orderedKits() {
    const currentKitId = window.APP_STATE.kitId;
    return window.ThemeKits.availableKits()
      .sort((a, b) => (b.id === currentKitId) - (a.id === currentKitId));
  },

  _buildKitItemsHTML(kit) {
    const pieces = KIT_PANEL_PIECES.map(piece => `
      <button type="button" class="sticker-item sticker-item-piece" data-kit-piece="${piece}" title="${KIT_PIECE_LABELS[piece]}" aria-label="${KIT_PIECE_LABELS[piece]}">
        <img src="${window.ThemeKits.pieceSrc(kit.id, piece)}" alt="" draggable="false">
      </button>
    `).join('');

    const letterings = window.ThemeKits.letteringPresets(kit.id).map((text, i) => `
      <button type="button" class="sticker-item sticker-item-lettering" data-lettering="${text}" data-lettering-index="${i}" title="${text}">
        <span class="sticker-ribbon">${text}</span>
      </button>
    `).join('');

    const badge = `
      <button type="button" class="sticker-item sticker-item-badge" data-badge title="Medaglia" style="--ui-kit-accent: ${kit.accent}">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="44"></circle>
          <text x="50" y="68" text-anchor="middle" font-size="56" font-weight="700">5</text>
        </svg>
      </button>
    `;

    return pieces + letterings + badge;
  },

  _bindPanelEvents() {
    const panel = this.panelEl;
    if (!panel) return;

    // tab → mostra la griglia corrispondente
    panel.querySelectorAll('.sticker-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const catId = tab.dataset.cat;
        panel.querySelectorAll('.sticker-tab').forEach(t => {
          t.classList.toggle('active', t === tab);
        });
        panel.querySelectorAll('.sticker-grid').forEach(g => {
          g.hidden = g.dataset.cat !== catId;
        });
      });
    });

    panel.querySelectorAll('.sticker-item').forEach(item => {
      item.addEventListener('click', () => this._insertItem(item));
      item.addEventListener('dragstart', (event) => event.preventDefault());
      PointerDrag.attach(item, {
        shouldStart: (event, delta) => this._shouldStartDrag(item, event, delta),
        onStart: () => {
          window.editor._blurActiveTextContent();
          this._createDragPreview(item);
        },
        onMove: ({ clientX, clientY }) => {
          this._dragPreviewEl.style.left = `${clientX}px`;
          this._dragPreviewEl.style.top = `${clientY}px`;
        },
        onEnd: (event, delta) => {
          this._removeDragPreview();
          this._releaseItem(item, event, delta);
        },
        onCancel: () => this._removeDragPreview(),
      });
    });
  },

  _shouldStartDrag(item, { pointerType }, { dx, dy }) {
    const panel = this.panelEl;
    if (!panel || panel.hidden || !panel.contains(item)) return false;
    if (Math.hypot(dx, dy) < STICKER_DRAG_START_PX) return false;
    if (pointerType === 'mouse') return true;
    const scrollsSideways = window.LayoutMode.getMode() === 'mobile';
    return scrollsSideways ? Math.abs(dy) > Math.abs(dx) : Math.abs(dx) > Math.abs(dy);
  },

  _createDragPreview(item) {
    const preview = document.createElement('div');
    preview.className = item.className;
    preview.classList.replace('sticker-item', 'sticker-drag-preview');
    preview.setAttribute('aria-hidden', 'true');
    preview.style.width = `${item.offsetWidth}px`;
    preview.style.height = `${item.offsetHeight}px`;
    preview.style.setProperty('--ui-kit-accent', item.style.getPropertyValue('--ui-kit-accent'));
    preview.append(...item.cloneNode(true).childNodes);
    document.body.appendChild(preview);
    this._dragPreviewEl = preview;
  },

  _removeDragPreview() {
    this._dragPreviewEl.remove();
    this._dragPreviewEl = null;
  },

  _cancelDrag() {
    if (this._dragPreviewEl) PointerDrag.cancelActive();
  },

  _releaseItem(item, { clientX, clientY }, { dx, dy }) {
    if (item.contains(document.elementFromPoint(clientX, clientY))) return;
    const point = window.editor.sheetPointFromClient(clientX, clientY);
    if (!point && Math.hypot(dx, dy) <= STICKER_TAP_SLOP_PX) return;
    this._swallowReleaseClick();
    if (point) this._insertItem(item, point);
  },

  _swallowReleaseClick() {
    clearTimeout(this._clickGuardTimer);
    window.addEventListener('click', swallowClick, { capture: true, once: true });
    this._clickGuardTimer = setTimeout(() => window.removeEventListener('click', swallowClick, true), 0);
  },

  _insertItem(item, placement) {
    const editor = window.editor;
    if (!editor) return;
    const placementArgs = placement ? [placement] : [];
    if (item.dataset.kitPiece) {
      const kitId = item.closest('.sticker-grid-kit').dataset.cat.slice('kit-'.length);
      editor.addKitPiece(kitId, item.dataset.kitPiece, ...placementArgs);
    } else if (item.dataset.lettering) {
      const index = Number(item.dataset.letteringIndex);
      editor.addLettering(item.dataset.lettering, index % 2 ? 'pill' : 'ribbon', index, ...placementArgs);
    } else if (item.hasAttribute('data-badge')) {
      editor.addAgeBadge(window.APP_STATE.age || 5, ...placementArgs);
    } else if (typeof editor.addSticker === 'function') {
      editor.addSticker(item.dataset.emoji || item.textContent.trim(), ...placementArgs);
    }
  }
};

/* =========================================================
   Tool TESTO LIBERO
   ========================================================= */

const TEXT_FONTS = [
  { name: 'Baloo 2',          family: "'Baloo 2', sans-serif" },
  { name: 'Patrick Hand',     family: "'Patrick Hand', cursive" },
  { name: 'Caveat',           family: "'Caveat', cursive" },
  { name: 'Schoolbell',       family: "'Schoolbell', cursive" },
  { name: 'Fredoka One',      family: "'Fredoka One', cursive" },
  { name: 'Bangers',          family: "'Bangers', cursive" },
  { name: 'Permanent Marker', family: "'Permanent Marker', cursive" },
  { name: 'Pacifico',         family: "'Pacifico', cursive" },
  { name: 'Princess Sofia',   family: "'Princess Sofia', cursive" },
  { name: 'Sarina',           family: "'Sarina', cursive" },
  { name: 'Quicksand',        family: "'Quicksand', sans-serif" }
];

const TEXT_COLORS = [
  '#2A2438', '#FFFFFF', '#FF6B9D', '#C77DFF',
  '#6BAEFF', '#5ECFB1', '#FFD93D', '#FF9A3C',
  '#FF3B5C', '#9B59B6', '#3498DB', '#2ECC71',
  '#F1C40F', '#E67E22', '#34495E', '#95A5A6'
];

window.tools.text = {
  buttonEl: null,
  panelEl: null,
  active: false,
  editOnly: false,
  _docClickHandler: null,

  /**
   * Adds the text button to the toolbar and builds the hidden text panel. Idempotent.
   */
  init() {
    this.destroy();

    const toolbar = document.getElementById('toolbar');
    if (!toolbar) return;

    if (!window.APP_STATE.currentTextSettings) {
      window.APP_STATE.currentTextSettings = {
        font: 'Baloo 2', size: 24, color: '#2A2438', bold: false, italic: false
      };
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn ui-sticker';
    btn.dataset.tool = 'text';
    btn.title = 'Aggiungi testo';
    btn.innerHTML =
      buildToolButtonContent('text-aa', 'Testo');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleActive();
    });
    toolbar.appendChild(btn);
    this.buttonEl = btn;

    const panel = document.createElement('div');
    panel.id = 'panel-text';
    panel.hidden = true;
    panel.innerHTML = this._buildPanelHTML();
    window.MobileShell.decorateSheet(panel, () => this._setActive(false));
    // i click dentro al pannello non devono propagare
    panel.addEventListener('click', (e) => e.stopPropagation());
    panel.addEventListener('mousedown', (e) => e.stopPropagation());
    toolbar.appendChild(panel);
    this.panelEl = panel;

    this._bindPanelEvents();
    this.syncPanel();

    // chiusura del tool al click fuori (canvas, panel e button
    // sono esclusi: il canvas serve a creare/selezionare testi)
    this._docClickHandler = (e) => {
      if (!this.active) return;
      const canvas = document.getElementById('card-canvas');
      if (this.panelEl && this.panelEl.contains(e.target)) return;
      if (this.buttonEl && this.buttonEl.contains(e.target)) return;
      if (canvas && canvas.contains(e.target)) return;
      this._setActive(false);
    };
    document.addEventListener('click', this._docClickHandler);
  },

  /**
   * Rimuove bottone, pannello e listener globali.
   */
  destroy() {
    if (this.buttonEl) { this.buttonEl.remove(); this.buttonEl = null; }
    if (this.panelEl)  { this.panelEl.remove();  this.panelEl  = null; }
    if (this._docClickHandler) {
      document.removeEventListener('click', this._docClickHandler);
      this._docClickHandler = null;
    }
    const canvas = document.getElementById('card-canvas');
    if (canvas) canvas.classList.remove('text-tool-active');
    this.active = false;
    this.editOnly = false;
  },

  toggleActive() {
    this._setActive(!this.active);
  },

  /**
   * Opens the text panel to edit the selected text: a tap on the empty sheet closes it instead of adding a text.
   * Leaves an already open panel in its current mode.
   */
  openForEditing() {
    if (this.active) return;
    this._setActive(true, { editOnly: true });
  },

  _setActive(active, { editOnly = false } = {}) {
    this.active = active;
    this.editOnly = active && editOnly;
    if (this.buttonEl) this.buttonEl.classList.toggle('active', active);
    if (this.panelEl)  this.panelEl.hidden = !active;
    const canvas = document.getElementById('card-canvas');
    if (canvas) canvas.classList.toggle('text-tool-active', active && !this.editOnly);
    if (active) window.tools.closeAllExcept('text');
    window.MobileShell.syncSheetInset();
  },

  _buildPanelHTML() {
    const fonts = TEXT_FONTS.map(f => `
      <button type="button"
              class="font-btn"
              data-font="${f.name}"
              style="font-family:${f.family}">
        ${f.name}
      </button>
    `).join('');

    const swatches = TEXT_COLORS.map(c => `
      <button type="button"
              class="color-swatch"
              data-color="${c}"
              style="background:${c}"
              title="${c}"></button>
    `).join('');

    return `
      <div class="panel-section">
        <div class="panel-section-title">Font</div>
        <div class="font-grid">${fonts}</div>
      </div>
      <div class="panel-section">
        <div class="panel-section-title">
          Dimensione <span class="size-value">24</span>px
        </div>
        <input type="range" class="size-slider"
               min="12" max="72" step="1" value="24" />
      </div>
      <div class="panel-section">
        <div class="panel-section-title">Colore</div>
        <div class="color-grid">${swatches}</div>
        <input type="color" class="color-picker" value="#2A2438" />
      </div>
      <div class="panel-section style-buttons">
        <button type="button" class="style-btn bold-btn" title="Grassetto"><b>B</b></button>
        <button type="button" class="style-btn italic-btn" title="Corsivo"><i>I</i></button>
      </div>
    `;
  },

  _bindPanelEvents() {
    const panel = this.panelEl;
    if (!panel) return;

    // font
    panel.querySelectorAll('.font-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._updateSetting({ font: btn.dataset.font });
      });
    });

    // dimensione
    const slider = panel.querySelector('.size-slider');
    const sizeValueEl = panel.querySelector('.size-value');
    if (slider) {
      slider.addEventListener('input', () => {
        const size = parseInt(slider.value, 10) || 24;
        if (sizeValueEl) sizeValueEl.textContent = String(size);
        this._updateSetting({ size });
      });
    }

    // pallini colore
    panel.querySelectorAll('.color-swatch').forEach(sw => {
      sw.addEventListener('click', () => {
        this._updateSetting({ color: sw.dataset.color });
      });
    });

    // color picker libero
    const colorPicker = panel.querySelector('.color-picker');
    if (colorPicker) {
      colorPicker.addEventListener('input', () => {
        this._updateSetting({ color: colorPicker.value });
      });
    }

    // grassetto / corsivo
    const boldBtn = panel.querySelector('.bold-btn');
    if (boldBtn) {
      boldBtn.addEventListener('click', () => {
        const cur = window.APP_STATE.currentTextSettings || {};
        this._updateSetting({ bold: !cur.bold });
      });
    }
    const italicBtn = panel.querySelector('.italic-btn');
    if (italicBtn) {
      italicBtn.addEventListener('click', () => {
        const cur = window.APP_STATE.currentTextSettings || {};
        this._updateSetting({ italic: !cur.italic });
      });
    }
  },

  /**
   * Aggiorna currentTextSettings e, se c'è un elemento testo
   * selezionato, propaga il cambio al DOM e all'array.
   */
  _updateSetting(partial) {
    const cur = window.APP_STATE.currentTextSettings || {
      font: 'Baloo 2', size: 24, color: '#2A2438', bold: false, italic: false
    };
    Object.assign(cur, partial);
    window.APP_STATE.currentTextSettings = cur;

    if (window.APP_STATE.selectedTextId &&
        window.editor &&
        typeof window.editor.updateSelectedTextElement === 'function') {
      window.editor.updateSelectedTextElement(partial);
    }

    this.syncPanel();
  },

  /**
   * Allinea i controlli del pannello ai valori in
   * APP_STATE.currentTextSettings. Chiamato dopo ogni cambio
   * e quando si seleziona un elemento esistente.
   */
  syncPanel() {
    const panel = this.panelEl;
    if (!panel) return;
    const s = window.APP_STATE.currentTextSettings || {
      font: 'Baloo 2', size: 24, color: '#2A2438', bold: false, italic: false
    };

    panel.querySelectorAll('.font-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.font === s.font);
    });

    const slider = panel.querySelector('.size-slider');
    if (slider) slider.value = String(s.size);
    const sizeValueEl = panel.querySelector('.size-value');
    if (sizeValueEl) sizeValueEl.textContent = String(s.size);

    const curColor = (s.color || '').toLowerCase();
    panel.querySelectorAll('.color-swatch').forEach(sw => {
      sw.classList.toggle('selected',
        (sw.dataset.color || '').toLowerCase() === curColor);
    });
    const colorPicker = panel.querySelector('.color-picker');
    if (colorPicker) colorPicker.value = s.color;

    const boldBtn = panel.querySelector('.bold-btn');
    if (boldBtn) boldBtn.classList.toggle('active', !!s.bold);
    const italicBtn = panel.querySelector('.italic-btn');
    if (italicBtn) italicBtn.classList.toggle('active', !!s.italic);
  }
};

/* =========================================================
   Tool WASHI TAPE
   ========================================================= */

// contatore globale per id univoci dei pattern SVG nelle preview
let __TAPE_PREVIEW_SEED = 0;

window.tools.tape = {
  buttonEl: null,
  panelEl: null,
  popupEl: null,
  active: false,
  selectedTapeId: null,
  _startIndicatorEl: null,
  _docClickHandler: null,
  _canvasClickHandler: null,

  /**
   * Adds the tape button to the toolbar and builds the hidden tape panel. Idempotent.
   */
  init() {
    this.destroy();

    const toolbar = document.getElementById('toolbar');
    if (!toolbar) return;

    if (typeof window.APP_STATE.currentTapeType !== 'number') {
      window.APP_STATE.currentTapeType = 0;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn ui-sticker';
    btn.dataset.tool = 'tape';
    btn.title = 'Nastro';
    btn.innerHTML =
      buildToolButtonContent('tape', 'Nastro');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleActive();
    });
    toolbar.appendChild(btn);
    this.buttonEl = btn;

    const panel = document.createElement('div');
    panel.id = 'panel-tape';
    panel.hidden = true;
    panel.innerHTML = this._buildPanelHTML();
    window.MobileShell.decorateSheet(panel, () => this._setActive(false));
    panel.addEventListener('click',     (e) => e.stopPropagation());
    panel.addEventListener('mousedown', (e) => e.stopPropagation());
    toolbar.appendChild(panel);
    this.panelEl = panel;

    this._bindPanelEvents();
    this._syncPanelSelection();

    this._attachCanvasHandler();

    this._docClickHandler = (e) => {
      // chiudi popup se click fuori dal popup e fuori da un altro tape
      if (this.popupEl && !this.popupEl.contains(e.target)) {
        const onTape = e.target.closest && e.target.closest('.tape-el');
        if (!onTape) this._closePopup();
      }

      if (!this.active) return;
      const canvas = document.getElementById('card-canvas');
      if (this.panelEl  && this.panelEl.contains(e.target))  return;
      if (this.buttonEl && this.buttonEl.contains(e.target)) return;
      if (canvas        && canvas.contains(e.target))        return;
      if (this.popupEl  && this.popupEl.contains(e.target))  return;
      this._setActive(false);
    };
    document.addEventListener('click', this._docClickHandler);
  },

  /**
   * Rimuove bottone, pannello, popup e listener.
   */
  destroy() {
    if (this.buttonEl) { this.buttonEl.remove(); this.buttonEl = null; }
    if (this.panelEl)  { this.panelEl.remove();  this.panelEl  = null; }
    this._closePopup();
    this._removeStartIndicator();
    if (this._docClickHandler) {
      document.removeEventListener('click', this._docClickHandler);
      this._docClickHandler = null;
    }
    const canvas = document.getElementById('card-canvas');
    if (canvas) canvas.classList.remove('tape-tool-active');
    this.active = false;
  },

  toggleActive() {
    this._setActive(!this.active);
  },

  _setActive(active) {
    this.active = active;
    if (this.buttonEl) this.buttonEl.classList.toggle('active', active);
    if (this.panelEl)  this.panelEl.hidden = !active;
    const canvas = document.getElementById('card-canvas');
    if (canvas) canvas.classList.toggle('tape-tool-active', active);
    if (!active) {
      this._removeStartIndicator();
      window.APP_STATE.tapeInProgress = null;
    }
    if (active) window.tools.closeAllExcept('tape');
    window.MobileShell.syncSheetInset();
  },

  _buildPanelHTML() {
    const previews = [];
    for (let i = 0; i < 8; i++) {
      previews.push(`
        <button type="button"
                class="tape-preview"
                data-tipo="${i}"
                title="Tape ${i + 1}">
          ${this._buildTapeSVG(i, 120, 28, 4)}
        </button>
      `);
    }
    return `
      <div class="tape-panel-title">
        Scegli un tape, poi clicca due punti sul biglietto
      </div>
      <div class="tape-preview-grid">
        ${previews.join('')}
      </div>
    `;
  },

  /**
   * Genera markup SVG riusabile per anteprime tape.
   */
  _buildTapeSVG(tipo, w, h, rx) {
    const pid = `tprev-${++__TAPE_PREVIEW_SEED}`;
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
        <defs>${window.editor._buildTapePatternDef(pid, tipo)}</defs>
        <rect width="${w}" height="${h}" rx="${rx || 0}" fill="url(#${pid})"/>
      </svg>
    `;
  },

  _bindPanelEvents() {
    if (!this.panelEl) return;
    this.panelEl.querySelectorAll('.tape-preview').forEach(p => {
      p.addEventListener('click', () => {
        const tipo = parseInt(p.dataset.tipo, 10) | 0;
        window.APP_STATE.currentTapeType = tipo;
        this._syncPanelSelection();
      });
    });
  },

  _syncPanelSelection() {
    if (!this.panelEl) return;
    const cur = window.APP_STATE.currentTapeType | 0;
    this.panelEl.querySelectorAll('.tape-preview').forEach(p => {
      p.classList.toggle('selected', (parseInt(p.dataset.tipo, 10) | 0) === cur);
    });
  },

  /**
   * Attacca al canvas il listener che gestisce il piazzamento
   * dei due punti del tape. Idempotente via flag sul canvas.
   */
  _attachCanvasHandler() {
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    if (canvas._tapeCanvasHandlerAttached) return;
    canvas._tapeCanvasHandlerAttached = true;

    canvas.addEventListener('click', (e) => {
      if (!this.active) return;
      // ignora click su tape esistenti (li gestisce il rect handler)
      if (e.target && e.target.classList &&
          e.target.classList.contains('tape-strip')) return;
      // solo click diretti sul canvas (non sui figli)
      if (e.target !== canvas) return;

      const rect = canvas.getBoundingClientRect();
      const xPct = rect.width  ? ((e.clientX - rect.left) / rect.width)  * 100 : 50;
      const yPct = rect.height ? ((e.clientY - rect.top)  / rect.height) * 100 : 50;

      if (!window.APP_STATE.tapeInProgress) {
        // PRIMO CLICK: salva punto A e mostra pallino
        window.APP_STATE.tapeInProgress = { x1: xPct, y1: yPct };
        this._showStartIndicator(xPct, yPct);
        return;
      }

      // SECONDO CLICK: crea il tape
      const a = window.APP_STATE.tapeInProgress;
      const dx = xPct - a.x1;
      const dy = yPct - a.y1;
      // distanza in % — se troppo corta, ignora e azzera
      if ((dx * dx + dy * dy) < 0.3) {
        this._removeStartIndicator();
        window.APP_STATE.tapeInProgress = null;
        return;
      }

      const id = 'tp_' + Date.now().toString(36) + '_' +
                 Math.random().toString(36).slice(2, 7);
      const tape = {
        id,
        x1: a.x1, y1: a.y1,
        x2: xPct, y2: yPct,
        tipo: window.APP_STATE.currentTapeType | 0
      };
      if (!Array.isArray(window.APP_STATE.tapes)) {
        window.APP_STATE.tapes = [];
      }
      window.APP_STATE.tapes.push(tape);
      if (window.editor && typeof window.editor.renderTape === 'function') {
        window.editor.renderTape(tape);
      }
      this._removeStartIndicator();
      window.APP_STATE.tapeInProgress = null;
    });
  },

  _showStartIndicator(xPct, yPct) {
    this._removeStartIndicator();
    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    const dot = document.createElement('div');
    dot.className = 'tape-point-indicator';
    dot.style.left = xPct + '%';
    dot.style.top  = yPct + '%';
    canvas.appendChild(dot);
    this._startIndicatorEl = dot;
  },

  _removeStartIndicator() {
    if (this._startIndicatorEl) {
      this._startIndicatorEl.remove();
      this._startIndicatorEl = null;
    }
  },

  /**
   * Seleziona un tape esistente, evidenziandolo e mostrando
   * il popup con le 8 anteprime tipo e il bottone elimina.
   */
  _selectTape(id, clientX, clientY) {
    this._closePopup();
    if (window.editor) window.editor._clearSelectionExcept('tapes');
    this.selectedTapeId = id;

    const canvas = document.getElementById('card-canvas');
    if (!canvas) return;
    if (window.SelectionLayer) window.SelectionLayer.show('tapes', id);

    canvas.querySelectorAll('.tape-el').forEach(el => {
      el.classList.toggle('selected', el.dataset.tapeId === id);
    });

    const popup = document.createElement('div');
    popup.id = 'tape-popup';
    popup.innerHTML = this._buildPopupHTML(id);
    if (!window.LayoutMode.isMobile()) {
      popup.style.left = clientX + 'px';
      popup.style.top  = clientY + 'px';
    }
    popup.addEventListener('click',     (e) => e.stopPropagation());
    popup.addEventListener('mousedown', (e) => e.stopPropagation());
    window.MobileShell.decorateSheet(popup, () => this._closePopup());

    document.body.appendChild(popup);
    this.popupEl = popup;

    this._bindPopupEvents();
    window.MobileShell.syncSheetInset();
  },

  _buildPopupHTML(id) {
    const tape = (window.APP_STATE.tapes || []).find(t => t.id === id);
    const cur = tape ? (tape.tipo | 0) : 0;
    let dots = '';
    for (let i = 0; i < 8; i++) {
      dots += `
        <button type="button"
                class="tape-popup-type${i === cur ? ' selected' : ''}"
                data-tipo="${i}"
                title="Tape ${i + 1}">
          ${this._buildTapeSVG(i, 22, 22, 11)}
        </button>
      `;
    }
    return `
      <div class="tape-popup-types">${dots}</div>
      <button type="button" class="tape-popup-delete" title="Elimina" aria-label="Elimina">${window.UiIcons.svg('trash')}</button>
    `;
  },

  _bindPopupEvents() {
    if (!this.popupEl) return;
    this.popupEl.querySelectorAll('.tape-popup-type').forEach(b => {
      b.addEventListener('click', () => {
        if (!this.selectedTapeId) return;
        const tipo = parseInt(b.dataset.tipo, 10) | 0;
        if (window.editor && typeof window.editor.updateTapeType === 'function') {
          window.editor.updateTapeType(this.selectedTapeId, tipo);
        }
        // mantieni il tape selezionato dopo il re-render
        const canvas = document.getElementById('card-canvas');
        if (canvas) {
          canvas.querySelectorAll('.tape-el').forEach(el => {
            el.classList.toggle('selected',
              el.dataset.tapeId === this.selectedTapeId);
          });
        }
        this.popupEl.querySelectorAll('.tape-popup-type').forEach(x => {
          x.classList.toggle('selected',
            (parseInt(x.dataset.tipo, 10) | 0) === tipo);
        });
      });
    });

    const delBtn = this.popupEl.querySelector('.tape-popup-delete');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        if (!this.selectedTapeId) return;
        if (window.editor && typeof window.editor.removeTape === 'function') {
          window.editor.removeTape(this.selectedTapeId);
        }
        this._closePopup();
      });
    }
  },

  _closePopup() {
    if (this.popupEl) {
      this.popupEl.remove();
      this.popupEl = null;
      window.MobileShell.syncSheetInset();
    }
    this.selectedTapeId = null;
    const shownSelection = window.SelectionLayer && window.SelectionLayer.current();
    if (shownSelection && shownSelection.kind === 'tapes') window.SelectionLayer.hide();
    const canvas = document.getElementById('card-canvas');
    if (canvas) {
      canvas.querySelectorAll('.tape-el.selected')
        .forEach(el => el.classList.remove('selected'));
    }
  }
};

/* =========================================================
   Tool COLORE — Secchiello (zone SVG) + Pennello (canvas 2D)
   ========================================================= */

const COLOR_PALETTE_20 = [
  '#FF3B5C', '#FF6B9D', '#FFB8D4', '#C77DFF',
  '#9B59B6', '#6BAEFF', '#3498DB', '#2980B9',
  '#5ECFB1', '#2ECC71', '#16A085', '#A8E6D1',
  '#FFD93D', '#F1C40F', '#FF9A3C', '#E67E22',
  '#2A2438', '#34495E', '#95A5A6', '#FFFFFF'
];

window.tools.color = {
  buttonEl: null,
  panelEl: null,
  barEl: null,
  active: false,
  collapsed: false,
  activeTab: 'brush',
  _docClickHandler: null,
  _bucketClickHandler: null,
  _currentStroke: null,
  _drawing: false,

  /**
   * Adds the color button to the toolbar, builds the two-tab panel (bucket / brush)
   * and wires the listeners on #card-canvas and #brush-canvas.
   */
  init() {
    this.destroy();

    const toolbar = document.getElementById('toolbar');
    if (!toolbar) return;

    if (typeof window.APP_STATE.currentColor !== 'string') {
      window.APP_STATE.currentColor = '#FF6B9D';
    }
    if (typeof window.APP_STATE.currentBrushSize !== 'number') {
      window.APP_STATE.currentBrushSize = 10;
    }

    // bottone toolbar
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn ui-sticker';
    btn.dataset.tool = 'color';
    btn.title = 'Colore e pennello';
    btn.innerHTML =
      buildToolButtonContent('paint-brush', 'Colore');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleActive();
    });
    toolbar.appendChild(btn);
    this.buttonEl = btn;

    // pannello
    const panel = document.createElement('div');
    panel.id = 'panel-color';
    panel.hidden = true;
    panel.innerHTML = this._buildPanelHTML();
    window.MobileShell.decorateSheet(panel, () => this._closeMenu());
    panel.addEventListener('click',     (e) => e.stopPropagation());
    panel.addEventListener('mousedown', (e) => e.stopPropagation());
    toolbar.appendChild(panel);
    this.panelEl = panel;
    this.barEl = this._buildBar();
    toolbar.appendChild(this.barEl);

    this._bindPanelEvents();
    this._syncPanelSelection();

    this._attachBucketHandler();
    this._attachBrushHandlers();

    // chiusura su click esterno
    this._docClickHandler = (e) => {
      if (!this.active || this.collapsed) return;
      const cardCanvas  = document.getElementById('card-canvas');
      const brushCanvas = document.getElementById('brush-canvas');
      if (this.panelEl   && this.panelEl.contains(e.target))   return;
      if (this.buttonEl  && this.buttonEl.contains(e.target))  return;
      if (cardCanvas     && cardCanvas.contains(e.target))     return;
      if (brushCanvas    && brushCanvas.contains(e.target))    return;
      if (!window.LayoutMode.isMobile() && e.target.closest && e.target.closest('.zoom-controls')) return;
      this._closeMenu();
    };
    document.addEventListener('click', this._docClickHandler);
  },

  /**
   * Rimuove bottone, pannello e listener.
   */
  destroy() {
    if (this.buttonEl) { this.buttonEl.remove(); this.buttonEl = null; }
    if (this.panelEl)  { this.panelEl.remove();  this.panelEl  = null; }
    if (this._docClickHandler) {
      document.removeEventListener('click', this._docClickHandler);
      this._docClickHandler = null;
    }
    // pulisci stato visivo
    const cardCanvas  = document.getElementById('card-canvas');
    const brushCanvas = document.getElementById('brush-canvas');
    if (cardCanvas)  cardCanvas.classList.remove('bucket-tab-active', 'brush-tab-active');
    if (brushCanvas) brushCanvas.classList.remove('brush-tab-active');
    if (this.barEl) { this.barEl.remove(); this.barEl = null; }
    this.active = false;
    this.collapsed = false;
    this._drawing = false;
    this._currentStroke = null;
  },

  toggleActive() {
    if (!this.active) this._setActive(true);
    else if (this.collapsed) this.expand();
    else this._closeMenu();
  },

  /**
   * Hides the panel and shows the colour bar, while the brush or the bucket stays on.
   */
  collapse() {
    if (this.active) this._setCollapsed(true);
  },

  /**
   * Shows the panel again in place of the colour bar. Does nothing when the bar is not visible.
   */
  expand() {
    if (this.collapsed) this._setCollapsed(false);
  },

  _closeMenu() {
    if (window.LayoutMode.isMobile()) this.collapse();
    else this._setActive(false);
  },

  _setCollapsed(collapsed) {
    const leavingEl = collapsed ? this.panelEl : this.barEl;
    const hadFocus = leavingEl.contains(document.activeElement);
    this.collapsed = collapsed;
    this._syncMenuVisibility();
    if (hadFocus) {
      const focusTarget = collapsed
        ? this.barEl.querySelector('.color-bar-swatch')
        : this.panelEl.querySelector('.color-tab.active');
      focusTarget.focus();
    }
    window.MobileShell.syncSheetInset();
  },

  _syncMenuVisibility() {
    if (this.panelEl) this.panelEl.hidden = !this.active || this.collapsed;
    if (this.barEl) this.barEl.hidden = !this.collapsed;
  },

  _setActive(active, tab) {
    const barHadFocus = Boolean(this.barEl) && this.barEl.contains(document.activeElement);
    this.active = active;
    this.collapsed = false;
    if (this.buttonEl) this.buttonEl.classList.toggle('active', active);
    this._syncMenuVisibility();
    if (barHadFocus) this.buttonEl.focus();

    if (active) {
      this._showTab(tab || this.activeTab || 'brush');
      window.tools.closeAllExcept('color');
    } else {
      this._applyTabState(); // rimuove le classi sul canvas
    }
    window.MobileShell.syncSheetInset();
  },

  _showTab(tab) {
    this.activeTab = tab;
    if (this.panelEl) {
      this.panelEl.querySelectorAll('.color-tab').forEach(b => {
        b.classList.toggle('active', b.dataset.tab === tab);
      });
      this.panelEl.querySelectorAll('.color-tab-content').forEach(c => {
        c.hidden = c.dataset.tab !== tab;
      });
    }
    this._syncBar();
    this._applyTabState();
  },

  _buildBar() {
    const bar = document.createElement('div');
    bar.id = 'color-bar';
    bar.hidden = true;
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Colore');
    const toolButtonMarkup = (tab, iconName, label) =>
      `<button type="button" class="color-bar-tool ui-sticker ui-sticker-icon-only" data-tab="${tab}" aria-label="${label}" aria-pressed="false">${window.UiIcons.svg(iconName)}</button>`;
    bar.innerHTML =
      '<button type="button" class="color-bar-swatch" aria-label="Cambia colore"></button>' +
      toolButtonMarkup('brush', 'paint-brush', 'Pennello') +
      toolButtonMarkup('bucket', 'paint-bucket', 'Secchiello') +
      '<button type="button" class="color-bar-done ui-sticker">Fine</button>';
    bar.addEventListener('click', (event) => event.stopPropagation());
    bar.addEventListener('mousedown', (event) => event.stopPropagation());
    bar.querySelector('.color-bar-swatch').addEventListener('click', () => this.expand());
    bar.querySelector('.color-bar-done').addEventListener('click', () => this._setActive(false));
    bar.querySelectorAll('.color-bar-tool').forEach((button) => {
      button.addEventListener('click', () => this._showTab(button.dataset.tab));
    });
    return bar;
  },

  _syncBar() {
    if (!this.barEl) return;
    this.barEl.querySelector('.color-bar-swatch').style.backgroundColor = window.APP_STATE.currentColor;
    this.barEl.querySelectorAll('.color-bar-tool').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.tab === this.activeTab));
    });
  },

  /**
   * Sincronizza le classi sul card-canvas e brush-canvas in
   * base a active+activeTab.
   */
  _applyTabState() {
    const cardCanvas  = document.getElementById('card-canvas');
    const brushCanvas = document.getElementById('brush-canvas');
    const bucketOn = this.active && this.activeTab === 'bucket';
    const brushOn  = this.active && this.activeTab === 'brush';
    if (cardCanvas)  cardCanvas.classList.toggle('bucket-tab-active', bucketOn);
    if (cardCanvas)  cardCanvas.classList.toggle('brush-tab-active',  brushOn);
    if (brushCanvas) brushCanvas.classList.toggle('brush-tab-active',  brushOn);
  },

  _buildPanelHTML() {
    const swatches = COLOR_PALETTE_20.map(c => `
      <button type="button"
              class="color-swatch-big"
              data-color="${c}"
              style="background:${c}"
              title="${c}"></button>
    `).join('');

    // identica per i due tab — generata 2 volte con namespace dei selettori CSS
    const paletteSection = (extraClass) => `
      <div class="panel-section">
        <div class="panel-section-title">Colore</div>
        <div class="color-palette ${extraClass}">${swatches}</div>
        <input type="color" class="color-picker color-picker-big" value="#FF6B9D" />
      </div>
    `;

    return `
      <div class="color-tabs">
        <button type="button" class="color-tab active" data-tab="brush" title="Pennello">
          ${window.UiIcons.svg('paint-brush')} <span>Pennello</span>
        </button>
        <button type="button" class="color-tab" data-tab="bucket" title="Secchiello">
          ${window.UiIcons.svg('paint-bucket')} <span>Secchiello</span>
        </button>
      </div>

      <div class="color-tab-content" data-tab="bucket" hidden>
        ${paletteSection('palette-bucket')}
        <div class="bucket-hint">
          Clicca una zona <b>colorabile</b> del biglietto
        </div>
      </div>

      <div class="color-tab-content" data-tab="brush">
        ${paletteSection('palette-brush')}
        <div class="panel-section">
          <div class="panel-section-title">
            Dimensione <span class="brush-size-value">10</span>px
          </div>
          <input type="range" class="brush-size-slider"
                 min="2" max="40" step="1" value="10" />
        </div>
        <button type="button" class="clear-strokes-btn">
          ${window.UiIcons.svg('eraser')} <span>Cancella tratti</span>
        </button>
      </div>
    `;
  },

  _bindPanelEvents() {
    const panel = this.panelEl;
    if (!panel) return;

    // tab switcher
    panel.querySelectorAll('.color-tab').forEach(tabBtn => {
      tabBtn.addEventListener('click', () => {
        this._showTab(tabBtn.dataset.tab);
      });
    });

    // palette colori (tutti i swatch, sia bucket che brush)
    panel.querySelectorAll('.color-swatch-big').forEach(sw => {
      sw.addEventListener('click', () => {
        window.APP_STATE.currentColor = sw.dataset.color;
        this._syncPanelSelection();
      });
    });

    // color picker liberi
    panel.querySelectorAll('.color-picker-big').forEach(p => {
      p.addEventListener('input', () => {
        window.APP_STATE.currentColor = p.value;
        this._syncPanelSelection();
      });
    });

    // slider dimensione pennello
    const slider = panel.querySelector('.brush-size-slider');
    const sizeValEl = panel.querySelector('.brush-size-value');
    if (slider) {
      slider.addEventListener('input', () => {
        const size = parseInt(slider.value, 10) || 10;
        window.APP_STATE.currentBrushSize = size;
        if (sizeValEl) sizeValEl.textContent = String(size);
      });
    }

    // pulisci tratti
    const clearBtn = panel.querySelector('.clear-strokes-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        const hasStrokes = Array.isArray(window.APP_STATE.brushStrokes) && window.APP_STATE.brushStrokes.length > 0;
        if (hasStrokes && window.editor && typeof window.editor.saveSnapshot === 'function') {
          window.editor.saveSnapshot();
        }
        window.APP_STATE.brushStrokes = [];
        if (window.editor && typeof window.editor.redrawBrush === 'function') {
          window.editor._patchLayerArrays();
          window.editor.redrawBrush();
        }
      });
    }
  },

  _syncPanelSelection() {
    if (!this.panelEl) return;
    const cur = (window.APP_STATE.currentColor || '').toLowerCase();
    this.panelEl.querySelectorAll('.color-swatch-big').forEach(sw => {
      sw.classList.toggle('selected',
        (sw.dataset.color || '').toLowerCase() === cur);
    });
    this.panelEl.querySelectorAll('.color-picker-big').forEach(p => {
      p.value = window.APP_STATE.currentColor;
    });
    this._syncBar();
  },

  /* -------- Secchiello: click su .colorable o flood fill su pixel ---------- */

  _attachBucketHandler() {
    const cardCanvas = document.getElementById('card-canvas');
    if (!cardCanvas) return;
    if (cardCanvas._bucketHandlerAttached) return;
    cardCanvas._bucketHandlerAttached = true;

    this._bucketClickHandler = (e) => {
      if (!this.active || this.activeTab !== 'bucket') return;
      const t = e.target;
      // PRIMA: prova il path-fill SVG su .colorable (per template curati)
      let zone = null;
      if (t && t.classList && t.classList.contains('colorable')) {
        zone = t;
      } else if (t && t.classList && t.classList.contains('shape-hit')) {
        zone = t.parentNode.querySelector('.colorable');
      } else if (t && typeof t.closest === 'function') {
        const filledItem = t.closest('.badge-el, .lettering-el');
        zone = t.closest('.colorable') || (filledItem && filledItem.querySelector('.colorable'));
      }
      if (zone && zone.id) {
        e.stopPropagation();
        if (window.editor && typeof window.editor.colorZone === 'function') {
          window.editor.colorZone(zone.id, window.APP_STATE.currentColor);
        }
        return;
      }

      // ALTRIMENTI: flood-fill su pixel del brush canvas, usando il disegno
      // sottostante come riferimento per i bordi. Limitato a 'coloring page'
      // (modalità Colora) — per gli altri tipi (biglietto/invito/ecc.) un
      // click fuori dalle .colorable non deve toccare lo sfondo.
      const tpl = window.APP_STATE && window.APP_STATE.template;
      if (!tpl || !tpl.isColoringPage) return;
      const brushCanvas = document.getElementById('brush-canvas');
      if (!brushCanvas || !brushCanvas.width || !brushCanvas.height) return;

      e.stopPropagation();
      const rect = brushCanvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width)  * brushCanvas.width;
      const y = ((e.clientY - rect.top)  / rect.height) * brushCanvas.height;
      const color = window.APP_STATE.currentColor || '#FF6B9D';
      this.floodFill(x, y, color);
    };
    cardCanvas.addEventListener('click', this._bucketClickHandler);
  },

  /* -------- Flood fill su pixel del brush canvas ---------- */

  /**
   * Avvia un flood fill sul brush canvas da (x, y) (in pixel del canvas)
   * col colore corrente. Registra l'operazione in APP_STATE.brushStrokes
   * come { type:'fill', x:nx, y:ny, color } per undo/redo/redraw.
   * @param {number} x  - pixel X relativo a brush-canvas
   * @param {number} y  - pixel Y relativo a brush-canvas
   * @param {string} color - colore CSS hex (#RRGGBB)
   */
  async floodFill(x, y, color) {
    if (window.editor && typeof window.editor.saveSnapshot === 'function') {
      window.editor.saveSnapshot();
    }
    const brushCanvas = document.getElementById('brush-canvas');
    if (!brushCanvas) return;
    const w = brushCanvas.width, h = brushCanvas.height;
    const px = Math.floor(x), py = Math.floor(y);
    if (px < 0 || px >= w || py < 0 || py >= h) return;

    const ref = await this._ensureReferenceCanvas();
    if (!ref) return;
    this._doFloodFill(brushCanvas, ref, px, py, color);

    // registra il fill nella history degli stroke per undo/resize/redraw
    if (Array.isArray(window.APP_STATE.brushStrokes)) {
      window.APP_STATE.brushStrokes.push({
        type: 'fill',
        x: px / w,
        y: py / h,
        color: color
      });
    }
  },

  /**
   * Operazione raw di flood fill sul brush canvas, usando il reference
   * canvas come mappa dei bordi. Non tocca state né history.
   * Chiamata sia dal click utente (via floodFill) sia dal redraw post-undo
   * (via editor._drawBrushStroke per fill type).
   * @private
   */
  _doFloodFill(brushCanvas, refCanvas, px, py, color) {
    const w = brushCanvas.width, h = brushCanvas.height;
    if (refCanvas.width !== w || refCanvas.height !== h) return;

    const refCtx = refCanvas.getContext('2d');
    const refData = refCtx.getImageData(0, 0, w, h).data;
    const brushCtx = brushCanvas.getContext('2d');
    const brushImg = brushCtx.getImageData(0, 0, w, h);
    const brushData = brushImg.data;

    // se il pixel di partenza è un bordo scuro, non fare nulla
    const startIdx = (py * w + px) * 4;
    if (this._isBorder(refData, startIdx)) return;

    const fill = this._parseColor(color);
    const visited = new Uint8Array(w * h);
    // stack-based BFS (evita overflow ricorsione su immagini grandi)
    const stack = [px, py];
    while (stack.length > 0) {
      const cy = stack.pop();
      const cx = stack.pop();
      const ci = cy * w + cx;
      if (visited[ci]) continue;
      visited[ci] = 1;
      const di = ci * 4;
      if (this._isBorder(refData, di)) continue;
      brushData[di]     = fill[0];
      brushData[di + 1] = fill[1];
      brushData[di + 2] = fill[2];
      brushData[di + 3] = fill[3];
      if (cx > 0)     stack.push(cx - 1, cy);
      if (cx < w - 1) stack.push(cx + 1, cy);
      if (cy > 0)     stack.push(cx, cy - 1);
      if (cy < h - 1) stack.push(cx, cy + 1);
    }
    brushCtx.putImageData(brushImg, 0, 0);
  },

  /**
   * True se il pixel (RGBA all'offset i di un'image data) è un "bordo":
   * scuro abbastanza da fermare l'espansione del flood fill.
   * @private
   */
  _isBorder(data, i) {
    const a = data[i + 3];
    if (a < 128) return false; // pixel trasparenti non sono bordi
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const lum = (r * 299 + g * 587 + b * 114) / 1000;
    return lum < 80;
  },

  /**
   * Converte un colore hex (#RGB o #RRGGBB) in tupla [r, g, b, 255].
   * @private
   */
  _parseColor(hex) {
    let s = String(hex || '#FF6B9D').replace('#', '');
    if (s.length === 3) s = s.split('').map(c => c + c).join('');
    const r = parseInt(s.slice(0, 2), 16) || 0;
    const g = parseInt(s.slice(2, 4), 16) || 0;
    const b = parseInt(s.slice(4, 6), 16) || 0;
    return [r, g, b, 255];
  },

  /**
   * Renderizza il template corrente come bitmap su un canvas offscreen
   * alle stesse dimensioni del brush canvas. Cache invalidata se le
   * dimensioni cambiano. Chiamata anche all'apertura dell'editor in
   * modalità coloring per pre-renderizzare (è async).
   */
  async _ensureReferenceCanvas() {
    const brushCanvas = document.getElementById('brush-canvas');
    if (!brushCanvas) return null;
    const w = brushCanvas.width, h = brushCanvas.height;
    if (!w || !h) return null;

    const tpl = window.APP_STATE && window.APP_STATE.template;
    const svgStr = tpl && tpl.svg;
    const cacheKey = (svgStr || '') + '|' + w + 'x' + h;
    if (this._refCanvas && this._refCacheKey === cacheKey) {
      return this._refCanvas;
    }

    const ref = document.createElement('canvas');
    ref.width = w;
    ref.height = h;
    const ctx = ref.getContext('2d');
    // sfondo bianco (le aree fuori dal disegno non bloccano il fill)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    if (!svgStr) {
      this._refCanvas = ref;
      this._refCacheKey = cacheKey;
      return ref;
    }

    // Forziamo width/height espliciti sull'SVG matching le dimensioni del
    // brush canvas. Senza questo, il browser renderizza l'SVG ad una taglia
    // arbitraria (default 300x150 o viewBox) e poi drawImage lo stira a w×h
    // IGNORANDO il preserveAspectRatio dell'SVG — risultato: la reference è
    // distorta, mentre l'SVG visibile sullo schermo (che ha width/height 100%
    // del card-canvas) usa preserveAspectRatio correttamente con letterbox.
    // Mismatch → click misallineati al disegno.
    const sized = this._svgWithSize(svgStr, w, h);

    return new Promise((resolve) => {
      const blob = new Blob([sized], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        try { ctx.drawImage(img, 0, 0, w, h); } catch {}
        URL.revokeObjectURL(url);
        this._refCanvas = ref;
        this._refCacheKey = cacheKey;
        resolve(ref);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        this._refCanvas = ref;
        this._refCacheKey = cacheKey;
        resolve(ref);
      };
      img.src = url;
    });
  },

  /**
   * Ritorna l'SVG con width="w" height="h" espliciti, e
   * preserveAspectRatio="xMidYMid meet" se mancante. Così la bitmap
   * renderizzata dal browser combacia esattamente con quella mostrata
   * a schermo nel card-canvas.
   * @private
   */
  _svgWithSize(svgStr, w, h) {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(svgStr, 'image/svg+xml');
      const svg = doc.documentElement;
      if (svg && svg.tagName.toLowerCase() === 'svg') {
        svg.setAttribute('width',  String(w));
        svg.setAttribute('height', String(h));
        if (!svg.getAttribute('preserveAspectRatio')) {
          svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        }
        return new XMLSerializer().serializeToString(svg);
      }
    } catch { /* fallback */ }
    return svgStr;
  },

  /* -------- Pennello: pointer events sul brush-canvas ---------- */

  _attachBrushHandlers() {
    const brushCanvas = document.getElementById('brush-canvas');
    if (!brushCanvas) return;
    if (brushCanvas._brushHandlersAttached) return;
    brushCanvas._brushHandlersAttached = true;

    const isBrush = () => this.active && this.activeTab === 'brush';

    const getNormCoords = (clientX, clientY) => {
      const rect = brushCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        x: (clientX - rect.left) / rect.width,
        y: (clientY - rect.top)  / rect.height
      };
    };

    const startStroke = (clientX, clientY) => {
      const p = getNormCoords(clientX, clientY);
      if (!p) return;
      this._currentStroke = {
        color: window.APP_STATE.currentColor || '#FF6B9D',
        size:  window.APP_STATE.currentBrushSize || 10,
        points: [p]
      };
      this._drawing = true;
      window.editor._previewBrushOnTop();
    };

    const addPoint = (clientX, clientY) => {
      if (!this._drawing || !this._currentStroke) return;
      const p = getNormCoords(clientX, clientY);
      if (!p) return;
      const prev = this._currentStroke.points[this._currentStroke.points.length - 1];
      this._currentStroke.points.push(p);

      // disegno incrementale dell'ultimo segmento
      const ctx = brushCanvas.getContext('2d');
      if (!ctx) return;
      ctx.lineCap  = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = this._currentStroke.color;
      ctx.lineWidth   = this._currentStroke.size;
      ctx.beginPath();
      ctx.moveTo(prev.x * brushCanvas.width, prev.y * brushCanvas.height);
      ctx.lineTo(p.x    * brushCanvas.width, p.y    * brushCanvas.height);
      ctx.stroke();
    };

    const endStroke = () => {
      if (!this._drawing) return;
      this._drawing = false;
      if (this._currentStroke && this._currentStroke.points.length > 0) {
        if (!Array.isArray(window.APP_STATE.brushStrokes)) {
          window.APP_STATE.brushStrokes = [];
        }
        // se è solo un punto, ridisegnalo per far comparire il pallino
        if (this._currentStroke.points.length === 1 &&
            window.editor && typeof window.editor._drawBrushStroke === 'function') {
          const ctx = brushCanvas.getContext('2d');
          if (ctx) window.editor._drawBrushStroke(ctx, this._currentStroke);
        }
        window.APP_STATE.brushStrokes.push(this._currentStroke);
      } else {
        window.editor._applyBrushZ();
      }
      this._currentStroke = null;
    };

    PointerDrag.attach(brushCanvas, {
      onStart: (event) => {
        if (!isBrush()) return false;
        startStroke(event.clientX, event.clientY);
      },
      onMove: (event) => {
        addPoint(event.clientX, event.clientY);
      },
      onEnd: () => {
        endStroke();
      },
      onCancel: () => {
        this._drawing = false;
        this._currentStroke = null;
        if (window.editor && typeof window.editor.redrawBrush === 'function') {
          window.editor.redrawBrush();
          window.editor._applyBrushZ();
        }
      },
    });
  }
};

/* =======================================================
   Strumento SFONDO — replica della palette di "crea libero",
   con supporto tinta unita + gradiente a 2 colori.
   ======================================================= */

const BG_SWATCHES = [
  { c: '#FFFFFF', name: 'Bianco' },
  { c: '#FFF8F0', name: 'Crema' },
  { c: '#FFD6E7', name: 'Rosa pastello' },
  { c: '#FFF4CC', name: 'Giallo pastello' },
  { c: '#CCFFF0', name: 'Menta pastello' },
  { c: '#CCE8FF', name: 'Azzurro pastello' },
  { c: '#EDD6FF', name: 'Viola pastello' }
];

const BG_DIRECTIONS = [
  { dir: '180deg', icon: 'arrow-down', title: 'Verticale' },
  { dir: '135deg', icon: 'arrow-down-right', title: 'Diagonale verso il basso' },
  { dir: '90deg',  icon: 'arrow-right', title: 'Orizzontale' },
  { dir: '45deg',  icon: 'arrow-up-right', title: "Diagonale verso l'alto" }
];

window.tools.background = {
  buttonEl: null,
  panelEl: null,
  _docClickHandler: null,
  // stato dei controlli (separato dallo stato applicato sul canvas)
  _mode: 'solid',
  _solidColor: '#FFFFFF',
  _gradColor1: '#FFB5D8',
  _gradColor2: '#C77DFF',
  _gradDir: '135deg',
  _liveColorGestureOpen: false,

  /**
   * Adds the background button to the toolbar and builds the hidden background panel. Idempotent.
   */
  init() {
    this.destroy();
    this._liveColorGestureOpen = false;

    const toolbar = document.getElementById('toolbar');
    if (!toolbar) return;

    // ricostruisci lo stato dei controlli dal background attuale del template
    this._readStateFromTemplate();

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn ui-sticker';
    btn.dataset.tool = 'background';
    btn.title = 'Sfondo';
    btn.innerHTML =
      buildToolButtonContent('paint-roller', 'Sfondo');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePanel();
    });
    toolbar.appendChild(btn);
    this.buttonEl = btn;

    const panel = document.createElement('div');
    panel.id = 'panel-background';
    panel.hidden = true;
    panel.innerHTML = this._buildPanelHTML();
    window.MobileShell.decorateSheet(panel, () => this._setOpen(false));
    panel.addEventListener('click', (e) => e.stopPropagation());
    panel.addEventListener('mousedown', (e) => e.stopPropagation());
    toolbar.appendChild(panel);
    this.panelEl = panel;

    this._bindPanelEvents();
    this._syncPanel();

    this._docClickHandler = (e) => {
      if (!this.panelEl || this.panelEl.hidden) return;
      if (this.panelEl.contains(e.target)) return;
      if (this.buttonEl && this.buttonEl.contains(e.target)) return;
      this._setOpen(false);
    };
    document.addEventListener('click', this._docClickHandler);
  },

  destroy() {
    if (this.buttonEl) { this.buttonEl.remove(); this.buttonEl = null; }
    if (this.panelEl)  { this.panelEl.remove();  this.panelEl  = null; }
    if (this._docClickHandler) {
      document.removeEventListener('click', this._docClickHandler);
      this._docClickHandler = null;
    }
  },

  togglePanel() {
    if (!this.panelEl) return;
    this._setOpen(this.panelEl.hidden);
  },

  _setOpen(open) {
    if (!this.panelEl) return;
    this.panelEl.hidden = !open;
    if (this.buttonEl) this.buttonEl.classList.toggle('active', open);
    if (open) {
      // rileggi lo stato corrente nel caso sia cambiato da undo/redo
      this._readStateFromTemplate();
      this._syncPanel();
      window.tools.closeAllExcept('background');
    }
    window.MobileShell.syncSheetInset();
  },

  /**
   * Interpreta state.template.background per pre-popolare i controlli
   * (rileva un linear-gradient a 2 stop, altrimenti tratta come tinta unita).
   */
  _readStateFromTemplate() {
    const tpl = window.APP_STATE && window.APP_STATE.template;
    const bg = (tpl && tpl.background) || '#FFFFFF';
    const grad = this._parseGradient(bg);
    if (grad) {
      this._mode = 'gradient';
      this._gradColor1 = grad.c1;
      this._gradColor2 = grad.c2;
      this._gradDir = grad.dir;
    } else if (/^#[0-9a-f]{3,8}$/i.test(bg.trim())) {
      this._mode = 'solid';
      this._solidColor = bg.trim();
    } else {
      // background CSS arbitrario (es. gradiente a 3 stop di un template):
      // restiamo in modalità solid ma manteniamo il default bianco nel picker
      this._mode = 'solid';
    }
  },

  /**
   * Parser permissivo per `linear-gradient(<dir>, <c1> 0%, <c2> 100%)`.
   * Ritorna null se la stringa non rispetta esattamente la forma a 2 stop.
   */
  _parseGradient(s) {
    if (typeof s !== 'string') return null;
    const m = s.trim().match(
      /^linear-gradient\(\s*([^,]+?)\s*,\s*(#[0-9a-f]{3,8})\s+0%\s*,\s*(#[0-9a-f]{3,8})\s+100%\s*\)$/i
    );
    if (!m) return null;
    return { dir: m[1].trim(), c1: m[2], c2: m[3] };
  },

  _buildPanelHTML() {
    const swatches = BG_SWATCHES.map(s => `
      <button type="button"
              class="bg-swatch"
              data-bg="${s.c}"
              style="background:${s.c}"
              title="${s.name}"></button>
    `).join('');

    const dirs = BG_DIRECTIONS.map(d => `
      <button type="button"
              class="bg-dir-btn"
              data-dir="${d.dir}"
              title="${d.title}" aria-label="${d.title}">${window.UiIcons.svg(d.icon)}</button>
    `).join('');

    return `
      <div class="bg-mode-tabs">
        <button type="button" class="bg-mode-tab" data-bg-mode="solid">${window.UiIcons.svg('palette')} <span>Tinta unita</span></button>
        <button type="button" class="bg-mode-tab" data-bg-mode="gradient">${window.UiIcons.svg('gradient')} <span>Sfumatura</span></button>
      </div>

      <div class="bg-mode-content" data-bg-mode="solid">
        <div class="bg-palette">
          ${swatches}
          <input type="color" class="bg-color-picker bg-solid-picker"
                 value="${this._solidColor}" title="Colore personalizzato" />
        </div>
      </div>

      <div class="bg-mode-content" data-bg-mode="gradient">
        <div class="bg-gradient-row">
          <label class="bg-gradient-color">
            <span>Colore 1</span>
            <input type="color" class="bg-grad-1" value="${this._gradColor1}" />
          </label>
          <button type="button" class="bg-gradient-swap" title="Inverti i colori" aria-label="Inverti i colori">${window.UiIcons.svg('arrows-counter-clockwise')}</button>
          <label class="bg-gradient-color">
            <span>Colore 2</span>
            <input type="color" class="bg-grad-2" value="${this._gradColor2}" />
          </label>
        </div>
        <div class="bg-gradient-dir-row">
          <span class="bg-gradient-dir-label">Direzione</span>
          <div class="bg-gradient-dir-grid">${dirs}</div>
        </div>
        <div class="bg-gradient-preview" aria-hidden="true"></div>
      </div>
    `;
  },

  _bindPanelEvents() {
    const panel = this.panelEl;
    if (!panel) return;

    // tab solid / gradient
    panel.querySelectorAll('.bg-mode-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.bgMode;
        if (mode !== 'solid' && mode !== 'gradient') return;
        if (mode === this._mode) return;
        this._mode = mode;
        this._applyBackground(true /* snapshot */);
        this._syncPanel();
      });
    });

    // swatch tinta unita
    panel.querySelectorAll('.bg-swatch').forEach(sw => {
      sw.addEventListener('click', () => {
        this._solidColor = sw.dataset.bg || '#FFFFFF';
        this._mode = 'solid';
        this._applyBackground(true);
        this._syncPanel();
      });
    });

    // color picker tinta unita: live preview senza snapshot, snapshot al commit
    const solidPicker = panel.querySelector('.bg-solid-picker');
    if (solidPicker) {
      solidPicker.addEventListener('input', () => {
        this._solidColor = solidPicker.value;
        this._mode = 'solid';
        this._applyLiveBackground();
        this._highlightSwatch();
      });
      solidPicker.addEventListener('change', () => {
        this._solidColor = solidPicker.value;
        this._mode = 'solid';
        this._commitLiveBackground();
        this._highlightSwatch();
      });
    }

    // gradiente colori
    const grad1 = panel.querySelector('.bg-grad-1');
    if (grad1) {
      grad1.addEventListener('input', () => {
        this._gradColor1 = grad1.value;
        this._mode = 'gradient';
        this._applyLiveBackground();
        this._updatePreview();
      });
      grad1.addEventListener('change', () => {
        this._gradColor1 = grad1.value;
        this._mode = 'gradient';
        this._commitLiveBackground();
      });
    }
    const grad2 = panel.querySelector('.bg-grad-2');
    if (grad2) {
      grad2.addEventListener('input', () => {
        this._gradColor2 = grad2.value;
        this._mode = 'gradient';
        this._applyLiveBackground();
        this._updatePreview();
      });
      grad2.addEventListener('change', () => {
        this._gradColor2 = grad2.value;
        this._mode = 'gradient';
        this._commitLiveBackground();
      });
    }

    const swapButton = panel.querySelector('.bg-gradient-swap');
    if (swapButton) {
      swapButton.addEventListener('click', () => {
        [this._gradColor1, this._gradColor2] = [this._gradColor2, this._gradColor1];
        this._mode = 'gradient';
        this._applyBackground(true);
        this._syncPanel();
      });
    }

    // gradiente direzione
    panel.querySelectorAll('.bg-dir-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this._gradDir = btn.dataset.dir || '135deg';
        this._mode = 'gradient';
        this._applyBackground(true);
        this._syncPanel();
      });
    });
  },

  /**
   * Costruisce la stringa CSS background dalla configurazione corrente.
   */
  _composeBg() {
    if (this._mode === 'gradient') {
      return `linear-gradient(${this._gradDir}, ${this._gradColor1} 0%, ${this._gradColor2} 100%)`;
    }
    return this._solidColor;
  },

  /**
   * Applies a live colour-picker change, recording one undo step on the
   * first input of a gesture.
   */
  _applyLiveBackground() {
    this._applyBackground(!this._liveColorGestureOpen);
    this._liveColorGestureOpen = true;
  },

  /**
   * Ends a colour-picker gesture, recording the undo step if no input came first.
   */
  _commitLiveBackground() {
    this._applyBackground(!this._liveColorGestureOpen);
    this._liveColorGestureOpen = false;
  },

  /**
   * Salva snapshot (se richiesto), aggiorna state.template.background
   * e il background del canvas.
   */
  _applyBackground(takeSnapshot) {
    const state = window.APP_STATE;
    if (!state) return;
    if (!state.template) state.template = {};

    if (takeSnapshot && window.editor && typeof window.editor.saveSnapshot === 'function') {
      window.editor.saveSnapshot();
    }

    const bg = window.SafeValues.sanitizeBackground(this._composeBg());
    state.template = Object.assign({}, state.template, { background: bg });

    const canvas = document.getElementById('card-canvas');
    if (canvas) canvas.style.background = bg;
  },

  /**
   * Allinea i controlli del pannello ai valori interni.
   */
  _syncPanel() {
    const panel = this.panelEl;
    if (!panel) return;

    panel.querySelectorAll('.bg-mode-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.bgMode === this._mode);
    });
    panel.querySelectorAll('.bg-mode-content').forEach(c => {
      c.hidden = c.dataset.bgMode !== this._mode;
    });

    const solidPicker = panel.querySelector('.bg-solid-picker');
    if (solidPicker) solidPicker.value = this._solidColor;
    this._highlightSwatch();

    const grad1 = panel.querySelector('.bg-grad-1');
    if (grad1) grad1.value = this._gradColor1;
    const grad2 = panel.querySelector('.bg-grad-2');
    if (grad2) grad2.value = this._gradColor2;
    panel.querySelectorAll('.bg-dir-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.dir === this._gradDir);
    });

    this._updatePreview();
  },

  _highlightSwatch() {
    if (!this.panelEl) return;
    const cur = (this._solidColor || '').toLowerCase();
    this.panelEl.querySelectorAll('.bg-swatch').forEach(sw => {
      sw.classList.toggle('selected',
        (sw.dataset.bg || '').toLowerCase() === cur);
    });
  },

  _updatePreview() {
    if (!this.panelEl) return;
    const prev = this.panelEl.querySelector('.bg-gradient-preview');
    if (!prev) return;
    prev.style.background = window.SafeValues.sanitizeBackground(
      `linear-gradient(${this._gradDir}, ${this._gradColor1} 0%, ${this._gradColor2} 100%)`);
  }
};

/* =========================================================
   TOOL FOTO
   Carica una foto dal computer, la comprime e la aggiunge
   al canvas come elemento trascinabile/ridimensionabile/ruotabile.
   ========================================================= */
window.tools.photo = {
  buttonEl: null,
  panelEl: null,
  _docClickHandler: null,
  fileInputEl: null,
  jpegMaxSide: 1200,
  pngMaxSide: 800,
  pngMinSide: 200,
  pngMaxChars: 600000,
  targetPhotoId: null,
  frameTargetId: null,

  init() {
    this.destroy();
    const toolbar = document.getElementById('toolbar');
    if (!toolbar) return;

    // bottone toolbar
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn ui-sticker';
    btn.dataset.tool = 'photo';
    btn.title = 'Foto dal computer';
    btn.innerHTML =
      buildToolButtonContent('camera', 'Foto');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePanel();
    });
    toolbar.appendChild(btn);
    this.buttonEl = btn;

    const panel = document.createElement('div');
    panel.id = 'panel-photo';
    panel.hidden = true;
    panel.innerHTML = `
      <div class="photo-panel-title">Foto</div>
      <div class="photo-panel-actions">
        <button type="button" class="photo-panel-btn" data-photo-action="add-photo">Aggiungi foto</button>
      </div>
      <div class="photo-panel-title photo-frames-title">Cornici</div>
      <div class="frame-grid"></div>
    `;
    window.MobileShell.decorateSheet(panel, () => this._setOpen(false));
    panel.addEventListener('click',     (e) => e.stopPropagation());
    panel.addEventListener('mousedown', (e) => e.stopPropagation());
    panel.querySelector('[data-photo-action="add-photo"]').addEventListener('click', () => {
      this._setOpen(false);
      this._openPicker();
    });
    panel.querySelector('.frame-grid').addEventListener('click', (e) => {
      const frameButton = e.target.closest('button[data-frame-id]');
      if (!frameButton) return;
      this._onFrameChosen(frameButton.dataset.frameId);
    });
    toolbar.appendChild(panel);
    this.panelEl = panel;

    this._docClickHandler = () => {
      if (this.panelEl && !this.panelEl.hidden) this._setOpen(false);
    };
    document.addEventListener('click', this._docClickHandler);

    // file input nascosto
    const fi = document.createElement('input');
    fi.type = 'file';
    fi.accept = '.png,.jpg,.jpeg,.jfif,image/png,image/jpeg';
    fi.hidden = true;
    fi.style.display = 'none';
    fi.addEventListener('change', (e) => this._onFileChange(e));
    toolbar.appendChild(fi);
    this.fileInputEl = fi;
  },

  destroy() {
    if (this.buttonEl)    { this.buttonEl.remove();    this.buttonEl = null; }
    if (this.panelEl)     { this.panelEl.remove();     this.panelEl = null; }
    if (this.fileInputEl) { this.fileInputEl.remove(); this.fileInputEl = null; }
    if (this._docClickHandler) {
      document.removeEventListener('click', this._docClickHandler);
      this._docClickHandler = null;
    }
  },

  /** Shows or hides the Foto panel. */
  togglePanel() {
    this._setOpen(!!(this.panelEl && this.panelEl.hidden));
  },

  /**
   * Opens or closes the Foto panel, closing the other tool panels on open.
   * @param {boolean} open
   */
  _setOpen(open) {
    if (this.buttonEl) this.buttonEl.classList.toggle('active', open);
    if (this.panelEl) this.panelEl.hidden = !open;
    if (open) {
      this._renderFrameGrid();
      window.tools.closeAllExcept('photo');
    }
    window.MobileShell.syncSheetInset();
  },

  /**
   * Fills the frame grid. When a photo is selected the grid switches that
   * photo's frame, and offers "Nessuna cornice" only if the photo has a source.
   * @private
   */
  _renderFrameGrid() {
    if (!this.panelEl) return;
    const selectedElement = document.querySelector('#card-canvas .photo-el.selected');
    const selectedId = selectedElement ? selectedElement.dataset.id : null;
    const selectedPhoto = selectedId
      ? (window.APP_STATE.photos || []).find(photo => photo.id === selectedId)
      : null;
    this.frameTargetId = selectedPhoto ? selectedPhoto.id : null;
    this.panelEl.querySelector('.photo-frames-title').textContent =
      selectedPhoto ? 'Cambia la cornice' : 'Cornici';

    const grid = this.panelEl.querySelector('.frame-grid');
    grid.textContent = '';
    if (selectedPhoto && window.SafeValues.isSafeRasterDataUri(selectedPhoto.src)) {
      const noneButton = document.createElement('button');
      noneButton.type = 'button';
      noneButton.className = 'photo-panel-btn frame-grid-none';
      noneButton.dataset.frameId = '';
      noneButton.textContent = 'Nessuna cornice';
      grid.appendChild(noneButton);
    }
    window.PhotoFrames.FRAMES.forEach(frame => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'frame-grid-btn';
      button.dataset.frameId = frame.id;
      button.title = frame.label;
      button.setAttribute('aria-label', frame.label);
      button.appendChild(window.PhotoFrames.buildFrameSvg(document, frame.id, null, window.PhotoFrames.newClipId()));
      const label = document.createElement('span');
      label.textContent = frame.label;
      button.appendChild(label);
      grid.appendChild(button);
    });
  },

  _onFrameChosen(frameId) {
    const targetId = this.frameTargetId;
    this._setOpen(false);
    if (!window.editor) return;
    if (!targetId) window.editor.addEmptyFrame(frameId);
    else window.editor.setPhotoFrame(targetId, frameId || null);
  },

  _openPicker() {
    this.targetPhotoId = null;
    if (this.fileInputEl) this.fileInputEl.click();
  },

  /**
   * Opens the file picker to fill or change the photo of an existing frame.
   * @param {string} photoId id of the photo entry that receives the file
   */
  pickFor(photoId) {
    this.targetPhotoId = photoId;
    if (this.fileInputEl) this.fileInputEl.click();
  },

  async _onFileChange(e) {
    const targetPhotoId = this.targetPhotoId;
    this.targetPhotoId = null;
    const input = e.target;
    const file = input.files && input.files[0];
    input.value = ''; // reset così l'utente può ricaricare lo stesso file
    if (!file) return;

    const MAX_BYTES = 10 * 1024 * 1024; // 10 MB raw
    if (file.size > MAX_BYTES) {
      alert('Foto troppo grande. Scegline una di massimo 10 MB.');
      return;
    }
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!['png', 'jpg', 'jpeg', 'jfif'].includes(ext)) {
      alert('Formato non supportato. Usa PNG, JPG o JFIF.');
      return;
    }

    let result;
    try {
      result = await this._compressImage(file);
    } catch (err) {
      alert('Errore nel caricamento della foto: ' + err.message);
      return;
    }
    if (!window.editor) return;
    const targetStillExists = targetPhotoId &&
      (window.APP_STATE.photos || []).some(photo => photo.id === targetPhotoId);
    if (targetStillExists) {
      window.editor.setPhotoSource(targetPhotoId, result.src, result.aspect);
    } else if (typeof window.editor.addPhoto === 'function') {
      window.editor.addPhoto(result.src, result.aspect);
    }
  },

  /**
   * Comprime un'immagine con _encodeImage. Ritorna {src: dataURL, aspect}.
   * @private
   */
  _compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('lettura file fallita'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('immagine non valida'));
        img.onload = () => {
          const width = img.naturalWidth;
          const height = img.naturalHeight;
          if (!width || !height) {
            reject(new Error('dimensioni immagine non valide'));
            return;
          }
          resolve({ src: this._encodeImage(img, width, height), aspect: width / height });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  },

  /**
   * Encodes an image as a data URL. An opaque image becomes a JPEG (quality 0.85,
   * long side at most jpegMaxSide). An image with transparent pixels becomes a PNG
   * (long side at most pngMaxSide), shrunk by 25% per step while the data URL is
   * longer than pngMaxChars and the long side is above pngMinSide.
   * @param {CanvasImageSource} img decoded source image
   * @param {number} width natural width of the image
   * @param {number} height natural height of the image
   * @returns {string} data URL of the encoded image
   */
  _encodeImage(img, width, height) {
    const longSide = Math.max(width, height);
    const drawScaled = (maxSide) => {
      const scale = Math.min(1, maxSide / longSide);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext('2d');
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      return { canvas, context };
    };

    const firstDraw = drawScaled(this.jpegMaxSide);
    if (!this._hasTransparentPixels(firstDraw.context, firstDraw.canvas)) {
      return firstDraw.canvas.toDataURL('image/jpeg', 0.85);
    }

    let maxSide = Math.min(this.pngMaxSide, longSide);
    let src = drawScaled(maxSide).canvas.toDataURL('image/png');
    while (src.length > this.pngMaxChars && maxSide > this.pngMinSide) {
      maxSide = Math.max(this.pngMinSide, Math.round(maxSide * 0.75));
      src = drawScaled(maxSide).canvas.toDataURL('image/png');
    }
    return src;
  },

  _hasTransparentPixels(context, canvas) {
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let alphaIndex = 3; alphaIndex < pixels.length; alphaIndex += 4) {
      if (pixels[alphaIndex] < 255) return true;
    }
    return false;
  }
};

/* =========================================================
   TOOL FORME
   Pannello con 20 forme geometriche. Click su una forma →
   viene aggiunta al canvas come elemento ridimensionabile/
   ruotabile/eliminabile, contiene un path .colorable col
   suo proprio id così il secchiello la colora via il
   fast-path SVG di colorZone (niente flood fill su pixel).
   ========================================================= */
window.tools.shape = {
  buttonEl: null,
  panelEl: null,
  active: false,
  _docClickHandler: null,

  init() {
    this.destroy();
    const toolbar = document.getElementById('toolbar');
    if (!toolbar) return;

    // bottone toolbar
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn ui-sticker';
    btn.dataset.tool = 'shape';
    btn.title = 'Inserisci una forma colorabile';
    btn.innerHTML =
      buildToolButtonContent('shapes', 'Forme');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePanel();
    });
    toolbar.appendChild(btn);
    this.buttonEl = btn;

    // pannello
    const panel = document.createElement('div');
    panel.id = 'panel-shape';
    panel.hidden = true;
    panel.innerHTML = this._buildPanelHTML();
    window.MobileShell.decorateSheet(panel, () => this._setOpen(false));
    panel.addEventListener('click',     (e) => e.stopPropagation());
    panel.addEventListener('mousedown', (e) => e.stopPropagation());
    toolbar.appendChild(panel);
    this.panelEl = panel;

    this._bindPanelEvents();
    this.syncPanel();

    // click esterno chiude il pannello
    this._docClickHandler = () => {
      if (this.panelEl && !this.panelEl.hidden) this._setOpen(false);
    };
    document.addEventListener('click', this._docClickHandler);
  },

  destroy() {
    if (this.buttonEl) { this.buttonEl.remove(); this.buttonEl = null; }
    if (this.panelEl)  { this.panelEl.remove();  this.panelEl  = null; }
    if (this._docClickHandler) {
      document.removeEventListener('click', this._docClickHandler);
      this._docClickHandler = null;
    }
    this.active = false;
  },

  togglePanel() {
    this._setOpen(!!(this.panelEl && this.panelEl.hidden));
  },

  _setOpen(open) {
    this.active = open;
    if (this.buttonEl) this.buttonEl.classList.toggle('active', open);
    if (this.panelEl)  this.panelEl.hidden = !open;
    if (open) window.tools.closeAllExcept('shape');
    window.MobileShell.syncSheetInset();
  },

  _buildPanelHTML() {
    // legge il catalogo SHAPES esposto da editor.js (variabile const
    // top-level, accessibile come window.SHAPES ? No: è solo const,
    // non globale. Lo importiamo via window.editor che la riespone.)
    const shapes = (window.editor && window.editor._SHAPES) || {};
    const cells = Object.keys(shapes).map(key => {
      const spec = shapes[key];
      return `
        <button type="button" class="shape-pick" data-shape="${key}" title="${spec.label}" aria-label="${spec.label}">
          <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
            <path d="${spec.path}" fill="#FFFFFF" stroke="#2A2438" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
          </svg>
        </button>
      `;
    }).join('');
    const swatches = COLOR_PALETTE_20.map(color => `
        <button type="button" class="color-swatch-big" data-color="${color}" style="background:${color}" title="${color}"></button>
      `).join('');
    const colorGroup = (control, title) => `
        <div class="panel-section">
          <div class="panel-section-title">${title}</div>
          <div class="shape-color-group" data-shape-control="${control}">
            <div class="color-palette">${swatches}</div>
            <div class="shape-color-extras">
              <button type="button" class="shape-none" data-none>Nessuno</button>
              <input type="color" class="color-picker" value="#FF6B9D" aria-label="${title}" />
            </div>
          </div>
        </div>
      `;
    const slider = (control, title, min, max, value, sectionAttributes = '') => `
        <div class="panel-section" ${sectionAttributes}>
          <div class="panel-section-title">${title} <span class="size-value">${value}</span></div>
          <input type="range" class="size-slider" data-shape-control="${control}" min="${min}" max="${max}" step="1" value="${value}" />
        </div>
      `;
    return `
      <div class="shape-selected-block" hidden>
        <div class="shape-panel-title">Forma selezionata</div>
        ${colorGroup('fill', 'Interno')}
        ${colorGroup('stroke', 'Bordo')}
        ${slider('strokeWidth', 'Spessore del bordo', 1, 12, 2)}
        ${slider('cornerRadius', 'Angoli arrotondati', 0, 50, 0, 'data-corner-section hidden')}
      </div>
      <div class="shape-panel-title shape-grid-title">Scegli una forma</div>
      <div class="shape-grid">${cells}</div>
    `;
  },

  /**
   * Shows the controls of the selected shape and fills them from its state.
   * Without a selected shape the block is hidden and the grid heading offers a new shape.
   */
  syncPanel() {
    const panel = this.panelEl;
    if (!panel || !window.editor) return;
    const shape = window.editor.getShape(window.APP_STATE.selectedShapeId);
    if (this._sliderGesture && (!shape || this._sliderGesture.shapeId !== shape.id)) {
      this._sliderGesture.open = false;
    }
    panel.querySelector('.shape-selected-block').hidden = !shape;
    panel.querySelector('.shape-grid-title').textContent = shape ? 'Aggiungi una forma' : 'Scegli una forma';
    if (!shape) return;
    const fill = window.ShapeGeometry.normalizeFill(
      window.APP_STATE.coloredZones && window.APP_STATE.coloredZones[shape.id],
      window.SafeValues.isSafeShapeColor
    );
    this._syncColorGroup('fill', fill, shape.stroke === 'none');
    this._syncColorGroup('stroke', shape.stroke, fill === 'none');
    this._syncSlider('strokeWidth', shape.strokeWidth);
    const isRoundable = shape.shape === 'quadrato' || shape.shape === 'rettangolo';
    panel.querySelector('[data-corner-section]').hidden = !isRoundable;
    this._syncSlider('cornerRadius', shape.cornerRadius);
  },

  _syncColorGroup(control, value, noneDisabled) {
    const group = this.panelEl.querySelector(`[data-shape-control="${control}"]`);
    const current = value.toLowerCase();
    group.querySelectorAll('.color-swatch-big').forEach(swatch => {
      swatch.classList.toggle('selected', swatch.dataset.color.toLowerCase() === current);
    });
    const noneButton = group.querySelector('.shape-none');
    noneButton.classList.toggle('selected', current === 'none');
    noneButton.disabled = noneDisabled;
    if (/^#[0-9a-f]{6}$/.test(current)) group.querySelector('input[type="color"]').value = current;
  },

  _syncSlider(control, value) {
    const slider = this.panelEl.querySelector(`input[data-shape-control="${control}"]`);
    slider.value = value;
    slider.closest('.panel-section').querySelector('.size-value').textContent = value;
  },

  _applyColor(control, color) {
    const id = window.APP_STATE.selectedShapeId;
    if (!id || !window.editor.getShape(id)) return;
    if (control === 'fill') window.editor.colorZone(id, color);
    else window.editor.updateShape(id, { stroke: color });
    this.syncPanel();
  },

  _bindPanelEvents() {
    if (!this.panelEl) return;
    this._sliderGesture = { open: false, shapeId: null };
    this.panelEl.querySelectorAll('.shape-pick').forEach(b => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = b.dataset.shape;
        if (window.editor && typeof window.editor.addShape === 'function') {
          window.editor.addShape(key);
        }
      });
    });
    this.panelEl.querySelectorAll('.shape-color-group').forEach(group => {
      const control = group.dataset.shapeControl;
      group.querySelectorAll('.color-swatch-big').forEach(swatch => {
        swatch.addEventListener('click', () => this._applyColor(control, swatch.dataset.color));
      });
      group.querySelector('.shape-none').addEventListener('click', () => this._applyColor(control, 'none'));
      group.querySelector('input[type="color"]').addEventListener('change', (e) => {
        this._applyColor(control, e.target.value);
      });
    });
    this.panelEl.querySelectorAll('input[type="range"][data-shape-control]').forEach(slider => {
      const control = slider.dataset.shapeControl;
      const startGesture = () => { this._sliderGesture.open = false; };
      slider.addEventListener('pointerdown', startGesture);
      slider.addEventListener('keydown', startGesture);
      slider.addEventListener('input', () => {
        const id = window.APP_STATE.selectedShapeId;
        const shape = id && window.editor.getShape(id);
        if (!shape) return;
        const value = Number(slider.value);
        const gesture = this._sliderGesture;
        if (!(gesture.open && gesture.shapeId === id) && shape[control] !== value) {
          window.editor.saveSnapshot();
          gesture.open = true;
          gesture.shapeId = id;
        }
        window.editor.updateShape(id, { [control]: value }, { snapshot: false });
        this.syncPanel();
      });
      slider.addEventListener('change', startGesture);
    });
  }
};

