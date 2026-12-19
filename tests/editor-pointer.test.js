const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

const canvasRect = { left: 0, top: 0, right: 700, bottom: 466.67, width: 700, height: 466.67 };
const photoSource = 'data:image/png;base64,AAAA';
const photoCentre = { x: canvasRect.width / 2, y: canvasRect.height / 2 };

function openEditor() {
  const app = loadApp();
  const { window } = app;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  const canvas = window.document.getElementById('card-canvas');
  canvas.getBoundingClientRect = () => canvasRect;
  return { ...app, canvas };
}

function stubRect(element, rect) {
  element.getBoundingClientRect = () => ({
    ...rect,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
  });
}

describe('editor pointer gestures', () => {
  let app;

  beforeEach(() => {
    app = openEditor();
  });

  afterEach(() => {
    app.window.PointerDrag.cancelActive();
  });

  test('sticker follows touch drag', () => {
    const { window, canvas } = app;
    window.editor.addSticker('A');
    const data = window.APP_STATE.stickers[0];
    data.x = 50;
    const el = canvas.querySelector('.sticker-el');
    const down = firePointer(el, 'pointerdown', { clientX: 350, clientY: 233 });
    expect(down.defaultPrevented).toBe(true);
    expect(el.classList.contains('dragging')).toBe(true);
    firePointer(el, 'pointermove', { clientX: 420, clientY: 233 });
    expect(data.x).toBeCloseTo(60, 5);
    expect(el.style.left).toBe(data.x + '%');
    firePointer(el, 'pointerup', { clientX: 420, clientY: 233 });
    expect(el.classList.contains('dragging')).toBe(false);
    expect(data.x).toBeCloseTo(60, 5);
  });

  test('sticker drag is clamped to the canvas', () => {
    const { window, canvas } = app;
    window.editor.addSticker('A');
    const data = window.APP_STATE.stickers[0];
    const el = canvas.querySelector('.sticker-el');
    firePointer(el, 'pointerdown', { clientX: 0, clientY: 0 });
    firePointer(el, 'pointermove', { clientX: -5000, clientY: -5000 });
    expect(data.x).toBe(0);
    expect(data.y).toBe(0);
    firePointer(el, 'pointerup');
  });

  test('pointercancel restores start state', () => {
    const { window, canvas } = app;
    window.editor.addSticker('A');
    const data = window.APP_STATE.stickers[0];
    data.x = 50;
    const el = canvas.querySelector('.sticker-el');
    firePointer(el, 'pointerdown', { clientX: 350, clientY: 233 });
    firePointer(el, 'pointermove', { clientX: 420, clientY: 233 });
    expect(data.x).not.toBe(50);
    firePointer(el, 'pointercancel');
    expect(data.x).toBe(50);
    expect(el.style.left).toBe('50%');
    expect(el.classList.contains('dragging')).toBe(false);
  });

  test('the layer delete button pointerdown does not start a sticker drag', () => {
    const { window, canvas } = app;
    window.editor.addSticker('A');
    window.editor.selectElement('stickers', window.APP_STATE.stickers[0].id);
    const el = canvas.querySelector('.sticker-el');
    firePointer(window.document.querySelector('#selection-layer .layer-delete-btn'), 'pointerdown');
    expect(el.classList.contains('dragging')).toBe(false);
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('text element follows mouse drag', () => {
    const { window, canvas } = app;
    window.editor.addTextElement(20, 20);
    const data = window.APP_STATE.textElements[0];
    const el = canvas.querySelector('.text-el');
    firePointer(el, 'pointerdown', { clientX: 100, clientY: 100, pointerType: 'mouse' });
    firePointer(el, 'pointermove', { clientX: 170, clientY: 100, pointerType: 'mouse' });
    expect(data.x).toBeCloseTo(30, 5);
    expect(data.y).toBeCloseTo(20, 5);
    firePointer(el, 'pointerup', { pointerType: 'mouse' });
    expect(el.classList.contains('dragging')).toBe(false);
  });

  test('editing text element is not dragged', () => {
    const { window, canvas } = app;
    window.editor.addTextElement(20, 20);
    const data = window.APP_STATE.textElements[0];
    const el = canvas.querySelector('.text-el');
    el.classList.add('editing');
    const down = firePointer(el, 'pointerdown', { clientX: 100, clientY: 100 });
    firePointer(el, 'pointermove', { clientX: 170, clientY: 100 });
    expect(down.defaultPrevented).toBe(false);
    expect(data.x).toBe(20);
    expect(data.y).toBe(20);
  });

  test('text drag cancel restores position', () => {
    const { window, canvas } = app;
    window.editor.addTextElement(20, 20);
    const data = window.APP_STATE.textElements[0];
    const el = canvas.querySelector('.text-el');
    firePointer(el, 'pointerdown', { clientX: 100, clientY: 100 });
    firePointer(el, 'pointermove', { clientX: 170, clientY: 100 });
    firePointer(el, 'pointercancel');
    expect(data.x).toBe(20);
    expect(el.style.left).toBe('20%');
    expect(el.classList.contains('dragging')).toBe(false);
  });

  test('photo drag moves the center and selects the photo', () => {
    const { window, canvas } = app;
    window.editor.addPhoto(photoSource, 1);
    const data = window.APP_STATE.photos[0];
    const el = canvas.querySelector('.photo-el');
    window.APP_STATE.selectedPhotoId = null;
    firePointer(el, 'pointerdown', { clientX: 350, clientY: 233 });
    expect(window.APP_STATE.selectedPhotoId).toBe(data.id);
    const snapshotsBefore = window.APP_STATE.undoStack.length;
    firePointer(el, 'pointermove', { clientX: 420, clientY: 233 });
    expect(data.xPct).toBeCloseTo(60, 5);
    expect(data.yPct).toBe(50);
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore + 1);
    firePointer(el, 'pointerup');
    expect(window.APP_STATE.undoStack.length).toBe(snapshotsBefore + 1);
  });

  test('photo resize via handle works with touch', () => {
    const { window } = app;
    window.editor.addPhoto(photoSource, 1);
    const data = window.APP_STATE.photos[0];
    const handle = window.document.querySelector('#selection-layer .layer-handle-se');
    const widthBefore = data.widthPct;
    firePointer(handle, 'pointerdown', { clientX: photoCentre.x + 50, clientY: photoCentre.y, pointerType: 'touch' });
    firePointer(handle, 'pointermove', { clientX: photoCentre.x + 100, clientY: photoCentre.y, pointerType: 'touch' });
    expect(data.widthPct).toBeCloseTo(widthBefore * 2, 2);
    firePointer(handle, 'pointerup', { pointerType: 'touch' });
  });

  test('photo resize cancel restores width', () => {
    const { window, canvas } = app;
    window.editor.addPhoto(photoSource, 1);
    const data = window.APP_STATE.photos[0];
    const el = canvas.querySelector('.photo-el');
    const handle = window.document.querySelector('#selection-layer .layer-handle-se');
    const widthBefore = data.widthPct;
    firePointer(handle, 'pointerdown', { clientX: photoCentre.x + 50, clientY: photoCentre.y });
    firePointer(handle, 'pointermove', { clientX: photoCentre.x + 100, clientY: photoCentre.y });
    firePointer(handle, 'pointercancel');
    expect(data.widthPct).toBe(widthBefore);
    expect(el.style.width).toBe(widthBefore + '%');
  });

  test('photo rotate follows the pointer angle and cancel restores it', () => {
    const { window } = app;
    window.editor.addPhoto(photoSource, 1);
    const data = window.APP_STATE.photos[0];
    const handle = window.document.querySelector('#selection-layer .layer-rotate-handle');
    firePointer(handle, 'pointerdown', { clientX: photoCentre.x, clientY: photoCentre.y - 50 });
    firePointer(handle, 'pointermove', { clientX: photoCentre.x + 50, clientY: photoCentre.y });
    expect(data.rotation).toBeCloseTo(90, 0);
    firePointer(handle, 'pointercancel');
    expect(data.rotation).toBe(0);
  });

  test('photo delete button pointerdown does not start a photo drag', () => {
    const { window } = app;
    window.editor.addPhoto(photoSource, 1);
    firePointer(window.document.querySelector('#selection-layer .layer-delete-btn'), 'pointerdown');
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('shape drag, resize and rotate work with pointer events', () => {
    const { window, canvas } = app;
    window.editor.addShape('cerchio');
    const data = window.APP_STATE.shapes[0];
    const el = canvas.querySelector('.shape-el');
    stubRect(el, { left: 300, top: 200, width: 100, height: 100 });

    firePointer(el, 'pointerdown', { clientX: 350, clientY: 233 });
    firePointer(el, 'pointermove', { clientX: 420, clientY: 233 });
    firePointer(el, 'pointerup');
    expect(data.xPct).toBeCloseTo(60, 5);

    const points = window.ShapeGeometry.handlePoints(data, canvasRect);
    const resizeHandle = window.document.querySelector('#selection-layer .layer-handle-se');
    const widthBefore = data.widthPct;
    firePointer(resizeHandle, 'pointerdown', { clientX: points.se.x, clientY: points.se.y });
    firePointer(resizeHandle, 'pointermove', {
      clientX: 2 * points.se.x - points.nw.x,
      clientY: 2 * points.se.y - points.nw.y,
    });
    firePointer(resizeHandle, 'pointerup');
    expect(data.widthPct).toBeCloseTo(widthBefore * 2, 5);

    const centre = { x: data.xPct / 100 * canvasRect.width, y: data.yPct / 100 * canvasRect.height };
    const rotatePoint = window.ShapeGeometry.handlePoints(data, canvasRect).rotate;
    const rotateHandle = window.document.querySelector('#selection-layer .layer-rotate-handle');
    firePointer(rotateHandle, 'pointerdown', { clientX: rotatePoint.x, clientY: rotatePoint.y });
    firePointer(rotateHandle, 'pointermove', { clientX: centre.x + 100, clientY: centre.y });
    firePointer(rotateHandle, 'pointerup');
    expect(data.rotation).toBeCloseTo(90, 0);
  });

  test('shape drag cancel restores position', () => {
    const { window, canvas } = app;
    window.editor.addShape('cerchio');
    const data = window.APP_STATE.shapes[0];
    const el = canvas.querySelector('.shape-el');
    firePointer(el, 'pointerdown', { clientX: 350, clientY: 233 });
    firePointer(el, 'pointermove', { clientX: 420, clientY: 233 });
    firePointer(el, 'pointercancel');
    expect(data.xPct).toBe(50);
    expect(el.style.left).toBe('50%');
  });

  test('shape body does not start a drag while the bucket tool is active', () => {
    const { window, canvas } = app;
    window.editor.addShape('cerchio');
    window.tools.color.active = true;
    window.tools.color.activeTab = 'bucket';
    const el = canvas.querySelector('.shape-el');
    const down = firePointer(el, 'pointerdown', { clientX: 350, clientY: 233 });
    expect(down.defaultPrevented).toBe(false);
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('pressing a photo ends text editing and saves the text', () => {
    const { window, canvas } = app;
    window.editor.addTextElement(20, 20);
    const data = window.APP_STATE.textElements[0];
    const textEl = canvas.querySelector('.text-el');
    const content = textEl.querySelector('.text-content');
    content.tabIndex = 0;
    window.editor.addPhoto(photoSource, 1);
    window.editor.startEditingTextElement(data.id);
    content.textContent = 'hello';
    expect(window.document.activeElement).toBe(content);
    const photoEl = canvas.querySelector('.photo-el');
    firePointer(photoEl, 'pointerdown', { clientX: 350, clientY: 233 });
    expect(window.document.activeElement).not.toBe(content);
    expect(textEl.classList.contains('editing')).toBe(false);
    expect(data.testo).toBe('hello');
  });

  test('pressing a shape ends text editing and saves the text', () => {
    const { window, canvas } = app;
    window.editor.addTextElement(20, 20);
    const data = window.APP_STATE.textElements[0];
    const textEl = canvas.querySelector('.text-el');
    const content = textEl.querySelector('.text-content');
    content.tabIndex = 0;
    window.editor.addShape('cerchio');
    window.editor.startEditingTextElement(data.id);
    content.textContent = 'hello';
    expect(window.document.activeElement).toBe(content);
    const shapeEl = canvas.querySelector('.shape-el');
    firePointer(shapeEl, 'pointerdown', { clientX: 350, clientY: 233 });
    expect(window.document.activeElement).not.toBe(content);
    expect(textEl.classList.contains('editing')).toBe(false);
    expect(data.testo).toBe('hello');
  });

  test('a single click on a non-editing text does not focus or edit it', () => {
    const { window, canvas } = app;
    window.editor.addTextElement(20, 20);
    const textEl = canvas.querySelector('.text-el');
    const content = textEl.querySelector('.text-content');
    content.tabIndex = 0;
    window.editor.deselectAllTextElements();
    firePointer(textEl, 'pointerdown', { clientX: 100, clientY: 100 });
    content.focus();
    firePointer(textEl, 'pointerup');
    content.click();
    expect(window.document.activeElement).not.toBe(content);
    expect(textEl.classList.contains('editing')).toBe(false);
    expect(textEl.classList.contains('selected')).toBe(true);
  });

  describe('keyboard focus on a text', () => {
    function pressTab(window) {
      window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    }

    function addFocusableText() {
      const { window, canvas } = app;
      window.editor.addTextElement(20, 20);
      const textEl = canvas.querySelector('.text-el');
      const content = textEl.querySelector('.text-content');
      content.tabIndex = 0;
      window.editor.deselectAllTextElements();
      return { window, textEl, content };
    }

    test('Tab then focus enters editing', () => {
      const { window, textEl, content } = addFocusableText();
      pressTab(window);
      content.focus();
      expect(window.document.activeElement).toBe(content);
      expect(textEl.classList.contains('editing')).toBe(true);
      expect(textEl.classList.contains('selected')).toBe(true);
    });

    test('pointerdown after Tab cancels the intent', () => {
      const { window, textEl, content } = addFocusableText();
      pressTab(window);
      firePointer(textEl, 'pointerdown', { clientX: 100, clientY: 100 });
      content.focus();
      expect(window.document.activeElement).not.toBe(content);
      expect(textEl.classList.contains('editing')).toBe(false);
    });
  });

  describe('washi tape drag', () => {
    function addTape() {
      const { window, canvas } = app;
      const tape = { id: 'tape-test', x1: 10, y1: 20, x2: 30, y2: 20, tipo: 0 };
      window.APP_STATE.tapes = [tape];
      window.editor.renderTape(tape);
      const strip = canvas.querySelector('.tape-strip');
      const wrapper = canvas.querySelector('.tape-el');
      return { tape, strip, wrapper };
    }

    test('tape handle drag with touch', () => {
      const { tape, strip, wrapper } = addTape();
      const down = firePointer(strip, 'pointerdown', { clientX: 140, clientY: 93, pointerType: 'touch' });
      expect(down.defaultPrevented).toBe(true);
      expect(wrapper.classList.contains('dragging')).toBe(true);
      firePointer(strip, 'pointermove', { clientX: 210, clientY: 93, pointerType: 'touch' });
      expect(tape.x1).toBeCloseTo(20, 5);
      expect(tape.x2).toBeCloseTo(40, 5);
      expect(tape.y1).toBeCloseTo(20, 5);
      expect(wrapper.style.left).toBe(tape.x1 + '%');
      firePointer(strip, 'pointerup', { pointerType: 'touch' });
      expect(wrapper.classList.contains('dragging')).toBe(false);
    });

    test('tape drag is clamped inside the canvas', () => {
      const { tape, strip } = addTape();
      firePointer(strip, 'pointerdown', { clientX: 140, clientY: 93 });
      firePointer(strip, 'pointermove', { clientX: 9000, clientY: 93 });
      expect(tape.x2).toBeCloseTo(100, 5);
      expect(tape.x1).toBeCloseTo(80, 5);
      firePointer(strip, 'pointerup');
    });

    test('pressing a washi tape ends text editing and saves the text', () => {
      const { window, canvas } = app;
      window.editor.addTextElement(20, 20);
      const data = window.APP_STATE.textElements[0];
      const textEl = canvas.querySelector('.text-el');
      const content = textEl.querySelector('.text-content');
      content.tabIndex = 0;
      const { strip } = addTape();
      window.editor.startEditingTextElement(data.id);
      content.textContent = 'hello';
      expect(window.document.activeElement).toBe(content);
      firePointer(strip, 'pointerdown', { clientX: 140, clientY: 93 });
      expect(window.document.activeElement).not.toBe(content);
      expect(textEl.classList.contains('editing')).toBe(false);
      expect(data.testo).toBe('hello');
    });

    test('tape drag cancel restores the start position', () => {
      const { tape, strip, wrapper } = addTape();
      firePointer(strip, 'pointerdown', { clientX: 140, clientY: 93 });
      firePointer(strip, 'pointermove', { clientX: 280, clientY: 93 });
      expect(tape.x2).not.toBe(30);
      firePointer(strip, 'pointercancel');
      expect(tape.x1).toBe(10);
      expect(tape.x2).toBe(30);
      expect(wrapper.style.left).toBe('10%');
      expect(wrapper.classList.contains('dragging')).toBe(false);
    });

    function clickStrip(strip) {
      const click = new strip.ownerDocument.defaultView.MouseEvent('click', { bubbles: true, cancelable: true });
      strip.dispatchEvent(click);
      return click;
    }

    function dragStrip(strip) {
      firePointer(strip, 'pointerdown', { clientX: 140, clientY: 93 });
      firePointer(strip, 'pointermove', { clientX: 210, clientY: 93 });
      firePointer(strip, 'pointerup');
    }

    test('a real drag swallows the next click only once', () => {
      const { strip } = addTape();
      dragStrip(strip);
      expect(clickStrip(strip).defaultPrevented).toBe(true);
      expect(clickStrip(strip).defaultPrevented).toBe(false);
    });

    test('the swallow listener expires when no click follows the drag', () => {
      jest.useFakeTimers();
      try {
        const { strip } = addTape();
        dragStrip(strip);
        jest.advanceTimersByTime(150);
        expect(clickStrip(strip).defaultPrevented).toBe(false);
      } finally {
        jest.useRealTimers();
      }
    });

    test('a tap without movement does not swallow the click', () => {
      const { strip } = addTape();
      firePointer(strip, 'pointerdown', { clientX: 140, clientY: 93 });
      firePointer(strip, 'pointerup');
      expect(clickStrip(strip).defaultPrevented).toBe(false);
    });
  });
});
