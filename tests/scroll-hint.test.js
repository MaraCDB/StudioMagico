const { loadApp, createAppWindow, bootApp } = require('./helpers/load-app');

const phoneViewport = { width: 390, height: 700 };
const contentBelow = { contentBottom: 900, rowTop: 630, rowBottom: 700 };
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';
const freeRowSelector = '#screen-free .nav-buttons';

let window;
let document;

function useApp(app) {
  ({ window, document } = app);
  window.scrollBy = jest.fn();
}

beforeEach(() => useApp(loadApp(phoneViewport)));

const hint = () => document.getElementById('scroll-hint');
const isVisible = () => hint().classList.contains('is-visible');
const isEntering = () => hint().classList.contains('is-entering');
const offset = () => hint().style.getPropertyValue('--scroll-hint-offset');
const freeRow = () => document.querySelector(freeRowSelector);
const nextFrame = () => new Promise((resolve) => window.requestAnimationFrame(() => resolve()));

function dispatch(target, type) {
  target.dispatchEvent(new window.Event(type, { bubbles: true }));
  return nextFrame();
}

const scrollPage = () => dispatch(window, 'scroll');

function stepRow(step = 1) {
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.wizard.goToStep(step);
  return document.querySelector(`#step${step} .nav-buttons`);
}

function layOut(row, { contentBottom, rowTop, rowBottom }) {
  row.getClientRects = () => [{}];
  row.getBoundingClientRect = () => ({ top: rowTop, bottom: rowBottom });
  if (contentBottom === undefined) return;
  row.previousElementSibling.getBoundingClientRect = () => ({ top: 0, bottom: contentBottom });
}

async function showArrow(row = stepRow()) {
  layOut(row, contentBelow);
  await scrollPage();
  expect(isVisible()).toBe(true);
  return row;
}

describe('when the arrow is visible', () => {
  test.each([
    ['sticky row covering 25 px', { contentBottom: 655, rowTop: 630, rowBottom: 700 }, true],
    ['sticky row covering 24 px', { contentBottom: 654, rowTop: 630, rowBottom: 700 }, false],
    ['row 25 px below the screen', { contentBottom: 0, rowTop: 655, rowBottom: 725 }, true],
    ['row 24 px below the screen', { contentBottom: 0, rowTop: 654, rowBottom: 724 }, false],
  ])('%s: visible %s', async (name, box, visible) => {
    layOut(stepRow(), box);
    await scrollPage();
    expect(isVisible()).toBe(visible);
  });

  test.each([
    ['step 1', () => stepRow(1)],
    ['step 2', () => stepRow(2)],
    ['step 3', () => stepRow(3)],
    ['Crea libero', () => freeRow()],
  ])('%s with content below', async (name, findRow) => {
    await showArrow(findRow());
  });

  test('Crea libero with "Tinta unita" counts only what is below the screen', async () => {
    const row = freeRow();
    expect(row.previousElementSibling.dataset.bgMode).toBe('gradient');
    expect(row.previousElementSibling.hidden).toBe(true);
    layOut(row, { rowTop: 929, rowBottom: 999 });
    await scrollPage();
    expect(isVisible()).toBe(true);
    expect(offset()).toBe('0px');
  });

  test('not on a screen whose navigation row is not rendered', async () => {
    const row = await showArrow();
    row.getClientRects = () => [];
    await scrollPage();
    expect(isVisible()).toBe(false);
  });

  test('not on Colora', async () => {
    const wizardRow = await showArrow();
    wizardRow.getClientRects = () => [];
    window.fetch = () => Promise.resolve({ ok: false });
    await window.wizard.renderScreenColora();
    layOut(document.querySelector('#screen-colora .nav-buttons'), contentBelow);
    await scrollPage();
    expect(isVisible()).toBe(false);
  });

  test('not on the computer', async () => {
    useApp(loadApp({ width: 1280, height: 800 }));
    layOut(stepRow(), { contentBottom: 900, rowTop: 730, rowBottom: 800 });
    await scrollPage();
    expect(isVisible()).toBe(false);
  });
});

describe('where the arrow sits', () => {
  test('just above the sticky row of the wizard', async () => {
    await showArrow();
    expect(offset()).toBe('70px');
  });

  test('stays where it was when it hides', async () => {
    const row = await showArrow();
    layOut(row, { contentBottom: 630, rowTop: 624, rowBottom: 694 });
    await scrollPage();
    expect(isVisible()).toBe(false);
    expect(offset()).toBe('70px');
  });
});

describe('while the screen is entering', () => {
  const screens = [
    ['the wizard step', () => stepRow(), '.wizard-step'],
    ['Crea libero', () => freeRow(), '.free-container'],
  ];

  test.each(screens)('%s hides the arrow until the animation ends', async (name, findRow, selector) => {
    const row = findRow();
    const screen = row.closest(selector);
    const animation = { playState: 'running' };
    screen.getAnimations = jest.fn(() => [animation]);
    layOut(row, contentBelow);
    await scrollPage();
    expect(isVisible()).toBe(false);
    expect(isEntering()).toBe(true);
    expect(screen.getAnimations).toHaveBeenLastCalledWith();

    animation.playState = 'finished';
    await dispatch(screen, 'animationend');
    expect(isVisible()).toBe(true);
    expect(isEntering()).toBe(false);
  });

  test('the arrow that hides at the end of the page keeps its fade', async () => {
    const row = await showArrow();
    layOut(row, { contentBottom: 630, rowTop: 630, rowBottom: 700 });
    await scrollPage();
    expect(isVisible()).toBe(false);
    expect(isEntering()).toBe(false);
  });

  test('a screen that is left while entering is no longer entering', async () => {
    const row = stepRow();
    row.closest('.wizard-step').getAnimations = () => [{ playState: 'running' }];
    layOut(row, contentBelow);
    await scrollPage();
    expect(isEntering()).toBe(true);

    row.getClientRects = () => [];
    await scrollPage();
    expect(isEntering()).toBe(false);
  });

  test('a cancelled animation shows the arrow', async () => {
    const row = stepRow();
    const screen = row.closest('.wizard-step');
    let animations = [{ playState: 'running' }];
    screen.getAnimations = () => animations;
    layOut(row, contentBelow);
    await scrollPage();
    expect(isVisible()).toBe(false);

    animations = [];
    await dispatch(screen, 'animationcancel');
    expect(isVisible()).toBe(true);
  });

  test('without getAnimations the arrow shows at once', async () => {
    const row = stepRow();
    expect(row.closest('.wizard-step').getAnimations).toBeUndefined();
    await showArrow(row);
  });
});

describe('while typing', () => {
  test.each([
    ['text input', 'input', 'text'],
    ['textarea', 'textarea', null],
    ['number input', 'input', 'number'],
  ])('a focused %s hides the arrow', async (name, tagName, type) => {
    await showArrow();
    const field = document.createElement(tagName);
    if (type) field.type = type;
    document.getElementById('step1').prepend(field);

    field.focus();
    await nextFrame();
    expect(isVisible()).toBe(false);

    field.blur();
    await nextFrame();
    expect(isVisible()).toBe(true);
  });

  test('a colour input does not count', async () => {
    await showArrow(freeRow());
    const colorInput = document.getElementById('bg-custom');
    colorInput.focus();
    expect(document.activeElement).toBe(colorInput);
    await scrollPage();
    expect(isVisible()).toBe(true);
  });
});

describe('a tap on the arrow', () => {
  test.each([
    ['above the sticky row', { contentBottom: 900, rowTop: 630, rowBottom: 700 }, 535.5],
    ['with the row below the screen', { contentBottom: 0, rowTop: 929, rowBottom: 999 }, 595],
  ])('%s scrolls down almost one screen', (name, box, top) => {
    layOut(stepRow(), box);
    hint().click();
    expect(window.scrollBy).toHaveBeenCalledTimes(1);
    expect(window.scrollBy).toHaveBeenCalledWith({ top, behavior: 'smooth' });
  });

  test('jumps with reduced motion', () => {
    const matchViewport = window.matchMedia;
    window.matchMedia = (query) => (query === reducedMotionQuery ? { matches: true } : matchViewport(query));
    layOut(stepRow(), contentBelow);
    hint().click();
    expect(window.scrollBy).toHaveBeenCalledWith({ top: 535.5, behavior: 'auto' });
  });

  test('does nothing without a navigation row', () => {
    const onError = jest.fn();
    window.addEventListener('error', onError);
    hint().click();
    expect(window.scrollBy).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });
});

describe('when the arrow recalculates', () => {
  test('after a resize', async () => {
    const row = stepRow();
    await nextFrame();
    window.innerHeight = 390;
    layOut(row, { contentBottom: 400, rowTop: 328, rowBottom: 398 });
    await dispatch(window, 'resize');
    expect(isVisible()).toBe(true);
    expect(offset()).toBe('62px');
  });

  test('at once after a section changes size, before the next frame', async () => {
    const observers = [];
    const appWindow = createAppWindow(phoneViewport);
    appWindow.ResizeObserver = class {
      constructor(callback) {
        this.callback = callback;
        this.targets = [];
        observers.push(this);
      }

      observe(target) {
        this.targets.push(target);
      }

      unobserve() {}

      disconnect() {}
    };
    bootApp(appWindow);
    useApp({ window: appWindow, document: appWindow.document });
    const step = document.getElementById('step1');
    const sectionObservers = observers.filter((observer) => observer.targets.includes(step));
    expect(sectionObservers).toHaveLength(1);
    expect(sectionObservers[0].targets.map((target) => target.id)).toEqual(['step1', 'step2', 'step3', 'screen-free']);

    const row = stepRow();
    layOut(row, contentBelow);
    await nextFrame();
    expect(isVisible()).toBe(false);
    sectionObservers[0].callback([]);
    expect(isVisible()).toBe(true);

    row.closest('.wizard-step').getAnimations = () => [{ playState: 'running' }];
    sectionObservers[0].callback([]);
    expect(isVisible()).toBe(false);
    expect(isEntering()).toBe(true);
  });

  test('once per frame, however many events arrive', async () => {
    await nextFrame();
    const requestFrame = jest.spyOn(window, 'requestAnimationFrame');
    const scroll = () => window.dispatchEvent(new window.Event('scroll'));
    scroll();
    scroll();
    scroll();
    expect(requestFrame).toHaveBeenCalledTimes(1);

    await nextFrame();
    requestFrame.mockClear();
    scroll();
    expect(requestFrame).toHaveBeenCalledTimes(1);
  });
});
