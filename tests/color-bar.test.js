const { createAppWindow, bootApp, evaluateMediaQuery } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');
const { readCss } = require('./helpers/read-css');

const portraitSize = { width: 390, height: 844 };
const landscapeSize = { width: 844, height: 390 };
const desktopSize = { width: 1280, height: 800 };
const sheetRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };

function stubBrushContext(brushCanvas) {
  const context = { canvas: brushCanvas };
  ['clearRect', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'arc', 'fill'].forEach((name) => {
    context[name] = jest.fn();
  });
  brushCanvas.getContext = () => context;
}

function openEditor(size) {
  const window = createAppWindow(size);
  const { document } = window;
  const viewport = { ...size };
  const listeners = new Set();
  window.matchMedia = (query) => ({
    get matches() {
      return evaluateMediaQuery(query, viewport.width, viewport.height);
    },
    media: query,
    addEventListener: (type, listener) => listeners.add(listener),
    removeEventListener: (type, listener) => listeners.delete(listener),
  });
  bootApp(window);
  const stage = document.getElementById('canvas-wrapper');
  Object.defineProperty(stage, 'clientWidth', { value: size.width, configurable: true });
  Object.defineProperty(stage, 'clientHeight', { value: size.height, configurable: true });
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  const brushCanvas = document.getElementById('brush-canvas');
  brushCanvas.getBoundingClientRect = () => sheetRect;
  stubBrushContext(brushCanvas);
  return {
    window,
    document,
    brushCanvas,
    colorTool: window.tools.color,
    colorBar: document.getElementById('color-bar'),
    colorPanel: document.getElementById('panel-color'),
    resize(nextSize) {
      Object.assign(viewport, nextSize);
      [...listeners].forEach((listener) => listener());
    },
  };
}

function toolButton(document, tool) {
  return document.querySelector(`#toolbar .tool-btn[data-tool="${tool}"]`);
}

function closePanelWithBar(app, tab = 'brush') {
  toolButton(app.document, 'color').click();
  app.colorPanel.querySelector(`.color-tab[data-tab="${tab}"]`).click();
  app.colorPanel.querySelector('.sheet-close').click();
}

function drawStroke({ brushCanvas }) {
  firePointer(brushCanvas, 'pointerdown', { clientX: 70, clientY: 46 });
  firePointer(brushCanvas, 'pointermove', { clientX: 140, clientY: 93 });
  firePointer(brushCanvas, 'pointermove', { clientX: 350, clientY: 233 });
  firePointer(brushCanvas, 'pointerup');
}

function pressedTabs(colorBar) {
  return [...colorBar.querySelectorAll('.color-bar-tool[aria-pressed="true"]')].map((button) => button.dataset.tab);
}

function visibleControls({ colorPanel, colorBar, colorTool }) {
  return { panel: !colorPanel.hidden, bar: !colorBar.hidden, active: colorTool.active, collapsed: colorTool.collapsed };
}

const panelOpen = { panel: true, bar: false, active: true, collapsed: false };
const barVisible = { panel: false, bar: true, active: true, collapsed: true };
const colouringOff = { panel: false, bar: false, active: false, collapsed: false };

describe.each([
  ['390x844', portraitSize],
  ['844x390', landscapeSize],
])('colour bar on a phone (%s)', (_name, size) => {
  let app;

  beforeEach(() => {
    app = openEditor(size);
  });

  test('the bar is hidden until the menu is closed', () => {
    expect(visibleControls(app)).toEqual(colouringOff);
    expect(app.colorBar.parentElement.id).toBe('toolbar');
    toolButton(app.document, 'color').click();
    expect(visibleControls(app)).toEqual(panelOpen);
  });

  test('closing the menu keeps the brush on', () => {
    closePanelWithBar(app);
    expect(visibleControls(app)).toEqual(barVisible);
    expect(app.brushCanvas.classList.contains('brush-tab-active')).toBe(true);
    drawStroke(app);
    expect(app.window.APP_STATE.brushStrokes).toHaveLength(1);
  });

  test('closing the menu keeps the bucket on', () => {
    closePanelWithBar(app, 'bucket');
    app.window.APP_STATE.currentColor = '#3498DB';
    const zone = app.document.querySelector('#card-canvas .colorable[id]');
    zone.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    expect(zone.getAttribute('fill')).toBe('#3498DB');
    expect(visibleControls(app)).toEqual(barVisible);
  });

  test('a tap outside the sheet and a second tap on Colore collapse the menu', () => {
    toolButton(app.document, 'color').click();
    app.document.getElementById('canvas-wrapper').click();
    expect(visibleControls(app)).toEqual(barVisible);
    toolButton(app.document, 'color').click();
    expect(visibleControls(app)).toEqual(panelOpen);
    toolButton(app.document, 'color').click();
    expect(visibleControls(app)).toEqual(barVisible);
  });

  test('the bar shows the current colour and tool', () => {
    closePanelWithBar(app, 'bucket');
    const swatch = app.colorBar.querySelector('.color-bar-swatch');
    expect(swatch.getAttribute('aria-label')).toBe('Cambia colore');
    expect(pressedTabs(app.colorBar)).toEqual(['bucket']);
    swatch.click();
    app.colorPanel.querySelector('.palette-bucket .color-swatch-big[data-color="#2ECC71"]').click();
    app.colorPanel.querySelector('.sheet-close').click();
    expect(swatch.style.backgroundColor).toBe('rgb(46, 204, 113)');
    expect(pressedTabs(app.colorBar)).toEqual(['bucket']);
  });

  test('the bar buttons switch between brush and bucket', () => {
    closePanelWithBar(app, 'bucket');
    const brushButton = app.colorBar.querySelector('.color-bar-tool[data-tab="brush"]');
    const bucketButton = app.colorBar.querySelector('.color-bar-tool[data-tab="bucket"]');
    expect(brushButton.getAttribute('aria-label')).toBe('Pennello');
    expect(bucketButton.getAttribute('aria-label')).toBe('Secchiello');
    drawStroke(app);
    expect(app.window.APP_STATE.brushStrokes).toHaveLength(0);
    brushButton.click();
    expect(pressedTabs(app.colorBar)).toEqual(['brush']);
    drawStroke(app);
    expect(app.window.APP_STATE.brushStrokes).toHaveLength(1);
    expect(visibleControls(app)).toEqual(barVisible);
  });

  test('the swatch reopens the menu on the tool in use', () => {
    closePanelWithBar(app);
    app.colorBar.querySelector('.color-bar-tool[data-tab="bucket"]').click();
    app.colorBar.querySelector('.color-bar-swatch').click();
    expect(visibleControls(app)).toEqual(panelOpen);
    expect(app.colorPanel.querySelector('.color-tab-content[data-tab="bucket"]').hidden).toBe(false);
    expect(app.colorPanel.querySelector('.color-tab.active').dataset.tab).toBe('bucket');
  });

  test('Fine stops colouring', () => {
    closePanelWithBar(app);
    const doneButton = app.colorBar.querySelector('.color-bar-done');
    expect(doneButton.textContent).toBe('Fine');
    doneButton.click();
    expect(visibleControls(app)).toEqual(colouringOff);
    drawStroke(app);
    expect(app.window.APP_STATE.brushStrokes).toHaveLength(0);
  });

  test.each(['sticker', 'text', 'tape', 'background', 'shape', 'photo'])(
    'another tool stops colouring and hides the bar (%s)',
    (tool) => {
      closePanelWithBar(app);
      toolButton(app.document, tool).click();
      expect(visibleControls(app)).toEqual(colouringOff);
      expect(app.document.getElementById(`panel-${tool}`).hidden).toBe(false);
      toolButton(app.document, 'color').click();
      expect(visibleControls(app)).toEqual(panelOpen);
    }
  );

  test('a tap on a zoom button with the menu open collapses it to the bar', () => {
    toolButton(app.document, 'color').click();
    app.document.querySelector('[data-zoom-action="in"]').click();
    expect(visibleControls(app)).toEqual(barVisible);
  });

  test('zoom buttons and cork taps keep colouring on', () => {
    closePanelWithBar(app);
    const scaleBefore = app.window.SheetStage.getView().scale;
    app.document.querySelector('[data-zoom-action="in"]').click();
    expect(app.window.SheetStage.getView().scale).toBeGreaterThan(scaleBefore);
    app.document.getElementById('canvas-wrapper').click();
    app.document.body.click();
    expect(visibleControls(app)).toEqual(barVisible);
    drawStroke(app);
    expect(app.window.APP_STATE.brushStrokes).toHaveLength(1);
  });

  test('print switches the colour tool off', () => {
    closePanelWithBar(app);
    app.window.editor._prePrint();
    expect(visibleControls(app)).toEqual(colouringOff);
    app.window.editor._postPrint();
    expect(visibleControls(app)).toEqual(colouringOff);
  });

  test('the PNG export switches the colour tool off before the capture', async () => {
    closePanelWithBar(app);
    const controlsDuringCapture = [];
    app.window.html2canvas = async () => {
      controlsDuringCapture.push(visibleControls(app));
      return { toDataURL: () => 'data:image/png;base64,AAAA' };
    };
    app.window.HTMLAnchorElement.prototype.click = () => {};
    await app.window.editor.exportPNG();
    expect(controlsDuringCapture).toEqual([colouringOff]);
    expect(visibleControls(app)).toEqual(colouringOff);
  });

  test('Back collapses, then stops, then leaves', () => {
    const exitEditor = jest.spyOn(app.window.editor, 'exitEditor').mockImplementation(() => {});
    toolButton(app.document, 'color').click();
    app.window.editor._handleEditorBack();
    expect(visibleControls(app)).toEqual(barVisible);
    app.window.editor._handleEditorBack();
    expect(visibleControls(app)).toEqual(colouringOff);
    expect(exitEditor).not.toHaveBeenCalled();
    app.window.editor._handleEditorBack();
    expect(exitEditor).toHaveBeenCalledTimes(1);
  });

  test('a change to the desktop layout opens the panel', () => {
    closePanelWithBar(app, 'bucket');
    app.resize(desktopSize);
    expect(visibleControls(app)).toEqual(panelOpen);
    expect(app.colorTool.activeTab).toBe('bucket');
  });

  test('turning the phone keeps the bar', () => {
    closePanelWithBar(app);
    app.resize(size === portraitSize ? landscapeSize : portraitSize);
    expect(visibleControls(app)).toEqual(barVisible);
  });

  test('opening the editor again starts without the bar', () => {
    Object.defineProperty(app.colorBar, size === portraitSize ? 'offsetHeight' : 'offsetWidth', { value: 60 });
    closePanelWithBar(app);
    app.window.editor.init();
    expect(app.window.SheetStage.getInsets()).toEqual({ bottom: 0, right: 0 });
    expect(app.document.querySelectorAll('#color-bar')).toHaveLength(1);
    expect(app.document.getElementById('color-bar').hidden).toBe(true);
    expect(app.colorTool.active).toBe(false);
    expect(app.colorTool.collapsed).toBe(false);
    expect(app.document.querySelectorAll('.brush-tab-active, .bucket-tab-active')).toHaveLength(0);
  });

  test('undo and redo keep the swatch on the colour that paints', () => {
    const pickColor = (color) => {
      app.colorPanel.querySelector(`.palette-brush .color-swatch-big[data-color="${color}"]`).click();
    };
    const swatch = app.colorBar.querySelector('.color-bar-swatch');
    toolButton(app.document, 'color').click();
    pickColor('#FF3B5C');
    drawStroke(app);
    pickColor('#2ECC71');
    app.colorPanel.querySelector('.sheet-close').click();
    drawStroke(app);
    app.window.editor.undo();
    app.window.editor.undo();
    expect(app.window.APP_STATE.currentColor).toBe('#FF3B5C');
    expect(swatch.style.backgroundColor).toBe('rgb(255, 59, 92)');
    expect(app.colorPanel.querySelector('.palette-brush .selected').dataset.color).toBe('#FF3B5C');
    app.window.editor.redo();
    expect(app.window.APP_STATE.currentColor).toBe('#2ECC71');
    expect(swatch.style.backgroundColor).toBe('rgb(46, 204, 113)');
  });

  test('keyboard focus follows the menu, the bar and the Colore button', () => {
    toolButton(app.document, 'color').click();
    const closeButton = app.colorPanel.querySelector('.sheet-close');
    closeButton.focus();
    closeButton.click();
    const swatch = app.colorBar.querySelector('.color-bar-swatch');
    expect(app.document.activeElement).toBe(swatch);
    swatch.click();
    expect(app.document.activeElement).toBe(app.colorPanel.querySelector('.color-tab.active'));
    closeButton.focus();
    closeButton.click();
    const doneButton = app.colorBar.querySelector('.color-bar-done');
    doneButton.focus();
    doneButton.click();
    expect(app.document.activeElement).toBe(toolButton(app.document, 'color'));
  });

  test('the stage inset follows the bar', () => {
    const isPortrait = size === portraitSize;
    Object.defineProperty(app.colorBar, isPortrait ? 'offsetHeight' : 'offsetWidth', { value: 60, configurable: true });
    closePanelWithBar(app);
    expect(app.window.SheetStage.getInsets()).toEqual(isPortrait ? { bottom: 60, right: 0 } : { bottom: 0, right: 60 });
    app.colorBar.querySelector('.color-bar-done').click();
    expect(app.window.SheetStage.getInsets()).toEqual({ bottom: 0, right: 0 });
  });
});

describe('colour bar on the desktop layout', () => {
  test.each([
    ['the X', ({ colorPanel }) => colorPanel.querySelector('.sheet-close').click()],
    ['a click outside', ({ document }) => document.getElementById('canvas-wrapper').click()],
    ['the Colore button', ({ document }) => toolButton(document, 'color').click()],
    ['Back', ({ window }) => window.editor._handleEditorBack()],
  ])('the desktop layout never shows the bar: %s stops colouring', (_name, closePanel) => {
    const app = openEditor(desktopSize);
    toolButton(app.document, 'color').click();
    closePanel(app);
    expect(visibleControls(app)).toEqual(colouringOff);
  });

  test('a click on the document itself stops colouring without errors', () => {
    const app = openEditor(desktopSize);
    const onError = jest.fn((event) => event.preventDefault());
    app.window.addEventListener('error', onError);
    toolButton(app.document, 'color').click();
    app.document.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
    expect(onError).not.toHaveBeenCalled();
    expect(visibleControls(app)).toEqual(colouringOff);
  });

  describe('the hand and the zoom buttons', () => {
    function zoomButton(app, action) {
      return app.document.querySelector(`[data-zoom-action="${action}"]`);
    }

    function openColorOn(app, tab) {
      toolButton(app.document, 'color').click();
      app.colorPanel.querySelector(`.color-tab[data-tab="${tab}"]`).click();
      app.window.APP_STATE.currentColor = '#3498DB';
    }

    test.each(['brush', 'bucket'])('keep the panel, the %s tool and the colour on', (tab) => {
      const app = openEditor(desktopSize);
      openColorOn(app, tab);
      const scaleBefore = app.window.SheetStage.getView().scale;
      ['in', 'pan', 'pan', 'out'].forEach((action) => {
        zoomButton(app, action).click();
        expect(visibleControls(app)).toEqual(panelOpen);
        expect(app.colorTool.activeTab).toBe(tab);
        expect(app.window.APP_STATE.currentColor).toBe('#3498DB');
        if (action === 'in') expect(app.window.SheetStage.getView().scale).toBeGreaterThan(scaleBefore);
      });
    });

    test('keep colouring after the hand is released', () => {
      const app = openEditor(desktopSize);
      openColorOn(app, 'brush');
      ['in', 'pan', 'pan'].forEach((action) => zoomButton(app, action).click());
      drawStroke(app);
      expect(app.window.APP_STATE.brushStrokes).toHaveLength(1);
    });

    test('keep the bucket filling after the hand is released', () => {
      const app = openEditor(desktopSize);
      openColorOn(app, 'bucket');
      ['in', 'pan', 'pan'].forEach((action) => zoomButton(app, action).click());
      const zone = app.document.querySelector('#card-canvas .colorable[id]');
      zone.dispatchEvent(new app.window.MouseEvent('click', { bubbles: true }));
      expect(zone.getAttribute('fill')).toBe('#3498DB');
    });

    test('a drag on the sheet with the hand on adds no stroke', () => {
      const app = openEditor(desktopSize);
      openColorOn(app, 'brush');
      ['in', 'pan'].forEach((action) => zoomButton(app, action).click());
      expect(zoomButton(app, 'pan').getAttribute('aria-pressed')).toBe('true');
      drawStroke(app);
      expect(app.window.APP_STATE.brushStrokes).toHaveLength(0);
    });
  });
});

describe('colour bar styles', () => {
  test('print and PDF hide the bar', () => {
    const print = readCss('print');
    expect(print).toMatch(/body\.printing #color-bar,[^{}]*\{\s*display:\s*none !important/);
    expect(print).toMatch(/\n\s*#color-bar,[^{}]*\{\s*display:\s*none !important/);
  });

  test('the portrait bar shares the edges of the tape popup', () => {
    const mobile = readCss('mobile');
    const tapeRule = mobile.match(/#tape-popup\s*\{([^}]*)\}/)[1];
    const barRule = mobile.match(/#color-bar:not\(\[hidden\]\)\s*\{([^}]*)\}/)[1];
    ['left', 'right', 'bottom'].forEach((edge) => {
      const edgePattern = new RegExp(`\\s${edge}:\\s*([^;]+);`);
      expect(barRule.match(edgePattern)[1]).toBe(tapeRule.match(edgePattern)[1]);
    });
  });
});
