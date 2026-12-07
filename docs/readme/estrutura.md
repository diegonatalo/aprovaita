```text
├── app/          rotas: landing (/), o app em /app (início, conteúdo, simulado, revisão e progresso), /privacidade e /termos
│   └── app/questoes/route.ts  banco de questões em JSON estático, gerado no build
├── components/   interface: navegação, questões, prova, painéis
├── hooks/        estado no navegador: progresso, prova em andamento, banco de questões e tema
├── lib/          carga do conteúdo, correção, simulados, armazenamento local, parâmetros da prova (exam.ts) e identidade do site (site.ts)
└── types/        tipos do domínio
content/          um tópico por pasta: explicação e questões
scripts/          validação do conteúdo e testes do motor
e2e/              testes de ponta a ponta (Playwright)
public/           ícone, manifest e service worker
docs/             fontes e capturas de tela deste README
```
