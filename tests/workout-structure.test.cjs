'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const core=require('../js/workout-structure-core.js');

test('legacy bi-set migrates to one compound item with stable component IDs',()=>{
 const workouts=[{ex:[['Supino','3 séries','8–12 reps','90 s'],['Crucifixo','3 séries','12 reps','60 s']]}];
 const legacy={'0':{'supino':{type:'superset',groupId:'A',restAfterRound:75},'crucifixo':{type:'superset',groupId:'A',restAfterRound:75}}};
 const result=core.migrateLegacy(workouts,legacy,null,null);
 assert.equal(result.structure['0'].length,1);
 assert.equal(result.structure['0'][0].kind,'compound');
 assert.equal(result.structure['0'][0].structure,'superset');
 assert.equal(result.structure['0'][0].components.length,2);
 assert.equal(result.structure['0'][0].settings.rounds,3);
 assert.equal(result.structure['0'][0].settings.restAfterRound,75);
 const again=core.migrateLegacy(workouts,{},result.structure,result.exerciseIds);
 assert.deepEqual(again.structure,result.structure);
 assert.deepEqual(again.exerciseIds,result.exerciseIds);
});

test('tri-set and circuit preserve all components without duplicate membership',()=>{
 const workouts=[{ex:[['A','4 séries'],['B','4 séries'],['C','4 séries'],['D','4 séries']]}];
 const structure={'0':[{id:'block',kind:'compound',structure:'triset',components:['a','b','c'],settings:{rounds:4,restAfterRound:90}},{id:'other',kind:'exercise',components:['d'],method:'none'}]};
 const result=core.migrateLegacy(workouts,{},structure,{'0':['a','b','c','d']});
 assert.equal(result.structure['0'].length,2);
 assert.deepEqual(result.structure['0'][0].components,['a','b','c']);
 assert.equal(result.structure['0'][1].components[0],'d');
});

test('malformed legacy groups safely remain individual exercises',()=>{
 const workouts=[{ex:[['A','3 séries'],['B','3 séries']]}];
 const legacy={'0':{'a':{type:'superset',groupId:'A'}}};
 const result=core.migrateLegacy(workouts,legacy,null,null);
 assert.equal(result.structure['0'].length,2);
 assert.ok(result.structure['0'].every(item=>item.kind==='exercise'));
});

test('duplicate exercise names receive distinct IDs and remain distinct',()=>{
 const workouts=[{ex:[['Rosca','3 séries'],['Rosca','3 séries']]}];
 const result=core.migrateLegacy(workouts,{},null,null);
 assert.notEqual(result.exerciseIds['0'][0],result.exerciseIds['0'][1]);
 assert.equal(result.structure['0'].length,2);
});

test('drop-set and pyramid prescriptions validate their progression',()=>{
 const drop=core.parsePrescriptionText('12@30; 10@22,5; 8@15');
 assert.equal(core.validatePrescriptions('dropset',drop),'');
 assert.match(core.validatePrescriptions('dropset',[{reps:10,weight:20},{reps:8,weight:25}]),/reduzir a carga/);
 assert.equal(core.validatePrescriptions('pyramid_up',[{reps:12,weight:10},{reps:10,weight:15}]),'');
 assert.equal(core.validatePrescriptions('pyramid_down',[{reps:8,weight:20},{reps:10,weight:15}]),'');
});

test('rest-pause requires same load and multiple stages',()=>{
 assert.equal(core.validatePrescriptions('rest_pause',[{reps:12,weight:20},{reps:5,weight:20},{reps:4,weight:20}]),'');
 assert.match(core.validatePrescriptions('rest_pause',[{reps:12,weight:20},{reps:5,weight:17.5}]),/mesma carga/);
 assert.match(core.validatePrescriptions('rest_pause',[{reps:12,weight:20}]),/2 a 12 etapas/);
});

test('normalization removes missing and duplicate references and restores uncovered exercises',()=>{
 const result=core.normalizeItems([
  {id:'b',kind:'compound',structure:'superset',components:['x','missing','x'],settings:{rounds:3}},
  {id:'bad',kind:'exercise',components:['y','z'],method:'dropset'}
 ],['x','y','z'],[['A'],['B'],['C']]);
 assert.equal(result.reduce((n,item)=>n+item.components.length,0),3);
 assert.equal(new Set(result.flatMap(item=>item.components)).size,3);
 assert.ok(result.some(item=>item.components.includes('z')));
});

test('snapshot includes exercise identity and prescriptions',()=>{
 const snap=core.snapshot([{id:'b',kind:'compound',structure:'superset',components:['x','y'],settings:{rounds:3}}],['x','y'],[['Supino','3 séries','8–12 reps','90 s'],['Crucifixo','3 séries','12 reps','60 s']]);
 assert.equal(snap[0].components[0].name,'Supino');
 assert.equal(snap[0].components[1].name,'Crucifixo');
});

test('legacy groups with different series counts are not converted into a compound block',()=>{
 const workouts=[{ex:[['A','3 séries'],['B','4 séries']]}];
 const legacy={'0':{'a':{type:'superset',groupId:'A'},'b':{type:'superset',groupId:'A'}}};
 const result=core.migrateLegacy(workouts,legacy,null,null);
 assert.equal(result.structure['0'].length,2);
 assert.ok(result.structure['0'].every(item=>item.kind==='exercise'));
});

test('a circuit reduced below three components is safely split into individual items',()=>{
 const result=core.normalizeItems([{id:'c',kind:'compound',structure:'circuit',components:['a','b'],settings:{rounds:3}}],['a','b'],[['A'],['B']]);
 assert.equal(result.length,2);
 assert.ok(result.every(item=>item.kind==='exercise'));
});


function loadWorkoutRuntime(workouts, workoutMethods) {
 const state={selected:0,workoutMethods,logs:{},sessionHistory:[],sessionActive:false,sessionDay:0,sessionExercise:0,sessionSet:0,sessionId:'session-test',sessionFinishedAt:null};
 const window={FORMAWorkoutStructureCore:core};
 const calls=[],restCalls=[];
 const baseRender=function baseRender(){calls.push('base-render');};
 const context={
  window,document:{getElementById(){return null;},querySelector(){return null;}},
  state,workouts,
  renderWorkout:baseRender,
  renderWorkoutSession(){calls.push('base-session');},
  sessionSetCount(){return 3;},
  startRest(seconds){if(window.__formaSkipCircuitRest){window.__formaSkipCircuitRest=false;window.__formaRestOverride=null;return;}if(window.__formaRestOverride!==null&&window.__formaRestOverride!==undefined){restCalls.push(Number(window.__formaRestOverride));window.__formaRestOverride=null;return;}restCalls.push(seconds);},
  saveSessionSet(){calls.push('base-save');context.startRest(90);return true;},
  finishWorkoutSession(){calls.push('base-finish');return true;},
  getSessionExerciseId(index){return 'session-test-'+index;},
  save(){return true;},setTimeout(){return 1;},alert(){},confirm(){return true;},console
 };
 const source=fs.readFileSync(path.join(__dirname,'../js/19-workout-structure.js'),'utf8');
 vm.runInNewContext(source,vm.createContext(context),{filename:'19-workout-structure.js'});
 return {context,state,window,calls,restCalls,baseRender};
}

test('integration installs its overrides and keeps legacy method data for rollback',()=>{
 const workouts=[{day:'A',title:'Peitoral',ex:[['Supino','2 séries'],['Crucifixo','2 séries']]}];
 const legacy={'0':{'supino':{type:'superset',groupId:'A',restAfterRound:75},'crucifixo':{type:'superset',groupId:'A',restAfterRound:75}}};
 const runtime=loadWorkoutRuntime(workouts,legacy);
 assert.equal(runtime.window.FORMAWorkoutStructure.getDay(0)[0].kind,'compound');
 assert.notEqual(runtime.context.renderWorkout,runtime.baseRender);
 assert.equal(runtime.context.sessionSetCount(workouts[0].ex[0]),2);
 assert.equal(JSON.stringify(runtime.state.workoutMethods),JSON.stringify(legacy));
 assert.equal(JSON.stringify(runtime.state.legacyWorkoutMethods),JSON.stringify(legacy));
});

test('compound execution advances through components and then to the next round',()=>{
 const workouts=[{day:'A',title:'Peitoral',ex:[['Supino','2 séries'],['Crucifixo','2 séries']]}];
 const legacy={'0':{'supino':{type:'superset',groupId:'A',restAfterRound:75},'crucifixo':{type:'superset',groupId:'A',restAfterRound:75}}};
 const runtime=loadWorkoutRuntime(workouts,legacy),ctx=runtime.context;
 ctx.state.sessionDay=0;ctx.state.sessionExercise=0;ctx.state.sessionSet=0;
 ctx.saveSessionSet(0,0,true);
 assert.equal(ctx.state.sessionExercise,1);
 assert.equal(ctx.state.sessionSet,0);
 ctx.saveSessionSet(1,0,true);
 assert.equal(ctx.state.sessionExercise,0);
 assert.equal(ctx.state.sessionSet,1);
 assert.deepEqual(runtime.restCalls,[75]);
 assert.equal(runtime.window.__formaSkipCircuitRest,false);
});

test('finished sessions receive a structured snapshot and report-compatible method snapshot',()=>{
 const workouts=[{day:'A',title:'Peitoral',ex:[['Supino','2 séries'],['Crucifixo','2 séries']]}];
 const legacy={'0':{'supino':{type:'superset',groupId:'A',restAfterRound:75},'crucifixo':{type:'superset',groupId:'A',restAfterRound:75}}};
 const runtime=loadWorkoutRuntime(workouts,legacy),ctx=runtime.context;
 ctx.state.sessionHistory=[{id:'session-test',finishedAt:'2026-12-01T10:00:00.000Z'}];
 ctx.finishWorkoutSession();
 assert.equal(ctx.state.sessionHistory[0].workoutStructureSnapshot[0].kind,'compound');
 assert.equal(ctx.state.sessionHistory[0].methodSnapshot.length,2);
 assert.ok(ctx.state.sessionHistory[0].methodSnapshot.every(x=>x.type==='superset'&&x.exercise));
});

test('importing a different plan resets old block associations instead of reusing them',()=>{
 const workouts=[{day:'A',title:'Peitoral',ex:[['Supino','2 séries'],['Crucifixo','2 séries']]}];
 const legacy={'0':{'supino':{type:'superset',groupId:'A'},'crucifixo':{type:'superset',groupId:'A'}}};
 const runtime=loadWorkoutRuntime(workouts,legacy);
 workouts[0].ex[0][0]='Agachamento';
 runtime.window.FORMAWorkoutStructure.migrate();
 assert.ok(runtime.window.FORMAWorkoutStructure.getDay(0).every(x=>x.kind==='exercise'));
 assert.equal(JSON.stringify(runtime.state.workoutMethods),'{}');
});

test('ordinary plan edits preserve existing compound structure and IDs',()=>{
 const workouts=[{day:'A',title:'Peitoral',ex:[['Supino','2 séries'],['Crucifixo','2 séries']]}];
 const legacy={'0':{'supino':{type:'superset',groupId:'A'},'crucifixo':{type:'superset',groupId:'A'}}};
 const runtime=loadWorkoutRuntime(workouts,legacy);
 const before=runtime.window.FORMAWorkoutStructure.getDay(0)[0].id;
 runtime.state.workoutStructurePlanMutation=true;
 workouts[0].ex[0][1]='3 séries';
 runtime.window.FORMAWorkoutStructure.migrate();
 assert.equal(runtime.window.FORMAWorkoutStructure.getDay(0)[0].kind,'compound');
 assert.equal(runtime.window.FORMAWorkoutStructure.getDay(0)[0].id,before);
});
