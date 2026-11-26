const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

describe('PointerDrag', () => {
  let window;
  let target;
  let handlers;

  beforeEach(() => {
    ({ window } = loadApp());
    target = window.document.createElement('div');
    window.document.body.appendChild(target);
    handlers = { onStart: jest.fn(), onMove: jest.fn(), onEnd: jest.fn(), onCancel: jest.fn() };
    window.PointerDrag.attach(target, handlers);
  });

  afterEach(() => {
    window.PointerDrag.cancelActive();
    window.PointerDrag.setSuspended(false);
  });

  test('reports deltas from start', () => {
    firePointer(target, 'pointerdown', { clientX: 10, clientY: 10 });
    firePointer(window, 'pointermove', { clientX: 40, clientY: 25 });
    expect(handlers.onMove).toHaveBeenCalledTimes(1);
    expect(handlers.onMove.mock.calls[0][1]).toEqual({ dx: 30, dy: 15 });
    firePointer(window, 'pointerup', { clientX: 40, clientY: 25 });
    expect(handlers.onEnd).toHaveBeenCalledTimes(1);
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('onStart false skips gesture', () => {
    handlers.onStart.mockReturnValue(false);
    const down = firePointer(target, 'pointerdown', { clientX: 10, clientY: 10 });
    firePointer(target, 'pointermove', { clientX: 40, clientY: 25 });
    firePointer(target, 'pointerup', { clientX: 40, clientY: 25 });
    expect(down.defaultPrevented).toBe(false);
    expect(handlers.onMove).not.toHaveBeenCalled();
    expect(handlers.onEnd).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('started gesture prevents default on pointerdown', () => {
    const down = firePointer(target, 'pointerdown');
    expect(down.defaultPrevented).toBe(true);
    expect(window.PointerDrag.isActive()).toBe(true);
  });

  test('pointercancel restores start state', () => {
    firePointer(target, 'pointerdown', { clientX: 10, clientY: 10 });
    firePointer(target, 'pointermove', { clientX: 40, clientY: 25 });
    firePointer(target, 'pointercancel');
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onEnd).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('cancelActive cancels running gesture', () => {
    firePointer(target, 'pointerdown', { clientX: 10, clientY: 10 });
    window.PointerDrag.cancelActive();
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    firePointer(target, 'pointermove', { clientX: 40, clientY: 25 });
    expect(handlers.onMove).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('suspended ignores new gestures', () => {
    window.PointerDrag.setSuspended(true);
    firePointer(target, 'pointerdown');
    expect(handlers.onStart).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('ignores other pointer ids', () => {
    firePointer(target, 'pointerdown', { pointerId: 1 });
    firePointer(target, 'pointermove', { pointerId: 2, clientX: 40, clientY: 25 });
    firePointer(target, 'pointerup', { pointerId: 2 });
    expect(handlers.onMove).not.toHaveBeenCalled();
    expect(handlers.onEnd).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(true);
  });

  test('ignores non-primary pointers and non-main buttons', () => {
    firePointer(target, 'pointerdown', { isPrimary: false });
    firePointer(target, 'pointerdown', { button: 2 });
    expect(handlers.onStart).not.toHaveBeenCalled();
  });

  test('detach stops listening', () => {
    const otherTarget = window.document.createElement('div');
    const otherHandlers = { onStart: jest.fn() };
    const detach = window.PointerDrag.attach(otherTarget, otherHandlers);
    detach();
    firePointer(otherTarget, 'pointerdown');
    expect(otherHandlers.onStart).not.toHaveBeenCalled();
  });

  test('uses pointer capture when available', () => {
    target.setPointerCapture = jest.fn();
    target.releasePointerCapture = jest.fn();
    firePointer(target, 'pointerdown', { pointerId: 7 });
    firePointer(target, 'pointerup', { pointerId: 7 });
    expect(target.setPointerCapture).toHaveBeenCalledWith(7);
    expect(target.releasePointerCapture).toHaveBeenCalledWith(7);
  });

  test('lost pointer capture cancels the gesture', () => {
    firePointer(target, 'pointerdown', { clientX: 10, clientY: 10 });
    firePointer(target, 'lostpointercapture');
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onEnd).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('lost pointer capture of another pointer is ignored', () => {
    firePointer(target, 'pointerdown', { pointerId: 1 });
    firePointer(target, 'lostpointercapture', { pointerId: 2 });
    expect(handlers.onCancel).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(true);
  });

  test('pointermove without pressed buttons cancels the gesture', () => {
    firePointer(target, 'pointerdown', { clientX: 10, clientY: 10 });
    firePointer(window, 'pointermove', { clientX: 40, clientY: 25, buttons: 0 });
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(handlers.onMove).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('a new gesture starts after a lost pointerup', () => {
    firePointer(target, 'pointerdown', { clientX: 10, clientY: 10 });
    firePointer(window, 'pointermove', { buttons: 0 });
    firePointer(target, 'pointerdown', { clientX: 20, clientY: 20 });
    expect(handlers.onStart).toHaveBeenCalledTimes(2);
    expect(window.PointerDrag.isActive()).toBe(true);
  });

  test('releasing the gesture does not fire cancel on later lost capture', () => {
    firePointer(target, 'pointerdown');
    firePointer(target, 'pointerup');
    firePointer(target, 'lostpointercapture');
    expect(handlers.onEnd).toHaveBeenCalledTimes(1);
    expect(handlers.onCancel).not.toHaveBeenCalled();
  });
});
