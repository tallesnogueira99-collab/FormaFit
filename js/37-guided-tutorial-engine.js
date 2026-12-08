/* FORMA — motor da Central de Aprendizado e tutoriais guiados.
 * Independente dos dados de treino/nutrição; progresso didático fica no armazenamento local.
 */
(function(){
 'use strict';
 if(window.__FORMA_LEARNING_ENGINE_V1__)return;
 window.__FORMA_LEARNING_ENGINE_V1__=true;
 const $=id=>document.getElementById(id);
 const catalog=()=>Array.isArray(window.FORMALearningCatalog)?window.FORMALearningCatalog:[];
 const KEY='forma.learning.progress.v1';
 const safeRead=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){return {};}};
 const safeWrite=value=>{try{localStorage.setItem(KEY,JSON.stringify(value));return true;}catch(e){return false;}};
 let progress=safeRead(),overlay=null,active=null,stepIndex=0,spotlight=null,resizeHandler=null;
 const categories=['Comece aqui','Primeiros passos','Musculação','Métodos de treino','Biblioteca','Cardiovascular','Alimentação','Arquivos e importações','Progresso','Conta e dados','Ajuda e suporte'];
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function persist(){safeWrite(progress);}
 function completed(){return new Set(Array.isArray(progress.completed)?progress.completed:[]);}
 function ensureOverlay(){
  if(overlay)return;
  overlay=document.createElement('div');overlay.id='formaLearningCenter';overlay.className='forma-learning-center';overlay.setAttribute('aria-hidden','true');
  overlay.innerHTML='<section class="forma-learning-panel" role="dialog" aria-modal="true" aria-labelledby="formaLearningTitle"><header class="forma-learning-head"><div><span class="forma-dialog-kicker">FORMA · APRENDIZADO</span><h2 id="formaLearningTitle">Central de Aprendizado</h2><p>Aprenda a utilizar cada recurso com orientações passo a passo.</p></div><button type="button" class="forma-learning-close" aria-label="Fechar">×</button></header><div class="forma-learning-feature"><div><span class="forma-learning-eyebrow">COMECE POR AQUI</span><h3>Conheça o FORMA</h3><p>Um passeio guiado pelas principais áreas e fluxos do aplicativo.</p><button type="button" class="btn" data-learning-start="complete">▶ Iniciar ou continuar tutorial completo</button></div><div class="forma-learning-feature-mark" aria-hidden="true">F</div></div><div class="forma-learning-progress" id="formaLearningProgress"></div><div class="forma-learning-search"><label class="sr-only" for="formaLearningSearch">Pesquisar tutoriais</label><input id="formaLearningSearch" type="search" placeholder="Pesquisar por funcionalidade, por exemplo: importar alimento"><button type="button" id="formaLearningClear">Limpar</button></div><div class="forma-learning-categories" id="formaLearningCategories"></div><div class="forma-learning-results" id="formaLearningResults"></div><footer class="forma-learning-foot"><span>Os tutoriais não alteram seus registros automaticamente.</span><button type="button" data-learning-reset>Reiniciar meu aprendizado</button></footer></section>';
  document.body.append(overlay);
  overlay.addEventListener('click',onCenterClick);
  $('formaLearningSearch').addEventListener('input',renderCatalog);
  $('formaLearningClear').addEventListener('click',()=>{$('formaLearningSearch').value='';renderCatalog();});
 }
 let selectedCategory='Todas';
 function renderCatalog(){
  const query=($('formaLearningSearch')?.value||'').trim().toLocaleLowerCase('pt-BR');
  const items=catalog().filter(x=>x.id!=='complete');
  const counts=completed();
  $('formaLearningCategories').innerHTML=['Todas',...categories.filter(c=>items.some(x=>x.category===c))].map(c=>'<button type="button" class="forma-learning-chip '+(selectedCategory===c?'active':'')+'" data-learning-category="'+esc(c)+'">'+esc(c)+(c==='Todas'?'':' <small>'+items.filter(x=>x.category===c).length+'</small>')+'</button>').join('');
  const visible=items.filter(x=>(selectedCategory==='Todas'||x.category===selectedCategory)&&(!query||(x.title+' '+x.description+' '+x.category).toLocaleLowerCase('pt-BR').includes(query)));
  $('formaLearningResults').innerHTML=visible.length?visible.map(x=>'<article class="forma-learning-item"><div class="forma-learning-item-copy"><span>'+esc(x.category)+'</span><strong>'+esc(x.title)+'</strong><p>'+esc(x.description)+'</p><small>'+(counts.has(x.id)?'✓ Concluído':'3 etapas guiadas')+'</small></div><button type="button" class="btn '+(counts.has(x.id)?'secondary':'')+'" data-learning-start="'+esc(x.id)+'">'+(counts.has(x.id)?'Rever':'Aprender')+'</button></article>').join(''):'<div class="forma-learning-empty">Nenhum tutorial encontrado. Tente outro termo ou escolha “Todas”.</div>';
  const done=counts.size,total=items.length+1;
  $('formaLearningProgress').innerHTML='<div><strong>'+done+' de '+total+' tutoriais concluídos</strong><span>'+Math.round(done/total*100)+'%</span></div><i><b style="width:'+Math.min(100,done/total*100)+'%"></b></i>';
 }
 function openCenter(){
  ensureOverlay();
  if($('formaHelpModal')?.classList.contains('open'))$('formaHelpClose')?.click();
  renderCatalog();overlay.classList.add('open');overlay.setAttribute('aria-hidden','false');document.body.classList.add('forma-learning-locked');
  setTimeout(()=>$('formaLearningSearch')?.focus(),40);
 }
 function closeCenter(){if(!overlay)return;overlay.classList.remove('open');overlay.setAttribute('aria-hidden','true');document.body.classList.remove('forma-learning-locked');}
 function onCenterClick(e){
  if(e.target===overlay||e.target.closest('.forma-learning-close')){closeCenter();return;}
  const cat=e.target.closest('[data-learning-category]');if(cat){selectedCategory=cat.dataset.learningCategory;renderCatalog();return;}
  const start=e.target.closest('[data-learning-start]');if(start){const id=start.dataset.learningStart;closeCenter();startTutorial(id);return;}
  if(e.target.closest('[data-learning-reset]')){if(confirm('Reiniciar o progresso dos tutoriais? Isso não altera treinos, alimentação, perfil ou histórico.')){progress={completed:[]};persist();renderCatalog();}}
 }
 function findViewTab(tab){
  if(tab==='configuracoes')return 'configuracoes';
  return tab;
 }
 function prepareStep(step){
  if(step.tab&&typeof window.showTab==='function')window.showTab(findViewTab(step.tab));
  if(step.mode){
   const mode=document.querySelector('[data-workout-mode="'+step.mode+'"]');
   if(mode&&mode.getAttribute('aria-selected')!=='true')mode.click();
  }
 }
 function findTarget(step){
  if(step.selector){const el=document.querySelector(step.selector);if(el&&el.getClientRects().length)return el;}
  if(step.tab){const view=$(step.tab);if(view){const h=view.querySelector('h1,h2,h3');if(h)return h.closest('.card,.section-head,.plan-intro')||h;return view;}}
  return $('toolsTrigger')||document.querySelector('.app');
 }
 function ensureTour(){
  if(spotlight)return;
  spotlight=document.createElement('div');spotlight.id='formaLearningTour';spotlight.className='forma-learning-tour';spotlight.setAttribute('aria-hidden','true');
  spotlight.innerHTML='<div class="forma-learning-spotlight" id="formaLearningSpotlight"></div><section class="forma-learning-tour-card" role="dialog" aria-modal="true" aria-labelledby="formaLearningTourTitle"><div class="forma-learning-tour-meta"><span id="formaLearningTourCategory">TUTORIAL GUIADO</span><span id="formaLearningTourCount"></span></div><h3 id="formaLearningTourTitle"></h3><p id="formaLearningTourText"></p><div class="forma-learning-tour-note" id="formaLearningTourNote">Você pode explorar a tela e voltar a este guia quando quiser. Nenhum registro será alterado pelo tutorial.</div><div class="forma-learning-tour-progress"><i id="formaLearningTourFill"></i></div><div class="forma-learning-tour-actions"><button type="button" class="btn secondary" id="formaLearningTourExit">Sair</button><span></span><button type="button" class="btn ghost" id="formaLearningTourPrev">Anterior</button><button type="button" class="btn" id="formaLearningTourNext">Próxima etapa</button></div></section>';
  document.body.append(spotlight);
  $('formaLearningTourExit').addEventListener('click',endTutorial);
  $('formaLearningTourPrev').addEventListener('click',()=>{if(stepIndex>0){stepIndex--;showStep();}});
  $('formaLearningTourNext').addEventListener('click',()=>{if(stepIndex<active.steps.length-1){stepIndex++;showStep();}else finishTutorial();});
  window.addEventListener('resize',positionSpotlight);
  window.addEventListener('scroll',positionSpotlight,true);
  resizeHandler=positionSpotlight;
 }
 function positionSpotlight(){
  if(!spotlight?.classList.contains('open')||!active)return;
  const step=active.steps[stepIndex],target=findTarget(step),mark=$('formaLearningSpotlight');
  if(!target){mark.style.display='none';return;}
  const r=target.getBoundingClientRect(),pad=6;
  if(r.width<1||r.height<1){mark.style.display='none';return;}
  mark.style.display='block';mark.style.left=Math.max(4,r.left-pad)+'px';mark.style.top=Math.max(4,r.top-pad)+'px';
  mark.style.width=Math.min(innerWidth-8,r.width+pad*2)+'px';mark.style.height=Math.min(innerHeight-8,r.height+pad*2)+'px';
 }
 function showStep(){
  if(!active)return;
  const s=active.steps[stepIndex];prepareStep(s);
  $('formaLearningTourCategory').textContent=active.category==='Comece aqui'?'TUTORIAL COMPLETO':active.category.toLocaleUpperCase('pt-BR');
  $('formaLearningTourCount').textContent='ETAPA '+(stepIndex+1)+' DE '+active.steps.length;
  $('formaLearningTourTitle').textContent=s.title;
  $('formaLearningTourText').textContent=s.text;
  $('formaLearningTourPrev').disabled=stepIndex===0;
  $('formaLearningTourNext').textContent=stepIndex===active.steps.length-1?'Concluir tutorial':'Próxima etapa';
  $('formaLearningTourFill').style.width=((stepIndex+1)/active.steps.length*100)+'%';
  progress.active={id:active.id,step:stepIndex};persist();
  requestAnimationFrame(()=>{const target=findTarget(s);if(target){const r=target.getBoundingClientRect();if(r.top<70||r.bottom>innerHeight-210)target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});}setTimeout(positionSpotlight,180);});
 }
 function startTutorial(id){
  const item=catalog().find(x=>x.id===id);
  if(!item||!Array.isArray(item.steps)||!item.steps.length)return false;
  active=item;const saved=progress.active;
  stepIndex=saved&&saved.id===id?Math.max(0,Math.min(item.steps.length-1,Number(saved.step)||0)):0;
  ensureTour();spotlight.classList.add('open');spotlight.setAttribute('aria-hidden','false');document.body.classList.add('forma-learning-locked');showStep();
  return true;
 }
 function endTutorial(completedRun){
  if(!spotlight)return;
  if(active&&!completedRun)progress.active={id:active.id,step:stepIndex};
  else if(completedRun)progress.active=null;
  spotlight.classList.remove('open');spotlight.setAttribute('aria-hidden','true');document.body.classList.remove('forma-learning-locked');active=null;persist();
 }
 function finishTutorial(){
  if(!active)return;
  const done=completed();done.add(active.id);progress.completed=Array.from(done);progress.active=null;persist();
  const title=active.title;endTutorial(true);
  showCompletion(title);
 }
 function showCompletion(title){
  const box=document.createElement('div');box.className='forma-learning-toast';box.setAttribute('role','status');
  box.innerHTML='<strong>Tutorial concluído!</strong><span>'+esc(title)+'</span><button type="button" aria-label="Fechar">×</button>';
  document.body.append(box);box.querySelector('button').addEventListener('click',()=>box.remove());setTimeout(()=>box.remove(),5000);
 }
 function contextId(){
  const view=document.querySelector('.view.active');
  const activeNav=document.querySelector('.top-tabs .top-tab.active');
  const id=activeNav?.dataset.tab||view?.id||'inicio';
  if(id==='treino'&&document.querySelector('[data-workout-mode="cardio"]')?.getAttribute('aria-selected')==='true')return 'cardio-session';
  const map={inicio:'navigation',treino:'build-workout',biblioteca:'exercise-library',nutritionOverview:'nutrition-goals',dieta:'food-diary',nutritionPlanning:'nutrition-planning',nutritionLibrary:'food-library',progresso:'body-progress',configuracoes:'backup-create'};
  return map[id]||'complete';
 }
 function addEntryPoints(){
  const helpActions=document.querySelector('.forma-help-actions');
  if(helpActions&&!$('formaOpenLearningCenter')){
   const b=document.createElement('button');b.type='button';b.id='formaOpenLearningCenter';b.className='btn secondary';b.textContent='▤ Ver todos os tutoriais';b.addEventListener('click',openCenter);helpActions.append(b);
  }
  const tools=$('toolsMenu');
  if(tools&&!$('formaContextHelpBtn')){
   const b=document.createElement('button');b.type='button';b.id='formaContextHelpBtn';b.className='menu-item';b.setAttribute('role','menuitem');b.innerHTML='<span aria-hidden="true">✦</span><span class="menu-item-copy"><strong>Tutorial desta tela</strong><small>Aprenda a usar a área atual</small></span>';
   const divider=tools.querySelector('.tools-menu-divider');if(divider)divider.after(b);else tools.append(b);
   // O clique é tratado em fase de captura pelo dispatcher único abaixo.
   // Isso impede que os listeners delegados do menu interceptem a ação.

  }
  const help=$('formaHelpModal');
  if(help&&!$('formaHelpSearchLink')){
   const link=document.createElement('button');link.id='formaHelpSearchLink';link.type='button';link.className='forma-learning-inline-link';link.textContent='Abrir catálogo completo de tutoriais e acompanhar meu aprendizado';
   link.addEventListener('click',openCenter);help.querySelector('.forma-help-section')?.before(link);
  }
  const oldStart=$('formaStartTour');
  if(oldStart&&!oldStart.dataset.learningBound){
   oldStart.dataset.learningBound='1';oldStart.textContent='▶ Iniciar tutorial completo';
   document.addEventListener('click',function(e){if(e.target===oldStart){e.preventDefault();e.stopImmediatePropagation();if(help?.classList.contains('open'))$('formaHelpClose')?.click();startTutorial('complete');}},true);
  }
 }
 function handleContextTutorialClick(e){
  const button=e.target&&e.target.closest?e.target.closest('#formaContextHelpBtn'):null;
  if(!button)return;
  e.preventDefault();
  e.stopPropagation();
  e.stopImmediatePropagation();
  const menu=$('toolsMenu'),trigger=$('toolsTrigger');
  menu?.classList.remove('open');
  trigger?.setAttribute('aria-expanded','false');
  const requestedId=contextId();
  try{
   if(!startTutorial(requestedId))startTutorial('complete');
  }catch(error){
   console.error('[FORMA] Não foi possível iniciar o tutorial contextual:',error);
   try{startTutorial('complete');}catch(fallbackError){console.error('[FORMA] Falha ao iniciar o tutorial completo:',fallbackError);}
  }
 }
 function boot(){
  document.addEventListener('click',handleContextTutorialClick,true);
  addEntryPoints();
  const observer=new MutationObserver(()=>addEntryPoints());
  observer.observe(document.body,{childList:true,subtree:true});
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(spotlight?.classList.contains('open'))endTutorial();else if(overlay?.classList.contains('open'))closeCenter();}});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
 window.FORMALearning={open:openCenter,close:closeCenter,start:startTutorial,startComplete:()=>startTutorial('complete'),startForCurrentScreen:()=>startTutorial(contextId()),getProgress:()=>({completed:Array.from(completed()),active:progress.active||null}),catalog};
})();