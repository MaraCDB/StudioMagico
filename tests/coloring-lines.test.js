const {
  whiteToAlpha,
  extractImageHref,
  convertColoringSvg,
} = require('../js/coloring-lines.js');

function convertPixels(values) {
  const pixels = new Uint8ClampedArray(values);
  whiteToAlpha(pixels);
  return Array.from(pixels);
}

function compositeOverWhite([red, green, blue, alpha]) {
  const ratio = alpha / 255;
  return [red, green, blue].map((channel) => channel * ratio + 255 * (1 - ratio));
}

function expectWithinOne(actual, expected) {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((value, index) => {
    expect(Math.abs(value - expected[index])).toBeLessThanOrEqual(1);
  });
}

describe('whiteToAlpha', () => {
  test('white becomes fully transparent', () => {
    expect(convertPixels([255, 255, 255, 255])).toEqual([0, 0, 0, 0]);
  });

  test('black stays opaque black', () => {
    expect(convertPixels([0, 0, 0, 255])).toEqual([0, 0, 0, 255]);
  });

  test('grey pixel composites back to the same grey', () => {
    const result = convertPixels([128, 128, 128, 255]);
    expect(result[3]).toBe(Math.round((1 - 128 / 255) * 255));
    expectWithinOne(compositeOverWhite(result), [128, 128, 128]);
  });

  test('coloured pixel keeps its look over white', () => {
    expect(convertPixels([255, 0, 0, 255])).toEqual([255, 0, 0, 255]);
    const result = convertPixels([255, 128, 128, 255]);
    expectWithinOne(compositeOverWhite(result), [255, 128, 128]);
  });

  test('transparent source stays transparent', () => {
    expect(convertPixels([0, 0, 0, 0])).toEqual([0, 0, 0, 0]);
    expect(convertPixels([255, 255, 255, 0])).toEqual([0, 0, 0, 0]);
  });

  test('is idempotent', () => {
    const source = [
      255, 255, 255, 255,
      0, 0, 0, 255,
      128, 128, 128, 255,
      255, 0, 0, 255,
      255, 128, 128, 255,
      0, 0, 0, 128,
    ];
    const once = convertPixels(source);
    const twice = convertPixels(once);
    expectWithinOne(twice, once);
  });
});

describe('extractImageHref', () => {
  test('returns the data URL of the image built from a raster file', () => {
    const markup =
      '<svg class="template-svg" viewBox="0 0 10 10"><image href="data:image/png;base64,AAAA" x="0" y="0" width="10" height="10"/></svg>';
    expect(extractImageHref(markup)).toBe('data:image/png;base64,AAAA');
  });

  test('returns null without an image or with a remote href', () => {
    expect(extractImageHref('<svg></svg>')).toBeNull();
    expect(extractImageHref('<svg><image href="https://x/y.png"/></svg>')).toBeNull();
  });
});

describe('convertColoringSvg', () => {
  const originalImage = globalThis.Image;
  const originalGetContext = globalThis.HTMLCanvasElement.prototype.getContext;
  const originalToDataURL = globalThis.HTMLCanvasElement.prototype.toDataURL;
  const markup =
    '<svg class="template-svg"><image href="data:image/png;base64,AAAA" x="0" y="0"/></svg>';

  function stubImage() {
    globalThis.Image = class {
      set src(value) {
        this.naturalWidth = 2;
        this.naturalHeight = 1;
        Promise.resolve().then(() => this.onload());
      }
    };
  }

  afterEach(() => {
    globalThis.Image = originalImage;
    globalThis.HTMLCanvasElement.prototype.getContext = originalGetContext;
    globalThis.HTMLCanvasElement.prototype.toDataURL = originalToDataURL;
  });

  test('resolves null when there is no data-URL image', async () => {
    expect(await convertColoringSvg('<svg></svg>')).toBeNull();
  });

  test('swaps the href for the transparent PNG', async () => {
    stubImage();
    const putImageData = jest.fn();
    globalThis.HTMLCanvasElement.prototype.getContext = () => ({
      drawImage() {},
      getImageData: () => ({
        data: new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]),
      }),
      putImageData,
    });
    globalThis.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,BBBB';

    const result = await convertColoringSvg(markup);

    expect(result).toContain('href="data:image/png;base64,BBBB"');
    expect(result).not.toContain('AAAA');
    expect(Array.from(putImageData.mock.calls[0][0].data)).toEqual([0, 0, 0, 0, 0, 0, 0, 255]);
  });

  test('resolves null when the canvas has no 2d context', async () => {
    stubImage();
    globalThis.HTMLCanvasElement.prototype.getContext = () => null;

    expect(await convertColoringSvg(markup)).toBeNull();
  });

  test('resolves null when the image fails to load', async () => {
    globalThis.Image = class {
      set src(value) {
        Promise.resolve().then(() => this.onerror(new Error('load failed')));
      }
    };

    expect(await convertColoringSvg(markup)).toBeNull();
  });
});
