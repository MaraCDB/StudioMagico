const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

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

function startFestaEditor({ tipo = 'invito', name = 'Marco', age = 5, layout = false } = {}) {
  const app = loadApp();
  const { window, document } = app;
  window.THEME_KITS_READY = [];
  window.history.pushState({}, '', '/?kit=test');
  window.scrollTo = () => {};
  if (layout) stubLayout(window);
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = null;
  window.wizard.goToStep(2);
  click(window, document.querySelector('#step2 [data-kit-id="test"]'));
  window.wizard.goToStep(3);
  if (name) typeInto(window, `.wizard-input[data-field="${window.wizard.CAMPI_PER_TIPO[tipo][0].id}"]`, name);
  typeInto(window, '[data-field="age"]', String(age));
  click(window, document.getElementById('btn-start-editor'));
  return { ...app, canvas: document.getElementById('card-canvas') };
}

function clickSave(document) {
  click(document.defaultView, document.querySelector('.action-btn-save-draft'));
}

function setBadgeValue(window, canvas, value) {
  const element = canvas.querySelector('.badge-el');
  firePointer(element, 'pointerdown', { clientX: 600, clientY: 70 });
  firePointer(element, 'pointerup', { clientX: 600, clientY: 70 });
  const input = canvas.querySelector('input.badge-input');
  input.value = String(value);
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
}

function toastText(document) {
  const toast = document.querySelector('.toast');
  return toast ? toast.textContent : '';
}

describe('festa-aware save', () => {
  test('saving a festa piece skips the modal and stores one draft and one festa', () => {
    const { window, document } = startFestaEditor();
    clickSave(document);
    expect(document.getElementById('modal-save-draft').hidden).toBe(true);
    const drafts = window.getDrafts();
    expect(drafts).toHaveLength(1);
    expect(drafts[0].nome).toBe('Marco · Invito');
    expect(drafts[0].state.festaId).toBe(window.APP_STATE.festaId);
    const festas = window.Festas.getFestas();
    expect(festas).toHaveLength(1);
    expect(festas[0]).toEqual(expect.objectContaining({
      id: window.APP_STATE.festaId,
      nome: 'Marco',
      kitId: 'test',
      age: 5,
      font: window.APP_STATE.font,
      background: window.APP_STATE.template.background
    }));
    expect(toastText(document)).toBe('Bozza salvata!');
  });

  test('the festa name survives the wizard texts being materialized away', () => {
    const { window, document } = startFestaEditor({ layout: true });
    expect(window.APP_STATE.wizardTextsMaterialized).toBe(true);
    expect(window.APP_STATE.testi).toEqual({});
    clickSave(document);
    expect(window.getDrafts()[0].nome).toBe('Marco · Invito');
    expect(window.Festas.getFestas()[0].nome).toBe('Marco');
  });

  test('without any name the festa is called after the kit', () => {
    const { window, document } = startFestaEditor({ name: '' });
    clickSave(document);
    expect(window.Festas.getFestas()[0].nome).toBe('Festa Prova');
  });

  test('saving again overwrites the same draft with a new updatedAt', () => {
    const { window, document } = startFestaEditor();
    clickSave(document);
    const first = window.getDrafts()[0];
    const now = jest.spyOn(window.Date, 'now').mockReturnValue(first.updatedAt + 5000);
    clickSave(document);
    now.mockRestore();
    const drafts = window.getDrafts();
    expect(drafts).toHaveLength(1);
    expect(drafts[0].id).toBe(first.id);
    expect(drafts[0].updatedAt).toBe(first.updatedAt + 5000);
    expect(window.Festas.getFestas()).toHaveLength(1);
    expect(window.APP_STATE._openDraftId).toBe(first.id);
  });

  test('the transient open draft id is never serialised', () => {
    const { window, document } = startFestaEditor();
    clickSave(document);
    expect(Object.keys(window.getDrafts()[0].state)).not.toContain('_openDraftId');
  });

  test('the festa age follows the edited badge and becomes null when it is deleted', () => {
    const { window, document, canvas } = startFestaEditor();
    setBadgeValue(window, canvas, 6);
    clickSave(document);
    expect(window.Festas.getFestas()[0].age).toBe(6);
    window.APP_STATE.badges = [];
    clickSave(document);
    expect(window.Festas.getFestas()[0].age).toBeNull();
  });

  test('leaving the wizard after picking the kit stores no festa', () => {
    const { window, document } = startFestaEditor();
    window.editor.exitEditor();
    click(window, document.getElementById('btn-prev-3'));
    expect(window.Festas.getFestas()).toHaveLength(0);
    expect(window.getDrafts()).toHaveLength(0);
  });

  test('a failing draft save writes no festa and shows the error toast', () => {
    const { window, document } = startFestaEditor();
    const saveDraft = window.saveDraft;
    window.saveDraft = jest.fn(() => false);
    clickSave(document);
    expect(window.saveDraft).toHaveBeenCalledTimes(1);
    expect(window.Festas.getFestas()).toHaveLength(0);
    expect(toastText(document)).toBe('Salvataggio fallito');
    window.saveDraft = saveDraft;
  });

  test('a failing in-place update leaves the festa untouched and shows the error toast', () => {
    const { window, document } = startFestaEditor();
    clickSave(document);
    const before = window.Festas.getFestas()[0];
    window.APP_STATE.font = 'Pacifico';
    window.updateDraft = jest.fn(() => false);
    clickSave(document);
    expect(window.updateDraft).toHaveBeenCalledTimes(1);
    expect(window.Festas.getFestas()[0]).toEqual(before);
    expect(toastText(document)).toBe('Salvataggio fallito');
  });

  test('a full localStorage fails the save, writes no festa and shows the error toast', () => {
    const { window, document } = startFestaEditor();
    const setItem = jest.spyOn(window.Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    clickSave(document);
    setItem.mockRestore();
    warn.mockRestore();
    expect(window.Festas.getFestas()).toHaveLength(0);
    expect(window.getDrafts()).toHaveLength(0);
    expect(toastText(document)).toBe('Salvataggio fallito');
  });

  test('a loose old-template save still opens the draft modal', () => {
    const app = loadApp();
    const { window, document } = app;
    window.scrollTo = () => {};
    window.HTMLCanvasElement.prototype.getContext = () => null;
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.editor.init();
    clickSave(document);
    expect(document.getElementById('modal-save-draft').hidden).toBe(false);
    expect(window.getDrafts()).toHaveLength(0);
    expect(window.Festas.getFestas()).toHaveLength(0);
  });
});

describe('festa draft restore', () => {
  test('a restored draft keeps its badge, filled zones and festa when the kit pieces are empty', () => {
    const { window, document } = startFestaEditor({ layout: true });
    window.APP_STATE.kitPieces = [];
    clickSave(document);
    const festaId = window.APP_STATE.festaId;
    const savedBadge = window.APP_STATE.badges[0];
    expect(savedBadge).toBeDefined();
    window.editor._useDraft(window.getDrafts()[0]);
    expect(window.APP_STATE.festaId).toBe(festaId);
    expect(window.APP_STATE.badges).toEqual([{ ...savedBadge, z: expect.any(Number) }]);
    expect(window.APP_STATE.kitPieces).toEqual([]);
    expect(window.APP_STATE._openDraftId).toBe(window.getDrafts()[0].id);
    expect(document.querySelectorAll('#card-canvas .badge-el')).toHaveLength(1);
  });

  test('the filled zone fields survive save, restore and the in-place update', () => {
    const { window, document } = startFestaEditor({ layout: true });
    expect(window.APP_STATE.filledZoneFields).toEqual(['festeggiato']);
    clickSave(document);
    expect(window.getDrafts()[0].state.filledZoneFields).toEqual(['festeggiato']);
    window.editor._useDraft(window.getDrafts()[0]);
    expect(window.APP_STATE.filledZoneFields).toEqual(['festeggiato']);
    clickSave(document);
    expect(window.getDrafts()).toHaveLength(1);
    expect(window.getDrafts()[0].state.filledZoneFields).toEqual(['festeggiato']);
    window.editor._useDraft(window.getDrafts()[0]);
    expect(window.APP_STATE.filledZoneFields).toEqual(['festeggiato']);
  });

  test('a restored draft saves in place instead of creating a second draft', () => {
    const { window, document } = startFestaEditor();
    clickSave(document);
    window.APP_STATE = { ...window.APP_STATE, _openDraftId: undefined };
    window.editor._useDraft(window.getDrafts()[0]);
    clickSave(document);
    expect(window.getDrafts()).toHaveLength(1);
  });

  test('keeping the same kit in the wizard keeps the festa id, a new kit starts a new festa', () => {
    const { window, document } = startFestaEditor();
    const festaId = window.APP_STATE.festaId;
    window.editor.exitEditor();
    window.wizard.goToStep(2);
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    expect(window.APP_STATE.festaId).toBe(festaId);
    click(window, document.querySelector('#step2 .template-card:not([data-kit-id])'));
    expect(window.APP_STATE.festaId).toBeNull();
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    expect(window.APP_STATE.festaId).toMatch(/^fst_/);
    expect(window.APP_STATE.festaId).not.toBe(festaId);
  });

  test('a wizard age change moves an unedited badge and keeps an edited one', () => {
    const { window, document, canvas } = startFestaEditor({ age: 5 });
    expect(window.APP_STATE.badges[0].value).toBe(5);
    window.editor.exitEditor();
    typeInto(window, '[data-field="age"]', '7');
    click(window, document.getElementById('btn-start-editor'));
    expect(window.APP_STATE.badges[0].value).toBe(7);
    setBadgeValue(window, canvas, 9);
    window.editor.exitEditor();
    typeInto(window, '[data-field="age"]', '8');
    click(window, document.getElementById('btn-start-editor'));
    expect(window.APP_STATE.badges[0].value).toBe(9);
  });
});

describe('drafts screen', () => {
  test('deleting a loose draft prunes the festas left without drafts and keeps the others', () => {
    const { window, document } = startFestaEditor();
    clickSave(document);
    window.Festas.upsertFesta({ id: 'fst_empty', nome: 'Vuota', updatedAt: 1 });
    window.saveDraft({ id: 'loose-1', nome: 'Vecchia', updatedAt: 1, state: { tipo: 'biglietto', template: {} } });
    expect(window.Festas.getFestas()).toHaveLength(2);
    window.editor._showDrafts();
    click(window, document.querySelector('#drafts-grid .my-tpl-delete'));
    click(window, document.querySelector('#confirm-dialog .confirm-btn-yes'));
    expect(window.getDrafts()).toHaveLength(1);
    expect(window.Festas.getFestas().map(festa => festa.id)).toEqual([window.APP_STATE.festaId]);
  });
});

describe('user templates from kit pieces', () => {
  test('a saved template has no festaId and using it starts a fresh festa with the kit pieces', () => {
    const { window, document } = startFestaEditor();
    const originalFestaId = window.APP_STATE.festaId;
    const pieceCount = window.APP_STATE.kitPieces.length;
    expect(pieceCount).toBeGreaterThan(0);
    expect(window.editor.saveAsTemplate('Mio', 'invito', 'Altro')).toBe(true);
    const template = window.getUserTemplates()[0];
    expect(template.kitId).toBe('test');
    expect(template.festaId).toBeUndefined();
    expect(template.snapshot.festaId).toBeUndefined();
    expect(template.snapshot.kitPieces).toHaveLength(pieceCount);
    window.editor._useUserTemplate(template);
    expect(window.APP_STATE.festaId).toMatch(/^fst_/);
    expect(window.APP_STATE.festaId).not.toBe(originalFestaId);
    expect(window.APP_STATE.kitId).toBe('test');
    expect(window.APP_STATE.kitPieces).toHaveLength(pieceCount);
    expect(window.APP_STATE.badges).toHaveLength(1);
    expect(document.querySelectorAll('#card-canvas .kitpiece-el')).toHaveLength(pieceCount);
    expect(window.APP_STATE._openDraftId).toBeUndefined();
    expect(document.querySelectorAll('#card-canvas .empty-zone')).toHaveLength(0);
  });

  test('a template with no kit pieces keeps its saved badge', () => {
    const { window } = startFestaEditor();
    window.APP_STATE.kitPieces = [];
    window.editor.saveAsTemplate('Mio', 'invito', 'Altro');
    const badge = window.APP_STATE.badges[0];
    window.editor._useUserTemplate(window.getUserTemplates()[0]);
    expect(window.APP_STATE.kitPieces).toEqual([]);
    expect(window.APP_STATE.badges).toEqual([{ ...badge, z: expect.any(Number) }]);
  });

  test('a template of an old base card has no kit and no festa', () => {
    const app = loadApp();
    const { window } = app;
    window.scrollTo = () => {};
    window.HTMLCanvasElement.prototype.getContext = () => null;
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.editor.init();
    window.editor.saveAsTemplate('Vecchio', 'biglietto', 'Altro');
    const template = window.getUserTemplates()[0];
    expect(template.kitId).toBeUndefined();
    window.editor._useUserTemplate(template);
    expect(window.APP_STATE.festaId).toBeNull();
  });
});
