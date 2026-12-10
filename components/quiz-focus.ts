/** Números (1, 2, …) das questões ainda sem resposta. */
export const blankNumbers = (answers: (number | null)[]) =>
  answers.flatMap((answer, i) => (answer === null ? [i + 1] : []));

/** "Falta a questão 2." / "Faltam as questões 2, 3 e 5." */
export const missingText = (numbers: number[]) => {
  if (numbers.length === 0) return "";
  if (numbers.length === 1) return `Falta responder a questão ${numbers[0]}.`;
  const list = `${numbers.slice(0, -1).join(", ")} e ${numbers[numbers.length - 1]}`;
  return `Faltam responder as questões ${list}.`;
};

/**
 * Leva o foco à alternativa marcada (ou à primeira) da questão `index` dentro de `container`,
 * contando os `<fieldset>` das questões em ordem.
 */
export const focusQuestion = (container: HTMLElement | null, index: number) => {
  const fieldset = container?.querySelectorAll("fieldset")[index];
  const radio =
    fieldset?.querySelector<HTMLInputElement>("input[type=radio]:checked") ??
    fieldset?.querySelector<HTMLInputElement>("input[type=radio]");
  radio?.focus();
};
