import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import type { ExamSession } from "@/lib/progress";
import type { Question } from "@/types";
import { MockExamApp } from "./mock-exam-app";

const SESSION_KEY = "aprovaita:exam-session:v1";

const questions: Question[] = ["q1", "q2"].map((id) => ({
  id,
  area: "portugues",
  topicSlug: "crase",
  origin: "authored",
  statement: `Enunciado ${id}`,
  choices: [`${id}-a`, `${id}-b`, `${id}-c`, `${id}-d`, `${id}-e`],
  answerKey: 0,
  explanation: "",
}));

const session = (over: Partial<ExamSession> = {}): ExamSession => ({
  mockExam: "A",
  startedAt: "2026-03-01T10:00:00.000Z",
  order: ["q1", "q2"],
  answers: { q1: 0 },
  flagged: [],
  remainingSeconds: 600,
  durationSeconds: 600,
  current: 0,
  ...over,
});

const store = (value: unknown) => localStorage.setItem(SESSION_KEY, JSON.stringify(value));

beforeEach(() => localStorage.clear());

describe("MockExamApp", () => {
  it("mostra a prova em andamento válida para retomar", () => {
    store(session());
    render(<MockExamApp questions={questions} info={{}} />);
    expect(screen.getByRole("heading", { name: "Prova em andamento" })).toBeInTheDocument();
    expect(screen.getByText(/1\/2 respondidas/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retomar" })).toBeInTheDocument();
  });

  it("sessão salva fora do formato não derruba a tela: avisa e deixa descartar", async () => {
    store({ ...session(), answers: undefined });
    render(<MockExamApp questions={questions} info={{}} />);
    expect(screen.getByRole("heading", { name: "Prova em andamento ilegível" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retomar" })).toBeNull();
    expect(screen.getAllByRole("button", { name: /^Iniciar/ })[0]).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Descartar a prova ilegível" }));
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Prova em andamento ilegível" })).toBeNull();
  });

  it("prova cujas questões saíram do banco não pode ser retomada", () => {
    store(session({ order: ["sumiu-1", "sumiu-2"] }));
    render(<MockExamApp questions={questions} info={{}} />);
    expect(screen.getByText(/não existem mais no banco atual/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retomar" })).toBeNull();
    expect(screen.getByRole("button", { name: "Descartar" })).toBeInTheDocument();
  });

  it("a prova finalizada em outra aba some desta", () => {
    store(session());
    render(<MockExamApp questions={questions} info={{}} />);
    act(() => {
      localStorage.removeItem(SESSION_KEY);
      window.dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY }));
    });
    expect(screen.queryByRole("heading", { name: "Prova em andamento" })).toBeNull();
  });
});
