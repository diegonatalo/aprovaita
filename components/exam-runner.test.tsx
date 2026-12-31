import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exportProgress } from "@/hooks/use-progress";
import type { ExamSession, Progress } from "@/lib/progress";
import type { RenderedQuestion } from "@/types";
import { ExamRunner } from "./exam-runner";
import { SaveFailedNotice } from "./save-failed-notice";

const question = (id: string, answerKey: RenderedQuestion["answerKey"]): RenderedQuestion => ({
  id,
  area: "portugues",
  topicSlug: "concordancia",
  origin: "authored",
  statementHtml: `<p>Enunciado ${id}</p>`,
  choicesHtml: [`${id}-a`, `${id}-b`, `${id}-c`, `${id}-d`, `${id}-e`],
  answerKey,
  explanationHtml: "",
});

const bank = { q1: question("q1", 0), q2: question("q2", 1), q3: question("q3", 2) };

const session = (over: Partial<ExamSession> = {}): ExamSession => ({
  mockExam: "A",
  startedAt: "2026-03-01T10:00:00.000Z",
  order: ["q1", "q2", "q3"],
  answers: {},
  flagged: [],
  remainingSeconds: 600,
  durationSeconds: 600,
  current: 0,
  ...over,
});

const SESSION_KEY = "aprovaita:exam-session:v1";
const stored = () => JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null") as ExamSession | null;

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("ExamRunner", () => {
  it("responde, navega e grava o andamento a cada ação", async () => {
    render(<ExamRunner initial={session()} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    expect(screen.getByText("Enunciado q1")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Simulado A — questão 1 de 3" })).toHaveFocus();
    expect(screen.getByRole("button", { name: "Anterior" })).toHaveAttribute("aria-disabled", "true");

    await userEvent.click(screen.getByRole("radio", { name: "A) q1-a" }));
    expect(screen.getByText(/1\/3 respondidas/)).toBeInTheDocument();
    expect(stored()?.answers).toEqual({ q1: 0 });

    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(screen.getByText("Enunciado q2")).toBeInTheDocument();
    expect(stored()?.current).toBe(1);
  });

  it("marca para revisar e limpa a resposta", async () => {
    render(<ExamRunner initial={session()} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Revisar depois" }));
    expect(screen.getByRole("button", { name: "Marcada para revisar" })).toHaveAttribute("aria-pressed", "true");
    expect(stored()?.flagged).toEqual(["q1"]);

    await userEvent.click(screen.getByRole("radio", { name: "B) q1-b" }));
    await userEvent.click(screen.getByRole("button", { name: "Limpar resposta" }));
    expect(screen.getByText(/0\/3 respondidas/)).toBeInTheDocument();
    // o botão sumiu: o foco volta para a alternativa A
    expect(screen.getByRole("radio", { name: "A) q1-a" })).toHaveFocus();
  });

  it("Próxima e Anterior levam o foco ao título da questão nova", async () => {
    render(<ExamRunner initial={session()} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(screen.getByRole("heading", { level: 1, name: "Simulado A — questão 2 de 3" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Anterior" }));
    expect(screen.getByRole("heading", { level: 1, name: "Simulado A — questão 1 de 3" })).toHaveFocus();
  });

  it("na última questão, Próxima fica aria-disabled e mantém o foco", async () => {
    render(<ExamRunner initial={session({ current: 2 })} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    const next = screen.getByRole("button", { name: "Próxima" });
    expect(next).toHaveAttribute("aria-disabled", "true");
    next.focus();
    await userEvent.click(next);
    expect(screen.getByText("Enunciado q3")).toBeInTheDocument();
    expect(next).toHaveFocus();
  });

  it("retoma de onde parou", () => {
    render(<ExamRunner initial={session({ current: 2, answers: { q1: 0 } })} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    expect(screen.getByText("Enunciado q3")).toBeInTheDocument();
    expect(screen.getByText(/1\/3 respondidas/)).toBeInTheDocument();
  });

  it("finalizar pede confirmação, avisa as em branco e entrega a nota", async () => {
    const onFinished = vi.fn();
    render(<ExamRunner initial={session({ answers: { q1: 0, q2: 3 } })} bank={bank} onFinished={onFinished} onExit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Finalizar" }));
    expect(screen.getByRole("alertdialog", { name: "Confirmar finalização" })).toHaveTextContent("1 questão(ões) em branco.");

    await userEvent.click(screen.getByRole("button", { name: "Voltar à prova" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Finalizar" }));
    await userEvent.click(screen.getByRole("button", { name: "Sim, finalizar" }));
    expect(onFinished).toHaveBeenCalledWith(
      expect.objectContaining({ mockExam: "A", correct: 1, total: 3, order: ["q1", "q2", "q3"] }),
    );
    expect(stored()).toBeNull();
  });

  it("sem conseguir gravar a tentativa, mantém a prova salva, avisa e grava uma só ao finalizar de novo", async () => {
    const PROGRESS_KEY = "aprovaita:progress:v1";
    const setItem = Storage.prototype.setItem;
    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      if (key === PROGRESS_KEY) throw new DOMException("cheio", "QuotaExceededError");
      setItem.call(this, key, value);
    });
    const finish = async () => {
      await userEvent.click(screen.getByRole("button", { name: "Finalizar" }));
      await userEvent.click(screen.getByRole("button", { name: "Sim, finalizar" }));
    };
    const onFinished = vi.fn();
    const screens = (key: string) => (
      <>
        <SaveFailedNotice />
        <ExamRunner key={key} initial={session({ answers: { q1: 0, q2: 3 } })} bank={bank} onFinished={onFinished} onExit={vi.fn()} />
      </>
    );
    const { rerender } = render(screens("1"));
    // O segundo alerta é o da própria prova. A região do aviso já existe antes da mensagem.
    const notice = () => screen.getAllByRole("alert")[0];
    expect(notice()).toBeEmptyDOMElement();

    await finish();
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(stored()?.answers).toEqual({ q1: 0, q2: 3 });
    expect(localStorage.getItem(PROGRESS_KEY)).toBeNull();
    expect(notice()).toHaveTextContent("Seu progresso não está sendo salvo");
    expect(screen.getByRole("button", { name: "Exportar backup" })).toBeInTheDocument();
    // O backup leva o que o navegador não gravou.
    expect(JSON.parse(exportProgress())).toMatchObject({ mistakes: ["q2"], attempts: [{ mockExam: "A", correct: 1 }] });

    full.mockRestore();
    rerender(screens("2"));
    await finish();
    expect(stored()).toBeNull();
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY)!) as Progress;
    expect(saved.attempts).toHaveLength(1);
    expect(saved.mistakes).toEqual(["q2"]);
    expect(notice()).toBeEmptyDOMElement();
  });

  it("sem conseguir gravar o andamento, avisa durante a prova e some quando volta a gravar", async () => {
    render(<ExamRunner initial={session()} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    // A região do aviso já existe antes da mensagem.
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();

    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("cheio", "QuotaExceededError");
    });
    await userEvent.click(screen.getByRole("radio", { name: "A) q1-a" }));
    expect(screen.getByRole("alert")).toHaveTextContent("O andamento desta prova não está sendo salvo.");
    expect(stored()?.answers).toEqual({});

    full.mockRestore();
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(screen.getByRole("alert")).toBeEmptyDOMElement();
    expect(stored()).toMatchObject({ answers: { q1: 0 }, current: 1 });
  });

  it("volta pausada quando a pessoa troca de tela pelo menu", async () => {
    const screens = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <ExamRunner initial={session()} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />
      </Activity>
    );
    history.replaceState(null, "", "/app/simulado");
    const { rerender } = render(screens("visible"));
    expect(screen.queryByText("Prova pausada")).not.toBeInTheDocument();

    history.replaceState(null, "", "/app/progresso");
    rerender(screens("hidden"));
    history.replaceState(null, "", "/app/simulado");
    rerender(screens("visible"));
    expect(screen.getByText("Prova pausada")).toBeVisible();

    await userEvent.click(screen.getAllByRole("button", { name: "Continuar" })[0]);
    expect(screen.getByText("Enunciado q1")).toBeVisible();
  });

  it("pausar esconde a questão até continuar", async () => {
    render(<ExamRunner initial={session()} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: /Pausar/ }));
    expect(screen.getByText("Prova pausada")).toBeInTheDocument();
    expect(screen.queryByText("Enunciado q1")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Continuar" })).toHaveLength(2);
    await userEvent.click(screen.getAllByRole("button", { name: "Continuar" })[1]);
    expect(screen.getByText("Enunciado q1")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: /questão 1 de 3/ })).toHaveFocus();
  });

  it("quando o tempo acaba, finaliza sozinho", () => {
    vi.useFakeTimers();
    const onFinished = vi.fn();
    render(<ExamRunner initial={session({ remainingSeconds: 2 })} bank={bank} onFinished={onFinished} onExit={vi.fn()} />);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(onFinished.mock.calls[0][0]).toMatchObject({ seconds: 600, correct: 0 });
  });

  it("a confirmação recebe o foco, prende o Tab e fecha com Esc devolvendo o foco", async () => {
    const user = userEvent.setup();
    render(<ExamRunner initial={session()} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    const finishButton = screen.getByRole("button", { name: "Finalizar" });
    await user.click(finishButton);
    const back = screen.getByRole("button", { name: "Voltar à prova" });
    const confirm = screen.getByRole("button", { name: "Sim, finalizar" });
    expect(back).toHaveFocus();

    await user.tab();
    expect(confirm).toHaveFocus();
    await user.tab({ shift: true });
    expect(back).toHaveFocus();
    await user.tab({ shift: true });
    expect(confirm).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(finishButton).toHaveFocus();
  });

  it("outra aba finalizou a prova: avisa, para de gravar e não grava outra tentativa", async () => {
    const onFinished = vi.fn();
    const onExit = vi.fn();
    render(<ExamRunner initial={session()} bank={bank} onFinished={onFinished} onExit={onExit} />);
    expect(stored()).not.toBeNull();

    // A outra aba finalizou: a sessão sumiu do storage, e o navegador avisa esta aba.
    act(() => {
      localStorage.removeItem(SESSION_KEY);
      window.dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY }));
    });
    expect(screen.getByRole("heading", { name: "Prova encerrada em outra aba" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Finalizar" })).toBeNull();
    expect(stored()).toBeNull();
    expect(localStorage.getItem("aprovaita:progress:v1")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Voltar aos simulados" }));
    expect(onExit).toHaveBeenCalled();
    expect(onFinished).not.toHaveBeenCalled();
  });

  it("sem o evento, finalizar confere o storage e não duplica a tentativa", async () => {
    const onFinished = vi.fn();
    render(<ExamRunner initial={session()} bank={bank} onFinished={onFinished} onExit={vi.fn()} />);
    // Outra prova começou em outra aba (startedAt diferente) e o evento ainda não chegou.
    localStorage.setItem(SESSION_KEY, JSON.stringify(session({ startedAt: "2026-03-02T10:00:00.000Z" })));
    await userEvent.click(screen.getByRole("button", { name: "Finalizar" }));
    await userEvent.click(screen.getByRole("button", { name: "Sim, finalizar" }));
    expect(onFinished).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Prova encerrada em outra aba" })).toBeInTheDocument();
    expect(stored()?.startedAt).toBe("2026-03-02T10:00:00.000Z");
  });

  // Outra aba gravou a sessão; com `event`, o navegador já avisou esta.
  const saveElsewhere = (over: Partial<ExamSession>, event = true) =>
    act(() => {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ ...stored(), ...over }));
      if (event) window.dispatchEvent(new StorageEvent("storage", { key: SESSION_KEY }));
    });

  it("mostra a resposta dada na mesma prova em outra aba", () => {
    render(<ExamRunner initial={session()} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    saveElsewhere({ answers: { q1: 3 }, flagged: ["q2"] });
    expect(screen.getByRole("radio", { name: "D) q1-d" })).toBeChecked();
    expect(screen.getByText(/1\/3 respondidas/)).toBeInTheDocument();
    expect(stored()).toMatchObject({ answers: { q1: 3 }, flagged: ["q2"] });
  });

  it("responder aqui não apaga o que a outra aba gravou, mesmo sem o aviso do navegador", async () => {
    render(<ExamRunner initial={session({ answers: { q3: 0 } })} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    saveElsewhere({ answers: { q2: 1, q3: null }, flagged: ["q3"] }, false);
    await userEvent.click(screen.getByRole("radio", { name: "A) q1-a" }));
    expect(stored()).toMatchObject({ answers: { q1: 0, q2: 1, q3: null }, flagged: ["q3"] });
    expect(screen.getByText(/2\/3 respondidas/)).toBeInTheDocument();
  });

  it("finalizar corrige as respostas das duas abas", async () => {
    const onFinished = vi.fn();
    render(<ExamRunner initial={session()} bank={bank} onFinished={onFinished} onExit={vi.fn()} />);
    await userEvent.click(screen.getByRole("radio", { name: "A) q1-a" }));
    await userEvent.click(screen.getByRole("button", { name: "Finalizar" }));
    saveElsewhere({ answers: { q1: 0, q2: 1 } }, false);
    await userEvent.click(screen.getByRole("button", { name: "Sim, finalizar" }));
    expect(onFinished).toHaveBeenCalledWith(expect.objectContaining({ correct: 2, answers: { q1: 0, q2: 1 } }));
  });

  it("a questão da outra aba não muda a daqui, e gravar daqui não muda a de lá", async () => {
    render(<ExamRunner initial={session()} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    saveElsewhere({ current: 2 });
    expect(screen.getByText("Enunciado q1")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "A) q1-a" }));
    expect(stored()?.current).toBe(2);
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(stored()?.current).toBe(1);
  });

  it("o cronômetro não ressuscita a sessão apagada por outra aba", () => {
    vi.useFakeTimers();
    render(<ExamRunner initial={session()} bank={bank} onFinished={vi.fn()} onExit={vi.fn()} />);
    localStorage.removeItem(SESSION_KEY);
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(stored()).toBeNull();
  });

  it("prova sem nenhuma questão no banco carregado não quebra a tela nem grava tentativa", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const onFinished = vi.fn();
    const onExit = vi.fn();
    localStorage.setItem(SESSION_KEY, JSON.stringify(session({ order: ["sumiu-1"], remainingSeconds: 1 })));
    render(
      <ExamRunner
        initial={session({ order: ["sumiu-1"], remainingSeconds: 1 })}
        bank={bank}
        onFinished={onFinished}
        onExit={onExit}
      />,
    );
    expect(screen.getByRole("heading", { name: "Prova indisponível" })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onFinished).not.toHaveBeenCalled();
    expect(localStorage.getItem("aprovaita:progress:v1")).toBeNull();
    expect(stored()?.order).toEqual(["sumiu-1"]);

    await userEvent.click(screen.getByRole("button", { name: "Voltar aos simulados" }));
    expect(onExit).toHaveBeenCalled();
  });
});
