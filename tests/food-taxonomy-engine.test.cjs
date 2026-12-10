const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/44-food-taxonomy-engine.js'), 'utf8');
function api() {
  const window = {};
  vm.runInNewContext(source, { window, Object, String, Array, RegExp }, { filename: '44-food-taxonomy-engine.js' });
  return window.formaFoodTaxonomy;
}
test('classifies dry, hydrated and sauteed textured soy protein as distinct variants of one family', () => {
  const engine = api();
  const dry = engine.classifyFood('pts_dry', { name: 'Proteína texturizada de soja seca' }, {});
  const hydrated = engine.classifyFood('pts_hydrated', { name: 'PTS hidratada' }, {});
  const sauteed = engine.classifyFood('pts_sauteed', { name: 'PTS refogada' }, {});
  for (const item of [dry, hydrated, sauteed]) assert.equal(item.familyId, 'soy-textured-protein');
  assert.equal(dry.variantId, 'dry');
  assert.equal(hydrated.variantId, 'hydrated');
  assert.equal(sauteed.variantId, 'sauteed');
});
test('does not confuse soy beverages or soy sauce with textured soy protein', () => {
  const engine = api();
  for (const name of ['Leite de soja', 'Bebida de soja', 'Molho de soja', 'Shoyu']) {
    const classification = engine.classifyFood('x', { name }, {});
    assert.notEqual(classification && classification.familyId, 'soy-textured-protein');
  }
});
test('separates vegetarian burger subfamilies and rejects meat or ambiguous burgers', () => {
  const engine = api();
  const soy = engine.classifyFood('a', { name: 'Hambúrguer vegetariano de PTS' }, {});
  const gluten = engine.classifyFood('b', { name: 'Hambúrguer vegetal de farinha de glúten' }, {});
  assert.equal(soy.familyId, 'vegetarian-burger');
  assert.equal(soy.subfamilyId, 'soy-based');
  assert.equal(gluten.subfamilyId, 'gluten-based');
  assert.equal(engine.classifyFood('c', { name: 'Hambúrguer bovino congelado' }, {}), null);
  assert.equal(engine.classifyFood('d', { name: 'Hambúrguer congelado' }, {}), null);
});
test('manual overrides take precedence and can keep an item independent', () => {
  const engine = api();
  const assigned = engine.classifyFood('x', { name: 'Hambúrguer bovino' }, {
    x: { mode: 'assign', familyId: 'vegetarian-burger', subfamilyId: 'soy-based' }
  });
  assert.equal(assigned.source, 'manual');
  assert.equal(assigned.subfamilyId, 'soy-based');
  assert.equal(engine.classifyFood('x', { name: 'PTS hidratada' }, { x: 'independent' }), null);
});
test('index excludes history snapshots and never mutates source foods', () => {
  const engine = api();
  const first = { name: 'PTS seca', k: 330, p: 50 };
  const second = { name: 'PTS hidratada', k: 120, p: 16 };
  const catalog = [['a', first], ['b', second], ['history_a', { name: 'PTS refogada' }]];
  const before = JSON.stringify(catalog);
  const index = engine.buildIndex(catalog, {});
  assert.equal(index.families.length, 1);
  assert.equal(index.families[0].items.length, 2);
  assert.equal(JSON.stringify(catalog), before);
  assert.equal(index.byFoodKey.a.variantId, 'dry');
});
test('validates persisted override structures without dropping valid legacy values', () => {
  const result = api().validateOverrides({
    a: 'independent',
    b: 'group:tofu',
    c: { mode: 'assign', familyId: 'soy-textured-protein' },
    d: 'group:unknown',
    e: { mode: 'assign', familyId: 'missing-family' }
  });
  assert.deepEqual(JSON.parse(JSON.stringify(result.invalidKeys)).sort(), ['d', 'e']);
  assert.equal(result.valid.a, 'independent');
  assert.equal(result.valid.b, 'group:tofu');
});

test('recognizes common alternate word order for textured soy protein', () => {
  const engine = api();
  const item = engine.classifyFood('pts-alt', { name: 'Proteína de soja texturizada hidratada' }, {});
  assert.equal(item.familyId, 'soy-textured-protein');
  assert.equal(item.variantId, 'hydrated');
});
