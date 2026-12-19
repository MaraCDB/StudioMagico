const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');
const { firePointer } = require('./helpers/pointer');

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

function openUserTemplateEditor(snapshot) {
  return openEditor((state, appWindow) => {
    state.template = {
      ...appWindow.TEMPLATES.biglietto[0],
      isUserTemplate: true,
      id: 'utpl_layers',
      snapshot: {
        stickers: [],
        textElements: [],
        tapes: [],
        coloredZones: {},
        photos: [],
        shapes: [],
        kitPieces: [],
        badges: [],
        letterings: [],
        filledZoneFields: [],
        ...snapshot
      }
    };
  });
}

function openBrushEditor() {
  const app = openEditor();
  const { window, document } = app;
  const sheetRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };
  const brushCanvas = document.getElementById('brush-canvas');
  brushCanvas.getBoundingClientRect = () => sheetRect;
  document.getElementById('card-canvas').getBoundingClientRect = () => sheetRect;
  const context = ['clearRect', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'arc', 'fill']
    .reduce((stub, method) => ({ ...stub, [method]: () => {} }), { canvas: brushCanvas });
  brushCanvas.getContext = () => context;
  window.tools.color._setActive(true, 'brush');
  return { ...app, brushCanvas };
}

describe('editor layer order after the final review', () => {
  test('Cancella tutto keeps a user template\'s saved order and puts the brush back in its starting place', () => {
    const { window, document } = openUserTemplateEditor({
      stickers: [{ id: 'sk_tpl', emoji: 'A', x: 30, y: 30, z: 1 }],
      photos: [{ id: 'ph_tpl', src: 'data:image/png;base64,AAAA', aspect: 1, widthPct: 30, xPct: 30, yPct: 30, rotation: 0, z: 2 }],
      badges: [{ id: 'bd_tpl', value: 3, xPct: 80, yPct: 20, widthPct: 16, rotation: 0, z: 3 }],
      layerOrderVersion: 1,
      brushLayerZ: 4
    });
    const state = window.APP_STATE;
    window.editor.addShape('cerchio');
    state.brushStrokes.push({ color: '#000', size: 4, points: [{ x: 0.1, y: 0.1 }] });
    expect(window.LayerOrder.currentOrder(state).at(-1)).toEqual({ kind: 'brush', id: 'brush' });

    window.editor._doClearAll();

    expect(state.layerOrderVersion).toBe(1);
    expect(window.LayerOrder.currentOrder(state).map(entry => entry.id)).toEqual(['sk_tpl', 'ph_tpl', 'brush', 'bd_tpl']);
    expect(inlineZ(document, '.sticker-el[data-id="sk_tpl"]')).toBeLessThan(inlineZ(document, '.photo-el[data-id="ph_tpl"]'));
    expect(Number(document.getElementById('brush-canvas').style.zIndex)).toBe(state.brushLayerZ);
  });

  test('Cancella tutto on a plain card leaves the brush alone at layer 1', () => {
    const { window } = openEditor();
    const state = window.APP_STATE;
    window.editor.addSticker('A');
    state.brushStrokes.push({ color: '#000', size: 4, points: [{ x: 0.1, y: 0.1 }] });
    window.editor._doClearAll();
    expect(window.LayerOrder.currentOrder(state)).toEqual([{ kind: 'brush', id: 'brush' }]);
    expect(state.brushLayerZ).toBe(1);
  });

  test('an element rendered without a layer number lands on top instead of painting "undefined"', () => {
    const { window, document } = openEditor();
    window.editor.addSticker('A');
    const unnumbered = { id: 'sk_plain', emoji: 'B', x: 10, y: 10 };
    window.APP_STATE.stickers.push(unnumbered);
    const expectedZ = window.LayerOrder.nextZ(window.APP_STATE);
    window.editor.renderStickers();
    expect(unnumbered.z).toBe(expectedZ);
    expect(document.querySelector('#card-canvas .sticker-el[data-id="sk_plain"]').style.zIndex).toBe(String(expectedZ));
  });

  test('a stroke with no points puts the brush sheet back at its saved layer number', () => {
    const { window, brushCanvas } = openBrushEditor();
    firePointer(brushCanvas, 'pointerdown', { clientX: 70, clientY: 47 });
    expect(Number(brushCanvas.style.zIndex)).toBe(window.LayerOrder.nextZ(window.APP_STATE));
    window.tools.color._currentStroke.points.length = 0;
    firePointer(brushCanvas, 'pointerup', { clientX: 70, clientY: 47 });
    expect(window.APP_STATE.brushStrokes).toEqual([]);
    expect(brushCanvas.style.zIndex).toBe(String(window.APP_STATE.brushLayerZ));
  });

  test('a cancelled stroke puts the brush sheet back at its saved layer number', () => {
    const { window, brushCanvas } = openBrushEditor();
    firePointer(brushCanvas, 'pointerdown', { clientX: 70, clientY: 47 });
    expect(brushCanvas.style.zIndex).not.toBe(String(window.APP_STATE.brushLayerZ));
    window.PointerDrag.cancelActive();
    expect(brushCanvas.style.zIndex).toBe(String(window.APP_STATE.brushLayerZ));
  });

  test('on a colouring page the brush sheet carries no inline layer number', () => {
    const { window, document } = openEditor();
    const brushCanvas = document.getElementById('brush-canvas');
    brushCanvas.style.zIndex = '7';
    document.getElementById('card-canvas').classList.add('coloring-page');
    window.editor._applyBrushZ();
    expect(brushCanvas.style.zIndex).toBe('');
  });

  test('a tape added after a tape removal still gets a layer number and an undo step', () => {
    const { window } = openEditor();
    const state = window.APP_STATE;
    state.tapes.push({ id: 'tape_1', tipo: 0, x1: 5, y1: 5, x2: 30, y2: 5 });
    window.editor.removeTape('tape_1');
    const undoSteps = state.undoStack.length;
    const expectedZ = window.LayerOrder.nextZ(state);
    state.tapes.push({ id: 'tape_2', tipo: 0, x1: 5, y1: 10, x2: 30, y2: 10 });
    expect(state.tapes[0].z).toBe(expectedZ);
    expect(state.undoStack).toHaveLength(undoSteps + 1);
  });

  test('a stroke drawn after "clear strokes" still raises the brush and takes an undo step', () => {
    const { window } = openEditor();
    const state = window.APP_STATE;
    window.editor.addSticker('A');
    state.brushStrokes.push({ color: '#000', size: 4, points: [{ x: 0.1, y: 0.1 }] });
    window.tools.color.panelEl.querySelector('.clear-strokes-btn').click();
    window.editor.addSticker('B');
    const undoSteps = state.undoStack.length;
    const expectedZ = window.LayerOrder.nextZ(state);
    state.brushStrokes.push({ color: '#000', size: 4, points: [{ x: 0.2, y: 0.2 }] });
    expect(state.brushLayerZ).toBe(expectedZ);
    expect(state.undoStack).toHaveLength(undoSteps + 1);
  });

  test('drafts never store a selection or a tape in progress', () => {
    const { window } = openEditor();
    window.editor.addPhoto('data:image/png;base64,AAAA', 1);
    window.APP_STATE.selectedStickerId = 'sk_any';
    window.APP_STATE.tapeInProgress = { x1: 1, y1: 1 };
    expect(window.APP_STATE.selectedPhotoId).not.toBeNull();
    expect(window.editor.saveAsDraft('Bozza')).toBe(true);
    const savedState = window.getDrafts()[0].state;
    expect(savedState.photos).toHaveLength(1);
    ['selectedPhotoId', 'selectedKitPieceId', 'selectedBadgeId', 'selectedLetteringId', 'selectedShapeId',
      'selectedTextId', 'selectedStickerId', 'tapeInProgress'].forEach(key => {
      expect(savedState).not.toHaveProperty(key);
    });
  });
});
