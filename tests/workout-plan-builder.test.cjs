const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../js/22-workout-plan-builder.js'), 'utf8');
function core() { const window={}; vm.runInNewContext(source,{window,document:{},setTimeout,clearTimeout,console,Math,Number,String,Array,Object,JSON,Date}); return window.FORMAWorkoutBuilderCore; }
test('converte descanso em segundos, inclusive minutos',()=>{const api=core();assert.equal(api.parseRest('90 s'),90);assert.equal(api.parseRest('2 min'),120);assert.equal(api.parseRest('2–3 min'),120);});
test('formata descanso em segundos e minutos',()=>{const api=core();assert.equal(api.formatRest(90),'90 s');assert.equal(api.formatRest(120),'2 min');});
test('gera prescrição compatível para repetições e tempo',()=>{const api=core();assert.deepEqual(Array.from(api.exerciseArray({name:'Supino',sets:4,reps:10,executionType:'reps',restSeconds:90})),['Supino','4 séries','10 reps','90 s']);assert.deepEqual(Array.from(api.exerciseArray({name:'Prancha',sets:3,durationSeconds:30,executionType:'time',restSeconds:60})),['Prancha','3 séries','30 s','60 s']);});
test('valida bi-set com dois exercícios e séries iguais',()=>{const api=core();const d={title:'Peito',exercises:[{name:'Supino',sets:3,reps:10,executionType:'reps',restSeconds:90,method:'superset',groupId:'A'},{name:'Crucifixo',sets:3,reps:12,executionType:'reps',restSeconds:90,method:'superset',groupId:'A'}]};assert.equal(api.validateDraft(d),'');d.exercises[1].sets=2;assert.match(api.validateDraft(d),/mesma quantidade de séries/);});
test('rejeita exercício por tempo em bi-set e duração inválida',()=>{const api=core();const d={title:'Treino',exercises:[{name:'Prancha',sets:3,executionType:'time',durationSeconds:30,reps:10,restSeconds:60,method:'superset',groupId:'A'},{name:'Abdominal',sets:3,executionType:'reps',reps:12,restSeconds:60,method:'superset',groupId:'A'}]};assert.match(api.validateDraft(d),/não podem integrar bi-sets/);d.exercises[0].method='none';d.exercises[0].durationSeconds=0;assert.match(api.validateDraft(d),/duração/);});
