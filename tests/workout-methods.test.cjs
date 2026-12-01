const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/18-workout-methods.js'), 'utf8');
const importSource = fs.readFileSync(path.join(__dirname, '../js/02-inline-script-02.js'), 'utf8');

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


function loadExecutionHarness(workouts, workoutMethods) {
  const state = { workoutMethods, selected: 0, sessionActive: false, sessionDay: 0, sessionExercise: 0, sessionSet: 0 };
  const factory = new Function('state', 'workouts', `
    const window = {};
    const restCalls = [];
    let sessionSetCount = ex => Math.max(1, Number.parseInt(ex?.[1], 10) || 3);
    let renderWorkout = () => {};
    let renderWorkoutSession = () => {};
    let startRest = seconds => { restCalls.push(seconds); };
    let saveSessionSet = (exerciseIndex, setIndex, complete) => {
      if (complete) {
        state.sessionSet = setIndex + 1;
        startRest(90, null, 'test');
      }
      return true;
    };
    let finishWorkoutSession = () => {};
    let openWorkoutSession = () => true;
    let save = () => true;
    let alert = () => {};
    ${source}
    return { state, restCalls, saveSessionSet };
  `);
  return factory(state, workouts);
}


function loadImportValidator() {
  const start = importSource.indexOf('function validateImportedWorkoutMethods');
  const end = importSource.indexOf('function normalizeWorkoutImport', start);
  const helperSource = importSource.slice(start, end);
  const normalize = value => String(value || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return new Function('normalizeMuscleText', helperSource + '; return validateImportedWorkoutMethods;')(normalize);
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

test('bi-set alternates exercises and rests only after each full round', () => {
  const workouts = [{ ex: [['Supino', '2 séries'], ['Crucifixo', '2 séries']] }];
  const methods = { '0': {
    supino: { type: 'superset', groupId: 'A', restAfterRound: 75 },
    crucifixo: { type: 'superset', groupId: 'A', restAfterRound: 75 }
  }};
  const h = loadExecutionHarness(workouts, methods);
  h.saveSessionSet(0, 0, true);
  assert.deepEqual(h.restCalls, []);
  assert.equal(h.state.sessionExercise, 1);
  assert.equal(h.state.sessionSet, 0);
  h.saveSessionSet(1, 0, true);
  assert.deepEqual(h.restCalls, [75]);
  assert.equal(h.state.sessionExercise, 0);
  assert.equal(h.state.sessionSet, 1);
});

test('drop-set skips rest between reductions and rests after the final stage', () => {
  const workouts = [{ ex: [['Crossover', '3 séries']] }];
  const methods = { '0': { crossover: {
    type: 'dropset',
    prescriptions: [{ reps: 12, weight: 30 }, { reps: 8, weight: 20 }, { reps: 8, weight: 15 }]
  }}};
  const h = loadExecutionHarness(workouts, methods);
  h.saveSessionSet(0, 0, true);
  h.saveSessionSet(0, 1, true);
  h.saveSessionSet(0, 2, true);
  assert.deepEqual(h.restCalls, [90]);
});

test('rest-pause applies configurable short pauses between mini-sets', () => {
  const workouts = [{ ex: [['Supino', '3 séries']] }];
  const methods = { '0': { supino: {
    type: 'rest_pause', restBetweenStages: 20,
    prescriptions: [{ reps: 12, weight: 20 }, { reps: 5, weight: 20 }, { reps: 4, weight: 20 }]
  }}};
  const h = loadExecutionHarness(workouts, methods);
  h.saveSessionSet(0, 0, true);
  h.saveSessionSet(0, 1, true);
  h.saveSessionSet(0, 2, true);
  assert.deepEqual(h.restCalls, [20, 20, 90]);
});


test('PDF import rejects incomplete circuits and invalid method prescriptions', () => {
  const validate = loadImportValidator();
  const days = [{ day: 'A', ex: [['Supino', '3 séries'], ['Crucifixo', '3 séries']] }];
  assert.throws(() => validate(days, {
    'a|supino': { type: 'superset', groupId: 'A' }
  }), /exatamente 2 exercícios/);
  assert.throws(() => validate([], {
    'a|crossover': { type: 'dropset', prescriptions: [{ reps: 10, weight: 20 }, { reps: 8, weight: 25 }] }
  }), /reduzir a carga/);
});

test('PDF import accepts a complete bi-set and validates its rest settings', () => {
  const validate = loadImportValidator();
  const days = [{ day: 'A', ex: [['Supino', '3 séries'], ['Crucifixo', '3 séries']] }];
  assert.doesNotThrow(() => validate(days, {
    'a|supino': { type: 'superset', groupId: 'A', restAfterRound: 90 },
    'a|crucifixo': { type: 'superset', groupId: 'A', restAfterRound: 90 }
  }));
  assert.throws(() => validate([], {
    'a|supino': { type: 'superset', groupId: 'A', restAfterRound: 901 }
  }), /entre 0 e 900 segundos/);
});

