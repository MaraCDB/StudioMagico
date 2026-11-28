const fs = require('fs');
const path = require('path');

const css = fs
  .readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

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

function hasRuleInMediaQuery(css, mediaQuery, selector, declaration) {
  const mediaStart = css.indexOf(`@media ${mediaQuery}`);
  if (mediaStart === -1) return false;
  let braceCount = 0;
  let mediaEnd = mediaStart;
  for (let i = mediaStart + 6; i < css.length; i++) {
    if (css[i] === '{') braceCount++;
    if (css[i] === '}') {
      braceCount--;
      if (braceCount === 0) {
        mediaEnd = i + 1;
        break;
      }
    }
  }
  const mediaContent = css.slice(mediaStart, mediaEnd);
  const rules = parseRules(mediaContent);
  return hasRule(rules, selector, declaration);
}

describe('Mobile editor prevents min-height overflow', () => {
  const mediaQuery = 'screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)';

  test('body[class*="mode-editor-"] has height: 100dvh', () => {
    expect(hasRuleInMediaQuery(css, mediaQuery, 'body[class*="mode-editor-"]', /height:\s*100dvh/)).toBe(true);
  });

  test('body[class*="mode-editor-"] has min-height: 0', () => {
    expect(hasRuleInMediaQuery(css, mediaQuery, 'body[class*="mode-editor-"]', /min-height:\s*0/)).toBe(true);
  });

  test('body.pseudo-fullscreen[class*="mode-editor-"] has height: 100dvh', () => {
    expect(hasRuleInMediaQuery(css, mediaQuery, 'body.pseudo-fullscreen[class*="mode-editor-"]', /height:\s*100dvh/)).toBe(true);
  });

  test('body.pseudo-fullscreen[class*="mode-editor-"] has min-height: 0', () => {
    expect(hasRuleInMediaQuery(css, mediaQuery, 'body.pseudo-fullscreen[class*="mode-editor-"]', /min-height:\s*0/)).toBe(true);
  });
});
