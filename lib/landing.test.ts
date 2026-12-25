import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadBankIndex } from "@/lib/bank";
import { EXAM } from "@/lib/exam";
import { FAQ, FEATURES, HERO, PHOTO, SCREENSHOT, STEPS } from "@/lib/landing";
import { buildMockExam, gaps } from "@/lib/mock-exam";

describe("landing", () => {
  it("os prints existem em public/ e estão em WebP", () => {
    for (const src of [SCREENSHOT.light, SCREENSHOT.dark, PHOTO.src]) {
      expect(src).toMatch(/^\/landing\/.+\.webp$/);
      expect(existsSync(path.join(process.cwd(), "public", src)), src).toBe(true);
    }
  });

  it("promete em cada simulado as questões que o banco tem", () => {
    const { index } = loadBankIndex();
    const feature = FEATURES.find((f) => f.icon === "exam")!.text;
    // O autoral é o completo; se o banco dele tiver lacuna, a landing não pode falar em 40.
    expect(gaps(index, "authored")).toEqual([]);
    expect(feature).toContain(`O simulado de questões autorais tem ${EXAM.totalQuestions} questões, como a prova.`);
    const real = buildMockExam(index, "exam", { partial: true }).length;
    expect(feature).toContain(
      real < EXAM.totalQuestions
        ? `O de questões reais da VUNESP tem ${real} por enquanto.`
        : `O de questões reais da VUNESP também tem ${real}.`,
    );
  });

  it("não promete 40 questões para os dois simulados nem atribui a divisão ao edital", () => {
    const texts = [HERO.subtitle, ...STEPS.map((s) => s.text), ...FEATURES.map((f) => f.text)];
    for (const text of texts) {
      expect(text).not.toMatch(/simulados de \d+ questões|questões por simulado|divisão por área do edital/i);
    }
  });

  it("tem 3 passos, de 3 a 6 recursos e de 3 a 5 perguntas, sem títulos repetidos", () => {
    expect(STEPS).toHaveLength(3);
    expect(FEATURES.length).toBeGreaterThanOrEqual(3);
    expect(FEATURES.length).toBeLessThanOrEqual(6);
    expect(FAQ.length).toBeGreaterThanOrEqual(3);
    expect(FAQ.length).toBeLessThanOrEqual(5);
    for (const titles of [STEPS.map((s) => s.title), FEATURES.map((f) => f.title), FAQ.map((f) => f.question)]) {
      expect(new Set(titles).size).toBe(titles.length);
    }
  });
});
