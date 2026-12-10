/* FORMA · painel de recomendações da evolução do treinamento. */
(function(root){
 'use strict';
 if(root.FORMATrainingProgressionUI)return;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels={load:'Progressão de carga',reps:'Progressão de repetições',duration:'Progressão de duração',duration_hold:'Consolidação',plateau:'Possível estagnação',regression:'Queda de desempenho',hold:'Manter e reavaliar',monitor:'Monitoramento',none:'Acompanhamento'};
 const classes={load:'positive',reps:'positive',duration:'positive',plateau:'attention',regression:'attention',hold:'neutral',duration_hold:'neutral',none:'neutral'};
 function render(){
  const host=document.getElementById('trainingProgressionInsights');if(!host)return;
  const data=root.FORMAProgressionData,rows=data?.getRecommendations?.()||[],muscles=data?.getMuscleSummary?.()||[],fatigue=data?.getFatigueSignals?.(rows)||[];
  const actionable=rows.filter(x=>x.advice&&x.advice.kind!=='none');
  const counts={load:0,reps:0,duration:0,duration_hold:0,plateau:0,regression:0,hold:0,monitor:0};
  actionable.forEach(x=>{if(counts[x.advice.kind]!==undefined)counts[x.advice.kind]++;});
  const summary=[['Em evolução',counts.load+counts.reps+counts.duration],['Possíveis estagnações',counts.plateau],['Quedas em observação',counts.regression],['Manter/reavaliar',counts.hold+counts.duration_hold],['Em monitoramento',counts.monitor]];
  const cards=actionable.slice(0,8).map(x=>'<article class="forma-progression-item"><div class="forma-progression-item-head"><strong>'+esc(x.name)+'</strong><span class="forma-progression-tag '+(classes[x.advice.kind]||'neutral')+'">'+esc(labels[x.advice.kind]||'Acompanhamento')+'</span></div><p>'+esc(x.advice.title)+'</p><small>'+esc(x.advice.reason)+'</small><div class="forma-progression-meta">'+esc(x.day||'Treino')+' · '+(x.advice.records||0)+' sessão(ões) analisadas'+(x.advice.confidence?' · confiança '+esc(x.advice.confidence):'')+(x.advice.estimated1RM?' · e1RM estimada '+esc(x.advice.estimated1RM)+' kg':'')+'</div></article>').join('');
  host.innerHTML=(fatigue.length?'<section class="forma-fatigue-signals"><h4>Atenção à recuperação</h4><small>Indicador de desempenho, não diagnóstico de overtraining.</small>'+fatigue.map(f=>'<p><strong>'+esc(f.type==='general'?'Possível queda generalizada':'Possível queda localizada · '+f.muscle)+'</strong><br>'+esc(f.message)+'</p>').join('')+'</section>':'')+'<div class="forma-progression-summary">'+summary.map(x=>'<div><span>'+x[0]+'</span><strong>'+x[1]+'</strong></div>').join('')+'</div>'+(cards||'<p class="forma-progression-empty">As recomendações aparecerão após pelo menos duas sessões válidas de um exercício. O FORMA continuará registrando e exibindo sua evolução enquanto constrói essa referência.</p>')+'<section class="forma-muscle-load-summary"><h4>Distribuição muscular · últimos 30 dias</h4><p>Estimativa dos últimos 30 dias. Séries diretas e indiretas ficam separadas; para comparar tendências, a participação indireta recebe peso parcial de 0,5. É uma estimativa, não uma medida exata.</p>'+(muscles.length?'<div class="forma-muscle-load-list">'+muscles.map(m=>'<div class="forma-muscle-load-row"><strong>'+esc(m.muscle)+'</strong><span>'+m.directSets+' diretas · '+m.indirectSets+' indiretas</span><small>'+m.frequency+' sessão(ões) · '+m.exerciseCount+' exercício(s) · '+esc(m.trend)+'</small></div>').join('')+'</div>':'<small>Os dados por grupo muscular aparecerão quando houver sessões concluídas com exercícios identificados na Biblioteca.</small>')+'</section>';
 }
 root.FORMATrainingProgressionUI={render};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render,{once:true});else render();
})(window);
