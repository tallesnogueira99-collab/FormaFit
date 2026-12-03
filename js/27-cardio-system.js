/* FORMA — motor cardiovascular unificado (modelo v2).
 * Mantém prescrição, execução, medições e estimativas em campos separados.
 * Não acessa nem altera o banco: opera somente sobre o estado do perfil ativo.
 */
(function(root){
 'use strict';
 const VERSION=2;
 const finite=n=>Number.isFinite(Number(n))?Number(n):null;
 const round=(n,d=2)=>{const p=10**d;return Math.round((Number(n)||0)*p)/p;};
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const MET={caminhada:3.5,corrida:8.3,bicicleta:5.5,eliptico:5,escada:6.5,remo:6,natacao:6,corda:9,hiit:7,fitdance:5.5,outro:4};
 function modalityOf(s){return String(s?.modality||s?.type||s?.plan?.type||'Outra modalidade');}
 function durationOf(s){const sec=finite(s?.durationSeconds);if(sec!==null&&sec>0)return sec;const legacy=finite(s?.duration);if(legacy!==null&&legacy>0)return legacy>360?legacy:legacy*60;return 0;}
 function normalizeStep(step,index=0,plan={}){
  const seconds=durationOf(step);
  return {id:String(step?.id||'stage-'+(index+1)),name:String(step?.name||'Etapa '+(index+1)),modality:modalityOf({...step,type:step?.type||plan.type}),durationSeconds:Math.max(0,Math.round(seconds)),targetRpe:finite(step?.targetRpe??step?.rpe??plan.effort),parameters:step?.parameters&&typeof step.parameters==='object'?{...step.parameters}:{},notes:String(step?.notes||step?.hint||'')};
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
 function metFor(modality,rpe){
  const m=norm(modality);let key='outro';
  if(m.includes('caminhada'))key='caminhada';else if(m.includes('corrida'))key='corrida';else if(m.includes('bicicleta'))key='bicicleta';else if(m.includes('eliptico'))key='eliptico';else if(m.includes('escada'))key='escada';else if(m.includes('remo'))key='remo';else if(m.includes('natacao'))key='natacao';else if(m.includes('corda'))key='corda';else if(m.includes('hiit'))key='hiit';else if(m.includes('fitdance')||m.includes('danca'))key='fitdance';
  let met=MET[key],eff=finite(rpe);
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
   const met=metFor(step.modality,step.targetRpe),minutes=seconds/60;
   const speed=finite(step.parameters?.speed),distanceKm=speed>0?speed*minutes/60:null;
   result={kcal:met*3.5*weightKg/200*minutes,distanceKm,method:'MET · '+step.modality,detail:'duração, modalidade, esforço e peso',confidence:'estimativa aproximada'};
  }
  return {...result,kcal:Math.max(0,result.kcal),durationSeconds:seconds,modality:step.modality};
 }
 function executedSteps(session){
  const rows=Array.isArray(session?.completedSteps)?session.completedSteps.map(x=>({...x.planned,...x.planned?.parameters?{parameters:x.planned.parameters}:{},durationSeconds:durationOf(x.planned||x)})):[];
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
  const kcal=estimates.reduce((n,x)=>n+x.kcal,0),knownDistance=estimates.filter(x=>x.distanceKm!==null&&x.distanceKm!==undefined),distanceKm=knownDistance.length===estimates.length?knownDistance.reduce((n,x)=>n+x.distanceKm,0):null;
  const seconds=estimates.reduce((n,x)=>n+x.durationSeconds,0);
  return {version:VERSION,kcal:Math.round(kcal),distanceKm:distanceKm===null?null:round(distanceKm,3),durationMin:round(seconds/60,1),weightKg:weight.kg,weightSource:weight.source,method:[...new Set(estimates.map(x=>x.method))].join(' + '),confidence:[...new Set(estimates.map(x=>x.confidence))].join('; '),dataBasis:source,estimatedAt:new Date().toISOString(),grossEnergy:true};
 }
 function enrichSession(session,state){
  if(!session||typeof session!=='object')return false;
  const hasManual=session.calories!==null&&session.calories!==undefined&&session.calories!==''&&finite(session.calories)>0;
  if(hasManual||session.calorieEstimate||session.estimatedCalories)return false;
  const estimate=estimateSession(session,state);if(!estimate)return false;
  session.calorieEstimate=estimate;
  if((session.distance===null||session.distance===undefined||session.distance==='')&&estimate.distanceKm!==null){session.distance=estimate.distanceKm;session.distanceSource='estimated-from-prescription';}
  return true;
 }
 function estimateActive(session,state,now=Date.now()){
  if(!session)return null;
  const completed=executedSteps(session),step=session.steps?.[session.currentStep];
  if(step&&session.running){
   const end=finite(session.endsAt),remaining=end?Math.max(0,(end-now)/1000):finite(session.remainingSeconds)||0;
   const total=durationOf(step),elapsed=Math.max(0,Math.min(total,total-remaining));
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
 const api={version:VERSION,normalizePlan,normalizeStep,weightAt,estimateStep,estimateSession,estimateActive,enrichSession,enrichAll,metFor};
 root.FORMA_CardioSystem=api;
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
