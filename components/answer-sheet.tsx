"use client";

import type { QuestionMeta } from "@/types";

/**
 * Folha de respostas: um botão por questão, com estado (respondida, marcada para revisar, atual).
 * A respondida ganha um ✓ além da cor, para o estado não depender só dela (WCAG 1.4.1).
 */
export const AnswerSheet = ({
  questions,
  answers,
  flagged,
  current,
  onGo,
}: {
  questions: QuestionMeta[];
  answers: Record<string, number | null>;
  flagged: string[];
  current: number;
  onGo: (i: number) => void;
}) => {
  return (
    <div>
      <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-5">
        {questions.map((q, i) => {
          const answered = answers[q.id] !== null && answers[q.id] !== undefined;
          const isFlagged = flagged.includes(q.id);
          return (
            <button
              key={q.id}
              onClick={() => onGo(i)}
              aria-label={`Questão ${i + 1}${answered ? ", respondida" : ", em branco"}${isFlagged ? ", marcada para revisar" : ""}`}
              aria-current={i === current ? "true" : undefined}
              className={`relative h-10 rounded-xl border text-sm font-semibold transition ${
                answered ? "border-accent bg-accent-soft text-accent" : "border-control"
              } ${i === current ? "ring-2 ring-accent" : ""}`}
            >
              {i + 1}
              {answered && (
                <span aria-hidden className="absolute bottom-0 right-1 text-[0.65rem] leading-tight">
                  ✓
                </span>
              )}
              {isFlagged && <span aria-hidden className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-sun" />}
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted">
        ✓ no canto: respondida · ponto no alto: revisar depois · sem marca: em branco
      </p>
    </div>
  );
};
