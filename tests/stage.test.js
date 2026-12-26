const SheetStage = require('../js/stage');
const ZoomMath = require('../js/zoom-math');
const PointerDrag = require('../js/pointer-drag');
const { firePointer } = require('./helpers/pointer');
const { evaluateMediaQuery } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');
const { window } = globalThis;
const { document } = window;

function stubMatchMedia(mobile) {
  window.matchMedia = () => ({ matches: mobile });
}

function mountStage({ mobile = true, width = 390, height = 600 } = {}) {
  stubMatchMedia(mobile);
  const stageEl = document.createElement('div');
  const sheetEl = document.createElement('div');
  Object.defineProperty(stageEl, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(stageEl, 'clientHeight', { value: height, configurable: true });
  stageEl.appendChild(sheetEl);
  document.body.appendChild(stageEl);
  SheetStage.mount({ stageEl, sheetEl });
  SheetStage.setSheetSize({ width: 700, height: 466.67 });
  return { stageEl, sheetEl };
}

describe('sheet stage', () => {
  const originalInnerHeight = window.innerHeight;

  afterEach(() => {
    document.body.innerHTML = '';
    delete window.ResizeObserver;
    window.innerHeight = originalInnerHeight;
  });

  test('reference sizes', () => {
    const biglietto = SheetStage.sheetReferenceSize('biglietto');
    expect(biglietto.width).toBe(700);
    expect(biglietto.height).toBeCloseTo(466.67, 2);
    expect(SheetStage.sheetReferenceSize('striscione')).toEqual({ width: 900, height: 225 });
    expect(SheetStage.sheetReferenceSize('segnalibro')).toEqual({ width: 220, height: 660 });
    const certificato = SheetStage.sheetReferenceSize('certificato');
    expect(certificato.width).toBe(500);
    expect(certificato.height).toBeCloseTo(707.14, 2);
    const invito = SheetStage.sheetReferenceSize('invito');
    expect(invito.width).toBe(600);
    expect(invito.height).toBeCloseTo(424.24, 2);
    const landscape = SheetStage.sheetReferenceSize('colora', { orientation: 'landscape' });
    expect(landscape.width).toBe(800);
    expect(landscape.height).toBeCloseTo(565.66, 2);
    const portrait = SheetStage.sheetReferenceSize('colora', { orientation: 'portrait' });
    expect(portrait.width).toBe(560);
    expect(portrait.height).toBeCloseTo(792, 0);
    expect(SheetStage.sheetReferenceSize('libero', { freeSize: { w: 15, h: 10 } })).toEqual({ width: 900, height: 600 });
  });

  test('fit writes transform', () => {
    const { sheetEl } = mountStage();
    expect(sheetEl.style.transform).toContain('scale(0.511');
    expect(sheetEl.style.transformOrigin).toBe('0 0');
    expect(sheetEl.style.position).toBe('absolute');
    expect(SheetStage.getFitScale()).toBeCloseTo(0.5114, 3);
    expect(SheetStage.isAtFit()).toBe(true);
  });

  test('desktop stage height follows the scaled sheet', () => {
    window.innerHeight = 2000;
    const { stageEl, sheetEl } = mountStage({ mobile: false, width: 1000 });
    expect(sheetEl.style.transform).toContain('scale(1)');
    expect(stageEl.style.height).toBe(`${466.67 + 96}px`);
  });

  describe('desktop viewport height', () => {
    const originalInnerHeight = window.innerHeight;
    const originalScrollY = window.scrollY;

    function setViewport({ innerHeight, scrollY = 0 }) {
      window.innerHeight = innerHeight;
      window.scrollY = scrollY;
    }

    function mountDesktopStage({ top, width }) {
      stubMatchMedia(false);
      const stageEl = document.createElement('div');
      const sheetEl = document.createElement('div');
      Object.defineProperty(stageEl, 'clientWidth', { value: width, configurable: true });
      Object.defineProperty(stageEl, 'clientHeight', { value: 0, configurable: true });
      stageEl.getBoundingClientRect = () => ({ top, left: 0 });
      stageEl.appendChild(sheetEl);
      document.body.appendChild(stageEl);
      SheetStage.mount({ stageEl, sheetEl });
      SheetStage.setSheetSize({ width: 500, height: 666.67 });
      return { stageEl, sheetEl };
    }

    afterEach(() => {
      window.innerHeight = originalInnerHeight;
      window.scrollY = originalScrollY;
      SheetStage.setRightInset(0);
    });

    test('desktop right inset narrows the fit width and keeps the sheet left of the panel', () => {
      setViewport({ innerHeight: 2000 });
      mountDesktopStage({ top: 0, width: 500 });
      expect(SheetStage.getFitScale()).toBeCloseTo((500 - 96) / 500, 3);
      SheetStage.setRightInset(200);
      expect(SheetStage.getFitScale()).toBeCloseTo((300 - 96) / 500, 3);
      const view = SheetStage.getView();
      expect(view.x + 500 * view.scale / 2).toBeCloseTo(300 / 2, 3);
      SheetStage.setRightInset(0);
      expect(SheetStage.getFitScale()).toBeCloseTo((500 - 96) / 500, 3);
    });

    test('desktop zoom survives a right inset', () => {
      setViewport({ innerHeight: 2000 });
      mountDesktopStage({ top: 0, width: 500 });
      for (let step = 0; step < 3; step += 1) SheetStage.zoomIn();
      const zoomedScale = SheetStage.getView().scale;
      SheetStage.setRightInset(200);
      expect(SheetStage.getView().scale).toBe(zoomedScale);
      expect(SheetStage.getFitScale()).toBeCloseTo((300 - 96) / 500, 3);
    });

    describe('framed desktop fit', () => {
      const sheet = { width: 500, height: 666.67 };
      const viewport = { width: 1920, height: 1000 };
      let originalMatchMedia;

      function installViewport(width, height) {
        viewport.width = width;
        viewport.height = height;
        window.matchMedia = (query) => ({
          get matches() {
            return evaluateMediaQuery(query, viewport.width, viewport.height);
          },
          media: query,
        });
      }

      function mountFrame({ top, clientTop, clientHeight, scrollTop = 0 }) {
        const frameEl = document.createElement('div');
        frameEl.id = 'app-frame';
        frameEl.getBoundingClientRect = () => ({ top, left: 0 });
        Object.defineProperty(frameEl, 'clientTop', { value: clientTop, configurable: true });
        Object.defineProperty(frameEl, 'clientHeight', { value: clientHeight, configurable: true });
        Object.defineProperty(frameEl, 'scrollTop', { value: scrollTop, configurable: true });
        document.body.appendChild(frameEl);
        return frameEl;
      }

      function mountFramedStage({ top, width }) {
        const stageEl = document.createElement('div');
        const sheetEl = document.createElement('div');
        Object.defineProperty(stageEl, 'clientWidth', { value: width, configurable: true });
        Object.defineProperty(stageEl, 'clientHeight', { value: 0, configurable: true });
        stageEl.getBoundingClientRect = () => ({ top, left: 0 });
        stageEl.appendChild(sheetEl);
        document.getElementById('app-frame').appendChild(stageEl);
        SheetStage.mount({ stageEl, sheetEl });
        SheetStage.setSheetSize(sheet);
        return { stageEl, sheetEl };
      }

      beforeEach(() => {
        originalMatchMedia = window.matchMedia;
      });

      afterEach(() => {
        window.matchMedia = originalMatchMedia;
        document.getElementById('app-frame')?.remove();
      });

      test('framed fit measures the frame inner area, not the window', () => {
        installViewport(1920, 1000);
        setViewport({ innerHeight: 5000 });
        mountFrame({ top: 24, clientTop: 54, clientHeight: 800 });
        mountFramedStage({ top: 170, width: 1000 });
        expect(SheetStage.getFitScale()).toBe(
          ZoomMath.computeFitScale({ width: 1000, height: 24 + 54 + 800 - 170 - 128 }, sheet, 48),
        );
      });

      test('framed fit ignores the frame scroll position', () => {
        installViewport(1920, 1000);
        setViewport({ innerHeight: 5000 });
        mountFrame({ top: 24, clientTop: 54, clientHeight: 800, scrollTop: 100 });
        mountFramedStage({ top: 70, width: 1000 });
        expect(SheetStage.getFitScale()).toBe(
          ZoomMath.computeFitScale({ width: 1000, height: 24 + 54 + 800 - 170 - 128 }, sheet, 48),
        );
      });

      test('compact frame uses 24 px stage padding', () => {
        installViewport(1366, 657);
        setViewport({ innerHeight: 657 });
        mountFrame({ top: 12, clientTop: 26, clientHeight: 549 });
        const { stageEl } = mountFramedStage({ top: 104, width: 1000 });
        const scale = ZoomMath.computeFitScale({ width: 1000, height: 12 + 26 + 549 - 104 - 128 }, sheet, 24);
        expect(SheetStage.getFitScale()).toBe(scale);
        expect(stageEl.style.height).toBe(`${666.67 * scale + 48}px`);
      });

      test('unframed desktop below 1200 px still uses the window height', () => {
        installViewport(1100, 800);
        setViewport({ innerHeight: 800 });
        mountFrame({ top: 24, clientTop: 54, clientHeight: 800 });
        mountFramedStage({ top: 90, width: 1000 });
        expect(SheetStage.getFitScale()).toBe(
          ZoomMath.computeFitScale({ width: 1000, height: 800 - 90 - 128 }, sheet, 48),
        );
      });

      test('resize across 1200 px switches to the frame measure', () => {
        installViewport(1100, 800);
        setViewport({ innerHeight: 800 });
        mountFrame({ top: 12, clientTop: 26, clientHeight: 692 });
        mountFramedStage({ top: 104, width: 1000 });
        expect(SheetStage.getFitScale()).toBe(
          ZoomMath.computeFitScale({ width: 1000, height: 800 - 104 - 128 }, sheet, 48),
        );
        installViewport(1366, 800);
        window.dispatchEvent(new window.Event('resize'));
        expect(SheetStage.getFitScale()).toBe(
          ZoomMath.computeFitScale({ width: 1000, height: 12 + 26 + 692 - 104 - 128 }, sheet, 24),
        );
      });
    });

    test('desktop fit uses the width when the viewport is tall', () => {
      setViewport({ innerHeight: 2000 });
      const { stageEl, sheetEl } = mountDesktopStage({ top: 0, width: 946 });
      expect(sheetEl.style.transform).toContain('scale(1)');
      expect(stageEl.style.height).toBe(`${666.67 + 96}px`);
      SheetStage.setSheetSize({ width: 900, height: 225 });
      expect(sheetEl.style.transform).toContain('scale(0.944');
      expect(SheetStage.getFitScale()).toBeCloseTo(850 / 900, 3);
      expect(stageEl.style.height).toBe(`${225 * (850 / 900) + 96}px`);
    });

    test('desktop fit respects the viewport height', () => {
      setViewport({ innerHeight: 600 });
      const { stageEl } = mountDesktopStage({ top: 100, width: 1000 });
      expect(SheetStage.getFitScale()).toBeCloseTo((372 - 96) / 666.67, 3);
      expect(parseFloat(stageEl.style.height)).toBeCloseTo(666.67 * SheetStage.getFitScale() + 96, 2);
    });

    test('unframed fit leaves room for the bottom frame edge', () => {
      document.body.style.setProperty('--frame-edge', '6px');
      setViewport({ innerHeight: 600 });
      const withEdge = mountDesktopStage({ top: 100, width: 1000 });
      const transformWithEdge = withEdge.sheetEl.style.transform;
      const heightWithEdge = withEdge.stageEl.style.height;
      document.body.innerHTML = '';
      document.body.style.removeProperty('--frame-edge');
      setViewport({ innerHeight: 594 });
      const withoutEdge = mountDesktopStage({ top: 100, width: 1000 });
      expect(transformWithEdge).toBe(withoutEdge.sheetEl.style.transform);
      expect(heightWithEdge).toBe(withoutEdge.stageEl.style.height);
    });

    test('desktop fit uses the document offset when the page is scrolled', () => {
      setViewport({ innerHeight: 600, scrollY: 60 });
      mountDesktopStage({ top: 40, width: 1000 });
      expect(SheetStage.getFitScale()).toBeCloseTo((372 - 96) / 666.67, 3);
    });

    test('very short desktop window floors the fit scale', () => {
      setViewport({ innerHeight: 520 });
      expect(() => mountDesktopStage({ top: 400, width: 1000 })).not.toThrow();
      expect(SheetStage.getFitScale()).toBe(
        ZoomMath.computeFitScale({ width: 1000, height: 0 }, { width: 500, height: 666.67 }, 48),
      );
    });

    test('desktop window height change refits', () => {
      setViewport({ innerHeight: 2000 });
      mountDesktopStage({ top: 0, width: 1000 });
      const tallScale = SheetStage.getFitScale();
      setViewport({ innerHeight: 600 });
      window.dispatchEvent(new window.Event('resize'));
      expect(SheetStage.getFitScale()).toBeLessThan(tallScale);
    });
  });

  test('indicator shows percentage of the fit scale', () => {
    const stageEl = document.createElement('div');
    const sheetEl = document.createElement('div');
    const indicatorEl = document.createElement('span');
    stubMatchMedia(true);
    Object.defineProperty(stageEl, 'clientWidth', { value: 390 });
    Object.defineProperty(stageEl, 'clientHeight', { value: 600 });
    SheetStage.mount({ stageEl, sheetEl, indicatorEl });
    SheetStage.setSheetSize({ width: 700, height: 466.67 });
    expect(indicatorEl.textContent).toBe('100%');
    expect(indicatorEl.hidden).toBe(true);
    const restore = SheetStage.neutralize();
    expect(indicatorEl.textContent).toBe('196%');
    expect(indicatorEl.hidden).toBe(false);
    restore();
  });

  test('fit follows the stage size observed after mount', () => {
    const observers = [];
    window.ResizeObserver = class {
      constructor(callback) {
        this.callback = callback;
        this.disconnect = jest.fn();
        observers.push(this);
      }
      observe() {}
    };
    stubMatchMedia(true);
    const stageEl = document.createElement('div');
    const sheetEl = document.createElement('div');
    let stageHeight = 518;
    Object.defineProperty(stageEl, 'clientWidth', { value: 390 });
    Object.defineProperty(stageEl, 'clientHeight', { get: () => stageHeight });
    SheetStage.mount({ stageEl, sheetEl });
    SheetStage.setSheetSize({ width: 220, height: 660 });
    const staleScale = SheetStage.getFitScale();
    stageHeight = 320;
    observers[0].callback();
    expect(SheetStage.getFitScale()).toBeLessThan(staleScale);
    expect(SheetStage.getFitScale()).toBeCloseTo((320 - 32) / 660, 3);
    SheetStage.mount({ stageEl, sheetEl });
    expect(observers[0].disconnect).toHaveBeenCalled();
  });

  test('desktop height-only size changes do not refit', () => {
    const observers = [];
    window.ResizeObserver = class {
      constructor(callback) {
        this.callback = callback;
        this.disconnect = () => {};
        observers.push(this);
      }
      observe() {}
    };
    const { stageEl, sheetEl } = mountStage({ mobile: false, width: 946 });
    SheetStage.setSheetSize({ width: 900, height: 225 });
    const transformBefore = sheetEl.style.transform;
    Object.defineProperty(stageEl, 'clientHeight', { value: 999, configurable: true });
    observers[observers.length - 1].callback();
    expect(sheetEl.style.transform).toBe(transformBefore);
    Object.defineProperty(stageEl, 'clientWidth', { value: 600, configurable: true });
    observers[observers.length - 1].callback();
    expect(sheetEl.style.transform).not.toBe(transformBefore);
  });

  test('fit is postponed while neutralized and applied on restore', () => {
    const { stageEl, sheetEl } = mountStage();
    const restore = SheetStage.neutralize();
    Object.defineProperty(stageEl, 'clientWidth', { value: 300, configurable: true });
    SheetStage.fit();
    expect(sheetEl.style.transform).toContain('scale(1)');
    restore();
    expect(sheetEl.style.transform).toContain('scale(0.3');
  });

  test('neutralize sets scale 1', () => {
    const { stageEl, sheetEl } = mountStage();
    const before = sheetEl.style.transform;
    const restore = SheetStage.neutralize();
    expect(sheetEl.style.transform).toContain('scale(1)');
    expect(sheetEl.style.transform).toContain('translate(0px, 0px)');
    expect(stageEl.style.overflow).toBe('visible');
    restore();
    expect(sheetEl.style.transform).toBe(before);
    expect(stageEl.style.overflow).toBe('');
  });

  test('withNeutralTransform restores after rejection', async () => {
    const { sheetEl } = mountStage();
    const before = sheetEl.style.transform;
    let transformInside = '';
    await expect(SheetStage.withNeutralTransform(async () => {
      transformInside = sheetEl.style.transform;
      throw new Error('capture failed');
    })).rejects.toThrow('capture failed');
    expect(transformInside).toContain('scale(1)');
    expect(sheetEl.style.transform).toBe(before);
  });

  test('layoutSize reads unscaled offset size', () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'offsetWidth', { value: 700 });
    Object.defineProperty(el, 'offsetHeight', { value: 466 });
    expect(SheetStage.layoutSize(el)).toEqual({ width: 700, height: 466 });
  });

  test('neutralize restore is one-shot', () => {
    const { stageEl, sheetEl } = mountStage();
    const firstRestore = SheetStage.neutralize();
    const secondRestore = SheetStage.neutralize();
    firstRestore();
    firstRestore();
    Object.defineProperty(stageEl, 'clientWidth', { value: 300, configurable: true });
    SheetStage.fit();
    expect(sheetEl.style.transform).toContain('scale(1)');
    secondRestore();
    expect(sheetEl.style.transform).toContain('scale(0.3');
  });

  describe('zoom and pan', () => {
    function mountZoomStage({ controls = false, ...options } = {}) {
      const mounted = mountStage(options);
      const indicatorEl = document.createElement('span');
      indicatorEl.className = 'zoom-indicator';
      mounted.stageEl.appendChild(indicatorEl);
      if (controls) {
        const controlsEl = document.createElement('div');
        controlsEl.className = 'zoom-controls';
        ['in', 'out', 'fit', 'pan'].forEach((action) => {
          const button = document.createElement('button');
          button.dataset.zoomAction = action;
          if (action === 'pan') button.setAttribute('aria-pressed', 'false');
          controlsEl.appendChild(button);
        });
        mounted.stageEl.appendChild(controlsEl);
      }
      SheetStage.mount({ stageEl: mounted.stageEl, sheetEl: mounted.sheetEl });
      SheetStage.setSheetSize({ width: 700, height: 466.67 });
      return { ...mounted, indicatorEl };
    }

    function stubResizeObserver() {
      const observers = [];
      window.ResizeObserver = class {
        constructor(callback) {
          this.callback = callback;
          this.disconnect = jest.fn();
          observers.push(this);
        }
        observe() {}
      };
      return observers;
    }

    function fireWheel(target, options) {
      const event = new window.WheelEvent('wheel', { bubbles: true, cancelable: true, ...options });
      target.dispatchEvent(event);
      return event;
    }

    afterEach(() => {
      PointerDrag.cancelActive();
      PointerDrag.setSuspended(false);
    });

    test('pinch zooms and cancels active drag', () => {
      const { stageEl, sheetEl } = mountZoomStage();
      const dragEl = document.createElement('div');
      stageEl.appendChild(dragEl);
      const onCancel = jest.fn();
      PointerDrag.attach(dragEl, { onCancel });
      const fitScale = SheetStage.getFitScale();
      firePointer(dragEl, 'pointerdown', { pointerId: 1, clientX: 100, clientY: 300 });
      expect(PointerDrag.isActive()).toBe(true);
      firePointer(dragEl, 'pointerdown', { pointerId: 2, clientX: 200, clientY: 300, isPrimary: false });
      expect(onCancel).toHaveBeenCalledTimes(1);
      firePointer(dragEl, 'pointermove', { pointerId: 1, clientX: 50, clientY: 300 });
      firePointer(dragEl, 'pointermove', { pointerId: 2, clientX: 250, clientY: 300, isPrimary: false });
      expect(SheetStage.getView().scale).toBeCloseTo(fitScale * 2, 5);
      expect(sheetEl.style.transform).toContain(`scale(${SheetStage.getView().scale})`);
      firePointer(dragEl, 'pointerup', { pointerId: 1 });
      firePointer(dragEl, 'pointerup', { pointerId: 2, isPrimary: false });
      firePointer(dragEl, 'pointerdown', { pointerId: 3, clientX: 10, clientY: 10 });
      expect(PointerDrag.isActive()).toBe(true);
      firePointer(dragEl, 'pointerup', { pointerId: 3 });
    });

    function startPinchDuringDrag() {
      const { stageEl } = mountZoomStage();
      const dragEl = document.createElement('div');
      stageEl.appendChild(dragEl);
      PointerDrag.attach(dragEl, {});
      firePointer(dragEl, 'pointerdown', { pointerId: 1, clientX: 100, clientY: 300 });
      firePointer(dragEl, 'pointerdown', { pointerId: 2, clientX: 200, clientY: 300, isPrimary: false });
      return dragEl;
    }

    test('a finger lifted outside the stage ends its pinch point', () => {
      const dragEl = startPinchDuringDrag();
      firePointer(document.body, 'pointerup', { pointerId: 2, isPrimary: false });
      firePointer(dragEl, 'pointerup', { pointerId: 1 });
      const viewAfterLift = SheetStage.getView();
      firePointer(dragEl, 'pointerdown', { pointerId: 5, clientX: 10, clientY: 10 });
      expect(PointerDrag.isActive()).toBe(true);
      firePointer(dragEl, 'pointermove', { pointerId: 5, clientX: 60, clientY: 10 });
      expect(SheetStage.getView()).toEqual(viewAfterLift);
      firePointer(dragEl, 'pointerup', { pointerId: 5 });
    });

    test('pointercancel outside the stage ends the pinch and unsuspends', () => {
      const dragEl = startPinchDuringDrag();
      firePointer(document.body, 'pointercancel', { pointerId: 2, isPrimary: false });
      const viewAfterCancel = SheetStage.getView();
      firePointer(dragEl, 'pointermove', { pointerId: 1, clientX: 50, clientY: 300 });
      expect(SheetStage.getView()).toEqual(viewAfterCancel);
      firePointer(document.body, 'pointercancel', { pointerId: 1 });
      firePointer(dragEl, 'pointerdown', { pointerId: 6, clientX: 10, clientY: 10 });
      expect(PointerDrag.isActive()).toBe(true);
      firePointer(dragEl, 'pointerup', { pointerId: 6 });
    });

    test('mount clears pinch state and a stale suspension', () => {
      startPinchDuringDrag();
      const { stageEl } = mountZoomStage();
      const dragEl = document.createElement('div');
      stageEl.appendChild(dragEl);
      PointerDrag.attach(dragEl, {});
      firePointer(dragEl, 'pointerdown', { pointerId: 7, clientX: 10, clientY: 10 });
      expect(PointerDrag.isActive()).toBe(true);
      firePointer(dragEl, 'pointerup', { pointerId: 7 });
    });

    test('lifting one finger ends the pinch and drags nothing', () => {
      const { stageEl } = mountZoomStage();
      const dragEl = document.createElement('div');
      stageEl.appendChild(dragEl);
      PointerDrag.attach(dragEl, {});
      firePointer(dragEl, 'pointerdown', { pointerId: 1, clientX: 100, clientY: 300 });
      firePointer(dragEl, 'pointerdown', { pointerId: 2, clientX: 200, clientY: 300, isPrimary: false });
      firePointer(dragEl, 'pointerup', { pointerId: 2, isPrimary: false });
      const viewAfterLift = SheetStage.getView();
      firePointer(dragEl, 'pointermove', { pointerId: 1, clientX: 50, clientY: 300 });
      expect(SheetStage.getView()).toEqual(viewAfterLift);
      firePointer(dragEl, 'pointerdown', { pointerId: 4, clientX: 10, clientY: 10 });
      expect(PointerDrag.isActive()).toBe(false);
      firePointer(dragEl, 'pointerup', { pointerId: 1 });
      firePointer(dragEl, 'pointerup', { pointerId: 4 });
      firePointer(dragEl, 'pointerdown', { pointerId: 5, clientX: 10, clientY: 10 });
      expect(PointerDrag.isActive()).toBe(true);
      firePointer(dragEl, 'pointerup', { pointerId: 5 });
    });

    test('one finger does not pan', () => {
      const { stageEl } = mountZoomStage();
      const before = SheetStage.getView();
      firePointer(stageEl, 'pointerdown', { pointerId: 1, clientX: 100, clientY: 300 });
      firePointer(stageEl, 'pointermove', { pointerId: 1, clientX: 40, clientY: 200 });
      firePointer(stageEl, 'pointerup', { pointerId: 1 });
      expect(SheetStage.getView()).toEqual(before);
    });

    test('pinch pans with the midpoint and stays inside the pan limits', () => {
      const { stageEl } = mountZoomStage();
      firePointer(stageEl, 'pointerdown', { pointerId: 1, clientX: 100, clientY: 300 });
      firePointer(stageEl, 'pointerdown', { pointerId: 2, clientX: 200, clientY: 300, isPrimary: false });
      firePointer(stageEl, 'pointermove', { pointerId: 1, clientX: -2000, clientY: 300 });
      firePointer(stageEl, 'pointermove', { pointerId: 2, clientX: 4000, clientY: 300, isPrimary: false });
      const view = SheetStage.getView();
      expect(view.scale).toBe(4);
      expect(view).toEqual(ZoomMath.clampPan(view, { width: 390, height: 600 }, { width: 700, height: 466.67 }));
      firePointer(stageEl, 'pointerup', { pointerId: 1 });
      firePointer(stageEl, 'pointerup', { pointerId: 2, isPrimary: false });
    });

    test('ctrl+wheel zooms at cursor', () => {
      const { stageEl } = mountZoomStage();
      const fitScale = SheetStage.getFitScale();
      const plain = fireWheel(stageEl, { deltaY: -100, clientX: 200, clientY: 300 });
      expect(plain.defaultPrevented).toBe(false);
      expect(SheetStage.getView().scale).toBe(fitScale);
      const zoomed = fireWheel(stageEl, { ctrlKey: true, deltaY: -100, clientX: 200, clientY: 300 });
      expect(zoomed.defaultPrevented).toBe(true);
      expect(SheetStage.getView().scale).toBeGreaterThan(fitScale);
      const zoomedOut = fireWheel(stageEl, { ctrlKey: true, deltaY: 100000, clientX: 200, clientY: 300 });
      expect(zoomedOut.defaultPrevented).toBe(true);
      expect(SheetStage.getView().scale).toBe(fitScale);
    });

    test('ctrl+wheel keeps the point under the cursor still', () => {
      const { stageEl } = mountZoomStage({ width: 1000, height: 800 });
      SheetStage.setSheetSize({ width: 1800, height: 1200 });
      fireWheel(stageEl, { ctrlKey: true, deltaY: -300, clientX: 500, clientY: 400 });
      const before = SheetStage.getView();
      const sheetPoint = { x: (500 - before.x) / before.scale, y: (400 - before.y) / before.scale };
      fireWheel(stageEl, { ctrlKey: true, deltaY: -100, clientX: 500, clientY: 400 });
      const after = SheetStage.getView();
      expect(after.scale).toBeGreaterThan(before.scale);
      expect(after.x + sheetPoint.x * after.scale).toBeCloseTo(500, 5);
      expect(after.y + sheetPoint.y * after.scale).toBeCloseTo(400, 5);
    });

    describe('moving the zoomed sheet', () => {
      const stageSize = { width: 390, height: 300 };
      const sheet = { width: 700, height: 466.67 };

      afterEach(() => {
        SheetStage.setRightInset(0);
      });

      function resizeStage(stageEl, { width, height }) {
        Object.defineProperty(stageEl, 'clientWidth', { value: width, configurable: true });
        Object.defineProperty(stageEl, 'clientHeight', { value: height, configurable: true });
      }

      function expectHand({ stageEl, panButton }, isOn) {
        expect(panButton.getAttribute('aria-pressed')).toBe(String(isOn));
        expect(stageEl.classList.contains('pan-mode')).toBe(isOn);
        expect(SheetStage.isAtFit()).toBe(!isOn);
      }

      function mountZoomedStage(size = stageSize) {
        const mounted = mountZoomStage({ controls: true, ...size });
        for (let step = 0; step < 6; step += 1) SheetStage.zoomIn();
        const canvasEl = document.createElement('div');
        mounted.stageEl.appendChild(canvasEl);
        const listeners = { pointerdown: jest.fn(), click: jest.fn() };
        Object.entries(listeners).forEach(([type, listener]) => canvasEl.addEventListener(type, listener));
        const panButton = mounted.stageEl.querySelector('[data-zoom-action="pan"]');
        return { ...mounted, canvasEl, listeners, panButton };
      }

      function dragWith(target, pointerOptions) {
        firePointer(target, 'pointerdown', { clientX: 200, clientY: 150, ...pointerOptions });
        firePointer(target, 'pointermove', { clientX: 170, clientY: 130, ...pointerOptions });
        firePointer(target, 'pointerup', { clientX: 170, clientY: 130, ...pointerOptions });
        target.click();
      }

      test('plain wheel pans a zoomed sheet', () => {
        const { stageEl } = mountZoomedStage();
        const before = SheetStage.getView();
        const event = fireWheel(stageEl, { deltaY: 50 });
        const after = SheetStage.getView();
        expect(event.defaultPrevented).toBe(true);
        expect(after.scale).toBe(before.scale);
        expect(after.y).toBeCloseTo(before.y - 50, 6);
        expect(after.x).toBe(before.x);
      });

      test('wheel line mode moves by whole lines and deltaX moves sideways', () => {
        const { stageEl } = mountZoomedStage();
        const before = SheetStage.getView();
        fireWheel(stageEl, { deltaY: 1, deltaX: 2, deltaMode: 1 });
        const after = SheetStage.getView();
        expect(after.y).toBeCloseTo(before.y - 33, 6);
        expect(after.x).toBeCloseTo(before.x - 66, 6);
      });

      test('shift wheel pans sideways', () => {
        const { stageEl } = mountZoomedStage();
        const before = SheetStage.getView();
        const event = fireWheel(stageEl, { shiftKey: true, deltaY: 50 });
        const after = SheetStage.getView();
        expect(event.defaultPrevented).toBe(true);
        expect(after.x).toBeCloseTo(before.x - 50, 6);
        expect(after.y).toBe(before.y);
      });

      test('wheel pan stops at the sheet edges', () => {
        const { stageEl } = mountZoomedStage();
        fireWheel(stageEl, { deltaY: 100000 });
        const view = SheetStage.getView();
        expect(view).toEqual(ZoomMath.clampPan({ ...view, y: -100000 }, stageSize, sheet));
        expect(view.y).toBeGreaterThan(-100000);
      });

      test('plain wheel at fit is left to the page', () => {
        const { stageEl } = mountZoomStage(stageSize);
        const before = SheetStage.getView();
        const event = fireWheel(stageEl, { deltaY: 50 });
        expect(event.defaultPrevented).toBe(false);
        expect(SheetStage.getView()).toEqual(before);
      });

      test('the hand drags the sheet and hides the gesture from the tools', () => {
        const { canvasEl, listeners, panButton } = mountZoomedStage();
        panButton.click();
        const before = SheetStage.getView();
        dragWith(canvasEl, { pointerType: 'mouse' });
        const after = SheetStage.getView();
        expect(after.x).toBeCloseTo(before.x - 30, 6);
        expect(after.y).toBeCloseTo(before.y - 20, 6);
        expect(listeners.pointerdown).not.toHaveBeenCalled();
        expect(listeners.click).not.toHaveBeenCalled();
      });

      test('the hand also hides mousedown and dblclick from the tools', () => {
        const { stageEl, canvasEl, panButton } = mountZoomedStage();
        const mouseListener = jest.fn();
        canvasEl.addEventListener('mousedown', mouseListener);
        canvasEl.addEventListener('dblclick', mouseListener);
        panButton.click();
        ['mousedown', 'dblclick'].forEach((type) => {
          const event = new window.MouseEvent(type, { bubbles: true, cancelable: true });
          canvasEl.dispatchEvent(event);
          expect(event.defaultPrevented).toBe(true);
        });
        expect(mouseListener).not.toHaveBeenCalled();
        expect(stageEl.classList.contains('pan-mode')).toBe(true);
      });

      test('the hand stays on and shows grabbing while a drag runs', () => {
        const { stageEl, canvasEl, panButton } = mountZoomedStage();
        panButton.click();
        expect(panButton.getAttribute('aria-pressed')).toBe('true');
        expect(stageEl.classList.contains('pan-mode')).toBe(true);
        firePointer(canvasEl, 'pointerdown', { pointerType: 'mouse', clientX: 200, clientY: 150 });
        expect(stageEl.classList.contains('is-panning')).toBe(true);
        firePointer(canvasEl, 'pointerup', { pointerType: 'mouse' });
        expect(stageEl.classList.contains('is-panning')).toBe(false);
        expect(stageEl.classList.contains('pan-mode')).toBe(true);
      });

      test('hand off gives the pointer back to the tools', () => {
        const { canvasEl, listeners, panButton } = mountZoomedStage();
        panButton.click();
        panButton.click();
        const before = SheetStage.getView();
        dragWith(canvasEl, { pointerType: 'mouse' });
        expect(SheetStage.getView()).toEqual(before);
        expect(listeners.pointerdown).toHaveBeenCalledTimes(1);
        expect(listeners.click).toHaveBeenCalledTimes(1);
      });

      test('a finger pans while the hand is on and a second finger pinches', () => {
        const { canvasEl, listeners, panButton } = mountZoomedStage();
        panButton.click();
        const before = SheetStage.getView();
        dragWith(canvasEl, { pointerType: 'touch' });
        const after = SheetStage.getView();
        expect(after.x).toBeCloseTo(before.x - 30, 6);
        expect(after.y).toBeCloseTo(before.y - 20, 6);
        expect(listeners.pointerdown).not.toHaveBeenCalled();
        const panned = SheetStage.getView();
        firePointer(canvasEl, 'pointerdown', { pointerId: 1, clientX: 100, clientY: 150 });
        firePointer(canvasEl, 'pointerdown', { pointerId: 2, clientX: 200, clientY: 150, isPrimary: false });
        firePointer(canvasEl, 'pointermove', { pointerId: 1, clientX: 50, clientY: 150 });
        firePointer(canvasEl, 'pointermove', { pointerId: 2, clientX: 250, clientY: 150, isPrimary: false });
        expect(SheetStage.getView().scale).toBeGreaterThan(panned.scale);
        expect(listeners.pointerdown).not.toHaveBeenCalled();
        firePointer(canvasEl, 'pointerup', { pointerId: 1 });
        firePointer(canvasEl, 'pointerup', { pointerId: 2, isPrimary: false });
      });

      test('the hand ignores secondary mouse buttons', () => {
        const { canvasEl, panButton } = mountZoomedStage();
        panButton.click();
        const before = SheetStage.getView();
        dragWith(canvasEl, { pointerType: 'mouse', button: 2 });
        expect(SheetStage.getView()).toEqual(before);
      });

      test('back at fit the hand switches off', () => {
        const { stageEl, panButton } = mountZoomedStage();
        panButton.click();
        SheetStage.resetToFit();
        expect(panButton.getAttribute('aria-pressed')).toBe('false');
        expect(stageEl.classList.contains('pan-mode')).toBe(false);
      });

      test('the hand stays on when the stage is resized', () => {
        const observers = stubResizeObserver();
        const mounted = mountZoomedStage();
        mounted.panButton.click();
        const zoomedScale = SheetStage.getView().scale;
        resizeStage(mounted.stageEl, { width: 844, height: 300 });
        observers[observers.length - 1].callback();
        expectHand(mounted, true);
        expect(SheetStage.getView().scale).toBe(zoomedScale);
      });

      test('the hand stays on when the right inset changes', () => {
        const mounted = mountZoomedStage();
        mounted.panButton.click();
        const zoomedScale = SheetStage.getView().scale;
        SheetStage.setRightInset(60);
        expectHand(mounted, true);
        SheetStage.setRightInset(0);
        expectHand(mounted, true);
        expect(SheetStage.getView().scale).toBe(zoomedScale);
      });

      test('the hand stays on through neutralize and restore when the fit scale is 1', () => {
        const mounted = mountZoomedStage({ width: 900, height: 700 });
        expect(SheetStage.getFitScale()).toBe(1);
        mounted.panButton.click();
        const zoomedView = SheetStage.getView();
        const restore = SheetStage.neutralize();
        restore();
        expectHand(mounted, true);
        expect(SheetStage.getView()).toEqual(zoomedView);
      });

      test('a stage resized while neutralized keeps the zoom and the hand after the restore', () => {
        const mounted = mountZoomedStage();
        mounted.panButton.click();
        const zoomedView = SheetStage.getView();
        const restore = SheetStage.neutralize();
        resizeStage(mounted.stageEl, { width: 844, height: 300 });
        window.dispatchEvent(new window.Event('resize'));
        expect(SheetStage.getView()).toEqual({ scale: 1, x: 0, y: 0 });
        restore();
        expectHand(mounted, true);
        expect(SheetStage.getFitScale()).toBeCloseTo((300 - 32) / 466.67, 3);
        expect(SheetStage.getView()).toEqual(
          ZoomMath.clampPan(zoomedView, { width: 844, height: 300 }, { width: 700, height: 466.67 }),
        );
      });

      test('overlapping neutralizations keep the zoom when the first one ends first', () => {
        const mounted = mountZoomedStage();
        mounted.panButton.click();
        const zoomedView = SheetStage.getView();
        const restoreFirst = SheetStage.neutralize();
        const restoreSecond = SheetStage.neutralize();
        SheetStage.setRightInset(0);
        restoreFirst();
        restoreSecond();
        expectHand(mounted, true);
        expect(SheetStage.getView()).toEqual(zoomedView);
      });

      test('a new sheet set while neutralized is fitted on restore', () => {
        const mounted = mountZoomedStage();
        const restore = SheetStage.neutralize();
        SheetStage.setRightInset(0);
        SheetStage.setSheetSize({ width: 220, height: 660 });
        SheetStage.setRightInset(0);
        restore();
        expect(SheetStage.isAtFit()).toBe(true);
        expectHand(mounted, false);
      });

      test('zooming out down to fit switches the hand off', () => {
        const mounted = mountZoomedStage();
        mounted.panButton.click();
        for (let step = 0; step < 5; step += 1) SheetStage.zoomOut();
        expectHand(mounted, true);
        SheetStage.zoomOut();
        expectHand(mounted, false);
      });

      test('a refit that ends at fit switches the hand off', () => {
        const mounted = mountZoomedStage();
        for (let step = 0; step < 5; step += 1) SheetStage.zoomOut();
        mounted.panButton.click();
        expectHand(mounted, true);
        resizeStage(mounted.stageEl, { width: 900, height: 700 });
        window.dispatchEvent(new window.Event('resize'));
        expectHand(mounted, false);
      });

      test('a stage without size switches the hand off', () => {
        const mounted = mountZoomedStage();
        mounted.panButton.click();
        resizeStage(mounted.stageEl, { width: 0, height: 0 });
        window.dispatchEvent(new window.Event('resize'));
        expectHand(mounted, false);
      });

      test('mounting again switches the hand off', () => {
        const { stageEl, sheetEl, panButton } = mountZoomedStage();
        panButton.click();
        SheetStage.mount({ stageEl, sheetEl });
        expect(panButton.getAttribute('aria-pressed')).toBe('false');
        expect(stageEl.classList.contains('pan-mode')).toBe(false);
      });

      test('the hand does not switch on at fit', () => {
        const { stageEl, panButton } = mountZoomedStage();
        SheetStage.resetToFit();
        panButton.click();
        expect(panButton.getAttribute('aria-pressed')).toBe('false');
        expect(stageEl.classList.contains('pan-mode')).toBe(false);
      });

      test('the zoom buttons work while the hand is on', () => {
        const { stageEl, panButton } = mountZoomedStage();
        const [zoomInButton, zoomOutButton, fitButton] = stageEl.querySelectorAll('[data-zoom-action]');
        panButton.click();
        const scaleBefore = SheetStage.getView().scale;
        firePointer(zoomInButton, 'pointerdown', { pointerType: 'mouse' });
        firePointer(zoomInButton, 'pointerup', { pointerType: 'mouse' });
        zoomOutButton.click();
        expect(SheetStage.getView().scale).toBeLessThan(scaleBefore);
        zoomInButton.click();
        expect(SheetStage.getView().scale).toBeCloseTo(scaleBefore, 6);
        fitButton.click();
        expect(SheetStage.isAtFit()).toBe(true);
      });

      describe('room below the zoom buttons', () => {
        const topLimit = 138 - 92 + 8;

        function mountBelowButtons({ mobile = false, zoomSteps = 6 } = {}) {
          const mounted = mountZoomStage({ controls: true, ...stageSize, mobile });
          const controlsEl = mounted.stageEl.querySelector('.zoom-controls');
          mounted.stageEl.getBoundingClientRect = () => ({ left: 74, top: 92 });
          controlsEl.getBoundingClientRect = () => ({ left: 145, top: 94, right: 404, bottom: 138, width: 259, height: 44 });
          for (let step = 0; step < zoomSteps; step += 1) SheetStage.zoomIn();
          return { ...mounted, controlsEl, panButton: controlsEl.querySelector('[data-zoom-action="pan"]') };
        }

        function dragDown({ sheetEl, panButton }) {
          panButton.click();
          firePointer(sheetEl, 'pointerdown', { pointerType: 'mouse', clientX: 200, clientY: 150 });
          firePointer(sheetEl, 'pointermove', { pointerType: 'mouse', clientX: 200, clientY: 5150 });
          firePointer(sheetEl, 'pointerup', { pointerType: 'mouse', clientX: 200, clientY: 5150 });
        }

        function pinchDown({ sheetEl }) {
          const fingers = [{ pointerId: 1, clientX: 200 }, { pointerId: 2, clientX: 300, isPrimary: false }]
            .map((finger) => ({ ...finger, pointerType: 'touch' }));
          fingers.forEach((finger) => firePointer(sheetEl, 'pointerdown', { ...finger, clientY: 150 }));
          fingers.forEach((finger) => firePointer(sheetEl, 'pointermove', { ...finger, clientY: 5150 }));
          fingers.forEach((finger) => firePointer(sheetEl, 'pointerup', { ...finger, clientY: 5150 }));
        }

        const waysDown = [
          ['the hand', dragDown],
          ['the wheel', ({ stageEl }) => fireWheel(stageEl, { deltaY: -5000 })],
          ['a pinch', pinchDown],
        ];

        test.each(waysDown)('on the desktop %s brings the top edge just below the buttons', (_name, moveDown) => {
          const mounted = mountBelowButtons();
          moveDown(mounted);
          expect(SheetStage.getView().y).toBe(topLimit);
        });

        test.each(waysDown)('on the phone %s stops at the top of the stage', (_name, moveDown) => {
          const mounted = mountBelowButtons({ mobile: true });
          moveDown(mounted);
          expect(SheetStage.getView().y).toBe(0);
        });

        test('a resize and the next zoom do not undo the pan', () => {
          const { stageEl } = mountBelowButtons();
          fireWheel(stageEl, { deltaY: -5000 });
          window.dispatchEvent(new window.Event('resize'));
          expect(SheetStage.getView().y).toBe(topLimit);
          SheetStage.zoomIn();
          expect(SheetStage.getView().y).toBeGreaterThan(0);
        });

        test('a sheet not taller than the stage stays centred', () => {
          const { stageEl } = mountBelowButtons({ zoomSteps: 1 });
          const before = SheetStage.getView();
          fireWheel(stageEl, { deltaY: -5000 });
          expect(SheetStage.getView().y).toBeCloseTo(before.y, 6);
        });

        test('hidden buttons need no room', () => {
          const { stageEl, controlsEl } = mountBelowButtons();
          controlsEl.getBoundingClientRect = () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });
          fireWheel(stageEl, { deltaY: -5000 });
          expect(SheetStage.getView().y).toBe(0);
        });
      });
    });

    test('buttons zoom around the stage center and reset to fit', () => {
      const { stageEl } = mountZoomStage({ controls: true });
      const fitScale = SheetStage.getFitScale();
      const [zoomInButton, zoomOutButton, fitButton] = stageEl.querySelectorAll('[data-zoom-action]');
      zoomInButton.click();
      zoomInButton.click();
      expect(SheetStage.getView().scale).toBeCloseTo(fitScale * 1.5625, 6);
      zoomOutButton.click();
      expect(SheetStage.getView().scale).toBeCloseTo(fitScale * 1.25, 6);
      fitButton.click();
      expect(SheetStage.getView().scale).toBe(fitScale);
      expect(SheetStage.isAtFit()).toBe(true);
    });

    test('indicator shows percent', () => {
      const { indicatorEl } = mountZoomStage();
      SheetStage.zoomIn();
      expect(indicatorEl.textContent).toBe('125%');
      expect(indicatorEl.hidden).toBe(false);
      SheetStage.zoomOut();
      expect(indicatorEl.hidden).toBe(true);
    });

    test('zoomOut never goes below fit and zoomIn never above 4', () => {
      mountZoomStage();
      SheetStage.zoomOut();
      expect(SheetStage.getView().scale).toBe(SheetStage.getFitScale());
      for (let step = 0; step < 20; step += 1) SheetStage.zoomIn();
      expect(SheetStage.getView().scale).toBe(4);
    });

    test('zoom does nothing while neutralized', () => {
      const { sheetEl } = mountZoomStage();
      const restore = SheetStage.neutralize();
      const transform = sheetEl.style.transform;
      SheetStage.zoomIn();
      expect(sheetEl.style.transform).toBe(transform);
      restore();
    });

    test('resize keeps zoom and clamps pan', () => {
      const observers = stubResizeObserver();
      const { stageEl } = mountZoomStage();
      for (let step = 0; step < 3; step += 1) SheetStage.zoomIn();
      const zoomedScale = SheetStage.getView().scale;
      Object.defineProperty(stageEl, 'clientWidth', { value: 844, configurable: true });
      Object.defineProperty(stageEl, 'clientHeight', { value: 300, configurable: true });
      observers[observers.length - 1].callback();
      const view = SheetStage.getView();
      expect(view.scale).toBe(zoomedScale);
      expect(view).toEqual(ZoomMath.clampPan(view, { width: 844, height: 300 }, { width: 700, height: 466.67 }));
      expect(view.y).toBeLessThanOrEqual(0);
      expect(SheetStage.isAtFit()).toBe(false);
    });

    test('resize at fit refits', () => {
      const observers = stubResizeObserver();
      const { stageEl } = mountZoomStage();
      Object.defineProperty(stageEl, 'clientWidth', { value: 844, configurable: true });
      Object.defineProperty(stageEl, 'clientHeight', { value: 300, configurable: true });
      observers[observers.length - 1].callback();
      expect(SheetStage.isAtFit()).toBe(true);
      expect(SheetStage.getFitScale()).toBeCloseTo((300 - 32) / 466.67, 3);
    });

    test('bottom inset reduces the fit height and keeps zoom when zoomed', () => {
      mountZoomStage();
      SheetStage.setSheetSize({ width: 220, height: 660 });
      expect(SheetStage.getFitScale()).toBeCloseTo((600 - 32) / 660, 3);
      SheetStage.setBottomInset(200);
      expect(SheetStage.getFitScale()).toBeCloseTo((400 - 32) / 660, 3);
      expect(SheetStage.isAtFit()).toBe(true);
      for (let step = 0; step < 3; step += 1) SheetStage.zoomIn();
      const zoomedScale = SheetStage.getView().scale;
      SheetStage.setBottomInset(0);
      expect(SheetStage.getView().scale).toBe(zoomedScale);
      expect(SheetStage.getFitScale()).toBeCloseTo((600 - 32) / 660, 3);
    });

    test('right inset narrows the fit width and recenters the sheet in what is left', () => {
      mountZoomStage({ width: 844, height: 300 });
      SheetStage.setSheetSize({ width: 1400, height: 400 });
      const baseScale = SheetStage.getFitScale();
      expect(baseScale).toBeCloseTo((844 - 32) / 1400, 3);
      SheetStage.setRightInset(320);
      expect(SheetStage.getFitScale()).toBeCloseTo((524 - 32) / 1400, 3);
      const view = SheetStage.getView();
      expect(view.x + 1400 * view.scale / 2).toBeCloseTo(524 / 2, 3);
      SheetStage.setRightInset(0);
      expect(SheetStage.getFitScale()).toBeCloseTo(baseScale, 3);
    });

    describe('refitKeepingZoom', () => {
      function resizeStage(stageEl, width, height) {
        Object.defineProperty(stageEl, 'clientWidth', { value: width, configurable: true });
        Object.defineProperty(stageEl, 'clientHeight', { value: height, configurable: true });
      }

      test('keeps the absolute scale of a zoomed stage when the stage size changes', () => {
        const { stageEl } = mountZoomStage({ width: 390, height: 600 });
        SheetStage.zoomIn();
        SheetStage.zoomIn();
        const zoomedScale = SheetStage.getView().scale;
        resizeStage(stageEl, 700, 390);
        SheetStage.refitKeepingZoom();
        expect(SheetStage.getFitScale()).toBeCloseTo((390 - 32) / 466.67, 3);
        expect(SheetStage.getView().scale).toBe(zoomedScale);
        expect(SheetStage.isAtFit()).toBe(false);
      });

      test('keeps a stage at fit at fit for the new stage size', () => {
        const { stageEl } = mountZoomStage({ width: 390, height: 600 });
        resizeStage(stageEl, 700, 390);
        SheetStage.refitKeepingZoom();
        expect(SheetStage.getFitScale()).toBeCloseTo((390 - 32) / 466.67, 3);
        expect(SheetStage.isAtFit()).toBe(true);
      });

      test('raises the scale to the new fit when the stage grows past it', () => {
        const { stageEl } = mountZoomStage({ width: 390, height: 600 });
        SheetStage.zoomIn();
        resizeStage(stageEl, 1200, 900);
        SheetStage.refitKeepingZoom();
        expect(SheetStage.getView().scale).toBe(SheetStage.getFitScale());
      });

      test('clamps the pan inside the new stage', () => {
        const { stageEl } = mountZoomStage({ width: 390, height: 600 });
        for (let step = 0; step < 6; step += 1) SheetStage.zoomIn();
        resizeStage(stageEl, 700, 390);
        SheetStage.refitKeepingZoom();
        const view = SheetStage.getView();
        expect(view).toEqual(ZoomMath.clampPan(view, { width: 700, height: 390 }, { width: 700, height: 466.67 }));
      });
    });

    test('desktop zoom clamps pan inside the fitted stage', () => {
      mountZoomStage({ mobile: false, width: 1000 });
      SheetStage.zoomIn();
      const view = SheetStage.getView();
      expect(view.scale).toBe(1.25);
      const stage = { width: 1000, height: 466.67 + 96 };
      expect(view).toEqual(ZoomMath.clampPan(view, stage, { width: 700, height: 466.67 }));
      SheetStage.resetToFit();
      expect(SheetStage.getView().scale).toBe(1);
    });
  });
});

describe('print layout', () => {
  const pxPerMm = 96 / 25.4;

  test.each([
    ['invito', 'portrait', 148, 148 * 210 / 297],
    ['biglietto', 'portrait', 150, 100],
    ['segnalibro', 'portrait', 50, 150],
    ['striscione', 'landscape', 280, 70],
    ['certificato', 'portrait', 200, 200 * 297 / 210],
  ])('%s prints at real size on A4 %s', (cardType, pageOrientation, widthMm, heightMm) => {
    const layout = SheetStage.printLayout(cardType);
    expect(layout.pageOrientation).toBe(pageOrientation);
    expect(layout.widthMm).toBeCloseTo(widthMm, 2);
    expect(layout.heightMm).toBeCloseTo(heightMm, 2);
    expect(layout.cropMarks).toBe(true);
    const reference = SheetStage.sheetReferenceSize(cardType);
    expect(layout.scale).toBeCloseTo(widthMm * pxPerMm / reference.width, 4);
    expect(reference.height * layout.scale).toBeCloseTo(heightMm * pxPerMm, 1);
  });

  test('libero that fits prints at its real size', () => {
    const layout = SheetStage.printLayout('libero', { freeSize: { w: 15, h: 10 } });
    expect(layout).toMatchObject({ pageOrientation: 'landscape', widthMm: 150, heightMm: 100, cropMarks: true });
  });

  test('libero taller than wide uses a portrait page', () => {
    expect(SheetStage.printLayout('libero', { freeSize: { w: 10, h: 20 } }).pageOrientation).toBe('portrait');
  });

  test('libero larger than A4 shrinks to fit', () => {
    const wide = SheetStage.printLayout('libero', { freeSize: { w: 100, h: 10 } });
    expect(wide.pageOrientation).toBe('landscape');
    expect(wide.widthMm).toBeCloseTo(287, 2);
    expect(wide.heightMm).toBeCloseTo(28.7, 2);
    const tall = SheetStage.printLayout('libero', { freeSize: { w: 30, h: 40 } });
    expect(tall.pageOrientation).toBe('portrait');
    expect(tall.widthMm).toBeCloseTo(200, 2);
    expect(tall.heightMm).toBeCloseTo(266.67, 2);
  });

  test('colora fills the A4 page without crop marks', () => {
    expect(SheetStage.printLayout('colora', { orientation: 'portrait' }))
      .toMatchObject({ pageOrientation: 'portrait', widthMm: 210, heightMm: 297, cropMarks: false });
    expect(SheetStage.printLayout('colora', { orientation: 'landscape' }))
      .toMatchObject({ pageOrientation: 'landscape', widthMm: 297, heightMm: 210, cropMarks: false });
  });
});

describe('sheet stage view listeners and insets', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    delete window.ResizeObserver;
  });

  test('onViewChange runs after every view change until it is removed', () => {
    mountStage();
    const listener = jest.fn();
    const stopListening = SheetStage.onViewChange(listener);
    SheetStage.zoomIn();
    expect(listener).toHaveBeenCalledTimes(1);
    SheetStage.resetToFit();
    expect(listener).toHaveBeenCalledTimes(2);
    SheetStage.setSheetSize({ width: 600, height: 400 });
    expect(listener).toHaveBeenCalledTimes(3);
    stopListening();
    SheetStage.zoomIn();
    expect(listener).toHaveBeenCalledTimes(3);
  });

  test('getInsets returns the bottom and right insets', () => {
    mountStage();
    SheetStage.setBottomInset(200);
    SheetStage.setRightInset(320);
    expect(SheetStage.getInsets()).toEqual({ bottom: 200, right: 320 });
    SheetStage.setBottomInset(0);
    SheetStage.setRightInset(0);
    expect(SheetStage.getInsets()).toEqual({ bottom: 0, right: 0 });
  });
});

describe('hand cursor', () => {
  test.each([
    ['#canvas-wrapper.pan-mode', 'grab'],
    ['#canvas-wrapper.pan-mode.is-panning', 'grabbing'],
  ])('%s shows %s on the sheet and over the selection handles', (stageSelector, cursor) => {
    const rule = readCss('canvas')
      .split('}')
      .find((block) => block.trim().startsWith(`${stageSelector} #card-canvas`));
    const [selectors, declarations] = rule.split('{');
    expect(selectors.split(',').map((selector) => selector.trim())).toEqual([
      `${stageSelector} #card-canvas`,
      `${stageSelector} #card-canvas *`,
      `${stageSelector} #selection-layer`,
      `${stageSelector} #selection-layer *`,
    ]);
    expect(declarations.trim()).toBe(`cursor: ${cursor} !important;`);
  });
});
