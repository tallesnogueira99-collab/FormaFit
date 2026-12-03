/* FORMA — estimativa complementar de gasto energético em sessões concluídas.
   Não substitui calorias informadas manualmente nem altera registros de treino. */
(function(){
 'use strict';
 if(window.__formaCaloriesEstimatesV2)return;
 window.__formaCaloriesEstimatesV2=true;
 const $=id=>document.getElementById(id);
 const VERSION=1;
 const fmt=n=>Math.round(Number(n)||0).toLocaleString('pt-BR');
 const dateLabel=value=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value||'')))return 'Data não informada';
  return new Date(value+'T12:00:00').toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:'numeric'});
 };
 function profileWeightAt(date){
  const entries=Array.isArray(state.progress)?state.progress.filter(x=>x&&Number(x.weight)>0&&Number.isFinite(Number(x.weight))&&/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||''))):[];
  entries.sort((a,b)=>a.date.localeCompare(b.date));
  let selected=null;
  entries.forEach(x=>{if(x.date<=date)selected=x;});
  if(selected)return {kg:Number(selected.weight),source:'pesagem anterior ou do dia'};
  const profile=state.profileData&&Number(state.profileData.weight)>0?Number(state.profileData.weight):null;
  if(profile)return {kg:profile,source:'peso atual do perfil'};
  if(entries.length)return {kg:Number(entries[entries.length-1].weight),source:'última pesagem disponível'};
  return null;
 }
 function kcalFromMET(met,weightKg,minutes){
  const value=Number(met)*3.5*Number(weightKg)/200*Number(minutes);
  return Number.isFinite(value)&&value>0?Math.max(1,Math.round(value)):null;
 }
 function strengthDuration(session){
  const start=Date.parse(session.startedAt||''),end=Date.parse(session.finishedAt||'');
  if(Number.isFinite(start)&&Number.isFinite(end)&&end>start){
   const minutes=(end-start)/60000;
   if(minutes>=5&&minutes<=360)return minutes;
  }
  const explicit=Number(session.durationMinutes||session.duration);
  return Number.isFinite(explicit)&&explicit>=5&&explicit<=360?explicit:null;
 }
 function cardioMET(item){
  const type=String(item.type||'').toLocaleLowerCase('pt-BR');
  let met=4.0;
  if(type.includes('caminhada'))met=3.5;
  else if(type.includes('corrida'))met=8.3;
  else if(type.includes('esteira'))met=5.0;
  else if(type.includes('bicicleta ao ar livre'))met=7.5;
  else if(type.includes('bicicleta'))met=5.5;
  else if(type.includes('elíptico')||type.includes('eliptico'))met=5.0;
  else if(type.includes('escada'))met=6.5;
  else if(type.includes('remo'))met=6.0;
  else if(type.includes('natação')||type.includes('natacao'))met=6.0;
  else if(type.includes('corda'))met=9.0;
  else if(type.includes('hiit'))met=7.0;
  else if(type.includes('fitdance'))met=5.5;
  const effort=String(item.effort||'').toLocaleLowerCase('pt-BR');
  const rpe=Number((effort.match(/\d+(?:[.,]\d+)?/)||[])[0]?.replace(',','.'));
  if(/vigoroso|intenso|forte/.test(effort)||rpe>=7)met*=1.2;
  else if(/leve|light/.test(effort)|| (rpe>0&&rpe<=3))met*=0.82;
  return Math.min(11,Math.max(2.5,met));
 }
 function estimateStrength(session){
  const minutes=strengthDuration(session);
  const sets=Number(session.completedSets)||0,exercises=Number(session.completedExercises)||0;
  if(!minutes||(!sets&&!exercises))return null;
  const date=String(session.sessionDate||session.finishedAt||'').slice(0,10);
  const weight=profileWeightAt(date);
  if(!weight)return null;
  const met=3.5; // musculação geral, esforço moderado; não presume intensidade vigorosa.
  const kcal=kcalFromMET(met,weight.kg,minutes);
  if(!kcal)return null;
  return {kcal,met,weightKg:weight.kg,weightSource:weight.source,durationMin:Math.round(minutes*10)/10,method:'MET · musculação geral moderada',confidence:'estimativa aproximada',version:VERSION,calculatedAt:new Date().toISOString()};
 }
 function treadmillKcal(step,weightKg){
  const p=step.parameters||{},speed=Number(p.speed),grade=Number(p.incline||0)/100,minutes=Number(step.durationSeconds)>0?Number(step.durationSeconds)/60:(Number(step.duration)>0?Number(step.duration)/60:0);
  if(!(speed>0)||!(minutes>0))return null;
  const mpm=speed*1000/60;let vo2=null,method='';
  if(mpm>=50&&mpm<=100){vo2=3.5+.1*mpm+1.8*mpm*grade;method='ACSM caminhada';}
  else if(mpm>=134&&mpm<=268){vo2=3.5+.2*mpm+.9*mpm*grade;method='ACSM corrida';}
  if(!vo2||vo2<=0)return null;
  return {kcal:Math.max(0,vo2*weightKg/1000*5*minutes),method};
 }
 function estimateCardio(item){
  if(window.FORMA_CardioSystem&&typeof state!=='undefined'){const unified=window.FORMA_CardioSystem.estimateSession(item,state);if(unified)return unified;}
  const date=String(item.date||'').slice(0,10),weight=profileWeightAt(date);if(!weight)return null;
  const structured=Array.isArray(item.completedSteps)&&item.completedSteps.length?item.completedSteps.map(x=>x.planned||x):null;
  if(structured){
   let kcal=0,used=0,methods=new Set();
   structured.forEach(step=>{const modality=String(step.modality||item.type||'').toLocaleLowerCase('pt-BR'),mins=Number(step.durationSeconds)>0?Number(step.durationSeconds)/60:(Number(step.duration)>0?Number(step.duration)/60:0);if(!(mins>0))return;
    const treadmill=/esteira|caminhada|corrida/.test(modality),walk=Number(step.parameters?.speed)*1000/60;
    const exact=treadmill&&(walk>=50&&walk<=100||walk>=134&&walk<=268)?treadmillKcal(step,weight.kg):null;
    if(exact){kcal+=exact.kcal;methods.add(exact.method);used+=mins;}
    else{const met=cardioMET({type:step.modality||item.type,effort:step.targetRpe||item.effort});kcal+=met*3.5*weight.kg/200*mins;methods.add('MET · '+(step.modality||item.type));used+=mins;}
   });
   if(used>=3&&kcal>0)return {kcal:Math.max(1,Math.round(kcal)),weightKg:weight.kg,weightSource:weight.source,durationMin:Math.round(used*10)/10,method:[...methods].join(' + '),confidence:'estimativa aproximada; parâmetros prescritos, não medição direta',version:VERSION,calculatedAt:new Date().toISOString()};
  }
  const minutes=Number(item.duration);if(!Number.isFinite(minutes)||minutes<3||minutes>360)return null;
  const met=cardioMET(item),kcalSimple=kcalFromMET(met,weight.kg,minutes);if(!kcalSimple)return null;
  return {kcal:kcalSimple,met,weightKg:weight.kg,weightSource:weight.source,durationMin:minutes,method:'MET · '+String(item.type||'cardio'),confidence:'estimativa aproximada',version:VERSION,calculatedAt:new Date().toISOString()};
 }
 function applyBackfill(){
  if(typeof state==='undefined'||typeof save!=='function')return false;
  state.sessionHistory=Array.isArray(state.sessionHistory)?state.sessionHistory:[];
  state.cardioSessions=Array.isArray(state.cardioSessions)?state.cardioSessions:[];
  let changed=false;
  state.sessionHistory.forEach(session=>{
   if(!session||!session.id||!session.finishedAt||session.calorieEstimate||session.estimatedCalories)return;
   const estimate=estimateStrength(session);
   if(estimate){session.calorieEstimate=estimate;changed=true;}
  });
  state.cardioSessions.forEach(item=>{
   if(!item||item.estimatedCalories||item.calorieEstimate)return;
   const manuallyEntered=item.calories!==null&&item.calories!==undefined&&item.calories!==''&&Number.isFinite(Number(item.calories))&&Number(item.calories)>0;
   if(manuallyEntered)return;
   const estimate=estimateCardio(item);
   if(estimate){item.calorieEstimate=estimate;changed=true;}
  });
  if(changed)save();
  return changed;
 }
 function allRows(){
  const rows=[];
  (Array.isArray(state.sessionHistory)?state.sessionHistory:[]).forEach(s=>{
   if(!s||!s.finishedAt)return;
   const date=String(s.sessionDate||s.finishedAt||'').slice(0,10);
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
   const estimate=s.calorieEstimate||s.estimatedCalories;
   if(!estimate||!(Number(estimate.kcal)>0))return;
   rows.push({date,name:s.workoutName||s.day||'Musculação',kind:'Musculação',kcal:Number(estimate.kcal),status:'Estimada',detail:fmt(estimate.durationMin)+' min · '+estimate.method});
  });
  (Array.isArray(state.cardioSessions)?state.cardioSessions:[]).forEach(s=>{
   if(!s)return;
   const date=String(s.date||'').slice(0,10);
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
   const estimate=s.calorieEstimate||s.estimatedCalories;
   const manual=s.calories!==null&&s.calories!==undefined&&s.calories!==''&&Number.isFinite(Number(s.calories))&&Number(s.calories)>0;
   if(manual)rows.push({date,name:s.type||'Cardio',kind:'Cardio',kcal:Number(s.calories),status:'Informada',detail:fmt(s.duration)+' min · valor registrado'});
   else if(estimate&&Number(estimate.kcal)>0)rows.push({date,name:s.type||'Cardio',kind:'Cardio',kcal:Number(estimate.kcal),status:'Estimada',detail:fmt(estimate.durationMin)+' min · '+estimate.method});
  });
  return rows.sort((a,b)=>b.date.localeCompare(a.date));
 }
 function renderCalories(){
  const root=$('progressBodyView');if(!root)return;
  let card=$('formaCaloriesHistoryCard');
  if(!card){
   card=document.createElement('section');card.id='formaCaloriesHistoryCard';card.className='card progress-panel forma-calories-card';
   card.innerHTML='<details class="forma-calorie-details"><summary class="forma-calorie-summary"><span class="forma-calorie-summary-title"><strong>Gasto energético dos treinos</strong><small>Musculação e atividades cardiovasculares</small></span><span class="forma-calorie-summary-total"><strong id="formaCaloriesSummaryTotal">— kcal</strong><small id="formaCaloriesSummaryCount">Resumo do período</small></span></summary><div class="forma-calorie-content"><div class="forma-calorie-toolbar"><p class="sub">Valores estimados automaticamente ou informados manualmente.</p><label class="forma-calorie-period" for="formaCaloriesPeriod">Período<select id="formaCaloriesPeriod"><option value="7">7 dias</option><option value="30" selected>30 dias</option><option value="90">90 dias</option><option value="all">Todo o histórico</option></select></label></div><div class="forma-calorie-stats" id="formaCaloriesStats"></div><div class="forma-calorie-list-head"><strong>Atividades registradas</strong><span id="formaCaloriesCount"></span></div><div id="formaCaloriesRows" class="forma-calorie-rows"></div><p class="forma-calorie-footnote">Estimativa pelo método MET, usando duração, modalidade e peso disponível no perfil. A musculação usa uma referência geral moderada. O resultado é aproximado, não uma medição individual. Registros sem dados suficientes ficam sem estimativa.</p></div></details>';
   root.appendChild(card);$('formaCaloriesPeriod').addEventListener('change',renderCalories);
  }
  const period=$('formaCaloriesPeriod')?.value||'30',rows=allRows(),cutoff=period==='all'?null:new Date(Date.now()-Number(period)*86400000);
  const filtered=rows.filter(x=>!cutoff||new Date(x.date+'T23:59:59')>=cutoff);
  const estimated=filtered.filter(x=>x.status==='Estimada').reduce((sum,x)=>sum+x.kcal,0),informed=filtered.filter(x=>x.status==='Informada').reduce((sum,x)=>sum+x.kcal,0),total=estimated+informed;
  $('formaCaloriesSummaryTotal').textContent=fmt(total)+' kcal';$('formaCaloriesSummaryCount').textContent=filtered.length+' atividade(s) · '+(period==='all'?'todo o histórico':period+' dias');
  $('formaCaloriesStats').innerHTML='<div class="forma-calorie-stat"><span>Estimadas</span><strong>'+fmt(estimated)+' kcal</strong><small>'+filtered.filter(x=>x.status==='Estimada').length+' atividades</small></div><div class="forma-calorie-stat"><span>Informadas</span><strong>'+fmt(informed)+' kcal</strong><small>'+filtered.filter(x=>x.status==='Informada').length+' atividades</small></div>';
  $('formaCaloriesCount').textContent=filtered.length+' atividade(s)';
  $('formaCaloriesRows').innerHTML=filtered.length?filtered.slice(0,20).map(x=>'<div class="forma-calorie-row"><div class="forma-calorie-copy"><strong>'+escapeHtml(x.name)+'</strong><small>'+dateLabel(x.date)+' · '+x.kind+' · '+x.detail+'</small></div><div class="forma-calorie-value"><strong>'+fmt(x.kcal)+' kcal</strong><small>'+x.status+'</small></div></div>').join(''):'<p class="muted">Ainda não há atividades com dados suficientes para calcular o gasto energético neste período.</p>';
 }
 function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 function addStyles(){
  if($('formaCaloriesStyles'))return;const style=document.createElement('style');style.id='formaCaloriesStyles';
  style.textContent='.forma-calories-card{margin-top:14px}.forma-calorie-details{border:1px solid var(--line,rgba(255,255,255,.1));border-radius:14px;overflow:hidden}.forma-calorie-summary{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 15px;cursor:pointer}.forma-calorie-summary::-webkit-details-marker{display:none}.forma-calorie-summary:after{content:"＋";color:var(--muted,#8b93a5);font-size:17px}.forma-calorie-details[open] .forma-calorie-summary:after{content:"−"}.forma-calorie-summary-title,.forma-calorie-summary-total{display:grid;gap:3px}.forma-calorie-summary-title strong{font-size:14px}.forma-calorie-summary-title small,.forma-calorie-summary-total small{font-size:11px;color:var(--muted,#8b93a5)}.forma-calorie-summary-total{text-align:right}.forma-calorie-summary-total strong{font-size:17px;font-variant-numeric:tabular-nums}.forma-calorie-content{padding:0 14px 13px}.forma-calorie-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px}.forma-calorie-toolbar .sub{font-size:11px;margin:0}.forma-calorie-period{display:grid;gap:4px;font-size:11px;color:var(--muted,#8b93a5);min-width:120px}.forma-calorie-period select{background:var(--surface-2,#182337);color:var(--text,#fff);border:1px solid var(--line,#334155);border-radius:9px;padding:7px}.forma-calorie-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:10px 0}.forma-calorie-stat{padding:10px;border:1px solid var(--line,#334155);border-radius:11px;background:var(--surface-2,rgba(255,255,255,.025));display:grid;gap:3px}.forma-calorie-stat span{font-size:11px;color:var(--muted,#8b93a5)}.forma-calorie-stat strong{font-size:16px;font-variant-numeric:tabular-nums}.forma-calorie-stat small,.forma-calorie-copy small,.forma-calorie-value small{font-size:10px;color:var(--muted,#8b93a5)}.forma-calorie-list-head{display:flex;justify-content:space-between;gap:10px;align-items:center;margin:8px 0;color:var(--text,#fff);font-size:12px}.forma-calorie-list-head span{font-size:10px;color:var(--muted,#8b93a5)}.forma-calorie-rows{display:grid;gap:0}.forma-calorie-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 2px;border-top:1px solid var(--line,rgba(255,255,255,.08))}.forma-calorie-copy,.forma-calorie-value{display:grid;gap:3px;min-width:0}.forma-calorie-copy strong{font-size:12px}.forma-calorie-copy small{overflow-wrap:anywhere}.forma-calorie-value{text-align:right;flex-shrink:0}.forma-calorie-value strong{font-size:13px;font-variant-numeric:tabular-nums}.forma-calorie-footnote{font-size:10px;line-height:1.45;color:var(--muted,#8b93a5);margin:10px 0 0}.forma-kcal-chip{display:inline-flex;align-items:center;gap:3px;margin-top:4px;font-size:11px;font-weight:650;color:var(--accent,#ff555d)}.day-kcal{display:block;font-size:11px;color:var(--accent,#ff555d);font-weight:650;margin-top:3px}@media(max-width:620px){.forma-calorie-summary{padding:11px 12px}.forma-calorie-toolbar{align-items:flex-start;flex-direction:column}.forma-calorie-period{width:100%}.forma-calorie-stat{padding:9px}}';
  document.head.appendChild(style);
 }
 function refresh(){
  if(typeof state==='undefined')return;
  applyBackfill();addStyles();renderCalories();
  if(typeof renderRecentSessions==='function')renderRecentSessions();
  if(typeof renderWeekButtons==='function')renderWeekButtons();
 }
 // Estimate before rendering cardio progress so recent activities receive their kcal label on the same refresh.
 const cardioRender=window.renderFormaCardioProgress;
 if(typeof cardioRender==='function')window.renderFormaCardioProgress=function(){applyBackfill();const result=cardioRender.apply(this,arguments);addStyles();renderCalories();return result;};
 const cardioHistory=window.renderCardioHistory;
 if(typeof cardioHistory==='function')window.renderCardioHistory=function(){applyBackfill();const result=cardioHistory.apply(this,arguments);addStyles();renderCalories();return result;};
 // A completed strength session is persisted by the original handler; estimate it immediately after it finishes.
 document.addEventListener('click',function(event){
  if(event.target&&event.target.closest&&event.target.closest('#sessionFinish,#finishCardioSession'))setTimeout(refresh,0);
 },true);
 // Sync may restore a cloud profile after the initial page load. Recheck after successful saves.
 if(typeof window.save==='function'&&!window.__formaCaloriesSaveWrapped){
  const originalSave=window.save;
  window.save=function(){const result=originalSave.apply(this,arguments);if(result)setTimeout(refresh,0);return result;};
  window.__formaCaloriesSaveWrapped=true;
 }
 window.FORMA_CardioCalories={estimate:estimateCardio,treadmillKcal};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',refresh,{once:true});else refresh();
})();
