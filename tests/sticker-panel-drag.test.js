const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

const viewports = {
  desktop: { width: 1280, height: 800 },
  portrait: { width: 390, height: 844 },
  landscape: { width: 844, height: 390 },
};
const sheetRect = { left: 100, top: 50, right: 500, bottom: 650, width: 400, height: 600 };
const pressPoint = { clientX: 800, clientY: 300 };
const sheetPoint = [200, 500];
const listNames = ['stickers', 'kitPieces', 'letterings', 'badges'];

let app;

function openEditor({ template = 'free', kitId = null, age = null, width, height } = {}) {
  app = loadApp({ width, height });
  const { window } = app;
  window.history.pushState({}, '', '/?kit=test');
  window.scrollTo = () => {};
  if (template === 'free') {
    window.editor.initFree('libero', '#fff', 15, 10);
  } else {
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  }
  window.APP_STATE.kitId = kitId;
  window.APP_STATE.age = age;
  window.editor.init();
  return app;
}

function topmostIs(element) {
  app.document.elementFromPoint = () => element;
}

function openPanel(viewport = viewports.desktop) {
  openEditor(viewport);
  app.document.getElementById('card-canvas').getBoundingClientRect = () => sheetRect;
  topmostIs(null);
  app.tools.sticker._setOpen(true);
  return app;
}

function find(selector) {
  return app.document.querySelector(selector);
}

function preview() {
  return find('.sticker-drag-preview');
}

function insertedIn(listName) {
  return app.window.APP_STATE[listName] || [];
}

function insertedCount() {
  return listNames.reduce((total, listName) => total + insertedIn(listName).length, 0);
}

function isPanelOpen() {
  return !find('#panel-sticker').hidden;
}

function startDrag(item, [clientX, clientY] = sheetPoint, pointerType = 'mouse') {
  firePointer(item, 'pointerdown', { ...pressPoint, pointerType });
  firePointer(item, 'pointermove', { clientX, clientY, pointerType });
}

function release(item, { to: [clientX, clientY] = sheetPoint, over = find('#card-canvas'), pointerType = 'mouse' } = {}) {
  topmostIs(over);
  firePointer(item, 'pointerup', { clientX, clientY, pointerType });
}

function dragTo(item, { to = sheetPoint, over, pointerType } = {}) {
  startDrag(item, to, pointerType);
  expect(preview()).not.toBeNull();
  release(item, { to, over, pointerType });
}

function nextTimeout() {
  return new Promise((resolve) => app.window.setTimeout(resolve, 0));
}

afterEach(() => {
  app.window.PointerDrag.cancelActive();
});

describe('start of a panel drag', () => {
  test.each([
    ['desktop', 'mouse', [0, 6], true],
    ['desktop', 'mouse', [-6, 0], true],
    ['desktop', 'mouse', [3, 4], false],
    ['desktop', 'touch', [-10, 0], true],
    ['desktop', 'touch', [0, 10], false],
    ['portrait', 'touch', [0, -10], true],
    ['portrait', 'touch', [-10, 0], false],
    ['portrait', 'touch', [10, -10], false],
    ['portrait', 'pen', [-10, 0], false],
    ['landscape', 'touch', [-10, 0], true],
    ['landscape', 'touch', [0, -10], false],
  ])('%s, %s, move %j: preview %s', (layout, pointerType, [dx, dy], starts) => {
    const { document } = openPanel(viewports[layout]);
    const item = document.querySelector('[data-emoji]');
    firePointer(item, 'pointerdown', { clientX: 200, clientY: 200, pointerType });
    firePointer(item, 'pointermove', { clientX: 200 + dx, clientY: 200 + dy, pointerType });
    expect(document.querySelector('.sticker-drag-preview') !== null).toBe(starts);
  });

  test('a text being edited is closed at the start', () => {
    const { editor } = openPanel();
    const blurText = jest.spyOn(editor, '_blurActiveTextContent');
    const item = find('[data-emoji]');
    firePointer(item, 'pointerdown', { ...pressPoint, pointerType: 'mouse' });
    expect(blurText).not.toHaveBeenCalled();
    firePointer(item, 'pointermove', { clientX: 700, clientY: 300, pointerType: 'mouse' });
    firePointer(item, 'pointermove', { clientX: 600, clientY: 300, pointerType: 'mouse' });
    expect(blurText).toHaveBeenCalledTimes(1);
  });

  test('kit images are not natively draggable', () => {
    openPanel();
    const images = [...app.document.querySelectorAll('.sticker-item-piece img')];
    expect(images).toHaveLength(9);
    images.forEach((image) => expect(image.getAttribute('draggable')).toBe('false'));
  });

  test.each([
    ['emoji', '[data-emoji]'],
    ['piece', '[data-kit-piece]'],
    ['lettering', '[data-lettering]'],
    ['badge', '[data-badge]'],
  ])('a selection that covers the panel starts no native drag from the %s', (kind, selector) => {
    openPanel();
    const item = find(`.sticker-item${selector}`);
    [item, item.firstChild].forEach((source) => {
      const nativeDrag = new app.window.Event('dragstart', { bubbles: true, cancelable: true });
      source.dispatchEvent(nativeDrag);
      expect(nativeDrag.defaultPrevented).toBe(true);
    });
  });
});

describe('drag preview', () => {
  beforeEach(() => {
    openPanel();
  });

  test('the preview follows the pointer', () => {
    startDrag(find('[data-emoji]'), [600, 400]);
    firePointer(find('[data-emoji]'), 'pointermove', { clientX: 300, clientY: 200, pointerType: 'mouse' });
    expect(preview().style.left).toBe('300px');
    expect(preview().style.top).toBe('200px');
    expect(preview().getAttribute('aria-hidden')).toBe('true');
    expect(preview().parentElement).toBe(app.document.body);
  });

  test('the preview shows the image of a piece at its size in the panel', () => {
    const item = find('[data-kit-piece="hero"]');
    Object.defineProperties(item, { offsetWidth: { value: 60 }, offsetHeight: { value: 50 } });
    startDrag(item);
    expect(preview().querySelector('img').getAttribute('src')).toBe('assets/themes/test/hero.webp');
    expect(preview().classList.contains('sticker-item-piece')).toBe(true);
    expect(preview().classList.contains('sticker-item')).toBe(false);
    expect(preview().style.width).toBe('60px');
    expect(preview().style.height).toBe('50px');
    expect(item.querySelector('img')).not.toBeNull();
  });

  test('the preview shows the badge with its accent', () => {
    const item = find('[data-badge]');
    const accent = item.style.getPropertyValue('--ui-kit-accent');
    expect(accent).not.toBe('');
    startDrag(item);
    expect(preview().querySelector('svg')).not.toBeNull();
    expect(preview().style.getPropertyValue('--ui-kit-accent')).toBe(accent);
    expect(preview().classList.contains('sticker-item')).toBe(false);
  });
});

describe('release on the sheet', () => {
  beforeEach(() => {
    openPanel();
  });

  test.each([
    ['emoji', '[data-emoji]', 'stickers', { x: 25, y: 75 }],
    ['kit piece', '[data-kit-piece="hero"]', 'kitPieces', { xPct: 25, yPct: 75 }],
    ['lettering', '[data-lettering]', 'letterings', { xPct: 25, yPct: 75 }],
    ['badge', '[data-badge]', 'badges', { xPct: 25, yPct: 75 }],
  ])('a dragged %s lands at the release point', (kindName, selector, listName, centre) => {
    dragTo(find(selector));
    expect(insertedIn(listName)).toHaveLength(1);
    expect(insertedIn(listName)[0]).toMatchObject(centre);
    expect(insertedCount()).toBe(1);
    expect(preview()).toBeNull();
    expect(isPanelOpen()).toBe(true);
  });

  test('a drop on an existing sticker inserts', () => {
    app.editor.addSticker('A');
    dragTo(find('[data-emoji]'), { over: find('.sticker-el') });
    expect(insertedIn('stickers')).toHaveLength(2);
  });

  test('one undo removes a dropped sticker', () => {
    dragTo(find('[data-emoji]'));
    expect(insertedIn('stickers')).toHaveLength(1);
    app.editor.undo();
    expect(insertedIn('stickers')).toHaveLength(0);
  });
});

describe('release anywhere else', () => {
  beforeEach(() => {
    openPanel();
  });

  test('released outside the sheet inserts nothing', () => {
    const undoSteps = app.window.APP_STATE.undoStack.length;
    dragTo(find('[data-emoji]'), { to: [700, 700], over: find('#canvas-wrapper') });
    expect(insertedCount()).toBe(0);
    expect(app.window.APP_STATE.undoStack).toHaveLength(undoSteps);
    expect(preview()).toBeNull();
  });

  test('released under the panel with a zoomed sheet inserts nothing', () => {
    dragTo(find('[data-emoji]'), { over: find('#panel-sticker') });
    expect(insertedCount()).toBe(0);
  });

  test('released on the starting item leaves the insertion to the click', () => {
    const item = find('[data-emoji]');
    dragTo(item, { to: [780, 300], over: item });
    expect(insertedCount()).toBe(0);
    item.click();
    expect(insertedIn('stickers')).toHaveLength(1);
  });

  test('released in the gap within 16 px leaves the insertion to the click', () => {
    const item = find('[data-emoji]');
    dragTo(item, { to: [800, 312], over: item.parentElement });
    expect(insertedCount()).toBe(0);
    item.click();
    expect(insertedIn('stickers')).toHaveLength(1);
  });

  test('released off the sheet at more than 16 px swallows the click', () => {
    const item = find('[data-emoji]');
    dragTo(item, { to: [800, 320], over: item.parentElement });
    item.click();
    expect(insertedCount()).toBe(0);
  });
});

describe('click after a drop', () => {
  let item;

  beforeEach(() => {
    openPanel();
    item = find('[data-emoji]');
  });

  test('a mouse drop inserts once', () => {
    dragTo(item);
    item.click();
    expect(insertedIn('stickers')).toHaveLength(1);
  });

  test('the click after a drop does not close the panel', () => {
    dragTo(item);
    find('#editor').click();
    expect(isPanelOpen()).toBe(true);
  });

  test('Enter right after a touch drop inserts', async () => {
    dragTo(item, { pointerType: 'touch' });
    await nextTimeout();
    item.click();
    expect(insertedIn('stickers')).toHaveLength(2);
  });

  test('two quick drops swallow one click only', () => {
    dragTo(item, { pointerType: 'touch' });
    dragTo(item);
    item.click();
    expect(insertedIn('stickers')).toHaveLength(2);
    item.click();
    expect(insertedIn('stickers')).toHaveLength(3);
  });
});

describe('cancelled panel drag', () => {
  let item;

  beforeEach(() => {
    openPanel();
    item = find('[data-emoji]');
  });

  test('pointercancel inserts nothing', () => {
    startDrag(item);
    expect(preview()).not.toBeNull();
    firePointer(item, 'pointercancel', { pointerType: 'mouse' });
    expect(preview()).toBeNull();
    release(item);
    expect(insertedCount()).toBe(0);
  });

  test('a move without buttons cancels the drag', () => {
    startDrag(item);
    expect(preview()).not.toBeNull();
    firePointer(item, 'pointermove', { clientX: 210, clientY: 500, pointerType: 'mouse', buttons: 0 });
    expect(preview()).toBeNull();
    expect(insertedCount()).toBe(0);
    expect(app.window.PointerDrag.isActive()).toBe(false);
  });

  test('closing the panel during a drag cancels it', () => {
    startDrag(item);
    expect(preview()).not.toBeNull();
    app.tools.sticker._setOpen(false);
    expect(preview()).toBeNull();
    release(item);
    expect(insertedCount()).toBe(0);
  });

  test('destroying the tool during a drag cancels it', () => {
    startDrag(item);
    expect(preview()).not.toBeNull();
    app.tools.sticker.destroy();
    expect(preview()).toBeNull();
    expect(app.window.PointerDrag.isActive()).toBe(false);
  });

  test('closing the panel does not cancel another gesture', () => {
    app.editor.addSticker('A');
    firePointer(find('.sticker-el'), 'pointerdown', { clientX: 200, clientY: 200 });
    app.tools.sticker._setOpen(false);
    expect(app.window.PointerDrag.isActive()).toBe(true);
  });

  test('a panel closed before the first move starts no drag', () => {
    firePointer(item, 'pointerdown', { ...pressPoint, pointerType: 'mouse' });
    app.tools.sticker._setOpen(false);
    firePointer(item, 'pointermove', { clientX: 200, clientY: 500, pointerType: 'mouse' });
    expect(preview()).toBeNull();
    release(item);
    expect(insertedCount()).toBe(0);
    app.tools.sticker._setOpen(true);
    dragTo(item);
    expect(insertedIn('stickers')).toHaveLength(1);
  });
});
