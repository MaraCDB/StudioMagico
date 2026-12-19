const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

const ORIGINAL_SVG =
  '<svg class="template-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 3"><image href="data:image/png;base64,AAAA" x="0" y="0" width="2" height="3"/></svg>';
const CONVERTED_SVG =
  '<svg class="template-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 3"><image href="data:image/png;base64,BBBB" x="0" y="0" width="2" height="3"/></svg>';

function flushPromises() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function createApp(convertResult) {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.localStorage.clear();
  let lastConversion = null;
  const convertStub = jest.fn((source) =>
    Promise.resolve(convertResult).then((result) => {
      if (result) lastConversion = { source, result };
      return result;
    })
  );
  window.ColoringLines.convertColoringSvg = convertStub;
  window.ColoringLines.cachedColoringSvg = (source) =>
    lastConversion && lastConversion.source === source ? lastConversion.result : null;
  return { ...app, convertStub };
}

function openColoringPage({ convertResult = null, templateOverrides = {} } = {}) {
  const app = createApp(convertResult);
  const { window } = app;
  window.APP_STATE.tipo = 'colora';
  window.APP_STATE.template = {
    nome: 'Colora',
    background: '#FFFFFF',
    svg: ORIGINAL_SVG,
    isColoringPage: true,
    orientation: 'portrait',
    hasColorable: false,
    ...templateOverrides,
  };
  window.editor.init();
  return app;
}

function openBaseTheme(app) {
  const { window } = app;
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
}

describe('colouring page background and layers', () => {
  test('marks the sheet as a colouring page', () => {
    const { document } = openColoringPage();
    const canvas = document.getElementById('card-canvas');
    expect(canvas.classList.contains('coloring-page')).toBe(true);
    expect(canvas.querySelector('svg.template-svg').style.zIndex).toBe('2');
  });

  test('shows the template background on the sheet', () => {
    const { document } = openColoringPage({ templateOverrides: { background: 'rgb(170, 230, 200)' } });
    expect(document.getElementById('card-canvas').style.background).toContain('rgb(170, 230, 200)');
  });

  test('brush canvas has no blend mode', () => {
    const { window, document } = openColoringPage();
    if (!document.getElementById('brush-canvas')) window.editor.initBrushCanvas();
    expect(document.getElementById('brush-canvas').style.mixBlendMode).toBe('');
  });

  test('shows the converted drawing on screen once', async () => {
    const { window, document, convertStub } = openColoringPage({ convertResult: CONVERTED_SVG });
    await flushPromises();
    const templateSvgs = document.querySelectorAll('#card-canvas svg.template-svg');
    expect(templateSvgs).toHaveLength(1);
    expect(templateSvgs[0].querySelector('image').getAttribute('href')).toContain('BBBB');
    expect(window.APP_STATE.template.svg).toContain('AAAA');
    expect('transparentLines' in window.APP_STATE.template).toBe(false);
    expect(convertStub).toHaveBeenCalledTimes(1);
  });

  test('reinstalling uses the cached drawing without converting again', async () => {
    const { window, document, convertStub } = openColoringPage({ convertResult: CONVERTED_SVG });
    await flushPromises();
    window.editor._installTemplateBackground();
    await flushPromises();
    expect(document.querySelector('#card-canvas svg.template-svg image').getAttribute('href')).toContain('BBBB');
    expect(convertStub).toHaveBeenCalledTimes(1);
  });

  test('a saved draft keeps the original drawing', async () => {
    const { window } = openColoringPage({ convertResult: CONVERTED_SVG });
    await flushPromises();
    const savedSvg = window.editor._serializableState().template.svg;
    expect(savedSvg).toContain('AAAA');
    expect(savedSvg).not.toContain('BBBB');
  });

  test('keeps the drawing when the conversion fails', async () => {
    const { window, document } = openColoringPage({ convertResult: null });
    await flushPromises();
    expect(window.APP_STATE.template.svg).toContain('AAAA');
    expect('transparentLines' in window.APP_STATE.template).toBe(false);
    expect(document.querySelector('#card-canvas svg.template-svg image').getAttribute('href')).toContain('AAAA');
  });

  test('keeps the drawing when the converted svg is unsafe', async () => {
    const { window, document } = openColoringPage({ convertResult: '<div>not a drawing</div>' });
    await flushPromises();
    expect(window.APP_STATE.template.svg).toContain('AAAA');
    expect('transparentLines' in window.APP_STATE.template).toBe(false);
    expect(document.querySelector('#card-canvas svg.template-svg image').getAttribute('href')).toContain('AAAA');
  });

  test('applies the conversion after the background changes', async () => {
    let resolveConversion;
    const pendingConversion = new Promise((resolve) => {
      resolveConversion = resolve;
    });
    const { window, document } = openColoringPage({ convertResult: pendingConversion });
    window.APP_STATE.template = Object.assign({}, window.APP_STATE.template, { background: 'rgb(170, 230, 200)' });
    resolveConversion(CONVERTED_SVG);
    await flushPromises();
    const canvas = document.getElementById('card-canvas');
    expect(canvas.querySelector('svg.template-svg image').getAttribute('href')).toContain('BBBB');
    expect(canvas.style.background).toContain('rgb(170, 230, 200)');
    expect(window.APP_STATE.template.svg).toContain('AAAA');
    expect(window.APP_STATE.template.background).toBe('rgb(170, 230, 200)');
  });

  test('drops a stale conversion', async () => {
    let resolveConversion;
    const pendingConversion = new Promise((resolve) => {
      resolveConversion = resolve;
    });
    const app = openColoringPage({ convertResult: pendingConversion });
    const { window } = app;
    openBaseTheme(app);
    resolveConversion(CONVERTED_SVG);
    await flushPromises();
    expect(window.APP_STATE.template).toBe(window.TEMPLATES.biglietto[0]);
    expect(window.TEMPLATES.biglietto[0].svg).not.toContain('BBBB');
  });

  test('non-colouring template keeps z-index 0 and no class', async () => {
    const app = createApp(CONVERTED_SVG);
    openBaseTheme(app);
    await flushPromises();
    const canvas = app.document.getElementById('card-canvas');
    expect(canvas.classList.contains('coloring-page')).toBe(false);
    expect(canvas.querySelector('svg.template-svg').style.zIndex).toBe('0');
    expect(app.convertStub).not.toHaveBeenCalled();
  });
});

describe('colouring page stylesheet', () => {
  const canvasCss = readCss('canvas');

  test('brush canvas sits below the line drawing on colouring pages', () => {
    expect(canvasCss).toMatch(/#card-canvas\.coloring-page #brush-canvas\s*\{[^}]*z-index:\s*1;/);
  });

  test('photos and shapes ignore pointer events while painting', () => {
    const rule = canvasCss.match(/([^{}]*)\{\s*pointer-events:\s*none;\s*\}/g)
      .find((block) => block.includes('#card-canvas.brush-tab-active .sticker-el'));
    expect(rule).toContain('#card-canvas.brush-tab-active .photo-el');
    expect(rule).toContain('#card-canvas.brush-tab-active .shape-el');
  });
});
