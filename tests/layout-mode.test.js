const LayoutMode = require('../js/layout-mode');
const { evaluateMediaQuery } = require('./helpers/load-app');
const { window } = globalThis;
const { document } = window;

function installViewport(width, height) {
  const viewport = { width, height };
  const listeners = new Set();
  window.matchMedia = (query) => ({
    get matches() {
      return evaluateMediaQuery(query, viewport.width, viewport.height);
    },
    media: query,
    addEventListener: (type, listener) => listeners.add(listener),
    removeEventListener: (type, listener) => listeners.delete(listener),
  });
  return {
    resize(nextWidth, nextHeight) {
      viewport.width = nextWidth;
      viewport.height = nextHeight;
      [...listeners].forEach((listener) => listener());
    },
    listenerCount: () => listeners.size,
  };
}

describe('layout mode', () => {
  afterEach(() => {
    delete window.matchMedia;
  });

  describe('frameEdge', () => {
    afterEach(() => {
      document.body.style.removeProperty('--frame-edge');
    });

    test('frameEdge reads --frame-edge from the body', () => {
      document.body.style.setProperty('--frame-edge', '6px');
      expect(LayoutMode.frameEdge()).toBe(6);
    });

    test('frameEdge is 0 without the property', () => {
      expect(LayoutMode.frameEdge()).toBe(0);
    });
  });

  test('exposes the shared queries', () => {
    expect(LayoutMode.MOBILE_QUERY).toBe('(max-width: 760px), (orientation: landscape) and (max-height: 500px)');
    expect(LayoutMode.MOBILE_LANDSCAPE_QUERY).toBe('(orientation: landscape) and (max-height: 500px)');
    expect(LayoutMode.FRAME_QUERY).toBe(
      '(min-width: 1200px) and (min-height: 501px) and (hover: hover) and (pointer: fine)',
    );
    expect(LayoutMode.COMPACT_FRAME_QUERY).toBe(
      '(min-width: 1200px) and (min-height: 501px) and (max-height: 820px) and (hover: hover) and (pointer: fine)',
    );
  });

  test('a touch tablet at 1366x1024 is not framed', () => {
    window.matchMedia = (query) => ({
      matches: !/\((?:hover: hover|pointer: fine)\)/.test(query) && evaluateMediaQuery(query, 1366, 1024),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    });
    expect(LayoutMode.isFramed()).toBe(false);
    expect(LayoutMode.isCompactFrame()).toBe(false);
  });

  test.each([
    [1366, 657, true],
    [2550, 1321, true],
    [1199, 800, false],
    [1300, 500, false],
    [390, 844, false],
  ])('isFramed at %ix%i is %s', (width, height, expected) => {
    installViewport(width, height);
    expect(LayoutMode.isFramed()).toBe(expected);
  });

  test.each([
    [1366, 657, true],
    [1366, 820, true],
    [1366, 821, false],
    [2550, 1321, false],
    [1100, 700, false],
  ])('isCompactFrame at %ix%i is %s', (width, height, expected) => {
    installViewport(width, height);
    expect(LayoutMode.isCompactFrame()).toBe(expected);
  });

  test('390x844 is mobile', () => {
    installViewport(390, 844);
    expect(LayoutMode.isMobile()).toBe(true);
    expect(LayoutMode.isMobileLandscape()).toBe(false);
    expect(LayoutMode.getMode()).toBe('mobile');
  });

  test('844x390 is mobile landscape', () => {
    installViewport(844, 390);
    expect(LayoutMode.isMobile()).toBe(true);
    expect(LayoutMode.isMobileLandscape()).toBe(true);
    expect(LayoutMode.getMode()).toBe('mobile-landscape');
  });

  test('1280x800 is desktop', () => {
    installViewport(1280, 800);
    expect(LayoutMode.isMobile()).toBe(false);
    expect(LayoutMode.isMobileLandscape()).toBe(false);
    expect(LayoutMode.getMode()).toBe('desktop');
  });

  test('is desktop when matchMedia is missing', () => {
    expect(LayoutMode.isMobile()).toBe(false);
    expect(LayoutMode.getMode()).toBe('desktop');
    expect(typeof LayoutMode.onChange(() => {})).toBe('function');
  });

  test('onChange notifies only when the mode changes', () => {
    const viewport = installViewport(1280, 800);
    const listener = jest.fn();
    LayoutMode.onChange(listener);
    viewport.resize(1300, 800);
    expect(listener).not.toHaveBeenCalled();
    viewport.resize(390, 844);
    expect(listener).toHaveBeenLastCalledWith('mobile');
    viewport.resize(844, 390);
    expect(listener).toHaveBeenLastCalledWith('mobile-landscape');
    viewport.resize(1280, 800);
    expect(listener).toHaveBeenLastCalledWith('desktop');
    expect(listener).toHaveBeenCalledTimes(3);
  });

  test('onChange returns an unsubscribe function', () => {
    const viewport = installViewport(1280, 800);
    const listener = jest.fn();
    const unsubscribe = LayoutMode.onChange(listener);
    unsubscribe();
    expect(viewport.listenerCount()).toBe(0);
    viewport.resize(390, 844);
    expect(listener).not.toHaveBeenCalled();
  });

  describe('scrollToTop', () => {
    afterEach(() => {
      window.document.body.innerHTML = '';
      delete window.scrollTo;
    });

    function addFrame(frame) {
      frame.id = 'app-frame';
      window.document.body.appendChild(frame);
      return frame;
    }

    test('scrolls the window and the frame', () => {
      window.scrollTo = jest.fn();
      const frame = addFrame(window.document.createElement('div'));
      frame.scrollTo = jest.fn();
      LayoutMode.scrollToTop('smooth');
      expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
      expect(frame.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
    });

    test('uses the auto behavior by default', () => {
      window.scrollTo = jest.fn();
      const frame = addFrame(window.document.createElement('div'));
      frame.scrollTo = jest.fn();
      LayoutMode.scrollToTop();
      expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
      expect(frame.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
    });

    test('without a frame only scrolls the window', () => {
      window.scrollTo = jest.fn();
      expect(() => LayoutMode.scrollToTop()).not.toThrow();
      expect(window.scrollTo).toHaveBeenCalledTimes(1);
    });

    test('resets scrollTop when the frame cannot scrollTo', () => {
      window.scrollTo = jest.fn();
      const frame = addFrame(window.document.createElement('div'));
      frame.scrollTo = undefined;
      frame.scrollTop = 300;
      LayoutMode.scrollToTop();
      expect(frame.scrollTop).toBe(0);
    });
  });
});
