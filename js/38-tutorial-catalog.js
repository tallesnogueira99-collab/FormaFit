/* FORMA — catálogo versionado da Central de Aprendizado.
 * Conteúdo separado do motor para permitir ampliar e revisar tutoriais sem alterar a lógica.
 */
(function(){
 'use strict';
 if(window.FORMALearningCatalog)return;
 const step=(title,text,tab,selector,mode)=>({title,text,tab,selector,mode});
 const make=(id,title,category,description,steps)=>({id,title,category,description,steps});
 const C=[];
 C.push(make('complete','Conheça o FORMA — tutorial completo','Comece aqui','Uma visita guiada pelas áreas principais, do perfil ao acompanhamento.',[
  step('Bem-vindo ao FORMA','O FORMA reúne treinamento, alimentação, biblioteca e acompanhamento. Este passeio mostra onde cada recurso fica. Você pode sair quando quiser e continuar depois.','inicio','.area-brand-trigger'),
  step('Navegue entre as áreas','Use a marca FORMA no cabeçalho para alternar entre Treinos e Nutrição. O menu principal apresenta as abas disponíveis na área selecionada.','inicio','.area-brand-trigger'),
  step('Configure seu ponto de partida','Seu perfil reúne informações usadas como referência nos planejamentos e nas estimativas. Revise idade, altura, peso, objetivos e preferências nas configurações.','inicio','#profileBadge'),
  step('Organize a semana de musculação','Na área Treinos, escolha o dia e consulte a ficha. As fichas podem ser montadas, copiadas e reorganizadas; confira o destino antes de substituir conteúdo.','treino','#weekButtons'),
  step('Monte uma ficha','O construtor permite escolher exercícios, ordenar a sequência e configurar séries, repetições ou duração e descanso. Salve somente quando estiver satisfeito com a ficha.','treino','#weekButtons'),
  step('Conheça a biblioteca','A biblioteca permite pesquisar exercícios, consultar instruções e encontrar alternativas. A ficha detalhada é informativa; ajustes da execução pertencem à ficha de treino.','biblioteca','#libraryExerciseSection'),
  step('Registre uma sessão','Inicie uma sessão para registrar o que realmente executou. Diferencie a ficha planejada do treino realizado e finalize a sessão para consolidar o histórico.','treino','#startWorkoutSession'),
  step('Explore o cardiovascular','Alterne para Cardiovascular para consultar atividades e planos. Planejar uma atividade não significa que ela já foi realizada.','treino','#workoutModeCardio','cardio'),
  step('Registre sua alimentação','No Diário, adicione alimentos ou refeições e informe as quantidades consumidas. Somente registros efetivos entram nos totais do dia.','dieta','#foodEntryChoice'),
  step('Mantenha sua biblioteca nutricional','A biblioteca alimentar guarda alimentos personalizados e refeições reutilizáveis. Confira a base de medida, os valores e a fonte antes de salvar ou importar.','nutritionLibrary','#foodLibraryForm'),
  step('Acompanhe seu progresso','A área Progresso reúne tendências de treinamento, cardio, alimentação e corpo. Observe períodos e contexto; calorias estimadas não são medições diretas.','progresso','#progressTrainingTab'),
  step('Proteja e sincronize seus dados','Use a mesma conta para sincronizar entre dispositivos e faça backups periódicos. Antes de restaurar ou importar, leia a prévia e confirme o que será alterado.','inicio','#toolsTrigger')
 ]));
 const add=(id,title,cat,desc,tab,selector,extra)=>{
  const mode=extra&&extra.mode;
  const defaults=[
   step('Encontre o recurso',desc,tab,selector,mode),
   step('Confira as opções','Observe os campos, comandos e informações disponíveis. Leia os rótulos e confira os valores antes de confirmar qualquer alteração.',tab,extra&&extra.second||selector,mode),
   step('Conclua com segurança','Quando terminar, salve ou confirme somente se os dados estiverem corretos. Você pode voltar a este tutorial pela Central de Aprendizado.',tab,extra&&extra.third||selector,mode)
  ];
  const guided={
   'build-workout':[
    step('Abra o construtor','Na ficha do dia, use “Montar plano de treino”. O construtor abre em uma janela própria e mantém o rascunho separado até você salvar.','treino','#formaOpenWorkoutBuilder'),
    step('Identifique sua ficha','Defina o nome do treino e, se desejar, o foco muscular. Esses campos organizam a ficha, mas não substituem a seleção dos exercícios.','treino','#formaBuilderWorkoutName'),
    step('Adicione exercícios','Toque em “Adicionar da biblioteca”, pesquise e selecione um ou mais exercícios. Depois confira a ordem e as configurações de cada item.','treino','#formaBuilderAdd'),
    step('Revise e salve','Confira o resumo e use “Salvar treino”. Se sair antes, o rascunho pode ser retomado; salvar aplica a ficha ao dia selecionado.','treino','#formaBuilderSave')
   ],
   'food-import':[
    step('Abra a importação','Acesse Importar e exportar e selecione a opção de importar arquivo. Use somente um documento compatível com o modelo do FORMA.','configuracoes','#unifiedImportBtn'),
    step('Selecione e confira o arquivo','Escolha o PDF. O FORMA tenta identificar alimentos e apresenta uma prévia; verifique nomes, bases de medida e valores nutricionais.','configuracoes','#settingsImportPreview'),
    step('Confirme os itens corretos','Revise duplicatas e linhas inválidas. Confirme somente quando a prévia corresponder ao que deseja cadastrar; a importação não registra consumo no diário.','configuracoes','#settingsImportStatus')
   ],
   'meal-import':[
    step('Abra a importação','Acesse Importar e exportar e selecione o arquivo de refeições compatível.','configuracoes','#unifiedImportBtn'),
    step('Revise a prévia','Confira nomes das refeições, ingredientes, quantidades e vínculos com os alimentos disponíveis.','configuracoes','#settingsImportPreview'),
    step('Confirme com atenção','Confirme somente depois de revisar os itens aceitos e ignorados. Importar uma refeição não significa registrá-la como consumida.','configuracoes','#settingsImportStatus')
   ],
   'import-workout':[
    step('Abra Treinos','Na área de musculação, encontre a opção de importar plano ou ficha.','treino','#chooseWorkoutImport'),
    step('Selecione e revise','Escolha o PDF compatível e confira a prévia, os dias e os exercícios reconhecidos antes de aplicar.','treino','#workoutImportPreview'),
    step('Aplique somente após conferir','A importação pode alterar o planejamento. Leia o resumo e confirme apenas se o conteúdo e o destino estiverem corretos.','treino','#applyWorkoutImport')
   ],
   'run-workout':[
    step('Inicie a sessão','Abra a ficha do dia e toque em “Iniciar treino”. A sessão registra o que você realmente executar.','treino','#startWorkoutSession'),
    step('Registre o exercício','Durante a sessão, confira o exercício atual e registre as séries, cargas e repetições realizadas.','treino','#sessionExercisePanel'),
    step('Finalize para salvar','Ao terminar, use a opção de finalizar. Pausar não é o mesmo que concluir; o histórico deve refletir o que foi realizado.','treino','#finishWorkout')
   ],
   'exercise-library':[
    step('Pesquise um exercício','Use a busca e os filtros para localizar um exercício na biblioteca.','biblioteca','#exerciseSearch'),
    step('Consulte os resultados','Abra a ficha informativa e confira músculos trabalhados, equipamentos, instruções e observações.','biblioteca','#exerciseLibraryResults'),
    step('Escolha com critério','Use favoritos ou alternativas quando necessário. Confira a ficha antes de adicionar o exercício ao seu planejamento.','biblioteca','#exerciseFavoritesResults')
   ],
   'food-library':[
    step('Abra o cadastro de alimento','Na Biblioteca alimentar, expanda “Cadastrar ou editar alimento”.','nutritionLibrary','#foodLibraryEditor'),
    step('Preencha a referência nutricional','Informe nome, base por 100 g/ml, calorias, proteínas, carboidratos e gorduras. Registre também fonte e preparo quando disponíveis.','nutritionLibrary','#foodLibraryName'),
    step('Confira e salve','Revise unidade e valores antes de salvar. O alimento ficará disponível para registros futuros, sem alterar refeições já registradas.','nutritionLibrary','#foodLibrarySave')
   ],
   'cardio-plan':[
    step('Abra Cardiovascular','Na área Treinos, alterne para Cardiovascular e escolha a opção de montar ou personalizar uma atividade.','treino','#workoutModeCardio','cardio'),
    step('Configure o plano','Informe nome, modalidade, duração e intensidade. Se houver etapas ou intervalos, revise cada fase do planejamento.','treino','#cardioPlanName','cardio'),
    step('Revise e salve','Confira a prévia e salve o plano. Ele ficará disponível para iniciar uma sessão, mas não será contado como atividade realizada.','treino','#saveCardioPlan','cardio')
   ],
   'cardio-session':[
    step('Escolha uma atividade','Abra a área Cardiovascular e selecione um plano ou atividade disponível.','treino','#startCardioSession','cardio'),
    step('Acompanhe a sessão','Durante a execução, confira a etapa atual, o tempo decorrido e os parâmetros exibidos.','treino','#cardioLiveView','cardio'),
    step('Finalize a atividade','Ao terminar, finalize a sessão para salvar o registro. Confira os dados disponíveis no histórico.','treino','#finishCardioSession','cardio')
   ]
  };
  C.push(make(id,title,cat,desc,guided[id]||defaults));
 };
 // Primeiros passos e perfil
 add('navigation','Navegação e áreas do FORMA','Primeiros passos','Entenda como alternar entre Treinos e Nutrição e localizar as abas principais.','inicio','.area-brand-trigger');
 add('profile','Configurar e atualizar o perfil','Primeiros passos','Veja onde consultar e atualizar dados pessoais, objetivos e preferências.','inicio','#profileBadge');
 add('profiles','Gerenciar perfis locais','Primeiros passos','Entenda a diferença entre perfis locais deste dispositivo e uma conta FORMA sincronizada.','inicio','#profileBadge');
 add('account','Conta e sincronização','Conta e dados','Aprenda a entrar com Google ou e-mail e conferir o estado da sincronização.','inicio','#profileBadge');
 add('install','Instalar o FORMA','Conta e dados','Adicione o FORMA à tela inicial ou ao computador pelo recurso de instalação do navegador.','inicio','#toolsTrigger');
 // Musculação
 add('weekly-plan','Organizar a semana de treinos','Musculação','Conheça os dias da semana, fichas, descanso e ações de organização.','treino','#weekButtons');
 add('build-workout','Construir uma ficha de musculação','Musculação','Monte uma ficha escolhendo exercícios, ordem, séries, repetições ou duração e descanso.','treino','#weekButtons');
 add('add-exercises','Adicionar e ordenar exercícios','Musculação','Escolha exercícios da biblioteca e organize a sequência da ficha.','treino','#weekButtons');
 add('exercise-settings','Personalizar um exercício na ficha','Musculação','Entenda como ajustar séries, repetições, duração, descanso e parâmetros próprios da execução.','treino','#weekButtons');
 add('timed-exercises','Exercícios por duração','Musculação','Configure exercícios realizados por tempo, em segundos ou minutos, em vez de usar repetições.','treino','#weekButtons');
 add('superset','Bi-set, tri-set e super-set','Métodos de treino','Agrupe exercícios em uma sequência e entenda a ordem e a conclusão de cada bloco.','treino','#weekButtons');
 add('dropset','Drop-set','Métodos de treino','Configure reduções de carga dentro de uma sequência e confira como registrar cada etapa.','treino','#weekButtons');
 add('pyramid','Pirâmides crescente e decrescente','Métodos de treino','Entenda a progressão ou redução de carga e repetições entre as séries.','treino','#weekButtons');
 add('rest-pause','Rest-pause e métodos avançados','Métodos de treino','Conheça a configuração dos métodos avançados e como eles aparecem durante a execução.','treino','#weekButtons');
 add('move-copy-workout','Mover, copiar e trocar fichas','Musculação','Reorganize a semana. Confira se o dia de destino já possui ficha ou dados que poderão ser substituídos.','treino','#weekButtons');
 add('run-workout','Executar uma sessão de musculação','Musculação','Inicie o treino, registre séries realizadas, cargas, repetições e intervalos e finalize a sessão.','treino','#startWorkoutSession');
 add('pause-resume','Pausar e retomar um treino','Musculação','Entenda como interromper temporariamente e continuar uma sessão sem confundir pausa com finalização.','treino','#startWorkoutSession');
 add('workout-history','Histórico e desempenho muscular','Progresso','Consulte sessões concluídas e tendências de desempenho registradas.','progresso','#progressTrainingTab');
 // Biblioteca exercícios
 add('exercise-library','Pesquisar na biblioteca de exercícios','Biblioteca','Encontre exercícios, consulte grupos musculares, equipamentos e instruções.','biblioteca','#libraryExerciseSection');
 add('exercise-substitutes','Encontrar e comparar substitutos','Biblioteca','Compare alternativas e avalie diferenças de movimento, músculos e equipamentos antes de trocar um exercício.','biblioteca','#libraryExerciseSection');
 add('custom-exercise','Criar exercício personalizado','Biblioteca','Entenda como cadastrar um exercício próprio e revisar suas informações antes de utilizá-lo.','biblioteca','#libraryExerciseSection');
 // Cardio
 add('cardio-library','Conhecer a biblioteca cardiovascular','Cardiovascular','Explore modalidades e tipos de atividade disponíveis.','treino','#workoutModeCardio',{mode:'cardio',second:'#workoutCardioPanel'});
 add('cardio-plan','Criar um plano cardiovascular','Cardiovascular','Monte um planejamento de atividade e diferencie o plano das sessões realizadas.','treino','#workoutModeCardio',{mode:'cardio',second:'#workoutCardioPanel'});
 add('cardio-custom','Cadastrar atividade cardiovascular','Cardiovascular','Cadastre uma modalidade personalizada e confira duração, intensidade e parâmetros disponíveis.','treino','#workoutModeCardio',{mode:'cardio',second:'#workoutCardioPanel'});
 add('cardio-session','Registrar uma sessão cardiovascular','Cardiovascular','Registre uma atividade realizada, incluindo duração e demais dados disponíveis, e finalize a sessão.','treino','#workoutModeCardio',{mode:'cardio',second:'#workoutCardioPanel'});
 add('cardio-calories','Entender estimativas cardiovasculares','Cardiovascular','Veja como modalidade, duração e intensidade participam da estimativa energética. O resultado é aproximado, não uma medição direta.','progresso','#progressCardioTab');
 add('cardio-history','Consultar histórico cardiovascular','Progresso','Consulte sessões realizadas e indicadores cardiovasculares ao longo do tempo.','progresso','#progressCardioTab');
 // Alimentação
 add('food-diary','Registrar alimentos no diário','Alimentação','Escolha um alimento, informe a quantidade e associe o registro à refeição correta.','dieta','#foodEntryChoice');
 add('food-amounts','Informar quantidades e porções','Alimentação','Entenda unidades, gramas, mililitros e a base nutricional usada no cálculo.','dieta','#foodEntryChoice');
 add('saved-meals','Criar e reutilizar refeições','Alimentação','Combine alimentos, salve uma refeição e reutilize-a no diário quando consumir.','dieta','#openSavedMeals');
 add('food-library','Cadastrar alimento manualmente','Alimentação','Cadastre nome, base de medida, calorias, macronutrientes, preparo e fonte de referência.','nutritionLibrary','#foodLibraryForm');
 add('food-import','Importar alimentos por arquivo','Arquivos e importações','Selecione um arquivo compatível, confira a prévia, identifique duplicatas e confirme apenas os itens corretos.','configuracoes','#unifiedImportBtn');
 add('meal-import','Importar refeições por arquivo','Arquivos e importações','Importe refeições, confira ingredientes e quantidades e verifique o resultado antes de confirmar.','configuracoes','#unifiedImportBtn');
 add('nutrition-goals','Entender e configurar metas nutricionais','Alimentação','Conheça calorias e macronutrientes, confira a origem das metas e entenda quando elas passam a orientar o diário.','nutritionOverview','#foodGoalsModal');
 add('nutrition-planning','Planejar refeições e ciclos nutricionais','Alimentação','Organize refeições e ciclos sem confundir o planejamento com o consumo registrado.','nutritionPlanning','#foodPlanningDetails');
 add('nutrition-progress','Acompanhar o progresso alimentar','Progresso','Compare consumo registrado e metas, observando períodos e consistência.','progresso','#progressNutritionTab');
 // Progresso e documentos
 add('body-progress','Registrar peso e avaliações corporais','Progresso','Registre peso e avaliações e interprete tendências sem depender de uma única medição.','progresso','#progressBodyTab');
 add('calorie-estimates','Entender calorias estimadas','Progresso','Diferencie calorias estimadas, valores informados e medições. As estimativas têm limitações e não substituem avaliação profissional.','progresso','#progressBodyTab');
 add('import-workout','Importar ficha de treino ou plano','Arquivos e importações','Use o arquivo compatível, confira a prévia e entenda o que será criado ou atualizado.','configuracoes','#unifiedImportBtn');
 add('import-cardio','Importar plano ou atividade cardiovascular','Arquivos e importações','Selecione o documento, confira a estrutura identificada e confirme somente após revisar os dados.','configuracoes','#unifiedImportBtn');
 add('export-reports','Exportar relatórios e planos','Arquivos e importações','Encontre as opções de exportação e escolha o conteúdo adequado para compartilhar ou guardar.','configuracoes','#exportBackupSettingsBtn');
 add('backup-create','Criar backup completo','Conta e dados','Gere um backup e guarde o arquivo em local seguro. Ele pode conter informações pessoais.','configuracoes','#exportBackupSettingsBtn');
 add('backup-restore','Restaurar backup','Conta e dados','Confira a origem e o conteúdo do backup antes de restaurar, pois a operação pode substituir dados do perfil.','configuracoes','#restoreBackupSettingsBtn');
 add('offline','Usar o FORMA offline e atualizar','Conta e dados','Entenda o uso com conexão limitada, o cache do aplicativo e como recarregar após uma atualização.','inicio','#toolsTrigger');
 add('troubleshooting','Resolver problemas comuns','Ajuda e suporte','Aprenda os primeiros passos para investigar importações, sincronização, telas desatualizadas e registros ausentes.','inicio','#toolsTrigger');
 window.FORMALearningCatalog=C;
})();