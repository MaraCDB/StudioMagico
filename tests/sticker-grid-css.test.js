const { readCss } = require('./helpers/read-css');
const { mediaBlock, ruleBody } = require('./helpers/css-rules');

const editorCss = readCss('editor');
const mobileCss = readCss('mobile');

const mobileBlock = mediaBlock(
  mobileCss,
  '@media screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)'
);
const landscapeBlock = mediaBlock(mobileCss, '@media screen and (orientation: landscape) and (max-height: 500px)');

const stickerGridSelector = 'body[class*="mode-editor-"] #toolbar .sticker-grid:not([hidden])';
const stickerPanelSelector = 'body[class*="mode-editor-"] #toolbar #panel-sticker:not([hidden])';
const sharedStripSelector = 'body[class*="mode-editor-"] #toolbar :is(.sticker-grid, .color-palette, .color-grid, '
  + '.bg-palette, .tape-preview-grid, .shape-grid, .font-grid):not([hidden])';

describe('sticker grid scroll axis and layout', () => {
  test('the desktop grid scrolls up and down only', () => {
    expect(ruleBody(editorCss, '.sticker-grid')).toMatch(/touch-action:\s*pan-y;/);
  });

  test('the portrait strip scrolls sideways only and does not wrap', () => {
    const body = ruleBody(mobileBlock, stickerGridSelector);
    expect(body).toMatch(/touch-action:\s*pan-x;/);
    expect(body).not.toMatch(/flex-wrap/);
  });

  test('the landscape grid wraps, scrolls up and down and has no side fade', () => {
    const body = ruleBody(landscapeBlock, stickerGridSelector);
    expect(body).toMatch(/flex-wrap:\s*wrap;/);
    expect(body).toMatch(/overflow-y:\s*auto;/);
    expect(body).toMatch(/[^-]mask-image:\s*none;/);
    expect(body).toMatch(/touch-action:\s*pan-y;/);
  });

  test('the landscape panel does not scroll', () => {
    expect(ruleBody(landscapeBlock, stickerPanelSelector)).toMatch(/overflow:\s*hidden;/);
  });

  test('the other strips are unchanged', () => {
    const body = mobileBlock.split(`${sharedStripSelector} {`)[1].split('}')[0];
    expect(body).toMatch(/flex-wrap:\s*nowrap;/);
    expect(body).toMatch(/touch-action:\s*pan-x pan-y;/);
  });
});

describe('sticker tab row on the phone', () => {
  const stickerTabsSelector = 'body[class*="mode-editor-"] #toolbar .sticker-tabs';
  const stickerTabSelector = 'body[class*="mode-editor-"] #toolbar .sticker-tab';

  test('the row scrolls sideways by touch', () => {
    const body = ruleBody(mobileBlock, stickerTabsSelector);
    expect(body).toMatch(/overflow-x:\s*auto;/);
    expect(body).toMatch(/touch-action:\s*pan-x;/);
  });

  test('the tabs never shrink, so the last visible one is cut', () => {
    expect(ruleBody(mobileBlock, stickerTabSelector)).toMatch(/flex:\s*1 0 min\(56px, \(100% - 6 \* 8px\) \/ 6\.5\);/);
    expect(ruleBody(landscapeBlock, stickerTabSelector)).toMatch(/flex-basis:\s*var\(--ui-touch-target\);/);
  });

  test('the row does not cut the scroll chain that stops the back swipe', () => {
    expect(ruleBody(mobileBlock, stickerTabsSelector)).not.toMatch(/overscroll-behavior/);
  });

  test('the desktop row does not scroll', () => {
    expect(ruleBody(editorCss, '.sticker-tabs')).not.toMatch(/overflow/);
  });
});

describe('sticker drag styles', () => {
  test('the content of a sticker item ignores the pointer', () => {
    expect(ruleBody(editorCss, '.sticker-item > *')).toMatch(/pointer-events:\s*none;/);
  });

  test('the preview floats above the page without intercepting or animating', () => {
    const body = ruleBody(editorCss, '.sticker-drag-preview');
    expect(body).toMatch(/position:\s*fixed;/);
    expect(body).toMatch(/pointer-events:\s*none;/);
    expect(body).toMatch(/z-index:\s*1100;/);
    expect(body).not.toMatch(/transition|animation/);
  });
});
