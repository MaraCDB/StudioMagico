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
  window.document.getElementById('card-canvas').getBoundingClientRect = () => canvasRect;
  return app;
}

function dragAlong(target, points) {
  const [start, ...moves] = points;
  firePointer(target, 'pointerdown', { clientX: start[0], clientY: start[1] });
  moves.forEach(([clientX, clientY]) => firePointer(target, 'pointermove', { clientX, clientY }));
  firePointer(target, 'pointerup');
}

const resizeHandle = (document) => document.querySelector('#selection-layer .layer-handle-se');
const rotateHandle = (document) => document.querySelector('#selection-layer .layer-rotate-handle');
const quarterTurnAroundCentre = [[350, 133.335], [420, 163], [450, 233.335]];

const elementKinds = {
  shape: {
    add: (window) => window.editor.addShape('rettangolo'),
    items: (window) => window.APP_STATE.shapes,
    element: (document) => document.querySelector('.shape-el'),
  },
  photo: {
    add: (window) => window.editor.addPhoto('data:image/png;base64,AAAA', 1),
    items: (window) => window.APP_STATE.photos,
    element: (document) => document.querySelector('.photo-el'),
  },
};

describe.each(Object.entries(elementKinds))('undo after dragging a %s', (kindName, kind) => {
  let app;

  beforeEach(() => {
    app = openEditor();
    kind.add(app.window);
  });

  test('undo restores the position after a move', () => {
    const { window, document } = app;
    const before = { ...kind.items(window)[0] };
    dragAlong(kind.element(document), [[350, 233], [385, 233], [420, 233]]);
    expect(kind.items(window)[0].xPct).toBeCloseTo(60, 5);
    window.editor.undo();
    expect(kind.items(window)[0].xPct).toBe(before.xPct);
    expect(kind.items(window)[0].yPct).toBe(before.yPct);
  });

  test('undo restores the size after a resize', () => {
    const { window, document } = app;
    const startWidth = kind.items(window)[0].widthPct;
    dragAlong(resizeHandle(document), [[100, 0], [150, 0], [200, 0]]);
    expect(kind.items(window)[0].widthPct).not.toBe(startWidth);
    window.editor.undo();
    expect(kind.items(window)[0].widthPct).toBe(startWidth);
  });

  test('undo restores the rotation after a rotate', () => {
    const { window, document } = app;
    const startRotation = kind.items(window)[0].rotation || 0;
    dragAlong(rotateHandle(document), quarterTurnAroundCentre);
    expect(kind.items(window)[0].rotation).toBeCloseTo(90, 0);
    window.editor.undo();
    expect(kind.items(window)[0].rotation || 0).toBe(startRotation);
  });

  test('one gesture records one undo step and a tap records none', () => {
    const { window, document } = app;
    const stepsBefore = window.APP_STATE.undoStack.length;
    dragAlong(kind.element(document), [[350, 233]]);
    expect(window.APP_STATE.undoStack.length).toBe(stepsBefore);
    dragAlong(kind.element(document), [[350, 233], [360, 233], [370, 233], [380, 233]]);
    expect(window.APP_STATE.undoStack.length).toBe(stepsBefore + 1);
  });
});
