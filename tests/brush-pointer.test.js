const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };

function openBrushEditor() {
  const app = loadApp();
  const { window } = app;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  const brushCanvas = window.document.getElementById('brush-canvas');
  brushCanvas.getBoundingClientRect = () => canvasRect;
  const context = {
    canvas: brushCanvas,
    clearRect: jest.fn(),
    beginPath: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    stroke: jest.fn(),
    arc: jest.fn(),
    fill: jest.fn(),
  };
  brushCanvas.getContext = () => context;
  window.document.getElementById('card-canvas').getBoundingClientRect = () => canvasRect;
  window.tools.color._setActive(true, 'brush');
  return { ...app, brushCanvas, context };
}

describe('brush pointer gestures', () => {
  let app;

  beforeEach(() => {
    app = openBrushEditor();
  });

  afterEach(() => {
    app.window.PointerDrag.cancelActive();
  });

  test('touch stroke is recorded', () => {
    const { window, brushCanvas } = app;
    const down = firePointer(brushCanvas, 'pointerdown', { clientX: 70, clientY: 47, pointerType: 'touch' });
    expect(down.defaultPrevented).toBe(true);
    firePointer(brushCanvas, 'pointermove', { clientX: 140, clientY: 93 });
    firePointer(brushCanvas, 'pointermove', { clientX: 350, clientY: 233 });
    firePointer(brushCanvas, 'pointermove', { clientX: 630, clientY: 420 });
    firePointer(brushCanvas, 'pointerup');
    const strokes = window.APP_STATE.brushStrokes;
    expect(strokes).toHaveLength(1);
    expect(strokes[0].points.length).toBeGreaterThanOrEqual(3);
    expect(app.context.stroke).toHaveBeenCalledTimes(3);
    expect(strokes[0].points[0].x).toBeCloseTo(0.1, 2);
    expect(strokes[0].points[0].y).toBeCloseTo(0.1, 2);
    strokes[0].points.forEach((point) => {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(1);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(1);
    });
  });

  test('mouse stroke is recorded with color and size', () => {
    const { window, brushCanvas } = app;
    window.APP_STATE.currentColor = '#123456';
    window.APP_STATE.currentBrushSize = 7;
    firePointer(brushCanvas, 'pointerdown', { clientX: 100, clientY: 100, pointerType: 'mouse' });
    firePointer(window, 'pointermove', { clientX: 200, clientY: 150, pointerType: 'mouse' });
    firePointer(window, 'pointerup', { pointerType: 'mouse' });
    const stroke = window.APP_STATE.brushStrokes[0];
    expect(stroke.color).toBe('#123456');
    expect(stroke.size).toBe(7);
    expect(stroke.points).toHaveLength(2);
    expect(stroke.points[1].x).toBeCloseTo(200 / 700, 5);
    expect(stroke.points[1].y).toBeCloseTo(150 / 466.67, 5);
  });

  test('cancelled stroke is discarded', () => {
    const { window, brushCanvas } = app;
    const strokesBefore = (window.APP_STATE.brushStrokes || []).length;
    const undoBefore = window.APP_STATE.undoStack.length;
    firePointer(brushCanvas, 'pointerdown', { clientX: 70, clientY: 46 });
    firePointer(brushCanvas, 'pointermove', { clientX: 140, clientY: 93 });
    window.PointerDrag.cancelActive();
    expect((window.APP_STATE.brushStrokes || []).length).toBe(strokesBefore);
    expect(window.APP_STATE.undoStack).toHaveLength(undoBefore);
    expect(window.tools.color._currentStroke).toBeNull();
    expect(window.tools.color._drawing).toBe(false);
    firePointer(window, 'pointermove', { clientX: 300, clientY: 200 });
    expect((window.APP_STATE.brushStrokes || []).length).toBe(strokesBefore);
  });

  test('pressing without the brush tab does not draw', () => {
    const { window, brushCanvas } = app;
    window.tools.color._showTab('bucket');
    const down = firePointer(brushCanvas, 'pointerdown', { clientX: 70, clientY: 46 });
    expect(down.defaultPrevented).toBe(false);
    expect(window.PointerDrag.isActive()).toBe(false);
    expect(window.APP_STATE.brushStrokes || []).toHaveLength(0);
  });

  test('a single tap records a one point stroke', () => {
    const { window, brushCanvas } = app;
    firePointer(brushCanvas, 'pointerdown', { clientX: 70, clientY: 46 });
    firePointer(brushCanvas, 'pointerup');
    expect(window.APP_STATE.brushStrokes).toHaveLength(1);
    expect(window.APP_STATE.brushStrokes[0].points).toHaveLength(1);
    expect(app.context.arc).toHaveBeenCalledTimes(1);
  });
});
