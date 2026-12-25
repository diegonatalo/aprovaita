import { describe, expect, it } from "vitest";
import { markdownToHtml } from "@/lib/markdown";

describe("markdownToHtml", () => {
  it("converte Markdown com GFM em HTML", () => {
    expect(markdownToHtml("Olá **mundo**")).toBe("<p>Olá <strong>mundo</strong></p>");
    expect(markdownToHtml("~~riscado~~")).toBe("<p><del>riscado</del></p>");
  });

  it("põe a tabela numa caixa com rolagem horizontal", () => {
    const html = markdownToHtml("| a | b |\n|---|---|\n| 1 | 2 |");
    expect(html).toMatch(/^<div class="table-wrap"[^>]*><table>/);
    expect(html).toMatch(/<\/table><\/div>$/);
  });

  it("a caixa da tabela recebe o foco do teclado e tem nome", () => {
    const html = markdownToHtml("| **Órgão** | Prazo |\n|---|---|\n| Câmara | 5 dias |");
    expect(html).toContain('<div class="table-wrap" role="region" aria-label="Tabela: Órgão, Prazo" tabindex="0">');
    expect(markdownToHtml("| | |\n|---|---|\n| 1 | 2 |")).toContain('aria-label="Tabela"');
  });

  it("lista de tarefas vira caixa de seleção desabilitada", () => {
    expect(markdownToHtml("- [x] feito")).toContain('<input type="checkbox" checked disabled class="mr-2">');
  });

  it("o texto do item da lista de tarefas é o rótulo da caixa", () => {
    expect(markdownToHtml("- [ ] estudar")).toContain(
      '<li class="task-list-item"><label><input type="checkbox" disabled class="mr-2"> estudar</label></li>',
    );
  });

  it("não deixa passar HTML bruto nem links javascript:", () => {
    const html = markdownToHtml('<script>alert(1)</script>\n\n<img src=x onerror="alert(1)">\n\n[x](javascript:alert(1))');
    expect(html).not.toMatch(/<script|<img|onerror|javascript:/i);
    expect(markdownToHtml("[ok](https://exemplo.com)")).toContain('href="https://exemplo.com"');
  });

  it("aceita caminho do próprio site, mas não endereço relativo ao protocolo (//outro-site)", () => {
    expect(markdownToHtml("[aqui](/app/simulados)")).toContain('href="/app/simulados"');
    expect(markdownToHtml("[x](//outro-site.com/a)")).toContain('href=""');
    expect(markdownToHtml("[x](//outro-site.com/a)")).not.toContain("outro-site");
  });

  it("no modo inline, tira os parágrafos", () => {
    expect(markdownToHtml("só *isso*", { inline: true })).toBe("só <em>isso</em>");
  });

  it("no modo inline, o começo do texto não vira lista nem título", () => {
    expect(markdownToHtml("7.", { inline: true })).toBe("7.");
    expect(markdownToHtml("10) dez", { inline: true })).toBe("10) dez");
    expect(markdownToHtml("- menos um", { inline: true })).toBe("- menos um");
    expect(markdownToHtml("# um", { inline: true })).toBe("# um");
    expect(markdownToHtml("> maior", { inline: true })).toBe("> maior");
    expect(markdownToHtml("*ênfase* no começo", { inline: true })).toBe("<em>ênfase</em> no começo");
    expect(markdownToHtml("7.")).toContain('<ol start="7">');
  });
});
