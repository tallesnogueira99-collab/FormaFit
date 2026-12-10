/* FORMA · painel de recomendações da evolução do treinamento. */
(function(root){
 'use strict';
 if(root.FORMATrainingProgressionUI)return;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const labels={load:'Progressão de carga',reps:'Progressão de repetições',duration:'Progressão de duração',duration_hold:'Consolidação',plateau:'Possível estagnação',regression:'Queda de desempenho',hold:'Manter e reavaliar',none:'Acompanhamento'};
 const classes={load:'positive',reps:'positive',duration:'positive',plateau:'attention',regression:'attention',hold:'neutral',duration_hold:'neutral',none:'neutral'};
 function render(){
  const host=document.getElementById('trainingProgressionInsights');if(!host)return;
  const rows=root.FORMAProgressionData?.getRecommendations?.()||[];
  const actionable=rows.filter(x=>x.advice&&x.advice.kind!=='none');
  const counts={load:0,reps:0,duration:0,plateau:0,regression:0,hold:0};
  actionable.forEach(x=>{if(counts[x.advice.kind]!==undefined)counts[x.advice.kind]++;});
  const summary=[['Em evolução',counts.load+counts.reps+counts.duration],['Possíveis estagnações',counts.plateau],['Quedas em observação',counts.regression],['Manter/reavaliar',counts.hold]];
  const cards=actionable.slice(0,8).map(x=>'<article class="forma-progression-item"><div class="forma-progression-item-head"><strong>'+esc(x.name)+'</strong><span class="forma-progression-tag '+(classes[x.advice.kind]||'neutral')+'">'+esc(labels[x.advice.kind]||'Acompanhamento')+'</span></div><p>'+esc(x.advice.title)+'</p><small>'+esc(x.advice.reason)+'</small><div class="forma-progression-meta">'+esc(x.day||'Treino')+' · '+(x.advice.records||0)+' sessão(ões) analisadas'+(x.advice.confidence?' · confiança '+esc(x.advice.confidence):'')+'</div></article>').join('');
  host.innerHTML='<div class="forma-progression-summary">'+summary.map(x=>'<div><span>'+x[0]+'</span><strong>'+x[1]+'</strong></div>').join('')+'</div>'+(cards||'<p class="forma-progression-empty">As recomendações aparecerão após pelo menos duas sessões válidas de um exercício. O FORMA continuará registrando e exibindo sua evolução enquanto constrói essa referência.</p>');
 }
 root.FORMATrainingProgressionUI={render};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render,{once:true});else render();
})(window);
