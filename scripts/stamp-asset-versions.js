const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const INDEX_HTML_PATH = path.join(PROJECT_ROOT, 'index.html');
const HASH_LENGTH = 8;
const LOCAL_ASSET_REFERENCE_PATTERN = /(\s(?:src|href)=")(?!(?:[a-z]+:)?\/\/)([^"?#]+\.(?:css|js))(?:\?[^"]*)?(")/gi;

/**
 * Returns the version of an asset: the first 8 hex characters of the SHA-256 of its content,
 * with line endings normalized to LF so a Windows checkout hashes like the file GitHub Pages serves.
 * @param {string} content
 * @returns {string}
 */
function hashAssetContent(content) {
  const normalizedContent = content.replace(/\r\n/g, '\n');
  return crypto.createHash('sha256').update(normalizedContent).digest('hex').slice(0, HASH_LENGTH);
}

/**
 * Lists the local CSS and JS references of an HTML page with the version they carry (null when missing).
 * @param {string} html
 * @returns {{assetPath: string, version: string | null}[]}
 */
function listLocalAssetReferences(html) {
  return [...html.matchAll(LOCAL_ASSET_REFERENCE_PATTERN)].map((match) => {
    const versionMatch = /[?&]v=([^&"]*)/.exec(match[0]);
    return { assetPath: match[2], version: versionMatch ? versionMatch[1] : null };
  });
}

/**
 * Rewrites every local CSS and JS reference of an HTML page as `path?v=<content hash>`.
 * @param {string} html
 * @param {(assetPath: string) => string} readAsset returns the content of a project-relative asset path
 * @returns {string}
 */
function stampAssetVersions(html, readAsset) {
  return html.replace(
    LOCAL_ASSET_REFERENCE_PATTERN,
    (_, attributeStart, assetPath, attributeEnd) =>
      `${attributeStart}${assetPath}?v=${hashAssetContent(readAsset(assetPath))}${attributeEnd}`,
  );
}

/**
 * Reads a project-relative asset path from the repository.
 * @param {string} assetPath
 * @returns {string}
 */
function readProjectAsset(assetPath) {
  return fs.readFileSync(path.join(PROJECT_ROOT, assetPath), 'utf8');
}

if (require.main === module) {
  const currentHtml = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const stampedHtml = stampAssetVersions(currentHtml, readProjectAsset);
  if (stampedHtml === currentHtml) {
    console.log('index.html: asset versions already up to date');
  } else {
    fs.writeFileSync(INDEX_HTML_PATH, stampedHtml);
    console.log('index.html: asset versions updated');
  }
}

module.exports = { hashAssetContent, listLocalAssetReferences, stampAssetVersions, readProjectAsset, INDEX_HTML_PATH };
