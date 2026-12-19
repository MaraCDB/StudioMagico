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
  const framed = extractMediaBlock(
    css,
    'screen and (min-width: 1200px) and (min-height: 501px) and (hover: hover) and (pointer: fine)',
  );
  const compact = extractMediaBlock(
    css,
    'screen and (min-width: 1200px) and (min-height: 501px) and (max-height: 820px) and (hover: hover) and (pointer: fine)',
  );

  test('the 1280 px column is gone', () => expect(desktopBlock).not.toMatch(/1280px/));

  test('desktop editor top bar keeps its side padding', () => {
    expect(desktopBlock).toBeTruthy();
    const headerRule = ruleBody(desktopBlock, 'body[class*="mode-editor-"] .app-header');
    expect(headerRule).toMatch(/box-sizing:\s*border-box/);
    expect(headerRule).toMatch(/padding-right:\s*36px/);
    expect(headerRule).toMatch(/padding-left:\s*36px/);
  });

  test('column width lives only in the desktop query', () => {
    expect(css).not.toMatch(/max-width:\s*1400px/);
    expect(css.replace(desktopBlock, '')).not.toMatch(/1280px/);
  });

  test('framed editor fills the frame and keeps dock, tray and panels inside it', () => {
    expect(framed).toBeTruthy();
    expect(ruleBody(framed, '#editor:not([hidden])')).toMatch(/min-height:\s*0/);
    expect(ruleBody(framed, '#toolbar')).toMatch(/bottom:\s*calc\(var\(--frame-footer-height\)\s*\+\s*var\(--frame-border\)\s*\+\s*16px\)/);
    expect(ruleBody(framed, '#toolbar')).toMatch(/max-width:\s*calc\(100vw\s*-\s*2\s*\*\s*\(var\(--frame-wall-side\)\s*\+\s*var\(--frame-border\)\)\s*-\s*32px\)/);
    expect(ruleBody(framed, '.more-menu-items')).toMatch(/top:\s*calc\(var\(--frame-wall-top\)\s*\+\s*var\(--frame-border\)\s*\+\s*var\(--frame-menu-top\)\)/);
    expect(ruleBody(framed, '.more-menu-items')).toMatch(/right:\s*calc\(var\(--frame-wall-side\)\s*\+\s*var\(--frame-border\)\s*\+\s*36px\)/);
    expect(ruleBody(framed, '#panel-sticker')).toMatch(/top:\s*calc\(var\(--frame-wall-top\)\s*\+\s*var\(--frame-border\)\s*\+\s*var\(--frame-menu-top\)\)/);
    expect(ruleBody(framed, '#panel-sticker')).toMatch(/right:\s*calc\(var\(--frame-wall-side\)\s*\+\s*var\(--frame-border\)\s*\+\s*16px\)/);
    expect(ruleBody(framed, '#panel-sticker')).toMatch(/bottom:\s*calc\(var\(--frame-footer-height\)\s*\+\s*var\(--frame-border\)\s*\+\s*32px\s*\+\s*var\(--toolbar-height,\s*96px\)\)/);
  });

  test('compact frame tightens the editor top padding and top bar', () => {
    expect(compact).toBeTruthy();
    expect(ruleBody(compact, '#editor:not([hidden])')).toMatch(/padding-top:\s*8px/);
    expect(ruleBody(compact, '.app-header')).toMatch(/padding-top:\s*6px/);
    expect(ruleBody(compact, '.app-header')).toMatch(/padding-bottom:\s*6px/);
  });

  test('desktop dock reserve matches editor padding-bottom', () => {
    const fs = require('fs');
    const stageSource = fs.readFileSync('js/stage.js', 'utf8');
    expect(stageSource).toMatch(/desktopDockReserve\s*=\s*128/);

    const editorRule = ruleBody(desktopBlock, '#editor:not([hidden])');
    expect(editorRule).toMatch(/padding-bottom:\s*128px/);
  });
});
