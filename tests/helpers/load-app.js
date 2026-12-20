const fs = require('fs');
const path = require('path');
const { TextEncoder, TextDecoder } = require('util');

Object.assign(global, { TextEncoder, TextDecoder });

const { JSDOM } = require('jsdom');

const projectRoot = path.resolve(__dirname, '..', '..');
const indexHtmlPath = path.join(projectRoot, 'index.html');
const readyKitsScriptPath = 'js/theme-kits-ready.js';
const mobileMaxWidth = 760;
const mobileLandscapeMaxHeight = 500;
const mediaTermPattern = /^\(\s*([a-z-]+)\s*:\s*([a-z0-9.-]+)\s*\)$/i;
const pixelValuePattern = /^(\d+(?:\.\d+)?)px$/i;

function readLocalScriptPaths(html) {
  const scriptSources = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((match) => match[1]);
  return scriptSources
    .filter((source) => !/^(https?:)?\/\//.test(source))
    .map((source) => source.replace(/[?#].*$/, ''));
}

function parsePixels(query, value) {
  const match = pixelValuePattern.exec(value);
  if (!match) {
    throw new Error(`Unsupported media query value "${value}" in "${query}"`);
  }
  return parseFloat(match[1]);
}

function isMobileViewport(width, height) {
  return width <= mobileMaxWidth || (width > height && height <= mobileLandscapeMaxHeight);
}

function evaluateMediaTerm(query, term, width, height) {
  const match = mediaTermPattern.exec(term);
  if (!match) {
    throw new Error(`Unsupported media query syntax "${term}" in "${query}"`);
  }
  const feature = match[1].toLowerCase();
  const value = match[2].toLowerCase();
  const coarse = isMobileViewport(width, height);
  switch (feature) {
    case 'max-width':
      return width <= parsePixels(query, value);
    case 'min-width':
      return width >= parsePixels(query, value);
    case 'max-height':
      return height <= parsePixels(query, value);
    case 'min-height':
      return height >= parsePixels(query, value);
    case 'orientation':
      if (value !== 'landscape' && value !== 'portrait') break;
      return value === (width > height ? 'landscape' : 'portrait');
    case 'pointer':
      if (value !== 'coarse' && value !== 'fine') break;
      return (value === 'coarse') === coarse;
    case 'hover':
      if (value !== 'hover' && value !== 'none') break;
      return (value === 'none') === coarse;
    default:
      throw new Error(`Unsupported media feature "${feature}" in "${query}"`);
  }
  throw new Error(`Unsupported media query value "${value}" in "${query}"`);
}

/**
 * Evaluates a media query against a viewport. Commas are OR, `and` is AND.
 * Supports px max/min-width/height, orientation, pointer and hover; throws on anything else.
 * A coarse pointer (and no hover) means the mobile breakpoint matches.
 * @param {string} query
 * @param {number} width
 * @param {number} height
 * @returns {boolean}
 */
function evaluateMediaQuery(query, width, height) {
  return query.split(',').some((group) =>
    group
      .trim()
      .split(/\s+and\s+/i)
      .every((term) => evaluateMediaTerm(query, term.trim(), width, height))
  );
}

function installMatchMedia(window, width, height) {
  window.matchMedia = (query) => ({
    matches: evaluateMediaQuery(query, width, height),
    media: query,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {
      return false;
    },
  });
}

/**
 * Creates the jsdom window for index.html without running the app scripts.
 * jsdom's own asynchronous DOMContentLoaded is swallowed so the app boots only once, from bootApp.
 * @param {{width?: number, height?: number}} [options]
 * @returns {Window}
 */
function createAppWindow({ width = 1280, height = 800 } = {}) {
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const { window } = new JSDOM(html, {
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    url: 'http://localhost/',
  });
  window.innerWidth = width;
  window.innerHeight = height;
  installMatchMedia(window, width, height);
  window.scrollTo = () => {};
  window.document.addEventListener('DOMContentLoaded', (event) => {
    if (event.isTrusted) {
      event.stopImmediatePropagation();
    }
  });
  return window;
}

/**
 * Runs the local scripts of index.html in page order, then fires DOMContentLoaded.
 * With onError every error reaches it; without it the first error is thrown after the boot.
 * @param {Window} window
 * @param {((error: unknown) => void) | null} [onError]
 */
function bootApp(window, onError = null) {
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  const appSource = readLocalScriptPaths(html)
    .map((scriptPath) => (scriptPath === readyKitsScriptPath
      ? 'window.THEME_KITS_READY = [];'
      : fs.readFileSync(path.join(projectRoot, scriptPath), 'utf8')))
    .join('\n;\n');
  const bootErrors = [];
  const reportError = (error) => {
    if (onError) {
      onError(error);
      return;
    }
    bootErrors.push(error);
  };
  const handleWindowError = (event) => {
    event.preventDefault();
    reportError(event.error || new Error(event.message));
  };
  window.addEventListener('error', handleWindowError);
  try {
    window.eval(appSource);
  } catch (error) {
    reportError(error);
  }
  window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
  if (!onError) {
    window.removeEventListener('error', handleWindowError);
    if (bootErrors.length > 0) {
      throw bootErrors[0];
    }
  }
}

/**
 * Boots index.html in jsdom: local scripts run in page order, then DOMContentLoaded fires.
 * matchMedia is stubbed from width/height; the mobile breakpoint is
 * (max-width: 760px), (orientation: landscape) and (max-height: 500px).
 * @param {{width?: number, height?: number, onError?: ((error: unknown) => void) | null}} [options]
 * @returns {{window: Window, document: Document, editor: object, tools: object}}
 */
function loadApp({ width = 1280, height = 800, onError = null } = {}) {
  const window = createAppWindow({ width, height });
  bootApp(window, onError);
  return { window, document: window.document, editor: window.editor, tools: window.tools };
}

module.exports = { loadApp, createAppWindow, bootApp, evaluateMediaQuery };
