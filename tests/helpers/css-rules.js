/**
 * Returns the content of the first block opened by an at-rule.
 * @param {string} css Stylesheet source.
 * @param {string} query At-rule prelude, for example '@media (pointer: fine)'.
 * @returns {string} The block content, or '' when the at-rule is missing.
 */
function mediaBlock(css, query) {
  const start = css.indexOf(query);
  if (start === -1) return '';
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    if (css[index] === '}') depth -= 1;
    if (depth === 0) return css.slice(open + 1, index);
  }
  return '';
}

/**
 * Joins the declarations of every rule whose selector list contains a selector.
 * @param {string} css Stylesheet source.
 * @param {string} selector One selector of the list, without commas.
 * @returns {string} The declarations, or '' when no rule matches.
 */
function ruleBody(css, selector) {
  return css
    .split('}')
    .map((chunk) => chunk.split('{'))
    .filter((parts) => parts.length >= 2)
    .filter((parts) => parts[parts.length - 2].split(',').some((part) => part.trim() === selector))
    .map((parts) => parts[parts.length - 1])
    .join(' ');
}

module.exports = { mediaBlock, ruleBody };
