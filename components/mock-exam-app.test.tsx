import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetBankForTests } from "@/hooks/use-bank";
import type { ExamSession } from "@/lib/progress";
import type { RenderedQuestion } from "@/types";
import { MockExamApp } from "./mock-exam-app";

const SESSION_KEY = "aprovaita:exam-session:v1";
const PROGRESS_KEY = "aprovaita:progress:v1";

const questions: RenderedQuestion[] = ["q1", "q2"].map((id) => ({
  id,
  area: "portugues",
  topicSlug: "crase",
  origin: "authored",
  statementHtml: `<p>Enunciado ${id}</p>`,
  choicesHtml: [`${id}-a`, `${id}-b`, `${id}-c`, `${id}-d`, `${id}-e`],
  answerKey: 0,
  explanationHtml: "",
}));
const index = questions.map(({ id, area, topicSlug, origin }) => ({ id, area, topicSlug, origin }));
const fetchBank = vi.fn<typeof fetch>();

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

beforeEach(() => {
  localStorage.clear();
  resetBankForTests();
  fetchBank.mockReset().mockImplementation(async () => Response.json(questions));
  vi.stubGlobal("fetch", fetchBank);
});
afterEach(() => vi.unstubAllGlobals());

describe("MockExamApp", () => {
  it("leva o foco ao título de cada tela: prova, resultado e de volta aos simulados", async () => {
    store(session());
    render(<MockExamApp index={index} info={{}} />);
    const resume = screen.getByRole("button", { name: "Retomar" });
    await waitFor(() => expect(resume).toBeEnabled());

    await userEvent.click(resume);
    expect(screen.getByRole("heading", { level: 1, name: "Simulado A — questão 1 de 2" })).toHaveFocus();

    await userEvent.click(screen.getByRole("button", { name: "Finalizar" }));
    await userEvent.click(screen.getByRole("button", { name: "Sim, finalizar" }));
    expect(screen.getByRole("heading", { level: 1, name: "Resultado — Simulado A" })).toHaveFocus();

    await userEvent.click(screen.getByRole("button", { name: "← Voltar aos simulados" }));
    expect(screen.getByRole("heading", { level: 1, name: "Simulados" })).toHaveFocus();
  });

  it("conta à parte as questões de fora do programa do edital, que não entram no simulado", async () => {
    render(<MockExamApp index={[index[0], { ...index[1], outOfSyllabus: true }]} info={{}} />);
    expect(screen.getByText(/^1 questões no banco\. Mais 1, de assuntos fora do programa/)).toBeInTheDocument();
    const start = screen.getByRole("button", { name: "Iniciar simulado reduzido (1 questões)" });
    await waitFor(() => expect(start).toBeEnabled());
    await userEvent.click(start);
    expect(screen.getByRole("heading", { level: 1, name: "Simulado A — questão 1 de 1" })).toBeInTheDocument();
  });

  it("mostra a prova em andamento válida para retomar", async () => {
    store(session());
    render(<MockExamApp index={index} info={{}} />);
    expect(screen.getByRole("heading", { name: "Prova em andamento" })).toBeInTheDocument();
    expect(screen.getByText(/1\/2 respondidas/)).toBeInTheDocument();
    // Retomar espera os textos das questões, que chegam depois da página.
    expect(screen.getByRole("button", { name: "Retomar" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Carregando as questões");
    await waitFor(() => expect(screen.getByRole("button", { name: "Retomar" })).toBeEnabled());
    expect(fetchBank).toHaveBeenCalledWith("/app/questoes");

    await userEvent.click(screen.getByRole("button", { name: "Retomar" }));
    expect(screen.getByText("Enunciado q1")).toBeInTheDocument();
  });

  it("sem conseguir baixar as questões, avisa e tenta de novo", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchBank.mockRejectedValueOnce(new TypeError("offline"));
    render(<MockExamApp index={index} info={{}} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar as questões");
    expect(screen.getAllByRole("button", { name: /^Iniciar/ })[0]).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(screen.getAllByRole("button", { name: /^Iniciar/ })[0]).toBeEnabled());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("sessão salva fora do formato não derruba a tela: avisa e deixa descartar", async () => {
    store({ ...session(), answers: undefined });
    render(<MockExamApp index={index} info={{}} />);
    expect(screen.getByRole("heading", { name: "Prova em andamento ilegível" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retomar" })).toBeNull();
    expect(screen.getAllByRole("button", { name: /^Iniciar/ })[0]).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Descartar a prova ilegível" }));
    expect(localStorage.getItem(SESSION_KEY)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Prova em andamento ilegível" })).toBeNull();
  });

  it("prova cujas questões saíram do banco não pode ser retomada", () => {
    store(session({ order: ["sumiu-1", "sumiu-2"] }));
    render(<MockExamApp index={index} info={{}} />);
    expect(screen.getByText(/não existem mais no banco atual/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retomar" })).toBeNull();
    expect(screen.getByRole("button", { name: "Descartar" })).toBeInTheDocument();
  });

  it("com o banco baixado de outra versão que o índice, ele decide se a prova pode ser retomada", async () => {
    // O índice da página ainda tem q1 e q2, mas o banco baixado já trocou os ids.
    fetchBank.mockImplementation(async () =>
      Response.json(questions.map((q) => ({ ...q, id: `novo-${q.id}` }))),
    );
    store(session());
    render(<MockExamApp index={index} info={{}} />);
    expect(screen.getByRole("button", { name: "Retomar" })).toBeDisabled();
    expect(await screen.findByText(/não existem mais no banco atual/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retomar" })).toBeNull();
    expect(screen.getByRole("button", { name: "Descartar" })).toBeInTheDocument();
  });

  it("simulado de um backup com id que não é do banco (\"constructor\") abre o resultado só com as questões do banco", async () => {
    const attempt = {
      id: "t1",
      mockExam: "A",
      startedAt: "2026-03-01T10:00:00.000Z",
      seconds: 60,
      order: ["q1", "constructor", "toString", "__proto__"],
      answers: { q1: 0 },
      correct: 1,
      total: 1,
      score: 100,
      partial: true,
      qualified: null,
      byArea: { portugues: { correct: 1, total: 1 } },
    };
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ version: 2, topics: {}, quizzes: {}, mistakes: [], attempts: [attempt] }));
    render(<MockExamApp index={index} info={{}} />);
    const see = screen.getByRole("button", { name: "Ver" });
    await waitFor(() => expect(see).toBeEnabled());

    await userEvent.click(see);
    expect(screen.getByRole("heading", { level: 1, name: "Resultado — Simulado A" })).toBeInTheDocument();
    expect(screen.getByText("Enunciado q1")).toBeInTheDocument();
  });

  it("com muitas tentativas, o gráfico mostra só as 20 últimas, e a lista, todas", () => {
    const attempts = Array.from({ length: 30 }, (_, i) => ({
      id: `t${i}`,
      mockExam: "A",
      startedAt: `2026-03-${String(i + 1).padStart(2, "0")}T12:00:00.000Z`,
      seconds: 60,
      order: ["q1"],
      answers: { q1: 0 },
      correct: 1,
      total: 1,
      score: i,
      partial: false,
      qualified: false,
      byArea: { portugues: { correct: 1, total: 1 } },
    }));
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ version: 2, topics: {}, quizzes: {}, mistakes: [], attempts }));
    render(<MockExamApp index={index} info={{}} />);

    const bars = [...screen.getByRole("img", { name: "Evolução das notas" }).children];
    expect(bars).toHaveLength(20);
    // da mais antiga das 20 (à esquerda) à última
    expect(bars[0]).toHaveAttribute("title", expect.stringMatching(/^11\/03.*: 10/));
    expect(bars[19]).toHaveAttribute("title", expect.stringMatching(/^30\/03.*: 29/));
    expect(screen.getAllByRole("button", { name: "Ver" })).toHaveLength(30);
    expect(screen.getByText(/O gráfico mostra as 20 últimas tentativas/)).toBeInTheDocument();
  });

  it("prova em andamento com id do protótipo (\"constructor\") não conta como questão do banco", async () => {
    store(session({ order: ["constructor", "toString"] }));
    render(<MockExamApp index={index} info={{}} />);
    expect(await screen.findByText(/não existem mais no banco atual/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retomar" })).toBeNull();
  });

  it("a prova finalizada em outra aba some desta", () => {
    store(session());
    render(<MockExamApp index={index} info={{}} />);
    act(() => {
      localStorage.removeItem(SESSION_KEY);
      window.dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY }));
    });
    expect(screen.queryByRole("heading", { name: "Prova em andamento" })).toBeNull();
  });
});
