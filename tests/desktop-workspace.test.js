const { readCss } = require('./helpers/read-css');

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

describe('desktop workspace', () => {
  const css = readCss('editor');
  const desktopBlock = extractMediaBlock(css, 'screen and (min-width: 761px) and (min-height: 501px)');

  test('desktop editor column is at most 1280 px and centred', () => {
    expect(desktopBlock).toBeTruthy();
    const editorRule = ruleBody(desktopBlock, '#editor:not([hidden])');
    expect(editorRule).toMatch(/max-width:\s*1280px/);
    expect(editorRule).toMatch(/margin:\s*0 auto/);
  });

  test('desktop editor top bar shares the centred column', () => {
    expect(desktopBlock).toBeTruthy();
    const headerRule = ruleBody(desktopBlock, 'body[class*="mode-editor-"] .app-header');
    expect(headerRule).toMatch(/max-width:\s*1280px/);
    expect(headerRule).toMatch(/margin:\s*0 auto/);
    expect(headerRule).toMatch(/box-sizing:\s*border-box/);
  });

  test('column width lives only in the desktop query', () => {
    expect(css).not.toMatch(/max-width:\s*1400px/);
    const beforeDesktop = css.slice(0, css.indexOf('@media'));
    expect(beforeDesktop).not.toMatch(/1280px/);
    const afterDesktop = css.slice(css.lastIndexOf('@media') + 1);
    if (afterDesktop.length > 0 && !afterDesktop.includes('@media')) {
      expect(afterDesktop).not.toMatch(/1280px/);
    }
  });
});
