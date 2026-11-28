const { loadApp } = require('./helpers/load-app');

const mobileViewport = { width: 390, height: 844 };

function openStep(step, tipo = 'biglietto') {
  const app = loadApp(mobileViewport);
  const { window } = app;
  window.APP_STATE.tipo = tipo;
  window.APP_STATE.template = window.TEMPLATES[tipo][0];
  window.getUserTemplates = () => [
    { ...window.TEMPLATES[tipo][0], isUserTemplate: true, id: 'user-1', tipo },
  ];
  window.wizard.goToStep(step);
  const clock = { now: 1000 };
  jest.spyOn(window.Date, 'now').mockImplementation(() => clock.now);
  return { ...app, clock };
}

function click(window, element) {
  element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}

function activeStep(document) {
  return document.querySelector('.wizard-step.active');
}

describe('double tap on wizard cards', () => {
  afterEach(() => jest.restoreAllMocks());

  describe.each([
    ['step 1', 1, '#step1 .type-card', 'step2'],
    ['step 2', 2, '#step2 .template-card', 'step3'],
  ])('%s', (_label, step, cardSelector, nextStepId) => {
    test('single click selects without advancing', () => {
      const { window, document } = openStep(step);
      const card = document.querySelectorAll(cardSelector)[1];
      click(window, card);
      expect(card.classList.contains('selected')).toBe(true);
      expect(activeStep(document).id).toBe(`step${step}`);
    });

    test('two clicks on the same card within 350 ms advance', () => {
      const { window, document, clock } = openStep(step);
      const card = document.querySelectorAll(cardSelector)[1];
      click(window, card);
      clock.now += 350;
      click(window, card);
      expect(activeStep(document).id).toBe(nextStepId);
    });

    test('two clicks more than 350 ms apart do not advance', () => {
      const { window, document, clock } = openStep(step);
      const card = document.querySelectorAll(cardSelector)[1];
      click(window, card);
      clock.now += 351;
      click(window, card);
      expect(activeStep(document).id).toBe(`step${step}`);
    });

    test('clicks on two different cards do not advance', () => {
      const { window, document } = openStep(step);
      const cards = document.querySelectorAll(cardSelector);
      click(window, cards[0]);
      click(window, cards[1]);
      expect(activeStep(document).id).toBe(`step${step}`);
    });
  });

  test('double click on a step 2 delete button does not advance', () => {
    const { window, document } = openStep(2);
    const deleteButton = document.querySelector('.user-tpl-delete-btn');
    click(window, deleteButton);
    click(window, deleteButton);
    expect(activeStep(document).id).toBe('step2');
  });

  test('double click inside the step 2 delete confirm does not advance', () => {
    const { window, document } = openStep(2);
    click(window, document.querySelector('.user-tpl-delete-btn'));
    const overlay = document.querySelector('.card-confirm');
    click(window, overlay);
    click(window, overlay);
    expect(activeStep(document).id).toBe('step2');
  });

  describe('colora gallery', () => {
    function openGallery() {
      const app = loadApp(mobileViewport);
      const { window, document } = app;
      document.body.insertAdjacentHTML('beforeend', '<div id="colora-gallery"></div>');
      window.loadColoraDrawing = jest.fn();
      window.renderColoraGallery([
        { file: 'a.svg', title: 'A', category: 'x' },
        { file: 'b.svg', title: 'B', category: 'x' },
      ]);
      const clock = { now: 1000 };
      jest.spyOn(window.Date, 'now').mockImplementation(() => clock.now);
      return { ...app, clock, cards: document.querySelectorAll('.colora-card') };
    }

    test('single click selects without opening the drawing', () => {
      const { window, cards } = openGallery();
      click(window, cards[0]);
      expect(cards[0].classList.contains('selected')).toBe(true);
      expect(window.loadColoraDrawing).not.toHaveBeenCalled();
    });

    test('two clicks within 350 ms open the drawing', () => {
      const { window, cards, clock } = openGallery();
      click(window, cards[1]);
      clock.now += 200;
      click(window, cards[1]);
      expect(window.loadColoraDrawing).toHaveBeenCalledWith('b.svg');
    });

    test('two clicks on different cards do not open the drawing', () => {
      const { window, cards } = openGallery();
      click(window, cards[0]);
      click(window, cards[1]);
      expect(window.loadColoraDrawing).not.toHaveBeenCalled();
    });
  });
});
