/* FORMA — motor de taxonomia alimentar (etapa 1).
 * Classifica referências do catálogo sem editar registros, macros ou histórico.
 * Regras locais/determinísticas: nenhum serviço externo ou chamada de IA.
 */
(function (root) {
  'use strict';
  if (root.formaFoodTaxonomy) return;

  var VERSION = 4;
  var HISTORY_PREFIX = 'history_';
  var own = function (obj, key) { return Object.prototype.hasOwnProperty.call(obj || {}, key); };
  var normalize = function (value) {
    return String(value == null ? '' : value).normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  };
  var has = function (text, terms) {
    return (terms || []).some(function (term) {
      var needle = normalize(term);
      return needle && (' ' + text + ' ').indexOf(' ' + needle + ' ') >= 0;
    });
  };
  var matches = function (text, patterns) {
    return (patterns || []).some(function (pattern) { return pattern.test(text); });
  };

  // IDs são contratos internos estáveis: rótulos podem mudar sem quebrar referências.
  var TAXONOMY = [
    {
      id: 'soy-textured-protein', label: 'Proteína texturizada de soja',
      aliases: ['pts', 'proteina texturizada de soja', 'proteina de soja texturizada', 'soja texturizada'],
      signals: [/\bpts\b/, /proteina texturizada/, /soja texturizada/],
      excludes: [/leite de soja/, /bebida de soja/, /molho de soja/, /shoyu/, /farinha de soja/, /oleo de soja/, /proteina texturizada de (ervilha|grao de bico|feijao|amendoim)/, /\bmolhos?\b/],
      variants: [
        { id: 'dry', label: 'Seca', signals: [/\bseca\b/, /\bseco\b/, /desidratada/, /desidratado/, /granulada seca/] },
        { id: 'hydrated', label: 'Hidratada', signals: [/hidratada/, /hidratado/, /rehidratada/, /rehidratado/] },
        { id: 'sauteed', label: 'Refogada', signals: [/refogada/, /refogado/, /acebolada/, /acebolado/, /temperada/, /temperado/] }
      ]
    },
    {
      id: 'vegetarian-burger', label: 'Hambúrgueres vegetais', priority: 15,
      aliases: ['hamburguer vegetariano', 'hamburguer vegetal', 'hamburguer vegano'],
      signals: [/hamburg(?:uer|ueres)/],
      requires: [/vegetarian/, /vegano/, /vegana/, /vegetal/, /plant based/, /pts/, /proteina texturizada/, /soja/, /seitan/, /gluten/, /grao de bico/, /lentilha/, /ervilha/, /polvilho/, /feijao/, /amido/],
      excludes: [/bovino/, /carne bovina/, /frango/, /suino/, /porco/, /peixe/, /atum/, /peru/, /carne moida/, /sanduiche/, /sanduiches/, /lanche/, /hamburguer completo/, /no pao/, /com pao/],
      classifySubfamily: false,
      // IDs antigos são mantidos para compatibilidade com personalizações já salvas.
      subfamilies: [
        { id: 'soy-based', label: 'À base de soja', signals: [/soja/, /pts/, /proteina texturizada/] },
        { id: 'gluten-based', label: 'À base de glúten', signals: [/seitan/, /gluten/, /farinha de gluten/] },
        { id: 'legume-based', label: 'À base de leguminosas', signals: [/grao de bico/, /lentilha/, /ervilha/, /feijao/] },
        { id: 'starch-based', label: 'À base de amidos', signals: [/polvilho/, /mandioca/, /batata/] }
      ]
    },
    {
      id: 'beans', label: 'Feijões', priority: 12,
      signals: [/\bfeijao\b/, /\bfeijoes\b/],
      excludes: [/feijoada/, /farinha de feijao/, /proteina texturizada/, /broto de feijao/, /molho de feijao/],
      subfamilies: [
        { id: 'carioca', label: 'Carioca', signals: [/carioca/] },
        { id: 'black', label: 'Preto', signals: [/preto/] },
        { id: 'white', label: 'Branco', signals: [/branco/] },
        { id: 'fradinho', label: 'Fradinho', signals: [/fradinho/] },
        { id: 'red', label: 'Vermelho', signals: [/vermelho/] },
        { id: 'azuki', label: 'Azuki', signals: [/azuki/] },
        { id: 'cowpea', label: 'De corda', signals: [/de corda/, /macassar/] }
      ],
      variants: [
        { id: 'dry', label: 'Seco', signals: [/\bseco\b/, /\bseca\b/, /cru/] },
        { id: 'cooked', label: 'Cozido', signals: [/cozido/, /cozida/] },
        { id: 'prepared', label: 'Preparado', signals: [/refogado/, /refogada/, /temperado/, /temperada/] }
      ]
    },
    {
      id: 'sauce', label: 'Molhos', priority: 30,
      signals: [/\bmolho\b/, /\bmolhos\b/],
      subfamilies: [
        { id: 'bolognese', label: 'Bolonhesa', signals: [/bolonhesa/] },
        { id: 'tomato', label: 'Tomate', signals: [/tomate/, /pomodoro/] },
        { id: 'white', label: 'Branco', signals: [/branco/, /bechamel/] },
        { id: 'cheese', label: 'Queijo', signals: [/queijo/, /cheddar/] },
        { id: 'pesto', label: 'Pesto', signals: [/pesto/] },
        { id: 'soy', label: 'Shoyu / soja', signals: [/shoyu/, /soja/] }
      ]
    },
    {
      id: 'natural-yogurt', label: 'Iogurte natural',
      signals: [/iogurte/], requires: [/natural/, /caseiro/, /integral/, /desnatado/, /semidesnatado/, /grego/],
      excludes: [/bebida lactea/, /sobremesa lactea/, /sabor/, /morango/, /chocolate/, /frutas/],
      variants: [
        { id: 'whole', label: 'Integral', signals: [/integral/] },
        { id: 'semi-skimmed', label: 'Semidesnatado', signals: [/semidesnatado/] },
        { id: 'skimmed', label: 'Desnatado', signals: [/desnatado/] },
        { id: 'greek', label: 'Grego', signals: [/grego/] }
      ]
    },
    {
      id: 'plant-drink', label: 'Bebida vegetal',
      signals: [/(leite|bebida) de (soja|aveia|amendoa|amendoim|coco|arroz|castanha)/],
      excludes: [/leite de vaca/, /leite bovino/],
      variants: [
        { id: 'soy', label: 'Soja', signals: [/soja/] },
        { id: 'oat', label: 'Aveia', signals: [/aveia/] },
        { id: 'almond', label: 'Amêndoas', signals: [/amendoa/] },
        { id: 'peanut', label: 'Amendoim', signals: [/amendoim/] },
        { id: 'coconut', label: 'Coco', signals: [/coco/] },
        { id: 'rice', label: 'Arroz', signals: [/arroz/] },
        { id: 'cashew', label: 'Castanhas', signals: [/castanha/] }
      ]
    },
    {
      id: 'tofu', label: 'Tofu', signals: [/\btofu\b/],
      variants: [
        { id: 'firm', label: 'Firme', signals: [/firme/, /duro/] },
        { id: 'soft', label: 'Macio', signals: [/macio/, /soft/] },
        { id: 'silken', label: 'Sedoso', signals: [/sedoso/, /silken/] },
        { id: 'smoked', label: 'Defumado', signals: [/defumado/] },
        { id: 'fried', label: 'Frito', signals: [/frito/, /frita/] },
        { id: 'baked', label: 'Assado', signals: [/assado/, /assada/] }
      ]
    },
    {
      id: 'vegetarian-sausage', label: 'Embutido vegetariano',
      signals: [/(linguica|salsicha|mortadela|presunto)/],
      requires: [/vegetarian/, /vegano/, /vegana/, /soja/, /pts/, /proteina texturizada/, /vegetal/, /seitan/],
      excludes: [/frango/, /suino/, /porco/, /bovino/, /carne/]
    },
    {
      id: 'rice', label: 'Arroz',
      signals: [/\barroz\b/],
      excludes: [/leite de arroz/, /bebida de arroz/, /farinha de arroz/, /arroz doce/, /pudim de arroz/, /bolo de arroz/],
      subfamilies: [
        { id: 'wild', label: 'Selvagem', signals: [/selvagem/] },
        { id: 'parboiled', label: 'Parboilizado', signals: [/parboilizado/] },
        { id: 'brown', label: 'Integral', signals: [/integral/] },
        { id: 'white', label: 'Branco', signals: [/branco/, /agulhinha/, /tipo 1/, /tipo 2/] }
      ],
      variants: [
        { id: 'raw', label: 'Cru / seco', signals: [/\bcru\b/, /\bseco\b/] },
        { id: 'cooked', label: 'Cozido', signals: [/cozido/, /cozida/] },
        { id: 'sauteed', label: 'Refogado', signals: [/refogado/, /refogada/] }
      ]
    },
    {
      id: 'bread', label: 'Pães', priority: 2,
      signals: [/\bpao\b/, /\bpaes\b/],
      excludes: [/pao de queijo/, /farinha de pao/, /pao ralado/, /sanduiche/, /pizza/],
      subfamilies: [
        { id: 'french', label: 'Francês', signals: [/frances/] },
        { id: 'wholegrain', label: 'Integral / grãos', signals: [/integral/, /centeio/, /multigraos/, /graos/] },
        { id: 'sliced', label: 'De forma', signals: [/de forma/] },
        { id: 'flatbread', label: 'Pão folha / sírio', signals: [/sirio/, /folha/, /wrap/] }
      ],
      variants: [
        { id: 'toasted', label: 'Tostado', signals: [/tostado/, /torrado/] },
        { id: 'garlic', label: 'Com alho', signals: [/alho/] }
      ]
    },
    {
      id: 'cheese-bread', label: 'Pão de queijo', priority: 9,
      signals: [/pao de queijo/],
      variants: [
        { id: 'frozen', label: 'Congelado', signals: [/congelado/] },
        { id: 'baked', label: 'Assado', signals: [/assado/] }
      ]
    },
    {
      id: 'cheese', label: 'Queijos',
      signals: [/\bqueijo\b/, /\bqueijos\b/],
      excludes: [/pao de queijo/, /molho de queijo/, /sabor queijo/],
      subfamilies: [
        { id: 'plant-based', label: 'Vegetal', signals: [/vegetal/, /vegano/, /vegana/, /castanha/, /soja/] },
        { id: 'dairy', label: 'Lácteo', signals: [/mucarela/, /mussarela/, /minas/, /cottage/, /ricota/, /parmesao/, /cheddar/, /prato/] }
      ],
      variants: [
        { id: 'mozzarella', label: 'Muçarela', signals: [/mucarela/, /mussarela/] },
        { id: 'cottage', label: 'Cottage', signals: [/cottage/] },
        { id: 'minas', label: 'Minas', signals: [/minas/] },
        { id: 'ricotta', label: 'Ricota', signals: [/ricota/] },
        { id: 'parmesan', label: 'Parmesão', signals: [/parmesao/] },
        { id: 'cheddar', label: 'Cheddar', signals: [/cheddar/] }
      ]
    },
    {
      id: 'fried-potato', label: 'Batata frita',
      signals: [/batata frita/, /batatas fritas/, /batata palha/, /chips de batata/],
      excludes: [/batata doce/, /chips de batata doce/],
      variants: [
        { id: 'shoestring', label: 'Palha', signals: [/palha/] },
        { id: 'chips', label: 'Chips', signals: [/chips/] },
        { id: 'air-fryer', label: 'Air fryer', signals: [/air fryer/, /airfryer/] },
        { id: 'frozen', label: 'Congelada', signals: [/congelada/, /congelado/] },
        { id: 'oven', label: 'Assada', signals: [/assada/, /assado/] }
      ]
    },
    {
      id: 'pasta', label: 'Massas e macarrão', priority: 3,
      signals: [/macarrao/, /espaguete/, /espaguetti/, /penne/, /fusilli/, /talharim/, /massa alimenticia/, /lasanha/],
      excludes: [/massa muscular/, /massa de pizza/, /massa de bolo/, /massa de pastel/, /massa de pao/, /massa corrida/, /massa de modelar/],
      subfamilies: [
        { id: 'wholegrain', label: 'Integral', signals: [/integral/] },
        { id: 'gluten-free', label: 'Sem glúten', signals: [/sem gluten/, /arroz/, /milho/] },
        { id: 'wheat', label: 'Trigo', signals: [/trigo/, /semola/, /grano duro/] }
      ],
      variants: [
        { id: 'dry', label: 'Seca', signals: [/seca/, /seco/] },
        { id: 'cooked', label: 'Cozida', signals: [/cozida/, /cozido/] },
        { id: 'fresh', label: 'Fresca', signals: [/fresca/, /fresco/] }
      ]
    },
    {
      id: 'pizza', label: 'Pizzas', priority: 9,
      signals: [/\bpizza\b/],
      excludes: [/sabor pizza/, /massa de pizza/, /aroma pizza/],
      variants: [
        { id: 'thin-crust', label: 'Massa fina', signals: [/massa fina/, /fina/] },
        { id: 'thick-crust', label: 'Massa grossa', signals: [/massa grossa/, /grossa/] },
        { id: 'wholegrain', label: 'Integral', signals: [/integral/] },
        { id: 'frozen', label: 'Congelada', signals: [/congelada/, /congelado/] }
      ]
    },
    {
      id: 'cake', label: 'Bolos',
      signals: [/\bbolo\b/, /\bbolos\b/],
      excludes: [/bolo de carne/, /bolo fecal/, /bolo de sabao/, /massa de bolo/],
      variants: [
        { id: 'chocolate', label: 'Chocolate', signals: [/chocolate/, /cacau/] },
        { id: 'carrot', label: 'Cenoura', signals: [/cenoura/] },
        { id: 'corn', label: 'Milho / fubá', signals: [/milho/, /fuba/] },
        { id: 'banana', label: 'Banana', signals: [/banana/] },
        { id: 'plain', label: 'Simples', signals: [/simples/, /tradicional/, /caseiro/, /caseira/] }
      ]
    },
    {
      id: 'sandwich', label: 'Lanches e sanduíches', priority: 25,
      signals: [/\bsanduiche\b/, /\bsanduiches\b/, /lanche.{0,35}hamburg/, /hamburg.{0,35}lanche/, /hamburg.{0,25}completo/, /hamburg.{0,25}(no|com) pao/, /x[- ]?(salada|burguer|burger)/],
      excludes: [/sanduicheira/],
      variants: [
        { id: 'natural', label: 'Natural', signals: [/natural/] },
        { id: 'hot', label: 'Quente', signals: [/quente/, /tostado/, /grelhado/] },
        { id: 'cold', label: 'Frio', signals: [/frio/, /fria/] }
      ]
    },
    {
      id: 'seitan', label: 'Seitan', priority: 4,
      signals: [/\bseitan\b/],
      excludes: [/hamburguer/, /salsicha/, /linguica/, /mortadela/, /presunto/],
      variants: [
        { id: 'plain', label: 'Natural', signals: [/natural/, /puro/] },
        { id: 'seasoned', label: 'Temperado', signals: [/temperado/, /temperada/] },
        { id: 'roasted', label: 'Assado', signals: [/assado/, /assada/] }
      ]
    },
  ];

  function catalogEntries(catalog) {
    if (Array.isArray(catalog)) return catalog.filter(function (entry) {
      return Array.isArray(entry) && entry.length >= 2 && typeof entry[0] === 'string' &&
        entry[0].indexOf(HISTORY_PREFIX) !== 0 && entry[1] && typeof entry[1] === 'object';
    });
    if (catalog && typeof catalog === 'object') return Object.keys(catalog).map(function (key) {
      return [key, catalog[key]];
    }).filter(function (entry) { return entry[0].indexOf(HISTORY_PREFIX) !== 0 && entry[1]; });
    return [];
  }

  function overrideFor(key, overrides) {
    if (!own(overrides, key)) return null;
    var value = overrides[key];
    if (value === 'independent' || (value && value.mode === 'independent')) return { independent: true, source: 'manual' };
    if (typeof value === 'string' && value.indexOf('group:') === 0) return { familyId: value.slice(6), source: 'manual' };
    if (value && typeof value === 'object' && value.mode === 'assign') {
      return { familyId: value.familyId, subfamilyId: value.subfamilyId || null, variantId: value.variantId || null, source: 'manual' };
    }
    return null;
  }

  function classifyFood(key, food, overrides) {
    if (!key || !food || typeof food !== 'object') return null;
    var override = overrideFor(key, overrides || {});
    if (override && override.independent) return null;

    var source = [food.name, food.preparation, food.description, food.category, food.brand].filter(Boolean).join(' ');
    var text = normalize(source);
    if (override && override.familyId) {
      var manualFamily = TAXONOMY.find(function (family) { return family.id === override.familyId; });
      if (!manualFamily) return null;
      return resultFor(manualFamily, text, 'manual', override);
    }

    var orderedFamilies = TAXONOMY.slice().sort(function (a, b) { return (b.priority || 0) - (a.priority || 0); });
    for (var i = 0; i < orderedFamilies.length; i++) {
      var family = orderedFamilies[i];
      var aliasMatch = (family.aliases || []).some(function (alias) { return (' ' + text + ' ').indexOf(' ' + normalize(alias) + ' ') >= 0; });
      if (!matches(text, family.signals) && !aliasMatch) continue;
      if (matches(text, family.excludes)) continue;
      if (family.requires && !matches(text, family.requires)) continue;
      return resultFor(family, text, family.requires ? 'supported' : 'high', null);
    }
    return null;
  }

  function resultFor(family, text, confidence, override) {
    var variant = null;
    (family.variants || []).some(function (candidate) {
      if (!matches(text, candidate.signals)) return false;
      variant = { id: candidate.id, label: candidate.label };
      return true;
    });
    var subfamily = null;
    (family.classifySubfamily === false ? [] : (family.subfamilies || [])).some(function (candidate) {
      if (!matches(text, candidate.signals)) return false;
      subfamily = { id: candidate.id, label: candidate.label };
      return true;
    });
    if (override) {
      if (override.variantId && family.variants) variant = family.variants.find(function (item) { return item.id === override.variantId; }) || variant;
      if (override.subfamilyId && family.subfamilies) subfamily = family.subfamilies.find(function (item) { return item.id === override.subfamilyId; }) || subfamily;
    }
    return {
      familyId: family.id, familyLabel: family.label,
      subfamilyId: subfamily ? subfamily.id : null, subfamilyLabel: subfamily ? subfamily.label : null,
      variantId: variant ? variant.id : null, variantLabel: variant ? variant.label : null,
      confidence: confidence, source: confidence === 'manual' ? 'manual' : 'rules', taxonomyVersion: VERSION
    };
  }

  function buildIndex(catalog, overrides) {
    var byFoodKey = Object.create(null), byFamily = Object.create(null);
    catalogEntries(catalog).forEach(function (entry) {
      var key = entry[0], food = entry[1], classification = classifyFood(key, food, overrides || {});
      if (!classification) return;
      byFoodKey[key] = classification;
      if (!byFamily[classification.familyId]) byFamily[classification.familyId] = {
        id: classification.familyId, label: classification.familyLabel, items: []
      };
      byFamily[classification.familyId].items.push({ key: key, food: food, classification: classification });
    });
    var families = Object.keys(byFamily).map(function (id) {
      var family = byFamily[id];
      family.items.sort(function (a, b) {
        return String(a.food.name || a.key).localeCompare(String(b.food.name || b.key), 'pt-BR');
      });
      return family;
    });
    families.sort(function (a, b) { return a.label.localeCompare(b.label, 'pt-BR'); });
    return { version: VERSION, byFoodKey: byFoodKey, families: families };
  }

  function validateOverrides(overrides) {
    var valid = {}, invalid = [];
    Object.keys(overrides || {}).forEach(function (key) {
      var value = overrides[key];
      var normalized = overrideFor(key, overrides);
      if (!normalized || (!normalized.independent && !TAXONOMY.some(function (family) { return family.id === normalized.familyId; }))) {
        invalid.push(key); return;
      }
      valid[key] = value;
    });
    return { valid: valid, invalidKeys: invalid };
  }

  root.formaFoodTaxonomy = Object.freeze({
    version: VERSION,
    normalize: normalize,
    families: TAXONOMY,
    classifyFood: classifyFood,
    buildIndex: buildIndex,
    validateOverrides: validateOverrides
  });
})(window);
