import { describe, expect, it } from "vitest";
import { hasDuplicateChoices } from "@/lib/content-exceptions";

describe("hasDuplicateChoices", () => {
  it("aceita alternativas distintas", () => {
    expect(hasDuplicateChoices(["a", "b", "c", "d", "e"])).toBe(false);
  });

  it("acusa alternativas iguais, ignorando espaços e maiúsculas", () => {
    expect(hasDuplicateChoices(["a", "b", "c", "d", "a"])).toBe(true);
    expect(hasDuplicateChoices(["Ineficácia.", "b", " ineficácia. ", "d", "e"])).toBe(true);
    expect(hasDuplicateChoices(["um  dois", "um dois", "c", "d", "e"])).toBe(true);
  });
});
