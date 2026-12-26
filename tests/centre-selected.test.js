const { loadApp } = require('./helpers/load-app');

const sheet = { width: 700, height: 500 };
const rectOf = (scale) => ({ left: 0, top: 0, right: sheet.width * scale, bottom: sheet.height * scale, width: sheet.width * scale, height: sheet.height * scale });

function layoutSizeOf(element) {
  if (element.id === 'card-canvas') return sheet;
  if (element.classList.contains('sticker-el')) return { width: 70, height: 50 };
  if (element.classList.contains('text-el')) {
    const available = sheet.width * (1 - (parseFloat(element.style.left) || 0) / 100);
    return available < 350 ? { width: available, height: 80 } : { width: 350, height: 40 };
  }
  return { width: 0, height: 0 };
}

const text = { id: 'tx_1', x: 70, y: 10, testo: 'Tanti auguri', font: 'Baloo 2', size: 24, color: '#2A2438', z: 2 };
const sticker = { id: 'sk_1', emoji: 'A', x: 5, y: 20, z: 2 };
const tape = { id: 'tape-1', tipo: 0, x1: 5, y1: 10, x2: 35, y2: 20, z: 2 };
const photo = { id: 'ph_1', src: 'data:image/png;base64,AAAA', aspect: 1, widthPct: 30, xPct: 30, yPct: 20, rotation: 30, z: 2 };
const shape = { id: 'sh_1', shape: 'cerchio', xPct: 30, yPct: 20, widthPct: 20, heightPct: 10, rotation: 30, z: 2 };
const oversizedKitPiece = { id: 'kp_1', kitId: 'birthday', piece: 'hero', widthPct: 300, xPct: 80, yPct: 20, rotation: 0, z: 2 };

function openSheet(draftState, scale = 1, sizeOf = layoutSizeOf) {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.HTMLCanvasElement.prototype.getContext = () => null;
  Object.defineProperties(window.HTMLElement.prototype, {
    offsetWidth: { configurable: true, get() { return sizeOf(this).width; } },
    offsetHeight: { configurable: true, get() { return sizeOf(this).height; } },
  });
  window.localStorage.clear();
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  Object.assign(window.APP_STATE, { layerOrderVersion: 1, brushLayerZ: 1, ...JSON.parse(JSON.stringify(draftState)) });
  window.APP_STATE._restoredFromDraft = true;
  window.editor.init();
  window.document.getElementById('card-canvas').getBoundingClientRect = () => rectOf(scale);
  return app;
}

function centreOnBothAxes(editor) {
  editor.centreSelected('horizontal');
  editor.centreSelected('vertical');
}

function nodePosition(document, selector) {
  const { left, top } = document.querySelector(`#card-canvas ${selector}`).style;
  return { left, top };
}

describe('centreSelected', () => {
  test.each([
    ['photos', 'horizontal', { xPct: 50, yPct: 20, rotation: 30 }],
    ['shapes', 'horizontal', { xPct: 50, yPct: 20, rotation: 30 }],
    ['photos', 'vertical', { xPct: 30, yPct: 50, rotation: 30 }],
    ['shapes', 'vertical', { xPct: 30, yPct: 50, rotation: 30 }],
  ])('a rotated element of %s is centred on the %s axis only', (kind, axis, expected) => {
    const { window } = openSheet({ photos: [photo], shapes: [shape] });
    const { editor, APP_STATE: state } = window;
    editor.selectElement(kind, state[kind][0].id);
    expect(editor.centreSelected(axis)).toBe(true);
    expect(state[kind][0]).toMatchObject(expected);
  });

  test.each([
    ['kitPieces', (editor, placement) => editor.addKitPiece('birthday', 'hero', placement)],
    ['letterings', (editor, placement) => editor.addLettering('Auguri', 'ribbon', 0, placement)],
    ['badges', (editor, placement) => editor.addAgeBadge(6, placement)],
  ])('an added element of %s is centred on one axis at a time', (kind, add) => {
    const { window } = openSheet({});
    const { editor, APP_STATE: state } = window;
    add(editor, { xPct: 30, yPct: 20 });
    editor.selectElement(kind, state[kind][0].id);
    expect(editor.centreSelected('horizontal')).toBe(true);
    expect(state[kind][0]).toMatchObject({ xPct: 50, yPct: 20 });
    expect(editor.centreSelected('vertical')).toBe(true);
    expect(state[kind][0]).toMatchObject({ xPct: 50, yPct: 50 });
  });

  test('a sticker is centred by its middle and its node follows the state', () => {
    const { window, document } = openSheet({ stickers: [sticker] });
    const { editor, APP_STATE: state } = window;
    editor.selectElement('stickers', 'sk_1');
    expect(editor.centreSelected('horizontal')).toBe(true);
    expect(state.stickers[0].x).toBeCloseTo(45, 5);
    expect(state.stickers[0].y).toBe(20);
    expect(editor.centreSelected('vertical')).toBe(true);
    expect(state.stickers[0].x).toBeCloseTo(45, 5);
    expect(state.stickers[0].y).toBeCloseTo(45, 5);
    expect(nodePosition(document, '.sticker-el')).toEqual({ left: `${state.stickers[0].x}%`, top: `${state.stickers[0].y}%` });
  });

  test('a wrapped text is centred horizontally on its unwrapped width', () => {
    const { window, document } = openSheet({ textElements: [text] });
    const { editor, APP_STATE: state } = window;
    editor.selectElement('textElements', 'tx_1');
    expect(editor.centreSelected('horizontal')).toBe(true);
    expect(state.textElements[0]).toMatchObject({ x: 25, y: 10 });
    expect(nodePosition(document, '.text-el').left).toBe('25%');
  });

  test('a wrapped text is centred vertically on its current height', () => {
    const { window, document } = openSheet({ textElements: [text] });
    const { editor, APP_STATE: state } = window;
    editor.selectElement('textElements', 'tx_1');
    expect(editor.centreSelected('vertical')).toBe(true);
    expect(state.textElements[0].y).toBeCloseTo(42, 5);
    expect(state.textElements[0].x).toBe(70);
    expect(nodePosition(document, '.text-el').left).toBe('70%');
  });

  test.each([
    ['horizontal', { x1: 35, x2: 65, y1: 10, y2: 20 }, { left: '35%', top: '10%' }],
    ['vertical', { x1: 5, x2: 35, y1: 45, y2: 55 }, { left: '5%', top: '45%' }],
  ])('a tape moves as a whole on the %s axis', (axis, endpoints, position) => {
    const { window, document } = openSheet({ tapes: [tape] });
    const { editor, APP_STATE: state } = window;
    editor.selectElement('tapes', 'tape-1');
    expect(editor.centreSelected(axis)).toBe(true);
    expect(state.tapes[0]).toMatchObject(endpoints);
    expect(nodePosition(document, '.tape-el')).toEqual(position);
  });

  test('a centred tape keeps its node and stays selected', () => {
    const { window, document } = openSheet({ tapes: [tape] });
    const { editor } = window;
    editor.selectElement('tapes', 'tape-1');
    const node = document.querySelector('#card-canvas .tape-el');
    expect(node.classList.contains('selected')).toBe(true);
    centreOnBothAxes(editor);
    expect(document.querySelector('#card-canvas .tape-el')).toBe(node);
    expect(node.classList.contains('selected')).toBe(true);
    expect(editor.selectedElement()).toEqual({ kind: 'tapes', id: 'tape-1' });
  });

  test('a zoomed sheet gives the same positions', () => {
    const { window } = openSheet({ stickers: [sticker], textElements: [text], tapes: [tape] }, 2);
    const { editor, APP_STATE: state } = window;
    editor.selectElement('stickers', 'sk_1');
    centreOnBothAxes(editor);
    expect(state.stickers[0].x).toBeCloseTo(45, 5);
    expect(state.stickers[0].y).toBeCloseTo(45, 5);
    editor.selectElement('textElements', 'tx_1');
    editor.centreSelected('horizontal');
    expect(state.textElements[0]).toMatchObject({ x: 25, y: 10 });
    editor.selectElement('tapes', 'tape-1');
    centreOnBothAxes(editor);
    expect(state.tapes[0]).toMatchObject({ x1: 35, x2: 65, y1: 45, y2: 55 });
  });

  test('a kit piece larger than the sheet is centred without being resized', () => {
    const { window } = openSheet({ kitPieces: [oversizedKitPiece] });
    const { editor, APP_STATE: state } = window;
    editor.selectElement('kitPieces', 'kp_1');
    expect(editor.centreSelected('horizontal')).toBe(true);
    expect(state.kitPieces[0]).toMatchObject({ xPct: 50, widthPct: 300 });
  });

  test('a text taller than the sheet sticks out equally', () => {
    const tallText = (element) => (element.classList.contains('text-el') ? { width: 350, height: 600 } : layoutSizeOf(element));
    const { window } = openSheet({ textElements: [text] }, 1, tallText);
    const { editor, APP_STATE: state } = window;
    editor.selectElement('textElements', 'tx_1');
    expect(editor.centreSelected('vertical')).toBe(true);
    expect(state.textElements[0].y).toBeCloseTo(-10, 5);
  });

  test('with no selection nothing changes', () => {
    const { window } = openSheet({ stickers: [sticker] });
    const { editor, APP_STATE: state } = window;
    const undoDepth = state.undoStack.length;
    expect(editor.centreSelected('horizontal')).toBe(false);
    expect(state.undoStack.length).toBe(undoDepth);
    expect(state.stickers[0]).toMatchObject({ x: 5, y: 20 });
  });

  test.each([
    ['photos', { photos: [photo] }, 'ph_1'],
    ['shapes', { shapes: [shape] }, 'sh_1'],
    ['stickers', { stickers: [sticker] }, 'sk_1'],
    ['textElements', { textElements: [text] }, 'tx_1'],
    ['tapes', { tapes: [tape] }, 'tape-1'],
  ])('%s: one undo restores the position and a second command adds no undo step', (kind, draft, id) => {
    const { window } = openSheet(draft);
    const { editor, APP_STATE: state } = window;
    const position = () => {
      const { x, y, xPct, yPct, x1, y1, x2, y2 } = state[kind][0];
      return { x, y, xPct, yPct, x1, y1, x2, y2 };
    };
    const before = position();
    editor.selectElement(kind, id);
    const undoDepth = state.undoStack.length;
    expect(editor.centreSelected('horizontal')).toBe(true);
    expect(state.undoStack.length).toBe(undoDepth + 1);
    expect(editor.centreSelected('horizontal')).toBe(false);
    expect(state.undoStack.length).toBe(undoDepth + 1);
    editor.undo();
    expect(position()).toEqual(before);
  });

  test('a style change after centring has its own undo step', () => {
    const { window } = openSheet({ textElements: [text] });
    const { editor, APP_STATE: state } = window;
    editor.selectElement('textElements', 'tx_1');
    editor.updateSelectedTextElement({ size: 60 });
    editor.centreSelected('horizontal');
    editor.updateSelectedTextElement({ size: 70 });
    editor.undo();
    expect(state.textElements[0]).toMatchObject({ x: 25, size: 60 });
  });
});
