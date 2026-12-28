const fs = require('fs');
const path = require('path');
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

  test('home paints no cork of its own', () => {
    const { document } = loadApp(size);
    const screen = document.getElementById('screen-menu');
    expect(screen.classList.contains('board')).toBe(false);
    expect(screen.querySelector('svg.board-grain')).toBeNull();
    expect(screen.firstElementChild.classList.contains('menu-container')).toBe(true);
    const menuRule = ruleBody(readCss('home'), 'body.mode-menu #screen-menu:not([hidden])');
    expect(menuRule).not.toMatch(/background/);
    expect(menuRule).toMatch(/position:\s*relative/);
  });

  test('banner holds the title and two yellow pins', () => {
    const { document } = loadApp(size);
    const banner = document.querySelector('#screen-menu .menu-container > .menu-banner.banner');
    expect(banner).not.toBeNull();
    const pins = banner.querySelectorAll(':scope > span.pin.pin-yellow');
    expect(pins).toHaveLength(2);
    const title = banner.querySelector(':scope > h1.menu-title.banner-title');
    expect(title.textContent).toBe('Cosa creiamo oggi?');
  });

  test('each path card is paper with its pin colour', () => {
    const { document } = loadApp(size);
    const expected = [
      ['path-wizard', 'pin-red', 'pedina-wizard.png'],
      ['path-colora', 'pin-blue', 'pedina-colora.png'],
      ['path-free', 'pin-green', 'pedina-free.png'],
    ];
    expected.forEach(([id, pinColour, file]) => {
      const button = document.getElementById(id);
      expect(button.classList.contains('paper')).toBe(true);
      expect(button.getAttribute('aria-label')).toBeNull();
      const children = [...button.children];
      expect(children).toHaveLength(3);
      expect(children[0].matches(`span.pin.${pinColour}.card-pin`)).toBe(true);
      expect(children[1].matches('span.pedina-box')).toBe(true);
      expect(children[1].querySelector(`:scope > img[src="assets/ui/${file}"]`)).not.toBeNull();
      expect(children[2].matches('span.path-name')).toBe(true);
    });
  });

  test('notes carry tape and a chevron, not the sticker style', () => {
    const { document } = loadApp(size);
    ['path-drafts', 'path-my-tpls'].forEach((id) => {
      const note = document.getElementById(id);
      expect(note.classList.contains('menu-extra-btn')).toBe(true);
      expect(note.classList.contains('note')).toBe(true);
      expect(note.classList.contains('ui-sticker')).toBe(false);
      expect(note.querySelectorAll('.tape')).toHaveLength(1);
      expect(note.firstElementChild.matches('span.tape')).toBe(true);
      const chevrons = note.querySelectorAll('svg.note-chevron');
      expect(chevrons).toHaveLength(1);
      expect(note.lastElementChild).toBe(chevrons[0]);
      expect(chevrons[0].getAttribute('aria-hidden')).toBe('true');
      expect(chevrons[0].getAttribute('focusable')).toBe('false');
    });
  });

  test('logo carries a red pin before its image', () => {
    const { document } = loadApp(size);
    const logo = document.getElementById('header-logo');
    expect(logo.firstElementChild.matches('span.pin.pin-red.logo-pin')).toBe(true);
    expect(logo.querySelector(':scope > img[src$="assets/ui/logo.png"]')).not.toBeNull();
  });

  test('lab logo links to the Lab in the same tab', () => {
    const { document } = loadApp(size);
    const link = document.getElementById('lab-link');
    expect(link.matches('#screen-menu > a.lab-link')).toBe(true);
    expect(link.getAttribute('href')).toBe('https://lab.maramelchiori.it/');
    expect(link.hasAttribute('target')).toBe(false);
    expect(link.getAttribute('aria-label')).toBe('Torna al Lab');
    expect(link.previousElementSibling.matches('.menu-container')).toBe(true);
    const image = link.querySelector(':scope > img[src="assets/ui/lab-logo.svg"]');
    expect(image.getAttribute('alt')).toBe('');
    expect(fs.existsSync(path.join(__dirname, '..', image.getAttribute('src')))).toBe(true);
  });

  test('extras keep their icon, label and count', () => {
    const { document } = loadApp(size);
    const drafts = document.getElementById('path-drafts');
    const templates = document.getElementById('path-my-tpls');
    [[drafts, 'icon-drafts.png', 'Bozze'], [templates, 'icon-templates.png', 'I miei modelli']].forEach(
      ([button, file, label]) => {
        const icon = button.querySelector(`img[src$="${file}"]`);
        expect(icon).not.toBeNull();
        expect(icon.getAttribute('alt')).toBe('');
        expect(button.querySelector('.menu-extra-text').textContent).toBe(label);
      }
    );
    expect(document.getElementById('drafts-count')).not.toBeNull();
    expect(document.getElementById('my-tpls-count')).not.toBeNull();
  });

  test('the old drafts label is gone', () => {
    ['index.html', 'js/editor.js'].forEach((file) => {
      expect(fs.readFileSync(path.join(__dirname, '..', file), 'utf8')).not.toContain('Riprendi bozza');
    });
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

  test('pedina fits the height of its box', () => {
    const box = ruleBody(css, '.pedina-box');
    expect(box).toMatch(/display:\s*flex/);
    expect(box).toMatch(/align-items:\s*flex-end/);
    expect(box).toMatch(/justify-content:\s*center/);
    const image = ruleBody(css, '.pedina-box img');
    expect(image).toMatch(/max-height:\s*100%/);
    expect(image).toMatch(/width:\s*auto/);
  });

  test('board sizes interpolate between phone and tablet', () => {
    expect(ruleBody(css, 'body.mode-menu')).toContain(
      '--board-t: min(calc((100cqh - 378px) / 350), calc((100cqw - 832px) / 336))',
    );
    expect(ruleBody(css, '.path-card')).toContain('width: clamp(152px, calc(190px + 100 * var(--board-t)), 406px)');
    expect(ruleBody(css, '.pedina-box')).toContain('height: clamp(96px, calc(120px + 116 * var(--board-t)), 330px)');
    const banner = ruleBody(css, '.menu-banner');
    expect(banner).toContain('--banner-width: clamp(304px, calc(380px + 200 * var(--board-t)), 812px)');
    expect(banner).toContain('--banner-height: clamp(40px, calc(50px + 38 * var(--board-t)), 123px)');
    expect(banner).toContain('--banner-font-size: clamp(22px, calc(27px + 19 * var(--board-t)), 64px)');
    expect(banner).toContain('--banner-notch: clamp(14px, calc(17px + 9 * var(--board-t)), 36px)');
    expect(banner).toContain('--banner-pin-size: clamp(11px, calc(14px + 8 * var(--board-t)), 31px)');
    expect(banner).toContain('--banner-pin-inset: clamp(18px, calc(22px + 12 * var(--board-t)), 48px)');
    expect(ruleBody(css, '.menu-banner .pin')).toBe('');
  });

  test('the home logo card repeats nothing the shared #header-logo rule already paints', () => {
    const homeLogo = ruleBody(css, 'body.mode-menu #header-logo');
    expect(homeLogo).not.toMatch(/(^|[\s;])(border|background|box-shadow)\s*:/);
    expect(homeLogo).toMatch(/transform:\s*rotate\(-4deg\)/);
    expect(homeLogo).toMatch(/--board-t/);
    expect(ruleBody(css, 'body.mode-menu .logo-pin')).not.toMatch(/(^|[\s;])(left|transform)\s*:/);
  });

  test('logo pin is never hidden and keeps its home sizing', () => {
    expect(css).not.toMatch(/\.logo-pin\s*\{[^}]*display:\s*none/);
    const homePin = ruleBody(css, 'body.mode-menu .logo-pin');
    expect(homePin).toMatch(/display:\s*block/);
    expect(homePin).toMatch(/top:\s*-9px/);
    expect(homePin).toMatch(/--pin-size:\s*clamp\(11px, calc\(14px \+ 8 \* var\(--board-t\)\), 31px\)/);
  });

  test('lab logo shows only on the home, in the bottom right corner', () => {
    expect(ruleBody(css, '.lab-link')).toMatch(/display:\s*none/);
    const link = ruleBody(css, 'body.mode-menu .lab-link');
    expect(link).toMatch(/display:\s*block/);
    expect(link).toMatch(/transform:\s*rotate\(4deg\)/);
    expect(link).toMatch(/position:\s*absolute/);
    expect(link).toMatch(/z-index:\s*1;/);
    expect(link).not.toMatch(/(^|[\s;])(top|left|background|box-shadow)\s*:/);
    const logo = ruleBody(css, 'body.mode-menu #header-logo');
    const valueOf = (rule, property) => new RegExp(`(?:^|[\\s;])${property}:\\s*([^;]+);`).exec(rule)[1];
    expect(valueOf(link, 'right')).toBe(valueOf(logo, 'left').replace('safe-area-inset-left', 'safe-area-inset-right'));
    expect(valueOf(link, 'bottom')).toBe(valueOf(logo, 'top').replace('safe-area-inset-top', 'safe-area-inset-bottom'));
    ['width', 'height'].forEach((property) => expect(valueOf(link, property)).toBe(valueOf(logo, property)));
  });

  test('lab logo stays visible next to the fullscreen exit button', () => {
    const hidingRules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, selector, body]) => selector.includes('.lab-link') && /display:\s*none/.test(body))
      .map(([, selector]) => selector.trim());
    expect(hidingRules).toEqual(['.lab-link']);
  });

  test('home-only layout rules stay on the home', () => {
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const scoped = rules.filter(([, , body]) =>
      /container-type\s*:|overflow\s*:\s*hidden|(?:^|[;\s])height\s*:\s*100dvh/.test(body));
    expect(scoped.length).toBeGreaterThan(0);
    scoped.forEach(([, selectorList]) => {
      selectorList.split(',').forEach((selector) => expect(selector.trim()).toMatch(/^body\.mode-menu\b/));
    });
  });

  test('home header lets taps through to the board', () => {
    const header = ruleBody(css, 'body.mode-menu .app-header');
    expect(header).toMatch(/position:\s*absolute/);
    expect(header).toMatch(/pointer-events:\s*none/);
    expect(header).toMatch(/top:\s*var\(--frame-edge\)/);
    expect(ruleBody(css, 'body.mode-menu #header-logo')).toMatch(/pointer-events:\s*auto/);
    expect(css).toMatch(/body\.mode-menu #btn-fullscreen-enter,\s*body\.mode-menu #btn-fullscreen-exit\s*\{/);
    expect(ruleBody(css, 'body.mode-menu #btn-fullscreen-exit')).toMatch(/pointer-events:\s*auto/);
  });

  test('board padding adds the safe areas', () => {
    const screen = ruleBody(css, 'body.mode-menu #screen-menu:not([hidden])');
    ['top', 'right', 'bottom', 'left'].forEach((side) => {
      expect(screen).toContain(`env(safe-area-inset-${side}`);
    });
  });

  test('pedine cast a tinted drop shadow instead of an ellipse', () => {
    expect(css).not.toMatch(/\.pedina::after/);
    expect(ruleBody(css, '#path-wizard img')).toContain('filter: drop-shadow(0 10px 8px rgba(40,30,80,.22))');
    expect(ruleBody(css, '#path-colora img')).toContain('filter: drop-shadow(0 10px 8px rgba(80,50,0,.22))');
    expect(ruleBody(css, '#path-free img')).toContain('filter: drop-shadow(0 10px 8px rgba(20,70,50,.22))');
  });

  test('the tapped card swings from its pin', () => {
    expect(ruleBody(css, '.pedina')).toContain('transform-origin: 50% 0');
    expect(ruleBody(css, '.pedina.is-swinging')).toContain('animation: card-swing-tap 0.45s ease-in-out');
    const keyframes = /@keyframes card-swing-tap\s*\{([\s\S]*?\n\})/.exec(css);
    expect(keyframes).not.toBeNull();
    const steps = [...keyframes[1].matchAll(/(\d+)%\s*\{\s*transform:\s*([^;]+);/g)].map((step) => [step[1], step[2]]);
    expect(steps).toEqual([
      ['0', 'rotate(var(--card-tilt))'],
      ['25', 'rotate(calc(var(--card-tilt) - 7deg))'],
      ['50', 'rotate(calc(var(--card-tilt) + 5deg))'],
      ['75', 'rotate(calc(var(--card-tilt) - 2deg))'],
      ['100', 'rotate(var(--card-tilt))'],
    ]);
    expect(css).not.toMatch(/pedina-swing-tap/);
    expect(css).not.toMatch(/\.pedina\.is-swinging[^{]*img/);
  });

  test('hover still lifts the pedina', () => {
    const hoverBlock = extractMediaBlock(css, '(hover: hover)');
    const hover = ruleBody(hoverBlock, '.pedina:hover img');
    expect(hover).toContain('transform: translateY(-8px)');
    expect(hover).toContain('animation: pedina-swing 0.45s ease-in-out');
    expect(css).toMatch(/@keyframes pedina-swing\s*\{/);
    expect(ruleBody(css, '.pedina img')).toMatch(/transform-origin:\s*50%\s*100%/);
  });

  test('keyboard focus outlines the paper', () => {
    ['.pedina:focus-visible', '.note:focus-visible', '.lab-link:focus-visible'].forEach((selector) => {
      const focus = ruleBody(css, selector);
      expect(focus).toContain('outline: 4px solid var(--board-ink)');
      expect(focus).toContain('outline-offset: 4px');
    });
  });

  describe('portrait phone column', () => {
    const block = extractMediaBlock(css, '(max-width: 760px) and (orientation: portrait)');

    test('portrait phone stacks the cards in a column', () => {
      expect(block).toBeTruthy();
      const paths = ruleBody(block, '.menu-paths');
      expect(paths).toMatch(/flex-direction:\s*column/);
      expect(paths).not.toMatch(/flex-wrap:\s*wrap/);
      expect(paths).toMatch(/align-items:\s*center/);
    });

    test('portrait sizes follow the screen height', () => {
      expect(ruleBody(block, '.path-card')).toContain('width: min(62cqw, 240px)');
      expect(ruleBody(block, '.pedina-box')).toContain('height: clamp(56px, calc(11cqh - 6px), 120px)');
      expect(ruleBody(block, '.pedina .path-name')).toContain('font-size: clamp(16px, 2.6cqh, 22px)');
      expect(ruleBody(block, '.menu-paths')).toContain('gap: 15px');
      const logo = ruleBody(block, 'body.mode-menu #header-logo');
      expect(logo).toContain('width: clamp(44px, 6cqh, 60px)');
      expect(logo).toContain('height: clamp(44px, 6cqh, 60px)');
      expect(block).toMatch(/body\.mode-menu \.lab-link,\s*body\.mode-menu #header-logo\s*\{/);
      expect(ruleBody(block, '.menu-title')).toContain('white-space: nowrap');
      expect(ruleBody(block, '.menu-title')).not.toMatch(/font-size/);
      expect(ruleBody(block, '.menu-banner')).toContain('--banner-font-size: clamp(18px, 5.6cqw, 27px)');
      expect(ruleBody(block, '.menu-banner')).toContain('--banner-width: fit-content');
      expect(ruleBody(block, '.menu-extras')).toContain('gap: clamp(6px, 1.4cqh, 14px)');
      expect(ruleBody(block, '.menu-extra-icon')).toContain('width: clamp(22px, 4.2cqh, 32px)');
    });

    test('notes leave the lab corner free in portrait', () => {
      const corner = 'calc(clamp(44px, 6cqh, 60px) + 8px)';
      const narrow = ruleBody(block, '.menu-extras');
      expect(narrow).toContain('justify-content: flex-start');
      expect(narrow).toContain(`padding-right: ${corner}`);
      const wide = /@container\s*\(min-width:\s*340px\)\s*\{\s*\.menu-extras\s*\{([^}]*)\}/.exec(block);
      expect(wide).not.toBeNull();
      expect(wide[1]).toContain('justify-content: center');
      expect(wide[1]).toContain(`padding-left: ${corner}`);
      expect(wide.index).toBeGreaterThan(block.indexOf('.menu-extras {'));
    });

    test('portrait cards drop the vertical offsets', () => {
      ['#path-wizard', '#path-colora', '#path-free'].forEach((id) => {
        expect(block).toMatch(new RegExp(`${id}[^{}]*\\{[^}]*margin-top:\\s*0;`));
      });
    });

    test('portrait banner sits below the logo until it fits beside it', () => {
      expect(ruleBody(block, '.menu-banner')).toMatch(/margin-top:\s*calc\(clamp\(44px, 6cqh, 60px\)/);
      expect(block).toMatch(/@container\s*\(min-width:\s*340px\)\s*\{\s*\.menu-banner\s*\{[^}]*margin-top:\s*0/);
    });
  });

  test('compact portrait block', () => {
    const query = '(max-width: 760px) and (max-height: 620px) and (orientation: portrait), '
      + '(max-width: 351px) and (orientation: portrait)';
    const block = extractMediaBlock(css, query);
    const card = ruleBody(block, '.path-card');
    expect(card).toContain('width: min(58cqw, 240px)');
    expect(card).toContain('padding: 12px 10px 8px');
    expect(ruleBody(block, '.pedina-box')).toContain('height: clamp(36px, calc((100cqh - 410px) / 3), 68px)');
    expect(css.indexOf(query)).toBeGreaterThan(css.indexOf('(max-width: 760px) and (orientation: portrait)'));
  });

  test('low landscape block', () => {
    const block = extractMediaBlock(css, '(orientation: landscape) and (max-height: 320px)');
    expect(ruleBody(block, '.menu-banner')).toContain('--banner-height: 34px');
    expect(ruleBody(block, '.path-card')).toContain('max-width: calc((100cqw - 190px) / 3)');
    expect(ruleBody(block, '.pedina-box')).toContain('height: clamp(40px, calc(100cqh - 174px), 96px)');
    expect(ruleBody(block, '.note')).toContain('padding-block: 4px');
    expect(block).not.toMatch(/min-height/);
  });

  test('pedina names are uppercase and bold', () => {
    const label = ruleBody(css, '.pedina .path-name');
    expect(label).toMatch(/text-transform:\s*uppercase/);
    expect(label).toMatch(/font-weight:\s*700/);
  });

  test('note text is bold', () => {
    expect(ruleBody(css, '.note')).toMatch(/font-weight:\s*700/);
  });

  test.each([
    ['#path-wizard img', 313],
    ['#path-colora img', 328],
    ['#path-free img', 285],
  ])('%s never renders above its natural height', (selector, naturalHeight) => {
    expect(ruleBody(css, selector)).toMatch(new RegExp(`max-height:\\s*min\\(100%,\\s*${naturalHeight}px\\)`));
  });

  test('portrait boards centre the cards between banner and notes', () => {
    const portrait = extractMediaBlock(css, '(orientation: portrait)');
    expect(portrait).toBeTruthy();
    const paths = ruleBody(portrait, '.menu-paths');
    expect(paths).toMatch(/flex:\s*1;/);
    expect(paths).toMatch(/align-items:\s*center/);
  });

  describe('mouse-driven screens', () => {
    const desktop = extractMediaBlock(css, 'screen and (hover: hover) and (pointer: fine)');

    test.each([
      ['#path-wizard img', 313],
      ['#path-colora img', 328],
      ['#path-free img', 285],
    ])('%s is capped at 70%% of its natural height', (selector, naturalHeight) => {
      const cap = Math.round(naturalHeight * 0.7);
      expect(ruleBody(desktop, selector)).toContain(`max-height: min(100%, ${cap}px)`);
    });

    test('pedina box and card stop growing with the capped pedine', () => {
      expect(ruleBody(desktop, '.pedina-box')).toContain('max-height: 230px');
      expect(ruleBody(desktop, '.path-card')).toContain('max-width: 340px');
    });

    test('cards are centred between banner and notes in any window shape', () => {
      const paths = ruleBody(desktop, '.menu-paths');
      expect(paths).toMatch(/flex:\s*1;/);
      expect(paths).toMatch(/align-items:\s*center/);
      expect(paths).toContain('margin-block: clamp(5.5px, calc(7px + 15 * var(--board-t)), 31px)');
    });
  });

  test('notes keep the touch target height', () => {
    expect(ruleBody(css, '.note')).toContain('min-height: var(--ui-touch-target)');
  });

  test('wide screens keep the pedine on one row', () => {
    expect(ruleBody(css, '.menu-paths')).not.toMatch(/flex-direction:\s*column/);
  });

  test('home fills the viewport with the notes at the bottom', () => {
    const body = ruleBody(css, 'body.mode-menu');
    expect(body).toMatch(/(?:^|[;\s])height:\s*100dvh/);
    expect(body).toMatch(/min-height:\s*0/);
    expect(body).toMatch(/overflow:\s*hidden/);
    expect(body).toMatch(/position:\s*relative/);
    expect(body).toMatch(/container-type:\s*size/);
    const screen = ruleBody(css, 'body.mode-menu #screen-menu:not([hidden])');
    expect(screen).toMatch(/flex:\s*1/);
    expect(screen).toMatch(/overflow:\s*hidden/);
    expect(ruleBody(css, '.menu-extras')).toMatch(/margin-top:\s*auto/);
  });

  test('no separate landscape phone block', () => {
    expect(css).not.toMatch(/max-height:\s*500px/);
  });

  test('reduced motion stops swing and transitions', () => {
    const reduced = extractMediaBlock(css, '(prefers-reduced-motion: reduce)');
    expect(ruleBody(reduced, '.pedina.is-swinging')).toContain('animation: none');
    expect(ruleBody(reduced, '.pedina img')).toContain('transition: none');
    expect(ruleBody(reduced, '.pedina')).toContain('transition: none');
    const hover = ruleBody(reduced, '.pedina:hover img');
    expect(hover).toContain('animation: none');
    expect(hover).toContain('transform: translateY(-6px)');
    expect(ruleBody(reduced, 'body.mode-menu .lab-link')).toContain('transition: none');
    expect(ruleBody(reduced, 'body.mode-menu .lab-link:active')).toMatch(/transform:\s*rotate\(4deg\);/);
  });

  test('hidden extras stay hidden despite the sticker display', () => {
    expect(ruleBody(css, '.menu-extra-btn[hidden]')).toMatch(/display:\s*none/);
  });

  test('uses only ui, board, frame and home layout tokens', () => {
    expect(css).not.toMatch(/var\(--(?!ui-|board-|frame-edge\)|card-tilt\)|banner-notch\))/);
  });

  test('framed home measures the board inside the frame', () => {
    const framed = extractMediaBlock(
      css,
      'screen and (min-width: 1200px) and (min-height: 501px) and (hover: hover) and (pointer: fine)',
    );
    expect(framed).toBeTruthy();
    const frame = ruleBody(framed, 'body.mode-menu #app-frame');
    expect(frame).toMatch(/container-type:\s*size/);
    expect(frame).toMatch(/position:\s*relative/);
    expect(framed.match(/\{/g)).toHaveLength(1);
  });
});

describe('home notes count', () => {
  function items(count) {
    return Array.from({ length: count }, (_, index) => ({ id: `item-${index}` }));
  }

  test('drafts note shows the bare count and says it', () => {
    const { window, document, editor } = loadApp(size);
    const note = document.getElementById('path-drafts');
    const count = document.getElementById('drafts-count');
    [[1, 'Bozze, 1 bozza salvata'], [3, 'Bozze, 3 bozze salvate']].forEach(([total, label]) => {
      window.getDrafts = () => items(total);
      editor._refreshDraftsMenuButton();
      expect(note.hidden).toBe(false);
      expect(count.textContent).toBe(String(total));
      expect(note.getAttribute('aria-label')).toBe(label);
    });
  });

  test('templates note shows the bare count and says it', () => {
    const { window, document, editor } = loadApp(size);
    const note = document.getElementById('path-my-tpls');
    const count = document.getElementById('my-tpls-count');
    [[1, 'I miei modelli, 1 modello salvato'], [2, 'I miei modelli, 2 modelli salvati']].forEach(([total, label]) => {
      window.getUserTemplates = () => items(total);
      editor._refreshMyTemplatesMenuButton();
      expect(note.hidden).toBe(false);
      expect(count.textContent).toBe(String(total));
      expect(note.getAttribute('aria-label')).toBe(label);
    });
  });

  test('empty lists hide the notes without a label', () => {
    const { window, document, editor } = loadApp(size);
    window.getDrafts = () => items(2);
    window.getUserTemplates = () => items(2);
    editor._refreshDraftsMenuButton();
    editor._refreshMyTemplatesMenuButton();
    window.getDrafts = () => [];
    window.getUserTemplates = () => [];
    editor._refreshDraftsMenuButton();
    editor._refreshMyTemplatesMenuButton();
    [['path-drafts', 'drafts-count'], ['path-my-tpls', 'my-tpls-count']].forEach(([noteId, countId]) => {
      const note = document.getElementById(noteId);
      expect(note.hidden).toBe(true);
      expect(note.hasAttribute('aria-label')).toBe(false);
      expect(document.getElementById(countId).textContent).toBe('');
    });
  });
});
