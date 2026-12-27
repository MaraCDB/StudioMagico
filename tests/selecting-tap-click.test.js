const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

const position = { clientX: 100, clientY: 100 };
const photoSource = 'data:image/png;base64,AAAA';
const tape = { id: 'tp_1', x1: 10, y1: 80, x2: 60, y2: 80, tipo: 0 };

const addElement = {
  shapes: (editor) => editor.addShape('rettangolo'),
  stickers: (editor) => editor.addSticker('⭐'),
  photos: (editor) => editor.addPhoto(photoSource, 1),
  kitPieces: (editor) => editor.addKitPiece('birthday', 'hero'),
  badges: (editor) => editor.addAgeBadge(5),
  letterings: (editor) => editor.addLettering('Auguri!', 'ribbon', 0),
};

let window;
let document;
let canvas;

const nodeOf = (id) => canvas.querySelector(`[data-id="${id}"]`);
const tapePopup = () => document.getElementById('tape-popup');
const click = (target, detail) => target.dispatchEvent(
  new window.MouseEvent('click', { bubbles: true, cancelable: true, detail, ...position })
);

function tap(pressTarget, clickTarget = pressTarget) {
  firePointer(pressTarget, 'pointerdown', position);
  firePointer(pressTarget, 'pointerup', position);
  click(clickTarget, 1);
}

function addWithTapePopupOpen(kind) {
  addElement[kind](window.editor);
  const { id } = window.APP_STATE[kind].at(-1);
  tap(canvas.querySelector('.tape-strip'));
  expect(tapePopup()).not.toBeNull();
  return id;
}

beforeEach(() => {
  ({ window, document } = loadApp({ width: 667, height: 375 }));
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.localStorage.clear();
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  canvas = document.getElementById('card-canvas');
  window.APP_STATE.tapes = [{ ...tape }];
  window.editor.renderTapes();
  window.editor.addTextElement(5, 5);
  window.editor._appendEmptyZone(canvas, ['nome'], { x: 0.1, y: 0.1, width: 0.5, height: 0.2 });
  window.editor.clearSelection();
});

afterEach(() => {
  window.PointerDrag.cancelActive();
});

describe.each(Object.keys(addElement))('the tap on one of the %s that closes the tape popup', (kind) => {
  test.each([
    ['the empty sheet', () => canvas],
    ['a text', () => canvas.querySelector('.text-el')],
    ['the tape', () => canvas.querySelector('.tape-strip')],
    ['an empty zone', () => canvas.querySelector('.empty-zone')],
  ])('keeps the element selected when its click lands on %s', (label, clickTarget) => {
    const id = addWithTapePopupOpen(kind);
    tap(nodeOf(id), clickTarget());
    expect(tapePopup()).toBeNull();
    expect(window.editor.selectedElement()).toEqual({ kind, id });
    expect(document.getElementById('zone-text-panel').hidden).toBe(true);
  });
});

test('a tap on the empty sheet closes the tape popup and clears the selection', () => {
  addWithTapePopupOpen('shapes');
  tap(canvas);
  expect(tapePopup()).toBeNull();
  expect(window.editor.selectedElement()).toBeNull();
});

test('a separate tap on the empty sheet clears an element selected by a displaced tap', () => {
  const id = addWithTapePopupOpen('shapes');
  tap(nodeOf(id), canvas);
  tap(canvas);
  expect(window.editor.selectedElement()).toBeNull();
});

test('a tap on a text selects it and closes the tape popup', () => {
  addWithTapePopupOpen('shapes');
  tap(canvas.querySelector('.text-el'));
  expect(tapePopup()).toBeNull();
  expect(window.editor.selectedElement().kind).toBe('textElements');
});

test('a second tap on a selected text still opens it for editing', () => {
  const text = canvas.querySelector('.text-el');
  tap(text);
  expect(text.classList.contains('editing')).toBe(false);
  tap(text);
  expect(text.classList.contains('editing')).toBe(true);
});

test('a displaced tap adds no text while the Text tool is on', () => {
  const id = addWithTapePopupOpen('shapes');
  window.tools.text.toggleActive();
  const textCount = window.APP_STATE.textElements.length;
  tap(nodeOf(id), canvas);
  expect(window.APP_STATE.textElements).toHaveLength(textCount);
  expect(window.editor.selectedElement()).toEqual({ kind: 'shapes', id });
});

test('a click without a pointer on the empty sheet still clears the selection', () => {
  const id = addWithTapePopupOpen('shapes');
  tap(nodeOf(id));
  click(canvas, 0);
  expect(window.editor.selectedElement()).toBeNull();
});
