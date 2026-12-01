# FORMA

Aplicativo web progressivo (PWA) para organização de treinos, alimentação e acompanhamento da evolução.

Produção: https://formafitapp.vercel.app/

## Como o projeto funciona

O FORMA é atualmente uma aplicação estática: o ponto de entrada é `index.html`, os estilos ficam em `styles/`, os scripts em `js/`, e o service worker em `sw.js`. A publicação é integrada ao Vercel a partir da branch `main`.

Não há `package.json` no estado atual porque a aplicação não depende de um processo de build Node/npm para ser servida. Não crie um pipeline de build ou mova arquivos para outra estrutura sem primeiro verificar os caminhos referenciados em `index.html`, `sw.js` e nos próprios módulos.

## Estrutura atual

- `index.html`: estrutura e ponto de entrada da interface.
- `styles/`: folhas de estilo carregadas pelo HTML.
- `js/`: módulos JavaScript carregados em ordem pelo HTML.
- `assets` e arquivos da raiz: ícones, manifesto e recursos da PWA.
- `sw.js`: cache offline e atualização da aplicação.
- `tests/`: testes automatizados em Node.js.
- `.github/workflows/`: validações e automações do GitHub Actions.

Os nomes numerados de alguns arquivos JS/CSS refletem a extração incremental de código legado. A renomeação ou reorganização deve ser feita em uma mudança isolada, atualizando todas as referências no HTML, no service worker e nos testes.

## Desenvolvimento seguro

1. Trabalhe em uma branch curta criada a partir de `main`.
2. Faça uma alteração funcional por PR.
3. Antes de integrar, confira o diff completo e execute os testes aplicáveis.
4. Não faça alterações no Supabase ou nos dados dos usuários durante refatorações de interface.
5. Ao adicionar/remover recursos estáticos, atualize a lista `CORE` e a versão de cache em `sw.js`, quando aplicável.
6. Preserve a ordem dos scripts clássicos em `index.html`; eles podem depender de funções e variáveis globais declaradas anteriormente.
7. Não envie backups ZIP ou dados pessoais para a raiz do repositório sem uma necessidade documentada.

## Testes

Os testes disponíveis podem ser executados com Node.js:

```bash
node --test tests/*.test.cjs
```

A validação de sintaxe e os workflows em `.github/workflows/` também devem ser conferidos nos Pull Requests.

## Branches e Pull Requests

- `main` é a referência de produção.
- Mantenha abertas apenas PRs com trabalho ativo e objetivo claro.
- Antes de apagar uma branch, confirme que seu conteúdo foi integrado, descartado conscientemente ou preservado em uma referência de backup.
- Não apague branches de funcionalidades apenas pelo nome ou por parecerem antigas: compare seu conteúdo com `main` e confira PRs associados.
- Prefira branches temporárias com prefixos `feat/`, `fix/` ou `refactor/`; use `backup/` apenas para referências temporárias de segurança e defina quando poderão ser removidas.

## Dados e serviços externos

A aplicação utiliza serviços externos para autenticação e sincronização. Mudanças em tabelas, políticas, autenticação, variáveis de ambiente ou dados do Supabase devem ser tratadas como tarefas separadas, com backup e validação próprios.
