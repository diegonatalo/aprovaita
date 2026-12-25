import { describe, expect, it } from "vitest";
import { listTopics } from "@/lib/content";
import { brokenLinks } from "@/lib/content-links";

const topicKeys = new Set(["legislacao/normas"]);

describe("brokenLinks", () => {
  it("aceita as telas do app, os tópicos que existem e os links de fora", () => {
    const ok = "[a](/app/conteudo/legislacao/normas) [b](/app/conteudo/legislacao/normas#prazos) [c](/app/simulado) [d](https://exemplo.com/conteudo/)";
    expect(brokenLinks(ok, topicKeys)).toEqual([]);
  });

  it("recusa o endereço antigo, a barra no fim e o tópico que não existe", () => {
    const broken = "[a](/conteudo/legislacao/normas/) [b](/app/conteudo/legislacao/normas/) [c](/app/conteudo/legislacao/sumiu)";
    expect(brokenLinks(broken, topicKeys)).toEqual([
      "/conteudo/legislacao/normas/",
      "/app/conteudo/legislacao/normas/",
      "/app/conteudo/legislacao/sumiu",
    ]);
  });

  it("nenhuma explicação tem link quebrado", () => {
    const topics = listTopics();
    const keys = new Set(topics.map((t) => `${t.area}/${t.slug}`));
    expect(topics.flatMap((t) => brokenLinks(t.content, keys))).toEqual([]);
  });
});
