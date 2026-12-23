const fs = require('fs');
const path = require('path');
const { loadApp } = require('./helpers/load-app');

const firstColor = '#3300dd';
const secondColor = '#33e0d0';
const direction = '135deg';

function gradientOf(first, second) {
  return `linear-gradient(${direction}, ${first} 0%, ${second} 100%)`;
}

function setColor(window, input, color) {
  input.value = color;
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  input.dispatchEvent(new window.Event('change', { bubbles: true }));
}

function openEditorBackground() {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  window.editor.init();
  const panel = window.tools.background.panelEl;
  app.panel = panel;
  app.swapButton = panel.querySelector('.bg-gradient-swap');
  app.firstInput = panel.querySelector('.bg-grad-1');
  app.secondInput = panel.querySelector('.bg-grad-2');
  return app;
}

function sheetBackground(window) {
  return window.APP_STATE.template.background.toLowerCase();
}

describe('Sfumatura swap button', () => {
  test('the tab is called Sfumatura in the editor and in Crea libero', () => {
    const { window, document } = openEditorBackground();
    const editorTab = window.tools.background.panelEl.querySelector('.bg-mode-tab[data-bg-mode="gradient"]');
    const freeTab = document.querySelector('#screen-free .bg-mode-tab[data-bg-mode="gradient"]');
    expect(editorTab.textContent.trim()).toBe('Sfumatura');
    expect(freeTab.textContent.trim()).toBe('Sfumatura');
    const root = path.resolve(__dirname, '..');
    ['index.html', 'js/tools.js'].forEach((file) => {
      expect(fs.readFileSync(path.join(root, file), 'utf8')).not.toContain('>Gradiente<');
    });
  });

  test('the swap button sits between the two colours with an accessible name', () => {
    const { window, swapButton, panel } = openEditorBackground();
    const row = panel.querySelector('.bg-gradient-row');
    const children = [...row.children];
    expect(children[1]).toBe(swapButton);
    expect(children[0].classList.contains('bg-gradient-color')).toBe(true);
    expect(children[2].classList.contains('bg-gradient-color')).toBe(true);
    expect(swapButton.getAttribute('type')).toBe('button');
    expect(swapButton.getAttribute('aria-label')).toBe('Inverti i colori');
    expect(swapButton.getAttribute('title')).toBe('Inverti i colori');
    expect(swapButton.querySelector('svg.ui-icon-arrows-counter-clockwise')).not.toBeNull();
    const freeButton = window.document.querySelector('#screen-free .bg-gradient-swap');
    expect(freeButton.getAttribute('aria-label')).toBe('Inverti i colori');
    expect(freeButton.getAttribute('title')).toBe('Inverti i colori');
    expect(freeButton.getAttribute('type')).toBe('button');
    expect(freeButton.querySelector('svg.ui-icon-arrows-counter-clockwise')).not.toBeNull();
  });

  test('swap exchanges the colours in the editor', () => {
    const { window, swapButton, firstInput, secondInput } = openEditorBackground();
    setColor(window, firstInput, firstColor);
    setColor(window, secondInput, secondColor);
    expect(sheetBackground(window)).toBe(gradientOf(firstColor, secondColor));
    swapButton.click();
    expect(firstInput.value).toBe(secondColor);
    expect(secondInput.value).toBe(firstColor);
    expect(sheetBackground(window)).toBe(gradientOf(secondColor, firstColor));
  });

  test('swap keeps the chosen direction', () => {
    const { window, swapButton, firstInput, secondInput, panel } = openEditorBackground();
    setColor(window, firstInput, firstColor);
    setColor(window, secondInput, secondColor);
    panel.querySelector('.bg-dir-btn[data-dir="90deg"]').click();
    swapButton.click();
    expect(sheetBackground(window)).toBe(`linear-gradient(90deg, ${secondColor} 0%, ${firstColor} 100%)`);
    expect(panel.querySelector('.bg-dir-btn.active').dataset.dir).toBe('90deg');
  });

  test('swap switches to the gradient mode', () => {
    const { window, swapButton, panel } = openEditorBackground();
    panel.querySelector('.bg-mode-tab[data-bg-mode="solid"]').click();
    swapButton.click();
    expect(sheetBackground(window)).toContain('linear-gradient(');
  });

  test('one undo restores the colours', () => {
    const { window, swapButton, firstInput, secondInput } = openEditorBackground();
    setColor(window, firstInput, firstColor);
    setColor(window, secondInput, secondColor);
    const before = sheetBackground(window);
    const stepsBefore = window.APP_STATE.undoStack.length;
    swapButton.click();
    expect(window.APP_STATE.undoStack).toHaveLength(stepsBefore + 1);
    window.editor.undo();
    expect(sheetBackground(window)).toBe(before);
    window.tools.background._setOpen(true);
    expect(firstInput.value).toBe(firstColor);
    expect(secondInput.value).toBe(secondColor);
  });

  test('two swaps give the starting background', () => {
    const { window, swapButton, firstInput, secondInput } = openEditorBackground();
    setColor(window, firstInput, firstColor);
    setColor(window, secondInput, secondColor);
    const before = sheetBackground(window);
    swapButton.click();
    swapButton.click();
    expect(sheetBackground(window)).toBe(before);
    expect(firstInput.value).toBe(firstColor);
    expect(secondInput.value).toBe(secondColor);
  });

  test('swap works in Crea libero', () => {
    const { window, document } = loadApp({ width: 390, height: 844 });
    const screen = document.getElementById('screen-free');
    const firstInput = screen.querySelector('#bg-grad-1');
    const secondInput = screen.querySelector('#bg-grad-2');
    const preview = screen.querySelector('#bg-grad-preview');
    const previewBackgrounds = [];
    Object.defineProperty(preview.style, 'background', {
      set: (value) => {
        previewBackgrounds.push(value);
      },
    });
    window.editor.initFree = jest.fn();
    screen.querySelector('.bg-mode-tab[data-bg-mode="gradient"]').click();
    screen.querySelector('.type-card[data-free-tipo="biglietto"]').click();
    [[firstInput, firstColor], [secondInput, secondColor]].forEach(([input, color]) => {
      input.value = color;
      input.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    screen.querySelector('.bg-gradient-swap').click();
    expect(firstInput.value).toBe(secondColor);
    expect(secondInput.value).toBe(firstColor);
    const swapped = gradientOf(secondColor, firstColor);
    expect(previewBackgrounds[previewBackgrounds.length - 1].toLowerCase()).toBe(swapped);
    screen.querySelector('#btn-free-start').click();
    expect(window.editor.initFree).toHaveBeenCalledTimes(1);
    expect(window.editor.initFree.mock.calls[0][1].toLowerCase()).toBe(swapped);
  });
});
