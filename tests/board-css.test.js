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

  test('board.css loads right after base.css with a version stamp', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    expect(html).toMatch(
      /base\.css\?v=[0-9a-f]{8}" \/>\s*<link rel="stylesheet" href="css\/board\.css\?v=[0-9a-f]{8}"/
    );
  });

  test('board.css has no media query', () => {
    expect(css).not.toMatch(/@media/);
  });
});
