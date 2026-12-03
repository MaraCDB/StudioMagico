const { loadApp } = require('./helpers/load-app');

const MALICIOUS_AGE = '" autofocus onfocus="x';

function prepare(app) {
  const { window } = app;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = () => {};
  return window;
}

function draftState(window, extra = {}) {
  return {
    tipo: 'biglietto',
    template: window.TEMPLATES.biglietto[0],
    testi: {},
    kitId: 'test',
    ...extra
  };
}

function storeFestas(window, festas) {
  window.localStorage.setItem('studiomagico_festas', JSON.stringify(festas));
}

describe('tampered age', () => {
  test('a draft with a malicious age opens with a null age and a safe step-3 input', () => {
    const app = loadApp();
    const window = prepare(app);
    window.editor._useDraft({ id: 'd1', state: draftState(window, { age: MALICIOUS_AGE }) });
    expect(window.APP_STATE.age).toBeNull();
    window.APP_STATE.kitId = 'test';
    window.wizard.goToStep(3);
    const ageInput = window.document.getElementById('field-age');
    expect(ageInput.hasAttribute('onfocus')).toBe(false);
    expect(ageInput.hasAttribute('autofocus')).toBe(false);
  });

  test('step 3 escapes an age that bypassed the load coercion', () => {
    const app = loadApp();
    const { window } = app;
    window.APP_STATE.kitId = 'test';
    window.APP_STATE.age = MALICIOUS_AGE;
    window.wizard.goToStep(3);
    const ageInput = window.document.getElementById('field-age');
    expect(ageInput.hasAttribute('onfocus')).toBe(false);
    expect(ageInput.getAttribute('value')).toBe(MALICIOUS_AGE);
  });

  test('a festa with a malicious age opens a format with a null age', () => {
    const app = loadApp();
    const window = prepare(app);
    window.THEME_KITS_READY = [];
    storeFestas(window, [{ id: 'fst_a', kitId: 'test', nome: 'Marco', age: MALICIOUS_AGE }]);
    window.editor.openFestaFormat('fst_a', 'biglietto');
    expect(window.APP_STATE.age).toBeNull();
  });

  test('a festa with an integer age keeps it', () => {
    const app = loadApp();
    const window = prepare(app);
    storeFestas(window, [{ id: 'fst_a', kitId: 'test', nome: 'Marco', age: 7 }]);
    window.editor.openFestaFormat('fst_a', 'biglietto');
    expect(window.APP_STATE.age).toBe(7);
  });
});

describe('tampered festas storage', () => {
  test('getFestas keeps only well-formed festas', () => {
    const app = loadApp();
    const { window } = app;
    storeFestas(window, [null, 5, 'x', { id: 7 }, { id: 'fst_a', kitId: 'test' }]);
    expect(window.Festas.getFestas()).toEqual([{ id: 'fst_a', kitId: 'test' }]);
  });

  test('the drafts screen renders and festa operations work around bad elements', () => {
    const app = loadApp();
    const window = prepare(app);
    storeFestas(window, [null, 5, { id: 'fst_a', kitId: 'test', nome: 'Marco' }]);
    expect(() => window.editor._showDrafts()).not.toThrow();
    expect(window.Festas.getFesta('fst_a')).not.toBeNull();
    expect(window.Festas.upsertFesta({ id: 'fst_b', kitId: 'test' })).toBe(true);
    expect(() => window.Festas.deleteFesta('fst_a')).not.toThrow();
    expect(() => window.Festas.pruneEmpty([])).not.toThrow();
  });
});

describe('tampered lettering', () => {
  function openWithLetterings(letterings) {
    const app = loadApp();
    const window = prepare(app);
    window.editor._useDraft({ id: 'd1', state: draftState(window, { letterings }) });
    return window;
  }

  test('a non-integer colorIndex falls back to the first palette color', () => {
    const window = openWithLetterings([
      { id: 'l1', style: 'ribbon', text: 'Ciao', colorIndex: 'x', xPct: 10, yPct: 10, widthPct: 40, rotation: 0, z: 1 }
    ]);
    const shape = window.document.querySelector('#card-canvas .lettering-el[data-id="l1"] .lettering-shape');
    expect(shape).not.toBeNull();
    expect(shape.getAttribute('fill')).toBe(window.ThemeKits.getKit('test').palette[0]);
  });

  test('a negative or fractional colorIndex falls back to the first palette color', () => {
    const window = openWithLetterings([
      { id: 'l1', style: 'ribbon', text: 'Ciao', colorIndex: -3, xPct: 10, yPct: 10, widthPct: 40, rotation: 0, z: 1 }
    ]);
    const shape = window.document.querySelector('#card-canvas .lettering-el[data-id="l1"] .lettering-shape');
    expect(shape.getAttribute('fill')).toBe(window.ThemeKits.getKit('test').palette[0]);
  });

  test('a prototype-key style is skipped without throwing', () => {
    const app = loadApp();
    const window = prepare(app);
    const letterings = [
      { id: 'l1', style: '__proto__', text: 'Ciao', colorIndex: 'x', xPct: 10, yPct: 10, widthPct: 40, rotation: 0, z: 1 }
    ];
    expect(() => window.editor._useDraft({ id: 'd1', state: draftState(window, { letterings }) })).not.toThrow();
    expect(window.document.querySelector('#card-canvas .lettering-el')).toBeNull();
  });
});
