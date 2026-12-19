(function (root) {
  const maxChannel = 255;
  const imageHrefPattern =
    /<image\b[^>]*?\bhref="(data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+)"/;

  /**
   * Turns the white of an RGBA pixel buffer into transparency, in place.
   * The result composited over white looks the same as the source.
   * @param {Uint8ClampedArray} pixels RGBA pixel data.
   */
  function whiteToAlpha(pixels) {
    for (let offset = 0; offset < pixels.length; offset += 4) {
      const sourceRatio = pixels[offset + 3] / maxChannel;
      const red = pixels[offset] * sourceRatio + maxChannel * (1 - sourceRatio);
      const green = pixels[offset + 1] * sourceRatio + maxChannel * (1 - sourceRatio);
      const blue = pixels[offset + 2] * sourceRatio + maxChannel * (1 - sourceRatio);
      const alpha = maxChannel - Math.min(red, green, blue);
      if (alpha <= 0) {
        pixels[offset] = 0;
        pixels[offset + 1] = 0;
        pixels[offset + 2] = 0;
        pixels[offset + 3] = 0;
        continue;
      }
      const unblend = maxChannel / alpha;
      pixels[offset] = maxChannel - (maxChannel - red) * unblend;
      pixels[offset + 1] = maxChannel - (maxChannel - green) * unblend;
      pixels[offset + 2] = maxChannel - (maxChannel - blue) * unblend;
      pixels[offset + 3] = alpha;
    }
  }

  /**
   * Finds the first embedded raster image of a colouring page.
   * @param {string} svgMarkup SVG markup.
   * @returns {string|null} The image data URL, or null when there is none.
   */
  function extractImageHref(svgMarkup) {
    const match = imageHrefPattern.exec(svgMarkup);
    return match ? match[1] : null;
  }

  function loadImage(source) {
    return new Promise((resolve, reject) => {
      const image = new root.Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = source;
    });
  }

  /**
   * Replaces the embedded drawing of a colouring page with a copy whose white is transparent.
   * @param {string} svgMarkup SVG markup of the colouring page.
   * @returns {Promise<string|null>} The converted markup, or null when it cannot be converted.
   */
  async function convertColoringSvg(svgMarkup) {
    try {
      const href = extractImageHref(svgMarkup);
      if (!href) return null;
      const image = await loadImage(href);
      const canvas = root.document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) return null;
      context.drawImage(image, 0, 0);
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      whiteToAlpha(imageData.data);
      context.putImageData(imageData, 0, 0);
      const convertedHref = canvas.toDataURL('image/png');
      return svgMarkup.replace(href, () => convertedHref);
    } catch {
      return null;
    }
  }

  const api = { whiteToAlpha, extractImageHref, convertColoringSvg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ColoringLines = api;
})(typeof window !== 'undefined' ? window : globalThis);
