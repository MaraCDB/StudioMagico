(function (root) {
  const KIT_FONT = 'Baloo 2';
  const SHARED_PHRASES = ['Auguri!', 'Sei invitato!', 'Grazie!', 'Evviva!', 'Bravo!'];
  const MIN_AGE = 1;
  const MAX_AGE = 99;
  const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';

  const BIRTHDAY_PALETTE = ['#FF6B9D', '#FFD93D', '#5BC0EB', '#9BE564', '#C77DFF'];
  const BIRTHDAY_BACKGROUND = 'linear-gradient(135deg, #FFE3EE 0%, #FFF6D6 100%)';

  const KITS = [
    {
      id: 'birthday',
      label: 'Compleanno',
      palette: BIRTHDAY_PALETTE,
      background: BIRTHDAY_BACKGROUND
    },
    {
      id: 'christmas',
      label: 'Natale',
      palette: ['#1E5F3F', '#2E7D5A', '#E63946', '#F4D35E', '#FFFFFF'],
      background: 'linear-gradient(135deg, #E4F3EA 0%, #FFF4D1 100%)'
    },
    {
      id: 'animals',
      label: 'Animali',
      palette: ['#FF9A3C', '#A8DCFF', '#C8F0D8', '#FFD93D', '#8B5E3C'],
      background: 'linear-gradient(135deg, #E6F4FF 0%, #FFEBCF 100%)'
    },
    {
      id: 'space',
      label: 'Spazio',
      palette: ['#0F1438', '#1A1F4E', '#7E3FA8', '#FFD93D', '#5BC0EB'],
      background: 'linear-gradient(135deg, #D9DCF7 0%, #EBDDF5 100%)'
    },
    {
      id: 'unicorn',
      label: 'Unicorno',
      palette: ['#FFB5D8', '#C77DFF', '#A8DCFF', '#FFFFFF', '#FFD93D'],
      background: 'linear-gradient(135deg, #FFE6F2 0%, #EBDDFF 100%)'
    },
    {
      id: 'test',
      label: 'Prova',
      palette: BIRTHDAY_PALETTE,
      background: BIRTHDAY_BACKGROUND
    }
  ].map((kit) => ({ ...kit, accent: kit.palette[0], font: KIT_FONT }));

  const EXTRA_PHRASES = {
    birthday: ['Buon compleanno!'],
    christmas: ['Buon Natale!']
  };

  function placement(piece, xPct, yPct, widthPct, rotation, z) {
    return { piece, xPct, yPct, widthPct, rotation, z };
  }

  const RECIPES = {
    invito: {
      viewBox: [800, 566],
      pieces: [
        placement('ground', 25, 97, 50, 0, 0),
        placement('garland', 50, 11, 96, 0, 1),
        placement('hero', 18, 75, 28, 0, 3),
        placement('sidekick', 36, 82.5, 18, 0, 4),
        placement('scatter-1', 8, 35, 8, -12, 2),
        placement('scatter-1', 51, 28, 5, 8, 2),
        placement('scatter-1', 45, 59, 6.5, -8, 2),
        placement('scatter-2', 47, 38, 6, 10, 2),
        placement('scatter-3', 96, 79, 5.5, 0, 2)
      ],
      frames: [{ frame: 'polaroid', xPct: 30, yPct: 50, widthPct: 27, rotation: 10 }],
      zones: [{ fields: ['festeggiato', 'quando', 'dove'], x: 440, y: 150, width: 320, height: 330 }],
      badge: { xPct: 88, yPct: 14, widthPct: 14 }
    },
    biglietto: {
      viewBox: [800, 533],
      pieces: [
        placement('ground', 25, 97, 50, 0, 0),
        placement('garland', 50, 11, 96, 0, 1),
        placement('hero', 18, 75, 28, 0, 3),
        placement('sidekick', 36, 82.5, 18, 0, 4),
        placement('scatter-1', 8, 35, 8, -12, 2),
        placement('scatter-1', 51, 28, 5, 8, 2),
        placement('scatter-1', 45, 59, 6.5, -8, 2),
        placement('scatter-2', 47, 38, 6, 10, 2),
        placement('scatter-3', 96, 79, 5.5, 0, 2)
      ],
      frames: [{ frame: 'polaroid', xPct: 30, yPct: 50, widthPct: 27, rotation: 10 }],
      zones: [{ fields: ['a_chi', 'messaggio', 'firma'], x: 440, y: 150, width: 320, height: 330 }],
      badge: { xPct: 88, yPct: 15, widthPct: 14 }
    },
    certificato: {
      viewBox: [566, 800],
      pieces: [
        placement('ground', 50, 98, 100, 0, 0),
        placement('garland', 49.8, 4.6, 95, 0, 1),
        placement('hero', 73.8, 81, 40, 0, 3),
        placement('sidekick', 51.7, 88.8, 28, 0, 4),
        placement('scatter-1', 53.4, 70.9, 8, -12, 2),
        placement('scatter-2', 92, 80, 8, 10, 2),
        placement('scatter-1', 61.6, 63.4, 12.4, 34, 5),
        placement('tall', 14, 74.1, 30, 0, 6)
      ],
      zones: [{ fields: ['premiato', 'motivazione', 'firmato_da'], x: 60, y: 150, width: 446, height: 300 }],
      badge: { xPct: 82, yPct: 64, widthPct: 16 }
    },
    segnalibro: {
      viewBox: [267, 800],
      pieces: [
        placement('ground', 50, 97, 100, 0, 0),
        placement('tall', 85, 61.2, 95, 0, 2),
        placement('sidekick', 31.8, 89.8, 56.8, 0, 3),
        placement('scatter-1', 33.6, 8, 22.3, -12, 1),
        placement('scatter-2', 67.7, 7.3, 19.7, 258.2, 1),
        placement('scatter-1', 36.8, 65, 22.2, 55.3, 4),
        placement('scatter-1', 22.3, 53.5, 30, -28.6, 5),
        placement('scatter-1', 23.6, 75.2, 17.1, 10.7, 6)
      ],
      zones: [{ fields: ['nome', 'frase'], x: 20, y: 120, width: 227, height: 220 }],
      badge: { xPct: 50, yPct: 8, widthPct: 30 }
    },
    striscione: {
      viewBox: [1200, 300],
      pieces: [
        placement('ground', 15, 98, 30, 0, 0),
        placement('garland', 77.4, 22.7, 52.6, 8.4, 1),
        placement('hero', 11, 60, 18, 0, 3),
        placement('sidekick', 20.9, 72.7, 11, 0, 4),
        placement('scatter-1', 32.4, 24.7, 4, -12, 2),
        placement('scatter-2', 90.6, 11.8, 5, -49, 2),
        placement('scatter-3', 88, 82.7, 4, -6, 2),
        placement('corner', 74.2, 89.8, 14.2, 0, 5),
        placement('scatter-1', 22.9, 19.3, 5.8, 16.5, 6),
        placement('scatter-1', 41.2, 14.9, 5, 23.7, 7)
      ],
      zones: [{ fields: ['principale', 'secondario'], x: 360, y: 120, width: 520, height: 150 }],
      badge: { xPct: 92, yPct: 50, widthPct: 10 }
    }
  };

  function readyKitIds() {
    return root.THEME_KITS_READY || [];
  }

  /**
   * Tells whether the page runs in kit test mode.
   * @param {string} search location query string
   * @returns {boolean}
   */
  function isTestMode(search) {
    return new URLSearchParams(search || '').get('kit') === 'test';
  }

  /**
   * Looks a kit up by id.
   * @param {string} id
   * @returns {object|null}
   */
  function getKit(id) {
    return KITS.find((kit) => kit.id === id) || null;
  }

  /**
   * Lists the kits the user can pick: ready kits in registry order, plus the test kit in test mode.
   * @param {string} [search] location query string, defaults to the current one
   * @returns {object[]}
   */
  function availableKits(search = root.location ? root.location.search : '') {
    const readyIds = readyKitIds();
    const testMode = isTestMode(search);
    return KITS.filter((kit) => (kit.id === 'test' ? testMode : readyIds.includes(kit.id)));
  }

  /**
   * Finds the available kit that replaces the old theme with the given name.
   * @param {string} nome old theme name
   * @param {string} [search] location query string
   * @returns {object|null}
   */
  function kitForThemeName(nome, search) {
    return availableKits(search).find((kit) => kit.label === nome) || null;
  }

  /**
   * Builds the asset path of a kit piece.
   * @param {string} kitId
   * @param {string} piece
   * @returns {string}
   */
  function pieceSrc(kitId, piece) {
    return `assets/themes/${kitId}/${piece}.webp`;
  }

  /**
   * Builds the runtime template object of a kit for a format. Its svg holds only the text zones.
   * @param {string} kitId
   * @param {string} tipo format id
   * @returns {{nome: string, kitId: string, background: string, coloreAccento: string, svg: string}|null}
   */
  function buildKitTemplate(kitId, tipo) {
    const kit = getKit(kitId);
    const recipe = RECIPES[tipo];
    if (!kit || !recipe) return null;
    const [width, height] = recipe.viewBox;
    const zoneRects = recipe.zones
      .map((zone) => `<rect data-text-zone="${zone.fields.join('|')}" x="${zone.x}" y="${zone.y}" width="${zone.width}" height="${zone.height}" rx="24" fill="#FFFFFF" opacity="0.42"/>`)
      .join('');
    return {
      nome: kit.label,
      kitId: kit.id,
      background: kit.background,
      coloreAccento: kit.accent,
      svg: `<svg xmlns="${SVG_NAMESPACE}" viewBox="0 0 ${width} ${height}" class="template-svg" preserveAspectRatio="none">${zoneRects}</svg>`
    };
  }

  /**
   * Builds the empty photo frames a format starts with.
   * @param {string} kitId
   * @param {string} tipo format id
   * @param {function(): string} makeId id generator
   * @returns {object[]}
   */
  function buildRecipeFrames(kitId, tipo, makeId) {
    const recipe = RECIPES[tipo];
    if (!getKit(kitId) || !recipe || !recipe.frames) return [];
    return recipe.frames.map((entry) => ({
      id: makeId(),
      src: null,
      aspect: 1,
      ...entry,
      fromRecipe: true
    }));
  }

  /**
   * Drops the recipe frames that are still empty and keeps the filled ones as plain photos.
   * @param {object[]} photos
   * @returns {object[]}
   */
  function releaseRecipeFrames(photos) {
    return (Array.isArray(photos) ? photos : [])
      .filter((photo) => !(photo.fromRecipe && !photo.src))
      .map((photo) => {
        if (!photo.fromRecipe) return photo;
        const released = { ...photo };
        delete released.fromRecipe;
        return released;
      });
  }

  /**
   * Builds the starting kit pieces of a format. The ground strip is skipped so the scene stands on the bottom edge.
   * @param {string} kitId
   * @param {string} tipo format id
   * @param {function(): string} makeId id generator
   * @returns {object[]}
   */
  function buildRecipePieces(kitId, tipo, makeId) {
    const recipe = RECIPES[tipo];
    if (!getKit(kitId) || !recipe) return [];
    return recipe.pieces
      .filter((entry) => entry.piece !== 'ground')
      .map((entry) => ({ id: makeId(), kitId, ...entry }));
  }

  /**
   * Lists the lettering phrases offered by a kit.
   * @param {string} kitId
   * @returns {string[]}
   */
  function letteringPresets(kitId) {
    if (!getKit(kitId)) return [];
    return [...SHARED_PHRASES, ...(EXTRA_PHRASES[kitId] || [])];
  }

  /**
   * Parses the age typed by the user.
   * @param {string} input
   * @returns {number|null} integer from 1 to 99, or null when the input is not valid
   */
  function parseAge(input) {
    const trimmed = String(input ?? '').trim();
    if (!/^\d+$/.test(trimmed)) return null;
    const age = Number(trimmed);
    return age >= MIN_AGE && age <= MAX_AGE ? age : null;
  }

  const api = {
    KITS,
    RECIPES,
    isTestMode,
    availableKits,
    getKit,
    kitForThemeName,
    pieceSrc,
    buildKitTemplate,
    buildRecipePieces,
    buildRecipeFrames,
    releaseRecipeFrames,
    letteringPresets,
    parseAge
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ThemeKits = api;
})(typeof window !== 'undefined' ? window : globalThis);
