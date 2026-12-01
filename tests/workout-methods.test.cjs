const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/18-workout-methods.js'), 'utf8');

function loadApi(workouts = [], workoutMethods = {}) {
  const window = {};
  const context = {
    window,
    state: { workoutMethods, selected: 0, sessionActive: false, sessionDay: 0 },
    workouts,
    renderWorkout() {},
    renderWorkoutSession() {},
    sessionSetCount(exercise) {
      return Math.max(1, Number.parseInt(exercise?.[1], 10) || 3);
    },
    saveSessionSet() { return true; },
    startRest() {},
    finishWorkoutSession() {},
    openWorkoutSession() { return true; },
    save() { return true; },
    alert() {},
    console
  };
  vm.runInNewContext(source, context, { filename: '18-workout-methods.js' });
  return window.FORMAWorkoutMethods;
}

test('prescription validator accepts a descending-load drop-set', () => {
  const api = loadApi();
  assert.equal(api.validatePrescriptions('dropset', [
    { reps: 10, weight: 30 }, { reps: 8, weight: 22 }, { reps: 8, weight: 15 }
  ]), '');
});

test('prescription validator rejects a drop-set without load reduction', () => {
  const api = loadApi();
  assert.match(api.validatePrescriptions('dropset', [
    { reps: 10, weight: 20 }, { reps: 8, weight: 22 }
  ]), /carga menor/);
});

test('prescription validator accepts increasing and decreasing pyramids', () => {
  const api = loadApi();
  assert.equal(api.validatePrescriptions('pyramid_up', [
    { reps: 15, weight: 10 }, { reps: 12, weight: 15 }, { reps: 8, weight: 20 }
  ]), '');
  assert.equal(api.validatePrescriptions('pyramid_down', [
    { reps: 8, weight: 20 }, { reps: 10, weight: 15 }, { reps: 12, weight: 10 }
  ]), '');
});

test('prescription validator rejects non-monotonic pyramids', () => {
  const api = loadApi();
  assert.match(api.validatePrescriptions('pyramid_up', [
    { reps: 12, weight: 10 }, { reps: 14, weight: 15 }
  ]), /repetições não podem aumentar/);
  assert.match(api.validatePrescriptions('pyramid_down', [
    { reps: 12, weight: 20 }, { reps: 10, weight: 15 }
  ]), /repetições não podem diminuir/);
});

test('rest-pause requires at least two mini-sets at the same load', () => {
  const api = loadApi();
  assert.equal(api.validatePrescriptions('rest_pause', [
    { reps: 12, weight: 20 }, { reps: 5, weight: 20 }, { reps: 4, weight: 20 }
  ]), '');
  assert.match(api.validatePrescriptions('rest_pause', [
    { reps: 12, weight: 20 }, { reps: 5, weight: 17.5 }
  ]), /mesma carga/);
  assert.match(api.validatePrescriptions('rest_pause', [
    { reps: 12, weight: 20 }
  ]), /duas etapas/);
});

test('bi-set requires exactly two exercises with matching set counts', () => {
  const workouts = [{ ex: [['Supino reto', '3 séries'], ['Crucifixo', '3 séries']] }];
  const methods = { '0': {
    'supino reto': { type: 'superset', groupId: 'A' },
    'crucifixo': { type: 'superset', groupId: 'A' }
  }};
  assert.equal(loadApi(workouts, methods).validateWorkoutDay(0), '');
});

test('tri-set requires exactly three exercises', () => {
  const workouts = [{ ex: [['A', '3 séries'], ['B', '3 séries'], ['C', '3 séries']] }];
  const methods = { '0': {
    a: { type: 'triset', groupId: 'B' },
    b: { type: 'triset', groupId: 'B' },
    c: { type: 'triset', groupId: 'B' }
  }};
  assert.equal(loadApi(workouts, methods).validateWorkoutDay(0), '');
});

test('incomplete or mismatched circuits are blocked before execution', () => {
  const incomplete = [{ ex: [['Supino reto', '3 séries'], ['Crucifixo', '3 séries']] }];
  const oneMember = { '0': { 'supino reto': { type: 'superset', groupId: 'A' } } };
  assert.match(loadApi(incomplete, oneMember).validateWorkoutDay(0), /exatamente 2 exercícios/);

  const mismatched = { '0': {
    'supino reto': { type: 'superset', groupId: 'A' },
    'crucifixo': { type: 'superset', groupId: 'A' }
  }};
  const unequalWorkouts = [{ ex: [['Supino reto', '3 séries'], ['Crucifixo', '2 séries']] }];
  assert.match(loadApi(unequalWorkouts, mismatched).validateWorkoutDay(0), /mesma quantidade de séries/);
});
