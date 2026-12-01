const { readCss } = require('./helpers/read-css');

const css = readCss('base');
const printStart = css.indexOf('@media print');

function ruleBody(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[}\\s,])${escaped}\\s*\\{([^{}]*)\\}`).exec(source);
  return match ? match[1] : '';
}

describe('base stylesheet', () => {
  test('body uses the wood image', () => {
    const body = ruleBody(css.slice(0, printStart), 'body');
    expect(body).toContain('url("../assets/ui/wood.jpg")');
    expect(body).toMatch(/background-repeat:\s*repeat/);
  });

  test('print removes the wood', () => {
    expect(printStart).toBeGreaterThan(-1);
    expect(ruleBody(css.slice(printStart), 'body')).toMatch(/background:\s*none\s*!important/);
  });

  test('no legacy tokens', () => {
    expect(css).not.toMatch(
      /var\(--(magic|grad|rosa|giallo|menta|blu|viola|arancio|dark|crema|sh-|shadow-|r-|font-display|font-body)/
    );
  });

  test('sticker has a soft shadow, not a black outline', () => {
    const body = ruleBody(css, '.ui-sticker');
    expect(body).toMatch(/box-shadow:/);
    const border = /border:\s*([^;]+);/.exec(body);
    expect(border).not.toBeNull();
    expect(border[1]).not.toMatch(/#000\b|black|var\(--ui-ink\)/i);
  });

  test('sticker keeps a 44px touch target and a focus ring', () => {
    expect(ruleBody(css, ':root')).toMatch(/--ui-touch-target:\s*44px/);
    expect(ruleBody(css, '.ui-sticker')).toMatch(/min-height:\s*var\(--ui-touch-target\)/);
    expect(css).toMatch(/\.ui-sticker:focus-visible\s*\{[^}]*outline/);
  });

  test('reduced motion only touches the sticker, never a global reset', () => {
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion'), printStart);
    expect(reduced).not.toMatch(/\*/);
    expect(reduced).toContain('.ui-sticker');
  });
});
