import { listTopics } from "./content";
import { markdownToHtml } from "./markdown";
import type { Area, Question, QuestionMeta, RenderedQuestion, Subarea } from "@/types";

export type TopicInfo = {
  title: string;
  area: Area;
  subarea?: Subarea;
};

/** Banco completo (autorais + banca) e títulos dos tópicos, com o Markdown cru. */
export function loadBank() {
  const topics = listTopics();
  const questions: Question[] = topics.flatMap((t) => [...t.authored, ...t.exam]);
  const info: Record<string, TopicInfo> = {};
  for (const t of topics) info[`${t.area}/${t.slug}`] = { title: t.title, area: t.area, subarea: t.subarea };
  return { questions, info };
}

/** Converte o Markdown da questão em HTML, para o cliente não precisar do conversor. */
export function renderQuestion({ statement, choices, explanation, ...rest }: Question): RenderedQuestion {
  return {
    ...rest,
    statementHtml: markdownToHtml(statement),
    choicesHtml: choices.map((c) => markdownToHtml(c, { inline: true })),
    explanationHtml: markdownToHtml(explanation),
  };
}

/** O que vai no HTML de simulado e revisão: só o necessário para contar e sortear, sem os textos. */
export function loadBankIndex() {
  const { questions, info } = loadBank();
  const index: QuestionMeta[] = questions.map(({ id, area, subarea, topicSlug, origin, outOfSyllabus }) => ({
    id,
    area,
    ...(subarea && { subarea }),
    topicSlug,
    origin,
    ...(outOfSyllabus && { outOfSyllabus }),
  }));
  return { index, info };
}

/** Todas as questões renderizadas, servidas como arquivo estático em `/app/questoes` (`BANK_URL`). */
export function loadRenderedBank(): RenderedQuestion[] {
  return loadBank().questions.map(renderQuestion);
}
