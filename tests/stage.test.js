const SheetStage = require('../js/stage');
const { window } = globalThis;
const { document } = window;

function stubMatchMedia(mobile) {
  window.matchMedia = () => ({ matches: mobile });
}

function mountStage({ mobile = true, width = 390, height = 600 } = {}) {
  stubMatchMedia(mobile);
  const stageEl = document.createElement('div');
  const sheetEl = document.createElement('div');
  Object.defineProperty(stageEl, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(stageEl, 'clientHeight', { value: height, configurable: true });
  stageEl.appendChild(sheetEl);
  document.body.appendChild(stageEl);
  SheetStage.mount({ stageEl, sheetEl });
  SheetStage.setSheetSize({ width: 700, height: 466.67 });
  return { stageEl, sheetEl };
}

describe('sheet stage', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  test('reference sizes', () => {
    const biglietto = SheetStage.sheetReferenceSize('biglietto');
    expect(biglietto.width).toBe(700);
    expect(biglietto.height).toBeCloseTo(466.67, 2);
    expect(SheetStage.sheetReferenceSize('striscione')).toEqual({ width: 900, height: 225 });
    expect(SheetStage.sheetReferenceSize('segnalibro')).toEqual({ width: 220, height: 660 });
    const certificato = SheetStage.sheetReferenceSize('certificato');
    expect(certificato.width).toBe(500);
    expect(certificato.height).toBeCloseTo(666.67, 2);
    const invito = SheetStage.sheetReferenceSize('invito');
    expect(invito.width).toBe(600);
    expect(invito.height).toBeCloseTo(424.24, 2);
    const landscape = SheetStage.sheetReferenceSize('colora', { orientation: 'landscape' });
    expect(landscape.width).toBe(800);
    expect(landscape.height).toBeCloseTo(565.66, 2);
    const portrait = SheetStage.sheetReferenceSize('colora', { orientation: 'portrait' });
    expect(portrait.width).toBe(560);
    expect(portrait.height).toBeCloseTo(792, 0);
    expect(SheetStage.sheetReferenceSize('libero', { freeSize: { w: 15, h: 10 } })).toEqual({ width: 900, height: 600 });
  });

  test('fit writes transform', () => {
    const { sheetEl } = mountStage();
    expect(sheetEl.style.transform).toContain('scale(0.511');
    expect(sheetEl.style.transformOrigin).toBe('0 0');
    expect(sheetEl.style.position).toBe('absolute');
    expect(SheetStage.getFitScale()).toBeCloseTo(0.5114, 3);
    expect(SheetStage.isAtFit()).toBe(true);
  });

  test('desktop stage height follows the scaled sheet', () => {
    const { stageEl, sheetEl } = mountStage({ mobile: false, width: 1000 });
    expect(sheetEl.style.transform).toContain('scale(1)');
    expect(stageEl.style.height).toBe(`${466.67 + 96}px`);
  });

  test('neutralize sets scale 1', () => {
    const { stageEl, sheetEl } = mountStage();
    const before = sheetEl.style.transform;
    const restore = SheetStage.neutralize();
    expect(sheetEl.style.transform).toContain('scale(1)');
    expect(sheetEl.style.transform).toContain('translate(0px, 0px)');
    expect(stageEl.style.overflow).toBe('visible');
    restore();
    expect(sheetEl.style.transform).toBe(before);
    expect(stageEl.style.overflow).toBe('');
  });

  test('withNeutralTransform restores after rejection', async () => {
    const { sheetEl } = mountStage();
    const before = sheetEl.style.transform;
    let transformInside = '';
    await expect(SheetStage.withNeutralTransform(async () => {
      transformInside = sheetEl.style.transform;
      throw new Error('capture failed');
    })).rejects.toThrow('capture failed');
    expect(transformInside).toContain('scale(1)');
    expect(sheetEl.style.transform).toBe(before);
  });

  test('layoutSize reads unscaled offset size', () => {
    const el = document.createElement('div');
    Object.defineProperty(el, 'offsetWidth', { value: 700 });
    Object.defineProperty(el, 'offsetHeight', { value: 466 });
    expect(SheetStage.layoutSize(el)).toEqual({ width: 700, height: 466 });
  });
});
