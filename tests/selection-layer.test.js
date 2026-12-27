const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');
const { readCss } = require('./helpers/read-css');

const sheetRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };
const stageRect = { left: 0, top: 0, right: 700, bottom: 500, width: 700, height: 500 };
const edgeMargin = 22;

function openEditor() {
  const app = loadApp();
  const { window } = app;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  const document = window.document;
  const canvas = document.getElementById('card-canvas');
  canvas.getBoundingClientRect = () => sheetRect;
  document.getElementById('canvas-wrapper').getBoundingClientRect = () => stageRect;
  return { ...app, canvas, document, layer: document.getElementById('selection-layer') };
}

function handle(layer, name) {
  return layer.querySelector(`.layer-handle-${name}`);
}

function dragHandle(target, from, to) {
  firePointer(target, 'pointerdown', { clientX: from.x, clientY: from.y });
  firePointer(target, 'pointermove', { clientX: to.x, clientY: to.y });
  firePointer(target, 'pointerup');
}

function centreOf(element) {
  return { x: parseFloat(element.style.left), y: parseFloat(element.style.top) };
}

function allPlacedElements(layer) {
  return [
    ...layer.querySelectorAll('.layer-handle'),
    layer.querySelector('.layer-rotate-handle'),
    layer.querySelector('.layer-delete-btn'),
  ];
}

describe('selection layer', () => {
  let app;

  beforeEach(() => {
    app = openEditor();
  });

  afterEach(() => {
    app.window.PointerDrag.cancelActive();
  });

  test('a new shape shows 8 handles, a rotate handle and a delete button outside the shape', () => {
    const { window, layer, canvas } = app;
    expect(layer.hidden).toBe(true);
    window.editor.addShape('rettangolo');
    expect(layer.hidden).toBe(false);
    expect(layer.querySelectorAll('.layer-handle')).toHaveLength(8);
    expect(layer.querySelectorAll('.layer-rotate-handle')).toHaveLength(1);
    expect(layer.querySelectorAll('.layer-delete-btn')).toHaveLength(1);
    const shapeEl = canvas.querySelector('.shape-el');
    expect(shapeEl.querySelector('.layer-handle, .layer-rotate-handle, .layer-delete-btn')).toBeNull();
    expect(layer.parentElement.id).toBe('canvas-wrapper');
  });

  test('the layer clips an outline larger than the stage, so the page does not widen', () => {
    const rule = readCss('canvas').match(/^#selection-layer\s*\{([^}]*)\}/m);
    expect(rule).not.toBeNull();
    expect(rule[1]).toMatch(/overflow:\s*hidden/);
  });

  test('the east handle stretches one axis and keeps the west edge fixed with one undo step', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    const steps = window.APP_STATE.undoStack.length;
    const east = window.ShapeGeometry.handlePoints(data, sheetRect).e;
    dragHandle(handle(layer, 'e'), east, { x: east.x + 70, y: east.y });
    expect(data.widthPct).toBeCloseTo(50, 5);
    expect(data.heightPct).toBeCloseTo(20, 5);
    expect(data.xPct - data.widthPct / 2).toBeCloseTo(30, 5);
    expect(window.APP_STATE.undoStack.length).toBe(steps + 1);
  });

  test('a rotated side handle keeps the opposite side fixed on screen', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    window.editor.updateShape(data.id, { rotation: 30 }, { snapshot: false });
    const before = window.ShapeGeometry.handlePoints(data, sheetRect);
    dragHandle(handle(layer, 'e'), before.e, { x: before.e.x + 40, y: before.e.y + 10 });
    const after = window.ShapeGeometry.handlePoints(data, sheetRect);
    expect(after.w.x).toBeCloseTo(before.w.x, 3);
    expect(after.w.y).toBeCloseTo(before.w.y, 3);
    expect(data.widthPct).not.toBeCloseTo(40, 1);
  });

  test('a corner handle keeps the proportion', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    const ratio = data.widthPct / data.heightPct;
    const southEast = window.ShapeGeometry.handlePoints(data, sheetRect).se;
    dragHandle(handle(layer, 'se'), southEast, { x: southEast.x + 60, y: southEast.y + 20 });
    expect(data.widthPct).toBeGreaterThan(40);
    expect(data.widthPct / data.heightPct).toBeCloseTo(ratio, 5);
  });

  test.each(['e', 'se'])('grabbing the %s handle 5 px off its centre does not move the shape', (name) => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    const before = { ...data };
    const point = window.ShapeGeometry.handlePoints(data, sheetRect)[name];
    const grabbed = { x: point.x + 5, y: point.y + 5 };
    dragHandle(handle(layer, name), grabbed, grabbed);
    expect(data.widthPct).toBeCloseTo(before.widthPct, 5);
    expect(data.heightPct).toBeCloseTo(before.heightPct, 5);
    expect(data.xPct).toBeCloseTo(before.xPct, 5);
    expect(data.yPct).toBeCloseTo(before.yPct, 5);
  });

  test('a tap on a handle records no undo step and cancelling a drag restores the shape', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    const east = window.ShapeGeometry.handlePoints(data, sheetRect).e;
    const steps = window.APP_STATE.undoStack.length;
    firePointer(handle(layer, 'e'), 'pointerdown', { clientX: east.x, clientY: east.y });
    firePointer(handle(layer, 'e'), 'pointerup');
    expect(window.APP_STATE.undoStack.length).toBe(steps);
    firePointer(handle(layer, 'e'), 'pointerdown', { clientX: east.x, clientY: east.y });
    firePointer(handle(layer, 'e'), 'pointermove', { clientX: east.x + 60, clientY: east.y });
    expect(data.widthPct).toBeGreaterThan(40);
    firePointer(handle(layer, 'e'), 'pointercancel');
    expect(data.widthPct).toBeCloseTo(40, 5);
  });

  test('the rotate handle turns the shape by the angle swept around its centre', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    const rotate = window.ShapeGeometry.handlePoints(data, sheetRect).rotate;
    const centre = { x: 350, y: sheetRect.height / 2 };
    dragHandle(layer.querySelector('.layer-rotate-handle'), rotate, { x: centre.x + 100, y: centre.y });
    expect(data.rotation).toBeCloseTo(90, 0);
  });

  test('a shape at the right edge keeps every handle inside the stage margin', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    window.editor.updateShape(data.id, { xPct: 100 }, { snapshot: false });
    allPlacedElements(layer).forEach((element) => {
      const { x } = centreOf(element);
      expect(x).toBeGreaterThanOrEqual(edgeMargin);
      expect(x).toBeLessThanOrEqual(stageRect.width - edgeMargin);
    });
  });

  test('a bottom inset keeps the handles above the docked panel', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    window.editor.updateShape(data.id, { yPct: 100 }, { snapshot: false });
    window.SheetStage.setBottomInset(200);
    allPlacedElements(layer).forEach((element) => {
      expect(centreOf(element).y).toBeLessThanOrEqual(stageRect.height - 200 - edgeMargin);
    });
  });

  test('a big circle poking out of the top-left corner keeps every point 44 px from every other', () => {
    const { window, layer, canvas, document } = app;
    canvas.getBoundingClientRect = () => ({ left: 100, top: 100, right: 600, bottom: 433.33, width: 500, height: 333.33 });
    document.getElementById('canvas-wrapper').getBoundingClientRect = () => ({ ...stageRect, bottom: 600, height: 600 });
    window.editor.addShape('cerchio');
    const data = window.APP_STATE.shapes[0];
    window.editor.updateShape(data.id, { xPct: 0, yPct: 0, widthPct: 40, heightPct: 40 }, { snapshot: false });
    const points = allPlacedElements(layer).map(centreOf);
    points.forEach((point, index) => {
      points.slice(index + 1).forEach((other) => {
        expect(Math.hypot(point.x - other.x, point.y - other.y)).toBeGreaterThanOrEqual(44 - 1e-6);
      });
    });
    expect(centreOf(handle(layer, 'nw'))).toEqual({ x: edgeMargin, y: edgeMargin });
  });

  test('the zoom controls push down only the handles under them', () => {
    const { window, layer, document } = app;
    const zoomControls = document.querySelector('#canvas-wrapper .zoom-controls');
    zoomControls.getBoundingClientRect = () => ({ left: 560, top: 2, right: 690, bottom: 40, width: 130, height: 38 });
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    window.editor.updateShape(data.id, { xPct: 50, yPct: 0, widthPct: 100 }, { snapshot: false });
    expect(centreOf(handle(layer, 'nw')).y).toBe(edgeMargin);
    expect(centreOf(handle(layer, 'n')).y).toBe(edgeMargin);
    expect(centreOf(handle(layer, 'ne')).y).toBe(40 + edgeMargin);
  });

  test('the change subscriber runs before the handles are placed on a selection', () => {
    const { window, layer, document, canvas } = app;
    const stage = document.getElementById('canvas-wrapper');
    let zoomRect = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    stage.querySelector('.zoom-controls').getBoundingClientRect = () => zoomRect;
    window.SelectionLayer.mount(stage, canvas, {
      onChange: () => {
        zoomRect = { left: 560, top: 2, right: 690, bottom: 40, width: 130, height: 38 };
      },
    });
    window.SelectionLayer.registerKind('probe', {
      getBox: () => ({ xPct: 50, yPct: 0, widthPct: 100, heightPct: 20, rotation: 0 }),
      handles: 'corners',
      rotate: false,
      remove: false,
    });
    window.SelectionLayer.show('probe', 'probe_1');
    expect(centreOf(handle(layer, 'ne')).y).toBe(40 + edgeMargin);
  });

  test('handle and rotate drags that change nothing add no undo step', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    const before = { ...data };
    const steps = window.APP_STATE.undoStack.length;
    const points = window.ShapeGeometry.handlePoints(data, sheetRect);
    dragHandle(handle(layer, 'e'), points.e, { x: points.e.x, y: points.e.y + 30 });
    dragHandle(layer.querySelector('.layer-rotate-handle'), points.rotate, { x: points.rotate.x, y: points.rotate.y - 30 });
    expect(window.APP_STATE.undoStack.length).toBe(steps);
    expect(data).toEqual(before);
  });

  test('a cancelled handle drag that changed nothing adds no undo step', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    const steps = window.APP_STATE.undoStack.length;
    const east = window.ShapeGeometry.handlePoints(data, sheetRect).e;
    firePointer(handle(layer, 'e'), 'pointerdown', { clientX: east.x, clientY: east.y });
    firePointer(handle(layer, 'e'), 'pointermove', { clientX: east.x, clientY: east.y + 20 });
    firePointer(handle(layer, 'e'), 'pointercancel');
    expect(window.APP_STATE.undoStack.length).toBe(steps);
  });

  test('a view change moves the handles with the sheet', () => {
    const { window, layer, canvas } = app;
    window.editor.addShape('rettangolo');
    const before = centreOf(handle(layer, 'e'));
    canvas.getBoundingClientRect = () => ({
      ...sheetRect,
      left: 100,
      right: 800,
    });
    window.SheetStage.setBottomInset(1);
    expect(centreOf(handle(layer, 'e')).x).toBeCloseTo(before.x + 100, 5);
  });

  test('undo that removes the selected shape hides the layer', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    window.editor.undo();
    expect(window.APP_STATE.shapes).toHaveLength(0);
    expect(layer.hidden).toBe(true);
    expect(window.SelectionLayer.currentId()).toBeNull();
  });

  test('undo that keeps the selected shape keeps its handles', () => {
    const { window, layer } = app;
    window.editor.addShape('rettangolo');
    const data = window.APP_STATE.shapes[0];
    window.editor.updateShape(data.id, { strokeWidth: 6 });
    window.editor.undo();
    expect(layer.hidden).toBe(false);
    expect(window.SelectionLayer.currentId()).toBe(data.id);
  });

  test('clear all leaves the layer hidden', () => {
    const { window, document, layer } = app;
    window.editor.addShape('rettangolo');
    window.editor.clearAll();
    document.querySelector('#confirm-dialog .confirm-btn-yes').click();
    expect(window.APP_STATE.shapes).toHaveLength(0);
    expect(layer.hidden).toBe(true);
  });

  test('a tap on the bare canvas hides the layer', () => {
    const { window, canvas, layer } = app;
    window.editor.addShape('rettangolo');
    canvas.click();
    expect(layer.hidden).toBe(true);
    expect(window.APP_STATE.selectedShapeId).toBeNull();
  });

  test('the delete button removes the shape with one undo step', () => {
    const { window, layer, canvas } = app;
    window.editor.addShape('rettangolo');
    const steps = window.APP_STATE.undoStack.length;
    layer.querySelector('.layer-delete-btn').click();
    expect(window.APP_STATE.shapes).toHaveLength(0);
    expect(canvas.querySelector('.shape-el')).toBeNull();
    expect(layer.hidden).toBe(true);
    expect(window.APP_STATE.undoStack.length).toBe(steps + 1);
  });

  test('with the bucket active a press on the shape does not select it', () => {
    const { window, canvas, layer } = app;
    window.editor.addShape('rettangolo');
    canvas.click();
    window.tools.color.active = true;
    window.tools.color.activeTab = 'bucket';
    firePointer(canvas.querySelector('.shape-hit'), 'pointerdown', { clientX: 350, clientY: 233 });
    expect(window.APP_STATE.selectedShapeId).toBeNull();
    expect(layer.hidden).toBe(true);
  });

  test('moving the shape body moves the handles', () => {
    const { window, canvas, layer } = app;
    window.editor.addShape('rettangolo');
    const before = centreOf(handle(layer, 'e'));
    const hit = canvas.querySelector('.shape-hit');
    dragHandle(hit, { x: 350, y: 233 }, { x: 420, y: 233 });
    expect(centreOf(handle(layer, 'e')).x).toBeCloseTo(before.x + 70, 5);
  });

  describe('selecting another element moves the layer off the shape', () => {
    function expectShapeDeselected(window, canvas, layer, kind) {
      expect(window.APP_STATE.selectedShapeId).toBeNull();
      expect(canvas.querySelector('.shape-el.selected')).toBeNull();
      expect(window.SelectionLayer.current().kind).toBe(kind);
      expect(layer.querySelector('.layer-handle-n')).toBeNull();
    }

    test('selecting a photo', () => {
      const { window, canvas, layer } = app;
      window.editor.addShape('rettangolo');
      expect(layer.hidden).toBe(false);
      window.editor.addPhoto('data:image/png;base64,AAAA', 1);
      expectShapeDeselected(window, canvas, layer, 'photos');
    });

    test('selecting a badge', () => {
      const { window, canvas, layer } = app;
      window.editor.addShape('rettangolo');
      window.editor.addAgeBadge(5);
      expectShapeDeselected(window, canvas, layer, 'badges');
    });

    test('selecting a text element', () => {
      const { window, canvas, layer } = app;
      window.editor.addShape('rettangolo');
      window.editor.addTextElement(50, 50);
      expectShapeDeselected(window, canvas, layer, 'textElements');
    });
  });

  test('a small shape leaves its centre free', () => {
    const { window, layer } = app;
    window.editor.addShape('cerchio');
    const data = window.APP_STATE.shapes[0];
    window.editor.updateShape(data.id, { xPct: 50, yPct: 50, widthPct: 5, heightPct: 5 }, { snapshot: false });
    const handles = [...layer.querySelectorAll('.layer-handle')];
    expect(handles).toHaveLength(8);
    const centre = { x: 350, y: sheetRect.height / 2 };
    handles.forEach((handleEl) => {
      expect(handleEl.hidden).toBe(false);
      const position = centreOf(handleEl);
      const farthest = Math.max(Math.abs(position.x - centre.x), Math.abs(position.y - centre.y));
      expect(farthest).toBeGreaterThanOrEqual(44 - 1e-6);
    });
  });

  describe('handles pushed onto each other on a phone', () => {
    const phoneSheetRect = { left: 85, top: 83, right: 305, bottom: 743, width: 220, height: 660 };

    function usePhoneLayout({ canvas, document }, sheet) {
      canvas.getBoundingClientRect = () => sheet;
      document.getElementById('canvas-wrapper').getBoundingClientRect = () => (
        { left: 6, top: 52, right: 384, bottom: 774, width: 378, height: 722 }
      );
      document.querySelector('#canvas-wrapper .zoom-controls').getBoundingClientRect = () => (
        { left: 128, top: 54, right: 372, bottom: 98, width: 244, height: 44 }
      );
    }

    function visibleHandleNames(layer) {
      return [...layer.querySelectorAll('.layer-handle')]
        .filter((handleEl) => !handleEl.hidden)
        .map((handleEl) => handleEl.className.replace('layer-handle layer-handle-', ''))
        .sort();
    }

    function expectClearTouchAreas(layer) {
      const centres = [...layer.querySelectorAll('.layer-handle')].filter((handleEl) => !handleEl.hidden).map(centreOf);
      centres.forEach((centre, index) => {
        centres.slice(index + 1).forEach((other) => {
          expect(Math.max(Math.abs(centre.x - other.x), Math.abs(centre.y - other.y))).toBeGreaterThanOrEqual(30 - 1e-6);
        });
      });
    }

    test.each([
      ['top edge', { xPct: 50, yPct: 0 }, ['s', 'se', 'sw']],
      ['bottom edge', { xPct: 50, yPct: 100 }, ['e', 'n', 'ne', 'nw', 'w']],
      ['middle', { xPct: 50, yPct: 50 }, ['e', 'n', 'ne', 'nw', 's', 'se', 'sw', 'w']],
    ])('a small shape at the %s shows only handles with a free touch area', (_position, position, expectedNames) => {
      const { window, layer } = app;
      usePhoneLayout(app, phoneSheetRect);
      window.editor.addShape('quadrato');
      window.editor.updateShape(window.APP_STATE.shapes[0].id, { ...position, widthPct: 20, heightPct: 20 }, { snapshot: false });
      expect(visibleHandleNames(layer)).toEqual(expectedNames);
      expectClearTouchAreas(layer);
    });

    test('a kit piece at the top edge keeps the bottom handles, also when zoomed in', () => {
      const { window, layer } = app;
      usePhoneLayout(app, phoneSheetRect);
      const data = window.editor.addKitPiece('animals', 'ground');
      Object.assign(data, { xPct: 50, yPct: 0, widthPct: 30 });
      window.SelectionLayer.refresh();
      expect(visibleHandleNames(layer)).toEqual(['se', 'sw']);
      usePhoneLayout(app, { left: -25, top: 37, right: 415, bottom: 1357, width: 440, height: 1320 });
      window.SelectionLayer.refresh();
      expect(visibleHandleNames(layer)).toEqual(['se', 'sw']);
      expectClearTouchAreas(layer);
    });

    test.each([
      [3, ['se', 'sw']],
      [4, ['ne', 'nw', 'se', 'sw']],
    ])('a pushed handle shows again once it is 30 px from the next one (centre at %s%% of the sheet)', (yPct, expectedNames) => {
      const { window, layer } = app;
      usePhoneLayout(app, phoneSheetRect);
      const data = window.editor.addKitPiece('animals', 'ground');
      Object.assign(data, { xPct: 50, yPct, widthPct: 30 });
      window.SelectionLayer.refresh();
      expect(visibleHandleNames(layer)).toEqual(expectedNames);
    });

    test('a handle dragged onto another one stays visible until it is released', () => {
      const { window, layer } = app;
      usePhoneLayout(app, phoneSheetRect);
      window.editor.addShape('quadrato');
      const data = window.APP_STATE.shapes[0];
      window.editor.updateShape(data.id, { xPct: 50, yPct: 11, widthPct: 20, heightPct: 20 }, { snapshot: false });
      const northWest = handle(layer, 'nw');
      expect(northWest.hidden).toBe(false);
      firePointer(northWest, 'pointerdown', { clientX: 151, clientY: 120 });
      firePointer(northWest, 'pointermove', { clientX: 111, clientY: 80 });
      expect(data.widthPct).toBeGreaterThan(25);
      expect(northWest.hidden).toBe(false);
      firePointer(northWest, 'pointerup');
      expect(northWest.hidden).toBe(true);
      expect(handle(layer, 'w').hidden).toBe(false);
    });

    test('hidden handles come back when the element leaves the edge', () => {
      const { window, layer } = app;
      usePhoneLayout(app, phoneSheetRect);
      window.editor.addShape('quadrato');
      const { id } = window.APP_STATE.shapes[0];
      window.editor.updateShape(id, { xPct: 50, yPct: 0, widthPct: 20, heightPct: 20 }, { snapshot: false });
      expect(handle(layer, 'nw').hidden).toBe(true);
      window.editor.updateShape(id, { yPct: 50 }, { snapshot: false });
      expect(visibleHandleNames(layer)).toHaveLength(8);
    });
  });
});
