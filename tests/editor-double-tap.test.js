const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };

function openEditor() {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  const canvas = window.document.getElementById('card-canvas');
  canvas.getBoundingClientRect = () => canvasRect;
  const clock = { now: 1000 };
  jest.spyOn(window.Date, 'now').mockImplementation(() => clock.now);
  return { ...app, canvas, clock };
}

function click(window, element, position = {}) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, ...position }));
}

function nativeDoubleClick(window, element) {
  element.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true, cancelable: true }));
}

function tap(window, element, position = { clientX: 100, clientY: 100 }) {
  firePointer(element, 'pointerdown', position);
  firePointer(element, 'pointerup', position);
  click(window, element, position);
}

function drag(window, element) {
  firePointer(element, 'pointerdown', { clientX: 100, clientY: 100 });
  firePointer(element, 'pointermove', { clientX: 140, clientY: 130 });
  firePointer(element, 'pointerup', { clientX: 140, clientY: 130 });
  click(window, element, { clientX: 140, clientY: 130 });
}

const actions = {
  'text edit start': {
    setup({ window, canvas }) {
      window.editor.addTextElement(10, 10);
      const spy = jest.spyOn(window.editor, 'startEditingTextElement');
      return { element: canvas.querySelector('.text-el'), spy };
    },
    performedCount(_app, { spy }) {
      return spy.mock.calls.length;
    },
  },
};

describe.each(Object.entries(actions))('double tap: %s', (_label, action) => {
  let app;
  let context;

  beforeEach(() => {
    app = openEditor();
    context = action.setup(app);
  });

  afterEach(() => {
    app.window.PointerDrag.cancelActive();
    jest.restoreAllMocks();
  });

  const performed = () => action.performedCount(app, context);

  test('two taps within 350 ms run the action once', () => {
    tap(app.window, context.element);
    app.clock.now += 350;
    tap(app.window, context.element);
    expect(performed()).toBe(1);
  });

  test('two taps 351 ms apart do nothing', () => {
    tap(app.window, context.element);
    app.clock.now += 351;
    tap(app.window, context.element);
    expect(performed()).toBe(0);
  });

  test('a single tap does nothing', () => {
    tap(app.window, context.element);
    expect(performed()).toBe(0);
  });

  test('a drag followed by a tap does nothing', () => {
    drag(app.window, context.element);
    app.clock.now += 100;
    tap(app.window, context.element);
    expect(performed()).toBe(0);
  });

  test('a tap followed by a drag does nothing', () => {
    tap(app.window, context.element);
    app.clock.now += 100;
    drag(app.window, context.element);
    expect(performed()).toBe(0);
  });

  test('a native double click runs the action once', () => {
    nativeDoubleClick(app.window, context.element);
    expect(performed()).toBe(1);
  });

  test('a desktop double click with both clicks and the native event runs the action once', () => {
    click(app.window, context.element);
    app.clock.now += 100;
    click(app.window, context.element);
    nativeDoubleClick(app.window, context.element);
    expect(performed()).toBe(1);
  });

  test('a third tap right after a double tap does not run the action again', () => {
    tap(app.window, context.element);
    app.clock.now += 100;
    tap(app.window, context.element);
    app.clock.now += 100;
    tap(app.window, context.element);
    expect(performed()).toBe(1);
  });
});

describe('double tap on a text opens the Text panel in edit mode', () => {
  let app;

  beforeEach(() => {
    app = openEditor();
    app.window.editor.addTextElement(10, 10);
  });

  afterEach(() => {
    app.window.PointerDrag.cancelActive();
    jest.restoreAllMocks();
  });

  const textPanel = () => app.window.document.getElementById('panel-text');

  test('a native double click opens the Text panel without the create mode', () => {
    nativeDoubleClick(app.window, app.canvas.querySelector('.text-el'));
    expect(textPanel().hidden).toBe(false);
    expect(app.canvas.classList.contains('text-tool-active')).toBe(false);
  });

  test('a double tap opens the Text panel', () => {
    const text = app.canvas.querySelector('.text-el');
    tap(app.window, text);
    app.clock.now += 100;
    tap(app.window, text);
    expect(textPanel().hidden).toBe(false);
  });

  test('a tap on the empty sheet after the double click closes the panel and creates no text', () => {
    nativeDoubleClick(app.window, app.canvas.querySelector('.text-el'));
    click(app.window, app.canvas, { clientX: 300, clientY: 300 });
    expect(app.window.APP_STATE.textElements).toHaveLength(1);
    expect(textPanel().hidden).toBe(true);
    expect(app.canvas.querySelector('.text-el.selected')).toBeNull();
  });

  test('the toolbar Text button still creates a text with a tap on the sheet', () => {
    app.window.document.querySelector('[data-tool="text"]').click();
    click(app.window, app.canvas, { clientX: 300, clientY: 300 });
    expect(app.window.APP_STATE.textElements).toHaveLength(2);
    expect(textPanel().hidden).toBe(false);
  });

  test('the toolbar Text button after a double click switches the panel to the create mode', () => {
    nativeDoubleClick(app.window, app.canvas.querySelector('.text-el'));
    const textButton = app.window.document.querySelector('[data-tool="text"]');
    textButton.click();
    expect(textPanel().hidden).toBe(true);
    textButton.click();
    click(app.window, app.canvas, { clientX: 300, clientY: 300 });
    expect(app.window.APP_STATE.textElements).toHaveLength(2);
  });
});

describe('a double tap on a text whose second tap lands on the delete button', () => {
  const tapPosition = { clientX: 100, clientY: 100 };
  let app;
  let text;

  beforeEach(() => {
    app = openEditor();
    app.window.editor.addTextElement(10, 10);
    app.window.editor.clearSelection();
    text = app.canvas.querySelector('.text-el');
  });

  afterEach(() => {
    app.window.PointerDrag.cancelActive();
    jest.restoreAllMocks();
  });

  const deleteButton = () => app.window.document.querySelector('.layer-delete-btn');
  const textCount = () => app.window.APP_STATE.textElements.length;
  const isEditing = () => text.isConnected && text.classList.contains('editing');

  function tapOn(target, { detail = 1, holdMs = 0 } = {}) {
    firePointer(target, 'pointerdown', tapPosition);
    app.clock.now += holdMs;
    firePointer(target, 'pointerup', tapPosition);
    click(app.window, target, { ...tapPosition, detail });
  }

  test('keeps the text and opens it for editing', () => {
    const undoSteps = app.window.APP_STATE.undoStack.length;
    tapOn(text);
    app.clock.now += 350;
    tapOn(deleteButton());
    expect(textCount()).toBe(1);
    expect(isEditing()).toBe(true);
    expect(app.window.document.getElementById('panel-text').hidden).toBe(false);
    expect(app.canvas.classList.contains('text-tool-active')).toBe(false);
    expect(app.window.APP_STATE.undoStack).toHaveLength(undoSteps);
  });

  test('counts the time from the start of the second press, not from its release', () => {
    tapOn(text);
    app.clock.now += 200;
    tapOn(deleteButton(), { holdMs: 600 });
    expect(textCount()).toBe(1);
    expect(isEditing()).toBe(true);
  });

  test('a first tap whose finger moved a little still keeps the text', () => {
    firePointer(text, 'pointerdown', tapPosition);
    click(app.window, text, { clientX: 105, clientY: 100, detail: 1 });
    app.clock.now += 200;
    tapOn(deleteButton());
    expect(textCount()).toBe(1);
    expect(isEditing()).toBe(true);
  });

  test('a slower double click that the browser reports as such opens the text too', () => {
    tapOn(text);
    app.clock.now += 450;
    tapOn(deleteButton(), { detail: 2 });
    expect(textCount()).toBe(1);
    expect(isEditing()).toBe(true);
  });

  test('a third quick tap on the delete button keeps the text', () => {
    tapOn(text);
    app.clock.now += 300;
    tapOn(deleteButton());
    app.clock.now += 300;
    tapOn(deleteButton());
    expect(textCount()).toBe(1);
    expect(isEditing()).toBe(true);
  });

  test('a separate tap on the delete button removes the text', () => {
    tapOn(text);
    app.clock.now += 351;
    tapOn(deleteButton());
    expect(textCount()).toBe(0);
  });

  test('a separate tap on the delete button removes the text after the editing opened this way', () => {
    tapOn(text);
    app.clock.now += 100;
    tapOn(deleteButton());
    expect(textCount()).toBe(1);
    app.clock.now += 351;
    tapOn(deleteButton());
    expect(textCount()).toBe(0);
  });

  test('a tap on another text does not protect the selected one', () => {
    app.window.editor.addTextElement(50, 50);
    tapOn(text);
    app.window.editor.selectTextElement(app.window.APP_STATE.textElements[1].id);
    app.clock.now += 100;
    tapOn(deleteButton());
    expect(textCount()).toBe(1);
    expect(text.isConnected).toBe(true);
  });

  test('a click without a pointer removes the text at once', () => {
    tapOn(text);
    deleteButton().click();
    expect(textCount()).toBe(0);
  });

  test('on a sticker a quick second tap on the delete button still removes it', () => {
    app.window.editor.addSticker('A');
    app.window.editor.clearSelection();
    tapOn(app.canvas.querySelector('.sticker-el'));
    app.clock.now += 100;
    tapOn(deleteButton(), { detail: 2 });
    expect(app.window.APP_STATE.stickers).toHaveLength(0);
  });
});

describe('a text created with the toolbar Text tool', () => {
  let app;
  let focusSpy;

  beforeEach(() => {
    app = openEditor();
    focusSpy = jest.spyOn(app.window.HTMLElement.prototype, 'focus');
    app.window.document.querySelector('[data-tool="text"]').click();
    click(app.window, app.canvas, { clientX: 300, clientY: 300 });
  });

  afterEach(() => {
    app.window.PointerDrag.cancelActive();
    jest.restoreAllMocks();
  });

  test('is in editing mode with the keyboard focus, ready to type', () => {
    const createdText = app.canvas.querySelector('.text-el');
    expect(createdText.classList.contains('editing')).toBe(true);
    expect(focusSpy.mock.instances).toContain(createdText.querySelector('.text-content'));
  });

  test('keeps the Text panel in the create mode', () => {
    expect(app.window.document.getElementById('panel-text').hidden).toBe(false);
    expect(app.canvas.classList.contains('text-tool-active')).toBe(true);
  });
});

describe('double tap on a sticker', () => {
  test('two quick taps and a native double click leave the sticker in place', () => {
    const app = openEditor();
    app.window.editor.addSticker('A');
    const sticker = app.canvas.querySelector('.sticker-el');
    tap(app.window, sticker);
    app.clock.now += 100;
    tap(app.window, sticker);
    nativeDoubleClick(app.window, sticker);
    expect(app.window.APP_STATE.stickers).toHaveLength(1);
    app.window.PointerDrag.cancelActive();
    jest.restoreAllMocks();
  });
});
