const { loadApp } = require('./helpers/load-app');
const { findEmoji } = require('./helpers/emoji');
const { readCss } = require('./helpers/read-css');

function phoneBlock(css) {
  const start = css.indexOf('@media screen and (max-width: 760px), screen and (orientation: landscape) and (max-height: 500px) {');
  const end = css.indexOf('@media screen and (orientation: landscape) and (max-height: 500px) {', start);
  return css.slice(start, end);
}

describe('empty models copy', () => {
  test('points parents to Finito! then Modello, not the toolbar', () => {
    const { document } = loadApp({ width: 390, height: 844 });
    const copy = document.getElementById('my-tpls-empty');
    expect(copy.textContent).not.toContain('toolbar');
    expect(copy.querySelector('b').textContent).toBe('Finito!');
    expect([...copy.querySelectorAll('b')].map((node) => node.textContent)).toEqual(['Finito!', 'Modello']);
  });
});

describe('zoom controls', () => {
  const actions = { out: 'minus', in: 'plus', fit: 'corners-out' };

  test.each(Object.entries(actions))('%s button is an icon-only sticker with %s icon', (action, icon) => {
    const { document } = loadApp({ width: 390, height: 844 });
    const button = document.querySelector(`.zoom-controls [data-zoom-action="${action}"]`);
    expect(button.classList.contains('zoom-button')).toBe(true);
    expect(button.classList.contains('ui-sticker')).toBe(true);
    expect(button.classList.contains('ui-sticker-icon-only')).toBe(true);
    expect(button.getAttribute('aria-label')).toBeTruthy();
    expect(button.getAttribute('title')).toBe(button.getAttribute('aria-label'));
    expect(button.querySelector(`svg.ui-icon-${icon}`)).not.toBeNull();
    expect(button.textContent.trim()).toBe('');
    expect(findEmoji(button.textContent)).toEqual([]);
  });

  test('canvas.css no longer paints the buttons as white squares', () => {
    const canvasCss = readCss('canvas');
    const start = canvasCss.indexOf('.zoom-button {');
    const body = canvasCss.slice(start, canvasCss.indexOf('}', start));
    expect(body).not.toMatch(/background|font-size|border-radius/);
  });

  test('print still hides the zoom controls', () => {
    expect(readCss('print')).toMatch(/\.zoom-controls\s*\{\s*display:\s*none\s*!important/);
  });
});

describe('phone top bar', () => {
  test('chip, bar gap and Finito! padding are tightened inside the phone block', () => {
    const block = phoneBlock(readCss('editor'));
    expect(block).toMatch(/\.editor-bar\s*\{\s*gap:\s*4px/);
    expect(block).toMatch(/\.editor-mode-chip\s*\{[^}]*padding:\s*4px 10px[^}]*font-size:\s*0\.8rem/);
    expect(block).toMatch(/#btn-more\s*\{\s*padding-inline:\s*12px/);
  });

  test('Finito! drops its check icon on narrow phones so the format name fits', () => {
    expect(readCss('editor')).toMatch(/@media screen and \(max-width: 430px\)\s*\{\s*#btn-more \.ui-icon\s*\{\s*display:\s*none/);
  });

  test('every bar button keeps the 44px touch target', () => {
    const base = readCss('base');
    expect(base).toMatch(/\.ui-sticker-icon-only\s*\{[^}]*width:\s*var\(--ui-touch-target\)[^}]*height:\s*var\(--ui-touch-target\)/);
    expect(base).toMatch(/--ui-touch-target:\s*44px/);
  });
});

describe('modal height', () => {
  test('dvh line follows the vh fallback', () => {
    const base = readCss('base');
    const start = base.lastIndexOf('\n.modal {');
    const body = base.slice(start, base.indexOf('}', start));
    const vhIndex = body.indexOf('max-height: calc(100vh - 48px);');
    const dvhIndex = body.indexOf('max-height: calc(100dvh - 48px);');
    expect(vhIndex).toBeGreaterThan(-1);
    expect(dvhIndex).toBeGreaterThan(vhIndex);
  });
});

describe('stale emoji comments', () => {
  test('js comments no longer mention emoji tool buttons', () => {
    const fs = require('fs');
    const path = require('path');
    ['editor', 'tools'].forEach((name) => {
      const source = fs.readFileSync(path.join(__dirname, '..', 'js', `${name}.js`), 'utf8');
      const commentLines = source.split('\n').filter((line) => /^\s*(\/\*|\*|\/\/)/.test(line));
      expect(findEmoji(commentLines.join('\n'))).toEqual([]);
    });
  });
});
