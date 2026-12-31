import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { themeScript } from "@/lib/theme";
import { THEME_COLOR_META_SCRIPT, THEME_COLORS } from "@/lib/theme-color";

const KEY = "aprovaita:theme:v1";
const run = (script: string) => new Function(script)();

beforeEach(() => {
  localStorage.clear();
  document.head.innerHTML = "";
});
afterEach(() => document.documentElement.classList.remove("dark"));

describe("THEME_COLOR_META_SCRIPT", () => {
  it("cria a meta que o themeScript ajusta ao tema escolhido", () => {
    localStorage.setItem(KEY, "dark");
    run(THEME_COLOR_META_SCRIPT + themeScript(KEY, THEME_COLORS));
    const metas = [...document.querySelectorAll('meta[name="theme-color"]')];
    expect(metas.map((meta) => meta.getAttribute("content"))).toEqual([THEME_COLORS.dark]);
  });
});
