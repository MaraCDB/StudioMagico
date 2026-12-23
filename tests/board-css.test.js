const fs = require('fs');
const path = require('path');
const { readCss } = require('./helpers/read-css');

const css = readCss('board');

function ruleBody(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  return match ? match[1].replace(/\s+/g, ' ') : '';
}

function declaration(body, property) {
  const match = new RegExp(`(?:^|[\\s;])${property}\\s*:\\s*([^;]+)`).exec(body);
  return match ? match[1].trim().replace(/,\s*/g, ', ') : '';
}

describe('board.css', () => {
  test('root tokens carry the board palette', () => {
    const body = ruleBody(':root');
    expect(declaration(body, '--board-ink')).toBe('#26274A');
    expect(declaration(body, '--board-navy')).toBe('#2B2D5C');
    expect(declaration(body, '--board-cream')).toBe('#FFF6DF');
    expect(declaration(body, '--board-paper')).toBe('#FFF8EA');
    expect(declaration(body, '--board-note')).toBe('#FFF3C4');
  });

  test('the cork is no longer a .board class or a grain element', () => {
    expect(ruleBody('.board')).toBe('');
    expect(ruleBody('.board-grain')).toBe('');
    expect(css).not.toMatch(/\.board(?:-grain)?\s*[{,]/);
  });

  test('.paper has the paper colour and a lifted shadow', () => {
    const body = ruleBody('.paper');
    expect(declaration(body, 'background')).toBe('var(--board-paper)');
    expect(declaration(body, 'box-shadow')).toBe(
      '0 16px 24px -10px rgba(60, 30, 0, .55), inset 0 -3px 0 rgba(150, 110, 60, .12)'
    );
  });

  test('.pin is a round shaded head sized by --pin-size', () => {
    const body = ruleBody('.pin');
    expect(declaration(body, 'position')).toBe('absolute');
    expect(declaration(body, 'width')).toBe('var(--pin-size, 22px)');
    expect(declaration(body, 'height')).toBe('var(--pin-size, 22px)');
    expect(declaration(body, 'border-radius')).toBe('50%');
    expect(declaration(body, 'background')).toBe(
      'radial-gradient(circle at 35% 30%, var(--pin-highlight) 0 18%, var(--pin-colour) 45%, var(--pin-shadow) 100%)'
    );
    expect(declaration(body, 'box-shadow')).toBe('0 5px 5px rgba(60, 30, 0, .45)');
  });

  test('pin modifiers set highlight, colour and shadow', () => {
    const expected = {
      '.pin-red': ['#ff9d9d', '#e5484d', '#b3262c'],
      '.pin-blue': ['#b9e3ff', '#2f8fe0', '#1a5ca3'],
      '.pin-green': ['#d4ffe6', '#2fbf7a', '#178351'],
      '.pin-yellow': ['#fff0a0', '#f5b82e', '#c98300']
    };
    Object.entries(expected).forEach(([selector, [highlight, colour, shadow]]) => {
      const body = ruleBody(selector);
      expect(declaration(body, '--pin-highlight')).toBe(highlight);
      expect(declaration(body, '--pin-colour')).toBe(colour);
      expect(declaration(body, '--pin-shadow')).toBe(shadow);
    });
  });

  test('.tape is a translucent strip over the top edge', () => {
    const body = ruleBody('.tape');
    expect(declaration(body, 'position')).toBe('absolute');
    expect(declaration(body, 'top')).toBe('-12px');
    expect(declaration(body, 'left')).toBe('50%');
    expect(declaration(body, 'width')).toBe('var(--tape-width, 92px)');
    expect(declaration(body, 'height')).toBe('var(--tape-height, 24px)');
    expect(declaration(body, 'background')).toBe('rgba(255, 226, 120, .78)');
    expect(declaration(body, 'transform')).toBe('translateX(-50%) rotate(-3deg)');
    expect(declaration(body, 'box-shadow')).toBe('0 2px 3px rgba(60, 30, 0, .25)');
    expect(declaration(body, 'pointer-events')).toBe('none');
  });

  test('.banner is the tilted shadowed wrapper', () => {
    const body = ruleBody('.banner');
    expect(declaration(body, 'position')).toBe('relative');
    expect(declaration(body, 'width')).toBe('var(--banner-width, fit-content)');
    expect(declaration(body, 'max-width')).toBe('100%');
    expect(declaration(body, 'margin')).toBe('0 auto');
    expect(declaration(body, 'filter')).toBe('drop-shadow(0 10px 8px rgba(60, 30, 0, .42))');
    expect(declaration(body, 'transform')).toBe('rotate(-1deg)');
  });

  test('.banner pins sit on the top edge, sized and inset by banner properties', () => {
    const pin = ruleBody('.banner .pin');
    expect(declaration(pin, 'z-index')).toBe('1');
    expect(declaration(pin, 'top')).toBe('-8px');
    expect(declaration(pin, '--pin-size')).toBe('var(--banner-pin-size)');
    expect(declaration(ruleBody('.banner .pin:first-child'), 'left')).toBe('var(--banner-pin-inset)');
    expect(declaration(ruleBody('.banner .pin:nth-child(2)'), 'right')).toBe('var(--banner-pin-inset)');
  });

  test('.banner-title is the navy notched strip', () => {
    const body = ruleBody('.banner-title');
    expect(declaration(body, 'display')).toBe('flex');
    expect(declaration(body, 'align-items')).toBe('center');
    expect(declaration(body, 'justify-content')).toBe('center');
    expect(declaration(body, 'min-height')).toBe('var(--banner-height)');
    expect(declaration(body, 'margin')).toBe('0');
    expect(declaration(body, 'padding')).toBe('var(--banner-pad-y, 0px) calc(var(--banner-notch) + var(--banner-text-gap, 0px))');
    expect(declaration(body, 'font-family')).toBe('var(--ui-font-title)');
    expect(declaration(body, 'font-weight')).toBe('700');
    expect(declaration(body, 'font-size')).toBe('var(--banner-font-size)');
    expect(declaration(body, 'line-height')).toBe('1');
    expect(declaration(body, 'letter-spacing')).toBe('.3px');
    expect(declaration(body, 'text-align')).toBe('center');
    expect(declaration(body, 'color')).toBe('var(--board-cream)');
    expect(declaration(body, 'background')).toBe('var(--board-navy)');
    expect(declaration(body, 'clip-path')).toBe(
      'polygon(0 0, 100% 0, calc(100% - var(--banner-notch)) 50%, 100% 100%, 0 100%, var(--banner-notch) 50%)'
    );
  });

  test('.page-banner sets the page-sized banner properties after .banner', () => {
    const body = ruleBody('.page-banner');
    expect(declaration(body, '--banner-height')).toBe('clamp(44px, calc(24px + 4vw), 72px)');
    expect(declaration(body, '--banner-font-size')).toBe('clamp(20px, calc(14px + 1.6vw), 36px)');
    expect(declaration(body, '--banner-notch')).toBe('clamp(14px, calc(10px + 1.2vw), 26px)');
    expect(declaration(body, '--banner-pin-size')).toBe('clamp(12px, calc(8px + 1vw), 22px)');
    expect(declaration(body, '--banner-pin-inset')).toBe('clamp(16px, calc(8px + 2vw), 36px)');
    expect(declaration(body, '--banner-pad-y')).toBe('8px');
    expect(declaration(body, '--banner-text-gap')).toBe('0.5em');
    expect(declaration(body, 'margin')).toBe('0 auto 12px');
    expect(css.indexOf('.page-banner {')).toBeGreaterThan(css.indexOf('.banner {'));
    const title = ruleBody('.page-banner .banner-title');
    expect(declaration(title, 'white-space')).toBe('normal');
    expect(declaration(title, 'line-height')).toBe('1.1');
    expect(declaration(title, 'max-width')).toBe('100%');
  });

  test('board.css loads right after base.css with a version stamp', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    expect(html).toMatch(
      /base\.css\?v=[0-9a-f]{8}" \/>\s*<link rel="stylesheet" href="css\/board\.css\?v=[0-9a-f]{8}"/
    );
  });

  test('board.css has no media query except prefers-reduced-motion', () => {
    const queries = [...css.matchAll(/@media\s+([^{]+)\{/g)].map((match) => match[1].trim());
    expect(queries).toEqual(['(prefers-reduced-motion: reduce)']);
  });

  describe('paper strip', () => {
    const stripRule = /\.paper-label,([^{}]*)\{([^{}]*)\}/.exec(css);
    const stripSelectors = stripRule ? stripRule[1].split(/,(?![^()]*\))/).map((selector) => selector.trim()) : [];
    const stripBody = stripRule ? stripRule[2].replace(/\s+/g, ' ') : '';

    test('one shared rule lists every plain text on the cork', () => {
      expect(stripRule).not.toBeNull();
      expect(stripSelectors).toEqual([
        ':is(#wizard, #screen-colora, #screen-free) .step-subtitle',
        '#wizard :is(.type-name, .template-name)',
        '#screen-colora .colora-loading',
        '#screen-free :is(.free-section-title, .bg-gradient-dir-label)',
        '#screen-free .bg-gradient-color > span',
      ]);
    });

    test('the strip is paper with ink text, a small radius and a light shadow', () => {
      expect(declaration(stripBody, 'background')).toBe('var(--board-paper)');
      expect(declaration(stripBody, 'color')).toBe('var(--board-ink)');
      expect(declaration(stripBody, 'padding')).toBe('2px 10px');
      expect(declaration(stripBody, 'border-radius')).toBe('6px');
      expect(declaration(stripBody, 'width')).toBe('fit-content');
      expect(declaration(stripBody, 'max-width')).toBe('100%');
      expect(declaration(stripBody, 'min-width')).toBe('0');
      expect(declaration(stripBody, 'box-shadow')).toBe('0 2px 3px rgba(60, 30, 0, .25)');
      expect(stripBody).not.toMatch(/!important/);
    });

    test('the strip never reaches the editor panels or the dialogs', () => {
      stripSelectors.forEach((selector) => expect(selector).toMatch(/#(wizard|screen-colora|screen-free)/));
    });

    test('centred texts keep their centre', () => {
      const centred = /:is\(#wizard, #screen-colora, #screen-free\) \.step-subtitle,\s*#screen-colora \.colora-loading\s*\{([^{}]*)\}/.exec(css);
      expect(centred).not.toBeNull();
      expect(declaration(centred[1], 'margin-inline')).toBe('auto');
    });
  });

  describe('logo card', () => {
    const reducedMotionBlock = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));

    test('#header-logo is the tilted paper card', () => {
      const body = ruleBody('#header-logo');
      expect(declaration(body, 'position')).toBe('relative');
      expect(declaration(body, 'padding')).toBe('6px');
      expect(declaration(body, 'border')).toBe('0');
      expect(declaration(body, 'border-radius')).toBe('12px');
      expect(declaration(body, 'background')).toBe('var(--board-paper)');
      expect(declaration(body, 'box-shadow')).toBe('0 10px 14px -6px rgba(60, 30, 0, .5)');
      expect(declaration(body, 'transform')).toBe('rotate(-4deg)');
      expect(declaration(body, 'display')).toBe('');
    });

    test('hover and active keep the tilt while they lift and press', () => {
      expect(declaration(ruleBody('#header-logo:hover'), 'transform')).toBe('rotate(-4deg) translateY(-2px)');
      expect(declaration(ruleBody('#header-logo:active'), 'transform')).toBe('rotate(-4deg) translateY(2px)');
    });

    test('reduced motion keeps the tilt and drops the movement', () => {
      expect(reducedMotionBlock).toMatch(/#header-logo:hover,\s*#header-logo:active\s*\{\s*transform:\s*rotate\(-4deg\);\s*\}/);
    });

    test('the card does not restyle the focus ring', () => {
      expect(css).not.toMatch(/#header-logo:focus/);
      expect(declaration(ruleBody('#header-logo'), 'outline')).toBe('');
    });

    test('.logo-pin is a single-class rule so the home overrides still win', () => {
      const body = ruleBody('.logo-pin');
      expect(declaration(body, 'top')).toBe('-9px');
      expect(declaration(body, 'left')).toBe('50%');
      expect(declaration(body, '--pin-size')).toBe('16px');
      expect(declaration(body, 'transform')).toBe('translateX(-50%)');
      expect(declaration(body, 'display')).toBe('');
    });
  });
});
