const fs = require('fs');
const {
  hashAssetContent,
  listLocalAssetReferences,
  stampAssetVersions,
  readProjectAsset,
  INDEX_HTML_PATH,
} = require('../scripts/stamp-asset-versions');

const indexHtml = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
const indexReferences = listLocalAssetReferences(indexHtml);

describe('index.html asset versions', () => {
  test('every local stylesheet and script of index.html is a versioned reference', () => {
    const scriptSources = [...indexHtml.matchAll(/<script\b[^>]*\ssrc="([^"]+)"/g)].map((match) => match[1]);
    const stylesheetHrefs = [...indexHtml.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*\shref="([^"]+)"/g)].map(
      (match) => match[1],
    );
    const localAssetPaths = [...scriptSources, ...stylesheetHrefs]
      .filter((source) => !/^(https?:)?\/\//.test(source))
      .map((source) => source.replace(/[?#].*$/, ''));
    expect(localAssetPaths.length).toBeGreaterThan(0);
    expect(indexReferences.map(({ assetPath }) => assetPath).sort()).toEqual(localAssetPaths.sort());
  });

  test.each(indexReferences.map(({ assetPath, version }) => [assetPath, version]))(
    '%s carries the hash of its content (run `npm run stamp` when this fails)',
    (assetPath, version) => {
      expect(version).toBe(hashAssetContent(readProjectAsset(assetPath)));
    },
  );
});

describe('hashAssetContent', () => {
  test('ignores CRLF versus LF line endings', () => {
    expect(hashAssetContent('a\r\nb\r\n')).toBe(hashAssetContent('a\nb\n'));
  });

  test('changes when the content changes', () => {
    expect(hashAssetContent('body { color: red; }')).not.toBe(hashAssetContent('body { color: blue; }'));
  });

  test('is 8 lowercase hex characters', () => {
    expect(hashAssetContent('x')).toMatch(/^[0-9a-f]{8}$/);
  });
});

describe('stampAssetVersions', () => {
  const assetContents = { 'css/a.css': 'a {}', 'js/b.js': 'let b;' };
  const readFakeAsset = (assetPath) => assetContents[assetPath];
  const pageHtml = [
    '<link rel="stylesheet" href="css/a.css?v=deadbeef" />',
    '<script src="js/b.js"></script>',
    '<script src="https://cdn.example.com/lib.js"></script>',
    '<link rel="stylesheet" href="//fonts.example.com/font.css" />',
    '<link rel="icon" href="img/icon.png" />',
  ].join('\n');

  test('replaces stale and missing versions with the content hash', () => {
    const stampedHtml = stampAssetVersions(pageHtml, readFakeAsset);
    expect(listLocalAssetReferences(stampedHtml)).toEqual([
      { assetPath: 'css/a.css', version: hashAssetContent('a {}') },
      { assetPath: 'js/b.js', version: hashAssetContent('let b;') },
    ]);
  });

  test('leaves external references and other assets untouched', () => {
    const stampedHtml = stampAssetVersions(pageHtml, readFakeAsset);
    expect(stampedHtml).toContain('<script src="https://cdn.example.com/lib.js"></script>');
    expect(stampedHtml).toContain('href="//fonts.example.com/font.css"');
    expect(stampedHtml).toContain('href="img/icon.png"');
  });

  test('is idempotent', () => {
    const stampedOnce = stampAssetVersions(pageHtml, readFakeAsset);
    expect(stampAssetVersions(stampedOnce, readFakeAsset)).toBe(stampedOnce);
  });

  test('keeps CRLF line endings of the page', () => {
    const crlfHtml = '<script src="js/b.js"></script>\r\n<link rel="stylesheet" href="css/a.css" />\r\n';
    expect(stampAssetVersions(crlfHtml, readFakeAsset).split('\r\n')).toHaveLength(3);
  });
});
