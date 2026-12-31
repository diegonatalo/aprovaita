### Sobre o conteúdo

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
