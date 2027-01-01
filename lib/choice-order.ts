import type { Question } from "@/types";

const LETTERS = ["A", "B", "C", "D", "E"] as const;
const FILE_ORDER = [0, 1, 2, 3, 4] as const;

/**
 * As alternativas na ordem da tela, com a letra de cada uma. `index` é a posição em `choices`, a
 * que vai para o progresso salvo; a letra só existe na tela e nos textos.
 */
export const shownChoices = ({ choiceOrder = FILE_ORDER }: Pick<Question, "choiceOrder">) =>
  LETTERS.map((letter, position) => ({ letter, index: choiceOrder[position] }));

/** A letra do gabarito, como aparece na tela. */
export const answerLetter = (question: Pick<Question, "choiceOrder" | "answerKey">) =>
  shownChoices(question).find(({ index }) => index === question.answerKey)?.letter;

/** A ordem tem as cinco alternativas, uma vez cada? */
export const isValidChoiceOrder = (order: readonly number[]) =>
  order.length === FILE_ORDER.length && FILE_ORDER.every((index) => order.includes(index));
