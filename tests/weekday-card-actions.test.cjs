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