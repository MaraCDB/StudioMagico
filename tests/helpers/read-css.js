const fs = require('fs');
const path = require('path');

/**
 * Reads css/<name>.css with block comments removed.
 * @param {string} name Stylesheet name without extension.
 * @returns {string} The stylesheet source.
 */
function readCss(name) {
  return fs
    .readFileSync(path.join(__dirname, '..', '..', 'css', `${name}.css`), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
}

module.exports = { readCss };
