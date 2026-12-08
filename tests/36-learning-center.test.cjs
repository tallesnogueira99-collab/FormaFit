'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const catalogSource=fs.readFileSync(path.join(__dirname,'../js/38-tutorial-catalog.js'),'utf8');
const simulatorSource=fs.readFileSync(path.join(__dirname,'../js/39-simulated-learning.js'),'utf8');
function catalog(){const window={};vm.runInNewContext(catalogSource,{window});return window.FORMALearningCatalog;}
test('pilot learning catalog exposes only the complete workout-plan tutorial',()=>{
 const items=catalog();assert.equal(items.length,1);assert.equal(items[0].id,'build-workout');
 assert.match(items[0].title,/musculação/i);assert.equal(items[0].steps.length,27);
 assert.ok(items[0].steps.every((step,i)=>step.title&&step.index===i+1));
});
test('simulator source is valid JavaScript and documents isolated fictitious data',()=>{
 assert.doesNotThrow(()=>new vm.Script(simulatorSource));
 assert.match(simulatorSource,/ambiente didático isolado/i);
 assert.match(simulatorSource,/forma\.learning\.progress\.v1/);
 assert.match(simulatorSource,/window\.FORMASimulation/);
 assert.match(simulatorSource,/b===undefined\?document\.querySelector\(a\):typeof a==='string'\?b\.querySelector\(a\):a\.querySelector\(b\)/,'the simulator selector helper must support global and scoped selectors in either argument order');
 assert.doesNotMatch(simulatorSource,/window\.FORMAWorkoutBuilder|window\.supabase|save\(/);
});
test('tutorial catalog has no other active journeys',()=>{
 const ids=catalog().map(x=>x.id);assert.equal(ids.join(','),'build-workout');
});
