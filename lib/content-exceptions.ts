/**
 * Questões conhecidas que repetem alternativas, com o motivo. Qualquer outra questão com
 * alternativas iguais falha no `pnpm validate` (que roda no build) e no `lib/content.test.ts`.
 * Só entra aqui questão conferida com a prova original que já vem assim da banca.
 * Tire o id daqui se a questão mudar: o teste acusa exceção que já não é necessária.
 */
export const KNOWN_DUPLICATE_CHOICES: Record<string, string> = {
  "B-PAUL-24": "alternativas C e E idênticas na prova original da VUNESP (conferido em 2026-12-04); gabarito oficial A, não anulada",
};

/** Normaliza o texto de uma alternativa para comparar (espaços e maiúsculas não contam). */
const normalizeChoice = (choice: string) => choice.trim().replace(/\s+/g, " ").toLowerCase();

/** `true` se duas ou mais alternativas têm o mesmo texto. */
export const hasDuplicateChoices = (choices: readonly string[]) =>
  new Set(choices.map(normalizeChoice)).size !== choices.length;
