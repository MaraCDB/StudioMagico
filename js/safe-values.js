(function (root) {
  /**
   * Escapes a value so it can be placed inside a CSS selector, for example
   * inside a quoted attribute value. Uses CSS.escape when the browser has it.
   * @param {*} value any value, converted to a string
   * @returns {string} the escaped value
   */
  function escapeSelectorValue(value) {
    const text = String(value);
    if (root.CSS && typeof root.CSS.escape === 'function') return root.CSS.escape(text);
    return text.replace(/[^A-Za-z0-9_-]/g, character => '\\' + character);
  }

  const defaultBackground = '#FFF8F0';
  const hexColorPattern = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  const colorFunctionPattern = /^(?:rgba?|hsla?)\([0-9\s.,%]+\)$/i;
  const namedColorPattern = /^[a-z]+$/i;
  const gradientPattern = /^(?:linear|radial|conic)-gradient\(([A-Za-z0-9 #%.,()+-]*)\)$/i;
  const innerFunctionPattern = /[A-Za-z-]+\s*\(/g;
  const maxBackgroundLength = 512;
  const allowedInnerFunctionPattern = /^(?:rgba?|hsla?)\($/i;

  function hasBalancedParentheses(text) {
    let depth = 0;
    for (const character of text) {
      if (character === '(') depth += 1;
      else if (character === ')') depth -= 1;
      if (depth < 0) return false;
    }
    return depth === 0;
  }

  function isSafeGradient(value) {
    const match = gradientPattern.exec(value);
    if (!match || !hasBalancedParentheses(match[1])) return false;
    const innerFunctions = match[1].match(innerFunctionPattern) || [];
    return innerFunctions.every(name => allowedInnerFunctionPattern.test(name.replace(/\s+/g, '')));
  }

  /**
   * Returns a CSS background value only when it matches the allow-list: a hex colour,
   * rgb()/rgba()/hsl()/hsla() with numeric arguments, a named colour, or a
   * linear/radial/conic gradient made only of colours, numbers and those colour functions.
   * @param {*} value the background read from storage or composed by the app
   * @param {*} [fallback='#FFF8F0'] returned when the value is not allowed
   * @returns {*} the trimmed value when allowed, otherwise the fallback
   */
  function sanitizeBackground(value, fallback = defaultBackground) {
    if (typeof value !== 'string') return fallback;
    const candidate = value.trim();
    if (candidate.length > maxBackgroundLength) return fallback;
    const allowed = hexColorPattern.test(candidate)
      || colorFunctionPattern.test(candidate)
      || namedColorPattern.test(candidate)
      || isSafeGradient(candidate);
    return allowed ? candidate : fallback;
  }

  const defaultFontFamily = 'Baloo 2';
  const allowedFontFamilies = ['Baloo 2', 'Patrick Hand', 'Caveat', 'Schoolbell', 'Fredoka One', 'Bangers',
    'Permanent Marker', 'Pacifico', 'Princess Sofia', 'Sarina', 'Quicksand'];

  /**
   * Returns the font family only when it is one of the fonts the app offers.
   * @param {*} value the font name read from storage or chosen by the user
   * @param {*} [fallback='Baloo 2'] returned when the value is not allowed
   * @returns {*} the value when allowed, otherwise the fallback
   */
  function sanitizeFontFamily(value, fallback = defaultFontFamily) {
    return allowedFontFamilies.includes(value) ? value : fallback;
  }

  const svgNamespace = 'http://www.w3.org/2000/svg';
  const elementNodeType = 1;
  const textNodeType = 3;
  const allowedSvgTags = new Set(['svg', 'g', 'defs', 'rect', 'circle', 'ellipse', 'line', 'polygon', 'path',
    'text', 'linearGradient', 'radialGradient', 'stop', 'image']);
  const allowedSvgAttributes = new Set(['class', 'id', 'viewBox', 'preserveAspectRatio', 'transform', 'opacity',
    'x', 'y', 'width', 'height', 'r', 'rx', 'ry', 'cx', 'cy', 'x1', 'y1', 'x2', 'y2', 'd', 'points', 'offset',
    'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stop-color',
    'font-family', 'font-size', 'font-weight', 'text-anchor', 'data-text-zone']);
  const urlReferencePattern = /url\s*\(/i;
  const localReferencePattern = /^url\(#[A-Za-z0-9_-]+\)$/;
  const rasterDataUriPattern = /^data:image\/(?:png|jpeg|gif|webp);base64,/i;

  function isSafeSvgAttribute(tagName, name, value) {
    if (tagName === 'image' && name === 'href') return rasterDataUriPattern.test(value);
    if (!allowedSvgAttributes.has(name) || value.includes('\\')) return false;
    return !urlReferencePattern.test(value) || localReferencePattern.test(value.trim());
  }

  function copySafeSvgNode(sourceNode, targetDocument) {
    if (sourceNode.nodeType === textNodeType) return targetDocument.createTextNode(sourceNode.nodeValue);
    const isAllowedElement = sourceNode.nodeType === elementNodeType
      && sourceNode.namespaceURI === svgNamespace
      && allowedSvgTags.has(sourceNode.localName);
    if (!isAllowedElement) return null;
    const copy = targetDocument.createElementNS(svgNamespace, sourceNode.localName);
    for (const attribute of sourceNode.attributes) {
      if (isSafeSvgAttribute(sourceNode.localName, attribute.name, attribute.value)) {
        copy.setAttribute(attribute.name, attribute.value);
      }
    }
    for (const child of sourceNode.childNodes) {
      const childCopy = copySafeSvgNode(child, targetDocument);
      if (childCopy) copy.appendChild(childCopy);
    }
    return copy;
  }

  /**
   * Rebuilds untrusted svg markup as a detached svg element made only of drawing tags and
   * attributes: no scripts, event handlers, styles, links or external references. Raster images
   * are kept only as base64 data URIs. The markup is parsed inside an inert template.
   * @param {*} markup the svg markup read from storage or a template
   * @param {Document} targetDocument the document that will own the element
   * @returns {SVGSVGElement|null} the rebuilt svg, or null when the markup has no svg root
   */
  function buildSafeSvg(markup, targetDocument) {
    if (typeof markup !== 'string' || !markup.trim()) return null;
    const inertHolder = targetDocument.createElement('template');
    inertHolder.innerHTML = markup;
    const sourceRoot = inertHolder.content.firstElementChild;
    if (!sourceRoot || sourceRoot.localName !== 'svg') return null;
    return copySafeSvgNode(sourceRoot, targetDocument);
  }

  /**
   * Tells whether a value is a base64 raster image data URI (png, jpeg, gif or webp).
   * @param {*} value any value
   * @returns {boolean} true for a safe raster data URI
   */
  function isSafeRasterDataUri(value) {
    return typeof value === 'string' && rasterDataUriPattern.test(value);
  }

  /**
   * Tells whether a value is allowed as a shape fill or stroke: 'none' or a hex colour.
   * @param {*} value any value
   * @returns {boolean} true for 'none' or a #hex colour
   */
  function isSafeShapeColor(value) {
    return value === 'none' || (typeof value === 'string' && hexColorPattern.test(value));
  }

  const api = { escapeSelectorValue, sanitizeBackground, sanitizeFontFamily, buildSafeSvg, isSafeRasterDataUri, isSafeShapeColor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SafeValues = api;
})(typeof window !== 'undefined' ? window : globalThis);
