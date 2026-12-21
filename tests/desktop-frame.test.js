const fs = require('fs');
const path = require('path');
const { createAppWindow } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

const FRAMED = 'screen and (min-width: 1200px) and (min-height: 501px) and (hover: hover) and (pointer: fine)';
const COMPACT =
  'screen and (min-width: 1200px) and (min-height: 501px) and (max-height: 820px) and (hover: hover) and (pointer: fine)';
const projectRoot = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');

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

function listFiles(directory, extension) {
  return fs
    .readdirSync(path.join(projectRoot, directory))
    .filter((name) => name.endsWith(extension))
    .map((name) => path.join(projectRoot, directory, name));
}

describe('desktop frame', () => {
  const frameCss = readCss('frame');
  const frameCssOutsideMedia = removeMediaBlocks(frameCss);
  const framedBlock = extractMediaBlock(frameCss, FRAMED);
  const compactBlock = extractMediaBlock(frameCss, COMPACT);

  test('wrapper is inert outside the frame query', () => {
    expect(ruleBody(frameCssOutsideMedia, '#app-frame')).toMatch(/display:\s*contents/);
    expect(ruleBody(frameCssOutsideMedia, '.frame-footer')).toMatch(/display:\s*none/);
  });

  test('framed body is the pale wall and does not scroll', () => {
    const body = ruleBody(framedBlock, 'body');
    expect(body).toMatch(/background:\s*#f6f5f2/);
    expect(body).toMatch(/overflow:\s*hidden/);
  });

  test('frame variables use the spec values', () => {
    const root = ruleBody(framedBlock, ':root');
    expect(root).toMatch(/--frame-border:\s*14px/);
    expect(root).toMatch(/--frame-wall-top:\s*24px/);
    expect(root).toMatch(/--frame-wall-side:\s*32px/);
  });

  test('frame draws a 14px gradient border around cork and scrolls inside', () => {
    const frame = ruleBody(framedBlock, '#app-frame');
    expect(frame).toMatch(/border:\s*var\(--frame-border\) solid transparent/);
    expect(frame).toMatch(
      /linear-gradient\(135deg,\s*#ecd0a4 0%,\s*#d8ae78 45%,\s*#e9c999 100%\)\s+border-box\s*;/,
    );
    expect(frame).toMatch(/url\("\.\.\/assets\/ui\/cork\.svg"\)[^,;]*400px\s+padding-box/);
    expect(frame).toMatch(/border-radius:\s*6px/);
    expect(frame).toMatch(/overflow-y:\s*auto/);
    expect(frame).toMatch(/box-shadow:[^;]*0 10px 30px rgba\(\s*40,\s*20,\s*0,\s*0\.25\s*\)/);
    expect(frame).toMatch(/box-shadow:[^;]*0 10px 30px[^;]*inset 0 3px 8px rgba\(60, 30, 5, 0\.3\)/);
  });

  test('flex chain from body to the home screen keeps its height', () => {
    const homeCss = readCss('home');
    const body = ruleBody(framedBlock, 'body');
    expect(body).toMatch(/display:\s*flex/);
    expect(body).toMatch(/flex-direction:\s*column/);
    expect(body).toMatch(/height:\s*100dvh/);
    const frame = ruleBody(framedBlock, '#app-frame');
    expect(frame).toMatch(/display:\s*flex/);
    expect(frame).toMatch(/flex-direction:\s*column/);
    expect(frame).toMatch(/flex:\s*1 1 auto/);
    expect(frame).toMatch(/min-height:\s*0/);
    const main = ruleBody(homeCss, 'body.mode-menu main');
    expect(main).toMatch(/flex:\s*1(?![\w ])/);
    expect(main).toMatch(/display:\s*flex/);
    expect(main).toMatch(/flex-direction:\s*column/);
    expect(ruleBody(homeCss, 'body.mode-menu #screen-menu:not([hidden])')).toMatch(/flex:\s*1(?![\w ])/);
  });

  test('frame never becomes the containing block of fixed children', () => {
    const frame = ruleBody(framedBlock, '#app-frame');
    expect(frame).not.toMatch(/(^|[;\s])(filter|transform|contain|container-type|will-change|perspective|backdrop-filter)\s*:/);
  });

  test('screens scroll through the layout helper', () => {
    for (const file of ['js/editor.js', 'js/wizard.js']) {
      const source = fs.readFileSync(path.join(projectRoot, file), 'utf8');
      expect(source).not.toMatch(/window\.scrollTo\(/);
      expect(source).toMatch(/LayoutMode\.scrollToTop\(/);
    }
  });

  test('an open modal locks the frame scroll', () => {
    expect(ruleBody(framedBlock, 'body.modal-open #app-frame')).toMatch(/overflow:\s*hidden/);
  });

  test('compact frame shrinks wall and footer', () => {
    const root = ruleBody(compactBlock, ':root');
    expect(root).not.toMatch(/--frame-border/);
    expect(root).toMatch(/--frame-footer-height:\s*44px/);
  });

  test('wrapper holds header, more menu and main; footer follows it', () => {
    const { document } = createAppWindow();
    const frame = document.querySelector('body > div#app-frame.app-frame');
    expect(frame).not.toBeNull();
    const children = [...frame.children];
    expect(children).toHaveLength(3);
    expect(children[0].matches('header.app-header')).toBe(true);
    expect(children[1].id).toBe('more-menu');
    expect(children[2].tagName).toBe('MAIN');
    expect(frame.nextElementSibling.matches('footer.frame-footer')).toBe(true);
  });

  test('demo link opens the demo site in a new tab', () => {
    const { document } = createAppWindow();
    const link = document.getElementById('back-to-demos');
    expect(link.matches('body > footer.frame-footer > a.frame-back-link')).toBe(true);
    expect(link.getAttribute('href')).toBe('https://demo.maramelchiori.it/');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.textContent.trim()).toBe('Torna alle demo');
    expect(link.closest('#app-frame')).toBeNull();
  });

  test('demo URL is written exactly once', () => {
    const sources = [
      indexHtml,
      ...[...listFiles('js', '.js'), ...listFiles('css', '.css')].map((file) => fs.readFileSync(file, 'utf8')),
    ];
    const occurrences = sources.reduce((total, source) => total + source.split('demo.maramelchiori.it').length - 1, 0);
    expect(occurrences).toBe(1);
  });

  test('frame.css loads after mobile.css and before print.css', () => {
    const mobileIndex = indexHtml.indexOf('css/mobile.css');
    const frameIndex = indexHtml.indexOf('css/frame.css');
    const printIndex = indexHtml.indexOf('css/print.css');
    expect(mobileIndex).toBeGreaterThan(-1);
    expect(frameIndex).toBeGreaterThan(mobileIndex);
    expect(printIndex).toBeGreaterThan(frameIndex);
  });

  test('no stylesheet references frame.webp', () => {
    listFiles('css', '.css').forEach((file) => {
      expect(fs.readFileSync(file, 'utf8')).not.toMatch(/frame\.webp/);
    });
  });

  test('every 1200px media query in css/ is one of the two frame queries', () => {
    const headers = listFiles('css', '.css').flatMap((file) =>
      [...fs.readFileSync(file, 'utf8').matchAll(/@media\s+([^{]+)\{/g)].map((match) => match[1].trim()),
    );
    const frameHeaders = headers.filter((header) => header.includes('min-width: 1200px'));
    expect(frameHeaders.length).toBeGreaterThan(0);
    frameHeaders.forEach((header) => expect([FRAMED, COMPACT]).toContain(header));
  });
});
