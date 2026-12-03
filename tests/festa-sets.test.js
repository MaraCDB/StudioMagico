const { loadApp } = require('./helpers/load-app');
const { findEmoji } = require('./helpers/emoji');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };
const textRect = { left: 350, top: 120, right: 650, bottom: 150, width: 300, height: 30 };

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function typeInto(window, selector, value) {
  const input = window.document.querySelector(selector);
  input.value = value;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

function stubLayout(window) {
  window.HTMLCanvasElement.prototype.getContext = () => null;
  Object.defineProperty(window.SVGSVGElement.prototype, 'viewBox', {
    configurable: true,
    get() {
      const [x, y, width, height] = this.getAttribute('viewBox').split(/\s+/).map(Number);
      return { baseVal: { x, y, width, height } };
    }
  });
  window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return this.id === 'card-canvas' ? canvasRect : textRect;
  };
}

function startFestaEditor({ tipo = 'invito', name = 'Marco', age = 5 } = {}) {
  const app = loadApp();
  const { window, document } = app;
  window.THEME_KITS_READY = [];
  window.history.pushState({}, '', '/?kit=test');
  window.scrollTo = () => {};
  stubLayout(window);
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = null;
  window.wizard.goToStep(2);
  click(window, document.querySelector('#step2 [data-kit-id="test"]'));
  window.wizard.goToStep(3);
  typeInto(window, `.wizard-input[data-field="${window.wizard.CAMPI_PER_TIPO[tipo][0].id}"]`, name);
  typeInto(window, '[data-field="age"]', String(age));
  click(window, document.getElementById('btn-start-editor'));
  return app;
}

function clickSave(document) {
  click(document.defaultView, document.querySelector('.action-btn-save-draft'));
}

function savedFestaApp(options) {
  const app = startFestaEditor(options);
  clickSave(app.document);
  app.editor._showDrafts();
  return app;
}

function saveLooseDraft(window, id, updatedAt) {
  window.saveDraft({
    id,
    nome: 'Vecchia bozza',
    updatedAt,
    state: { tipo: 'biglietto', template: { nome: 'Vecchio', background: '#ffffff' }, stickers: [{ id: 's' }] }
  });
}

describe('festa sets on the drafts screen', () => {
  test('a saved festa shows one set with its piece, four + slots and the loose drafts after it', () => {
    const { window, document } = startFestaEditor();
    saveLooseDraft(window, 'loose-1', 1);
    clickSave(document);
    window.editor._showDrafts();
    const sets = document.querySelectorAll('.festa-set');
    expect(sets).toHaveLength(1);
    expect(sets[0].classList.contains('ui-slip')).toBe(true);
    expect(sets[0].dataset.festaId).toBe(window.APP_STATE.festaId);
    expect(sets[0].querySelectorAll('.festa-piece[data-tipo="invito"]')).toHaveLength(1);
    expect(sets[0].querySelectorAll('.festa-slot-add')).toHaveLength(4);
    const loose = document.querySelector('#drafts-grid .my-tpl-card.draft-card[data-id="loose-1"]');
    expect(loose).not.toBeNull();
    expect(document.querySelectorAll('#drafts-grid .draft-card')).toHaveLength(1);
    expect(sets[0].compareDocumentPosition(loose) & window.Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.getElementById('drafts-empty').hidden).toBe(true);
  });

  test('slots follow the format order and the label of a missing format reads + Biglietto', () => {
    const { document } = savedFestaApp();
    const order = [...document.querySelectorAll('.festa-set [data-tipo]')].map(node => node.dataset.tipo);
    expect(order).toEqual(['biglietto', 'striscione', 'certificato', 'segnalibro', 'invito']);
    expect(document.querySelector('.festa-slot-add[data-tipo="biglietto"]').textContent.trim()).toBe('+ Biglietto');
  });

  test('sets are sorted by updatedAt descending', () => {
    const { window, document } = savedFestaApp();
    const [first] = window.Festas.getFestas();
    window.Festas.upsertFesta({ ...first, id: 'fst_old', nome: 'Antica', updatedAt: 1 });
    window.saveDraft({
      id: 'dft_old',
      nome: 'Antica · Invito',
      updatedAt: 1,
      state: { ...window.getDrafts()[0].state, festaId: 'fst_old' }
    });
    window.editor._showDrafts();
    const ids = [...document.querySelectorAll('.festa-set')].map(set => set.dataset.festaId);
    expect(ids).toEqual([first.id, 'fst_old']);
  });

  test('a draft whose festa is missing renders as a loose draft without throwing', () => {
    const { window, document } = savedFestaApp();
    const festaId = window.APP_STATE.festaId;
    window.localStorage.removeItem('studiomagico_festas');
    expect(() => window.editor._showDrafts()).not.toThrow();
    expect(document.querySelectorAll('.festa-set')).toHaveLength(0);
    const card = document.querySelector('#drafts-grid .draft-card');
    expect(card).not.toBeNull();
    expect(window.getDrafts()[0].state.festaId).toBe(festaId);
    expect(() => click(window, card.querySelector('.my-tpl-use'))).not.toThrow();
    expect(document.getElementById('editor').hidden).toBe(false);
  });

  test('tapping a made piece reopens its draft', () => {
    const { window, document } = savedFestaApp();
    click(window, document.querySelector('.festa-piece[data-tipo="invito"]'));
    expect(window.APP_STATE.tipo).toBe('invito');
    expect(window.APP_STATE._openDraftId).toBe(window.getDrafts()[0].id);
    expect(document.getElementById('editor').hidden).toBe(false);
  });

  test('the new markup holds no emoji', () => {
    const { document } = savedFestaApp();
    expect(findEmoji(document.getElementById('drafts-festas').innerHTML)).toEqual([]);
  });
});

describe('festa set header', () => {
  test('renaming the festa saves the new name and keeps the draft names', () => {
    const { window, document } = savedFestaApp();
    click(window, document.querySelector('.festa-name'));
    const input = document.querySelector('.festa-name-input');
    input.value = 'Luca';
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(window.Festas.getFesta(window.APP_STATE.festaId).nome).toBe('Luca');
    expect(document.querySelector('.festa-name').textContent).toBe('Luca');
    expect(window.getDrafts()[0].nome).toBe('Marco · Invito');
  });

  test('an empty rename keeps the old name', () => {
    const { window, document } = savedFestaApp();
    click(window, document.querySelector('.festa-name'));
    const input = document.querySelector('.festa-name-input');
    input.value = '   ';
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(window.Festas.getFesta(window.APP_STATE.festaId).nome).toBe('Marco');
  });

  test('deleting the set asks for confirmation and removes the festa and its drafts', () => {
    const { window, document } = savedFestaApp();
    const festaId = window.APP_STATE.festaId;
    window.editor.openFestaFormat(festaId, 'biglietto');
    clickSave(document);
    window.editor._showDrafts();
    saveLooseDraft(window, 'loose-1', 1);
    window.editor._showDrafts();
    expect(window.getDrafts()).toHaveLength(3);
    click(window, document.querySelector('.festa-delete'));
    expect(document.querySelector('#confirm-overlay .confirm-message, #confirm-dialog .confirm-message').textContent)
      .toBe('Cancellare tutta la festa e i suoi pezzi?');
    expect(window.Festas.getFesta(festaId)).not.toBeNull();
    click(window, document.querySelector('.confirm-btn-yes'));
    expect(window.Festas.getFesta(festaId)).toBeNull();
    expect(window.getDrafts().map(draft => draft.id)).toEqual(['loose-1']);
    expect(document.querySelectorAll('.festa-set')).toHaveLength(0);
  });
});

describe('opening a missing format', () => {
  test('tapping + Biglietto opens a fresh kit editor for the festa', () => {
    const { window, document } = savedFestaApp({ age: 7 });
    const festa = window.Festas.getFestas()[0];
    click(window, document.querySelector('.festa-slot-add[data-tipo="biglietto"]'));
    const state = window.APP_STATE;
    expect(state.tipo).toBe('biglietto');
    expect(state.festaId).toBe(festa.id);
    expect(state.template.background).toBe(festa.background);
    expect(state.font).toBe(festa.font);
    expect(state.testi).toEqual({});
    expect(document.getElementById('editor').hidden).toBe(false);
    expect(document.getElementById('screen-drafts').hidden).toBe(true);
    const badges = document.querySelectorAll('#card-canvas .badge-el');
    expect(badges).toHaveLength(1);
    expect(state.badges[0].value).toBe(7);
    expect(state.badges[0].createdAt).toBe(state.badges[0].editedAt);
    expect(document.querySelectorAll('#card-canvas .empty-zone').length).toBeGreaterThan(0);
    const recipePieces = window.ThemeKits.RECIPES.biglietto.pieces.filter(entry => entry.piece !== 'ground');
    expect(document.querySelectorAll('#card-canvas .kitpiece-el')).toHaveLength(recipePieces.length);
  });

  test('a festa without an age adds no badge', () => {
    const { window, document } = savedFestaApp();
    const festa = window.Festas.getFestas()[0];
    window.Festas.upsertFesta({ ...festa, age: null });
    window.editor.openFestaFormat(festa.id, 'biglietto');
    expect(document.querySelectorAll('#card-canvas .badge-el')).toHaveLength(0);
  });

  test('saving the new piece adds it to the set and names the draft after the festa', () => {
    const { window, document } = savedFestaApp();
    click(window, document.querySelector('.festa-slot-add[data-tipo="biglietto"]'));
    clickSave(document);
    window.editor._showDrafts();
    expect(document.querySelectorAll('.festa-piece')).toHaveLength(2);
    expect(document.querySelectorAll('.festa-slot-add')).toHaveLength(3);
    const names = window.getDrafts().map(draft => draft.nome).sort();
    expect(names).toEqual(['Marco · Biglietto', 'Marco · Invito']);
  });

  test('it never carries the open draft of the previous piece', () => {
    const { window, document } = savedFestaApp();
    const festaId = window.APP_STATE.festaId;
    const invitoId = window.getDrafts()[0].id;
    window.editor._useDraft(window.getDrafts()[0]);
    expect(window.APP_STATE._openDraftId).toBe(invitoId);
    window.editor.openFestaFormat(festaId, 'biglietto');
    expect(window.APP_STATE._openDraftId).toBeUndefined();
    clickSave(document);
    const drafts = window.getDrafts();
    expect(drafts).toHaveLength(2);
    expect(drafts.find(draft => draft.id === invitoId).state.tipo).toBe('invito');
  });

  test('an unknown festa does nothing', () => {
    const { window } = savedFestaApp();
    const before = window.APP_STATE;
    window.editor.openFestaFormat('fst_missing', 'biglietto');
    expect(window.APP_STATE).toBe(before);
  });
});

describe('Fai il coordinato', () => {
  test('hidden on an old-template card, visible on a kit card', () => {
    const kit = startFestaEditor();
    const kitWrap = kit.document.querySelector('.action-btn-coordinate').closest('.action-btn-wrap');
    expect(kitWrap.hidden).toBe(false);
    expect(kit.document.querySelector('.action-btn-coordinate .tool-btn-label').textContent).toBe('Fai il coordinato');

    const old = loadApp();
    old.window.scrollTo = () => {};
    old.window.HTMLCanvasElement.prototype.getContext = () => null;
    old.window.APP_STATE.tipo = 'biglietto';
    old.window.APP_STATE.template = old.window.TEMPLATES.biglietto[0];
    old.editor.init();
    expect(old.document.querySelector('.action-btn-coordinate').closest('.action-btn-wrap').hidden).toBe(true);
  });

  test('sits right after save in the tray', () => {
    const { document } = startFestaEditor();
    const keys = [...document.getElementById('more-menu-items').children]
      .map(node => node.firstElementChild && [...node.firstElementChild.classList].find(name => name.startsWith('action-btn-')));
    expect(keys.indexOf('action-btn-coordinate')).toBe(keys.indexOf('action-btn-save-draft') + 1);
  });

  test('clicking saves the piece, then shows the drafts screen with the set highlighted', () => {
    const { window, document } = startFestaEditor();
    window.HTMLElement.prototype.scrollIntoView = jest.fn();
    click(window, document.querySelector('.action-btn-coordinate'));
    expect(window.getDrafts()).toHaveLength(1);
    expect(document.getElementById('screen-drafts').hidden).toBe(false);
    const set = document.querySelector('.festa-set');
    expect(set.dataset.festaId).toBe(window.APP_STATE.festaId);
    expect(set.classList.contains('is-highlighted')).toBe(true);
    expect(window.HTMLElement.prototype.scrollIntoView).toHaveBeenCalled();
  });

  test('a failed save keeps the editor open', () => {
    const { window, document } = startFestaEditor();
    window.APP_STATE.festaId = null;
    window.editor.coordinate();
    expect(document.getElementById('screen-drafts').hidden).toBe(true);
    expect(document.getElementById('editor').hidden).toBe(false);
  });
});
