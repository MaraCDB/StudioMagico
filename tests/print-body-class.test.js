const { loadApp } = require('./helpers/load-app');

function openPiece(window, tipo) {
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = window.TEMPLATES[tipo === 'colora' ? 'biglietto' : tipo][0];
  window.editor.init();
}

function printClasses(document) {
  return Array.from(document.body.classList).filter((name) => name.startsWith('print-'));
}

describe('print class on the body', () => {
  let app;

  beforeEach(() => {
    app = loadApp({ width: 390, height: 844 });
    app.window.scrollTo = () => {};
    app.window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  });

  test('init invito then biglietto leaves only print-biglietto', () => {
    const { window, document } = app;
    openPiece(window, 'invito');
    openPiece(window, 'biglietto');
    expect(printClasses(document)).toEqual(['print-biglietto']);
  });

  test('init colora then biglietto leaves only print-biglietto', () => {
    const { window, document } = app;
    openPiece(window, 'colora');
    openPiece(window, 'biglietto');
    expect(printClasses(document)).toEqual(['print-biglietto']);
  });

  test('removes print-* classes without touching other body classes', () => {
    const { window, document } = app;
    document.body.classList.add('printing', 'custom', 'print-striscione');
    openPiece(window, 'biglietto');
    expect(printClasses(document)).toEqual(['print-biglietto']);
    expect(document.body.classList.contains('printing')).toBe(true);
    expect(document.body.classList.contains('custom')).toBe(true);
  });
});
