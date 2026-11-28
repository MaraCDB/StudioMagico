const { loadApp } = require('./helpers/load-app');

function openBaseTheme() {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.localStorage.clear();
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  return app;
}

describe('user templates and the theme drawing', () => {
  test('saves the base theme svg when the type matches', () => {
    const { window } = openBaseTheme();
    window.editor.saveAsTemplate('x', 'biglietto', 'Altro');
    expect(window.getUserTemplates()[0].svg).toBe(window.TEMPLATES.biglietto[0].svg);
  });

  test('saves null svg when the chosen type differs', () => {
    const { window } = openBaseTheme();
    window.editor.saveAsTemplate('x', 'segnalibro', 'Altro');
    expect(window.getUserTemplates()[0].svg).toBeNull();
  });

  test('a new template reopens with the drawing', () => {
    const { window, document } = openBaseTheme();
    window.editor.saveAsTemplate('x', 'biglietto', 'Altro');
    window.editor._useUserTemplate(window.getUserTemplates()[0]);
    expect(document.querySelector('#card-canvas svg.template-svg')).not.toBeNull();
  });

  test('a legacy template with svg null reopens with the gradient only', () => {
    const { window, document } = openBaseTheme();
    const legacyTemplate = {
      id: 'utpl_old',
      nome: 'old',
      tipo: 'biglietto',
      isUserTemplate: true,
      background: 'red',
      svg: null,
      snapshot: { stickers: [], textElements: [], tapes: [], coloredZones: {}, photos: [], shapes: [] }
    };
    window.editor._useUserTemplate(legacyTemplate);
    const canvas = document.getElementById('card-canvas');
    expect(canvas.querySelector('svg.template-svg')).toBeNull();
    expect(canvas.style.background).toContain('red');
  });

  test('free mode and colora save null svg', () => {
    const { window } = openBaseTheme();
    window.editor.initFree('biglietto', '#fff');
    window.editor.saveAsTemplate('x', 'biglietto', 'Altro');
    expect(window.getUserTemplates()[0].svg).toBeNull();
  });
});
