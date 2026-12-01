/* FORMA — prescrição por repetições ou tempo. Mantém compatibilidade com planos antigos. */
(function () {
'use strict';
if (window.__FORMA_TIMED_EXECUTION_V1__) return;
window.__FORMA_TIMED_EXECUTION_V1__ = true;
const clamp = (n,min,max,fallback) => Number.isFinite(Number(n)) ? Math.max(min,Math.min(max,Math.round(Number(n)))) : fallback;
const format = seconds => {
  const n=Math.max(0,Math.ceil(Number(seconds)||0));
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
};
const executionFor = (id) => {
  const raw=state.exerciseExecution && state.exerciseExecution[id];
  return raw && raw.type==='time'
    ? {type:'time',durationSeconds:clamp(raw.durationSeconds,1,3600,30)}
    : {type:'reps',durationSeconds:null};
};
const idsFor = day => {
  const index=Number(day),structured=window.FORMAWorkoutStructure?.getExerciseIds(index);
  if(Array.isArray(structured)&&structured.length)return structured;
  const seen=new Map();
  return (workouts[index]?.ex||[]).map(ex=>{
    const name=String(ex?.[0]||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const occurrence=(seen.get(name)||0)+1;seen.set(name,occurrence);
    return 'legacy:'+index+':'+name+':'+occurrence;
  });
};
const activeExerciseId = () => idsFor(state.sessionDay)[Number(state.sessionExercise)] || '';
let timer = {id:'',startedAt:0,remaining:0,duration:0,interval:null,running:false,elapsed:0};
function stopTimer(){if(timer.interval)clearInterval(timer.interval);timer.interval=null;timer.running=false;}
function resetTimer(seconds){stopTimer();timer={id:activeExerciseId(),startedAt:0,remaining:seconds,duration:seconds,interval:null,running:false,elapsed:0};}
function tick(){
  if(!timer.running)return;
  const elapsed=Math.floor((Date.now()-timer.startedAt)/1000);
  timer.remaining=Math.max(0,timer.duration-elapsed);
  const display=document.getElementById('formaTimedClock');
  if(display)display.textContent=format(timer.remaining);
  if(timer.remaining<=0){timer.elapsed=timer.duration;stopTimer();const status=document.getElementById('formaTimedStatus');if(status)status.textContent='Tempo concluído. Você já pode registrar a série.';const start=document.getElementById('formaTimedStart');if(start)start.textContent='↻ Reiniciar';}
}
function addPlanControls(){
  const day=Number(state.selected),ids=idsFor(day);
  document.querySelectorAll('[data-exercise-card]').forEach(card=>{
    const index=Number(card.getAttribute('data-exercise-card')),id=ids[index];
    if(!id)return;
    const actions=card.querySelector('.exercise-card-actions');
    if(!actions||actions.querySelector('[data-forma-execution-config]'))return;
    const current=executionFor(id),name=card.querySelector('.ex-name');
    if(current.type==='time'&&name&&!name.querySelector('.forma-execution-chip')){const badge=document.createElement('span');badge.className='forma-execution-chip';badge.textContent='⏱ '+format(current.durationSeconds);name.after(badge);}
    const button=document.createElement('button');button.type='button';button.className='edit-btn';button.dataset.formaExecutionConfig='1';button.textContent='Execução';
    button.addEventListener('click',()=>openPlanEditor(day,index,id,card));
    actions.append(button);
  });
}
function openPlanEditor(day,index,id,card){
  card.querySelector('.forma-execution-config')?.remove();
  const current=executionFor(id),panel=document.createElement('section');panel.className='forma-execution-config';
  const title=document.createElement('strong');title.textContent='Tipo de execução';
  const select=document.createElement('select');
  [['reps','Por repetições'],['time','Por tempo · cronômetro']].forEach(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;select.append(o);});
  select.value=current.type;
  const durationWrap=document.createElement('label');durationWrap.className='forma-execution-duration';durationWrap.textContent='Duração de cada série (segundos)';
  const duration=document.createElement('input');duration.type='number';duration.min='1';duration.max='3600';duration.step='1';duration.inputMode='numeric';duration.value=String(current.durationSeconds||30);durationWrap.append(duration);
  const note=document.createElement('p');note.textContent='Exercícios por tempo usam um cronômetro regressivo durante a sessão. Exercícios antigos continuam sendo tratados como repetições.';
  const saveButton=document.createElement('button');saveButton.type='button';saveButton.className='btn';saveButton.textContent='Salvar execução';
  const cancel=document.createElement('button');cancel.type='button';cancel.className='btn ghost';cancel.textContent='Cancelar';
  const actions=document.createElement('div');actions.className='forma-execution-actions';actions.append(saveButton,cancel);
  function update(){durationWrap.hidden=select.value!=='time';}
  select.addEventListener('change',update);update();
  saveButton.addEventListener('click',()=>{
    const structure=window.FORMAWorkoutStructure?.getDay(day)||[];
    const item=structure.find(x=>(x.components||[]).includes(id));
    if(item?.kind==='compound'&&select.value==='time'){alert('Configure exercícios por tempo individualmente, fora de bi-sets, tri-sets ou circuitos.');return;}
    if(select.value==='time'){
      const seconds=Number(duration.value);
      if(!Number.isInteger(seconds)||seconds<1||seconds>3600){alert('Informe uma duração entre 1 e 3.600 segundos.');return;}
      state.exerciseExecution=state.exerciseExecution||{};
      state.exerciseExecution[id]={type:'time',durationSeconds:seconds};
    }else if(state.exerciseExecution)delete state.exerciseExecution[id];
    if(!save())return;
    panel.remove();const chip=card.querySelector('.forma-execution-chip');if(chip)chip.remove();
    if(select.value==='time'){const name=card.querySelector('.ex-name');if(name){const badge=document.createElement('span');badge.className='forma-execution-chip';badge.textContent='⏱ '+format(Number(duration.value));name.after(badge);}}
  });
  cancel.addEventListener('click',()=>panel.remove());
  panel.append(title,select,durationWrap,note,actions);card.append(panel);
}
const baseRenderWorkout=renderWorkout;
renderWorkout=function(){baseRenderWorkout();addPlanControls();};
const baseRenderSession=renderWorkoutSession;
renderWorkoutSession=function(){
  stopTimer();
  baseRenderSession();
  if(!state.sessionActive)return;
  const id=activeExerciseId(),config=executionFor(id);
  if(config.type!=='time')return;
  const row=document.querySelector('[data-session-set]');
  if(!row)return;
  const fields=row.querySelector('.current-set-fields'),weight=fields?.querySelector('[data-session-field="weight"]'),reps=fields?.querySelector('[data-session-field="reps"]');
  if(weight){const field=weight.closest('.field');if(field)field.hidden=true;weight.value='0';}
  if(reps){const field=reps.closest('.field');if(field){const label=field.querySelector('label');if(label)label.textContent='Tempo realizado (segundos)';}reps.value=String(config.durationSeconds);reps.min='1';reps.max='3600';reps.step='1';reps.setAttribute('aria-label','Tempo realizado em segundos');}
  const setIndex=Number(state.sessionSet)||0,log=state.logs?.[getSessionExerciseId(Number(state.sessionExercise))],saved=log?.sets?.[setIndex],initial=saved?.durationSeconds||config.durationSeconds;
  const panel=document.createElement('section');panel.className='forma-timed-session';panel.innerHTML='<div class="forma-timed-kicker">SÉRIE CRONOMETRADA</div><div class="forma-timed-clock" id="formaTimedClock">'+format(initial)+'</div><p id="formaTimedStatus">Inicie o cronômetro quando começar a série.</p><button type="button" class="btn secondary" id="formaTimedStart">▶ Iniciar cronômetro</button>';
  const badge=row.querySelector('.current-set-badge');if(badge)badge.textContent='TEMPO · SÉRIE '+(setIndex+1);
  row.insertBefore(panel,fields||row.firstChild);
  resetTimer(initial);
  const start=panel.querySelector('#formaTimedStart');
  start.addEventListener('click',()=>{
    if(timer.running){timer.elapsed=Math.floor((Date.now()-timer.startedAt)/1000);timer.remaining=Math.max(0,timer.duration-timer.elapsed);stopTimer();start.textContent='▶ Continuar';return;}
    if(timer.remaining<=0){resetTimer(config.durationSeconds);}
    timer.startedAt=Date.now()-(timer.duration-timer.remaining)*1000;timer.running=true;start.textContent='Ⅱ Pausar';
    timer.interval=setInterval(tick,200);tick();
  });
  if(saved?.durationSeconds){timer.elapsed=saved.actualDurationSeconds??saved.durationSeconds;timer.remaining=Math.max(0,config.durationSeconds-timer.elapsed);}
};
const baseSaveSet=saveSessionSet;
saveSessionSet=function(exIndex,setIndex,complete=false){
  const id=idsFor(state.sessionDay)[Number(exIndex)]||'',config=executionFor(id);
  if(config.type!=='time')return baseSaveSet(exIndex,setIndex,complete);
  const row=document.querySelector('[data-session-set="'+setIndex+'"]');
  const reps=row?.querySelector('[data-session-field="reps"]'),weight=row?.querySelector('[data-session-field="weight"]');
  if(!row||!reps||!weight)return false;
  let actual=timer.id===id?timer.elapsed:0;
  if(complete){
    if(timer.running){actual=Math.floor((Date.now()-timer.startedAt)/1000);stopTimer();}
    if(actual<=0){alert('Inicie o cronômetro antes de concluir a série.');return false;}
  }else if(actual<=0)actual=config.durationSeconds;
  actual=clamp(actual,1,3600,config.durationSeconds);
  reps.value=String(actual);weight.value='0';
  const ok=baseSaveSet(exIndex,setIndex,complete);
  if(!ok)return false;
  const log=state.logs?.[getSessionExerciseId(Number(exIndex))],set=log?.sets?.[setIndex];
  if(set){set.executionType='time';set.durationSeconds=config.durationSeconds;set.actualDurationSeconds=actual;set.weight=null;set.reps=actual;log.executionType='time';save();}
  timer.elapsed=actual;timer.remaining=Math.max(0,config.durationSeconds-actual);
  return true;
};
const baseFinish=finishWorkoutSession;
finishWorkoutSession=function(){
  const id=state.sessionId,day=Number(state.sessionDay),snapshot=(window.FORMAWorkoutStructure?.getExerciseIds(day)||[]).map((exerciseId,index)=>({exerciseId,exerciseName:workouts[day]?.ex?.[index]?.[0]||'',...executionFor(exerciseId)}));
  stopTimer();const result=baseFinish();
  const session=(state.sessionHistory||[]).find(x=>x&&x.id===id&&x.finishedAt);
  if(session){session.executionSnapshot=snapshot;save();}
  return result;
};
window.FORMAExerciseExecution={format,executionFor,resetTimer,stopTimer,getExerciseKeys:idsFor};
})();