"use client";

import { useId } from "react";
import { RichText } from "./rich-text";
import { answerLetter, shownChoices } from "@/lib/choice-order";
import type { RenderedQuestion } from "@/types";

/**
 * Mostra uma questão. Com `reveal`, destaca o gabarito e exibe o comentário.
 *
 * A letra da alternativa entra no nome do rádio ("A) …"), porque o gabarito fala por letra; o
 * círculo visível fica `aria-hidden` e a letra vai em `sr-only`, para não ser lida duas vezes.
 * `choice` e `onChoose` usam o índice em `choices`, que nem sempre é a posição na tela (`choiceOrder`).
 * Com `reveal`, "(correta)" e "(sua resposta)" vão no nome também: a cor da borda não é anunciada.
 */
export const QuestionView = ({
  question,
  number,
  choice,
  onChoose,
  reveal,
  showStatus = true,
}: {
  question: RenderedQuestion;
  number: number;
  choice: number | null;
  onChoose?: (i: number) => void;
  reveal: boolean;
  showStatus?: boolean;
}) => {
  // Prefixo por instância: com `cacheComponents`, a mesma questão pode estar numa tela escondida,
  // e rádios com o mesmo `name` fora de <form> formam um grupo só no documento inteiro.
  const name = `${useId()}-q-${question.id}`;
  return (
    <fieldset className="card p-4 sm:p-5">
      <legend className="float-left mb-3 w-full text-xs font-semibold text-muted">
        <span className="mr-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-accent-soft px-2 font-display text-accent">
          {number}
        </span>
        {question.origin === "exam" && question.source
          ? `${question.source.agency} ${question.source.year}, ${question.source.position}, nº ${question.source.number}`
          : "Questão autoral"}
        {question.outOfSyllabus && <span className="text-warning"> · Fora do programa do edital</span>}
      </legend>
      <RichText className="clear-both mb-4 leading-relaxed" html={question.statementHtml} />
      <div className="space-y-2.5">
        {shownChoices(question).map(({ letter, index: i }) => {
          const correctChoice = reveal && i === question.answerKey;
          const wrongChoice = reveal && choice === i && i !== question.answerKey;
          const flagged = choice === i;
          return (
            <label
              key={i}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-[0.92rem] transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent active:scale-[0.99] ${
                correctChoice
                  ? "border-correct bg-correct/10"
                  : wrongChoice
                    ? "border-error bg-error/10"
                    : flagged
                      ? "border-accent bg-accent-soft"
                      : "border-control hover:border-accent"
              }`}
            >
              <input
                type="radio"
                name={name}
                className="peer sr-only"
                checked={flagged}
                disabled={reveal || !onChoose}
                onChange={() => onChoose?.(i)}
              />
              <span className="sr-only">{letter})</span>{" "}
              <span
                aria-hidden
                className={`mt-px flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                  correctChoice
                    ? "border-correct bg-correct text-background"
                    : wrongChoice
                      ? "border-error bg-error text-background"
                      : flagged
                        ? "border-accent bg-accent text-background"
                        : "border-control text-muted"
                }`}
              >
                {letter}
              </span>
              <RichText inline className="pt-0.5" html={question.choicesHtml[i]} />
              {reveal && (i === question.answerKey || choice === i) && (
                <>
                  {" "}
                  <span className="sr-only">
                    {[i === question.answerKey && "(correta)", choice === i && "(sua resposta)"].filter(Boolean).join(" ")}
                  </span>
                </>
              )}
            </label>
          );
        })}
      </div>
      {reveal && (
        <div className="mt-4 rounded-xl bg-card-2 p-3.5 text-sm">
          <p className="font-semibold">
            Gabarito: {answerLetter(question)}
            {showStatus &&
              (choice === null ? (
                <span className="text-muted"> · não respondida</span>
              ) : choice === question.answerKey ? (
                <span className="text-correct"> · você acertou</span>
              ) : (
                <span className="text-error"> · você errou</span>
              ))}
          </p>
          {question.origin === "exam" && question.source && (
            <p className="mt-1 text-xs text-muted">Fonte do gabarito: {question.source.answerKeySource}</p>
          )}
          <RichText className="mt-1.5 text-muted" html={question.explanationHtml} />
        </div>
      )}
    </fieldset>
  );
};
