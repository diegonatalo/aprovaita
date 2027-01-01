import fs from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadBank } from "@/lib/bank";
import { answerLetter, isValidChoiceOrder } from "@/lib/choice-order";
import { AREAS, areaTopics, findTopic, listTopics } from "@/lib/content";
import { hasDuplicateChoices, KNOWN_DUPLICATE_CHOICES } from "@/lib/content-exceptions";

describe("conteúdo do banco", () => {
  const topics = listTopics();

  it("encontra tópicos em todas as áreas", () => {
    for (const area of AREAS) {
      expect(areaTopics(area).length, area).toBeGreaterThan(0);
    }
  });

  it("não repete o slug de um tópico dentro da mesma área", () => {
    const keys = topics.map((t) => `${t.area}/${t.slug}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("findTopic acha um tópico existente e devolve undefined para um inexistente", () => {
    const first = topics[0];
    expect(findTopic(first.area, first.slug)).toEqual(first);
    expect(findTopic(first.area, "nao-existe")).toBeUndefined();
  });

  it("todas as questões têm id único, gabarito entre A e E e cinco alternativas", () => {
    const { questions } = loadBank();
    const ids = questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of questions) {
      expect(q.choices, q.id).toHaveLength(5);
      expect([0, 1, 2, 3, 4], q.id).toContain(q.answerKey);
    }
  });

  it("o comentário de cada questão começa pela letra do gabarito na tela", () => {
    for (const q of loadBank().questions) {
      expect(q.explanation.match(/^Correta: ([A-E])\b/)?.[1], q.id).toBe(answerLetter(q));
    }
  });

  it("só questão autoral muda a ordem das alternativas na tela, e com as cinco", () => {
    for (const q of loadBank().questions.filter((item) => item.choiceOrder)) {
      expect(q.origin, q.id).toBe("authored");
      expect(isValidChoiceOrder(q.choiceOrder!), q.id).toBe(true);
    }
  });

  it("nas questões autorais, o gabarito não repete a letra três vezes seguidas num tópico", () => {
    for (const topic of topics) {
      expect(topic.authored.map(answerLetter).join(""), topic.slug).not.toMatch(/(.)\1\1/);
    }
  });

  it("nenhuma questão repete alternativas, fora as exceções conhecidas", () => {
    const { questions } = loadBank();
    const repeated = questions.filter((q) => hasDuplicateChoices(q.choices)).map((q) => q.id);
    expect(repeated.filter((id) => !(id in KNOWN_DUPLICATE_CHOICES))).toEqual([]);
    // Exceção que já não repete alternativas (ou cujo id sumiu) deve sair da lista.
    expect(repeated.sort()).toEqual(Object.keys(KNOWN_DUPLICATE_CHOICES).sort());
  });

  it("questões de banca informam a fonte", () => {
    const { questions } = loadBank();
    for (const q of questions.filter((item) => item.origin === "exam")) {
      expect(q.source, q.id).toBeDefined();
    }
  });

  it("marca as questões dos assuntos que as explicações dizem estar fora do programa do edital", () => {
    const outside = loadBank().questions.filter((q) => q.outOfSyllabus);
    const subject = /mediana|\bmoda\b|média ponderada|juros simples/i;
    const expected = loadBank().questions.filter(
      (q) => q.topicSlug === "ortografia-acentuacao" || (q.area === "matematica" && subject.test(q.statement)),
    );
    expect(outside.map((q) => q.id)).toEqual(expected.map((q) => q.id));
    expect(outside).toHaveLength(9);
  });

  it("lê content/ uma vez só fora do next dev", () => {
    expect(listTopics()).toBe(topics);
    expect(areaTopics(topics[0].area)[0]).toBe(topics.find((t) => t.area === topics[0].area));
  });

  it("cada questão pertence ao tópico em que está", () => {
    for (const topic of topics) {
      for (const q of [...topic.authored, ...topic.exam]) {
        expect(q.topicSlug, q.id).toBe(topic.slug);
        expect(q.area, q.id).toBe(topic.area);
      }
    }
  });
});

describe("explicações", () => {
  it("nenhuma usa título de nível 1, que é o nome do tópico na página", () => {
    const withH1 = listTopics().filter((topic) => /^# /m.test(topic.content.replace(/^```[\s\S]*?^```/gm, "")));
    expect(withH1.map((topic) => topic.slug)).toEqual([]);
  });
});

describe("listTopics em next dev", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("relê content/ a cada chamada, para a edição aparecer sem reiniciar", () => {
    vi.stubEnv("NODE_ENV", "development");
    // Sem reler o conteúdo de verdade (lento): as pastas das áreas aparecem vazias e só se conta a leitura.
    const readdir = vi.spyOn(fs, "readdirSync").mockReturnValue([]);
    const first = listTopics();
    const reads = readdir.mock.calls.length;
    expect(reads).toBeGreaterThan(0);
    expect(listTopics()).not.toBe(first);
    expect(readdir).toHaveBeenCalledTimes(reads * 2);
  });
});
