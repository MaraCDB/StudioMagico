/**
 * Finds pictographic emoji characters in a text.
 * @param {string} text Text to scan.
 * @returns {string[]} Every emoji match, empty when there is none.
 */
function findEmoji(text) {
  return text.match(/\p{Extended_Pictographic}/gu) || [];
}

module.exports = { findEmoji };
