/* FORMA — integração da taxonomia nos atalhos e seletores de nutrição (etapa 3).
 * Agrupa apenas a apresentação. Chaves, snapshots e cálculos continuam por variante.
 */
(function (root) {
  'use strict';
  if (root.formaFoodTaxonomyUsage) return;
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c];
    });
  }
  function buildSelectionGroups(options, families) {
    var list = Array.isArray(options) ? options : [];
    var available = new Map(list.filter(function (option) { return option && option.value; }).map(function (option) { return [String(option.value), option]; }));
    var grouped = new Set(), rows = [];
    (Array.isArray(families) ? families : []).forEach(function (family) {
      var items = (family.items || []).filter(function (item) { return available.has(String(item.key)); });
      if (items.length < 2) return;
      items.forEach(function (item) { grouped.add(String(item.key)); });
      rows.push({ type: 'family', family: family, items: items });
    });
    list.forEach(function (option) {
      if (!option || !option.value || !grouped.has(String(option.value))) rows.push({ type: 'option', option: option });
    });
    rows.sort(function (a, b) {
      var an = a.type === 'family' ? a.family.label : a.option.text;
      var bn = b.type === 'family' ? b.family.label : b.option.text;
      return String(an || '').localeCompare(String(bn || ''), 'pt-BR');
    });
    return rows;
  }
  function init() {
    var api = root.formaFoodGroupsAPI;
    if (!api || typeof api.groupsForCurrentProfile !== 'function') return;
    function familyButton(family, count) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'food-chip forma-food-shortcut-family';
      button.setAttribute('data-food-family-pick', family.id);
      button.innerHTML = '<strong>' + escapeHtml(family.label) + '</strong><small>' + count + ' variantes recentes/favoritas</small>';
      button.addEventListener('click', function () { api.openGroup(family, 'diary'); });
      return button;
    }
    function groupShortcutHost(host) {
      if (!host) return;
      var buttons = Array.from(host.querySelectorAll('[data-food-pick]'));
      if (buttons.length < 2) return;
      var byKey = new Map(buttons.map(function (button) { return [button.getAttribute('data-food-pick'), button]; }));
      api.groupsForCurrentProfile().forEach(function (family) {
        var matched = family.items.filter(function (item) { return byKey.has(String(item.key)); });
        if (matched.length < 2) return;
        var first = byKey.get(String(matched[0].key));
        if (!first || first.parentNode !== host) return;
        host.insertBefore(familyButton(family, matched.length), first);
        matched.forEach(function (item) {
          var old = byKey.get(String(item.key));
          if (old && old.parentNode === host) old.remove();
        });
      });
    }
    function renderGroupedShortcuts() {
      groupShortcutHost(document.getElementById('foodFavoritesList'));
      groupShortcutHost(document.getElementById('foodRecentList'));
    }
    function groupSelect(select) {
      if (!select || select.getAttribute('data-food-taxonomy-usage') === 'true') return;
      var options = Array.from(select.options || []).map(function (option) {
        return { value: option.value, text: option.textContent, disabled: option.disabled };
      });
      var rows = buildSelectionGroups(options, api.groupsForCurrentProfile());
      if (!rows.some(function (row) { return row.type === 'family'; })) return;
      var current = select.value;
      var placeholder = options.find(function (option) { return !option.value; });
      var html = placeholder ? '<option value=""' + (placeholder.disabled ? ' disabled' : '') + '>' + escapeHtml(placeholder.text) + '</option>' : '';
      rows.forEach(function (row) {
        if (row.type === 'family') {
          html += '<optgroup label="' + escapeHtml(row.family.label) + '">' + row.items.map(function (item) {
            var option = options.find(function (candidate) { return candidate.value === String(item.key); });
            return '<option value="' + escapeHtml(item.key) + '"' + (option && option.disabled ? ' disabled' : '') + '>' + escapeHtml(item.food && item.food.name || option && option.text || item.key) + '</option>';
          }).join('') + '</optgroup>';
        } else {
          html += '<option value="' + escapeHtml(row.option.value) + '"' + (row.option.disabled ? ' disabled' : '') + '>' + escapeHtml(row.option.text) + '</option>';
        }
      });
      select.innerHTML = html;
      if (current) select.value = current;
      select.setAttribute('data-food-taxonomy-usage', 'true');
    }
    function groupMealSelectors() {
      ['savedMealFood', 'mealTestFood'].forEach(function (id) { groupSelect(document.getElementById(id)); });
    }
    if (typeof root.renderFoodShortcuts === 'function' && !root.renderFoodShortcuts.__foodTaxonomyUsage) {
      var originalShortcuts = root.renderFoodShortcuts;
      var wrappedShortcuts = function () {
        var result = originalShortcuts.apply(this, arguments);
        renderGroupedShortcuts();
        return result;
      };
      wrappedShortcuts.__foodTaxonomyUsage = true;
      root.renderFoodShortcuts = wrappedShortcuts;
    }
    if (typeof root.openSavedMeals === 'function' && !root.openSavedMeals.__foodTaxonomyUsage) {
      var originalOpenSavedMeals = root.openSavedMeals;
      var wrappedOpenSavedMeals = function () {
        var result = originalOpenSavedMeals.apply(this, arguments);
        groupMealSelectors();
        return result;
      };
      wrappedOpenSavedMeals.__foodTaxonomyUsage = true;
      root.openSavedMeals = wrappedOpenSavedMeals;
    }
    if (typeof root.initMealTester === 'function' && !root.initMealTester.__foodTaxonomyUsage) {
      var originalMealTester = root.initMealTester;
      var wrappedMealTester = function () {
        var result = originalMealTester.apply(this, arguments);
        groupSelect(document.getElementById('mealTestFood'));
        return result;
      };
      wrappedMealTester.__foodTaxonomyUsage = true;
      root.initMealTester = wrappedMealTester;
    }
    renderGroupedShortcuts();
    groupMealSelectors();
    groupSelect(document.getElementById('foodSelected'));
  }
  root.formaFoodTaxonomyUsage = Object.freeze({ buildSelectionGroups: buildSelectionGroups });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})(window);
