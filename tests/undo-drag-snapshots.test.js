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

  test('a completed resize records one undo step', () => {
    const { window, document } = app;
    const stepsBefore = window.APP_STATE.undoStack.length;
    dragAlong(resizeHandle(document), [[100, 0], [150, 0], [200, 0]]);
    expect(window.APP_STATE.undoStack.length).toBe(stepsBefore + 1);
  });
});

function addTape(window) {
  window.editor.saveSnapshot();
  const tape = { id: 'tape-test', x1: 10, y1: 20, x2: 30, y2: 20, tipo: 0 };
  window.APP_STATE.tapes = [tape];
  window.editor.renderTape(tape);
}

const straightMove = [[350, 233], [385, 233], [420, 233]];
const cornerPull = [[100, 0], [150, 0], [200, 0]];
const cancellableGestures = [
  ['shape move', 'shapes', elementKinds.shape.add, elementKinds.shape.element, straightMove],
  ['shape resize', 'shapes', elementKinds.shape.add, resizeHandle, cornerPull],
  ['shape rotation', 'shapes', elementKinds.shape.add, rotateHandle, quarterTurnAroundCentre],
  ['photo move', 'photos', elementKinds.photo.add, elementKinds.photo.element, straightMove],
  ['photo resize', 'photos', elementKinds.photo.add, resizeHandle, cornerPull],
  ['photo rotation', 'photos', elementKinds.photo.add, rotateHandle, quarterTurnAroundCentre],
  ['sticker move', 'stickers', (window) => window.editor.addSticker('A'), (document) => document.querySelector('.sticker-el'), straightMove],
  ['text move', 'textElements', (window) => window.editor.addTextElement(20, 20), (document) => document.querySelector('.text-el'), straightMove],
  ['tape move', 'tapes', addTape, (document) => document.querySelector('.tape-strip'), straightMove],
];

describe.each(cancellableGestures)('history after a cancelled %s', (gestureName, stateKey, add, findTarget, points) => {
  let app;

  const history = () => {
    const { undoStack, redoStack } = app.window.APP_STATE;
    return { undoStack: [...undoStack], redoStack: [...redoStack] };
  };
  const item = () => app.window.APP_STATE[stateKey][0];

  function dragWithoutRelease() {
    const target = findTarget(app.document);
    const itemBefore = { ...item() };
    const [start, ...moves] = points;
    firePointer(target, 'pointerdown', { clientX: start[0], clientY: start[1] });
    moves.forEach(([clientX, clientY]) => firePointer(target, 'pointermove', { clientX, clientY }));
    expect(item()).not.toEqual(itemBefore);
    return { target, itemBefore };
  }

  beforeEach(() => {
    app = openEditor();
    const { window } = app;
    add(window);
    window.editor.addAgeBadge(5);
    window.editor.undo();
    window.editor._blurActiveTextContent();
    window.editor.selectElement(stateKey, item().id);
    expect(window.APP_STATE.undoStack.length).toBeGreaterThan(0);
    expect(window.APP_STATE.redoStack).toHaveLength(1);
  });

  afterEach(() => {
    app.window.PointerDrag.cancelActive();
  });

  test('undo and redo keep the steps they had before', () => {
    const historyBefore = history();
    const { target, itemBefore } = dragWithoutRelease();
    firePointer(target, 'pointercancel');
    expect(item()).toMatchObject(itemBefore);
    expect(history()).toEqual(historyBefore);
  });

  test('the oldest step survives when the history is full', () => {
    const { window } = app;
    while (window.APP_STATE.undoStack.length < 30) window.editor.saveSnapshot();
    const historyBefore = history();
    const { target } = dragWithoutRelease();
    firePointer(target, 'pointercancel');
    const historyAfter = history();
    expect(historyAfter.undoStack).toHaveLength(30);
    expect(historyAfter.undoStack[0]).toBe(historyBefore.undoStack[0]);
    expect(window.editor._historyTruncated).toBe(false);
  });

  test.each(['undo', 'redo'])('%s during the gesture only cancels it', (command) => {
    const { window } = app;
    const historyBefore = history();
    const { itemBefore } = dragWithoutRelease();
    window.editor[command]();
    expect(window.PointerDrag.isActive()).toBe(false);
    expect(item()).toMatchObject(itemBefore);
    expect(history()).toEqual(historyBefore);
  });

  test('undo before the gesture moves takes back the previous step', () => {
    const { window } = app;
    const historyBefore = history();
    firePointer(findTarget(app.document), 'pointerdown', { clientX: points[0][0], clientY: points[0][1] });
    window.editor.undo();
    expect(window.PointerDrag.isActive()).toBe(false);
    expect(history().undoStack).toEqual(historyBefore.undoStack.slice(0, -1));
    expect(history().redoStack).toHaveLength(2);
  });

  test('the undo and redo buttons show the restored steps', () => {
    const { window } = app;
    const badges = () => [window.editor._undoBadgeEl.textContent, window.editor._redoBadgeEl.textContent];
    const badgesBefore = badges();
    const { target } = dragWithoutRelease();
    expect(badges()).not.toEqual(badgesBefore);
    firePointer(target, 'pointercancel');
    expect(badges()).toEqual(badgesBefore);
  });

  test('a gesture cancelled before it moves changes nothing', () => {
    const historyBefore = history();
    const target = findTarget(app.document);
    firePointer(target, 'pointerdown', { clientX: points[0][0], clientY: points[0][1] });
    firePointer(target, 'pointercancel');
    expect(history()).toEqual(historyBefore);
  });
});
