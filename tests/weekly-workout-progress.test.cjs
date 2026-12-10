const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('js/02-inline-script-02.js', 'utf8');
const start = source.indexOf('function plannedWorkoutDays(){');
const end = source.indexOf('\n\nfunction hasUnfinishedWorkoutSession', start);
assert.ok(start >= 0 && end > start, 'weekly plan calculation functions must exist');
const functions = source.slice(start, end);

function context({plan, api = true, workouts = [], dayTypes = {}, completed = {}} = {}) {
  const state = { workoutDayTypes: dayTypes, completed };
  const window = api ? { FORMACanonicalTrainingPlan: { getActive: () => plan || null } } : {};
  const sandbox = { state, window, workouts, weekKey: () => '2026-W50', console };
  vm.runInNewContext(functions + '\nglobalThis.__weeklyFns = { plannedWorkoutDays, doneCount };', sandbox);
  return sandbox.__weeklyFns;
}

test('weekly target counts only sessions scheduled in the active canonical plan', () => {
  const plan = {
    sessions: [
      { id: 'a', exercises: [{ name: 'Supino' }] },
      { id: 'b', exercises: [{ name: 'Remada' }] },
      { id: 'c', exercises: [{ name: 'Pernas' }] },
      { id: 'empty', exercises: [] }
    ],
    schedule: [
      { weekday: 0, sessionId: 'a', rest: false },
      { weekday: 1, sessionId: null, rest: true },
      { weekday: 2, sessionId: 'b', rest: false },
      { weekday: 3, sessionId: 'c', rest: false },
      { weekday: 4, sessionId: null, rest: false },
      { weekday: 5, sessionId: 'empty', rest: false },
      { weekday: 6, sessionId: null, rest: true }
    ]
  };
  assert.deepEqual(Array.from(context({ plan }).plannedWorkoutDays()), [0, 2, 3]);
});

test('completed count is restricted to scheduled training days in the current week', () => {
  const plan = {
    sessions: [{ id: 'a', exercises: [{}] }, { id: 'b', exercises: [{}] }],
    schedule: [{ weekday: 0, sessionId: 'a' }, { weekday: 2, sessionId: 'b' }]
  };
  const ctx = context({ plan, completed: {
    '2026-W50-0': true,
    '2026-W50-1': true,
    '2026-W50-2': true,
    '2026-W49-0': true
  } });
  assert.equal(ctx.doneCount(), 2);
});

test('legacy plan fallback counts only days with exercises and excludes configured rest days', () => {
  const ctx = context({
    api: false,
    workouts: [{ ex: [{}] }, { ex: [] }, { ex: [{}] }, { ex: [{}] }],
    dayTypes: { '2': 'rest' }
  });
  assert.deepEqual(Array.from(ctx.plannedWorkoutDays()), [0, 3]);
});

test('an active canonical plan with no scheduled sessions does not invent a weekly target', () => {
  const ctx = context({ plan: { sessions: [], schedule: [] }, workouts: [{ ex: [{}] }] });
  assert.deepEqual(Array.from(ctx.plannedWorkoutDays()), []);
  assert.equal(ctx.doneCount(), 0);
});
