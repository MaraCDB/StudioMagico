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
      expect(card.querySelector('.card-thumb')).not.toBeNull();
      const label = card.querySelector('.card-label');
      expect(label).not.toBeNull();
      expect(label.querySelector('.template-name').textContent).toBe(window.TEMPLATES.biglietto[index].nome);
    });
  });

  test('type cards have image and label parts', () => {
    const { document } = openStep(1);
    const cards = [...document.querySelectorAll('#step1 .type-card')];
    expect(cards.length).toBeGreaterThan(0);
    cards.forEach((card) => {
      expect(card.querySelector('.card-thumb .type-emoji')).not.toBeNull();
      expect(card.querySelector('.card-label .type-name').textContent.trim()).not.toBe('');
    });
  });

  test('theme card carries the sheet background as a custom property', () => {
    const { document, window } = openStep(2);
    const card = document.querySelector('#step2 .template-card');
    expect(card.getAttribute('style')).toContain('--card-bg');
    expect(card.getAttribute('style')).toContain(window.TEMPLATES.biglietto[0].coloreAccento);
  });

  test('step 3 inputs keep 16px', () => {
    const { document } = openStep(3);
    const fields = [...document.querySelectorAll('#step3 input, #step3 textarea')];
    expect(fields.length).toBeGreaterThan(0);
    fields.forEach((field) => expect(field.classList.contains('wizard-input')).toBe(true));
  });

  test('step 3 shows a small preview of the chosen theme', () => {
    const { document, window } = openStep(3);
    const preview = document.querySelector('#step3 .sheet-preview');
    expect(preview).not.toBeNull();
    expect(preview.querySelector('.card-thumb')).not.toBeNull();
    expect(preview.querySelector('.template-name').textContent).toBe(window.TEMPLATES.biglietto[0].nome);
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
