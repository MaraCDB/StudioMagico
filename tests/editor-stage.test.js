const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

function openEditor(tipo = 'biglietto', { phoneStage = false } = {}) {
  const app = phoneStage ? loadApp({ width: 390, height: 844 }) : loadApp();
  const { window } = app;
  window.scrollTo = () => {};
  if (phoneStage) {
    const stageEl = window.document.getElementById('canvas-wrapper');
    Object.defineProperty(stageEl, 'clientWidth', { value: 390, configurable: true });
    Object.defineProperty(stageEl, 'clientHeight', { value: 600, configurable: true });
  }
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = window.TEMPLATES[tipo][0];
  window.editor.init();
  const canvas = window.document.getElementById('card-canvas');
  Object.defineProperty(canvas, 'offsetWidth', { value: 700, configurable: true });
  Object.defineProperty(canvas, 'offsetHeight', { value: 466.67, configurable: true });
  return { ...app, canvas };
}

function stubRect(element, width, height) {
  element.getBoundingClientRect = () => ({
    left: 0, top: 0, right: width, bottom: height, width, height,
  });
}

function renderTapeWidth(app, rectWidth, rectHeight) {
  stubRect(app.canvas, rectWidth, rectHeight);
  const tape = { id: 'tape-width', tipo: 'washi-rosa', x1: 10, y1: 10, x2: 60, y2: 10 };
  app.window.editor.renderTape(tape);
  const svg = app.canvas.querySelector('.tape-el[data-tape-id="tape-width"] svg');
  return Number(svg.getAttribute('width'));
}

describe('editor sheet stage', () => {
  test('sheet gets fixed reference size and mounted stage', () => {
    const { canvas } = openEditor();
    expect(canvas.style.width).toBe('700px');
    expect(canvas.style.height).toBe('466.6666666666667px');
    expect(canvas.style.position).toBe('absolute');
    expect(canvas.style.transform).toContain('scale(');
  });

  test('libero sheet follows the free size ratio', () => {
    const app = loadApp();
    const { window } = app;
    window.scrollTo = () => {};
    window.APP_STATE.tipo = 'libero';
    window.APP_STATE.freeMode = true;
    window.APP_STATE.freeSize = { w: 20, h: 10 };
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.editor.init();
    const canvas = window.document.getElementById('card-canvas');
    expect(canvas.style.width).toBe('1200px');
    expect(canvas.style.height).toBe('600px');
  });

  test('tape geometry ignores stage scale', () => {
    const app = openEditor();
    const fullSize = renderTapeWidth(app, 700, 466.67);
    const scaledSize = renderTapeWidth(app, 350, 233);
    expect(fullSize).toBeCloseTo(350, 3);
    expect(scaledSize).toBe(fullSize);
  });

  test('one click on the hand turns it on while a tool panel is open', () => {
    const { window, document } = loadApp({ width: 1100, height: 800 });
    window.scrollTo = () => {};
    const stageEl = document.getElementById('canvas-wrapper');
    Object.defineProperty(stageEl, 'clientWidth', { value: 1000, configurable: true });
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.editor.init();
    const panel = document.getElementById('panel-background');
    Object.defineProperty(panel, 'offsetWidth', { value: 320, configurable: true });
    document.querySelector('#toolbar .tool-btn[data-tool="background"]').click();
    expect(window.SheetStage.getInsets().right).toBe(336);
    for (let step = 0; step < 4; step += 1) window.SheetStage.zoomIn();
    const handButton = stageEl.querySelector('[data-zoom-action="pan"]');
    firePointer(handButton, 'pointerdown', { pointerType: 'mouse' });
    handButton.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    firePointer(handButton, 'pointerup', { pointerType: 'mouse' });
    handButton.dispatchEvent(new window.MouseEvent('mouseup', { bubbles: true, cancelable: true }));
    handButton.click();
    expect(panel.hidden).toBe(true);
    expect(window.SheetStage.getInsets().right).toBe(0);
    expect(window.SheetStage.isAtFit()).toBe(false);
    expect(handButton.getAttribute('aria-pressed')).toBe('true');
    expect(stageEl.classList.contains('pan-mode')).toBe(true);
  });

  test('export captures unscaled sheet', async () => {
    const { window, canvas } = openEditor('biglietto', { phoneStage: true });
    const transformBefore = canvas.style.transform;
    expect(transformBefore).toContain('scale(0.511');
    const transformsSeen = [];
    window.html2canvas = jest.fn(async () => {
      transformsSeen.push(canvas.style.transform);
      return { toDataURL: () => 'data:image/png;base64,AAAA' };
    });
    window.HTMLAnchorElement.prototype.click = () => {};
    await window.editor.exportPNG();
    expect(window.html2canvas).toHaveBeenCalledTimes(1);
    expect(transformsSeen[0]).toContain('scale(1)');
    expect(canvas.style.transform).toBe(transformBefore);
  });

  test('print neutralizes the sheet and restores it afterwards', () => {
    const { window, canvas } = openEditor('biglietto', { phoneStage: true });
    const transformBefore = canvas.style.transform;
    expect(transformBefore).toContain('scale(0.511');
    window.editor._prePrint();
    expect(canvas.style.transform).toContain('scale(1)');
    window.editor._postPrint();
    expect(canvas.style.transform).toBe(transformBefore);
  });

  function openDesktopPanel({ zoomSteps }) {
    const { window, document } = loadApp({ width: 1100, height: 800 });
    window.scrollTo = () => {};
    const stageEl = document.getElementById('canvas-wrapper');
    Object.defineProperty(stageEl, 'clientWidth', { value: 1000, configurable: true });
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.editor.init();
    const panel = document.getElementById('panel-background');
    Object.defineProperty(panel, 'offsetWidth', { value: 320, configurable: true });
    for (let step = 0; step < zoomSteps; step += 1) window.SheetStage.zoomIn();
    const handButton = stageEl.querySelector('[data-zoom-action="pan"]');
    handButton.click();
    document.querySelector('#toolbar .tool-btn[data-tool="background"]').click();
    expect(window.SheetStage.getInsets().right).toBe(336);
    return { window, panel, handButton };
  }

  function printSheet({ editor }) {
    editor._prePrint();
    editor._postPrint();
  }

  test('print with a tool panel open keeps the zoom and the hand', () => {
    const { window, panel, handButton } = openDesktopPanel({ zoomSteps: 4 });
    expect(handButton.getAttribute('aria-pressed')).toBe('true');
    const scaleBefore = window.SheetStage.getView().scale;
    printSheet(window);
    expect(panel.hidden).toBe(true);
    expect(window.SheetStage.getInsets().right).toBe(0);
    expect(window.SheetStage.getView().scale).toBe(scaleBefore);
    expect(handButton.getAttribute('aria-pressed')).toBe('true');
  });

  test('print with a tool panel open leaves a sheet at fit fitted', () => {
    const { window } = openDesktopPanel({ zoomSteps: 0 });
    printSheet(window);
    expect(window.SheetStage.getInsets().right).toBe(0);
    expect(window.SheetStage.isAtFit()).toBe(true);
  });

  test('print with the colour bar visible on the phone keeps the zoom', () => {
    const { window, document } = openEditor('biglietto', { phoneStage: true });
    document.querySelector('#toolbar .tool-btn[data-tool="color"]').click();
    document.querySelector('#panel-color .sheet-close').click();
    expect(document.getElementById('color-bar').hidden).toBe(false);
    for (let step = 0; step < 4; step += 1) window.SheetStage.zoomIn();
    const viewBefore = window.SheetStage.getView();
    printSheet(window);
    expect(document.getElementById('color-bar').hidden).toBe(true);
    expect(window.SheetStage.getView()).toEqual(viewBefore);
  });
});
