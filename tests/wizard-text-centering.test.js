const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };
const zoneTextRect = { left: 350, top: 120, right: 650, bottom: 150, width: 300, height: 30 };

function openKitEditor(measuredTextWidth) {
  const app = loadApp();
  const { window } = app;
  window.THEME_KITS_READY = [];
  window.scrollTo = () => {};
  window.HTMLCanvasElement.prototype.getContext = () => null;
  Object.defineProperty(window.SVGSVGElement.prototype, 'viewBox', {
    configurable: true,
    get() {
      const [x, y, width, height] = this.getAttribute('viewBox').split(/\s+/).map(Number);
      return { baseVal: { x, y, width, height } };
    }
  });
  window.Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return this.id === 'card-canvas' ? canvasRect : zoneTextRect;
  };
  window.Range.prototype.getBoundingClientRect = () => ({ width: measuredTextWidth });
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.testi = { a_chi: 'Marco' };
  window.APP_STATE.template = window.ThemeKits.buildKitTemplate('test', 'biglietto');
  window.APP_STATE.kitId = 'test';
  window.editor.init();
  return window.APP_STATE.textElements.find((text) => text.testo.includes('Marco'));
}

describe('wizard texts stay centred in their zone', () => {
  test('the converted text box is centred on the zone centre', () => {
    const text = openKitEditor(100);
    const boxWidth = 100 + 2 * 10;
    expect(text.x).toBeCloseTo(((350 + (300 - boxWidth) / 2) / 700) * 100, 5);
  });

  test('a short text uses the minimum box width to find the centre', () => {
    const text = openKitEditor(30);
    expect(text.x).toBeCloseTo(((350 + (300 - 80) / 2) / 700) * 100, 5);
  });

  test('without a text measurement the box starts at the zone left edge', () => {
    const text = openKitEditor(0);
    expect(text.x).toBeCloseTo((350 / 700) * 100, 5);
  });

  test('text lines inside a text box are centred', () => {
    expect(readCss('canvas')).toMatch(/\.text-el \.text-content\s*\{[^}]*text-align:\s*center/);
  });
});

describe('kit sticker panel cells fit the panel', () => {
  const css = readCss('editor');

  test('grid columns can shrink below their content width', () => {
    expect(css).toMatch(/\.sticker-grid\s*\{[^}]*grid-template-columns:\s*repeat\(6,\s*minmax\(0,\s*1fr\)\)/);
  });

  test('the garland spans two columns', () => {
    expect(css).toMatch(/\.sticker-item-piece\[data-kit-piece="garland"\],[^{]*\{[^}]*grid-column:\s*span 2/);
  });

  test('the ground strip spans two columns like the garland', () => {
    expect(css).toMatch(/\.sticker-item-piece\[data-kit-piece="ground"\]\s*\{[^}]*grid-column:\s*span 2/);
  });
});
