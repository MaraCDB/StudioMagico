const { loadApp } = require('./helpers/load-app');
const { firePointer } = require('./helpers/pointer');

const position = { clientX: 100, clientY: 100 };
const shape = (id, z) => ({ id, shape: 'cerchio', xPct: 50, yPct: 30, widthPct: 20, heightPct: 10, rotation: 0, z });
const text = { id: 'tx_1', x: 5, y: 10, testo: 'Ciao', font: 'Baloo 2', size: 24, color: '#2A2438', z: 3 };
const box = { cx: 100, cy: 100, width: 100, height: 100, rotation: 0 };

function openDraft(draftState) {
  const app = loadApp({ width: 667, height: 375 });
  const { window } = app;
  window.scrollTo = () => {};
  window.fetch = jest.fn(() => Promise.resolve({ ok: false }));
  window.HTMLCanvasElement.prototype.getContext = () => null;
  window.localStorage.clear();
  window.APP_STATE.tipo = 'biglietto';
  window.APP_STATE.template = window.TEMPLATES.biglietto[0];
  Object.assign(window.APP_STATE, { layerOrderVersion: 1, brushLayerZ: 1, ...JSON.parse(JSON.stringify(draftState)) });
  window.APP_STATE._restoredFromDraft = true;
  window.editor.init();
  const clock = { now: 1000 };
  jest.spyOn(window.Date, 'now').mockImplementation(() => clock.now);
  return { ...app, clock };
}

const rowButtons = {
  'Porta su': '[data-layer-action="up"]',
  'Porta giù': '[data-layer-action="down"]',
  Centra: '[data-centre-toggle]',
};

let app;

const find = (selector) => app.document.querySelector(selector);
const rowButton = (label) => find(`.zoom-controls ${rowButtons[label]}`);
const isCentreOpen = () => rowButton('Centra').getAttribute('aria-expanded') === 'true';
const click = (target, detail) => target.dispatchEvent(
  new app.window.MouseEvent('click', { bubbles: true, cancelable: true, detail, ...position })
);

function press(pressTarget, clickTarget = pressTarget, detail = 1) {
  firePointer(pressTarget, 'pointerdown', position);
  firePointer(pressTarget, 'pointerup', position);
  click(clickTarget, detail);
}

function layerOrder() {
  return app.window.LayerOrder.currentOrder(app.window.APP_STATE).map(({ kind, id }) => `${kind}:${id}`);
}

function expectPressed(label, orderBefore) {
  if (label === 'Centra') expect(isCentreOpen()).toBe(true);
  else expect(layerOrder()).not.toEqual(orderBefore);
}

function expectNotPressed(orderBefore, undoSteps) {
  expect(isCentreOpen()).toBe(false);
  expect(layerOrder()).toEqual(orderBefore);
  expect(app.window.APP_STATE.undoStack).toHaveLength(undoSteps);
}

afterEach(() => {
  app.window.PointerDrag.cancelActive();
  jest.restoreAllMocks();
});

describe.each(Object.keys(rowButtons))('the tap that selects a shape under "%s"', (label) => {
  let orderBefore;
  let undoSteps;

  beforeEach(() => {
    app = openDraft({ shapes: [shape('sh_low', 2), shape('sh_mid', 3), shape('sh_high', 4)] });
    app.window.editor._layerBoxes = () => new Map(
      ['shapes:sh_low', 'shapes:sh_mid', 'shapes:sh_high'].map((key) => [key, [box]]).concat([['brush:brush', []]])
    );
    orderBefore = layerOrder();
    undoSteps = app.window.APP_STATE.undoStack.length;
    press(find('.shape-el[data-id="sh_mid"]'), rowButton(label));
  });

  test('selects the shape and does not press the button', () => {
    expectNotPressed(orderBefore, undoSteps);
    expect(app.window.editor.selectedElement()).toEqual({ kind: 'shapes', id: 'sh_mid' });
    expect(rowButton(label).getAttribute('aria-disabled')).not.toBe('true');
  });

  test('leaves the button working for a separate tap', () => {
    press(rowButton(label));
    expectPressed(label, orderBefore);
  });

  test('leaves the button working for the second click of a quick pair', () => {
    press(rowButton(label), rowButton(label), 2);
    expectPressed(label, orderBefore);
  });

  test('leaves the button working from the keyboard', () => {
    click(rowButton(label), 0);
    expectPressed(label, orderBefore);
  });
});

describe.each(Object.keys(rowButtons))('a double tap on a text whose second tap lands on "%s"', (label) => {
  let orderBefore;
  let undoSteps;
  let textEl;

  beforeEach(() => {
    app = openDraft({ shapes: [shape('sh_low', 2), shape('sh_high', 4)], textElements: [text] });
    app.window.editor._layerBoxes = () => new Map(
      ['shapes:sh_low', 'textElements:tx_1', 'shapes:sh_high'].map((key) => [key, [box]]).concat([['brush:brush', []]])
    );
    textEl = find('.text-el');
    orderBefore = layerOrder();
    undoSteps = app.window.APP_STATE.undoStack.length;
    press(textEl);
  });

  test('opens the text for editing and does not press the button', () => {
    app.clock.now += 350;
    press(rowButton(label), rowButton(label), 2);
    expect(textEl.classList.contains('editing')).toBe(true);
    expectNotPressed(orderBefore, undoSteps);
  });

  test.each([1, 2])('a tap 351 ms later presses the button, with click count %i', (detail) => {
    app.clock.now += 351;
    press(rowButton(label), rowButton(label), detail);
    expect(textEl.classList.contains('editing')).toBe(false);
    expectPressed(label, orderBefore);
  });

  test('the keyboard presses the button at once', () => {
    click(rowButton(label), 0);
    expect(textEl.classList.contains('editing')).toBe(false);
    expectPressed(label, orderBefore);
  });
});

describe('a double tap on a text that overlaps nothing', () => {
  let orderBefore;
  let undoSteps;

  beforeEach(() => {
    app = openDraft({ textElements: [text] });
    app.window.editor._layerBoxes = () => new Map([['textElements:tx_1', [box]], ['brush:brush', []]]);
    orderBefore = layerOrder();
    undoSteps = app.window.APP_STATE.undoStack.length;
    press(find('.text-el'));
    app.clock.now += 200;
  });

  test.each(['Porta su', 'Porta giù'])('opens the text when the second tap lands on "%s" with nothing to pass', (label) => {
    expect(rowButton(label).getAttribute('aria-disabled')).toBe('true');
    expect(rowButton(label).disabled).toBe(false);
    press(rowButton(label), rowButton(label), 2);
    expect(find('.text-el').classList.contains('editing')).toBe(true);
    expectNotPressed(orderBefore, undoSteps);
  });

  test.each(['.zoom-controls', '.centre-control'])('opens the text when the second tap lands beside the buttons, on %s', (selector) => {
    press(find(selector), find(selector), 2);
    expect(find('.text-el').classList.contains('editing')).toBe(true);
    expectNotPressed(orderBefore, undoSteps);
  });
});

test('a press beside a zoom button, inside the row, whose click lands on the button still zooms', () => {
  app = openDraft({ textElements: [text] });
  const zoomClicks = jest.fn();
  find('#canvas-wrapper').addEventListener('click', zoomClicks);
  press(find('.zoom-controls'), find('.zoom-controls [data-zoom-action="in"]'));
  expect(zoomClicks).toHaveBeenCalledTimes(1);
});

test.each(['in', 'out', 'fit'])('the tap that selects a shape does not zoom when its click lands on "%s"', (zoomAction) => {
  app = openDraft({ shapes: [shape('sh_low', 2)] });
  const zoomButton = find(`.zoom-controls [data-zoom-action="${zoomAction}"]`);
  const zoomClicks = jest.fn();
  find('#canvas-wrapper').addEventListener('click', zoomClicks);
  press(find('.shape-el[data-id="sh_low"]'), zoomButton);
  expect(zoomClicks).not.toHaveBeenCalled();
  expect(app.window.editor.selectedElement()).toEqual({ kind: 'shapes', id: 'sh_low' });
  press(zoomButton);
  expect(zoomClicks).toHaveBeenCalledTimes(1);
  click(zoomButton, 0);
  expect(zoomClicks).toHaveBeenCalledTimes(2);
});

test('a zoom button pressed right after a tap on a text still zooms', () => {
  app = openDraft({ textElements: [text] });
  const zoomClicks = jest.fn();
  find('#canvas-wrapper').addEventListener('click', zoomClicks);
  press(find('.text-el'));
  zoomClicks.mockClear();
  press(find('.zoom-controls [data-zoom-action="in"]'));
  expect(zoomClicks).toHaveBeenCalledTimes(1);
  expect(find('.text-el').classList.contains('editing')).toBe(false);
});
