const { loadApp } = require('./helpers/load-app');

function openEditor(tipo) {
  const app = loadApp({ width: 390, height: 844 });
  const { window } = app;
  window.scrollTo = () => {};
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = window.TEMPLATES[tipo][0];
  window.editor.init();
  return app;
}

describe('color tool default tab', () => {
  test('opening the color tool selects the brush', () => {
    const { window, document } = openEditor('biglietto');
    document.querySelector('#toolbar .tool-btn[data-tool="color"]').click();
    expect(window.tools.color.activeTab).toBe('brush');
    const activeTab = document.querySelector('#panel-color .color-tab.active');
    expect(activeTab.dataset.tab).toBe('brush');
    expect(document.querySelector('#panel-color .color-tab-content[data-tab="brush"]').hidden).toBe(false);
    expect(document.querySelector('#panel-color .color-tab-content[data-tab="bucket"]').hidden).toBe(true);
  });

  test('the brush tab comes before the bucket tab', () => {
    const { document } = openEditor('biglietto');
    const tabs = [...document.querySelectorAll('#panel-color .color-tab')].map((tab) => tab.dataset.tab);
    expect(tabs).toEqual(['brush', 'bucket']);
  });
});
