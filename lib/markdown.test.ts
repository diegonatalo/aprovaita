import { describe, expect, it } from "vitest";
import { markdownToHtml } from "@/lib/markdown";

describe("markdownToHtml", () => {
  it("converte Markdown com GFM em HTML", () => {
    expect(markdownToHtml("Olá **mundo**")).toBe("<p>Olá <strong>mundo</strong></p>");
    expect(markdownToHtml("~~riscado~~")).toBe("<p><del>riscado</del></p>");
  });

  it("põe a tabela numa caixa com rolagem horizontal", () => {
    const html = markdownToHtml("| a | b |\n|---|---|\n| 1 | 2 |");
    expect(html).toMatch(/^<div class="table-wrap"><table>/);
    expect(html).toMatch(/<\/table><\/div>$/);
  });

  it("lista de tarefas vira caixa de seleção desabilitada", () => {
    expect(markdownToHtml("- [x] feito")).toContain('<input type="checkbox" checked disabled class="mr-2">');
  });

  it("não deixa passar HTML bruto nem links javascript:", () => {
    const html = markdownToHtml('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n[x](javascript:alert(1))');
    expect(html).not.toMatch(/<script|<img|onerror|javascript:/i);
    expect(markdownToHtml("[ok](https://exemplo.com)")).toContain('href="https://exemplo.com"');
  });

  it("no modo inline, tira os parágrafos", () => {
    expect(markdownToHtml("só *isso*", { inline: true })).toBe("só <em>isso</em>");
  });
});
