const { loadApp } = require('./helpers/load-app');

function openEditor(tipo, { freeSize, orientation } = {}) {
  const app = loadApp();
  const { window } = app;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = tipo;
  if (tipo === 'libero') {
    window.APP_STATE.freeMode = true;
    window.APP_STATE.freeSize = freeSize;
  }
  window.APP_STATE.template = tipo === 'colora'
    ? { ...window.TEMPLATES.biglietto[0], orientation }
    : window.TEMPLATES[tipo === 'libero' ? 'biglietto' : tipo][0];
  window.editor.init();
  return { ...app, canvas: window.document.getElementById('card-canvas') };
}

function reopen(app, tipo, orientation) {
  app.window.APP_STATE.tipo = tipo;
  app.window.APP_STATE.template = tipo === 'colora'
    ? { ...app.window.TEMPLATES.biglietto[0], orientation }
    : app.window.TEMPLATES[tipo][0];
  app.window.editor.init();
}

function pageStyle(document) {
  return document.getElementById('print-page-style').textContent;
}

function cropFrames(document) {
  return document.querySelectorAll('#print-crop-marks');
}

function printScale(canvas) {
  return Number(canvas.style.getPropertyValue('--print-scale'));
}

describe('print layout in the editor', () => {
  test('page style follows the format', () => {
    const app = openEditor('striscione');
    expect(pageStyle(app.document)).toContain('size: A4 landscape');
    reopen(app, 'certificato');
    expect(pageStyle(app.document)).toContain('size: A4 portrait');
  });

  test('libero page orientation follows its shape', () => {
    const app = openEditor('libero', { freeSize: { w: 10, h: 20 } });
    expect(pageStyle(app.document)).toContain('size: A4 portrait');
  });

  test('opening the editor scales the sheet and adds crop marks', () => {
    const { window, document, canvas } = openEditor('biglietto');
    expect(printScale(canvas)).toBeCloseTo(window.SheetStage.printLayout('biglietto').scale, 4);
    const frames = cropFrames(document);
    expect(frames).toHaveLength(1);
    expect(frames[0].parentElement.id).toBe('canvas-wrapper');
    expect(frames[0].style.width).toBe('150mm');
    expect(frames[0].style.height).toBe('100mm');
    expect(frames[0].children).toHaveLength(4);
  });

  test('printing leaves the scale and the crop marks untouched', () => {
    const { window, document, canvas } = openEditor('biglietto');
    const frameBefore = document.getElementById('print-crop-marks');
    const scaleBefore = printScale(canvas);
    window.editor._prePrint();
    window.editor._postPrint();
    expect(printScale(canvas)).toBe(scaleBefore);
    expect(cropFrames(document)).toHaveLength(1);
    expect(document.getElementById('print-crop-marks')).toBe(frameBefore);
  });

  test('reopening with another format replaces the frame and the scale', () => {
    const app = openEditor('biglietto');
    const scaleBefore = printScale(app.canvas);
    reopen(app, 'striscione');
    const frames = cropFrames(app.document);
    expect(frames).toHaveLength(1);
    expect(frames[0].style.width).toBe('280mm');
    expect(frames[0].style.height).toBe('70mm');
    expect(printScale(app.canvas)).toBeCloseTo(app.window.SheetStage.printLayout('striscione').scale, 4);
    expect(printScale(app.canvas)).not.toBeCloseTo(scaleBefore, 4);
  });

  test('colora prints without crop marks', () => {
    const app = openEditor('biglietto');
    reopen(app, 'colora', 'landscape');
    expect(cropFrames(app.document)).toHaveLength(0);
    expect(printScale(app.canvas)).toBeCloseTo(
      app.window.SheetStage.printLayout('colora', { orientation: 'landscape' }).scale,
      4
    );
  });
});
