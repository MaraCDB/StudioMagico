const { loadApp } = require('./helpers/load-app');

function openStep2({ testMode = true, readyKits = [], tipo = 'invito' } = {}) {
  const app = loadApp();
  const { window } = app;
  window.THEME_KITS_READY = readyKits;
  if (testMode) window.history.pushState({}, '', '/?kit=test');
  window.scrollTo = () => {};
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = null;
  window.wizard.goToStep(2);
  return app;
}

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function typeAge(window, value) {
  const input = window.document.querySelector('[data-field="age"]');
  input.value = value;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

describe('kit cards in wizard step 2', () => {
  test('test mode adds one kit card after the base cards', () => {
    const { document, window } = openStep2();
    const baseCount = window.TEMPLATES.invito.length;
    expect(baseCount).toBe(5);
    expect(document.querySelectorAll('#step2 .template-card:not([data-kit-id])')).toHaveLength(baseCount);
    const kitCards = document.querySelectorAll('#step2 [data-kit-id="test"]');
    expect(kitCards).toHaveLength(1);
    expect(kitCards[0].querySelector('.template-name').textContent).toBe('Prova');
  });

  test('without the test query there is no kit card', () => {
    const { document } = openStep2({ testMode: false });
    expect(document.querySelectorAll('#step2 [data-kit-id]')).toHaveLength(0);
  });

  test('a ready kit replaces the base card with the same name', () => {
    const { document, window } = openStep2({ testMode: false, readyKits: ['birthday'] });
    const cards = document.querySelectorAll('#step2 .template-card');
    expect(cards).toHaveLength(window.TEMPLATES.invito.length);
    const kitCards = document.querySelectorAll('#step2 [data-kit-id="birthday"]');
    expect(kitCards).toHaveLength(1);
    const baseIndex = window.TEMPLATES.invito.findIndex((template) => template.nome === 'Compleanno');
    expect(kitCards[0].dataset.index).toBe(String(baseIndex));
  });

  test('the kit card thumbnail shows the hero piece over the kit background', () => {
    const { document } = openStep2();
    const card = document.querySelector('#step2 [data-kit-id="test"]');
    const hero = card.querySelector('.mini-sheet img.kit-card-hero');
    expect(hero.getAttribute('src')).toBe('assets/themes/test/hero.webp');
    expect(card.querySelector('.mini-sheet').getAttribute('style')).toContain('linear-gradient');
  });

  test('kit card thumbnail on formats without a hero piece falls back to tall', () => {
    const { document } = openStep2({ tipo: 'segnalibro' });
    const card = document.querySelector('#step2 [data-kit-id="test"]');
    expect(card).not.toBeNull();
    const hero = card.querySelector('.mini-sheet img.kit-card-hero');
    expect(hero).not.toBeNull();
    expect(hero.getAttribute('src')).toBe('assets/themes/test/tall.webp');
  });

  test('selecting the kit card sets the kit state', () => {
    const { document, window } = openStep2();
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    const state = window.APP_STATE;
    expect(state.kitId).toBe('test');
    expect(state.festaId).toMatch(/^fst_/);
    expect(state.template.kitId).toBe('test');
    expect(state.font).toBe('Baloo 2');
    expect(document.getElementById('btn-next-2').disabled).toBe(false);
  });

  test('selecting a normal card clears the kit state', () => {
    const { document, window } = openStep2();
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    window.APP_STATE.age = 6;
    click(window, document.querySelector('#step2 .template-card:not([data-kit-id])'));
    const state = window.APP_STATE;
    expect(state.kitId).toBeNull();
    expect(state.festaId).toBeNull();
    expect(state.age).toBeNull();
    expect(state.template.kitId).toBeUndefined();
  });

  test('coming back to step 2 keeps the kit card selected', () => {
    const { document, window } = openStep2();
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    window.wizard.goToStep(3);
    window.wizard.goToStep(2);
    expect(document.querySelector('#step2 [data-kit-id="test"]').classList.contains('selected')).toBe(true);
  });
});

describe('age field in wizard step 3', () => {
  test('is shown for a kit and writes the parsed age without touching the texts', () => {
    const { document, window } = openStep2();
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    window.wizard.goToStep(3);
    const input = document.querySelector('#step3 [data-field="age"]');
    expect(input.type).toBe('number');
    expect(input.getAttribute('min')).toBe('1');
    expect(input.getAttribute('max')).toBe('99');
    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(input.getAttribute('placeholder')).toBe('Es: 5');
    expect(document.querySelector('label[for="' + input.id + '"]').textContent).toBe('Quanti anni compie?');
    typeAge(window, '6');
    expect(window.APP_STATE.age).toBe(6);
    expect(window.APP_STATE.testi).not.toHaveProperty('age');
    typeAge(window, '');
    expect(window.APP_STATE.age).toBeNull();
  });

  test('shows the stored age again when the step is reopened', () => {
    const { document, window } = openStep2();
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    window.wizard.goToStep(3);
    typeAge(window, '7');
    window.wizard.goToStep(2);
    window.wizard.goToStep(3);
    expect(document.querySelector('#step3 [data-field="age"]').value).toBe('7');
  });

  test('is hidden for a normal card', () => {
    const { document, window } = openStep2();
    click(window, document.querySelector('#step2 .template-card:not([data-kit-id])'));
    window.wizard.goToStep(3);
    expect(document.querySelector('#step3 [data-field="age"]')).toBeNull();
  });

  test('a normal card selected after a kit hides the field and clears the age', () => {
    const { document, window } = openStep2();
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    window.wizard.goToStep(3);
    typeAge(window, '6');
    window.wizard.goToStep(2);
    click(window, document.querySelector('#step2 .template-card:not([data-kit-id])'));
    window.wizard.goToStep(3);
    expect(document.querySelector('#step3 [data-field="age"]')).toBeNull();
    expect(window.APP_STATE.age).toBeNull();
  });
});

describe('wizard state and exports', () => {
  test('a fresh state has no kit, and restart resets the kit keys', () => {
    const { document, window } = openStep2();
    expect(window.APP_STATE.kitId).toBeNull();
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    window.APP_STATE.age = 5;
    window.wizard.restartWizard();
    expect(window.APP_STATE.kitId).toBeNull();
    expect(window.APP_STATE.festaId).toBeNull();
    expect(window.APP_STATE.age).toBeNull();
  });

  test('changing the format drops the kit selection', () => {
    const { document, window } = openStep2();
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    window.wizard.goToStep(1);
    click(window, document.querySelector('#step1 [data-tipo="biglietto"]'));
    expect(window.APP_STATE.template).toBeNull();
    expect(window.APP_STATE.kitId).toBeNull();
    expect(window.APP_STATE.festaId).toBeNull();
  });

  test('exposes the format labels and the field map', () => {
    const { window } = loadApp();
    expect(window.wizard.FORMAT_LABELS).toEqual({
      invito: 'Invito',
      biglietto: 'Biglietto',
      certificato: 'Certificato',
      segnalibro: 'Segnalibro',
      striscione: 'Striscione',
    });
    expect(Object.keys(window.wizard.CAMPI_PER_TIPO).sort()).toEqual(Object.keys(window.wizard.FORMAT_LABELS).sort());
  });
});

describe('editor start from the wizard', () => {
  test('a kit card puts one kit piece per non-ground recipe placement on the canvas', () => {
    const { document, window } = openStep2();
    click(window, document.querySelector('#step2 [data-kit-id="test"]'));
    window.wizard.goToStep(3);
    document.getElementById('btn-start-editor').click();
    const expected = window.ThemeKits.RECIPES.invito.pieces.filter((entry) => entry.piece !== 'ground');
    expect(document.querySelectorAll('#card-canvas .kitpiece-el')).toHaveLength(expected.length);
    expect(window.APP_STATE.kitPieces).toHaveLength(expected.length);
    expect(window.APP_STATE.kitPieces.every((entry) => entry.kitId === 'test')).toBe(true);
    expect(new Set(window.APP_STATE.kitPieces.map((entry) => entry.id)).size).toBe(expected.length);
  });

  test('a normal template leaves the canvas without kit pieces', () => {
    const { document, window } = openStep2();
    click(window, document.querySelector('#step2 .template-card:not([data-kit-id])'));
    window.wizard.goToStep(3);
    document.getElementById('btn-start-editor').click();
    expect(window.APP_STATE.template).toBe(window.TEMPLATES.invito[0]);
    expect(window.APP_STATE.kitId).toBeNull();
    expect(document.querySelectorAll('#card-canvas .kitpiece-el')).toHaveLength(0);
  });
});

describe('kit pieces when the kit changes', () => {
  function startEditorWithKit(app, kitSelector) {
    const { document, window } = app;
    click(window, document.querySelector(kitSelector));
    window.wizard.goToStep(3);
    document.getElementById('btn-start-editor').click();
  }

  function returnToStep2(app) {
    app.window.editor.exitEditor();
    app.window.wizard.goToStep(2);
  }

  function pieceCount(window, tipo) {
    return window.ThemeKits.RECIPES[tipo].pieces.filter((entry) => entry.piece !== 'ground').length;
  }

  test('another kit card gives only the new recipe pieces', () => {
    const app = openStep2({ readyKits: ['birthday'] });
    const { document, window } = app;
    startEditorWithKit(app, '#step2 [data-kit-id="test"]');
    const firstIds = window.APP_STATE.kitPieces.map((entry) => entry.id);
    returnToStep2(app);
    startEditorWithKit(app, '#step2 [data-kit-id="birthday"]');
    const pieces = window.APP_STATE.kitPieces;
    expect(pieces).toHaveLength(pieceCount(window, 'invito'));
    expect(pieces.every((entry) => entry.kitId === 'birthday')).toBe(true);
    expect(pieces.some((entry) => firstIds.includes(entry.id))).toBe(false);
    expect(document.querySelectorAll('#card-canvas .kitpiece-el')).toHaveLength(pieces.length);
  });

  test('a normal card after a kit leaves no kit pieces', () => {
    const app = openStep2();
    const { document, window } = app;
    startEditorWithKit(app, '#step2 [data-kit-id="test"]');
    returnToStep2(app);
    startEditorWithKit(app, '#step2 .template-card:not([data-kit-id])');
    expect(window.APP_STATE.kitPieces).toHaveLength(0);
    expect(document.querySelectorAll('#card-canvas .kitpiece-el')).toHaveLength(0);
  });

  test('changing the format after a kit leaves no kit pieces', () => {
    const app = openStep2();
    const { document, window } = app;
    startEditorWithKit(app, '#step2 [data-kit-id="test"]');
    app.window.editor.exitEditor();
    window.wizard.goToStep(1);
    click(window, document.querySelector('#step1 [data-tipo="biglietto"]'));
    expect(window.APP_STATE.kitPieces).toHaveLength(0);
  });

  test('selecting the same kit again keeps the pieces', () => {
    const app = openStep2();
    const { document, window } = app;
    startEditorWithKit(app, '#step2 [data-kit-id="test"]');
    const before = window.APP_STATE.kitPieces.map((entry) => entry.id);
    returnToStep2(app);
    startEditorWithKit(app, '#step2 [data-kit-id="test"]');
    expect(window.APP_STATE.kitPieces.map((entry) => entry.id)).toEqual(before);
    expect(document.querySelectorAll('#card-canvas .kitpiece-el')).toHaveLength(before.length);
  });
});
