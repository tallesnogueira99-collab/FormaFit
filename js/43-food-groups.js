/* FORMA — agrupamento inteligente da Biblioteca de Nutrição.
 * Classificação conservadora: só agrupa famílias culinárias com sinais positivos.
 * Nunca altera alimentos, snapshots, totais ou chaves de registros existentes.
 */
(function () {
  'use strict';
  if (window.__FORMA_FOOD_GROUPS_V1__) return;
  window.__FORMA_FOOD_GROUPS_V1__ = true;

  var normalize = function (value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
  };
  var escapeHtml = function (value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
    });
  };
  var getCatalog = function () {
    var db = typeof FOOD_DB !== 'undefined' && FOOD_DB ? FOOD_DB : {};
    return Object.entries(db).filter(function (entry) {
      return entry[0].indexOf('history_') !== 0 && entry[1] && typeof entry[1].name === 'string';
    });
  };
  var taxonomies = [
    {
      id: 'vegetarian-burger', label: 'Hambúrguer vegetariano',
      patterns: [/hamburg(?:uer|ueres)/],
      positive: [/vegetarian/, /vegano/, /vegana/, /pts/, /proteina texturizada/, /soja/, /seitan/, /gluten/, /grao de bico/, /grao-de-bico/, /lentilha/, /ervilha/, /vegetal/, /plant based/],
      negative: [/bovino/, /carne bovina/, /frango/, /suino/, /porco/, /peixe/, /atum/, /peru/, /carne moida/]
    },
    {
      id: 'natural-yogurt', label: 'Iogurte natural',
      patterns: [/iogurte/],
      positive: [/natural/, /caseiro/, /integral/, /desnatado/, /semidesnatado/, /grego/],
      negative: [/bebida lactea/, /sobremesa lactea/, /sabor/, /morango/, /chocolate/, /frutas/]
    },
    {
      id: 'plant-drink', label: 'Bebida vegetal',
      patterns: [/(leite|bebida) (de )?(soja|aveia|amendoa|amendoim|coco|arroz|castanha)/],
      positive: [/soja/, /aveia/, /amendoa/, /amendoim/, /coco/, /arroz/, /castanha/],
      negative: [/leite de vaca/, /leite bovino/]
    },
    {
      id: 'tofu', label: 'Tofu',
      patterns: [/tofu/], positive: [/tofu/], negative: []
    },
    {
      id: 'vegetarian-sausage', label: 'Embutido vegetariano',
      patterns: [/(linguica|salsicha|mortadela|presunto)/],
      positive: [/vegetarian/, /vegano/, /vegana/, /soja/, /pts/, /proteina texturizada/, /vegetal/, /seitan/],
      negative: [/frango/, /suino/, /porco/, /bovino/, /carne/]
    }
  ];

  function classifyFood(key, food, overrides) {
    var forced = overrides && Object.prototype.hasOwnProperty.call(overrides, key) ? overrides[key] : undefined;
    if (forced === 'independent') return null;
    if (typeof forced === 'string' && forced.indexOf('group:') === 0) {
      var chosen = taxonomies.find(function (item) { return item.id === forced.slice(6); });
      return chosen ? { id: chosen.id, label: chosen.label, confidence: 'manual' } : null;
    }
    var source = [food && food.name, food && food.preparation, food && food.description, food && food.category, food && food.brand].join(' ');
    var text = normalize(source);
    for (var i = 0; i < taxonomies.length; i++) {
      var rule = taxonomies[i];
      if (!rule.patterns.some(function (pattern) { return pattern.test(text); })) continue;
      if (rule.negative.some(function (pattern) { return pattern.test(text); })) continue;
      var signals = rule.positive.filter(function (pattern) { return pattern.test(text); }).length;
      if (!signals) continue;
      return { id: rule.id, label: rule.label, confidence: signals >= 2 ? 'high' : 'supported' };
    }
    return null;
  }

  function buildGroups(catalog, overrides) {
    var groups = {};
    (catalog || []).forEach(function (entry) {
      var key = entry[0], food = entry[1], classification = classifyFood(key, food, overrides || {});
      if (!classification) return;
      if (!groups[classification.id]) groups[classification.id] = { id: classification.id, label: classification.label, items: [] };
      groups[classification.id].items.push({ key: key, food: food });
    });
    return Object.values(groups).filter(function (group) { return group.items.length >= 2; }).map(function (group) {
      group.items.sort(function (a, b) { return a.food.name.localeCompare(b.food.name, 'pt-BR'); });
      return group;
    });
  }

  function saveOverride(key, value) {
    if (typeof state === 'undefined' || !key) return false;
    state.foodGroupOverrides = state.foodGroupOverrides && typeof state.foodGroupOverrides === 'object' ? state.foodGroupOverrides : {};
    var previous = Object.assign({}, state.foodGroupOverrides);
    if (value) state.foodGroupOverrides[key] = value;
    else delete state.foodGroupOverrides[key];
    if (typeof save === 'function' && save()) return true;
    state.foodGroupOverrides = previous;
    return false;
  }

  function ensureModal() {
    var modal = document.getElementById('formaFoodGroupModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'formaFoodGroupModal';
    modal.className = 'forma-food-group-overlay';
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = '<section class="forma-food-group-dialog" role="dialog" aria-modal="true" aria-labelledby="formaFoodGroupTitle"><header><div><span class="forma-food-group-kicker">BIBLIOTECA DE NUTRIÇÃO</span><h2 id="formaFoodGroupTitle">Escolha uma opção</h2><p id="formaFoodGroupDescription">Selecione o alimento que corresponde ao que você cadastrou.</p></div><button type="button" class="forma-food-group-close" data-food-group-close aria-label="Fechar">×</button></header><div id="formaFoodGroupOptions" class="forma-food-group-options"></div><p id="formaFoodGroupStatus" class="forma-food-group-status" role="status" aria-live="polite"></p></section>';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (event) {
      if (event.target === modal || event.target.closest('[data-food-group-close]')) closeModal();
      var choose = event.target.closest('[data-food-group-choose]');
      if (choose) {
        var key = choose.getAttribute('data-food-group-choose');
        if (modal.getAttribute('data-context') === 'library' && typeof setupFoodAreaNavToDiary === 'function') setupFoodAreaNavToDiary();
        if (typeof chooseFood === 'function') chooseFood(key);
        closeModal();
      }
      var separate = event.target.closest('[data-food-group-separate]');
      if (separate) {
        var separateKey = separate.getAttribute('data-food-group-separate');
        var status = document.getElementById('formaFoodGroupStatus');
        if (saveOverride(separateKey, 'independent')) {
          if (status) status.textContent = 'Opção mantida separada. A classificação foi salva neste perfil.';
          renderLibraryGrouped();
          window.setTimeout(closeModal, 700);
        } else if (status) status.textContent = 'Não foi possível salvar a alteração. Seus dados anteriores foram preservados.';
      }
    });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && !modal.hidden) closeModal(); });
    return modal;
  }

  function closeModal() {
    var modal = document.getElementById('formaFoodGroupModal');
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
  }

  function openGroup(group, context) {
    var modal = ensureModal(), options = document.getElementById('formaFoodGroupOptions');
    modal.setAttribute('data-context', context || 'library');
    document.getElementById('formaFoodGroupTitle').textContent = group.label;
    document.getElementById('formaFoodGroupDescription').textContent = context === 'diary'
      ? 'Escolha a versão exata para registrar. Os valores nutricionais serão os dessa opção.'
      : 'Estas são as versões cadastradas nesta família alimentar.';
    document.getElementById('formaFoodGroupStatus').textContent = '';
    options.innerHTML = group.items.map(function (item) {
      var food = item.food;
      var meta = 'Por 100 ' + (food.unit || 'g') + ' · ' + Number(food.k || 0).toLocaleString('pt-BR') + ' kcal · P ' + Number(food.p || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' g';
      return '<article class="forma-food-group-option"><button type="button" class="forma-food-group-pick" data-food-group-choose="' + escapeHtml(item.key) + '"><strong>' + escapeHtml(food.name) + '</strong><small>' + escapeHtml(meta) + '</small><em>' + (context === 'diary' ? 'Selecionar esta opção' : 'Usar no diário') + '</em></button>' + (context === 'library' ? '<button type="button" class="forma-food-group-independent" data-food-group-separate="' + escapeHtml(item.key) + '" title="Manter este alimento fora de agrupamentos">Manter separado</button>' : '') + '</article>';
    }).join('');
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    var first = options.querySelector('[data-food-group-choose]');
    if (first) first.focus();
  }

  function groupsForCurrentProfile() {
    return buildGroups(getCatalog(), typeof state !== 'undefined' ? state.foodGroupOverrides || {} : {});
  }

  function renderLibraryGrouped() {
    var host = document.getElementById('foodLibraryList');
    if (!host) return;
    var groups = groupsForCurrentProfile();
    var cards = Array.from(host.querySelectorAll('.food-library-item'));
    var byName = new Map();
    cards.forEach(function (card) {
      var title = card.querySelector('.food-library-name-line strong');
      if (title) byName.set(normalize(title.textContent), card);
    });
    groups.forEach(function (group) {
      var members = group.items.map(function (item) { return byName.get(normalize(item.food.name)); }).filter(Boolean);
      if (members.length < 2) return;
      var wrapper = document.createElement('section');
      wrapper.className = 'forma-food-group-card';
      wrapper.innerHTML = '<button type="button" class="forma-food-group-heading" data-food-group-open="' + escapeHtml(group.id) + '"><span><strong>' + escapeHtml(group.label) + '</strong><small>' + members.length + ' opções cadastradas</small></span><span class="forma-food-group-arrow">›</span></button>';
      members[0].parentNode.insertBefore(wrapper, members[0]);
      members.forEach(function (card) { wrapper.appendChild(card); });
    });
    host.querySelectorAll('[data-food-group-open]').forEach(function (button) {
      button.addEventListener('click', function () {
        var group = groups.find(function (item) { return item.id === button.getAttribute('data-food-group-open'); });
        if (group) openGroup(group, 'library');
      });
    });
  }

  function renderSearchGrouped(query) {
    var host = document.getElementById('foodSearchResults'), status = document.getElementById('foodSearchStatus');
    if (!host || !status) return;
    var q = normalize(query), catalog = getCatalog(), groups = buildGroups(catalog, state.foodGroupOverrides || {});
    var groupedKeys = new Set();
    var rows = [];
    groups.forEach(function (group) {
      var matches = group.items.filter(function (item) { return !q || normalize(item.food.name).indexOf(q) >= 0 || normalize(group.label).indexOf(q) >= 0; });
      if (!matches.length) return;
      group.items.forEach(function (item) { groupedKeys.add(item.key); });
      rows.push({ type: 'group', group: group, count: matches.length });
    });
    catalog.forEach(function (entry) {
      var key = entry[0], food = entry[1];
      if (groupedKeys.has(key)) return;
      if (!q || normalize(food.name).indexOf(q) >= 0 || normalize(key).indexOf(q) >= 0) rows.push({ type: 'food', key: key, food: food });
    });
    rows.sort(function (a, b) {
      var an = a.type === 'group' ? a.group.label : a.food.name;
      var bn = b.type === 'group' ? b.group.label : b.food.name;
      return an.localeCompare(bn, 'pt-BR');
    });
    host.innerHTML = rows.slice(0, 10).map(function (row) {
      if (row.type === 'group') return '<button type="button" class="forma-food-search-group" data-food-search-group="' + escapeHtml(row.group.id) + '"><strong>' + escapeHtml(row.group.label) + '</strong><small>' + row.group.items.length + ' opções · selecionar versão</small></button>';
      return '<button type="button" role="option" data-food-search-pick="' + escapeHtml(row.key) + '"><strong>' + escapeHtml(row.food.name) + '</strong><small>Por 100 ' + escapeHtml(row.food.unit || 'g') + ' · ' + Number(row.food.k || 0).toLocaleString('pt-BR') + ' kcal</small></button>';
    }).join('');
    host.hidden = rows.length === 0;
    status.textContent = rows.length ? rows.length + ' resultado(s). Grupos abrem as versões cadastradas; alimentos isolados são selecionados diretamente.' : 'Nenhum alimento encontrado. Tente outro termo ou cadastre um alimento.';
    host.querySelectorAll('[data-food-search-group]').forEach(function (button) {
      button.addEventListener('click', function () {
        var group = groups.find(function (item) { return item.id === button.getAttribute('data-food-search-group'); });
        if (group) openGroup(group, 'diary');
      });
    });
    host.querySelectorAll('[data-food-search-pick]').forEach(function (button) {
      button.addEventListener('click', function () { if (typeof chooseFood === 'function') chooseFood(button.getAttribute('data-food-search-pick')); });
    });
  }

  function wrapPicker() {
    if (typeof populateFoodPicker !== 'function' || populateFoodPicker.__foodGroupsWrapped) return;
    var original = populateFoodPicker;
    var wrapped = function () {
      original.apply(this, arguments);
      var select = document.getElementById('foodSelected');
      if (!select) return;
      var catalog = getCatalog(), groups = buildGroups(catalog, state.foodGroupOverrides || {});
      var grouped = new Map();
      groups.forEach(function (group) { group.items.forEach(function (item) { grouped.set(item.key, group); }); });
      var current = select.value, options = Array.from(select.options).filter(function (option) { return option.value; });
      var html = '<option value="">Selecione um alimento…</option>', used = new Set();
      groups.forEach(function (group) {
        var valid = group.items.filter(function (item) { return options.some(function (option) { return option.value === item.key; }); });
        if (valid.length < 2) return;
        html += '<optgroup label="' + escapeHtml(group.label) + '">' + valid.map(function (item) { used.add(item.key); return '<option value="' + escapeHtml(item.key) + '">' + escapeHtml(item.food.name) + '</option>'; }).join('') + '</optgroup>';
      });
      html += options.filter(function (option) { return !used.has(option.value); }).map(function (option) { return '<option value="' + escapeHtml(option.value) + '">' + escapeHtml(option.textContent) + '</option>'; }).join('');
      select.innerHTML = html;
      if (current) select.value = current;
    };
    wrapped.__foodGroupsWrapped = true;
    window.populateFoodPicker = wrapped;
  }

  function wrapLibrary() {
    if (typeof renderFoodLibrary !== 'function' || renderFoodLibrary.__foodGroupsWrapped) return;
    var original = renderFoodLibrary;
    var wrapped = function () { var result = original.apply(this, arguments); renderLibraryGrouped(); return result; };
    wrapped.__foodGroupsWrapped = true;
    window.renderFoodLibrary = wrapped;
  }

  function wrapSearch() {
    if (typeof renderFoodSearchResults !== 'function' || renderFoodSearchResults.__foodGroupsWrapped) return;
    var original = renderFoodSearchResults;
    var wrapped = function (query) { return renderSearchGrouped(query); };
    wrapped.__foodGroupsWrapped = true;
    window.renderFoodSearchResults = wrapped;
  }

  function init() {
    if (typeof state === 'undefined' || typeof save !== 'function') return;
    state.foodGroupOverrides = state.foodGroupOverrides && typeof state.foodGroupOverrides === 'object' ? state.foodGroupOverrides : {};
    wrapPicker(); wrapLibrary(); wrapSearch();
    ['foodLibrarySearch', 'foodLibraryGroup', 'foodLibraryFavoritesOnly'].forEach(function (id) {
      var control = document.getElementById(id);
      if (!control || control.getAttribute('data-food-groups-listener')) return;
      control.setAttribute('data-food-groups-listener', 'true');
      control.addEventListener(id === 'foodLibrarySearch' ? 'input' : 'change', renderLibraryGrouped);
    });
    var searchInput = document.getElementById('foodSearch');
    if (searchInput && !searchInput.getAttribute('data-food-groups-enter')) {
      searchInput.setAttribute('data-food-groups-enter', 'true');
      searchInput.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter') return;
        var results = document.getElementById('foodSearchResults');
        var firstGroup = results && results.querySelector('[data-food-search-group]');
        var individual = results && results.querySelector('[data-food-search-pick]');
        if (firstGroup && !individual) { event.preventDefault(); firstGroup.click(); }
      });
    }
    if (typeof renderFoodLibrary === 'function') renderFoodLibrary();
    if (typeof populateFoodPicker === 'function') populateFoodPicker();
  }

  window.formaFoodGroupsAPI = {
    classifyFood: classifyFood,
    buildGroups: buildGroups,
    renderLibrary: renderLibraryGrouped,
    openGroup: openGroup
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();