/* FORMA · fichas legíveis e execução unificada de bi/tri-sets */
(()=>{'use strict';
if(window.__FORMA_GROUPED_EXECUTION_V1__)return;window.__FORMA_GROUPED_EXECUTION_V1__=true;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const GROUP=new Set(['superset','triset','giant_set']);
const TYPES=window.FORMAWorkoutMethods?.types||{none:'Séries tradicionais',superset:'Bi-set',triset:'Tri-set',giant_set:'Super-set',dropset:'Drop-set',pyramid_up:'Pirâmide crescente',pyramid_down:'Pirâmide decrescente',rest_pause:'Rest-pause'};
const method=(day,ex)=>window.FORMAWorkoutMethods?.getMethod?.(day,ex?.[0])||{type:'none'};
const fmtRest=v=>{const n=Math.max(0,Number(v)||0);return n>=60&&n%60===0?(n/60)+' min':n+' s';};
function members(day,m){return window.FORMAWorkoutMethods?.getGroupMembers?.(day,m)||[];}
function planDetails(day,ex,index){
 const m=method(day,ex),base='<div class="forma-plan-prescription"><span>'+esc(ex[1])+'</span><span>'+esc(ex[2])+'</span><span>Descanso '+esc(ex[3])+'</span></div>';
 if(GROUP.has(m.type)){
  const list=members(day,m),title=m.type==='superset'?'Bi-set':m.type==='triset'?'Tri-set':'Super-set';
  return '<div class="forma-plan-method"><div class="forma-plan-method-title"><span class="forma-plan-method-icon">↔</span><strong>'+title+' · Grupo '+esc(m.groupId||'')+'</strong></div><div class="forma-plan-group-list">'+list.map((x,i)=>'<div class="forma-plan-group-item"><span class="forma-plan-group-letter">'+String.fromCharCode(65+i)+'</span><span><strong>'+esc(x.ex[0])+'</strong><small>'+esc(x.ex[1])+' · '+esc(x.ex[2])+'</small></span></div>').join('')+'</div><small class="forma-plan-method-note">Descanso após a rodada: '+fmtRest(m.restAfterRound??90)+'</small></div>';
 }
 if(m.type&&m.type!=='none'){
  const rows=(m.prescriptions||[]).map((p,i)=>'<span>Série '+(i+1)+': '+esc(p.reps)+' reps · '+esc(p.weight)+' kg</span>').join('');
  return '<div class="forma-plan-method"><div class="forma-plan-method-title"><span class="forma-plan-method-icon">↗</span><strong>'+esc(TYPES[m.type]||m.type)+'</strong></div>'+(rows?'<div class="forma-plan-prescription-steps">'+rows+'</div>':'')+(m.type==='rest_pause'?'<small class="forma-plan-method-note">Pausa entre mini-séries: '+fmtRest(m.restBetweenStages??15)+'</small>':'')+'</div>';
 }
 return base;
}
function decoratePlan(){
 const day=Number(state.selected),list=document.getElementById('exerciseList');if(!list)return;
 const cards=[...list.querySelectorAll('[data-exercise-card]')],shells=new Map();
 cards.forEach(card=>{const i=Number(card.dataset.exerciseCard),shell=card.closest('[data-swipe-shell]')||card;shells.set(i,shell);});
 const grouped=new Map(),units=[];
 cards.forEach(card=>{const i=Number(card.dataset.exerciseCard),ex=workouts[day]?.ex?.[i];if(!ex)return;const m=method(day,ex);if(GROUP.has(m.type)&&m.groupId){const key=m.type+':'+m.groupId;if(!grouped.has(key))grouped.set(key,{method:m,members:members(day,m)});}});
 const consumed=new Set();
 const buildExerciseDetails=(card,ex,m,isGroup)=>{
  card.classList.add('forma-plan-card-content');
  card.querySelector('.forma-plan-method')?.remove();
  card.querySelector('.forma-exercise-summary')?.remove();
  const tags=card.querySelector('.muscle-tags'),meta=card.querySelector('.ex-meta'),saved=card.querySelector('.saved-sets');
  if(tags)tags.hidden=true;if(meta)meta.hidden=true;
  const name=card.querySelector('.ex-name');if(name)name.textContent=ex[0];
  const actions=card.querySelector('.exercise-card-actions');if(actions){actions.classList.add('forma-plan-card-actions');const edit=actions.querySelector('[data-edit-ex]');if(edit){edit.textContent='✎ Editar';edit.classList.add('forma-plan-edit');}}
  const details=document.createElement('div');details.className='forma-plan-exercise-details';
  const timed=String(ex[2]||'').match(/s|seg|min/i)&&window.FORMAExerciseExecution?.getExerciseKeys?.(day)?.[Number(card.dataset.exerciseCard)]&&state.exerciseExecution?.[window.FORMAExerciseExecution.getExerciseKeys(day)[Number(card.dataset.exerciseCard)]]?.type==='time';
  details.innerHTML='<span class="forma-plan-detail">'+esc(ex[1]||'')+'</span><span class="forma-plan-detail">'+esc(timed?ex[2]+' por série':ex[2]||'')+'</span>'+(!isGroup?'<span class="forma-plan-detail forma-plan-rest">Descanso '+esc(ex[3]||'')+'</span>':'');
  const top=card.querySelector('.ex-top');if(top)top.insertAdjacentElement('afterend',details);
  if(saved)saved.classList.add('forma-plan-progress');
  if(m.type&&!['none','superset','triset','giant_set'].includes(m.type)){
   const info=document.createElement('div');info.className='forma-plan-method-inline';
   const rows=(m.prescriptions||[]).map((p,i)=>'S'+(i+1)+': '+p.reps+' reps · '+p.weight+' kg').join('  /  ');
   info.innerHTML='<strong>'+esc(TYPES[m.type]||m.type)+'</strong>'+(rows?'<span>'+esc(rows)+'</span>':'')+(m.type==='rest_pause'?'<span>Pausa '+fmtRest(m.restBetweenStages??15)+'</span>':'');
   details.insertAdjacentElement('afterend',info);
  }
 };
 const wrapShell=(shell,parent)=>{if(shell&&shell.parentElement!==parent)parent.appendChild(shell);};
 for(const [key,group] of grouped){
  const valid=group.members.filter(x=>shells.has(x.index));if(!valid.length)continue;
  const unit=document.createElement('section');unit.className='forma-plan-unit forma-plan-unit-group';
  const title=group.method.type==='superset'?'Bi-set':group.method.type==='triset'?'Tri-set':'Super-set';
  unit.innerHTML='<header class="forma-plan-unit-header"><span class="forma-plan-unit-method">'+title+'</span><span class="forma-plan-unit-meta">'+valid.length+' exercícios</span></header><div class="forma-plan-unit-members"></div><footer class="forma-plan-unit-footer">Descanso após a rodada <strong>'+fmtRest(group.method.restAfterRound??90)+'</strong></footer>';
  const membersHost=unit.querySelector('.forma-plan-unit-members');
  valid.forEach((member,pos)=>{
   const shell=shells.get(member.index),card=shell.querySelector('[data-exercise-card]'),ex=workouts[day].ex[member.index];
   if(!card)return;consumed.add(member.index);shell.classList.add('forma-plan-member-shell');card.classList.add('forma-plan-group-member-card');
   const num=card.querySelector('.ex-name');if(num)num.textContent=String.fromCharCode(65+pos)+' · '+ex[0];
   buildExerciseDetails(card,ex,group.method,true);const memberName=card.querySelector('.ex-name');if(memberName)memberName.textContent=String.fromCharCode(65+pos)+' · '+ex[0];wrapShell(shell,membersHost);
  });
  const first=valid[0].index;units.push({first,node:unit});
 }
 cards.forEach(card=>{
  const i=Number(card.dataset.exerciseCard);if(consumed.has(i))return;
  const ex=workouts[day]?.ex?.[i];if(!ex)return;const m=method(day,ex),shell=shells.get(i);if(!shell)return;
  const unit=document.createElement('section');unit.className='forma-plan-unit forma-plan-unit-single';
  buildExerciseDetails(card,ex,m,false);wrapShell(shell,unit);
  if(shell.parentElement!==unit)unit.appendChild(shell);
  units.push({first:i,node:unit});
 });
 units.sort((a,b)=>a.first-b.first).forEach(unit=>list.appendChild(unit.node));
}
const originalRenderWorkout=renderWorkout;
renderWorkout=function(){originalRenderWorkout();decoratePlan();};
function sessionEntries(day){
 const w=workouts[day],out=[],seen=new Set();
 (w?.ex||[]).forEach((ex,index)=>{
  const m=method(day,ex);
  if(GROUP.has(m.type)&&m.groupId){
   const key=m.type+':'+m.groupId;if(seen.has(key))return;seen.add(key);
   const list=members(day,m);if(list.length)out.push({type:'group',key,members:list,first:list[0].index,method:m});
  }else out.push({type:'single',key:'single:'+index,first:index,members:[{ex,index}],method:m});
 });
 return out;
}
function logState(index){
 const log=state.logs?.[getSessionExerciseId(index)]||{},sets=Array.isArray(log.sets)?log.sets:[];
 return {log,sets,done:!!log.done,completed:sets.filter(x=>x?.completed).length};
}
function selectExercise(index){
 const day=Number(state.sessionDay),w=workouts[day];if(!w)return;
 if(typeof flushVisibleSessionDraft==='function'&&!flushVisibleSessionDraft())return;
 const before=state.sessionExercise;state.sessionExercise=index;
 const sets=state.logs?.[getSessionExerciseId(index)]?.sets||[],total=sessionSetCount(w.ex[index]);
 const pending=Array.from({length:total},(_,i)=>i).find(i=>!sets[i]?.completed);state.sessionSet=pending===undefined?0:pending;
 if(!save()){state.sessionExercise=before;return;}
 renderWorkoutSession();window.scrollTo({top:0,behavior:'smooth'});
}
function decorateSession(){
 if(!state.sessionActive)return;
 const day=Number(state.sessionDay),w=workouts[day],index=Number(state.sessionExercise)||0;
 if(!w?.ex?.length)return;
 const entries=sessionEntries(day),entry=entries.find(x=>x.members.some(m=>m.index===index));
 const nav=document.getElementById('sessionExerciseNav');if(!nav)return;
 nav.innerHTML=entries.map((item,pos)=>{
  const group=item.type==='group',stats=item.members.map(x=>logState(x.index)),finished=group?Math.min(...stats.map(x=>x.completed)):stats[0].completed,planned=sessionSetCount(item.members[0].ex),done=group?stats.every(x=>x.done):stats[0].done,active=item.members.some(x=>x.index===index);
  const label=group?(item.method.type==='superset'?'Bi-set':item.method.type==='triset'?'Tri-set':'Super-set')+' '+item.method.groupId:item.members[0].ex[0];
  const detail=group?item.members.map(x=>x.ex[0]).join(' + '):finished+'/'+planned+' séries';
  return '<button type="button" class="session-nav-item forma-session-nav-unit '+(active?'active ':'')+(done?'done':'')+'" data-forma-unit="'+pos+'"><span class="session-nav-num">'+(done?'✓':pos+1)+'</span><span><span class="session-nav-name">'+esc(label)+'</span><span class="session-nav-focus">'+esc(detail)+'</span><span class="session-nav-count">'+(group?finished+'/'+planned+' rodadas':finished+'/'+planned+' séries')+'</span></span></button>';
 }).join('');
 nav.querySelectorAll('[data-forma-unit]').forEach(btn=>btn.onclick=()=>{const item=entries[Number(btn.dataset.formaUnit)];if(!item)return;const next=item.members.find(x=>!logState(x.index).done)||item.members[0];selectExercise(next.index);});
 const pos=entry?entries.indexOf(entry):-1,prev=document.getElementById('sessionPrevExercise'),nextButton=document.getElementById('sessionNextExercise');
 const moveUnit=delta=>{const target=entries[pos+delta];if(!target)return;selectExercise(target.first);};
 if(prev){prev.disabled=pos<=0;prev.onclick=()=>moveUnit(-1);}
 if(nextButton){nextButton.textContent=pos>=entries.length-1?'Voltar ao primeiro ↺':'Próxima unidade →';nextButton.onclick=()=>{if(pos>=entries.length-1)selectExercise(entries[0].first);else moveUnit(1);};}
 if(!entry||entry.type!=='group')return;
 const panel=document.getElementById('sessionExercisePanel');if(!panel)return;
 const round=Math.max(0,Number(state.sessionSet)||0)+1,total=sessionSetCount(entry.members[0].ex);
 const groupHeader=document.createElement('section');groupHeader.className='forma-session-group-header';
 groupHeader.innerHTML='<div class="forma-session-group-top"><span class="forma-session-group-kicker">'+(entry.method.type==='superset'?'BI-SET':entry.method.type==='triset'?'TRI-SET':'SUPER-SET')+' · GRUPO '+esc(entry.method.groupId)+'</span><span class="forma-session-group-round">Rodada '+round+' de '+total+'</span></div><div class="forma-session-group-members">'+entry.members.map((x,i)=>{
  const st=logState(x.index),active=x.index===index,letter=String.fromCharCode(65+i);
  return '<div class="forma-session-group-member '+(active?'is-active ':'')+(st.completed>=round?'is-complete':'')+'"><span class="forma-session-member-letter">'+letter+'</span><span class="forma-session-member-copy"><strong>'+esc(x.ex[0])+'</strong><small>'+esc(x.ex[1])+' · '+esc(x.ex[2])+'</small></span><span class="forma-session-member-status">'+(st.completed>=round?'✓':active?'Agora':'A seguir')+'</span></div>';
 }).join('')+'</div><p class="forma-session-group-rest">Descanso após completar a rodada: '+fmtRest(entry.method.restAfterRound??90)+'. Os registros e o histórico permanecem separados por exercício.</p>';
 panel.insertBefore(groupHeader,panel.firstChild);
 panel.classList.add('forma-session-group-panel');
}
const originalRenderWorkoutSession=renderWorkoutSession;
renderWorkoutSession=function(){originalRenderWorkoutSession();decorateSession();};
window.FORMAGroupedExecution={entries:sessionEntries,version:1};
})();
