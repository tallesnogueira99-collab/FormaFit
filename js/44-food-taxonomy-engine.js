/* FORMA — motor de taxonomia alimentar (etapa 1).
 * Classifica referências do catálogo sem editar registros, macros ou histórico.
 * Regras locais/determinísticas: nenhum serviço externo ou chamada de IA.
 */
(function (root) {
  'use strict';
  if (root.formaFoodTaxonomy) return;

  var VERSION = 5;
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

  // O nome identifica o alimento; descrição/categoria apenas confirmam características.
  // Isso evita que uma menção incidental a um ingrediente determine a família.
  function detectFoodRole(nameText, evidenceText) {
    var assembled = matches(nameText, [
      /\b(sanduiche|sanduiches)\b/,
      /lanche.{0,35}hamburg/,
      /hamburg.{0,35}lanche/,
      /\blanche.{0,35}(natural|vegetariano|vegetal|queijo|ricota|tofu)\b/,
      /\bx ?(salada|burger|burguer)\b/,
      /\bcheeseburger\b/,
      /hamburg(?:uer|ueres)?.{0,60}\b(completo|montado)\b/,
      /hamburg(?:uer|ueres)?.{0,60}\b(pao|brioche|australiano)\b/,
      /burger.{0,60}\b(pao|brioche|queijo|salada)\b/,
      /hamburg(?:uer|ueres)?.{0,60}\b(com|e)\s+(queijo|salada|alface|tomate|molho)\b/,
      /\bpao.{0,35}\bcom\b.{0,30}\b(queijo|ovo|presunto|tomate|frango|hamburg)\b/
    ]);
    if (assembled) return 'complete-dish';

    // Primeiro reconhece pratos mistos; "molho" pode ser apenas um componente deles.
    if (matches(nameText, [
      /\blasanha\b/, /\brisoto\b/, /\bfeijoada\b/,
      /feijao.{0,35}\b(tropeiro|com arroz)\b/, /sopa de feijao/, /caldo de feijao/,
      /arroz.{0,35}\b(com|a|ao)\b/,
      /macarrao.{0,45}\b(com molho|a bolonhesa|com queijo|com legumes)\b/,
      /salada de macarrao/
    ])) {
      if (!matches(nameText, [/massa (para|de) lasanha/])) return 'complete-dish';
    }
    if (matches(nameText, [/^molho\b/, /^molhos\b/])) return 'sauce';
    if (matches(nameText, [
      /^(leite|bebida) de (soja|aveia|amendoa|amendoim|coco|arroz|castanha)/,
      /^bebida vegetal de (soja|aveia|amendoa|amendoim|coco|arroz|castanha)/,
      /^leite vegetal de (soja|aveia|amendoa|amendoim|coco|arroz|castanha)/
    ])) return 'beverage';

    if (matches(nameText, [/\bhamburg(?:uer|ueres)?\b/, /\bburger\b/])) {
      if (matches(evidenceText, [
        /vegetarian/, /vegano/, /vegana/, /vegetal/, /plant based/,
        /pts/, /proteina texturizada/, /soja/, /seitan/, /gluten/,
        /grao de bico/, /lentilha/, /ervilha/, /polvilho/, /feijao/, /amido/,
        /cogumelo/, /champignon/, /quinoa/, /beterraba/, /aveia/, /legumes/, /vegetais/,
        /abobora/, /cenoura/, /mandioca/
      ])) return 'patty';
      return 'ambiguous-burger';
    }

    // Preparações compostas não devem ser absorvidas pelas famílias dos ingredientes.
    if (matches(nameText, [
      /\bpizza\b/, /\blasanha\b/, /\brisoto\b/, /\bfeijoada\b/,
      /feijao.{0,35}\b(tropeiro|com arroz)\b/, /sopa de feijao/, /caldo de feijao/,
      /arroz.{0,35}\b(com|a|ao)\b/,
      /macarrao.{0,45}\b(com molho|a bolonhesa|com queijo|com legumes)\b/,
      /salada de macarrao/
    ])) {
      if (!matches(nameText, [/massa (para|de) lasanha/])) return 'complete-dish';
    }
    if (matches(nameText, [
      /\bbolo\b/, /pao de queijo/, /batata frita/, /batata palha/,
      /chips de batata/, /batata chips/
    ])) return 'prepared-food';
    if (matches(nameText, [/\biogurte\b/, /\bqueijo\b/])) return 'dairy-product';
    if (matches(nameText, [/linguica/, /salsicha/, /mortadela/, /presunto/])) return 'processed-protein';
    return 'ingredient';
  }

  function cohortFor(family, subfamily) {
    if (family.id === 'cheese' || family.id === 'vegetarian-sausage' || family.id === 'fried-potato') {
      return { id: subfamily ? subfamily.id : 'unspecified', label: subfamily ? subfamily.label : 'Outros' };
    }
    return { id: 'default', label: '' };
  }

  // IDs são contratos internos estáveis: rótulos podem mudar sem quebrar referências.
  var TAXONOMY = [
    {
      id: 'soy-textured-protein', label: 'Proteína texturizada de soja', role: 'ingredient',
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
      id: 'vegetarian-burger', label: 'Hambúrgueres vegetais', role: 'patty', priority: 15,
      aliases: ['hamburguer vegetariano', 'hamburguer vegetal', 'hamburguer vegano'],
      signals: [/hamburg(?:uer|ueres)/, /\bburger\b/],
      requires: [/vegetarian/, /vegano/, /vegana/, /vegetal/, /plant based/, /pts/, /proteina texturizada/, /soja/, /seitan/, /gluten/, /grao de bico/, /lentilha/, /ervilha/, /polvilho/, /feijao/, /amido/, /cogumelo/, /champignon/, /quinoa/, /beterraba/, /aveia/, /legumes/, /vegetais/, /abobora/, /cenoura/, /mandioca/],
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
      id: 'beans', label: 'Feijões', role: 'ingredient', priority: 12,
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
      id: 'sauce', label: 'Molhos', role: 'sauce', priority: 30,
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
      id: 'natural-yogurt', label: 'Iogurte natural', role: 'dairy-product',
      signals: [/iogurte/], requires: [/natural/, /caseiro/, /integral/, /desnatado/, /semidesnatado/, /grego/],
      excludes: [/bebida lactea/, /sobremesa lactea/, /sabor/, /morango/, /chocolate/, /frutas/, /vegetal/, /vegano/, /vegana/, /soja/, /coco/],
      variants: [
        { id: 'whole', label: 'Integral', signals: [/integral/] },
        { id: 'semi-skimmed', label: 'Semidesnatado', signals: [/semidesnatado/] },
        { id: 'skimmed', label: 'Desnatado', signals: [/desnatado/] },
        { id: 'greek', label: 'Grego', signals: [/grego/] }
      ]
    },
    {
      id: 'plant-drink', label: 'Bebida vegetal', role: 'beverage',
      signals: [/(leite|bebida) de (soja|aveia|amendoa|amendoim|coco|arroz|castanha)/, /bebida vegetal de (soja|aveia|amendoa|amendoim|coco|arroz|castanha)/, /leite vegetal de (soja|aveia|amendoa|amendoim|coco|arroz|castanha)/],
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
      id: 'tofu', label: 'Tofu', role: 'ingredient', signals: [/\btofu\b/],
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
      id: 'vegetarian-sausage', label: 'Embutido vegetariano', role: 'processed-protein',
      signals: [/(linguica|salsicha|mortadela|presunto)/],
      requires: [/vegetarian/, /vegano/, /vegana/, /soja/, /pts/, /proteina texturizada/, /vegetal/, /seitan/],
      excludes: [/frango/, /suino/, /porco/, /bovino/, /carne/],
      subfamilies: [
        { id: 'sausage', label: 'Salsichas', signals: [/salsicha/] },
        { id: 'linguica', label: 'Linguiças', signals: [/linguica/] },
        { id: 'mortadela', label: 'Mortadelas', signals: [/mortadela/] },
        { id: 'presunto', label: 'Presuntos', signals: [/presunto/] }
      ]
    },
    {
      id: 'rice', label: 'Arroz', role: 'ingredient',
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
      id: 'bread', label: 'Pães', role: 'ingredient', priority: 2,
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
      id: 'cheese-bread', label: 'Pão de queijo', role: 'prepared-food', priority: 9,
      signals: [/pao de queijo/],
      variants: [
        { id: 'frozen', label: 'Congelado', signals: [/congelado/] },
        { id: 'baked', label: 'Assado', signals: [/assado/] }
      ]
    },
    {
      id: 'cheese', label: 'Queijos', role: 'dairy-product',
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
      id: 'fried-potato', label: 'Batata frita', role: 'prepared-food',
      signals: [/batata frita/, /batatas fritas/, /batata palha/, /chips de batata/, /batata chips/],
      excludes: [/batata doce/, /chips de batata doce/],
      subfamilies: [
        { id: 'fries', label: 'Fritas', signals: [/batata frita/, /batatas fritas/] },
        { id: 'shoestring', label: 'Palha', signals: [/batata palha/] },
        { id: 'chips', label: 'Chips', signals: [/chips de batata/, /batata chips/] }
      ],
      variants: [
        { id: 'shoestring', label: 'Palha', signals: [/palha/] },
        { id: 'chips', label: 'Chips', signals: [/chips/] },
        { id: 'air-fryer', label: 'Air fryer', signals: [/air fryer/, /airfryer/] },
        { id: 'frozen', label: 'Congelada', signals: [/congelada/, /congelado/] },
        { id: 'oven', label: 'Assada', signals: [/assada/, /assado/] }
      ]
    },
    {
      id: 'pasta', label: 'Massas e macarrão', role: 'ingredient', priority: 3,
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
      id: 'pizza', label: 'Pizzas', role: 'complete-dish', priority: 9,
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
      id: 'cake', label: 'Bolos', role: 'prepared-food',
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
      id: 'sandwich', label: 'Lanches e sanduíches', role: 'complete-dish', priority: 25,
      signals: [/\bsanduiche\b/, /\bsanduiches\b/, /lanche.{0,35}hamburg/, /lanche.{0,35}(natural|vegetariano|vegetal|queijo|ricota|tofu)/, /hamburg.{0,35}lanche/, /hamburg.{0,60}(completo|montado)/, /hamburg.{0,60}(no|com) pao/, /hamburg.{0,60}(brioche|australiano|queijo|salada|alface|tomate)/, /burger.{0,60}(pao|brioche|queijo|salada)/, /\bcheeseburger\b/, /\bx[- ]?(salada|burguer|burger)\b/, /\bpao.{0,35}com.{0,30}(queijo|ovo|presunto|tomate|frango|hamburg)/],
      excludes: [/sanduicheira/],
      variants: [
        { id: 'natural', label: 'Natural', signals: [/natural/] },
        { id: 'hot', label: 'Quente', signals: [/quente/, /tostado/, /grelhado/] },
        { id: 'cold', label: 'Frio', signals: [/frio/, /fria/] }
      ]
    },
    {
      id: 'seitan', label: 'Seitan', role: 'ingredient', priority: 4,
      signals: [/\bseitan\b/],
      excludes: [/hamburguer/, /salsicha/, /linguica/, /mortadela/, /presunto/],
      variants: [
        { id: 'plain', label: 'Natural', signals: [/natural/, /puro/] },
        { id: 'seasoned', label: 'Temperado', signals: [/temperado/, /temperada/] },
        { id: 'roasted', label: 'Assado', signals: [/assado/, /assada/] }
      ]
    },
  ];
  var ORDERED_TAXONOMY = TAXONOMY.slice().sort(function (a, b) {
    return (b.priority || 0) - (a.priority || 0);
  });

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

    var nameText = normalize(food.name || '');
    if (!nameText) return null;
    var evidenceText = normalize([food.name, food.preparation, food.description, food.category, food.brand].filter(Boolean).join(' '));
    var role = detectFoodRole(nameText, evidenceText);

    // Uma escolha manual explícita continua prevalecendo sobre a inferência automática.
    if (override && override.familyId) {
      var manualFamily = TAXONOMY.find(function (family) { return family.id === override.familyId; });
      if (!manualFamily) return null;
      return resultFor(manualFamily, evidenceText, 'manual', override, role);
    }
    if (role === 'ambiguous-burger') return null;

    for (var i = 0; i < ORDERED_TAXONOMY.length; i++) {
      var family = ORDERED_TAXONOMY[i];
      var familyRole = family.role || 'ingredient';
      if (role !== familyRole) continue;
      var aliasMatch = (family.aliases || []).some(function (alias) { return (' ' + nameText + ' ').indexOf(' ' + normalize(alias) + ' ') >= 0; });
      if (!matches(nameText, family.signals) && !aliasMatch) continue;
      if (matches(nameText, family.excludes)) continue;
      if (family.requires && !matches(evidenceText, family.requires)) continue;
      var confidence = family.requires && !matches(nameText, family.requires) ? 'supported' : 'high';
      return resultFor(family, evidenceText, confidence, null, role);
    }
    return null;
  }

  function resultFor(family, text, confidence, override, role) {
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
    var cohort = cohortFor(family, subfamily);
    return {
      familyId: family.id, familyLabel: family.label,
      role: role || family.role || 'ingredient',
      cohortId: cohort.id, cohortLabel: cohort.label,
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
      var familyId = classification.familyId;
      if (!byFamily[familyId]) byFamily[familyId] = {
        label: classification.familyLabel, cohorts: Object.create(null)
      };
      var cohortId = classification.cohortId || 'default';
      if (!byFamily[familyId].cohorts[cohortId]) byFamily[familyId].cohorts[cohortId] = {
        id: cohortId, label: classification.cohortLabel || '', items: []
      };
      byFamily[familyId].cohorts[cohortId].items.push({ key: key, food: food, classification: classification });
    });

    var families = [];
    Object.keys(byFamily).forEach(function (familyId) {
      var family = byFamily[familyId];
      var cohortIds = Object.keys(family.cohorts);
      cohortIds.forEach(function (cohortId) {
        var cohort = family.cohorts[cohortId];
        cohort.items.sort(function (a, b) {
          return String(a.food.name || a.key).localeCompare(String(b.food.name || b.key), 'pt-BR');
        });
        var split = cohortIds.length > 1;
        families.push({
          id: split ? familyId + '--' + cohortId : familyId,
          familyId: familyId,
          cohortId: cohortId,
          label: family.label + (split && cohort.label ? ' · ' + cohort.label : ''),
          familyLabel: family.label,
          items: cohort.items
        });
      });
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
