const { loadApp } = require('./helpers/load-app');

test('app boots without errors', () => {
  const errors = [];
  const { window } = loadApp({ onError: (error) => errors.push(error) });
  expect(typeof window.editor.init).toBe('function');
  expect(typeof window.tools.closeAllExcept).toBe('function');
  expect(window.document.getElementById('card-canvas')).not.toBeNull();
  expect(errors).toEqual([]);
});
