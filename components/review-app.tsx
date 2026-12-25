"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BankStatus } from "./bank-status";
import { QuestionView } from "./question-view";
import { blankNumbers, focusQuestion, missingText } from "./quiz-focus";
import { AREA_NAMES } from "@/lib/exam";
import { useBank } from "@/hooks/use-bank";
import { recordMistakes, useProgress } from "@/hooks/use-progress";
import type { TopicInfo } from "@/lib/bank";
import type { Area, RenderedQuestion } from "@/types";

/**
 * Os textos das questões chegam por `useBank`; a página só traz os títulos dos tópicos.
 *
 * Foco: ao entrar em "Refazer erros" e ao voltar ao caderno, vai para o título da tela nova;
 * depois de corrigir, para "Você acertou…". "Corrigir" fica sempre habilitado e, com questão em
 * branco, diz quais faltam numa região `role="status"` e leva o foco à primeira.
 */
export const ReviewApp = ({ info }: { info: Record<string, TopicInfo> }) => {
  const { mistakes } = useProgress();
  const loaded = useBank();
  const bank = loaded.status === "ready" ? loaded.bank : null;
  const [area, setArea] = useState<Area | "all">("all");
  const [topic, setTopic] = useState("all");
  const [practicing, setPracticing] = useState<RenderedQuestion[] | null>(null);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [graded, setGraded] = useState(false);
  const [tried, setTried] = useState(false);
  const [saved, setSaved] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLParagraphElement>(null);
  const pendingFocus = useRef<"heading" | "result" | null>(null);

  useEffect(() => {
    if (pendingFocus.current === "heading") containerRef.current?.querySelector<HTMLElement>("h1")?.focus();
    if (pendingFocus.current === "result") resultRef.current?.focus();
    pendingFocus.current = null;
  }, [practicing, graded]);

  const fromNotebook = useMemo(() => {
    const ids = new Set(mistakes);
    return bank ? Object.values(bank).filter((q) => ids.has(q.id)) : [];
  }, [mistakes, bank]);

  const availableTopics = [...new Set(fromNotebook.map((q) => `${q.area}/${q.topicSlug}`))].filter(
    (k) => area === "all" || k.startsWith(`${area}/`),
  );
  // O tópico escolhido some da lista quando a última questão dele sai do caderno: aí não filtra mais.
  const activeTopic = availableTopics.includes(topic) ? topic : "all";
  const filtered = fromNotebook.filter(
    (q) =>
      (area === "all" || q.area === area) &&
      (activeTopic === "all" || `${q.area}/${q.topicSlug}` === activeTopic),
  );

  function begin() {
    setPracticing(filtered);
    setAnswers(filtered.map(() => null));
    setGraded(false);
    setTried(false);
    pendingFocus.current = "heading";
  }

  function leave() {
    // Acertou tudo do filtro: volta a mostrar o caderno inteiro, em vez de parecer vazio.
    if (filtered.length === 0) setArea("all");
    setTopic(activeTopic);
    setPracticing(null);
    pendingFocus.current = "heading";
  }

  function gradePractice() {
    if (!practicing) return;
    const blanks = blankNumbers(answers);
    if (blanks.length > 0) {
      setTried(true);
      focusQuestion(containerRef.current, blanks[0] - 1);
      return;
    }
    setSaved(
      recordMistakes(
        practicing.filter((q, i) => answers[i] !== q.answerKey).map((q) => q.id),
        practicing.filter((q, i) => answers[i] === q.answerKey).map((q) => q.id),
      ),
    );
    pendingFocus.current = "result";
    setGraded(true);
  }

  const heading = "font-display text-3xl font-extrabold focus:outline-none";

  if (practicing) {
    const correct = practicing.filter((q, i) => answers[i] === q.answerKey).length;
    return (
      <div ref={containerRef} className="space-y-4">
        <button onClick={leave} className="text-sm font-medium text-accent">
          ← Voltar ao caderno
        </button>
        <h1 tabIndex={-1} className={heading}>
          Refazer erros
        </h1>
        {practicing.map((q, i) => (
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
          <p ref={resultRef} tabIndex={-1} className="font-semibold focus:outline-none">
            Você acertou {correct} de {practicing.length}.{" "}
            {saved
              ? "As acertadas saíram do caderno de erros."
              : "O navegador não deixou salvar: o caderno de erros continua como estava."}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={gradePractice} className="btn btn-primary">
              Corrigir
            </button>
            <p role="status" className="text-sm font-medium text-warning">
              {tried ? missingText(blankNumbers(answers)) : ""}
            </p>
          </div>
        )}
      </div>
    );
  }

  if (!bank) {
    return (
      <div ref={containerRef} className="space-y-6">
        <h1 tabIndex={-1} className={heading}>
          Caderno de erros
        </h1>
        <BankStatus state={loaded} onRetry={loaded.retry} />
      </div>
    );
  }

  return (
    <div ref={containerRef} className="space-y-6">
      <header>
        <h1 tabIndex={-1} className={heading}>
          Caderno de erros
        </h1>
        <p className="text-sm text-muted">
          {fromNotebook.length} questão(ões) errada(s). Acertar uma questão ao refazê-la a tira do caderno.
        </p>
      </header>

      <div className="flex flex-wrap gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-muted">Área</span>
          <select
            value={area}
            onChange={(e) => {
              setArea(e.target.value as Area | "all");
              setTopic("all");
            }}
            className="field"
          >
            <option value="all">Todas</option>
            {(Object.keys(AREA_NAMES) as Area[]).map((a) => (
              <option key={a} value={a}>
                {AREA_NAMES[a]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-muted">Tópico</span>
          <select
            value={activeTopic}
            onChange={(e) => setTopic(e.target.value)}
            className="field max-w-xs"
          >
            <option value="all">Todos</option>
            {availableTopics.map((k) => (
              <option key={k} value={k}>
                {info[k]?.title ?? k}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={begin}
          disabled={filtered.length === 0}
          className="self-end btn btn-primary"
        >
          Refazer só os erros ({filtered.length})
        </button>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted">
          Nada no caderno para este filtro.
        </p>
      ) : (
        <div className="space-y-4">
          {filtered.map((q, i) => (
            <QuestionView key={q.id} question={q} number={i + 1} choice={null} reveal showStatus={false} />
          ))}
        </div>
      )}
    </div>
  );
};
