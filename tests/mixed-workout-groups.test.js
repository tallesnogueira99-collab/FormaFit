'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(process.cwd(), 'js/22-workout-plan-builder.js'), 'utf8');
const constantsStart = source.indexOf('const INTENSITY=');
const functionStart = source.indexOf('function validateDraft(');
const functionEnd = source.indexOf('\nfunction exerciseArray', functionStart);
assert.ok(constantsStart >= 0 && functionStart > constantsStart && functionEnd > functionStart, 'builder validation source must be locatable');
const context = { window: { FORMAWorkoutMethods: { validatePrescriptions: () => '' } } };
vm.runInNewContext(source.slice(constantsStart, functionStart) + source.slice(functionStart, functionEnd) + '\nthis.validateDraft = validateDraft;', context);
const validateDraft = context.validateDraft;

function exercise(name, executionType, method = 'superset', groupId = 'A', sets = 3) {
  return { name, executionType, method, groupId, sets, reps: 12, durationSeconds: 30, restSeconds: 60 };
}
function draft(exercises) { return { title: 'Teste de agrupamento misto', exercises }; }

for (const [label, first, second] of [
  ['repetições + repetições', 'reps', 'reps'],
  ['duração + duração', 'time', 'time'],
  ['repetições + duração', 'reps', 'time'],
  ['duração + repetições', 'time', 'reps']
]) {
  test('aceita bi-set com ' + label, () => {
    assert.equal(validateDraft(draft([exercise('Exercício A', first), exercise('Exercício B', second)])), '');
  });
}

test('aceita tri-set com três modalidades independentes', () => {
  const items = [exercise('A', 'time', 'triset'), exercise('B', 'reps', 'triset'), exercise('C', 'time', 'triset')];
  assert.equal(validateDraft(draft(items)), '');
});

test('aceita super-set com mais de dois exercícios e modalidades mistas', () => {
  const items = [exercise('A', 'time', 'giant_set'), exercise('B', 'reps', 'giant_set'), exercise('C', 'time', 'giant_set')];
  assert.equal(validateDraft(draft(items)), '');
});

test('continua rejeitando grupos incompletos', () => {
  assert.match(validateDraft(draft([exercise('A', 'time')])), /exatamente 2 exercícios/);
});

test('continua exigindo a mesma quantidade de séries dentro do grupo', () => {
  assert.match(validateDraft(draft([exercise('A', 'time', 'superset', 'A', 3), exercise('B', 'reps', 'superset', 'A', 2)])), /mesma quantidade de séries/);
});

test('continua limitando duração a 1–3600 segundos', () => {
  assert.match(validateDraft(draft([{...exercise('A', 'time', 'none', ''), durationSeconds: 3601}])), /duração/);
});

test('não libera métodos de intensidade para exercícios por duração', () => {
  const item = {...exercise('A', 'time', 'dropset', ''), prescriptionText: '12@20; 10@15'};
  assert.match(validateDraft(draft([item])), /apenas para exercícios por repetições/);
});
