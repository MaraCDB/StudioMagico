const LayerOrder = require('../js/layer-order');

function buildMixedState() {
  return {
    photos: [
      { id: 'photo-plain' },
      { id: 'photo-recipe', fromRecipe: true },
    ],
    kitPieces: [
      { id: 'kit-z1', z: 1 },
      { id: 'kit-z0', z: 0 },
    ],
    shapes: [{ id: 'shape-1' }],
    tapes: [{ id: 'tape-1' }],
    stickers: [
      { id: 'sticker-no-z' },
      { id: 'sticker-42', z: 42 },
    ],
    textElements: [{ id: 'text-1' }],
    badges: [{ id: 'badge-41', z: 41 }],
    letterings: [{ id: 'lettering-43', z: 43 }],
  };
}

const expectedLegacyIds = [
  'photo-recipe',
  'kit-z0',
  'kit-z1',
  'shape-1',
  'photo-plain',
  'brush',
  'tape-1',
  'sticker-no-z',
  'text-1',
  'badge-41',
  'sticker-42',
  'lettering-43',
];

function idsOf(entries) {
  return entries.map((entry) => entry.id);
}

describe('LayerOrder.legacyOrder', () => {
  test('reproduces the historical painting order bottom to top', () => {
    const entries = LayerOrder.legacyOrder(buildMixedState());
    expect(idsOf(entries)).toEqual(expectedLegacyIds);
    expect(entries.find((entry) => entry.id === 'brush')).toEqual({ kind: 'brush', id: 'brush' });
    expect(entries.find((entry) => entry.id === 'badge-41').kind).toBe('badges');
  });

  test('missing arrays count as empty', () => {
    expect(LayerOrder.legacyOrder({})).toEqual([{ kind: 'brush', id: 'brush' }]);
  });
});

describe('LayerOrder.normalize', () => {
  test('migrates a legacy state to z 1..N and is idempotent', () => {
    const state = buildMixedState();
    LayerOrder.normalize(state);
    expect(state.layerOrderVersion).toBe(1);
    expect(state.brushLayerZ).toBe(6);
    expect(idsOf(LayerOrder.currentOrder(state))).toEqual(expectedLegacyIds);
    expect(state.shapes[0].z).toBe(4);
    expect(state.photos[1].z).toBe(1);
    expect(state.letterings[0].z).toBe(12);

    const snapshot = JSON.stringify(state);
    LayerOrder.normalize(state);
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  test('a new element without z lands on top once the version is 1', () => {
    const state = buildMixedState();
    LayerOrder.normalize(state);
    state.shapes.push({ id: 'shape-new' });
    LayerOrder.normalize(state);
    expect(state.shapes[1].z).toBe(13);
    expect(LayerOrder.currentOrder(state).pop().id).toBe('shape-new');
  });

  test('closes gaps in z left by deleted elements', () => {
    const state = {
      layerOrderVersion: 1,
      brushLayerZ: 5,
      shapes: [{ id: 'a', z: 2 }, { id: 'b', z: 9 }],
    };
    LayerOrder.normalize(state);
    expect(state.shapes.map((shape) => shape.z)).toEqual([1, 3]);
    expect(state.brushLayerZ).toBe(2);
  });
});

describe('LayerOrder.resetBrushLayer', () => {
  test('keeps a saved order and puts the brush just above the last kit piece, shape or photo', () => {
    const state = {
      layerOrderVersion: 1,
      brushLayerZ: 9,
      photos: [{ id: 'photo', z: 3 }],
      stickers: [{ id: 'sticker', z: 2 }],
      kitPieces: [{ id: 'kit', z: 1 }],
      badges: [{ id: 'badge', z: 7 }],
    };
    LayerOrder.resetBrushLayer(state);
    expect(state.layerOrderVersion).toBe(1);
    expect(idsOf(LayerOrder.currentOrder(state))).toEqual(['kit', 'sticker', 'photo', 'brush', 'badge']);
    expect(state.brushLayerZ).toBe(4);
  });

  test('puts the brush at the bottom when no kit piece, shape or photo is left', () => {
    const state = { layerOrderVersion: 1, brushLayerZ: 5, stickers: [{ id: 'sticker', z: 2 }] };
    LayerOrder.resetBrushLayer(state);
    expect(idsOf(LayerOrder.currentOrder(state))).toEqual(['brush', 'sticker']);
  });

  test('migrates a legacy state to today\'s order', () => {
    const state = buildMixedState();
    LayerOrder.resetBrushLayer(state);
    expect(state.layerOrderVersion).toBe(1);
    expect(idsOf(LayerOrder.currentOrder(state))).toEqual(expectedLegacyIds);
  });
});

describe('LayerOrder.currentOrder', () => {
  test('breaks ties by kind rank then array index', () => {
    const state = {
      layerOrderVersion: 1,
      brushLayerZ: 1,
      shapes: [{ id: 's', z: 1 }],
      kitPieces: [{ id: 'k2', z: 1 }, { id: 'k1', z: 1 }],
    };
    expect(idsOf(LayerOrder.currentOrder(state))).toEqual(['k2', 'k1', 's', 'brush']);
  });
});

describe('LayerOrder.nextZ', () => {
  test('is 1 on an empty sheet', () => {
    expect(LayerOrder.nextZ({})).toBe(1);
  });

  test('is one above the highest z, brush included', () => {
    const state = buildMixedState();
    LayerOrder.normalize(state);
    expect(LayerOrder.nextZ(state)).toBe(13);
    state.brushLayerZ = 20;
    expect(LayerOrder.nextZ(state)).toBe(21);
  });
});

describe('LayerOrder.boxesOverlap', () => {
  const square = (cx, cy, rotation) => ({ cx, cy, width: 100, height: 100, rotation: rotation || 0 });

  test('axis-aligned boxes 50 px apart overlap', () => {
    expect(LayerOrder.boxesOverlap(square(0, 0), square(50, 0))).toBe(true);
  });

  test('boxes touching along an edge do not overlap', () => {
    expect(LayerOrder.boxesOverlap(square(0, 0), square(100, 0))).toBe(false);
  });

  test('a rotated box does not count its empty corners', () => {
    expect(LayerOrder.boxesOverlap(square(0, 0, 45), square(90, 90))).toBe(false);
    expect(LayerOrder.boxesOverlap(square(0, 0, 45), square(80, 80))).toBe(true);
  });

  test('is symmetric and handles different sizes', () => {
    const wide = { cx: 0, cy: 0, width: 300, height: 20, rotation: 90 };
    const tall = { cx: 0, cy: 140, width: 20, height: 20, rotation: 0 };
    expect(LayerOrder.boxesOverlap(wide, tall)).toBe(true);
    expect(LayerOrder.boxesOverlap(tall, wide)).toBe(true);
  });
});

describe('LayerOrder.step', () => {
  const entryA = { kind: 'shapes', id: 'A' };
  const entryB = { kind: 'photos', id: 'B' };
  const entryC = { kind: 'badges', id: 'C' };
  const entries = [entryA, entryB, entryC];
  const pairKey = (first, second) => [first.id, second.id].sort().join('');
  const overlapsOnly = (...allowedPairs) => (first, second) =>
    allowedPairs.includes(pairKey(first, second));

  test('moves just past the nearest overlapping entry going up', () => {
    const result = LayerOrder.step(entries, entryA, 'up', overlapsOnly('AC'));
    expect(idsOf(result)).toEqual(['B', 'C', 'A']);
    expect(idsOf(entries)).toEqual(['A', 'B', 'C']);
  });

  test('skips non-overlapping entries and returns null when none overlaps', () => {
    expect(LayerOrder.step(entries, entryA, 'up', overlapsOnly())).toBeNull();
    expect(LayerOrder.step(entries, entryC, 'up', overlapsOnly('AC'))).toBeNull();
  });

  test('moves just under the nearest overlapping entry going down', () => {
    const result = LayerOrder.step(entries, entryC, 'down', overlapsOnly('AC'));
    expect(idsOf(result)).toEqual(['C', 'A', 'B']);
  });

  test('stops past the nearest overlap, not the farthest', () => {
    const result = LayerOrder.step(entries, entryA, 'up', overlapsOnly('AB', 'AC'));
    expect(idsOf(result)).toEqual(['B', 'A', 'C']);
  });

  test('returns null for an unknown key', () => {
    expect(LayerOrder.step(entries, { kind: 'shapes', id: 'X' }, 'up', () => true)).toBeNull();
  });
});
