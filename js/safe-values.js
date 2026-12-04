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

  const api = { escapeSelectorValue };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SafeValues = api;
})(typeof window !== 'undefined' ? window : globalThis);
