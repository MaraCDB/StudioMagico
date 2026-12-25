const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };

function openEditor() {
  const app = loadApp();
  const { window } = app;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  const canvas = window.document.getElementById('card-canvas');
  canvas.getBoundingClientRect = () => canvasRect;
  return { ...app, canvas };
}

function layerControl(window, selector) {
  return window.document.querySelector(`#selection-layer ${selector}`);
}

describe('kit piece element', () => {
  let app;

  beforeEach(() => {
    app = openEditor();
  });

  test('addKitPiece draws an image from the kit asset path and stores no src', () => {
    const { window, canvas } = app;
    const piece = window.editor.addKitPiece('test', 'hero');
    const elements = canvas.querySelectorAll('.kitpiece-el');
    expect(elements).toHaveLength(1);
    expect(elements[0].dataset.id).toBe(piece.id);
    const image = elements[0].querySelector('img');
    expect(image.getAttribute('src')).toMatch(/assets\/themes\/test\/hero\.webp$/);
    expect(image.draggable).toBe(false);
    expect(window.APP_STATE.kitPieces).toHaveLength(1);
    expect(window.APP_STATE.kitPieces[0]).not.toHaveProperty('src');
    expect(piece).toEqual(expect.objectContaining({
      kitId: 'test', piece: 'hero', xPct: 50, yPct: 50, widthPct: 30, rotation: 0
    }));
  });

  test('a new piece goes on top of the existing kit pieces', () => {
    const { window } = app;
    const first = window.editor.addKitPiece('test', 'hero');
    const second = window.editor.addKitPiece('test', 'sidekick');
    expect(second.z).toBe(first.z + 1);
  });

  test('on the bookmark a ground enters at 300 and the other pieces at 30', () => {
    const { window } = app;
    window.APP_STATE.tipo = 'segnalibro';
    expect(window.editor.addKitPiece('animals', 'ground').widthPct).toBe(300);
    expect(window.editor.addKitPiece('animals', 'hero').widthPct).toBe(30);
  });

  test.each(['biglietto', 'striscione', 'certificato', 'invito', 'libero'])('on the %s sheet a ground enters at 30', (format) => {
    const { window } = app;
    window.APP_STATE.tipo = format;
    expect(window.editor.addKitPiece('animals', 'ground').widthPct).toBe(30);
  });

  test('kit pieces sit between the template svg and the texts in the DOM', () => {
    const { window, canvas } = app;
    window.editor.addKitPiece('test', 'hero');
    const children = [...canvas.children];
    const pieceIndex = children.findIndex((child) => child.classList.contains('kitpiece-el'));
    const svgIndex = children.findIndex((child) => child.matches('svg.template-svg'));
    const firstTextIndex = children.findIndex((child) => child.classList.contains('canvas-text'));
    expect(pieceIndex).toBeGreaterThan(svgIndex);
    if (firstTextIndex !== -1) expect(pieceIndex).toBeLessThan(firstTextIndex);
  });

  test('pieces keep their z order in the DOM after a re-render', () => {
    const { window, canvas } = app;
    const first = window.editor.addKitPiece('test', 'hero');
    const second = window.editor.addKitPiece('test', 'sidekick');
    window.editor.renderKitPieces();
    const ids = [...canvas.querySelectorAll('.kitpiece-el')].map((element) => element.dataset.id);
    expect(ids).toEqual([first.id, second.id]);
  });

  test('dragging the element moves its centre and selects it', () => {
    const { window, canvas } = app;
    const piece = window.editor.addKitPiece('test', 'hero');
    const element = canvas.querySelector('.kitpiece-el');
    window.APP_STATE.selectedKitPieceId = null;
    const snapshotsBefore = window.APP_STATE.undoStack.length;
    firePointer(element, 'pointerdown', { clientX: 350, clientY: 233 });
    expect(window.APP_STATE.selectedKitPieceId).toBe(piece.id);
    expect(element.classList.contains('selected')).toBe(true);
    firePointer(element, 'pointermove', { clientX: 420, clientY: 233 });
    expect(window.APP_STATE.kitPieces[0].xPct).toBeCloseTo(60, 5);
    expect(window.APP_STATE.kitPieces[0].yPct).toBe(50);
    expect(element.style.left).toMatch(/^60(\.0+\d*)?%$/);
    firePointer(element, 'pointermove', { clientX: 430, clientY: 233 });
    firePointer(element, 'pointerup');
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore + 1);
  });

  test('the corner handle resizes the piece', () => {
    const { window } = app;
    window.editor.addKitPiece('test', 'hero');
    const handle = layerControl(window, '.layer-handle-se');
    firePointer(handle, 'pointerdown', { clientX: 455, clientY: 339 });
    firePointer(handle, 'pointermove', { clientX: 560, clientY: 444 });
    expect(window.APP_STATE.kitPieces[0].widthPct).toBeGreaterThan(30);
    firePointer(handle, 'pointerup');
  });

  test('the rotate handle rotates the piece', () => {
    const { window } = app;
    window.editor.addKitPiece('test', 'hero');
    const handle = layerControl(window, '.layer-rotate-handle');
    firePointer(handle, 'pointerdown', { clientX: 350, clientY: 100 });
    firePointer(handle, 'pointermove', { clientX: 450, clientY: 234 });
    expect(window.APP_STATE.kitPieces[0].rotation).not.toBe(0);
    firePointer(handle, 'pointerup');
  });

  test('the delete button removes the piece from the DOM and the state', () => {
    const { window, canvas } = app;
    window.editor.addKitPiece('test', 'hero');
    layerControl(window, '.layer-delete-btn').click();
    expect(canvas.querySelector('.kitpiece-el')).toBeNull();
    expect(window.APP_STATE.kitPieces).toHaveLength(0);
  });

  test('the delete button pointerdown does not start a drag', () => {
    const { window } = app;
    window.editor.addKitPiece('test', 'hero');
    firePointer(layerControl(window, '.layer-delete-btn'), 'pointerdown');
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('undo after add removes the piece and redo restores it with the same id', () => {
    const { window, canvas } = app;
    const piece = window.editor.addKitPiece('test', 'hero');
    window.editor.undo();
    expect(window.APP_STATE.kitPieces).toHaveLength(0);
    expect(canvas.querySelector('.kitpiece-el')).toBeNull();
    window.editor.redo();
    expect(window.APP_STATE.kitPieces).toHaveLength(1);
    expect(window.APP_STATE.kitPieces[0].id).toBe(piece.id);
    expect(canvas.querySelector(`.kitpiece-el[data-id="${piece.id}"]`)).not.toBeNull();
  });

  test('undo after delete brings the piece back, and undo after a move restores the position', () => {
    const { window, canvas } = app;
    const piece = window.editor.addKitPiece('test', 'hero');
    const element = canvas.querySelector('.kitpiece-el');
    firePointer(element, 'pointerdown', { clientX: 350, clientY: 233 });
    firePointer(element, 'pointermove', { clientX: 420, clientY: 233 });
    firePointer(element, 'pointerup');
    window.editor._removeKitPiece(piece.id);
    expect(window.APP_STATE.kitPieces).toHaveLength(0);
    window.editor.undo();
    expect(window.APP_STATE.kitPieces[0].xPct).toBeCloseTo(60, 5);
    window.editor.undo();
    expect(window.APP_STATE.kitPieces[0].xPct).toBe(50);
    expect(canvas.querySelector('.kitpiece-el').style.left).toBe('50%');
  });

  test('a failed image load keeps the element selectable and deletable without console errors', () => {
    const { window, canvas } = app;
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const piece = window.editor.addKitPiece('test', 'hero');
      const element = canvas.querySelector('.kitpiece-el');
      element.querySelector('img').dispatchEvent(new window.Event('error'));
      expect(canvas.querySelector('.kitpiece-el')).toBe(element);
      firePointer(element, 'pointerdown', { clientX: 350, clientY: 233 });
      firePointer(element, 'pointerup');
      expect(window.APP_STATE.selectedKitPieceId).toBe(piece.id);
      layerControl(window, '.layer-delete-btn').click();
      expect(canvas.querySelector('.kitpiece-el')).toBeNull();
      expect(window.APP_STATE.kitPieces).toHaveLength(0);
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  test('an old draft without the new keys opens with no kit pieces and does not throw', () => {
    const { window } = app;
    const draftState = {
      tipo: 'biglietto',
      template: window.TEMPLATES.biglietto[0],
      testi: {},
      stickers: [],
      textElements: [],
      photos: []
    };
    window.scrollTo = () => {};
    expect(() => window.editor._useDraft({ id: 'old', state: draftState })).not.toThrow();
    expect(window.APP_STATE.kitPieces).toEqual([]);
    expect(window.document.getElementById('card-canvas').querySelector('.kitpiece-el')).toBeNull();
  });

  test('a draft with kit pieces renders them on open', () => {
    const { window } = app;
    const draftState = {
      tipo: 'biglietto',
      template: window.TEMPLATES.biglietto[0],
      testi: {},
      kitPieces: [{ id: 'kp_1', kitId: 'test', piece: 'hero', xPct: 30, yPct: 40, widthPct: 25, rotation: 0, z: 1 }]
    };
    window.scrollTo = () => {};
    window.editor._useDraft({ id: 'new', state: draftState });
    const element = window.document.querySelector('#card-canvas .kitpiece-el[data-id="kp_1"]');
    expect(element).not.toBeNull();
    expect(element.style.left).toBe('30%');
  });
});
