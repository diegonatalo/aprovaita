### Testes

```bash
pnpm test
```

Usa [Vitest](https://vitest.dev). Os testes cobrem o banco de questões (estrutura e consistência do conteúdo), a correção e a nota, a montagem dos simulados, a exclusão de todos os dados, o formatador de tempo e nota, o salvamento e a importação do progresso, os redirecionamentos e as regras do service worker. Também testam os componentes da interface (questão, prova, simulado, revisão, backup, páginas legais) e os hooks de progresso e tema, com [Testing Library](https://testing-library.com). O motor dos simulados tem também um script próprio, `pnpm test:engine`.

Para reexecutar ao salvar: `pnpm test:watch`.

Os testes de ponta a ponta (Playwright, em `e2e/`) abrem o app no Chromium e percorrem os fluxos inteiros: marcar um tópico como visto, corrigir um quiz e ver o erro no caderno, retomar um simulado depois de recarregar, a mesma prova aberta em duas abas (sem perder resposta nem gravar duas tentativas), exportar e importar o progresso (com confirmação), o aviso de progresso de outra versão, a landing levando ao app, os endereços antigos redirecionando para `/app`, o app funcionando sem internet depois da primeira visita, abrir as páginas sem erros (e a 404) passar o [axe](https://github.com/dequelabs/axe-core) (WCAG 2.1, níveis A e AA) nas telas principais, nos temas claro e escuro, sem rolagem lateral a 320 px e com o foco certo no simulado.

```bash
pnpm exec playwright install chromium   # só na primeira vez
pnpm test:e2e                           # gera o build e testa contra ele
```
