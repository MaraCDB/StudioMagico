const { loadApp } = require('./helpers/load-app');
const { readCss } = require('./helpers/read-css');

function stubCanvas(window, { alpha, pngCharsPerPixel = 0 }) {
  const encodedSizes = [];
  window.HTMLCanvasElement.prototype.getContext = function getContext() {
    const canvas = this;
    return {
      drawImage() {},
      getImageData() {
        const data = new Uint8ClampedArray(canvas.width * canvas.height * 4).fill(255);
        if (alpha < 255) data[data.length - 1] = alpha;
        return { data };
      },
    };
  };
  window.HTMLCanvasElement.prototype.toDataURL = function toDataURL(type, quality) {
    encodedSizes.push({ type, quality, width: this.width, height: this.height });
    const prefix = `data:${type};base64,`;
    if (type !== 'image/png') return prefix;
    return prefix + 'A'.repeat(this.width * this.height * pngCharsPerPixel);
  };
  return encodedSizes;
}

describe('photo encoding', () => {
  test('opaque image stays a JPEG 0.85 capped at 1200px', () => {
    const { window, tools } = loadApp();
    const encodedSizes = stubCanvas(window, { alpha: 255 });
    const src = tools.photo._encodeImage({}, 2400, 1200);
    expect(src.startsWith('data:image/jpeg')).toBe(true);
    expect(encodedSizes).toEqual([{ type: 'image/jpeg', quality: 0.85, width: 1200, height: 600 }]);
  });

  test('transparent image becomes a PNG capped at 800px', () => {
    const { window, tools } = loadApp();
    const encodedSizes = stubCanvas(window, { alpha: 0 });
    const src = tools.photo._encodeImage({}, 1600, 1000);
    expect(src.startsWith('data:image/png')).toBe(true);
    expect(encodedSizes).toEqual([{ type: 'image/png', quality: undefined, width: 800, height: 500 }]);
  });

  test('small transparent image keeps its size', () => {
    const { window, tools } = loadApp();
    const encodedSizes = stubCanvas(window, { alpha: 128 });
    tools.photo._encodeImage({}, 300, 150);
    expect(encodedSizes).toEqual([{ type: 'image/png', quality: undefined, width: 300, height: 150 }]);
  });

  test('heavy transparent PNG shrinks by 25% until it fits the character budget', () => {
    const { window, tools } = loadApp();
    const encodedSizes = stubCanvas(window, { alpha: 0, pngCharsPerPixel: 2 });
    const src = tools.photo._encodeImage({}, 800, 800);
    expect(encodedSizes.map(size => size.width)).toEqual([800, 600, 450]);
    expect(src.length).toBeLessThanOrEqual(tools.photo.pngMaxChars);
  });

  test('shrinking stops at the 200px floor even when still over budget', () => {
    const { window, tools } = loadApp();
    const encodedSizes = stubCanvas(window, { alpha: 0, pngCharsPerPixel: 100 });
    tools.photo._encodeImage({}, 800, 400);
    expect(encodedSizes.map(size => size.width)).toEqual([800, 600, 450, 338, 254, 200]);
  });
});

describe('photo styling', () => {
  test('placed photos have no rectangular shadow that hides PNG transparency', () => {
    const photoImageRule = readCss('canvas').match(/\.photo-el img\s*\{([^}]*)\}/);
    expect(photoImageRule).not.toBeNull();
    expect(photoImageRule[1]).not.toMatch(/box-shadow/);
  });
});
