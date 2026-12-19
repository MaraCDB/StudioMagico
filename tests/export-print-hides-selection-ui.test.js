const { readCss } = require('./helpers/read-css');

const css = readCss('print');

const selectionUiClasses = ['photo-change-btn'];
const retiredHandleClasses = ['photo-handle', 'photo-rotate-handle', 'photo-delete-btn', 'remove-btn', 'drag-handle'];

const selectedElementClasses = ['photo-el', 'kitpiece-el', 'badge-el', 'lettering-el', 'shape-el', 'text-el'];
const sheetCss = ['base', 'canvas', 'editor', 'mobile', 'frame'].map(readCss).join('\n');

const hidden = /display:\s*none\s*!important/;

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

function hasRule(rules, selector, declaration) {
  return rules.some(rule => rule.selectors.includes(selector) && declaration.test(rule.body));
}

const allRules = parseRules(css);
const printRules = parseRules(css.slice(css.indexOf('@media print')));

describe('PNG export hides photo and shape selection UI', () => {
  test.each(selectionUiClasses)('hides .%s', className => {
    expect(hasRule(allRules, `body.exporting-png #card-canvas .${className}`, hidden)).toBe(true);
  });
});

describe('print hides photo and shape selection UI', () => {
  test.each(selectionUiClasses)('@media print hides .%s', className => {
    expect(hasRule(printRules, `.${className}`, hidden)).toBe(true);
  });

  test.each(selectionUiClasses)('body.printing hides .%s', className => {
    expect(hasRule(allRules, `body.printing .${className}`, hidden)).toBe(true);
  });
});

describe('the selection layer never shows in print or export', () => {
  test.each(selectedElementClasses)('no sheet stylesheet marks a selected .%s itself, the selection layer does', className => {
    expect(sheetCss).not.toMatch(new RegExp(`\\.${className}\\.selected\\b`));
  });

  test.each(retiredHandleClasses)('no rule names the retired in-element control .%s', className => {
    expect(css).not.toMatch(new RegExp(`\\.${className}\\b`));
  });

  test('PNG export hides #selection-layer', () => {
    expect(hasRule(allRules, 'body.exporting-png #selection-layer', hidden)).toBe(true);
  });

  test('body.printing hides #selection-layer', () => {
    expect(hasRule(allRules, 'body.printing #selection-layer', hidden)).toBe(true);
  });

  test('@media print hides #selection-layer', () => {
    expect(hasRule(printRules, '#selection-layer', hidden)).toBe(true);
  });
});
