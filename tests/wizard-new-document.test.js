const { loadApp } = require('./helpers/load-app');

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

function startApp() {
  const app = loadApp();
  app.window.THEME_KITS_READY = [];
  app.window.scrollTo = () => {};
  stubLayout(app.window);
  return app;
}

function createDocument({ window, document }, tipo, texts) {
  window.wizard.goToStep(1);
  click(window, document.querySelector(`#step1 .type-card[data-tipo="${tipo}"]`));
  window.wizard.goToStep(2);
  click(window, document.querySelector('#step2 .template-card:not([data-kit-id])'));
  window.wizard.goToStep(3);
  Object.entries(texts).forEach(([field, value]) => {
    typeInto(window, `.wizard-input[data-field="${field}"]`, value);
  });
  click(window, document.getElementById('btn-start-editor'));
}

function goHomeByLogoAndOpenWizard({ window, document }) {
  click(window, document.getElementById('header-logo'));
  click(window, document.getElementById('path-wizard'));
}

function sheetTexts(window) {
  return window.APP_STATE.textElements.map(element => element.testo);
}

describe('a new wizard document after going home by the logo', () => {
  test('a new invitation shows only its own texts, none from the previous certificate', () => {
    const app = startApp();
    createDocument(app, 'certificato', { premiato: 'Mara', motivazione: 'mmmmm', firmato_da: 'mdoajdosp' });
    goHomeByLogoAndOpenWizard(app);
    createDocument(app, 'invito', { festeggiato: 'Ambra compie 4 Anni', quando: 'Sabato', dove: 'Via' });

    expect(sheetTexts(app.window)).toEqual(['Ambra compie 4 Anni', 'Sabato', 'Via']);
    const shownTexts = [...app.document.querySelectorAll('#card-canvas .text-el')].map(element => element.textContent);
    expect(shownTexts.join(' ')).not.toMatch(/Mara|mmmmm|mdoajdosp/);
  });

  test('a new certificate after an invitation shows only its own texts', () => {
    const app = startApp();
    createDocument(app, 'invito', { festeggiato: 'Mara', quando: 'mmmmm', dove: 'Via' });
    goHomeByLogoAndOpenWizard(app);
    createDocument(app, 'certificato', { premiato: 'Ambra' });

    expect(sheetTexts(app.window)).toEqual(['Ambra']);
  });

  test('going back to the texts of the same document keeps its decorations', () => {
    const app = startApp();
    createDocument(app, 'invito', { festeggiato: 'Ambra' });
    app.window.APP_STATE.stickers.push({ id: 'sticker-1', x: 10, y: 10, size: 40, rotation: 0, src: 'assets/x.png' });
    goHomeByLogoAndOpenWizard(app);
    app.window.wizard.goToStep(3);
    click(app.window, app.document.getElementById('btn-start-editor'));

    expect(app.window.APP_STATE.stickers.map(sticker => sticker.id)).toEqual(['sticker-1']);
    expect(sheetTexts(app.window)).toEqual(['Ambra']);
  });
});
