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
  const canvas = window.document.getElementById('card-canvas');
  canvas.getBoundingClientRect = () => canvasRect;
  return { ...app, canvas };
}

function openStep2({ tipo = 'invito' } = {}) {
  const app = loadApp();
  const { window } = app;
  window.THEME_KITS_READY = [];
  window.history.pushState({}, '', '/?kit=test');
  window.scrollTo = () => {};
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = null;
  window.wizard.goToStep(2);
  return app;
}

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function startEditorFromKitCard(age) {
  const app = openStep2();
  const { window, document } = app;
  click(window, document.querySelector('#step2 [data-kit-id="test"]'));
  window.APP_STATE.age = age;
  window.wizard.goToStep(3);
  document.getElementById('btn-start-editor').click();
  return app;
}

function tap(window, element) {
  firePointer(element, 'pointerdown', { clientX: 600, clientY: 70 });
  firePointer(element, 'pointerup', { clientX: 600, clientY: 70 });
}

function typeAndCommit(window, canvas, text, key = 'Enter') {
  const input = canvas.querySelector('input.badge-input');
  input.value = text;
  if (key === 'blur') {
    input.dispatchEvent(new window.Event('blur'));
    return;
  }
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }));
}

describe('age badge element', () => {
  let app;

  beforeEach(() => {
    app = openEditor();
  });

  test('addAgeBadge draws the number and the label in an svg', () => {
    const { window, canvas } = app;
    const badge = window.editor.addAgeBadge(5);
    const elements = canvas.querySelectorAll('.badge-el');
    expect(elements).toHaveLength(1);
    expect(elements[0].dataset.id).toBe(badge.id);
    const texts = [...elements[0].querySelectorAll('svg text')].map((node) => node.textContent);
    expect(texts).toEqual(['5', 'anni!']);
    expect(elements[0].querySelector('svg').getAttribute('viewBox')).toBe('0 0 100 100');
    const circle = elements[0].querySelector('svg circle');
    expect(circle.getAttribute('r')).toBe('44');
    expect(circle.getAttribute('stroke')).toBe('#fff');
    expect(circle.getAttribute('stroke-width')).toBe('6');
  });

  test('the circle uses the fallback color without a kit', () => {
    const { window, canvas } = app;
    window.editor.addAgeBadge(5);
    expect(canvas.querySelector('.badge-el circle').getAttribute('fill')).toBe('#5BC0EB');
  });

  test('the circle uses the kit accent and the text uses the card font', () => {
    const { window, canvas } = app;
    window.APP_STATE.kitId = 'test';
    window.APP_STATE.font = 'Pacifico';
    window.editor.addAgeBadge(5);
    const accent = window.ThemeKits.getKit('test').accent;
    expect(canvas.querySelector('.badge-el circle').getAttribute('fill')).toBe(accent);
    const numberText = canvas.querySelector('.badge-el text');
    expect(numberText.style.fontFamily).toContain('Pacifico');
    expect(numberText.getAttribute('font-size')).toBe('46');
    expect(canvas.querySelectorAll('.badge-el text')[1].getAttribute('font-size')).toBe('21');
  });

  test('the badge is stored with its geometry, a z on top of the sheet and an edit time', () => {
    const { window } = app;
    const before = Date.now();
    const expectedZ = window.LayerOrder.nextZ(window.APP_STATE);
    const badge = window.editor.addAgeBadge(5, { xPct: 20, yPct: 30, widthPct: 18 });
    expect(badge).toEqual(expect.objectContaining({
      value: 5, xPct: 20, yPct: 30, widthPct: 18, rotation: 0, z: expectedZ
    }));
    expect(badge.editedAt).toBeGreaterThanOrEqual(before);
    expect(window.APP_STATE.badges).toEqual([badge]);
  });

  test('a new badge stacks above every element', () => {
    const { window } = app;
    window.editor.addSticker('A');
    window.APP_STATE.letterings = [{ id: 'lt_1', z: 60 }];
    const first = window.editor.addAgeBadge(5);
    expect(first.z).toBe(61);
    const second = window.editor.addAgeBadge(6);
    expect(second.z).toBe(62);
    window.editor.addSticker('B');
    expect(window.APP_STATE.stickers[1].z).toBe(63);
    expect(app.canvas.querySelector(`.badge-el[data-id="${second.id}"]`).style.zIndex).toBe('62');
  });

  test('a selected badge shows the corner handles in the selection layer, none inside the badge', () => {
    const { window, canvas } = app;
    window.editor.addAgeBadge(5);
    const layer = window.document.getElementById('selection-layer');
    expect(layer.querySelectorAll('.layer-handle')).toHaveLength(4);
    expect(layer.querySelector('.layer-rotate-handle')).not.toBeNull();
    expect(layer.querySelector('.layer-delete-btn')).not.toBeNull();
    expect(canvas.querySelector('.badge-el .layer-handle, .badge-el .layer-delete-btn')).toBeNull();
  });

  test('print and export show no selection mark on a badge: only the hidden selection layer draws it', () => {
    const printCss = readCss('print');
    expect(readCss('canvas')).not.toMatch(/\.badge-el\.selected/);
    expect(printCss).toMatch(/body\.exporting-png #selection-layer\s*\{\s*display:\s*none\s*!important/);
    expect(printCss).toMatch(/body\.printing #selection-layer\s*\{\s*display:\s*none\s*!important/);
  });

  test('the delete button removes the badge from the state and the canvas', () => {
    const { window, canvas } = app;
    window.editor.addAgeBadge(5);
    window.document.querySelector('#selection-layer .layer-delete-btn').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(canvas.querySelectorAll('.badge-el')).toHaveLength(0);
    expect(window.APP_STATE.badges).toEqual([]);
  });

  test('dragging the body moves the badge and takes one undo snapshot', () => {
    const { window, canvas } = app;
    const badge = window.editor.addAgeBadge(5, { xPct: 50, yPct: 50, widthPct: 16 });
    const element = canvas.querySelector('.badge-el');
    const snapshotsBefore = window.APP_STATE.undoStack.length;
    firePointer(element, 'pointerdown', { clientX: 350, clientY: 233 });
    firePointer(element, 'pointermove', { clientX: 420, clientY: 233 });
    firePointer(element, 'pointermove', { clientX: 490, clientY: 233 });
    firePointer(element, 'pointerup', { clientX: 490, clientY: 233 });
    expect(badge.xPct).toBeCloseTo(70, 5);
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore + 1);
    expect(canvas.querySelector('.badge-el input')).toBeNull();
    expect(canvas.querySelector('input.badge-input')).toBeNull();
    window.editor.undo();
    expect(window.APP_STATE.badges[0].xPct).toBe(50);
  });

  test('a tap opens a number input limited to 1..99', () => {
    const { window, canvas } = app;
    window.editor.addAgeBadge(5);
    tap(window, canvas.querySelector('.badge-el'));
    const input = canvas.querySelector('input.badge-input');
    expect(input).not.toBeNull();
    expect(input.type).toBe('number');
    expect(input.min).toBe('1');
    expect(input.max).toBe('99');
    expect(input.value).toBe('5');
  });

  describe('bucket on the badge', () => {
    function useBucket(window, color) {
      const colorTool = window.tools.color;
      colorTool.active = true;
      colorTool.activeTab = 'bucket';
      colorTool._attachBucketHandler();
      window.APP_STATE.currentColor = color;
    }

    function bucketTap(window, element) {
      tap(window, element);
      click(window, element);
    }

    test('colours the circle, stores the colour and opens no number input', () => {
      const { window, canvas } = app;
      const badge = window.editor.addAgeBadge(5);
      useBucket(window, '#1E5F3F');
      bucketTap(window, canvas.querySelector('.badge-el'));
      expect(canvas.querySelector('input.badge-input')).toBeNull();
      expect(canvas.querySelector('.badge-el circle').getAttribute('fill')).toBe('#1E5F3F');
      expect(window.APP_STATE.coloredZones[`${badge.id}-fill`]).toBe('#1E5F3F');
    });

    test('a light colour turns the badge texts dark, a dark one keeps them white', () => {
      const { window, canvas } = app;
      window.editor.addAgeBadge(5);
      useBucket(window, '#FFD93D');
      bucketTap(window, canvas.querySelector('.badge-el'));
      const fills = () => [...canvas.querySelectorAll('.badge-el text')].map((text) => text.getAttribute('fill'));
      expect(fills()).toEqual(['#2b2a3a', '#2b2a3a']);
      useBucket(window, '#1E5F3F');
      bucketTap(window, canvas.querySelector('.badge-el'));
      expect(fills()).toEqual(['#fff', '#fff']);
    });

    test('the colour survives a redraw and undo restores the previous one', () => {
      const { window, canvas } = app;
      window.editor.addAgeBadge(5);
      const accent = canvas.querySelector('.badge-el circle').getAttribute('fill');
      useBucket(window, '#1E5F3F');
      bucketTap(window, canvas.querySelector('.badge-el'));
      window.editor.renderBadges();
      expect(canvas.querySelector('.badge-el circle').getAttribute('fill')).toBe('#1E5F3F');
      window.editor.undo();
      expect(canvas.querySelector('.badge-el circle').getAttribute('fill')).toBe(accent);
    });
  });

  test('Enter commits a valid age and bumps editedAt, an invalid one keeps the value', () => {
    const { window, canvas } = app;
    const badge = window.editor.addAgeBadge(5);
    const createdAt = badge.editedAt;
    const clock = jest.spyOn(window.Date, 'now').mockReturnValue(createdAt + 5000);
    tap(window, canvas.querySelector('.badge-el'));
    typeAndCommit(window, canvas, '12');
    expect(canvas.querySelector('input.badge-input')).toBeNull();
    expect(window.APP_STATE.badges[0].value).toBe(12);
    expect(window.APP_STATE.badges[0].editedAt).toBe(createdAt + 5000);
    expect(canvas.querySelector('.badge-el text').textContent).toBe('12');

    clock.mockReturnValue(createdAt + 9000);
    tap(window, canvas.querySelector('.badge-el'));
    typeAndCommit(window, canvas, 'abc');
    expect(window.APP_STATE.badges[0].value).toBe(12);
    expect(window.APP_STATE.badges[0].editedAt).toBe(createdAt + 5000);
    expect(canvas.querySelector('.badge-el text').textContent).toBe('12');
    clock.mockRestore();
  });

  test('blur commits and Escape discards', () => {
    const { window, canvas } = app;
    window.editor.addAgeBadge(5);
    tap(window, canvas.querySelector('.badge-el'));
    typeAndCommit(window, canvas, '8', 'blur');
    expect(window.APP_STATE.badges[0].value).toBe(8);
    tap(window, canvas.querySelector('.badge-el'));
    typeAndCommit(window, canvas, '30', 'Escape');
    expect(window.APP_STATE.badges[0].value).toBe(8);
    expect(canvas.querySelector('input.badge-input')).toBeNull();
  });

  test('out of range ages are rejected', () => {
    const { window, canvas } = app;
    window.editor.addAgeBadge(5);
    tap(window, canvas.querySelector('.badge-el'));
    typeAndCommit(window, canvas, '100');
    expect(window.APP_STATE.badges[0].value).toBe(5);
    tap(window, canvas.querySelector('.badge-el'));
    typeAndCommit(window, canvas, '0');
    expect(window.APP_STATE.badges[0].value).toBe(5);
  });

  test('each edit is one undo step and undo restores the previous number and re-renders it', () => {
    const { window, canvas } = app;
    window.editor.addAgeBadge(5);
    tap(window, canvas.querySelector('.badge-el'));
    typeAndCommit(window, canvas, '12');
    expect(window.APP_STATE.badges[0].value).toBe(12);
    window.editor.undo();
    expect(window.APP_STATE.badges[0].value).toBe(5);
    expect(canvas.querySelector('.badge-el text').textContent).toBe('5');
    window.editor.redo();
    expect(window.APP_STATE.badges[0].value).toBe(12);
    expect(canvas.querySelector('.badge-el text').textContent).toBe('12');
  });

  test('undo after add removes the badge and undo after delete brings it back', () => {
    const { window, canvas } = app;
    const badge = window.editor.addAgeBadge(5);
    window.editor.undo();
    expect(window.APP_STATE.badges).toEqual([]);
    expect(canvas.querySelectorAll('.badge-el')).toHaveLength(0);
    window.editor.redo();
    expect(window.APP_STATE.badges).toEqual([badge]);
    expect(canvas.querySelectorAll('.badge-el')).toHaveLength(1);
    window.document.querySelector('#selection-layer .layer-delete-btn').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(canvas.querySelectorAll('.badge-el')).toHaveLength(0);
    window.editor.undo();
    expect(window.APP_STATE.badges).toEqual([badge]);
    expect(canvas.querySelectorAll('.badge-el')).toHaveLength(1);
  });

  test('a draft or template without badges opens with an empty list and no badge element', () => {
    const { window, canvas } = app;
    expect(window.APP_STATE.badges).toEqual([]);
    expect(canvas.querySelectorAll('.badge-el')).toHaveLength(0);
  });
});

describe('age badge placement from the wizard', () => {
  test('a kit card with an age shows one badge at the recipe placement', () => {
    const { window, document } = startEditorFromKitCard(6);
    const placement = window.ThemeKits.RECIPES.invito.badge;
    const elements = document.querySelectorAll('#card-canvas .badge-el');
    expect(elements).toHaveLength(1);
    expect([...elements[0].querySelectorAll('text')].map((node) => node.textContent)).toEqual(['6', 'anni!']);
    expect(window.APP_STATE.badges).toHaveLength(1);
    expect(window.APP_STATE.badges[0]).toEqual(expect.objectContaining({
      value: 6, xPct: placement.xPct, yPct: placement.yPct, widthPct: placement.widthPct
    }));
  });

  test('a kit card without an age shows no badge', () => {
    const { window, document } = startEditorFromKitCard(null);
    expect(document.querySelectorAll('#card-canvas .badge-el')).toHaveLength(0);
    expect(window.APP_STATE.badges).toEqual([]);
  });

  test('going back to the wizard and into the editor again does not duplicate the badge', () => {
    const { window, document } = startEditorFromKitCard(6);
    window.wizard.goToStep(3);
    document.getElementById('btn-start-editor').click();
    expect(document.querySelectorAll('#card-canvas .badge-el')).toHaveLength(1);
    expect(window.APP_STATE.badges).toHaveLength(1);
  });

  test('switching from a kit card to a normal card drops the badge', () => {
    const { window, document } = startEditorFromKitCard(6);
    window.wizard.goToStep(2);
    click(window, document.querySelector('#step2 .template-card:not([data-kit-id])'));
    window.wizard.goToStep(3);
    document.getElementById('btn-start-editor').click();
    expect(document.querySelectorAll('#card-canvas .badge-el')).toHaveLength(0);
    expect(window.APP_STATE.badges).toEqual([]);
  });
});
