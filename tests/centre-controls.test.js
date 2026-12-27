const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');
const { mediaBlock, ruleBody } = require('./helpers/css-rules');

const photo = { id: 'ph_1', src: 'data:image/png;base64,AAAA', aspect: 1, widthPct: 30, xPct: 30, yPct: 20, rotation: 0, z: 2 };
const tape = { id: 'tape-1', tipo: 0, x1: 5, y1: 10, x2: 35, y2: 20, z: 2 };
const text = { id: 'tx_1', x: 5, y: 10, testo: 'Ciao', font: 'Baloo 2', size: 24, color: '#2A2438', z: 2 };
const compactQuery = '@media screen and (max-width: 900px), screen and (orientation: landscape) and (max-height: 500px) {';

function openDraft(draftState) {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.localStorage.clear();
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  Object.assign(window.APP_STATE, { layerOrderVersion: 1, brushLayerZ: 1, ...JSON.parse(JSON.stringify(draftState)) });
  window.APP_STATE._restoredFromDraft = true;
  window.editor.init();
  return app;
}

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function tap(window, element) {
  firePointer(element, 'pointerdown');
  click(window, element);
}

function pressEscape(window, element) {
  element.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
}

function centreParts(document) {
  return {
    zoomControls: document.querySelector('.zoom-controls'),
    control: document.querySelector('.zoom-controls .centre-control'),
    toggle: document.querySelector('.zoom-controls [data-centre-toggle]'),
    options: document.querySelector('.zoom-controls .centre-options'),
    horizontal: document.querySelector('.zoom-controls [data-centre-axis="horizontal"]'),
    vertical: document.querySelector('.zoom-controls [data-centre-axis="vertical"]'),
  };
}

function openBoxOn(draftState, kind, id) {
  const app = openDraft(draftState);
  app.window.editor.selectElement(kind, id);
  const parts = centreParts(app.document);
  tap(app.window, parts.toggle);
  return { ...app, ...parts };
}

function readCss(name) {
  return fs.readFileSync(path.resolve(__dirname, '..', 'css', `${name}.css`), 'utf8').replace(/\r\n/g, '\n');
}

describe('centre controls', () => {
  test.each([
    ['toggle', 'Centra', 'crosshair-simple'],
    ['horizontal', 'Centra in orizzontale', 'align-center-horizontal'],
    ['vertical', 'Centra in verticale', 'align-center-vertical'],
  ])('the %s button has its label and icon', (part, label, icon) => {
    const { document } = openDraft({});
    const button = centreParts(document)[part];
    expect(button.getAttribute('aria-label')).toBe(label);
    expect(button.title).toBe(label);
    expect(button.querySelector(`svg.ui-icon-${icon}`)).not.toBeNull();
  });

  test('the zoom indicator stays the first child of the zoom controls', () => {
    const { document } = openDraft({});
    expect(centreParts(document).zoomControls.firstElementChild.classList.contains('zoom-indicator')).toBe(true);
  });

  test('with no selection the control is hidden', () => {
    const { document } = openDraft({ photos: [photo] });
    const { control, zoomControls } = centreParts(document);
    expect(control.hidden).toBe(true);
    expect(zoomControls.classList.contains('has-selection')).toBe(false);
  });

  test.each([
    ['photos', { photos: [photo] }, 'ph_1'],
    ['tapes', { tapes: [tape] }, 'tape-1'],
  ])('a selection in %s shows the control with the box closed', (kind, draft, id) => {
    const { window, document } = openDraft(draft);
    window.editor.selectElement(kind, id);
    const { control, zoomControls, toggle } = centreParts(document);
    expect(control.hidden).toBe(false);
    expect(zoomControls.classList.contains('has-selection')).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  test('each axis button centres the photo as one undo step and leaves the box open', () => {
    const { window, toggle, horizontal, vertical } = openBoxOn({ photos: [photo] }, 'photos', 'ph_1');
    const state = window.APP_STATE;
    const undoDepth = state.undoStack.length;
    tap(window, horizontal);
    expect(state.photos[0]).toMatchObject({ xPct: 50, yPct: 20 });
    expect(state.undoStack.length).toBe(undoDepth + 1);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    tap(window, vertical);
    expect(state.photos[0]).toMatchObject({ xPct: 50, yPct: 50 });
    expect(state.undoStack.length).toBe(undoDepth + 2);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  test('a second tap on Centra closes the box', () => {
    const { window, toggle } = openBoxOn({ photos: [photo] }, 'photos', 'ph_1');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    tap(window, toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  test('a press on the sheet closes the box', () => {
    const { document, toggle } = openBoxOn({ photos: [photo] }, 'photos', 'ph_1');
    firePointer(document.getElementById('card-canvas'), 'pointerdown');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  test('a tap between the two axis buttons keeps the box open and the tape selected', () => {
    const { window, document, toggle, options } = openBoxOn({ tapes: [tape] }, 'tapes', 'tape-1');
    const outsideClick = jest.fn();
    document.addEventListener('click', outsideClick);
    tap(window, options);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(window.editor.selectedElement()).toEqual({ kind: 'tapes', id: 'tape-1' });
    expect(outsideClick).not.toHaveBeenCalled();
  });

  test('Escape with the box open closes only the box and focuses Centra', () => {
    const { window, document, toggle, horizontal } = openBoxOn({ photos: [photo] }, 'photos', 'ph_1');
    const outerKeydown = jest.fn();
    document.addEventListener('keydown', outerKeydown);
    horizontal.focus();
    pressEscape(window, horizontal);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(toggle);
    expect(outerKeydown).not.toHaveBeenCalled();
    expect(window.editor.selectedElement()).toEqual({ kind: 'photos', id: 'ph_1' });
  });

  test('Escape with the box closed reaches the other listeners', () => {
    const { window, document } = openDraft({ photos: [photo] });
    window.editor.selectElement('photos', 'ph_1');
    const outerKeydown = jest.fn();
    document.addEventListener('keydown', outerKeydown);
    pressEscape(window, centreParts(document).toggle);
    expect(outerKeydown).toHaveBeenCalledTimes(1);
  });

  test('Escape with the box open and Centra not displayed reaches the other listeners', () => {
    const { window, document, toggle } = openBoxOn({ photos: [photo] }, 'photos', 'ph_1');
    const outerKeydown = jest.fn();
    document.addEventListener('keydown', outerKeydown);
    toggle.style.display = 'none';
    pressEscape(window, document.body);
    expect(outerKeydown).toHaveBeenCalledTimes(1);
    expect(outerKeydown.mock.calls[0][0].defaultPrevented).toBe(false);
  });

  test('the end of the selection hides the control, moves its focus to fit and the next selection finds the box closed', () => {
    const { window, document, control, toggle, horizontal } = openBoxOn({ photos: [photo] }, 'photos', 'ph_1');
    horizontal.focus();
    window.editor.clearSelection();
    expect(control.hidden).toBe(true);
    expect(document.activeElement).toBe(document.querySelector('.zoom-controls [data-zoom-action="fit"]'));
    window.editor.selectElement('photos', 'ph_1');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  test('typing after centring a text in editing has its own undo step', () => {
    const { window, document } = openDraft({ textElements: [text] });
    const layoutSizeOf = (element) => {
      if (element.id === 'card-canvas') return { width: 700, height: 500 };
      return element.classList.contains('text-el') ? { width: 350, height: 40 } : { width: 0, height: 0 };
    };
    Object.defineProperties(window.HTMLElement.prototype, {
      offsetWidth: { configurable: true, get() { return layoutSizeOf(this).width; } },
      offsetHeight: { configurable: true, get() { return layoutSizeOf(this).height; } },
    });
    const state = window.APP_STATE;
    const content = document.querySelector('#card-canvas .text-content');
    content.tabIndex = 0;
    const type = (value) => {
      window.editor.startEditingTextElement('tx_1');
      expect(document.activeElement).toBe(content);
      content.textContent = value;
      content.dispatchEvent(new window.Event('input', { bubbles: true }));
    };
    type('Ciao a');
    tap(window, centreParts(document).horizontal);
    expect(document.activeElement).not.toBe(content);
    type('Ciao a tutti');
    window.editor.undo();
    expect(state.textElements[0]).toMatchObject({ testo: 'Ciao a', x: 25 });
  });

  test('the compact layout rules live in canvas.css only', () => {
    const compactRules = mediaBlock(readCss('canvas'), compactQuery);
    expect(ruleBody(compactRules, '.zoom-controls.has-selection .zoom-indicator')).toMatch(/display:\s*none/);
    expect(ruleBody(compactRules, '.centre-control .centre-toggle')).toMatch(/display:\s*inline-flex/);
    expect(ruleBody(compactRules, '.centre-options')).toMatch(/display:\s*none/);
    expect(ruleBody(compactRules, ".centre-toggle[aria-expanded='true'] + .centre-options")).toMatch(/display:\s*flex/);
    expect(readCss('mobile')).not.toContain('.centre-');
  });
});
