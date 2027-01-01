"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BankStatus } from "./bank-status";
import { ExamRunner } from "./exam-runner";
import { Result } from "./result";
import { AREA_NAMES, SUBAREA_NAMES, EXAM } from "@/lib/exam";
import { formatDate, formatScore, formatTime } from "@/lib/format";
import { isInBank } from "@/lib/grading";
import { durationSeconds, drawable, gaps, buildMockExam, mockExamSize } from "@/lib/mock-exam";
import { useBank } from "@/hooks/use-bank";
import { useProgress } from "@/hooks/use-progress";
import { clearExamSession, saveExamSession, useStoredExamSession } from "@/hooks/use-exam-session";
import { type ExamSession, type Attempt } from "@/lib/progress";
import type { TopicInfo } from "@/lib/bank";
import type { Origin, QuestionMeta, RenderedQuestion } from "@/types";

type Screen =
  | { kind: "home" }
  | { kind: "exam"; initial: ExamSession }
  | { kind: "result"; attempt: Attempt };

const ORIGIN: Record<"A" | "B", Origin> = { A: "authored", B: "exam" };
const TITLE = { A: "Simulado A — questões autorais", B: "Simulado B — questões reais da banca" };

/** Barras do gráfico do histórico: mais que isso não cabe em 320 px (a lista embaixo mostra todas). */
const CHART_ATTEMPTS = 20;

const NO_QUESTIONS: Record<string, RenderedQuestion> = {};

/**
 * `index` vem no HTML (só o necessário para contar e sortear); os textos chegam por `useBank`.
 * Ao voltar da prova ou do resultado, o foco vai para o título "Simulados" (a prova e o
 * resultado levam o foco ao próprio título ao abrir).
 */
export const MockExamApp = ({
  index,
  info,
}: {
  index: QuestionMeta[];
  info: Record<string, TopicInfo>;
}) => {
  const [screen, setScreen] = useState<Screen>({ kind: "home" });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const returning = useRef(false);
  useEffect(() => {
    if (screen.kind !== "home" || !returning.current) return;
    returning.current = false;
    headingRef.current?.focus();
  }, [screen]);
  const goHome = () => {
    returning.current = true;
    setScreen({ kind: "home" });
  };
  const progress = useProgress();
  const { session: examSession, invalid: invalidSession } = useStoredExamSession();
  const loaded = useBank();
  const bank = loaded.status === "ready" ? loaded.bank : NO_QUESTIONS;
  const ready = loaded.status === "ready";
  const ids = useMemo(() => new Set(index.map((q) => q.id)), [index]);
  // Uma prova cujas questões saíram todas do banco (atualização do conteúdo) não dá para retomar.
  // A prova usa o banco baixado, que pode ser de outra versão que o índice desta página (HTML e
  // `/app/questoes` guardados em momentos diferentes): com o banco pronto, ele decide.
  const resumable =
    !!examSession && examSession.order.some((id) => (ready ? isInBank(bank, id) : ids.has(id)));

  function start(which: "A" | "B") {
    const origin = ORIGIN[which];
    const complete = gaps(index, origin).length === 0;
    const avoid = new Set(
      progress.attempts.filter((t) => t.mockExam === which).flatMap((t) => t.order),
    );
    const drawn = buildMockExam(index, origin, { avoid, partial: !complete });
    if (drawn.length === 0) return;
    const duration = durationSeconds(drawn.length);
    const initial: ExamSession = {
      mockExam: which,
      startedAt: new Date().toISOString(),
      order: drawn.map((q) => q.id),
      answers: {},
      flagged: [],
      remainingSeconds: duration,
      durationSeconds: duration,
      current: 0,
    };
    saveExamSession(initial, true);
    setScreen({ kind: "exam", initial });
  }

  if (screen.kind === "exam") {
    return (
      <ExamRunner
        initial={screen.initial}
        bank={bank}
        onFinished={(attempt) => setScreen({ kind: "result", attempt })}
        onExit={goHome}
      />
    );
  }
  if (screen.kind === "result") {
    return <Result attempt={screen.attempt} bank={bank} info={info} onBack={goHome} />;
  }

  const attempts = [...progress.attempts].reverse();
  return (
    <div className="space-y-8">
      <header>
        <h1 ref={headingRef} tabIndex={-1} className="font-display text-3xl font-extrabold focus:outline-none">
          Simulados
        </h1>
        <p className="text-sm text-muted">
          40 questões (8 Português, 5 Matemática, 3 Legislação, 24 Específicos), {EXAM.durationMinutes / 60}h. Nota = acertos × 100 ÷ 40; habilitado com nota ≥ {EXAM.cutoffScore}.
        </p>
        <p className="mt-1 text-sm text-muted">
          O relógio da prova para se você pausar, trocar de tela ou recarregar a página. Com o app em segundo plano, ele
          continua.
        </p>
      </header>

      <BankStatus state={loaded} onRetry={loaded.retry} />

      {invalidSession && (
        <section className="space-y-3 rounded-2xl border-2 border-warning bg-card p-5">
          <h2 className="font-bold">Prova em andamento ilegível</h2>
          <p className="text-sm text-muted">
            Há uma prova salva neste navegador que não pôde ser lida (formato inesperado ou dado danificado) e não
            dá para retomá-la. Descarte-a para começar outra.
          </p>
          <button onClick={clearExamSession} className="btn btn-primary">
            Descartar a prova ilegível
          </button>
        </section>
      )}

      {examSession && (
        <section className="space-y-3 rounded-2xl border-2 border-accent bg-accent-soft p-5">
          <h2 className="font-bold">Prova em andamento</h2>
          <p className="text-sm text-muted">
            Simulado {examSession.mockExam} · restam {formatTime(examSession.remainingSeconds)} · {Object.values(examSession.answers).filter((r) => r != null).length}/{examSession.order.length} respondidas
          </p>
          {!resumable && (
            <p className="text-sm text-warning">
              As questões desta prova não existem mais no banco atual, então ela não pode ser retomada.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {resumable && (
              <button
                onClick={() => setScreen({ kind: "exam", initial: examSession })}
                disabled={!ready}
                className="btn btn-primary"
              >
                Retomar
              </button>
            )}
            <button
              onClick={() => {
                if (window.confirm("Descartar a prova em andamento? Ela não será corrigida.")) clearExamSession();
              }}
              className="btn btn-ghost"
            >
              Descartar
            </button>
          </div>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {(["A", "B"] as const).map((which) => {
          const missing = gaps(index, ORIGIN[which]);
          const available = drawable(index, ORIGIN[which]).length;
          const outOfSyllabus = index.filter((q) => q.origin === ORIGIN[which]).length - available;
          const reduced = mockExamSize(index, ORIGIN[which]);
          return (
            <section key={which} className="space-y-3 card p-4">
              <h2 className="font-bold">{TITLE[which]}</h2>
              <p className="text-sm text-muted">
                {available} questões no banco.
                {outOfSyllabus > 0 &&
                  ` Mais ${outOfSyllabus}, de assuntos fora do programa do edital, ficam só no estudo por tópico.`}
              </p>
              {missing.length > 0 && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-warning">
                    Banco incompleto: faltam questões em {missing.length} grupo(s)
                  </summary>
                  <ul className="mt-2 list-disc pl-5 text-muted">
                    {missing.map((l) => (
                      <li key={`${l.area}${l.subarea ?? ""}`}>
                        {l.subarea ? SUBAREA_NAMES[l.subarea] : AREA_NAMES[l.area]}: {l.isAvailable} de {l.required}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              <button
                onClick={() => start(which)}
                disabled={!ready || reduced === 0 || !!examSession || invalidSession}
                className="btn btn-primary"
              >
                {missing.length === 0
                  ? "Iniciar (40 questões)"
                  : reduced === 0
                    ? "Sem questões disponíveis"
                    : `Iniciar simulado reduzido (${reduced} questões)`}
              </button>
              {missing.length === 0 && (
                <p className="text-xs text-muted">Cada novo simulado prefere questões que você ainda não fez.</p>
              )}
            </section>
          );
        })}
      </div>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold">Histórico</h2>
        {attempts.length === 0 ? (
          <p className="text-sm text-muted">Nenhuma tentativa ainda.</p>
        ) : (
          <>
            <div role="img" aria-label="Evolução das notas" className="flex h-28 items-end gap-1 card p-3">
              {attempts.slice(0, CHART_ATTEMPTS).reverse().map((t) => (
                <div
                  key={t.id}
                  title={`${formatDate(t.startedAt)}: ${formatScore(t.score)}${t.partial ? " (reduzido)" : ""}`}
                  className={`min-w-2 flex-1 rounded-t-md ${t.partial ? "bg-accent/40" : "bg-accent"}`}
                  style={{ height: `${Math.max(t.score, 2)}%` }}
                />
              ))}
            </div>
            <p className="text-xs text-muted">
              Barras claras: simulados reduzidos (nota sobre menos de 40 questões).
              {attempts.length > CHART_ATTEMPTS && ` O gráfico mostra as ${CHART_ATTEMPTS} últimas tentativas; a lista, todas.`}
            </p>
            <ul className="space-y-2">
              {attempts.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 card p-3 text-sm">
                  <span>
                    <strong>{formatDate(t.startedAt)}</strong> · Simulado {t.mockExam} · {t.correct}/{t.total}
                    {t.partial && " (reduzido)"} · {formatTime(t.seconds)}
                  </span>
                  <span className="flex items-center gap-3">
                    <strong className="tabular-nums">{formatScore(t.score)}</strong>
                    <button
                      onClick={() => setScreen({ kind: "result", attempt: t })}
                      disabled={!ready}
                      className="btn btn-ghost btn-sm"
                    >
                      Ver
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
};
