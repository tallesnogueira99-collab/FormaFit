/* FORMA — experiência unificada de planejamento cardiovascular. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const modalities=['Caminhada','Esteira','Corrida','Bicicleta ergométrica','Bicicleta ao ar livre','Elíptico','Escada','Remo','Natação','Corda','FitDance','Outra modalidade'];
 let root=null;
 function planDuration(p){if(window.FORMA_CardioRuntime?.planDuration)return window.FORMA_CardioRuntime.planDuration(p);return (p.steps||[]).reduce((n,s)=>n+(Number(s.durationSeconds)||0),0)||Number(p.duration||0)*60;}
 function render(){
  if(!root||typeof state==='undefined')return;
  const plans=Array.isArray(state.cardioPlans)?state.cardioPlans:[];
  const count=$('formaCardioPlanCountV2');if(count)count.textContent=plans.length+' plano(s)';
  const list=$('formaCardioSavedPlansV2');if(!list)return;
  if(!plans.length){list.innerHTML='<div class="forma-cardio-empty-v2"><strong>Você ainda não tem planos salvos</strong><span>Crie um plano para organizar as etapas, a intensidade e os parâmetros de cada modalidade.</span></div>';return;}
  list.innerHTML=plans.map(p=>{const seconds=planDuration(p),steps=Array.isArray(p.steps)?p.steps.length:0,kind=p.format==='free'?'Livre':p.structureVersion>=1?'Por etapas':p.format==='interval'?'Intervalado':'Contínuo';return '<article class="forma-cardio-saved-v2"><div class="forma-cardio-saved-copy"><strong>'+esc(p.name||p.type||'Plano cardiovascular')+'</strong><span>'+esc(p.type||'Cardio')+' · '+(seconds?Math.round(seconds/60)+' min':'Duração livre')+' · '+kind+(steps?' · '+steps+' etapas':'')+'</span></div><div class="forma-cardio-saved-actions"><button type="button" class="btn secondary" data-v2-edit="'+esc(p.id)+'">Editar</button><button type="button" class="btn" data-v2-start="'+esc(p.id)+'">Iniciar</button><button type="button" class="btn ghost" data-v2-delete="'+esc(p.id)+'">Excluir</button></div></article>';}).join('');
 }
 function create(){
  const workspace=$('cardioWorkspace'),header=$('cardioWorkspaceTitle')?.closest('.cardio-workspace-head');if(!workspace||!header)return;
  root=document.createElement('section');root.id='formaCardioWorkspaceV2';root.className='forma-cardio-workspace-v2';
  root.innerHTML='<div class="forma-cardio-v2-intro"><div><span class="eyebrow">PLANEJAMENTO CARDIOVASCULAR</span><h3>Organize seu próximo cardio</h3><p>Escolha uma modalidade e monte uma sessão contínua, intervalada ou por etapas. O FORMA calcula os dados que podem ser estimados.</p></div><div class="forma-cardio-v2-icon" aria-hidden="true">♥</div></div><div class="forma-cardio-v2-actions"><button type="button" class="btn" id="formaCardioNewPlanV2">＋ Criar plano cardiovascular</button><label>Modalidade da sessão livre<select id="formaCardioFreeModalityV2">'+modalities.map((m,i)=>'<option '+(!i?'selected':'')+'>'+m+'</option>').join('')+'</select></label><button type="button" class="btn secondary" id="formaCardioFreeStartV2">Iniciar sessão livre</button></div><div class="forma-cardio-v2-saved-head"><div><h4>Meus planos</h4><p>Planos salvos para reutilizar ou adicionar à semana.</p></div><span id="formaCardioPlanCountV2"></span></div><div id="formaCardioSavedPlansV2"></div>';
  header.insertAdjacentElement('afterend',root);
  const legacy=$('cardioBuilderView');if(legacy)legacy.setAttribute('aria-hidden','true');
  const oldButton=$('formaCardioOpenBuilder');if(oldButton)oldButton.remove();
  const title=$('cardioWorkspaceTitle');if(title)title.textContent='Cardiovascular';
  const subtitle=header.querySelector('.sub');if(subtitle)subtitle.textContent='Planeje, execute e acompanhe suas atividades em um só lugar.';
  $('formaCardioNewPlanV2').addEventListener('click',()=>window.FORMA_CardioBuilder?.open());
  $('formaCardioFreeStartV2').addEventListener('click',()=>{
   const type=$('formaCardioFreeModalityV2').value;
   const plan={id:'cardio-free-'+Date.now().toString(36),name:'Sessão livre · '+type,type,format:'free',goal:'custom',structureVersion:2,schemaVersion:2,steps:[{id:'free-stage',name:'Sessão livre',modality:type,durationSeconds:3600,targetRpe:5,parameters:{}}],createdAt:Date.now()};
   window.FORMA_CardioRuntime?.startSession?.(plan);
  });
  listEvents();
  if(window.FORMA_CardioRuntime){const old=window.FORMA_CardioRuntime.renderSavedPlans;window.FORMA_CardioRuntime.renderSavedPlans=function(){const result=old?.apply(this,arguments);render();return result;};}
  if(typeof window.save==='function'&&!window.__formaCardioWorkspaceV2Save){const oldSave=window.save;window.save=function(){const result=oldSave.apply(this,arguments);render();return result;};window.__formaCardioWorkspaceV2Save=true;}
  if(typeof window.showTab==='function'&&!window.__formaCardioWorkspaceV2Tab){const oldShow=window.showTab;window.showTab=function(){const result=oldShow.apply(this,arguments);if(arguments[0]==='treino')render();return result;};window.__formaCardioWorkspaceV2Tab=true;}
  render();
 }
 function listEvents(){
  root.addEventListener('click',e=>{
   const edit=e.target.closest('[data-v2-edit]'),start=e.target.closest('[data-v2-start]'),del=e.target.closest('[data-v2-delete]');
   if(edit){const p=(state.cardioPlans||[]).find(x=>String(x.id)===edit.dataset.v2Edit);if(p)window.FORMA_CardioBuilder?.open(p);return;}
   if(start){const p=(state.cardioPlans||[]).find(x=>String(x.id)===start.dataset.v2Start);if(p)window.FORMA_CardioRuntime?.startSession?.(p);return;}
   if(del){const p=(state.cardioPlans||[]).find(x=>String(x.id)===del.dataset.v2Delete);if(!p||!confirm('Excluir este plano salvo? O histórico e o planejamento semanal não serão apagados.'))return;state.cardioPlans=state.cardioPlans.filter(x=>String(x.id)!==String(p.id));if(typeof save==='function')save();render();}
  });
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',create,{once:true});else create();
 window.FORMA_CardioWorkspace={refresh:render,version:2};
})();