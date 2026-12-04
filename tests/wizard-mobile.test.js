const { loadApp } = require('./helpers/load-app');

const mobileViewport = { width: 390, height: 844 };

function openStep(step, tipo = 'biglietto') {
  const app = loadApp(mobileViewport);
  const { window } = app;
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = window.TEMPLATES[tipo][0];
  window.wizard.goToStep(step);
  return app;
}

describe('wizard mobile structure', () => {
  test('theme cards have image and label parts', () => {
    const { document, window } = openStep(2);
    const cards = [...document.querySelectorAll('#step2 .template-card')];
    expect(cards.length).toBe(window.TEMPLATES.biglietto.length);
    cards.forEach((card, index) => {
      expect(card.querySelector('.mini-sheet')).not.toBeNull();
      expect(card.querySelector('.template-name').textContent).toBe(window.TEMPLATES.biglietto[index].nome);
    });
  });

  test('type cards have image and label parts', () => {
    const { document } = openStep(1);
    const cards = [...document.querySelectorAll('#step1 .type-card')];
    expect(cards.length).toBeGreaterThan(0);
    cards.forEach((card) => {
      expect(card.querySelector('.mini-sheet')).not.toBeNull();
      expect(card.querySelector('.type-name').textContent.trim()).not.toBe('');
    });
  });

  test('theme card miniature carries the sheet background', () => {
    const { document, window } = openStep(2);
    const sheet = document.querySelector('#step2 .template-card .mini-sheet');
    expect(sheet.getAttribute('style')).toContain(window.TEMPLATES.biglietto[0].background);
  });

  test('step 3 inputs keep 16px', () => {
    const { document } = openStep(3);
    const fields = [...document.querySelectorAll('#step3 input, #step3 textarea')];
    expect(fields.length).toBeGreaterThan(0);
    fields.forEach((field) => expect(field.classList.contains('wizard-input')).toBe(true));
  });

  test('step 3 shows a small preview of the chosen theme', () => {
    const { document } = openStep(3);
    const preview = document.querySelector('#step3 .sheet-preview');
    expect(preview).not.toBeNull();
    expect(preview.querySelector('.mini-sheet')).not.toBeNull();
    const fieldIds = [...preview.querySelectorAll('.mini-sheet-line[data-field]')].map((line) => line.dataset.field);
    expect(fieldIds).toEqual(['a_chi', 'messaggio', 'firma']);
  });

  test.each([1, 2, 3])('changing to step %i scrolls the page to the top', (step) => {
    const app = loadApp(mobileViewport);
    const scrollTo = jest.fn();
    app.window.scrollTo = scrollTo;
    app.window.APP_STATE.tipo = 'biglietto';
    app.window.APP_STATE.template = app.window.TEMPLATES.biglietto[0];
    app.window.wizard.goToStep(step);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
  });

  test.each([1, 2, 3])('cta stays outside the scroll area in step %i', (step) => {
    const { document } = openStep(step);
    const section = document.getElementById(`step${step}`);
    const scroll = section.querySelector('.wizard-scroll');
    const next = section.querySelector('.btn-primary');
    expect(scroll).not.toBeNull();
    expect(next).not.toBeNull();
    expect(scroll.contains(next)).toBe(false);
    expect(next.closest('.nav-buttons').parentElement).toBe(scroll.parentElement);
  });
});
