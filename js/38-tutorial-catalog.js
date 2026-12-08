/* FORMA — catálogo temporário do piloto de tutoriais simulados.
 * Somente a montagem de plano de musculação fica disponível nesta fase.
 */
(function(){
 'use strict';
 window.FORMALearningCatalog=[{
  id:'build-workout',
  title:'Montar um plano de musculação do início ao fim',
  category:'Musculação',
  description:'Aprenda a escolher o dia, nomear o treino, selecionar e ordenar exercícios, configurar séries, repetições ou duração, descanso e métodos de execução, revisar e salvar com segurança.',
  steps:[
   'Boas-vindas e isolamento da simulação','Navegação até Treinos','Escolha do dia da semana','Entenda a ficha existente','Abrir o construtor','Conheça a estrutura do construtor','Nome do treino','Foco muscular opcional','Rascunho e salvamento','Abrir biblioteca','Pesquisar e filtrar','Selecionar exercícios','Confirmar seleção','Ordenar exercícios','Configurar séries','Repetições ou duração','Descanso','Métodos de execução','Bi-set e tri-set','Super-set','Drop-set','Pirâmides crescente e decrescente','Rest-pause','Revisão da ficha','Salvar a simulação','Boas práticas','Verificação final'
  ].map((title,index)=>({title,index:index+1}))
 }];
})();