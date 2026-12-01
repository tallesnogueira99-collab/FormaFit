/* FORMA — núcleo puro da estrutura de treino. Compatível com Node e navegador. */
(function(root){
'use strict';
const INTENSITY = new Set(['dropset','rest_pause','pyramid_up','pyramid_down']);
const COMPOUND = new Set(['superset','triset','circuit']);
const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
function uid(prefix){
  const random = root.crypto && typeof root.crypto.randomUUID === 'function'
    ? root.crypto.randomUUID().replace(/-/g,'')
    : Date.now().toString(36) + Math.random().toString(36).slice(2,12);
  return String(prefix || 'item') + '_' + random;
}
function exerciseIdsForDay(dayIndex, exercises, existing){
  const ids = Array.isArray(existing) ? existing.slice(0, exercises.length) : [];
  while(ids.length < exercises.length) ids.push(uid('exercise'));
  return ids.map((id,index) => typeof id === 'string' && id ? id : uid('exercise'));
}
function methodFromLegacy(methods, dayIndex, exercise){
  const bucket = methods && methods[String(dayIndex)] || {};
  return bucket[norm(exercise && exercise[0])] || {type:'none'};
}
function parsePrescriptionText(value){
  const rows = String(value || '').split(/[;\n]+/).map(x=>x.trim()).filter(Boolean);
  return rows.map(row=>{
    const match = row.match(/^(\d{1,3})\s*@\s*(\d+(?:[.,]\d+)?)$/);
    if(!match) throw new Error('Use o formato repetições@carga, por exemplo 12@20.');
    const reps = Number(match[1]), weight = Number(match[2].replace(',','.'));
    if(!Number.isInteger(reps)||reps<1||reps>100||!Number.isFinite(weight)||weight<0) throw new Error('Confira repetições (1–100) e carga (zero ou mais).');
    return {reps,weight};
  });
}
function validatePrescriptions(type, rows){
  if(!INTENSITY.has(type)) return '';
  if(!Array.isArray(rows)||rows.length<2||rows.length>12) return 'Configure de 2 a 12 etapas.';
  for(let i=1;i<rows.length;i++){
    const prev=rows[i-1],next=rows[i];
    if(type==='dropset' && next.weight>=prev.weight) return 'No drop-set, cada etapa precisa reduzir a carga.';
    if(type==='pyramid_up' && (next.weight<=prev.weight || next.reps>prev.reps)) return 'Na pirâmide crescente, a carga deve subir e as repetições não podem aumentar.';
    if(type==='pyramid_down' && (next.weight>=prev.weight || next.reps<prev.reps)) return 'Na pirâmide decrescente, a carga deve cair e as repetições não podem diminuir.';
    if(type==='rest_pause' && Math.abs(next.weight-prev.weight)>0.001) return 'No rest-pause, mantenha a mesma carga nas mini-séries.';
  }
  return '';
}
function migrateLegacy(workouts, legacyMethods, previousStructure, previousIds){
  const idsByDay = {}, structureByDay = {};
  (workouts || []).forEach((workout,dayIndex)=>{
    const exercises = Array.isArray(workout && workout.ex) ? workout.ex : [];
    const ids = exerciseIdsForDay(dayIndex,exercises,previousIds && previousIds[String(dayIndex)]);
    idsByDay[String(dayIndex)] = ids;
    const validIds = new Set(ids);
    let items = Array.isArray(previousStructure && previousStructure[String(dayIndex)])
      ? previousStructure[String(dayIndex)].map(item=>({...item,components:Array.isArray(item.components)?item.components.slice():[]}))
      : null;
    if(!items){
      const rows = exercises.map((exercise,index)=>({exercise,index,id:ids[index],method:methodFromLegacy(legacyMethods,dayIndex,exercise)}));
      const groups = new Map();
      rows.forEach(row=>{
        const method=row.method||{};
        if(COMPOUND.has(method.type)&&method.groupId){
          const key=method.type+':'+String(method.groupId);
          if(!groups.has(key)) groups.set(key,[]);
          groups.get(key).push(row);
        }
      });
      const grouped = new Set();
      items=[];
      groups.forEach((members,key)=>{
        const type=members[0].method.type,expected=type==='superset'?2:type==='triset'?3:members.length;
        const seriesCounts=members.map(x=>parseInt(String(x.exercise && x.exercise[1] || '3'),10)||3);
        if(members.length!==expected || members.some(x=>x.method.type!==type) || seriesCounts.some(n=>n!==seriesCounts[0])) return;
        members.forEach(x=>grouped.add(x.index));
        const source=members[0].method||{};
        items.push({
          id:uid('block'),kind:'compound',structure:type,method:'none',
          components:members.map(x=>x.id),
          settings:{rounds:Math.max(1,Math.min(12,parseInt(String(xSets(members[0].exercise)),10)||3)),restBetweenExercises:0,restAfterRound:clamp(source.restAfterRound,0,900,90)}
        });
      });
      rows.forEach(row=>{
        if(grouped.has(row.index)) return;
        const method=row.method||{},type=INTENSITY.has(method.type)?method.type:'none';
        items.push({
          id:uid('item'),kind:'exercise',components:[row.id],method:type,
          prescriptions:Array.isArray(method.prescriptions)?method.prescriptions.map(p=>({reps:Number(p.reps),weight:Number(p.weight)})) : [],
          settings:{restBetweenStages:clamp(method.restBetweenStages,0,300,15)}
        });
      });
      items.sort((a,b)=>Math.min(...a.components.map(id=>ids.indexOf(id)))-Math.min(...b.components.map(id=>ids.indexOf(id))));
    }
    items = normalizeItems(items,ids,exercises);
    structureByDay[String(dayIndex)] = items;
  });
  return {structure:structureByDay,exerciseIds:idsByDay};
}
function xSets(exercise){ return exercise && exercise[1] || '3'; }
function clamp(value,min,max,fallback){
  const n=Number(value);
  return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;
}
function normalizeItems(items,ids,exercises){
  const valid = new Set(ids), used = new Set(), result=[];
  (items||[]).forEach(raw=>{
    if(!raw||typeof raw!=='object') return;
    const localSeen=new Set();
    const components=(Array.isArray(raw.components)?raw.components:[]).filter(id=>{if(!valid.has(id)||used.has(id)||localSeen.has(id))return false;localSeen.add(id);return true;});
    if(!components.length) return;
    components.forEach(id=>used.add(id));
    const compound=raw.kind==='compound'&&COMPOUND.has(raw.structure)&&components.length>1;
    if(compound){
      const invalidCount=raw.structure==='superset'?components.length!==2:raw.structure==='triset'?components.length!==3:raw.structure==='circuit'?components.length<3:false;
      if(invalidCount) {
        components.forEach(id=>result.push({id:uid('item'),kind:'exercise',components:[id],method:'none',prescriptions:[],settings:{}}));
        return;
      }
      result.push({
        id:typeof raw.id==='string'&&raw.id?raw.id:uid('block'),kind:'compound',
        structure:raw.structure,method:'none',components,
        settings:{rounds:clamp(raw.settings&&raw.settings.rounds,1,12,3),restBetweenExercises:clamp(raw.settings&&raw.settings.restBetweenExercises,0,300,0),restAfterRound:clamp(raw.settings&&raw.settings.restAfterRound,0,900,90)}
      });
    }else{
      const method=INTENSITY.has(raw.method)?raw.method:'none';
      const prescriptions=Array.isArray(raw.prescriptions)?raw.prescriptions.slice(0,12).map(p=>({reps:Number(p.reps),weight:Number(p.weight)})).filter(p=>Number.isInteger(p.reps)&&p.reps>=1&&p.reps<=100&&Number.isFinite(p.weight)&&p.weight>=0):[];
      result.push({id:typeof raw.id==='string'&&raw.id?raw.id:uid('item'),kind:'exercise',components:[components[0]],method,prescriptions,settings:{restBetweenStages:clamp(raw.settings&&raw.settings.restBetweenStages,0,300,15)}});
      components.slice(1).forEach(id=>result.push({id:uid('item'),kind:'exercise',components:[id],method:'none',prescriptions:[],settings:{}}));
    }
  });
  ids.forEach(id=>{if(!used.has(id)) result.push({id:uid('item'),kind:'exercise',components:[id],method:'none',prescriptions:[],settings:{}});});
  return result;
}
function itemForExercise(items,exerciseId){
  return (items||[]).find(item=>Array.isArray(item.components)&&item.components.includes(exerciseId))||null;
}
function snapshot(items,ids,exercises){
  const byId=new Map((ids||[]).map((id,index)=>[id,{id,index,name:exercises[index]&&exercises[index][0]||'',sets:exercises[index]&&exercises[index][1]||'',reps:exercises[index]&&exercises[index][2]||'',rest:exercises[index]&&exercises[index][3]||''}]));
  return (items||[]).map(item=>({...item,components:item.components.map(id=>({...byId.get(id)})).filter(Boolean)}));
}
const api={uid,norm,exerciseIdsForDay,parsePrescriptionText,validatePrescriptions,migrateLegacy,normalizeItems,itemForExercise,snapshot,INTENSITY:Array.from(INTENSITY),COMPOUND:Array.from(COMPOUND)};
root.FORMAWorkoutStructureCore=api;
if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
