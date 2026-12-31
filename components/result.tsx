"use client";

import { useEffect, useRef, useState } from "react";
import { QuestionView } from "./question-view";
import { AREA_NAMES, EXAM } from "@/lib/exam";
import { grade, questionsInOrder } from "@/lib/grading";
import { formatScore, formatTime } from "@/lib/format";
import type { TopicInfo } from "@/lib/bank";
import type { Attempt } from "@/lib/progress";
import type { Area, RenderedQuestion } from "@/types";

const Bar = ({ correct, total }: { correct: number; total: number }) => {
  const pct = total ? (correct / total) * 100 : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-border" aria-hidden>
        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-14 text-right text-sm tabular-nums">
        {correct}/{total}
      </span>
    </div>
  );
};

/**
 * A nota, os acertos e o desempenho por área são os gravados na tentativa: se o banco de questões
 * mudar depois, o resultado antigo não muda. Só o que depende do texto da questão (por tópico e
 * gabarito comentado) usa o banco atual, com um aviso quando alguma questão saiu dele.
 */
export const Result = ({
  attempt,
  bank,
  info,
  onBack,
}: {
  attempt: Attempt;
  bank: Record<string, RenderedQuestion>;
  info: Record<string, TopicInfo>;
  onBack: () => void;
}) => {
  const [filter, setFilter] = useState<"todas" | "erradas" | "branco">("todas");
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Abre depois de "Sim, finalizar" ou "Ver": o botão que tinha o foco sumiu, então o foco vai ao título.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  const questions = questionsInOrder(bank, attempt.order);
  const missing = attempt.order.length - questions.length;
  const blank = attempt.order.filter((id) => (attempt.answers[id] ?? null) === null).length;
  const sortedTopics = Object.entries(grade(questions, attempt.answers).byTopic).sort(
    ([, a], [, b]) => a.correct / a.total - b.correct / b.total,
  );

  const visible = questions
    .map((q) => ({ q, number: attempt.order.indexOf(q.id) + 1 }))
    .filter(({ q }) => {
      const r = attempt.answers[q.id] ?? null;
      if (filter === "erradas") return r !== null && r !== q.answerKey;
      if (filter === "branco") return r === null;
      return true;
    });

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="text-sm font-medium text-accent">
        ← Voltar aos simulados
      </button>
      <header className="space-y-2 card p-4">
        <h1 ref={headingRef} tabIndex={-1} className="font-display text-xl font-bold text-muted focus:outline-none">Resultado — Simulado {attempt.mockExam}</h1>
        <p className="font-display text-6xl font-extrabold tabular-nums text-accent">{formatScore(attempt.score)}</p>
        {attempt.qualified === null ? (
          <p className="rounded-xl border border-warning bg-warning/10 p-3 text-sm text-warning">
            Simulado reduzido ({attempt.total} questões, banco ainda incompleto). A nota é acertos × 100 ÷ {attempt.total}{" "}
            e <strong>não é comparável</strong> com o corte da prova ({EXAM.cutoffScore} pontos = 20 de 40).
          </p>
        ) : (
          <p className={`font-semibold ${attempt.qualified ? "text-correct" : "text-error"}`}>
            {attempt.qualified ? "Habilitado" : "Não habilitado"} (corte: {EXAM.cutoffScore})
          </p>
        )}
        <p className="text-sm text-muted">
          {attempt.correct} acertos · {attempt.total - attempt.correct - blank} erros · {blank} em branco · tempo:{" "}
          {formatTime(attempt.seconds)}
        </p>
        {missing > 0 && (
          <p className="text-sm text-warning">
            {missing === 1
              ? "1 questão desta prova não está mais no banco atual."
              : `${missing} questões desta prova não estão mais no banco atual.`}{" "}
            A nota é a do dia da prova; o desempenho por tópico e o gabarito comentado mostram só as que continuam no
            banco.
          </p>
        )}
      </header>

      <section>
        <h2 className="mb-2 text-lg font-bold">Desempenho por área</h2>
        <div className="space-y-2">
          {(Object.keys(attempt.byArea) as Area[]).map((a) => (
            <div key={a}>
              <p className="text-sm font-medium">{AREA_NAMES[a]}</p>
              <Bar {...attempt.byArea[a]} />
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-bold">Por tópico (do mais fraco ao mais forte)</h2>
        <div className="space-y-2">
          {sortedTopics.map(([topicKey, d]) => (
            <div key={topicKey}>
              <p className="text-sm font-medium">{info[topicKey]?.title ?? topicKey}</p>
              <Bar {...d} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-lg font-bold">Gabarito comentado</h2>
          {(
            [
              ["todas", "Todas"],
              ["erradas", "Erradas"],
              ["branco", "Em branco"],
            ] as const
          ).map(([v, r]) => (
            <button
              key={v}
              onClick={() => setFilter(v)}
              aria-pressed={filter === v}
              className="chip"
            >
              {r}
            </button>
          ))}
        </div>
        {visible.length === 0 && <p className="text-sm text-muted">Nenhuma questão neste filtro.</p>}
        {visible.map(({ q, number }) => (
          <QuestionView key={q.id} question={q} number={number} choice={attempt.answers[q.id] ?? null} reveal />
        ))}
      </section>
    </div>
  );
};
