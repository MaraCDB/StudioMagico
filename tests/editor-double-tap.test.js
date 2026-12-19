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
