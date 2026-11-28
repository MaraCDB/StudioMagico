const fs = require('fs');
const path = require('path');

const css = fs
  .readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

const selectionUiClasses = [
  'photo-handle',
  'photo-rotate-handle',
  'photo-delete-btn',
  'shape-handle',
  'shape-rotate-handle',
  'shape-delete-btn',
];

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
