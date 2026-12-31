import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEME_COLORS } from "@/lib/theme-color";

const css = readFileSync("app/globals.css", "utf8");
const block = (selector: string) => css.match(new RegExp(`^${selector} \\{([^}]*)\\}`, "m"))![1];
const THEMES = { claro: block(":root"), escuro: block("\\.dark") };
const token = (theme: string, name: string) => theme.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))![1];

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

it("a barra do navegador tem a cor do fundo de cada tema", () => {
  expect(THEME_COLORS).toEqual({ light: token(THEMES.claro, "background"), dark: token(THEMES.escuro, "background") });
});

describe("contraste da borda dos controles (WCAG 1.4.11, 3:1)", () => {
  it.each(Object.entries(THEMES))("tema %s, em todos os fundos", (_, theme) => {
    for (const background of ["background", "card", "card-2", "accent-soft"]) {
      expect(contrast(token(theme, "control"), token(theme, background)), background).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(["btn-ghost", "chip", "field"])(".%s usa o token de controle", (name) => {
    expect(css).toMatch(new RegExp(`\\.${name} \\{[^}]*border: 1px solid var\\(--control\\);`));
  });

  it("nenhum botão ou alternativa usa a borda decorativa", () => {
    const files = readdirSync("components", { recursive: true, encoding: "utf8" });
    const wrong = files
      .filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"))
      .filter((file) => /<(button|label|input|select|textarea)\b[^<]*\bborder-border\b/.test(readFileSync(`components/${file}`, "utf8")));
    expect(wrong).toEqual([]);
  });
});
