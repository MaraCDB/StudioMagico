const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

const mobileViewport = { width: 390, height: 844 };

function buildUserTemplates(baseTemplate, categories) {
  return categories.map((categoria, index) => ({
    ...baseTemplate,
    isUserTemplate: true,
    id: `user-${index}`,
    nome: `Mio ${index}`,
    tipo: 'biglietto',
    ...(categoria ? { categoria } : {}),
  }));
}

function openStep2(categories = ['Compleanno', 'Compleanno', 'Altro']) {
  const app = loadApp(mobileViewport);
  const { window } = app;
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = null;
  const userTemplates = buildUserTemplates(window.TEMPLATES.biglietto[0], categories);
  window.getUserTemplates = () => userTemplates;
  window.wizard.goToStep(2);
  return { ...app, userTemplates };
}

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function chip(document, label) {
  return [...document.querySelectorAll('#step2 .user-template-filter .filter-chip')]
    .find((button) => button.textContent.trim() === label);
}

function visibleUserCards(document) {
  return [...document.querySelectorAll('#step2 .user-template-card')].filter((card) => !card.hidden);
}

describe('step 2 category filter for user templates', () => {
  test('renders chips for 2+ categories', () => {
    const { document } = openStep2();
    const labels = [...document.querySelectorAll('#step2 .user-template-filter .filter-chip')]
      .map((button) => button.textContent.trim());
    expect(labels).toEqual(['Tutti', 'Compleanno', 'Altro']);
  });

  test('the My models separator wraps its text in a paper label', () => {
    const { document } = openStep2().window;
    const label = document.querySelector('#step2 .user-tpls-separator > span.paper-label');
    expect(label).not.toBeNull();
    expect(label.textContent).toBe('I miei modelli');
  });

  test('renders no chip row with a single category', () => {
    const { document } = openStep2(['Compleanno', 'Compleanno']);
    expect(document.querySelector('#step2 .user-template-filter')).toBeNull();
  });

  test('clicking a chip hides cards of other categories', () => {
    const { window, document } = openStep2();
    click(window, chip(document, 'Altro'));
    const visible = visibleUserCards(document);
    expect(visible).toHaveLength(1);
    expect(visible[0].dataset.category).toBe('Altro');
  });

  test('Tutti shows all cards again', () => {
    const { window, document } = openStep2();
    click(window, chip(document, 'Altro'));
    click(window, chip(document, 'Tutti'));
    expect(visibleUserCards(document)).toHaveLength(3);
  });

  test('hiding the selected card clears the selection and disables Avanti', () => {
    const { window, document } = openStep2();
    const card = document.querySelector('#step2 .user-template-card[data-category="Compleanno"]');
    click(window, card);
    expect(window.APP_STATE.template).not.toBeNull();
    click(window, chip(document, 'Altro'));
    expect(window.APP_STATE.template).toBeNull();
    expect(card.classList.contains('selected')).toBe(false);
    expect(document.getElementById('btn-next-2').disabled).toBe(true);
  });

  test('card data-index values still match allTemplates after filtering', () => {
    const { window, document, userTemplates } = openStep2();
    click(window, chip(document, 'Altro'));
    click(window, visibleUserCards(document)[0]);
    expect(window.APP_STATE.template.id).toBe(userTemplates[2].id);
  });
});

describe('filtered user template cards stylesheet', () => {
  const css = readCss('wizard');

  test('a hidden user template card is not displayed on phone or desktop', () => {
    const rule = /#wizard \.user-template-card\[hidden\]\s*\{([^{}]*)\}/.exec(css);
    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/display:\s*none/);
    expect(rule[1]).not.toMatch(/!important/);
  });
});
