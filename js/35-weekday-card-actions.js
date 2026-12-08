/* FORMA — ações rápidas e transporte das fichas entre os dias fixos da semana. */
(function(){
'use strict';
if(window.__FORMA_WEEKDAY_CARD_ACTIONS_V1__)return;
window.__FORMA_WEEKDAY_CARD_ACTIONS_V1__=true;
const DAYS=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
const SHORT=['SEG','TER','QUA','QUI','SEX','SÁB','DOM'];
const clone=value=>JSON.parse(JSON.stringify(value??null));
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hasWorkout=snapshot=>!!(snapshot?.workout?.ex&&snapshot.workout.ex.length);
const hasDayPayload=snapshot=>hasWorkout(snapshot)||!!snapshot?.builderDraft?.exercises?.length||!!snapshot?.custom?.length||!!snapshot?.timed?.some(Boolean)||!!(snapshot?.methods&&Object.keys(snapshot.methods).length)||!!snapshot?.defaults;
const emptySnapshot=day=>({workout:{day:DAYS[day],short:SHORT[day],title:'Dia sem ficha',sub:'',ex:[]},rest:false,methods:{},defaults:null,custom:[],timed:[],builderDraft:null});
function transferSnapshots(source,target,targetHasWorkout,sourceDay=0){
 const moved=clone(source);
 if(targetHasWorkout)return {source:clone(target),target:moved,swapped:true};
 return {source:emptySnapshot(sourceDay),target:moved,swapped:false};
}
window.FORMAWeekdayActionsCore={hasWorkout,hasDayPayload,emptySnapshot,transferSnapshots};
let overlay=null,menuDay=null,gesture=null,suppressClick=false,toastTimer=null;
function ensureState(){
 state.workoutDayTypes=state.workoutDayTypes&&typeof state.workoutDayTypes==='object'?state.workoutDayTypes:{};
 state.workoutMethods=state.workoutMethods&&typeof state.workoutMethods==='object'?state.workoutMethods:{};
 state.workoutDefaults=state.workoutDefaults&&typeof state.workoutDefaults==='object'?state.workoutDefaults:{};
 state.customWorkouts=state.customWorkouts&&typeof state.customWorkouts==='object'?state.customWorkouts:{};
 state.exerciseExecution=state.exerciseExecution&&typeof state.exerciseExecution==='object'?state.exerciseExecution:{};
 state.workoutBuilderDrafts=state.workoutBuilderDrafts&&typeof state.workoutBuilderDrafts==='object'?state.workoutBuilderDrafts:{};
}
function isRest(day){return state.workoutDayTypes?.[String(day)]==='rest';}
function daySnapshot(day){
 ensureState();
 const custom=Object.entries(state.customWorkouts).filter(([key])=>Number(key.split('-')[0])===day).map(([key,value])=>({index:Number(key.split('-')[1]),value:clone(value)}));
 const keys=window.FORMAExerciseExecution?.getExerciseKeys?.(day)||[];
 const timed=keys.map(key=>key&&state.exerciseExecution[key]?clone(state.exerciseExecution[key]):null);
 return {workout:clone(workouts[day]||emptySnapshot(day).workout),rest:isRest(day),methods:clone(state.workoutMethods[String(day)]||{}),defaults:clone(state.workoutDefaults[String(day)]||null),custom,timed,builderDraft:clone(state.workoutBuilderDrafts[String(day)]||null)};
}
function clearTimedForDay(day){
 const keys=window.FORMAExerciseExecution?.getExerciseKeys?.(day)||[];
 keys.forEach(key=>{if(key)delete state.exerciseExecution[key];});
}
function applyDaySnapshot(day,snapshot,restOverride){
 ensureState();const snap=clone(snapshot||emptySnapshot(day));
 Object.keys(state.customWorkouts).forEach(key=>{if(Number(key.split('-')[0])===day)delete state.customWorkouts[key];});
 clearTimedForDay(day);
 workouts[day]={...(snap.workout||emptySnapshot(day).workout),day:DAYS[day],short:SHORT[day],ex:Array.isArray(snap.workout?.ex)?snap.workout.ex.map(x=>Array.isArray(x)?x.slice():clone(x)):[]};
 if(snap.methods&&Object.keys(snap.methods).length)state.workoutMethods[String(day)]=clone(snap.methods);else delete state.workoutMethods[String(day)];
 if(snap.defaults&&typeof snap.defaults==='object')state.workoutDefaults[String(day)]=clone(snap.defaults);else delete state.workoutDefaults[String(day)];
 (snap.custom||[]).forEach(item=>{if(Number.isInteger(Number(item.index))&&item.index>=0)state.customWorkouts[day+'-'+Number(item.index)]=clone(item.value);});
 if(snap.builderDraft&&typeof snap.builderDraft==='object')state.workoutBuilderDrafts[String(day)]=clone(snap.builderDraft);else delete state.workoutBuilderDrafts[String(day)];
 state.workoutDayTypes[String(day)]=restOverride===undefined?(snap.rest?'rest':'training'):(restOverride?'rest':'training');
 const keys=window.FORMAExerciseExecution?.getExerciseKeys?.(day)||[];
 (snap.timed||[]).forEach((item,index)=>{if(item&&item.type==='time'&&keys[index])state.exerciseExecution[keys[index]]=clone(item);});
}
function updateLegacySnapshot(){state.generatedWorkoutPlan=workouts.map(w=>({...w,ex:(w.ex||[]).map(x=>Array.isArray(x)?x.slice():clone(x))}));}
function refresh(){
 if(typeof renderWeekButtons==='function')renderWeekButtons();
 if(typeof renderWorkout==='function')renderWorkout();
 if(typeof updateDashboard==='function')updateDashboard();
 if(typeof renderProgress==='function')renderProgress();
}
function rollback(beforeState,beforeWorkouts){
 state=beforeState;workouts.splice(0,workouts.length,...beforeWorkouts);
 if(typeof renderWeekButtons==='function')renderWeekButtons();
 if(typeof renderWorkout==='function')renderWorkout();
 if(typeof updateDashboard==='function')updateDashboard();
}
function commitMutation(beforeState,beforeWorkouts,selectedDay){
 state.selected=Math.max(0,Math.min(6,Number(selectedDay)||0));updateLegacySnapshot();
 if(!save()){rollback(beforeState,beforeWorkouts);toast('Não foi possível salvar a alteração. A semana anterior foi restaurada.');return false;}
 refresh();return true;
}
function toast(message){
 let node=document.getElementById('formaWeekActionToast');
 if(!node){node=document.createElement('div');node.id='formaWeekActionToast';node.className='forma-week-action-toast';node.setAttribute('role','status');document.body.append(node);}
 node.textContent=message;node.classList.add('visible');if(toastTimer)clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>node.classList.remove('visible'),2600);
}
function closeMenu(){if(!overlay)return;overlay.classList.remove('open');overlay.setAttribute('aria-hidden','true');menuDay=null;}
function renderMenu(day,mode){
 const w=workouts[day]||emptySnapshot(day).workout,has=!!(w.ex&&w.ex.length),rest=isRest(day),clipboard=!!state.workoutDayClipboard;
 const title=mode==='move'?'Mover ficha para…':DAYS[day];
 const body=mode==='move'
 ? '<div class="forma-week-action-destinations">'+DAYS.map((name,index)=>index===day?'':('<button type="button" class="forma-week-action-destination" data-week-target="'+index+'"><span>'+name+'</span><small>'+(isRest(index)?'Descanso':workouts[index]?.ex?.length?'Ficha existente':'Sem ficha')+'</small></button>')).filter(Boolean).join('')+'</div>'
 : '<div class="forma-week-action-list">'+
 '<button type="button" data-week-action="build"><span class="forma-week-action-icon">＋</span><span>Montar ficha de treino</span></button>'+
 '<button type="button" data-week-action="copy" '+(!has?'disabled':'')+'><span class="forma-week-action-icon">▢</span><span>Copiar ficha de treino</span></button>'+
 '<button type="button" data-week-action="paste" '+(!clipboard?'disabled':'')+'><span class="forma-week-action-icon">▣</span><span>Colar ficha de treino</span></button>'+
 '<button type="button" data-week-action="move" '+(!has?'disabled':'')+'><span class="forma-week-action-icon">↗</span><span>Mover ficha de treino</span></button>'+

 '<button type="button" data-week-action="rest"><span class="forma-week-action-icon">☾</span><span>'+(rest?'Remover marcação de descanso':'Marcar como dia de descanso')+'</span></button>'+
 '<button type="button" data-week-action="delete" '+(!has?'disabled':'')+' class="is-danger"><span class="forma-week-action-icon">⌫</span><span>Excluir ficha de treino</span></button>'+
 '<button type="button" data-week-action="cancel"><span class="forma-week-action-icon">×</span><span>Fechar</span></button></div>';
 overlay.innerHTML='<section class="forma-week-action-dialog" role="dialog" aria-modal="true" aria-labelledby="formaWeekActionTitle"><header><div><span class="eyebrow">FORMA · PLANEJAMENTO SEMANAL</span><h3 id="formaWeekActionTitle">'+esc(title)+'</h3></div><button type="button" class="forma-week-action-close" data-week-action="cancel" aria-label="Fechar">×</button></header><p class="forma-week-action-subtitle">'+(mode==='move'?'Escolha o dia de destino. Os nomes dos dias não mudam.':has?esc(w.title||'Ficha de treino'):(rest?'Dia reservado para recuperação':'Este dia ainda não possui ficha'))+'</p>'+body+'</section>';
}
function openMenu(day,mode='actions'){
 menuDay=Number(day);if(!overlay){overlay=document.createElement('div');overlay.id='formaWeekActionOverlay';overlay.className='forma-week-action-overlay';overlay.setAttribute('aria-hidden','true');document.body.append(overlay);overlay.addEventListener('click',onMenuClick);overlay.addEventListener('pointerdown',e=>{if(e.target===overlay)e.preventDefault();});}
 renderMenu(menuDay,mode);overlay.classList.add('open');overlay.setAttribute('aria-hidden','false');
}
function snapshotHasContent(day){return !!(workouts[day]?.ex?.length);}
function moveDay(source,target){
 source=Number(source);target=Number(target);
 if(source===target||source<0||source>6||target<0||target>6)return false;
 if(state.sessionActive){toast('Pause ou finalize a sessão antes de reorganizar a semana.');return false;}
 const from=daySnapshot(source),to=daySnapshot(target);if(!hasWorkout(from)){toast('Este dia não possui uma ficha para mover.');return false;}
 const beforeState=clone(state),beforeWorkouts=workouts.map(w=>clone(w)),result=transferSnapshots(from,to,hasDayPayload(to),source);
 if(result.swapped){applyDaySnapshot(source,result.source,false);applyDaySnapshot(target,result.target,false);}
 else{applyDaySnapshot(source,emptySnapshot(source),false);applyDaySnapshot(target,result.target,false);}
 return commitMutation(beforeState,beforeWorkouts,target);
}
function copyDay(day){
 const snap=daySnapshot(day);if(!hasWorkout(snap)){toast('Não há ficha para copiar neste dia.');return;}
 snap.rest=false;const previous=clone(state.workoutDayClipboard||null);state.workoutDayClipboard=clone(snap);
 if(!save()){if(previous)state.workoutDayClipboard=previous;else delete state.workoutDayClipboard;toast('Não foi possível copiar a ficha.');return;}
 toast('Ficha copiada. Escolha outro dia e use “Colar ficha de treino”.');closeMenu();
}
function pasteDay(day){
 const clipboard=state.workoutDayClipboard;if(!clipboard||!hasWorkout(clipboard)){toast('Copie uma ficha antes de colar.');return;}
 if(hasDayPayload(daySnapshot(day))||isRest(day)){const current=isRest(day)?'Este dia está marcado como descanso.':snapshotHasContent(day)?'Este dia já possui uma ficha.':'Este dia possui um rascunho ou configurações salvas.';if(!confirm(current+' Deseja substituir o conteúdo pela ficha copiada?'))return;}
 const beforeState=clone(state),beforeWorkouts=workouts.map(w=>clone(w));applyDaySnapshot(day,clipboard,false);
 if(commitMutation(beforeState,beforeWorkouts,day)){closeMenu();toast('Cópia independente aplicada a '+DAYS[day]+'.');}
}
function deleteDay(day){
 if(!snapshotHasContent(day)){toast('Não há ficha para excluir.');return;}
 if(!confirm('Excluir a ficha de '+DAYS[day]+' e os rascunhos associados? O histórico de sessões já realizadas será preservado.'))return;
 const beforeState=clone(state),beforeWorkouts=workouts.map(w=>clone(w));applyDaySnapshot(day,emptySnapshot(day),false);
 if(commitMutation(beforeState,beforeWorkouts,day)){closeMenu();toast('Ficha excluída. O histórico foi preservado.');}
}
function toggleRest(day){
 const rest=isRest(day),hasSavedData=hasDayPayload(daySnapshot(day));if(!rest&&hasSavedData&&!confirm('Marcar '+DAYS[day]+' como descanso? A ficha e eventuais rascunhos/configurações salvos serão removidos deste dia, mas os registros de sessões anteriores serão preservados.'))return;
 const beforeState=clone(state),beforeWorkouts=workouts.map(w=>clone(w));
 if(rest)applyDaySnapshot(day,emptySnapshot(day),false);else applyDaySnapshot(day,emptySnapshot(day),true);
 if(commitMutation(beforeState,beforeWorkouts,day)){closeMenu();toast(rest?'Dia liberado para receber uma ficha.':'Dia marcado como descanso.');}
}
function buildDay(day){
 if(state.sessionActive){toast('Pause ou finalize a sessão antes de editar a semana.');return;}
 state.selected=day;save();if(typeof renderWeekButtons==='function')renderWeekButtons();if(typeof renderWorkout==='function')renderWorkout();closeMenu();
 if(window.FORMAWorkoutBuilder?.open)window.FORMAWorkoutBuilder.open();else toast('O construtor de treinos não está disponível.');
}
function onMenuClick(event){
 if(event.target===overlay){closeMenu();return;}
 const action=event.target.closest('[data-week-action]');
 if(action){if(action.disabled)return;const day=menuDay;switch(action.dataset.weekAction){case 'build':buildDay(day);break;case 'copy':copyDay(day);break;case 'paste':pasteDay(day);break;case 'move':renderMenu(day,'move');break;case 'delete':deleteDay(day);break;case 'rest':toggleRest(day);break;default:closeMenu();}return;}
 const target=event.target.closest('[data-week-target]');if(target){const to=Number(target.dataset.weekTarget);if(moveDay(menuDay,to)){closeMenu();toast('Ficha transferida para '+DAYS[to]+'.');}}
}
function clearGestureTimers(g){if(g?.armTimer)clearTimeout(g.armTimer);if(g?.menuTimer)clearTimeout(g.menuTimer);}
function markClickSuppressed(){suppressClick=true;setTimeout(()=>{suppressClick=false;},550);}
function endGesture(){if(!gesture)return;clearGestureTimers(gesture);removeDragGhost(gesture);gesture=null;document.body.classList.remove('forma-week-dragging');}
function updateDropTarget(container,g,x,y){
 const hit=document.elementFromPoint(x,y)?.closest('.day-select[data-day]');
 container.querySelectorAll('.day-select.is-week-drop-target').forEach(el=>el.classList.remove('is-week-drop-target'));
 if(hit&&Number(hit.dataset.day)!==g.source){hit.classList.add('is-week-drop-target');g.target=Number(hit.dataset.day);}else g.target=null;
}
function createDragGhost(g,x,y){
 const rect=g.card.getBoundingClientRect(),ghost=g.card.cloneNode(true);
 ghost.classList.remove('is-week-drag-source','is-week-drop-target');
 ghost.classList.add('forma-week-drag-ghost');
 ghost.removeAttribute('id');ghost.removeAttribute('data-day');
 ghost.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
 ghost.setAttribute('aria-hidden','true');ghost.setAttribute('inert','');
 ghost.style.width=rect.width+'px';ghost.style.height=rect.height+'px';
 ghost.style.left='0';ghost.style.top='0';
 g.offsetX=Math.max(0,Math.min(rect.width,g.startX-rect.left));
 g.offsetY=Math.max(0,Math.min(rect.height,g.startY-rect.top));
 g.ghost=ghost;document.body.append(ghost);positionDragGhost(g,x,y);
}
function positionDragGhost(g,x,y){
 if(!g.ghost)return;
 g.ghost.style.transform='translate3d('+Math.round(x-g.offsetX)+'px,'+Math.round(y-g.offsetY)+'px,0) scale(1.035)';
}
function removeDragGhost(g){if(g?.ghost){g.ghost.remove();g.ghost=null;}}
function startGesture(card,pointerId,x,y){
 const day=Number(card.dataset.day);
 gesture={pointerId,source:day,startX:x,startY:y,startedAt:Date.now(),armed:false,moved:false,menuOpened:false,target:null,card};
 gesture.armTimer=setTimeout(()=>{if(gesture&&!gesture.moved)gesture.armed=true;},230);
 gesture.menuTimer=setTimeout(()=>{if(gesture&&!gesture.moved){gesture.menuOpened=true;markClickSuppressed();openMenu(day);}},680);
}
function moveGesture(container,g,x,y,event){
 const dx=x-g.startX,dy=y-g.startY,dist=Math.hypot(dx,dy);
 if(!g.moved&&dist<9)return false;
 if(!g.armed&&Date.now()-g.startedAt<220)return false;
 if(!g.moved){if(g.menuOpened)return false;g.moved=true;clearTimeout(g.menuTimer);g.card.classList.add('is-week-drag-source');document.body.classList.add('forma-week-dragging');createDragGhost(g,x,y);}
 if(event?.cancelable)event.preventDefault();
 positionDragGhost(g,x,y);updateDropTarget(container,g,x,y);return true;
}
function finishGesture(container,g,x,y){
 if(!g)return;
 if(g.moved)updateDropTarget(container,g,x,y);
 const didMove=g.moved,target=g.target,source=g.source,opened=g.menuOpened;
 g.card.classList.remove('is-week-drag-source');container.querySelectorAll('.day-select.is-week-drop-target').forEach(el=>el.classList.remove('is-week-drop-target'));
 endGesture();
 if(didMove){markClickSuppressed();if(target!==null){if(moveDay(source,target))toast('Ficha transferida para '+DAYS[target]+'.');}else toast('Solte a ficha sobre outro dia da semana.');}
 else if(opened)markClickSuppressed();
}
function bindGestures(){
 const container=document.getElementById('weekButtons');if(!container||container.dataset.formaWeekActionsBound)return;container.dataset.formaWeekActionsBound='1';
 container.addEventListener('pointerdown',event=>{
  if(event.pointerType==='touch')return;
  const card=event.target.closest('.day-select[data-day]');if(!card||event.button===2||state.sessionActive)return;
  startGesture(card,event.pointerId,event.clientX,event.clientY);
 });
 container.addEventListener('pointermove',event=>{
  const g=gesture;if(!g||g.pointerId!==event.pointerId)return;
  moveGesture(container,g,event.clientX,event.clientY,event);
 },{passive:false});
 container.addEventListener('pointerup',event=>{
  const g=gesture;if(!g||g.pointerId!==event.pointerId)return;
  finishGesture(container,g,event.clientX,event.clientY);
 });
 document.addEventListener('pointerup',event=>{const g=gesture;if(!g||g.pointerId!==event.pointerId)return;finishGesture(container,g,event.clientX,event.clientY);});
 container.addEventListener('pointercancel',event=>{
  if(gesture?.pointerId===event.pointerId){gesture.card.classList.remove('is-week-drag-source');removeDragGhost(gesture);container.querySelectorAll('.is-week-drop-target').forEach(el=>el.classList.remove('is-week-drop-target'));endGesture();}
 });
 document.addEventListener('pointercancel',event=>{if(gesture?.pointerId===event.pointerId){gesture.card.classList.remove('is-week-drag-source');container.querySelectorAll('.is-week-drop-target').forEach(el=>el.classList.remove('is-week-drop-target'));endGesture();}});
 container.addEventListener('touchstart',event=>{
  const card=event.target.closest('.day-select[data-day]'),touch=event.changedTouches?.[0];
  if(!card||!touch||state.sessionActive)return;
  startGesture(card,'touch',touch.clientX,touch.clientY);
 },{passive:true});
 container.addEventListener('touchmove',event=>{
  const g=gesture,touch=event.touches?.[0];if(!g||g.pointerId!=='touch'||!touch)return;
  moveGesture(container,g,touch.clientX,touch.clientY,event);
 },{passive:false});
 container.addEventListener('touchend',event=>{
  const g=gesture,touch=event.changedTouches?.[0];if(!g||g.pointerId!=='touch'||!touch)return;
  finishGesture(container,g,touch.clientX,touch.clientY);
 },{passive:true});
 container.addEventListener('touchcancel',()=>{
  if(gesture?.pointerId==='touch'){gesture.card.classList.remove('is-week-drag-source');container.querySelectorAll('.is-week-drop-target').forEach(el=>el.classList.remove('is-week-drop-target'));endGesture();}
 });
 container.addEventListener('click',event=>{if(!suppressClick)return;suppressClick=false;event.preventDefault();event.stopImmediatePropagation();},true);
 container.addEventListener('contextmenu',event=>{if(event.target.closest('.day-select'))event.preventDefault();});
}
function boot(){
 bindGestures();const container=document.getElementById('weekButtons');if(container)new MutationObserver(()=>bindGestures()).observe(container,{childList:true});
 document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu();});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
window.FORMAWeekdayActions={openMenu,moveDay,copyDay,pasteDay,deleteDay,toggleRest,version:1};
})();