/* FORMA — ciclos e revisões nutricionais.
   Usa o estado por perfil já persistido pelo núcleo do aplicativo.
   A análise é determinística e transparente: não simula diagnóstico clínico
   nem afirma usar IA generativa onde não existe integração segura no app. */
(function () {
  'use strict';
  if (window.__FORMA_NUTRITION_CYCLES_V1__) return;
  window.__FORMA_NUTRITION_CYCLES_V1__ = true;

  var DAY = 86400000;
  var $el = function (id) { return document.getElementById(id); };
  var iso = function (date) {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  };
  var parseDate = function (value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return null;
    var d = new Date(value + 'T12:00:00');
    return Number.isFinite(d.getTime()) ? d : null;
  };
  var addDays = function (value, amount) {
    var d = parseDate(value);
    if (!d) return '';
    d.setDate(d.getDate() + amount);
    return iso(d);
  };
  var safe = function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  };
  var fmt = function (value, digits) {
    if (value == null || !Number.isFinite(Number(value))) return '—';
    return Number(value).toLocaleString('pt-BR', { maximumFractionDigits: digits == null ? 1 : digits });
  };
  var fmtDate = function (value) {
    var d = parseDate(value);
    return d ? d.toLocaleDateString('pt-BR') : '—';
  };
  var numberOrNull = function (value) {
    if (value === null || value === undefined || String(value).trim() === '') return null;
    var n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  var metricValue = function (entry, key) {
    var aliases = { kcal: ['kcal', 'energy', 'calories'], protein: ['protein', 'proteins'], carbs: ['carbs', 'carbohydrates'], fat: ['fat', 'lipids'], fiber: ['fiber', 'fibre'] };
    var keys = aliases[key] || [key];
    for (var i = 0; i < keys.length; i++) {
      if (entry && Object.prototype.hasOwnProperty.call(entry, keys[i])) {
        var n = numberOrNull(entry[keys[i]]);
        if (n !== null) return n;
      }
    }
    return null;
  };
  var getFoodSnapshot = function (entry) {
    if (!entry) return {};
    if (entry.foodSnapshot && typeof entry.foodSnapshot === 'object') return entry.foodSnapshot;
    var db = typeof FOOD_DB !== 'undefined' && FOOD_DB ? FOOD_DB : {};
    if (entry.foodKey && db[entry.foodKey]) return db[entry.foodKey];
    if (entry.foodKey && state.customFoods && state.customFoods[entry.foodKey]) return state.customFoods[entry.foodKey];
    return {};
  };
  var cycleDates = function (start, end) {
    var a = parseDate(start), b = parseDate(end), out = [];
    if (!a || !b || a > b) return out;
    for (var d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) out.push(iso(d));
    return out;
  };
  var getEntries = function (start, end) {
    return (Array.isArray(state.foodEntries) ? state.foodEntries : []).filter(function (entry) {
      return entry && parseDate(entry.date) && entry.date >= start && entry.date <= end;
    });
  };
  var aggregateDays = function (start, end) {
    var entries = getEntries(start, end), byDate = {};
    entries.forEach(function (entry) {
      var key = entry.date;
      if (!byDate[key]) byDate[key] = { date: key, items: 0, sums: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }, counts: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }, names: [] };
      var day = byDate[key];
      day.items++;
      ['kcal', 'protein', 'carbs', 'fat'].forEach(function (metric) {
        var value = metricValue(entry, metric);
        if (value !== null) { day.sums[metric] += value; day.counts[metric]++; }
      });
      var snap = getFoodSnapshot(entry);
      var fiber = metricValue(entry, 'fiber');
      if (fiber === null) {
        var rawFiber = numberOrNull(snap.fiber), amountForFiber = numberOrNull(entry.amount), basisForFiber = numberOrNull(snap.basisAmount) || 100;
        if (rawFiber !== null && amountForFiber !== null) fiber = rawFiber * amountForFiber / basisForFiber;
      }
      if (fiber !== null) day.sums.fiber += fiber;
      if (fiber !== null) day.counts.fiber++;
      var name = String(entry.name || snap.name || entry.foodKey || '').trim();
      if (name && day.names.indexOf(name) === -1) day.names.push(name);
    });
    return cycleDates(start, end).map(function (date) {
      var day = byDate[date] || { date: date, items: 0, sums: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }, counts: { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }, names: [] };
      var metrics = {};
      Object.keys(day.sums).forEach(function (metric) {
        metrics[metric] = day.items > 0 && day.counts[metric] === day.items ? day.sums[metric] : null;
      });
      day.metrics = metrics;
      day.status = (state.nutritionDayStatus || {})[date] || 'unconfirmed';
      day.complete = day.status === 'complete' && day.items > 0;
      return day;
    });
  };
  var mean = function (days, key) {
    var values = days.map(function (day) { return day.metrics[key]; }).filter(function (v) { return v !== null && Number.isFinite(v); });
    return values.length ? values.reduce(function (sum, value) { return sum + value; }, 0) / values.length : null;
  };
  var latestWeight = function (start, end) {
    return (Array.isArray(state.progress) ? state.progress : []).filter(function (item) {
      return item && item.date >= start && item.date <= end && numberOrNull(item.weight) !== null;
    }).sort(function (a, b) { return a.date.localeCompare(b.date); });
  };
  var classifyTarget = function (value, target, lower, upper, unit) {
    if (value === null || !(target > 0)) return { status: 'insufficient', label: 'Dados insuficientes', detail: 'Não há registros completos ou meta configurada para esta comparação.' };
    var min = target * lower, max = target * upper;
    if (value >= min && value <= max) return { status: 'good', label: 'Dentro da faixa de planejamento', detail: 'Média de ' + fmt(value) + ' ' + unit + '; faixa de referência do seu plano: ' + fmt(min) + '–' + fmt(max) + ' ' + unit + '/dia.' };
    if (value < min) return { status: 'attention', label: 'Abaixo da faixa de planejamento', detail: 'Média de ' + fmt(value) + ' ' + unit + '; a faixa de referência do seu plano começa em ' + fmt(min) + ' ' + unit + '/dia.' };
    return { status: 'attention', label: 'Acima da faixa de planejamento', detail: 'Média de ' + fmt(value) + ' ' + unit + '; a faixa de referência do seu plano termina em ' + fmt(max) + ' ' + unit + '/dia.' };
  };
  var assess = function (cycle) {
    var start = cycle.startDate, end = cycle.endDate, days = aggregateDays(start, end);
    var recorded = days.filter(function (day) { return day.items > 0; });
    var complete = days.filter(function (day) { return day.complete; });
    var target = cycle.snapshot && cycle.snapshot.targets ? cycle.snapshot.targets : {};
    var kcal = mean(complete, 'kcal'), protein = mean(complete, 'protein'), carbs = mean(complete, 'carbs'), fat = mean(complete, 'fat'), fiber = mean(complete, 'fiber');
    var daysWithAllMacros = complete.filter(function (d) { return ['kcal', 'protein', 'carbs', 'fat'].every(function (k) { return d.metrics[k] !== null; }); }).length;
    var uniqueFoods = {};
    recorded.forEach(function (d) { d.names.forEach(function (name) { uniqueFoods[name.toLocaleLowerCase('pt-BR')] = name; }); });
    var weights = latestWeight(start, end), firstWeight = weights[0] || null, lastWeight = weights[weights.length - 1] || null;
    var weightDelta = firstWeight && lastWeight && firstWeight !== lastWeight ? Number(lastWeight.weight) - Number(firstWeight.weight) : null;
    var body = (Array.isArray(state.bioimpedance) ? state.bioimpedance : []).filter(function (x) { return x && x.date >= start && x.date <= end; }).sort(function (a, b) { return a.date.localeCompare(b.date); });
    var profile = cycle.snapshot && cycle.snapshot.profile ? cycle.snapshot.profile : (state.profileData || {});
    var weightNow = lastWeight ? Number(lastWeight.weight) : Number(profile.weight || cycle.snapshot && cycle.snapshot.weight || 0);
    var proteinTarget = numberOrNull(target.protein);
    if (proteinTarget === null && weightNow > 0 && (profile.goal === 'fatloss' || profile.goal === 'recomp' || profile.goal === 'muscle')) proteinTarget = weightNow * 1.4;
    var calorieAssessment = classifyTarget(kcal, numberOrNull(target.kcal), 0.90, 1.10, 'kcal');
    var proteinAssessment = classifyTarget(protein, proteinTarget, 0.90, 1.15, 'g');
    var carbsAssessment = classifyTarget(carbs, numberOrNull(target.carbs), 0.85, 1.15, 'g');
    var fatAssessment = classifyTarget(fat, numberOrNull(target.fat), 0.85, 1.15, 'g');
    var fiberAssessment = { status: 'insufficient', label: 'Dados insuficientes', detail: 'Não há dados de fibras completos em todos os registros dos dias confirmados.' };
    if (fiber !== null && kcal !== null && kcal > 0) {
      var fiberReference = kcal * 14 / 1000;
      fiberAssessment = fiber >= fiberReference ? { status: 'good', label: 'Compatível com a referência energética', detail: 'Média de ' + fmt(fiber) + ' g/dia; referência de 14 g por 1.000 kcal: aproximadamente ' + fmt(fiberReference) + ' g/dia.' } : { status: 'attention', label: 'Abaixo da referência energética', detail: 'Média de ' + fmt(fiber) + ' g/dia; referência de 14 g por 1.000 kcal: aproximadamente ' + fmt(fiberReference) + ' g/dia.' };
    }
    var confidence = complete.length >= 14 ? 'Boa' : complete.length >= 7 ? 'Moderada' : complete.length >= 4 ? 'Limitada' : 'Insuficiente';
    var micro = {}, microEntries = 0;
    getEntries(start, end).filter(function (entry) { return state.nutritionDayStatus && state.nutritionDayStatus[entry.date] === 'complete'; }).forEach(function (entry) {
      var snap = getFoodSnapshot(entry), micros = snap.micronutrients || snap.micros || {};
      var amount = numberOrNull(entry.amount), basis = numberOrNull(snap.basisAmount) || 100;
      if (entry.entryType === 'savedMeal' && Array.isArray(entry.components)) {
        entry.components.forEach(function (component) {
          var cs = component.foodSnapshot || component.snapshot || {};
          var cm = cs.micronutrients || cs.micros || {};
          var ca = numberOrNull(component.amount), cb = numberOrNull(cs.basisAmount) || 100;
          if (ca === null) return;
          Object.keys(cm).forEach(function (key) {
            var raw = cm[key], value = typeof raw === 'number' ? raw : raw && numberOrNull(raw.value != null ? raw.value : raw.amount);
            var unit = raw && typeof raw === 'object' ? String(raw.unit || raw.unidade || '') : '';
            if (value === null || value === undefined || !Number.isFinite(Number(value))) return;
            var id = key.toLocaleLowerCase('pt-BR');
            if (!micro[id]) micro[id] = { name: key, unit: unit, total: 0, records: 0 };
            if (unit && micro[id].unit && unit !== micro[id].unit) return;
            micro[id].total += Number(value) * ca / cb * (numberOrNull(entry.servings) || 1);
            micro[id].records++;
          });
        });
        if (Object.keys(micros).length) microEntries++;
        return;
      }
      if (amount === null || !Object.keys(micros).length) return;
      Object.keys(micros).forEach(function (key) {
        var raw = micros[key], value = typeof raw === 'number' ? raw : raw && numberOrNull(raw.value != null ? raw.value : raw.amount);
        var unit = raw && typeof raw === 'object' ? String(raw.unit || raw.unidade || '') : '';
        if (value === null || value === undefined || !Number.isFinite(Number(value))) return;
        var id = key.toLocaleLowerCase('pt-BR');
        if (!micro[id]) micro[id] = { name: key, unit: unit, total: 0, records: 0 };
        if (unit && micro[id].unit && unit !== micro[id].unit) return;
        micro[id].total += Number(value) * amount / basis;
        micro[id].records++;
      });
      microEntries++;
    });
    var sessions = (Array.isArray(state.sessionHistory) ? state.sessionHistory : []).filter(function (x) { return x && (String(x.date || x.startedAt || x.finishedAt || '').slice(0, 10) >= start) && (String(x.date || x.startedAt || x.finishedAt || '').slice(0, 10) <= end); }).length;
    var cardio = (Array.isArray(state.cardioSessions) ? state.cardioSessions : []).filter(function (x) { return x && String(x.date || x.startedAt || '').slice(0, 10) >= start && String(x.date || x.startedAt || '').slice(0, 10) <= end; }).length;
    var findings = [];
    if (complete.length < 4) findings.push({ type: 'info', title: 'Amostra alimentar pequena', text: 'Há ' + complete.length + ' dia(s) confirmado(s) como completos. A interpretação é preliminar; não trate dias sem confirmação como consumo zero.' });
    else if (complete.length < 7) findings.push({ type: 'info', title: 'Confiabilidade ainda limitada', text: 'A amostra tem ' + complete.length + ' dias completos. Uma janela maior e distribuída ao longo do ciclo dará mais segurança às tendências.' });
    if (calorieAssessment.status === 'attention') findings.push({ type: 'attention', title: 'Energia em relação ao planejamento', text: calorieAssessment.detail + ' Considere a tendência do peso, fome, rotina e completude dos registros antes de ajustar a meta.' });
    if (proteinAssessment.status === 'attention') findings.push({ type: 'attention', title: 'Proteína merece revisão', text: proteinAssessment.detail + ' Observe também a distribuição entre refeições e a variedade das fontes.' });
    if (fiberAssessment.status === 'attention') findings.push({ type: 'attention', title: 'Fibras merecem atenção', text: fiberAssessment.detail + ' Avalie a presença habitual de leguminosas, frutas, verduras, legumes e cereais integrais.' });
    if (!Object.keys(micro).length) findings.push({ type: 'info', title: 'Micronutrientes sem cobertura suficiente', text: 'Os registros atuais não permitem estimar adequadamente vitaminas e minerais. Isso não indica deficiência; indica ausência de dados nutricionais completos.' });
    if (weightDelta !== null) findings.push({ type: 'info', title: 'Tendência de peso', text: 'Entre a primeira e a última pesagem do ciclo, a variação registrada foi de ' + (weightDelta > 0 ? '+' : '') + fmt(weightDelta) + ' kg. Interprete junto à frequência das pesagens e às condições de medição.' });
    if (!findings.length) findings.push({ type: 'good', title: 'Sem alertas relevantes nos indicadores disponíveis', text: 'Os dados avaliados não apontaram desvios importantes em relação às faixas de planejamento utilizadas. Isso não substitui uma avaliação nutricional clínica.' });
    return {
      version: 1, generatedAt: new Date().toISOString(), reviewType: dateKey() < end ? 'preliminar' : 'final', period: { start: start, end: end, days: days.length },
      dataQuality: { recordedDays: recorded.length, completeDays: complete.length, daysWithAllMacros: daysWithAllMacros, confidence: confidence, uniqueFoods: Object.keys(uniqueFoods).length },
      averages: { kcal: kcal, protein: protein, carbs: carbs, fat: fat, fiber: fiber },
      targets: JSON.parse(JSON.stringify(target || {})),
      assessments: { energy: calorieAssessment, protein: proteinAssessment, carbohydrates: carbsAssessment, fat: fatAssessment, fiber: fiberAssessment },
      micronutrients: Object.keys(micro).map(function (key) { return micro[key]; }),
      body: { firstWeight: firstWeight ? Number(firstWeight.weight) : null, lastWeight: lastWeight ? Number(lastWeight.weight) : null, weightDelta: weightDelta, waistFirst: firstWeight && numberOrNull(firstWeight.waist) !== null ? Number(firstWeight.waist) : null, waistLast: lastWeight && numberOrNull(lastWeight.waist) !== null ? Number(lastWeight.waist) : null, compositionCount: body.length },
      activity: { strengthSessions: sessions, cardioSessions: cardio },
      findings: findings,
      limitations: [
        'As médias de macronutrientes usam somente dias confirmados como completos e registros em que todos os itens têm o nutriente informado.',
        'As faixas de calorias e macronutrientes comparam o consumo ao planejamento salvo no início do ciclo; não são limites clínicos de saúde.',
        'Micronutrientes são exibidos como ingestão estimada apenas quando há valores e unidades cadastrados; ausência de dados não significa deficiência.',
        'Peso, bioimpedância e atividade física são indicadores contextuais e não demonstram causalidade.'
      ]
    };
  };
  var createSnapshot = function () {
    var profile = state.profileData || {};
    var progress = (Array.isArray(state.progress) ? state.progress : []).slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    var latest = progress.length ? progress[progress.length - 1] : null;
    return {
      targets: JSON.parse(JSON.stringify(state.targets || {})),
      profile: { age: profile.age || null, sex: profile.sex || null, height: profile.height || null, goal: profile.goal || null, diet: profile.diet || null, activity: profile.activity || null },
      weight: latest && numberOrNull(latest.weight) !== null ? Number(latest.weight) : null,
      nutritionAssessment: JSON.parse(JSON.stringify(state.nutritionAssessment || null))
    };
  };
  var objectiveLabel = function (value) { return ({ fatloss: 'Perda de gordura', recomp: 'Recomposição corporal', muscle: 'Ganho de massa muscular', strength: 'Força e desempenho', maintenance: 'Manutenção', general: 'Saúde e organização alimentar' })[value] || 'Acompanhamento geral'; };
  var getActive = function () { return state.nutritionCycle && state.nutritionCycle.status === 'active' ? state.nutritionCycle : null; };
  var setStatus = function (date, status) {
    if (!parseDate(date)) return false;
    state.nutritionDayStatus = state.nutritionDayStatus || {};
    var previous = state.nutritionDayStatus[date];
    if (status === 'unconfirmed') delete state.nutritionDayStatus[date];
    else state.nutritionDayStatus[date] = status;
    if (save()) return true;
    if (previous === undefined) delete state.nutritionDayStatus[date]; else state.nutritionDayStatus[date] = previous;
    return false;
  };
  var startCycle = function (start, duration, objective) {
    if (getActive()) return { ok: false, message: 'Já existe um ciclo nutricional ativo.' };
    var startDate = start || dateKey(), days = Math.max(7, Math.min(120, Number(duration) || 28));
    if (!parseDate(startDate)) return { ok: false, message: 'Informe uma data inicial válida.' };
    var cycle = {
      id: 'nutrition_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
      status: 'active', createdAt: new Date().toISOString(), startDate: startDate,
      durationDays: days, endDate: addDays(startDate, days - 1), objective: objective || (state.profileData && state.profileData.goal) || 'general',
      snapshot: createSnapshot()
    };
    state.nutritionCycle = cycle;
    if (!save()) { state.nutritionCycle = null; return { ok: false, message: 'Não foi possível salvar o ciclo. Seus dados anteriores foram preservados.' }; }
    return { ok: true, cycle: cycle };
  };
  var finishCycle = function () {
    var cycle = getActive();
    if (!cycle) return { ok: false, message: 'Não há ciclo nutricional ativo.' };
    var report = assess(cycle);
    var archived = JSON.parse(JSON.stringify(cycle));
    archived.status = 'completed'; archived.finishedAt = new Date().toISOString(); archived.review = report;
    var history = Array.isArray(state.nutritionCycles) ? state.nutritionCycles.slice() : [];
    state.nutritionCycles = history.concat([archived]);
    state.nutritionCycle = null;
    if (!save()) { state.nutritionCycles = history; state.nutritionCycle = cycle; return { ok: false, message: 'Não foi possível arquivar a revisão. O ciclo continua ativo.' }; }
    return { ok: true, cycle: archived, report: report };
  };
  var renderFindings = function (findings) {
    return (findings || []).map(function (item) {
      return '<div class="nutrition-cycle-finding ' + safe(item.type) + '"><strong>' + safe(item.title) + '</strong><p>' + safe(item.text) + '</p></div>';
    }).join('');
  };
  var renderReport = function (cycle, report, host, allowReplan) {
    if (!host || !report) return;
    var a = report.assessments || {}, avg = report.averages || {}, quality = report.dataQuality || {}, body = report.body || {}, target = report.targets || {};
    var cards = [
      ['Energia', a.energy], ['Proteína', a.protein], ['Carboidratos', a.carbohydrates], ['Gorduras', a.fat], ['Fibras', a.fiber]
    ].map(function (pair) {
      var item = pair[1] || {};
      return '<div class="nutrition-cycle-assessment ' + safe(item.status || 'insufficient') + '"><span>' + safe(pair[0]) + '</span><strong>' + safe(item.label || 'Dados insuficientes') + '</strong><small>' + safe(item.detail || '') + '</small></div>';
    }).join('');
    var micros = (report.micronutrients || []).length ? (report.micronutrients || []).map(function (m) {
      return '<div class="nutrition-cycle-micro"><span>' + safe(m.name) + '</span><strong>' + fmt(report.dataQuality.completeDays ? m.total / report.dataQuality.completeDays : m.total, 2) + ' ' + safe(m.unit) + '/dia' + '</strong><small>' + m.records + ' registro(s) com dado disponível</small></div>';
    }).join('') : '<p class="progress-section-note">Não há cobertura suficiente de micronutrientes nos alimentos registrados para estimar ingestões neste ciclo.</p>';
    var bodyText = body.weightDelta === null ? 'Não há duas pesagens no período para estimar uma tendência.' : 'Variação entre a primeira e a última pesagem: <strong>' + (body.weightDelta > 0 ? '+' : '') + fmt(body.weightDelta) + ' kg</strong>.';
    host.innerHTML =
      '<div class="nutrition-cycle-report-head"><div><span class="eyebrow">' + (report.reviewType === 'preliminar' ? 'REVISÃO PRELIMINAR' : 'REVISÃO NUTRICIONAL') + ' · ' + safe(fmtDate(cycle.startDate)) + ' a ' + safe(fmtDate(cycle.endDate)) + '</span><h3>Revisão do ciclo</h3><p>Relatório estruturado a partir dos registros deste perfil. As classificações são interpretativas e contextualizadas.</p></div><span class="nutrition-cycle-confidence">' + safe(quality.confidence || 'Insuficiente') + ' confiabilidade</span></div>' +
      '<div class="nutrition-cycle-summary-grid"><div><strong>' + quality.completeDays + '</strong><span>dias confirmados completos</span></div><div><strong>' + quality.recordedDays + '</strong><span>dias com registros</span></div><div><strong>' + quality.uniqueFoods + '</strong><span>alimentos distintos</span></div><div><strong>' + (avg.kcal === null ? '—' : fmt(avg.kcal)) + '</strong><span>kcal/dia · dias completos</span></div></div>' +
      '<section class="nutrition-cycle-report-section"><h4>Adequação em relação ao planejamento</h4><p class="progress-section-note">As faixas abaixo descrevem alinhamento com suas metas registradas, não um diagnóstico de saúde nem um limite rígido diário.</p><div class="nutrition-cycle-assessments">' + cards + '</div></section>' +
      '<section class="nutrition-cycle-report-section"><h4>Qualidade e cobertura dos dados</h4><p>' + quality.daysWithAllMacros + ' dia(s) completo(s) tiveram todos os macronutrientes informados em todos os itens. A variedade registrada foi de ' + quality.uniqueFoods + ' alimento(s) distinto(s).</p><p>' + bodyText + '</p><p>' + report.activity.strengthSessions + ' sessão(ões) de musculação e ' + report.activity.cardioSessions + ' sessão(ões) de cardio identificadas no período.</p></section>' +
      '<section class="nutrition-cycle-report-section"><h4>Micronutrientes disponíveis</h4><div class="nutrition-cycle-micros">' + micros + '</div><p class="progress-section-note">Os valores são somatórios estimados dos dados cadastrados, não uma avaliação completa de adequação. Unidades e cobertura precisam estar corretas para interpretação.</p></section>' +
      '<section class="nutrition-cycle-report-section"><h4>Interpretação e pontos de atenção</h4><div class="nutrition-cycle-findings">' + renderFindings(report.findings) + '</div></section>' +
      (allowReplan ? '<section class="nutrition-cycle-report-section"><h4>Replanejamento para o próximo período</h4><p>Informe as metas que deseja adotar no próximo período. Os valores atuais aparecem como ponto de partida e nada será alterado até você confirmar.</p><div class="nutrition-cycle-form-grid nutrition-cycle-replan-grid"><div class="field"><label for="nutritionCycleTargetKcal">Calorias (kcal)</label><input id="nutritionCycleTargetKcal" type="number" min="800" max="6000" step="25" value="' + safe(target.kcal || '') + '"></div><div class="field"><label for="nutritionCycleTargetProtein">Proteínas (g)</label><input id="nutritionCycleTargetProtein" type="number" min="0" max="400" step="1" value="' + safe(target.protein || '') + '"></div><div class="field"><label for="nutritionCycleTargetCarbs">Carboidratos (g)</label><input id="nutritionCycleTargetCarbs" type="number" min="0" max="800" step="1" value="' + safe(target.carbs || '') + '"></div><div class="field"><label for="nutritionCycleTargetFat">Gorduras (g)</label><input id="nutritionCycleTargetFat" type="number" min="0" max="300" step="1" value="' + safe(target.fat || '') + '"></div></div><div class="nutrition-cycle-report-actions"><button type="button" class="btn" id="nutritionCycleApplyTargets">Salvar metas no planejamento</button></div><p class="nutrition-cycle-setup-status" id="nutritionCycleApplyTargetsStatus" role="status" aria-live="polite"></p></section>' : '') +
      '<details class="nutrition-cycle-limitations"><summary>Critérios e limitações desta revisão</summary><ul>' + report.limitations.map(function (line) { return '<li>' + safe(line) + '</li>'; }).join('') + '</ul></details>' +
      '<div class="nutrition-cycle-report-actions"><button type="button" class="btn" data-cycle-export="' + safe(cycle.id) + '">↓ Exportar revisão JSON</button></div>';
  };
  var renderHistory = function () {
    var host = $el('nutritionCycleHistory');
    if (!host) return;
    var history = Array.isArray(state.nutritionCycles) ? state.nutritionCycles.slice().reverse() : [];
    host.innerHTML = history.length ? '<div class="nutrition-cycle-history-list">' + history.map(function (cycle) {
      var review = cycle.review || {}, count = review.dataQuality ? review.dataQuality.completeDays : 0;
      return '<details class="nutrition-cycle-history-item"><summary><span><strong>' + safe(fmtDate(cycle.startDate)) + ' – ' + safe(fmtDate(cycle.endDate)) + '</strong><small>' + safe(cycle.objective || 'Objetivo não informado') + ' · ' + count + ' dia(s) completos</small></span><span class="nutrition-cycle-history-chevron">＋</span></summary><div class="nutrition-cycle-history-content" id="nutritionCycleHistory-' + safe(cycle.id) + '"></div></details>';
    }).join('') + '</div>' : '<p class="progress-section-note">Os ciclos concluídos e suas revisões aparecerão aqui.</p>';
    history.forEach(function (cycle) {
      var detail = $el('nutritionCycleHistory-' + cycle.id);
      if (detail) renderReport(cycle, cycle.review, detail);
    });
  };
  var render = function () {
    var dashboard = $el('nutritionCycleDashboard');
    if (!dashboard || typeof state === 'undefined') return;
    state.nutritionCycles = Array.isArray(state.nutritionCycles) ? state.nutritionCycles : [];
    state.nutritionDayStatus = state.nutritionDayStatus && typeof state.nutritionDayStatus === 'object' ? state.nutritionDayStatus : {};
    var cycle = getActive();
    if (!cycle) {
      dashboard.innerHTML = '<div class="nutrition-cycle-empty"><div><span class="eyebrow">ACOMPANHAMENTO LONGITUDINAL</span><h3>Comece um ciclo nutricional</h3><p>Defina um período para acompanhar sua alimentação, a qualidade dos registros e a evolução corporal. O diário atual continuará intacto.</p></div><button type="button" class="btn" id="nutritionCycleStartOpen">＋ Iniciar ciclo</button></div>';
    } else {
      var today = dateKey(), dates = cycleDates(cycle.startDate, cycle.endDate), elapsed = Math.max(0, Math.min(cycle.durationDays, Math.floor((parseDate(today) - parseDate(cycle.startDate)) / DAY) + 1)), completeCount = dates.filter(function (d) { return state.nutritionDayStatus[d] === 'complete' && getEntries(d, d).length > 0; }).length;
      var progress = Math.round(elapsed / Math.max(1, cycle.durationDays) * 100);
      var due = today >= cycle.endDate;
      dashboard.innerHTML = '<div class="nutrition-cycle-active"><div class="nutrition-cycle-active-head"><div><span class="eyebrow">CICLO NUTRICIONAL ATIVO</span><h3>' + safe(cycle.durationDays) + ' dias · ' + safe(objectiveLabel(cycle.objective)) + '</h3><p>' + safe(fmtDate(cycle.startDate)) + ' até ' + safe(fmtDate(cycle.endDate)) + '</p></div><span class="nutrition-cycle-state">' + (due ? 'Revisão prevista' : 'Em andamento') + '</span></div><div class="nutrition-cycle-progress-track"><i style="width:' + progress + '%"></i></div><div class="nutrition-cycle-progress-meta"><span>' + elapsed + ' de ' + cycle.durationDays + ' dias</span><span>' + completeCount + ' dias completos confirmados</span></div><div class="nutrition-cycle-active-actions"><button type="button" class="btn" id="nutritionCycleReviewNow">Encerrar e revisar ciclo</button></div><p class="progress-section-note">' + (due ? 'O período previsto terminou. Você pode revisar agora ou manter o ciclo ativo até concluir seus registros.' : 'A revisão pode ser feita antecipadamente; nesse caso, será identificada como parcial.') + '</p></div>';
    }
    var setup = $el('nutritionCycleSetup');
    if (setup) setup.hidden = true;
    var statusDate = $el('nutritionDayStatusDate');
    if (statusDate && !statusDate.value) statusDate.value = dateKey();
    var statusText = $el('nutritionDayStatusHint');
    if (statusText && statusDate) {
      var status = state.nutritionDayStatus[statusDate.value] || 'unconfirmed', count = getEntries(statusDate.value, statusDate.value).length;
      var statusSelect = $el('nutritionDayStatusValue'); if (statusSelect) statusSelect.value = status;
      statusText.textContent = count ? (status === 'complete' ? 'Dia confirmado como completo.' : status === 'partial' ? 'Dia marcado como parcial.' : count + ' registro(s), aguardando sua confirmação de completude.') : 'Nenhum alimento registrado nesta data. Não será tratada como consumo zero.';
    }
    renderHistory();
  };
  var renderSetup = function () {
    var box = $el('nutritionCycleSetup');
    if (!box) return;
    box.hidden = false;
    var start = $el('nutritionCycleStartDate'), duration = $el('nutritionCycleDuration'), objective = $el('nutritionCycleObjective');
    if (start && !start.value) start.value = dateKey();
    if (duration && !duration.value) duration.value = '28';
    if (objective && state.profileData && state.profileData.goal) objective.value = state.profileData.goal;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  var exportReview = function (cycleId) {
    var cycle = (state.nutritionCycles || []).find(function (item) { return item.id === cycleId; });
    if (!cycle || !cycle.review) return;
    var blob = new Blob([JSON.stringify({ app: 'FORMA', report: 'Revisão nutricional', cycle: cycle }, null, 2)], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob), anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'forma-revisao-nutricional-' + cycle.startDate + '-' + cycle.endDate + '.json';
    document.body.appendChild(anchor); anchor.click(); anchor.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  };
  var init = function () {
    if (typeof state === 'undefined' || typeof save !== 'function') return;
    state.nutritionCycles = Array.isArray(state.nutritionCycles) ? state.nutritionCycles : [];
    state.nutritionDayStatus = state.nutritionDayStatus && typeof state.nutritionDayStatus === 'object' ? state.nutritionDayStatus : {};
    document.addEventListener('click', function (event) {
      var target = event.target.closest('[id], [data-cycle-export]');
      if (!target) return;
      if (target.id === 'nutritionCycleStartOpen') renderSetup();
      if (target.id === 'nutritionCycleSetupCancel') { var box = $el('nutritionCycleSetup'); if (box) box.hidden = true; }
      if (target.id === 'nutritionCycleStartConfirm') {
        var result = startCycle($el('nutritionCycleStartDate') && $el('nutritionCycleStartDate').value, $el('nutritionCycleDuration') && $el('nutritionCycleDuration').value, $el('nutritionCycleObjective') && $el('nutritionCycleObjective').value);
        var status = $el('nutritionCycleSetupStatus');
        if (status) status.textContent = result.ok ? 'Ciclo iniciado e salvo neste perfil.' : result.message;
        if (result.ok) { render(); }
      }
      if (target.id === 'nutritionCycleReviewNow') {
        var ok = window.confirm('Encerrar este ciclo e gerar uma revisão com os dados registrados? O histórico será preservado e o ciclo não poderá ser reaberto.');
        if (!ok) return;
        var result = finishCycle();
        if (!result.ok) { window.alert(result.message); return; }
        render();
        var panel = $el('nutritionCycleReviewPanel');
        if (panel) { panel.hidden = false; renderReport(result.cycle, result.report, panel, true); panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      }
      if (target.id === 'nutritionCycleApplyTargets') {
        var ids = ['Kcal', 'Protein', 'Carbs', 'Fat'], keys = ['kcal', 'protein', 'carbs', 'fat'], next = {};
        for (var ti = 0; ti < ids.length; ti++) {
          var input = $el('nutritionCycleTarget' + ids[ti]), raw = input ? input.value : '';
          if (raw === '') { next[keys[ti]] = null; continue; }
          var value = Number(raw), max = [6000, 400, 800, 300][ti], min = ti === 0 ? 800 : 0;
          if (!Number.isFinite(value) || value < min || value > max) { window.alert('Confira os valores das metas antes de salvar.'); return; }
          next[keys[ti]] = value;
        }
        var previousTargets = JSON.parse(JSON.stringify(state.targets || {}));
        state.targets = Object.assign({}, previousTargets, next);
        var targetStatus = $el('nutritionCycleApplyTargetsStatus');
        if (save()) { if (targetStatus) targetStatus.textContent = 'Metas atualizadas no planejamento nutricional. O histórico do ciclo revisado permaneceu intacto.'; if (typeof renderNutritionOverview === 'function') renderNutritionOverview(); if (typeof renderNutritionProgress === 'function') renderNutritionProgress(); }
        else { state.targets = previousTargets; if (targetStatus) targetStatus.textContent = 'Não foi possível salvar as metas. Os valores anteriores foram restaurados.'; }
      }
      if (target.id === 'nutritionDayStatusSave') {
        var date = $el('nutritionDayStatusDate') && $el('nutritionDayStatusDate').value;
        var status = $el('nutritionDayStatusValue') && $el('nutritionDayStatusValue').value;
        if (status === 'complete' && !getEntries(date, date).length) { window.alert('Registre pelo menos um alimento antes de confirmar o dia como completo.'); return; }
        if (!setStatus(date, status)) { window.alert('Não foi possível salvar a confirmação do dia.'); return; }
        render();
      }
      if (target.matches('[data-cycle-export]')) exportReview(target.getAttribute('data-cycle-export'));
    });
    document.addEventListener('change', function (event) {
      if (event.target && event.target.id === 'nutritionDayStatusDate') render();
    });
    var originalRender = window.renderNutritionProgress;
    if (typeof originalRender === 'function' && !originalRender.__nutritionCycleWrapped) {
      var wrapped = function () { var result = originalRender.apply(this, arguments); render(); return result; };
      wrapped.__nutritionCycleWrapped = true;
      window.renderNutritionProgress = wrapped;
    }
    render();
  };

  window.formaNutritionCycleAPI = {
    aggregateDays: aggregateDays,
    assess: assess,
    classifyTarget: classifyTarget,
    startCycle: startCycle,
    finishCycle: finishCycle,
    render: render
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();