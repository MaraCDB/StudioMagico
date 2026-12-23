const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

function openApp() {
  const app = loadApp({ width: 1280, height: 800 });
  app.window.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve({ files: [] }) }));
  return app;
}

function expectBannerTitle(title, text) {
  expect(title).not.toBeNull();
  expect(title.localName).toBe('h2');
  expect(title.classList.contains('banner-title')).toBe(true);
  expect(title.textContent.trim().replace(/\s+/g, ' ')).toBe(text);
  const banner = title.parentElement;
  expect(banner.classList.contains('banner')).toBe(true);
  expect(banner.classList.contains('page-banner')).toBe(true);
  expect([...banner.children].map((child) => child.tagName + '.' + [...child.classList].join('.'))).toEqual([
    'SPAN.pin.pin-yellow',
    'SPAN.pin.pin-yellow',
    title.tagName + '.' + [...title.classList].join('.'),
  ]);
}

describe('page banners', () => {
  test.each([
    [1, '#step1 .step-title', 'Cosa vuoi creare oggi?'],
    [2, '#step2 .step-title', 'Scegli un tema'],
    [3, '#step3 .step-title', 'Scrivi i tuoi testi'],
  ])('wizard step %i title is a banner', (step, selector, text) => {
    const { window, document } = openApp();
    window.APP_STATE.tipo = 'biglietto';
    window.APP_STATE.template = window.TEMPLATES.biglietto[0];
    window.wizard.goToStep(step);
    expectBannerTitle(document.querySelector(selector), text);
  });

  test('colora picker title is a banner', async () => {
    const { window, document } = openApp();
    await window.wizard.renderScreenColora();
    expectBannerTitle(document.querySelector('#screen-colora .step-title'), 'Scegli un disegno da colorare');
  });

  test.each([
    ['#screen-free .step-title', 'Crea libero'],
    ['#screen-my-templates .my-tpls-title', 'I miei modelli'],
    ['#screen-drafts .my-tpls-title', 'Le mie bozze'],
  ])('static %s is a banner', (selector, text) => {
    const { document } = openApp();
    expectBannerTitle(document.querySelector(selector), text);
  });

  test('the saved-pages header keeps its banner between the back button and the spacer', () => {
    const { document } = openApp();
    const header = document.querySelector('#screen-my-templates .my-tpls-header');
    expect([...header.children].map((child) => child.className.split(' ')[0])).toEqual([
      'btn',
      'banner',
      'my-tpls-header-spacer',
    ]);
  });

  test('no wizard, gallery or board rule other than the banner styles the page titles', () => {
    ['wizard', 'gallery'].forEach((name) => {
      const css = readCss(name);
      expect(css).not.toMatch(/\.(?:step-title|my-tpls-title)\s*\{[^}]*(?:font-|color|line-height|letter-spacing|margin)/);
    });
  });
});
