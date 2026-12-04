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
  const innerFunctionPattern = /(?<![A-Za-z-])[A-Za-z-]+\s*\(/g;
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

  const api = { escapeSelectorValue, sanitizeBackground };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SafeValues = api;
})(typeof window !== 'undefined' ? window : globalThis);
