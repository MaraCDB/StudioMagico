(function (root) {
  const minimumScale = 0.05;

  /**
   * Scale that fits the sheet inside the stage, never above 1 and never below 0.05.
   * @param {{width: number, height: number}} stage
   * @param {{width: number, height: number}} sheet
   * @param {number} [padding]
   * @returns {number}
   */
  function computeFitScale(stage, sheet, padding = 16) {
    const widthScale = (stage.width - 2 * padding) / sheet.width;
    const heightScale = (stage.height - 2 * padding) / sheet.height;
    return Math.max(minimumScale, Math.min(1, widthScale, heightScale));
  }

  /**
   * View that centers the scaled sheet inside the stage.
   * @param {{width: number, height: number}} stage
   * @param {{width: number, height: number}} sheet
   * @param {number} scale
   * @returns {{scale: number, x: number, y: number}}
   */
  function centerView(stage, sheet, scale) {
    return {
      scale,
      x: (stage.width - sheet.width * scale) / 2,
      y: (stage.height - sheet.height * scale) / 2,
    };
  }

  const api = { computeFitScale, centerView };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ZoomMath = api;
})(typeof window !== 'undefined' ? window : globalThis);
