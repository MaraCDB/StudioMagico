const { readCss } = require('./helpers/read-css');

const wizardCss = readCss('wizard');
const mobileQuery = '@media screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px)';

const landscapeQuery = '@media screen and (orientation: landscape) and (max-height: 500px)';

function ruleBodies(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?:^|[}\\s,])${escaped}\\s*\\{([^{}]*)\\}`, 'g');
  return [...source.matchAll(pattern)].map((match) => match[1]);
}

function specificity(selector) {
  const withoutPseudo = selector.replace(/:[a-z-]+(\([^)]*\))?/g, '');
  return [(withoutPseudo.match(/#/g) || []).length, (withoutPseudo.match(/\./g) || []).length];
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

describe('wizard stylesheet, page titles', () => {
  test('.step-title leaves font, colour and size to the banner', () => {
    const stepTitleRules = [...wizardCss.matchAll(/[^{}]*\.step-title[^{}]*\{([^{}]*)\}/g)];
    stepTitleRules.forEach((rule) => {
      expect(rule[1]).not.toMatch(/color|font-size|font-family|font-weight|line-height|letter-spacing|margin/);
    });
    const bannerTitle = ruleBodies(readCss('board'), '.banner-title').join('\n');
    expect(bannerTitle).toMatch(/font-family:/);
    expect(bannerTitle).toMatch(/font-size:/);
    expect(bannerTitle).toMatch(/color:/);
  });

  test('.step-subtitle is ink bold text on the cork', () => {
    const body = ruleBodies(wizardCss, '.step-subtitle')[0];
    expect(body).toMatch(/color:\s*var\(--board-ink\)/);
    expect(body).toMatch(/font-weight:\s*700/);
  });

  test('selected card names stay ink on the paper strip, the purple stays on the outline', () => {
    const selectedName = ruleBodies(
      wizardCss,
      '#wizard :is(.type-card, .template-card).selected :is(.type-name, .template-name)'
    );
    expect(selectedName).toHaveLength(1);
    expect(selectedName[0]).toMatch(/color:\s*var\(--board-ink\)/);
    expect(selectedName[0]).not.toMatch(/ui-purple/);
    const outline = ruleBodies(wizardCss, '#wizard :is(.type-card, .template-card).selected .mini-sheet-slip')[0];
    expect(outline).toMatch(/outline:\s*3px solid var\(--ui-purple\)/);
  });

  test('card names leave colour and background to the shared paper strip in board.css', () => {
    const names = ruleBodies(wizardCss, '#wizard :is(.type-name, .template-name)');
    names.forEach((body) => expect(body).not.toMatch(/(^|[\s;])(color|background|padding)\s*:/));
  });

  test('.user-tpls-separator is ink text on the cork', () => {
    expect(ruleBodies(wizardCss, '.user-tpls-separator')[0]).toMatch(/color:\s*var\(--board-ink\)/);
  });
});

describe('wizard stylesheet, step 1 on the narrowest phones', () => {
  const narrowQuery = '@media screen and (max-width: 329px)';
  const narrowRule = '#wizard #step1 .nav-buttons .btn.ui-sticker';

  test('both footer buttons give up side padding so they fit in one row at 320px', () => {
    const [button] = ruleBodies(mediaBlock(wizardCss, narrowQuery).body, narrowRule);
    expect(button).toMatch(/^\s*padding-inline:\s*8px;\s*$/);
  });

  test('the narrow rule comes after the phone rule it overrides', () => {
    const phone = mediaBlock(wizardCss, mobileQuery);
    expect(ruleBodies(phone.body, '#wizard :is(#step1, #step2) .nav-buttons .btn.ui-sticker')[0]).toMatch(
      /padding:\s*10px 18px/
    );
    expect(mediaBlock(wizardCss, narrowQuery).start).toBeGreaterThan(phone.end);
  });

  test('the narrow block touches step 1 only', () => {
    const selectors = [...mediaBlock(wizardCss, narrowQuery).body.matchAll(/([^{}]+)\{/g)].map((match) => match[1].trim());
    expect(selectors).toEqual([narrowRule]);
  });
});

describe('wizard stylesheet, step 3 on narrow phones', () => {
  const narrowQuery = '@media screen and (max-width: 359px)';
  const footerRule = '#wizard #step3 .nav-buttons';
  const buttonRule = '#wizard #step3 .nav-buttons .btn.ui-sticker';

  test('the footer and its buttons give up side space so the start label stays inside its button', () => {
    const narrow = mediaBlock(wizardCss, narrowQuery).body;
    expect(ruleBodies(narrow, footerRule)[0]).toMatch(/^\s*padding-inline:\s*8px;\s*gap:\s*8px;\s*$/);
    expect(ruleBodies(narrow, buttonRule)[0]).toMatch(/^\s*padding-inline:\s*8px;\s*gap:\s*6px;\s*$/);
  });

  test('the narrow block comes after the phone block it overrides', () => {
    const phone = mediaBlock(wizardCss, mobileQuery);
    expect(ruleBodies(phone.body, buttonRule)[0]).toMatch(/padding:\s*10px 18px/);
    expect(mediaBlock(wizardCss, narrowQuery).start).toBeGreaterThan(phone.end);
  });

  test('the narrow block touches step 3 only', () => {
    const selectors = [...mediaBlock(wizardCss, narrowQuery).body.matchAll(/([^{}]+)\{/g)].map((match) => match[1].trim());
    expect(selectors).toEqual([footerRule, buttonRule]);
  });
});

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
    expect(ruleBodies(mobile, ':is(#wizard, #screen-colora) .step-title')).toHaveLength(0);
    const subtitle = ruleBodies(mobile, ':is(#wizard, #screen-colora) .step-subtitle');
    expect(subtitle).toHaveLength(1);
    expect(subtitle[0]).not.toMatch(/(^|[\s;])(color|font-weight)\s*:/);
    expect(ruleBodies(mobile, ':is(#screen-colora, #wizard) .colora-filter')).toHaveLength(1);
    expect(ruleBodies(mobile, ':is(#step3, #screen-colora) .nav-buttons .btn')[0]).toMatch(/min-height:\s*48px/);
    expect(ruleBodies(mobile, ':is(#step3, #screen-colora) .nav-buttons .btn-primary')[0]).toMatch(/flex:\s*1/);
  });

  test('phone landscape compacts the page banner and the subtitle gap', () => {
    const landscape = mediaBlock(wizardCss, landscapeQuery).body;
    const banner = ruleBodies(landscape, '#wizard .page-banner');
    expect(banner).toHaveLength(1);
    expect(banner[0]).toMatch(/--banner-height:\s*28px/);
    expect(banner[0]).toMatch(/--banner-font-size:\s*17px/);
    expect(banner[0]).toMatch(/--banner-pad-y:\s*4px/);
    expect(banner[0]).toMatch(/margin-bottom:\s*2px/);
    expect(ruleBodies(landscape, '#wizard .wizard-step .step-subtitle')[0]).toMatch(/margin-bottom:\s*4px/);
  });

  test('the step 3 phone footer never blocks the buttons', () => {
    expect(wizardCss).not.toMatch(/#step3[^{}]*\{[^{}]*pointer-events:\s*none/);
  });

  test('the step 3 phone button sizing beats both desktop sticker rules', () => {
    const mobile = mediaBlock(wizardCss, mobileQuery).body;
    const phoneRule = '#wizard #step3 .nav-buttons .btn.ui-sticker';
    const [body] = ruleBodies(mobile, phoneRule);
    expect(body).toMatch(/min-height:\s*48px/);
    expect(body).toMatch(/padding:\s*10px 18px/);
    expect(body).toMatch(/font-size:\s*16px/);
    const phoneSpecificity = specificity(phoneRule);
    ['#wizard .nav-buttons .btn.ui-sticker', '#step3 .nav-buttons .btn-primary.ui-sticker'].forEach((rival) => {
      expect(ruleBodies(wizardCss, rival).length).toBeGreaterThan(0);
      const rivalSpecificity = specificity(rival);
      expect(
        phoneSpecificity[0] > rivalSpecificity[0]
          || (phoneSpecificity[0] === rivalSpecificity[0] && phoneSpecificity[1] > rivalSpecificity[1])
      ).toBe(true);
    });
  });

  test('the desktop step 3 footer is sticky and never blocks the buttons', () => {
    const [footer] = ruleBodies(wizardCss, '#step3 .nav-buttons');
    expect(footer).toMatch(/position:\s*sticky/);
    expect(footer).toMatch(/bottom:\s*0/);
    expect(footer).not.toMatch(/pointer-events/);
    const desktopCss = wizardCss.slice(0, mediaBlock(wizardCss, mobileQuery).start);
    expect(desktopCss).not.toMatch(/#screen-(colora|free)[^{}]*\{[^{}]*position:\s*sticky/);
  });

  test('the colora footer keeps its original shadow while step 3 uses the wood shadow', () => {
    const mobile = mediaBlock(wizardCss, mobileQuery).body;
    expect(ruleBodies(mobile, '#screen-colora .nav-buttons')[0]).toContain('box-shadow: var(--ui-shadow-tray-soft)');
    expect(readCss('base')).toContain('--ui-shadow-tray-soft: 0 -6px 16px rgba(46, 42, 59, 0.08)');
    expect(ruleBodies(mobile, ':is(#step3, #screen-colora) .nav-buttons')[0]).not.toMatch(/box-shadow/);
    expect(ruleBodies(wizardCss, '#step3 .nav-buttons')[0]).toContain('box-shadow: var(--ui-shadow-tray)');
    expect(readCss('base')).toContain('--ui-shadow-tray: 0 -6px 16px rgba(92, 64, 32, 0.14)');
  });

  test('wide previews wrap above the fields and the form keeps a usable width', () => {
    expect(ruleBodies(wizardCss, '#wizard .text-stage')[0]).toMatch(/flex-wrap:\s*wrap/);
    const [form] = ruleBodies(wizardCss, '#wizard .form-container');
    expect(form).toMatch(/flex:\s*1 1 420px/);
    expect(form).toMatch(/min-width:\s*min\(420px, 100%\)/);
    const [preview] = ruleBodies(wizardCss, '#wizard .sheet-preview');
    expect(preview).toMatch(/--ui-mini-sheet-height:\s*340px/);
    expect(preview).toMatch(/--ui-preview-max-width:\s*640px/);
    expect(ruleBodies(wizardCss, '#wizard .sheet-preview .mini-sheet')[0]).toMatch(
      /max-width:\s*var\(--ui-preview-max-width\)/
    );
  });

  test('the miniature text never drops below 9px', () => {
    const [zone] = ruleBodies(wizardCss, '.mini-sheet-zone');
    const floor = /font-size:\s*clamp\((\d+)px,/.exec(zone);
    expect(Number(floor[1])).toBeGreaterThanOrEqual(9);
  });

  test('on landscape phones the preview sits beside the fields and stays in view', () => {
    const landscape = mediaBlock(wizardCss, landscapeQuery).body;
    expect(ruleBodies(landscape, '#wizard .text-stage')[0]).toMatch(/flex-direction:\s*row/);
    const [preview] = ruleBodies(landscape, '#wizard .sheet-preview');
    expect(preview).toMatch(/position:\s*sticky/);
    expect(preview).toMatch(/top:\s*8px/);
    expect(ruleBodies(landscape, '#wizard :is(#step1, #step2, #step3) .nav-buttons')[0]).toContain(
      'env(safe-area-inset-bottom, 0px)'
    );
  });

  test('the new rules use only ui- custom properties and the board ink', () => {
    expect(wizardCss).not.toMatch(/var\(--(?!ui-|card-columns|board-ink\))/);
  });
});
