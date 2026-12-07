/* FORMA · editor contextual da ficha individual */
(()=>{'use strict';
if(window.__FORMA_EXERCISE_EDITOR_V1__)return;window.__FORMA_EXERCISE_EDITOR_V1__=true;
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
const METHODS=window.FORMAWorkoutMethods?.types||{none:'Séries tradicionais',superset:'Bi-set',triset:'Tri-set',giant_set:'Super-set',dropset:'Drop-set',pyramid_up:'Pirâmide crescente',pyramid_down:'Pirâmide decrescente',rest_pause:'Rest-pause'},GROUP=new Set(['superset','triset','giant_set']),INTENSE=new Set(['dropset','pyramid_up','pyramid_down','rest_pause']);
let modal,ctx;
const methodFor=(d,n)=>window.FORMAWorkoutMethods?.getMethod(d,n)||{type:'none',prescriptions:[]};
function execution(d,i){const id=window.FORMAExerciseExecution?.getExerciseKeys?.(d)?.[i],raw=id&&state.exerciseExecution?.[id];return{id,type:raw?.type==='time'?'time':'reps',duration:clamp(raw?.durationSeconds||30,1,3600)};}
function number(v,f){const m=String(v||'').match(/\d+/);return m?Number(m[0]):f;}
function rest(v){return number(v,90)*(/min/i.test(String(v))?60:1);}
function ensure(){
 if(modal)return;modal=document.createElement('div');modal.className='forma-exercise-editor-overlay';modal.innerHTML='<section class="forma-exercise-editor-window" role="dialog" aria-modal="true" aria-labelledby="feeTitle"><header class="forma-exercise-editor-header"><div><small>FORMA · PERSONALIZAR EXERCÍCIO</small><h2 id="feeTitle">Editar exercício</h2><p id="feeSubtitle"></p></div><button type="button" data-close aria-label="Fechar">×</button></header><div class="forma-exercise-editor-body"><section><h3>Prescrição básica</h3><div class="forma-exercise-editor-grid"><label class="fee-full">Nome<input id="feeName" maxlength="90"></label><label>Séries<input id="feeSets" type="number" min="1" max="12"></label><label>Execução<select id="feeType"><option value="reps">Repetições</option><option value="time">Duração</option></select></label><label id="feeRepsWrap">Repetições<input id="feeReps" type="number" min="1" max="100"></label><label id="feeTimeWrap" hidden>Duração por série (segundos)<input id="feeTime" type="number" min="1" max="3600"></label><label>Descanso (segundos)<input id="feeRest" type="number" min="0" max="900" step="5"></label></div><p class="fee-note">Exercícios por duração usam o cronômetro durante a sessão. A mudança não altera registros históricos.</p></section><section><h3>Método de execução</h3><label>Método<select id="feeMethod"></select></label><div id="feeMethodFields"></div></section></div><footer><button type="button" class="btn ghost" data-close>Cancelar</button><span id="feeStatus"></span><button type="button" class="btn" id="feeSave">Salvar alterações</button></footer></section>';
 document.body.append(modal);modal.querySelectorAll('[data-close]').forEach(b=>b.onclick=close);modal.onclick=e=>{if(e.target===modal)close();};$('feeType').onchange=()=>{syncType();fields();};$('feeMethod').onchange=fields;$('feeSets').oninput=preview;$('feeSave').onclick=saveEditor;document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('open'))close();});
}
function syncType(){const t=$('feeType').value==='time';$('feeRepsWrap').hidden=t;$('feeTimeWrap').hidden=!t;}
function field(label,id,value){return '<label>'+label+'<input id="'+id+'" type="number" value="'+esc(value)+'"></label>';}
function catalog(){return typeof window.getExerciseCatalog==='function'?(window.getExerciseCatalog()||[]):[];}
function fields(){
 const host=$('feeMethodFields'),type=$('feeMethod').value,timed=$('feeType').value==='time';
 if(timed&&INTENSE.has(type)){
  $('feeMethod').value='none';
  host.innerHTML='<p class="fee-note">Drop-set, pirâmides e rest-pause continuam disponíveis apenas para exercícios por repetições. Bi-sets, tri-sets e super-sets aceitam exercícios por repetições, duração ou uma combinação dos dois.</p>';return;
 }
 if(type==='none'){host.innerHTML='<p class="fee-note">Prescrição tradicional: todas as séries seguem os valores definidos acima.</p>';return;}
 if(GROUP.has(type)){
  const expected=type==='superset'?2:type==='triset'?3:0;
  const currentGroup=ctx.method?.type===type&&ctx.method.groupId?String(ctx.method.groupId):'';
  const currentMembers=currentGroup?(workouts[ctx.day]?.ex||[]).map((ex,index)=>({ex,index,method:methodFor(ctx.day,ex[0])})).filter(x=>x.index!==ctx.index&&x.method.type===type&&String(x.method.groupId)===currentGroup):[];
  const currentCount=currentMembers.length+1;
  const missing=expected?Math.max(0,expected-currentCount):Math.max(0,2-currentCount);
  const existing=new Set((workouts[ctx.day]?.ex||[]).map(x=>norm(x[0])));
  const items=catalog().filter(x=>x?.name&&!existing.has(norm(x.name)));
  const intro=currentGroup
   ?'<p class="fee-note">Este exercício já pertence ao grupo '+esc(currentGroup)+'. Integrantes atuais: '+esc(currentMembers.map(x=>x.ex[0]).join(', ')||'nenhum outro exercício')+'. A associação será preservada ao editar a prescrição.</p>'
   :'';
  const pickCount=type==='giant_set'?'um ou mais exercícios adicionais':(missing?'mais '+missing+' exercício(s)':'nenhum exercício adicional');
  const picker=(currentGroup&&type!=='giant_set'&&!missing)
   ?'<p class="fee-note">O grupo já contém a quantidade necessária de exercícios. Não é preciso adicionar outros.</p>'
   :'<div class="fee-full"><b>'+(type==='giant_set'?'Escolha '+pickCount+' da biblioteca (mínimo de 2 integrantes no total)':'Escolha '+pickCount+' da biblioteca')+'</b><div class="fee-library">'+(items.map(x=>'<label class="fee-option"><input type="checkbox" data-fee-pick value="'+esc(x.id)+'"><span>'+esc(x.name)+'<small>'+esc(x.muscle||'Grupo não informado')+'</small></span></label>').join('')||'Nenhum exercício adicional disponível.')+'</div></div>';
  host.innerHTML='<div class="fee-grid"><label>Descanso após a rodada (s)<input id="feeRoundRest" type="number" min="0" max="900" value="'+esc(ctx.method.restAfterRound??90)+'"></label>'+intro+picker+'</div><p class="fee-note">Cada integrante mantém sua própria modalidade de execução: repetições ou duração. Se adicionar um exercício novo, você poderá personalizar o tipo de execução dele na ficha individual. O descanso ocorre ao final da rodada.</p>';return;
 }
 if(['dropset','pyramid_up','pyramid_down'].includes(type)){
  host.innerHTML='<div class="fee-grid">'+field('Carga inicial (kg)','feeWeight',ctx.method.prescriptions?.[0]?.weight??20)+field(type==='pyramid_up'?'Aumento de carga por série (kg)':'Redução de carga por série (kg)','feeWeightStep',type==='dropset'?5:2.5)+field('Repetições iniciais','feeStartReps',ctx.method.prescriptions?.[0]?.reps??number(ctx.exercise[2],10))+field('Variação de repetições por série','feeRepStep',type==='dropset'?0:(type==='pyramid_up'?-2:2))+'</div><div class="fee-preview" id="feePreview"></div><p class="fee-note">Prévia gerada automaticamente com uma etapa por série.</p>';['feeWeight','feeWeightStep','feeStartReps','feeRepStep'].forEach(id=>$(id).oninput=preview);preview();return;
 }
 if(type==='rest_pause'){host.innerHTML='<div class="fee-grid">'+field('Repetições principais','feeStartReps',ctx.method.prescriptions?.[0]?.reps??number(ctx.exercise[2],10))+field('Carga (kg)','feeWeight',ctx.method.prescriptions?.[0]?.weight??20)+field('Quantidade de mini-séries','feeMiniCount',Math.max(1,(ctx.method.prescriptions||[]).length-1))+field('Repetições por mini-série','feeMiniReps',ctx.method.prescriptions?.[1]?.reps??3)+field('Pausa entre mini-séries (s)','feePause','15')+'</div>';return;}
 host.innerHTML='';
}
function preview(){
 if(!$('feePreview'))return;const type=$('feeMethod').value,sets=clamp($('feeSets').value,1,12),weight=Number($('feeWeight')?.value)||0,step=Math.max(0,Number($('feeWeightStep')?.value)||0),reps=clamp($('feeStartReps')?.value,1,100),delta=Number($('feeRepStep')?.value)||0;
 ctx.prescriptions=Array.from({length:sets},(_,i)=>({weight:Math.max(0,weight+(type==='pyramid_up'?i:-i)*step),reps:Math.max(1,reps+i*delta)}));
 $('feePreview').innerHTML='<b>Prévia</b><ol>'+ctx.prescriptions.map((x,i)=>'<li>Série '+(i+1)+': '+x.reps+' reps · '+x.weight.toLocaleString('pt-BR')+' kg</li>').join('')+'</ol>';
}
function open(day,index){
 if(typeof guardWorkoutPlanEdit==='function'&&!guardWorkoutPlanEdit())return;const ex=workouts[day]?.ex?.[index];if(!ex)return;const m=methodFor(day,ex[0]),e=execution(day,index);ctx={day,index,exercise:ex.slice(),method:JSON.parse(JSON.stringify(m)),execution:e,prescriptions:null};ensure();
 $('feeMethod').innerHTML=Object.entries(METHODS).map(([v,l])=>'<option value="'+v+'">'+esc(l)+'</option>').join('');$('feeSubtitle').textContent=(workouts[day].day||'Treino')+' · exercício '+(index+1);
 $('feeName').value=ex[0];$('feeSets').value=clamp(number(ex[1],3),1,12);$('feeType').value=e.type;$('feeReps').value=clamp(number(ex[2],10),1,100);$('feeTime').value=e.duration;$('feeRest').value=clamp(rest(ex[3]),0,900);$('feeMethod').value=m.type||'none';syncType();fields();modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.classList.add('fee-open');
}
function insertCompanion(day,index,exercise){
 const w=workouts[day],custom=state.customWorkouts||{},next={};
 Object.entries(custom).forEach(([key,value])=>{const m=key.match(/^(\d+)-(\d+)$/);if(!m||Number(m[1])!==Number(day)){next[key]=value;return;}const oldIndex=Number(m[2]);next[day+'-'+(oldIndex>=index?oldIndex+1:oldIndex)]=value;});
 state.customWorkouts=next;
 if(typeof weekKey==='function'&&state.logs){const prefix=weekKey()+'-'+day+'-',moves=Object.keys(state.logs).map(key=>({key,index:key.startsWith(prefix)?Number(key.slice(prefix.length)):NaN})).filter(x=>Number.isInteger(x.index)&&x.index>=index).sort((a,b)=>b.index-a.index);moves.forEach(x=>{state.logs[prefix+(x.index+1)]=state.logs[x.key];delete state.logs[x.key];});}
 w.ex.splice(index,0,exercise);
 w.ex.forEach((item,i)=>{state.customWorkouts[day+'-'+i]=item.slice();});
}
function saveEditor(){
 if(typeof guardWorkoutPlanEdit==='function'&&!guardWorkoutPlanEdit())return;const d=ctx.day,i=ctx.index,w=workouts[d],old=w?.ex?.[i];if(!old)return;
 const name=$('feeName').value.trim(),sets=Number($('feeSets').value),timed=$('feeType').value==='time',reps=Number($('feeReps').value),seconds=Number($('feeTime').value),restSec=Number($('feeRest').value),type=$('feeMethod').value;
 if(!name||name.length>90||!Number.isInteger(sets)||sets<1||sets>12||!Number.isInteger(restSec)||restSec<0||restSec>900||(timed?(!Number.isInteger(seconds)||seconds<1||seconds>3600):(!Number.isInteger(reps)||reps<1||reps>100))){alert('Confira nome, séries, execução e descanso.');return;}
 if(timed&&INTENSE.has(type)){alert('Drop-set, pirâmides e rest-pause exigem execução por repetições. Bi-sets, tri-sets e super-sets aceitam duração.');return;}
 const snapshot=JSON.parse(JSON.stringify(state)),previousExercises=w.ex.map(x=>x.slice());
 try{
  const next=[name,sets+' séries',timed?seconds+' s':reps+' reps',restSec+' s'];w.ex[i]=next;state.customWorkouts=state.customWorkouts||{};state.customWorkouts[d+'-'+i]=next.slice();
  state.workoutMethods=state.workoutMethods||{};state.workoutMethods[String(d)]=state.workoutMethods[String(d)]||{};const bucket=state.workoutMethods[String(d)],oldKey=norm(previousExercises[i][0]),key=norm(name);
  const previousMethod=ctx.method||{},preserveGroup=GROUP.has(type)&&previousMethod.type===type&&!!previousMethod.groupId;
  if(GROUP.has(previousMethod.type)&&!preserveGroup){
   (w.ex||[]).forEach((item,j)=>{if(j===i)return;const memberKey=norm(item[0]),member=bucket[memberKey];if(member&&member.type===previousMethod.type&&member.groupId===previousMethod.groupId)delete bucket[memberKey];});
  }
  if(oldKey!==key&&bucket[oldKey]){if(!bucket[key])bucket[key]=bucket[oldKey];delete bucket[oldKey];}
  if(type==='none')delete bucket[key];
  else if(GROUP.has(type)){
   const picks=[...document.querySelectorAll('[data-fee-pick]:checked')].map(x=>String(x.value)),items=picks.map(id=>catalog().find(x=>String(x.id)===id)).filter(Boolean);
   const existingCount=preserveGroup?1+(w.ex||[]).filter((item,j)=>j!==i).filter(item=>{const member=bucket[norm(item[0])];return member&&member.type===type&&String(member.groupId)===String(previousMethod.groupId);}).length:1;
   const expected=type==='superset'?2:type==='triset'?3:0;
   if(type==='giant_set'){if(existingCount+items.length<2)throw new Error('O super-set precisa conter pelo menos 2 exercícios.');}
   else if(existingCount+items.length!==expected)throw new Error('O '+(type==='superset'?'bi-set':'tri-set')+' precisa conter exatamente '+expected+' exercícios. O grupo atual tem '+existingCount+'; selecione '+Math.max(0,expected-existingCount)+' adicional(is).');
   const used=new Set(Object.values(bucket).filter(x=>GROUP.has(x.type)).map(x=>String(x.groupId||'')));
   const groupId=preserveGroup?String(previousMethod.groupId):(['A','B','C','D','E','F','G','H'].find(x=>!used.has(x))||'');
   if(!groupId)throw new Error('Todos os grupos de bi-set/tri-set/super-set já estão ocupados. Remova ou reorganize um grupo antes de criar outro.');
   const roundRest=clamp($('feeRoundRest')?.value??ctx.method.restAfterRound??90,0,900);
   items.forEach((item,index)=>{const added=[item.name,sets+' séries',reps+' reps',restSec+' s'];insertCompanion(d,i+1+index,added);bucket[norm(item.name)]={type,groupId,restAfterRound:roundRest,prescriptions:[]};});
   Object.values(bucket).forEach(member=>{if(member&&member.type===type&&String(member.groupId)===groupId)member.restAfterRound=roundRest;});
   bucket[key]={type,groupId,restAfterRound:roundRest,prescriptions:[]};
  }else if(INTENSE.has(type)){
   let prescriptions=[];
   if(type==='dropset'||type==='pyramid_up'||type==='pyramid_down'){preview();prescriptions=ctx.prescriptions||[];}
   else{const main=Number($('feeStartReps').value),weight=Number($('feeWeight').value),count=Number($('feeMiniCount').value),mini=Number($('feeMiniReps').value),pause=Number($('feePause').value);if(!Number.isInteger(main)||main<1||main>100||!Number.isFinite(weight)||weight<0||!Number.isInteger(count)||count<1||count>11||!Number.isInteger(mini)||mini<1||mini>100||!Number.isInteger(pause)||pause<0||pause>120)throw new Error('Confira os parâmetros do rest-pause.');prescriptions=[{reps:main,weight},...Array.from({length:count},()=>({reps:mini,weight}))];ctx.method.restBetweenStages=pause;}
   const issue=window.FORMAWorkoutMethods?.validatePrescriptions?.(type,prescriptions)||'';if(issue)throw new Error(issue);bucket[key]={type,groupId:'',prescriptions,restBetweenStages:type==='rest_pause'?ctx.method.restBetweenStages:null};
  }
  const nextExecutionId=window.FORMAExerciseExecution?.getExerciseKeys?.(d)?.[i]||ctx.execution.id;
  if(timed&&nextExecutionId){state.exerciseExecution=state.exerciseExecution||{};state.exerciseExecution[nextExecutionId]={type:'time',durationSeconds:seconds};if(ctx.execution.id!==nextExecutionId)delete state.exerciseExecution[ctx.execution.id];}
  else if(ctx.execution.id&&state.exerciseExecution)delete state.exerciseExecution[ctx.execution.id];
  if(!Object.keys(bucket).length)delete state.workoutMethods[String(d)];if(state.generatedWorkoutPlan?.[d])state.generatedWorkoutPlan[d]={...state.generatedWorkoutPlan[d],ex:w.ex.map(x=>x.slice())};
  if(!save())throw new Error('Não foi possível salvar.');renderWorkout();close();
 }catch(err){state=snapshot;w.ex.splice(0,w.ex.length,...previousExercises);alert('Não foi possível salvar. Os dados anteriores foram restaurados. '+(err?.message||''));}
}
function close(){if(!modal)return;modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.classList.remove('fee-open');ctx=null;}
function compact(){
 const day=Number(state.selected);document.querySelectorAll('[data-exercise-card]').forEach(card=>{const i=Number(card.dataset.exerciseCard),ex=workouts[day]?.ex?.[i];if(!ex)return;
  card.querySelector('.forma-method-editor')?.remove();card.querySelector('.forma-execution-config')?.remove();card.querySelectorAll('[data-forma-execution-config]').forEach(x=>x.remove());
  const m=methodFor(day,ex[0]),e=execution(day,i);let s=card.querySelector('.forma-exercise-summary');if(!s){s=document.createElement('div');s.className='forma-exercise-summary';card.querySelector('.ex-top')?.append(s);}
  s.innerHTML='<span>'+(e.type==='time'?e.duration+' s por série':esc(ex[1]+' · '+ex[2]))+'</span><span>Descanso '+esc(ex[3])+'</span>'+(m.type!=='none'?'<span class="fee-method-chip">'+esc(METHODS[m.type]||m.type)+'</span>':'');
  const tags=card.querySelector('.muscle-tags'),meta=card.querySelector('.ex-meta');if(tags)tags.hidden=true;if(meta)meta.hidden=true;const b=card.querySelector('[data-edit-ex]');if(b){b.textContent='✎ Editar';b.onclick=()=>open(day,i);}
 });
}
const original=renderWorkout;renderWorkout=function(){original();compact();};document.addEventListener('DOMContentLoaded',compact);
window.FORMAExerciseEditor={open,close,version:1};
})();