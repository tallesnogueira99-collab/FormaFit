/* FORMA — seleção e montagem independente de planos a partir da biblioteca. */
(function(){
'use strict';
const $=id=>document.getElementById(id),api=()=>window.FORMAExerciseLibrary,esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),cats=[['musculacao','Musculação'],['mobilidade','Mobilidade'],['alongamento','Alongamento'],['abdominal','Abdominal']],methods=[['none','Tradicional'],['superset','Bi-set'],['triset','Tri-set'],['giant_set','Super-set'],['dropset','Drop-set'],['pyramid_up','Pirâmide crescente'],['pyramid_down','Pirâmide decrescente'],['rest_pause','Rest-pause']];
let source=null,altSource=null,altItems=[],activeAlt=null,detailReturn=null,configId=null,customModal=null;
let libraryObserver=null,decoratingLibrary=false;
function all(){return api()?.getExerciseCatalog()||[]}function plans(){return api()?.getWorkouts()||[]}function label(v){return(cats.find(x=>x[0]===v)||cats[0])[1]}
function selected(){return Array.isArray(state.libraryStrengthSelection)?state.libraryStrengthSelection:[]}
function persistSelection(list){const before=JSON.parse(JSON.stringify(state.libraryStrengthSelection||[]));state.libraryStrengthSelection=Array.isArray(list)?list:[];if(!save()){state.libraryStrengthSelection=before;decorate();return false;}decorate();return true}
function makeEntry(x){return{id:String(x.id),name:x.name,muscle:x.muscle||'',sets:3,executionType:'reps',reps:10,durationSeconds:30,durationUnit:'seconds',restSeconds:90,method:'none',groupId:'',restAfterRound:90,restBetweenStages:15,prescriptionText:''}}
function toolbar(){
 const sec=$('libraryStrengthSection'),filters=sec?.querySelector('.library-filters');if(!filters||$('formaStrengthLibraryToolbar'))return;
 const bar=document.createElement('div');bar.id='formaStrengthLibraryToolbar';bar.innerHTML='<button type="button" class="btn forma-library-build" id="formaLibraryBuild">＋ Montar ficha de treino</button>';
 filters.before(bar);
 let type=$('exerciseTypeFilter');type.innerHTML='<option value="">Todas as categorias</option>'+cats.map(x=>'<option value="'+x[0]+'">'+x[1]+'</option>').join('');
 const fav=document.createElement('label');fav.className='forma-library-fav-inline';fav.innerHTML='<input type="checkbox" id="formaLibraryFavorites"><span>☆ Favoritos</span>';
 const controls=document.createElement('div');controls.className='forma-library-selection-controls';controls.innerHTML='<span id="formaLibrarySelectionCount">0 selecionados</span><button type="button" class="btn ghost" id="formaLibraryClearSelection">Cancelar seleções</button>';
 const inline=document.createElement('div');inline.className='forma-library-selection-inline';inline.append(fav,controls);filters.querySelector('.library-filter-grid')?.append(inline);
 let hint=filters.querySelector('.library-results-head span');if(hint)hint.textContent='Abra a ficha ou personalize cada exercício antes de selecioná-lo para um novo plano.';
 $('formaLibraryBuild').onclick=()=>{const list=selected();window.FORMAWorkoutBuilder?.openLibraryPlan?.(list.map(x=>({...x,catalogId:x.id,name:all().find(a=>String(a.id)===String(x.id))?.name||x.name,muscle:x.muscle||''})));};
 $('formaLibraryFavorites').onchange=e=>api().setFavoritesOnly(e.target.checked);
 $('formaLibraryClearSelection').onclick=()=>{if(selected().length&&!confirm('Cancelar todas as seleções e descartar as configurações feitas para a nova ficha?'))return;if(!persistSelection([]))return;decorate();};
 sec.querySelector('.library-nav').hidden=true;['libReplace','libFavorites','libCompare','libPrepare'].forEach(id=>{if($(id))$(id).hidden=true});
}
function decorate(){
 const host=$('exerciseLibraryResults');if(!host||decoratingLibrary)return;
 decoratingLibrary=true;
 libraryObserver?.disconnect();
 try{
  const chosen=new Set(selected().map(x=>String(x.id)));
  const catalog=all();
  const byName=new Map(catalog.map(item=>[String(item.name||''),item]));
  host.querySelectorAll('.exercise-card').forEach(card=>{
   const name=card.querySelector('.exercise-card-title h3')?.textContent;
   const item=byName.get(String(name||''));if(!item)return;
   const id=String(item.id);
   card.classList.toggle('forma-exercise-selected',chosen.has(id));
   const tags=card.querySelector('.exercise-tags');
   if(tags&&!tags.querySelector('.forma-category-tag')){
    const tag=document.createElement('span');tag.className='exercise-tag forma-category-tag';tag.textContent=label(item.libraryCategory);tags.append(tag);
   }
   const actions=card.querySelector('.exercise-card-actions');if(!actions)return;
   actions.querySelector('[data-draft-add]')?.remove();
   const open=actions.querySelector('[data-ex-detail]');
   if(open){open.textContent='Abrir ficha';open.classList.add('forma-open-exercise');}
   if(!actions.querySelector('[data-library-personalize]')){
    const button=document.createElement('button');button.type='button';button.className='btn secondary';button.textContent='Personalizar';button.dataset.libraryPersonalize=id;actions.append(button);
   }
   const mark=card.querySelector('.forma-selected-mark');
   if(chosen.has(id)&&!mark){const badge=document.createElement('span');badge.className='forma-selected-mark';badge.textContent='✓ Selecionado';card.querySelector('.exercise-card-top')?.append(badge);}
   else if(!chosen.has(id))mark?.remove();
  });
  const count=$('formaLibrarySelectionCount');
  if(count)count.textContent=chosen.size+' selecionado'+(chosen.size===1?'':'s');
 }finally{
  decoratingLibrary=false;
  if(libraryObserver&&host.isConnected)libraryObserver.observe(host,{childList:true,subtree:true});
 }
}
function listField(value){return Array.isArray(value)?value.join('\\n'):String(value||'')}
function openPersonalize(id){
 const x=all().find(a=>String(a.id)===String(id));if(!x)return;source=x;
 const current=api().getFocus?.(id)||x.focus||'';
 const muscles=['Peitoral','Costas','Ombros','Bíceps','Tríceps','Quadríceps','Posterior de coxa','Glúteos','Panturrilhas','Abdômen','Adutores','Antebraços','Trapézio','Lombar','Cardiorrespiratório','Mobilidade',x.muscle].filter(Boolean);
 const options=(values,current)=>[...new Set([...values,current].filter(Boolean))].map(v=>'<option value="'+esc(v)+'" '+(v===current?'selected':'')+'>'+esc(v)+'</option>').join('');
 const modal=document.createElement('div');modal.className='custom-modal open forma-personalize-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','fpDialogTitle');
 modal.innerHTML='<div class="custom-box forma-personalize-box forma-full-personalize"><header class="forma-editor-hero"><div class="forma-editor-icon">✎</div><div class="forma-editor-heading"><span class="eyebrow">BIBLIOTECA DE EXERCÍCIOS</span><h2 id="fpDialogTitle">Personalizar exercício</h2><p>Atualize o cadastro completo. As alterações serão usadas nas fichas, filtros e recomendações futuras.</p><div class="forma-editor-current">'+esc(x.name)+'</div></div><button class="mini-btn" data-close aria-label="Fechar">×</button></header>'+
 '<div class="forma-editor-content"><section class="forma-editor-card"><div class="forma-editor-section-head"><span class="forma-editor-step">01</span><div><h3>Identificação</h3><p>Nome e classificação do movimento</p></div></div><div class="forma-personalize-grid"><label class="wide">Nome do exercício<input id="fpName" maxlength="100" value="'+esc(x.name)+'"></label><label>Categoria na Biblioteca<select id="fpCategory">'+cats.map(v=>'<option value="'+v[0]+'" '+(x.libraryCategory===v[0]?'selected':'')+'>'+v[1]+'</option>').join('')+'</select></label><label>Tipo de exercício<select id="fpType">'+options(['Composto','Isolado','Cardiorrespiratório','Mobilidade'],x.type||'Composto')+'</select></label></div></section>'+
 '<section class="forma-editor-card"><div class="forma-editor-section-head"><span class="forma-editor-step">02</span><div><h3>Classificação muscular e técnica</h3><p>Dados usados para organizar e recomendar exercícios</p></div></div><div class="forma-personalize-grid"><label>Grupo muscular principal<input id="fpMuscle" list="fpMuscleOptions" value="'+esc(x.muscle||'')+'"><datalist id="fpMuscleOptions">'+options(muscles,x.muscle)+'</datalist></label><label>Foco muscular específico<input id="fpFocus" value="'+esc(current)+'" maxlength="160" placeholder="Ex.: deltoide lateral"></label><label class="wide">Grupos musculares secundários<input id="fpSecondary" value="'+esc((x.secondary||[]).join(', '))+'" placeholder="Separe os grupos por vírgula"></label><label>Equipamento<input id="fpEquipment" value="'+esc(x.equipment||'')+'" placeholder="Ex.: halteres, polia"></label><label>Nível de dificuldade<select id="fpLevel">'+options(['Iniciante','Intermediário','Avançado'],x.level||'Intermediário')+'</select></label><label class="wide">Padrão de movimento<input id="fpPattern" value="'+esc(x.pattern||'')+'" maxlength="160" placeholder="Ex.: empurrar horizontal"></label></div></section>'+
 '<section class="forma-editor-card"><div class="forma-editor-section-head"><span class="forma-editor-step">03</span><div><h3>Orientações da execução</h3><p>Instruções e cuidados apresentados na ficha técnica</p></div></div><div class="forma-editor-textareas"><label class="forma-personalize-wide">Instruções passo a passo<textarea id="fpTips" rows="4" placeholder="Uma orientação por linha">'+esc(listField(x.tips))+'</textarea><small>Use uma linha para cada etapa da execução.</small></label><label class="forma-personalize-wide">Erros comuns e cuidados<textarea id="fpErrors" rows="4" placeholder="Um erro ou cuidado por linha">'+esc(listField(x.errors))+'</textarea><small>Inclua alertas técnicos relevantes e erros que devem ser evitados.</small></label></div></section>'+
 '<section class="forma-editor-card"><div class="forma-editor-section-head"><span class="forma-editor-step">04</span><div><h3>Exercícios alternativos</h3><p>Movimentos que podem substituir este exercício</p></div></div><label class="forma-personalize-wide">IDs dos exercícios alternativos<textarea id="fpAlternatives" rows="3" placeholder="Um ID por linha">'+esc(listField(x.alternatives))+'</textarea><small>Informe um identificador por linha. Deixe em branco se não houver alternativas definidas.</small></label></section></div>'+
 '<footer class="forma-editor-footer"><div class="forma-editor-footer-note"><strong>Cadastro permanente</strong><span>Históricos e fichas já registrados serão preservados.</span></div><div class="forma-modal-actions"><button class="btn secondary" data-close>Cancelar</button><button class="btn" id="formaPersonalizeSave">Salvar alterações</button></div></footer></div>';
 document.body.append(modal);modal.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>modal.remove());modal.addEventListener('click',e=>{if(e.target===modal)modal.remove()});
 modal.querySelector('#formaPersonalizeSave').onclick=()=>{
  const lines=id=>modal.querySelector('#'+id).value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
  const edit={name:modal.querySelector('#fpName').value.trim(),category:modal.querySelector('#fpCategory').value,muscle:modal.querySelector('#fpMuscle').value.trim(),focus:modal.querySelector('#fpFocus').value.trim(),secondary:modal.querySelector('#fpSecondary').value.split(',').map(v=>v.trim()).filter(Boolean),equipment:modal.querySelector('#fpEquipment').value.trim(),type:modal.querySelector('#fpType').value,level:modal.querySelector('#fpLevel').value,pattern:modal.querySelector('#fpPattern').value.trim(),tips:lines('fpTips'),errors:lines('fpErrors'),alternatives:lines('fpAlternatives')};
  if(!edit.name||!edit.muscle||!edit.focus||!edit.pattern){alert('Preencha nome, grupo muscular, foco e padrão de movimento.');return;}
  if(!api().updateCatalogExercise?.(id,edit)){alert('Não foi possível salvar a ficha completa. Seus dados anteriores foram preservados.');return;}
  modal.remove();decorate();
 };
}
function detail(id){
 source=all().find(x=>String(x.id)===String(id));if(!source)return;api().openDetail(id);
 const body=$('exerciseDetailBody');
 body.querySelector('.detail-focus-editor')?.remove();
 body.querySelectorAll('.catalog-edit-section').forEach(x=>x.remove());
 body.querySelectorAll('input,select,textarea').forEach(x=>x.disabled=true);
 $('detailAddToDraft').hidden=true;$('detailFindReplacement').hidden=true;$('detailCloseBottom').textContent='Fechar';
 $('formaDetailActions')?.remove();
 const box=document.createElement('div');box.id='formaDetailActions';box.className='forma-detail-actions';
 box.innerHTML='<div class="forma-detail-action-grid"><button type="button" class="btn" id="formaSelectExercise">Selecionar exercício</button><button type="button" class="btn secondary" id="formaDetailAlternatives">Encontrar substitutos</button></div><p class="custom-note">Esta ficha é somente para consulta. Para alterar o cadastro, use Personalizar na Biblioteca.</p>';
 body.append(box);
 $('formaSelectExercise').onclick=()=>openExerciseConfig(source.id);
 $('formaDetailAlternatives').onclick=()=>openAlternatives(source.id);
}

function openExerciseConfig(id){
 const x=all().find(a=>String(a.id)===String(id));if(!x)return;closeAlt();api().closeDetail();detailReturn=null;configId=String(id);let entry=selected().find(a=>String(a.id)===configId);entry=entry?JSON.parse(JSON.stringify(entry)):makeEntry(x);
 const m=document.createElement('div');m.className='custom-modal open forma-config-modal';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');
 m.innerHTML='<div class="custom-box forma-config-box forma-plan-exercise-editor"><header class="forma-editor-hero"><div class="forma-editor-icon">＋</div><div class="forma-editor-heading"><span class="eyebrow">MONTAGEM DO NOVO PLANO</span><h2>Configurar exercício</h2><p>Defina como este movimento será executado dentro da ficha.</p><div class="forma-editor-current">'+esc(x.name)+'</div></div><button class="mini-btn" data-close aria-label="Fechar">×</button></header>'+
 '<div class="forma-editor-content"><section class="forma-editor-card"><div class="forma-editor-section-head"><span class="forma-editor-step">01</span><div><h3>Prescrição básica</h3><p>Volume, tipo de execução e intervalo</p></div></div><div class="forma-config-grid"><label>Séries<input id="fcSets" type="number" min="1" max="12" value="'+entry.sets+'"></label><label>Tipo de execução<select id="fcType"><option value="reps" '+(entry.executionType!=='time'?'selected':'')+'>Repetições</option><option value="time" '+(entry.executionType==='time'?'selected':'')+'>Por tempo</option></select></label><label id="fcValueLabel">'+(entry.executionType==='time'?'Duração':'Repetições')+'<div class="forma-config-inline"><input id="fcValue" type="number" min="1" max="3600" value="'+(entry.executionType==='time'?entry.durationSeconds:entry.reps)+'"><select id="fcUnit" '+(entry.executionType!=='time'?'hidden':'')+'><option value="seconds" '+(entry.durationUnit!=='minutes'?'selected':'')+'>Segundos</option><option value="minutes" '+(entry.durationUnit==='minutes'?'selected':'')+'>Minutos</option></select></div></label><label id="fcRestWrap">Descanso entre séries (s)<input id="fcRest" type="number" min="0" max="900" value="'+entry.restSeconds+'"></label></div></section>'+
 '<section class="forma-editor-card"><div class="forma-editor-section-head"><span class="forma-editor-step">02</span><div><h3>Método de treinamento</h3><p>Escolha a estrutura de execução deste exercício</p></div></div><div class="forma-config-grid"><label class="wide">Método<select id="fcMethod">'+methods.map(o=>'<option value="'+o[0]+'" '+(entry.method===o[0]?'selected':'')+'>'+o[1]+'</option>').join('')+'</select></label><div class="forma-method-description" id="fcMethodHelp" aria-live="polite"></div><label id="fcGroupWrap" class="wide" '+(!['superset','triset','giant_set'].includes(entry.method)?'hidden':'')+'>Vínculo do grupo<select id="fcGroup">'+ 'ABCDEFGH'.split('').map(g=>'<option value="'+g+'" '+(entry.groupId===g?'selected':'')+'>Grupo '+g+'</option>').join('')+'</select><small>Use o mesmo grupo nos exercícios que devem ser executados em sequência.</small></label><label id="fcRestRoundWrap" class="wide" '+(!['superset','triset','giant_set'].includes(entry.method)?'hidden':'')+'>Descanso após concluir o grupo (s)<input id="fcRestRound" type="number" min="0" max="900" value="'+entry.restAfterRound+'"></label><label id="fcRestPauseWrap" class="wide" '+(entry.method!=='rest_pause'?'hidden':'')+'>Pausa entre mini-séries (s)<input id="fcRestPause" type="number" min="0" max="120" value="'+entry.restBetweenStages+'"></label><label id="fcPrescriptionWrap" class="wide" '+(!['dropset','pyramid_up','pyramid_down','rest_pause'].includes(entry.method)?'hidden':'')+'>Etapas · repetições@carga (kg)<textarea id="fcPrescription" rows="3">'+esc(entry.prescriptionText||'')+'</textarea><small>Uma etapa por linha, por exemplo: 12@20. Informe uma etapa para cada série.</small></label></div></section></div>'+
 '<footer class="forma-editor-footer"><div class="forma-editor-footer-note"><strong>Configuração desta ficha</strong><span>Não altera o cadastro original do exercício.</span></div><div class="forma-modal-actions"><button class="btn secondary" data-close>Cancelar</button><button class="btn" id="fcConfirm">Adicionar à seleção</button></div></footer></div>'
 document.body.append(m);const close=()=>m.remove();m.querySelectorAll('[data-close]').forEach(b=>b.onclick=close);m.addEventListener('click',e=>{if(e.target===m)close()});
 const type=m.querySelector('#fcType'),method=m.querySelector('#fcMethod'),valueLabel=m.querySelector('#fcValueLabel'),unit=m.querySelector('#fcUnit');
 const sync=()=>{const timed=type.value==='time',group=['superset','triset','giant_set'].includes(method.value),intensity=['dropset','pyramid_up','pyramid_down','rest_pause'].includes(method.value);valueLabel.firstChild.textContent=timed?'Duração':'Repetições';unit.hidden=!timed;unit.parentElement.hidden=!timed;m.querySelector('#fcRestWrap').hidden=group;m.querySelector('#fcGroupWrap').hidden=!group;m.querySelector('#fcRestRoundWrap').hidden=!group;m.querySelector('#fcRestPauseWrap').hidden=method.value!=='rest_pause';m.querySelector('#fcPrescriptionWrap').hidden=!intensity;const help={none:'Execução convencional: configure séries, repetições ou duração e descanso entre séries.',superset:'Bi-set: associe exatamente dois exercícios ao mesmo grupo. O descanso ocorre após concluir os dois.',triset:'Tri-set: associe três exercícios ao mesmo grupo. O descanso ocorre após concluir os três.',giant_set:'Super-set: associe dois ou mais exercícios ao mesmo grupo para executar em sequência.',dropset:'Drop-set: informe uma etapa de repetições@carga para cada série, reduzindo a carga entre etapas.',pyramid_up:'Pirâmide crescente: informe repetições@carga por série, aumentando a carga progressivamente.',pyramid_down:'Pirâmide decrescente: informe repetições@carga por série, reduzindo a carga progressivamente.',rest_pause:'Rest-pause: informe as etapas de repetições@carga e configure a pausa curta entre mini-séries.'};m.querySelector('#fcMethodHelp').textContent=help[method.value]||'';};
 type.onchange=sync;method.onchange=sync;sync();
 m.querySelector('#fcConfirm').onclick=()=>{
  const timed=type.value==='time',methodValue=method.value,unitValue=unit.value,raw=Number(m.querySelector('#fcValue').value);
  const grouped=['superset','triset','giant_set'].includes(methodValue);const result={...entry,id:configId,name:x.name,muscle:x.muscle||'',sets:Number(m.querySelector('#fcSets').value),executionType:type.value,reps:timed?entry.reps:raw,durationSeconds:timed?Math.round(raw*(unitValue==='minutes'?60:1)):entry.durationSeconds,durationUnit:unitValue,restSeconds:grouped?0:Number(m.querySelector('#fcRest').value),method:methodValue,groupId:m.querySelector('#fcGroup').value,restAfterRound:Number(m.querySelector('#fcRestRound').value),restBetweenStages:Number(m.querySelector('#fcRestPause').value),prescriptionText:m.querySelector('#fcPrescription').value};
  if(!Number.isInteger(result.sets)||result.sets<1||result.sets>12||!Number.isFinite(raw)||raw<1||(!timed&&raw>100)||result.restSeconds<0||result.restSeconds>900){alert('Confira séries, repetições/duração e descanso.');return;}
  if(timed&&['superset','triset','giant_set','dropset','pyramid_up','pyramid_down','rest_pause'].includes(methodValue)){alert('Para exercícios por tempo, selecione o método tradicional.');return;}
  if(['dropset','pyramid_up','pyramid_down','rest_pause'].includes(methodValue)){const lines=result.prescriptionText.split(/[;\n]+/).map(v=>v.trim()).filter(Boolean);if(lines.length!==result.sets||lines.some(v=>!/^\d{1,3}\s*@\s*\d+(?:[.,]\d+)?$/.test(v))){alert('Informe uma etapa válida de repetições@carga para cada série.');return;}}
  const next=selected().filter(a=>String(a.id)!==configId);next.push(result);if(!persistSelection(next)){alert('Não foi possível salvar a seleção.');return;}close();api().closeDetail();
 };
}
function openAlternatives(id){
 altSource=all().find(x=>String(x.id)===String(id));if(!altSource)return;
 const linked=(altSource.alternatives||[]).map(v=>String(v));
 altItems=all().filter(x=>String(x.id)!==String(id)).map(x=>{const sameMuscle=x.muscle===altSource.muscle,samePattern=x.pattern===altSource.pattern,shared=[x.muscle,...(x.secondary||[])].filter(v=>v===altSource.muscle||(altSource.secondary||[]).includes(v));let score=(sameMuscle?55:0)+(samePattern?30:0)+(linked.includes(String(x.id))?15:0)+(shared.length?10:0);return{x,score,sameMuscle,samePattern}}).filter(o=>o.score>=45).sort((a,b)=>b.score-a.score).slice(0,16);
 const m=ensureAltModal();m.classList.add('open');m.setAttribute('aria-hidden','false');showAltList();
}
function ensureAltModal(){
 let m=$('formaAlternativeDialog');if(m)return m;
 m=document.createElement('div');m.id='formaAlternativeDialog';m.className='custom-modal forma-alternative-modal';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-hidden','true');
 m.innerHTML='<div class="custom-box forma-alternative-box"><header class="forma-modal-head"><div><span class="eyebrow">BIBLIOTECA DE MUSCULAÇÃO</span><h2 id="formaAltTitle">Exercícios alternativos</h2><p class="sub" id="formaAltSubtitle"></p></div><button class="mini-btn" id="formaAltClose" aria-label="Fechar">×</button></header><div id="formaAltList"></div><div id="formaAltCompare" hidden></div></div>';document.body.append(m);
 $('formaAltClose').onclick=()=>{if(!$('formaAltCompare').hidden)showAltList();else closeAlt()};
 $('formaAltList').onclick=e=>{const b=e.target.closest('[data-alt-id]');if(b)showAltCompare(b.dataset.altId)};
 $('formaAltCompare').onclick=e=>{const b=e.target.closest('[data-open-alt-detail]');if(!b)return;const id=b.dataset.openAltDetail;const card=b;b.classList.add('is-chosen');card.setAttribute('aria-pressed','true');setTimeout(()=>{closeAlt();detailReturn='compare';detail(id);$('exerciseDetailModal').style.zIndex='10070';},220);};
 m.addEventListener('click',e=>{if(e.target===m){if(!$('formaAltCompare').hidden)showAltList();else closeAlt()}});
 return m;
}
function showAltList(){
 $('formaAltTitle').textContent='Exercícios alternativos';$('formaAltSubtitle').textContent='Alternativas para '+altSource.name;$('formaAltList').hidden=false;$('formaAltCompare').hidden=true;
 $('formaAltList').innerHTML=altItems.length?altItems.map(o=>{const color=o.score>=85?'high':o.score>=65?'medium':'low',word=o.score>=85?'Alta':o.score>=65?'Moderada':'Parcial';return'<button class="forma-alternative-option" data-alt-id="'+esc(o.x.id)+'"><span class="forma-alt-copy"><strong>'+esc(o.x.name)+'</strong><small>'+esc(o.x.muscle)+' · '+esc(o.x.equipment)+' · '+esc(o.x.pattern)+'</small></span><span class="forma-alt-indicator '+color+'"><i></i>'+word+'</span><span aria-hidden="true">›</span></button>'}).join(''):'<p class="forma-alternative-empty">Não encontramos alternativas suficientemente próximas nos dados cadastrados.</p>';
}
function showAltCompare(id){
 activeAlt=altItems.find(o=>String(o.x.id)===String(id))?.x;if(!activeAlt)return;
 $('formaAltTitle').textContent='Comparação de exercícios';$('formaAltSubtitle').textContent='Compare os exercícios e escolha um dos quadros.';$('formaAltList').hidden=true;$('formaAltCompare').hidden=false;
 const cards=[altSource,activeAlt].map((x,i)=>'<button type="button" class="forma-compare-card" aria-pressed="false" data-open-alt-detail="'+esc(x.id)+'"><span class="forma-compare-card-label">'+(i?'ALTERNATIVA':'EXERCÍCIO ATUAL')+'</span><h3>'+esc(x.name)+'</h3><p><b>Grupo principal</b>'+esc(x.muscle||'Não informado')+'</p><p><b>Secundários</b>'+esc((x.secondary||[]).join(', ')||'Não informados')+'</p><p><b>Padrão de movimento</b>'+esc(x.pattern||'Não informado')+'</p><p><b>Equipamento</b>'+esc(x.equipment||'Não informado')+'</p><span class="forma-compare-open">Selecionar este exercício</span></button>').join('');
 const shared=[altSource.muscle,...(altSource.secondary||[])].filter(v=>v===activeAlt.muscle||(activeAlt.secondary||[]).includes(v));
 const score=altItems.find(o=>String(o.x.id)===String(id))?.score||0,grade=score>=85?'Alta':score>=65?'Moderada':'Parcial';
 $('formaAltCompare').innerHTML='<div class="forma-compare-columns">'+cards+'</div><div class="forma-compare-score"><strong>Compatibilidade '+grade+'</strong><p>'+ (shared.length?'Músculos em comum: '+esc([...new Set(shared)].join(', '))+'. ':'')+(altSource.pattern===activeAlt.pattern?'Padrão de movimento semelhante.':'Padrões de movimento diferentes.')+' A indicação é informativa e não garante equivalência biomecânica perfeita.</p></div><button type="button" class="btn ghost forma-alt-back" id="formaAltBack">← Voltar às alternativas</button>';
 $('formaAltBack').onclick=showAltList;
}
function closeAlt(){$('formaAlternativeDialog')?.classList.remove('open');$('formaAlternativeDialog')?.setAttribute('aria-hidden','true');}
function choosePlanDay(planId){
 const days=['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'].map((day,index)=>({day,index}));
 const m=document.createElement('div');m.className='custom-modal open forma-personalize-modal';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');
 m.innerHTML='<div class="custom-box forma-personalize-box"><header class="forma-modal-head"><div><span class="eyebrow">PLANO PERSONALIZADO</span><h2>Adicionar ao plano semanal</h2><p class="sub">Escolha o dia que receberá os exercícios.</p></div><button class="mini-btn" data-close>×</button></header><label>Dia de destino<select id="formaPlanTargetDay">'+days.map(d=>'<option value="'+d.index+'">'+esc(d.day)+(plans()[d.index]?' · '+esc(plans()[d.index].title||'Ficha existente'):' · Criar nova ficha')+'</option>').join('')+'</select></label><p class="custom-note">Se o dia ainda não tiver ficha, o FORMA criará uma automaticamente. Os exercícios existentes serão preservados.</p><footer class="forma-modal-actions"><button class="btn secondary" data-close>Cancelar</button><button class="btn" id="formaPlanTargetConfirm">Adicionar exercícios</button></footer></div>';
 document.body.append(m);m.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>m.remove());m.addEventListener('click',e=>{if(e.target===m)m.remove()});
 m.querySelector('#formaPlanTargetConfirm').onclick=()=>{const result=api().addCustomStrengthPlanToDay?.(planId,m.querySelector('#formaPlanTargetDay').value);if(!result?.ok){alert('Não foi possível adicionar o plano ao dia selecionado.');return;}m.remove();alert(result.added?result.added+' exercício(s) adicionado(s) à ficha semanal.':'Todos os exercícios desse plano já estavam presentes no dia selecionado.');};
}
function renderCustomPlans(){
 let host=$('formaCustomStrengthPlans');if(!host){host=document.createElement('section');host.id='formaCustomStrengthPlans';host.className='forma-custom-strength-plans';$('libraryStrengthSection')?.append(host)}
 const list=Array.isArray(state.customStrengthPlans)?state.customStrengthPlans:[];
 host.innerHTML='<div class="forma-custom-plans-head"><div><span class="eyebrow">SEUS TREINOS</span><h3>Planos personalizados</h3><p>Planos criados a partir dos exercícios selecionados na biblioteca.</p></div><span class="forma-custom-plan-count">'+list.length+'</span></div>'+(list.length?'<div class="forma-custom-plan-grid">'+list.map(p=>'<article class="forma-custom-plan-card"><div><strong>'+esc(p.title)+'</strong><p>'+esc(p.sub||'Plano independente')+'</p><small>'+(p.exercises||[]).length+' exercícios · '+(p.exercises||[]).reduce((n,x)=>n+Number(x.sets||0),0)+' séries</small></div><div class="forma-custom-plan-actions"><button type="button" class="btn secondary" data-add-weekly-plan="'+esc(p.id)+'">Adicionar ao plano semanal</button><button type="button" class="btn danger" data-delete-custom-plan="'+esc(p.id)+'">Excluir</button></div></article>').join('')+'</div>':'<p class="forma-custom-plans-empty">Seus planos criados aparecerão aqui.</p>');
}

function init(){
 if(!api()||!window.FORMAWorkoutBuilder||!$('libraryStrengthSection'))return;toolbar();ensureAltModal();
 const detailModal=$('exerciseDetailModal');detailModal.querySelector('.custom-actions').hidden=true;
 document.addEventListener('click',e=>{
  const d=e.target.closest('[data-ex-detail]');if(d){e.preventDefault();e.stopImmediatePropagation();detail(d.dataset.exDetail);return}
  const p=e.target.closest('[data-library-personalize]');if(p){e.preventDefault();e.stopImmediatePropagation();openPersonalize(p.dataset.libraryPersonalize);return}
  const fav=e.target.closest('[data-ex-fav]');if(fav)setTimeout(decorate,0);
 },true);
 libraryObserver=new MutationObserver(()=>{if(!decoratingLibrary)decorate();});libraryObserver.observe($('exerciseLibraryResults'),{childList:true,subtree:true});decorate();renderCustomPlans();$('formaCustomStrengthPlans')?.addEventListener('click',e=>{const b=e.target.closest('[data-add-weekly-plan]');if(b)choosePlanDay(b.dataset.addWeeklyPlan);const d=e.target.closest('[data-delete-custom-plan]');if(d){const id=d.dataset.deleteCustomPlan;if(!confirm('Excluir este plano personalizado? Esta ação não pode ser desfeita.'))return;const before=Array.isArray(state.customStrengthPlans)?state.customStrengthPlans:[];state.customStrengthPlans=before.filter(p=>String(p.id)!==String(id));if(!save()){state.customStrengthPlans=before;alert('Não foi possível excluir o plano.');return;}renderCustomPlans();}});
 const closeDetail=()=>{detailModal.style.zIndex='';if(detailReturn==='compare'){detailReturn=null;$('exerciseDetailModal').classList.remove('open');$('exerciseDetailModal').setAttribute('aria-hidden','true')}};
 $('closeExerciseDetail').addEventListener('click',closeDetail);$('detailCloseBottom').addEventListener('click',closeDetail);
 $('exerciseDetailModal').addEventListener('click',e=>{if(e.target===detailModal)closeDetail()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('formaAlternativeDialog')?.classList.contains('open')){if(!$('formaAltCompare').hidden)showAltList();else closeAlt()}}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
window.FORMAExerciseLibraryUI={refreshCustomPlans:renderCustomPlans,refreshSelection:decorate,clearSelection:()=>persistSelection([])};
})();
