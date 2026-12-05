(function (root) {
  const isCommonJs = typeof module !== 'undefined' && module.exports;
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const svgDataUriPrefix = 'data:image/svg+xml;charset=utf-8,';

  function sheetStage() {
    return isCommonJs ? require('./stage.js') : root.SheetStage;
  }

  function safeValues() {
    return isCommonJs ? require('./safe-values.js') : root.SafeValues;
  }

  function escapeAttribute(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function readNumberAttribute(tag, name) {
    const match = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
    return match ? parseFloat(match[1]) : 0;
  }

  function roundTwoDecimals(value) {
    return Math.round(value * 100) / 100;
  }

  /**
   * Reference proportions of the sheet for a format.
   * @param {string} format Card type id.
   * @returns {{width: number, height: number}}
   */
  function aspectRatio(format) {
    const { width, height } = sheetStage().sheetReferenceSize(format);
    return { width, height };
  }

  /**
   * Text zones of a template svg, as percentages of its viewBox, in document order.
   * @param {string|null} svg Template svg markup.
   * @returns {Array<{fields: string[], left: number, top: number, width: number, height: number}>}
   */
  function textZones(svg) {
    if (!svg) return [];
    const viewBoxMatch = /<svg\b[^>]*\sviewBox="([^"]+)"/.exec(svg);
    if (!viewBoxMatch) return [];
    const [minX, minY, viewWidth, viewHeight] = viewBoxMatch[1].trim().split(/[\s,]+/).map(parseFloat);
    if (!(viewWidth > 0 && viewHeight > 0)) return [];
    const zoneTags = svg.match(/<rect\b[^>]*\sdata-text-zone="[^"]*"[^>]*>/g) || [];
    return zoneTags.map((tag) => ({
      fields: /\sdata-text-zone="([^"]*)"/.exec(tag)[1].split('|'),
      left: (readNumberAttribute(tag, 'x') - minX) / viewWidth * 100,
      top: (readNumberAttribute(tag, 'y') - minY) / viewHeight * 100,
      width: readNumberAttribute(tag, 'width') / viewWidth * 100,
      height: readNumberAttribute(tag, 'height') / viewHeight * 100,
    }));
  }

  function artDataUri(svg) {
    const namespaced = /<svg\b[^>]*\sxmlns="/.test(svg)
      ? svg
      : svg.replace(/<svg\b/, `<svg xmlns="${svgNamespace}"`);
    return svgDataUriPrefix + encodeURIComponent(namespaced);
  }

  /**
   * Font stack of the miniature text, with the default card font as fallback.
   * A font outside the app allow-list is replaced by the default card font.
   * @param {string} font Font family name.
   * @returns {string}
   */
  function fontStack(font) {
    return `'${safeValues().sanitizeFontFamily(font)}', 'Baloo 2', sans-serif`;
  }

  function textLayerMarkup(svg, texts, fields) {
    const zones = textZones(svg);
    const layout = zones.length ? zones : [{ fields, left: 10, top: 10, width: 80, height: 80 }];
    return layout
      .map((zone) => {
        const position = `left:${roundTwoDecimals(zone.left)}%;top:${roundTwoDecimals(zone.top)}%;`
          + `width:${roundTwoDecimals(zone.width)}%;height:${roundTwoDecimals(zone.height)}%`;
        const lines = zone.fields
          .map((field) => `<span class="mini-sheet-line" data-field="${escapeAttribute(field)}">${escapeAttribute(texts[field] || '')}</span>`)
          .join('');
        return `<div class="mini-sheet-zone" style="${position}">${lines}</div>`;
      })
      .join('');
  }

  /**
   * Markup of a miniature sheet held on the table by the shared tape slip.
   * With `texts` it also holds one line per field inside the text zones of the svg, or inside
   * one full-sheet zone when the template has no svg or no zones.
   * @param {{format: string, svg?: string|null, background?: string, texts?: Object<string, string>,
   *   fields?: string[], font?: string}} options
   * @returns {string}
   */
  function render({ format, svg, background, texts, fields = [], font }) {
    const { width, height } = aspectRatio(format);
    const backgroundStyle = background ? `; background: ${safeValues().sanitizeBackground(background)}` : '';
    const fontStyle = font ? `; font-family: ${fontStack(font)}` : '';
    const ratio = `${roundTwoDecimals(width)} / ${roundTwoDecimals(height)}`;
    const style = `aspect-ratio: ${ratio}; --ui-mini-sheet-ratio: ${ratio}${backgroundStyle}${fontStyle}`;
    const art = svg ? `<img class="mini-sheet-art" alt="" src="${escapeAttribute(artDataUri(svg))}">` : '';
    const textLayer = texts ? textLayerMarkup(svg, texts, fields) : '';
    return `<div class="ui-slip mini-sheet-slip"><div class="mini-sheet" style="${escapeAttribute(style)}">${art}${textLayer}</div></div>`;
  }

  /**
   * Writes the texts into the lines of a rendered miniature sheet.
   * @param {ParentNode} root Container of the rendered sheet.
   * @param {Object<string, string>} texts Text per field id.
   */
  function updateTexts(root, texts) {
    root.querySelectorAll('.mini-sheet-line[data-field]').forEach((line) => {
      line.textContent = texts[line.dataset.field] || '';
    });
  }

  const api = { aspectRatio, textZones, fontStack, render, updateTexts };

  if (isCommonJs) module.exports = api;
  else root.MiniSheet = api;
})(typeof window !== 'undefined' ? window : globalThis);
