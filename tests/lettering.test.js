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

function layerControl(window, selector) {
  return window.document.querySelector(`#selection-layer ${selector}`);
}

function tap(element) {
  firePointer(element, 'pointerdown', { clientX: 350, clientY: 233 });
  firePointer(element, 'pointerup', { clientX: 350, clientY: 233 });
}

function typeAndCommit(window, canvas, text, key = 'Enter') {
  const input = canvas.querySelector('input.lettering-input');
  input.value = text;
  if (key === 'blur') {
    input.dispatchEvent(new window.Event('blur'));
    return;
  }
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }));
}

describe('lettering stickers', () => {
  let app;

  beforeEach(() => {
    app = openEditor();
  });

  test('the state starts with an empty lettering list', () => {
    expect(app.window.APP_STATE.letterings).toEqual([]);
    expect(app.canvas.querySelectorAll('.lettering-el')).toHaveLength(0);
  });

  test('a ribbon shows its text and fills with palette[1] of the active kit', () => {
    const { window, canvas } = app;
    window.APP_STATE.kitId = 'unicorn';
    const lettering = window.editor.addLettering('Evviva!', 'ribbon', 1);
    const element = canvas.querySelector('.lettering-el[data-style="ribbon"]');
    expect(element).not.toBeNull();
    expect(element.dataset.id).toBe(lettering.id);
    expect(element.querySelector('svg text').textContent).toBe('Evviva!');
    expect(element.querySelector('svg .lettering-shape').getAttribute('fill'))
      .toBe(window.ThemeKits.getKit('unicorn').palette[1]);
  });

  test('the colour index wraps over the five palette colours', () => {
    const { window, canvas } = app;
    window.APP_STATE.kitId = 'unicorn';
    window.editor.addLettering('Ciao', 'ribbon', 7);
    expect(canvas.querySelector('.lettering-shape').getAttribute('fill'))
      .toBe(window.ThemeKits.getKit('unicorn').palette[2]);
  });

  test('without a kit the birthday palette is used', () => {
    const { window, canvas } = app;
    window.editor.addLettering('Ciao', 'pill', 2);
    expect(canvas.querySelector('.lettering-shape').getAttribute('fill'))
      .toBe(window.ThemeKits.getKit('birthday').palette[2]);
  });

  test('ribbon and pill draw different shapes and fonts, both with white text', () => {
    const { window, canvas } = app;
    window.editor.addLettering('Uno', 'ribbon', 0);
    window.editor.addLettering('Due', 'pill', 0);
    const ribbon = canvas.querySelector('[data-style="ribbon"]');
    const pill = canvas.querySelector('[data-style="pill"]');
    expect(ribbon.querySelector('path').getAttribute('d'))
      .not.toBe(pill.querySelector('path').getAttribute('d'));
    expect(ribbon.querySelector('text').getAttribute('fill')).toBe('#fff');
    expect(pill.querySelector('text').getAttribute('fill')).toBe('#fff');
    expect(ribbon.querySelector('text').style.fontFamily).toContain('Fredoka');
    expect(pill.querySelector('text').style.fontFamily).toContain('Pacifico');
  });

  test('a saved lettering with the old bubble style opens as a pill', () => {
    const { window, canvas } = app;
    window.APP_STATE.letterings = [{
      id: 'lt_old', text: 'Evviva!', style: 'bubble', colorIndex: 0, xPct: 50, yPct: 50, widthPct: 40, rotation: 0, z: 1
    }];
    window.editor.renderLetterings();
    const element = canvas.querySelector('.lettering-el[data-id="lt_old"]');
    expect(element.dataset.style).toBe('pill');
    expect(element.querySelector('text').style.fontFamily).toContain('Pacifico');
  });

  test.each([
    ['unicorn', 3],
    ['animals', 2],
    ['animals', 3]
  ])('%s colour %i is light, so the text turns dark on both shapes', (kitId, colorIndex) => {
    const { window, canvas } = app;
    window.APP_STATE.kitId = kitId;
    window.editor.addLettering('Ciao', 'ribbon', colorIndex);
    window.editor.addLettering('Ciao', 'pill', colorIndex);
    const shapes = [...canvas.querySelectorAll('.lettering-el')];
    expect(shapes).toHaveLength(2);
    shapes.forEach(element => {
      expect(element.querySelector('text').getAttribute('fill')).toBe('#2b2a3a');
      expect(element.querySelector('.lettering-shape').getAttribute('stroke')).toBe('#fff');
    });
  });

  test.each([
    ['birthday', 0],
    ['christmas', 0]
  ])('%s colour %i is dark enough to keep white text', (kitId, colorIndex) => {
    const { window, canvas } = app;
    window.APP_STATE.kitId = kitId;
    window.editor.addLettering('Ciao', 'ribbon', colorIndex);
    expect(canvas.querySelector('.lettering-el text').getAttribute('fill')).toBe('#fff');
  });

  test.each(['ribbon', 'pill'])('a long %s phrase keeps the font size and grows the banner instead', (style) => {
    const { window, canvas } = app;
    const shortLettering = window.editor.addLettering('Ciao', style, 0);
    const longLettering = window.editor.addLettering('Buon compleanno!', style, 0);
    const [shortElement, longElement] = [...canvas.querySelectorAll('.lettering-el')];
    const viewWidth = element => Number(element.querySelector('svg').getAttribute('viewBox').split(' ')[2]);
    const [shortText, longText] = [shortElement, longElement].map(element => element.querySelector('text'));
    expect(longText.getAttribute('font-size')).toBe(shortText.getAttribute('font-size'));
    [shortText, longText].forEach(textNode => {
      expect(textNode.hasAttribute('textLength')).toBe(false);
      expect(textNode.hasAttribute('lengthAdjust')).toBe(false);
    });
    expect(viewWidth(shortElement)).toBe(200);
    expect(viewWidth(longElement)).toBeGreaterThan(200);
    expect(Number(longText.getAttribute('x'))).toBe(viewWidth(longElement) / 2);
    const longPathEnd = style === 'pill' ? viewWidth(longElement) - 30 : viewWidth(longElement);
    expect(longElement.querySelector('.lettering-shape').getAttribute('d')).toContain(`H${longPathEnd} `);
    expect(shortLettering.widthPct).toBe(40);
    expect(longLettering.widthPct / viewWidth(longElement)).toBeCloseTo(shortLettering.widthPct / viewWidth(shortElement));
    expect(longElement.style.width).toBe(longLettering.widthPct + '%');
  });

  test('a very long phrase stops growing at 90% of the card width', () => {
    const { window } = app;
    const lettering = window.editor.addLettering('Tanti auguri di buon compleanno amore!!', 'ribbon', 0);
    expect(lettering.widthPct).toBe(90);
  });

  test('the banner width comes from the canvas measure once the font is loaded', () => {
    const { window, canvas } = app;
    const fontsUsed = [];
    window.HTMLCanvasElement.prototype.getContext = () => ({
      font: '',
      measureText(text) {
        fontsUsed.push(this.font);
        return { width: text.length * 20 };
      }
    });
    Object.defineProperty(window.document, 'fonts', { configurable: true, value: { check: () => true } });
    window.editor.addLettering('Ciao Ciao!', 'ribbon', 0);
    expect(canvas.querySelector('.lettering-el svg').getAttribute('viewBox')).toBe('0 0 252 60');
    expect(fontsUsed[0]).toBe("700 26px 'Fredoka', 'Baloo 2', sans-serif");
  });

  test('init preloads the ribbon and pill fonts', () => {
    const { window } = app;
    const loadedFonts = [];
    Object.defineProperty(window.document, 'fonts', {
      configurable: true,
      value: { check: () => false, load: font => { loadedFonts.push(font); return Promise.resolve([]); } }
    });
    window.editor.init();
    expect(loadedFonts).toEqual([
      "700 26px 'Fredoka', 'Baloo 2', sans-serif",
      "700 24px 'Pacifico', cursive"
    ]);
  });

  test('the lettering is stored with its geometry and a z on top of the sheet', () => {
    const { window } = app;
    const expectedZ = window.LayerOrder.nextZ(window.APP_STATE);
    const lettering = window.editor.addLettering('Evviva!', 'ribbon', 1);
    expect(lettering).toEqual(expect.objectContaining({
      text: 'Evviva!', style: 'ribbon', colorIndex: 1, xPct: 50, yPct: 50, rotation: 0, z: expectedZ
    }));
    expect(lettering.widthPct).toBeGreaterThan(0);
    expect(window.APP_STATE.letterings).toEqual([lettering]);
  });

  test('a new lettering stacks above every element', () => {
    const { window, canvas } = app;
    window.editor.addSticker('A');
    window.APP_STATE.badges = [{ id: 'bd_1', z: 60 }];
    const first = window.editor.addLettering('Uno', 'ribbon', 0);
    expect(first.z).toBe(61);
    const second = window.editor.addLettering('Due', 'pill', 0);
    expect(second.z).toBe(62);
    expect(canvas.querySelector(`.lettering-el[data-id="${second.id}"]`).style.zIndex).toBe('62');
  });

  test('a new lettering is selected and shows the corner handles in the selection layer', () => {
    const { window, canvas } = app;
    const lettering = window.editor.addLettering('Uno', 'ribbon', 0);
    const element = canvas.querySelector('.lettering-el');
    expect(window.APP_STATE.selectedLetteringId).toBe(lettering.id);
    expect(element.classList.contains('selected')).toBe(true);
    const layer = window.document.getElementById('selection-layer');
    expect(layer.querySelectorAll('.layer-handle')).toHaveLength(4);
    expect(layer.querySelector('.layer-rotate-handle')).not.toBeNull();
    expect(layer.querySelector('.layer-delete-btn')).not.toBeNull();
    expect(element.querySelector('.layer-handle, .layer-delete-btn')).toBeNull();
  });

  test('clicking the empty canvas deselects the lettering', () => {
    const { window, canvas } = app;
    window.editor.addLettering('Uno', 'ribbon', 0);
    canvas.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(window.APP_STATE.selectedLetteringId).toBeNull();
    expect(canvas.querySelector('.lettering-el.selected')).toBeNull();
  });

  test('print and export show no selection mark on a lettering: only the hidden selection layer draws it', () => {
    const printCss = readCss('print');
    expect(readCss('canvas')).not.toMatch(/\.lettering-el\.selected/);
    expect(printCss).toMatch(/body\.exporting-png #selection-layer\s*\{\s*display:\s*none\s*!important/);
    expect(printCss).toMatch(/body\.printing #selection-layer\s*\{\s*display:\s*none\s*!important/);
  });

  test('dragging the body moves the lettering and takes one undo snapshot', () => {
    const { window, canvas } = app;
    const lettering = window.editor.addLettering('Uno', 'ribbon', 0);
    const element = canvas.querySelector('.lettering-el');
    const snapshotsBefore = window.APP_STATE.undoStack.length;
    firePointer(element, 'pointerdown', { clientX: 350, clientY: 233 });
    firePointer(element, 'pointermove', { clientX: 420, clientY: 233 });
    firePointer(element, 'pointermove', { clientX: 490, clientY: 233 });
    firePointer(element, 'pointerup', { clientX: 490, clientY: 233 });
    expect(lettering.xPct).toBeCloseTo(70, 5);
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore + 1);
    expect(canvas.querySelector('input.lettering-input')).toBeNull();
    window.editor.undo();
    expect(window.APP_STATE.letterings[0].xPct).toBe(50);
  });

  test('the corner handle resizes the lettering', () => {
    const { window } = app;
    const lettering = window.editor.addLettering('Uno', 'ribbon', 0);
    const widthBefore = lettering.widthPct;
    const handle = layerControl(window, '.layer-handle-se');
    const snapshotsBefore = window.APP_STATE.undoStack.length;
    firePointer(handle, 'pointerdown', { clientX: 455, clientY: 339 });
    firePointer(handle, 'pointermove', { clientX: 560, clientY: 444 });
    firePointer(handle, 'pointerup', { clientX: 560, clientY: 444 });
    expect(window.APP_STATE.letterings[0].widthPct).toBeGreaterThan(widthBefore);
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore + 1);
    window.editor.undo();
    expect(window.APP_STATE.letterings[0].widthPct).toBe(widthBefore);
  });

  test('the rotate handle rotates the lettering', () => {
    const { window } = app;
    window.editor.addLettering('Uno', 'ribbon', 0);
    const handle = layerControl(window, '.layer-rotate-handle');
    firePointer(handle, 'pointerdown', { clientX: 350, clientY: 100 });
    firePointer(handle, 'pointermove', { clientX: 500, clientY: 234 });
    firePointer(handle, 'pointerup', { clientX: 500, clientY: 234 });
    expect(window.APP_STATE.letterings[0].rotation).not.toBe(0);
  });

  test('the delete button removes the lettering and undo restores it', () => {
    const { window, canvas } = app;
    const lettering = window.editor.addLettering('Uno', 'ribbon', 0);
    layerControl(window, '.layer-delete-btn')
      .dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(canvas.querySelectorAll('.lettering-el')).toHaveLength(0);
    expect(window.APP_STATE.letterings).toEqual([]);
    expect(window.APP_STATE.selectedLetteringId).toBeNull();
    window.editor.undo();
    expect(window.APP_STATE.letterings).toEqual([lettering]);
    expect(canvas.querySelectorAll('.lettering-el')).toHaveLength(1);
  });

  test('undo after add removes the lettering and redo restores it', () => {
    const { window, canvas } = app;
    const lettering = window.editor.addLettering('Uno', 'ribbon', 0);
    window.editor.undo();
    expect(window.APP_STATE.letterings).toEqual([]);
    expect(canvas.querySelectorAll('.lettering-el')).toHaveLength(0);
    window.editor.redo();
    expect(window.APP_STATE.letterings).toEqual([lettering]);
    expect(canvas.querySelectorAll('.lettering-el')).toHaveLength(1);
  });

  test('renderLetterings redraws from the state in z order', () => {
    const { window, canvas } = app;
    const first = window.editor.addLettering('Uno', 'ribbon', 0);
    window.editor.addLettering('Due', 'pill', 0);
    first.z = 99;
    window.editor.renderLetterings();
    const ids = [...canvas.querySelectorAll('.lettering-el')].map(element => element.dataset.id);
    expect(ids[1]).toBe(first.id);
    expect(ids).toHaveLength(2);
  });
});

describe('bucket on the lettering', () => {
  let app;

  function useBucket(window, color) {
    const colorTool = window.tools.color;
    colorTool.active = true;
    colorTool.activeTab = 'bucket';
    colorTool._attachBucketHandler();
    window.APP_STATE.currentColor = color;
  }

  function bucketTap(window, element) {
    tap(element);
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  }

  beforeEach(() => {
    app = openEditor();
  });

  test.each(['ribbon', 'pill'])('colours a %s, stores the colour and opens no text input', (style) => {
    const { window, canvas } = app;
    const lettering = window.editor.addLettering('Evviva!', style, 1);
    useBucket(window, '#1E5F3F');
    bucketTap(window, canvas.querySelector('.lettering-el'));
    expect(canvas.querySelector('input.lettering-input')).toBeNull();
    expect(canvas.querySelector('.lettering-shape').getAttribute('fill')).toBe('#1E5F3F');
    expect(window.APP_STATE.coloredZones[`${lettering.id}-fill`]).toBe('#1E5F3F');
  });

  test('a light colour turns the text dark, a dark one turns it white again', () => {
    const { window, canvas } = app;
    window.editor.addLettering('Evviva!', 'pill', 0);
    const textFill = () => canvas.querySelector('.lettering-el text').getAttribute('fill');
    useBucket(window, '#FFD93D');
    bucketTap(window, canvas.querySelector('.lettering-el'));
    expect(textFill()).toBe('#2b2a3a');
    useBucket(window, '#1E5F3F');
    bucketTap(window, canvas.querySelector('.lettering-el'));
    expect(textFill()).toBe('#fff');
  });

  test('the colour survives a redraw and undo restores the palette colour', () => {
    const { window, canvas } = app;
    window.editor.addLettering('Evviva!', 'ribbon', 1);
    const paletteFill = canvas.querySelector('.lettering-shape').getAttribute('fill');
    useBucket(window, '#1E5F3F');
    bucketTap(window, canvas.querySelector('.lettering-el'));
    window.editor.renderLetterings();
    expect(canvas.querySelector('.lettering-shape').getAttribute('fill')).toBe('#1E5F3F');
    window.editor.undo();
    expect(canvas.querySelector('.lettering-shape').getAttribute('fill')).toBe(paletteFill);
  });
});

describe('lettering text editing', () => {
  let app;
  let lettering;

  beforeEach(() => {
    app = openEditor();
    lettering = app.window.editor.addLettering('Evviva!', 'ribbon', 1);
  });

  test('a tap opens a text input limited to 40 characters', () => {
    const { canvas } = app;
    tap(canvas.querySelector('.lettering-el'));
    const input = canvas.querySelector('input.lettering-input');
    expect(input).not.toBeNull();
    expect(input.type).toBe('text');
    expect(input.maxLength).toBe(40);
    expect(input.value).toBe('Evviva!');
  });

  test('a second tap does not open a second input', () => {
    const { canvas } = app;
    tap(canvas.querySelector('.lettering-el'));
    tap(canvas.querySelector('.lettering-el'));
    expect(canvas.querySelectorAll('input.lettering-input')).toHaveLength(1);
  });

  test('Enter commits the new text with one undo snapshot', () => {
    const { window, canvas } = app;
    const snapshotsBefore = window.APP_STATE.undoStack.length;
    tap(canvas.querySelector('.lettering-el'));
    typeAndCommit(window, canvas, 'Auguri');
    expect(canvas.querySelector('input.lettering-input')).toBeNull();
    expect(window.APP_STATE.letterings[0].text).toBe('Auguri');
    expect(canvas.querySelector('.lettering-el text').textContent).toBe('Auguri');
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore + 1);
    window.editor.undo();
    expect(window.APP_STATE.letterings[0].text).toBe('Evviva!');
    expect(canvas.querySelector('.lettering-el text').textContent).toBe('Evviva!');
  });

  test('blur commits the new text', () => {
    const { window, canvas } = app;
    tap(canvas.querySelector('.lettering-el'));
    typeAndCommit(window, canvas, 'Auguri', 'blur');
    expect(window.APP_STATE.letterings[0].text).toBe('Auguri');
  });

  test('Escape keeps the old text', () => {
    const { window, canvas } = app;
    tap(canvas.querySelector('.lettering-el'));
    typeAndCommit(window, canvas, 'Auguri', 'Escape');
    expect(canvas.querySelector('input.lettering-input')).toBeNull();
    expect(window.APP_STATE.letterings[0].text).toBe('Evviva!');
  });

  test('empty or blank input keeps the old text and adds no snapshot', () => {
    const { window, canvas } = app;
    const snapshotsBefore = window.APP_STATE.undoStack.length;
    tap(canvas.querySelector('.lettering-el'));
    typeAndCommit(window, canvas, '   ');
    expect(window.APP_STATE.letterings[0].text).toBe('Evviva!');
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore);
  });

  test('committing an unchanged text adds no snapshot', () => {
    const { window, canvas } = app;
    const snapshotsBefore = window.APP_STATE.undoStack.length;
    tap(canvas.querySelector('.lettering-el'));
    typeAndCommit(window, canvas, 'Evviva!');
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore);
  });

  test('Enter followed by blur commits only once', () => {
    const { window, canvas } = app;
    const snapshotsBefore = window.APP_STATE.undoStack.length;
    tap(canvas.querySelector('.lettering-el'));
    const input = canvas.querySelector('input.lettering-input');
    input.value = 'Auguri';
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    input.dispatchEvent(new window.Event('blur'));
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore + 1);
  });

  test('_setLetteringText ignores unknown ids and trims the text', () => {
    const { window, canvas } = app;
    window.editor._setLetteringText('missing', 'Boh');
    expect(window.APP_STATE.letterings[0].text).toBe('Evviva!');
    window.editor._setLetteringText(lettering.id, '  Ciao  ');
    expect(window.APP_STATE.letterings[0].text).toBe('Ciao');
    expect(canvas.querySelector('.lettering-el text').textContent).toBe('Ciao');
  });

  test('a longer text grows the banner and its width on the card by the same ratio', () => {
    const { window, canvas } = app;
    const refresh = jest.spyOn(window.SelectionLayer, 'refresh');
    expect(lettering.widthPct).toBe(40);
    window.editor._setLetteringText(lettering.id, 'Buon compleanno!');
    const element = canvas.querySelector('.lettering-el');
    const viewWidth = Number(element.querySelector('svg').getAttribute('viewBox').split(' ')[2]);
    expect(viewWidth).toBeGreaterThan(200);
    expect(lettering.widthPct).toBeCloseTo(40 * viewWidth / 200);
    expect(element.style.width).toBe(lettering.widthPct + '%');
    expect(element.querySelector('.lettering-shape').getAttribute('d')).toContain(`H${viewWidth} `);
    expect(refresh).toHaveBeenCalled();
    window.editor.undo();
    expect(window.APP_STATE.letterings[0].widthPct).toBe(40);
  });

  test('a saved bubble lettering takes new text as a pill', () => {
    const { window, canvas } = app;
    window.APP_STATE.letterings = [{
      id: 'lt_old', text: 'Evviva!', style: 'bubble', colorIndex: 0, xPct: 50, yPct: 50, widthPct: 40, rotation: 0, z: 1
    }];
    window.editor.renderLetterings();
    window.editor._setLetteringText('lt_old', 'Buon compleanno!');
    const element = canvas.querySelector('.lettering-el[data-id="lt_old"]');
    const viewWidth = Number(element.querySelector('svg').getAttribute('viewBox').split(' ')[2]);
    expect(element.querySelector('text').textContent).toBe('Buon compleanno!');
    expect(element.querySelector('.lettering-shape').getAttribute('d')).toContain(`H${viewWidth - 30} A24`);
    expect(window.APP_STATE.letterings[0].widthPct).toBeGreaterThan(40);
  });

  test('undo while the input is open closes it without committing', () => {
    const { window, canvas } = app;
    tap(canvas.querySelector('.lettering-el'));
    const input = canvas.querySelector('input.lettering-input');
    input.value = 'Auguri';
    window.editor.undo();
    expect(canvas.querySelector('input.lettering-input')).toBeNull();
    input.dispatchEvent(new window.Event('blur'));
    expect(window.APP_STATE.letterings).toEqual([]);
    expect(window.APP_STATE.undoStack.length).toBe(0);
  });
});
