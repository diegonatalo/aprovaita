import { describe, expect, it } from "vitest";
import { answerLetter, isValidChoiceOrder, shownChoices } from "@/lib/choice-order";

describe("ordem das alternativas na tela", () => {
  it("sem choiceOrder, é a do arquivo", () => {
    expect(shownChoices({}).map(({ letter, index }) => `${letter}${index}`)).toEqual(["A0", "B1", "C2", "D3", "E4"]);
    expect(answerLetter({ answerKey: 2 })).toBe("C");
  });

  it("com choiceOrder, a letra segue a tela e o índice continua o de `choices`", () => {
    const choiceOrder = [3, 1, 2, 0, 4];
    expect(shownChoices({ choiceOrder }).map(({ letter, index }) => `${letter}${index}`)).toEqual(["A3", "B1", "C2", "D0", "E4"]);
    expect(answerLetter({ choiceOrder, answerKey: 0 })).toBe("D");
  });

  it("recusa ordem que repete, pula ou inventa alternativa", () => {
    expect(isValidChoiceOrder([3, 1, 2, 0, 4])).toBe(true);
    expect(isValidChoiceOrder([0, 1, 2, 3, 3])).toBe(false);
    expect(isValidChoiceOrder([0, 1, 2, 3])).toBe(false);
    expect(isValidChoiceOrder([1, 2, 3, 4, 5])).toBe(false);
  });
});
