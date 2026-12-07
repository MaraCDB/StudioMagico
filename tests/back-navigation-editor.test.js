const { loadApp } = require('./helpers/load-app');

const mobileViewport = { width: 390, height: 844 };
const exitMessage = 'Vuoi uscire? Il lavoro non salvato andrà perso';

function openEditor({ freeMode = false, tipo = 'biglietto' } = {}) {
  const app = loadApp(mobileViewport);
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = window.TEMPLATES[tipo === 'colora' ? 'biglietto' : tipo][0];
  window.APP_STATE.freeMode = freeMode;
  window.editor.init();
  return app;
}

function pressBack(window) {
  window.dispatchEvent(new window.PopStateEvent('popstate', { state: null }));
}

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function dialogButton(document, label) {
  return [...document.querySelectorAll('#confirm-dialog .confirm-btn')]
    .find((button) => button.textContent === label);
}

function recordChange(window) {
  window.editor.saveSnapshot();
  window.APP_STATE.stickers.push({ id: 'sticker-1', emoji: '⭐', x: 10, y: 10, size: 40 });
}

function activeStepId(document) {
  return document.querySelector('.wizard-step.active').id;
}

describe('back navigation in the editor', () => {
  afterEach(() => jest.restoreAllMocks());

  test('back in the editor opens the exit dialog', () => {
    const { window, document } = openEditor();
    recordChange(window);
    pressBack(window);
    expect(document.querySelector('#confirm-dialog .confirm-message').textContent).toBe(exitMessage);
    const labels = [...document.querySelectorAll('#confirm-dialog .confirm-btn')].map((button) => button.textContent);
    expect(labels).toEqual(['Resta', 'Salva bozza ed esci', 'Esci senza salvare']);
    expect(document.getElementById('editor').hidden).toBe(false);
  });

  test('back with no changes leaves the editor at once', () => {
    const { window, document } = openEditor();
    pressBack(window);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.getElementById('editor').hidden).toBe(true);
    expect(activeStepId(document)).toBe('step3');
  });

  test('back with no changes in free mode shows the free screen', () => {
    const { window, document } = openEditor({ freeMode: true });
    pressBack(window);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.getElementById('editor').hidden).toBe(true);
    expect(document.getElementById('screen-free').hidden).toBe(false);
  });

  test('back after a change shows the exit dialog', () => {
    const { window, document } = openEditor();
    recordChange(window);
    pressBack(window);
    const labels = [...document.querySelectorAll('#confirm-dialog .confirm-btn')].map((button) => button.textContent);
    expect(labels).toEqual(['Resta', 'Salva bozza ed esci', 'Esci senza salvare']);
  });

  test('back after undoing every change leaves at once', () => {
    const { window, document } = openEditor();
    recordChange(window);
    window.editor.undo();
    pressBack(window);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.getElementById('editor').hidden).toBe(true);
  });

  test('reopening the editor resets undo and redo', () => {
    const { window, document } = openEditor();
    recordChange(window);
    window.editor.undo();
    expect(window.APP_STATE.redoStack.length).toBeGreaterThan(0);
    window.editor.exitEditor();
    window.editor.init();
    expect(window.APP_STATE.undoStack).toHaveLength(0);
    expect(window.APP_STATE.redoStack).toHaveLength(0);
    pressBack(window);
    expect(document.getElementById('confirm-dialog')).toBeNull();
  });

  test('Resta keeps the editor and its content', () => {
    const { window, document } = openEditor();
    recordChange(window);
    pressBack(window);
    click(window, dialogButton(document, 'Resta'));
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
    expect(window.APP_STATE.stickers).toHaveLength(1);
  });

  test('second back closes the dialog and stays', () => {
    const { window, document } = openEditor();
    recordChange(window);
    const back = jest.spyOn(window.history, 'back').mockImplementation(() => {});
    pressBack(window);
    pressBack(window);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
    expect(back).not.toHaveBeenCalled();
  });

  describe.each([
    ['wizard', {}, 'mode-wizard'],
    ['free', { freeMode: true }, 'mode-free'],
    ['colora', { tipo: 'colora' }, 'mode-colora'],
  ])('Esci senza salvare from the %s editor', (_label, options, expectedMode) => {
    test('returns to the entry screen', () => {
      const { window, document } = openEditor(options);
      recordChange(window);
      pressBack(window);
      click(window, dialogButton(document, 'Esci senza salvare'));
      expect(document.body.classList.contains(expectedMode)).toBe(true);
      expect(document.getElementById('editor').hidden).toBe(true);
      if (expectedMode === 'mode-wizard') expect(activeStepId(document)).toBe('step3');
    });
  });

  test('Salva bozza ed esci exits only after a successful save', () => {
    const { window, document } = openEditor();
    recordChange(window);
    window.saveDraft = jest.fn(() => true);
    pressBack(window);
    click(window, dialogButton(document, 'Salva bozza ed esci'));
    const modal = document.getElementById('modal-save-draft');
    expect(modal.hidden).toBe(false);
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
    document.getElementById('draft-name').value = 'La mia bozza';
    click(window, document.getElementById('draft-save'));
    expect(window.saveDraft).toHaveBeenCalledTimes(1);
    expect(modal.hidden).toBe(true);
    expect(document.body.classList.contains('mode-wizard')).toBe(true);
    expect(activeStepId(document)).toBe('step3');
  });

  test('a failed save keeps the editor and the pending exit', () => {
    const { window, document } = openEditor();
    recordChange(window);
    window.saveDraft = jest.fn(() => false);
    pressBack(window);
    click(window, dialogButton(document, 'Salva bozza ed esci'));
    document.getElementById('draft-name').value = 'La mia bozza';
    click(window, document.getElementById('draft-save'));
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
    window.saveDraft = jest.fn(() => true);
    click(window, document.getElementById('draft-save'));
    expect(document.body.classList.contains('mode-wizard')).toBe(true);
  });

  test('cancelling the save modal stays and does not exit later', () => {
    const { window, document } = openEditor();
    recordChange(window);
    window.saveDraft = jest.fn(() => true);
    pressBack(window);
    click(window, dialogButton(document, 'Salva bozza ed esci'));
    click(window, document.getElementById('draft-cancel'));
    expect(document.getElementById('modal-save-draft').hidden).toBe(true);
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
    window.editor._showSaveDraftModal();
    document.getElementById('draft-name').value = 'Altra bozza';
    click(window, document.getElementById('draft-save'));
    expect(window.saveDraft).toHaveBeenCalledTimes(1);
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
  });

  test('back with the save modal open closes it', () => {
    const { window, document } = openEditor();
    window.editor._showSaveDraftModal();
    pressBack(window);
    expect(document.getElementById('modal-save-draft').hidden).toBe(true);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
  });

  test('back with the save template modal open closes it', () => {
    const { window, document } = openEditor();
    window.editor._showSaveTemplateModal();
    expect(document.getElementById('modal-save-template').hidden).toBe(false);
    pressBack(window);
    expect(document.getElementById('modal-save-template').hidden).toBe(true);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
  });

  test('back with a tool sheet open closes it', () => {
    const { window, document } = openEditor();
    click(window, document.querySelector('#toolbar .tool-btn[data-tool="sticker"]'));
    expect(document.getElementById('panel-sticker').hidden).toBe(false);
    pressBack(window);
    expect(document.getElementById('panel-sticker').hidden).toBe(true);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
  });

  test('back with the tape popup open closes it', () => {
    const { window, document } = openEditor();
    const tape = { id: 'tape-1', tipo: 0, x1: 10, y1: 10, x2: 60, y2: 10 };
    window.APP_STATE.tapes.push(tape);
    window.editor.renderTape(tape);
    window.tools.tape._selectTape(tape.id, 0, 0);
    expect(document.getElementById('tape-popup')).not.toBeNull();
    pressBack(window);
    expect(document.getElementById('tape-popup')).toBeNull();
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
  });

  test('clicking the overlay of the exit dialog closes it and stays', () => {
    const { window, document } = openEditor();
    recordChange(window);
    pressBack(window);
    click(window, document.getElementById('confirm-overlay'));
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.body.classList.contains('mode-editor-wizard')).toBe(true);
  });

  test('beforeunload prompts only in the editor', () => {
    const { window } = openEditor();
    const fire = () => {
      const event = new window.Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(fire()).toBe(true);
    window.editor._showMenu();
    expect(fire()).toBe(false);
    window.editor._showWizard();
    window.wizard.goToStep(2);
    expect(fire()).toBe(false);
  });
});
