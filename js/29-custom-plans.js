/* FORMA — biblioteca de planos personalizados e reutilização no plano semanal. */
(function(){
'use strict';
if(window.__FORMA_CUSTOM_PLANS_V1__)return;window.__FORMA_CUSTOM_PLANS_V1__=true;
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const days=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
const clone=x=>JSON.parse(JSON.stringify(x));
function ensure(){
 state.customTrainingPlans=Array.isArray(state.customTrainingPlans)?state.customTrainingPlans:[];
 state.cardioPlans=Array.isArray(state.cardioPlans)?state.cardioPlans:[];
 // Migração única: torna as fichas semanais já personalizadas disponíveis na biblioteca.
 if(!state.customTrainingPlans.length&&Array.isArray(state.generatedWorkoutPlan)&&state.generatedWorkoutPlan.length){
  const parse=n=>{const m=String(n??'').match(/\d+(?:[.,]\d+)?/);return m?Number(m[0].replace(',','.')):0;};
  const rest=n=>{const v=parse(n);return /min/i.test(String(n||''))?Math.round(v*60):Math.round(v);};
  state.generatedWorkoutPlan.forEach((w,day)=>{
   if(!Array.isArray(w?.ex)||!w.ex.length)return;
   const methods=state.workoutMethods?.[String(day)]||{},keys=window.FORMAExerciseExecution?.getExerciseKeys?.(day)||[];
   const exercises=w.ex.map((raw,i)=>{
    const name=String(raw[0]||''),key=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),method=methods[key]||{},timed=state.exerciseExecution?.[keys[i]];
    return {id:'migrated-'+day+'-'+i,name,catalogId:'',muscle:'',sets:parse(raw[1])||3,reps:parse(raw[2])||10,executionType:timed?.type==='time'?'time':'reps',durationSeconds:Number(timed?.durationSeconds)||parse(raw[2])||30,restSeconds:rest(raw[3]),method:method.type||'none',groupId:method.groupId||'',restAfterRound:method.restAfterRound||90,restBetweenStages:method.restBetweenStages||15,prescriptionText:(method.prescriptions||[]).map(p=>p.reps+'@'+p.weight).join('; '),_prescriptions:method.prescriptions||[]};
   });
   state.customTrainingPlans.push({id:'strength-plan-'+day,title:w.title||'Treino '+(day+1),sub:w.sub||'',sourceDay:day,exercises,createdAt:Date.now(),updatedAt:Date.now()});
  });
  if(state.customTrainingPlans.length&&typeof save==='function')save();
 }
}
function create(){
 const root=$('biblioteca'),tabs=root?.querySelector('.library-modality-tabs');if(!root||!tabs||$('libraryCustomPlansSection'))return;
 const button=document.createElement('button');button.type='button';button.className='library-modality-btn';button.id='libraryCustomPlansTab';button.dataset.libraryModality='plans';
 button.innerHTML='<span class="library-modality-icon" aria-hidden="true">▤</span><span><strong>Planos personalizados</strong><small>Seus treinos salvos</small></span>';tabs.append(button);
 const section=document.createElement('section');section.id='libraryCustomPlansSection';section.className='library-modality-section';section.hidden=true;
 section.innerHTML='<div class="custom-plans-intro"><div><span class="eyebrow">SUA BIBLIOTECA PESSOAL</span><h3>Planos personalizados</h3><p>Reutilize planos que você criou. Adicionar à semana cria uma cópia no dia escolhido; o plano salvo na biblioteca permanece intacto.</p></div></div><div class="custom-plans-toolbar"><label>Adicionar ao dia<select id="customPlanTargetDay">'+days.map((d,i)=>'<option value="'+i+'">'+d+'</option>').join('')+'</select></label><span id="customPlanCount"></span></div><div id="customPlansList" class="custom-plans-list"></div>';
 tabs.insertAdjacentElement('afterend',section);
 button.addEventListener('click',()=>showPlans());
 const existing=root.querySelectorAll('[data-library-modality="strength"],[data-library-modality="cardio"]');
 function showPlans(){
  existing.forEach(b=>{b.classList.remove('active');b.setAttribute('aria-selected','false');});
  button.classList.add('active');button.setAttribute('aria-selected','true');
  root.querySelectorAll('.library-modality-section').forEach(s=>{if(s!==section)s.hidden=true;});
  section.hidden=false;render();section.scrollIntoView({behavior:'smooth',block:'start'});
 }
 // Intercept the existing modality switcher so the new section participates in the same navigation.
 tabs.addEventListener('click',e=>{const b=e.target.closest('[data-library-modality]');if(!b||b===button)return;section.hidden=true;button.classList.remove('active');button.setAttribute('aria-selected','false');},true);
 function render(){
  ensure();const strength=state.customTrainingPlans,cardio=state.cardioPlans;
  const all=[...strength.map(p=>({...p,_kind:'strength'})),...cardio.map(p=>({...p,_kind:'cardio'}))];
  $('customPlanCount').textContent=all.length+' plano(s)';
  const host=$('customPlansList');
  if(!all.length){host.innerHTML='<div class="custom-plans-empty"><strong>Nenhum plano personalizado salvo ainda</strong><p>Monte uma ficha de musculação ou crie um plano cardiovascular. Os planos salvos aparecerão aqui.</p></div>';return;}
  host.innerHTML=all.map(p=>{
   const isCardio=p._kind==='cardio',meta=isCardio?((p.type||'Cardio')+' · '+(p.duration||'—')+' min · '+(p.steps?.length||1)+' etapa(s)'):((p.exercises?.length||0)+' exercício(s) · Criado a partir de '+days[Number(p.sourceDay)] );
   return '<article class="custom-plan-card"><div class="custom-plan-card-copy"><span class="eyebrow">'+(isCardio?'CARDIOVASCULAR':'MUSCULAÇÃO')+'</span><h4>'+esc(p.name||p.title||'Plano personalizado')+'</h4><p>'+esc(meta)+'</p>'+(p.sub?'<small>'+esc(p.sub)+'</small>':'')+'</div><div class="custom-plan-card-actions"><button type="button" class="btn" data-plan-add="'+esc(p.id)+'" data-plan-kind="'+p._kind+'">＋ Adicionar à semana</button>'+(isCardio?'<button type="button" class="btn secondary" data-plan-start="'+esc(p.id)+'">Iniciar</button>':'')+'</div></article>';
  }).join('');
 }
 function addStrength(plan,day){
  if(!Array.isArray(workouts)||!workouts[day])throw new Error('Dia de treino inválido.');
  const w=workouts[day],items=plan.exercises||[];if(!items.length)throw new Error('Este plano não contém exercícios.');
  const before=clone(state),old=clone(w);
  try{
   w.title=String(plan.title||'Treino personalizado');w.sub=String(plan.sub||'');w.ex=items.map(x=>[x.name,Number(x.sets)+' séries',x.executionType==='time'?Number(x.durationSeconds)+' s':Number(x.reps)+' reps',(Number(x.restSeconds)||0)+' s']);
   state.generatedWorkoutPlan=workouts.map(x=>({...x,ex:(x.ex||[]).map(y=>y.slice())}));
   state.customWorkouts=state.customWorkouts&&typeof state.customWorkouts==='object'?state.customWorkouts:{};
   Object.keys(state.customWorkouts).forEach(k=>{if(Number(k.split('-')[0])===day)delete state.customWorkouts[k];});
   w.ex.forEach((ex,i)=>state.customWorkouts[day+'-'+i]=ex.slice());
   state.workoutMethods=state.workoutMethods||{};state.workoutMethods[String(day)]={};
   items.forEach(item=>{if(item.method&&item.method!=='none')state.workoutMethods[String(day)][String(item.name).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()]={type:item.method,groupId:item.groupId||'',prescriptions:item._prescriptions||[],restBetweenStages:item.restBetweenStages||15,restAfterRound:item.restAfterRound||90};});
   state.exerciseExecution=state.exerciseExecution||{};
   const keys=window.FORMAExerciseExecution?.getExerciseKeys?.(day)||[];
   keys.forEach(k=>delete state.exerciseExecution[k]);
   items.forEach((item,i)=>{if(item.executionType==='time'&&keys[i])state.exerciseExecution[keys[i]]={type:'time',durationSeconds:Number(item.durationSeconds)||30};});
   state.selected=day;
   if(!save())throw new Error('Não foi possível salvar no dispositivo.');
   renderWorkout();showTab('treino');
  }catch(err){state=before;workouts.splice(day,1,old);throw err;}
 }
 function addCardio(plan,day){
  state.cardioWeeklyPlan=state.cardioWeeklyPlan||{days:{},restDays:[]};state.cardioWeeklyPlan.days=state.cardioWeeklyPlan.days||{};
  const items=state.cardioWeeklyPlan.days[day]=Array.isArray(state.cardioWeeklyPlan.days[day])?state.cardioWeeklyPlan.days[day]:[];
  items.push(clone(plan));state.cardioWeeklyPlan.restDays=(state.cardioWeeklyPlan.restDays||[]).filter(x=>Number(x)!==day);
  if(!save())throw new Error('Não foi possível salvar no dispositivo.');
  window.FORMA_CardioWeekly?.refresh?.();showTab('treino');document.querySelector('[data-workout-mode="cardio"]')?.click();
 }
 hostEvents();
 function hostEvents(){section.addEventListener('click',e=>{
  const add=e.target.closest('[data-plan-add]'),start=e.target.closest('[data-plan-start]');
  if(start){const p=state.cardioPlans.find(x=>String(x.id)===start.dataset.planStart);if(p)window.FORMA_CardioRuntime?.startSession?.(p);return;}
  if(!add)return;const day=Number($('customPlanTargetDay').value),kind=add.dataset.planKind,id=add.dataset.planAdd;
  try{if(kind==='strength'){const p=state.customTrainingPlans.find(x=>String(x.id)===id);if(!p)return;addStrength(p,day);}else{const p=state.cardioPlans.find(x=>String(x.id)===id);if(!p)return;addCardio(p,day);}alert('Plano adicionado à '+days[day]+'.');}
  catch(err){alert('Não foi possível adicionar o plano: '+(err?.message||'erro inesperado'));}
 });}
 const originalSave=window.save;if(typeof originalSave==='function'&&!window.__formaCustomPlansSaveHook){window.save=function(){const result=originalSave.apply(this,arguments);if(result)render();return result;};window.__formaCustomPlansSaveHook=true;}
 window.FORMA_CustomPlans={refresh:render,open:showPlans};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',create,{once:true});else create();
})();