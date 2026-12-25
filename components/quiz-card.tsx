"use client";

import { useEffect, useRef, useState } from "react";
import { QuestionView } from "./question-view";
import { blankNumbers, focusQuestion, missingText } from "./quiz-focus";
import { recordQuiz, useProgress } from "@/hooks/use-progress";
import type { RenderedQuestion } from "@/types";

/**
 * Quiz de um tópico (A = autoral, B = banca). Slot B vazio mostra aviso claro.
 *
 * Foco: "Corrigir" fica sempre habilitado; com questão em branco, diz quais faltam (região
 * `role="status"`) e leva o foco à primeira. Depois de corrigir, o foco vai para "Você acertou…";
 * depois de refazer, para a 1ª questão. Os botões somem ao trocar, então o foco não fica no `<body>`.
 */
export const QuizCard = ({
  topicKey,
  quiz,
  questions,
}: {
  topicKey: string; // "area/slug"
  quiz: "A" | "B";
  questions: RenderedQuestion[];
}) => {
  const progress = useProgress();
  const previous = progress.quizzes[topicKey]?.[quiz];
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [graded, setGraded] = useState(false);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState(true);
  const sectionRef = useRef<HTMLElement>(null);
  const resultRef = useRef<HTMLParagraphElement>(null);
  const pendingFocus = useRef<"result" | "first" | null>(null);

  useEffect(() => {
    if (pendingFocus.current === "result") resultRef.current?.focus();
    if (pendingFocus.current === "first") focusQuestion(sectionRef.current, 0);
    pendingFocus.current = null;
  }, [graded]);

  const title = quiz === "A" ? "Quiz A — questões autorais" : "Quiz B — questões reais da banca";

  if (questions.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-border p-4">
        <h2 className="font-display text-xl font-bold">{title}</h2>
        <p className="mt-2 text-sm text-warning">
          Sem questões reais da banca para este tópico ainda. Elas só entram a partir de provas
          VUNESP com fonte verificável; nada é inventado aqui.
        </p>
      </section>
    );
  }

  const correct = answers.filter((r, i) => r === questions[i].answerKey).length;
  const blanks = blankNumbers(answers);

  function grade() {
    if (blanks.length > 0) {
      setTried(true);
      focusQuestion(sectionRef.current, blanks[0] - 1);
      return;
    }
    const corrects = questions.filter((q, i) => answers[i] === q.answerKey).map((q) => q.id);
    const wrongs = questions.filter((q, i) => answers[i] !== q.answerKey).map((q) => q.id);
    const result = { correct: corrects.length, total: questions.length, data: new Date().toISOString() };
    setSaved(recordQuiz(topicKey, quiz, result, wrongs, corrects));
    pendingFocus.current = "result";
    setTried(false);
    setGraded(true);
  }

  function redo() {
    setAnswers(questions.map(() => null));
    pendingFocus.current = "first";
    setGraded(false);
  }

  return (
    <section ref={sectionRef} className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold">{title}</h2>
        {previous && (
          <span className="text-sm text-muted">
            Último resultado: {previous.correct}/{previous.total}
          </span>
        )}
      </div>
      {questions.map((q, i) => (
        <QuestionView
          key={q.id}
          question={q}
          number={i + 1}
          choice={answers[i]}
          reveal={graded}
          onChoose={(alt) => setAnswers((r) => r.map((v, k) => (k === i ? alt : v)))}
        />
      ))}
      {graded ? (
        <div className="flex flex-wrap items-center gap-3">
          <p ref={resultRef} tabIndex={-1} className="font-semibold focus:outline-none">
            Você acertou {correct} de {questions.length}.{!saved && " O navegador não deixou salvar este resultado."}
          </p>
          <button onClick={redo} className="btn btn-ghost">
            Refazer
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={grade} className="btn btn-primary">
            Corrigir
          </button>
          <p role="status" className="text-sm font-medium text-warning">
            {tried ? missingText(blanks) : ""}
          </p>
        </div>
      )}
    </section>
  );
};
