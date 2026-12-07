const test = require('node:test');
const assert = require('node:assert/strict');
const cardio = require('../js/27-cardio-system.js');

const profile = (weight=80, progress=[]) => ({profileData:{weight},progress});

test('normalizes legacy and structured plans without dropping stage parameters',()=>{
  const p=cardio.normalizePlan({type:'Esteira',format:'structured',steps:[{name:'Corrida',durationSeconds:120,modality:'Esteira',parameters:{speed:9,incline:2}}]});
  assert.equal(p.schemaVersion,2);
  assert.equal(p.steps[0].durationSeconds,120);
  assert.equal(p.steps[0].parameters.speed,9);
  assert.equal(p.steps[0].parameters.incline,2);
});

test('preserves custom MET profiles through plan normalization and estimates the selected intensity',()=>{
  const profile={light:5.3,moderate:10.3,vigorous:10.3,source:'2024 Adult Compendium',confidence:'reference'};
  const plan=cardio.normalizePlan({type:'Muay Thai',format:'structured',metProfile:profile,steps:[{name:'Aula',modality:'Muay Thai',durationSeconds:300,targetRpe:5,metProfile:profile}]});
  assert.equal(plan.steps[0].metProfile.moderate,10.3);
  const result=cardio.estimateStep(plan.steps[0],70);
  assert.match(result.method,/2024 Adult Compendium/);
  assert.ok(Math.abs(result.kcal-(10.3*3.5*70/200*5))<0.01);
});

test('uses the latest body weight recorded on or before the activity date',()=>{
  const s=profile(90,[{date:'2026-01-01',weight:88},{date:'2026-02-01',weight:86},{date:'2026-03-01',weight:84}]);
  assert.equal(cardio.weightAt(s,'2026-02-15').kg,86);
  assert.equal(cardio.weightAt(s,'2025-12-01').kg,90);
});

test('calculates treadmill distance and ACSM walking energy from speed, incline and weight',()=>{
  const result=cardio.estimateStep({modality:'Esteira',durationSeconds:600,parameters:{speed:6,incline:6}},90);
  assert.equal(result.distanceKm,1);
  assert.equal(result.method,'Equação ACSM de caminhada');
  assert.ok(Math.abs(result.kcal-109.35)<0.01);
});

test('calculates running distance using duration and speed even with prescribed incline',()=>{
  const result=cardio.estimateStep({modality:'Corrida',durationSeconds:600,parameters:{speed:9,incline:2}},80);
  assert.equal(result.distanceKm,1.5);
  assert.equal(result.method,'Equação ACSM de corrida');
});

test('uses cycling power when watts are available and does not invent distance',()=>{
  const result=cardio.estimateStep({modality:'Bicicleta ergométrica',durationSeconds:600,parameters:{watts:100}},70);
  assert.equal(result.distanceKm,null);
  assert.match(result.method,/cicloergômetro/);
  assert.ok(result.kcal>0);
});

test('falls back to a modality and effort based MET estimate when equipment data are absent',()=>{
  const result=cardio.estimateStep({modality:'Caminhada',durationSeconds:1200,targetRpe:3,parameters:{}},70);
  assert.equal(result.method,'MET · Caminhada');
  assert.ok(result.kcal>0);
});

test('estimates completed stages only and returns distance only when every stage supports it',()=>{
  const session={date:'2026-02-15',type:'Esteira',duration:12,completedSteps:[
    {index:0,planned:{modality:'Esteira',durationSeconds:600,parameters:{speed:6,incline:1}}},
    {index:1,planned:{modality:'Esteira',durationSeconds:120,parameters:{speed:9,incline:2}}}
  ]};
  const result=cardio.estimateSession(session,profile(80));
  assert.equal(result.durationMin,12);
  assert.equal(result.distanceKm,1.3);
  assert.ok(result.kcal>0);
});

test('does not estimate a live session from the entire planned duration when no stage was completed',()=>{
  const session={source:'forma-cardio-live',date:'2026-02-15',duration:30,completedSteps:[]};
  assert.equal(cardio.estimateSession(session,profile(80)),null);
});

test('does not overwrite manually informed calories or existing estimates',()=>{
  const manual={calories:250,duration:30,type:'Caminhada'};
  const existing={calories:null,calorieEstimate:{kcal:180},duration:30,type:'Caminhada'};
  assert.equal(cardio.enrichSession(manual,profile(80)),false);
  assert.equal(cardio.enrichSession(existing,profile(80)),false);
  assert.equal(manual.calories,250);
  assert.equal(existing.calorieEstimate.kcal,180);
});

test('legacy manual cardio sessions remain estimable from modality, duration and profile weight',()=>{
  const result=cardio.estimateSession({date:'2026-02-15',type:'Caminhada',duration:30,effort:'Moderado'},profile(80));
  assert.ok(result && result.kcal>0);
  assert.equal(result.durationMin,30);
});

test('fills a calculable distance without replacing manually entered calories',()=>{
  const session={date:'2026-02-15',type:'Esteira',calories:250,distance:null,completedSteps:[
    {index:0,planned:{modality:'Esteira',durationSeconds:600,parameters:{speed:6,incline:0}}}
  ]};
  assert.equal(cardio.enrichSession(session,profile(80)),true);
  assert.equal(session.calories,250);
  assert.equal(session.calorieEstimate,undefined);
  assert.equal(session.distance,1);
  assert.equal(session.distanceSource,'estimated-from-prescription');
});

const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

test('cardio builder provides modality-aware templates and block repetition',()=>{
  const builder=fs.readFileSync(path.join(root,'js/26-cardio-plan-builder.js'),'utf8');
  assert.match(builder,/treadmill-hiit/);
  assert.match(builder,/bike-interval/);
  assert.match(builder,/function repeatSelectedBlock/);
  assert.match(builder,/formaCardioRepeatBlock/);
  assert.match(builder,/structureVersion:2/);
});

test('legacy runtime and weekly planner accept structured plan versions',()=>{
  const runtime=fs.readFileSync(path.join(root,'js/07-inline-script-07.js'),'utf8');
  const weekly=fs.readFileSync(path.join(root,'js/08-inline-script-08.js'),'utf8');
  assert.match(runtime,/Number\(plan\.structureVersion\)>=1/);
  assert.match(weekly,/Number\(p\?\.structureVersion\)>=1/);
});

test('new cardio workspace is loaded after the engine and old workspace is hidden',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const css=fs.readFileSync(path.join(root,'styles/28-cardio-workspace.css'),'utf8');
  assert.ok(html.indexOf('js/27-cardio-system.js')<html.indexOf('js/28-cardio-workspace.js'));
  assert.match(css,/#cardioBuilderView\{display:none!important\}/);
});

test('service worker precaches all new cardio assets with a refreshed cache key',()=>{
  const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
  for(const asset of ['./js/27-cardio-system.js','./js/28-cardio-workspace.js','./styles/27-cardio-system.css','./styles/28-cardio-workspace.css'])assert.ok(sw.includes(asset));
  assert.match(sw,/forma-pwa-v[0-9]+/);
});

test('rowing and swimming pace can produce a distance estimate',()=>{
  const row=cardio.estimateStep({modality:'Remo',durationSeconds:600,parameters:{paceSeconds:150}},80);
  const swim=cardio.estimateStep({modality:'Natação',durationSeconds:600,parameters:{paceSeconds:120}},80);
  assert.equal(row.distanceKm,2);
  assert.equal(swim.distanceKm,0.5);
});

test('estimates outdoor running distance from recorded average pace',()=>{
  const result=cardio.estimateSession({date:'2026-02-15',type:'Corrida',duration:30,pace:'6:00'},profile(80));
  assert.equal(result.distanceKm,5);
  assert.equal(result.distanceSource,'estimated-from-recorded-pace');
});

test('legacy cardio library plans are converted into versioned structured stages',()=>{
  const weekly=fs.readFileSync(path.join(root,'js/08-inline-script-08.js'),'utf8');
  assert.match(weekly,/function toStructuredPlan/);
  assert.match(weekly,/schemaVersion:2,structureVersion:2/);
  assert.match(weekly,/startSession\(toStructuredPlan\(p\)\)/);
});

test('uses speed-aware MET estimates when treadmill speed is outside ACSM equation ranges',()=>{
  const result=cardio.estimateStep({modality:'Esteira',durationSeconds:600,parameters:{speed:7.5,incline:1}},80);
  assert.equal(result.method,'MET · Esteira');
  assert.equal(result.distanceKm,1.25);
  assert.ok(result.kcal>0);
});

test('live cardio execution shows the current stage prescription separately',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const runtime=fs.readFileSync(path.join(root,'js/07-inline-script-07.js'),'utf8');
  const css=fs.readFileSync(path.join(root,'styles/28-cardio-workspace.css'),'utf8');
  assert.match(html,/id="cardioLiveTargets"/);
  assert.match(runtime,/const targetText=targetStep/);
  assert.match(runtime,/Velocidade \$\{p\.speed\} km\/h/);
  assert.match(css,/\.cardio-live-target-card/);
});
