const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/21-nutrition-progress.js'), 'utf8');

function loadModule(foodEntries = []) {
  const window = {};
  const context = {
    window,
    state: { foodEntries },
    $: () => null,
    dateKey: () => '2026-12-01',
    console,
    Date,
    Math,
    Map,
    Set
  };
  vm.runInNewContext(source, context, { filename: '21-nutrition-progress.js' });
  return window;
}

test('nutrition module publishes the public functions consumed by other scripts', () => {
  const api = loadModule();
  for (const name of [
    'nutritionProgressRange',
    'isValidNutritionEntry',
    'getNutritionDailyData',
    'renderNutritionOverview',
    'renderNutritionProgress',
    'nutritionReportData',
    'renderNutritionExtended',
    'downloadNutritionReport',
    'printNutritionReport'
  ]) {
    assert.equal(typeof api[name], 'function', name + ' must be available globally');
  }
});

test('nutrition entry validation rejects malformed dates and negative/non-numeric values', () => {
  const api = loadModule();
  assert.equal(api.isValidNutritionEntry({ date: '2026-12-01', protein: 12 }), true);
  assert.equal(api.isValidNutritionEntry({ date: '01/12/2026', protein: 12 }), false);
  assert.equal(api.isValidNutritionEntry({ date: '2026-12-01', kcal: -1 }), false);
  assert.equal(api.isValidNutritionEntry({ date: '2026-12-01', fat: 'not-a-number' }), false);
  assert.equal(api.isValidNutritionEntry(null), false);
});

test('daily nutrition aggregation preserves totals and ignores invalid entries', () => {
  const api = loadModule([
    { date: '2026-12-01', kcal: 500, protein: 30, carbs: 60, fat: 12 },
    { date: '2026-12-01', kcal: 250, protein: 15, carbs: 30, fat: 6 },
    { date: '2026-11-30', kcal: 900, protein: 40, carbs: 100, fat: 20 },
    { date: '01/12/2026', kcal: 1000, protein: 50, carbs: 100, fat: 30 }
  ]);
  assert.deepEqual(
    JSON.parse(JSON.stringify(api.getNutritionDailyData('2026-12-01', '2026-12-01'))),
    [{ date: '2026-12-01', items: 2, k: 750, p: 45, c: 90, f: 18 }]
  );
});
