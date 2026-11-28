const { loadApp } = require('./helpers/load-app');

const changedColor = '#123456';

function openEditorAndChangeBackground() {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  const catalogEntry = window.TEMPLATES.biglietto[0];
  const originalBackground = catalogEntry.background;
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = catalogEntry;
  window.editor.init();
  window.tools.background._mode = 'solid';
  window.tools.background._solidColor = changedColor;
  window.tools.background._applyBackground(true);
  return { ...app, catalogEntry, originalBackground };
}

describe('background tool and the theme catalog', () => {
  test('changing the background leaves the catalog entry untouched', () => {
    const { window, catalogEntry, originalBackground } = openEditorAndChangeBackground();
    expect(window.TEMPLATES.biglietto[0].background).toBe(originalBackground);
    expect(window.APP_STATE.template.background).toBe(changedColor);
    expect(window.APP_STATE.template.svg).toBe(catalogEntry.svg);
  });

  test('undo restores the original background', () => {
    const { window, originalBackground } = openEditorAndChangeBackground();
    window.editor.undo();
    expect(window.APP_STATE.template.background).toBe(originalBackground);
  });

  test('step 2 keeps the base theme selected after a background change', () => {
    const { window, document } = openEditorAndChangeBackground();
    window.editor._showWizard();
    window.wizard.goToStep(2);
    const card = document.querySelector('#step2 [data-index="0"]');
    expect(card.classList.contains('selected')).toBe(true);
  });

  test('clicking the same format again keeps template and texts', () => {
    const { window, document } = openEditorAndChangeBackground();
    window.APP_STATE.testi = { a: 'x' };
    window.editor._showWizard();
    window.wizard.goToStep(1);
    document.querySelector('#step1 [data-tipo="biglietto"]')
      .dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(window.APP_STATE.template).not.toBeNull();
    expect(window.APP_STATE.testi).toEqual({ a: 'x' });
  });
});
