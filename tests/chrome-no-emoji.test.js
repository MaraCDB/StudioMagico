const { loadApp } = require('./helpers/load-app');
const { findEmoji } = require('./helpers/emoji');
const { readCss } = require('./helpers/read-css');

const categoryIcons = {
  Compleanno: 'cake',
  Natale: 'tree-evergreen',
  Animali: 'paw-print',
  Spazio: 'rocket',
  Unicorno: 'horse',
  Altro: 'sparkle',
};

const typeIcons = {
  biglietto: 'envelope-simple',
  striscione: 'flag-banner',
  certificato: 'certificate',
  segnalibro: 'bookmark-simple',
};

function radioLabel(document, groupName, value) {
  const input = document.querySelector(`#modal-save-template input[name="${groupName}"][value="${value}"]`);
  return input.closest('label');
}

describe.each([
  ['desktop', { width: 1280, height: 800 }],
  ['phone', { width: 390, height: 844 }],
])('shared chrome without emoji (%s)', (_name, size) => {
  test('header has the logo image and no emoji', () => {
    const { document } = loadApp(size);
    expect(document.querySelector('#header-logo img[src$="assets/ui/logo.png"]')).not.toBeNull();
    expect(findEmoji(document.querySelector('.app-header').textContent)).toEqual([]);
  });

  test('step bar steps are stickers', () => {
    const { window, document } = loadApp(size);
    window.wizard.goToStep(2);
    const steps = [...document.querySelectorAll('.step-bar .step')];
    expect(steps).toHaveLength(3);
    steps.forEach((step) => expect(step.classList.contains('ui-sticker')).toBe(true));
    expect(steps.filter((step) => step.classList.contains('active'))).toHaveLength(1);
  });

  test('toast shows an icon, not an emoji', () => {
    const { editor, document } = loadApp(size);
    editor._showToast('Salvato', 100, 'check-circle');
    const toast = document.querySelector('.toast');
    expect(toast.querySelector('svg.ui-icon-check-circle')).not.toBeNull();
    expect(findEmoji(toast.textContent)).toEqual([]);
    expect(toast.textContent).toContain('Salvato');
  });

  test('toast without an icon renders only the text', () => {
    const { editor, document } = loadApp(size);
    editor._showToast('Solo testo');
    const toast = document.querySelector('.toast');
    expect(toast.querySelector('svg')).toBeNull();
    expect(toast.textContent).toBe('Solo testo');
  });

  test('save-template radios show icons', () => {
    const { document } = loadApp(size);
    Object.entries(categoryIcons).forEach(([value, icon]) => {
      const label = radioLabel(document, 'tpl-categoria', value);
      expect(label.querySelector(`svg.ui-icon-${icon}`)).not.toBeNull();
      expect(findEmoji(label.textContent)).toEqual([]);
    });
    Object.entries(typeIcons).forEach(([value, icon]) => {
      const label = radioLabel(document, 'tpl-tipo', value);
      expect(label.querySelector(`svg.ui-icon-${icon}`)).not.toBeNull();
      expect(findEmoji(label.textContent)).toEqual([]);
    });
  });

  test('save modals have no emoji', () => {
    const { document } = loadApp(size);
    ['modal-save-template', 'modal-save-draft'].forEach((id) => {
      expect(findEmoji(document.getElementById(id).textContent)).toEqual([]);
    });
  });
});

describe('step bar visibility rule', () => {
  test('step bar hidden outside the wizard', () => {
    expect(readCss('base')).toMatch(/body\.mode-menu \.step-bar[^{]*\{[^}]*display:\s*none/);
    expect(readCss('style')).not.toMatch(/body\.mode-menu \.step-bar/);
  });
});
