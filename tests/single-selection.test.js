const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

function openEditor() {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  return app;
}

function selectedElements(document) {
  return [...document.querySelectorAll('#card-canvas .selected')];
}

describe('one selection at a time', () => {
  let app;
  let window;
  let document;

  beforeEach(() => {
    app = openEditor();
    ({ window, document } = app);
    window.editor.addPhoto('data:image/png;base64,AAAA', 1);
  });

  afterEach(() => {
    window.PointerDrag.cancelActive();
  });

  test('selecting a kit piece after a photo leaves only the kit piece selected', () => {
    const photoId = window.APP_STATE.photos[0].id;
    window.editor.selectElement('photos', photoId);
    const piece = window.editor.addKitPiece('birthday', 'hero');
    window.editor.selectElement('kitPieces', piece.id);
    expect(window.APP_STATE.selectedPhotoId).toBeNull();
    expect(window.APP_STATE.selectedKitPieceId).toBe(piece.id);
    const selected = selectedElements(document);
    expect(selected).toHaveLength(1);
    expect(selected[0].dataset.id).toBe(piece.id);
  });

  test('selecting a shape after a photo clears the photo', () => {
    window.editor.addShape('cerchio');
    expect(window.APP_STATE.selectedPhotoId).toBeNull();
    window.editor.selectElement('photos', window.APP_STATE.photos[0].id);
    expect(window.APP_STATE.selectedShapeId).toBeNull();
    window.editor._selectShape(window.APP_STATE.shapes[0].id);
    expect(window.APP_STATE.selectedPhotoId).toBeNull();
    expect(window.APP_STATE.selectedShapeId).toBe(window.APP_STATE.shapes[0].id);
    expect(selectedElements(document)).toHaveLength(1);
  });

  test('selecting a text after a shape clears the shape and its handles', () => {
    window.editor.addShape('cerchio');
    window.editor.addTextElement(20, 20);
    expect(window.APP_STATE.selectedShapeId).toBeNull();
    expect(window.APP_STATE.selectedTextId).not.toBeNull();
    expect(window.SelectionLayer.current()).toEqual({ kind: 'textElements', id: window.APP_STATE.selectedTextId });
    expect(document.querySelector('#selection-layer .layer-handle')).toBeNull();
  });

  test('selecting a photo after a text clears the text selection', () => {
    window.editor.addTextElement(20, 20);
    window.editor.selectElement('photos', window.APP_STATE.photos[0].id);
    expect(window.APP_STATE.selectedTextId).toBeNull();
    expect(document.querySelector('#card-canvas .text-el.selected')).toBeNull();
  });

  test('selectElement on a sticker sets selectedStickerId and the selected class', () => {
    window.editor.addSticker('A');
    window.editor.addSticker('B');
    const [first, second] = window.APP_STATE.stickers;
    window.editor.selectElement('stickers', first.id);
    expect(window.APP_STATE.selectedStickerId).toBe(first.id);
    window.editor.selectElement('stickers', second.id);
    const selected = document.querySelectorAll('#card-canvas .sticker-el.selected');
    expect(selected).toHaveLength(1);
    expect(selected[0].dataset.id).toBe(second.id);
  });

  test('a tap on a sticker selects it', () => {
    window.editor.addSticker('A');
    const sticker = document.querySelector('#card-canvas .sticker-el');
    firePointer(sticker, 'pointerdown', { clientX: 50, clientY: 50 });
    firePointer(sticker, 'pointerup', { clientX: 50, clientY: 50 });
    expect(window.APP_STATE.selectedStickerId).toBe(window.APP_STATE.stickers[0].id);
    expect(sticker.classList.contains('selected')).toBe(true);
  });

  test('a drag on an unselected sticker selects it and moves it', () => {
    window.editor.addSticker('A');
    const data = window.APP_STATE.stickers[0];
    const sticker = document.querySelector('#card-canvas .sticker-el');
    document.getElementById('card-canvas').getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 400, bottom: 200, width: 400, height: 200 });
    firePointer(sticker, 'pointerdown', { clientX: 50, clientY: 50 });
    firePointer(sticker, 'pointermove', { clientX: 90, clientY: 70 });
    firePointer(sticker, 'pointerup', { clientX: 90, clientY: 70 });
    expect(window.APP_STATE.selectedStickerId).toBe(data.id);
    expect(data.x).toBeCloseTo(55, 5);
    expect(data.y).toBeCloseTo(55, 5);
    expect(sticker.style.left).toBe('55%');
  });

  test('tapping a sticker does not take an undo snapshot, dragging does', () => {
    window.editor.addSticker('A');
    const sticker = document.querySelector('#card-canvas .sticker-el');
    const snapshotsBefore = window.APP_STATE.undoStack.length;
    firePointer(sticker, 'pointerdown', { clientX: 50, clientY: 50 });
    firePointer(sticker, 'pointerup', { clientX: 50, clientY: 50 });
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore);
    firePointer(sticker, 'pointerdown', { clientX: 50, clientY: 50 });
    firePointer(sticker, 'pointermove', { clientX: 90, clientY: 80 });
    firePointer(sticker, 'pointerup', { clientX: 90, clientY: 80 });
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore + 1);
  });

  test('a double click on a sticker does not remove it', () => {
    window.editor.addSticker('A');
    const sticker = document.querySelector('#card-canvas .sticker-el');
    sticker.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    sticker.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    sticker.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
    expect(window.APP_STATE.stickers).toHaveLength(1);
  });

  test('removing the selected sticker clears selectedStickerId', () => {
    window.editor.addSticker('A');
    const id = window.APP_STATE.stickers[0].id;
    window.editor.selectElement('stickers', id);
    window.editor._removeSticker(id);
    expect(window.APP_STATE.selectedStickerId).toBeNull();
  });

  test('an undo that brings back a selected photo closes the tape popup', () => {
    window.HTMLCanvasElement.prototype.getContext = () => null;
    const photoId = window.APP_STATE.photos[0].id;
    window.editor.selectElement('photos', photoId);
    window.editor.saveSnapshot();
    window.tools.tape._selectTape('tp_1', 10, 10);
    window.editor.undo();
    expect(window.editor.selectedElement()).toEqual({ kind: 'photos', id: photoId });
    expect(window.tools.tape.selectedTapeId).toBeNull();
    expect(document.getElementById('tape-popup')).toBeNull();
    expect(window.SelectionLayer.current()).toEqual({ kind: 'photos', id: photoId });
  });

  test('selecting a tape clears a selected photo, and a photo closes the tape popup', () => {
    window.editor.selectElement('photos', window.APP_STATE.photos[0].id);
    window.tools.tape._selectTape('tp_1', 10, 10);
    expect(window.APP_STATE.selectedPhotoId).toBeNull();
    expect(document.getElementById('tape-popup')).not.toBeNull();
    expect(window.editor.selectedElement()).toEqual({ kind: 'tapes', id: 'tp_1' });
    window.editor.selectElement('photos', window.APP_STATE.photos[0].id);
    expect(document.getElementById('tape-popup')).toBeNull();
    expect(window.tools.tape.selectedTapeId).toBeNull();
  });

  test('a click on the empty canvas clears every selection', () => {
    window.editor.addShape('cerchio');
    const canvas = document.getElementById('card-canvas');
    canvas.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(window.editor.selectedElement()).toBeNull();
    expect(selectedElements(document)).toHaveLength(0);
  });

  test('a tap on an empty text zone clears the selection', () => {
    window.editor.selectElement('photos', window.APP_STATE.photos[0].id);
    const canvas = document.getElementById('card-canvas');
    window.editor._appendEmptyZone(canvas, ['nome'], { x: 0.1, y: 0.1, width: 0.5, height: 0.2 });
    canvas.querySelector('.empty-zone').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(window.editor.selectedElement()).toBeNull();
  });

  test('selectedElement returns the kind and id of the selection', () => {
    window.editor.clearSelection();
    expect(window.editor.selectedElement()).toBeNull();
    const photoId = window.APP_STATE.photos[0].id;
    window.editor.selectElement('photos', photoId);
    expect(window.editor.selectedElement()).toEqual({ kind: 'photos', id: photoId });
    window.editor.clearSelection();
    expect(window.editor.selectedElement()).toBeNull();
  });
});
