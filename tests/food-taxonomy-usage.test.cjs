const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = { window: {}, document: { readyState: 'loading', addEventListener() {} } };
vm.runInNewContext(fs.readFileSync('js/45-food-taxonomy-usage.js', 'utf8'), context);
const buildSelectionGroups = context.window.formaFoodTaxonomyUsage.buildSelectionGroups;

test('agrupa duas ou mais variantes mantendo as chaves originais', () => {
  const options = [
    { value: '', text: 'Selecione…' },
    { value: 'pts_dry', text: 'PTS seca · por 100 g' },
    { value: 'pts_hydrated', text: 'PTS hidratada · por 100 g' },
    { value: 'rice', text: 'Arroz · por 100 g' }
  ];
  const families = [{ id: 'soy-textured-protein', label: 'Proteína texturizada de soja', items: [
    { key: 'pts_dry', food: { name: 'PTS seca' } }, { key: 'pts_hydrated', food: { name: 'PTS hidratada' } }
  ] }];
  const rows = buildSelectionGroups(options, families);
  assert.equal(rows.filter(row => row.type === 'family').length, 1);
  assert.deepEqual(rows.find(row => row.type === 'family').items.map(item => item.key), ['pts_dry', 'pts_hydrated']);
  assert.equal(rows.find(row => row.type === 'option').option.value, 'rice');
  assert.equal(rows.find(row => row.type === 'option' && row.option.value === '').option.text, 'Selecione…');
});
test('não agrupa família com apenas uma opção disponível no seletor', () => {
  const rows = buildSelectionGroups([{ value: 'pts_dry', text: 'PTS seca' }], [
    { id: 'soy-textured-protein', label: 'PTS', items: [{ key: 'pts_dry', food: { name: 'PTS seca' } }] }
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].type, 'option');
});
test('não modifica nem renomeia opções originais', () => {
  const original = { value: 'pts_dry', text: 'PTS seca · por 100 g' };
  const rows = buildSelectionGroups([original], []);
  assert.equal(rows[0].option, original);
  assert.equal(original.value, 'pts_dry');
  assert.equal(original.text, 'PTS seca · por 100 g');
});
