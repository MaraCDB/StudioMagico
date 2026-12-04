const { loadApp } = require('./helpers/load-app');
const { findEmoji } = require('./helpers/emoji');
const { readCss } = require('./helpers/read-css');

const size = { width: 1280, height: 800 };

function ruleBody(source, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|[}\\s,])${escaped}\\s*\\{([^{}]*)\\}`).exec(source);
  return match ? match[1] : '';
}

function extractMediaBlock(css, mediaQueryLiteral) {
  const escaped = mediaQueryLiteral.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`@media\\s+${escaped}\\s*\\{`);
  const match = regex.exec(css);
  if (!match) return '';

  const startPos = match.index + match[0].length;
  let braceCount = 1;
  let endPos = startPos;

  for (let i = startPos; i < css.length; i++) {
    if (css[i] === '{') braceCount++;
    else if (css[i] === '}') {
      braceCount--;
      if (braceCount === 0) {
        endPos = i;
        break;
      }
    }
  }

  return css.slice(startPos, endPos);
}

describe('home screen', () => {
  test('three pedine images', () => {
    const { document } = loadApp(size);
    const expected = {
      'path-wizard': 'pedina-wizard.png',
      'path-colora': 'pedina-colora.png',
      'path-free': 'pedina-free.png',
    };
    Object.entries(expected).forEach(([id, file]) => {
      const button = document.getElementById(id);
      expect(button.classList.contains('path-card')).toBe(true);
      expect(button.classList.contains('pedina')).toBe(true);
      const image = button.querySelector(`img[src$="${file}"]`);
      expect(image).not.toBeNull();
      expect(image.getAttribute('alt')).toBeTruthy();
    });
  });

  test('title and one word each', () => {
    const { document } = loadApp(size);
    expect(document.querySelector('#screen-menu .menu-title').textContent).toBe('Cosa creiamo oggi?');
    const names = [...document.querySelectorAll('#screen-menu .path-name')].map((node) => node.textContent);
    expect(names).toEqual(['Wizard', 'Colora', 'Crea']);
    expect(document.querySelectorAll('#screen-menu .path-desc')).toHaveLength(0);
    expect(document.querySelectorAll('#screen-menu .path-emoji')).toHaveLength(0);
  });

  test('extras are stickers', () => {
    const { document } = loadApp(size);
    const drafts = document.getElementById('path-drafts');
    const templates = document.getElementById('path-my-tpls');
    [[drafts, 'icon-drafts.png', 'Riprendi bozza'], [templates, 'icon-templates.png', 'I miei modelli']].forEach(
      ([button, file, label]) => {
        expect(button.classList.contains('ui-sticker')).toBe(true);
        const icon = button.querySelector(`img[src$="${file}"]`);
        expect(icon).not.toBeNull();
        expect(icon.getAttribute('alt')).toBe('');
        expect(button.querySelector('.menu-extra-text').textContent).toBe(label);
      }
    );
    expect(document.getElementById('drafts-count')).not.toBeNull();
    expect(document.getElementById('my-tpls-count')).not.toBeNull();
  });

  test('no emoji on home', () => {
    const { document } = loadApp(size);
    expect(findEmoji(document.getElementById('screen-menu').textContent)).toEqual([]);
  });

  describe('pedina click', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    test.each([
      ['path-wizard', '_showWizard'],
      ['path-colora', '_showColora'],
      ['path-free', '_showScreenFree'],
    ])('%s swings then calls %s', (id, method) => {
      const { window, document, editor } = loadApp(size);
      const spy = jest.spyOn(editor, method).mockImplementation(() => {});
      const button = document.getElementById(id);
      button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
      expect(button.classList.contains('is-swinging')).toBe(true);
      expect(spy).not.toHaveBeenCalled();
      jest.advanceTimersByTime(450);
      expect(spy).toHaveBeenCalledTimes(1);
      expect(button.classList.contains('is-swinging')).toBe(false);
    });

    test('extra buttons are ignored while a pedina open is pending', () => {
      const { window, document, editor } = loadApp(size);
      const spyDrafts = jest.spyOn(editor, '_showDrafts').mockImplementation(() => {});
      const spyWizard = jest.spyOn(editor, '_showWizard').mockImplementation(() => {});
      const click = (id) => document.getElementById(id).dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
      click('path-wizard');
      jest.advanceTimersByTime(100);
      click('path-drafts');
      jest.advanceTimersByTime(1000);
      expect(spyWizard).toHaveBeenCalledTimes(1);
      expect(spyDrafts).not.toHaveBeenCalled();
      click('path-drafts');
      expect(spyDrafts).toHaveBeenCalledTimes(1);
    });

    test('setup is idempotent: a second call does not double the open', () => {
      const { window, document, editor } = loadApp(size);
      editor._setupMenuScreen();
      const spy = jest.spyOn(editor, '_showWizard').mockImplementation(() => {});
      document.getElementById('path-wizard').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
      jest.advanceTimersByTime(1000);
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });
});

describe('home stylesheet', () => {
  const css = readCss('home');
  const reducedStart = css.indexOf('@media (prefers-reduced-motion: reduce)');

  test('pedina is sized with the spec clamp', () => {
    expect(ruleBody(css, '.pedina img')).toContain('width: clamp(110px, 18vw, 150px)');
  });

  test('swing pivots at the base on hover and on tap', () => {
    expect(css).toMatch(/\.pedina:hover img\s*\{[^}]*animation:[^;]*pedina-swing/);
    expect(ruleBody(css, '.pedina img')).toMatch(/transform-origin:\s*50%\s*100%/);
    expect(css).toMatch(/@keyframes pedina-swing/);
  });

  test('tap swing has its own keyframes so a click while hovering restarts it', () => {
    const tapRule = /([^{}]*)\{[^}]*animation:[^;]*pedina-swing-tap[^}]*\}/.exec(css);
    expect(tapRule).not.toBeNull();
    const selectors = tapRule[1].split(',').map((selector) => selector.trim());
    expect(selectors).toContain('.pedina.is-swinging img');
    expect(selectors).toContain('.pedina.is-swinging:hover img');
    expect(css).toMatch(/@keyframes pedina-swing-tap/);
  });

  test('portrait phones stack the pedine in a centred column', () => {
    const start = css.indexOf('@media (max-width: 760px) and (orientation: portrait)');
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf('@media', start + 1));
    const paths = /\.menu-paths\s*\{([^}]*)\}/.exec(block)[1];
    expect(paths).toMatch(/flex-direction:\s*column/);
    expect(paths).toMatch(/flex-wrap:\s*nowrap/);
    expect(paths).toMatch(/justify-content:\s*center/);
    expect(paths).toMatch(/align-items:\s*center/);
    expect(paths).toMatch(/gap:\s*0;/);
    expect(block).toMatch(/\.pedina img\s*\{[^}]*width:/);
    expect(block).toMatch(/\.pedina \.path-name\s*\{[^}]*font-size:\s*1\.4rem/);
  });

  test('pedina names are uppercase', () => {
    expect(ruleBody(css, '.pedina .path-name')).toMatch(/text-transform:\s*uppercase/);
  });

  test('wide screens keep the pedine on one row', () => {
    expect(ruleBody(css, '.menu-paths')).not.toMatch(/flex-direction:\s*column/);
  });

  test('home fills the viewport with the extras at the bottom', () => {
    expect(ruleBody(css, 'body.mode-menu')).toMatch(/min-height:\s*100dvh/);
    expect(ruleBody(css, 'body.mode-menu #screen-menu:not([hidden])')).toMatch(/flex:\s*1/);
    expect(ruleBody(css, '.menu-paths')).toMatch(/flex:\s*1/);
    expect(ruleBody(css, '.menu-paths')).toMatch(/align-content:\s*center/);
  });

  test('phone landscape has a compact home', () => {
    const start = css.indexOf('@media (orientation: landscape) and (max-height: 500px)');
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf('@media', start + 1));
    expect(block).toMatch(/\.menu-title\s*\{/);
    expect(block).toMatch(/\.pedina img\s*\{[^}]*width:/);
  });

  test('shadow widens while lifted', () => {
    expect(ruleBody(css, '.pedina::after')).toContain('radial-gradient');
    expect(css).toMatch(/\.pedina:hover::after[^{]*\{[^}]*scale/s);
  });

  test('reduced motion removes the swing and keeps a plain lift', () => {
    expect(reducedStart).toBeGreaterThan(-1);
    const reduced = css.slice(reducedStart);
    expect(reduced).toMatch(/animation:\s*none/);
    expect(reduced).toMatch(/translateY\(/);
  });

  test('hidden extras stay hidden despite the sticker display', () => {
    expect(ruleBody(css, '.menu-extra-btn[hidden]')).toMatch(/display:\s*none/);
  });

  test('uses only --ui tokens', () => {
    expect(css).not.toMatch(/var\(--(?!ui-)/);
  });

  test('framed home centres the title and scales the pedine to the frame', () => {
    const framed = extractMediaBlock(
      css,
      'screen and (min-width: 1200px) and (min-height: 501px) and (hover: hover) and (pointer: fine)',
    );
    expect(framed).toBeTruthy();
    expect(ruleBody(framed, 'body.mode-menu #screen-menu:not([hidden])')).toMatch(/container-type:\s*size/);
    expect(ruleBody(framed, 'body.mode-menu #screen-menu:not([hidden])')).toMatch(/max-width:\s*none/);
    expect(ruleBody(framed, '.menu-container')).toMatch(/justify-content:\s*center/);
    expect(ruleBody(framed, '.menu-container')).toMatch(/gap:\s*8cqh/);
    expect(ruleBody(framed, '.menu-title')).toMatch(/font-size:\s*min\(7cqh,\s*4\.5cqw\)/);
    expect(ruleBody(framed, '.menu-paths')).toMatch(/align-items:\s*flex-end/);
    expect(ruleBody(framed, '.menu-paths')).toMatch(/flex:\s*0 0 auto/);
    expect(ruleBody(framed, '.menu-paths')).toMatch(/gap:\s*5cqw/);
    expect(ruleBody(framed, '.pedina img')).toMatch(/width:\s*min\(15cqw,\s*30cqh\)/);
    expect(ruleBody(framed, '.pedina .path-name')).toMatch(/font-size:\s*min\(3\.4cqh,\s*2\.2cqw\)/);
  });
});
