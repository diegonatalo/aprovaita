import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Attempt } from "@/lib/progress";
import type { RenderedQuestion } from "@/types";
import { Result } from "./result";

const question: RenderedQuestion = {
  id: "q1",
  area: "portugues",
  topicSlug: "crase",
  origin: "exam",
  statementHtml: "<p>Enunciado</p>",
  choicesHtml: ["a", "b", "c", "d", "e"],
  answerKey: 0,
  explanationHtml: "",
};

const attempt: Attempt = {
  id: "B-1",
  mockExam: "B",
  startedAt: "2026-11-20T10:00:00.000Z",
  seconds: 60,
  order: ["q1"],
  answers: { q1: 0 },
  correct: 1,
  total: 1,
  score: 100,
  partial: true,
  qualified: null,
  byArea: { portugues: { correct: 1, total: 1 } },
};

describe("Result", () => {
  it("no simulado reduzido, explica a nota sem colar o total no texto", () => {
    render(<Result attempt={attempt} bank={{ q1: question }} info={{}} onBack={vi.fn()} />);
    expect(screen.getByText(/^Simulado reduzido/).textContent).toContain("A nota é acertos × 100 ÷ 1 e não é comparável com o corte");
    expect(screen.queryByText(/no banco atual/)).toBeNull();
  });

  it("mostra a nota gravada e avisa quando uma questão saiu do banco", () => {
    const order = Array.from({ length: 40 }, (_, i) => `q${i + 1}`);
    // 20 acertos, 18 erros e 2 em branco.
    const answers = Object.fromEntries(order.slice(0, 38).map((id, i) => [id, i < 20 ? 0 : 1]));
    const full: Attempt = {
      ...attempt,
      order,
      answers,
      correct: 20,
      total: 40,
      score: 50,
      partial: false,
      qualified: true,
      byArea: { portugues: { correct: 20, total: 40 } },
    };
    // A 1ª questão, acertada, não existe mais.
    const bank = Object.fromEntries(order.slice(1).map((id) => [id, { ...question, id }]));
    render(<Result attempt={full} bank={bank} info={{ "portugues/crase": { title: "Crase", area: "portugues" } }} onBack={vi.fn()} />);

    expect(screen.getByText("50,0")).toBeInTheDocument();
    expect(screen.getByText(/^Habilitado/)).toBeInTheDocument();
    expect(screen.queryByText(/^Simulado reduzido/)).toBeNull();
    expect(screen.getByText(/^20 acertos · 18 erros · 2 em branco/)).toBeInTheDocument();
    expect(screen.getByText("20/40")).toBeInTheDocument();
    expect(screen.getByText(/^1 questão desta prova não está mais no banco atual\./)).toBeInTheDocument();
    // O tópico conta só o que ainda está no banco, e cada questão mantém o número que tinha na prova.
    expect(screen.getByText("19/39")).toBeInTheDocument();
    expect(screen.getAllByRole("group")[0]).toHaveAccessibleName(/^2/);
  });
});
