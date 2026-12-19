const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

const css = readCss('canvas');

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

describe('sticker stacking', () => {
  test('a new sticker lands on top with its layer number painted inline', () => {
    const { window, document } = openEditor();
    const expectedZ = window.LayerOrder.nextZ(window.APP_STATE);
    window.editor.addSticker('A');
    expect(window.APP_STATE.stickers[0].z).toBe(expectedZ);
    expect(stickerElements(document)[0].style.zIndex).toBe(String(expectedZ));
  });

  test('a second sticker stacks above the first', () => {
    const { window } = openEditor();
    window.editor.addSticker('A');
    window.editor.addSticker('B');
    const [first, second] = window.APP_STATE.stickers;
    expect(second.z).toBe(first.z + 1);
  });

  test('a re-render paints every sticker at its saved layer number', () => {
    const { window, document } = openEditor();
    window.APP_STATE.stickers = [{ id: 'old', emoji: 'B', x: 10, y: 10, z: 7 }];
    window.editor.renderStickers();
    expect(stickerElements(document)[0].style.zIndex).toBe('7');
  });

  test('z survives undo, redo and a draft copy', () => {
    const { window } = openEditor();
    window.editor.addSticker('A');
    const firstZ = window.APP_STATE.stickers[0].z;
    window.editor.addSticker('B');
    window.editor.undo();
    expect(window.APP_STATE.stickers.map((sticker) => sticker.z)).toEqual([firstZ]);
    window.editor.redo();
    expect(window.APP_STATE.stickers.map((sticker) => sticker.z)).toEqual([firstZ, firstZ + 1]);
    const draftCopy = JSON.parse(JSON.stringify(window.APP_STATE.stickers));
    expect(draftCopy.map((sticker) => sticker.z)).toEqual([firstZ, firstZ + 1]);
  });

  describe('stylesheet', () => {
    test('no static z-index rule paints a sticker, so its inline layer number wins', () => {
      const staticZIndexRules = css
        .split('}')
        .filter((chunk) => chunk.includes('.sticker-el') && /z-index/.test(chunk))
        .filter((chunk) => !chunk.includes('.sticker-el.dragging'));
      expect(staticZIndexRules).toEqual([]);
    });

    test('the dragging sticker sits above every layer number', () => {
      const draggingRule = ruleBodies('.sticker-el.dragging').find((body) => /z-index/.test(body));
      expect(draggingRule).toMatch(/z-index:\s*100000\s*!important/);
    });

    test('the text being edited sits above every layer number', () => {
      const editingRule = ruleBodies('.text-el.editing').find((body) => /z-index/.test(body));
      expect(editingRule).toMatch(/z-index:\s*100000\s*!important/);
    });
  });
});
