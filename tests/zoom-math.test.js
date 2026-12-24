const {
  computeFitScale,
  centerView,
  clampScale,
  zoomAt,
  clampPan,
  pinchView,
  stepScale,
  zoomPercentLabel,
} = require('../js/zoom-math');

describe('zoom math', () => {
  test('fit on phone', () => {
    const scale = computeFitScale({ width: 390, height: 600 }, { width: 700, height: 466.67 });
    expect(scale).toBeCloseTo(0.5114, 3);
  });

  test('fit capped at 1 on desktop', () => {
    expect(computeFitScale({ width: 1000, height: 800 }, { width: 700, height: 466.67 })).toBe(1);
  });

  test('fit never goes below the minimum scale', () => {
    expect(computeFitScale({ width: 20, height: 20 }, { width: 700, height: 466.67 })).toBe(0.05);
  });

  test('centerView', () => {
    expect(centerView({ width: 400, height: 400 }, { width: 200, height: 100 }, 1)).toEqual({
      scale: 1,
      x: 100,
      y: 150,
    });
  });

  test('clampScale stays between fit and max', () => {
    expect(clampScale(0.2, 0.5)).toBe(0.5);
    expect(clampScale(2, 0.5)).toBe(2);
    expect(clampScale(9, 0.5)).toBe(4);
    expect(clampScale(9, 0.5, 6)).toBe(6);
  });

  test('zoomAt keeps the focal point still', () => {
    expect(zoomAt({ scale: 1, x: 0, y: 0 }, 2, { x: 100, y: 100 })).toEqual({ scale: 2, x: -100, y: -100 });
  });

  test('clampPan centers a small sheet and bounds a large one', () => {
    const stage = { width: 400, height: 400 };
    const sheet = { width: 200, height: 200 };
    const centered = clampPan({ scale: 1, x: 500, y: 0 }, stage, sheet);
    expect(centered.x).toBe(100);
    expect(centered.y).toBe(100);
    expect(clampPan({ scale: 4, x: 50, y: 0 }, stage, sheet).x).toBe(0);
    expect(clampPan({ scale: 4, x: -1000, y: 0 }, stage, sheet).x).toBe(-400);
  });

  test('clampPan lets a tall sheet go down by the top allowance and changes no other limit', () => {
    const stage = { width: 400, height: 400 };
    const sheet = { width: 200, height: 200 };
    expect(clampPan({ scale: 4, x: 50, y: 500 }, stage, sheet, 54)).toEqual({ scale: 4, x: 0, y: 54 });
    expect(clampPan({ scale: 4, x: -1000, y: -1000 }, stage, sheet, 54)).toEqual({ scale: 4, x: -400, y: -400 });
    expect(clampPan({ scale: 4, x: 0, y: 30 }, stage, sheet, 54).y).toBe(30);
    expect(clampPan({ scale: 4, x: 0, y: 500 }, stage, sheet).y).toBe(0);
  });

  test('clampPan keeps a small sheet centred with a top allowance', () => {
    const stage = { width: 400, height: 400 };
    const sheet = { width: 200, height: 200 };
    expect(clampPan({ scale: 1, x: 0, y: 500 }, stage, sheet, 54)).toEqual({ scale: 1, x: 100, y: 100 });
    expect(clampPan({ scale: 2, x: 0, y: 500 }, stage, sheet, 54)).toEqual({ scale: 2, x: 0, y: 0 });
  });

  test('pinchView scales around the start midpoint and follows the midpoint', () => {
    const startView = { scale: 1, x: 0, y: 0 };
    const limits = { minScale: 0.5, maxScale: 4 };
    const startPoints = [{ x: 0, y: 0 }, { x: 100, y: 0 }];
    const spread = pinchView(startView, startPoints, [{ x: 0, y: 0 }, { x: 200, y: 0 }], limits);
    expect(spread).toEqual({ scale: 2, x: 0, y: 0 });
    const shifted = pinchView(startView, startPoints, [{ x: 10, y: 10 }, { x: 110, y: 10 }], limits);
    expect(shifted).toEqual({ scale: 1, x: 10, y: 10 });
  });

  test('pinchView clamps the scale', () => {
    const view = pinchView(
      { scale: 1, x: 0, y: 0 },
      [{ x: 0, y: 0 }, { x: 100, y: 0 }],
      [{ x: 0, y: 0 }, { x: 1000, y: 0 }],
      { minScale: 0.5, maxScale: 4 }
    );
    expect(view.scale).toBe(4);
  });

  test('stepScale multiplies by 1.25 within limits', () => {
    expect(stepScale(1, 1, 0.5)).toBe(1.25);
    expect(stepScale(0.5, -1, 0.5)).toBe(0.5);
    expect(stepScale(4, 1, 0.5)).toBe(4);
    expect(stepScale(1.25, -1, 0.5)).toBeCloseTo(1, 10);
  });

  test('zoomPercentLabel is relative to fit', () => {
    expect(zoomPercentLabel(0.5114, 0.5114)).toBe('100%');
    expect(zoomPercentLabel(1.0228, 0.5114)).toBe('200%');
  });
});
