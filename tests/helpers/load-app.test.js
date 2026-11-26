const fs = require('fs');
const { loadApp, createAppWindow, bootApp, evaluateMediaQuery } = require('./load-app');

const mobileBreakpoint = '(max-width: 760px), (orientation: landscape) and (max-height: 500px)';

describe('evaluateMediaQuery', () => {
  test.each([
    [390, 844, true],
    [844, 390, true],
    [1280, 800, false],
  ])('mobile breakpoint at %ix%i is %s', (width, height, expected) => {
    expect(evaluateMediaQuery(mobileBreakpoint, width, height)).toBe(expected);
  });

  test.each([
    [390, 844, true, false],
    [1280, 800, false, true],
  ])('pointer and hover at %ix%i', (width, height, coarse, fine) => {
    expect(evaluateMediaQuery('(pointer: coarse)', width, height)).toBe(coarse);
    expect(evaluateMediaQuery('(pointer: fine)', width, height)).toBe(fine);
    expect(evaluateMediaQuery('(hover: none)', width, height)).toBe(coarse);
    expect(evaluateMediaQuery('(hover: hover)', width, height)).toBe(fine);
  });

  test('evaluates size and orientation features', () => {
    expect(evaluateMediaQuery('(min-width: 1000px) and (min-height: 700px)', 1280, 800)).toBe(true);
    expect(evaluateMediaQuery('(min-width: 1000px) and (max-height: 700px)', 1280, 800)).toBe(false);
    expect(evaluateMediaQuery('(orientation: portrait)', 390, 844)).toBe(true);
    expect(evaluateMediaQuery('(orientation: landscape)', 390, 844)).toBe(false);
  });

  test.each([
    'not all and (max-width: 600px)',
    'only screen and (max-width: 600px)',
    'screen',
    '(max-width: 40em)',
    '(max-width: 600)',
    '(prefers-color-scheme: dark)',
    '(pointer: none)',
    '(orientation: square)',
  ])('throws on unsupported query %s', (query) => {
    expect(() => evaluateMediaQuery(query, 1280, 800)).toThrow(/Unsupported/);
  });

  test('window.matchMedia throws on unsupported syntax', () => {
    const { window } = loadApp({ width: 390, height: 844 });
    expect(window.matchMedia(mobileBreakpoint).matches).toBe(true);
    expect(() => window.matchMedia('(max-width: 40em)')).toThrow(/Unsupported/);
  });
});

describe('boot error reporting', () => {
  test('a DOMContentLoaded listener error reaches onError', () => {
    const window = createAppWindow();
    window.document.addEventListener('DOMContentLoaded', () => {
      throw new Error('listener failure');
    });
    const errors = [];
    bootApp(window, (error) => errors.push(error));
    expect(errors.map((error) => error.message)).toEqual(['listener failure']);
  });

  test('a DOMContentLoaded listener error throws when onError is null', () => {
    const window = createAppWindow();
    window.document.addEventListener('DOMContentLoaded', () => {
      throw new Error('listener failure');
    });
    expect(() => bootApp(window, null)).toThrow('listener failure');
  });

  test('a script eval error reaches onError and throws when onError is null', () => {
    const originalReadFileSync = fs.readFileSync;
    const spy = jest.spyOn(fs, 'readFileSync').mockImplementation((file, ...rest) =>
      /[\\/]js[\\/][a-z]+\.js$/.test(String(file))
        ? 'throw new Error("eval failure");'
        : originalReadFileSync(file, ...rest)
    );
    try {
      const errors = [];
      loadApp({ onError: (error) => errors.push(error) });
      expect(errors.map((error) => error.message)).toEqual(['eval failure']);
      expect(() => loadApp()).toThrow('eval failure');
    } finally {
      spy.mockRestore();
    }
  });

  test('a clean boot reports no errors and returns the app handles', () => {
    const errors = [];
    const { window, editor, tools } = loadApp({ onError: (error) => errors.push(error) });
    expect(errors).toEqual([]);
    expect(editor).toBe(window.editor);
    expect(tools).toBe(window.tools);
  });

  test('boots the app exactly once: native DOMContentLoaded does not run init again', async () => {
    const { window, document, editor } = loadApp();
    const firstTypeCard = document.querySelector('#step1 .type-card');
    expect(firstTypeCard).not.toBeNull();
    const setBodyMode = jest.spyOn(editor, '_setBodyMode');

    await new Promise((resolve) => window.setTimeout(resolve, 50));

    expect(setBodyMode).not.toHaveBeenCalled();
    expect(document.querySelector('#step1 .type-card')).toBe(firstTypeCard);
  });
});
