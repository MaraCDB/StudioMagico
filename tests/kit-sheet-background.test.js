const { loadApp } = require('./helpers/load-app');

function recordAssignedBackground(element) {
  const assignedValues = [];
  Object.defineProperty(element.style, 'background', {
    configurable: true,
    get: () => (assignedValues.length ? assignedValues[assignedValues.length - 1] : ''),
    set: (value) => {
      assignedValues.push(value);
    },
  });
  return assignedValues;
}

function openEditor(template, kitId = null) {
  const app = loadApp();
  const { window } = app;
  window.THEME_KITS_READY = [];
  window.scrollTo = () => {};
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = template(window);
  window.APP_STATE.kitId = kitId;
  const canvas = window.document.getElementById('card-canvas');
  recordAssignedBackground(canvas);
  window.editor.init();
  return canvas;
}

describe('sheet background when the editor opens', () => {
  test('a kit sheet shows the kit background under its text-zone svg', () => {
    const canvas = openEditor((window) => window.ThemeKits.buildKitTemplate('test', 'biglietto'), 'test');
    expect(canvas.querySelector('svg.template-svg')).not.toBeNull();
    expect(canvas.style.background).toContain('linear-gradient');
  });

  test('an old theme with a drawing keeps an empty css background', () => {
    const canvas = openEditor((window) => window.TEMPLATES.biglietto[0]);
    expect(canvas.querySelector('svg.template-svg')).not.toBeNull();
    expect(canvas.style.background).toBe('');
  });
});
