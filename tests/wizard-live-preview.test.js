const { loadApp } = require('./helpers/load-app');

const desktopViewport = { width: 1280, height: 800 };

function openStep3(template) {
  const app = loadApp(desktopViewport);
  const { window } = app;
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = template || window.TEMPLATES.biglietto[0];
  window.wizard.goToStep(3);
  return app;
}

function typeInto(window, input, value) {
  input.value = value;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

describe('wizard step 3 live preview', () => {
  test('typing updates the preview line and the app state', () => {
    const { document, window } = openStep3();
    const input = document.getElementById('field-messaggio');
    typeInto(window, input, 'Tanti auguri');
    expect(document.querySelector('.sheet-preview [data-field="messaggio"]').textContent).toBe('Tanti auguri');
    expect(window.APP_STATE.testi.messaggio).toBe('Tanti auguri');
  });

  test('the form inputs are not touched by the preview update', () => {
    const { document, window } = openStep3();
    const input = document.getElementById('field-a_chi');
    typeInto(window, input, 'Luca');
    expect(input.value).toBe('Luca');
    expect(document.querySelectorAll('#step3 .wizard-input[data-field]').length).toBe(3);
  });

  test('texts already in the state show on the first render', () => {
    const app = loadApp(desktopViewport);
    const { document, window } = app;
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.APP_STATE.testi = { firma: 'Nonna' };
    window.wizard.goToStep(3);
    expect(document.querySelector('.sheet-preview [data-field="firma"]').textContent).toBe('Nonna');
  });

  test('the font picker sets the preview font family', () => {
    const { document } = openStep3();
    const option = [...document.querySelectorAll('#step3 .font-option')].find((item) => item.dataset.font === 'Caveat');
    option.click();
    expect(document.querySelector('.sheet-preview .mini-sheet').style.fontFamily).toContain('Caveat');
  });

  test('a template without svg still shows the text strips on a blank sheet', () => {
    const { document, window } = openStep3({ nome: 'Mio', svg: null, background: '#ffd9e8', isUserTemplate: true });
    const preview = document.querySelector('.sheet-preview');
    expect(preview.querySelector('.mini-sheet-art')).toBeNull();
    expect(preview.querySelectorAll('.mini-sheet-zone')).toHaveLength(1);
    typeInto(window, document.getElementById('field-messaggio'), 'Ciao');
    expect(preview.querySelector('[data-field="messaggio"]').textContent).toBe('Ciao');
  });

  test('the preview is hidden from assistive technology', () => {
    const { document } = openStep3();
    expect(document.querySelector('#step3 .sheet-preview').getAttribute('aria-hidden')).toBe('true');
  });

  test('step 3 buttons are stickers', () => {
    const { document } = openStep3();
    expect(document.getElementById('btn-start-editor').classList.contains('ui-sticker')).toBe(true);
    expect(document.getElementById('btn-prev-3').classList.contains('ui-sticker')).toBe(true);
  });
});
