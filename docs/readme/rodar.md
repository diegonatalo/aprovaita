Requer [Node.js](https://nodejs.org) 24 ou mais novo e [pnpm](https://pnpm.io).

```bash
git clone https://github.com/diegonatalo/aprovaita.git
cd aprovaita
pnpm install
pnpm dev        # http://localhost:3000
```

| Comando | O que faz |
|---|---|
| `pnpm dev` | Servidor de desenvolvimento |
| `pnpm build` | Confere o conteúdo (`pnpm validate`) e gera o build de produção |
| `pnpm lint` | Roda o ESLint |
| `pnpm validate` | Confere o conteúdo: fontes, gabaritos e alternativas (`validate:strict` trata avisos como erros) |
| `pnpm test:engine` | Testa a correção e a montagem dos simulados |
| `pnpm test:e2e` | Roda os testes de ponta a ponta (Playwright) |
