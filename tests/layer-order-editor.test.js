const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

const css = readCss('canvas');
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

function openEditor(prepareState = () => {}) {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.localStorage.clear();
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  prepareState(window.APP_STATE, window);
  window.editor.init();
  return app;
}

function openDraft(draftState) {
  return openEditor((state) => {
    Object.assign(state, draftState);
    state._restoredFromDraft = true;
  });
}

function startKitEditor({ beforeStart = () => {} } = {}) {
  const app = loadApp();
  const { window, document } = app;
  window.THEME_KITS_READY = [];
  window.history.pushState({}, '', '/?kit=test');
  window.scrollTo = () => {};
  stubLayout(window);
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = null;
  window.wizard.goToStep(2);
  click(window, document.querySelector('#step2 [data-kit-id="test"]'));
  window.wizard.goToStep(3);
  typeInto(window, `.wizard-input[data-field="${window.wizard.CAMPI_PER_TIPO.biglietto[0].id}"]`, 'Marco');
  typeInto(window, '[data-field="age"]', '5');
  beforeStart(window);
  click(window, document.getElementById('btn-start-editor'));
  return app;
}

function inlineZ(document, selector) {
  return Number(document.querySelector(`#card-canvas ${selector}`).style.zIndex);
}

function ruleBodies(selector) {
  return css
    .split('}')
    .map((chunk) => chunk.split('{'))
    .filter((parts) => parts.length >= 2)
    .filter((parts) => parts[parts.length - 2].split(',').some((part) => part.trim() === selector))
    .map((parts) => parts[parts.length - 1])
    .join('\n');
}

const legacyDraft = {
  photos: [{ id: 'ph_1', src: 'data:image/png;base64,AAAA', aspect: 1, widthPct: 30, xPct: 30, yPct: 30, rotation: 0 }],
  shapes: [{ id: 'sh_1', shape: 'cerchio', xPct: 60, yPct: 30, widthPct: 20, rotation: 0 }],
  textElements: [{ id: 'tx_1', x: 5, y: 5, testo: 'Ciao', font: 'Baloo 2', size: 24, color: '#2A2438' }],
  stickers: [{ id: 'sk_1', emoji: 'A', x: 20, y: 20 }],
  badges: [{ id: 'bd_1', value: 3, xPct: 80, yPct: 20, widthPct: 16, rotation: 0, z: 41 }]
};

describe('editor layer order', () => {
  test('a legacy draft keeps today\'s painting order and becomes version 1', () => {
    const { window, document } = openDraft(JSON.parse(JSON.stringify(legacyDraft)));
    const state = window.APP_STATE;
    const shapeZ = inlineZ(document, '.shape-el[data-id="sh_1"]');
    const photoZ = inlineZ(document, '.photo-el[data-id="ph_1"]');
    const stickerZ = inlineZ(document, '.sticker-el[data-id="sk_1"]');
    const textZ = inlineZ(document, '.text-el[data-id="tx_1"]');
    const badgeZ = inlineZ(document, '.badge-el[data-id="bd_1"]');
    expect(shapeZ).toBeLessThan(photoZ);
    expect(photoZ).toBeLessThan(stickerZ);
    expect(stickerZ).toBeLessThan(textZ);
    expect(textZ).toBeLessThan(badgeZ);
    expect(state.brushLayerZ).toBeGreaterThan(photoZ);
    expect(state.brushLayerZ).toBeLessThan(stickerZ);
    expect(state.layerOrderVersion).toBe(1);
  });

  test('a version 1 draft keeps its z values', () => {
    const draft = JSON.parse(JSON.stringify(legacyDraft));
    draft.layerOrderVersion = 1;
    draft.brushLayerZ = 3;
    draft.photos[0].z = 6;
    draft.shapes[0].z = 2;
    draft.textElements[0].z = 1;
    draft.stickers[0].z = 5;
    draft.badges[0].z = 4;
    const { window, document } = openDraft(draft);
    const state = window.APP_STATE;
    expect([state.photos[0].z, state.shapes[0].z, state.textElements[0].z, state.stickers[0].z, state.badges[0].z])
      .toEqual([6, 2, 1, 5, 4]);
    expect(state.brushLayerZ).toBe(3);
    expect(inlineZ(document, '.photo-el[data-id="ph_1"]')).toBe(6);
    expect(inlineZ(document, '.text-el[data-id="tx_1"]')).toBe(1);
  });

  test('a shape added after a photo stacks above it', () => {
    const { window } = openEditor();
    window.editor.addPhoto('data:image/png;base64,AAAA', 1);
    window.editor.addShape('cerchio');
    const [photo] = window.APP_STATE.photos;
    const [shape] = window.APP_STATE.shapes;
    expect(shape.z).toBeGreaterThan(photo.z);
  });

  test('a kit piece from the kit lands on top', () => {
    const { window } = startKitEditor();
    const state = window.APP_STATE;
    const expectedZ = window.LayerOrder.nextZ(state);
    const piece = window.editor.addKitPiece('test', 'hero');
    expect(piece.z).toBe(expectedZ);
    const top = window.LayerOrder.currentOrder(state).slice(-1)[0];
    expect(top).toEqual({ kind: 'kitPieces', id: piece.id });
  });

  test('recipe pieces on a fresh themed card stay at the bottom in recipe order', () => {
    const { window } = startKitEditor();
    const state = window.APP_STATE;
    let recipeIdCounter = 0;
    const recipePieceNames = window.ThemeKits.buildRecipePieces('test', 'biglietto', () => `r${recipeIdCounter++}`)
      .map((piece, index) => ({ piece: piece.piece, z: piece.z, index }))
      .sort((first, second) => first.z - second.z || first.index - second.index)
      .map(entry => entry.piece);
    const recipeFrameCount = state.photos.filter(photo => photo.fromRecipe).length;
    const bottomEntries = window.LayerOrder.currentOrder(state)
      .slice(0, recipeFrameCount + recipePieceNames.length);
    expect(bottomEntries.slice(0, recipeFrameCount).every(entry => entry.kind === 'photos')).toBe(true);
    const bottomPieceNames = bottomEntries.slice(recipeFrameCount).map(entry => {
      const piece = state.kitPieces.find(item => item.id === entry.id && entry.kind === 'kitPieces');
      return piece ? piece.piece : null;
    });
    expect(recipePieceNames.length).toBeGreaterThan(0);
    expect(bottomPieceNames).toEqual(recipePieceNames);
  });

  test('a zone text lands just below an existing badge', () => {
    const { window } = startKitEditor();
    const state = window.APP_STATE;
    const badge = state.badges[0];
    expect(badge).toBeDefined();
    const texts = state.textElements;
    expect(texts.length).toBeGreaterThan(0);
    const maxTextZ = Math.max(...texts.map(text => text.z));
    expect(maxTextZ).toBe(badge.z - 1);
  });

  test('a zone text goes on top when no badge, sticker or lettering exists', () => {
    const { window } = openEditor((state, appWindow) => {
      stubLayout(appWindow);
      state.testi = { a_chi: 'Marco' };
      state.shapes = [{ id: 'sh_1', shape: 'cerchio', xPct: 60, yPct: 30, widthPct: 20, rotation: 0, z: 1 }];
    });
    const state = window.APP_STATE;
    expect(state.textElements.length).toBeGreaterThan(0);
    const order = window.LayerOrder.currentOrder(state);
    const lastText = state.textElements[state.textElements.length - 1];
    expect(order.slice(-1)[0]).toEqual({ kind: 'textElements', id: lastText.id });
    expect(lastText.z).toBeGreaterThan(state.shapes[0].z);
  });

  test('a brush stroke after a photo raises the brush in one undo step', () => {
    const { window } = openEditor();
    window.editor.addPhoto('data:image/png;base64,AAAA', 1);
    const state = window.APP_STATE;
    const photoZ = state.photos[0].z;
    const brushBefore = state.brushLayerZ;
    expect(brushBefore).toBeLessThan(photoZ);
    state.brushStrokes.push({ color: '#000', size: 4, points: [{ x: 1, y: 1 }] });
    expect(state.brushLayerZ).toBeGreaterThan(photoZ);
    window.editor.undo();
    expect(window.APP_STATE.brushStrokes).toEqual([]);
    expect(window.APP_STATE.brushLayerZ).toBe(brushBefore);
  });

  test('a pushed tape gets the next z', () => {
    const { window, document } = openEditor();
    window.editor.addShape('cerchio');
    const expectedZ = window.LayerOrder.nextZ(window.APP_STATE);
    const tape = { id: 'tape-1', tipo: 0, x1: 10, y1: 10, x2: 60, y2: 10 };
    window.APP_STATE.tapes.push(tape);
    window.editor.renderTape(tape);
    expect(window.APP_STATE.tapes[0].z).toBe(expectedZ);
    expect(document.querySelector('#card-canvas .tape-el').style.zIndex).toBe(String(expectedZ));
  });

  test('selecting a recipe frame keeps its z-index', () => {
    const { window, document } = startKitEditor();
    const frame = window.APP_STATE.photos.find(photo => photo.fromRecipe);
    const element = document.querySelector(`.photo-el.is-recipe-frame[data-id="${frame.id}"]`);
    const before = window.getComputedStyle(element).zIndex;
    window.editor.selectElement('photos', frame.id);
    expect(element.classList.contains('selected')).toBe(true);
    expect(window.getComputedStyle(element).zIndex).toBe(before);
    expect(before).toBe(String(frame.z));
  });

  test('a sticker without z stays under the text, one with z above it', () => {
    const { window, document } = openDraft({
      textElements: [{ id: 'tx_1', x: 5, y: 5, testo: 'Ciao', font: 'Baloo 2', size: 24, color: '#2A2438' }],
      stickers: [{ id: 'sk_old', emoji: 'A', x: 20, y: 20 }, { id: 'sk_new', emoji: 'B', x: 30, y: 30, z: 42 }]
    });
    expect(window.APP_STATE.layerOrderVersion).toBe(1);
    const textZ = inlineZ(document, '.text-el[data-id="tx_1"]');
    expect(inlineZ(document, '.sticker-el[data-id="sk_old"]')).toBeLessThan(textZ);
    expect(inlineZ(document, '.sticker-el[data-id="sk_new"]')).toBeGreaterThan(textZ);
  });

  test('transient states paint above every saved z', () => {
    expect(ruleBodies('.sticker-el.dragging')).toMatch(/z-index:\s*100000/);
    expect(ruleBodies('.text-el.editing')).toMatch(/z-index:\s*100000/);
    expect(ruleBodies('.empty-zone')).toMatch(/z-index:\s*100000/);
    expect(ruleBodies('.badge-input')).toMatch(/z-index:\s*100001/);
  });

  test('a user template keeps brushLayerZ and layerOrderVersion', () => {
    const { window } = openEditor();
    window.editor.addPhoto('data:image/png;base64,AAAA', 1);
    window.APP_STATE.brushStrokes.push({ color: '#000', size: 4, points: [{ x: 1, y: 1 }] });
    window.editor.addShape('cerchio');
    const savedOrder = window.LayerOrder.currentOrder(window.APP_STATE).map(entry => entry.kind);
    expect(savedOrder).toEqual(['photos', 'brush', 'shapes']);
    const savedBrushZ = window.APP_STATE.brushLayerZ;
    window.editor.saveAsTemplate('x', 'biglietto', 'Altro');
    const template = window.getUserTemplates()[0];
    expect(template.snapshot.brushLayerZ).toBe(savedBrushZ);
    expect(template.snapshot.layerOrderVersion).toBe(1);
    window.editor._useUserTemplate(template);
    expect(window.APP_STATE.layerOrderVersion).toBe(1);
    expect(window.LayerOrder.currentOrder(window.APP_STATE).map(entry => entry.kind)).toEqual(savedOrder);
  });
});
