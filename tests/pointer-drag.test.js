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

  test('onEnd receives the distance from the start', () => {
    firePointer(target, 'pointerdown', { clientX: 10, clientY: 10 });
    firePointer(target, 'pointerup', { clientX: 14, clientY: 30 });
    expect(handlers.onEnd.mock.calls[0][1]).toEqual({ dx: 4, dy: 20 });
  });

  test('without a start condition a lost capture from a child still cancels', () => {
    const child = window.document.createElement('span');
    target.appendChild(child);
    firePointer(target, 'pointerdown');
    firePointer(child, 'lostpointercapture');
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(window.PointerDrag.isActive()).toBe(false);
  });
});

describe('PointerDrag with a start condition', () => {
  let window;
  let target;
  let inner;
  let handlers;

  const press = () => firePointer(target, 'pointerdown', { clientX: 10, clientY: 10 });
  const moveBy = (dx, dy, options) =>
    firePointer(window, 'pointermove', { clientX: 10 + dx, clientY: 10 + dy, ...options });
  const startDrag = () => {
    press();
    moveBy(0, 10);
  };
  const expectSilentEnd = () => {
    expect(handlers.onStart).not.toHaveBeenCalled();
    expect(handlers.onEnd).not.toHaveBeenCalled();
    expect(handlers.onCancel).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(false);
  };

  beforeEach(() => {
    ({ window } = loadApp());
    target = window.document.createElement('div');
    inner = window.document.createElement('span');
    target.appendChild(inner);
    window.document.body.appendChild(target);
    target.setPointerCapture = jest.fn();
    handlers = {
      shouldStart: jest.fn((event, { dy }) => Math.abs(dy) >= 6),
      onStart: jest.fn(),
      onMove: jest.fn(),
      onEnd: jest.fn(),
      onCancel: jest.fn(),
    };
    window.PointerDrag.attach(target, handlers);
  });

  afterEach(() => {
    window.PointerDrag.cancelActive();
    window.PointerDrag.setSuspended(false);
  });

  test('the press alone starts nothing', () => {
    const down = press();
    expect(down.defaultPrevented).toBe(false);
    expect(target.setPointerCapture).not.toHaveBeenCalled();
    expect(handlers.onStart).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(true);
  });

  test('the first accepted move starts the drag', () => {
    press();
    moveBy(0, 3);
    const accepted = moveBy(0, 10);
    expect(handlers.onStart).toHaveBeenCalledTimes(1);
    expect(handlers.onStart).toHaveBeenCalledWith(accepted);
    expect(handlers.onMove).toHaveBeenCalledTimes(1);
    expect(handlers.onMove).toHaveBeenCalledWith(accepted, { dx: 0, dy: 10 });
    expect(target.setPointerCapture).toHaveBeenCalledTimes(1);
  });

  test('later moves do not ask again', () => {
    startDrag();
    moveBy(0, 1);
    expect(handlers.onMove).toHaveBeenCalledTimes(2);
    expect(handlers.shouldStart).toHaveBeenCalledTimes(1);
  });

  test('a release before the start is silent', () => {
    press();
    moveBy(0, 3);
    firePointer(window, 'pointerup', { clientX: 10, clientY: 13 });
    expectSilentEnd();
  });

  test('a cancel before the start is silent', () => {
    press();
    firePointer(window, 'pointercancel');
    expectSilentEnd();
  });

  test('cancelActive before the start is silent', () => {
    press();
    window.PointerDrag.cancelActive();
    moveBy(0, 10);
    expectSilentEnd();
  });

  test('a move without buttons before the start ends the gesture', () => {
    press();
    moveBy(0, 10, { buttons: 0 });
    expectSilentEnd();
    startDrag();
    expect(handlers.onStart).toHaveBeenCalledTimes(1);
    expect(handlers.onMove).toHaveBeenCalledTimes(1);
  });

  test('onStart false drops the gesture', () => {
    handlers.onStart.mockReturnValue(false);
    startDrag();
    firePointer(window, 'pointerup', { clientX: 10, clientY: 20 });
    expect(target.setPointerCapture).not.toHaveBeenCalled();
    expect(handlers.onMove).not.toHaveBeenCalled();
    expect(handlers.onEnd).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(false);
  });

  test('a gesture ended by onStart is neither captured nor moved', () => {
    handlers.onStart.mockImplementation(() => window.PointerDrag.cancelActive());
    startDrag();
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
    expect(target.setPointerCapture).not.toHaveBeenCalled();
    expect(handlers.onMove).not.toHaveBeenCalled();
  });

  test('the end reports the distance', () => {
    startDrag();
    firePointer(window, 'pointerup', { clientX: 14, clientY: 30 });
    expect(handlers.onEnd.mock.calls[0][1]).toEqual({ dx: 4, dy: 20 });
  });

  test('a lost capture of a descendant is ignored', () => {
    startDrag();
    firePointer(inner, 'lostpointercapture');
    expect(handlers.onCancel).not.toHaveBeenCalled();
    expect(window.PointerDrag.isActive()).toBe(true);
  });

  test.each([
    ['the target', () => target],
    ['document', () => window.document],
  ])('a lost capture on %s cancels', (label, lostOn) => {
    startDrag();
    firePointer(lostOn(), 'lostpointercapture');
    expect(handlers.onCancel).toHaveBeenCalledTimes(1);
  });

  test('a suspended engine ignores the press', () => {
    window.PointerDrag.setSuspended(true);
    press();
    moveBy(0, 10);
    expect(handlers.shouldStart).not.toHaveBeenCalled();
  });
});
