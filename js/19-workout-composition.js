/* FORMA v2 — estrutura de blocos compostos e personalização contextual. */
(function(){
'use strict';
if(window.__formaWorkoutCompositionV2)return;
window.__formaWorkoutCompositionV2=true;
const $=id=>document.getElementById(id);
const clone=x=>JSON.parse(JSON.stringify(x));
const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=prefix=>prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
const TYPES={traditional:'Séries tradicionais',dropset:'Drop-set',rest_pause:'Rest-pause',pyramid_up:'Pirâmide crescente',pyramid_down:'Pirâmide decrescente'};
const LEGACY={traditional:'none',dropset:'dropset',rest_pause:'rest_pause',pyramid_up:'pyramid_up',pyramid_down:'pyramid_down'};
const STRUCTURES={individual:'Individual',superset:'Bi-set',triset:'Tri-set',circuit:'Circuito'};
let editing=null,rendering=false;
function dayIds(day){state.workoutExerciseIds=state.workoutExerciseIds||{};const key=String(day);let ids=state.workoutExerciseIds[key];if(!Array.isArray(ids))ids=[];const ex=workouts[day]?.ex||[];while(ids.length<ex.length)ids.push(uid('exercise'));if(ids.length>ex.length)ids=ids.slice(0,ex.length);const seen=new Set();ids=ids.map(id=>{if(!id||seen.has(id))id=uid('exercise');seen.add(id);return id;});state.workoutExerciseIds[key]=ids;return ids;}
function executionFromLegacy(m){const type=({none:'traditional',dropset:'dropset',rest_pause:'rest_pause',pyramid_up:'pyramid_up',pyramid_down:'pyramid_down'})[m?.type]||'traditional';return {type,steps:Array.isArray(m?.prescriptions)?clone(m.prescriptions):[],pauseSeconds:Number(m?.restBetweenStages??15)};}
function migrateDay(day){
 const ids=dayIds(day),key=String(day);
 state.workoutBlocksV2=state.workoutBlocksV2||{};
 if(Array.isArray(state.workoutBlocksV2[key])){
  const nodes=state.workoutBlocksV2[key],used=new Set(),normalized=[];
  nodes.forEach(n=>{n.id=n.id||uid('block');n.structure=STRUCTURES[n.structure]?n.structure:'individual';n.componentIds=Array.isArray(n.componentIds)?n.componentIds.filter(id=>ids.includes(id)&&!used.has(id)):[];n.componentIds.forEach(id=>used.add(id));n.settings=n.settings||{};n.settings.rounds=Math.max(1,Math.min(12,parseInt(n.settings.rounds,10)||3));n.settings.restBetweenExercises=Math.max(0,Math.min(900,parseInt(n.settings.restBetweenExercises,10)||0));n.settings.restAfterRound=Math.max(0,Math.min(900,parseInt(n.settings.restAfterRound,10)||0));n.execution=n.execution||{};n.execution.type=n.execution.type||'traditional';n.execution.steps=Array.isArray(n.execution.steps)?n.execution.steps.map(step=>({reps:Number(step?.reps),weight:Number(step?.weight)})):[];n.execution.pauseSeconds=Number.isFinite(Number(n.execution.pauseSeconds))?Math.max(0,Math.min(120,Number(n.execution.pauseSeconds))):15;
   const members=n.componentIds.map(id=>componentData(day,id)).filter(Boolean),min=n.structure==='superset'?2:n.structure==='triset'?3:n.structure==='circuit'?3:1,max=n.structure==='circuit'?10:min,compound=n.structure!=='individual',invalid=(compound&&(n.componentIds.length<min||n.componentIds.length>max||members.length!==n.componentIds.length||new Set(members.map(x=>norm(x.name))).size!==members.length||!members.every(x=>parseInt(x.sets,10)===parseInt(members[0]?.sets,10))||n.execution.type!=='traditional'))||(!compound&&n.componentIds.length>1);
   if(invalid){n.componentIds.forEach(id=>normalized.push({id:uid('block'),structure:'individual',componentIds:[id],settings:{rounds:3,restBetweenExercises:0,restAfterRound:90},execution:clone(n.execution)}));}
   else if(n.componentIds.length)normalized.push(n);
  });
  ids.forEach(id=>{if(!used.has(id))normalized.push({id:uid('block'),structure:'individual',componentIds:[id],settings:{rounds:3,restBetweenExercises:0,restAfterRound:90},execution:{type:'traditional',steps:[],pauseSeconds:15}});});
  state.workoutBlocksV2[key]=normalized;
  return state.workoutBlocksV2[key];
 }
 const legacy=state.workoutMethods?.[key]||{},groups=new Map(),nodes=[];
 (workouts[day]?.ex||[]).forEach((ex,i)=>{
  const m=legacy[norm(ex[0])]||{},id=ids[i];
  if(['superset','triset'].includes(m.type)&&m.groupId){
   const g=m.type+'|'+m.groupId;
   if(!groups.has(g))groups.set(g,{id:uid('block'),structure:m.type==='superset'?'superset':'triset',componentIds:[],settings:{rounds:Math.max(1,parseInt(ex[1],10)||3),restBetweenExercises:0,restAfterRound:Number(m.restAfterRound??90)},execution:{type:'traditional',steps:[],pauseSeconds:15}});
   groups.get(g).componentIds.push(id);
  }else nodes.push({id:uid('block'),structure:'individual',componentIds:[id],settings:{rounds:Math.max(1,parseInt(ex[1],10)||3),restBetweenExercises:0,restAfterRound:90},execution:executionFromLegacy(m)});
 });
 groups.forEach(n=>{const expected=n.structure==='superset'?2:3;for(let offset=0;offset<n.componentIds.length;offset+=expected){const ids=n.componentIds.slice(offset,offset+expected),members=ids.map(id=>componentData(day,id)).filter(Boolean),valid=ids.length===expected&&members.length===expected&&new Set(members.map(x=>norm(x.name))).size===expected&&members.every(x=>parseInt(x.sets,10)===parseInt(members[0].sets,10));if(valid)nodes.push({...n,id:uid('block'),componentIds:ids,settings:{...n.settings,rounds:parseInt(members[0].sets,10)||3}});else ids.forEach(id=>nodes.push({id:uid('block'),structure:'individual',componentIds:[id],settings:{rounds:3,restBetweenExercises:0,restAfterRound:90},execution:{type:'traditional',steps:[],pauseSeconds:15}}));}});
 const order=new Map(ids.map((id,i)=>[id,i]));nodes.sort((a,b)=>Math.min(...a.componentIds.map(id=>order.get(id)??999))-Math.min(...b.componentIds.map(id=>order.get(id)??999)));
 state.workoutBlocksV2[key]=nodes;
 return nodes;
}
function blocks(day){return migrateDay(day);}
function indexFor(day,id){return dayIds(day).indexOf(id);}
function nodeForExercise(day,index){const id=dayIds(day)[index];return blocks(day).find(n=>n.componentIds.includes(id))||null;}
function componentData(day,id){const i=indexFor(day,id);const ex=workouts[day]?.ex?.[i];return ex?{id,name:ex[0],sets:ex[1],reps:ex[2],rest:ex[3],index:i}:null;}
function syncLegacy(day){state.workoutMethods=state.workoutMethods||{};state.workoutMethods[String(day)]={};}
function persistDay(day,nodes,components){
 const oldIds=dayIds(day),oldEx=workouts[day].ex.slice(),allNodes=nodes||blocks(day),dataById=new Map();
 oldIds.forEach((id,i)=>dataById.set(id,oldEx[i]));
 (components||[]).forEach(c=>{if(c&&c.id&&c.data)dataById.set(c.id,c.data);});
 const nextEx=[],nextIds=[],normalized=[];
 allNodes.forEach(node=>{
  const ids=(node.componentIds||[]).filter(id=>dataById.has(id));
  if(!ids.length)return;
  const structure=ids.length===1?'individual':node.structure;
  if(structure==='individual'&&ids.length>1){ids.forEach(id=>{const ex=dataById.get(id).slice(),execution=node.execution||{type:'traditional',steps:[]};if(execution.type!=='traditional')ex[1]=Math.max(2,(execution.steps||[]).length)+' séries';const idx=nextIds.length;nextIds.push(id);nextEx.push(ex);normalized.push({id:uid('block'),structure:'individual',componentIds:[id],settings:clone(node.settings||{}),execution:clone(execution)});});return;}
  const min=structure==='superset'?2:structure==='triset'?3:structure==='circuit'?3:1;
  if(ids.length<min){ids.forEach(id=>{nextIds.push(id);nextEx.push(dataById.get(id).slice());normalized.push({id:uid('block'),structure:'individual',componentIds:[id],settings:{rounds:3,restBetweenExercises:0,restAfterRound:90},execution:{type:'traditional',steps:[],pauseSeconds:15}});});return;}
  const intensity=structure==='individual'&&node.execution?.type!=='traditional',rounds=intensity?Math.max(2,(node.execution?.steps||[]).length):Math.max(1,Math.min(12,Number(node.settings?.rounds)||parseInt(dataById.get(ids[0])[1],10)||3));
  ids.forEach(id=>{const ex=dataById.get(id).slice();ex[1]=rounds+' '+(rounds===1?'série':'séries');nextIds.push(id);nextEx.push(ex);});
  normalized.push({...clone(node),structure,componentIds:ids,settings:{rounds,restBetweenExercises:Math.max(0,Math.min(900,Number(node.settings?.restBetweenExercises)||0)),restAfterRound:Math.max(0,Math.min(900,Number(node.settings?.restAfterRound??90)||0))}});
 });
 workouts[day].ex=nextEx;
 state.workoutExerciseIds[String(day)]=nextIds;
 state.workoutBlocksV2[String(day)]=normalized;
 state.generatedWorkoutPlan=workouts.map((w,i)=>({...clone(state.generatedWorkoutPlan?.[i]||{}),...clone(w),ex:(w.ex||[]).map(x=>x.slice())}));
 state.customWorkouts={};
 state.generatedWorkoutPlan[day].ex=nextEx.map(x=>x.slice());
 syncLegacy(day);
 return save();
}
function validateNode(node,components){
 const ids=node.componentIds||[],s=node.structure;
 if(s==='superset'&&ids.length!==2)return 'Um bi-set precisa conter exatamente dois exercícios.';
 if(s==='triset'&&ids.length!==3)return 'Um tri-set precisa conter exatamente três exercícios.';
 if(s==='circuit'&&(ids.length<3||ids.length>10))return 'Um circuito precisa conter de três a dez exercícios.';
 if(!ids.length)return 'Adicione pelo menos um exercício.';
 const data=ids.map(id=>components.get(id)||componentData(Number(state.selected),id)).filter(Boolean);
 if(data.length!==ids.length)return 'Um dos exercícios do bloco não foi encontrado.';
 if(s!=='individual'&&ids.length>1&&new Set(data.map(x=>norm(x.name))).size!==ids.length)return 'Não repita o mesmo exercício dentro de um bloco.';
 if(s!=='individual'&&ids.length>1){const counts=data.map(x=>parseInt(String(x.sets),10)||3);if(!counts.every(x=>x===counts[0]))return 'Os exercícios de um bloco precisam ter a mesma quantidade de rodadas.';}
 const ex=node.execution||{type:'traditional',steps:[]},steps=ex.steps||[];
 if(ex.type!=='traditional'&&steps.length<2)return 'Configure pelo menos duas etapas para este método.';
 if(steps.some(p=>!p||!Number.isInteger(Number(p.reps))||Number(p.reps)<1||Number(p.reps)>100||!Number.isFinite(Number(p.weight))||Number(p.weight)<0))return 'Cada etapa precisa ter repetições entre 1 e 100 e carga igual ou maior que zero.';
 if(ex.type==='rest_pause'&&(!Number.isFinite(Number(ex.pauseSeconds))||Number(ex.pauseSeconds)<0||Number(ex.pauseSeconds)>120))return 'A pausa do rest-pause deve ficar entre 0 e 120 segundos.';
 for(let i=1;i<steps.length;i++){const a=steps[i-1],b=steps[i];if(ex.type==='dropset'&&b.weight>=a.weight)return 'No drop-set, cada etapa precisa reduzir a carga.';if(ex.type==='pyramid_up'&&(b.weight<=a.weight||b.reps>a.reps))return 'Na pirâmide crescente, aumente a carga e não aumente as repetições.';if(ex.type==='pyramid_down'&&(b.weight>=a.weight||b.reps<a.reps))return 'Na pirâmide decrescente, reduza a carga e não reduza as repetições.';if(ex.type==='rest_pause'&&Math.abs(b.weight-a.weight)>.001)return 'No rest-pause, mantenha a mesma carga nas mini-séries.';}
 return '';
}
function style(){
 if($('formaCompositionStyles'))return;
 const st=document.createElement('style');st.id='formaCompositionStyles';st.textContent=
 '.fc-block{margin:10px 0;padding:15px;border:1px solid var(--line);border-radius:15px;background:linear-gradient(145deg,rgba(255,255,255,.035),rgba(0,0,0,.08));}.fc-block-head{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.fc-block-title{font-weight:800;font-size:14px}.fc-block-sub{font-size:11px;color:var(--muted);margin-top:4px}.fc-component{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--line);font-size:12px}.fc-component:first-child{margin-top:10px}.fc-component strong{display:block;font-size:13px}.fc-component small{color:var(--muted)}.fc-block-actions{display:flex;gap:6px;flex-wrap:wrap}.fc-block-actions button,.fc-modal button{min-height:36px}.fc-tag{display:inline-flex;padding:4px 8px;border-radius:20px;background:color-mix(in srgb,var(--accent) 18%,transparent);color:var(--text);font-size:10px;font-weight:800}.fc-modal{position:fixed;inset:0;z-index:4000;display:none;place-items:center;padding:14px;background:#030812c9;backdrop-filter:blur(8px)}.fc-modal.open{display:grid}.fc-dialog{width:min(650px,100%);max-height:92dvh;overflow:auto;padding:20px;border:1px solid var(--line);border-radius:20px;background:var(--card,#142238);color:var(--text);box-shadow:0 24px 80px #0009}.fc-dialog h3{margin:0 0 5px}.fc-muted{color:var(--muted);font-size:12px;line-height:1.45}.fc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}.fc-field{display:grid;gap:5px;min-width:0}.fc-field label{font-size:11px;color:var(--muted);font-weight:700}.fc-field input,.fc-field select,.fc-field textarea{width:100%;min-width:0;box-sizing:border-box;min-height:40px;padding:9px;border:1px solid var(--line);border-radius:9px;background:var(--bg,#0e192a);color:var(--text);font:inherit}.fc-components{display:grid;gap:8px;margin:12px 0}.fc-component-edit{display:grid;grid-template-columns:minmax(0,1fr) 65px 90px 75px auto auto auto;gap:6px;align-items:end;padding:10px;border:1px solid var(--line);border-radius:12px}.fc-component-edit strong{font-size:12px;align-self:center}.fc-component-edit label{font-size:10px;color:var(--muted)}.fc-component-edit input{width:100%;min-width:0;box-sizing:border-box;padding:7px;border:1px solid var(--line);border-radius:8px;background:var(--bg,#0e192a);color:var(--text)}.fc-step-rows{display:grid;gap:8px;margin:8px 0}.fc-step-edit{display:grid;grid-template-columns:58px minmax(75px,1fr) minmax(75px,1fr) auto auto auto;gap:6px;align-items:end;padding:9px;border:1px solid var(--line);border-radius:11px}.fc-step-edit strong{font-size:12px;align-self:center}.fc-step-edit label{font-size:10px;color:var(--muted)}.fc-step-edit input{width:100%;min-width:0;box-sizing:border-box;padding:7px;border:1px solid var(--line);border-radius:8px;background:var(--bg,#0e192a);color:var(--text)}.fc-step-edit button{padding:7px 9px!important}.fc-preview{padding:12px;border:1px dashed var(--line);border-radius:12px;margin:12px 0;font-size:12px;line-height:1.55}.fc-modal-actions{display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-top:14px}.fc-modal .fc-primary{background:var(--accent);color:white;border:0;border-radius:9px;padding:9px 14px;font-weight:800}.fc-modal .fc-secondary{background:transparent;color:var(--text);border:1px solid var(--line);border-radius:9px;padding:9px 14px}.fc-modal .fc-danger{background:transparent;color:#ff8d92;border:1px solid #a8444b;border-radius:9px;padding:7px 9px}.fc-session-label{padding:9px 11px;margin:0 0 12px;border-radius:10px;background:rgba(255,255,255,.045);font-size:12px}.fc-session-nav{display:grid;gap:6px}.fc-session-nav button{text-align:left;border:1px solid var(--line);border-radius:10px;padding:9px;background:transparent;color:var(--text)}.fc-session-nav button.active{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,transparent)}@media(max-width:560px){.fc-grid{grid-template-columns:1fr}.fc-component-edit{grid-template-columns:minmax(0,1fr) 1fr 1fr}.fc-component-edit strong{grid-column:1/-1}.fc-component-edit button{grid-column:auto}.fc-step-edit{grid-template-columns:1fr 1fr}.fc-step-edit strong{grid-column:1/-1}.fc-step-edit button{grid-column:auto}}';
 document.head.append(st);
}
function ensureModal(){
 if($('formaCompositionModal'))return;
 const modal=document.createElement('div');modal.id='formaCompositionModal';modal.className='fc-modal';modal.innerHTML='<section class="fc-dialog" role="dialog" aria-modal="true" aria-labelledby="fcTitle"><h3 id="fcTitle">Personalizar exercício</h3><p class="fc-muted" id="fcIntro">Configure a estrutura e a execução do exercício.</p><div class="fc-grid"><div class="fc-field"><label for="fcStructure">Estrutura do plano</label><select id="fcStructure"><option value="individual">Individual</option><option value="superset">Bi-set · 2 exercícios</option><option value="triset">Tri-set · 3 exercícios</option><option value="circuit">Circuito · 3 ou mais</option></select></div><div class="fc-field" id="fcExecutionWrap"><label for="fcExecution">Método de execução</label><select id="fcExecution"><option value="traditional">Séries tradicionais</option><option value="dropset">Drop-set</option><option value="rest_pause">Rest-pause</option><option value="pyramid_up">Pirâmide crescente</option><option value="pyramid_down">Pirâmide decrescente</option></select></div></div><div class="fc-field"><label>Exercícios deste bloco</label><div id="fcComponents" class="fc-components"></div></div><div class="fc-grid" id="fcBlockSettings"><div class="fc-field"><label for="fcRounds">Rodadas / séries</label><input id="fcRounds" type="number" min="1" max="12" value="3"></div><div class="fc-field"><label for="fcRestRound">Descanso após a rodada (segundos)</label><input id="fcRestRound" type="number" min="0" max="900" step="5" value="90"></div><div class="fc-field"><label for="fcRestBetween">Descanso entre exercícios (segundos)</label><input id="fcRestBetween" type="number" min="0" max="900" step="5" value="0"></div></div><div class="fc-grid" id="fcAddComponent"><div class="fc-field"><label for="fcCatalogSearch">Buscar exercício na Biblioteca</label><input id="fcCatalogSearch" placeholder="Digite o nome do exercício"></div><div class="fc-field"><label for="fcCatalogSelect">Exercício</label><select id="fcCatalogSelect"></select><button class="fc-secondary" id="fcAddComponentBtn" type="button">＋ Adicionar ao bloco</button></div></div><div class="fc-field" id="fcStepsWrap"><label>Etapas do método</label><div id="fcStepsRows" class="fc-step-rows"></div><button class="fc-secondary" id="fcAddStep" type="button">＋ Adicionar etapa</button><small class="fc-muted">Informe repetições e carga em kg para cada etapa. Drop-set reduz a carga; rest-pause mantém a carga; pirâmides seguem a progressão indicada.</small></div><div class="fc-field" id="fcPauseWrap"><label for="fcPause">Pausa entre mini-séries (segundos)</label><input id="fcPause" type="number" min="0" max="120" value="15"></div><div class="fc-preview" id="fcPreview"></div><div class="fc-modal-actions"><button class="fc-secondary" id="fcCancel" type="button">Cancelar</button><button class="fc-primary" id="fcSave" type="button">Salvar personalização</button></div></section>';
 document.body.append(modal);
 modal.addEventListener('click',e=>{if(e.target===modal)closeEditor();});
 $('fcCancel').onclick=closeEditor;
 $('fcStructure').onchange=()=>{if($('fcStructure').value!=='individual'&&$('fcExecution').value!=='traditional'){alert('Métodos de intensidade são configurados em exercícios individuais. Altere primeiro para séries tradicionais antes de criar um bloco composto.');$('fcStructure').value='individual';return;}updateEditor();};
 $('fcExecution').onchange=updateEditor;
 $('fcCatalogSearch').oninput=populateCatalog;
 $('fcCatalogSelect').onchange=updateEditor; $('fcAddComponentBtn').onclick=addCatalogComponent;$('fcAddStep').onclick=()=>{if(!editing||editing.steps.length>=12)return;const last=editing.steps[editing.steps.length-1],method=$('fcExecution').value;let reps=10,weight=0;if(last){reps=method==='dropset'||method==='pyramid_down'?Number(last.reps)+2:Math.max(1,Number(last.reps)-2);weight=method==='dropset'?Math.max(0,Math.round(Number(last.weight)*0.8*2)/2):method==='pyramid_up'?Number(last.weight)+2.5:method==='pyramid_down'?Math.max(0,Number(last.weight)-2.5):Number(last.weight);}editing.steps.push({reps,weight});renderStepsEditor();updateEditor();};
 $('fcSave').onclick=saveEditor;
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('open'))closeEditor();});
}
function closeEditor(){const m=$('formaCompositionModal');if(m)m.classList.remove('open');editing=null;}
function populateCatalog(){
 const q=norm($('fcCatalogSearch').value),catalog=typeof window.getExerciseCatalog==='function'?window.getExerciseCatalog():[];
 const opts=catalog.filter(x=>!q||norm(x.name).includes(q)).slice(0,80);
 $('fcCatalogSelect').innerHTML='<option value="">Selecione um exercício…</option>'+opts.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' · '+esc(x.muscle||'')+'</option>').join('');
}
function renderComponentsEditor(){
 const host=$('fcComponents');if(!editing)return;
 host.innerHTML=editing.components.map((c,i)=>'<div class="fc-component-edit"><strong>'+esc((i+1)+'. '+c.name)+'</strong><div class="fc-component-sets"><label>Séries</label><input data-fc-field="sets" data-fc-index="'+i+'" type="number" min="1" max="12" value="'+esc(parseInt(c.sets,10)||3)+'"></div><div><label>Repetições</label><input data-fc-field="reps" data-fc-index="'+i+'" value="'+esc(c.reps)+'"></div><div class="fc-component-rest"><label>Descanso (s)</label><input data-fc-field="rest" data-fc-index="'+i+'" type="number" min="0" max="900" value="'+esc(parseInt(c.rest,10)||90)+'"></div><button class="fc-secondary" type="button" data-fc-component-up="'+i+'" '+(i===0?'disabled':'')+'">↑</button><button class="fc-secondary" type="button" data-fc-component-down="'+i+'" '+(i===editing.components.length-1?'disabled':'')+'">↓</button><button class="fc-danger" type="button" data-fc-remove="'+i+'">Remover</button></div>').join('');
 host.querySelectorAll('[data-fc-remove]').forEach(b=>b.onclick=()=>{editing.components.splice(Number(b.dataset.fcRemove),1);renderComponentsEditor();updateEditor();});
 host.querySelectorAll('[data-fc-component-up],[data-fc-component-down]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.fcComponentUp??b.dataset.fcComponentDown),j=i+(b.hasAttribute('data-fc-component-up')?-1:1);if(j<0||j>=editing.components.length)return;[editing.components[i],editing.components[j]]=[editing.components[j],editing.components[i]];renderComponentsEditor();updateEditor();});
 host.querySelectorAll('[data-fc-field]').forEach(inp=>inp.onchange=()=>{const c=editing.components[Number(inp.dataset.fcIndex)];c[inp.dataset.fcField]=inp.value;updateEditor();});
}
function renderStepsEditor(){
 const host=$('fcStepsRows');if(!host||!editing)return;
 host.innerHTML=editing.steps.map((step,i)=>'<div class="fc-step-edit"><strong>Etapa '+(i+1)+'</strong><label>Repetições<input type="number" min="1" max="100" step="1" data-fc-step-field="reps" data-fc-step-index="'+i+'" value="'+esc(step.reps??10)+'"></label><label>Carga (kg)<input type="number" min="0" max="1000" step="0.5" data-fc-step-field="weight" data-fc-step-index="'+i+'" value="'+esc(step.weight??0)+'"></label><button class="fc-secondary" type="button" data-fc-step-up="'+i+'" '+(i===0?'disabled':'')+'>↑</button><button class="fc-secondary" type="button" data-fc-step-down="'+i+'" '+(i===editing.steps.length-1?'disabled':'')+'>↓</button><button class="fc-danger" type="button" data-fc-step-remove="'+i+'">Remover</button></div>').join('')||'<div class="fc-muted">Adicione pelo menos duas etapas para configurar este método.</div>';
 host.querySelectorAll('[data-fc-step-field]').forEach(input=>input.onchange=()=>{const step=editing.steps[Number(input.dataset.fcStepIndex)];step[input.dataset.fcStepField]=Number(input.value);updateEditor();});
 host.querySelectorAll('[data-fc-step-remove]').forEach(button=>button.onclick=()=>{editing.steps.splice(Number(button.dataset.fcStepRemove),1);renderStepsEditor();updateEditor();});
 host.querySelectorAll('[data-fc-step-up],[data-fc-step-down]').forEach(button=>button.onclick=()=>{const i=Number(button.dataset.fcStepUp??button.dataset.fcStepDown),j=i+(button.hasAttribute('data-fc-step-up')?-1:1);if(j<0||j>=editing.steps.length)return;[editing.steps[i],editing.steps[j]]=[editing.steps[j],editing.steps[i]];renderStepsEditor();updateEditor();});
 $('fcAddStep').disabled=editing.steps.length>=12;
}
function openEditor(day,nodeId,initialIndex){
 if(state.sessionActive&&Number(state.sessionDay)===Number(day)){alert('Finalize ou pause a sessão antes de alterar a estrutura deste treino.');return;}
 ensureModal();const list=blocks(day),node=list.find(n=>n.id===nodeId);
 if(node){editing={day,nodeId,original:clone(node),steps:clone(node.execution?.steps||[]),components:node.componentIds.map(id=>{const c=componentData(day,id);return {...c,data:[c.name,c.sets,c.reps,c.rest]};})};}
 else{const id=dayIds(day)[initialIndex],c=componentData(day,id);editing={day,nodeId:null,original:null,steps:[],components:[{...c,data:[c.name,c.sets,c.reps,c.rest]}]};}
 if(!editing.components.length)return;
 $('fcTitle').textContent=node?'Personalizar bloco de treino':'Personalizar exercício';
 $('fcIntro').textContent='Escolha como este item será organizado e executado. A biblioteca continua contendo apenas exercícios individuais.';
 $('fcStructure').value=node?.structure||'individual';$('fcExecution').value=node?.execution?.type||'traditional';
 $('fcRounds').value=node?.settings?.rounds||parseInt(editing.components[0].sets,10)||3;
 $('fcRestRound').value=node?.settings?.restAfterRound??90;$('fcRestBetween').value=node?.settings?.restBetweenExercises??0;
 $('fcPause').value=node?.execution?.pauseSeconds??15;
 $('fcCatalogSearch').value='';populateCatalog();renderComponentsEditor();renderStepsEditor();updateEditor();$('formaCompositionModal').classList.add('open');
}
function updateEditor(){
 if(!editing)return;
 const structure=$('fcStructure').value,compound=structure!=='individual',execution=$('fcExecution').value;
 $('fcExecutionWrap').hidden=compound;$('fcBlockSettings').hidden=!compound;$('fcAddComponent').hidden=structure==='individual'&&editing.components.length>=1;
 $('fcStepsWrap').hidden=compound||execution==='traditional';$('fcPauseWrap').hidden=compound||execution!=='rest_pause';$('fcAddStep').disabled=editing.steps.length>=12;
 const needed=structure==='superset'?2:structure==='triset'?3:structure==='circuit'?3:1;
 const firstName=editing.components[0]?.name||'Selecione um exercício',help={traditional:'Séries convencionais com descanso entre séries.',dropset:'Reduza a carga a cada etapa e continue sem descanso entre as reduções.',rest_pause:'Faça a série principal e complete mini-séries após pausas curtas.',pyramid_up:'Aumente a carga progressivamente enquanto reduz as repetições.',pyramid_down:'Reduza a carga progressivamente enquanto aumenta as repetições.'};$('fcPreview').textContent=compound?STRUCTURES[structure]+': '+editing.components.map((c,i)=>(i+1)+'. '+c.name).join(' → ')+'. '+$('fcRounds').value+' rodadas'+(Number($('fcRestBetween').value)>0?'; '+$('fcRestBetween').value+' s entre componentes':'')+'; '+$('fcRestRound').value+' s após cada rodada.':TYPES[execution]+': '+firstName+'. '+help[execution]+(execution==='traditional'?'':' '+editing.steps.map(step=>step.reps+' reps @ '+step.weight+' kg').join(' → '));
 $('fcCatalogSelect').disabled=editing.components.length>=10||(!compound&&editing.components.length>=1);$('fcComponents').querySelectorAll('.fc-component-rest,.fc-component-sets').forEach(el=>el.hidden=compound);
}
function saveEditor(){
 if(!editing)return;
 if(!editing.components.length){alert('Adicione pelo menos um exercício.');return;}
 const day=editing.day,structure=$('fcStructure').value,execution=$('fcExecution').value;
 const needed=structure==='superset'?2:structure==='triset'?3:structure==='circuit'?3:1;
 if(editing.components.length!==1&&structure==='individual'){/* Um item individual nunca mantém componentes escondidos. */}
 if(structure!=='individual'&&(editing.components.length<needed|| (structure!=='circuit'&&editing.components.length!==needed))){alert(structure==='circuit'?'Adicione pelo menos três exercícios ao circuito.':'Esta estrutura precisa de '+needed+' exercícios.');return;}
 for(const c of editing.components){const set=parseInt(c.sets,10),reps=String(c.reps||'').trim(),rest=parseInt(c.rest,10);if(!String(c.name||'').trim()||!reps||(structure==='individual'&&(!Number.isInteger(set)||set<1||set>12||!Number.isFinite(rest)||rest<0||rest>900))){alert('Confira o nome, as séries, repetições e descanso do exercício.');return;}}
 const rounds=Number($('fcRounds').value);if(structure!=='individual'&&(!Number.isInteger(rounds)||rounds<1||rounds>12)){alert('As rodadas devem estar entre 1 e 12.');return;}
 let steps=[];if(structure==='individual'&&execution!=='traditional'){steps=editing.steps.map(step=>({reps:Number(step.reps),weight:Number(step.weight)}));if(steps.length<2){alert('Adicione pelo menos duas etapas.');return;}}
 const newNode={id:editing.nodeId||uid('block'),structure,componentIds:editing.components.map(c=>c.id),settings:{rounds:structure==='individual'?parseInt(editing.components[0].sets,10)||3:rounds,restBetweenExercises:Number($('fcRestBetween').value)||0,restAfterRound:Number($('fcRestRound').value)||0},execution:{type:structure==='individual'?execution:'traditional',steps,pauseSeconds:Number.isFinite(Number($('fcPause').value))?Number($('fcPause').value):15}};
 const validation=validateNode(newNode,new Map(editing.components.map(c=>[c.id,{name:c.name,sets:structure==='individual'?c.sets:String(rounds)}])));if(validation){alert(validation);return;}
 const data=new Map();editing.components.forEach(c=>data.set(c.id,{data:c.data||[c.name,c.sets,c.reps,c.rest]}));
 const current=blocks(day).filter(n=>n.id!==editing.nodeId);
 const insertAt=editing.nodeId?blocks(day).findIndex(n=>n.id===editing.nodeId):current.length;
 current.splice(Math.max(0,insertAt),0,newNode);
 const componentDataForCommit=editing.components.map(c=>({id:c.id,data:[c.name,String(parseInt(c.sets,10)||3)+' '+((parseInt(c.sets,10)||3)===1?'série':'séries'),String(c.reps),String(parseInt(c.rest,10)||0)+' s']}));
 const allNodes=current;
 if(!persistDay(day,allNodes,componentDataForCommit)){alert('Não foi possível salvar. A ficha anterior foi preservada.');return;}
 closeEditor();window.renderWorkout();
}
function addCatalogComponent(){
 if(!editing)return;
 const id=$('fcCatalogSelect').value;if(!id)return;
 const catalog=typeof window.getExerciseCatalog==='function'?window.getExerciseCatalog():[],item=catalog.find(x=>String(x.id)===id);if(!item)return;
 if(editing.components.some(c=>norm(c.name)===norm(item.name))){alert('Este exercício já está neste bloco.');return;}
 const d=state.workoutDefaults?.[editing.day]||{sets:'3 séries',reps:'8–12 reps',rest:'90 s'};
 editing.components.push({id:uid('exercise'),name:item.name,sets:d.sets,reps:d.reps,rest:d.rest,index:null,data:[item.name,d.sets,d.reps,d.rest]});
 $('fcCatalogSelect').value='';renderComponentsEditor();updateEditor();
}
function renderPlan(){
 if(rendering)return;rendering=true;
 try{
  const day=Number(state.selected),host=$('exerciseList');if(!host)return;
  const list=blocks(day),ids=dayIds(day);
  const cards=list.map((n,i)=>{
   const comps=n.componentIds.map(id=>componentData(day,id)).filter(Boolean),name=comps.map(c=>c.name).join(' + '),compound=n.structure!=='individual';
   const label=compound?STRUCTURES[n.structure]:TYPES[n.execution?.type]||TYPES.traditional;
   const details=comps.map((c,j)=>{const setLabel=!compound&&n.execution?.type!=='traditional'?(n.execution?.steps?.length||0)+' etapas':c.sets;return '<div class="fc-component"><div><strong>'+esc((j+1)+'. '+c.name)+'</strong><small>'+esc(compound?c.reps:setLabel+' · '+c.reps)+(compound?'':' · descanso '+esc(c.rest))+'</small></div></div>';}).join('');
   const sub=compound?(n.settings.rounds+' rodadas · '+n.settings.restAfterRound+' s após a rodada'+(Number(n.settings.restBetweenExercises)>0?' · '+n.settings.restBetweenExercises+' s entre exercícios':'')):TYPES[n.execution?.type]+' · '+(n.execution?.type==='traditional'?(parseInt(comps[0]?.sets,10)||3)+' séries':(n.execution?.steps?.length||0)+' etapas'+(n.execution?.type==='rest_pause'?' · mini-pausas de '+n.execution.pauseSeconds+' s':''));
   return '<article class="fc-block" data-fc-block="'+esc(n.id)+'"><div class="fc-block-head"><div><div class="fc-block-title">'+(i+1)+'. '+esc(compound?label+' — '+name:name)+'</div><div class="fc-block-sub">'+esc(sub)+'</div><span class="fc-tag">'+esc(label)+'</span></div><div class="fc-block-actions"><button class="btn secondary" type="button" data-fc-edit="'+esc(n.id)+'">✎ Personalizar</button><button class="btn ghost" type="button" data-fc-up="'+esc(n.id)+'" '+(i===0?'disabled':'')+'>↑</button><button class="btn ghost" type="button" data-fc-down="'+esc(n.id)+'" '+(i===list.length-1?'disabled':'')+'>↓</button><button class="btn ghost" type="button" data-fc-delete="'+esc(n.id)+'">Excluir</button></div></div>'+details+'</article>';
  }).join('');
  host.innerHTML=cards||'<div class="card">Nenhum exercício neste dia. Adicione exercícios pela Biblioteca ou pelo botão abaixo.</div>';
 }finally{rendering=false;}
}
function rerender(){syncLegacy(Number(state.selected));window.renderWorkout();renderPlan();}
function removeNode(day,nodeId){
 if(!confirm('Excluir este item do plano? Os registros históricos de sessões anteriores serão preservados.'))return;
 const next=blocks(day).filter(n=>n.id!==nodeId);if(!persistDay(day,next,[])){alert('Não foi possível salvar a exclusão.');return;}window.renderWorkout();
}
function moveNode(day,nodeId,delta){
 const list=blocks(day).slice(),i=list.findIndex(n=>n.id===nodeId),j=i+delta;if(i<0||j<0||j>=list.length)return;
 [list[i],list[j]]=[list[j],list[i]];if(!persistDay(day,list,[])){alert('Não foi possível salvar a nova ordem.');return;}window.renderWorkout();
}
function setupPlan(){
 const base=window.renderWorkout;
 if(typeof base!=='function'||base.__compositionWrapped)return;
 const wrapped=function(){
  base.apply(this,arguments);
  if(window.__formaImportInProgress)return;
  const day=Number(state.selected);
  syncLegacy(day);
  document.querySelectorAll('.forma-method-editor').forEach(x=>x.remove());
  renderPlan();
  const add=$('saveNewExercise');
  if(add)add.onclick=function(){
   if(typeof guardWorkoutPlanEdit==='function'&&!guardWorkoutPlanEdit())return;
   const name=$('newExerciseName').value.trim();
   if(!name){alert('Digite o nome do exercício.');return;}
   const defaults=state.workoutDefaults?.[day]||{sets:'3 séries',reps:'8–12 reps',rest:'90 s'};
   const exercise=[name,$('newExerciseSets').value||defaults.sets,$('newExerciseReps').value||defaults.reps,$('newExerciseRest').value||defaults.rest];
   const id=uid('exercise'),nodes=blocks(day).map(n=>clone(n)),components=[];
   nodes.forEach(node=>node.componentIds.forEach(componentId=>{
    const current=componentData(day,componentId);
    if(current)components.push({id:componentId,data:[current.name,current.sets,current.reps,current.rest]});
   }));
   components.push({id:id,data:exercise});
   nodes.push({id:uid('block'),structure:'individual',componentIds:[id],settings:{rounds:parseInt(exercise[1],10)||3,restBetweenExercises:0,restAfterRound:90},execution:{type:'traditional',steps:[],pauseSeconds:15}});
   if(!persistDay(day,nodes,components))return;
   $('newExerciseName').value='';
   $('addExercisePanel').classList.remove('open');
   window.renderWorkout();
   const created=state.workoutBlocksV2[String(day)].find(n=>n.componentIds.includes(id));
   if(created)openEditor(day,created.id);
  };
 };
 wrapped.__compositionWrapped=true;
 window.renderWorkout=wrapped;
}

document.addEventListener('click',e=>{
 const edit=e.target.closest('[data-fc-edit]');if(edit){openEditor(Number(state.selected),edit.dataset.fcEdit);return;}
 const del=e.target.closest('[data-fc-delete]');if(del){removeNode(Number(state.selected),del.dataset.fcDelete);return;}
 const up=e.target.closest('[data-fc-up]');if(up){moveNode(Number(state.selected),up.dataset.fcUp,-1);return;}
 const down=e.target.closest('[data-fc-down]');if(down){moveNode(Number(state.selected),down.dataset.fcDown,1);return;}
 if(e.target.closest('#confirmLibraryDraft')){const d=Number($('libraryDraftDay')?.value??state.selected),before=workouts[d]?.ex?.length||0;setTimeout(()=>{if((workouts[d]?.ex?.length||0)<=before)return;state.selected=d;window.renderWorkout();const node=nodeForExercise(d,before);if(node)openEditor(d,node.id);},120);}
},true);
function sessionNav(){
 const host=$('sessionExerciseNav');if(!host||!state.sessionActive)return;
 const day=Number(state.sessionDay),list=blocks(day),activeId=dayIds(day)[Number(state.sessionExercise)],activeNode=list.find(n=>n.componentIds.includes(activeId));
 host.classList.add('fc-session-nav');
 host.innerHTML=list.map((n,i)=>{const comps=n.componentIds.map(id=>componentData(day,id)).filter(Boolean),active=n.id===activeNode?.id;return '<button type="button" class="'+(active?'active':'')+'" data-fc-session-nav="'+esc(n.id)+'"><strong>'+(i+1)+'. '+esc(n.structure==='individual'?comps[0]?.name:STRUCTURES[n.structure]+' · '+comps.length+' exercícios')+'</strong><br><small>'+esc((n.structure==='individual'?TYPES[n.execution?.type]||'Séries tradicionais':STRUCTURES[n.structure])+' · '+comps.map(c=>c.name).join(' → '))+'</small></button>';}).join('');
 const goTo=(idx)=>{if(idx===undefined||idx<0)return;if(typeof flushVisibleSessionDraft==='function'&&!flushVisibleSessionDraft())return;state.sessionExercise=idx;const log=state.logs?.[getSessionExerciseId(idx)]||{},sets=log.sets||[],total=window.sessionSetCount(workouts[day].ex[idx]);const next=Array.from({length:total},(_,i)=>i).find(i=>!sets[i]?.completed);state.sessionSet=next===undefined?0:next;save();window.renderWorkoutSession();};
 host.querySelectorAll('[data-fc-session-nav]').forEach(b=>b.onclick=()=>{const node=list.find(n=>n.id===b.dataset.fcSessionNav);if(!node)return;goTo(node.componentIds.map(id=>indexFor(day,id)).find(i=>i>=0));});
 const blockIndex=activeNode?list.indexOf(activeNode):-1,componentIndex=activeNode?activeNode.componentIds.indexOf(activeId):-1,prev=$('sessionPrevExercise'),next=$('sessionNextExercise');
 if(prev){prev.disabled=blockIndex===0&&componentIndex<=0;prev.onclick=()=>{if(blockIndex<0)return;let target;if(componentIndex>0)target=indexFor(day,activeNode.componentIds[componentIndex-1]);else{const prior=list[(blockIndex-1+list.length)%list.length];target=indexFor(day,prior.componentIds[prior.componentIds.length-1]);}goTo(target);};}
 if(next){const hasNextComponent=activeNode&&componentIndex<activeNode.componentIds.length-1;next.textContent=hasNextComponent?'Próximo componente →':blockIndex===list.length-1?'Voltar ao primeiro bloco ↺':'Próximo bloco →';next.onclick=()=>{if(blockIndex<0)return;let target;if(hasNextComponent)target=indexFor(day,activeNode.componentIds[componentIndex+1]);else{const following=list[(blockIndex+1)%list.length];target=indexFor(day,following.componentIds[0]);}goTo(target);};}
 if(activeNode){const comps=activeNode.componentIds.map(id=>componentData(day,id)).filter(Boolean),pos=activeNode.componentIds.indexOf(activeId);const card=$('sessionExercisePanel');if(card){let label=card.querySelector('.fc-session-label');if(!label){label=document.createElement('div');label.className='fc-session-label';card.prepend(label);}const stage=activeNode.structure==='individual'&&activeNode.execution?.type!=='traditional'?'etapa':activeNode.structure==='individual'?'série':'rodada';label.textContent=(activeNode.structure==='individual'?TYPES[activeNode.execution?.type]||'Séries tradicionais':STRUCTURES[activeNode.structure]+' · componente '+(pos+1)+' de '+comps.length)+' · '+(state.sessionSet+1)+'ª '+stage;const count=window.sessionSetCount(workouts[day].ex[Number(state.sessionExercise)]);card.querySelectorAll('[data-session-set]').forEach(row=>{const setIndex=Number(row.dataset.sessionSet),badge=row.querySelector('.current-set-badge'),status=row.querySelector('.current-set-top .sub'),saved=state.logs?.[getSessionExerciseId(index)]?.sets?.[setIndex],word=stage==='rodada'?'RODADA':stage==='etapa'?'ETAPA':'SÉRIE';if(badge)badge.textContent=word+' '+(setIndex+1)+' DE '+count;if(status)status.textContent=saved?.completed?(stage==='rodada'?'Rodada concluída':stage==='etapa'?'Etapa concluída':'Série concluída'):(stage==='rodada'?'Rodada em andamento':stage==='etapa'?'Etapa em andamento':'Série em andamento');const weight=row.querySelector('[data-session-field="weight"]'),reps=row.querySelector('[data-session-field="reps"]');if(weight)weight.setAttribute('aria-label','Carga da '+stage);if(reps)reps.setAttribute('aria-label','Repetições da '+stage);});}}
}
function installExecution(){
 if(typeof window.openWorkoutSession==='function'&&!window.openWorkoutSession.__compositionWrapped){const base=window.openWorkoutSession;const wrapped=function(){const day=Number(state.selected);for(const node of blocks(day)){const map=new Map(node.componentIds.map(id=>[id,componentData(day,id)]));const issue=validateNode(node,map);if(issue){alert(issue);return false;}}return base.apply(this,arguments);};wrapped.__compositionWrapped=true;window.openWorkoutSession=wrapped;}
 if(typeof window.sessionSetCount==='function'&&!window.sessionSetCount.__compositionWrapped){const base=window.sessionSetCount;const wrapped=function(ex){const day=state.sessionActive?Number(state.sessionDay):Number(state.selected),index=state.sessionActive?Number(state.sessionExercise):(workouts[day]?.ex||[]).indexOf(ex),node=index>=0?nodeForExercise(day,index):null;if(node){if(node.structure!=='individual')return Math.max(1,Number(node.settings?.rounds)||3);if(node.execution?.type!=='traditional')return Math.max(2,(node.execution?.steps||[]).length);}return base.apply(this,arguments);};wrapped.__compositionWrapped=true;window.sessionSetCount=wrapped;}
 if(typeof window.sessionSetCount==='function'&&!window.sessionSetCount.__compositionWrapped){const base=window.sessionSetCount;const wrapped=function(ex){const day=state.sessionActive?Number(state.sessionDay):Number(state.selected),index=state.sessionActive?Number(state.sessionExercise):(workouts[day]?.ex||[]).indexOf(ex),node=index>=0?nodeForExercise(day,index):null;if(node){if(node.structure!=='individual')return Math.max(1,Number(node.settings?.rounds)||3);if(node.execution?.type!=='traditional')return Math.max(2,(node.execution?.steps||[]).length);}return base.apply(this,arguments);};wrapped.__compositionWrapped=true;window.sessionSetCount=wrapped;}
 if(typeof window.renderWorkoutSession==='function'&&!window.renderWorkoutSession.__compositionWrapped){const base=window.renderWorkoutSession;const wrapped=function(){base.apply(this,arguments);sessionNav();const day=Number(state.sessionDay),index=Number(state.sessionExercise),node=nodeForExercise(day,index),id=dayIds(day)[index],c=componentData(day,id),step=node?.execution?.steps?.[Number(state.sessionSet)],log=state.logs?.[getSessionExerciseId(index)],saved=log?.sets?.[Number(state.sessionSet)];if(node?.structure==='individual'&&node.execution?.type!=='traditional'&&step&&!saved){const reps=$('[data-session-field="reps"]'),weight=$('[data-session-field="weight"]');if(reps)reps.value=String(step.reps);if(weight)weight.value=String(step.weight);}if(c&&node?.structure==='individual'&&node.execution?.type!=='traditional'){const meta=document.querySelector('.session-exercise-meta');if(meta)meta.textContent=TYPES[node.execution.type]+' · Etapa '+(Number(state.sessionSet)+1)+' de '+node.execution.steps.length+' · '+meta.textContent;}let total=0,done=0;(workouts[day]?.ex||[]).forEach((ex,i)=>{const n=nodeForExercise(day,i),planned=n?(n.structure!=='individual'?Math.max(1,Number(n.settings?.rounds)||3):(n.execution?.type!=='traditional'?Math.max(2,(n.execution?.steps||[]).length):Math.max(1,parseInt(ex[1],10)||3))):Math.max(1,parseInt(ex[1],10)||3),sets=state.logs?.[getSessionExerciseId(i)]?.sets||[];total+=planned;done+=sets.filter(x=>x?.completed).length;});const pct=Math.round(done/Math.max(1,total)*100),fill=$('sessionProgressFill'),bar=$('sessionProgressBar');if(fill)fill.style.width=pct+'%';if(bar)bar.setAttribute('aria-valuenow',String(pct));};wrapped.__compositionWrapped=true;window.renderWorkoutSession=wrapped;}
 if(typeof window.startRest==='function'&&!window.startRest.__compositionWrapped){const base=window.startRest;const wrapped=function(seconds,callback,label){const automatic=Number.isFinite(Number(window.__formaCurrentCompletedSet));if(state.sessionActive&&automatic){const day=Number(state.sessionDay),index=Number(state.sessionExercise),node=nodeForExercise(day,index),set=Number(window.__formaCurrentCompletedSet);if(node){if(node.structure!=='individual'){const id=dayIds(day)[index],pos=node.componentIds.indexOf(id);if(pos<node.componentIds.length-1){const between=Number(node.settings?.restBetweenExercises)||0;if(between>0)return base.call(this,between,callback,label);return;}seconds=Number(node.settings?.restAfterRound??seconds);}else if(node.execution?.type==='dropset'&&set<node.execution.steps.length-1){return;}else if(node.execution?.type==='rest_pause'&&set<node.execution.steps.length-1){seconds=Number(node.execution.pauseSeconds??15);}}}if(Number(seconds)<=0)return;return base.call(this,seconds,callback,label);};wrapped.__compositionWrapped=true;window.startRest=wrapped;}
 if(typeof window.saveSessionSet==='function'&&!window.saveSessionSet.__compositionWrapped){const base=window.saveSessionSet;const wrapped=function(exIndex,setIndex,complete){const day=Number(state.sessionDay),node=nodeForExercise(day,exIndex),id=dayIds(day)[exIndex],pos=node?.componentIds.indexOf(id)??-1;window.__formaCurrentCompletedSet=setIndex;let result;try{result=base.apply(this,arguments);}finally{window.__formaCurrentCompletedSet=null;}if(!result||!complete||!node||node.structure==='individual')return result;const rounds=Number(node.settings?.rounds)||3;if(pos>=0&&pos<node.componentIds.length-1){state.sessionExercise=indexFor(day,node.componentIds[pos+1]);state.sessionSet=setIndex;}else if(pos===node.componentIds.length-1&&setIndex<rounds-1){state.sessionExercise=indexFor(day,node.componentIds[0]);state.sessionSet=setIndex+1;}window.renderWorkoutSession();save();return result;};wrapped.__compositionWrapped=true;window.saveSessionSet=wrapped;}
 if(typeof window.finishWorkoutSession==='function'&&!window.finishWorkoutSession.__compositionWrapped){const base=window.finishWorkoutSession;const wrapped=function(){const id=state.sessionId,day=Number(state.sessionDay),snap=blocks(day).map(node=>({...clone(node),components:node.componentIds.map(componentId=>componentData(day,componentId)).filter(Boolean).map(component=>({name:component.name,sets:component.sets,reps:component.reps,rest:component.rest}))}));base.apply(this,arguments);const item=(state.sessionHistory||[]).find(x=>x.id===id);if(item&&item.finishedAt){item.blockSnapshot=snap;item.methodSnapshot=(workouts[day]?.ex||[]).map((ex,index)=>{const node=nodeForExercise(day,index);if(!node)return {type:'none'};const type=node.structure!=='individual'?node.structure:node.execution?.type||'traditional';return {type:type==='traditional'?'none':type,groupId:'',prescriptions:clone(node.execution?.steps||[]),restBetweenStages:node.execution?.type==='rest_pause'?node.execution.pauseSeconds:null,restAfterRound:node.settings?.restAfterRound??null};});save();}};wrapped.__compositionWrapped=true;window.finishWorkoutSession=wrapped;}
}
function exportAndImport(){
 if(typeof window.workoutPlanFileObject==='function'&&!window.workoutPlanFileObject.__compositionWrapped){const base=window.workoutPlanFileObject;const wrapped=function(){const out=base.apply(this,arguments);out.version=1;out.structureVersion=2;out.days=(out.days||[]).map((d,i)=>{const dayBlocks=blocks(i).map(n=>({...clone(n),exercises:n.componentIds.map(id=>componentData(i,id)).filter(Boolean).map(c=>({name:c.name,sets:c.sets,reps:c.reps,rest:c.rest}))}));return {...d,blocks:dayBlocks,exercises:(d.exercises||[]).map((ex,idx)=>{const node=idx<(workouts[i]?.ex?.length||0)?nodeForExercise(i,idx):null,meta=typeof window.inferExercise==='function'?window.inferExercise(ex.name):null,focus=state.exerciseFocusOverrides?.[norm(ex.name)]||(typeof getExerciseFocus==='function'?getExerciseFocus(ex.name,meta):'Não especificado')||'Não especificado';if(!node||node.structure!=='individual')return {...ex,focus,method:'Séries tradicionais',groupId:'',setPrescription:[]};return {...ex,focus,method:TYPES[node.execution?.type]||'Séries tradicionais',groupId:'',setPrescription:clone(node.execution?.steps||[]),restBetweenStages:node.execution?.pauseSeconds??15};})};});return out;};wrapped.__compositionWrapped=true;window.workoutPlanFileObject=wrapped;}
 if(typeof window.exportWorkoutPlanPdf==='function'&&!window.exportWorkoutPlanPdf.__compositionWrapped){const wrapped=function(){const plan=window.workoutPlanFileObject(),fmt=x=>esc(String(x??'—'));const days=plan.days.map((day,i)=>{const rows=(day.blocks||[]).map((block,j)=>{const comps=block.exercises||[],compound=block.structure!=='individual',title=compound?STRUCTURES[block.structure]+' — '+comps.map(x=>x.name).join(' + '):comps[0]?.name||'Exercício';const details=compound?comps.map((x,k)=>(k+1)+'. '+fmt(x.name)+(compound?' · '+fmt(x.reps):' · '+fmt(x.sets)+' · '+fmt(x.reps)+' · '+fmt(x.rest))).join('<br>'):((TYPES[block.execution?.type]||'Séries tradicionais')+(block.execution?.steps?.length?' · Etapas: '+block.execution.steps.map(x=>x.reps+'@'+x.weight+' kg').join(' → '):'')+(block.execution?.type==='rest_pause'?' · Mini-pausas: '+(block.execution.pauseSeconds??15)+' s':''));const sets=compound?(block.settings?.rounds||3)+' rodadas':block.execution?.type==='traditional'?(comps[0]?.sets||'3 séries'):(block.execution?.steps?.length||0)+' etapas';const rest=compound?(block.settings?.restAfterRound??90)+' s após rodada'+(Number(block.settings?.restBetweenExercises)>0?' · '+block.settings.restBetweenExercises+' s entre exercícios':''):comps[0]?.rest||'90 s';return '<tr><td>'+(j+1)+'</td><td><strong>'+fmt(title)+'</strong><div class="muted">'+details+'</div></td><td>'+fmt(sets)+'</td><td>'+fmt(compound?'Por componente':block.execution?.type!=='traditional'?'Ver etapas':comps[0]?.reps)+'</td><td>'+fmt(rest)+'</td></tr>';}).join('');return '<section class="section"><h2>'+(i+1)+'. '+fmt(day.day)+' — '+fmt(day.title)+'</h2>'+(day.subtitle?'<p class="muted">'+fmt(day.subtitle)+'</p>':'')+'<table class="table"><thead><tr><th>#</th><th>Exercício / bloco</th><th>Séries / rodadas</th><th>Repetições</th><th>Descanso</th></tr></thead><tbody>'+(rows||'<tr><td colspan="5">Nenhum exercício cadastrado.</td></tr>')+'</tbody></table></section>';}).join('');const json=esc(JSON.stringify(plan));const content='<div class="stats"><div class="stat"><span>Dias planejados</span><strong>'+plan.days.length+'</strong></div><div class="stat"><span>Blocos de treino</span><strong>'+plan.days.reduce((n,d)=>n+(d.blocks||[]).length,0)+'</strong></div><div class="stat"><span>Exercícios</span><strong>'+plan.days.reduce((n,d)=>n+(d.exercises||[]).length,0)+'</strong></div><div class="stat"><span>Objetivo</span><strong>'+fmt(plan.objective||'Não informado')+'</strong></div></div>'+days+'<div style="font-size:2px;line-height:2px;color:#fff;white-space:pre-wrap;overflow-wrap:anywhere">FORMA_WORKOUT_PLAN_V2 '+json+'</div>';return window.openFormaPrintDocument(plan.name,'Ficha de musculação · '+(plan.objective||'Plano atual'),content,$('workoutImportStatus'));};wrapped.__compositionWrapped=true;window.exportWorkoutPlanPdf=wrapped;}
 if(typeof window.normalizeWorkoutImport==='function'&&!window.normalizeWorkoutImport.__compositionWrapped){
  const base=window.normalizeWorkoutImport;
  const wrapped=function(raw){
   let input=raw;
   if(raw&&typeof raw==='object'&&!Array.isArray(raw)){
    input=clone(raw);
    const source=input.plan&&typeof input.plan==='object'&&!Array.isArray(input.plan)?input.plan:input;
    const rawDays=source.days||source.workouts;
    if(Array.isArray(rawDays))rawDays.forEach(day=>{
     if((!Array.isArray(day.exercises||day.ex)||(day.exercises||day.ex).length===0)&&Array.isArray(day.blocks)){
      day.exercises=day.blocks.flatMap(block=>(block.exercises||[]).map(ex=>{
       const item=typeof ex==='string'?{name:ex}:{...ex};
       const method=block.structure==='individual'?(TYPES[block.execution?.type]||'Séries tradicionais'):'Séries tradicionais';
       return {...item,sets:item.sets??block.settings?.rounds??3,reps:item.reps??'8–12',rest:item.rest??90,method:item.method??method,setPrescription:item.setPrescription??block.execution?.steps??[],restBetweenStages:item.restBetweenStages??block.execution?.pauseSeconds??15};
      }));
     }
    });
   }
   const out=base.call(this,input),days=input?.plan?.days||input?.days||input?.workouts;
   if(Array.isArray(days)){
    out.workoutBlocksV2={};
    days.forEach((d,di)=>{
     if(!Array.isArray(d.blocks))return;
     const ids=(out.days[di]?.ex||[]).map((_,i)=>'import-'+di+'-'+i),components=[],usedIndices=new Set();
     d.blocks.forEach(b=>{
      const node={id:uid('block'),structure:STRUCTURES[b.structure]?b.structure:'individual',componentIds:[],settings:{rounds:3,restBetweenExercises:0,restAfterRound:90,...(b.settings&&typeof b.settings==='object'?b.settings:{})},execution:{type:'traditional',steps:[],pauseSeconds:15,...(b.execution&&typeof b.execution==='object'?b.execution:{})}};
      (b.exercises||[]).forEach(ex=>{
       const name=String(typeof ex==='string'?ex:ex.name||ex.exercise||'').trim();
       const idx=out.days[di]?.ex?.findIndex((row,index)=>!usedIndices.has(index)&&norm(row[0])===norm(name))??-1;
       if(idx>=0){usedIndices.add(idx);if(node.structure!=='individual'&&node.settings?.rounds)out.days[di].ex[idx][1]=String(node.settings.rounds)+' séries';node.componentIds.push(ids[idx]);}
      });
      if(node.componentIds.length)components.push(node);
     });
     const used=new Set(components.flatMap(n=>n.componentIds));
     ids.forEach(id=>{if(!used.has(id))components.push({id:uid('block'),structure:'individual',componentIds:[id],settings:{rounds:3,restBetweenExercises:0,restAfterRound:90},execution:{type:'traditional',steps:[],pauseSeconds:15}});});
     out.workoutBlocksV2[String(di)]=components;
     out.workoutExerciseIds=out.workoutExerciseIds||{};
     out.workoutExerciseIds[String(di)]=ids;
    });
   }
   return out;
  };
  wrapped.__compositionWrapped=true;
  window.normalizeWorkoutImport=wrapped;
 }
 if(typeof window.importWorkoutPlan==='function'&&!window.importWorkoutPlan.__compositionWrapped){const base=window.importWorkoutPlan;const wrapped=function(){const parsed=typeof pendingWorkoutImport!=='undefined'?pendingWorkoutImport:null;window.__formaImportInProgress=true;let result;try{result=base.apply(this,arguments);}finally{window.__formaImportInProgress=false;}if(parsed){if(!parsed.workoutBlocksV2&&state.workoutMethods&&Object.keys(state.workoutMethods).length)state.workoutMethodsLegacyV1=clone(state.workoutMethods);state.workoutBlocksV2=parsed.workoutBlocksV2||{};state.workoutExerciseIds=parsed.workoutExerciseIds||{};workouts.forEach((w,i)=>{migrateDay(i);syncLegacy(i);});save();window.renderWorkout();}return result;};wrapped.__compositionWrapped=true;window.importWorkoutPlan=wrapped;}
}
function boot(){
 style();ensureModal();
 if(!state.workoutMethodsLegacyV1&&state.workoutMethods&&Object.keys(state.workoutMethods).length)state.workoutMethodsLegacyV1=clone(state.workoutMethods);
 workouts.forEach((w,i)=>{migrateDay(i);syncLegacy(i);});
 setupPlan();installExecution();exportAndImport();
 const render=window.renderWorkout;if(typeof render==='function')render();if(state.sessionActive&&typeof window.renderWorkoutSession==='function')window.renderWorkoutSession();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
window.FORMAWorkoutComposition={blocks:day=>clone(blocks(day)),validateNode,persistDay,openEditor,installExportImport:exportAndImport,version:2};
})();