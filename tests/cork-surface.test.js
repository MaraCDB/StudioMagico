const fs = require('fs');
const path = require('path');
const { readCss } = require('./helpers/read-css');

const projectRoot = path.join(__dirname, '..');
const FRAME_QUERY =
  'screen and (min-width: 1200px) and (min-height: 501px) and (hover: hover) and (pointer: fine)';

const CORK_GRADIENT =
  'radial-gradient(ellipse 75% 70% at 50% 42%, #e9c493 0%, #d9a768 55%, #bf8449 100%)';
const CORK_SHADOW = 'inset 0 8px 22px rgba(70,35,0,.5), inset 0 0 0 2px rgba(120,70,20,.35)';

function ruleBody(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[}\\s,])${escaped}\\s*\\{([^{}]*)\\}`).exec(source);
  return match ? match[1].replace(/\s+/g, ' ') : '';
}

function declaration(body, property) {
  const match = new RegExp(`(?:^|[\\s;])${property}\\s*:\\s*([^;]+)`).exec(body);
  return match ? match[1].trim().replace(/,\s*/g, ', ') : '';
}

function extractMediaBlock(css, mediaQueryLiteral) {
  const escaped = mediaQueryLiteral.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`@media\\s+${escaped}\\s*\\{`).exec(css);
  if (!match) return '';
  const startPos = match.index + match[0].length;
  let depth = 1;
  for (let i = startPos; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return css.slice(startPos, i);
  }
  return css.slice(startPos);
}

function listFiles(directory, extension) {
  return fs
    .readdirSync(path.join(projectRoot, directory))
    .filter((name) => name.endsWith(extension))
    .map((name) => path.join(projectRoot, directory, name));
}

describe('cork surface', () => {
  const boardCss = readCss('board');
  const frameCss = readCss('frame');
  const printCss = readCss('print');
  const rootBody = ruleBody(boardCss, ':root');

  test('board.css :root carries the cork tokens', () => {
    expect(declaration(rootBody, '--cork-gradient')).toBe(CORK_GRADIENT.replace(/,\s*/g, ', '));
    expect(declaration(rootBody, '--cork-shadow')).toBe(CORK_SHADOW.replace(/,\s*/g, ', '));
    const grainMatch = /--cork-grain:\s*(url\("data:image\/svg\+xml,[^"]*"\))\s*;/.exec(rootBody);
    expect(grainMatch).not.toBeNull();
    const grain = decodeURIComponent(grainMatch[1]).replace(/\s+/g, ' ');
    expect(grain).toContain("baseFrequency='0.95'");
    expect(grain).toContain("numOctaves='2'");
    expect(grain).toContain("seed='7'");
    expect(grain).not.toContain('stitchTiles');
    expect(grain).not.toMatch(/<svg[^>]* (width|height)=/);
    expect(grain).toContain("type='fractalNoise'");
    expect(grain).toContain('0 0 0 0 .42 0 0 0 0 .24 0 0 0 0 .08 0 0 0 .78 -.24');
  });

  test('touch body::before is the fixed cork layer', () => {
    const body = ruleBody(boardCss, 'body::before');
    expect(declaration(body, 'content')).toBe('""');
    expect(declaration(body, 'position')).toBe('fixed');
    expect(declaration(body, 'inset')).toBe('0');
    expect(declaration(body, 'border')).toBe('var(--frame-edge) solid transparent');
    expect(declaration(body, 'box-sizing')).toBe('border-box');
    expect(declaration(body, 'z-index')).toBe('-1');
    expect(declaration(body, 'pointer-events')).toBe('none');
    expect(declaration(body, 'background')).toBe('var(--cork-grain), var(--cork-gradient)');
    expect(declaration(body, 'background-clip')).toBe('padding-box');
    expect(declaration(body, 'background-origin')).toBe('padding-box');
    expect(declaration(body, 'background-size')).toBe('100% 100%, auto');
    expect(declaration(body, 'background-repeat')).toBe('no-repeat');
    expect(declaration(body, 'background-blend-mode')).toBe('multiply, normal');
    expect(declaration(body, 'box-shadow')).toBe('var(--cork-shadow)');
  });

  test('desktop frame paints the cork on its padding box', () => {
    const framed = extractMediaBlock(frameCss, FRAME_QUERY);
    expect(declaration(ruleBody(framed, 'body::before'), 'content')).toBe('none');
    const frame = ruleBody(framed, '#app-frame');
    const background = declaration(frame, 'background');
    expect(background).toMatch(
      /^var\(--cork-grain\) padding-box, var\(--cork-gradient\) padding-box, linear-gradient\(135deg, #ecd0a4 0%, #d8ae78 45%, #e9c999 100%\) border-box$/
    );
    expect(declaration(frame, 'background-size')).toBe('100% 100%, auto, auto');
    expect(declaration(frame, 'background-repeat')).toBe('no-repeat');
    expect(declaration(frame, 'background-blend-mode')).toBe('multiply, normal, normal');
    expect(frame).not.toMatch(/background-attachment/);
    expect(declaration(frame, 'box-shadow')).toBe(
      '0 10px 30px rgba(40, 20, 0, 0.25), var(--cork-shadow)'
    );
  });

  test('print hides the cork layer', () => {
    const printBlock = printCss.slice(printCss.indexOf('@media print'));
    expect(declaration(ruleBody(printBlock, 'body::before'), 'display')).toBe('none !important');
  });

  test('old cork assets are gone', () => {
    const sources = [
      ...listFiles('css', '.css'),
      ...listFiles('js', '.js'),
      path.join(projectRoot, 'index.html'),
    ];
    sources.forEach((file) => {
      const text = fs.readFileSync(file, 'utf8');
      expect(text).not.toContain('cork.svg');
      expect(text).not.toContain('wood.jpg');
    });
    expect(fs.existsSync(path.join(projectRoot, 'assets', 'ui', 'cork.svg'))).toBe(false);
    expect(fs.existsSync(path.join(projectRoot, 'assets', 'ui', 'wood.jpg'))).toBe(false);
  });
});
