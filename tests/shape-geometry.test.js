const {
  SHAPE_DEFAULTS,
  normalizeShape,
  normalizeFill,
  toPixels,
  resizeFromHandle,
  handlePoints,
  controlBox,
  pinPoint,
  separatePoint,
  roundedRectPath,
} = require('../js/shape-geometry');

const catalog = {
  quadrato: { box: [10, 10, 80, 80] },
  rettangolo: { box: [5, 30, 90, 40] },
  cuore: { box: [5, 15, 90, 70] },
};
const isSafe = value => value === 'none' || /^#[0-9a-f]{6}$/i.test(value);
const sheet = { width: 700, height: 466.67 };

function toRadians(degrees) {
  return degrees * Math.PI / 180;
}

function sideMidpoint(shape, side, sheetSize) {
  const { cx, cy, width, height } = toPixels(shape, sheetSize);
  const local = { w: [-width / 2, 0], e: [width / 2, 0], n: [0, -height / 2], s: [0, height / 2] }[side];
  const radians = toRadians(shape.rotation || 0);
  return {
    x: cx + local[0] * Math.cos(radians) - local[1] * Math.sin(radians),
    y: cy + local[0] * Math.sin(radians) + local[1] * Math.cos(radians),
  };
}

function distance(first, second) {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

describe('SHAPE_DEFAULTS', () => {
  test('exposes the documented defaults', () => {
    expect(SHAPE_DEFAULTS).toEqual({ stroke: '#2A2438', strokeWidth: 2, cornerRadius: 0, minSize: 3, maxSize: 300 });
  });
});

describe('normalizeFill', () => {
  test('keeps safe colours and none', () => {
    expect(normalizeFill('#FF0000', isSafe)).toBe('#FF0000');
    expect(normalizeFill('none', isSafe)).toBe('none');
  });

  test('falls back to white for unsafe or missing values', () => {
    expect(normalizeFill('url(x)', isSafe)).toBe('#FFFFFF');
    expect(normalizeFill(undefined, isSafe)).toBe('#FFFFFF');
    expect(normalizeFill(5, isSafe)).toBe('#FFFFFF');
  });
});

describe('normalizeShape', () => {
  const legacy = { id: 'a', shape: 'rettangolo', xPct: 50, yPct: 50, widthPct: 20, rotation: 0 };

  test('legacy rectangle keeps its painted strip', () => {
    const out = normalizeShape(legacy, catalog, isSafe);
    expect(out).toMatchObject({
      widthPct: 18, heightPct: 8, xPct: 50, yPct: 50, stroke: '#2A2438', strokeWidth: 2, cornerRadius: 0,
    });
  });

  test('legacy square shrinks to its painted 80%', () => {
    const out = normalizeShape({ id: 'b', shape: 'quadrato', xPct: 30, yPct: 40, widthPct: 25, rotation: 0 }, catalog, isSafe);
    expect(out).toMatchObject({ widthPct: 20, heightPct: 20, xPct: 30, yPct: 40 });
  });

  test('legacy centre offset follows the painted box and the sheet aspect', () => {
    const out = normalizeShape(
      { id: 'c', shape: 'cuore', xPct: 50, yPct: 50, widthPct: 40, rotation: 0 },
      catalog,
      isSafe,
      { sheetAspect: 2 },
    );
    expect(out.xPct).toBeCloseTo(50);
    expect(out.yPct).toBeCloseTo(50 + 40 * (15 + 35 - 50) / 100 / 2);
    const offset = normalizeShape(
      { id: 'd', shape: 'rettangolo', xPct: 50, yPct: 50, widthPct: 40, rotation: 0 },
      { rettangolo: { box: [0, 0, 100, 50] } },
      isSafe,
      { sheetAspect: 2 },
    );
    expect(offset.xPct).toBeCloseTo(50);
    expect(offset.yPct).toBeCloseTo(50 + 40 * (25 - 50) / 100 / 2);
  });

  describe('legacy centre offset with rotation', () => {
    const topHalfCatalog = { striscia: { box: [0, 0, 100, 50] } };
    const legacyStrip = rotation => ({ id: 'r', shape: 'striscia', xPct: 50, yPct: 50, widthPct: 40, rotation });

    test('rotation 0 moves the centre up', () => {
      const out = normalizeShape(legacyStrip(0), topHalfCatalog, isSafe);
      expect(out.xPct).toBeCloseTo(50);
      expect(out.yPct).toBeCloseTo(40);
    });

    test('rotation 180 moves the centre down', () => {
      const out = normalizeShape(legacyStrip(180), topHalfCatalog, isSafe);
      expect(out.xPct).toBeCloseTo(50);
      expect(out.yPct).toBeCloseTo(60);
    });

    test('rotation 90 clockwise swings the painted half to the right', () => {
      const out = normalizeShape(legacyStrip(90), topHalfCatalog, isSafe);
      expect(out.xPct).toBeCloseTo(60);
      expect(out.yPct).toBeCloseTo(50);
    });

    test('rotation 270 swings the painted half to the left', () => {
      const out = normalizeShape(legacyStrip(270), topHalfCatalog, isSafe);
      expect(out.xPct).toBeCloseTo(40);
      expect(out.yPct).toBeCloseTo(50);
    });

    test('the vertical share of the offset is divided by the sheet aspect', () => {
      const out = normalizeShape(legacyStrip(180), topHalfCatalog, isSafe, { sheetAspect: 2 });
      expect(out.yPct).toBeCloseTo(55);
    });
  });

  test('a catalog entry without a box falls back to the full square', () => {
    const out = normalizeShape(
      { id: 'n', shape: 'senzabox', xPct: 30, yPct: 40, widthPct: 20, rotation: 0 },
      { senzabox: {} },
      isSafe,
    );
    expect(out).toMatchObject({ xPct: 30, yPct: 40, widthPct: 20, heightPct: 20 });
  });

  test('is idempotent', () => {
    const once = normalizeShape(legacy, catalog, isSafe);
    expect(normalizeShape(once, catalog, isSafe)).toEqual(once);
  });

  test('returns a new object and leaves the input untouched', () => {
    const input = { ...legacy };
    const out = normalizeShape(input, catalog, isSafe);
    expect(out).not.toBe(input);
    expect(input).toEqual(legacy);
  });

  test('keeps valid new-format values', () => {
    const out = normalizeShape({
      id: 'e', shape: 'quadrato', xPct: 40, yPct: 60, widthPct: 30, heightPct: 12, rotation: 45,
      stroke: '#112233', strokeWidth: 5, cornerRadius: 25,
    }, catalog, isSafe);
    expect(out).toEqual({
      id: 'e', shape: 'quadrato', xPct: 40, yPct: 60, widthPct: 30, heightPct: 12, rotation: 45,
      stroke: '#112233', strokeWidth: 5, cornerRadius: 25,
    });
  });

  test('keeps stroke none', () => {
    const out = normalizeShape({ id: 'f', shape: 'cuore', heightPct: 10, widthPct: 10, stroke: 'none' }, catalog, isSafe);
    expect(out.stroke).toBe('none');
  });

  test('hostile values fall back to defaults', () => {
    const out = normalizeShape({
      id: 'c', shape: 'cuore', xPct: 'x', yPct: 500, widthPct: -4, heightPct: 1e9, rotation: NaN,
      stroke: '"/><script>', strokeWidth: 'NaN', cornerRadius: 99,
    }, catalog, isSafe);
    expect(out).toMatchObject({
      xPct: 50, yPct: 100, widthPct: 3, heightPct: 300, rotation: 0,
      stroke: '#2A2438', strokeWidth: 2, cornerRadius: 0,
    });
  });

  test('clamps stroke width and corner radius ranges', () => {
    const base = { id: 'g', shape: 'rettangolo', widthPct: 10, heightPct: 10 };
    expect(normalizeShape({ ...base, strokeWidth: 99, cornerRadius: 99 }, catalog, isSafe))
      .toMatchObject({ strokeWidth: 12, cornerRadius: 50 });
    expect(normalizeShape({ ...base, strokeWidth: -3, cornerRadius: -3 }, catalog, isSafe))
      .toMatchObject({ strokeWidth: 1, cornerRadius: 0 });
  });

  test('corner radius only applies to square and rectangle', () => {
    const out = normalizeShape({ id: 'h', shape: 'cuore', widthPct: 10, heightPct: 10, cornerRadius: 30 }, catalog, isSafe);
    expect(out.cornerRadius).toBe(0);
  });

  test('unknown or inherited shape key is dropped', () => {
    expect(normalizeShape({ shape: '__proto__' }, catalog, isSafe)).toBeNull();
    expect(normalizeShape({ shape: 'toString' }, catalog, isSafe)).toBeNull();
    expect(normalizeShape({ shape: 'stella' }, catalog, isSafe)).toBeNull();
    expect(normalizeShape({ shape: 5 }, catalog, isSafe)).toBeNull();
    expect(normalizeShape(null, catalog, isSafe)).toBeNull();
  });

  test('fill and stroke are never both none', () => {
    const data = { id: 'i', shape: 'cuore', widthPct: 10, heightPct: 10, stroke: 'none' };
    expect(normalizeShape(data, catalog, isSafe, { fill: 'none' }).stroke).toBe('#2A2438');
    expect(normalizeShape(data, catalog, isSafe, { fill: '#FF0000' }).stroke).toBe('none');
  });
});

describe('toPixels', () => {
  test('maps percentages to pixels, height in width units', () => {
    expect(toPixels({ xPct: 50, yPct: 25, widthPct: 20, heightPct: 10 }, sheet)).toEqual({
      cx: 350, cy: 466.67 / 4, width: 140, height: 70,
    });
  });

  test('striscione: heightPct in width units maps to pixels', () => {
    const banner = { width: 800, height: 200 };
    expect(toPixels({ xPct: 50, yPct: 50, widthPct: 10, heightPct: 10 }, banner))
      .toMatchObject({ width: 80, height: 80, cy: 100 });
  });
});

describe('resizeFromHandle', () => {
  const start = { xPct: 50, yPct: 50, widthPct: 20, heightPct: 10, rotation: 0 };

  test('east handle keeps the west side fixed', () => {
    const out = resizeFromHandle(start, 'e', { x: 490, y: 233 }, sheet);
    expect(out.widthPct).toBeCloseTo(30);
    expect(out.heightPct).toBeCloseTo(10);
    expect(out.xPct).toBeCloseTo(55);
    expect(out.yPct).toBeCloseTo(50);
  });

  test('west and north handles keep the opposite side fixed', () => {
    const west = resizeFromHandle(start, 'w', { x: 210, y: 233 }, sheet);
    expect(west.widthPct).toBeCloseTo(30);
    expect(west.xPct + west.widthPct / 2).toBeCloseTo(60);
    const north = resizeFromHandle(start, 'n', { x: 350, y: 100 }, sheet);
    const startBottom = toPixels(start, sheet).cy + toPixels(start, sheet).height / 2;
    const northPixels = toPixels({ ...start, ...north }, sheet);
    expect(northPixels.cy + northPixels.height / 2).toBeCloseTo(startBottom);
    expect(northPixels.height).toBeCloseTo(startBottom - 100);
    expect(north.widthPct).toBeCloseTo(20);
  });

  test('corner handle scales in proportion around the opposite corner', () => {
    const startPixels = toPixels(start, sheet);
    const northWest = { x: startPixels.cx - startPixels.width / 2, y: startPixels.cy - startPixels.height / 2 };
    const out = resizeFromHandle(start, 'se', {
      x: northWest.x + 2 * startPixels.width,
      y: northWest.y + 2 * startPixels.height,
    }, sheet);
    expect(out.widthPct).toBeCloseTo(40);
    expect(out.heightPct).toBeCloseTo(20);
    const outPixels = toPixels({ ...start, ...out }, sheet);
    expect(outPixels.cx - outPixels.width / 2).toBeCloseTo(northWest.x);
    expect(outPixels.cy - outPixels.height / 2).toBeCloseTo(northWest.y);
  });

  test('corner handle keeps the aspect ratio for an off-diagonal pointer', () => {
    const out = resizeFromHandle(start, 'ne', { x: 600, y: 100 }, sheet);
    expect(out.widthPct / out.heightPct).toBeCloseTo(2);
  });

  test('side resize on a 90 degree rotated shape keeps the opposite side fixed in sheet space', () => {
    const rotated = { ...start, rotation: 90 };
    const westBefore = sideMidpoint(rotated, 'w', sheet);
    const eastBefore = sideMidpoint(rotated, 'e', sheet);
    expect(eastBefore.y).toBeGreaterThan(westBefore.y);
    const out = resizeFromHandle(rotated, 'e', { x: westBefore.x, y: westBefore.y + 210 }, sheet);
    const resized = { ...rotated, ...out };
    const westAfter = sideMidpoint(resized, 'w', sheet);
    expect(westAfter.x).toBeCloseTo(westBefore.x);
    expect(westAfter.y).toBeCloseTo(westBefore.y);
    expect(out.widthPct).toBeCloseTo(30);
    expect(out.heightPct).toBeCloseTo(10);
  });

  test('corner resize on a rotated shape keeps the opposite corner fixed in sheet space', () => {
    const rotated = { ...start, rotation: 30 };
    const out = resizeFromHandle(rotated, 'se', { x: 520, y: 330 }, sheet);
    const radians = toRadians(30);
    const cornerOf = (shape, localX, localY) => {
      const { cx, cy, width, height } = toPixels(shape, sheet);
      const x = localX * width / 2;
      const y = localY * height / 2;
      return { x: cx + x * Math.cos(radians) - y * Math.sin(radians), y: cy + x * Math.sin(radians) + y * Math.cos(radians) };
    };
    const before = cornerOf(rotated, -1, -1);
    const after = cornerOf({ ...rotated, ...out }, -1, -1);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  test('growth follows the pointer while the centre stops at the sheet edge', () => {
    const out = resizeFromHandle(
      { xPct: 95, yPct: 50, widthPct: 10, heightPct: 10, rotation: 0 },
      'e',
      { x: 2000, y: 233 },
      sheet,
    );
    expect(out.xPct).toBe(100);
    expect(out.widthPct).toBeCloseTo((2000 - 630) / 7);
  });

  test('striscione: the centre stops at the sheet height, the size reaches its maximum', () => {
    const banner = { width: 800, height: 200 };
    const out = resizeFromHandle(
      { xPct: 50, yPct: 90, widthPct: 10, heightPct: 10, rotation: 0 },
      's',
      { x: 400, y: 5000 },
      banner,
    );
    expect(out.yPct).toBe(100);
    expect(out.heightPct).toBeCloseTo(300);
  });

  describe('centre on the sheet edge', () => {
    test('an unrotated circle centred on the top-left corner grows from the nw handle', () => {
      const circle = { xPct: 0, yPct: 0, widthPct: 20, heightPct: 20, rotation: 0 };
      const out = resizeFromHandle(circle, 'nw', { x: -170, y: -170 }, sheet);
      expect(out.widthPct).toBeCloseTo(240 / 7);
      expect(out.heightPct).toBeCloseTo(240 / 7);
      expect(out.xPct).toBe(0);
      expect(out.yPct).toBe(0);
    });

    test('an unrotated circle centred on the top-left corner shrinks from the nw handle', () => {
      const circle = { xPct: 0, yPct: 0, widthPct: 20, heightPct: 20, rotation: 0 };
      const out = resizeFromHandle(circle, 'nw', { x: 0, y: 0 }, sheet);
      expect(out.widthPct).toBeCloseTo(10);
      expect(out.heightPct).toBeCloseTo(10);
    });

    test.each([
      ['grows', 40, (out) => expect(out.widthPct).toBeGreaterThan(20)],
      ['shrinks', -40, (out) => expect(out.widthPct).toBeLessThan(20)],
    ])('a 30 degree rectangle centred at xPct 0 %s from the se handle', (_label, push, check) => {
      const rectangle = { xPct: 0, yPct: 50, widthPct: 20, heightPct: 10, rotation: 30 };
      const sheetRect = { left: 0, top: 0, ...sheet };
      const southEast = handlePoints(rectangle, sheetRect).se;
      const diagonal = { x: Math.cos(toRadians(30)) - Math.sin(toRadians(30)), y: Math.sin(toRadians(30)) + Math.cos(toRadians(30)) };
      const out = resizeFromHandle(
        rectangle,
        'se',
        { x: southEast.x + diagonal.x * push, y: southEast.y + diagonal.y * push },
        sheet,
      );
      check(out);
      expect(out.widthPct / out.heightPct).toBeCloseTo(2);
      expect(out.xPct).toBeGreaterThanOrEqual(0);
    });
  });

  test('size never goes below 3 or above 300', () => {
    const shrunk = resizeFromHandle(start, 'w', { x: 900, y: 233 }, sheet);
    expect(shrunk.widthPct).toBeCloseTo(3);
    const shrunkCorner = resizeFromHandle(start, 'se', { x: 0, y: 0 }, sheet);
    expect(Math.min(shrunkCorner.widthPct, shrunkCorner.heightPct)).toBeCloseTo(3);
    const grown = resizeFromHandle(
      { xPct: 50, yPct: 50, widthPct: 20, heightPct: 20, rotation: 0 },
      'se',
      { x: 1e6, y: 1e6 },
      { width: 100000, height: 100000 },
    );
    expect(grown.widthPct).toBeLessThanOrEqual(300 + 1e-9);
    expect(grown.heightPct).toBeLessThanOrEqual(300 + 1e-9);
  });

  test('does not mutate the start shape', () => {
    const frozen = Object.freeze({ ...start });
    expect(() => resizeFromHandle(frozen, 'se', { x: 500, y: 300 }, sheet)).not.toThrow();
  });
});

describe('handlePoints', () => {
  const shape = { xPct: 50, yPct: 50, widthPct: 20, heightPct: 10, rotation: 0 };
  const rect = { left: 100, top: 50, width: 700, height: 466.67 };

  test('places the eight handles on the box of an unrotated shape', () => {
    const points = handlePoints(shape, rect);
    expect(points.nw).toEqual({ x: 100 + 280, y: 50 + 233.335 - 35 });
    expect(points.se.x).toBeCloseTo(100 + 420);
    expect(points.se.y).toBeCloseTo(50 + 233.335 + 35);
    expect(points.n).toEqual({ x: 450, y: points.nw.y });
    expect(points.e.x).toBeCloseTo(points.se.x);
    expect(points.e.y).toBeCloseTo(283.335);
    expect(points.s.y).toBeCloseTo(points.se.y);
    expect(points.w.x).toBeCloseTo(points.nw.x);
  });

  test('rotate handle sits 44 px above the north handle, remove 44 px off the north-east corner', () => {
    const points = handlePoints(shape, rect);
    expect(points.rotate.x).toBeCloseTo(points.n.x);
    expect(points.rotate.y).toBeCloseTo(points.n.y - 44);
    expect(distance(points.remove, points.ne)).toBeCloseTo(44);
    expect(points.remove.x).toBeGreaterThan(points.ne.x);
    expect(points.remove.y).toBeLessThan(points.ne.y);
  });

  test('outline is the four corners in order', () => {
    const points = handlePoints(shape, rect);
    expect(points.outline).toEqual([points.nw, points.ne, points.se, points.sw]);
  });

  test('rotation turns the points clockwise around the centre', () => {
    const points = handlePoints({ ...shape, rotation: 90 }, rect);
    const centre = { x: 450, y: 50 + 466.67 / 2 };
    expect(points.n.x).toBeCloseTo(centre.x + 35);
    expect(points.n.y).toBeCloseTo(centre.y);
    expect(points.rotate.x).toBeCloseTo(centre.x + 35 + 44);
    expect(points.rotate.y).toBeCloseTo(centre.y);
    expect(points.e.x).toBeCloseTo(centre.x);
    expect(points.e.y).toBeCloseTo(centre.y + 70);
  });

  test('follow zoom: doubling the sheet rect doubles handle distances', () => {
    const normal = handlePoints(shape, rect);
    const zoomed = handlePoints(shape, { ...rect, width: rect.width * 2, height: rect.height * 2 });
    expect(distance(zoomed.nw, zoomed.se)).toBeCloseTo(2 * distance(normal.nw, normal.se));
  });
});

describe('controlBox', () => {
  const rect = { left: 0, top: 0, width: 1000, height: 700 };
  const box = (widthPct, heightPct, rotation = 0) => ({ xPct: 50, yPct: 50, widthPct, heightPct, rotation });

  test.each([
    ['an 88px box with corner handles', box(8.8, 8.8), false],
    ['a wide thin box with corner handles', box(30, 4), false],
    ['an 88px box with side handles', box(8.8, 8.8), true],
  ])('returns the same object for %s', (name, source, hasSideHandles) => {
    expect(controlBox(source, rect, hasSideHandles)).toBe(source);
  });

  test.each([false, true])('returns the same object for a sheet without width (side handles: %s)', (hasSideHandles) => {
    const source = box(5, 5);
    expect(controlBox(source, { ...rect, width: 0 }, hasSideHandles)).toBe(source);
  });

  test.each([
    ['a tiny box with corner handles', box(3.5, 3.5), false, 8.8, 8.8],
    ['a thin box with corner handles', box(12, 2), false, 12, 5.6],
    ['a tiny box with side handles', box(2, 2), true, 8.8, 8.8],
    ['a rotated tiny box with side handles', box(2, 2, 45), true, 12.4451, 12.4451],
    ['a wide thin box with side handles', box(30, 4), true, 30, 8.8],
  ])('enlarges %s', (name, source, hasSideHandles, widthPct, heightPct) => {
    const result = controlBox(source, rect, hasSideHandles);
    expect(result).not.toBe(source);
    expect(result.widthPct).toBeCloseTo(widthPct, 3);
    expect(result.heightPct).toBeCloseTo(heightPct, 3);
    expect(result.xPct).toBe(50);
    expect(result.yPct).toBe(50);
    expect(result.rotation).toBe(source.rotation);
  });

  test.each([false, true])('keeps every handle 44px from the centre on the larger axis (side handles: %s)', (hasSideHandles) => {
    const sizes = [10, 35, 60, 87, 120, 200];
    const handleNames = hasSideHandles ? ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] : ['nw', 'ne', 'se', 'sw'];
    sizes.forEach((width) => {
      sizes.forEach((height) => {
        for (let rotation = 0; rotation < 360; rotation += 15) {
          const source = box(width / rect.width * 100, height / rect.width * 100, rotation);
          const points = handlePoints(controlBox(source, rect, hasSideHandles), rect);
          handleNames.forEach((name) => {
            const farthest = Math.max(Math.abs(points[name].x - 500), Math.abs(points[name].y - 350));
            expect(farthest).toBeGreaterThanOrEqual(44 - 1e-6);
          });
        }
      });
    });
  });
});

describe('pinPoint', () => {
  const area = { left: 0, top: 0, right: 400, bottom: 600 };

  test('clamps into the area with margin', () => {
    expect(pinPoint({ x: -50, y: 900 }, area, 22)).toEqual({ x: 22, y: 578 });
    expect(pinPoint({ x: 999, y: -5 }, area, 22)).toEqual({ x: 378, y: 22 });
  });

  test('leaves a point already inside untouched', () => {
    expect(pinPoint({ x: 100, y: 200 }, area, 22)).toEqual({ x: 100, y: 200 });
  });

  describe('with a blocked rectangle at the top right', () => {
    const blocked = { left: 300, top: 2, right: 390, bottom: 40 };

    test('a point under the rectangle goes just below it', () => {
      expect(pinPoint({ x: 350, y: -30 }, area, 22, blocked)).toEqual({ x: 350, y: 62 });
      expect(pinPoint({ x: 290, y: 30 }, area, 22, blocked)).toEqual({ x: 290, y: 62 });
    });

    test('a point outside the rectangle span keeps the plain top margin', () => {
      expect(pinPoint({ x: 50, y: -30 }, area, 22, blocked)).toEqual({ x: 50, y: 22 });
      expect(pinPoint({ x: 270, y: 10 }, area, 22, blocked)).toEqual({ x: 270, y: 22 });
    });
  });
});

describe('separatePoint', () => {
  const area = { left: 0, top: 0, right: 400, bottom: 600 };

  test('a point already clear of the placed points is only pinned', () => {
    expect(separatePoint({ x: 100, y: -10 }, [{ x: 300, y: 300 }], area, 22)).toEqual({ x: 100, y: 22 });
  });

  test('a point on top of a placed point steps toward the area centre by 44 px', () => {
    const placed = [{ x: 200, y: 22 }];
    expect(separatePoint({ x: 200, y: -40 }, placed, area, 22)).toEqual({ x: 200, y: 66 });
  });

  test('keeps stepping until it is 44 px from every placed point', () => {
    const placed = [{ x: 200, y: 22 }, { x: 200, y: 66 }, { x: 220, y: 110 }];
    const out = separatePoint({ x: 200, y: -40 }, placed, area, 22);
    placed.forEach((point) => {
      expect(Math.hypot(out.x - point.x, out.y - point.y)).toBeGreaterThanOrEqual(44 - 1e-6);
    });
    expect(out.x).toBe(200);
  });
});

describe('roundedRectPath', () => {
  test('radius 0 is a plain rectangle without arcs', () => {
    const path = roundedRectPath(100, 40, 0);
    expect(path).not.toMatch(/A/);
    expect(path).toBe('M0,0 H100 V40 H0 Z');
  });

  test('radius 50 is a pill whose arc radius is half the shorter side', () => {
    const path = roundedRectPath(100, 40, 50);
    expect(path.match(/A20,20 /g)).toHaveLength(4);
    expect(path.startsWith('M20,0 H80 ')).toBe(true);
  });

  test('radius is a percent of the shorter side', () => {
    const path = roundedRectPath(100, 40, 25);
    expect(path.match(/A10,10 /g)).toHaveLength(4);
  });

  test('radius is clamped to 50 percent', () => {
    expect(roundedRectPath(100, 40, 400)).toBe(roundedRectPath(100, 40, 50));
  });

  test('produces only path-safe characters', () => {
    expect(roundedRectPath(33.333333, 12.5, 17)).toMatch(/^[MHVAZ0-9., -]+$/);
  });
});
