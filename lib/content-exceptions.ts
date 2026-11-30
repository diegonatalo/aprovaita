/**
 * Questões conhecidas que repetem alternativas, com o motivo. Qualquer outra questão com
 * alternativas iguais falha no `pnpm validate` (que roda no build) e no `lib/content.test.ts`.
 * Tire o id daqui assim que a questão for corrigida: o teste acusa exceção que já não é necessária.
 */
export const KNOWN_DUPLICATE_CHOICES: Record<string, string> = {
  "B-PAUL-24": "alternativas C e E iguais; aguardando a prova original",
};

/** Normaliza o texto de uma alternativa para comparar (espaços e maiúsculas não contam). */
const normalizeChoice = (choice: string) => choice.trim().replace(/\s+/g, " ").toLowerCase();

/** `true` se duas ou mais alternativas têm o mesmo texto. */
export const hasDuplicateChoices = (choices: readonly string[]) =>
  new Set(choices.map(normalizeChoice)).size !== choices.length;
