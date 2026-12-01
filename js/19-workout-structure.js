/* FORMA — editor contextual de blocos e métodos. */
(function(){
'use strict';
if(window.__FORMAWorkoutStructureV1)return;
window.__FORMAWorkoutStructureV1=true;
const C=window.FORMAWorkoutStructureCore;
if(!C){console.error('FORMA: núcleo de estruturas ausente.');return;}
const L={individual:'Individual',superset:'Bi-set',triset:'Tri-set',circuit:'Circuito',none:'Séries tradicionais',dropset:'Drop-set',rest_pause:'Rest-pause',pyramid_up:'Pirâmide crescente',pyramid_down:'Pirâmide decrescente'};
const baseRender=renderWorkout,baseSession=renderWorkoutSession,baseCount=sessionSetCount,baseSaveSet=saveSessionSet,baseFinish=finishWorkoutSession;
function copy(x){return JSON.parse(JSON.stringify(x));}
function esc(x){return String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function ids(day){return state.workoutExerciseIds?.[String(day)]||[];}
function items(day){return state.workoutStructure?.[String(day)]||[];}
function setItems(day,v){state.workoutStructure=state.workoutStructure||{};state.workoutStructure[String(day)]=v;}
function indexOf(day,id){return ids(day).indexOf(id);}
function indices(day,item){return (item.components||[]).map(id=>indexOf(day,id)).filter(i=>i>=0);}
function forIndex(day,index){return C.itemForExercise(items(day),ids(day)[index]);}
function planFingerprint(){return JSON.stringify((workouts||[]).map(w=>({day:String(w.day||''),title:String(w.title||''),ex:(w.ex||[]).map(x=>[String(x&&x[0]||''),String(x&&x[1]||''),String(x&&x[2]||''),String(x&&x[3]||'')])})));}
function markPlanMutation(){state.workoutStructurePlanMutation=true;setTimeout(()=>{if(state.workoutStructurePlanMutation)state.workoutStructurePlanMutation=false;},0);}
function ensure(){
 const legacy=state.workoutMethods&&typeof state.workoutMethods==='object'?state.workoutMethods:{};
 const prior=state.workoutStructure&&typeof state.workoutStructure==='object'?state.workoutStructure:null;
 const fingerprint=planFingerprint(),previousFingerprint=state.workoutStructurePlanFingerprint||'';
 const newLegacy=Object.keys(legacy).length>0&&JSON.stringify(legacy)!==JSON.stringify(state.legacyWorkoutMethods||{});
 const planChanged=!!previousFingerprint&&previousFingerprint!==fingerprint&&!state.workoutStructurePlanMutation;
 const reset=!!(newLegacy||planChanged),migrationMethods=planChanged&&!newLegacy?{}:legacy;
 const result=C.migrateLegacy(workouts,migrationMethods,reset?null:prior,reset?{}:(state.workoutExerciseIds||{}));
 const changed=reset||!prior||JSON.stringify(prior)!==JSON.stringify(result.structure)||JSON.stringify(state.workoutExerciseIds||{})!==JSON.stringify(result.exerciseIds)||newLegacy||previousFingerprint!==fingerprint;
 state.workoutStructure=result.structure;state.workoutExerciseIds=result.exerciseIds;state.workoutStructurePlanFingerprint=fingerprint;state.workoutStructurePlanMutation=false;
 if(newLegacy)state.legacyWorkoutMethods=copy(legacy);else if(planChanged){state.workoutMethods={};state.legacyWorkoutMethods={};}
 if(changed)save();
}
function btn(text,cls){const b=document.createElement('button');b.type='button';b.className=cls||'btn secondary';b.textContent=text;return b;}
function addField(parent,title,control){const wrap=document.createElement('div');wrap.className='forma-structure-field';const label=document.createElement('label');label.textContent=title;wrap.append(label,control);parent.append(wrap);return control;}
function input(type,value,min,max){const el=document.createElement('input');el.type=type;el.value=value??'';if(min!==undefined)el.min=String(min);if(max!==undefined)el.max=String(max);return el;}
function select(options,value){const el=document.createElement('select');options.forEach(pair=>{const o=document.createElement('option');o.value=pair[0];o.textContent=pair[1];el.append(o);});el.value=value;return el;}
function snapshot(day){return C.snapshot(items(day),ids(day),workouts[day]?.ex||[]);}
function openEditor(day,itemId,focusId){
 if(typeof guardWorkoutPlanEdit==='function'&&!guardWorkoutPlanEdit())return;
 const item=items(day).find(x=>x.id===itemId);if(!item)return;
 const firstIndex=indexOf(day,focusId||item.components[0]);
 const host=item.kind==='compound'?document.querySelector('[data-forma-block="'+CSS.escape(item.id)+'"]'):document.querySelector('[data-exercise-card="'+firstIndex+'"]');
 if(!host)return;
 host.querySelector('.forma-structure-config')?.remove();
 const box=document.createElement('section');box.className='forma-structure-config';
 const exs=workouts[day].ex,exerciseIds=ids(day);
 const structure=select([['individual','Exercício individual'],['superset','Bi-set · 2 exercícios'],['triset','Tri-set · 3 exercícios'],['circuit','Circuito · 3 ou mais']],item.kind==='compound'?item.structure:'individual');
 addField(box,'Estrutura do exercício',structure);
 const checkWrap=document.createElement('div');checkWrap.className='forma-structure-checks';
 exs.forEach((ex,i)=>{
  const id=exerciseIds[i],owner=items(day).find(x=>x.id!==item.id&&x.components.includes(id));
  const row=document.createElement('label');row.className='forma-structure-check';
  const check=document.createElement('input');check.type='checkbox';check.dataset.component=id;check.checked=item.components.includes(id);check.disabled=!!owner;
  const text=document.createElement('span');text.textContent=(i+1)+'. '+ex[0]+(owner?' · já pertence a outro bloco':'');
  row.append(check,text);checkWrap.append(row);
 });
 const checkField=document.createElement('div');checkField.className='forma-structure-field';const checkLabel=document.createElement('label');checkLabel.textContent='Exercícios deste bloco';checkField.append(checkLabel,checkWrap);box.append(checkField);
 const catalog=typeof window.getExerciseCatalog==='function'?window.getExerciseCatalog():[];
 const catalogOptions=[['','Selecione um exercício da biblioteca…'],...(Array.isArray(catalog)?catalog.filter(x=>x&&x.name).map(x=>[String(x.id||x.name),String(x.name)]):[])];
 const catalogSelect=addField(box,'Adicionar outro exercício da biblioteca',select(catalogOptions,''));
 const addCatalogButton=btn('Adicionar ao bloco','btn secondary');box.append(addCatalogButton);
 addCatalogButton.onclick=()=>{
  const found=(Array.isArray(catalog)?catalog:[]).find(x=>String(x.id||x.name)===catalogSelect.value)||null;if(!found)return;
  if(item.kind==='exercise'&&item.method!=='none'&&!confirm('Para formar um bloco, o método '+L[item.method]+' deste exercício será substituído pela estrutura composta. Deseja continuar?'))return;
  const before=copy(state),roundCount=item.kind==='compound'?Number(item.settings.rounds)||3:Math.max(1,parseInt(String(exs[firstIndex]?.[1]||'3'),10)||3);markPlanMutation();if(item.kind==='compound'&&item.components.length>=12){alert('Um circuito pode conter no máximo 12 exercícios.');return;}
  const newExercise=[String(found.name),roundCount+' séries',String(found.reps||'8–12 reps'),String(found.rest||'90 s')];
  workouts[day].ex.push(newExercise);state.customWorkouts=state.customWorkouts||{};state.customWorkouts[day+'-'+(workouts[day].ex.length-1)]=newExercise.slice();state.workoutExerciseIds=state.workoutExerciseIds||{};state.workoutExerciseIds[String(day)]=ids(day).concat(C.uid('exercise'));
  const newId=ids(day).at(-1),current=items(day).find(x=>x.id===itemId);
  if(current&&current.kind==='compound'){current.components.push(newId);if(current.structure==='superset')current.structure='triset';else if(current.structure==='triset')current.structure='circuit';}
  else if(current){current.kind='compound';current.structure='superset';current.method='none';current.prescriptions=[];current.components=[current.components[0],newId];current.settings={rounds:roundCount,restBetweenExercises:0,restAfterRound:90};}
  if(!save()){state=before;applyProfileEdits();renderWorkout();return;}
  renderWorkout();openEditor(day,itemId,newId);
 };
 const rounds=addField(box,'Rodadas',input('number',item.kind==='compound'?item.settings.rounds:parseInt(exs[firstIndex]?.[1],10)||3,1,12));
 const after=addField(box,'Descanso após a rodada (segundos)',input('number',item.kind==='compound'?item.settings.restAfterRound:90,0,900));
 const between=addField(box,'Descanso entre exercícios (segundos)',input('number',item.kind==='compound'?item.settings.restBetweenExercises:0,0,300));
 const method=addField(box,'Método de execução individual',select([['none','Séries tradicionais'],['dropset','Drop-set'],['rest_pause','Rest-pause'],['pyramid_up','Pirâmide crescente'],['pyramid_down','Pirâmide decrescente']],item.kind==='exercise'?item.method:'none'));
 const prescription=document.createElement('textarea');prescription.rows=3;prescription.value=(item.prescriptions||[]).map(p=>p.reps+'@'+String(p.weight).replace('.',',')).join('\n');prescription.placeholder='12@30\n10@22,5\n8@15';
 const prescriptionField=addField(box,'Etapas (repetições@carga em kg)',prescription);
 const pause=addField(box,'Pausa entre mini-séries (segundos)',input('number',item.settings?.restBetweenStages??15,0,300));
 const hint=document.createElement('p');hint.textContent='O FORMA mostrará uma prévia da sequência e adaptará a execução ao método escolhido.';box.append(hint);
 const actions=document.createElement('div');actions.className='forma-structure-actions';
 const saveButton=btn('Salvar personalização','btn'),cancelButton=btn('Cancelar','btn ghost');actions.append(saveButton,cancelButton);box.append(actions);
 function update(){const compound=structure.value!=='individual';checkField.hidden=!compound;catalogSelect.parentElement.hidden=!compound;addCatalogButton.hidden=!compound;rounds.parentElement.hidden=!compound;after.parentElement.hidden=!compound;between.parentElement.hidden=!compound;method.parentElement.hidden=compound;prescriptionField.hidden=compound||method.value==='none';pause.parentElement.hidden=compound||method.value!=='rest_pause';const selectedCount=checkWrap.querySelectorAll('input:checked').length;hint.textContent=compound?('Prévia: '+L[structure.value]+' · '+selectedCount+' exercício(s) · '+rounds.value+' rodadas · percorra todos os componentes antes do descanso.'):method.value==='none'?'Prévia: exercício individual com séries convencionais.':('Prévia: '+L[method.value]+' · '+prescription.value.split(/[;\\n]+/).filter(x=>x.trim()).length+' etapa(s) com prescrição individual.');}
 structure.addEventListener('change',update);method.addEventListener('change',update);cancelButton.onclick=()=>box.remove();
 saveButton.onclick=()=>{
  const chosen=[...checkWrap.querySelectorAll('input:checked')].map(x=>x.dataset.component);
  if(structure.value!=='individual'){
   const min=structure.value==='superset'?2:3,max=structure.value==='superset'?2:structure.value==='triset'?3:12;
   if(chosen.length<min||chosen.length>max){alert(structure.value==='superset'?'Bi-set exige exatamente 2 exercícios.':structure.value==='triset'?'Tri-set exige exatamente 3 exercícios.':'Circuito exige de 3 a 12 exercícios.');return;}
   const incompatible=items(day).filter(x=>x.kind==='exercise'&&x.method!=='none'&&chosen.includes(x.components[0]));if(incompatible.length&&!confirm('Os métodos individuais '+incompatible.map(x=>L[x.method]).join(', ')+' serão removidos dos componentes ao formar o bloco. Deseja continuar?'))return;
   const r=Number(rounds.value),a=Number(after.value),b=Number(between.value);
   if(!Number.isInteger(r)||r<1||r>12||!Number.isInteger(a)||a<0||a>900||!Number.isInteger(b)||b<0||b>300){alert('Confira rodadas e descansos.');return;}
   const before=copy(state),chosenSet=new Set(chosen),next=[];
   items(day).forEach(other=>{if(other.id===itemId)return;const left=other.components.filter(id=>!chosenSet.has(id));if(!left.length)return;const validCompound=other.kind==='compound'&&((other.structure==='superset'&&left.length===2)||(other.structure==='triset'&&left.length===3)||(other.structure==='circuit'&&left.length>=3));if(validCompound)next.push({...other,components:left});else left.forEach(id=>next.push({id:C.uid('item'),kind:'exercise',components:[id],method:'none',prescriptions:[],settings:{}}));});
   markPlanMutation();chosen.forEach(id=>{const i=indexOf(day,id);if(i>=0){exs[i][1]=r+' '+(r===1?'série':'séries');state.customWorkouts=state.customWorkouts||{};state.customWorkouts[day+'-'+i]=exs[i].slice();}});
   next.push({id:itemId,kind:'compound',structure:structure.value,method:'none',components:chosen,settings:{rounds:r,restAfterRound:a,restBetweenExercises:b}});
   setItems(day,next.sort((x,y)=>Math.min(...indices(day,x))-Math.min(...indices(day,y))));
   if(!save()){state=before;applyProfileEdits();renderWorkout();return;}renderWorkout();return;
  }
  let rows=[];
  if(method.value!=='none'){
   try{rows=C.parsePrescriptionText(prescription.value);}catch(error){alert(error.message);return;}
   const issue=C.validatePrescriptions(method.value,rows);if(issue){alert(issue);return;}
  }
  const before=copy(state),next=items(day).filter(x=>x.id!==itemId),members=item.kind==='compound'?item.components:[item.components[0]];
  members.forEach(id=>next.push({id:id===focusId?itemId:C.uid('item'),kind:'exercise',components:[id],method:id===focusId?method.value:'none',prescriptions:id===focusId?rows:[],settings:{restBetweenStages:Number.isFinite(Number(pause.value))?Number(pause.value):15}}));
  setItems(day,next.sort((x,y)=>Math.min(...indices(day,x))-Math.min(...indices(day,y))));
  if(!save()){state=before;applyProfileEdits();renderWorkout();return;}renderWorkout();
 };
 host.append(box);update();
}
function decorate(){
 const day=Number(state.selected),list=document.getElementById('exerciseList');if(!list||!workouts[day])return;
 list.querySelectorAll('.forma-method-editor').forEach(x=>x.remove());
 const shells=[...list.querySelectorAll(':scope > .exercise-swipe-shell')],byIndex=new Map(shells.map(x=>[Number(x.dataset.swipeShell),x])),ordered=[];
 items(day).slice().sort((a,b)=>Math.min(...indices(day,a))-Math.min(...indices(day,b))).forEach(item=>{
  const ix=indices(day,item);if(!ix.length)return;
  if(item.kind==='compound'){
   const card=document.createElement('section');card.className='forma-plan-structure-card';card.dataset.formaBlock=item.id;
   const head=document.createElement('div');head.className='forma-plan-structure-head';
   const title=document.createElement('div');title.innerHTML='<div class="forma-plan-structure-title">'+esc(L[item.structure])+'</div><div class="forma-plan-structure-sub">'+ix.length+' exercícios · '+item.settings.rounds+' rodadas · '+item.settings.restAfterRound+' s após cada rodada</div>';
   const edit=btn('Personalizar','btn secondary');edit.onclick=()=>openEditor(day,item.id,item.components[0]);head.append(title,edit);
   const members=document.createElement('div');members.className='forma-plan-structure-components';
   ix.forEach(i=>{const shell=byIndex.get(i);if(shell)members.append(shell);});
   card.append(head,members);ordered.push(card);
  }else{
   const shell=byIndex.get(ix[0]);if(!shell)return;
   const card=shell.querySelector('.exercise'),actions=card?.querySelector('.exercise-card-actions');
   if(actions&&!actions.querySelector('[data-forma-method-config]')){const edit=btn('Método','edit-btn');edit.dataset.formaMethodConfig='1';edit.onclick=()=>openEditor(day,item.id,ids(day)[ix[0]]);actions.append(edit);}
   if(item.method!=='none'&&card){const name=card.querySelector('.ex-name');if(name){let chip=card.querySelector('.forma-structure-chip');if(!chip){chip=document.createElement('span');chip.className='forma-structure-chip';name.after(chip);}chip.textContent=L[item.method];}}
   ordered.push(shell);
  }
 });
 shells.forEach(x=>{if(!ordered.includes(x)&&!ordered.some(y=>y.contains(x)))ordered.push(x);});
 const wrap=document.createElement('div');wrap.className='forma-plan-structure';ordered.forEach(x=>wrap.append(x));list.replaceChildren(wrap);
}
renderWorkout=function(){ensure();baseRender();ensure();decorate();const pending=state.workoutStructureOpenEditorIndex;if(Number.isInteger(pending)&&workouts[Number(state.selected)]?.ex?.length>pending){state.workoutStructureOpenEditorIndex=null;const item=forIndex(Number(state.selected),pending);if(item)openEditor(Number(state.selected),item.id,ids(Number(state.selected))[pending]);}};
function capturePlanMutation(e){
 const target=e.target?.closest?.('[data-move-ex],[data-delete-ex],[data-editor-save]');if(!target)return;markPlanMutation();
 const day=Number(state.selected),list=ids(day).slice(),i=Number(target.dataset.moveEx??target.dataset.deleteEx);if(!Number.isInteger(i)||i<0||i>=list.length)return;
 if(target.hasAttribute('data-move-ex')){const j=i+Number(target.dataset.moveDir);if(j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];state.workoutExerciseIds[String(day)]=list;}
 else{
  const removed=list.splice(i,1)[0];state.workoutExerciseIds[String(day)]=list;const next=[];
  items(day).forEach(item=>{if(!item.components.includes(removed)){next.push(item);return;}const left=item.components.filter(x=>x!==removed);if(item.kind==='compound'&&left.length>1)next.push({...item,components:left});else left.forEach(id=>next.push({id:C.uid('item'),kind:'exercise',components:[id],method:'none',prescriptions:[],settings:{}}));});
  setItems(day,next);
 }
}
document.getElementById('exerciseList')?.addEventListener('click',capturePlanMutation,true);
document.getElementById('saveNewExercise')?.addEventListener('click',()=>{markPlanMutation();const pending=workouts[Number(state.selected)]?.ex?.length??null;state.workoutStructureOpenEditorIndex=pending;setTimeout(()=>{if(state.workoutStructureOpenEditorIndex===pending)state.workoutStructureOpenEditorIndex=null;},0);},true);
document.getElementById('saveWorkoutDefaults')?.addEventListener('click',markPlanMutation,true);
sessionSetCount=function(exercise){
 const day=Number(state.sessionActive?state.sessionDay:state.selected),index=Number(state.sessionActive?state.sessionExercise:0),item=forIndex(day,index);
 if(item?.kind==='compound')return Math.max(1,Math.min(12,Number(item.settings.rounds)||3));
 if(item&&C.INTENSITY.includes(item.method)&&item.prescriptions.length)return Math.max(1,Math.min(12,item.prescriptions.length));
 return baseCount(exercise);
};
renderWorkoutSession=function(){
 baseSession();if(!state.sessionActive)return;
 const day=Number(state.sessionDay),index=Number(state.sessionExercise),item=forIndex(day,index);if(!item)return;
 const id=ids(day)[index],pos=item.components.indexOf(id),round=Number(state.sessionSet)||0,meta=document.querySelector('.session-exercise-meta');
 const panel=document.createElement('div');panel.className='forma-session-structure';
 if(item.kind==='compound'){
  const names=item.components.map(x=>workouts[day].ex[indexOf(day,x)]?.[0]||'').map(esc);
  panel.innerHTML='<strong>'+L[item.structure]+' · rodada '+(round+1)+'/'+item.settings.rounds+'</strong><span>Componente '+(pos+1)+' de '+item.components.length+' · '+names.join(' → ')+'</span><span>'+(pos<item.components.length-1?'Próximo: '+names[pos+1]+(Number(item.settings.restBetweenExercises)>0?' · descanso '+item.settings.restBetweenExercises+' s':''):'Descanso após a rodada: '+item.settings.restAfterRound+' s')+'</span>';
 }else if(item.method!=='none'){
  const p=item.prescriptions[round];panel.innerHTML='<strong>'+L[item.method]+' · etapa '+(round+1)+'/'+item.prescriptions.length+'</strong><span>'+(p?p.reps+' repetições · '+p.weight+' kg':'')+(item.method==='rest_pause'?' · pausa de '+(item.settings.restBetweenStages||15)+' s':'')+'</span>';
 }
 if(panel.innerHTML&&meta)meta.after(panel);
 if(item.kind==='exercise'&&item.method!=='none'){
  const p=item.prescriptions[round],log=state.logs?.[getSessionExerciseId(index)],saved=log?.sets?.[round];
  if(p&&!saved){const r=document.querySelector('[data-session-field="reps"]'),w=document.querySelector('[data-session-field="weight"]');if(r)r.value=String(p.reps);if(w)w.value=String(p.weight);}
  const badge=document.querySelector('.current-set-badge');if(badge)badge.textContent=L[item.method]+' · ETAPA '+(round+1)+'/'+item.prescriptions.length;
 }
};
saveSessionSet=function(exIndex,setIndex,complete=false){
 const day=Number(state.sessionDay),index=Number(exIndex),item=forIndex(day,index),exerciseId=ids(day)[index];let next=null;
 if(complete&&item?.kind==='compound'){
  const pos=item.components.indexOf(exerciseId),rounds=Number(item.settings.rounds)||1;
  if(pos<item.components.length-1){next={exercise:indexOf(day,item.components[pos+1]),set:setIndex};if(Number(item.settings.restBetweenExercises)>0)window.__formaRestOverride=Number(item.settings.restBetweenExercises);else window.__formaSkipCircuitRest=true;}
  else if(setIndex<rounds-1){next={exercise:indexOf(day,item.components[0]),set:setIndex+1};window.__formaRestOverride=Number(item.settings.restAfterRound)||0;}
  else{
   const ordered=items(day).slice().sort((a,b)=>Math.min(...indices(day,a))-Math.min(...indices(day,b))),position=ordered.findIndex(x=>x.id===item.id),later=ordered[position+1];
   if(later){next={exercise:Math.min(...indices(day,later)),set:0};window.__formaRestOverride=Number(item.settings.restAfterRound)||0;}
   else window.__formaRestOverride=0;
  }
 }else if(complete&&item?.kind==='exercise'&&C.INTENSITY.includes(item.method)){
  if(item.method==='dropset'&&setIndex<item.prescriptions.length-1)window.__formaSkipCircuitRest=true;
  if(item.method==='rest_pause'&&setIndex<item.prescriptions.length-1)window.__formaRestOverride=Number(item.settings.restBetweenStages)||15;
 }
 const ok=baseSaveSet(exIndex,setIndex,complete);if(!ok){window.__formaSkipCircuitRest=false;window.__formaRestOverride=null;return ok;}
 const log=state.logs?.[getSessionExerciseId(index)];if(log){log.exerciseId=exerciseId;log.structureItemId=item?.id||null;log.structureMethod=item?.kind==='compound'?item.structure:item?.method||'none';if(Array.isArray(log.sets)&&log.sets[setIndex]){log.sets[setIndex].exerciseId=exerciseId;log.sets[setIndex].structureItemId=item?.id||null;log.sets[setIndex].structureMethod=log.structureMethod;}}
 if(complete&&next){state.sessionExercise=next.exercise;state.sessionSet=next.set;save();renderWorkoutSession();}else if(log)save();
 return ok;
};
finishWorkoutSession=function(){
 const id=state.sessionId,day=Number(state.sessionDay),result=baseFinish(),session=(state.sessionHistory||[]).find(x=>x&&x.id===id&&x.finishedAt);
 if(session){const snap=snapshot(day);session.workoutStructureSnapshot=snap;session.methodSnapshot=snap.flatMap(x=>{const type=x.kind==='compound'?x.structure:(x.method||'none');return type==='none'?[]:(x.components||[]).map(c=>({exercise:c.name,type,groupId:x.id,itemId:x.id,componentId:c.id}));});save();}
 return result;
};
ensure();
window.FORMAWorkoutStructure={labels:L,getDay:day=>copy(items(day)),getExerciseIds:day=>ids(day).slice(),snapshot,openEditor,migrate:ensure,parsePrescriptionText:C.parsePrescriptionText,validatePrescriptions:C.validatePrescriptions};
})();