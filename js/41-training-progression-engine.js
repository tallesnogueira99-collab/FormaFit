/* FORMA · motor determinístico de progressão de treinamento. */
(function(root){
 'use strict';
 if(root.FORMATrainingProgressionEngine)return;
 const round=(n,d=2)=>Math.round((Number(n)+Number.EPSILON)*10**d)/10**d;
 const finite=n=>Number.isFinite(Number(n));
 const normalizeLoadProgression=(raw)=>{
  if(!raw||typeof raw!=='object')return null;
  const mode=String(raw.mode||'unknown');
  if(!['fixed_increment','sequence','not_applicable','unknown'].includes(mode))return null;
  const base={mode,unit:String(raw.unit||'kg'),source:String(raw.source||'unverified'),confidence:['high','medium','low'].includes(raw.confidence)?raw.confidence:'low',notes:String(raw.notes||''),version:Number(raw.version)||1};
  if(mode==='fixed_increment'){
   const step=Number(raw.stepKg),start=Number(raw.startKg??0);
   if(!finite(step)||step<=0||!finite(start)||start<0)return null;
   return {...base,stepKg:round(step),startKg:round(start)};
  }
  if(mode==='sequence'){
   const values=Array.isArray(raw.weightsKg)?raw.weightsKg.map(Number):[];
   if(values.length<2||values.some(v=>!finite(v)||v<0)||values.some((v,i)=>i>0&&v<=values[i-1]))return null;
   return {...base,weightsKg:values.map(v=>round(v))};
  }
  return base;
 };
 const clean=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
 const defaultForEquipment=(equipment,name)=>{
  const e=clean(equipment),n=clean(name);
  if(/peso corporal|banco/.test(e))return {mode:'not_applicable',unit:'kg',source:'curated_reference',confidence:'medium',notes:'Exercício de peso corporal ou apoio. A progressão é feita por repetições, duração, variação ou carga adicional apropriada, não por uma torre de pesos padronizada.',version:1};
  if(/elastico/.test(e))return {mode:'not_applicable',unit:'kg',source:'curated_reference',confidence:'medium',notes:'A resistência elástica depende da faixa, do alongamento e da posição. Progrida pela faixa ou variação, sem presumir incremento linear em kg.',version:1};
  if(/polia|cabo/.test(e))return {mode:'fixed_increment',stepKg:2.5,startKg:2.5,unit:'kg',source:'library_reference',confidence:'medium',notes:'Incremento de referência. A torre e os microincrementos podem variar conforme fabricante e academia.',version:1};
  if(/maquina/.test(e)&&!/smith/.test(n))return {mode:'fixed_increment',stepKg:5,startKg:5,unit:'kg',source:'library_reference',confidence:'low',notes:'Incremento de referência para máquinas com torre de pesos; confirme a graduação do equipamento utilizado.',version:1};
  if(/halteres/.test(e))return {mode:'unknown',unit:'kg',source:'unverified',confidence:'low',notes:'A sequência de halteres varia entre academias e faixas de peso. O FORMA acompanha a progressão por repetições sem presumir um halter intermediário disponível.',version:1};
  return {mode:'unknown',unit:'kg',source:'unverified',confidence:'low',notes:'A progressão de carga depende do equipamento específico ou de carga adicional. O sistema acompanha repetições sem presumir pesos disponíveis.',version:1};
 };
 const describeLoadProgression=(raw)=>{
  const p=normalizeLoadProgression(raw);
  if(!p||p.mode==='unknown')return 'Incremento ainda não confirmado';
  if(p.mode==='not_applicable')return 'Progressão por repetições, duração ou variação';
  if(p.mode==='fixed_increment')return (p.source==='library_reference'?'Incremento de referência: ':'Incremento: ')+p.stepKg.toLocaleString('pt-BR')+' kg';
  return 'Sequência específica de cargas';
 };
 const nextAvailableLoad=(current,raw)=>{
  const p=normalizeLoadProgression(raw),value=Number(current);
  if(!p||!finite(value)||value<0)return null;
  if(p.mode==='fixed_increment'){
   const start=Number(p.startKg)||0,step=Number(p.stepKg);
   const next=start+(Math.floor((value-start+1e-8)/step)+1)*step;
   return round(next);
  }
  if(p.mode==='sequence')return p.weightsKg.find(v=>v>value+1e-8)??null;
  return null;
 };
 const parseRange=value=>{
  const s=String(value||'').toLocaleLowerCase('pt-BR');
  const nums=(s.match(/\d+(?:[.,]\d+)?/g)||[]).map(v=>Number(v.replace(',','.')));
  if(!nums.length)return {min:8,max:12};
  if(/seg(?:undo)?s?|tempo|\bs\b/.test(s))return {min:nums[0],max:nums[1]??nums[0],unit:'seconds'};
  return {min:Math.max(1,Math.round(nums[0])),max:Math.max(1,Math.round(nums[1]??nums[0])),unit:'reps'};
 };
 const maxOf=(sets,key)=>Math.max(0,...sets.map(s=>Number(s?.[key])||0));
 const minOf=(sets,key)=>Math.min(...sets.map(s=>Number(s?.[key])||0));
 const estimate1RM=(weight,reps)=>finite(weight)&&finite(reps)&&Number(weight)>0&&Number(reps)>0&&Number(reps)<=12?round(Number(weight)*(1+Number(reps)/30),1):null;
 function analyze(input){
  const x=input||{},name=String(x.name||'este exercício'),records=(Array.isArray(x.records)?x.records:[]).filter(r=>Array.isArray(r?.sets)&&r.sets.some(s=>s&&s.completed!==false)).slice(-6);
  const range=parseRange(x.prescription),planned=Math.max(1,Math.min(12,Number(x.plannedSets)||3)),mode=String(x.executionType||'reps');
  const empty=(kind,title,reason,extra={})=>({kind,title,reason,records:records.length,confidence:'low',...extra});
  if(records.length<2)return empty('none','Construindo sua referência','Ainda preciso de pelo menos duas sessões válidas para sugerir uma progressão com mais segurança.');
  const latest=records[records.length-1],previous=records[records.length-2],sets=latest.sets.filter(s=>s&&s.completed!==false),prevSets=previous.sets.filter(s=>s&&s.completed!==false);
  const recordTypes=records.map(r=>r.sets.some(s=>s.executionType==='time'||Number(s.actualDurationSeconds)>0||Number(s.durationSeconds)>0)?'time':'reps');
  if(recordTypes.some(v=>v!==recordTypes[0])||(x.executionType&&recordTypes[0]!==x.executionType))return empty('hold','Tipo de execução alterado','O exercício mudou entre execução por tempo e por repetições. Aguarde sessões comparáveis antes de receber uma recomendação.',{confidence:'low'});
  const notes=records.slice(-2).map(r=>String(r.notes||r.log?.notes||'')).join(' ');
  if(/dor|desconfort|inc[oô]modo|les[aã]o/i.test(notes))return empty('hold','Priorize conforto e técnica','Há uma observação recente sobre dor ou desconforto. Não vou sugerir progressão de carga; reveja o exercício e procure orientação adequada se necessário.');
  const rpe=finite(latest.rpe)&&latest.rpe!==''?Number(latest.rpe):null;
  if(rpe!==null&&rpe>=9)return empty('hold','Mantenha a carga por enquanto','O esforço percebido recente foi elevado. Repita com execução controlada e reavalie antes de progredir.',{confidence:'medium'});
  const method=String(x.method||latest.method||'none'),recordMethods=records.map(r=>String(r.method||r.snapshot?.method||'none'));
  if((method!=='none'&&method!=='traditional')||recordMethods.some(v=>v!==method)||recordMethods.some(v=>v!=='none'&&v!=='traditional'))return empty('hold','Compare sessões equivalentes','O método ou a ordem de execução mudou entre as sessões. A recomendação automática ficará conservadora até haver exposições comparáveis.',{confidence:'low'});
  const orderValues=records.map(r=>r.snapshot?.index).filter(v=>Number.isFinite(Number(v))).map(Number);
  if(orderValues.length>1&&orderValues.some(v=>v!==orderValues[orderValues.length-1]))return empty('hold','Ordem do exercício alterada','A posição deste exercício no treino mudou. Compare algumas sessões na nova ordem antes de recomendar aumento de carga.',{confidence:'low'});
  const isTimed=mode==='time'||recordTypes[0]==='time';
  if(isTimed){
   const duration=s=>Number(s.actualDurationSeconds??s.durationSeconds??s.reps)||0;
   const current=sets.map(duration),prior=prevSets.map(duration),target=range.max;
   const enough=current.length>=planned,prevEnough=prior.length>=planned,targetDuration=Number(x.durationSeconds)>0?Number(x.durationSeconds):range.max;
   if(enough&&prevEnough&&current.every(v=>v>=targetDuration)&&prior.every(v=>v>=targetDuration)){
    const maxDuration=Math.max(...current);
    if(maxDuration>=90)return empty('hold','Considere uma variação mais difícil','Você já sustenta a duração-alvo. Em vez de aumentar indefinidamente o tempo, avalie uma variação mais desafiadora.',{confidence:'medium'});
    return empty('duration','Próxima meta: aumentar a duração', 'Você atingiu a duração prescrita em duas sessões. Experimente acrescentar 5 segundos por série, mantendo controle e conforto.',{durationSeconds:Math.min(90,Math.max(...current)+5),confidence:'medium'});
   }
   const best=Math.min(...current.filter(v=>v>0));
   return empty('duration_hold','Consolide a duração atual','Busque melhorar gradualmente o tempo das séries sem perder a qualidade da execução.',{durationSeconds:best||null,confidence:'medium'});
  }
  const valid=sets.filter(s=>finite(s.reps)&&Number(s.reps)>0&&finite(s.weight)&&Number(s.weight)>=0);
  if(!valid.length)return empty('none','Dados insuficientes','Não há séries concluídas com carga e repetições válidas.');
  const loads=valid.map(s=>Number(s.weight)),sameLoad=loads.every(v=>Math.abs(v-loads[0])<1e-6),currentLoad=Math.max(...loads),allAtTop=valid.length>=planned&&valid.every(s=>Number(s.reps)>=range.max);
  const priorValid=prevSets.filter(s=>finite(s.reps)&&Number(s.reps)>0&&finite(s.weight)&&Number(s.weight)>=0),priorAtTop=priorValid.length>=planned&&priorValid.every(s=>Number(s.reps)>=range.max)&&priorValid.every(s=>Math.abs(Number(s.weight)-Number(priorValid[0].weight))<1e-6);
  const priorLoad=priorValid.length?Number(priorValid[0].weight):null,sameLoadAcross=sameLoad&&priorAtTop&&priorLoad!==null&&Math.abs(priorLoad-currentLoad)<1e-6;
  const confidence=records.length>=4?'high':records.length>=3?'medium':'low';
  if(records.length>=3){
   const recent=records.slice(-3).map(r=>r.sets.filter(s=>s&&finite(s.reps)&&finite(s.weight)&&s.completed!==false));
   const loadsRecent=recent.map(a=>a.length?Math.max(...a.map(s=>Number(s.weight))):null);
   const repsRecent=recent.map(a=>a.length?a.reduce((sum,s)=>sum+Number(s.reps),0):null);
   const comparableLoad=loadsRecent.every(v=>v!==null&&Math.abs(v-loadsRecent[0])<1e-6);
   if(comparableLoad&&repsRecent.every(v=>v!==null)&&repsRecent[2]<repsRecent[1]&&repsRecent[1]<repsRecent[0])return empty('regression','Queda de desempenho em observação','O total de repetições caiu em exposições consecutivas com carga semelhante. Investigue recuperação, contexto e execução; não aumente a carga agora.',{confidence});
   if(comparableLoad&&repsRecent.every(v=>v!==null)&&repsRecent[2]<=repsRecent[1]&&repsRecent[1]<=repsRecent[0]&&Math.max(...recent[2].map(s=>Number(s.reps)))<range.max)
    return empty('plateau','Possível estagnação: investigue antes de mudar','Três exposições comparáveis não mostram avanço em repetições ou carga. Confira descanso, recuperação, técnica, volume e qualidade dos registros antes de alterar o plano.',{confidence});
  }
  if(allAtTop&&sameLoadAcross){
   const progression=normalizeLoadProgression(x.loadProgression);
   if(progression?.mode==='not_applicable')return empty('hold','Topo da faixa atingido','Este exercício não utiliza um incremento externo padronizado. Considere uma variação mais difícil ou carga adicional apropriada, sem comprometer a técnica.',{confidence:'medium',currentLoad});
   if(!progression||progression.mode==='unknown')return empty('hold','Faixa atingida; incremento não confirmado','Você alcançou o topo da faixa em duas sessões, mas a Biblioteca ainda não confirma o próximo incremento para este exercício. Acompanhe a evolução sem presumir um peso disponível.',{confidence:'low',currentLoad});
   const next=nextAvailableLoad(currentLoad,progression);
   if(!next)return empty('hold','Não há próximo incremento cadastrado','A sequência cadastrada não informa uma carga superior à atual. Continue consolidando o desempenho ou revise a informação da Biblioteca.',{confidence:'low',currentLoad});
   const jump=currentLoad>0?(next-currentLoad)/currentLoad*100:null,maxJump=finite(x.maxLoadIncreasePercent)&&Number(x.maxLoadIncreasePercent)>0?Number(x.maxLoadIncreasePercent):20;
   if(jump!==null&&jump>maxJump)return empty('hold','Próximo salto pode ser elevado','O próximo incremento cadastrado representa '+round(jump,1)+'% de aumento. Consolide o desempenho e considere microcarga se houver opção compatível.',{confidence:'medium',currentLoad,nextLoad:next,jumpPercent:round(jump,1)});
   return {kind:'load',title:'Próxima meta: testar '+next.toLocaleString('pt-BR')+' kg',reason:'Você atingiu o topo da faixa em duas sessões comparáveis. O próximo incremento indicado na Biblioteca é '+(next-currentLoad).toLocaleString('pt-BR')+' kg. Reavalie a técnica e permaneça dentro da faixa de repetições.'+(jump!==null&&jump>15?' O salto representa '+round(jump,1)+'%; faça uma tentativa conservadora e interrompa se a faixa ou a técnica não forem mantidas.':''),weight:next,reps:range.min,records:records.length,confidence:progression.confidence==='high'?confidence:(progression.confidence==='medium'?'medium':'low'),currentLoad,nextLoad:next,jumpPercent:jump===null?null:round(jump,1),loadSource:progression.source};
  }
  const reps=valid.map(s=>Number(s.reps)),minReps=Math.min(...reps),maxReps=Math.max(...reps);
  if(minReps<range.max){
   const target=Math.min(range.max,minReps+1);
   return {kind:'reps',title:'Próxima meta: buscar '+target+' repetições',reason:'Mantenha a carga atual e tente acrescentar uma repetição nas séries com menor resultado, sem perder a técnica. O esforço percebido é opcional.',weight:currentLoad,reps:target,records:records.length,confidence,currentLoad,estimated1RM:estimate1RM(currentLoad,maxReps)};
  }
  return empty('hold','Consolide o desempenho','Os registros ainda não sustentam uma mudança clara. Mantenha a execução e reavalie na próxima exposição.',{confidence,currentLoad});
 }
 root.FORMATrainingProgressionEngine={version:1,normalizeLoadProgression,defaultForEquipment,describeLoadProgression,nextAvailableLoad,parseRange,estimate1RM,analyze};
})(window);
