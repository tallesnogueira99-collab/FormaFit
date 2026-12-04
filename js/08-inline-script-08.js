/* FORMA v89 — plano semanal e biblioteca de cardio */
(function(){
 const $=id=>document.getElementById(id);
 const dayNames=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
 const dayShort=['SEG','TER','QUA','QUI','SEX','SÁB','DOM'];
 const cardioCatalog=[
  {name:'Caminhada leve',type:'Caminhada',category:'steady',sub:'Contínuo · baixo impacto',duration:20,intensity:'Leve',effort:3,format:'continuous',impact:'Baixo impacto',desc:'Sessão confortável para movimentar o corpo em ritmo sustentável.'},
  {name:'Caminhada acelerada',type:'Caminhada',category:'outdoor',sub:'Contínuo · ao ar livre',duration:30,intensity:'Moderado',effort:5,format:'continuous',impact:'Baixo impacto',desc:'Aumente o ritmo mantendo a capacidade de conversar.'},
  {name:'Corrida contínua',type:'Corrida',category:'steady',sub:'Contínuo · corrida',duration:25,intensity:'Moderado',effort:5,format:'continuous',impact:'Alto impacto',desc:'Corrida em ritmo estável, ajustada ao seu condicionamento.'},
  {name:'Esteira intervalada',type:'Esteira',category:'interval',sub:'Intervalado · aparelho',duration:20,intensity:'Vigoroso',effort:7,format:'interval',workSeconds:60,recoverySeconds:90,impact:'Aparelhos',desc:'Alterne blocos de esforço e recuperação; ajuste a velocidade com segurança.'},
  {name:'Esteira contínua',type:'Esteira',category:'machine',sub:'Contínuo · aparelho',duration:25,intensity:'Moderado',effort:5,format:'continuous',impact:'Aparelhos',desc:'Ritmo constante com velocidade e inclinação ajustáveis.'},
  {name:'Bicicleta ergométrica',type:'Bicicleta ergométrica',category:'low',sub:'Contínuo · baixo impacto',duration:20,intensity:'Moderado',effort:5,format:'continuous',impact:'Baixo impacto',desc:'Pedale com resistência confortável e cadência controlada.'},
  {name:'Bicicleta intervalada',type:'Bicicleta ergométrica',category:'interval',sub:'Intervalado · aparelho',duration:20,intensity:'Vigoroso',effort:7,format:'interval',workSeconds:45,recoverySeconds:75,impact:'Aparelhos',desc:'Varie a resistência ou a cadência entre esforço e recuperação.'},
  {name:'Elíptico',type:'Elíptico',category:'low',sub:'Contínuo · baixo impacto',duration:20,intensity:'Moderado',effort:5,format:'continuous',impact:'Baixo impacto',desc:'Movimento contínuo com menor impacto articular.'},
  {name:'Escada',type:'Escada',category:'machine',sub:'Contínuo · aparelho',duration:12,intensity:'Moderado',effort:5,format:'continuous',impact:'Aparelhos',desc:'Mantenha postura estável e um ritmo que consiga sustentar.'},
  {name:'Remo ergométrico',type:'Remo',category:'machine',sub:'Contínuo · aparelho',duration:15,intensity:'Moderado',effort:5,format:'continuous',impact:'Aparelhos',desc:'Combine impulso das pernas e técnica controlada.'},
  {name:'Natação contínua',type:'Natação',category:'steady',sub:'Contínuo · aquático',duration:20,intensity:'Moderado',effort:5,format:'continuous',impact:'Baixo impacto',desc:'Nade em ritmo sustentável, respeitando sua técnica e segurança.'},
  {name:'Corda em intervalos',type:'Corda',category:'interval',sub:'Intervalado · alta intensidade',duration:12,intensity:'Vigoroso',effort:7,format:'interval',workSeconds:30,recoverySeconds:45,impact:'Alto impacto',desc:'Blocos curtos de corda alternados com recuperação.'},
  {name:'Pedalada ao ar livre',type:'Bicicleta ao ar livre',category:'outdoor',sub:'Contínuo · ao ar livre',duration:40,intensity:'Moderado',effort:5,format:'continuous',impact:'Baixo impacto',desc:'Planeje um percurso seguro e ajuste o ritmo às condições do trajeto.'},
  {name:'Corrida intervalada',type:'Corrida',category:'interval',sub:'Intervalado · corrida',duration:20,intensity:'Vigoroso',effort:7,format:'interval',workSeconds:60,recoverySeconds:90,impact:'Alto impacto',desc:'Alterne períodos de corrida mais intensa e recuperação leve.'},
  {name:'Caminhada progressiva',type:'Caminhada',planType:'progressive',impactLevel:'low',category:'progressive',sub:'Progressivo · baixo impacto',duration:24,intensity:'Moderado',effort:5,format:'progressive',impact:'Baixo impacto',desc:'Aumente gradualmente o esforço em blocos, sem precisar correr.'},
  {name:'Circuito cardiovascular de baixo impacto',type:'Cardio combinado',planType:'circuit',impactLevel:'low',category:'circuit',sub:'Circuito · aparelhos',duration:18,intensity:'Moderado',effort:5,format:'circuit',impact:'Baixo impacto',desc:'Alterne estações de bicicleta, elíptico e remo em blocos curtos.'}
 ];
 function toStructuredPlan(p){
  if(Number(p?.structureVersion)>=1&&Array.isArray(p.steps))return {...p,schemaVersion:2,structureVersion:2};
  const total=Math.max(60,Math.round((Number(p.duration)||20)*60)),type=p.type||'Caminhada',effort=Number(p.effort)||5,steps=[];
  if(p.format==='interval'){
   const warm=Math.min(300,Math.floor(total*.18)),cool=Math.min(300,Math.floor(total*.18)),main=Math.max(15,total-warm-cool);
   if(warm)steps.push({name:'Aquecimento',modality:type,durationSeconds:warm,targetRpe:Math.max(3,effort-2),parameters:{}});
   let remaining=main,cycle=1;const work=Math.max(15,Number(p.workSeconds)||60),recovery=Math.max(15,Number(p.recoverySeconds)||90);
   while(remaining>0){const w=Math.min(work,remaining);steps.push({name:'Esforço '+cycle,modality:type,durationSeconds:w,targetRpe:effort,parameters:{}});remaining-=w;if(remaining>0){const rest=Math.min(recovery,remaining);steps.push({name:'Recuperação '+cycle,modality:type,durationSeconds:rest,targetRpe:Math.max(3,effort-3),parameters:{}});remaining-=rest;}cycle++;}
   if(cool)steps.push({name:'Desaquecimento',modality:type,durationSeconds:cool,targetRpe:3,parameters:{}});
  }else if(p.format==='progressive'){
   const blocks=[.25,.25,.25,.25],names=['Adaptação','Progressão 1','Progressão 2','Ritmo final'];blocks.forEach((fraction,i)=>steps.push({name:names[i],modality:type,durationSeconds:Math.floor(total*fraction),targetRpe:Math.min(8,Math.max(3,effort-2+i)),parameters:{}}));
   const used=steps.reduce((n,s)=>n+s.durationSeconds,0);steps[steps.length-1].durationSeconds+=total-used;
  }else if(p.format==='circuit'){
   const stations=[['Bicicleta ergométrica','Estação 1'],['Elíptico','Estação 2'],['Remo','Estação 3']];stations.forEach(([modality,name])=>steps.push({name,modality,durationSeconds:Math.floor(total/3),targetRpe:effort,parameters:{}}));steps[2].durationSeconds+=total-steps.reduce((n,s)=>n+s.durationSeconds,0);
  }else steps.push({name:'Ritmo contínuo',modality:type,durationSeconds:total,targetRpe:effort,parameters:{}});
  return {...p,schemaVersion:2,structureVersion:2,protocol:p.format||'continuous',format:p.format||'continuous',steps};
 }
 let selectedDay=0;
 if(!state.cardioWeeklyPlan||typeof state.cardioWeeklyPlan!=='object')state.cardioWeeklyPlan={days:{},restDays:[]};
 const week=()=>state.cardioWeeklyPlan;
 function safeSave(){try{if(typeof save==='function')save();}catch(e){console.warn('Não foi possível salvar o plano semanal cardiovascular.',e)}}
 function esc(v){return typeof cardioEsc==='function'?cardioEsc(String(v??'')):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
 function dayItems(){week().days=week().days||{};week().days[selectedDay]=Array.isArray(week().days[selectedDay])?week().days[selectedDay]:[];return week().days[selectedDay]}
 function renderDays(){
  const root=$('cardioWeekdayTabs');if(!root)return;
  root.innerHTML=dayNames.map((name,i)=>{const count=(week().days?.[i]||[]).length,rest=(week().restDays||[]).includes(i);return `<button type="button" class="cardio-weekday-btn ${selectedDay===i?'active':''}" data-cardio-day="${i}" aria-pressed="${selectedDay===i}">${dayShort[i]}<small>${rest?'Descanso':count?count+' '+(count===1?'atividade':'ativ.'):'—'}</small></button>`}).join('');
  renderDayPlan();
 }
 function renderDayPlan(){
  const root=$('cardioDayPlan');if(!root)return;
  const items=dayItems(),rest=(week().restDays||[]).includes(selectedDay);
  if(!items.length){root.innerHTML=`<div class="cardio-empty">${rest?'Dia marcado como descanso. Você pode adicionar atividades mesmo assim.':'Nenhum exercício planejado para '+dayNames[selectedDay].toLowerCase()+'. Adicione uma configuração atual ou escolha um treino da biblioteca.'}</div>`;return;}
  root.innerHTML=items.map((p,i)=>`<article class="cardio-plan-exercise"><div><strong>${esc(p.name||p.type||'Treino cardiovascular')}</strong><small>${esc(p.type||'Cardio')} · ${p.format==='free'?'Livre':Math.round(Number(p.duration)||20)+' min'} · ${esc(p.intensity||'Moderado')} · ${esc(p.format==='interval'?'Intervalado':p.format==='free'?'Livre':'Contínuo')}</small></div><div class="cardio-plan-exercise-actions"><button class="btn secondary" type="button" data-week-use="${i}">Editar</button><button class="btn" type="button" data-week-start="${i}">▶ Iniciar</button><button class="btn ghost" type="button" data-week-remove="${i}" aria-label="Remover ${esc(p.name||p.type)}">Remover</button></div></article>`).join('');
 }
 function equipmentOf(p){
  const source=Array.isArray(p.steps)&&p.steps.length?p.steps.map(s=>s.modality):[p.type||p.modality||''];
  const map=v=>{const s=String(v||'').toLocaleLowerCase('pt-BR');if(/esteira/.test(s))return 'Esteira';if(/caminhada|corrida/.test(s))return 'Sem equipamento';if(/bicicleta ergométrica/.test(s))return 'Bicicleta ergométrica';if(/bicicleta ao ar livre/.test(s))return 'Bicicleta ao ar livre';if(/elíptico/.test(s))return 'Elíptico';if(/escada/.test(s))return 'Escada';if(/remo/.test(s))return 'Remo';if(/natação/.test(s))return 'Natação';if(/corda/.test(s))return 'Corda';if(/fitdance/.test(s))return 'FitDance';if(/outra/.test(s))return 'Outro';return 'Sem equipamento';};
  return [...new Set(source.map(map))];
 }
 function planKind(p){
  const raw=String(p.planType||p.trainingType||'').toLocaleLowerCase('pt-BR');
  if(/circuit/.test(raw))return 'circuit';if(/progress/.test(raw))return 'progressive';if(/interval|hiit/.test(raw))return 'interval';
  const names=(p.steps||[]).map(s=>String(s.name||'')).join(' ').toLocaleLowerCase('pt-BR');
  if(/circuit/.test(names))return 'circuit';if(/progress|rampa/.test(names))return 'progressive';if(/esforço|recupera|interval/.test(names)||p.format==='interval')return 'interval';
  return 'continuous';
 }
 function impactOf(p){
  const v=String(p.impactLevel||'').toLocaleLowerCase('pt-BR');if(/alto|high/.test(v))return 'high';if(/baixo|low/.test(v))return 'low';
  return /corrida|corda/i.test(String(p.type||'')+' '+(p.steps||[]).map(s=>s.modality).join(' '))?'high':'low';
 }
 function ensureLibraryControls(){
  const filters=document.querySelector('.cardio-library-filters');if(!filters||filters.dataset.v3Ready)return;filters.dataset.v3Ready='1';
  filters.innerHTML='<div class="cardio-library-search"><div class="field"><label for="cardioLibrarySearch">Buscar plano</label><input id="cardioLibrarySearch" type="search" placeholder="Buscar por nome ou modalidade"></div></div><div class="cardio-library-filter-grid"><div class="field"><label for="cardioLibraryCategory">Tipo</label><select id="cardioLibraryCategory"><option value="all">Todos</option><option value="continuous">Contínuo</option><option value="interval">Intervalado</option><option value="progressive">Progressivo</option><option value="circuit">Circuito</option></select></div><div class="field"><label for="cardioLibraryImpact">Impacto</label><select id="cardioLibraryImpact"><option value="all">Todos</option><option value="low">Baixo impacto</option><option value="high">Alto impacto</option></select></div><div class="field"><label for="cardioLibraryEquipment">Equipamento</label><select id="cardioLibraryEquipment"><option value="all">Todos os equipamentos</option></select><small class="cardio-filter-hint">Favoritos e mais utilizados aparecem primeiro.</small></div><div class="field"><label for="cardioLibraryStyle">Estilo</label><select id="cardioLibraryStyle"><option value="all">Todos</option><option value="standard">Padrão</option><option value="custom">Personalizado</option></select></div></div><div class="cardio-library-results-meta"><strong id="cardioLibraryCount">Planos</strong><span>Os filtros podem ser combinados.</span></div>';
  $('cardioLibrarySearch')?.addEventListener('input',renderLibrary);['cardioLibraryCategory','cardioLibraryImpact','cardioLibraryEquipment','cardioLibraryStyle'].forEach(id=>$(id)?.addEventListener('change',renderLibrary));
 }
 function equipmentOptions(){
  state.cardioEquipmentFavorites=Array.isArray(state.cardioEquipmentFavorites)?state.cardioEquipmentFavorites:[];state.cardioEquipmentUsage=state.cardioEquipmentUsage&&typeof state.cardioEquipmentUsage==='object'?state.cardioEquipmentUsage:{};
  const all=[...cardioCatalog,...(Array.isArray(state.cardioPlans)?state.cardioPlans:[])],values=[...new Set(all.flatMap(equipmentOf))];
  values.sort((a,b)=>Number(state.cardioEquipmentFavorites.includes(b))-Number(state.cardioEquipmentFavorites.includes(a))||(Number(state.cardioEquipmentUsage[b])||0)-(Number(state.cardioEquipmentUsage[a])||0)||a.localeCompare(b,'pt-BR'));
  const select=$('cardioLibraryEquipment'),current=select?.value||'all';if(!select)return;select.innerHTML='<option value="all">Todos os equipamentos</option>'+values.map(v=>'<option value="'+esc(v)+'">'+(state.cardioEquipmentFavorites.includes(v)?'★ ':'')+esc(v)+'</option>').join('');select.value=values.includes(current)?current:'all';
 }
 function renderLibrary(){
  const root=$('cardioLibraryGrid');if(!root)return;ensureLibraryControls();equipmentOptions();
  const kind=$('cardioLibraryCategory')?.value||'all',impact=$('cardioLibraryImpact')?.value||'all',equipment=$('cardioLibraryEquipment')?.value||'all',style=$('cardioLibraryStyle')?.value||'all',q=($('cardioLibrarySearch')?.value||'').trim().toLocaleLowerCase('pt-BR');
  const standards=cardioCatalog.map((p,i)=>({...p,_style:'standard',_kind:planKind(p),_impact:impactOf(p),_equipment:equipmentOf(p),_catalogIndex:i}));
  const customs=(Array.isArray(state.cardioPlans)?state.cardioPlans:[]).map(p=>({...p,_style:'custom',_kind:planKind(p),_impact:impactOf(p),_equipment:equipmentOf(p)}));
  const items=[...standards,...customs].filter(p=>(kind==='all'||p._kind===kind)&&(impact==='all'||p._impact===impact)&&(equipment==='all'||p._equipment.includes(equipment))&&(style==='all'||p._style===style)&&(!q||[p.name,p.type,p.sub,p.desc,...p._equipment].join(' ').toLocaleLowerCase('pt-BR').includes(q)));
  const count=$('cardioLibraryCount');if(count)count.textContent=items.length+' plano(s)';
  root.innerHTML=items.length?items.map(p=>{
   const custom=p._style==='custom',id=String(p.id||''),idx=p._catalogIndex,equip=p._equipment,kindLabel={continuous:'Contínuo',interval:'Intervalado',progressive:'Progressivo',circuit:'Circuito'}[p._kind],impactLabel=p._impact==='low'?'Baixo impacto':'Alto impacto',fav=equip[0]||'Sem equipamento';
   return '<article class="cardio-library-item '+(custom?'is-custom':'is-standard')+'"><div class="cardio-library-item-top"><span class="eyebrow">'+(custom?'PERSONALIZADO':'PADRÃO')+'</span><span class="cardio-library-kind">'+kindLabel+'</span></div><h4>'+esc(p.name||p.type||'Plano cardiovascular')+'</h4><p>'+esc(p.desc||p.description||'Plano cardiovascular salvo no seu perfil.')+'</p><p class="cardio-library-item-meta"><strong>'+(p.duration||Math.ceil((p.steps||[]).reduce((n,s)=>n+(Number(s.durationSeconds)||0),0)/60)||'—')+' min</strong> · '+impactLabel+' · '+esc(equip.join(', '))+'</p><div class="cardio-library-item-actions">'+(custom?'<button class="btn secondary" type="button" data-custom-edit="'+esc(id)+'">Editar</button><button class="btn secondary" type="button" data-custom-start="'+esc(id)+'">Iniciar</button>':'<button class="btn secondary" type="button" data-library-use="'+idx+'">Personalizar</button>')+'<button class="btn" type="button" data-library-add="'+(custom?'custom:'+esc(id):idx)+'">＋ Plano semanal</button></div><button type="button" class="cardio-equipment-fav" data-equipment-fav="'+esc(fav)+'" aria-pressed="'+String(state.cardioEquipmentFavorites.includes(fav))+'">'+(state.cardioEquipmentFavorites.includes(fav)?'★ Equipamento favorito':'☆ Favoritar equipamento')+'</button></article>';
  }).join(''):'<div class="cardio-empty">Nenhum plano corresponde a esses filtros. Tente remover um critério ou escolher outra modalidade.</div>';
 }
 function applyLibraryPlan(p){const plan=toStructuredPlan({...p,goal:'custom'});window.FORMA_CardioBuilder?.open(plan);$('cardioWorkspace')?.scrollIntoView({behavior:'smooth',block:'start'});}
 $('cardioWeekdayTabs')?.addEventListener('click',e=>{const b=e.target.closest('[data-cardio-day]');if(!b)return;selectedDay=Number(b.dataset.cardioDay);renderDays();});
 $('cardioAddCurrent')?.addEventListener('click',()=>{if(typeof getBuilder!=='function')return;const p=getBuilder();if(p.format!=='free'&&(!Number.isFinite(p.duration)||p.duration<5||p.duration>180)){alert('Escolha uma duração entre 5 e 180 minutos no configurador antes de adicionar.');return;}p.id='cardioweek_'+Date.now().toString(36);p.name=p.name||p.type||'Treino cardiovascular';dayItems().push({...p});week().restDays=(week().restDays||[]).filter(d=>d!==selectedDay);safeSave();renderDays();});
 $('cardioRestDay')?.addEventListener('click',()=>{week().restDays=week().restDays||[];if(week().restDays.includes(selectedDay))week().restDays=week().restDays.filter(d=>d!==selectedDay);else week().restDays.push(selectedDay);safeSave();renderDays();});
 $('cardioDayPlan')?.addEventListener('click',e=>{
  const use=e.target.closest('[data-week-use]'),start=e.target.closest('[data-week-start]'),del=e.target.closest('[data-week-remove]');
  if(use){const p=dayItems()[Number(use.dataset.weekUse)];if(Number(p?.structureVersion)>=1&&window.FORMA_CardioBuilder){window.FORMA_CardioBuilder.open(p);return;}if(p)applyLibraryPlan(p);return;}
  if(start){const p=dayItems()[Number(start.dataset.weekStart)];if(p&&typeof startSession==='function'){startSession(toStructuredPlan(p));$('cardioWorkspace')?.scrollIntoView({behavior:'smooth',block:'start'});}return;}
  if(del){const i=Number(del.dataset.weekRemove);if(Number.isInteger(i)&&confirm('Remover este exercício do plano semanal?')){dayItems().splice(i,1);safeSave();renderDays();}}
 });
 $('cardioLibraryGrid')?.addEventListener('click',e=>{
  const fav=e.target.closest('[data-equipment-fav]'),use=e.target.closest('[data-library-use]'),add=e.target.closest('[data-library-add]'),edit=e.target.closest('[data-custom-edit]'),start=e.target.closest('[data-custom-start]');
  if(fav){const name=fav.dataset.equipmentFav;state.cardioEquipmentFavorites=Array.isArray(state.cardioEquipmentFavorites)?state.cardioEquipmentFavorites:[];state.cardioEquipmentFavorites=state.cardioEquipmentFavorites.includes(name)?state.cardioEquipmentFavorites.filter(x=>x!==name):[...state.cardioEquipmentFavorites,name];safeSave();renderLibrary();return;}
  if(edit){const p=(state.cardioPlans||[]).find(x=>String(x.id)===edit.dataset.customEdit);if(p)window.FORMA_CardioBuilder?.open(p);return;}
  if(start){const p=(state.cardioPlans||[]).find(x=>String(x.id)===start.dataset.customStart);if(p)window.FORMA_CardioRuntime?.startSession?.(p);return;}
  if(use){const p=cardioCatalog[Number(use.dataset.libraryUse)];if(p){trackEquipment(p);applyLibraryPlan(p);}return;}
  if(add){const raw=add.dataset.libraryAdd,isCustom=raw.startsWith('custom:'),p=isCustom?(state.cardioPlans||[]).find(x=>String(x.id)===raw.slice(7)):cardioCatalog[Number(raw)];if(p)openAddPlanDialog(p,isCustom);}
 });
 function openAddPlanDialog(plan,isCustom){
  let modal=$('cardioAddPlanModal');
  if(!modal){modal=document.createElement('div');modal.id='cardioAddPlanModal';modal.className='cardio-add-plan-modal';modal.innerHTML='<section class="cardio-add-plan-dialog" role="dialog" aria-modal="true" aria-labelledby="cardioAddPlanTitle"><header><div><span class="eyebrow">BIBLIOTECA CARDIO</span><h3 id="cardioAddPlanTitle">Adicionar ao plano semanal</h3><p>Escolha o dia e decida se deseja personalizar antes de adicionar.</p></div><button type="button" data-add-close aria-label="Fechar">×</button></header><label>Dia da semana<select id="cardioAddPlanDay">'+dayNames.map((d,i)=>'<option value="'+i+'">'+d+'</option>').join('')+'</select></label><div class="cardio-add-plan-preview" id="cardioAddPlanPreview"></div><footer><button type="button" class="btn ghost" data-add-close>Cancelar</button><button type="button" class="btn secondary" id="cardioAddPlanCustomize">Personalizar antes</button><button type="button" class="btn" id="cardioAddPlanConfirm">Adicionar à semana</button></footer></section>';document.body.append(modal);modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('[data-add-close]'))modal.hidden=true;});}
  const day=$('cardioAddPlanDay');day.value=String(selectedDay);$('cardioAddPlanPreview').innerHTML='<strong>'+esc(plan.name||plan.type||'Plano cardiovascular')+'</strong><small>'+esc(plan.type||'Cardio')+' · '+(plan.duration||Math.ceil((plan.steps||[]).reduce((n,s)=>n+(Number(s.durationSeconds)||0),0)/60)||'—')+' min · '+(isCustom?'Personalizado':'Padrão')+'</small>';
  const clone=()=>JSON.parse(JSON.stringify(toStructuredPlan({...plan,goal:'custom'})));
  $('cardioAddPlanConfirm').onclick=()=>{const target=Number(day.value),copy=clone();copy.id='cardioweek_'+Date.now().toString(36);copy.libraryPlanId=isCustom?String(plan.id):undefined;copy.name=plan.name||plan.type||'Plano cardiovascular';dayItemsFor(target).push(copy);week().restDays=(week().restDays||[]).filter(d=>d!==target);trackEquipment(plan);safeSave();selectedDay=target;renderDays();modal.hidden=true;};
  $('cardioAddPlanCustomize').onclick=()=>{const target=Number(day.value),custom=clone();custom.id=isCustom?String(plan.id):undefined;custom.libraryPlanId=isCustom?String(plan.id):undefined;modal.hidden=true;window.FORMA_CardioBuilder?.open(custom);const assign=$('formaCardioAssignDay');if(assign)assign.value=String(target);};
  modal.hidden=false;
 } function dayItemsFor(day){week().days=week().days||{};week().days[day]=Array.isArray(week().days[day])?week().days[day]:[];return week().days[day];}
 function trackEquipment(p){state.cardioEquipmentUsage=state.cardioEquipmentUsage&&typeof state.cardioEquipmentUsage==='object'?state.cardioEquipmentUsage:{};equipmentOf(p).forEach(x=>state.cardioEquipmentUsage[x]=(Number(state.cardioEquipmentUsage[x])||0)+1);}

 if(state.cardioActiveSession){showLive();renderLive();if(state.cardioActiveSession.running){ensureTicker();requestCardioWakeLock();}}
 ensureLibraryControls();renderDays();renderLibrary();
  window.renderCardioLibrary=renderLibrary;window.FORMA_CardioWeekly={refresh:renderDays,refreshLibrary:renderLibrary};
})();
