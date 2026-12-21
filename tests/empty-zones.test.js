const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };
const textRect = { left: 350, top: 120, right: 650, bottom: 150, width: 300, height: 30 };

function prepareWindow(window) {
  window.THEME_KITS_READY = [];
  window.scrollTo = () => {};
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

function openEditor({ kit = true, testi = {}, tipo = 'biglietto' } = {}) {
  const app = loadApp();
  const { window } = app;
  prepareWindow(window);
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.testi = testi;
  if (kit) {
    window.APP_STATE.template = window.ThemeKits.buildKitTemplate('test', tipo);
    window.APP_STATE.kitId = 'test';
  } else {
    window.APP_STATE.template = window.TEMPLATES[tipo].find((template) => template.svg && /data-text-zone/.test(template.svg))
      || window.TEMPLATES[tipo][0];
  }
  window.editor.init();
  return { ...app, canvas: window.document.getElementById('card-canvas') };
}

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function fillAndConfirm(window, document, values) {
  Object.entries(values).forEach(([field, value]) => {
    const input = document.querySelector(`#zone-text-panel [data-field="${field}"]`);
    input.value = value;
  });
  click(window, document.getElementById('zone-text-done'));
}

describe('empty text zones', () => {
  test('a kit card with empty texts shows one empty zone labelled from the format fields', () => {
    const { canvas, window } = openEditor();
    const zones = canvas.querySelectorAll('.empty-zone');
    expect(zones).toHaveLength(1);
    const labels = window.wizard.CAMPI_PER_TIPO.biglietto.map((field) => field.label);
    labels.forEach((label) => expect(zones[0].textContent).toContain(label));
    expect(zones[0].textContent).toContain('A chi?');
  });

  test('an empty zone covers its zone rect in canvas percentages', () => {
    const { canvas } = openEditor();
    const zone = canvas.querySelector('.empty-zone');
    expect(zone.style.left).toBe(`${(440 / 800) * 100}%`);
    expect(zone.style.top).toBe(`${(150 / 533) * 100}%`);
    expect(zone.style.width).toBe(`${(320 / 800) * 100}%`);
    expect(zone.style.height).toBe(`${(330 / 533) * 100}%`);
  });

  test('an old template with empty texts shows no empty zone', () => {
    const { canvas } = openEditor({ kit: false });
    expect(canvas.querySelectorAll('.empty-zone')).toHaveLength(0);
  });

  test('a kit card whose zone has text shows no empty zone', () => {
    const { canvas } = openEditor({ testi: { a_chi: 'Marco' } });
    expect(canvas.querySelectorAll('.empty-zone')).toHaveLength(0);
  });

  test('tapping the empty zone opens the panel with one labelled input per field', () => {
    const { canvas, document, window } = openEditor();
    const panel = document.getElementById('zone-text-panel');
    expect(panel.hidden).toBe(true);
    click(window, canvas.querySelector('.empty-zone'));
    expect(panel.hidden).toBe(false);
    expect(panel.classList.contains('ui-slip')).toBe(true);
    const fields = window.wizard.CAMPI_PER_TIPO.biglietto;
    fields.forEach((field) => {
      const input = panel.querySelector(`[data-field="${field.id}"]`);
      expect(input.tagName).toBe(field.type === 'textarea' ? 'TEXTAREA' : 'INPUT');
      expect(panel.querySelector(`label[for="${input.id}"]`).textContent).toBe(field.label);
    });
    expect(document.getElementById('zone-text-done').textContent).toBe('Fatto');
    expect(document.getElementById('zone-text-cancel').textContent).toBe('Annulla');
  });

  test('Annulla closes the panel and changes nothing', () => {
    const { canvas, document, window } = openEditor();
    const undoDepth = window.APP_STATE.undoStack.length;
    click(window, canvas.querySelector('.empty-zone'));
    document.querySelector('#zone-text-panel [data-field="a_chi"]').value = 'Marco';
    click(window, document.getElementById('zone-text-cancel'));
    expect(document.getElementById('zone-text-panel').hidden).toBe(true);
    expect(canvas.querySelectorAll('.empty-zone')).toHaveLength(1);
    expect(window.APP_STATE.undoStack.length).toBe(undoDepth);
  });

  test('Fatto with every field blank closes the panel without an undo step', () => {
    const { canvas, document, window } = openEditor();
    const undoDepth = window.APP_STATE.undoStack.length;
    click(window, canvas.querySelector('.empty-zone'));
    fillAndConfirm(window, document, { a_chi: '   ' });
    expect(document.getElementById('zone-text-panel').hidden).toBe(true);
    expect(window.APP_STATE.undoStack.length).toBe(undoDepth);
    expect(canvas.querySelectorAll('.empty-zone')).toHaveLength(1);
  });

  test('Fatto fills the zone exactly like the wizard does', () => {
    const panelApp = openEditor();
    click(panelApp.window, panelApp.canvas.querySelector('.empty-zone'));
    fillAndConfirm(panelApp.window, panelApp.document, { a_chi: 'Marco' });

    const wizardApp = openEditor({ testi: { a_chi: 'Marco' } });

    expect(panelApp.canvas.querySelectorAll('.empty-zone')).toHaveLength(0);
    expect(panelApp.document.getElementById('zone-text-panel').hidden).toBe(true);
    const describeTexts = (canvas) => [...canvas.querySelectorAll('.text-el')].map((element) => ({
      text: element.textContent,
      className: element.className
    }));
    const panelTexts = describeTexts(panelApp.canvas);
    expect(panelTexts.length).toBeGreaterThan(0);
    expect(panelTexts.some((entry) => entry.text.includes('Marco'))).toBe(true);
    expect(panelTexts).toEqual(describeTexts(wizardApp.canvas));
    expect(panelApp.window.APP_STATE.textElements.map((item) => item.testo))
      .toEqual(wizardApp.window.APP_STATE.textElements.map((item) => item.testo));
    expect(panelApp.window.APP_STATE.testi).toEqual({});
    expect(panelApp.window.APP_STATE.wizardTextsMaterialized).toBe(true);
  });

  test('the zone stays filled after another render', () => {
    const { canvas, document, window } = openEditor();
    click(window, canvas.querySelector('.empty-zone'));
    fillAndConfirm(window, document, { a_chi: 'Marco' });
    window.editor.renderAll();
    expect(canvas.querySelectorAll('.empty-zone')).toHaveLength(0);
    expect(canvas.querySelectorAll('.text-el')).toHaveLength(1);
  });

  test('the whole Fatto is one undo step and undo brings the empty zone back', () => {
    const { canvas, document, window } = openEditor();
    const undoDepth = window.APP_STATE.undoStack.length;
    click(window, canvas.querySelector('.empty-zone'));
    fillAndConfirm(window, document, { a_chi: 'Marco', messaggio: 'Auguri', firma: 'Luca' });
    expect(window.APP_STATE.undoStack.length).toBe(undoDepth + 1);
    expect(canvas.querySelectorAll('.text-el').length).toBeGreaterThan(0);

    window.editor.undo();

    expect(canvas.querySelectorAll('.empty-zone')).toHaveLength(1);
    expect(canvas.querySelectorAll('.text-el')).toHaveLength(0);
    expect(window.APP_STATE.textElements).toEqual([]);
  });

  test('undo after an unrelated change keeps the empty zone coming back', () => {
    const { canvas, document, window } = openEditor();
    window.editor.saveSnapshot();
    click(window, canvas.querySelector('.empty-zone'));
    fillAndConfirm(window, document, { a_chi: 'Marco' });
    window.editor.undo();
    window.editor.undo();
    expect(canvas.querySelectorAll('.empty-zone')).toHaveLength(1);
  });

  test('redo fills the zone again', () => {
    const { canvas, document, window } = openEditor();
    click(window, canvas.querySelector('.empty-zone'));
    fillAndConfirm(window, document, { a_chi: 'Marco' });
    window.editor.undo();
    window.editor.redo();
    expect(canvas.querySelectorAll('.empty-zone')).toHaveLength(0);
    expect(canvas.querySelector('.text-el').textContent).toContain('Marco');
  });

  test('the panel closes when a render runs while it is open', () => {
    const { canvas, document, window } = openEditor();
    click(window, canvas.querySelector('.empty-zone'));
    window.editor.renderAll();
    expect(document.getElementById('zone-text-panel').hidden).toBe(true);
  });

  test('the back action closes the open panel first', () => {
    const { canvas, document, window } = openEditor();
    click(window, canvas.querySelector('.empty-zone'));
    window.editor._handleEditorBack();
    expect(document.getElementById('zone-text-panel').hidden).toBe(true);
    expect(document.getElementById('editor').hidden).toBe(false);
  });

  test('the user text never reaches the panel as markup', () => {
    const { canvas, document, window } = openEditor();
    click(window, canvas.querySelector('.empty-zone'));
    expect(document.querySelectorAll('#zone-text-panel script, #zone-text-panel img')).toHaveLength(0);
    fillAndConfirm(window, document, { a_chi: '<img src=x>' });
    expect(canvas.querySelector('.text-el img')).toBeNull();
  });

  test('a free text placed over an empty zone paints above it', () => {
    const { canvas, window } = openEditor();
    expect(canvas.querySelector('.empty-zone')).not.toBeNull();
    const textId = window.editor.addTextElement(60, 40);
    const zoneRule = readCss('canvas').match(/\.empty-zone\s*\{[^}]*?z-index:\s*(-?\d+)/);
    const textZ = Number(canvas.querySelector(`.text-el[data-id="${textId}"]`).style.zIndex);
    expect(textZ).toBeGreaterThan(Number(zoneRule[1]));
  });
});

describe('empty zones in print and export', () => {
  const css = readCss('print');

  function blockBody(selector) {
    const index = css.indexOf(selector);
    expect(index).toBeGreaterThanOrEqual(0);
    const open = css.indexOf('{', index);
    return { selectors: css.slice(css.lastIndexOf('}', index) + 1, open), body: css.slice(open, css.indexOf('}', open)) };
  }

  test('body.printing hides the empty zone entirely', () => {
    const { selectors, body } = blockBody('body.printing .empty-zone');
    expect(selectors).toContain('body.printing #panel-sticker');
    expect(body).toMatch(/display:\s*none\s*!important/);
  });

  test('body.exporting-png hides the empty zone entirely', () => {
    const { selectors, body } = blockBody('body.exporting-png #card-canvas .empty-zone');
    expect(selectors).toContain('body.exporting-png #card-canvas .tape-point-indicator');
    expect(body).toMatch(/display:\s*none\s*!important/);
  });

  test('@media print hides the empty zone entirely', () => {
    const printBlock = css.slice(css.indexOf('@media print'));
    const index = printBlock.indexOf('.empty-zone');
    expect(index).toBeGreaterThanOrEqual(0);
    const open = printBlock.indexOf('{', index);
    expect(printBlock.slice(printBlock.lastIndexOf('}', index) + 1, open)).toContain('.action-btn-wrap');
    expect(printBlock.slice(open, printBlock.indexOf('}', open))).toMatch(/display:\s*none\s*!important/);
  });
});
