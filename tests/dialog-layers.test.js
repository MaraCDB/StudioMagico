const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

function zIndexOf(css, selector) {
  const rulePattern = /([^{}]+)\{([^{}]*)\}/g;
  let rule = rulePattern.exec(css);
  while (rule) {
    const selectors = rule[1].split(',').map((entry) => entry.trim());
    const zIndex = /(?:^|[;\s])z-index:\s*(\d+)/.exec(rule[2]);
    if (selectors.length === 1 && selectors[0] === selector && zIndex) {
      return Number(zIndex[1]);
    }
    rule = rulePattern.exec(css);
  }
  throw new Error(`No z-index rule for ${selector}`);
}

const base = readCss('base');
const rotateHintZIndex = zIndexOf(
  readCss('mobile'),
  'body.rotate-hint-visible[class*="mode-editor-"] .rotate-hint'
);
const toastZIndex = zIndexOf(base, '.toast');
const dialogSelectors = ['#confirm-overlay', '#confirm-dialog', '.modal-overlay', '.modal'];

test('confirms and modals sit above the rotate hint and below the toast', () => {
  dialogSelectors.forEach((selector) => {
    const zIndex = zIndexOf(base, selector);
    expect(zIndex).toBeGreaterThan(rotateHintZIndex);
    expect(zIndex).toBeLessThan(toastZIndex);
  });
});

test('confirm stays under modals', () => {
  expect(zIndexOf(base, '#confirm-dialog')).toBeLessThan(zIndexOf(base, '.modal-overlay'));
});

test('rotate hint is a modal dialog', () => {
  const { window } = loadApp({ width: 390, height: 844 });
  const rotateHint = window.document.getElementById('rotate-hint');
  expect(rotateHint.getAttribute('role')).toBe('dialog');
  expect(rotateHint.getAttribute('aria-modal')).toBe('true');
});
