const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const OUTPUT_DIR = path.resolve(__dirname, '..', 'theme_art', 'test');

const GARLAND_COLORS = ['#e91e63', '#2196f3', '#ffc107', '#4caf50', '#9c27b0', '#ff5722'];

function garlandTriangles() {
  const triangleCount = 12;
  const slotWidth = 3000 / triangleCount;
  return Array.from({ length: triangleCount }, (_, index) => {
    const left = index * slotWidth + 30;
    const right = (index + 1) * slotWidth - 30;
    const middle = (left + right) / 2;
    return `<polygon points="${left},150 ${right},150 ${middle},650" fill="${GARLAND_COLORS[index % GARLAND_COLORS.length]}"/>`;
  }).join('');
}

const PIECE_SHAPES = {
  hero: { width: 2000, height: 2000, body: '<circle cx="1000" cy="1000" r="900" fill="#f06292"/>' },
  sidekick: { width: 1400, height: 1400, body: '<circle cx="700" cy="700" r="600" fill="#42a5f5"/>' },
  garland: { width: 3000, height: 750, body: garlandTriangles() },
  tall: { width: 700, height: 2100, body: '<rect x="100" y="100" width="500" height="1900" rx="250" fill="#f48fb1"/>' },
  corner: { width: 1000, height: 1000, body: '<path d="M60 60 L960 60 A900 900 0 0 1 60 960 Z" fill="#7e57c2"/>' },
  'scatter-1': {
    width: 400,
    height: 400,
    body: '<polygon points="200,30 245,150 370,155 272,235 305,360 200,290 95,360 128,235 30,155 155,150" fill="#fdd835"/>',
  },
  'scatter-2': { width: 400, height: 400, body: '<circle cx="200" cy="200" r="150" fill="#ef5350"/>' },
  'scatter-3': { width: 400, height: 400, body: '<rect x="80" y="80" width="240" height="240" fill="#26a69a"/>' },
  ground: { width: 3000, height: 500, body: '<rect x="40" y="150" width="2920" height="310" rx="60" fill="#66bb6a"/>' },
};

async function makeTestKit() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  for (const [name, { width, height, body }] of Object.entries(PIECE_SHAPES)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(path.join(OUTPUT_DIR, `${name}.png`));
    console.log(`Creato ${name}.png (${width}x${height})`);
  }
}

makeTestKit().catch((error) => {
  console.error(`Errore: ${error.message}`);
  process.exitCode = 1;
});
