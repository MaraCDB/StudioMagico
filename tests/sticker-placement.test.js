const { loadApp } = require('./helpers/load-app');

const sheetRect = { left: 100, top: 50, right: 500, bottom: 650, width: 400, height: 600 };

function stubLayoutSizes(window) {
  const layoutSizeOf = (element) => {
    if (element.id === 'card-canvas') return { width: 400, height: 600 };
    if (element.classList.contains('sticker-el')) return { width: 60, height: 60 };
    return { width: 0, height: 0 };
  };
  Object.defineProperties(window.HTMLElement.prototype, {
    offsetWidth: { configurable: true, get() { return layoutSizeOf(this).width; } },
    offsetHeight: { configurable: true, get() { return layoutSizeOf(this).height; } },
  });
}

function openEditor() {
  const app = loadApp();
  const { window } = app;
  window.scrollTo = () => {};
  stubLayoutSizes(window);
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  window.document.getElementById('card-canvas').getBoundingClientRect = () => sheetRect;
  return app;
}

const placedKinds = {
  emoji: { list: 'stickers', add: (editor, placement) => editor.addSticker('A', placement) },
  'kit piece': { list: 'kitPieces', add: (editor, placement) => editor.addKitPiece('birthday', 'hero', placement) },
  lettering: { list: 'letterings', add: (editor, placement) => editor.addLettering('Auguri', 'ribbon', 0, placement) },
  badge: { list: 'badges', add: (editor, placement) => editor.addAgeBadge(6, placement) },
};

const centredKinds = Object.entries(placedKinds).filter(([kindName]) => kindName !== 'emoji');

let window;
let document;

beforeEach(() => {
  ({ window, document } = openEditor());
});

describe('placing an emoji', () => {
  test.each([
    ['centred on the point', { xPct: 50, yPct: 50 }, { x: 42.5, y: 45 }],
    ['clamped at the edges, top left', { xPct: 0, yPct: 0 }, { x: 0, y: 0 }],
    ['clamped at the edges, bottom right', { xPct: 100, yPct: 100 }, { x: 85, y: 90 }],
  ])('an emoji is %s', (name, placement, expected) => {
    window.editor.addSticker('A', placement);
    const [sticker] = window.APP_STATE.stickers;
    expect(sticker.x).toBeCloseTo(expected.x, 5);
    expect(sticker.y).toBeCloseTo(expected.y, 5);
    const element = document.querySelector('.sticker-el');
    expect(parseFloat(element.style.left)).toBeCloseTo(expected.x, 5);
    expect(parseFloat(element.style.top)).toBeCloseTo(expected.y, 5);
  });

  test('a zoomed sheet gives the same emoji position', () => {
    document.getElementById('card-canvas').getBoundingClientRect = () =>
      ({ left: 100, top: 50, right: 1300, bottom: 1850, width: 1200, height: 1800 });
    window.editor.addSticker('A', { xPct: 100, yPct: 100 });
    const [sticker] = window.APP_STATE.stickers;
    expect(sticker.x).toBeCloseTo(85, 5);
    expect(sticker.y).toBeCloseTo(90, 5);
  });

  test('an emoji without placement starts at 45/45', () => {
    window.editor.addSticker('A');
    expect(window.APP_STATE.stickers[0]).toMatchObject({ x: 45, y: 45 });
  });
});

describe('placing kit piece, lettering and badge', () => {
  test.each(centredKinds)('a %s takes the placement', (kindName, kind) => {
    kind.add(window.editor, { xPct: 20, yPct: 70 });
    expect(window.APP_STATE[kind.list][0]).toMatchObject({ xPct: 20, yPct: 70 });
  });

  test.each(centredKinds)('a %s without placement is centred', (kindName, kind) => {
    kind.add(window.editor);
    expect(window.APP_STATE[kind.list][0]).toMatchObject({ xPct: 50, yPct: 50 });
  });

  test('a badge placed without a width is 16 wide', () => {
    window.editor.addAgeBadge(6, { xPct: 20, yPct: 70 });
    expect(window.APP_STATE.badges[0].widthPct).toBe(16);
  });
});

describe('a placed element', () => {
  test.each(Object.entries(placedKinds))('one undo removes a placed %s', (kindName, kind) => {
    kind.add(window.editor, { xPct: 20, yPct: 70 });
    expect(window.APP_STATE[kind.list]).toHaveLength(1);
    window.editor.undo();
    expect(window.APP_STATE[kind.list] || []).toHaveLength(0);
  });

  test('a placed kit piece is selected, as after a tap', () => {
    const piece = window.editor.addKitPiece('birthday', 'hero', { xPct: 20, yPct: 70 });
    expect(window.APP_STATE.selectedKitPieceId).toBe(piece.id);
  });

  test('a placed emoji is not selected, as after a tap', () => {
    const selectedBefore = window.APP_STATE.selectedStickerId;
    window.editor.addSticker('A', { xPct: 20, yPct: 70 });
    expect(window.APP_STATE.selectedStickerId).toBe(selectedBefore);
  });
});

describe('sheetPointFromClient', () => {
  const topmostIs = (element) => {
    document.elementFromPoint = jest.fn(() => element);
  };

  beforeEach(() => {
    topmostIs(document.getElementById('card-canvas'));
  });

  test('gives the percentages of a point on the sheet', () => {
    expect(window.editor.sheetPointFromClient(200, 500)).toEqual({ xPct: 25, yPct: 75 });
    expect(document.elementFromPoint).toHaveBeenCalledWith(200, 500);
  });

  test('accepts a zoom button over the sheet', () => {
    topmostIs(document.querySelector('.zoom-controls').firstElementChild);
    expect(window.editor.sheetPointFromClient(200, 500)).toEqual({ xPct: 25, yPct: 75 });
  });

  test('rejects a point outside the rectangle', () => {
    expect(window.editor.sheetPointFromClient(50, 500)).toBeNull();
  });

  test('rejects a point where the panel covers the sheet', () => {
    const panel = document.createElement('div');
    panel.id = 'panel-sticker';
    document.body.appendChild(panel);
    topmostIs(panel);
    expect(window.editor.sheetPointFromClient(200, 500)).toBeNull();
  });

  test('rejects a point with no element', () => {
    topmostIs(null);
    expect(window.editor.sheetPointFromClient(200, 500)).toBeNull();
  });

  test('rejects a sheet without size', () => {
    document.getElementById('card-canvas').getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
    expect(window.editor.sheetPointFromClient(0, 0)).toBeNull();
  });
});
