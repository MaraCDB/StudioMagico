const fs = require('fs');
const path = require('path');
const { TextEncoder, TextDecoder } = require('util');

Object.assign(global, { TextEncoder, TextDecoder });

const { JSDOM } = require('jsdom');

const projectRoot = path.resolve(__dirname, '..', '..');

function readLocalScriptPaths(html) {
  const scriptSources = [...html.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((match) => match[1]);
  return scriptSources.filter((source) => !/^(https?:)?\/\//.test(source));
}

function evaluateMediaQuery(query, width, height) {
  const conditions = [...query.matchAll(/\(([^)]+)\)/g)].map((match) => match[1].trim());
  return conditions.every((condition) => {
    const [feature, rawValue = ''] = condition.split(':').map((part) => part.trim());
    const value = rawValue.toLowerCase();
    const pixels = parseFloat(rawValue);
    switch (feature) {
      case 'max-width':
        return width <= pixels;
      case 'min-width':
        return width >= pixels;
      case 'max-height':
        return height <= pixels;
      case 'min-height':
        return height >= pixels;
      case 'orientation':
        return value === (width >= height ? 'landscape' : 'portrait');
      case 'pointer':
        return value === 'coarse';
      default:
        return false;
    }
  });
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
 * Boots index.html in jsdom: local scripts run in page order, then DOMContentLoaded fires.
 * @param {{width?: number, height?: number, onError?: ((error: unknown) => void) | null}} [options]
 * @returns {{window: Window, document: Document, editor: object, tools: object}}
 */
function loadApp({ width = 1280, height = 800, onError = null } = {}) {
  const html = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    runScripts: 'outside-only',
    pretendToBeVisual: true,
    url: 'http://localhost/',
  });
  const { window } = dom;
  window.innerWidth = width;
  window.innerHeight = height;
  installMatchMedia(window, width, height);

  const reportError = (error) => {
    if (onError) {
      onError(error);
      return;
    }
    throw error;
  };
  window.addEventListener('error', (event) => reportError(event.error || event.message));

  const appSource = readLocalScriptPaths(html)
    .map((scriptPath) => fs.readFileSync(path.join(projectRoot, scriptPath), 'utf8'))
    .join('\n;\n');
  try {
    window.eval(appSource);
  } catch (error) {
    reportError(error);
  }
  window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));

  return { window, document: window.document, editor: window.editor, tools: window.tools };
}

module.exports = { loadApp };
