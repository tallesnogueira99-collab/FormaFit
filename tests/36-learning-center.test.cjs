'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const catalogSource=fs.readFileSync(path.join(__dirname,'../js/38-tutorial-catalog.js'),'utf8');
const simulatorSource=fs.readFileSync(path.join(__dirname,'../js/39-simulated-learning.js'),'utf8');
function catalog(){const window={};vm.runInNewContext(catalogSource,{window});return window.FORMALearningCatalog;}
test('training learning catalog exposes the approved pilot and two independent training journeys',()=>{
 const items=catalog();assert.equal(items.length,3);
 assert.equal(items.map(x=>x.id).join(','),'build-workout,organize-week,cardio-plan');
 assert.equal(items[0].steps.length,27);
 assert.equal(items[1].steps.length,12);
 assert.equal(items[2].steps.length,14);
 assert.ok(items.every(x=>x.title&&x.description&&x.category&&x.steps.every((step,i)=>step.title&&step.index===i+1)));
});
test('simulator source is valid JavaScript and documents isolated fictitious data',()=>{
 assert.doesNotThrow(()=>new vm.Script(simulatorSource));
 assert.match(simulatorSource,/ambiente didático isolado/i);
 assert.match(simulatorSource,/forma\.learning\.progress\.v1/);
 assert.match(simulatorSource,/window\.FORMASimulation/);
 assert.match(simulatorSource,/b===undefined\?document\.querySelector\(a\):typeof a==='string'\?b\.querySelector\(a\):a\.querySelector\(b\)/,'the simulator selector helper must support global and scoped selectors in either argument order');
 assert.doesNotMatch(simulatorSource,/window\.FORMAWorkoutBuilder|window\.supabase|save\(/);
});
test('training tutorials are categorized independently',()=>{
 const items=catalog();
 assert.equal(items.find(x=>x.id==='organize-week').category,'Organização semanal');
 assert.equal(items.find(x=>x.id==='cardio-plan').category,'Cardiovascular');
});

test('simulator renders its first screen and advances to the next step',()=>{
 const nodes={};
 const makeNode=()=>({innerHTML:'',textContent:'',disabled:false,style:{},classList:{add(){},remove(){}},addEventListener(){},querySelector(){return null;},scrollIntoView(){},setAttribute(){},append(){}});
 for(const id of ['formaSimApp','formaSimSection','formaSimCount','formaSimStepTitle','formaSimStepText','formaSimTask','formaSimProgress'])nodes['#'+id]=makeNode();
 nodes.prev=makeNode();nodes.next=makeNode();
 let clickHandler;
 const root=makeNode();
 root.addEventListener=(name,fn)=>{if(name==='click')clickHandler=fn;};
 root.querySelector=selector=>selector.includes('data-action="prev"')?nodes.prev:selector.includes('data-action="next"')?nodes.next:null;
 const document={body:{classList:{add(){},remove(){}},append(){}},createElement(){return root;},querySelector(selector){return nodes[selector]||null;},addEventListener(){}};
 const window={};
 const localStorage={getItem(){return null;},setItem(){}};
 vm.runInNewContext(simulatorSource,{window,document,localStorage});
 window.FORMASimulation.start();
 assert.match(nodes['#formaSimApp'].innerHTML,/Seu plano\. Seu ritmo\./);
 assert.match(nodes['#formaSimStepTitle'].textContent,/Bem-vindo/);
 const click=dataset=>clickHandler({target:{closest(){return {dataset};}}});
 click({action:'next'});
 assert.match(nodes['#formaSimStepTitle'].textContent,/Encontre a área de Treinos/);
 click({action:'training'});
 assert.match(nodes['#formaSimStepTitle'].textContent,/Escolha o dia/,'clicking Treinos should complete the current step and advance');
 click({action:'day',day:'Quarta'});
 assert.match(nodes['#formaSimStepTitle'].textContent,/Entenda a ficha/,'choosing a day should advance automatically');
 click({action:'next'});
 click({action:'open-builder'});
 assert.match(nodes['#formaSimStepTitle'].textContent,/Conheça a estrutura/,'opening the simulated builder should advance automatically');
});


const trainingSimulatorSource=fs.readFileSync(path.join(__dirname,'../js/40-training-learning.js'),'utf8');
test('additional training simulator is valid, isolated and exposes both journeys',()=>{
 assert.doesNotThrow(()=>new vm.Script(trainingSimulatorSource));
 assert.match(trainingSimulatorSource,/organize-week/);
 assert.match(trainingSimulatorSource,/cardio-plan/);
 assert.match(trainingSimulatorSource,/window\.FORMATrainingSimulation/);
 assert.match(trainingSimulatorSource,/forma\.learning\.progress\.v1/);
 assert.doesNotMatch(trainingSimulatorSource,/window\.FORMAWorkoutBuilder|window\.FORMA_CardioBuilder|window\.FORMA_CardioRuntime|window\.supabase/);
});


function trainingHarness(){
 const nodes={},makeNode=()=>({innerHTML:'',textContent:'',disabled:false,style:{},dataset:{},classList:{add(){},remove(){}},addEventListener(){},querySelector(){return null;},scrollIntoView(){},setAttribute(){},append(){},remove(){},focus(){},setSelectionRange(){}});
 const root=makeNode(),app=makeNode(),handlers={};
 root.addEventListener=(name,fn)=>{handlers[name]=fn;};
 root.querySelector=selector=>selector.includes('data-action="prev"')?nodes.prev:selector.includes('data-action="next"')?nodes.next:makeNode();
 root.classList={add(){},remove(){}};
 nodes.prev=makeNode();nodes.next=makeNode();
 const document={body:{classList:{add(){},remove(){}},append(){}},createElement(){return root;},querySelector(selector){if(selector==='#formaTrainingSimApp')return app;if(!nodes[selector])nodes[selector]=makeNode();return nodes[selector];},addEventListener(){}};
 const localStorage={getItem(){return null;},setItem(){}};
 const window={};
 vm.runInNewContext(trainingSimulatorSource,{window,document,localStorage});
 return {window,handlers,nodes,click(data){handlers.click({target:{closest(){return {dataset:data};}}});},change(data,value){handlers.change({target:{dataset:data,value}});}};
}
test('weekly organization simulation advances through copy and paste without real app integrations',()=>{
 const h=trainingHarness();h.window.FORMATrainingSimulation.start('organize-week');
 const title=()=>h.nodes['#formaTrainingSimStepTitle'].textContent;
 h.click({action:'next'});h.click({action:'day',day:'Terça'});h.click({action:'menu'});
 assert.match(title(),/Copie uma ficha/);
 h.click({action:'copy'});h.click({action:'day',day:'Quinta'});h.click({action:'menu'});h.click({action:'paste'});
 assert.match(title(),/Volte à ficha que será movida/);
});
test('cardio planning simulation completes its configuration path',()=>{
 const h=trainingHarness();h.window.FORMATrainingSimulation.start('cardio-plan');
 const title=()=>h.nodes['#formaTrainingSimStepTitle'].textContent;
 h.click({action:'next'});h.click({action:'create'});
 h.change({field:'name'},'Cardio didático');h.change({field:'type'},'interval');h.change({field:'impact'},'low');
 h.change({field:'template'},'bike');h.click({action:'apply-template'});
 h.change({stageField:'name',index:'0'},'Aquecimento atualizado');
 h.click({action:'duplicate',index:'0'});h.click({action:'down',index:'0'});
 h.change({stageField:'durationUnit',index:'0'},'sec');h.change({stageField:'duration',index:'0'},'360');h.change({stageField:'rpe',index:'0'},'5');
 h.change({field:'day'},'2');h.click({action:'save'});
 assert.match(title(),/Você concluiu este tutorial/);
});

const simulatorCss=fs.readFileSync(path.join(__dirname,'../styles/39-simulated-learning.css'),'utf8');
const trainingSimulatorCss=fs.readFileSync(path.join(__dirname,'../styles/40-training-learning.css'),'utf8');
test('simulated tutorial uses neutral white and gray highlights, preserving semantic feedback',()=>{
 assert.doesNotMatch(simulatorCss,/#c7f36b|#91b747|#627b45|#283b2d/i);
 assert.match(simulatorCss,/\.forma-sim \.is-focus\{outline:2px solid #f5f7fa/i);
 assert.match(simulatorCss,/\.forma-sim-quiz p\.correct\{color:#a6d98a\}/i);
 assert.match(simulatorCss,/\.forma-sim-quiz p\.incorrect\{color:#ffb0a8\}/i);
});

test('additional training tutorial styles keep mobile layout and isolated menu styling',()=>{assert.match(trainingSimulatorCss,/forma-sim-week-menu/);assert.match(trainingSimulatorCss,/@media\(max-width:620px\)/);});
