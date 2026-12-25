### Testes

```bash
pnpm test
```

Usa [Vitest](https://vitest.dev). Os testes cobrem o banco de questões (estrutura e consistência do conteúdo, inclusive os links entre tópicos), a correção e a nota, a montagem dos simulados, a exclusão de todos os dados, o formatador de tempo e nota, o salvamento (inclusive quando o navegador não deixa gravar) e a importação do progresso, os textos da landing contra o banco, os redirecionamentos e as regras do service worker. Também testam os componentes da interface (questão, quiz, prova, resultado, simulado, revisão, painel de progresso, backup, páginas legais) e os hooks de progresso e tema, com [Testing Library](https://testing-library.com). O motor dos simulados tem também um script próprio, `pnpm test:engine`.

Para reexecutar ao salvar: `pnpm test:watch`.

Os testes de ponta a ponta (Playwright, em `e2e/`) abrem o app no Chromium e percorrem:

- **Estudo:** marcar um tópico como visto, corrigir um quiz e ver o erro no caderno.
- **Simulado:** retomar depois de recarregar e a mesma prova aberta em duas abas, sem perder respostas.
- **Progresso:** exportar e importar (com confirmação), o aviso de progresso de outra versão ou danificado e apagar todos os dados.
- **Navegação:** a landing levando ao app, os endereços antigos redirecionando para `/app`, o app sem internet depois da primeira visita, as páginas sem erros e a 404.
- **Acessibilidade:** o [axe](https://github.com/dequelabs/axe-core) (WCAG 2.1, níveis A e AA) nas telas principais, numa área com tópicos vistos e dominados e no resultado do simulado reduzido, nos temas claro e escuro, sem rolagem lateral a 320 px e com o foco certo no simulado.

```bash
pnpm exec playwright install chromium   # só na primeira vez
pnpm test:e2e                           # gera o build e testa contra ele
```
