const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');
const { readCss } = require('./helpers/read-css');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };

function stubRect(element, rect) {
  element.getBoundingClientRect = () => ({
    ...rect,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
  });
}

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
    window.editor.addLettering('Ciao', 'bubble', 2);
    expect(canvas.querySelector('.lettering-shape').getAttribute('fill'))
      .toBe(window.ThemeKits.getKit('birthday').palette[2]);
  });

  test('ribbon and bubble draw different shapes with white Fredoka text', () => {
    const { window, canvas } = app;
    window.editor.addLettering('Uno', 'ribbon', 0);
    window.editor.addLettering('Due', 'bubble', 0);
    const ribbon = canvas.querySelector('[data-style="ribbon"]');
    const bubble = canvas.querySelector('[data-style="bubble"]');
    expect(ribbon.querySelector('path').getAttribute('d'))
      .not.toBe(bubble.querySelector('path').getAttribute('d'));
    const text = bubble.querySelector('text');
    expect(text.getAttribute('fill')).toBe('#fff');
    expect(text.style.fontFamily).toContain('Fredoka');
  });

  test.each([
    ['unicorn', 3],
    ['animals', 2],
    ['animals', 3]
  ])('%s colour %i is light, so the text turns dark on both shapes', (kitId, colorIndex) => {
    const { window, canvas } = app;
    window.APP_STATE.kitId = kitId;
    window.editor.addLettering('Ciao', 'ribbon', colorIndex);
    window.editor.addLettering('Ciao', 'bubble', colorIndex);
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

  test('a short phrase keeps its natural width and a long phrase is squeezed to the shape', () => {
    const { window, canvas } = app;
    window.editor.addLettering('Ciao', 'ribbon', 0);
    window.editor.addLettering('Tanti auguri di buon compleanno amore', 'ribbon', 0);
    const [shortText, longText] = [...canvas.querySelectorAll('.lettering-el text')];
    expect(shortText.hasAttribute('textLength')).toBe(false);
    expect(Number(longText.getAttribute('textLength'))).toBeGreaterThan(0);
    expect(Number(longText.getAttribute('textLength'))).toBeLessThanOrEqual(200);
    expect(longText.getAttribute('lengthAdjust')).toBe('spacingAndGlyphs');
  });

  test('the lettering is stored with its geometry and a z above the sticker base', () => {
    const { window } = app;
    const lettering = window.editor.addLettering('Evviva!', 'ribbon', 1);
    expect(lettering).toEqual(expect.objectContaining({
      text: 'Evviva!', style: 'ribbon', colorIndex: 1, xPct: 50, yPct: 50, rotation: 0, z: 41
    }));
    expect(lettering.widthPct).toBeGreaterThan(0);
    expect(window.APP_STATE.letterings).toEqual([lettering]);
  });

  test('a new lettering stacks above stickers and badges together', () => {
    const { window, canvas } = app;
    window.editor.addSticker('A');
    window.APP_STATE.badges = [{ id: 'bd_1', z: 60 }];
    const first = window.editor.addLettering('Uno', 'ribbon', 0);
    expect(first.z).toBe(61);
    const second = window.editor.addLettering('Due', 'bubble', 0);
    expect(second.z).toBe(62);
    expect(canvas.querySelector(`.lettering-el[data-id="${second.id}"]`).style.getPropertyValue('--sticker-z')).toBe('62');
  });

  test('a new lettering is selected and carries the photo handles', () => {
    const { window, canvas } = app;
    const lettering = window.editor.addLettering('Uno', 'ribbon', 0);
    const element = canvas.querySelector('.lettering-el');
    expect(window.APP_STATE.selectedLetteringId).toBe(lettering.id);
    expect(element.classList.contains('selected')).toBe(true);
    expect(element.querySelectorAll('.photo-handle')).toHaveLength(4);
    expect(element.querySelector('.photo-rotate-handle')).not.toBeNull();
    expect(element.querySelector('.photo-delete-btn')).not.toBeNull();
  });

  test('clicking the empty canvas deselects the lettering', () => {
    const { window, canvas } = app;
    window.editor.addLettering('Uno', 'ribbon', 0);
    canvas.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    expect(window.APP_STATE.selectedLetteringId).toBeNull();
    expect(canvas.querySelector('.lettering-el.selected')).toBeNull();
  });

  test('print and export drop the outline of a selected lettering', () => {
    const printCss = readCss('print');
    expect(printCss).toMatch(/body\.exporting-png #card-canvas \.lettering-el\.selected/);
    expect(printCss).toMatch(/body\.printing \.lettering-el\.selected/);
    expect(printCss).toMatch(/\n\s+\.lettering-el\.selected,/);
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
    const { window, canvas } = app;
    const lettering = window.editor.addLettering('Uno', 'ribbon', 0);
    const widthBefore = lettering.widthPct;
    const element = canvas.querySelector('.lettering-el');
    stubRect(element, { left: 245, top: 129, width: 210, height: 210 });
    const handle = element.querySelector('.photo-handle-br');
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
    const { window, canvas } = app;
    window.editor.addLettering('Uno', 'ribbon', 0);
    const element = canvas.querySelector('.lettering-el');
    stubRect(element, { left: 245, top: 129, width: 210, height: 210 });
    const handle = element.querySelector('.photo-rotate-handle');
    firePointer(handle, 'pointerdown', { clientX: 350, clientY: 100 });
    firePointer(handle, 'pointermove', { clientX: 500, clientY: 234 });
    firePointer(handle, 'pointerup', { clientX: 500, clientY: 234 });
    expect(window.APP_STATE.letterings[0].rotation).not.toBe(0);
  });

  test('the delete button removes the lettering and undo restores it', () => {
    const { window, canvas } = app;
    const lettering = window.editor.addLettering('Uno', 'ribbon', 0);
    canvas.querySelector('.lettering-el .photo-delete-btn')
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
    window.editor.addLettering('Due', 'bubble', 0);
    first.z = 99;
    window.editor.renderLetterings();
    const ids = [...canvas.querySelectorAll('.lettering-el')].map(element => element.dataset.id);
    expect(ids[1]).toBe(first.id);
    expect(ids).toHaveLength(2);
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
