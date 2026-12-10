const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/43-food-groups.js'), 'utf8');
function api() {
  const window = {};
  const context = { window, document: { readyState: 'loading', addEventListener() {} }, console, Map, Set, Object, String, Array, RegExp };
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
