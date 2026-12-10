const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const engineSource = fs.readFileSync(path.join(__dirname, '../js/44-food-taxonomy-engine.js'), 'utf8');
const source = fs.readFileSync(path.join(__dirname, '../js/43-food-groups.js'), 'utf8');
function api() {
  const window = {};
  const context = { window, document: { readyState: 'loading', addEventListener() {} }, console, Map, Set, Object, String, Array, RegExp };
  vm.runInNewContext(engineSource, context, { filename: '44-food-taxonomy-engine.js' });
  vm.runInNewContext(source, context, { filename: '43-food-groups.js' });
  return window.formaFoodGroupsAPI;
}
test('groups vegetarian burger variations but does not mix meat burgers', () => {
  const groups = api().buildGroups([
    ['a', { name: 'Hambúrguer de PTS e farinha de glúten' }],
    ['b', { name: 'Hambúrguer de PTS e polvilho doce' }],
    ['c', { name: 'Hambúrguer bovino congelado' }]
  ], {});
  assert.equal(groups.length, 1);
  assert.equal(groups[0].id, 'vegetarian-burger');
  assert.deepEqual(JSON.parse(JSON.stringify(groups[0].items.map(x => x.key))).sort(), ['a', 'b']);
});
test('does not group ambiguous frozen burger without vegetarian evidence', () => {
  const groups = api().buildGroups([
    ['a', { name: 'Hambúrguer congelado' }],
    ['b', { name: 'Hambúrguer artesanal' }]
  ], {});
  assert.equal(groups.length, 0);
});
test('manual independent override excludes only the selected food', () => {
  const groups = api().buildGroups([
    ['a', { name: 'Hambúrguer de PTS' }],
    ['b', { name: 'Hambúrguer vegetal de lentilha' }]
  ], { a: 'independent' });
  assert.equal(groups.length, 0);
});
test('similar yogurt names are grouped, but flavored dairy dessert is not mixed', () => {
  const groups = api().buildGroups([
    ['a', { name: 'Iogurte natural integral' }],
    ['b', { name: 'Iogurte natural desnatado' }],
    ['c', { name: 'Iogurte sabor morango' }]
  ], {});
  assert.equal(groups.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(groups[0].items.map(x => x.key))).sort(), ['a', 'b']);
});

test('groups dry, hydrated and sauteed PTS variants under one stable family', () => {
  const groups = api().buildGroups([
    ['pts-dry', { name: 'Proteína texturizada de soja seca', k: 330, p: 50 }],
    ['pts-hydrated', { name: 'PTS hidratada', k: 120, p: 16 }],
    ['pts-sauteed', { name: 'PTS refogada', k: 145, p: 12 }]
  ], {});
  assert.equal(groups.length, 1);
  assert.equal(groups[0].id, 'soy-textured-protein');
  assert.equal(groups[0].items.length, 3);
  assert.deepEqual(
    JSON.parse(JSON.stringify(groups[0].items.map(item => item.classification.variantId))).sort(),
    ['dry', 'hydrated', 'sauteed']
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(groups[0].items.map(item => [item.food.k, item.food.p]))),
    [[330, 50], [120, 16], [145, 12]]
  );
});
test('uses the same taxonomy engine for classification and respects manual separation', () => {
  const apiRef = api();
  const classified = apiRef.classifyFood('pts', { name: 'PTS hidratada' }, {});
  assert.equal(classified.id, 'soy-textured-protein');
  assert.equal(classified.variantId, 'hydrated');
  const groups = apiRef.buildGroups([
    ['a', { name: 'PTS seca' }],
    ['b', { name: 'PTS hidratada' }]
  ], { a: 'independent' });
  assert.equal(groups.length, 0);
});

test('new catalog families are available to the same library grouping API', () => {
  const groups = api().buildGroups([
    ['rice-a', { name: 'Arroz branco cozido', k: 128, p: 2.5 }],
    ['rice-b', { name: 'Arroz integral cozido', k: 124, p: 2.6 }],
    ['bread-a', { name: 'Pão francês', k: 300, p: 8 }],
    ['bread-b', { name: 'Pão integral', k: 250, p: 10 }],
    ['history-rice', { name: 'Arroz parboilizado cozido' }]
  ], {});
  const ids = groups.map(group => group.id).sort();
  assert.deepEqual(JSON.parse(JSON.stringify(ids)), ['bread', 'rice']);
  assert.equal(groups.reduce((total, group) => total + group.items.length, 0), 4);
});
