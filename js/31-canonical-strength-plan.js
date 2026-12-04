/* FORMA — plano de musculação canônico, recorrente e exportável (v1). */
(function(){
'use strict';
if(window.__FORMA_CANONICAL_STRENGTH_PLAN_V1__)return;
window.__FORMA_CANONICAL_STRENGTH_PLAN_V1__=true;
const DAYS=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
const SHORT=['SEG','TER','QUA','QUI','SEX','SÁB','DOM'];
const clone=v=>JSON.parse(JSON.stringify(v));
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const int=(v,d=0)=>Number.isFinite(Number(v))?Math.max(0,Math.round(Number(v))):d;
function ensure(){
 state.trainingPlans=Array.isArray(state.trainingPlans)?state.trainingPlans:[];
 state.activeTrainingPlanId=String(state.activeTrainingPlanId||'');
 state.trainingPlanSchemaVersion=1;
}
function parseExercise(raw,day,index){
 const name=String(raw?.[0]||raw?.name||'Exercício').trim();
 const sets=int(String(raw?.[1]||raw?.sets||3).match(/\d+/)?.[0],3)||3;
 const rawRep=String(raw?.[2]||raw?.reps||'10 reps');
 const timed= /\b(?:s|seg|segundos|min|minutos)\b/i.test(rawRep) || raw?.executionType==='time';
 let durationSeconds=int(raw?.durationSeconds,0);
 if(!durationSeconds&&timed){const n=Number(rawRep.match(/\d+(?:[.,]\d+)?/)?.[0]||30);durationSeconds=Math.round(n*(/min/i.test(rawRep)?60:1));}
 const restRaw=String(raw?.[3]||raw?.rest||'90 s'),rn=Number(restRaw.match(/\d+(?:[.,]\d+)?/)?.[0]||90);
 const restSeconds=int(raw?.restSeconds,Math.round(rn*(/min/i.test(restRaw)?60:1)));
 const methods=state.workoutMethods?.[String(day)]||{};
 const method=methods[norm(name)]||{};
 return {id:String(raw?.id||('ex-'+day+'-'+index+'-'+norm(name).replace(/\s/g,'-'))),catalogId:String(raw?.catalogId||''),name,sets:Math.max(1,Math.min(12,sets)),executionType:timed?'time':'reps',reps:timed?null:rawRep.replace(/\s*reps?\s*/i,'').trim(),durationSeconds:timed?Math.max(1,durationSeconds||30):null,durationUnit:'seconds',restSeconds,method:String(raw?.method||method.type||'none'),groupId:String(raw?.groupId||method.groupId||''),prescriptions:clone(raw?.prescriptions||raw?._prescriptions||method.prescriptions||[]),restBetweenStages:int(raw?.restBetweenStages??method.restBetweenStages,15),restAfterRound:int(raw?.restAfterRound??method.restAfterRound,90)};
}
function currentPlan(name){
 const sessions=[],schedule=[];
 for(let i=0;i<7;i++){
  const w=workouts[i]||{day:DAYS[i],title:'Dia sem ficha',sub:'',ex:[]};
  const rest=state.workoutDayTypes?.[String(i)]==='rest';
  const session={id:'session-'+i,weekday:i,title:String(w.title||'Treino '+DAYS[i]),focus:String(w.sub||''),exercises:(w.ex||[]).map((ex,j)=>parseExercise(ex,i,j))};
  sessions.push(session);
  schedule.push({weekday:i,sessionId:rest||!session.exercises.length?null:session.id,rest:!!rest});
 }
 return {id:'training-plan-'+Date.now().toString(36),schemaVersion:1,name:String(name||state.planTitle||'Plano de musculação').trim()||'Plano de musculação',objective:String(state.planObjective||state.profileData?.goal||'').trim(),status:'active',revision:1,createdAt:Date.now(),updatedAt:Date.now(),sessions,schedule};
}
function fingerprint(plan){try{return JSON.stringify({name:plan.name,objective:plan.objective,sessions:plan.sessions,schedule:plan.schedule});}catch(_){return ''}}
function activePlan(){ensure();return state.trainingPlans.find(p=>p.id===state.activeTrainingPlanId)||null;}
function migrate(){
 ensure();let migrated=false;
 if(state.trainingPlans.length){const pointed=state.trainingPlans.find(p=>p.id===state.activeTrainingPlanId);if(!pointed||pointed.status==='draft'){const active=state.trainingPlans.find(p=>p.status==='active'&&p.status!=='draft')||state.trainingPlans.find(p=>p.status!=='draft');state.activeTrainingPlanId=active?.id||'';migrated=true;}return migrated;}
 const hasPlan=workouts.some(w=>(w.ex||[]).length)||Array.isArray(state.generatedWorkoutPlan)&&state.generatedWorkoutPlan.length;
 if(!hasPlan)return migrated;
 const plan=currentPlan(String(state.planTitle||'Plano atual do FORMA').trim()||'Plano atual do FORMA');
 plan.migratedFromLegacy=true;state.trainingPlans.push(plan);state.activeTrainingPlanId=plan.id;migrated=true;return migrated;
}
function syncActiveFromRuntime(){
 const plan=activePlan();if(!plan||state.sessionActive)return;
 const next=currentPlan(plan.name);next.id=plan.id;next.createdAt=plan.createdAt;next.revision=plan.revision||1;
 const before=fingerprint(plan),after=fingerprint(next);
 if(before!==after){next.revision=(plan.revision||1)+1;next.updatedAt=Date.now();const i=state.trainingPlans.findIndex(p=>p.id===plan.id);if(i>=0)state.trainingPlans[i]=next;}
}
function makeLegacyExercise(ex){
 const setText=ex.sets+' '+(ex.sets===1?'série':'séries');
 const repText=ex.executionType==='time'?ex.durationSeconds+' s':String(ex.reps||'10 reps')+' reps';
 const rest=ex.restSeconds>=60&&ex.restSeconds%60===0?(ex.restSeconds/60)+' min':ex.restSeconds+' s';
 return [ex.name,setText,repText,rest];
}
function activate(planId){
 ensure();
 if(state.sessionActive){alert('Finalize ou pause a sessão em andamento antes de trocar o plano.');return false;}
 const plan=state.trainingPlans.find(p=>p.id===planId);if(!plan)return false;
 const before=clone(state),old=workouts.map(w=>({...w,ex:(w.ex||[]).map(x=>x.slice())}));
 try{
  const sessions=new Map((plan.sessions||[]).map(s=>[String(s.id),s]));
  workouts.splice(0,workouts.length);
  for(let i=0;i<7;i++){
   const slot=(plan.schedule||[]).find(x=>Number(x.weekday)===i)||{weekday:i,rest:false,sessionId:null};
   const s=sessions.get(String(slot.sessionId));
   workouts.push({day:DAYS[i],short:SHORT[i],title:slot.rest?'Dia de descanso':s?.title||'Dia sem ficha',sub:s?.focus||'',ex:slot.rest?[]:(s?.exercises||[]).map(makeLegacyExercise)});
  }
  state.workoutDayTypes={};
  (plan.schedule||[]).forEach(slot=>{if(slot.rest)state.workoutDayTypes[String(slot.weekday)]='rest';else state.workoutDayTypes[String(slot.weekday)]='training';});
  state.workoutMethods={};
  state.exerciseExecution={};
  for(let i=0;i<7;i++){
   const slot=(plan.schedule||[]).find(x=>Number(x.weekday)===i),s=sessions.get(String(slot?.sessionId));
   if(!s)continue;
   state.workoutMethods[String(i)]={};
   s.exercises.forEach((ex,j)=>{
    if(ex.method&&ex.method!=='none')state.workoutMethods[String(i)][norm(ex.name)]={type:ex.method,groupId:ex.groupId||'',prescriptions:clone(ex.prescriptions||[]),restBetweenStages:int(ex.restBetweenStages,15),restAfterRound:int(ex.restAfterRound,90)};
   });
  }
  state.customWorkouts={};
  state.generatedWorkoutPlan=workouts.map(w=>({...w,ex:w.ex.map(x=>x.slice())}));
  state.planTitle=plan.name;state.planObjective=plan.objective||'';state.activeTrainingPlanId=plan.id;
  state.selected=Math.max(0,Math.min(6,Number(state.selected)||0));
  const keysByDay=workouts.map((_,i)=>window.FORMAExerciseExecution?.getExerciseKeys?.(i)||[]);
  workouts.forEach((w,i)=>{const slot=(plan.schedule||[]).find(x=>Number(x.weekday)===i),s=sessions.get(String(slot?.sessionId));(s?.exercises||[]).forEach((ex,j)=>{const key=keysByDay[i][j];if(key&&ex.executionType==='time')state.exerciseExecution[key]={type:'time',durationSeconds:ex.durationSeconds||30};});});
  if(!save())throw new Error('Não foi possível salvar a programação e as prescrições por duração.');
  renderWorkout?.();updateDashboard?.();renderLibrary?.();renderPlans();
  alert('Plano “'+plan.name+'” ativado. A programação semanal agora usa esta versão consolidada.');
  return true;
 }catch(error){state=before;workouts.splice(0,workouts.length,...old);alert('Não foi possível ativar o plano. A programação anterior foi restaurada. '+(error?.message||''));return false;}
}
function saveCurrentPlan(){
 ensure();
 if(state.sessionActive){alert('Finalize ou pause a sessão em andamento antes de consolidar o plano.');return;}
 const current=activePlan(),defaultName=current?.name||String(state.planTitle||'Plano atual do FORMA');
 const name=prompt('Nome do plano consolidado:',defaultName);if(name===null)return;
 if(!name.trim()){alert('Informe um nome para o plano.');return;}
 const plan=currentPlan(name.trim());plan.objective=String(state.planObjective||state.profileData?.goal||'').trim();
 const before=clone(state.trainingPlans);state.trainingPlans.unshift(plan);state.activeTrainingPlanId=plan.id;state.planTitle=plan.name;
 if(!save()){state.trainingPlans=before;alert('Não foi possível salvar o plano consolidado.');return;}
 renderPlans();alert('Plano consolidado salvo na Biblioteca de planos. Ele continuará associado à semana até você ativar outro.');
}
function renderPlans(){
 const section=document.getElementById('libraryStrengthSection');if(!section)return;
 let host=document.getElementById('formaCanonicalPlans');
 if(!host){host=document.createElement('section');host.id='formaCanonicalPlans';host.className='forma-canonical-plans';section.append(host);}
 ensure();
 const list=(state.trainingPlans||[]).filter(p=>p.status!=='draft'),active=activePlan();
 host.innerHTML='<div class="forma-canonical-head"><div><span class="eyebrow">PLANEJAMENTO OFICIAL</span><h3>Planos de musculação consolidados</h3><p>Uma versão única do seu plano semanal, com dias de treino, descansos, métodos e prescrições.</p></div><span class="forma-canonical-count">'+list.length+'</span></div>'+
 (list.length?'<div class="forma-canonical-grid">'+list.map(p=>'<article class="forma-canonical-card '+(p.id===active?.id?'is-active':'')+'"><div class="forma-canonical-card-top"><strong>'+esc(p.name)+'</strong>'+(p.id===active?.id?'<span>ATIVO</span>':'')+'</div><p>'+esc(p.objective||'Objetivo não informado')+'</p><small>'+(p.schedule||[]).filter(x=>!x.rest&&x.sessionId).length+' dias de treino · '+(p.schedule||[]).filter(x=>x.rest).length+' dias de descanso · revisão '+(p.revision||1)+'</small><div class="forma-canonical-actions">'+(p.id===active?.id?'<button type="button" class="btn secondary" disabled>Plano ativo</button>':'<button type="button" class="btn" data-canonical-activate="'+esc(p.id)+'">Ativar plano</button>')+'<button type="button" class="btn secondary" data-canonical-export="'+esc(p.id)+'">Exportar JSON</button></div></article>').join('')+'</div>':'<p class="forma-canonical-empty">Nenhum plano consolidado ainda. Monte sua semana na aba Treinos e salve uma cópia oficial aqui.</p>');
}
function exportPlan(planId){
 const plan=state.trainingPlans.find(p=>p.id===planId)||activePlan();if(!plan)return;
 const payload={format:'FORMA_WORKOUT_PLAN',version:1,name:plan.name,objective:plan.objective,canonicalPlan:clone(plan),days:(plan.schedule||[]).map(slot=>{const s=(plan.sessions||[]).find(x=>x.id===slot.sessionId);return {day:DAYS[slot.weekday],short:SHORT[slot.weekday],title:slot.rest?'Dia de descanso':s?.title||'Dia sem ficha',subtitle:s?.focus||'',restDay:!!slot.rest,exercises:(s?.exercises||[]).map(ex=>({...clone(ex),reps:ex.executionType==='time'?1:ex.reps,rest:ex.restSeconds+' s',method:['superset','triset','giant_set','dropset','pyramid_up','pyramid_down','rest_pause'].includes(ex.method)?ex.method:'none',groupId:ex.groupId,setPrescription:clone(ex.prescriptions||[])}))};})};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(plan.name||'plano-forma').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
function wireLibrary(){
 const section=document.getElementById('libraryStrengthSection');if(!section||section.dataset.canonicalPlansWired)return;section.dataset.canonicalPlansWired='1';
 section.addEventListener('click',e=>{const a=e.target.closest('[data-canonical-activate]');if(a){activate(a.dataset.canonicalActivate);return;}const x=e.target.closest('[data-canonical-export]');if(x)exportPlan(x.dataset.canonicalExport);});
}
function addWeekSaveButton(){
 const container=document.getElementById('weekButtons');if(!container||document.getElementById('formaSaveCanonicalPlan'))return;
 const button=document.createElement('button');button.type='button';button.id='formaSaveCanonicalPlan';button.className='btn forma-save-canonical-plan';button.textContent='Salvar semana como plano oficial';button.addEventListener('click',saveCurrentPlan);
 container.insertAdjacentElement('afterend',button);
}
function wrapPersistence(){
 if(typeof window.save!=='function'||window.save.__formaCanonicalWrapped)return;
 const original=window.save;
 const wrapped=function(){try{syncActiveFromRuntime();}catch(error){console.warn('FORMA: não foi possível atualizar o snapshot do plano consolidado.',error);}return original.apply(this,arguments);};
 wrapped.__formaCanonicalWrapped=true;wrapped.original=original;window.save=wrapped;
}
function wrapExport(){
 if(typeof window.workoutPlanFileObject==='function'&&!window.workoutPlanFileObject.__formaCanonicalWrapped){
  const original=window.workoutPlanFileObject;
  const wrapped=function(){const plan=activePlan();if(!plan)return original.apply(this,arguments);const payload={format:'FORMA_WORKOUT_PLAN',version:1,name:plan.name,objective:plan.objective,canonicalPlan:clone(plan),days:(plan.schedule||[]).map(slot=>{const s=(plan.sessions||[]).find(x=>x.id===slot.sessionId);return {day:DAYS[slot.weekday],short:SHORT[slot.weekday],title:slot.rest?'Dia de descanso':s?.title||'Dia sem ficha',subtitle:s?.focus||'',restDay:!!slot.rest,exercises:(s?.exercises||[]).map(ex=>({...clone(ex),reps:ex.executionType==='time'?1:ex.reps,rest:ex.restSeconds+' s',method:ex.method,groupId:ex.groupId,setPrescription:clone(ex.prescriptions||[])}))};})};return payload;};
  wrapped.__formaCanonicalWrapped=true;wrapped.original=original;window.workoutPlanFileObject=wrapped;
 }
}
function wrapImport(){
 if(typeof window.normalizeWorkoutImport==='function'&&!window.normalizeWorkoutImport.__formaCanonicalWrapped){
  const original=window.normalizeWorkoutImport;
  const wrapped=function(raw){
   if(raw?.canonicalPlan&&raw.canonicalPlan.schemaVersion===1){
    const p=clone(raw.canonicalPlan),training=(p.sessions||[]).filter(s=>Array.isArray(s.exercises)&&s.exercises.length);
    const compat={format:'FORMA_WORKOUT_PLAN',version:1,name:p.name,objective:p.objective,days:training.map(s=>({day:DAYS[s.weekday]||('Dia '+(s.weekday+1)),short:SHORT[s.weekday]||'TRE',title:s.title,subtitle:s.focus,exercises:s.exercises.map(ex=>({name:ex.name,sets:ex.sets,reps:ex.executionType==='time'?1:ex.reps,rest:ex.restSeconds+' s',method:ex.method,groupId:ex.groupId,setPrescription:ex.prescriptions||[],restBetweenStages:ex.restBetweenStages,restAfterRound:ex.restAfterRound,focus:ex.muscle||'Não especificado'}))}))};
    const parsed=original(compat);parsed.canonicalPlan=p;return parsed;
   }
   return original.apply(this,arguments);
  };
  wrapped.__formaCanonicalWrapped=true;wrapped.original=original;window.normalizeWorkoutImport=wrapped;
 }
 if(typeof window.importWorkoutPlan==='function'&&!window.importWorkoutPlan.__formaCanonicalWrapped){
  const original=window.importWorkoutPlan;
  const wrapped=function(){const parsed=pendingWorkoutImport;const result=original.apply(this,arguments);if(parsed?.canonicalPlan){const before=clone(state);try{const p=clone(parsed.canonicalPlan);p.id='training-plan-import-'+Date.now().toString(36);p.status='active';p.revision=1;p.updatedAt=Date.now();state.trainingPlans=Array.isArray(state.trainingPlans)?state.trainingPlans:[];state.trainingPlans.unshift(p);state.activeTrainingPlanId=p.id;state.planTitle=p.name;applyCanonicalWithoutSave(p);if(!save())throw new Error('Falha ao salvar o plano importado.');renderWorkout?.();renderPlans();}catch(error){state=before;console.error('FORMA: falha ao restaurar detalhes do plano importado',error);alert('O plano foi importado, mas não foi possível restaurar os detalhes avançados. Confira o backup antes de continuar.');}}return result;};
  wrapped.__formaCanonicalWrapped=true;wrapped.original=original;window.importWorkoutPlan=wrapped;
 }
}
function applyCanonicalWithoutSave(plan){
 state.customWorkouts={};state.exerciseExecution={};
 const sessions=new Map((plan.sessions||[]).map(s=>[s.id,s]));workouts.splice(0,workouts.length);
 state.workoutDayTypes={};state.workoutMethods={};state.exerciseExecution=state.exerciseExecution||{};
 for(let i=0;i<7;i++){const slot=(plan.schedule||[]).find(x=>Number(x.weekday)===i)||{weekday:i,rest:false,sessionId:null},s=sessions.get(slot.sessionId);workouts.push({day:DAYS[i],short:SHORT[i],title:slot.rest?'Dia de descanso':s?.title||'Dia sem ficha',sub:s?.focus||'',ex:slot.rest?[]:(s?.exercises||[]).map(makeLegacyExercise)});if(slot.rest)state.workoutDayTypes[String(i)]='rest';else state.workoutDayTypes[String(i)]='training';if(s){state.workoutMethods[String(i)]={};s.exercises.forEach(ex=>{if(ex.method&&ex.method!=='none')state.workoutMethods[String(i)][norm(ex.name)]={type:ex.method,groupId:ex.groupId||'',prescriptions:clone(ex.prescriptions||[]),restBetweenStages:ex.restBetweenStages,restAfterRound:ex.restAfterRound};});}}
 state.generatedWorkoutPlan=workouts.map(w=>({...w,ex:w.ex.map(x=>x.slice())}));
 workouts.forEach((w,i)=>{const slot=(plan.schedule||[]).find(x=>Number(x.weekday)===i),s=sessions.get(slot?.sessionId),keys=window.FORMAExerciseExecution?.getExerciseKeys?.(i)||[];(s?.exercises||[]).forEach((ex,j)=>{if(keys[j]&&ex.executionType==='time')state.exerciseExecution[keys[j]]={type:'time',durationSeconds:ex.durationSeconds||30};});});
}
function boot(){
 ensure();const migrated=migrate();wrapPersistence();wrapExport();wrapImport();if(migrated)save();renderPlans();wireLibrary();addWeekSaveButton();
 const section=document.getElementById('libraryStrengthSection');if(section)new MutationObserver(()=>{renderPlans();}).observe(section,{childList:true,subtree:false});
 const week=document.getElementById('weekButtons');if(week)new MutationObserver(()=>addWeekSaveButton()).observe(week,{childList:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
window.FORMACanonicalTrainingPlan={version:1,getActive:activePlan,list:()=>{ensure();return clone(state.trainingPlans);},saveCurrent:saveCurrentPlan,activate,exportPlan,sync:syncActiveFromRuntime};
})();