const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js/23-nutrition-cycles.js'), 'utf8');

function loadModule(overrides = {}) {
  const window = { confirm: () => true, alert: () => {} };
  const state = {
    foodEntries: [],
    nutritionCycles: [],
    nutritionDayStatus: {},
    targets: { kcal: 1900, protein: 130, carbs: 210, fat: 60 },
    profileData: { goal: 'fatloss' },
    progress: [],
    bioimpedance: [],
    sessionHistory: [],
    cardioSessions: [],
    ...overrides
  };
  const document = { readyState: 'loading', addEventListener() {} };
  const context = {
    window, document, state, Date, Math, JSON, Number, String, Object, Array, Map, Set,
    console, Blob: function () {}, URL: {}, dateKey: () => '2026-12-03',
    save: () => true,
    FOOD_DB: {}
  };
  vm.runInNewContext(source, context, { filename: '23-nutrition-cycles.js' });
  return { api: window.formaNutritionCycleAPI, state, window };
}

test('nutrition cycle module exposes analysis and lifecycle functions', () => {
  const { api } = loadModule();
  for (const name of ['aggregateDays', 'assess', 'classifyTarget', 'startCycle', 'finishCycle', 'render']) {
    assert.equal(typeof api[name], 'function', name + ' must be available');
  }
});

test('daily aggregation keeps missing nutrients unknown instead of treating them as zero', () => {
  const { api, state } = loadModule({
    foodEntries: [
      { date: '2026-12-01', name: 'Meal A', kcal: 500, protein: 30, carbs: 60, fat: 12 },
      { date: '2026-12-01', name: 'Meal B', kcal: 250, protein: 15, carbs: 30, fat: 6 },
      { date: '2026-12-02', name: 'Meal C', kcal: 400, protein: 25, carbs: 45 }
    ],
    nutritionDayStatus: { '2026-12-01': 'complete', '2026-12-02': 'complete' }
  });
  const days = api.aggregateDays('2026-12-01', '2026-12-02');
  assert.equal(days[0].metrics.kcal, 750);
  assert.equal(days[0].metrics.protein, 45);
  assert.equal(days[0].complete, true);
  assert.equal(days[1].metrics.fat, null);
  assert.equal(days[1].complete, true);
  assert.equal(state.nutritionDayStatus['2026-12-02'], 'complete');
});

test('target classifications use a range rather than exact equality', () => {
  const { api } = loadModule();
  const inRange = api.classifyTarget(1850, 1900, 0.9, 1.1, 'kcal');
  const below = api.classifyTarget(1600, 1900, 0.9, 1.1, 'kcal');
  assert.equal(inRange.status, 'good');
  assert.equal(below.status, 'attention');
  assert.equal(api.classifyTarget(null, 1900, 0.9, 1.1, 'kcal').status, 'insufficient');
});

test('cycle review uses confirmed complete days and records body trend context', () => {
  const entries = [];
  const status = {};
  for (let day = 1; day <= 4; day++) {
    const date = '2026-12-0' + day;
    status[date] = 'complete';
    entries.push({ date, name: 'Meal ' + day, kcal: 1850, protein: 125, carbs: 200, fat: 58, fiber: 30 });
  }
  const { api } = loadModule({
    foodEntries: entries,
    nutritionDayStatus: status,
    progress: [
      { date: '2026-12-01', weight: 90, waist: 100 },
      { date: '2026-12-04', weight: 89.5, waist: 99 }
    ]
  });
  const report = api.assess({
    startDate: '2026-12-01',
    endDate: '2026-12-04',
    snapshot: { targets: { kcal: 1900, protein: 130, carbs: 210, fat: 60 }, weight: 90 }
  });
  assert.equal(report.dataQuality.completeDays, 4);
  assert.equal(report.averages.kcal, 1850);
  assert.equal(report.assessments.energy.status, 'good');
  assert.equal(report.body.weightDelta, -0.5);
  assert.ok(report.limitations.length >= 3);
});

test('cycle lifecycle archives a review without changing food history', () => {
  const originalEntries = [{ date: '2026-12-03', kcal: 1900, protein: 130, carbs: 210, fat: 60 }];
  const { api, state } = loadModule({ foodEntries: originalEntries });
  const started = api.startCycle('2026-12-03', 28, 'fatloss');
  assert.equal(started.ok, true);
  assert.equal(state.nutritionCycle.status, 'active');
  const finished = api.finishCycle();
  assert.equal(finished.ok, true);
  assert.equal(state.nutritionCycle, null);
  assert.equal(state.nutritionCycles.length, 1);
  assert.equal(state.nutritionCycles[0].review.version, 1);
  assert.deepEqual(state.foodEntries, originalEntries);
});

test('failed save rolls back cycle status changes', () => {
  const window = {};
  const state = { foodEntries: [], nutritionDayStatus: {}, nutritionCycles: [], targets: {}, progress: [], bioimpedance: [], sessionHistory: [], cardioSessions: [] };
  const context = { window, document: { readyState: 'loading', addEventListener() {} }, state, Date, Math, JSON, Number, String, Object, Array, Map, Set, console, dateKey: () => '2026-12-03', save: () => false, FOOD_DB: {} };
  vm.runInNewContext(source, context);
  state.nutritionDayStatus['2026-12-03'] = 'partial';
  const ok = window.formaNutritionCycleAPI.startCycle('2026-12-03', 28, 'general');
  assert.equal(ok.ok, false);
  assert.equal(state.nutritionCycle, undefined);
});
