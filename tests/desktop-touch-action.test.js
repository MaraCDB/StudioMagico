const { readCss } = require('./helpers/read-css');

const css = readCss('canvas');

const finePointerQuery = '@media (pointer: fine)';

function mediaBlock(query) {
  const start = css.indexOf(query);
  if (start === -1) return '';
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    if (css[index] === '}') depth -= 1;
    if (depth === 0) return css.slice(open + 1, index);
  }
  return '';
}

function ruleBodies(source, selector) {
  return source
    .split('}')
    .map((chunk) => chunk.split('{'))
    .filter((parts) => parts.length >= 2)
    .filter((parts) => parts[parts.length - 2].split(',').some((part) => part.trim() === selector))
    .map((parts) => parts[parts.length - 1]);
}

function ruleBody(source, selector) {
  return ruleBodies(source, selector).join(' ');
}

describe('touch-action on the sheet stage', () => {
  test('a fine pointer pans the page from the sheet while not zoomed', () => {
    const body = ruleBody(mediaBlock(finePointerQuery), '#canvas-wrapper:not(.is-zoomed)');
    expect(body).toMatch(/touch-action:\s*pan-x pan-y/);
  });

  test('the base stage keeps touch-action none', () => {
    expect(ruleBody(css, '#canvas-wrapper')).toMatch(/touch-action:\s*none/);
  });

  test('the zoomed stage does not enable page panning', () => {
    expect(ruleBody(css, '#canvas-wrapper.is-zoomed')).not.toMatch(/touch-action:\s*pan/);
    const fineBlock = mediaBlock(finePointerQuery);
    expect(fineBlock).not.toMatch(/\.is-zoomed\s*\{/);
  });

  test('draggable elements keep touch-action none', () => {
    expect(ruleBody(css, '.sticker-el')).toMatch(/touch-action:\s*none/);
    expect(ruleBody(css, '.text-el')).toMatch(/touch-action:\s*none/);
  });

  test('shape handles in the selection layer keep touch-action none', () => {
    ['.shape-handle', '.shape-rotate-handle', '.shape-delete-btn'].forEach((selector) => {
      expect(ruleBody(css, selector)).toMatch(/touch-action:\s*none/);
    });
  });
});
