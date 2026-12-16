const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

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

  test('exitEditor from the wizard editor returns to step 3', () => {
    const { window, document } = openEditor();
    window.editor.exitEditor();
    expect(document.body.classList.contains('mode-wizard')).toBe(true);
    expect(activeStepId(document)).toBe('step3');
  });

  test('exitEditor from an unknown editor mode shows the menu', () => {
    const { window, document } = openEditor();
    document.body.classList.remove('mode-editor-wizard');
    window.editor.exitEditor();
    expect(document.body.classList.contains('mode-menu')).toBe(true);
    expect(document.getElementById('wizard').hidden).toBe(true);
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

  describe('every kind of sheet change makes back ask before leaving', () => {
    const canvasRect = { left: 0, top: 0, right: 700, bottom: 466, width: 700, height: 466 };

    function openEditorWithCanvas() {
      const app = openEditor();
      app.window.document.getElementById('card-canvas').getBoundingClientRect = () => canvasRect;
      return app;
    }

    function drag(window, element) {
      firePointer(element, 'pointerdown', { clientX: 100, clientY: 100 });
      firePointer(window, 'pointermove', { clientX: 140, clientY: 120 });
      firePointer(window, 'pointerup', { clientX: 140, clientY: 120 });
    }

    function expectExitDialog(window, document) {
      pressBack(window);
      expect(document.getElementById('confirm-dialog')).not.toBeNull();
      expect(document.getElementById('editor').hidden).toBe(false);
    }

    test('dragging a sticker', () => {
      const { window, document } = openEditorWithCanvas();
      window.editor.addSticker('A');
      window.APP_STATE.undoStack = [];
      drag(window, document.querySelector('.sticker-el'));
      expect(window.APP_STATE.undoStack).toHaveLength(1);
      expectExitDialog(window, document);
    });

    test('a sticker tap without movement records nothing', () => {
      const { window, document } = openEditorWithCanvas();
      window.editor.addSticker('A');
      window.APP_STATE.undoStack = [];
      const sticker = document.querySelector('.sticker-el');
      firePointer(sticker, 'pointerdown', { clientX: 100, clientY: 100 });
      firePointer(window, 'pointerup', { clientX: 100, clientY: 100 });
      expect(window.APP_STATE.undoStack).toHaveLength(0);
    });

    test('dragging a free text element', () => {
      const { window, document } = openEditorWithCanvas();
      window.editor.addTextElement(20, 20);
      window.APP_STATE.undoStack = [];
      drag(window, document.querySelector('.text-el'));
      expect(window.APP_STATE.undoStack).toHaveLength(1);
      expectExitDialog(window, document);
    });

    test('dragging a tape', () => {
      const { window, document } = openEditorWithCanvas();
      const tape = { id: 'tape-1', tipo: 0, x1: 10, y1: 10, x2: 60, y2: 10 };
      window.APP_STATE.tapes.push(tape);
      window.editor.renderTape(tape);
      window.APP_STATE.undoStack = [];
      drag(window, document.querySelector('.tape-el rect.tape-strip'));
      expect(window.APP_STATE.undoStack).toHaveLength(1);
      expectExitDialog(window, document);
    });

    test('typing in a free text element records one step per editing session', () => {
      const { window, document } = openEditorWithCanvas();
      window.editor.addTextElement(20, 20);
      window.APP_STATE.undoStack = [];
      const content = document.querySelector('.text-el .text-content');
      ['a', 'ab', 'abc'].forEach((text) => {
        content.textContent = text;
        content.dispatchEvent(new window.Event('input', { bubbles: true }));
      });
      expect(window.APP_STATE.undoStack).toHaveLength(1);
      content.dispatchEvent(new window.Event('blur'));
      content.dispatchEvent(new window.Event('input', { bubbles: true }));
      expect(window.APP_STATE.undoStack).toHaveLength(2);
      expectExitDialog(window, document);
    });

    test('changing the style of the selected text records one step per selection', () => {
      const { window, document } = openEditorWithCanvas();
      window.editor.addTextElement(20, 20);
      window.APP_STATE.undoStack = [];
      window.editor.updateSelectedTextElement({ size: 30 });
      window.editor.updateSelectedTextElement({ color: '#FF0000' });
      expect(window.APP_STATE.undoStack).toHaveLength(1);
      expectExitDialog(window, document);
    });

    test('clearing brush strokes', () => {
      const { window, document } = openEditorWithCanvas();
      window.APP_STATE.brushStrokes.push({ color: '#FF0000', size: 5, points: [{ x: 0.1, y: 0.1 }] });
      window.APP_STATE.undoStack = [];
      window.tools.color.panelEl.querySelector('.clear-strokes-btn').click();
      expect(window.APP_STATE.brushStrokes).toHaveLength(0);
      expect(window.APP_STATE.undoStack).toHaveLength(1);
      expectExitDialog(window, document);
    });

    test('clearing with no strokes records nothing', () => {
      const { window } = openEditorWithCanvas();
      window.APP_STATE.undoStack = [];
      window.tools.color.panelEl.querySelector('.clear-strokes-btn').click();
      expect(window.APP_STATE.undoStack).toHaveLength(0);
    });

    test.each(['.bg-grad-1', '.bg-grad-2', '.bg-solid-picker'])(
      'colour picker %s records one step per gesture, before the change',
      (selector) => {
        const { window, document } = openEditorWithCanvas();
        const picker = window.tools.background.panelEl.querySelector(selector);
        const backgroundBefore = window.APP_STATE.template.background;
        window.APP_STATE.undoStack = [];
        ['#112233', '#223344', '#334455'].forEach((color) => {
          picker.value = color;
          picker.dispatchEvent(new window.Event('input', { bubbles: true }));
        });
        expect(window.APP_STATE.undoStack).toHaveLength(1);
        expect(window.APP_STATE.undoStack[0].template.background).toBe(backgroundBefore);
        picker.dispatchEvent(new window.Event('change', { bubbles: true }));
        expect(window.APP_STATE.undoStack).toHaveLength(1);
        picker.value = '#445566';
        picker.dispatchEvent(new window.Event('input', { bubbles: true }));
        expect(window.APP_STATE.undoStack).toHaveLength(2);
        expectExitDialog(window, document);
      }
    );

    test('a colour change event without input still records a step', () => {
      const { window, document } = openEditorWithCanvas();
      const picker = window.tools.background.panelEl.querySelector('.bg-grad-1');
      window.APP_STATE.undoStack = [];
      picker.value = '#112233';
      picker.dispatchEvent(new window.Event('change', { bubbles: true }));
      expect(window.APP_STATE.undoStack).toHaveLength(1);
      expectExitDialog(window, document);
    });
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

describe('back navigation keeps the exit dialog when history is unreliable', () => {
  function exitDialogShown(document) {
    const message = document.querySelector('#confirm-dialog .confirm-message');
    return Boolean(message) && message.textContent === exitMessage;
  }

  test.each([
    ['solid', '.bg-solid-picker'],
    ['gradient first', '.bg-grad-1'],
    ['gradient second', '.bg-grad-2'],
  ])('a lost %s picker gesture does not hide the next change', (name, selector) => {
    const { window, document } = openEditor();
    window.tools.background._liveColorGestureOpen = true;
    window.editor.init();
    const picker = document.querySelector(`#panel-background ${selector}`);
    picker.value = '#123456';
    picker.dispatchEvent(new window.Event('input', { bubbles: true }));
    expect(window.APP_STATE.undoStack).toHaveLength(1);
    pressBack(window);
    expect(exitDialogShown(document)).toBe(true);
  });

  test('back after the undo history was truncated shows the exit dialog', () => {
    const { window, document } = openEditor();
    for (let change = 0; change < 31; change += 1) {
      window.editor.saveSnapshot();
      window.APP_STATE.stickers.push({ id: `sticker-${change}`, emoji: '⭐', x: 10, y: 10, size: 40 });
    }
    for (let step = 0; step < 30; step += 1) window.editor.undo();
    expect(window.APP_STATE.undoStack).toHaveLength(0);
    pressBack(window);
    expect(exitDialogShown(document)).toBe(true);
    expect(document.getElementById('editor').hidden).toBe(false);
  });

  test('a new editor session clears the truncated history flag', () => {
    const { window, document } = openEditor();
    for (let change = 0; change < 31; change += 1) window.editor.saveSnapshot();
    window.editor.init();
    pressBack(window);
    expect(document.getElementById('confirm-dialog')).toBeNull();
    expect(document.getElementById('editor').hidden).toBe(true);
  });
});
