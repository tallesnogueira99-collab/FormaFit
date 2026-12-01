const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/19-workout-composition.js'), 'utf8');

function load(workouts, workoutMethods = {}, extraState = {}, saveResult = true) {
  const window = {};
  const state = { selected: 0, workoutMethods, workoutBlocksV2: {}, workoutExerciseIds: {}, ...extraState };
  const document = { readyState: 'loading', addEventListener() {}, getElementById() { return null; } };
  vm.runInNewContext(source, { window, state, workouts, document, console, save() { return saveResult; }, Math, Date, JSON, Number, String, Array, Map, Set }, { filename: '19-workout-composition.js' });
  return { api: window.FORMAWorkoutComposition, state, window };
}

test('migra bi-set legado para um único bloco com IDs estáveis', () => {
  const workouts = [{ ex: [['Supino', '3 séries', '8–12 reps', '90 s'], ['Crucifixo', '3 séries', '12–15 reps', '60 s']] }];
  const methods = { '0': {
    supino: { type: 'superset', groupId: 'A', restAfterRound: 75 },
    crucifixo: { type: 'superset', groupId: 'A', restAfterRound: 75 }
  }};
  const { api, state } = load(workouts, methods);
  const first = api.blocks(0);
  assert.equal(first.length, 1);
  assert.equal(first[0].structure, 'superset');
  assert.equal(first[0].componentIds.length, 2);
  const ids = [...first[0].componentIds];
  assert.deepEqual([...api.blocks(0)[0].componentIds], ids);
  assert.equal(state.workoutExerciseIds['0'].length, 2);
});

test('migra tri-set e métodos individuais sem misturar estruturas', () => {
  const workouts = [{ ex: [['A', '3 séries'], ['B', '3 séries'], ['C', '3 séries'], ['D', '3 séries']] }];
  const methods = { '0': {
    a: { type: 'triset', groupId: 'B' },
    b: { type: 'triset', groupId: 'B' },
    c: { type: 'triset', groupId: 'B' },
    d: { type: 'dropset', prescriptions: [{ reps: 12, weight: 30 }, { reps: 8, weight: 20 }] }
  }};
  const { api } = load(workouts, methods);
  const nodes = api.blocks(0);
  assert.equal(nodes.length, 2);
  assert.equal(nodes[0].structure, 'triset');
  assert.equal(nodes[1].structure, 'individual');
  assert.equal(nodes[1].execution.type, 'dropset');
  assert.equal(nodes[1].execution.steps.length, 2);
});

test('validates bi-set, tri-set and circuit component counts', () => {
  const { api } = load([{ ex: [] }]);
  const make = (structure, ids) => ({ structure, componentIds: ids, execution: { type: 'traditional', steps: [] }, settings: { rounds: 3 } });
  const data = new Map([
    ['a', { name: 'Supino', sets: '3 séries' }],
    ['b', { name: 'Crucifixo', sets: '3 séries' }],
    ['c', { name: 'Crossover', sets: '3 séries' }],
    ['d', { name: 'Flexão', sets: '3 séries' }]
  ]);
  assert.equal(api.validateNode(make('superset', ['a', 'b']), data), '');
  assert.equal(api.validateNode(make('triset', ['a', 'b', 'c']), data), '');
  assert.equal(api.validateNode(make('circuit', ['a', 'b', 'c', 'd']), data), '');
  assert.match(api.validateNode(make('superset', ['a']), data), /dois exercícios/);
  assert.match(api.validateNode(make('circuit', ['a', 'b']), data), /três a dez/);
});

test('rejects duplicate components and invalid drop-set progression', () => {
  const { api } = load([{ ex: [] }]);
  const duplicate = new Map([
    ['a', { name: 'Supino', sets: '3 séries' }],
    ['b', { name: 'Supino', sets: '3 séries' }]
  ]);
  const block = { structure: 'superset', componentIds: ['a', 'b'], settings: { rounds: 3 }, execution: { type: 'traditional', steps: [] } };
  assert.match(api.validateNode(block, duplicate), /Não repita/);
  const invalid = { structure: 'individual', componentIds: ['a'], execution: { type: 'dropset', steps: [{ reps: 12, weight: 20 }, { reps: 8, weight: 25 }] } };
  assert.match(api.validateNode(invalid, duplicate), /reduzir a carga/);
});

test('persists a compound block as one plan item and preserves component data', () => {
  const workouts = [{ ex: [['Supino reto', '3 séries', '8–12 reps', '90 s'], ['Crucifixo', '3 séries', '12–15 reps', '60 s']] }];
  const { api, state } = load(workouts);
  const ids = api.blocks(0).flatMap(node => node.componentIds);
  const block = {
    id: 'block-test',
    structure: 'superset',
    componentIds: ids,
    settings: { rounds: 4, restBetweenExercises: 0, restAfterRound: 75 },
    execution: { type: 'traditional', steps: [], pauseSeconds: 15 }
  };
  assert.equal(api.persistDay(0, [block], []), true);
  assert.equal(api.blocks(0).length, 1);
  assert.equal(workouts[0].ex.length, 2);
  assert.equal(workouts[0].ex[0][1], '4 séries');
  assert.equal(workouts[0].ex[0][2], '8–12 reps');
  assert.equal(workouts[0].ex[1][2], '12–15 reps');
  assert.deepEqual([...state.workoutExerciseIds['0']], [...ids]);
  assert.equal(state.generatedWorkoutPlan[0].ex.length, 2);
  assert.equal(Object.keys(state.customWorkouts).length, 0);
  assert.equal(api.persistDay(0, [], []), true);
  assert.equal(workouts[0].ex.length, 0);
  assert.equal(state.generatedWorkoutPlan[0].ex.length, 0);
});

test('persists intensity methods as the correct number of execution stages', () => {
  const workouts = [{ ex: [['Crossover', '3 séries', '10–12 reps', '90 s']] }];
  const { api } = load(workouts);
  const id = api.blocks(0)[0].componentIds[0];
  const block = {
    id: 'drop-test',
    structure: 'individual',
    componentIds: [id],
    settings: { rounds: 3, restBetweenExercises: 0, restAfterRound: 90 },
    execution: { type: 'dropset', steps: [{ reps: 12, weight: 30 }, { reps: 8, weight: 20 }, { reps: 6, weight: 15 }], pauseSeconds: 15 }
  };
  assert.equal(api.persistDay(0, [block], []), true);
  assert.equal(workouts[0].ex[0][1], '3 séries');
  assert.equal(api.blocks(0)[0].execution.type, 'dropset');
  assert.equal(api.blocks(0)[0].execution.steps.length, 3);
});

test('separa grupos legados que reutilizaram a mesma letra em mais de um bi-set', () => {
  const workouts = [{ ex: [['Supino', '3 séries'], ['Crucifixo', '3 séries'], ['Crossover', '3 séries'], ['Flexão', '3 séries']] }];
  const methods = { '0': {
    supino: { type: 'superset', groupId: 'A' },
    crucifixo: { type: 'superset', groupId: 'A' },
    crossover: { type: 'superset', groupId: 'A' },
    flexao: { type: 'superset', groupId: 'A' }
  }};
  const { api } = load(workouts, methods);
  const nodes = api.blocks(0);
  assert.equal(nodes.length, 2);
  assert.ok(nodes.every(node => node.structure === 'superset' && node.componentIds.length === 2));
});

test('normalizes malformed imported blocks without losing exercises', () => {
  const workouts = [{ ex: [['Supino', '3 séries'], ['Crucifixo', '3 séries']] }];
  const extraState = {
    workoutExerciseIds: { '0': ['id-a', 'id-b'] },
    workoutBlocksV2: { '0': [{ id: 'bad-block', structure: 'superset', componentIds: ['id-a'], settings: {}, execution: {} }] }
  };
  const { api } = load(workouts, {}, extraState);
  const nodes = api.blocks(0);
  assert.equal(nodes.length, 2);
  assert.ok(nodes.every(node => node.structure === 'individual' && node.componentIds.length === 1));
});

test('individual nodes may be split without requiring equal set counts', () => {
  const { api } = load([{ ex: [] }]);
  const data = new Map([
    ['a', { name: 'Supino', sets: '3 séries' }],
    ['b', { name: 'Rosca', sets: '2 séries' }]
  ]);
  const node = { structure: 'individual', componentIds: ['a', 'b'], execution: { type: 'traditional', steps: [] } };
  assert.equal(api.validateNode(node, data), '');
});

test('rolls back in-memory plan changes when persistence fails', () => {
  const workouts = [{ ex: [['Supino', '3 séries', '8–12 reps', '90 s']] }];
  const original = JSON.stringify(workouts[0].ex);
  const { api } = load(workouts, {}, {}, false);
  const id = api.blocks(0)[0].componentIds[0];
  const block = { id: 'rollback', structure: 'individual', componentIds: [id], settings: { rounds: 3 }, execution: { type: 'traditional', steps: [] } };
  assert.equal(api.persistDay(0, [block], []), false);
  assert.equal(JSON.stringify(workouts[0].ex), original);
});

test('imports block-only plans and exports their v2 structure', () => {
  const workouts = [{ day: 'A', title: 'Treino A', ex: [] }];
  const { api, state, window } = load(workouts);
  window.workoutPlanFileObject = () => ({
    name: 'Plano de teste',
    objective: 'Hipertrofia',
    days: workouts.map(day => ({
      day: day.day,
      title: day.title,
      exercises: day.ex.map(ex => ({ name: ex[0], sets: ex[1], reps: ex[2], rest: ex[3] }))
    }))
  });
  window.exportWorkoutPlanPdf = () => true;
  window.importWorkoutPlan = () => true;
  window.normalizeWorkoutImport = raw => ({
    days: raw.days.map(day => ({
      day: day.day,
      title: day.title,
      ex: day.exercises.map(ex => [ex.name, ex.sets + ' séries', ex.reps, ex.rest + ' s'])
    })),
    workoutMethods: {}
  });
  api.installExportImport();
  const raw = {
    format: 'FORMA_WORKOUT_PLAN',
    version: 1,
    structureVersion: 2,
    days: [{
      day: 'A',
      title: 'Treino A',
      blocks: [{
        structure: 'superset',
        settings: { rounds: 4, restBetweenExercises: 0, restAfterRound: 75 },
        execution: { type: 'traditional', steps: [], pauseSeconds: 15 },
        exercises: [{ name: 'Supino', reps: '8–12', rest: 90 }, { name: 'Crucifixo', reps: '12–15', rest: 60 }]
      }]
    }]
  };
  const imported = window.normalizeWorkoutImport(raw);
  assert.equal(imported.workoutBlocksV2['0'][0].structure, 'superset');
  assert.equal(imported.workoutBlocksV2['0'][0].componentIds.length, 2);
  assert.equal(imported.days[0].ex[0][1], '4 séries');
  state.workoutExerciseIds = imported.workoutExerciseIds;
  state.workoutBlocksV2 = imported.workoutBlocksV2;
  workouts[0].ex = imported.days[0].ex;
  const exported = window.workoutPlanFileObject();
  assert.equal(exported.structureVersion, 2);
  assert.equal(exported.days[0].blocks[0].structure, 'superset');
  assert.equal(exported.days[0].blocks[0].exercises.length, 2);
});
