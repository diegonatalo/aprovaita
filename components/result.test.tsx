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
  });
});
