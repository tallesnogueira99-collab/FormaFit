/* FORMA — integração da taxonomia alimentar na biblioteca e na busca.
 * Usa exclusivamente o motor 44 como fonte de classificação.
 * Os alimentos originais permanecem intactos; a interface trabalha com suas chaves.
 */
(function () {
  'use strict';
  if (window.__FORMA_FOOD_GROUPS_V2__) return;
  window.__FORMA_FOOD_GROUPS_V2__ = true;

  var engine = window.formaFoodTaxonomy;
  if (!engine || typeof engine.buildIndex !== 'function') {
    console.error('[FORMA] Motor de taxonomia alimentar não encontrado. Agrupamento desativado.');
    return;
  }

  var normalize = engine.normalize;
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
  var getOverrides = function () {
    if (typeof state === 'undefined') return {};
    return state.foodGroupOverrides && typeof state.foodGroupOverrides === 'object' ? state.foodGroupOverrides : {};
  };

  function classifyFood(key, food, overrides) {
    var result = engine.classifyFood(key, food, overrides || {});
    if (!result) return null;
    return {
      id: result.familyId, label: result.familyLabel, confidence: result.confidence,
      subfamilyId: result.subfamilyId, subfamilyLabel: result.subfamilyLabel,
      variantId: result.variantId, variantLabel: result.variantLabel,
      source: result.source, taxonomyVersion: result.taxonomyVersion
    };
  }

  function buildGroups(catalog, overrides) {
    var index = engine.buildIndex(catalog || [], overrides || {});
    return index.families.filter(function (family) { return family.items.length >= 2; }).map(function (family) {
      return {
        id: family.id, familyId: family.familyId || family.id, label: family.label,
        items: family.items.map(function (item) {
          return { key: item.key, food: item.food, classification: item.classification };
        })
      };
    });
  }

  function groupsForCurrentProfile() {
    return buildGroups(getCatalog(), getOverrides());
  }

  function familyMatchesQuery(group, query) {
    if (!query) return false;
    if (normalize(group.label).indexOf(query) >= 0) return true;
    var definition = engine.families.find(function (family) { return family.id === (group.familyId || group.id); });
    return !!(definition && (definition.aliases || []).some(function (alias) {
      return normalize(alias).indexOf(query) >= 0;
    }));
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
    modal.innerHTML = '<section class="forma-food-group-dialog" role="dialog" aria-modal="true" aria-labelledby="formaFoodGroupTitle"><header><div><span class="forma-food-group-kicker">BIBLIOTECA DE NUTRIÇÃO</span><h2 id="formaFoodGroupTitle">Escolha uma opção</h2><p id="formaFoodGroupDescription">Selecione a versão exata do alimento.</p></div><button type="button" class="forma-food-group-close" data-food-group-close aria-label="Fechar">×</button></header><div id="formaFoodGroupOptions" class="forma-food-group-options"></div><p id="formaFoodGroupStatus" class="forma-food-group-status" role="status" aria-live="polite"></p></section>';
    document.body.appendChild(modal);
    modal.addEventListener('click', function (event) {
      if (event.target === modal || event.target.closest('[data-food-group-close]')) closeModal();
      var choose = event.target.closest('[data-food-group-choose]');
      if (choose) {
        var key = choose.getAttribute('data-food-group-choose');
        if (modal.getAttribute('data-context') === 'library' && typeof setupFoodAreaNavToDiary === 'function') setupFoodAreaNavToDiary();
        if (typeof chooseFood === 'function') chooseFood(key);
        closeModal();
        return;
      }
      var remove = event.target.closest('[data-food-group-delete]');
      if (remove) {
        var removeKey = remove.getAttribute('data-food-group-delete');
        var deleteButtons = document.querySelectorAll('[data-library-delete]');
        Array.from(deleteButtons).some(function (button) {
          if (button.getAttribute('data-library-delete') !== removeKey) return false;
          button.click();
          return true;
        });
        closeModal();
        return;
      }
      var edit = event.target.closest('[data-food-group-edit]');
      if (edit) {
        var editKey = edit.getAttribute('data-food-group-edit');
        var editButtons = document.querySelectorAll('[data-library-edit]');
        Array.from(editButtons).some(function (button) {
          if (button.getAttribute('data-library-edit') !== editKey) return false;
          button.click();
          return true;
        });
        closeModal();
        return;
      }
      var separate = event.target.closest('[data-food-group-separate]');
      if (separate) {
        var separateKey = separate.getAttribute('data-food-group-separate');
        var status = document.getElementById('formaFoodGroupStatus');
        if (saveOverride(separateKey, 'independent')) {
          if (status) status.textContent = 'Opção mantida separada. A preferência foi salva neste perfil.';
          if (typeof renderFoodLibrary === 'function') renderFoodLibrary();
          else renderLibraryGrouped();
          window.setTimeout(closeModal, 700);
        } else if (status) status.textContent = 'Não foi possível salvar. Seus dados anteriores foram preservados.';
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !modal.hidden) closeModal();
    });
    return modal;
  }

  function closeModal() {
    var modal = document.getElementById('formaFoodGroupModal');
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
  }

  function openGroup(group, context) {
    var modal = ensureModal();
    var options = document.getElementById('formaFoodGroupOptions');
    modal.setAttribute('data-context', context || 'library');
    document.getElementById('formaFoodGroupTitle').textContent = group.label;
    document.getElementById('formaFoodGroupDescription').textContent = context === 'diary'
      ? 'Escolha a versão exata para registrar. Os valores nutricionais serão os dessa opção.'
      : 'Cada opção mantém seus próprios valores nutricionais. Você pode editar ou usar uma versão no diário.';
    document.getElementById('formaFoodGroupStatus').textContent = '';

    var subfamilies = new Map();
    group.items.forEach(function (item) {
      var classification = item.classification || {};
      var label = classification.subfamilyLabel || classification.variantLabel || '';
      var id = classification.subfamilyId || classification.variantId || 'other';
      if (!subfamilies.has(id)) subfamilies.set(id, { label: label, items: [] });
      subfamilies.get(id).items.push(item);
    });

    var html = '';
    Array.from(subfamilies.values()).forEach(function (section) {
      if (section.label) html += '<div class="forma-food-group-subheading">' + escapeHtml(section.label) + '</div>';
      section.items.forEach(function (item) {
        var food = item.food;
        var unit = food.unit || 'g';
        var meta = 'Por 100 ' + unit + ' · ' + Number(food.k || 0).toLocaleString('pt-BR') + ' kcal · P ' + Number(food.p || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' g · C ' + Number(food.c || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' g · G ' + Number(food.f || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' g';
        html += '<article class="forma-food-group-option"><div class="forma-food-group-option-main"><strong>' + escapeHtml(food.name) + '</strong><small>' + escapeHtml(meta) + '</small></div><div class="forma-food-group-option-actions">' +
          (context === 'library' ? '<button type="button" class="forma-food-group-independent" data-food-group-edit="' + escapeHtml(item.key) + '">Editar</button>' : '') +
          (context === 'library' && typeof state !== 'undefined' && state.customFoods && Object.prototype.hasOwnProperty.call(state.customFoods, item.key) ? '<button type="button" class="forma-food-group-independent" data-food-group-delete="' + escapeHtml(item.key) + '">Excluir</button>' : '') +
          '<button type="button" class="forma-food-group-pick" data-food-group-choose="' + escapeHtml(item.key) + '">' + (context === 'diary' ? 'Selecionar' : 'Usar no diário') + '</button>' +
          (context === 'library' ? '<button type="button" class="forma-food-group-independent" data-food-group-separate="' + escapeHtml(item.key) + '">Manter separado</button>' : '') +
          '</div></article>';
      });
    });
    options.innerHTML = html;
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    var first = options.querySelector('[data-food-group-choose]');
    if (first) first.focus();
  }

  function cardFoodKey(card) {
    var action = card.querySelector('[data-library-edit], [data-library-use], [data-library-delete]');
    return action ? action.getAttribute('data-library-edit') || action.getAttribute('data-library-use') || action.getAttribute('data-library-delete') : null;
  }

  function renderLibraryGrouped() {
    var host = document.getElementById('foodLibraryList');
    if (!host) return;

    // Desmonta os grupos anteriores antes de reconstruir; os cards originais são preservados.
    Array.from(host.querySelectorAll('.forma-food-group-card')).forEach(function (wrapper) {
      var members = wrapper.querySelector('.forma-food-group-members');
      if (members) Array.from(members.querySelectorAll('.food-library-item')).forEach(function (card) {
        host.insertBefore(card, wrapper);
      });
      wrapper.remove();
    });

    var cards = Array.from(host.querySelectorAll('.food-library-item'));
    var byKey = new Map();
    cards.forEach(function (card) {
      var key = cardFoodKey(card);
      if (key) byKey.set(key, card);
    });

    groupsForCurrentProfile().forEach(function (group) {
      var members = group.items.map(function (item) { return byKey.get(item.key); }).filter(Boolean);
      if (members.length < 2) return;
      var wrapper = document.createElement('section');
      wrapper.className = 'forma-food-group-card';
      wrapper.setAttribute('data-food-group-card', group.id);
      var labels = Array.from(new Set(group.items.map(function (item) {
        var c = item.classification || {};
        return c.subfamilyLabel || c.variantLabel || '';
      }).filter(Boolean)));
      wrapper.innerHTML = '<button type="button" class="forma-food-group-heading" data-food-group-open="' + escapeHtml(group.id) + '"><span><strong>' + escapeHtml(group.label) + '</strong><small>' + members.length + ' opções cadastradas' + (labels.length ? ' · ' + escapeHtml(labels.join(' · ')) : '') + '</small></span><span class="forma-food-group-arrow">›</span></button><div class="forma-food-group-members" hidden></div>';
      host.insertBefore(wrapper, members[0]);
      var memberHost = wrapper.querySelector('.forma-food-group-members');
      members.forEach(function (card) { memberHost.appendChild(card); });
    });

    host.querySelectorAll('[data-food-group-open]').forEach(function (button) {
      button.addEventListener('click', function () {
        var group = groupsForCurrentProfile().find(function (item) { return item.id === button.getAttribute('data-food-group-open'); });
        if (group) openGroup(group, 'library');
      });
    });
  }

  function renderSearchGrouped(query) {
    var host = document.getElementById('foodSearchResults');
    var status = document.getElementById('foodSearchStatus');
    if (!host || !status) return;
    var q = normalize(query);
    var catalog = getCatalog();
    var groups = buildGroups(catalog, getOverrides());
    var groupedKeys = new Set();
    var rows = [];

    groups.forEach(function (group) {
      var matchingItems = group.items.filter(function (item) {
        var c = item.classification || {};
        return !q || normalize(item.food.name).indexOf(q) >= 0 ||
          familyMatchesQuery(group, q) ||
          normalize(c.subfamilyLabel || '').indexOf(q) >= 0 ||
          normalize(c.variantLabel || '').indexOf(q) >= 0 ||
          normalize(item.key).indexOf(q) >= 0;
      });
      if (!matchingItems.length) return;
      group.items.forEach(function (item) { groupedKeys.add(item.key); });
      rows.push({ type: 'group', group: group, count: matchingItems.length });
    });

    catalog.forEach(function (entry) {
      var key = entry[0], food = entry[1];
      if (groupedKeys.has(key)) return;
      if (!q || normalize(food.name).indexOf(q) >= 0 || normalize(key).indexOf(q) >= 0) {
        rows.push({ type: 'food', key: key, food: food });
      }
    });

    rows.sort(function (a, b) {
      var an = a.type === 'group' ? a.group.label : a.food.name;
      var bn = b.type === 'group' ? b.group.label : b.food.name;
      return an.localeCompare(bn, 'pt-BR');
    });

    host.innerHTML = rows.slice(0, 10).map(function (row) {
      if (row.type === 'group') {
        return '<button type="button" class="forma-food-search-group" data-food-search-group="' + escapeHtml(row.group.id) + '"><strong>' + escapeHtml(row.group.label) + '</strong><small>' + row.group.items.length + ' opções · selecionar versão</small></button>';
      }
      return '<button type="button" role="option" data-food-search-pick="' + escapeHtml(row.key) + '"><strong>' + escapeHtml(row.food.name) + '</strong><small>Por 100 ' + escapeHtml(row.food.unit || 'g') + ' · ' + Number(row.food.k || 0).toLocaleString('pt-BR') + ' kcal</small></button>';
    }).join('');

    host.hidden = rows.length === 0;
    status.textContent = rows.length
      ? rows.length + ' resultado(s). Grupos abrem as versões cadastradas; alimentos isolados são selecionados diretamente.'
      : 'Nenhum alimento encontrado. Tente outro termo ou cadastre um alimento.';
    host.querySelectorAll('[data-food-search-group]').forEach(function (button) {
      button.addEventListener('click', function () {
        var group = groups.find(function (item) { return item.id === button.getAttribute('data-food-search-group'); });
        if (group) openGroup(group, 'diary');
      });
    });
    host.querySelectorAll('[data-food-search-pick]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (typeof chooseFood === 'function') chooseFood(button.getAttribute('data-food-search-pick'));
      });
    });
  }

  function wrapPicker() {
    if (typeof populateFoodPicker !== 'function' || populateFoodPicker.__foodGroupsWrapped) return;
    var original = populateFoodPicker;
    var wrapped = function () {
      original.apply(this, arguments);
      var select = document.getElementById('foodSelected');
      if (!select) return;
      var catalog = getCatalog(), groups = buildGroups(catalog, getOverrides());
      var current = select.value;
      var options = Array.from(select.options).filter(function (option) { return option.value; });
      var html = '<option value="">Selecione um alimento…</option>';
      var used = new Set();
      groups.forEach(function (group) {
        var valid = group.items.filter(function (item) {
          return options.some(function (option) { return option.value === item.key; });
        });
        if (valid.length < 2) return;
        html += '<optgroup label="' + escapeHtml(group.label) + '">' + valid.map(function (item) {
          used.add(item.key);
          return '<option value="' + escapeHtml(item.key) + '">' + escapeHtml(item.food.name) + '</option>';
        }).join('') + '</optgroup>';
      });
      html += options.filter(function (option) { return !used.has(option.value); }).map(function (option) {
        return '<option value="' + escapeHtml(option.value) + '">' + escapeHtml(option.textContent) + '</option>';
      }).join('');
      select.innerHTML = html;
      if (current) select.value = current;
    };
    wrapped.__foodGroupsWrapped = true;
    window.populateFoodPicker = wrapped;
  }

  function wrapLibrary() {
    if (typeof renderFoodLibrary !== 'function' || renderFoodLibrary.__foodGroupsWrapped) return;
    var original = renderFoodLibrary;
    var wrapped = function () {
      var input = document.getElementById('foodLibrarySearch');
      var query = input ? String(input.value || '') : '';
      var normalizedQuery = normalize(query);
      var groupFilter = document.getElementById('foodLibraryGroup');
      var favoritesOnly = !!document.getElementById('foodLibraryFavoritesOnly')?.checked;
      var matchedFamilies = normalizedQuery.length >= 2 && (!groupFilter || groupFilter.value === 'all') && !favoritesOnly
        ? groupsForCurrentProfile().filter(function (family) {
            return familyMatchesQuery(family, normalizedQuery) ||
              family.items.some(function (item) {
                return normalize(item.food.name).indexOf(normalizedQuery) >= 0 ||
                  normalize(item.key).indexOf(normalizedQuery) >= 0;
              });
          })
        : [];

      if (matchedFamilies.length && input) {
        input.value = '';
        var familyResult = original.apply(this, arguments);
        input.value = query;
        renderLibraryGrouped();
        var host = document.getElementById('foodLibraryList');
        if (host) Array.from(host.children).forEach(function (child) {
          if (child.classList.contains('forma-food-group-card')) {
            child.hidden = !matchedFamilies.some(function (family) { return family.id === child.getAttribute('data-food-group-card'); });
          } else if (child.classList.contains('food-library-item')) {
            child.hidden = true;
          }
        });
        var count = document.getElementById('foodLibraryCount');
        var totalOptions = matchedFamilies.reduce(function (total, family) { return total + family.items.length; }, 0);
        if (count) count.textContent = totalOptions + ' opções em ' + matchedFamilies.length + ' família(s) relacionada(s)';
        return familyResult;
      }

      var result = original.apply(this, arguments);
      renderLibraryGrouped();
      return result;
    };
    wrapped.__foodGroupsWrapped = true;
    window.renderFoodLibrary = wrapped;
  }

  function wrapSearch() {
    if (typeof renderFoodSearchResults !== 'function' || renderFoodSearchResults.__foodGroupsWrapped) return;
    var wrapped = function (query) { return renderSearchGrouped(query); };
    wrapped.__foodGroupsWrapped = true;
    window.renderFoodSearchResults = wrapped;
  }

  function init() {
    if (typeof state === 'undefined' || typeof save !== 'function') return;
    state.foodGroupOverrides = state.foodGroupOverrides && typeof state.foodGroupOverrides === 'object' ? state.foodGroupOverrides : {};
    wrapPicker();
    wrapLibrary();
    wrapSearch();
    ['foodLibrarySearch', 'foodLibraryGroup', 'foodLibraryFavoritesOnly'].forEach(function (id) {
      var control = document.getElementById(id);
      if (!control || control.getAttribute('data-food-groups-listener')) return;
      control.setAttribute('data-food-groups-listener', 'true');
      control.addEventListener(id === 'foodLibrarySearch' ? 'input' : 'change', function () {
        if (typeof renderFoodLibrary === 'function') renderFoodLibrary();
      });
    });
    var searchInput = document.getElementById('foodSearch');
    if (searchInput && !searchInput.getAttribute('data-food-groups-enter')) {
      searchInput.setAttribute('data-food-groups-enter', 'true');
      searchInput.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter') return;
        var results = document.getElementById('foodSearchResults');
        var firstGroup = results && results.querySelector('[data-food-search-group]');
        var individual = results && results.querySelector('[data-food-search-pick]');
        if (firstGroup && !individual) {
          event.preventDefault();
          firstGroup.click();
        }
      });
    }
    if (typeof renderFoodLibrary === 'function') renderFoodLibrary();
    if (typeof populateFoodPicker === 'function') populateFoodPicker();
  }

  window.formaFoodGroupsAPI = {
    classifyFood: classifyFood,
    buildGroups: buildGroups,
    renderLibrary: renderLibraryGrouped,
    openGroup: openGroup,
    groupsForCurrentProfile: groupsForCurrentProfile
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
