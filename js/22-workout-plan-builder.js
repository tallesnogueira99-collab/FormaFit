/* FORMA — construtor visual de sessões de musculação. */
(function () {
'use strict';
if (window.__FORMA_WORKOUT_BUILDER_V1__) return;
window.__FORMA_WORKOUT_BUILDER_V1__ = true;
const $ = id => document.getElementById(id);
const clone = value => JSON.parse(JSON.stringify(value));
const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp = (v,min,max,fallback) => Number.isFinite(Number(v)) ? Math.max(min,Math.min(max,Math.round(Number(v)))) : fallback;
const number = value => { const m=String(value??'').match(/\d+(?:[.,]\d+)?/); return m?Number(m[0].replace(',','.')):0; };
const parseRest = value => { const t=String(value||'').toLowerCase(),n=number(t); return Math.round(/min/.test(t)?n*60:n); };
const formatRest = seconds => { const n=Math.max(0,Math.round(Number(seconds)||0)); return n>=60&&n%60===0?(n/60)+' min':n+' s'; };
const METHODS=[['none','Tradicional'],['superset','Bi-set'],['triset','Tri-set'],['giant_set','Super-set'],['dropset','Drop-set'],['pyramid_up','Pirâmide crescente'],['pyramid_down','Pirâmide decrescente'],['rest_pause','Rest-pause']];
const INTENSITY=new Set(['dropset','pyramid_up','pyramid_down','rest_pause']), GROUPED=new Set(['superset','triset','giant_set']);
function validateDraft(draft) {
 if(!draft||!String(draft.title||'').trim())return 'Dê um nome ao treino.';
 if(!Array.isArray(draft.exercises)||!draft.exercises.length)return 'Adicione pelo menos um exercício.';
 const groups=new Map();
 for(const item of draft.exercises){
  if(!String(item.name||'').trim())return 'Há um exercício sem nome.';
  if(!Number.isInteger(Number(item.sets))||Number(item.sets)<1||Number(item.sets)>12)return 'Confira as séries de '+item.name+': use de 1 a 12.';
  if(item.executionType==='time'){
   if(GROUPED.has(item.method))return 'Exercícios por tempo não podem integrar bi-sets, tri-sets ou super-sets.';
   if(INTENSITY.has(item.method))return 'Para exercícios por tempo, mantenha o método tradicional nesta versão.';
   if(!Number.isInteger(Number(item.durationSeconds))||Number(item.durationSeconds)<1||Number(item.durationSeconds)>3600)return 'Confira a duração de '+item.name+': use de 1 a 3.600 segundos.';
  }else if(!Number.isInteger(Number(item.reps))||Number(item.reps)<1||Number(item.reps)>100)return 'Confira as repetições de '+item.name+': use de 1 a 100.';
  if(!Number.isInteger(Number(item.restSeconds))||Number(item.restSeconds)<0||Number(item.restSeconds)>900)return 'Confira o descanso de '+item.name+': use de 0 a 900 segundos.';
  if(GROUPED.has(item.method)){
   if(item.executionType==='time')return 'Exercícios por tempo ainda não podem integrar bi-sets, tri-sets ou super-sets. Altere o método ou a modalidade de execução.';
   if(!item.groupId)return 'Selecione um grupo para o '+(item.method==='superset'?'bi-set':item.method==='triset'?'tri-set':'super-set')+' de '+item.name+'.';
   const key=item.method+':'+item.groupId, members=groups.get(key)||[];members.push(item);groups.set(key,members);
  }
  if(INTENSITY.has(item.method)){
   const lines=String(item.prescriptionText||'').split(/[;\n]+/).map(x=>x.trim()).filter(Boolean);
   if(lines.length<2)return 'Configure pelo menos duas etapas para '+item.name+'. Use repetições@carga, por exemplo: 12@20; 10@15.';
   if(lines.length!==Number(item.sets))return 'O número de etapas do método de '+item.name+' deve ser igual ao número de séries.';
   const prescriptions=[];
   for(const line of lines){const m=line.match(/^(\d{1,3})\s*@\s*(\d+(?:[.,]\d+)?)$/);if(!m)return 'Prescrição inválida em '+item.name+'. Use repetições@carga, por exemplo: 12@20.';prescriptions.push({reps:Number(m[1]),weight:Number(m[2].replace(',','.'))});}
   const issue=window.FORMAWorkoutMethods?.validatePrescriptions?.(item.method,prescriptions);if(issue)return issue;item._prescriptions=prescriptions;
  }else item._prescriptions=[];
 }
 for(const [key,members] of groups){const bits=key.split(':'),expected=bits[0]==='superset'?2:bits[0]==='triset'?3:2;if(bits[0]==='giant_set'?members.length<2:members.length!==expected)return 'O grupo '+bits[1]+(bits[0]==='giant_set'?' precisa conter pelo menos 2 exercícios.':' precisa conter exatamente '+expected+' exercícios.')+' Atualmente: '+members.length+'.';if(!members.every(x=>Number(x.sets)===Number(members[0].sets)))return 'Os exercícios do grupo '+bits[1]+' precisam ter a mesma quantidade de séries.';}
 return '';
}
function exerciseArray(item){return [String(item.name),Number(item.sets)+' '+(Number(item.sets)===1?'série':'séries'),item.executionType==='time'?Number(item.durationSeconds)+' s':Number(item.reps)+' reps',formatRest(item.restSeconds)];}
window.FORMAWorkoutBuilderCore={validateDraft,exerciseArray,parseRest,formatRest,methods:METHODS};

let activeDay=null,draft=null,modal=null,selection=new Set(),saveTimer=null,screen='builder',libraryMode=false;
function ensureDraft(day){
 state.workoutBuilderDrafts=state.workoutBuilderDrafts&&typeof state.workoutBuilderDrafts==='object'?state.workoutBuilderDrafts:{};
 const saved=state.workoutBuilderDrafts[String(day)];
 if(saved&&Array.isArray(saved.exercises)){draft=clone(saved);return draft;}
 const w=workouts[day],defaults=state.workoutDefaults?.[day]||{},ids=window.FORMAExerciseExecution?.getExerciseKeys?.(day)||[],methods=state.workoutMethods?.[String(day)]||{};
 draft={title:w?.title||'Treino '+(day+1),sub:w?.sub||'',exercises:(w?.ex||[]).map((raw,index)=>{
  const name=String(raw[0]||''),method=methods[norm(name)]||{},timed=state.exerciseExecution?.[ids[index]];
  return {id:'wb-'+Date.now().toString(36)+'-'+index+'-'+Math.random().toString(36).slice(2,6),name,catalogId:'',muscle:'',sets:clamp(number(raw[1]||defaults.sets||3),1,12,3),reps:clamp(number(raw[2]||defaults.reps||10),1,100,10),executionType:timed?.type==='time'?'time':'reps',durationSeconds:clamp(timed?.durationSeconds||number(raw[2]),1,3600,30),restSeconds:clamp(parseRest(raw[3]||defaults.rest||90),0,900,90),method:METHODS.some(x=>x[0]===method.type)?method.type:'none',groupId:method.groupId||'',restAfterRound:clamp(method.restAfterRound??90,0,900,90),restBetweenStages:clamp(method.restBetweenStages??15,0,120,15),prescriptionText:Array.isArray(method.prescriptions)?method.prescriptions.map(p=>p.reps+'@'+p.weight).join('; '):''};
 })}
 ;return draft;
}
function persistDraft(immediate=false){
 if(activeDay===null||!draft)return;
 if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}
 const day=String(activeDay),snapshot=clone(draft);
 const run=()=>{saveTimer=null;let ok;if(libraryMode){state.libraryPlanDraft=snapshot;ok=save();}else{state.workoutBuilderDrafts=state.workoutBuilderDrafts||{};state.workoutBuilderDrafts[day]=snapshot;ok=save();}const status=$('formaBuilderSaveStatus');if(ok){if(status)status.textContent='Rascunho salvo';}else if(status)status.textContent='Falha ao salvar';};
 if(immediate)run();else{const status=$('formaBuilderSaveStatus');if(status)status.textContent='Salvando…';saveTimer=setTimeout(run,450);}
}
function flushPendingDraft(){
 if(activeDay===null||!draft)return;
 if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}
 persistDraft(true);
}
function createModal(){
 if(modal)return modal;
 modal=document.createElement('div');modal.className='forma-builder-overlay';modal.id='formaWorkoutBuilder';modal.setAttribute('aria-hidden','true');
 modal.innerHTML="<section class='forma-builder-window' role='dialog' aria-modal='true' aria-labelledby='formaBuilderTitle'>"+
 "<header class='forma-builder-header'><div class='forma-builder-brand'><span class='forma-builder-mark'>F</span><div><div class='forma-builder-eyebrow'>FORMA · MUSCULAÇÃO</div><h2 id='formaBuilderTitle'>Montar treino</h2></div></div><div class='forma-builder-header-actions'><span id='formaBuilderSaveStatus' class='forma-builder-save-status'>Rascunho</span><button type='button' class='forma-builder-icon-btn' data-builder-close aria-label='Fechar'>×</button></div></header>"+
 "<div class='forma-builder-body'><div id='formaBuilderMainScreen' class='forma-builder-main-screen'><div class='forma-builder-intro'><div><span class='forma-builder-kicker'>SUA SESSÃO</span><h3>Organize seu treino</h3><p>Adicione exercícios, ajuste cada prescrição e organize a sequência.</p></div><div class='forma-builder-summary' id='formaBuilderSummary'></div></div>"+
 "<div class='forma-builder-meta'><label class='forma-builder-field forma-builder-title-field'><span>Nome do treino</span><input id='formaBuilderWorkoutName' maxlength='70' placeholder='Ex.: Peito e tríceps'></label><label class='forma-builder-field'><span>Foco muscular <small>(opcional)</small></span><input id='formaBuilderWorkoutSub' maxlength='120' placeholder='Ex.: Peitoral e tríceps'></label></div>"+
 "<div class='forma-builder-section-head'><div><h3>Exercícios da sessão</h3><p id='formaBuilderExerciseCount'></p></div><button type='button' class='btn forma-builder-add' id='formaBuilderAdd'>＋ Adicionar da biblioteca</button></div><div class='forma-builder-exercises' id='formaBuilderExercises'></div><div class='forma-builder-empty' id='formaBuilderEmpty'><div class='forma-builder-empty-icon'>＋</div><strong>Comece adicionando exercícios</strong><p>Escolha na biblioteca do FORMA e monte a ordem da sua sessão.</p><button type='button' class='btn' id='formaBuilderEmptyAdd'>Escolher exercícios</button></div></div>"+
 "<div id='formaBuilderPickerScreen' class='forma-builder-picker-screen' hidden><div class='forma-builder-picker-head'><button type='button' class='forma-builder-back' id='formaBuilderBack'>← Voltar ao treino</button><div><span class='forma-builder-kicker'>BIBLIOTECA DO FORMA</span><h3>Adicionar exercícios</h3><p>Selecione um ou vários exercícios. A biblioteca original não será alterada.</p></div></div>"+
 "<div class='forma-builder-filters'><input id='formaBuilderSearch' type='search' placeholder='Buscar exercício…'><select id='formaBuilderMuscle'><option value=''>Todos os grupos</option></select><select id='formaBuilderEquipment'><option value=''>Todos os equipamentos</option></select></div><div class='forma-builder-picker-count' id='formaBuilderPickerCount'></div><div class='forma-builder-library-list' id='formaBuilderLibraryList'></div><div class='forma-builder-picker-footer'><span id='formaBuilderSelectedCount'>0 selecionados</span><button type='button' class='btn' id='formaBuilderConfirmAdd' disabled>Adicionar selecionados</button></div></div></div>"+
 "<footer class='forma-builder-footer' id='formaBuilderFooter'><button type='button' class='btn ghost' data-builder-close>Fechar</button><span class='forma-builder-footer-note'>O rascunho é salvo automaticamente.</span><button type='button' class='btn' id='formaBuilderSave'>Salvar treino</button></footer></section>";
 document.body.append(modal);
 modal.querySelectorAll('[data-builder-close]').forEach(b=>b.addEventListener('click',closeBuilder));
 $('formaBuilderAdd').addEventListener('click',openPicker);$('formaBuilderEmptyAdd').addEventListener('click',openPicker);$('formaBuilderBack').addEventListener('click',showBuilder);$('formaBuilderSave').addEventListener('click',commitDraft);
 $('formaBuilderWorkoutName').addEventListener('input',()=>{draft.title=$('formaBuilderWorkoutName').value;persistDraft();});
 $('formaBuilderWorkoutName').addEventListener('change',()=>persistDraft(true));
 $('formaBuilderWorkoutSub').addEventListener('input',()=>{draft.sub=$('formaBuilderWorkoutSub').value;persistDraft();});
 $('formaBuilderWorkoutSub').addEventListener('change',()=>persistDraft(true));
 $('formaBuilderSearch').addEventListener('input',renderPicker);$('formaBuilderMuscle').addEventListener('change',renderPicker);$('formaBuilderEquipment').addEventListener('change',renderPicker);
 $('formaBuilderLibraryList').addEventListener('change',e=>{const c=e.target.closest('[data-library-select]');if(!c)return;if(c.checked)selection.add(c.value);else selection.delete(c.value);updateSelection();});
 $('formaBuilderConfirmAdd').addEventListener('click',addSelected);
 $('formaBuilderExercises').addEventListener('input',onExerciseInput);$('formaBuilderExercises').addEventListener('change',onExerciseInput);$('formaBuilderExercises').addEventListener('click',onExerciseAction);
 $('formaBuilderExercises').addEventListener('dragstart',e=>{const card=e.target.closest('[data-builder-exercise]');if(card){e.dataTransfer.setData('text/plain',card.dataset.builderExercise);card.classList.add('is-dragging');}});
 $('formaBuilderExercises').addEventListener('dragend',e=>e.target.closest('[data-builder-exercise]')?.classList.remove('is-dragging'));
 $('formaBuilderExercises').addEventListener('dragover',e=>{if(e.target.closest('[data-builder-exercise]'))e.preventDefault();});
 $('formaBuilderExercises').addEventListener('drop',e=>{const card=e.target.closest('[data-builder-exercise]');if(!card)return;e.preventDefault();const from=draft.exercises.findIndex(x=>x.id===e.dataTransfer.getData('text/plain')),to=Number(card.dataset.index);if(from<0||from===to)return;const rect=card.getBoundingClientRect();moveExercise(from,Math.max(0,Math.min(draft.exercises.length-1,rect&&e.clientY>rect.top+rect.height/2?to+1:to)));});
 return modal;
}
function openBuilder(){
 libraryMode=false;if(!guardWorkoutPlanEdit())return;activeDay=Number(state.selected);ensureDraft(activeDay);createModal();$('formaBuilderWorkoutName').value=draft.title||'';$('formaBuilderWorkoutSub').value=draft.sub||'';showBuilder();modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.classList.add('forma-builder-open');setTimeout(()=>$('formaBuilderWorkoutName')?.focus(),40);
}
function closeBuilder(skipPersist=false){
 if(!modal)return;if(saveTimer){clearTimeout(saveTimer);saveTimer=null;}if(!skipPersist)persistDraft(true);modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.classList.remove('forma-builder-open');activeDay=null;draft=null;libraryMode=false;
}
function showBuilder(){screen='builder';$('formaBuilderMainScreen').hidden=false;$('formaBuilderPickerScreen').hidden=true;$('formaBuilderFooter').hidden=false;renderExercises();}
function catalogItems(){const list=typeof window.getExerciseCatalog==='function'?window.getExerciseCatalog():[];return Array.isArray(list)?list.filter(x=>x&&x.name).map(x=>({...x,id:String(x.id),name:String(x.name)})):[];}
function openPicker(){
 screen='picker';selection.clear();$('formaBuilderMainScreen').hidden=true;$('formaBuilderPickerScreen').hidden=false;$('formaBuilderFooter').hidden=true;$('formaBuilderSearch').value='';
 const items=catalogItems(),muscles=[...new Set(items.flatMap(x=>[x.muscle,...(x.secondary||[])]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')),equipment=[...new Set(items.map(x=>x.equipment).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 $('formaBuilderMuscle').innerHTML="<option value=''>Todos os grupos</option>"+muscles.map(x=>"<option value='"+esc(x)+"'>"+esc(x)+"</option>").join('');
 $('formaBuilderEquipment').innerHTML="<option value=''>Todos os equipamentos</option>"+equipment.map(x=>"<option value='"+esc(x)+"'>"+esc(x)+"</option>").join('');renderPicker();$('formaBuilderSearch').focus();
}
function renderPicker(){
 if(!modal||screen!=='picker')return;const q=$('formaBuilderSearch').value.trim().toLocaleLowerCase('pt-BR'),muscle=$('formaBuilderMuscle').value,equipment=$('formaBuilderEquipment').value;
 const items=catalogItems().filter(x=>{const hay=[x.name,x.muscle,...(x.secondary||[]),x.equipment,x.pattern].join(' ').toLocaleLowerCase('pt-BR');return(!q||hay.includes(q))&&(!muscle||x.muscle===muscle||(x.secondary||[]).includes(muscle))&&(!equipment||x.equipment===equipment);});
 $('formaBuilderPickerCount').textContent=items.length+' '+(items.length===1?'exercício encontrado':'exercícios encontrados');
 $('formaBuilderLibraryList').innerHTML=items.map(x=>"<label class='forma-builder-library-item'><input type='checkbox' data-library-select value='"+esc(x.id)+"' "+(selection.has(x.id)?'checked':'')+"><span class='forma-builder-library-check'></span><span class='forma-builder-library-copy'><strong>"+esc(x.name)+"</strong><small>"+esc(x.muscle||'Grupo não informado')+" · "+esc(x.equipment||'Equipamento não informado')+"</small></span><span class='forma-builder-library-type'>"+esc(x.type||'Exercício')+"</span></label>").join('')||"<div class='forma-builder-no-results'>Nenhum exercício encontrado com esses filtros.</div>";
 updateSelection();
}
function updateSelection(){const n=selection.size;$('formaBuilderSelectedCount').textContent=n+' '+(n===1?'selecionado':'selecionados');$('formaBuilderConfirmAdd').disabled=!n;$('formaBuilderConfirmAdd').textContent=n?'Adicionar '+n+' '+(n===1?'exercício':'exercícios'):'Adicionar selecionados';}
function addSelected(){
 const items=catalogItems().filter(x=>selection.has(x.id)),defaults=state.workoutDefaults?.[activeDay]||{sets:'3',reps:'10',rest:'90'};
 items.forEach(x=>{if(draft.exercises.some(e=>norm(e.name)===norm(x.name)))return;draft.exercises.push({id:'wb-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),catalogId:x.id,name:x.name,muscle:x.muscle||'',sets:clamp(number(defaults.sets)||3,1,12,3),reps:clamp(number(defaults.reps)||10,1,100,10),executionType:'reps',durationSeconds:30,restSeconds:clamp(parseRest(defaults.rest)||90,0,900,90),method:'none',groupId:'',restAfterRound:90,restBetweenStages:15,prescriptionText:''});});
 persistDraft(true);showBuilder();
}
function renderExercises(){
 if(!modal||!draft)return;const list=draft.exercises||[];$('formaBuilderWorkoutName').value=draft.title||'';$('formaBuilderWorkoutSub').value=draft.sub||'';
 $('formaBuilderExerciseCount').textContent=list.length+' '+(list.length===1?'exercício':'exercícios')+' na sessão';
 $('formaBuilderSummary').innerHTML='<strong>'+list.length+'</strong><span>exercícios</span><i></i><strong>'+list.reduce((n,x)=>n+Number(x.sets||0),0)+'</strong><span>séries</span>';
 $('formaBuilderEmpty').hidden=list.length>0;
 $('formaBuilderExercises').innerHTML=list.map((x,i)=>{
  const grouped=GROUPED.has(x.method),intensity=INTENSITY.has(x.method),methodOptions=METHODS.map(m=>"<option value='"+m[0]+"' "+(x.method===m[0]?'selected':'')+">"+m[1]+"</option>").join(''),groups='ABCDEFGH'.split('').map(g=>"<option value='"+g+"' "+(x.groupId===g?'selected':'')+">Grupo "+g+"</option>").join('');
  return "<article class='forma-builder-exercise' draggable='true' data-builder-exercise='"+esc(x.id)+"' data-index='"+i+"'><div class='forma-builder-exercise-top'><div class='forma-builder-order'><span class='forma-builder-drag'>⠿</span><span>"+(i+1)+"</span></div><div class='forma-builder-exercise-name'><strong>"+esc(x.name)+"</strong><small>"+esc(x.muscle||'Exercício da biblioteca')+"</small></div><div class='forma-builder-card-actions'><button type='button' data-action='up' aria-label='Mover para cima' "+(i===0?'disabled':'')+">↑</button><button type='button' data-action='down' aria-label='Mover para baixo' "+(i===list.length-1?'disabled':'')+">↓</button><button type='button' data-action='remove' aria-label='Remover exercício'>×</button></div></div>"+
  "<div class='forma-builder-config-grid'><label><span>Séries</span><input type='number' min='1' max='12' data-field='sets' value='"+Number(x.sets)+"'></label><label><span>Execução</span><select data-field='executionType'><option value='reps' "+(x.executionType!=='time'?'selected':'')+">Repetições</option><option value='time' "+(x.executionType==='time'?'selected':'')+">Por tempo</option></select></label><label><span>"+(x.executionType==='time'?'Duração (seg.)':'Repetições')+"</span><input type='number' min='1' max='"+(x.executionType==='time'?3600:100)+"' data-field='"+(x.executionType==='time'?'durationSeconds':'reps')+"' value='"+Number(x.executionType==='time'?x.durationSeconds:x.reps)+"'></label><label><span>Descanso (seg.)</span><input type='number' min='0' max='900' data-field='restSeconds' value='"+Number(x.restSeconds)+"'></label></div>"+
  "<div class='forma-builder-method-row'><label class='forma-builder-method-field'><span>Método de treinamento</span><select data-field='method'>"+methodOptions+"</select></label>"+(grouped?"<label class='forma-builder-method-field'><span>Vínculo</span><select data-field='groupId'>"+groups+"</select></label>":"")+"</div>"+
  (grouped?"<label class='forma-builder-extra-field'><span>Descanso após a rodada (segundos)</span><input type='number' min='0' max='900' data-field='restAfterRound' value='"+Number(x.restAfterRound??90)+"'></label><p class='forma-builder-hint'>Associe 2 ou mais exercícios ao mesmo grupo para executar um super-set livre. Bi-set exige 2 e tri-set exige 3. O descanso ocorre somente ao final da rodada.</p>":"")+
  (x.method==='rest_pause'?"<label class='forma-builder-extra-field'><span>Pausa entre mini-séries (segundos)</span><input type='number' min='0' max='120' data-field='restBetweenStages' value='"+Number(x.restBetweenStages??15)+"'></label>":"")+
  (intensity?"<label class='forma-builder-extra-field'><span>Etapas · repetições@carga (kg)</span><textarea rows='2' data-field='prescriptionText' placeholder='Ex.: 12@20; 10@15; 8@10'>"+esc(x.prescriptionText||'')+"</textarea></label>":"")+"</article>";
 }).join('');
}
function onExerciseInput(event){
 const field=event.target.closest('[data-field]'),card=event.target.closest('[data-builder-exercise]');if(!field||!card)return;
 const item=draft.exercises[Number(card.dataset.index)];if(!item)return;const key=field.dataset.field;
 item[key]=['sets','reps','durationSeconds','restSeconds','restAfterRound','restBetweenStages'].includes(key)?Number(field.value):field.value;
 if(key==='method'){item.groupId=GROUPED.has(item.method)?(item.groupId||'A'):'';renderExercises();}
 if(key==='executionType')renderExercises();
 persistDraft(event.type==='change');
}
function onExerciseAction(event){
 const b=event.target.closest('[data-action]');if(!b)return;const card=b.closest('[data-builder-exercise]'),i=Number(card?.dataset.index);if(!Number.isInteger(i)||!draft.exercises[i])return;
 if(b.dataset.action==='up')moveExercise(i,i-1);if(b.dataset.action==='down')moveExercise(i,i+1);
 if(b.dataset.action==='remove'){draft.exercises.splice(i,1);renderExercises();persistDraft(true);}
}
function moveExercise(from,to){const list=draft.exercises;if(from<0||from>=list.length||to<0||to>=list.length||from===to)return;const item=list.splice(from,1)[0];list.splice(to,0,item);renderExercises();persistDraft(true);}
function commitDraft(){
 if(libraryMode){commitLibraryPlan();return;}
 const issue=validateDraft(draft);if(issue){alert(issue);return;}if(!guardWorkoutPlanEdit())return;
 const day=activeDay,w=workouts[day];if(!w){alert('Não encontrei a sessão selecionada.');return;}
 const before=clone(state),oldWorkout=clone(w);
 try{
  const oldKeys=window.FORMAExerciseExecution?.getExerciseKeys?.(day)||[],next=draft.exercises.map(exerciseArray);
  w.title=String(draft.title).trim();w.sub=String(draft.sub||'').trim();w.ex.splice(0,w.ex.length,...next);
  state.generatedWorkoutPlan=workouts.map(item=>({...item,ex:(item.ex||[]).map(ex=>ex.slice())}));state.onboarded=true;
  state.customWorkouts=state.customWorkouts&&typeof state.customWorkouts==='object'?state.customWorkouts:{};
  Object.keys(state.customWorkouts).forEach(key=>{if(Number(key.split('-')[0])===day)delete state.customWorkouts[key];});
  w.ex.forEach((ex,i)=>state.customWorkouts[day+'-'+i]=ex.slice());
  state.workoutDefaults=state.workoutDefaults||{};
  const first=draft.exercises[0];if(first)state.workoutDefaults[day]={sets:first.sets+' séries',reps:first.executionType==='time'?first.durationSeconds+' s':first.reps+' reps',rest:formatRest(first.restSeconds)};
  state.customTrainingPlans=Array.isArray(state.customTrainingPlans)?state.customTrainingPlans:[];
  const savedPlan={id:'strength-plan-'+day,title:String(draft.title).trim(),sub:String(draft.sub||'').trim(),sourceDay:day,exercises:clone(draft.exercises).map(item=>({...item,_prescriptions:item._prescriptions||[]})),updatedAt:Date.now(),createdAt:state.customTrainingPlans.find(p=>Number(p.sourceDay)===day)?.createdAt||Date.now()};
  const savedIndex=state.customTrainingPlans.findIndex(p=>String(p.id)===savedPlan.id);if(savedIndex>=0)state.customTrainingPlans[savedIndex]=savedPlan;else state.customTrainingPlans.unshift(savedPlan);state.customTrainingPlans=state.customTrainingPlans.slice(0,100);
  state.workoutMethods=state.workoutMethods&&typeof state.workoutMethods==='object'?state.workoutMethods:{};state.workoutMethods[String(day)]={};
  draft.exercises.forEach(item=>{if(item.method!=='none')state.workoutMethods[String(day)][norm(item.name)]={type:item.method,groupId:GROUPED.has(item.method)?item.groupId:'',prescriptions:INTENSITY.has(item.method)?(item._prescriptions||String(item.prescriptionText).split(/[;\n]+/).map(line=>{const m=line.trim().match(/^(\d{1,3})\s*@\s*(\d+(?:[.,]\d+)?)$/);return m?{reps:Number(m[1]),weight:Number(m[2].replace(',','.'))}:null;}).filter(Boolean)):[],restBetweenStages:item.method==='rest_pause'?clamp(item.restBetweenStages,0,120,15):null,restAfterRound:GROUPED.has(item.method)?clamp(item.restAfterRound,0,900,90):null};});
  state.exerciseExecution=state.exerciseExecution&&typeof state.exerciseExecution==='object'?state.exerciseExecution:{};
  oldKeys.forEach(key=>delete state.exerciseExecution[key]);
  const newKeys=window.FORMAExerciseExecution?.getExerciseKeys?.(day)||[];
  draft.exercises.forEach((item,i)=>{if(item.executionType==='time'&&newKeys[i])state.exerciseExecution[newKeys[i]]={type:'time',durationSeconds:clamp(item.durationSeconds,1,3600,30)};});
  delete state.workoutBuilderDrafts?.[String(day)];
  if(!save())throw new Error('Falha ao persistir a ficha.');
  renderWorkout();closeBuilder(true);alert('Treino salvo. A nova ficha já está disponível na sessão de musculação.');
 }catch(error){
  state=before;workouts.splice(day,1,oldWorkout);alert('Não foi possível salvar o treino. A versão anterior foi restaurada. '+(error?.message||''));
 }
}
function openWithExercise(catalogId){
 openBuilder();if(!draft)return false;
 const item=catalogItems().find(x=>String(x.id)===String(catalogId));if(!item)return false;
 if(!draft.exercises.some(e=>norm(e.name)===norm(item.name))){
  const defaults=state.workoutDefaults?.[activeDay]||{sets:'3',reps:'10',rest:'90'};
  draft.exercises.push({id:'wb-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),catalogId:item.id,name:item.name,muscle:item.muscle||'',sets:clamp(number(defaults.sets)||3,1,12,3),reps:clamp(number(defaults.reps)||10,1,100,10),executionType:'reps',durationSeconds:30,restSeconds:clamp(parseRest(defaults.rest)||90,0,900,90),method:'none',groupId:'',restAfterRound:90,restBetweenStages:15,prescriptionText:''});
  persistDraft(true);showBuilder();
 }
 return true;
}

function openLibraryPlan(seed){
 libraryMode=true;activeDay=-1;draft={title:'Novo plano de treino',sub:'',exercises:clone(Array.isArray(seed)?seed:[])};
 if(state.libraryPlanDraft&&Array.isArray(state.libraryPlanDraft.exercises)&&!seed?.length)draft=clone(state.libraryPlanDraft);
 createModal();$('formaBuilderTitle').textContent='Montar plano de treino';modal.querySelector('.forma-builder-kicker').textContent='BIBLIOTECA · NOVO PLANO';$('formaBuilderWorkoutName').value=draft.title||'Novo plano de treino';$('formaBuilderWorkoutSub').value=draft.sub||'';showBuilder();modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.classList.add('forma-builder-open');renderExercises();setTimeout(()=>$('formaBuilderWorkoutName')?.focus(),40);
}
function commitLibraryPlan(){
 const issue=validateDraft(draft);if(issue){alert(issue);return;}
 const before=clone(state);try{
  state.customStrengthPlans=Array.isArray(state.customStrengthPlans)?state.customStrengthPlans:[];
  const now=Date.now(),plan={id:'strength-custom-'+now.toString(36),title:String(draft.title).trim(),sub:String(draft.sub||'').trim(),exercises:clone(draft.exercises).map(x=>({...x,_prescriptions:x._prescriptions||[]})),createdAt:now,updatedAt:now};
  state.customStrengthPlans.unshift(plan);state.customStrengthPlans=state.customStrengthPlans.slice(0,100);delete state.libraryPlanDraft;state.libraryStrengthSelection=[];
  if(!save())throw new Error('Falha ao salvar o plano.');
  closeBuilder(true);window.FORMAExerciseLibraryUI?.refreshSelection?.();window.FORMAExerciseLibraryUI?.refreshCustomPlans?.();alert('Plano de treino salvo na Biblioteca.');
 }catch(error){state=before;alert('Não foi possível salvar o plano. '+(error?.message||''));}
}

function attachLauncher(){
 const old=$('toggleAddExercise'),panel=$('addExercisePanel');if(old){old.hidden=true;old.onclick=null;}if(panel)panel.hidden=true;
 const heading=document.querySelector('#workoutMusclePanel .plan-workout-heading');if(!heading)return;
 let button=$('formaOpenWorkoutBuilder');if(!button){button=document.createElement('button');button.type='button';button.id='formaOpenWorkoutBuilder';button.className='btn forma-builder-launch';button.textContent='＋ Montar plano de treino';heading.append(button);}button.onclick=openBuilder;
}
const originalRenderWorkout=renderWorkout;
renderWorkout=function(){originalRenderWorkout();attachLauncher();};
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&modal?.classList.contains('open')){if(screen==='picker')showBuilder();else closeBuilder();}});
// Garante a gravação local mesmo se o PWA for colocado em segundo plano ou fechado durante a edição.
window.addEventListener?.('pagehide',flushPendingDraft);
window.addEventListener?.('beforeunload',flushPendingDraft);
document.addEventListener?.('visibilitychange',()=>{if(document.visibilityState==='hidden')flushPendingDraft();});
// Ao trocar de aba com o construtor aberto, salva o rascunho antes de sair da tela.
document.addEventListener?.('click',event=>{if(event.target?.closest?.('[data-tab]')&&modal?.classList.contains('open'))closeBuilder();});
window.FORMAWorkoutBuilder={open:openBuilder,openWithExercise,openLibraryPlan,close:closeBuilder,validateDraft,version:3};
})();