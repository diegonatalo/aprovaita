"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnswerSheet } from "./answer-sheet";
import { ExamTimer } from "./exam-timer";
import { QuestionView } from "./question-view";
import { focusQuestion } from "./quiz-focus";
import { grade, questionsInOrder } from "@/lib/grading";
import { recordMistakes, saveAttempt } from "@/hooks/use-progress";
import {
  clearExamSession,
  onExamSessionChangedElsewhere,
  readExamSession,
  saveExamSession,
} from "@/hooks/use-exam-session";
import { mergeExamEdits, type ExamSession, type Attempt } from "@/lib/progress";
import type { RenderedQuestion } from "@/types";

/**
 * A prova. Foco: ao começar, ao voltar da pausa e ao trocar de questão (Anterior, Próxima ou folha
 * de respostas), vai para o título "Simulado A — questão N de 40", que fica no alto da tela; ao
 * limpar a resposta, para a alternativa A.
 * "Anterior" e "Próxima" usam `aria-disabled` nas pontas, para o foco não cair no `<body>`.
 * A barra do cronômetro é fixa: a altura dela vai para `--exam-bar`, que entra no
 * `scroll-padding-top` (app/globals.css) e impede que ela cubra o foco.
 */
export const ExamRunner = ({
  initial,
  bank,
  onFinished,
  onExit,
}: {
  initial: ExamSession;
  bank: Record<string, RenderedQuestion>;
  onFinished: (t: Attempt) => void;
  /** Volta à tela de simulados quando a prova foi encerrada em outra aba. */
  onExit: () => void;
}) => {
  const confirmTextId = useId();
  const questions = questionsInOrder(bank, initial.order);
  const [answers, setAnswers] = useState(initial.answers);
  const [flagged, setFlagged] = useState(initial.flagged);
  const [current, setCurrent] = useState(Math.min(initial.current, questions.length - 1));
  const [remaining, setRemaining] = useState(initial.remainingSeconds);
  const [paused, setPaused] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [endedElsewhere, setEndedElsewhere] = useState(false);
  // O navegador recusou a última gravação do andamento (armazenamento cheio ou bloqueado).
  const [unsaved, setUnsaved] = useState(false);
  const finishButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<"heading" | "choice" | null>("heading");

  // Estado mais recente para o intervalo e para finalizar (evita closures velhas).
  const last = useRef({ answers, flagged, current, remaining });
  useEffect(() => {
    last.current = { answers, flagged, current, remaining };
  });
  // O andamento em comum com o que está salvo (`current` é o último que esta aba gravou): a
  // diferença para `last` é o que esta aba mudou.
  const base = useRef({ answers: initial.answers, flagged: initial.flagged, current });
  // Sem nenhuma questão no banco carregado, a prova nem começa: não grava nem finaliza.
  const closed = useRef(questions.length === 0);
  // Esta aba já gravou a sessão: se ela sumir ou virar outra prova, foi outra aba que mexeu.
  const wrote = useRef(false);

  function isMine() {
    const stored = readExamSession();
    return stored ? stored.startedAt === initial.startedAt && stored.mockExam === initial.mockExam : !wrote.current;
  }

  function endElsewhere() {
    closed.current = true;
    setConfirming(false);
    setEndedElsewhere(true);
  }

  /** Traz as respostas e as marcas que outra aba gravou nesta mesma prova. */
  function pull() {
    const stored = readExamSession();
    if (!stored) return;
    const merged = mergeExamEdits(base.current, last.current, stored);
    base.current = { ...base.current, answers: stored.answers, flagged: stored.flagged };
    last.current = { ...last.current, ...merged };
    setAnswers(merged.answers);
    setFlagged(merged.flagged);
  }

  function persist() {
    if (closed.current) return;
    if (!isMine()) return endElsewhere();
    pull();
    const u = last.current;
    const moved = u.current !== base.current.current;
    const saved = saveExamSession({
      ...initial,
      answers: u.answers,
      flagged: u.flagged,
      // Cada aba tem a sua questão aberta: só grava a daqui quando ela muda.
      current: moved ? u.current : (readExamSession()?.current ?? u.current),
      remainingSeconds: u.remaining,
    });
    setUnsaved(!saved);
    if (!saved) return;
    wrote.current = true;
    base.current = { answers: u.answers, flagged: u.flagged, current: u.current };
  }

  function finish() {
    if (closed.current) return;
    // Finalizada ou descartada em outra aba: não grava uma segunda tentativa da mesma prova.
    if (!isMine()) return endElsewhere();
    pull();
    closed.current = true;
    const u = last.current;
    const c = grade(questions, u.answers);
    const corrects = questions.filter((q) => u.answers[q.id] === q.answerKey).map((q) => q.id);
    const wrongs = questions
      .filter((q) => u.answers[q.id] != null && u.answers[q.id] !== q.answerKey)
      .map((q) => q.id);
    recordMistakes(wrongs, corrects);
    const attempt: Attempt = {
      id: `${initial.mockExam}-${Date.now()}`,
      mockExam: initial.mockExam,
      startedAt: initial.startedAt,
      seconds: initial.durationSeconds - u.remaining,
      order: questions.map((q) => q.id),
      answers: u.answers,
      correct: c.correct,
      total: c.total,
      score: c.score,
      partial: c.partial,
      qualified: c.qualified,
      byArea: c.byArea,
    };
    // Sem a tentativa gravada, a prova continua salva: dá para retomar e finalizar de novo.
    if (saveAttempt(attempt)) clearExamSession();
    onFinished(attempt);
  }

  // Cronômetro: calcula pelo relógio (não perde tempo se a aba ficar em segundo plano).
  useEffect(() => {
    if (paused || closed.current) return;
    const end = Date.now() + last.current.remaining * 1000;
    let ticks = 0;
    const id = setInterval(() => {
      const r = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      last.current.remaining = r;
      setRemaining(r);
      if (++ticks % 10 === 0) persist();
      if (r === 0) finish();
    }, 500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  // Ao trocar de tela pelo menu, a prova fica escondida, com o relógio parado: ela volta pausada,
  // para o tempo só correr de novo quando a pessoa quiser.
  useEffect(() => {
    const path = location.pathname;
    return () => {
      if (location.pathname !== path) setPaused(true);
    };
  }, []);

  // Grava a cada ação do usuário.
  useEffect(() => {
    if (!closed.current) persist();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, flagged, current, paused]);

  // Outra aba respondeu, finalizou, descartou ou começou outra prova.
  useEffect(
    () =>
      onExamSessionChangedElsewhere(() => {
        if (closed.current) return;
        if (isMine()) pull();
        else endElsewhere();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // Foco pedido por uma ação, depois que a tela nova renderizou.
  useEffect(() => {
    if (pendingFocus.current === "heading") headingRef.current?.focus();
    if (pendingFocus.current === "choice") focusQuestion(questionRef.current, 0);
    pendingFocus.current = null;
  });

  // Altura da barra fixa do cronômetro (com o `top`), para o scroll-padding do <html>.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const root = document.documentElement;
    const update = () => {
      const style = getComputedStyle(bar);
      const stuck = style.position === "sticky";
      root.style.setProperty("--exam-bar", stuck ? `${parseFloat(style.top) + bar.offsetHeight}px` : "0px");
    };
    update();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(bar);
    window.addEventListener("resize", update);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", update);
      root.style.removeProperty("--exam-bar");
    };
  }, []);

  // Confirmação de finalizar: foco na opção segura, preso no diálogo; Esc fecha e devolve o foco.
  useEffect(() => {
    if (!confirming) return;
    backButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeConfirm();
        return;
      }
      if (e.key !== "Tab" || !dialog.current) return;
      const items = [...dialog.current.querySelectorAll<HTMLElement>("button")];
      const first = items[0];
      const lastItem = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.current.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        lastItem.focus();
      } else if (!e.shiftKey && active === lastItem) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirming]);

  function goTo(i: number) {
    pendingFocus.current = "heading";
    setCurrent(i);
  }

  function closeConfirm() {
    setConfirming(false);
    finishButton.current?.focus();
  }

  if (endedElsewhere) {
    return (
      <section className="space-y-3 rounded-2xl border-2 border-warning bg-card p-5">
        <h2 className="font-bold">Prova encerrada em outra aba</h2>
        <p className="text-sm text-muted">
          Este simulado foi finalizado, descartado ou substituído em outra aba deste navegador. Nada mais foi gravado
          aqui, para não contar a mesma prova duas vezes.
        </p>
        <button onClick={onExit} className="btn btn-primary">
          Voltar aos simulados
        </button>
      </section>
    );
  }

  // Nenhuma questão da prova existe no banco carregado (conteúdo atualizado): nada a mostrar.
  if (questions.length === 0) {
    return (
      <section className="space-y-3 rounded-2xl border-2 border-warning bg-card p-5">
        <h2 className="font-bold">Prova indisponível</h2>
        <p className="text-sm text-muted">
          As questões desta prova não existem mais no banco atual, então ela não pode ser retomada. Volte aos
          simulados para descartá-la.
        </p>
        <button onClick={onExit} className="btn btn-primary">
          Voltar aos simulados
        </button>
      </section>
    );
  }

  const q = questions[current];
  const blank = questions.filter((x) => answers[x.id] == null).length;
  const isFlagged = flagged.includes(q.id);
  const atStart = current === 0;
  const atEnd = current === questions.length - 1;

  return (
    <div className="space-y-4">
      <h1 ref={headingRef} tabIndex={-1} className="font-display text-xl font-bold focus:outline-none">
        Simulado {initial.mockExam} — questão {current + 1} de {questions.length}
      </h1>
      {/* Em tela baixa (celular deitado, zoom de 200%) a barra rola com a página, senão cobre a questão. */}
      <div
        ref={barRef}
        className="sticky top-14 z-20 flex flex-wrap items-center justify-between gap-2 card p-3 md:top-4 [@media(max-height:500px)]:static"
      >
        <ExamTimer remaining={remaining} paused={paused} onTogglePause={() => setPaused((p) => !p)} />
        <span className="text-sm text-muted">
          Simulado {initial.mockExam} · {questions.length - blank}/{questions.length} respondidas
        </span>
        <button ref={finishButton} onClick={() => setConfirming(true)} className="btn btn-primary btn-sm">
          Finalizar
        </button>
      </div>

      <div role="alert">
        {unsaved && (
          <p className="rounded-2xl border-2 border-error bg-card p-4 text-sm">
            <strong>O andamento desta prova não está sendo salvo.</strong> O navegador recusou a gravação
            (armazenamento cheio ou bloqueado). Dá para continuar e finalizar, mas não feche nem recarregue esta aba:
            o que você respondeu desde a última gravação se perde.
          </p>
        )}
      </div>

      {confirming && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div
            ref={dialog}
            role="alertdialog"
            aria-modal="true"
            aria-label="Confirmar finalização"
            aria-describedby={confirmTextId}
            className="w-full max-w-md space-y-3 rounded-2xl border border-warning bg-card p-4 shadow-lg"
          >
            <p id={confirmTextId} className="font-semibold">
              Finalizar o simulado?{" "}
              {blank > 0 ? `${blank} questão(ões) em branco.` : "Todas respondidas."}
            </p>
            <div className="flex flex-wrap gap-2">
              <button onClick={finish} className="btn btn-primary">
                Sim, finalizar
              </button>
              <button ref={backButton} onClick={closeConfirm} className="btn btn-ghost">
                Voltar à prova
              </button>
            </div>
          </div>
        </div>
      )}

      {paused ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="font-semibold">Prova pausada</p>
          <p className="mt-1 mb-3 text-sm text-muted">
            O relógio também para quando você sai desta tela. Ele volta a correr quando você continuar.
          </p>
          <button
            onClick={() => {
              pendingFocus.current = "heading";
              setPaused(false);
            }}
            className="btn btn-primary"
          >
            Continuar
          </button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_16rem]">
          <div ref={questionRef} className="space-y-3">
            <QuestionView
              question={q}
              number={current + 1}
              choice={answers[q.id] ?? null}
              reveal={false}
              onChoose={(i) => setAnswers((r) => ({ ...r, [q.id]: i }))}
            />
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => !atStart && goTo(current - 1)}
                aria-disabled={atStart}
                className="btn btn-ghost"
              >
                Anterior
              </button>
              <button
                onClick={() => !atEnd && goTo(current + 1)}
                aria-disabled={atEnd}
                className="btn btn-ghost"
              >
                Próxima
              </button>
              <button
                onClick={() => setFlagged((m) => (isFlagged ? m.filter((x) => x !== q.id) : [...m, q.id]))}
                aria-pressed={isFlagged}
                className={`btn ${isFlagged ? "border border-warning bg-warning/10 text-warning" : "btn-ghost"}`}
              >
                {isFlagged ? "Marcada para revisar" : "Revisar depois"}
              </button>
              {answers[q.id] != null && (
                <button
                  onClick={() => {
                    pendingFocus.current = "choice";
                    setAnswers((r) => ({ ...r, [q.id]: null }));
                  }}
                  className="btn btn-ghost text-muted"
                >
                  Limpar resposta
                </button>
              )}
            </div>
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <button
              onClick={() => setSheetOpen((v) => !v)}
              aria-expanded={sheetOpen}
              className="mb-2 w-full btn btn-ghost btn-sm text-left text-sm font-semibold lg:hidden"
            >
              Folha de respostas {sheetOpen ? "▲" : "▼"}
            </button>
            <div className={`${sheetOpen ? "block" : "hidden"} card p-3 lg:block`}>
              <h2 className="mb-2 hidden text-sm font-semibold lg:block">Folha de respostas</h2>
              <AnswerSheet
                questions={questions}
                answers={answers}
                flagged={flagged}
                current={current}
                onGo={(i) => {
                  goTo(i);
                  setSheetOpen(false);
                }}
              />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
