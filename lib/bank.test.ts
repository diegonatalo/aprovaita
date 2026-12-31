import { describe, expect, it } from "vitest";
import { loadBank, loadBankIndex, loadRenderedBank, renderQuestion } from "@/lib/bank";
import type { Question } from "@/types";

const question: Question = {
  id: "x1",
  area: "especificos",
  subarea: "arquivologia",
  topicSlug: "arquivos",
  origin: "authored",
  statement: "Qual é **a** certa?",
  choices: ["*um*", "dois", "três", "quatro", "cinco"],
  answerKey: 0,
  explanation: "Porque sim.",
};

describe("renderQuestion", () => {
  it("troca o Markdown por HTML e mantém o resto", () => {
    const r = renderQuestion(question);
    expect(r).toMatchObject({ id: "x1", area: "especificos", subarea: "arquivologia", answerKey: 0 });
    expect(r.statementHtml).toBe("<p>Qual é <strong>a</strong> certa?</p>");
    expect(r.choicesHtml).toEqual(["<em>um</em>", "dois", "três", "quatro", "cinco"]);
    expect(r.explanationHtml).toBe("<p>Porque sim.</p>");
    expect(r).not.toHaveProperty("statement");
  });
});

describe("banco para simulado e revisão", () => {
  const { questions } = loadBank();

  it("o índice tem todas as questões, sem os textos", () => {
    const { index, info } = loadBankIndex();
    expect(index.map((q) => q.id)).toEqual(questions.map((q) => q.id));
    for (const [i, q] of index.entries()) {
      const { id, area, subarea, topicSlug, origin, outOfSyllabus } = questions[i];
      expect(q).toEqual({ id, area, subarea, topicSlug, origin, outOfSyllabus });
    }
    expect(Object.keys(info).length).toBeGreaterThan(0);
  });

  it("o banco renderizado tem as mesmas questões, já em HTML", () => {
    const rendered = loadRenderedBank();
    expect(rendered.map((q) => q.id)).toEqual(questions.map((q) => q.id));
    expect(rendered.every((q) => q.choicesHtml.length === 5 && q.statementHtml.length > 0)).toBe(true);
  });
});
