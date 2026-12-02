const PedinaTap = require('../js/pedina-tap');
const { document, window } = globalThis;

function createButton() {
  const button = document.createElement('button');
  document.body.appendChild(button);
  return button;
}

function click(button) {
  button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

describe('PedinaTap.bind', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('swings then opens after 450 ms', () => {
    const button = createButton();
    const onOpen = jest.fn();
    PedinaTap.bind(button, onOpen, { prefersReducedMotion: () => false });
    click(button);
    expect(button.classList.contains('is-swinging')).toBe(true);
    jest.advanceTimersByTime(449);
    expect(onOpen).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(button.classList.contains('is-swinging')).toBe(false);
  });

  test('second click while swinging is ignored', () => {
    const button = createButton();
    const onOpen = jest.fn();
    PedinaTap.bind(button, onOpen, { prefersReducedMotion: () => false });
    click(button);
    jest.advanceTimersByTime(200);
    click(button);
    jest.advanceTimersByTime(1000);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  test('reduced motion opens at once, no class', () => {
    const button = createButton();
    const onOpen = jest.fn();
    PedinaTap.bind(button, onOpen, { prefersReducedMotion: () => true });
    click(button);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(button.classList.contains('is-swinging')).toBe(false);
  });

  test('custom delay is honoured', () => {
    const button = createButton();
    const onOpen = jest.fn();
    PedinaTap.bind(button, onOpen, { delayMs: 100, prefersReducedMotion: () => false });
    click(button);
    jest.advanceTimersByTime(100);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  test('can swing again after it opened', () => {
    const button = createButton();
    const onOpen = jest.fn();
    PedinaTap.bind(button, onOpen, { prefersReducedMotion: () => false });
    click(button);
    jest.advanceTimersByTime(450);
    click(button);
    jest.advanceTimersByTime(450);
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  test('default options survive a throwing matchMedia', () => {
    const original = window.matchMedia;
    window.matchMedia = () => {
      throw new Error('x');
    };
    try {
      const button = createButton();
      const onOpen = jest.fn();
      PedinaTap.bind(button, onOpen);
      click(button);
      expect(button.classList.contains('is-swinging')).toBe(true);
      jest.advanceTimersByTime(450);
      expect(onOpen).toHaveBeenCalledTimes(1);
    } finally {
      window.matchMedia = original;
    }
  });

  test('default reads prefers-reduced-motion from matchMedia', () => {
    const original = window.matchMedia;
    window.matchMedia = () => ({ matches: true });
    try {
      const button = createButton();
      const onOpen = jest.fn();
      PedinaTap.bind(button, onOpen);
      click(button);
      expect(onOpen).toHaveBeenCalledTimes(1);
      expect(button.classList.contains('is-swinging')).toBe(false);
    } finally {
      window.matchMedia = original;
    }
  });
});
