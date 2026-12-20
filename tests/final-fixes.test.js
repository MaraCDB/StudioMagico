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

function startFestaEditor(tipo = 'invito') {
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
  typeInto(window, `.wizard-input[data-field="${window.wizard.CAMPI_PER_TIPO[tipo][0].id}"]`, 'Marco');
  typeInto(window, '[data-field="age"]', '5');
  click(window, document.getElementById('btn-start-editor'));
  return app;
}

function clickSave(document) {
  click(document.defaultView, document.querySelector('.action-btn-save-draft'));
}

function openFestaDrafts(pieceCount) {
  const app = startFestaEditor();
  clickSave(app.document);
  if (pieceCount > 1) {
    app.window.editor.openFestaFormat(app.window.APP_STATE.festaId, 'biglietto');
    clickSave(app.document);
  }
  app.window.editor._showDrafts();
  return app;
}

function openPlainEditor() {
  const app = loadApp();
  const { window } = app;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = () => {};
  window.history.pushState({}, '', '/?kit=test');
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  return app;
}

describe('lettering of an unknown kit', () => {
  test('a lettering whose kit is gone renders with the birthday palette', () => {
    const { window, document } = openPlainEditor();
    window.APP_STATE.kitId = 'gone';
    window.APP_STATE.letterings = [{
      id: 'lt_1', text: 'Evviva', style: 'ribbon', colorIndex: 0, xPct: 50, yPct: 50, widthPct: 40, rotation: 0, z: 1
    }];
    expect(() => window.editor.renderLetterings()).not.toThrow();
    expect(document.querySelectorAll('#card-canvas .lettering-el')).toHaveLength(1);
  });
});

describe('kit piece tooltips', () => {
  test('each kit piece button has its Italian label as title and aria-label', () => {
    const { document } = openPlainEditor();
    const expected = {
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
    const buttons = [...document.querySelectorAll('#panel-sticker [data-kit-piece]')];
    expect(buttons).toHaveLength(9);
    buttons.forEach(button => {
      const label = expected[button.dataset.kitPiece];
      expect(button.title).toBe(label);
      expect(button.getAttribute('aria-label')).toBe(label);
    });
  });
});

describe('saveAsTemplate on a card without a kit', () => {
  test('keeps the letterings, badges, kit pieces and zone fields and sets no kitId', () => {
    const { window } = openPlainEditor();
    window.editor.addLettering('Evviva', 'ribbon', 1);
    window.APP_STATE.badges = [{ id: 'b1', value: 3 }];
    window.APP_STATE.kitPieces = [{ id: 'kp1', kitId: 'test', piece: 'hero' }];
    window.APP_STATE.filledZoneFields = ['principale'];
    expect(window.editor.saveAsTemplate('Senza kit', 'biglietto', 'Altro')).toBe(true);
    const template = window.getUserTemplates()[0];
    expect(template.kitId).toBeUndefined();
    expect(template.snapshot.letterings).toHaveLength(1);
    expect(template.snapshot.letterings[0].text).toBe('Evviva');
    expect(template.snapshot.badges).toEqual([{ id: 'b1', value: 3 }]);
    expect(template.snapshot.kitPieces).toEqual([{ id: 'kp1', kitId: 'test', piece: 'hero' }]);
    expect(template.snapshot.filledZoneFields).toEqual(['principale']);
  });
});

describe('wizard picking a user template', () => {
  function openStep2With(userTemplate) {
    const app = loadApp();
    const { window } = app;
    window.scrollTo = () => {};
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = null;
    window.getUserTemplates = () => [{
      ...window.TEMPLATES.biglietto[0],
      isUserTemplate: true,
      id: 'user-1',
      nome: 'Mio',
      tipo: 'biglietto',
      ...userTemplate
    }];
    window.wizard.goToStep(2);
    return app;
  }

  test('a user template made on a kit restores the kit and starts a new festa', () => {
    const { window, document } = openStep2With({ kitId: 'test' });
    click(window, document.querySelector('#step2 .user-template-card'));
    expect(window.APP_STATE.kitId).toBe('test');
    expect(window.APP_STATE.festaId).toMatch(/^fst_/);
  });

  test('a user template without a kit keeps kitId and festaId empty', () => {
    const { window, document } = openStep2With({});
    click(window, document.querySelector('#step2 .user-template-card'));
    expect(window.APP_STATE.kitId).toBeNull();
    expect(window.APP_STATE.festaId).toBeNull();
  });
});

describe('deleting a piece of a festa set', () => {
  const confirmMessage = 'Cancellare questo pezzo della festa?';

  test('the delete button is labelled in Italian and holds no emoji', () => {
    const { document } = openFestaDrafts(1);
    const button = document.querySelector('.festa-piece[data-tipo="invito"] .festa-piece-delete');
    expect(button.getAttribute('aria-label')).toBe('Cancella pezzo');
    expect(findEmoji(button.outerHTML)).toEqual([]);
  });

  test('tapping delete asks for confirmation and does not open the piece', () => {
    const { window, document } = openFestaDrafts(2);
    click(window, document.querySelector('.festa-piece[data-tipo="invito"] .festa-piece-delete'));
    expect(document.querySelector('#confirm-dialog .confirm-message').textContent)
      .toBe(confirmMessage);
    expect(document.getElementById('editor').hidden).toBe(true);
  });

  test('confirming turns the slot back into a + slot and keeps the festa', () => {
    const { window, document } = openFestaDrafts(2);
    click(window, document.querySelector('.festa-piece[data-tipo="invito"] .festa-piece-delete'));
    click(window, document.querySelector('#confirm-dialog .confirm-btn-yes'));
    expect(document.querySelector('.festa-piece[data-tipo="invito"]')).toBeNull();
    expect(document.querySelector('.festa-slot-add[data-tipo="invito"]').textContent).toBe('+ Invito');
    expect(document.querySelectorAll('.festa-piece')).toHaveLength(1);
    expect(window.getDrafts()).toHaveLength(1);
    expect(window.Festas.getFestas()).toHaveLength(1);
  });

  test('deleting the last piece removes the festa', () => {
    const { window, document } = openFestaDrafts(1);
    click(window, document.querySelector('.festa-piece .festa-piece-delete'));
    click(window, document.querySelector('#confirm-dialog .confirm-btn-yes'));
    expect(window.getDrafts()).toHaveLength(0);
    expect(window.Festas.getFestas()).toHaveLength(0);
    expect(document.querySelectorAll('.festa-set')).toHaveLength(0);
  });

  test('cancelling deletes nothing', () => {
    const { window, document } = openFestaDrafts(1);
    click(window, document.querySelector('.festa-piece .festa-piece-delete'));
    click(window, document.querySelector('#confirm-dialog .confirm-btn-no'));
    expect(window.getDrafts()).toHaveLength(1);
    expect(window.Festas.getFestas()).toHaveLength(1);
    expect(document.querySelectorAll('.festa-piece')).toHaveLength(1);
  });
});
