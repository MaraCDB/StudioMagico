const fs = require('fs');
const path = require('path');

const css = fs
  .readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

const mobileQuery = '@media screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)';
const landscapeQuery = '@media screen and (orientation: landscape) and (max-height: 500px)';

function mediaBlock(query) {
  const start = css.indexOf(query);
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    if (css[index] === '}') depth -= 1;
    if (depth === 0) return css.slice(open + 1, index);
  }
  return '';
}

function ruleBody(block, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[\\s,}])${escaped}\\s*(?:,[^{}]*)?\\{([^{}]*)\\}`).exec(block);
  return match ? match[1] : '';
}

const editorBody = 'body[class*="mode-editor-"]';

describe('mobile editor safe-area insets', () => {
  const mobileBlock = mediaBlock(mobileQuery);
  const landscapeBlock = mediaBlock(landscapeQuery);

  test('the blocks are found', () => {
    expect(mobileBlock).toContain('--dock-size: 64px');
    expect(landscapeBlock).toContain('--dock-size: 62px');
  });

  test('the header grows by the top inset and keeps 46px of content', () => {
    const body = ruleBody(mobileBlock, `${editorBody} .app-header`);
    expect(body).toMatch(/height:\s*calc\(46px \+ env\(safe-area-inset-top, 0px\)\)/);
    expect(body).toMatch(/padding:\s*env\(safe-area-inset-top, 0px\) max\(8px, env\(safe-area-inset-right, 0px\)\) 0 max\(8px, env\(safe-area-inset-left, 0px\)\)/);
    expect(body).toMatch(/box-sizing:\s*border-box/);
  });

  test('the portrait dock grows by the bottom inset and keeps its content height', () => {
    const body = ruleBody(mobileBlock, `${editorBody} #toolbar`);
    expect(body).toMatch(/height:\s*calc\(var\(--dock-size\) \+ env\(safe-area-inset-bottom, 0px\)\)/);
    expect(body).toMatch(/padding:\s*7px 8px calc\(7px \+ env\(safe-area-inset-bottom, 0px\)\)/);
    expect(body).toMatch(/box-sizing:\s*border-box/);
  });

  test('portrait bottom sheets sit right above the dock including the inset', () => {
    const sheetBody = ruleBody(mobileBlock, `${editorBody} #panel-sticker`);
    const tapeBody = ruleBody(mobileBlock, `${editorBody} #tape-popup`);
    const expected = /bottom:\s*calc\(var\(--dock-size\) \+ env\(safe-area-inset-bottom, 0px\)\)/;
    expect(sheetBody).toMatch(expected);
    expect(tapeBody).toMatch(expected);
  });

  test('the landscape side dock grows by the right inset and keeps its content width', () => {
    const body = ruleBody(landscapeBlock, `${editorBody} #toolbar`);
    expect(body).toMatch(/width:\s*calc\(var\(--dock-size\) \+ env\(safe-area-inset-right, 0px\)\)/);
    expect(body).toMatch(/padding:\s*7px calc\(6px \+ env\(safe-area-inset-right, 0px\)\) 7px 6px/);
  });

  test('the landscape stage leaves the left inset free', () => {
    const body = ruleBody(landscapeBlock, `${editorBody} #canvas-wrapper`);
    expect(body).toMatch(/margin-left:\s*env\(safe-area-inset-left, 0px\)/);
  });

  test('landscape side sheets start under the header and stop before the dock including the insets', () => {
    const panelBody = ruleBody(landscapeBlock, `${editorBody} #toolbar [id^="panel-"]`);
    const tapeBody = ruleBody(landscapeBlock, `${editorBody} #tape-popup`);
    const expectedRight = /right:\s*calc\(var\(--dock-size\) \+ env\(safe-area-inset-right, 0px\)\)/;
    expect(panelBody).toMatch(/top:\s*calc\(46px \+ env\(safe-area-inset-top, 0px\)\)/);
    expect(panelBody).toMatch(expectedRight);
    expect(tapeBody).toMatch(expectedRight);
  });

  test('every inset declaration has a 0px fallback', () => {
    const withoutFallback = css.match(/env\(safe-area-inset-[a-z]+\)/g);
    expect(withoutFallback).toBeNull();
  });

  test('rules outside the mobile blocks do not use insets', () => {
    const outside = css.replace(mobileBlock, '').replace(landscapeBlock, '');
    expect(outside).not.toContain('safe-area-inset');
  });
});
