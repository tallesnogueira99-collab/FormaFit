const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../js/20-exercise-timed-execution.js'),'utf8');
function api(){
 const window={};const context={window,state:{exerciseExecution:{}},workouts:[{ex:[['Prancha'],['Prancha'],['Abdominal']]}],document:{},renderWorkout(){},renderWorkoutSession(){},saveSessionSet(){},finishWorkoutSession(){},getSessionExerciseId(){return 'x'},save(){return true},setInterval(){return 1},clearInterval(){},Date,Math,Number,String,Array,Object,alert(){}};
 vm.runInNewContext(source,context);return window.FORMAExerciseExecution;
}
test('format timer in mm:ss',()=>{const a=api();assert.equal(a.format(0),'00:00');assert.equal(a.format(30),'00:30');assert.equal(a.format(90),'01:30');assert.equal(a.format(3600),'60:00');});
test('legacy exercise defaults to repetitions',()=>{const a=api();assert.deepEqual(JSON.parse(JSON.stringify(a.executionFor('old'))),{type:'reps',durationSeconds:null});});
test('timed prescription normalizes valid duration',()=>{const a=api();assert.equal(a.format(45),'00:45');});
test('configured timed exercise exposes its duration',()=>{const window={};const state={exerciseExecution:{plank:{type:'time',durationSeconds:45}}};const context={window,state,workouts:[{ex:[['Prancha']]}],document:{},renderWorkout(){},renderWorkoutSession(){},saveSessionSet(){},finishWorkoutSession(){},getSessionExerciseId(){return 'x'},save(){return true},setInterval(){return 1},clearInterval(){},Date,Math,Number,String,Array,Object,alert(){}};vm.runInNewContext(source,context);assert.deepEqual(JSON.parse(JSON.stringify(window.FORMAExerciseExecution.executionFor('plank'))),{type:'time',durationSeconds:45});});
test('legacy exercise keys remain stable and distinguish duplicates',()=>{const a=api();assert.deepEqual(Array.from(a.getExerciseKeys(0)),['legacy:0:prancha:1','legacy:0:prancha:2','legacy:0:abdominal:1']);});
