const { readCss } = require('./helpers/read-css');

const wizardCss = readCss('wizard');
const mobileQuery = '@media screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)';

const landscapeQuery = '@media screen and (orientation: landscape) and (max-height: 500px)';

function ruleBodies(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?:^|[}\\s,])${escaped}\\s*\\{([^{}]*)\\}`, 'g');
  return [...source.matchAll(pattern)].map((match) => match[1]);
}

function mediaBlock(source, query) {
  const start = source.indexOf(query);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') depth -= 1;
    if (depth === 0) return { start, end: index, body: source.slice(open + 1, index) };
  }
  return { start, end: -1, body: '' };
}

describe('wizard stylesheet, step 3', () => {
  test('long text stays clipped inside its zone and inside the sheet', () => {
    expect(ruleBodies(wizardCss, '.mini-sheet-zone')[0]).toMatch(/overflow:\s*hidden/);
    expect(ruleBodies(wizardCss, '.mini-sheet')[0]).toMatch(/overflow:\s*hidden/);
  });

  test('the text lines wrap long words', () => {
    expect(ruleBodies(wizardCss, '.mini-sheet-line')[0]).toMatch(/overflow-wrap:\s*anywhere/);
  });

  test('the moved mobile footer keeps the safe-area inset with a 0px fallback', () => {
    const mobile = mediaBlock(wizardCss, mobileQuery);
    const [footer] = ruleBodies(mobile.body, ':is(#step3, #screen-colora) .nav-buttons');
    expect(footer).toContain('env(safe-area-inset-bottom, 0px)');
  });

  test('safe-area insets live only inside the phone media blocks and always carry a fallback', () => {
    const mobile = mediaBlock(wizardCss, mobileQuery);
    const landscape = mediaBlock(wizardCss, landscapeQuery);
    const outside = wizardCss.slice(0, mobile.start) + wizardCss.slice(mobile.end + 1, landscape.start) + wizardCss.slice(landscape.end + 1);
    expect(outside).not.toMatch(/safe-area-inset/);
    const insets = wizardCss.match(/env\(safe-area-inset-[a-z]+[^)]*\)/g) || [];
    expect(insets.length).toBeGreaterThan(0);
    insets.forEach((inset) => expect(inset).toMatch(/,\s*0px\)$/));
  });

  test('the moved shared mobile rules keep both ids', () => {
    const mobile = mediaBlock(wizardCss, mobileQuery).body;
    expect(ruleBodies(mobile, ':is(#wizard, #screen-colora) .step-title')).toHaveLength(1);
    expect(ruleBodies(mobile, ':is(#wizard, #screen-colora) .step-subtitle')).toHaveLength(1);
    expect(ruleBodies(mobile, ':is(#screen-colora, #wizard) .colora-filter')).toHaveLength(1);
    expect(ruleBodies(mobile, ':is(#step3, #screen-colora) .nav-buttons .btn')[0]).toMatch(/min-height:\s*48px/);
    expect(ruleBodies(mobile, ':is(#step3, #screen-colora) .nav-buttons .btn-primary')[0]).toMatch(/flex:\s*1/);
  });

  test('the step 3 phone footer never blocks the buttons', () => {
    expect(wizardCss).not.toMatch(/#step3[^{}]*\{[^{}]*pointer-events:\s*none/);
  });

  test('the new rules use only ui- custom properties', () => {
    expect(wizardCss).not.toMatch(/var\(--(?!ui-|card-columns)/);
  });
});
