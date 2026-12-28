const FullscreenMode = require('../js/fullscreen');
const { document } = globalThis;

function createFakes({ nativeApi = true, lockRejects = false, requestRejects = false, portrait = true } = {}) {
  const doc = new EventTarget();
  doc.fullscreenElement = null;
  doc.documentElement = {};
  doc.exitFullscreen = jest.fn(() => {
    doc.fullscreenElement = null;
    return Promise.resolve();
  });
  if (nativeApi) {
    doc.documentElement.requestFullscreen = jest.fn(() => {
      if (requestRejects) return Promise.reject(new Error('denied'));
      doc.fullscreenElement = doc.documentElement;
      return Promise.resolve();
    });
  }

  const orientation = new EventTarget();
  orientation.lock = jest.fn(() => (lockRejects ? Promise.reject(new Error('unsupported')) : Promise.resolve()));
  orientation.unlock = jest.fn();

  const portraitQuery = new EventTarget();
  portraitQuery.matches = portrait;
  const matchMediaFn = jest.fn(() => portraitQuery);

  const bodyEl = document.createElement('body');

  const controller = FullscreenMode.create({ doc, screenObj: { orientation }, matchMediaFn, bodyEl });

  return {
    doc,
    orientation,
    bodyEl,
    controller,
    setPortrait(value) {
      portraitQuery.matches = value;
      portraitQuery.dispatchEvent(new Event('change'));
    },
    nativeExit() {
      doc.fullscreenElement = null;
      doc.dispatchEvent(new Event('fullscreenchange'));
    },
  };
}

describe('fullscreen mode', () => {
  test('native fullscreen and lock', async () => {
    const { doc, orientation, bodyEl, controller } = createFakes();
    await controller.enter();
    expect(doc.documentElement.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(orientation.lock).toHaveBeenCalledWith('landscape');
    expect(controller.getState()).toMatchObject({ active: true, native: true, pseudo: false });
    expect(bodyEl.classList.contains('fullscreen-active')).toBe(true);
    expect(bodyEl.classList.contains('pseudo-fullscreen')).toBe(false);
  });

  test('webkit prefixed request is used when the standard one is missing', async () => {
    const { doc, controller } = createFakes({ nativeApi: false });
    doc.documentElement.webkitRequestFullscreen = jest.fn(() => {
      doc.webkitFullscreenElement = doc.documentElement;
    });
    await controller.enter();
    expect(doc.documentElement.webkitRequestFullscreen).toHaveBeenCalledTimes(1);
    expect(controller.getState()).toMatchObject({ active: true, native: true, pseudo: false });
  });

  test('lock rejection is tolerated', async () => {
    const { controller } = createFakes({ lockRejects: true });
    await expect(controller.enter()).resolves.toBeUndefined();
    expect(controller.getState()).toMatchObject({ active: true, native: true });
  });

  test('no fullscreen api uses pseudo mode', async () => {
    const { bodyEl, controller } = createFakes({ nativeApi: false });
    await controller.enter();
    expect(controller.getState()).toMatchObject({ active: true, native: false, pseudo: true });
    expect(bodyEl.classList.contains('pseudo-fullscreen')).toBe(true);
    expect(bodyEl.classList.contains('fullscreen-active')).toBe(true);
  });

  test('rejected request falls back to pseudo mode', async () => {
    const { controller } = createFakes({ requestRejects: true });
    await controller.enter();
    expect(controller.getState()).toMatchObject({ active: true, native: false, pseudo: true });
  });

  test('portrait shows rotate hint', async () => {
    const { bodyEl, controller, setPortrait } = createFakes({ portrait: true });
    await controller.enter();
    expect(controller.getState().showRotateHint).toBe(true);
    expect(bodyEl.classList.contains('rotate-hint-visible')).toBe(true);
    setPortrait(false);
    expect(controller.getState().showRotateHint).toBe(false);
    expect(bodyEl.classList.contains('rotate-hint-visible')).toBe(false);
  });

  test('no rotate hint while inactive', () => {
    const { bodyEl, controller } = createFakes({ portrait: true });
    expect(controller.getState().showRotateHint).toBe(false);
    expect(bodyEl.classList.contains('rotate-hint-visible')).toBe(false);
  });

  test('orientation change updates the hint', async () => {
    const { orientation, controller, setPortrait } = createFakes({ portrait: false });
    await controller.enter();
    expect(controller.getState().showRotateHint).toBe(false);
    setPortrait(true);
    orientation.dispatchEvent(new Event('change'));
    expect(controller.getState().showRotateHint).toBe(true);
  });

  test('dismiss hides hint until next enter', async () => {
    const { controller } = createFakes({ portrait: true });
    await controller.enter();
    controller.dismissRotateHint();
    expect(controller.getState().showRotateHint).toBe(false);
    await controller.exit();
    await controller.enter();
    expect(controller.getState().showRotateHint).toBe(true);
  });

  test('native exit resets state', async () => {
    const { orientation, bodyEl, controller, nativeExit } = createFakes();
    await controller.enter();
    nativeExit();
    expect(controller.getState()).toMatchObject({ active: false, native: false, pseudo: false, showRotateHint: false });
    expect(orientation.unlock).toHaveBeenCalledTimes(1);
    expect(bodyEl.className).toBe('');
  });

  test('exit leaves native fullscreen and unlocks', async () => {
    const { doc, orientation, bodyEl, controller } = createFakes();
    await controller.enter();
    await controller.exit();
    expect(doc.exitFullscreen).toHaveBeenCalledTimes(1);
    expect(orientation.unlock).toHaveBeenCalledTimes(1);
    expect(controller.getState().active).toBe(false);
    expect(bodyEl.className).toBe('');
  });

  test('exit from pseudo mode does not call the native exit', async () => {
    const { doc, bodyEl, controller } = createFakes({ nativeApi: false });
    await controller.enter();
    await controller.exit();
    expect(doc.exitFullscreen).not.toHaveBeenCalled();
    expect(bodyEl.className).toBe('');
  });

  test('toggle alternates enter and exit', async () => {
    const { controller } = createFakes();
    await controller.toggle();
    expect(controller.getState().active).toBe(true);
    await controller.toggle();
    expect(controller.getState().active).toBe(false);
  });

  test('listener notified on change and can unsubscribe', async () => {
    const { controller, setPortrait } = createFakes({ portrait: true });
    const listener = jest.fn();
    const unsubscribe = controller.onChange(listener);
    await controller.enter();
    expect(listener).toHaveBeenLastCalledWith(expect.objectContaining({ active: true, showRotateHint: true }));
    const callsAfterEnter = listener.mock.calls.length;
    setPortrait(true);
    expect(listener).toHaveBeenCalledTimes(callsAfterEnter);
    setPortrait(false);
    expect(listener).toHaveBeenCalledTimes(callsAfterEnter + 1);
    unsubscribe();
    setPortrait(true);
    expect(listener).toHaveBeenCalledTimes(callsAfterEnter + 1);
  });

  test('kept fullscreen does not lock', async () => {
    const { doc, orientation, controller } = createFakes();
    await controller.enter({ keepAcrossScreens: true });
    expect(doc.documentElement.requestFullscreen).toHaveBeenCalledTimes(1);
    expect(orientation.lock).not.toHaveBeenCalled();
    expect(controller.getState()).toMatchObject({ active: true, native: true, keepsAcrossScreens: true });
  });

  test('kept fullscreen shows no rotate hint', async () => {
    const { bodyEl, controller, setPortrait } = createFakes({ portrait: true });
    await controller.enter({ keepAcrossScreens: true });
    expect(controller.getState().showRotateHint).toBe(false);
    setPortrait(false);
    setPortrait(true);
    expect(controller.getState().showRotateHint).toBe(false);
    expect(bodyEl.classList.contains('rotate-hint-visible')).toBe(false);
  });

  test('kept fullscreen works in pseudo mode', async () => {
    const { controller } = createFakes({ nativeApi: false });
    await controller.enter({ keepAcrossScreens: true });
    expect(controller.getState()).toMatchObject({
      active: true,
      pseudo: true,
      keepsAcrossScreens: true,
      showRotateHint: false,
    });
  });

  test.each([
    ['enter', (controller) => controller.enter()],
    ['toggle', (controller) => controller.toggle()],
  ])('plain %s locks and does not keep across screens', async (_name, open) => {
    const { orientation, controller } = createFakes();
    await open(controller);
    expect(controller.getState()).toMatchObject({ active: true, keepsAcrossScreens: false });
    expect(orientation.lock).toHaveBeenCalledWith('landscape');
  });

  test('plain enter over a kept fullscreen drops the mark and brings the hint back', async () => {
    const { orientation, controller } = createFakes({ portrait: true });
    await controller.enter({ keepAcrossScreens: true });
    await controller.enter();
    expect(controller.getState()).toMatchObject({ keepsAcrossScreens: false, showRotateHint: true });
    expect(orientation.lock).toHaveBeenCalledWith('landscape');
  });

  test('exit forgets the mark', async () => {
    const { controller } = createFakes({ portrait: true });
    await controller.enter({ keepAcrossScreens: true });
    await controller.exit();
    expect(controller.getState().keepsAcrossScreens).toBe(false);
    await controller.enter();
    expect(controller.getState()).toMatchObject({ showRotateHint: true, keepsAcrossScreens: false });
  });

  test('native exit forgets the mark', async () => {
    const { controller, nativeExit } = createFakes();
    await controller.enter({ keepAcrossScreens: true });
    nativeExit();
    expect(controller.getState()).toMatchObject({ active: false, keepsAcrossScreens: false });
  });

  test('the mark reaches listeners with the active state, after the browser has answered', async () => {
    const { controller } = createFakes();
    const listener = jest.fn();
    controller.onChange(listener);
    const entering = controller.enter({ keepAcrossScreens: true });
    expect(controller.getState()).toMatchObject({ active: false, keepsAcrossScreens: false });
    await entering;
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenLastCalledWith(expect.objectContaining({ active: true, keepsAcrossScreens: true }));
  });
});
