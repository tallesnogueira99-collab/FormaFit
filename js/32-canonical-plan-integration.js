/* FORMA — integração dos planos personalizados com o plano canônico (v2). */
(function(){
'use strict';
if(window.__FORMA_CANONICAL_INTEGRATION_V2__)return;
window.__FORMA_CANONICAL_INTEGRATION_V2__=true;
const DAYS=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
const SHORT=['SEG','TER','QUA','QUI','SEX','SÁB','DOM'];
const clone=v=>JSON.parse(JSON.stringify(v??null));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=(v,d=0)=>Number.isFinite(Number(v))?Math.max(0,Math.round(Number(v))):d;
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function ensure(){state.trainingPlans=Array.isArray(state.trainingPlans)?state.trainingPlans:[];state.customStrengthPlans=Array.isArray(state.customStrengthPlans)?state.customStrengthPlans:[];}
function toCanonicalExercise(x,index,planId){
 const timed=x.executionType==='time';
 const prescriptions=clone(x._prescriptions||x.prescriptions||[]);
 return {
  id:String(x.id||planId+'-ex-'+index),catalogId:String(x.catalogId||''),name:String(x.name||'Exercício'),
  muscle:String(x.muscle||x.focus||''),sets:Math.max(1,Math.min(12,num(x.sets,3))),
  executionType:timed?'time':'reps',reps:timed?null:String(x.reps??10),
  durationSeconds:timed?Math.max(1,num(x.durationSeconds,30)):null,
  durationUnit:'seconds',restSeconds:Math.min(900,num(x.restSeconds,90)),
  method:String(x.method||'none'),groupId:String(x.groupId||''),
  prescriptions,restBetweenStages:Math.min(120,num(x.restBetweenStages,15)),
  restAfterRound:Math.min(900,num(x.restAfterRound,90)),
  prescriptionText:String(x.prescriptionText||'')
 };
}
function syncLibraryPlans(){
 ensure();let changed=false;
 state.customStrengthPlans.forEach(p=>{
  if(!p||!p.id)return;
  const id='library-'+String(p.id),at=state.trainingPlans.findIndex(x=>x.id===id),old=at>=0?state.trainingPlans[at]:null;
  if(old&&old.status!=='draft')return;
  const next={
   id,schemaVersion:1,sourceLibraryPlanId:String(p.id),name:String(p.title||'Plano personalizado'),
   objective:String(p.sub||''),status:'draft',revision:Math.max(1,num(old?.revision,1)),
   createdAt:num(p.createdAt,Date.now()),updatedAt:num(p.updatedAt,p.createdAt||Date.now()),
   sessions:[{id:'session-'+id,weekday:null,title:String(p.title||'Treino personalizado'),focus:String(p.sub||''),exercises:(Array.isArray(p.exercises)?p.exercises:[]).map((x,i)=>toCanonicalExercise(x,i,id))}],
   schedule:DAYS.map((_,weekday)=>({weekday,sessionId:null,rest:false}))
  };
  const fingerprint=x=>JSON.stringify({name:x.name,objective:x.objective,sessions:x.sessions});
  if(old&&fingerprint(old)===fingerprint(next))return;
  if(old){next.revision=old.revision+1;next.createdAt=old.createdAt;state.trainingPlans[at]=next;}
  else state.trainingPlans.unshift(next);
  changed=true;
 });
 return changed;
}
function active(){ensure();return state.trainingPlans.find(p=>p.id===state.activeTrainingPlanId)||null;}
function makeWeeklyFromDraft(draft,weekday){
 const current=active(),base=current?clone(current):null;
 let plan=base||{id:'training-plan-'+Date.now().toString(36),schemaVersion:1,name:draft.name,objective:draft.objective,status:'active',revision:0,createdAt:Date.now(),sessions:[],schedule:DAYS.map((_,i)=>({weekday:i,sessionId:null,rest:false}))};
 const source=(draft.sessions||[])[0];if(!source)throw new Error('O plano não contém uma sessão válida.');
 const session=clone(source);session.id='session-'+draft.id+'-'+Date.now().toString(36);session.weekday=weekday;
 plan.sessions=Array.isArray(plan.sessions)?plan.sessions:[];
 plan.sessions.push(session);
 plan.schedule=Array.isArray(plan.schedule)?plan.schedule:DAYS.map((_,i)=>({weekday:i,sessionId:null,rest:false}));
 let slot=plan.schedule.find(x=>Number(x.weekday)===weekday);
 if(!slot){slot={weekday,sessionId:null,rest:false};plan.schedule.push(slot);}
 if(slot.sessionId||slot.rest){if(!confirm(DAYS[weekday]+' já possui uma programação. Deseja substituí-la por este treino?'))return null;}
 slot.sessionId=session.id;slot.rest=false;
 plan.id='training-plan-'+Date.now().toString(36);plan.name=current?current.name:draft.name;
 plan.objective=current?current.objective:draft.objective;plan.status='active';
 plan.revision=(current?.revision||0)+1;plan.updatedAt=Date.now();plan.createdAt=current?.createdAt||Date.now();
 return plan;
}
function addToWeek(planId,weekday){
 ensure();weekday=Number(weekday);if(!Number.isInteger(weekday)||weekday<0||weekday>6){alert('Escolha um dia da semana.');return;}
 if(state.sessionActive){alert('Finalize ou pause a sessão em andamento antes de alterar o plano semanal.');return;}
 const draft=state.trainingPlans.find(p=>p.id===planId&&p.status==='draft');if(!draft){alert('Não encontrei esse plano na biblioteca.');return;}
 const next=makeWeeklyFromDraft(draft,weekday);if(!next)return;
 const before=clone(state.trainingPlans),oldActive=state.activeTrainingPlanId;
 state.trainingPlans.forEach(p=>{if(p.status==='active')p.status='archived';});
 state.trainingPlans.unshift(next);
 if(!save()){state.trainingPlans=before;state.activeTrainingPlanId=oldActive;alert('Não foi possível salvar a nova programação.');return;}
 const ok=window.FORMACanonicalTrainingPlan?.activate?.(next.id);
 if(!ok){state.trainingPlans=before;state.activeTrainingPlanId=oldActive;save();return;}
 state.trainingPlans.forEach(p=>{p.status=p.id===next.id?'active':p.status==='active'?'archived':p.status;});
 save();render();alert('Treino adicionado à semana de '+DAYS[weekday]+'. O restante da programação foi preservado.');
}
function exportJSON(plan){
 const exported=clone(plan);if(exported.status==='draft'&&exported.sessions?.length){exported.status='active';exported.schedule=[{weekday:0,sessionId:exported.sessions[0].id,rest:false}];}
 const payload={format:'FORMA_WORKOUT_PLAN',version:1,name:plan.name,objective:plan.objective,canonicalPlan:exported,days:(exported.schedule||[]).map(slot=>{
  const s=(plan.sessions||[]).find(x=>x.id===slot.sessionId);
  return {day:DAYS[slot.weekday],short:SHORT[slot.weekday],title:slot.rest?'Dia de descanso':s?.title||'Dia sem ficha',subtitle:s?.focus||'',restDay:!!slot.rest,exercises:(s?.exercises||[]).map(clone)};
 })};
 const blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
 a.href=url;a.download=(plan.name||'plano-forma').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()+'.json';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
function exportPDF(plan){
 if(plan.status==='draft'&&plan.sessions?.length){plan=clone(plan);plan.schedule=[{weekday:0,sessionId:plan.sessions[0].id,rest:false}];}
 const fmt=v=>esc(v??'—'),sessions=new Map((plan.sessions||[]).map(s=>[s.id,s]));
 const days=(plan.schedule||[]).map(slot=>{
  const s=sessions.get(slot.sessionId),title=slot.rest?'Dia de descanso':s?.title||'Dia sem ficha';
  const rows=(s?.exercises||[]).map((ex,i)=>{
   const prescription=Array.isArray(ex.prescriptions)&&ex.prescriptions.length?'Etapas: '+ex.prescriptions.map(p=>String(p.reps??'')+' reps @ '+String(p.weight??'')+' kg').join(' · '):'';
   const method=ex.method&&ex.method!=='none'?ex.method.replace(/_/g,' '):'Séries tradicionais';
   const group=ex.groupId?'Grupo '+ex.groupId:'';
   const details=[method,group,prescription].filter(Boolean).join(' · ');
   const dose=ex.executionType==='time'?(num(ex.durationSeconds,30)+' s'):(String(ex.reps||'—')+' reps');
   return '<tr><td>'+(i+1)+'</td><td><strong>'+fmt(ex.name)+'</strong>'+(details?'<div class="muted">'+fmt(details)+'</div>':'')+'</td><td>'+fmt(ex.sets)+'</td><td>'+fmt(dose)+'</td><td>'+fmt(num(ex.restSeconds)+' s')+'</td></tr>';
  }).join('');
  return '<section class="section"><h2>'+fmt(DAYS[slot.weekday])+' — '+fmt(title)+'</h2>'+(s?.focus?'<p class="muted">'+fmt(s.focus)+'</p>':'')+(slot.rest?'<p>Dia reservado para recuperação.</p>':'<table class="table"><thead><tr><th>#</th><th>Exercício</th><th>Séries</th><th>Execução</th><th>Descanso</th></tr></thead><tbody>'+(rows||'<tr><td colspan="5">Nenhum exercício cadastrado.</td></tr>')+'</tbody></table>')+'</section>';
 }).join('');
 const content='<div class="stats"><div class="stat"><span>Plano</span><strong>'+fmt(plan.name)+'</strong></div><div class="stat"><span>Objetivo</span><strong>'+fmt(plan.objective||'Não informado')+'</strong></div><div class="stat"><span>Dias de treino</span><strong>'+((plan.schedule||[]).filter(x=>x.sessionId&&!x.rest).length)+'</strong></div><div class="stat"><span>Dias de descanso</span><strong>'+((plan.schedule||[]).filter(x=>x.rest).length)+'</strong></div></div>'+days;
 if(typeof window.openFormaPrintDocument==='function')window.openFormaPrintDocument(plan.name,'Plano de musculação · '+(plan.objective||'Plano personalizado'),content,document.getElementById('workoutImportStatus'));
 else alert('A exportação em PDF não está disponível neste momento.');
}
function render(){
 ensure();
 const section=document.getElementById('libraryStrengthSection');if(!section)return;
 let host=document.getElementById('formaStandaloneStrengthPlans');
 if(!host){host=document.createElement('section');host.id='formaStandaloneStrengthPlans';host.className='forma-standalone-plans';const canonical=document.getElementById('formaCanonicalPlans');(canonical||section).insertAdjacentElement(canonical?'afterend':'beforeend',host);}
 const drafts=state.trainingPlans.filter(p=>p.status==='draft');
 host.innerHTML='<div class="forma-standalone-head"><div><span class="eyebrow">PLANOS CRIADOS MANUALMENTE</span><h3>Planos personalizados da biblioteca</h3><p>Treinos montados sem depender da geração automática. Escolha em qual dia cada sessão entra na sua programação semanal.</p></div><span class="forma-canonical-count">'+drafts.length+'</span></div>'+
 (drafts.length?'<div class="forma-standalone-grid">'+drafts.map(p=>'<article class="forma-standalone-card"><div class="forma-standalone-title"><strong>'+esc(p.name)+'</strong><span>RASCUNHO</span></div><p>'+esc(p.objective||'Objetivo não informado')+'</p><small>'+((p.sessions||[])[0]?.exercises||[]).length+' exercícios · '+((p.sessions||[])[0]?.exercises||[]).filter(x=>x.executionType==='time').length+' por duração</small><div class="forma-standalone-controls"><label>Adicionar à semana<select data-plan-weekday="'+esc(p.id)+'"><option value="">Escolha o dia</option>'+DAYS.map((d,i)=>'<option value="'+i+'">'+d+'</option>').join('')+'</select></label><button type="button" class="btn" data-plan-add="'+esc(p.id)+'">Adicionar à semana</button></div><div class="forma-standalone-actions"><button type="button" class="btn secondary" data-plan-json="'+esc(p.id)+'">Exportar JSON</button><button type="button" class="btn secondary" data-plan-pdf="'+esc(p.id)+'">Exportar PDF</button></div></article>').join('')+'</div>':'<p class="forma-standalone-empty">Os planos criados no construtor da Biblioteca aparecerão aqui e poderão ser associados a qualquer dia da semana.</p>');
}
function refreshAfterSave(){
 const changed=syncLibraryPlans();
 if(changed){try{window.FORMACanonicalTrainingPlan?.sync?.();}catch(_){}}
 render();
}
function wrapSave(){
 if(typeof window.save!=='function'||window.save.__formaIntegrationV2)return;
 const original=window.save;
 const wrapped=function(){refreshAfterSave();return original.apply(this,arguments);};
 wrapped.__formaIntegrationV2=true;wrapped.original=original;window.save=wrapped;
}
function snapshotCompletedSession(){
 const button=document.getElementById('sessionFinish');if(!button||button.dataset.formaSnapshotBound)return;
 button.dataset.formaSnapshotBound='1';
 button.addEventListener('click',()=>{const sessionId=String(state.sessionId||'');if(!sessionId)return;const plan=active();const day=Number(state.sessionDay),slot=plan?.schedule?.find(x=>Number(x.weekday)===day),session=plan?.sessions?.find(x=>x.id===slot?.sessionId);const snapshot=plan&&session?{planId:plan.id,planName:plan.name,planRevision:plan.revision,sessionId:session.id,sessionTitle:session.title,objective:plan.objective,exercises:clone(session.exercises)}:null;if(!snapshot)return;setTimeout(()=>{const record=(state.sessionHistory||[]).find(x=>String(x.id)===sessionId);if(record&&!record.canonicalPlanSnapshot){record.canonicalPlanSnapshot=snapshot;window.save?.();}},0);},{capture:true});
}
function addActivePdfButton(){const card=document.querySelector('#formaCanonicalPlans .forma-canonical-card.is-active');if(!card||card.querySelector('[data-canonical-pdf]'))return;const id=state.activeTrainingPlanId;if(!id)return;const actions=card.querySelector('.forma-canonical-actions');if(actions){const button=document.createElement('button');button.type='button';button.className='btn secondary';button.dataset.canonicalPdf=id;button.textContent='Exportar PDF';actions.append(button);}}
function wire(){
 const section=document.getElementById('libraryStrengthSection');
 if(section&&!section.dataset.formaStandaloneWired){section.dataset.formaStandaloneWired='1';section.addEventListener('click',e=>{
  const add=e.target.closest('[data-plan-add]');if(add){const select=section.querySelector('[data-plan-weekday="'+CSS.escape(add.dataset.planAdd)+'"]');if(!select?.value){alert('Escolha o dia da semana antes de adicionar.');return;}addToWeek(add.dataset.planAdd,select.value);return;}
  const json=e.target.closest('[data-plan-json]');if(json){const p=state.trainingPlans.find(x=>x.id===json.dataset.planJson);if(p)exportJSON(p);return;}
  const pdf=e.target.closest('[data-plan-pdf]');if(pdf){const p=state.trainingPlans.find(x=>x.id===pdf.dataset.planPdf);if(p)exportPDF(p);return;}const canonicalPdf=e.target.closest('[data-canonical-pdf]');if(canonicalPdf){const p=state.trainingPlans.find(x=>x.id===canonicalPdf.dataset.canonicalPdf);if(p)exportPDF(p);}
 });}
}
function boot(){
 ensure();syncLibraryPlans();wrapSave();render();wire();addActivePdfButton();snapshotCompletedSession();
 const section=document.getElementById('libraryStrengthSection');if(section)new MutationObserver(()=>{render();wire();addActivePdfButton();}).observe(section,{childList:true,subtree:false});const canonicalHost=document.getElementById('formaCanonicalPlans');if(canonicalHost)new MutationObserver(()=>addActivePdfButton()).observe(canonicalHost,{childList:true,subtree:true});
 const finish=document.getElementById('sessionFinish');if(finish)new MutationObserver(()=>snapshotCompletedSession()).observe(finish.parentElement||finish,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
window.FORMACanonicalPlanIntegration={version:2,refresh:refreshAfterSave,addToWeek,exportJSON,exportPDF};
})();