const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');

const css = fs
  .readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

function openEditor() {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  return app;
}

function stickerElements(document) {
  return [...document.querySelectorAll('#card-canvas .sticker-el')];
}

function ruleBodies(selector) {
  return css
    .split('}')
    .map((chunk) => chunk.split('{'))
    .filter((parts) => parts.length >= 2)
    .filter((parts) => parts[parts.length - 2].split(',').some((part) => part.trim() === selector))
    .map((parts) => parts[parts.length - 1]);
}

describe('sticker stacking above template texts', () => {
  test('the first new sticker gets z above the text level', () => {
    const { window, document } = openEditor();
    window.editor.addSticker('A');
    expect(window.APP_STATE.stickers[0].z).toBe(41);
    expect(stickerElements(document)[0].style.getPropertyValue('--sticker-z')).toBe('41');
  });

  test('a second sticker stacks above the first', () => {
    const { window } = openEditor();
    window.editor.addSticker('A');
    window.editor.addSticker('B');
    expect(window.APP_STATE.stickers[1].z).toBe(42);
  });

  test('a sticker without z gets no custom property', () => {
    const { window, document } = openEditor();
    window.APP_STATE.stickers = [{ id: 'old', emoji: 'B', x: 10, y: 10 }];
    window.editor.renderStickers();
    expect(stickerElements(document)[0].style.getPropertyValue('--sticker-z')).toBe('');
  });

  test('z survives undo, redo and a draft copy', () => {
    const { window } = openEditor();
    window.editor.addSticker('A');
    window.editor.addSticker('B');
    window.editor.undo();
    expect(window.APP_STATE.stickers.map((sticker) => sticker.z)).toEqual([41]);
    window.editor.redo();
    expect(window.APP_STATE.stickers.map((sticker) => sticker.z)).toEqual([41, 42]);
    const draftCopy = JSON.parse(JSON.stringify(window.APP_STATE.stickers));
    expect(draftCopy.map((sticker) => sticker.z)).toEqual([41, 42]);
  });

  describe('stylesheet', () => {
    test('every rule that sets the sticker z-index uses the custom property', () => {
      const baseRule = ruleBodies('.sticker-el').find((body) => /z-index/.test(body));
      expect(baseRule).toContain('z-index: var(--sticker-z, 30)');
      const staticZIndexRules = css
        .split('}')
        .filter((chunk) => chunk.includes('.sticker-el') && /z-index:\s*\d+/.test(chunk))
        .filter((chunk) => !chunk.includes('.sticker-el.dragging') && !chunk.includes('.sticker-el .remove-btn'));
      expect(staticZIndexRules).toEqual([]);
    });

    test('the dragging sticker keeps z-index 100', () => {
      const draggingRule = ruleBodies('.sticker-el.dragging').find((body) => /z-index/.test(body));
      expect(draggingRule).toMatch(/z-index:\s*100/);
    });

    test('the text being edited sits above stickers', () => {
      const editingRule = ruleBodies('.text-el.editing').find((body) => /z-index/.test(body));
      expect(editingRule).toMatch(/z-index:\s*100/);
    });
  });
});
