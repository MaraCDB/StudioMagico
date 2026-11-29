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

function reopen(app, tipo) {
  app.window.APP_STATE.tipo = tipo;
  app.window.APP_STATE.template = app.window.TEMPLATES[tipo][0];
  app.window.editor.init();
}

function pageStyle(document) {
  return document.getElementById('print-page-style').textContent;
}

function cropFrames(document) {
  return document.querySelectorAll('#print-crop-marks');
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

  test('print scales the sheet and adds crop marks', () => {
    const { window, document, canvas } = openEditor('biglietto');
    window.editor._prePrint();
    const expectedScale = window.SheetStage.printLayout('biglietto').scale;
    expect(Number(canvas.style.getPropertyValue('--print-scale'))).toBeCloseTo(expectedScale, 4);
    const frame = document.getElementById('print-crop-marks');
    expect(frame.parentElement.id).toBe('canvas-wrapper');
    expect(frame.style.width).toBe('150mm');
    expect(frame.style.height).toBe('100mm');
    expect(frame.children).toHaveLength(4);
    window.editor._postPrint();
    expect(canvas.style.getPropertyValue('--print-scale')).toBe('');
    expect(cropFrames(document)).toHaveLength(0);
  });

  test('colora prints without crop marks', () => {
    const { window, document, canvas } = openEditor('colora', { orientation: 'landscape' });
    window.editor._prePrint();
    expect(canvas.style.getPropertyValue('--print-scale')).not.toBe('');
    expect(cropFrames(document)).toHaveLength(0);
    window.editor._postPrint();
  });

  test('second print cycle leaves one crop frame', () => {
    const { window, document } = openEditor('biglietto');
    window.editor._prePrint();
    window.editor._postPrint();
    window.editor._prePrint();
    window.editor._postPrint();
    window.editor._prePrint();
    expect(cropFrames(document)).toHaveLength(1);
    window.editor._postPrint();
  });
});
