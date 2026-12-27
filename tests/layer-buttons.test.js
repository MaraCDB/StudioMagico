const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

const photo = (id, z) => ({ id, src: 'data:image/png;base64,AAAA', aspect: 1, widthPct: 30, xPct: 30, yPct: 30, rotation: 0, z });
const shape = (id, z) => ({ id, shape: 'cerchio', xPct: 60, yPct: 30, widthPct: 20, heightPct: 10, rotation: 0, z });
const box = (cx, cy) => ({ cx, cy, width: 100, height: 100, rotation: 0 });

function openDraft(draftState) {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.localStorage.clear();
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  Object.assign(window.APP_STATE, { layerOrderVersion: 1, brushLayerZ: 1, ...draftState });
  window.APP_STATE._restoredFromDraft = true;
  window.editor.init();
  return app;
}

function stubBoxes(window, boxesByKey) {
  window.editor._layerBoxes = () => new Map(Object.entries(boxesByKey));
}

function layerButton(document, direction) {
  return document.querySelector(`.zoom-controls [data-layer-action="${direction}"]`);
}

function isDisabled(button) {
  return button.getAttribute('aria-disabled') === 'true';
}

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function inlineZ(document, selector) {
  return Number(document.querySelector(`#card-canvas ${selector}`).style.zIndex);
}

describe('Porta su / Porta giù', () => {
  test('the buttons sit in the zoom controls with their labels and icons', () => {
    const { document } = openDraft({});
    const up = layerButton(document, 'up');
    const down = layerButton(document, 'down');
    expect(up.getAttribute('aria-label')).toBe('Porta su');
    expect(up.title).toBe('Porta su');
    expect(up.querySelector('svg.ui-icon-arrow-up')).not.toBeNull();
    expect(down.getAttribute('aria-label')).toBe('Porta giù');
    expect(down.title).toBe('Porta giù');
    expect(down.querySelector('svg.ui-icon-arrow-down')).not.toBeNull();
  });

  test('with no selection both buttons are hidden', () => {
    const { document } = openDraft({ photos: [photo('ph_1', 2)] });
    expect(layerButton(document, 'up').hidden).toBe(true);
    expect(layerButton(document, 'down').hidden).toBe(true);
  });

  test('a photo under an overlapping shape can go up but not down, and one tap passes the shape as one undo step', () => {
    const { window, document } = openDraft({ photos: [photo('ph_1', 2)], shapes: [shape('sh_1', 3)] });
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'shapes:sh_1': [box(150, 150)], 'brush:brush': [] });
    window.editor.selectElement('photos', 'ph_1');
    const up = layerButton(document, 'up');
    const down = layerButton(document, 'down');
    expect(up.hidden).toBe(false);
    expect(down.hidden).toBe(false);
    expect(isDisabled(up)).toBe(false);
    expect(isDisabled(down)).toBe(true);
    const undoDepth = window.APP_STATE.undoStack.length;
    click(window, up);
    expect(inlineZ(document, '.photo-el[data-id="ph_1"]')).toBeGreaterThan(inlineZ(document, '.shape-el[data-id="sh_1"]'));
    expect(window.APP_STATE.undoStack.length).toBe(undoDepth + 1);
    expect(isDisabled(up)).toBe(true);
    expect(isDisabled(down)).toBe(false);
    expect(window.editor.selectedElement()).toEqual({ kind: 'photos', id: 'ph_1' });
  });

  test('the button that turns disabled under the keyboard hands its focus to the other one', () => {
    const { window, document } = openDraft({ photos: [photo('ph_1', 2)], shapes: [shape('sh_1', 3)] });
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'shapes:sh_1': [box(150, 150)], 'brush:brush': [] });
    window.editor.selectElement('photos', 'ph_1');
    const up = layerButton(document, 'up');
    up.focus();
    click(window, up);
    expect(isDisabled(up)).toBe(true);
    expect(document.activeElement).toBe(layerButton(document, 'down'));
  });

  test('with both buttons disabled the focus goes to the fit button', () => {
    const { window, document } = openDraft({ photos: [photo('ph_1', 2)], shapes: [shape('sh_1', 3)] });
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'shapes:sh_1': [box(150, 150)], 'brush:brush': [] });
    window.editor.selectElement('photos', 'ph_1');
    layerButton(document, 'up').focus();
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'shapes:sh_1': [box(400, 400)], 'brush:brush': [] });
    window.editor._updateLayerButtons();
    expect(document.activeElement).toBe(document.querySelector('.zoom-controls [data-zoom-action="fit"]'));
  });

  test('a button that was already disabled keeps its focus on a refresh and gives it up when the selection ends', () => {
    const { window, document } = openDraft({ photos: [photo('ph_1', 2)], shapes: [shape('sh_1', 3)] });
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'shapes:sh_1': [box(150, 150)], 'brush:brush': [] });
    window.editor.selectElement('photos', 'ph_1');
    const down = layerButton(document, 'down');
    expect(isDisabled(down)).toBe(true);
    down.focus();
    window.editor._updateLayerButtons();
    expect(document.activeElement).toBe(down);
    window.editor.clearSelection();
    expect(document.activeElement).toBe(document.querySelector('.zoom-controls [data-zoom-action="fit"]'));
  });

  test('a new brush stroke over the selected photo turns Porta su on', () => {
    const { window, document } = openDraft({ photos: [photo('ph_1', 2)] });
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'brush:brush': [box(120, 120)] });
    window.editor.selectElement('photos', 'ph_1');
    const up = layerButton(document, 'up');
    expect(isDisabled(up)).toBe(true);
    window.APP_STATE.brushStrokes.push({ color: '#000', size: 4, points: [{ x: 0.1, y: 0.1 }] });
    expect(isDisabled(up)).toBe(false);
  });

  test('a font size change on the selected text refreshes the buttons', () => {
    const { window, document } = openDraft({
      textElements: [{ id: 'tx_1', x: 5, y: 5, testo: 'Ciao', font: 'Baloo 2', size: 24, color: '#2A2438', z: 2 }],
      shapes: [shape('sh_1', 3)]
    });
    stubBoxes(window, { 'textElements:tx_1': [box(100, 100)], 'shapes:sh_1': [box(400, 400)], 'brush:brush': [] });
    window.editor.selectElement('textElements', 'tx_1');
    const up = layerButton(document, 'up');
    expect(isDisabled(up)).toBe(true);
    stubBoxes(window, { 'textElements:tx_1': [box(380, 380)], 'shapes:sh_1': [box(400, 400)], 'brush:brush': [] });
    window.editor.updateSelectedTextElement({ size: 60 });
    expect(isDisabled(up)).toBe(false);
  });

  test('one tap skips elements that do not overlap', () => {
    const { window } = openDraft({ shapes: [shape('sh_a', 2), shape('sh_b', 3), shape('sh_c', 4)] });
    stubBoxes(window, {
      'shapes:sh_a': [box(100, 100)],
      'shapes:sh_b': [box(400, 400)],
      'shapes:sh_c': [box(150, 150)],
      'brush:brush': []
    });
    window.editor.selectElement('shapes', 'sh_a');
    expect(window.editor.moveLayer('up')).toBe(true);
    const zById = Object.fromEntries(window.APP_STATE.shapes.map((item) => [item.id, item.z]));
    expect(zById.sh_b).toBeLessThan(zById.sh_c);
    expect(zById.sh_a).toBeGreaterThan(zById.sh_c);
  });

  test('an element with no overlapping neighbour has both buttons disabled and moveLayer changes nothing', () => {
    const { window, document } = openDraft({ photos: [photo('ph_1', 2)], shapes: [shape('sh_1', 3)] });
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'shapes:sh_1': [box(400, 400)], 'brush:brush': [] });
    window.editor.selectElement('photos', 'ph_1');
    expect(isDisabled(layerButton(document, 'up'))).toBe(true);
    expect(isDisabled(layerButton(document, 'down'))).toBe(true);
    const undoDepth = window.APP_STATE.undoStack.length;
    click(window, layerButton(document, 'up'));
    expect(window.editor.moveLayer('up')).toBe(false);
    expect(window.APP_STATE.undoStack.length).toBe(undoDepth);
  });

  test('undo after Porta su restores the saved z values and the painted order', () => {
    const { window, document } = openDraft({ photos: [photo('ph_1', 2)], shapes: [shape('sh_1', 3)] });
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'shapes:sh_1': [box(150, 150)], 'brush:brush': [] });
    window.editor.selectElement('photos', 'ph_1');
    expect(window.editor.moveLayer('up')).toBe(true);
    window.editor.undo();
    const state = window.APP_STATE;
    expect(state.photos[0].z).toBeLessThan(state.shapes[0].z);
    expect(inlineZ(document, '.photo-el[data-id="ph_1"]')).toBe(state.photos[0].z);
    expect(inlineZ(document, '.shape-el[data-id="sh_1"]')).toBe(state.shapes[0].z);
    expect(inlineZ(document, '.photo-el[data-id="ph_1"]')).toBeLessThan(inlineZ(document, '.shape-el[data-id="sh_1"]'));
  });

  test('deleting the selected element through the layer delete button hides both buttons', () => {
    const { window, document } = openDraft({ photos: [photo('ph_1', 2)], shapes: [shape('sh_1', 3)] });
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'shapes:sh_1': [box(150, 150)], 'brush:brush': [] });
    window.editor.selectElement('photos', 'ph_1');
    expect(layerButton(document, 'up').hidden).toBe(false);
    click(window, document.querySelector('#selection-layer .layer-delete-btn'));
    expect(window.APP_STATE.photos).toEqual([]);
    expect(layerButton(document, 'up').hidden).toBe(true);
    expect(layerButton(document, 'down').hidden).toBe(true);
  });

  test('the brush counts: a photo under an overlapping stroke passes the brush sheet', () => {
    const { window, document } = openDraft({
      photos: [photo('ph_1', 2)],
      brushLayerZ: 3,
      brushStrokes: [{ color: '#000', size: 10, points: [{ x: 0.1, y: 0.1 }] }]
    });
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'brush:brush': [box(120, 120)] });
    window.editor.selectElement('photos', 'ph_1');
    expect(isDisabled(layerButton(document, 'up'))).toBe(false);
    click(window, layerButton(document, 'up'));
    expect(window.APP_STATE.photos[0].z).toBeGreaterThan(window.APP_STATE.brushLayerZ);
    expect(inlineZ(document, '.photo-el[data-id="ph_1"]')).toBeGreaterThan(Number(document.getElementById('brush-canvas').style.zIndex));
  });

  test('on a colouring page the brush has no boxes and Porta su / giù never move it', () => {
    const { window, document } = openDraft({ photos: [photo('ph_1', 2)], shapes: [shape('sh_1', 4)], brushLayerZ: 3 });
    document.getElementById('card-canvas').classList.add('coloring-page');
    window.APP_STATE.brushStrokes = [{ color: '#000', size: 10, points: [{ x: 0.1, y: 0.1 }] }];
    expect(window.editor._layerBoxes().has('brush:brush')).toBe(false);
    stubBoxes(window, { 'photos:ph_1': [box(100, 100)], 'shapes:sh_1': [box(150, 150)], 'brush:brush': [box(120, 120)] });
    window.editor.selectElement('photos', 'ph_1');
    const brushIndexBefore = window.LayerOrder.currentOrder(window.APP_STATE).findIndex((entry) => entry.kind === 'brush');
    expect(window.editor.moveLayer('up')).toBe(true);
    const orderAfter = window.LayerOrder.currentOrder(window.APP_STATE);
    expect(orderAfter.findIndex((entry) => entry.kind === 'brush')).toBe(brushIndexBefore);
    expect(orderAfter.map((entry) => entry.kind)).toEqual(['shapes', 'brush', 'photos']);
    expect(window.editor.moveLayer('down')).toBe(true);
    expect(window.LayerOrder.currentOrder(window.APP_STATE).map((entry) => entry.kind)).toEqual(['photos', 'brush', 'shapes']);
  });

  test.each([
    ['a resize handle drag', (document) => document.querySelector('#selection-layer .layer-handle-se')],
    ['a move drag', (document) => document.querySelector('#card-canvas .shape-el[data-id="sh_1"]')]
  ])('the end of %s refreshes the buttons', (_, dragTarget) => {
    const { window, document } = openDraft({ shapes: [shape('sh_1', 2), shape('sh_2', 3)] });
    document.getElementById('card-canvas').getBoundingClientRect = () => ({ left: 0, top: 0, right: 700, bottom: 500, width: 700, height: 500 });
    document.getElementById('canvas-wrapper').getBoundingClientRect = () => ({ left: 0, top: 0, right: 700, bottom: 500, width: 700, height: 500 });
    stubBoxes(window, { 'shapes:sh_1': [box(100, 100)], 'shapes:sh_2': [box(400, 400)], 'brush:brush': [] });
    window.editor.selectElement('shapes', 'sh_1');
    const target = dragTarget(document);
    firePointer(target, 'pointerdown', { clientX: 500, clientY: 200 });
    expect(isDisabled(layerButton(document, 'up'))).toBe(true);
    stubBoxes(window, { 'shapes:sh_1': [box(380, 380)], 'shapes:sh_2': [box(400, 400)], 'brush:brush': [] });
    firePointer(target, 'pointermove', { clientX: 540, clientY: 240 });
    expect(isDisabled(layerButton(document, 'up'))).toBe(true);
    firePointer(target, 'pointerup', { clientX: 540, clientY: 240 });
    expect(isDisabled(layerButton(document, 'up'))).toBe(false);
  });

  test('layer boxes convert element boxes and painted strokes to sheet pixels, leaving fills out', () => {
    const { window, document } = openDraft({ shapes: [shape('sh_1', 2)] });
    const canvas = document.getElementById('card-canvas');
    Object.defineProperty(canvas, 'offsetWidth', { configurable: true, value: 700 });
    Object.defineProperty(canvas, 'offsetHeight', { configurable: true, value: 500 });
    window.APP_STATE.brushStrokes = [
      { color: '#000', size: 10, points: [{ x: 0.1, y: 0.2 }, { x: 0.3, y: 0.4 }] },
      { type: 'fill', x: 0.5, y: 0.5, color: '#f00' }
    ];
    const boxes = window.editor._layerBoxes();
    expect(boxes.get('shapes:sh_1')).toEqual([{ cx: 420, cy: 150, width: 140, height: 70, rotation: 0 }]);
    const [strokeBox, ...otherStrokeBoxes] = boxes.get('brush:brush');
    expect(otherStrokeBoxes).toEqual([]);
    expect(strokeBox.cx).toBeCloseTo(140);
    expect(strokeBox.cy).toBeCloseTo(150);
    expect(strokeBox.width).toBeCloseTo(150);
    expect(strokeBox.height).toBeCloseTo(110);
  });
});
