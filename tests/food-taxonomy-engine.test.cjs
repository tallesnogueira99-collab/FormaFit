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
test('groups vegetarian burger patties by product type regardless of ingredients and rejects meat or ambiguous burgers', () => {
  const engine = api();
  const soy = engine.classifyFood('a', { name: 'Hambúrguer vegetariano de PTS' }, {});
  const gluten = engine.classifyFood('b', { name: 'Hambúrguer vegetal de farinha de glúten' }, {});
  assert.equal(soy.familyId, 'vegetarian-burger');
  assert.equal(soy.subfamilyId, null);
  assert.equal(gluten.familyId, 'vegetarian-burger');
  assert.equal(gluten.subfamilyId, null);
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

test('groups common rice preparations while excluding rice drinks, flour and desserts', () => {
  const engine = api();
  const cooked = engine.classifyFood('rice-cooked', { name: 'Arroz integral cozido' }, {});
  const raw = engine.classifyFood('rice-raw', { name: 'Arroz branco cru' }, {});
  assert.equal(cooked.familyId, 'rice');
  assert.equal(cooked.subfamilyId, 'brown');
  assert.equal(cooked.variantId, 'cooked');
  assert.equal(raw.familyId, 'rice');
  assert.equal(raw.subfamilyId, 'white');
  assert.equal(raw.variantId, 'raw');
  for (const name of ['Leite de arroz', 'Farinha de arroz', 'Arroz doce']) {
    assert.notEqual(engine.classifyFood('x', { name }, {})?.familyId, 'rice');
  }
});

test('separates bread and cheese families and keeps cheese bread independent', () => {
  const engine = api();
  assert.equal(engine.classifyFood('bread', { name: 'Pão francês' }, {}).familyId, 'bread');
  assert.equal(engine.classifyFood('whole-bread', { name: 'Pão integral de forma' }, {}).subfamilyId, 'wholegrain');
  assert.equal(engine.classifyFood('cheese', { name: 'Queijo muçarela' }, {}).familyId, 'cheese');
  assert.equal(engine.classifyFood('cottage', { name: 'Queijo cottage' }, {}).variantId, 'cottage');
  assert.equal(engine.classifyFood('cheese-bread', { name: 'Pão de queijo congelado' }, {}).familyId, 'cheese-bread');
});

test('classifies pasta types and rejects unrelated doughs', () => {
  const engine = api();
  const pasta = engine.classifyFood('pasta', { name: 'Macarrão integral cozido' }, {});
  assert.equal(pasta.familyId, 'pasta');
  assert.equal(pasta.subfamilyId, 'wholegrain');
  assert.equal(pasta.variantId, 'cooked');
  for (const name of ['Massa de pizza', 'Massa de bolo', 'Massa muscular']) {
    assert.notEqual(engine.classifyFood('x', { name }, {})?.familyId, 'pasta');
  }
});

test('classifies pizza, cake and explicit sandwiches without using generic snack terms', () => {
  const engine = api();
  assert.equal(engine.classifyFood('pizza', { name: 'Pizza vegetariana de muçarela' }, {}).familyId, 'pizza');
  assert.equal(engine.classifyFood('cake', { name: 'Bolo de cenoura caseiro' }, {}).familyId, 'cake');
  assert.equal(engine.classifyFood('sandwich', { name: 'Sanduíche natural de ricota' }, {}).familyId, 'sandwich');
  assert.equal(engine.classifyFood('snack', { name: 'Lanche da tarde' }, {}), null);
  assert.notEqual(engine.classifyFood('meat-cake', { name: 'Bolo de carne' }, {})?.familyId, 'cake');
});

test('classifies standalone seitan but keeps seitan burgers in the vegetarian burger family', () => {
  const engine = api();
  assert.equal(engine.classifyFood('seitan', { name: 'Seitan temperado' }, {}).familyId, 'seitan');
  const burger = engine.classifyFood('seitan-burger', { name: 'Hambúrguer vegetariano de seitan' }, {});
  assert.equal(burger.familyId, 'vegetarian-burger');
  assert.equal(burger.subfamilyId, null);
});

test('does not mix fried potato products with boiled or sweet potatoes', () => {
  const engine = api();
  assert.equal(engine.classifyFood('fries', { name: 'Batata frita na air fryer' }, {}).familyId, 'fried-potato');
  assert.equal(engine.classifyFood('chips', { name: 'Batata palha' }, {}).variantId, 'shoestring');
  for (const name of ['Batata doce cozida', 'Batata inglesa cozida']) {
    assert.notEqual(engine.classifyFood('x', { name }, {})?.familyId, 'fried-potato');
  }
});

test('adds meaningful variants for yogurt, plant drinks and tofu', () => {
  const engine = api();
  assert.equal(engine.classifyFood('yogurt', { name: 'Iogurte natural integral' }, {}).variantId, 'whole');
  assert.equal(engine.classifyFood('yogurt-skim', { name: 'Iogurte natural desnatado' }, {}).variantId, 'skimmed');
  assert.equal(engine.classifyFood('yogurt-semi', { name: 'Iogurte natural semidesnatado' }, {}).variantId, 'semi-skimmed');
  assert.equal(engine.classifyFood('oat-drink', { name: 'Bebida de aveia' }, {}).variantId, 'oat');
  assert.equal(engine.classifyFood('soy-drink', { name: 'Leite de soja' }, {}).variantId, 'soy');
  assert.equal(engine.classifyFood('tofu-firm', { name: 'Tofu firme' }, {}).variantId, 'firm');
  assert.equal(engine.classifyFood('tofu-smoked', { name: 'Tofu defumado' }, {}).variantId, 'smoked');
});

test('taxonomy families remain stable and are created only from confident names', () => {
  const engine = api();
  const groups = engine.buildIndex([
    ['rice-a', { name: 'Arroz branco cozido' }],
    ['rice-b', { name: 'Arroz integral cozido' }],
    ['bread-a', { name: 'Pão francês' }],
    ['bread-b', { name: 'Pão integral' }],
    ['cheese-a', { name: 'Queijo muçarela' }],
    ['cheese-b', { name: 'Queijo cottage' }],
    ['history_rice', { name: 'Arroz parboilizado' }]
  ], {});
  const ids = groups.families.map(family => family.id).sort();
  assert.deepEqual(JSON.parse(JSON.stringify(ids)), ['bread', 'cheese', 'rice']);
  assert.equal(groups.families.reduce((sum, family) => sum + family.items.length, 0), 6);
  assert.equal(groups.byFoodKey['history_rice'], undefined);
});

test('manual overrides can target newly added family IDs', () => {
  const engine = api();
  const result = engine.validateOverrides({
    rice: 'group:rice',
    bread: { mode: 'assign', familyId: 'bread', subfamilyId: 'wholegrain' },
    unknown: 'group:family-that-does-not-exist'
  });
  assert.equal(result.valid.rice, 'group:rice');
  assert.equal(result.valid.bread.familyId, 'bread');
  assert.deepEqual(JSON.parse(JSON.stringify(result.invalidKeys)), ['unknown']);
});

test('does not classify texturized proteins from other legumes as soy PTS', () => {
  const engine = api();
  for (const name of [
    'Proteína texturizada de ervilha',
    'Proteína texturizada de grão de bico',
    'Proteína texturizada de feijão'
  ]) {
    assert.notEqual(engine.classifyFood('x', { name }, {})?.familyId, 'soy-textured-protein');
  }
});

test('resolves overlapping rice and plant-cheese signals conservatively', () => {
  const engine = api();
  const brown = engine.classifyFood('rice-brown-type1', { name: 'Arroz integral tipo 1 cozido' }, {});
  assert.equal(brown.familyId, 'rice');
  assert.equal(brown.subfamilyId, 'brown');
  const plant = engine.classifyFood('plant-cheddar', { name: 'Queijo vegetal tipo cheddar' }, {});
  assert.equal(plant.familyId, 'cheese');
  assert.equal(plant.subfamilyId, 'plant-based');
  assert.equal(plant.variantId, 'cheddar');
});

test('recognizes peanut-based plant drinks as a distinct variant', () => {
  const engine = api();
  const item = engine.classifyFood('peanut-drink', { name: 'Bebida de amendoim' }, {});
  assert.equal(item.familyId, 'plant-drink');
  assert.equal(item.variantId, 'peanut');
});

test('classifies complete burger sandwiches as sandwiches, not burger patties', () => {
  const engine = api();
  for (const name of [
    'Sanduíche de hambúrguer vegetal com pão',
    'Lanche de hambúrguer de PTS',
    'Hambúrguer completo com pão e salada',
    'X-salada vegetariano'
  ]) {
    assert.equal(engine.classifyFood('x', { name }, {})?.familyId, 'sandwich', name);
  }
  for (const name of [
    'Hambúrguer vegetal de soja',
    'Hambúrguer de ervilha',
    'Hambúrguer de lentilha',
    'Hambúrguer de grão de bico',
    'Hambúrguer de seitan'
  ]) {
    const result = engine.classifyFood('x', { name }, {});
    assert.equal(result?.familyId, 'vegetarian-burger', name);
    assert.equal(result?.subfamilyId, null, name);
  }
  assert.equal(engine.classifyFood('x', { name: 'Hambúrguer bovino' }, {}), null);
});
test('groups bean varieties while distinguishing their preparation state', () => {
  const engine = api();
  const carioca = engine.classifyFood('a', { name: 'Feijão carioca seco' }, {});
  const black = engine.classifyFood('b', { name: 'Feijão preto cozido' }, {});
  const white = engine.classifyFood('c', { name: 'Feijão branco refogado' }, {});
  assert.equal(carioca.familyId, 'beans');
  assert.equal(carioca.subfamilyId, 'carioca');
  assert.equal(carioca.variantId, 'dry');
  assert.equal(black.familyId, 'beans');
  assert.equal(black.subfamilyId, 'black');
  assert.equal(black.variantId, 'cooked');
  assert.equal(white.subfamilyId, 'white');
  assert.equal(white.variantId, 'prepared');
  for (const name of ['Feijoada', 'Farinha de feijão', 'Proteína texturizada de feijão']) {
    assert.notEqual(engine.classifyFood('x', { name }, {})?.familyId, 'beans');
  }
});
test('classifies sauces before ingredients mentioned in their composition', () => {
  const engine = api();
  const sauce = engine.classifyFood('a', { name: 'Molho à bolonhesa de PTS' }, {});
  assert.equal(sauce.familyId, 'sauce');
  assert.equal(sauce.subfamilyId, 'bolognese');
  assert.notEqual(sauce.familyId, 'soy-textured-protein');
  assert.equal(engine.classifyFood('b', { name: 'Molho de tomate' }, {}).familyId, 'sauce');
  assert.equal(engine.classifyFood('c', { name: 'PTS refogada' }, {}).familyId, 'soy-textured-protein');
});
