const { readCss } = require('./helpers/read-css');

const FRAMED = 'screen and (min-width: 1200px) and (min-height: 501px) and (hover: hover) and (pointer: fine)';
const TOUCH = 'screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)';
const LANDSCAPE = 'screen and (orientation: landscape) and (max-height: 500px)';

function extractMediaBlock(css, mediaQueryLiteral) {
  const escaped = mediaQueryLiteral.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`@media\\s+${escaped}\\s*\\{`);
  const match = regex.exec(css);
  if (!match) return '';

  const startPos = match.index + match[0].length;
  let braceCount = 1;
  let endPos = startPos;

  for (let i = startPos; i < css.length; i++) {
    if (css[i] === '{') braceCount++;
    else if (css[i] === '}') {
      braceCount--;
      if (braceCount === 0) {
        endPos = i;
        break;
      }
    }
  }

  return css.slice(startPos, endPos);
}

function ruleBody(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[}\\s,])${escaped}\\s*\\{([^{}]*)\\}`).exec(source);
  return match ? match[1] : '';
}

function removeMediaBlocks(css) {
  let remaining = css;
  let mediaStart = remaining.indexOf('@media');
  while (mediaStart !== -1) {
    let depth = 0;
    let mediaEnd = remaining.length;
    for (let i = remaining.indexOf('{', mediaStart); i < remaining.length; i++) {
      if (remaining[i] === '{') depth++;
      else if (remaining[i] === '}' && --depth === 0) {
        mediaEnd = i + 1;
        break;
      }
    }
    remaining = remaining.slice(0, mediaStart) + remaining.slice(mediaEnd);
    mediaStart = remaining.indexOf('@media');
  }
  return remaining;
}

function sideValue(body, side) {
  const match = new RegExp(`(?:^|[;\\s])${side}:\\s*([^;]*);`).exec(body);
  return match ? match[1] : '';
}

describe('touch frame', () => {
  const frameCss = readCss('frame');
  const frameCssOutsideMedia = removeMediaBlocks(frameCss);
  const framedBlock = extractMediaBlock(frameCss, FRAMED);

  test('touch edge is 6px outside the frame query and 0px inside it', () => {
    expect(ruleBody(frameCssOutsideMedia, ':root')).toMatch(/--frame-edge:\s*6px/);
    expect(ruleBody(framedBlock, ':root')).toMatch(/--frame-edge:\s*0px/);
  });

  test('body is inset by the edge', () => {
    expect(ruleBody(frameCssOutsideMedia, 'body')).toMatch(/padding:\s*var\(--frame-edge\)/);
  });

  test('the border is a fixed, inert gradient layer at z-index 1000', () => {
    const layer = (/(?:^|\})\s*#app-frame::before\s*\{([^{}]*)\}/.exec(frameCssOutsideMedia) || [])[1] || '';
    expect(layer).toMatch(/position:\s*fixed/);
    expect(layer).toMatch(/inset:\s*0/);
    expect(layer).toMatch(/pointer-events:\s*none/);
    expect(layer).toMatch(/z-index:\s*1000/);
    expect(layer).toMatch(/border:\s*var\(--frame-edge\) solid transparent/);
    expect(layer).toMatch(/border-image:\s*linear-gradient\(135deg,\s*#ecd0a4 0%,\s*#d8ae78 45%,\s*#e9c999 100%\)\s*1/);
  });

  test.each(['body.fullscreen-active', 'body.pseudo-fullscreen'])('%s zeroes the edge and hides the border', (selector) => {
    expect(ruleBody(frameCssOutsideMedia, selector)).toMatch(/--frame-edge:\s*0px/);
    expect(ruleBody(frameCssOutsideMedia, `${selector} #app-frame::before`)).toMatch(/display:\s*none/);
  });

  test('the desktop frame has no touch border', () => {
    expect(ruleBody(framedBlock, '#app-frame::before')).toMatch(/content:\s*none/);
  });

  test('every zero edge carries a unit', () => {
    for (const file of ['frame', 'print']) expect(readCss(file)).not.toMatch(/--frame-edge:\s*0\s*[;}!]/);
  });

  const mobile = readCss('mobile');
  const editor = readCss('editor');
  const base = readCss('base');
  const mobileBlock = extractMediaBlock(mobile, TOUCH);
  const landscapeBlock = extractMediaBlock(mobile, LANDSCAPE);
  const editorTouchBlock = extractMediaBlock(editor, TOUCH);

  test.each([
    ['mobile touch block', mobileBlock, 'body[class*="mode-editor-"] #panel-photo', ['right', 'bottom', 'left']],
    ['mobile touch block', mobileBlock, 'body[class*="mode-editor-"] #tape-popup', ['right', 'bottom', 'left']],
    ['mobile touch block', mobileBlock, 'body[class*="mode-editor-"] .toast', ['bottom']],
    ['mobile landscape block', landscapeBlock, 'body[class*="mode-editor-"] #toolbar [id^="panel-"]', ['top', 'right', 'bottom']],
    ['mobile landscape block', landscapeBlock, 'body[class*="mode-editor-"] #tape-popup', ['right', 'bottom']],
    ['mobile landscape block', landscapeBlock, 'body[class*="mode-editor-"] .toast', ['bottom']],
    ['editor', editor, '.more-menu-items', ['top', 'right']],
    ['editor touch block', editorTouchBlock, '.more-menu-items', ['top', 'right']],
    ['base', base, '.toast', ['bottom']],
  ])('%s %s offsets include the edge', (label, source, selector, sides) => {
    const body = ruleBody(source, selector);
    expect(body).not.toBe('');
    sides.forEach((side) => expect(sideValue(body, side)).toContain('var(--frame-edge)'));
  });

  test('the base more menu max-height leaves room for the top and bottom edge', () => {
    const body = ruleBody(editor, '.more-menu-items');
    const maxHeights = body.match(/max-height:[^;]+;/g) || [];
    expect(maxHeights).toHaveLength(2);
    expect(maxHeights[0]).toContain('100vh');
    expect(maxHeights[1]).toContain('100dvh');
    maxHeights.forEach((declaration) => expect(declaration).toContain('2 * var(--frame-edge)'));
  });

  test('the touch more menu max-height leaves room for the top and bottom edge', () => {
    const body = ruleBody(editorTouchBlock, '.more-menu-items');
    const maxHeights = body.match(/max-height:[^;]+;/g) || [];
    expect(maxHeights).toHaveLength(2);
    expect(maxHeights[0]).toContain('100vh');
    expect(maxHeights[1]).toContain('100dvh');
    maxHeights.forEach((declaration) => expect(declaration).toContain('2 * var(--frame-edge)'));
  });
});
