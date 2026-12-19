(function (root) {
  const maxChannel = 255;
  const maxConvertedLongSide = 1754;
  const imageLoadTimeoutMs = 10000;
  let lastConversion = null;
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
      const timeoutId = setTimeout(() => reject(new Error('image load timeout')), imageLoadTimeoutMs);
      image.onload = () => {
        clearTimeout(timeoutId);
        resolve(image);
      };
      image.onerror = (error) => {
        clearTimeout(timeoutId);
        reject(error);
      };
      image.src = source;
    });
  }

  /**
   * Returns the converted markup of the last successful conversion of this exact source.
   * @param {string} svgMarkup SVG markup of the colouring page.
   * @returns {string|null} The converted markup, or null when it is not cached.
   */
  function cachedColoringSvg(svgMarkup) {
    return lastConversion && lastConversion.source === svgMarkup ? lastConversion.converted : null;
  }

  /**
   * Replaces the embedded drawing of a colouring page with a copy whose white is transparent.
   * @param {string} svgMarkup SVG markup of the colouring page.
   * @returns {Promise<string|null>} The converted markup, or null when it cannot be converted.
   */
  async function convertColoringSvg(svgMarkup) {
    try {
      const cached = cachedColoringSvg(svgMarkup);
      if (cached) return cached;
      const href = extractImageHref(svgMarkup);
      if (!href) return null;
      const image = await loadImage(href);
      const scale = Math.min(1, maxConvertedLongSide / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = root.document.createElement('canvas');
      canvas.width = Math.round(image.naturalWidth * scale);
      canvas.height = Math.round(image.naturalHeight * scale);
      const context = canvas.getContext('2d');
      if (!context) return null;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      whiteToAlpha(imageData.data);
      context.putImageData(imageData, 0, 0);
      const convertedHref = canvas.toDataURL('image/png');
      const converted = svgMarkup.replace(href, () => convertedHref);
      lastConversion = { source: svgMarkup, converted };
      return converted;
    } catch {
      return null;
    }
  }

  const api = { whiteToAlpha, extractImageHref, convertColoringSvg, cachedColoringSvg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ColoringLines = api;
})(typeof window !== 'undefined' ? window : globalThis);
