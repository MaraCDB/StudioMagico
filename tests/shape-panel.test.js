const { loadApp } = require('./helpers/load-app');

function openEditor() {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  return { ...app, document: window.document };
}

function openShapePanel(document) {
  document.querySelector('#toolbar .tool-btn[data-tool="shape"]').click();
  return document.getElementById('panel-shape');
}

function group(panel, control) {
  return panel.querySelector(`.shape-color-group[data-shape-control="${control}"]`);
}

function slider(panel, control) {
  return panel.querySelector(`input[data-shape-control="${control}"]`);
}

function fireSlider(target, type, value) {
  if (value !== undefined) target.value = String(value);
  target.dispatchEvent(new target.ownerDocument.defaultView.Event(type, { bubbles: true }));
}

describe('Forme panel: selected shape controls', () => {
  let app;
  let panel;

  beforeEach(() => {
    app = openEditor();
    panel = openShapePanel(app.document);
  });

  test('with no selection the block is hidden and the grid heading offers a first shape', () => {
    expect(panel.hidden).toBe(false);
    expect(panel.querySelector('.shape-selected-block').hidden).toBe(true);
    expect(panel.querySelector('.shape-grid-title').textContent).toBe('Scegli una forma');
  });

  test('picking a shape keeps the panel open and shows the block; an outside tap closes it', () => {
    panel.querySelector('.shape-pick[data-shape="rettangolo"]').click();
    expect(panel.hidden).toBe(false);
    expect(panel.querySelector('.shape-selected-block').hidden).toBe(false);
    expect(panel.querySelector('.shape-grid-title').textContent).toBe('Aggiungi una forma');
    app.document.getElementById('card-canvas').click();
    expect(panel.hidden).toBe(true);
  });

  test('block titles use the plain words from the spec', () => {
    panel.querySelector('.shape-pick[data-shape="cerchio"]').click();
    const text = panel.querySelector('.shape-selected-block').textContent;
    ['Forma selezionata', 'Interno', 'Bordo', 'Spessore del bordo', 'Angoli arrotondati'].forEach(title => {
      expect(text).toContain(title);
    });
  });

  test('the corner slider is hidden for a circle and shown for a rectangle', () => {
    panel.querySelector('.shape-pick[data-shape="cerchio"]').click();
    expect(slider(panel, 'cornerRadius').closest('.panel-section').hidden).toBe(true);
    panel.querySelector('.shape-pick[data-shape="rettangolo"]').click();
    expect(slider(panel, 'cornerRadius').closest('.panel-section').hidden).toBe(false);
  });

  test('an Interno swatch sets the fill and a bucket fill shows as selected after syncPanel', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="cerchio"]').click();
    const id = window.APP_STATE.selectedShapeId;
    group(panel, 'fill').querySelector('.color-swatch-big[data-color="#FF3B5C"]').click();
    expect(window.APP_STATE.coloredZones[id]).toBe('#FF3B5C');
    expect(group(panel, 'fill').querySelector('.selected').dataset.color).toBe('#FF3B5C');
    window.editor.colorZone(id, '#3498DB');
    window.tools.shape.syncPanel();
    expect(group(panel, 'fill').querySelector('.selected').dataset.color).toBe('#3498DB');
  });

  test('a Bordo swatch changes the stroke and is one undo step', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="cerchio"]').click();
    const id = window.APP_STATE.selectedShapeId;
    const steps = window.APP_STATE.undoStack.length;
    group(panel, 'stroke').querySelector('.color-swatch-big[data-color="#2ECC71"]').click();
    expect(window.editor.getShape(id).stroke).toBe('#2ECC71');
    expect(window.APP_STATE.undoStack.length).toBe(steps + 1);
  });

  test('Nessuno on Interno disables Nessuno on Bordo, and the other way round', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="cerchio"]').click();
    const fillNone = group(panel, 'fill').querySelector('.shape-none');
    const strokeNone = group(panel, 'stroke').querySelector('.shape-none');
    expect(fillNone.disabled).toBe(false);
    expect(strokeNone.disabled).toBe(false);
    fillNone.click();
    expect(strokeNone.disabled).toBe(true);
    expect(fillNone.disabled).toBe(false);
    group(panel, 'fill').querySelector('.color-swatch-big[data-color="#FFFFFF"]').click();
    strokeNone.click();
    expect(fillNone.disabled).toBe(true);
    expect(window.editor.getShape(window.APP_STATE.selectedShapeId).stroke).toBe('none');
  });

  test('a slider gesture records one undo step', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="rettangolo"]').click();
    const id = window.APP_STATE.selectedShapeId;
    const steps = window.APP_STATE.undoStack.length;
    const widthSlider = slider(panel, 'strokeWidth');
    fireSlider(widthSlider, 'pointerdown');
    fireSlider(widthSlider, 'input', 4);
    fireSlider(widthSlider, 'input', 6);
    fireSlider(widthSlider, 'input', 9);
    fireSlider(widthSlider, 'change');
    expect(window.editor.getShape(id).strokeWidth).toBe(9);
    expect(window.APP_STATE.undoStack.length).toBe(steps + 1);
    window.editor.undo();
    expect(window.editor.getShape(id).strokeWidth).toBe(2);
  });

  test('a second gesture opens its own undo step', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="rettangolo"]').click();
    const steps = window.APP_STATE.undoStack.length;
    const cornerSlider = slider(panel, 'cornerRadius');
    fireSlider(cornerSlider, 'pointerdown');
    fireSlider(cornerSlider, 'input', 10);
    fireSlider(cornerSlider, 'change');
    fireSlider(cornerSlider, 'pointerdown');
    fireSlider(cornerSlider, 'input', 30);
    fireSlider(cornerSlider, 'change');
    expect(window.APP_STATE.undoStack.length).toBe(steps + 2);
  });

  test('a drag that ends on its starting value sends no change and the next gesture still records one step', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="rettangolo"]').click();
    const id = window.APP_STATE.selectedShapeId;
    const steps = window.APP_STATE.undoStack.length;
    const widthSlider = slider(panel, 'strokeWidth');
    fireSlider(widthSlider, 'pointerdown');
    fireSlider(widthSlider, 'input', 7);
    fireSlider(widthSlider, 'input', 2);
    fireSlider(widthSlider, 'pointerdown');
    fireSlider(widthSlider, 'input', 5);
    fireSlider(widthSlider, 'input', 8);
    fireSlider(widthSlider, 'change');
    expect(window.APP_STATE.undoStack.length).toBe(steps + 2);
    window.editor.undo();
    expect(window.editor.getShape(id).strokeWidth).toBe(2);
  });

  test('a keyboard step after an unfinished gesture records its own undo step', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="rettangolo"]').click();
    const steps = window.APP_STATE.undoStack.length;
    const widthSlider = slider(panel, 'strokeWidth');
    fireSlider(widthSlider, 'pointerdown');
    fireSlider(widthSlider, 'input', 7);
    fireSlider(widthSlider, 'keydown');
    fireSlider(widthSlider, 'input', 8);
    expect(window.APP_STATE.undoStack.length).toBe(steps + 2);
  });

  test('a gesture left open on one shape never swallows the undo step of another shape', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="rettangolo"]').click();
    const widthSlider = slider(panel, 'strokeWidth');
    fireSlider(widthSlider, 'pointerdown');
    fireSlider(widthSlider, 'input', 7);
    panel.querySelector('.shape-pick[data-shape="cerchio"]').click();
    const secondId = window.APP_STATE.selectedShapeId;
    const steps = window.APP_STATE.undoStack.length;
    fireSlider(widthSlider, 'input', 9);
    expect(window.APP_STATE.undoStack.length).toBe(steps + 1);
    window.editor.undo();
    expect(window.editor.getShape(secondId).strokeWidth).toBe(2);
  });

  test('clicking the swatch that is already selected records no undo step', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="cerchio"]').click();
    const swatch = group(panel, 'fill').querySelector('.color-swatch-big[data-color="#FF3B5C"]');
    swatch.click();
    const steps = window.APP_STATE.undoStack.length;
    swatch.click();
    expect(window.APP_STATE.undoStack.length).toBe(steps);
  });

  test('a shape selected before the panel opens shows the block and hides the corner slider for a circle', () => {
    const { window, document } = app;
    document.querySelector('#toolbar .tool-btn[data-tool="shape"]').click();
    expect(panel.hidden).toBe(true);
    window.editor.addShape('cerchio');
    openShapePanel(document);
    expect(panel.hidden).toBe(false);
    expect(panel.querySelector('.shape-selected-block').hidden).toBe(false);
    expect(slider(panel, 'cornerRadius').closest('.panel-section').hidden).toBe(true);
  });

  test('deleting the shape hides the block', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="cerchio"]').click();
    window.editor._removeShape(window.APP_STATE.selectedShapeId);
    expect(panel.querySelector('.shape-selected-block').hidden).toBe(true);
    expect(panel.querySelector('.shape-grid-title').textContent).toBe('Scegli una forma');
  });

  test('undo of the shape insertion hides the block, redo shows it again', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="cerchio"]').click();
    window.editor.undo();
    expect(panel.querySelector('.shape-selected-block').hidden).toBe(true);
    window.editor.redo();
    expect(panel.querySelector('.shape-selected-block').hidden).toBe(false);
  });

  test('undo of a colour change refreshes the controls', () => {
    const { window } = app;
    panel.querySelector('.shape-pick[data-shape="cerchio"]').click();
    group(panel, 'fill').querySelector('.color-swatch-big[data-color="#FF3B5C"]').click();
    window.editor.undo();
    expect(group(panel, 'fill').querySelector('.selected').dataset.color).toBe('#FFFFFF');
  });
});

describe('shape editing guards', () => {
  let app;

  beforeEach(() => {
    app = openEditor();
    app.window.editor.addShape('cerchio');
  });

  test('updateShape with a patch that changes nothing records no undo step', () => {
    const { window } = app;
    const { id, strokeWidth } = window.APP_STATE.shapes[0];
    const steps = window.APP_STATE.undoStack.length;
    window.editor.updateShape(id, { strokeWidth });
    window.editor.updateShape(id, { strokeWidth: 99 });
    window.editor.updateShape(id, { strokeWidth: 99 });
    expect(window.APP_STATE.undoStack.length).toBe(steps + 1);
  });

  test('colorZone refuses a none fill while the border is none', () => {
    const { window } = app;
    const { id } = window.APP_STATE.shapes[0];
    window.editor.updateShape(id, { stroke: 'none' });
    const steps = window.APP_STATE.undoStack.length;
    window.editor.colorZone(id, 'none');
    expect(window.APP_STATE.coloredZones[id]).not.toBe('none');
    expect(window.APP_STATE.undoStack.length).toBe(steps);
  });

  test('selecting a tape deselects the shape and hides the selection layer', () => {
    const { window, document } = app;
    window.editor.addShape('quadrato');
    expect(window.APP_STATE.selectedShapeId).not.toBeNull();
    window.tools.tape._selectTape('tp_missing', 10, 10);
    expect(window.APP_STATE.selectedShapeId).toBeNull();
    expect(document.getElementById('selection-layer').hidden).toBe(true);
  });
});
