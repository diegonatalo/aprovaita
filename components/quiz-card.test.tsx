import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RenderedQuestion } from "@/types";
import { QuizCard } from "./quiz-card";

const question: RenderedQuestion = {
  id: "q1",
  area: "portugues",
  topicSlug: "crase",
  origin: "authored",
  statementHtml: "<p>Enunciado</p>",
  choicesHtml: ["alt-a", "alt-b", "alt-c", "alt-d", "alt-e"],
  answerKey: 0,
  explanationHtml: "",
};

const gradeQuiz = async () => {
  render(<QuizCard topicKey="portugues/crase" quiz="A" questions={[question]} />);
  await userEvent.click(screen.getByRole("radio", { name: "A) alt-a" }));
  await userEvent.click(screen.getByRole("button", { name: "Corrigir" }));
};

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("QuizCard", () => {
  it("corrige, leva o foco ao resultado e guarda o último", async () => {
    await gradeQuiz();
    expect(screen.getByText("Você acertou 1 de 1.")).toHaveFocus();
    expect(screen.getByText("Último resultado: 1/1")).toBeInTheDocument();
  });

  it("diz junto do resultado quando o navegador não deixou salvar", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("cheio", "QuotaExceededError");
    });
    await gradeQuiz();
    expect(screen.getByText("Você acertou 1 de 1. O navegador não deixou salvar este resultado.")).toHaveFocus();
    expect(screen.queryByText(/Último resultado/)).toBeNull();
  });
});
