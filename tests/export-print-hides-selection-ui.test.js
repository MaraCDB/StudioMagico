const { readCss } = require('./helpers/read-css');

const css = readCss('print');

const selectionUiClasses = ['photo-change-btn'];
const retiredHandleClasses = ['photo-handle', 'photo-rotate-handle', 'photo-delete-btn', 'remove-btn', 'drag-handle'];

const selectedElementClasses = ['photo-el', 'shape-el'];

const hidden = /display:\s*none\s*!important/;
const noOutline = /outline:\s*none\s*!important/;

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

  test.each(selectedElementClasses)('removes the selection outline of .%s', className => {
    expect(hasRule(allRules, `body.exporting-png #card-canvas .${className}.selected`, noOutline)).toBe(true);
  });
});

describe('print hides photo and shape selection UI', () => {
  test.each(selectionUiClasses)('@media print hides .%s', className => {
    expect(hasRule(printRules, `.${className}`, hidden)).toBe(true);
  });

  test.each(selectedElementClasses)('@media print removes the selection outline of .%s', className => {
    expect(hasRule(printRules, `.${className}.selected`, noOutline)).toBe(true);
  });

  test.each(selectionUiClasses)('body.printing hides .%s', className => {
    expect(hasRule(allRules, `body.printing .${className}`, hidden)).toBe(true);
  });
});

describe('the selection layer never shows in print or export', () => {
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
