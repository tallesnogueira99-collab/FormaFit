const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const localPath = value => value.replace(/^\.\//, '').split(/[?#]/, 1)[0];

test('all local script and stylesheet references in index.html resolve', () => {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(match => localPath(match[1]));
  const styles = [...html.matchAll(/<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']([^"']+)["'][^>]*>/gi)].map(match => localPath(match[1]));
  for (const asset of [...scripts, ...styles]) {
    assert.ok(fs.existsSync(path.join(root, asset)), 'Missing asset referenced by index.html: ' + asset);
  }
});

test('every runtime JavaScript and CSS file is loaded exactly once', () => {
  const html = read('index.html');
  const scripts = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(match => localPath(match[1])).filter(file => file.startsWith('js/'));
  const styles = [...html.matchAll(/<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']([^"']+)["'][^>]*>/gi)].map(match => localPath(match[1])).filter(file => file.startsWith('styles/'));
  const diskScripts = fs.readdirSync(path.join(root, 'js')).filter(file => file.endsWith('.js')).map(file => 'js/' + file).sort();
  const diskStyles = fs.readdirSync(path.join(root, 'styles')).filter(file => file.endsWith('.css')).map(file => 'styles/' + file).sort();
  assert.deepEqual([...scripts].sort(), diskScripts, 'JavaScript files on disk must match the scripts loaded by index.html');
  assert.deepEqual([...styles].sort(), diskStyles, 'CSS files on disk must match the stylesheets loaded by index.html');
  assert.equal(new Set(scripts).size, scripts.length, 'A JavaScript file is loaded more than once');
  assert.equal(new Set(styles).size, styles.length, 'A stylesheet is loaded more than once');
});

test('service worker precaches every runtime script and stylesheet', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  const coreMatch = sw.match(/const CORE\s*=\s*(\[[\s\S]*?\]);/);
  assert.ok(coreMatch, 'Could not locate the CORE asset list in sw.js');
  const core = new Set(JSON.parse(coreMatch[1]).map(localPath));
  const runtimeAssets = [
    ...[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(match => localPath(match[1])),
    ...[...html.matchAll(/<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']([^"']+)["'][^>]*>/gi)].map(match => localPath(match[1]))
  ].filter(file => file.startsWith('js/') || file.startsWith('styles/'));
  for (const asset of runtimeAssets) assert.ok(core.has(asset), 'Runtime asset missing from service-worker CORE: ' + asset);
});

test('classic scripts retain deterministic HTML order (no async/defer)', () => {
  const html = read('index.html');
  const tags = [...html.matchAll(/<script\b[^>]*\bsrc=["'][^"']+["'][^>]*>/gi)].map(match => match[0]);
  for (const tag of tags) {
    assert.doesNotMatch(tag, /\b(?:async|defer)\b/i, 'Classic script loading order must remain synchronous: ' + tag);
  }
});

test('nutrition progress module loads before the core and is available to legacy consumers', () => {
  const html = read('index.html');
  const nutrition = html.indexOf('./js/21-nutrition-progress.js');
  const core = html.indexOf('./js/02-inline-script-02.js');
  assert.ok(nutrition >= 0 && core >= 0 && nutrition < core, 'Nutrition module must load before the core script');
  const moduleSource = read('js/21-nutrition-progress.js');
  for (const name of ['renderNutritionOverview', 'renderNutritionProgress', 'nutritionReportData', 'downloadNutritionReport', 'printNutritionReport']) {
    assert.ok(moduleSource.includes('window.' + name + '='), name + ' must be explicitly exported');
  }
});
