const { computeFitScale, centerView } = require('../js/zoom-math');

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
});
