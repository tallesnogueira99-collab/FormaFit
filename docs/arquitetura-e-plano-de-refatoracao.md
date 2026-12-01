# Arquitetura e limpeza estrutural do FORMA

## Estado confirmado em 2026-12-01

O FORMA permanece uma PWA estática, sem etapa de build Node/npm. O ponto de entrada é `index.html`; os scripts são carregados como scripts clássicos e síncronos, na ordem do documento. O service worker mantém uma lista explícita de arquivos em cache.

A árvore atual contém um legado JavaScript extraído em arquivos numerados, com grande concentração de lógica em `js/02-inline-script-02.js` (aprox. 466 KB), `js/03-inline-script-03.js` (aprox. 119 KB) e `js/13-inline-script-13.js` (aprox. 128 KB). O CSS também é incremental e numerado, com concentração em `styles/01-inline-style-01.css` (aprox. 147 KB) e `styles/04-inline-style-04.css` (aprox. 70 KB). O HTML tem aproximadamente 166 KB.

## Restrições técnicas importantes

- Os scripts clássicos podem depender de funções e variáveis globais criadas por scripts anteriores.
- Há extensões que envolvem funções existentes em tempo de execução; trocar ordem, escopo ou formato de carregamento pode alterar o comportamento.
- `sw.js` precisa refletir exatamente os recursos estáticos carregados pela aplicação e receber nova versão de cache quando os arquivos mudarem.
- A aplicação usa persistência local e sincronização externa. Esta limpeza não altera dados, autenticação, tabelas, políticas ou configuração do Supabase.
- Não introduzir `type="module"`, `async`, `defer`, bundler ou dependências npm como parte de uma limpeza mecânica.

## Estratégia de modularização progressiva

A modularização deve ocorrer por fatias funcionais, não por divisão automática dos arquivos numerados. Cada fatia precisa primeiro identificar suas funções globais, estado compartilhado, eventos, pontos de inicialização e consumidores.

## Primeira fatia funcional extraída

O progresso nutricional foi extraído para `js/21-nutrition-progress.js`. O módulo contém o resumo nutricional, a análise por período, os indicadores de micronutrientes e composição corporal e a geração dos dados/relatórios nutricionais. A extração preserva as funções públicas usadas por scripts legados por meio de exportação explícita em `window`.

O módulo é carregado antes do núcleo legado porque o núcleo registra callbacks que referenciam `renderNutritionProgress` durante sua inicialização. As dependências compartilhadas (`state`, `FOOD_DB`, `# Arquitetura e limpeza estrutural do FORMA

## Estado confirmado em 2026-12-01

O FORMA permanece uma PWA estática, sem etapa de build Node/npm. O ponto de entrada é `index.html`; os scripts são carregados como scripts clássicos e síncronos, na ordem do documento. O service worker mantém uma lista explícita de arquivos em cache.

A árvore atual contém um legado JavaScript extraído em arquivos numerados, com grande concentração de lógica em `js/02-inline-script-02.js` (aprox. 466 KB), `js/03-inline-script-03.js` (aprox. 119 KB) e `js/13-inline-script-13.js` (aprox. 128 KB). O CSS também é incremental e numerado, com concentração em `styles/01-inline-style-01.css` (aprox. 147 KB) e `styles/04-inline-style-04.css` (aprox. 70 KB). O HTML tem aproximadamente 166 KB.

## Restrições técnicas importantes

- Os scripts clássicos podem depender de funções e variáveis globais criadas por scripts anteriores.
- Há extensões que envolvem funções existentes em tempo de execução; trocar ordem, escopo ou formato de carregamento pode alterar o comportamento.
- `sw.js` precisa refletir exatamente os recursos estáticos carregados pela aplicação e receber nova versão de cache quando os arquivos mudarem.
- A aplicação usa persistência local e sincronização externa. Esta limpeza não altera dados, autenticação, tabelas, políticas ou configuração do Supabase.
- Não introduzir `type="module"`, `async`, `defer`, bundler ou dependências npm como parte de uma limpeza mecânica.

## Estratégia de modularização progressiva

A modularização deve ocorrer por fatias funcionais, não por divisão automática dos arquivos numerados. Cada fatia precisa primeiro identificar suas funções globais, estado compartilhado, eventos, pontos de inicialização e consumidores.

, `dateKey`, `foodFmt`, `formatDate` e outras) são lidas apenas quando as funções são executadas, após a inicialização do núcleo.

Foram adicionados testes isolados para a API pública, validação de registros e agregação diária, além de um teste de ordem de carregamento. O service worker recebeu o novo recurso e teve a versão de cache incrementada.

## Próximas fatias de extração

1. Progresso de treinos e relatórios de desempenho;
2. diário alimentar, cadastro de alimentos e refeições salvas;
3. edição e execução de treinos, preservando estado compartilhado;
4. importação, exportação e PDF;
5. autenticação, sincronização e persistência — somente com testes específicos e plano de reversão.

Um módulo só deve ser extraído quando os consumidores estiverem mapeados e os testes de comportamento cobrirem a API que permanecerá pública. Até lá, manter a ordem e o escopo atuais é mais seguro do que renomear ou dividir o monólito.

## CSS e HTML

- Não concatenar folhas de estilo: a ordem atual pode representar precedência intencional de cascata.
- Não remover regras duplicadas sem comparar seletores, especificidade, media queries e ordem.
- Manter a estrutura semântica e os IDs existentes do HTML; scripts consultam elementos por ID e atributos data.
- A extração do HTML deve ser feita por componente/área, preservando IDs, acessibilidade e ordem de inicialização.

## Validações automatizadas

O workflow de validação verifica a sintaxe de todos os arquivos JavaScript e executa `node --test tests/*.test.cjs`. O teste de integridade verifica referências locais do HTML, ausência de arquivos JS/CSS órfãos, correspondência com o cache do service worker e carregamento síncrono dos scripts clássicos.

## Critérios para remover ou consolidar arquivos

Um arquivo só pode ser removido após:
1. confirmar ausência de referências no HTML, CSS, JavaScript, service worker, testes e workflows;
2. confirmar que não contém dados ou conteúdo de usuário;
3. comparar seu conteúdo com a versão vigente e com branches/PRs ativas;
4. manter backup e validar a aplicação após a remoção.

## Limite desta etapa

Esta rodada fortalece a auditoria e os guardrails sem reescrever os arquivos centrais. A extração funcional dos grandes scripts deve ser feita em PRs menores, uma área por vez, com testes comportamentais próprios. Não é seguro afirmar que uma divisão ampla do monólito foi concluída apenas porque os arquivos foram renomeados.
