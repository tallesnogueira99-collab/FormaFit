const test = require('node:test');
const assert = require('node:assert/strict');
const cardioLibrary = require('../js/34-cardio-library-import.js');

test('recognizes Muay Thai using the 2024 Adult Compendium references',()=>{
  const profile=cardioLibrary.inferMetProfile({name:'Muay Thai',category:'Aulas'});
  assert.equal(profile.light,5.3);
  assert.equal(profile.moderate,10.3);
  assert.equal(profile.vigorous,10.3);
  assert.match(profile.source,/2024 Adult Compendium/);
  assert.match(profile.reference,/15430/);
});

test('uses user-provided MET values and keeps their source',()=>{
  const profile=cardioLibrary.inferMetProfile({name:'Aula personalizada',metLight:3.2,metModerate:6.4,metVigorous:8.1,metSource:'Estudo local'});
  assert.equal(profile.light,3.2);
  assert.equal(profile.moderate,6.4);
  assert.equal(profile.vigorous,8.1);
  assert.equal(profile.source,'Estudo local');
});

test('falls back transparently for activities without a specific MET reference',()=>{
  const profile=cardioLibrary.inferMetProfile({name:'Modalidade nova'});
  assert.equal(profile.moderate,4);
  assert.match(profile.confidence,/baixa/);
});

test('validates a complete cardio activity and rejects missing names or invalid MET values',()=>{
  const good={format:'FORMA_CARDIO_LIBRARY',activities:[{name:'Muay Thai',category:'Aulas',metModerate:10.3}]};
  assert.equal(cardioLibrary.validatePayload(good).valid,true);
  assert.equal(cardioLibrary.validatePayload({format:'FORMA_CARDIO_LIBRARY',activities:[{name:' '}] }).valid,false);
  assert.equal(cardioLibrary.validatePayload({format:'FORMA_CARDIO_LIBRARY',activities:[{name:'Aula',metModerate:22}] }).valid,false);
});

test('normalizes custom activity data without changing the entered modality name',()=>{
  const a=cardioLibrary.normalizeActivity({name:'Jiu-Jitsu',category:'Aulas',activityGroup:'Luta',executionMode:'class'});
  assert.equal(a.name,'Jiu-Jitsu');
  assert.equal(a.category,'Aulas');
  assert.equal(a.executionMode,'class');
  assert.equal(a.metProfile.moderate,10.3);
});
