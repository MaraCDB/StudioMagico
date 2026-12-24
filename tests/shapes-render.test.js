const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');
const { readCss } = require('./helpers/read-css');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };

function openEditor() {
  const app = loadApp();
  const { window } = app;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  const canvas = window.window.document.getElementById('card-canvas');
  canvas.getBoundingClientRect = () => canvasRect;
  return { ...app, canvas };
}

function addAndFind(app, shapeKey) {
  app.window.editor.addShape(shapeKey);
  const data = app.window.APP_STATE.shapes.at(-1);
  const el = app.canvas.querySelector(`.shape-el[data-id="${data.id}"]`);
  return { data, el, path: el.querySelector('.colorable') };
}

describe('shapes render in tight boxes', () => {
  let app;

  beforeEach(() => {
    app = openEditor();
  });

  afterEach(() => {
    app.window.PointerDrag.cancelActive();
  });

  test('every catalog entry has a box with four numbers inside 0..100', () => {
    const catalog = app.window.editor._SHAPES;
    Object.keys(catalog).forEach((key) => {
      const [x, y, width, height] = catalog[key].box;
      [x, y, width, height].forEach(value => expect(typeof value).toBe('number'));
      expect(width).toBeGreaterThan(0);
      expect(height).toBeGreaterThan(0);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(100);
      expect(y + height).toBeLessThanOrEqual(100);
    });
  });

  test('rettangolo is 40 wide and 20 high, drawn in a 100 x 50 viewBox', () => {
    const { data, el } = addAndFind(app, 'rettangolo');
    expect(data.widthPct).toBe(40);
    expect(data.heightPct).toBe(20);
    const svg = el.querySelector('.shape-svg');
    expect(svg.getAttribute('viewBox')).toBe('0 0 100 50');
    expect(svg.getAttribute('preserveAspectRatio')).toBe('none');
    expect(el.style.aspectRatio).toBe('40 / 20');
  });

  test('a catalog shape uses its box as viewBox and keeps its proportions when added', () => {
    const { data, el } = addAndFind(app, 'luna');
    expect(el.querySelector('.shape-svg').getAttribute('viewBox')).toBe('22 15 43 75');
    expect(data.widthPct).toBe(20);
    expect(data.heightPct).toBeCloseTo(20 * 75 / 43, 5);
  });

  test('corner radius rounds quadrato and rettangolo, never cerchio', () => {
    const rectangle = addAndFind(app, 'rettangolo');
    app.window.editor.updateShape(rectangle.data.id, { cornerRadius: 50 });
    expect(rectangle.path.getAttribute('d')).toContain('A');
    const circle = addAndFind(app, 'cerchio');
    app.window.editor.updateShape(circle.data.id, { cornerRadius: 50 });
    expect(circle.data.cornerRadius).toBe(0);
  });

  test('a rounded shape keeps its path in step with a resize', () => {
    const { data, el, path } = addAndFind(app, 'quadrato');
    app.window.editor.updateShape(data.id, { cornerRadius: 30, widthPct: 30, heightPct: 10 });
    expect(el.querySelector('.shape-svg').getAttribute('viewBox')).toBe('0 0 100 33.333');
    expect(path.getAttribute('d')).toContain('A');
    expect(el.querySelector('clipPath path').getAttribute('d')).toBe(path.getAttribute('d'));
  });

  test('colorZone accepts none and a hex colour, and refuses anything else', () => {
    const { window } = app;
    const { data, path } = addAndFind(app, 'cerchio');
    window.editor.colorZone(data.id, 'none');
    expect(path.getAttribute('fill')).toBe('none');
    expect(window.APP_STATE.coloredZones[data.id]).toBe('none');
    window.editor.colorZone(data.id, '#FF0000');
    expect(path.getAttribute('fill')).toBe('#FF0000');
    window.editor.colorZone(data.id, 'url(javascript:x)');
    expect(path.getAttribute('fill')).toBe('#FF0000');
    expect(window.APP_STATE.coloredZones[data.id]).toBe('#FF0000');
  });

  test('colorZone with an unsafe colour writes nothing', () => {
    const { window } = app;
    const { data, path } = addAndFind(app, 'cerchio');
    window.editor.colorZone(data.id, 'url(javascript:x)');
    expect(path.getAttribute('fill')).toBe('#FFFFFF');
    expect(window.APP_STATE.coloredZones[data.id]).toBeUndefined();
  });

  test('stroke none is refused while the fill is none', () => {
    const { window } = app;
    const { data, path } = addAndFind(app, 'cerchio');
    window.editor.colorZone(data.id, 'none');
    window.editor.updateShape(data.id, { stroke: 'none' });
    expect(window.editor.getShape(data.id).stroke).toBe('#2A2438');
    expect(path.getAttribute('stroke')).toBe('#2A2438');
  });

  test('the border is an inner stroke: double width, clipped by the shape itself', () => {
    const { window } = app;
    const { data, el, path } = addAndFind(app, 'triangolo');
    window.editor.updateShape(data.id, { strokeWidth: 5, stroke: '#112233' });
    expect(path.getAttribute('stroke')).toBe('#112233');
    expect(path.getAttribute('stroke-width')).toBe('10');
    expect(path.getAttribute('vector-effect')).toBe('non-scaling-stroke');
    expect(path.getAttribute('clip-path')).toBe(`url(#shape-clip-${data.id})`);
    const clipPath = el.querySelector(`clipPath#shape-clip-${data.id}`);
    expect(clipPath.getAttribute('clipPathUnits')).toBe('userSpaceOnUse');
    expect(clipPath.querySelector('path').getAttribute('d')).toBe(path.getAttribute('d'));
  });

  test('the hit path is transparent, unfilled and wider than the border', () => {
    const { data, el, path } = addAndFind(app, 'cuore');
    const hit = el.querySelector('.shape-hit');
    expect(hit.getAttribute('stroke')).toBe('transparent');
    expect(hit.getAttribute('fill')).toBe('none');
    expect(Number(hit.getAttribute('stroke-width'))).toBeGreaterThanOrEqual(14);
    expect(hit.getAttribute('vector-effect')).toBe('non-scaling-stroke');
    expect(hit.getAttribute('data-shape-id')).toBe(data.id);
    expect(hit.getAttribute('d')).toBe(path.getAttribute('d'));
    expect(hit.hasAttribute('clip-path')).toBe(false);
  });

  test('the DOM of a shape is div.shape-el > svg.shape-svg > colorable and hit paths', () => {
    const { data, el } = addAndFind(app, 'cerchio');
    expect(el.dataset.id).toBe(data.id);
    expect(el.querySelector(':scope > svg.shape-svg > path.colorable').id).toBe(data.id);
    expect(el.querySelector(':scope > svg.shape-svg > path.shape-hit')).not.toBeNull();
  });

  test('a bucket click on the hit path colours the shape', () => {
    const { window, canvas } = app;
    const { data, el } = addAndFind(app, 'cerchio');
    const colorTool = window.tools.color;
    colorTool.active = true;
    colorTool.activeTab = 'bucket';
    colorTool._attachBucketHandler();
    window.APP_STATE.currentColor = '#1E5F3F';
    el.querySelector('.shape-hit').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(window.APP_STATE.coloredZones[data.id]).toBe('#1E5F3F');
    expect(canvas.querySelector(`#${data.id}`).getAttribute('fill')).toBe('#1E5F3F');
  });

  test('a legacy shape without heightPct is migrated when a draft opens, and stays migrated', () => {
    const { window } = app;
    window.editor._useDraft({
      id: 'dft_legacy',
      state: {
        tipo: 'biglietto',
        template: window.TEMPLATES.biglietto[0],
        testi: {},
        shapes: [{ id: 'sh_legacy', shape: 'rettangolo', xPct: 50, yPct: 50, widthPct: 20, rotation: 0 }],
      },
    });
    const shape = window.APP_STATE.shapes[0];
    expect(shape.heightPct).toBeCloseTo(8, 5);
    expect(shape.widthPct).toBeCloseTo(18, 5);
    const saved = window.editor._serializableState().shapes[0];
    expect(saved.heightPct).toBeCloseTo(8, 5);
    expect(window.document.querySelector('.shape-el[data-id="sh_legacy"]').style.aspectRatio).toBe('18 / 8');
  });

  test('a draft shape with a hostile id gets a safe id before it reaches the DOM', () => {
    const { window } = app;
    const hostileId = 'x") onload=1 "';
    window.editor._useDraft({
      id: 'dft_hostile',
      state: {
        tipo: 'biglietto',
        template: window.TEMPLATES.biglietto[0],
        testi: {},
        shapes: [{ id: hostileId, shape: 'cerchio', xPct: 50, yPct: 50, widthPct: 20, heightPct: 20, rotation: 0 }],
      },
    });
    const shape = window.APP_STATE.shapes[0];
    expect(shape.id).toMatch(/^[A-Za-z0-9_-]{1,64}$/);
    expect(shape.id).not.toBe(hostileId);
    const el = window.document.querySelector('.shape-el');
    expect(el.querySelector('.colorable').id).toBe(shape.id);
    expect(el.querySelector('clipPath').id).toBe(`shape-clip-${shape.id}`);
    expect(el.querySelector('.colorable').getAttribute('clip-path')).toBe(`url(#shape-clip-${shape.id})`);
    expect(window.document.querySelector('[onload]')).toBeNull();
  });

  test('a draft shape with an unsafe stored fill renders white', () => {
    const { window } = app;
    window.editor._useDraft({
      id: 'dft_fill',
      state: {
        tipo: 'biglietto',
        template: window.TEMPLATES.biglietto[0],
        testi: {},
        coloredZones: { sh_fill: 'url(javascript:x)' },
        shapes: [{ id: 'sh_fill', shape: 'cerchio', xPct: 50, yPct: 50, widthPct: 20, heightPct: 20, rotation: 0 }],
      },
    });
    expect(window.document.getElementById('sh_fill').getAttribute('fill')).toBe('#FFFFFF');
  });

  test('a draft shape of an unknown type is dropped', () => {
    const { window } = app;
    window.editor._useDraft({
      id: 'dft_unknown',
      state: {
        tipo: 'biglietto',
        template: window.TEMPLATES.biglietto[0],
        testi: {},
        shapes: [{ id: 'sh_x', shape: 'nope', xPct: 50, yPct: 50, widthPct: 20, rotation: 0 }],
      },
    });
    expect(window.APP_STATE.shapes).toEqual([]);
    expect(window.document.querySelector('.shape-el')).toBeNull();
  });

  test('undo after updateShape restores stroke and strokeWidth', () => {
    const { window } = app;
    const { data, path } = addAndFind(app, 'cerchio');
    window.editor.updateShape(data.id, { stroke: '#FF0000', strokeWidth: 8 });
    expect(window.editor.getShape(data.id)).toMatchObject({ stroke: '#FF0000', strokeWidth: 8 });
    window.editor.undo();
    const restored = window.editor.getShape(data.id);
    expect(restored).toMatchObject({ stroke: '#2A2438', strokeWidth: 2 });
    const restoredPath = window.document.getElementById(data.id);
    expect(restoredPath).not.toBe(path);
    expect(restoredPath.getAttribute('stroke')).toBe('#2A2438');
    expect(restoredPath.getAttribute('stroke-width')).toBe('4');
  });

  test('updateShape with snapshot false adds no undo step and keeps the selection', () => {
    const { window } = app;
    const { data, el } = addAndFind(app, 'cerchio');
    const steps = window.APP_STATE.undoStack.length;
    window.editor.updateShape(data.id, { strokeWidth: 6 }, { snapshot: false });
    expect(window.APP_STATE.undoStack.length).toBe(steps);
    expect(el.classList.contains('selected')).toBe(true);
    expect(window.APP_STATE.selectedShapeId).toBe(data.id);
  });

  test('the corner handle scales width and height together', () => {
    const { data, el } = addAndFind(app, 'rettangolo');
    const { nw, se } = app.window.ShapeGeometry.handlePoints(data, canvasRect);
    const handle = app.window.document.querySelector('#selection-layer .layer-handle-se');
    firePointer(handle, 'pointerdown', { clientX: se.x, clientY: se.y });
    firePointer(handle, 'pointermove', { clientX: 2 * se.x - nw.x, clientY: 2 * se.y - nw.y });
    firePointer(handle, 'pointerup');
    expect(data.widthPct).toBeCloseTo(80, 5);
    expect(data.heightPct).toBeCloseTo(40, 5);
    expect(el.style.aspectRatio).toBe('80 / 40');
  });

  test('the sheet aspect follows the sheet format', () => {
    expect(app.window.editor._sheetAspect()).toBeCloseTo(2 / 3, 5);
  });
});

describe('shape CSS', () => {
  test('the box and the selection layer ignore pointer events and only the handles take them', () => {
    const css = readCss('canvas');
    expect(css).toMatch(/\.shape-el\s*\{[^}]*pointer-events:\s*none;/);
    expect(css).toMatch(/#selection-layer\s*\{[^}]*pointer-events:\s*none;/);
    expect(css).toMatch(/\.layer-handle,\s*\.layer-rotate-handle,\s*\.layer-delete-btn,\s*\.photo-change-btn\s*\{[^}]*pointer-events:\s*auto;/);
    expect(css).toMatch(/\.shape-svg \.shape-hit\s*\{[^}]*pointer-events:\s*stroke;/);
  });

  test('a touch on a handle is not redirected to the delete control: the handle has a press style', () => {
    expect(readCss('canvas')).toMatch(/\.layer-handle:active\s*\{[^}]*background:/);
  });

  test('the bucket hover shows no stroke change', () => {
    const css = readCss('canvas');
    const hover = css.match(/\.bucket-tab-active \.colorable:hover\s*\{([^}]*)\}/)[1];
    expect(hover).not.toMatch(/stroke/);
    expect(hover).toMatch(/opacity:\s*0?\.8/);
  });

  test('the bucket hover also shows when the pointer is on the painted border', () => {
    const css = readCss('canvas');
    expect(css).toMatch(
      /\.bucket-tab-active \.shape-el:has\(\.shape-hit:hover\) \.colorable,\s*#card-canvas\.bucket-tab-active \.colorable:hover\s*\{/
    );
  });
});
