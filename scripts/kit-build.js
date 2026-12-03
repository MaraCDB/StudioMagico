const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const WEBP_QUALITY = 85;
const KIT_ID_PATTERN = /^[a-z0-9-]+$/;
const READY_FILE_PATTERN = /window\.THEME_KITS_READY\s*=\s*(\[[^\]]*\])/;

const PIECE_SPECS = {
  hero: { minWidth: 0, minHeight: 0, minLongSide: 2000, required: true, maxLongSide: 1600 },
  sidekick: { minWidth: 0, minHeight: 0, minLongSide: 1400, required: true, maxLongSide: 1200 },
  garland: { minWidth: 3000, minHeight: 750, required: true, maxLongSide: 2400 },
  tall: { minWidth: 700, minHeight: 2100, required: true, maxLongSide: 1600 },
  corner: { minWidth: 1000, minHeight: 1000, required: true, maxLongSide: 1000 },
  'scatter-1': { minWidth: 400, minHeight: 400, required: true, maxLongSide: 400 },
  'scatter-2': { minWidth: 400, minHeight: 400, required: true, maxLongSide: 400 },
  'scatter-3': { minWidth: 400, minHeight: 400, required: true, maxLongSide: 400 },
  ground: { minWidth: 3000, minHeight: 500, required: false, maxLongSide: 2400 },
};

/**
 * Validates one theme piece against its spec.
 * @param {{name: string, width: number, height: number, hasAlpha: boolean, cornersTransparent: boolean}} piece
 * @returns {string[]} Italian error messages, empty when the piece is valid.
 */
function checkPiece({ name, width, height, hasAlpha, cornersTransparent }) {
  const spec = PIECE_SPECS[name];
  if (!spec) {
    return [`nome "${name}" non valido (nomi ammessi: ${Object.keys(PIECE_SPECS).join(', ')})`];
  }
  const errors = [];
  if (spec.minLongSide && Math.max(width, height) < spec.minLongSide) {
    errors.push(`lato lungo minimo ${spec.minLongSide} px (trovato ${Math.max(width, height)})`);
  }
  if (width < spec.minWidth) {
    errors.push(`larghezza minima ${spec.minWidth} px (trovata ${width})`);
  }
  if (height < spec.minHeight) {
    errors.push(`altezza minima ${spec.minHeight} px (trovata ${height})`);
  }
  if (!hasAlpha) {
    errors.push('manca lo sfondo trasparente (canale alfa assente)');
  } else if (!cornersTransparent) {
    errors.push('i 4 angoli devono essere trasparenti');
  }
  return errors;
}

/**
 * Tells whether every required piece is present and error free.
 * @param {{name: string, errors: string[]}[]} results
 * @returns {boolean}
 */
function isKitReady(results) {
  return Object.keys(PIECE_SPECS)
    .filter((name) => PIECE_SPECS[name].required)
    .every((name) => {
      const result = results.find((entry) => entry.name === name);
      return Boolean(result) && result.errors.length === 0;
    });
}

/**
 * Renders the content of js/theme-kits-ready.js.
 * @param {string[]} ids ready kit ids
 * @returns {string}
 */
function renderReadyFile(ids) {
  return `window.THEME_KITS_READY = ${JSON.stringify(ids)};\n`;
}

async function inspectPng(filePath) {
  const { data, info } = await sharp(filePath).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const alphaAt = (x, y) => data[(y * width + x) * channels + channels - 1];
  const metadata = await sharp(filePath).metadata();
  const cornersTransparent = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ].every(([x, y]) => alphaAt(x, y) === 0);
  return { width, height, hasAlpha: Boolean(metadata.hasAlpha), cornersTransparent };
}

/**
 * Checks every PNG piece of a kit and converts the valid ones to WebP.
 * @param {string} id kit id, also the folder name under both roots
 * @param {{srcRoot: string, outRoot: string}} roots
 * @returns {Promise<{name: string, errors: string[]}[]>}
 */
async function buildKit(id, { srcRoot, outRoot }) {
  const srcDir = path.join(srcRoot, id);
  const outDir = path.join(outRoot, id);
  const presentNames = fs.existsSync(srcDir)
    ? fs.readdirSync(srcDir).filter((file) => file.toLowerCase().endsWith('.png')).map((file) => file.slice(0, -4))
    : [];
  const knownNames = Object.keys(PIECE_SPECS).filter(
    (name) => presentNames.includes(name) || PIECE_SPECS[name].required
  );
  const unknownNames = presentNames.filter((name) => !PIECE_SPECS[name]);
  const results = [];

  for (const name of [...knownNames, ...unknownNames]) {
    if (!presentNames.includes(name)) {
      results.push({ name, errors: [`file mancante: ${name}.png`] });
      continue;
    }
    const srcFile = path.join(srcDir, `${name}.png`);
    const errors = checkPiece({ name, ...(await inspectPng(srcFile)) });
    if (errors.length === 0) {
      const { maxLongSide } = PIECE_SPECS[name];
      fs.mkdirSync(outDir, { recursive: true });
      await sharp(srcFile)
        .resize({ width: maxLongSide, height: maxLongSide, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY })
        .toFile(path.join(outDir, `${name}.webp`));
    }
    results.push({ name, errors });
  }
  return results;
}

function readReadyIds(readyFilePath) {
  if (!fs.existsSync(readyFilePath)) return [];
  const match = READY_FILE_PATTERN.exec(fs.readFileSync(readyFilePath, 'utf8'));
  return match ? JSON.parse(match[1]) : [];
}

async function runCli(argv) {
  const projectRoot = path.resolve(__dirname, '..');
  const srcRoot = path.join(projectRoot, 'theme_art');
  const outRoot = path.join(projectRoot, 'assets', 'themes');
  const readyFilePath = path.join(projectRoot, 'js', 'theme-kits-ready.js');
  const ids = argv.length > 0
    ? argv
    : fs.readdirSync(srcRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);

  if (ids.length === 0 || ids.some((id) => !KIT_ID_PATTERN.test(id))) {
    console.error('Uso: node scripts/kit-build.js <id-kit> [<id-kit> ...] (id: lettere minuscole, numeri, trattini)');
    return 1;
  }

  const readyIds = new Set(readReadyIds(readyFilePath));
  let allReady = true;
  for (const id of ids) {
    console.log(`Kit ${id}`);
    const results = await buildKit(id, { srcRoot, outRoot });
    results.forEach(({ name, errors }) => {
      if (errors.length === 0) console.log(`OK ${name}`);
      else errors.forEach((message) => console.log(`ERRORE ${name}: ${message}`));
    });
    if (isKitReady(results)) readyIds.add(id);
    else allReady = false;
  }
  readyIds.delete('test');
  fs.writeFileSync(readyFilePath, renderReadyFile([...readyIds]));
  return allReady ? 0 : 1;
}

if (require.main === module) {
  runCli(process.argv.slice(2)).then(
    (exitCode) => {
      process.exitCode = exitCode;
    },
    (error) => {
      console.error(`Errore: ${error.message}`);
      process.exitCode = 1;
    }
  );
}

module.exports = { PIECE_SPECS, checkPiece, isKitReady, renderReadyFile, buildKit };
