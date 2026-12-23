const { readCss } = require('./helpers/read-css');

const css = readCss('base');
const printStart = css.indexOf('@media print');

function ruleBody(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[}\\s,])${escaped}\\s*\\{([^{}]*)\\}`).exec(source);
  return match ? match[1] : '';
}

describe('base stylesheet', () => {
  test('body paints no image, only the colour under the frame edge', () => {
    const body = ruleBody(css.slice(0, printStart), 'body');
    expect(body).not.toMatch(/background-image/);
    expect(body).not.toMatch(/url\(/);
    expect(body).toMatch(/background-color:\s*#c79050/);
  });

  test('body isolates its stacking context so the cork layer paints over its own colour', () => {
    const body = ruleBody(css.slice(0, printStart), 'body');
    expect(body).toMatch(/isolation:\s*isolate/);
  });

  test('print removes the body background', () => {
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

  test('header scrolls with the page', () => {
    expect(ruleBody(css, '.app-header')).not.toMatch(/position:\s*(sticky|fixed)/);
  });

  test('modal clips its corners and scrolls only an inner body above the actions', () => {
    expect(css).toMatch(/\n\.modal\s*\{[^}]*overflow:\s*hidden/);
    expect(ruleBody(css, '.modal-body')).toMatch(/overflow-y:\s*auto/);
    expect(ruleBody(css, '.modal-actions')).toMatch(/flex:\s*none/);
  });

  test('modal secondary button hovers with ui tokens only', () => {
    const body = ruleBody(css, '.modal-actions .btn-secondary:hover:not(:disabled)');
    expect(body).toMatch(/background:\s*var\(--ui-sticker\)/);
  });

  test('phone step strip resets the pressed state', () => {
    const mobile = readCss('mobile');
    expect(mobile).toMatch(/\.step:active,\s*\.step\.active,/);
  });

  test('reduced motion only touches the sticker, never a global reset', () => {
    const reduced = css.slice(css.indexOf('@media (prefers-reduced-motion'), printStart);
    expect(reduced).not.toMatch(/\*/);
    expect(reduced).toContain('.ui-sticker');
  });
});
