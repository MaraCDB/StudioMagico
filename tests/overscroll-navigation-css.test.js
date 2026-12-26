const { readCss } = require('./helpers/read-css');
const { mediaBlock, ruleBody } = require('./helpers/css-rules');

const mobileBlock = mediaBlock(
  readCss('mobile'),
  '@media screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)'
);
const editorPrefix = 'body[class*="mode-editor-"]';
const scrollContainers = [
  '#toolbar',
  '#panel-sticker',
  '#panel-text',
  '#panel-tape',
  '#panel-color',
  '#panel-background',
  '#panel-shape',
  '#panel-photo',
];

describe('a sideways swipe in the phone editor never goes back in history', () => {
  test('the page stops the browser back swipe', () => {
    expect(ruleBody(mobileBlock, `html:has(${editorPrefix})`)).toMatch(/overscroll-behavior-x:\s*none;/);
  });

  test.each(scrollContainers)('%s contains the vertical axis only', (container) => {
    expect(ruleBody(mobileBlock, `${editorPrefix} ${container}`)).toMatch(/overscroll-behavior-y:\s*contain;/);
  });

  test('nothing between the strips and the page cuts the horizontal scroll chain', () => {
    expect(mobileBlock).not.toMatch(/overscroll-behavior:/);
    expect(mobileBlock.match(/overscroll-behavior-x:[^;]*;/g)).toEqual(['overscroll-behavior-x: none;']);
  });
});
