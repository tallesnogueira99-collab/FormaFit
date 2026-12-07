/* FORMA — motor cardiovascular unificado (modelo v2).
 * Mantém prescrição, execução, medições e estimativas em campos separados.
 * Não acessa nem altera o banco: opera somente sobre o estado do perfil ativo.
 */
(function(root){
 'use strict';
 const VERSION=2;
 const $=id=>typeof document!=='undefined'?document.getElementById(id):null;
 const finite=n=>Number.isFinite(Number(n))?Number(n):null;
 const round=(n,d=2)=>{const p=10**d;return Math.round((Number(n)||0)*p)/p;};
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const MET={caminhada:3.5,corrida:8.3,bicicleta:5.5,eliptico:5,escada:6.5,remo:6,natacao:6,corda:9,hiit:7,fitdance:5.5,outro:4};
 function modalityOf(s){return String(s?.modality||s?.type||s?.plan?.type||'Outra modalidade');}
 function durationOf(s){const sec=finite(s?.durationSeconds);if(sec!==null&&sec>0)return sec;const legacy=finite(s?.duration);if(legacy!==null&&legacy>0)return s?.hint||s?.completedAt||legacy>360?legacy:legacy*60;return 0;}
 function normalizeStep(step,index=0,plan={}){
  const seconds=durationOf(step);
  return {id:String(step?.id||'stage-'+(index+1)),name:String(step?.name||'Etapa '+(index+1)),modality:modalityOf({...step,type:step?.type||plan.type}),durationSeconds:Math.max(0,Math.round(seconds)),targetRpe:finite(step?.targetRpe??step?.rpe??plan.effort),parameters:step?.parameters&&typeof step.parameters==='object'?{...step.parameters}:{},metProfile:step?.metProfile&&typeof step.metProfile==='object'?{...step.metProfile}:plan?.metProfile&&typeof plan.metProfile==='object'?{...plan.metProfile}:null,notes:String(step?.notes||step?.hint||'')};
 }
 function normalizePlan(plan){
  const p=plan&&typeof plan==='object'?plan:{};
  const steps=Array.isArray(p.steps)?p.steps.map((s,i)=>normalizeStep(s,i,p)):[];
  return {...p,schemaVersion:VERSION,structureVersion:2,modality:String(p.type||p.modality||steps[0]?.modality||'Outra modalidade'),protocol:String(p.protocol||p.format||'continuous'),steps};
 }
 function weightAt(state,date){
  const entries=Array.isArray(state?.progress)?state.progress.filter(x=>x&&finite(x.weight)>0&&/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||''))).slice().sort((a,b)=>a.date.localeCompare(b.date)):[];
  let chosen=null;for(const item of entries){if(!date||item.date<=date)chosen=item;}
  if(chosen)return {kg:Number(chosen.weight),source:'pesagem mais próxima anterior ou do dia'};
  const current=finite(state?.profileData?.weight);
  if(current>0)return {kg:current,source:'peso atual do perfil'};
  if(entries.length)return {kg:Number(entries[entries.length-1].weight),source:'última pesagem disponível'};
  return null;
 }
 function metFor(modality,rpe,speed){
  const m=norm(modality);let key='outro',speedValue=finite(speed);
  if(speedValue>0&&/esteira|caminhada|corrida/.test(m)){key=speedValue<4?'caminhada':speedValue<5.5?'caminhada':speedValue<7?'caminhada':speedValue<8?'corrida':speedValue<10?'corrida':'corrida';}else if(m.includes('caminhada'))key='caminhada';else if(m.includes('corrida'))key='corrida';else if(m.includes('bicicleta'))key='bicicleta';else if(m.includes('eliptico'))key='eliptico';else if(m.includes('escada'))key='escada';else if(m.includes('remo'))key='remo';else if(m.includes('natacao'))key='natacao';else if(m.includes('corda'))key='corda';else if(m.includes('hiit'))key='hiit';else if(m.includes('fitdance')||m.includes('danca'))key='fitdance';
  let met=MET[key],eff=finite(rpe);if(speedValue>0&&/esteira|caminhada|corrida/.test(m)){met=speedValue<4?2.8:speedValue<5.5?3.5:speedValue<7?5:speedValue<8?6.5:speedValue<10?8.3:9.8;}
  if(eff!==null){if(eff>=8)met*=1.18;else if(eff>=7)met*=1.1;else if(eff<=3)met*=.82;else if(eff<=4)met*=.92;}
  return Math.max(2,Math.min(12,met));
 }
 function treadmill(step,weightKg,seconds){
  const p=step.parameters||{},speed=finite(p.speed),grade=(finite(p.incline)??0)/100;
  if(!(speed>0)||!(seconds>0))return null;
  const mpm=speed*1000/60;let vo2,method;
  if(mpm>=50&&mpm<=100){vo2=3.5+.1*mpm+1.8*mpm*grade;method='Equação ACSM de caminhada';}
  else if(mpm>=134&&mpm<=268){vo2=3.5+.2*mpm+.9*mpm*grade;method='Equação ACSM de corrida';}
  else return null;
  if(!(vo2>0))return null;
  const minutes=seconds/60,km=speed*minutes/60,kcal=vo2*weightKg/1000*5*minutes;
  return {kcal,distanceKm:km,method,detail:'velocidade e inclinação prescritas',confidence:'estimativa baseada em parâmetros prescritos'};
 }
 function cyclingPower(step,weightKg,seconds){
  const watts=finite(step.parameters?.watts);if(!(watts>0)||!(seconds>0)||!(weightKg>0))return null;
  // ACSM cycle ergometer: VO2 (mL/kg/min) = 10.8 × W/kg + 7.
  const vo2=10.8*watts/weightKg+7,minutes=seconds/60,kcal=vo2*weightKg/1000*5*minutes;
  const speed=finite(step.parameters?.speed),distanceKm=speed>0?speed*minutes/60:null;
  return {kcal,distanceKm,method:'Equação metabólica para cicloergômetro (potência)',detail:'potência informada; distância somente quando há velocidade',confidence:'estimativa baseada em potência informada'};
 }
 function estimateStep(raw,weightKg,defaultModality){
  const step=normalizeStep({...raw,modality:raw?.modality||defaultModality}),seconds=step.durationSeconds;
  if(!(seconds>0)||!(weightKg>0))return null;
  const modality=norm(step.modality),isTreadmill=/esteira|caminhada|corrida/.test(modality);
  let result=isTreadmill?treadmill(step,weightKg,seconds):null;
  if(!result&&/bicicleta/.test(modality))result=cyclingPower(step,weightKg,seconds);
  if(!result){
   const speed=finite(step.parameters?.speed),profile=step.metProfile||null,effort=finite(step.targetRpe),metKey=effort!==null?(effort>=7?'vigorous':effort<=4?'light':'moderate'):(profile?.defaultIntensity||'moderate'),customMet=profile?finite(profile[metKey]):null,met=customMet!==null?customMet:metFor(step.modality,step.targetRpe,speed),minutes=seconds/60;
   const pace=finite(step.parameters?.paceSeconds);let distanceKm=speed>0?speed*minutes/60:null;if(distanceKm===null&&pace>0&&modality.includes('remo'))distanceKm=seconds/pace*.5;if(distanceKm===null&&pace>0&&modality.includes('natacao'))distanceKm=seconds/pace*.1;
   result={kcal:met*3.5*weightKg/200*minutes,distanceKm,method:'MET · '+step.modality+(profile?.source?' · '+profile.source:''),detail:'duração, modalidade, esforço e peso',confidence:profile?.confidence||'estimativa aproximada'};
  }
  return {...result,kcal:Math.max(0,result.kcal),durationSeconds:seconds,modality:step.modality};
 }
 function executedSteps(session){
  const rows=Array.isArray(session?.completedSteps)?session.completedSteps.map(x=>{const planned=x.planned||x;return {...planned,durationSeconds:durationOf(planned)};}):[];
  return rows.filter(x=>durationOf(x)>0);
 }
 function estimateSession(session,state){
  if(!session)return null;
  const date=String(session.date||session.sessionDate||session.startedAt||'').slice(0,10),weight=weightAt(state,date);
  if(!weight)return null;
  let steps=executedSteps(session),source='etapas executadas registradas';
  if(!steps.length){
   if(session.source==='forma-cardio-live')return null;
   const minutes=finite(session.duration);if(!(minutes>=3&&minutes<=360))return null;
   steps=[{modality:session.type||'Outra modalidade',durationSeconds:minutes*60,targetRpe:session.effort}];source='duração e modalidade registradas';
  }
  const estimates=steps.map(s=>estimateStep(s,weight.kg,session.type)).filter(Boolean);
  if(!estimates.length)return null;
  const kcal=estimates.reduce((n,x)=>n+x.kcal,0),knownDistance=estimates.filter(x=>x.distanceKm!==null&&x.distanceKm!==undefined);let distanceKm=knownDistance.length===estimates.length?knownDistance.reduce((n,x)=>n+x.distanceKm,0):null,distanceSource=distanceKm!==null?'estimated-from-prescription':null;
  const seconds=estimates.reduce((n,x)=>n+x.durationSeconds,0),pace=String(session.pace||'').trim().match(/^(\d{1,2}):(\d{2})$/);
  if(distanceKm===null&&pace&&/caminhada|corrida|esteira/.test(norm(session.type))){const paceSeconds=Number(pace[1])*60+Number(pace[2]);if(paceSeconds>0){distanceKm=seconds/paceSeconds;distanceSource='estimated-from-recorded-pace';}}
  return {version:VERSION,kcal:Math.round(kcal),distanceKm:distanceKm===null?null:round(distanceKm,3),distanceSource,durationMin:round(seconds/60,1),weightKg:weight.kg,weightSource:weight.source,method:[...new Set(estimates.map(x=>x.method))].join(' + '),confidence:[...new Set(estimates.map(x=>x.confidence))].join('; '),dataBasis:source,estimatedAt:new Date().toISOString(),grossEnergy:true};
 }
 function enrichSession(session,state){
  if(!session||typeof session!=='object')return false;
  const hasManual=session.calories!==null&&session.calories!==undefined&&session.calories!==''&&finite(session.calories)>0;
  const estimate=estimateSession(session,state);if(!estimate)return false;
  let changed=false;
  if(!hasManual&&!session.calorieEstimate&&!session.estimatedCalories){session.calorieEstimate=estimate;changed=true;}
  if((session.distance===null||session.distance===undefined||session.distance==='')&&estimate.distanceKm!==null){session.distance=estimate.distanceKm;session.distanceSource=estimate.distanceSource||'estimated-from-prescription';changed=true;}
  return changed;
 }
 function estimateActive(session,state,now=Date.now()){
  if(!session)return null;
  const completed=executedSteps(session),step=session.steps?.[session.currentStep];
  if(step){
   const total=durationOf(step);let elapsed=0;
   if(session.openEnded)elapsed=Math.max(0,(finite(session.elapsedSeconds)||0)+(session.running&&session.resumeAt?Math.max(0,(now-session.resumeAt)/1000):0));
   else {const remaining=session.running&&finite(session.endsAt)?Math.max(0,(session.endsAt-now)/1000):finite(session.remainingSeconds)||0;elapsed=Math.max(0,Math.min(total,total-remaining));}
   if(elapsed>0)completed.push({...step,durationSeconds:elapsed});
  }
  if(!completed.length)return null;
  const draft={...session,source:'forma-cardio-live',completedSteps:completed.map((planned,index)=>({index,planned}))};
  return estimateSession(draft,state);
 }
 function enrichAll(state){
  if(!state)return 0;let count=0;
  (Array.isArray(state.cardioSessions)?state.cardioSessions:[]).forEach(s=>{if(enrichSession(s,state))count++;});
  return count;
 }

 function injectProgress(){
  const root=$('progressCardioView');if(!root||!root.querySelector)return;
  let panel=$('formaCardioDashboardV2');
  if(!panel){panel=document.createElement('section');panel.id='formaCardioDashboardV2';panel.className='cardio-v2-dashboard';const period=$('cardioProgressPeriod'),periodCard=period?.closest('.cardio-progress-period');root.insertBefore(panel,periodCard?periodCard.nextSibling:root.firstChild);}
  const sessions=(Array.isArray(state?.cardioSessions)?state.cardioSessions:[]).slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.createdAt||0)-(a.createdAt||0));
  const period=$('cardioProgressPeriod')?.value||'30',cutoff=period==='all'?null:new Date(Date.now()-Number(period)*86400000);
  const rows=sessions.filter(s=>!cutoff||!s.date||new Date(String(s.date).slice(0,10)+'T23:59:59')>=cutoff);
  const minutes=rows.reduce((n,s)=>n+(finite(s.duration)||0),0);
  const distances=rows.filter(s=>finite(s.distance)>0),distance=distances.reduce((n,s)=>n+Number(s.distance),0),distanceEstimated=distances.filter(s=>String(s.distanceSource||'').startsWith('estimated')).length,distanceReported=distances.length-distanceEstimated;
  const energies=rows.map(s=>{const manual=s.calories!==null&&s.calories!==undefined&&s.calories!==''&&finite(s.calories)>0;const est=s.calorieEstimate||s.estimatedCalories;return manual?{kcal:Number(s.calories),kind:'informada'}:finite(est?.kcal)>0?{kcal:Number(est.kcal),kind:'estimada'}:null;}).filter(Boolean);
  const kcal=energies.reduce((n,x)=>n+x.kcal,0),estimated=energies.filter(x=>x.kind==='estimada').length,reported=energies.length-estimated;
  const weeks=[];for(let i=3;i>=0;i--){const end=new Date();end.setDate(end.getDate()-i*7);const start=new Date(end);start.setDate(start.getDate()-6);const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');const total=sessions.filter(s=>String(s.date||'')>=key(start)&&String(s.date||'')<=key(end)).reduce((n,s)=>n+(finite(s.duration)||0),0);weeks.push({label:i===0?'Atual':i+' sem.',minutes:total});}
  const max=Math.max(1,...weeks.map(w=>w.minutes));
  const fmt=n=>Math.round(n).toLocaleString('pt-BR');
  panel.innerHTML='<div class="cardio-v2-head"><div><span class="eyebrow">VISÃO GERAL</span><h3>Seu condicionamento cardiovascular</h3><p>Dados registrados e estimativas identificados separadamente.</p></div><span class="cardio-v2-period">'+(period==='all'?'Todo o histórico':period+' dias')+'</span></div><div class="cardio-v2-metrics"><article><span>Sessões</span><strong>'+rows.length+'</strong><small>no período</small></article><article><span>Tempo total</span><strong>'+fmt(minutes)+' min</strong><small>atividade acumulada</small></article><article><span>Distância</span><strong>'+(distances.length?distance.toLocaleString('pt-BR',{maximumFractionDigits:2})+' km':'—')+'</strong><small>'+(distances.length?distanceEstimated+' estimadas · '+distanceReported+' informadas':'sem dados suficientes')+'</small></article><article><span>Gasto energético</span><strong>'+(energies.length?fmt(kcal)+' kcal':'—')+'</strong><small>'+estimated+' estimadas · '+reported+' informadas</small></article></div><div class="cardio-v2-chart-head"><strong>Minutos por semana</strong><span>Últimas quatro semanas</span></div><div class="cardio-v2-week-chart">'+weeks.map(w=>'<div class="cardio-v2-week"><strong>'+w.minutes+' min</strong><div class="cardio-v2-track"><i style="height:'+Math.max(2,w.minutes/max*100)+'%"></i></div><small>'+w.label+'</small></div>').join('')+'</div><p class="cardio-v2-footnote">Distância e calorias podem ser estimadas a partir dos parâmetros prescritos. Elas não representam leitura automática do equipamento. Sessões sem dados suficientes não recebem valores artificiais.</p>';
  const oldStats=$('cardioProgressStats');if(oldStats)oldStats.hidden=true;
  const oldChart=$('cardioWeekChart');if(oldChart){const section=oldChart.closest('.cardio-progress-panel');if(section)section.hidden=true;}
 }
 function attachRuntime(){
  if(root.FORMA_CardioRuntime&&!root.__formaCardioV2Runtime){
   const runtime=root.FORMA_CardioRuntime,oldLive=runtime.renderLive,oldProgress=runtime.renderCardioProgress,oldGlobalProgress=root.renderFormaCardioProgress;
   if(typeof oldLive==='function')runtime.renderLive=function(){const result=oldLive.apply(this,arguments);const session=state?.cardioActiveSession;if(session){let box=$('formaCardioLiveEstimate');const host=document.querySelector('.cardio-live-stats');if(host&&!box){box=document.createElement('div');box.id='formaCardioLiveEstimate';box.className='cardio-live-estimate';host.appendChild(box);}const estimate=estimateActive(session,state);if(box)box.innerHTML=estimate?'<span>Gasto estimado</span><strong>'+fmtKcal(estimate.kcal)+' kcal</strong><small>'+(estimate.distanceKm!==null?estimate.distanceKm.toLocaleString('pt-BR',{maximumFractionDigits:2})+' km estimados · ':'')+'não medido pelo aparelho</small>':'<span>Gasto estimado</span><strong>Calculando…</strong><small>Disponível após registrar tempo de atividade</small>'; }return result;};
   if(typeof oldProgress==='function')runtime.renderCardioProgress=function(){const result=oldProgress.apply(this,arguments);injectProgress();return result;};
   if(typeof oldGlobalProgress==='function')root.renderFormaCardioProgress=function(){const result=oldGlobalProgress.apply(this,arguments);injectProgress();return result;};
   root.__formaCardioV2Runtime=true;
  }
 }
 function fmtKcal(n){return Math.round(Number(n)||0).toLocaleString('pt-BR');}
 function refreshLiveEstimate(){
  if(!state?.cardioActiveSession||typeof document==='undefined')return;
  const host=document.querySelector('.cardio-live-stats');if(!host)return;
  let box=$('formaCardioLiveEstimate');if(!box){box=document.createElement('div');box.id='formaCardioLiveEstimate';box.className='cardio-live-estimate';host.appendChild(box);}
  const estimate=estimateActive(state.cardioActiveSession,state);
  box.innerHTML=estimate?'<span>Gasto energético estimado</span><strong>'+fmtKcal(estimate.kcal)+' kcal</strong><small>'+(estimate.distanceKm!==null?estimate.distanceKm.toLocaleString('pt-BR',{maximumFractionDigits:2})+' km estimados · ':'')+'estimativa, não leitura do aparelho</small>':'<span>Gasto energético estimado</span><strong>Calculando…</strong><small>Será exibido quando houver tempo de atividade registrado</small>';
 }
 function observeLiveClock(){
  const node=$('cardioLiveRemaining');if(!node||root.__formaCardioV2ClockObserver||typeof MutationObserver==='undefined')return;
  const observer=new MutationObserver(refreshLiveEstimate);observer.observe(node,{childList:true,characterData:true,subtree:true});root.__formaCardioV2ClockObserver=observer;
 }

 function capturePartialStep(event){
  if(!event.target?.closest?.('#finishCardioSession'))return;
  const session=state?.cardioActiveSession;if(!session)return;
  session.completedSteps=Array.isArray(session.completedSteps)?session.completedSteps:[];
  const index=Number(session.currentStep)||0;if(session.completedSteps.some(x=>Number(x.index)===index))return;
  const step=session.steps?.[index];if(!step)return;
  let seconds=0;
  if(session.openEnded)seconds=Math.max(0,(finite(session.elapsedSeconds)||0)+(session.resumeAt?Math.max(0,(Date.now()-session.resumeAt)/1000):0));
  else {const remaining=session.running&&finite(session.endsAt)?Math.max(0,(session.endsAt-Date.now())/1000):finite(session.remainingSeconds)||0;seconds=Math.max(0,durationOf(step)-remaining);}
  if(seconds>=3)session.completedSteps.push({index,planned:{...step,durationSeconds:Math.round(seconds)},completedAt:Date.now(),partial:true});
 }
 function wrapSaveForCardio(){
  if(typeof root.save!=='function'||root.__formaCardioV2SaveWrapped)return;
  const original=root.save;
  root.save=function(){try{if(typeof state!=='undefined')enrichAll(state);}catch(error){console.warn('Falha ao calcular dados cardiovasculares antes de salvar.',error);}const result=original.apply(this,arguments);if($('progressCardioView')&&!$('progressCardioView').hidden)injectProgress();return result;};
  root.__formaCardioV2SaveWrapped=true;
 }
 function refreshAll(){
  if(!state)return;
  const changed=enrichAll(state);if(changed&&typeof save==='function')save();
  injectProgress();
 }
 if(typeof document!=='undefined'){
  document.addEventListener('click',capturePartialStep,true);
  document.addEventListener('change',e=>{if(e.target?.id==='cardioProgressPeriod')injectProgress();});
  const originalShow=root.showTab;
  if(typeof originalShow==='function'&&!root.__formaCardioV2ShowTab){root.showTab=function(){const result=originalShow.apply(this,arguments);if(arguments[0]==='progresso')refreshAll();return result;};root.__formaCardioV2ShowTab=true;}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{attachRuntime();observeLiveClock();wrapSaveForCardio();refreshLiveEstimate();refreshAll();},{once:true});else{attachRuntime();observeLiveClock();refreshLiveEstimate();refreshAll();}
 }

 const api={version:VERSION,normalizePlan,normalizeStep,weightAt,estimateStep,estimateSession,estimateActive,enrichSession,enrichAll,metFor};
 root.FORMA_CardioSystem=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
