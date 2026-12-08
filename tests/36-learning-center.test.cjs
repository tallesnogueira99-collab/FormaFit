'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../js/38-tutorial-catalog.js'),'utf8');
function catalog(){const window={};vm.runInNewContext(source,{window});return window.FORMALearningCatalog;}
test('FORMA learning catalog has a complete guided journey and a broad set of specific tutorials',()=>{
 const items=catalog();
 assert.ok(Array.isArray(items));
 assert.ok(items.length>=40, 'expected at least 40 learning journeys');
 const ids=items.map(x=>x.id);
 assert.equal(new Set(ids).size,ids.length,'tutorial IDs must be unique');
 const complete=items.find(x=>x.id==='complete');
 assert.ok(complete);
 assert.equal(complete.steps.length,12);
 assert.ok(complete.steps.every(s=>s.title&&s.text&&s.tab));
});
test('every specific tutorial has safe, navigable steps',()=>{
 const items=catalog().filter(x=>x.id!=='complete');
 for(const item of items){
  assert.ok(item.title&&item.category&&item.description,item.id);
  assert.ok(item.steps.length>=3,item.id);
  for(const step of item.steps){
   assert.ok(step.title&&step.text&&step.tab,item.id+' step content');
   assert.equal(typeof step.selector,'string',item.id+' selector');
  }
 }
});
