/* FORMA — Central de Aprendizado e roteador dos tutoriais simulados.
 * O conteúdo didático roda em um ambiente isolado; este módulo não executa ações do aplicativo real.
 */
(function(){
 'use strict';
 if(window.__FORMA_LEARNING_ENGINE_V2__)return;
 window.__FORMA_LEARNING_ENGINE_V2__=true;
 const $=id=>document.getElementById(id);
 const catalog=()=>Array.isArray(window.FORMALearningCatalog)?window.FORMALearningCatalog:[];
 const KEY='forma.learning.progress.v1';
 const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch(e){return {};}}
 const write=value=>{try{localStorage.setItem(KEY,JSON.stringify(value));return true;}catch(e){return false;}}
 let overlay=null,selectedCategory='Todas';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function ensureOverlay(){
  if(overlay)return;
  overlay=document.createElement('div');overlay.id='formaLearningCenter';overlay.className='forma-learning-center';overlay.setAttribute('aria-hidden','true');
  overlay.innerHTML='<section class="forma-learning-panel" role="dialog" aria-modal="true" aria-labelledby="formaLearningTitle"><header class="forma-learning-head"><div><span class="forma-dialog-kicker">FORMA · APRENDIZADO</span><h2 id="formaLearningTitle">Central de Aprendizado</h2><p>Aprenda praticando em uma cópia didática e segura do aplicativo.</p></div><button type="button" class="forma-learning-close" aria-label="Fechar">×</button></header><div class="forma-learning-feature"><div><span class="forma-learning-eyebrow">TUTORIAL-PILOTO</span><h3>Monte seu plano de musculação</h3><p>Pratique o processo completo em um ambiente fictício. Seus registros reais não serão alterados.</p><button type="button" class="btn" data-learning-start="build-workout">▶ Iniciar ou continuar tutorial</button></div><div class="forma-learning-feature-mark" aria-hidden="true">F</div></div><div class="forma-learning-progress" id="formaLearningProgress"></div><div class="forma-learning-search"><label class="sr-only" for="formaLearningSearch">Pesquisar tutorial</label><input id="formaLearningSearch" type="search" placeholder="Pesquisar montagem de ficha"><button type="button" id="formaLearningClear">Limpar</button></div><div class="forma-learning-categories" id="formaLearningCategories"></div><div class="forma-learning-results" id="formaLearningResults"></div><footer class="forma-learning-foot"><span>Ambiente fictício e isolado. Nenhuma ação será aplicada aos seus dados.</span><button type="button" data-learning-reset>Reiniciar meu aprendizado</button></footer></section>';
  document.body.append(overlay);overlay.addEventListener('click',onCenterClick);
  $('formaLearningSearch').addEventListener('input',renderCatalog);
  $('formaLearningClear').addEventListener('click',()=>{$('formaLearningSearch').value='';renderCatalog();});
 }
 function renderCatalog(){
  const items=catalog(),p=read(),done=new Set(Array.isArray(p.completed)?p.completed:[]),q=($('formaLearningSearch')?.value||'').trim().toLocaleLowerCase('pt-BR');
  const categories=Array.from(new Set(items.map(x=>x.category)));
  $('formaLearningCategories').innerHTML='<button type="button" class="forma-learning-chip '+(selectedCategory==='Todas'?'active':'')+'" data-learning-category="Todas">Todas</button>'+categories.map(c=>'<button type="button" class="forma-learning-chip '+(selectedCategory===c?'active':'')+'" data-learning-category="'+esc(c)+'">'+esc(c)+'</button>').join('');
  const visible=items.filter(x=>(selectedCategory==='Todas'||x.category===selectedCategory)&&(x.title+' '+x.description+' '+x.category).toLocaleLowerCase('pt-BR').includes(q));
  $('formaLearningResults').innerHTML=visible.map(x=>'<article class="forma-learning-item"><div class="forma-learning-item-copy"><span>'+esc(x.category)+' · Tutorial interativo</span><strong>'+esc(x.title)+'</strong><p>'+esc(x.description)+'</p><small>'+(done.has(x.id)?'✓ Concluído':x.steps.length+' etapas de aprendizagem')+'</small></div><button type="button" class="btn '+(done.has(x.id)?'secondary':'')+'" data-learning-start="'+esc(x.id)+'">'+(done.has(x.id)?'Rever':'Aprender')+'</button></article>').join('')||'<div class="forma-learning-empty">Nenhum resultado encontrado.</div>';
  const total=items.length,count=items.filter(x=>done.has(x.id)).length;
  $('formaLearningProgress').innerHTML='<div><strong>'+count+' de '+total+' tutoriais concluídos</strong><span>'+Math.round(count/Math.max(1,total)*100)+'%</span></div><i><b style="width:'+Math.min(100,count/Math.max(1,total)*100)+'%"></b></i>';
 }
 function openCenter(){ensureOverlay();if($('formaHelpModal')?.classList.contains('open'))$('formaHelpClose')?.click();renderCatalog();overlay.classList.add('open');overlay.setAttribute('aria-hidden','false');document.body.classList.add('forma-learning-locked');}
 function closeCenter(){if(!overlay)return;overlay.classList.remove('open');overlay.setAttribute('aria-hidden','true');document.body.classList.remove('forma-learning-locked');}
 function startTutorial(id){
  if(id==='complete'||!id)id='build-workout';
  if(id==='build-workout'){if(!window.FORMASimulation?.start)return false;closeCenter();window.FORMASimulation.start();return true;}
  if(!window.FORMATrainingSimulation?.start)return false;closeCenter();return window.FORMATrainingSimulation.start(id);
 }
 function onCenterClick(e){
  if(e.target===overlay||e.target.closest('.forma-learning-close')){closeCenter();return;}
  const category=e.target.closest('[data-learning-category]');if(category){selectedCategory=category.dataset.learningCategory||'Todas';renderCatalog();return;}
  const start=e.target.closest('[data-learning-start]');if(start){startTutorial(start.dataset.learningStart);return;}
  if(e.target.closest('[data-learning-reset]')){if(confirm('Reiniciar o progresso do tutorial? Isso não altera treinos, alimentação, perfil ou histórico.')){const p=read();p.completed=[];p.active=null;delete p.simulation;delete p.trainingSimulation;write(p);renderCatalog();}}
 }
 function contextId(){return 'build-workout';}
 function addEntryPoints(){
  const helpActions=document.querySelector('.forma-help-actions');
  if(helpActions&&!$('formaOpenLearningCenter')){const b=document.createElement('button');b.type='button';b.id='formaOpenLearningCenter';b.className='btn secondary';b.textContent='▤ Central de Aprendizado';b.addEventListener('click',openCenter);helpActions.append(b);}
  const tools=$('toolsMenu');
  if(tools&&!$('formaContextHelpBtn')){const b=document.createElement('button');b.type='button';b.id='formaContextHelpBtn';b.className='menu-item';b.setAttribute('role','menuitem');b.innerHTML='<span aria-hidden="true">✦</span><span class="menu-item-copy"><strong>Tutorial de montagem de ficha</strong><small>Pratique em ambiente simulado</small></span>';const divider=tools.querySelector('.tools-menu-divider');if(divider)divider.after(b);else tools.append(b);}
  const help=$('formaHelpModal');
  if(help&&!$('formaHelpSearchLink')){const link=document.createElement('button');link.id='formaHelpSearchLink';link.type='button';link.className='forma-learning-inline-link';link.textContent='Abrir o tutorial interativo de montagem de ficha';link.addEventListener('click',openCenter);help.querySelector('.forma-help-section')?.before(link);}
  const oldStart=$('formaStartTour');
  if(oldStart&&!oldStart.dataset.learningBound){oldStart.dataset.learningBound='1';oldStart.textContent='▶ Aprender a montar uma ficha';document.addEventListener('click',function(e){if(e.target===oldStart){e.preventDefault();e.stopImmediatePropagation();if(help?.classList.contains('open'))$('formaHelpClose')?.click();startTutorial('build-workout');}},true);}
 }
 function handleContextTutorialClick(e){const button=e.target?.closest?.('#formaContextHelpBtn');if(!button)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();$('toolsMenu')?.classList.remove('open');$('toolsTrigger')?.setAttribute('aria-expanded','false');try{startTutorial(contextId());}catch(error){console.error('[FORMA] Falha ao iniciar tutorial simulado:',error);}}
 function boot(){document.addEventListener('click',handleContextTutorialClick,true);addEntryPoints();new MutationObserver(addEntryPoints).observe(document.body,{childList:true,subtree:true});}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay?.classList.contains('open'))closeCenter();});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
 window.FORMALearning={open:openCenter,close:closeCenter,start:startTutorial,startComplete:()=>startTutorial('build-workout'),startForCurrentScreen:()=>startTutorial('build-workout'),getProgress:()=>{const p=read();return{completed:p.completed||[],active:p.active||null};},catalog};
})();