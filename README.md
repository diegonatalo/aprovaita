<!-- Arquivo gerado pelo readme-kit. Não edite aqui: altere docs/readme/ e rode "readme-kit build". -->
<div align="center">

<img src="docs/assets/banner.svg" alt="Aprova Ita: Estude para a Câmara de Itanhaém direto do celular. Stack: Next.js 16, React 19, TypeScript 6, Tailwind CSS 4" width="100%" />

<a href="https://aprovaita.vercel.app"><img src="docs/assets/btn-demo.svg" alt="Abrir o app ↗" height="46" /></a>

[![CI](https://github.com/diegonatalo/aprovaita/actions/workflows/ci.yml/badge.svg)](https://github.com/diegonatalo/aprovaita/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232a?style=flat-square&logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript_6-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)
![Dados no navegador](https://img.shields.io/badge/dados-s%C3%B3_no_seu_navegador-0a6b7c?style=flat-square)
![Licença](https://img.shields.io/badge/licen%C3%A7a-MIT-16a34a?style=flat-square)

<a href="#demonstração">Demonstração</a> · <a href="#como-funciona">Como funciona</a> · <a href="#rodando-localmente">Rodando localmente</a> · <a href="#próximos-passos">Próximos passos</a>

<br />

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/shot-01.svg" /><img src="docs/assets/shot-01-light.svg" alt="Tela inicial do Aprova Ita: contagem regressiva para a prova, progresso geral e áreas de estudo" width="100%" /></picture>

</div>

## Sobre

<img src="public/icon.svg" alt="Logo do Aprova Ita: um check branco sobre fundo verde-petróleo, com um sol coral e uma onda" width="84" height="84" />

Explicações objetivas, questões comentadas, simulados cronometrados e um caderno que lembra o que você errou.

Site de estudos para o **Concurso nº 01/2026 da Câmara Municipal de Itanhaém**
(cargo Agente Administrativo, banca VUNESP, prova em 06/12/2026).
São 40 questões: 8 de Português, 5 de Matemática, 3 de Legislação Municipal e 24 de Conhecimentos Específicos.

**Stack:** Next.js 16 · React 19 · TypeScript 6 · Tailwind CSS 4 · unified · remark-gfm · gray-matter · tsx · ESLint 9

## Destaques

- **Sem conta e sem servidor.** Progresso, simulados e caderno de erros ficam no `localStorage`; todas as páginas são geradas no build.
- **Funciona sem internet.** Depois da primeira visita, um service worker mantém as telas principais, o banco de questões e os tópicos já abertos.
- **Backup que não estraga nada.** O JSON exportado é conferido na importação: backup de outro app, de outra versão ou com dado quebrado ou impossível é recusado.
- **Cronômetro pelo relógio.** O tempo do simulado não se perde com a aba em segundo plano, e a prova em andamento é retomada após recarregar.
- **Testado de ponta a ponta.** Vitest e Testing Library, Playwright nos fluxos inteiros e axe (WCAG 2.1 A e AA) nos temas claro e escuro.

## Funcionalidades

- **Estudar por área.** 47 tópicos em Português, Matemática, Legislação e Específicos, cada um com explicação e questões.
- **Quiz por tópico.** Quiz A com questões autorais e Quiz B com questões reais da VUNESP, com gabarito comentado.
- **Simulados.** 40 questões autorais em 3h, como a prova, ou 36 reais por enquanto. Cronômetro, pausa, marcação para revisar e folha de respostas.
- **Nota como no edital.** Acertos × 100 ÷ 40, com aviso de habilitação (nota mínima 50).
- **Caderno de erros.** Tudo o que você errou fica guardado. Acertou ao refazer? A questão sai do caderno.
- **Progresso.** Tópicos vistos e dominados, desempenho por área, pontos fracos e próximo passo sugerido.
- **Contagem regressiva.** Quantos dias faltam para a prova, na tela inicial; passada a data, avisa que a prova já aconteceu.
- **Tema claro e escuro.** Segue o tema do aparelho e dá para trocar na hora.

## Demonstração

<div align="center">

<sub>Capturas com progresso fictício, só para demonstração.</sub>

<img src="docs/assets/shot-02.svg" alt="Lista de tópicos de Língua Portuguesa com o status de cada um: dominado, visto ou não visto" width="100%" />
<br />
<sub><b>Estudar</b>: os tópicos de cada área, com o seu status.</sub>

<br />

<img src="docs/assets/shot-03.svg" alt="Painel de progresso com próximo passo sugerido e desempenho por área" width="100%" />
<br />
<sub><b>Progresso</b>: desempenho por área e o próximo passo sugerido.</sub>

<br />

<img src="docs/assets/shot-04.svg" alt="Página de um tópico no celular, com botões para marcar como visto ou dominado, e simulado no celular com cronômetro, questão e alternativas" width="100%" />
<br />
<sub><b>Tópico no celular</b>: explicação objetiva, com a barra de abas embaixo. <b>Simulado</b>: cronômetro, questão e alternativas ao alcance do polegar.</sub>

</div>

## Como funciona

| Conceito | Regra |
|---|---|
| **Nota** | `acertos × 100 ÷ 40`. Habilitado com nota igual ou maior que 50 (20 acertos). |
| **Simulado completo** | 40 questões na proporção da prova. Prefere questões que você ainda não fez. |
| **Simulado reduzido** | Se o banco não cobre algum grupo, o simulado sai menor e a nota **não** é comparável ao corte. |
| **Cronômetro** | Calculado pelo relógio, então não perde tempo se a aba ficar em segundo plano. Para ao pausar, trocar de tela ou recarregar a página. |
| **Prova em andamento** | Fica salva. Você pode recarregar a página e retomar de onde parou. |

## Rodando localmente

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

## Estrutura

<details>
<summary>Ver a árvore de pastas</summary>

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

</details>

## Seus dados

Não há conta nem servidor. Seu progresso, os simulados e o caderno de erros ficam no
`localStorage` do navegador. Depois da primeira visita, as telas principais
(simulados, caderno de erros e progresso, com o banco de questões) e os tópicos já abertos funcionam sem internet.

Para trocar de aparelho ou não perder nada ao limpar o navegador, use **Progresso → Backup**:
exporte um arquivo JSON e importe no outro lugar. O arquivo diz que é do Aprovaita: um backup de outro app,
de outra versão, com dado quebrado (ou impossível, como uma nota acima de 100) ou acima de 2 MB é recusado, e o seu progresso fica como está. Antes de importar, o app
mostra o que será substituído e pede confirmação.

Se o navegador tiver progresso salvo por outra versão do app, ou danificado, ele não é migrado nem apagado em silêncio: um aviso
oferece baixar uma cópia, e o dado só some quando você o descarta.

Se o navegador não deixar gravar (armazenamento cheio ou bloqueado), um aviso diz que nada está sendo salvo e oferece
exportar um backup com o que falta. O simulado finalizado nessa hora continua em andamento, para finalizar de novo.

Para apagar tudo o que o app guarda neste navegador (progresso, simulado em andamento, tema e a cópia para usar
sem internet), use **Progresso → Apagar todos os dados**. O app pede confirmação e sugere exportar um backup antes.
Se você continuar usando o app, a cópia das telas principais é refeita na próxima tela aberta.

## Sobre o conteúdo

> [!NOTE]
> O conteúdo foi produzido com apoio de IA e **não substitui o edital nem as normas oficiais**.
> Confira os pontos marcados com `VERIFICAR` antes de decorar.

- **Questões da banca** só entram quando vêm de provas reais da VUNESP e têm fonte. Os gabaritos são,
  em geral, os preliminares; nas provas de Itanhaém (2017) e Piracicaba (2019), a fonte não confirma se são os
  preliminares ou os definitivos. Mudanças após recursos não foram conferidas.
- **Questões autorais** são identificadas como tal na tela.
- **Legislação municipal:** ainda não há questões reais da banca para esse grupo. Por isso (e porque falta uma de
  Arquivologia) o simulado de questões reais tem 36 questões, e não 40.
- **Divisão dos 24 Específicos** entre Administração Geral (10), Arquivologia (6) e Administração Pública (8)
  é uma suposição, porque o edital não informa. Ela fica em `lib/exam.ts` e pode ser mudada.
- **Fora do programa do edital:** ortografia e acentuação, mediana, moda, média ponderada e juros simples continuam no
  site para estudo, com aviso no tópico e em cada questão. Essas questões não entram no simulado.

<details>
<summary><b>Como adicionar um tópico</b></summary>

1. Crie a pasta `content/<area>/<topico>/` (em Específicos, dentro da subárea).
2. Escreva `explicacao.mdx` com `title`, `order` e `summary` no cabeçalho.
3. Adicione `questoes-autorais.json` (Quiz A) e, se houver prova real com fonte, `questoes-banca.json` (Quiz B).
4. Se a questão é de assunto fora do programa do edital, marque-a com `"outOfSyllabus": true`: ela ganha o aviso e não
   entra no simulado.
5. Para citar outro tópico, use o endereço completo e sem barra no fim: `/app/conteudo/<area>/<topico>`.
6. Rode `pnpm validate` e corrija o que ele apontar.

</details>

## Deploy

O site é publicado na Vercel. Todas as páginas são geradas no build (sem servidor próprio), e as de conteúdo vêm de `generateStaticParams`.
A landing fica em `/` e o app em `/app`; os endereços antigos sem `/app` (`/conteudo/...`, `/simulado`...) redirecionam com 308 (`lib/redirects.ts`), então links e buscas antigas continuam valendo.
O endereço público fica em `lib/site.ts` (`https://aprovaita.vercel.app`); para outro domínio, defina `NEXT_PUBLIC_SITE_URL` no build. Ele alimenta o `sitemap.xml`, o `robots.txt` e os metadados.

## Próximos passos

- [ ] Questões reais da banca para Legislação Municipal (falta prova de Câmara que cubra o tema).
- [ ] Conferir se houve mudança de gabarito após recursos nas provas usadas.

## Créditos e licença

- Distribuído sob a licença **MIT**. Veja o arquivo [LICENSE](LICENSE).

<br />

<div align="center">
<sub>Feito com 💚 para quem estuda no ônibus, na fila e na hora do almoço.<br />
© 2026 Diego Natalo · <a href="https://diegonatalo.dev">Portfólio</a> · <a href="https://www.linkedin.com/in/diegonatalo/">LinkedIn</a> · <a href="https://github.com/diegonatalo">GitHub</a></sub>
</div>
