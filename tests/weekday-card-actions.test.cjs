const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../js/35-weekday-card-actions.js'), 'utf8');
const window = {};
const document = { readyState: 'loading', addEventListener() {} };
vm.runInNewContext(source, { window, document, JSON, setTimeout, clearTimeout });
const core = window.FORMAWeekdayActionsCore;
test('moving into an occupied day swaps only workout payloads', () => {
 const monday={workout:{day:'Segunda',ex:[['Supino']]}},tuesday={workout:{day:'Terça',ex:[['Remada']]}};
 const result=core.transferSnapshots(monday,tuesday,true,0);
 assert.equal(result.swapped,true);assert.equal(result.source.workout.ex[0][0],'Remada');assert.equal(result.target.workout.ex[0][0],'Supino');
});
test('moving into an empty day leaves the source weekday empty', () => {
 const source={workout:{day:'Segunda',ex:[['Supino']]}},target={workout:{day:'Terça',ex:[]}};
 const result=core.transferSnapshots(source,target,false,0);
 assert.equal(result.swapped,false);assert.equal(result.source.workout.day,'Segunda');assert.equal(result.source.workout.ex.length,0);assert.equal(result.target.workout.ex[0][0],'Supino');
});
test('a day is occupied only when it contains a workout', () => {
 assert.equal(core.hasWorkout({workout:{ex:[['Supino']]}}),true);assert.equal(core.hasWorkout({workout:{ex:[]}}),false);
});
function appHarness() {
 const window={};
 const toastNode={classList:{add(){},remove(){}},setAttribute(){}};
 const document={readyState:'loading',addEventListener(){},getElementById(){return null;},createElement(){return toastNode;},body:{append(){}}};
 const workouts=[
  {day:'Segunda',short:'SEG',title:'Prancha',sub:'Core',ex:[['Prancha','3 séries','30 s','60 s']]},
  {day:'Terça',short:'TER',title:'Remada',sub:'Costas',ex:[['Remada','3 séries','10 reps','90 s']]},
  ...['Quarta','Quinta','Sexta','Sábado','Domingo'].map((day,i)=>({day,short:['QUA','QUI','SEX','SÁB','DOM'][i],title:'Dia sem ficha',sub:'',ex:[]}))
 ];
 const state={selected:0,sessionActive:false,workoutDayTypes:{},workoutMethods:{'0':{prancha:{type:'none'}},'1':{remada:{type:'dropset'}}},workoutDefaults:{'0':{sets:'3 séries'},'1':{sets:'4 séries'}},customWorkouts:{'0-0':['Prancha','3 séries','30 s','60 s'],'1-0':['Remada','3 séries','10 reps','90 s']},exerciseExecution:{'legacy:0:prancha:1':{type:'time',durationSeconds:30}},workoutBuilderDrafts:{'0':{title:'Prancha',exercises:[]}},sessionHistory:[]};
 window.FORMAExerciseExecution={getExerciseKeys(day){const seen=new Map();return (workouts[day]?.ex||[]).map(ex=>{const name=String(ex[0]).toLowerCase();const n=(seen.get(name)||0)+1;seen.set(name,n);return 'legacy:'+day+':'+name+':'+n;});}};
 const context={window,document,state,workouts,save(){return true;},renderWeekButtons(){},renderWorkout(){},updateDashboard(){},renderProgress(){},confirm(){return true;},alert(){},setTimeout,clearTimeout,Date,Math,Number,String,Array,Object,JSON,console};
 vm.runInNewContext(source,context);
 return {window,state,workouts};
}
test('moveDay keeps weekday labels fixed and moves day-specific prescriptions',()=>{
 const app=appHarness();
 assert.equal(app.window.FORMAWeekdayActions.moveDay(0,1),true);
 assert.equal(app.workouts[0].day,'Segunda');
 assert.equal(app.workouts[0].ex[0][0],'Remada');
 assert.equal(app.workouts[1].day,'Terça');
 assert.equal(app.workouts[1].short,'TER');
 assert.equal(app.workouts[1].ex[0][0],'Prancha');
 assert.equal(app.state.workoutDefaults['1'].sets,'3 séries');
 assert.equal(app.state.exerciseExecution['legacy:1:prancha:1'].durationSeconds,30);
 assert.equal(app.state.workoutMethods['1'].prancha.type,'none');
 assert.equal(app.state.selected,1);
});
test('copy and paste create an independent workout on the destination weekday',()=>{
 const app=appHarness();
 app.window.FORMAWeekdayActions.copyDay(0);
 assert.equal(app.window.FORMAWeekdayActions.pasteDay(1),undefined);
 assert.equal(app.workouts[1].day,'Terça');
 assert.equal(app.workouts[1].ex[0][0],'Prancha');
 app.workouts[1].ex[0][0]='Prancha modificada';
 assert.equal(app.workouts[0].ex[0][0],'Prancha');
});

test('a saved builder draft makes an otherwise empty destination occupied',()=>{
 assert.equal(core.hasDayPayload({workout:{ex:[]},builderDraft:{exercises:[{name:'Supino'}]}}),true);
});
test('moving onto an empty-looking day preserves its saved builder draft by swapping day data',()=>{
 const app=appHarness();
 app.state.workoutBuilderDrafts['1']={title:'Rascunho da terça',exercises:[{name:'Remada baixa'}]};
 assert.equal(app.window.FORMAWeekdayActions.moveDay(0,1),true);
 assert.equal(app.workouts[0].day,'Segunda');
 assert.equal(app.workouts[1].day,'Terça');
 assert.equal(app.workouts[1].ex[0][0],'Prancha');
 assert.equal(app.state.workoutBuilderDrafts['0'].title,'Rascunho da terça');
});

test('drag creates a floating visual only after movement starts',()=>{
 assert.match(source,/if\(!g\.moved\)\{if\(g\.menuOpened\)return false;g\.moved=true;[\s\S]*?createDragGhost\(g,x,y\);\}/);
 assert.match(source,/function positionDragGhost\(g,x,y\)/);
 assert.match(source,/removeDragGhost\(gesture\)/);
});
test('context menu ends with delete action and has no close menu item',()=>{
 const menu=source.slice(source.indexOf('function renderMenu'),source.indexOf('function openMenu'));
 assert.match(menu,/data-week-action="rest"[\s\S]*?data-week-action="delete"/);
 assert.equal(menu.includes('<span>Fechar</span>'),false);
});

test('drag requires a slightly longer hold and a larger intentional movement',()=>{
 assert.match(source,/armTimer=setTimeout\(\(\)=>\{if\(gesture&&!gesture\.moved\)gesture\.armed=true;\},300\)/);
 assert.match(source,/if\(!g\.moved&&dist<14\)return false/);
 assert.match(source,/Date\.now\(\)-g\.startedAt<290/);
 assert.match(source,/menuTimer=setTimeout\(\(\)=>\{if\(gesture&&!gesture\.moved\)\{gesture\.menuOpened=true;[\s\S]*?\},680\)/);
});
