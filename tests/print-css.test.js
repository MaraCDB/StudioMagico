const { readCss } = require('./helpers/read-css');

const css = readCss('print');

function parseRules(source) {
  const rules = [];
  const rulePattern = /([^{}]+)\{([^{}]*)\}/g;
  let match;
  while ((match = rulePattern.exec(source)) !== null) {
    rules.push({
      selectors: match[1].split(',').map(selector => selector.trim()),
      body: match[2],
    });
  }
  return rules;
}

function ruleBodies(rules, selector) {
  return rules.filter(rule => rule.selectors.includes(selector)).map(rule => rule.body);
}

const printStart = css.indexOf('@media print');
const screenRules = parseRules(css.slice(0, printStart));
const printBlock = css.slice(printStart);
const printRules = parseRules(printBlock);

describe('print stylesheet', () => {
  test('card canvas is sized by the sheet and scaled by --print-scale', () => {
    const body = ruleBodies(printRules, '#card-canvas').join('\n');
    expect(body).not.toMatch(/width:\s*100%/);
    expect(body).not.toMatch(/height:\s*100%/);
    expect(body).toMatch(/transform:\s*scale\(var\(--print-scale/);
    expect(body).toMatch(/transform-origin:\s*center/);
  });

  test('canvas wrapper centers the sheet on the page', () => {
    const body = ruleBodies(printRules, '#canvas-wrapper').join('\n');
    expect(body).toMatch(/display:\s*flex/);
    expect(body).toMatch(/align-items:\s*center/);
    expect(body).toMatch(/justify-content:\s*center/);
    expect(body).toMatch(/height:\s*100vh/);
    expect(body).toMatch(/overflow:\s*hidden/);
  });

  test('print page height leaves out the phone browser bars, which vh includes', () => {
    const wrapperBody = ruleBodies(printRules, '#canvas-wrapper').join('\n');
    const wrapperHeights = wrapperBody.match(/(?<![\w-])height:\s*[^;]+/g);
    expect(wrapperHeights[wrapperHeights.length - 1]).toMatch(/^height:\s*100svh\s*!important$/);
    expect(ruleBodies(printRules, 'body').join('\n')).toMatch(/min-height:\s*0\s*!important/);
  });

  test('crop marks are hidden on screen and visible in print', () => {
    expect(ruleBodies(screenRules, '#print-crop-marks').join('\n')).toMatch(/display:\s*none/);
    expect(ruleBodies(printRules, '#print-crop-marks').join('\n')).toMatch(/display:\s*block/);
  });

  test('print hides everything except the sheet through the frame wrapper', () => {
    expect(printBlock).toMatch(/body > \*:not\(#app-frame\),\s*#app-frame > \*:not\(main\)\s*\{\s*display:\s*none !important;?\s*\}/);
    expect(printBlock).not.toMatch(/body > \*:not\(main\)/);
  });

  test('print zeroes the edge and hides the touch border', () => {
    expect(ruleBodies(printRules, ':root').join('\n')).toMatch(/--frame-edge:\s*0px/);
    expect(ruleBodies(printRules, '#app-frame::before').join('\n')).toMatch(/display:\s*none\s*!important/);
  });
});
