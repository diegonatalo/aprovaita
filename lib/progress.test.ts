import { describe, expect, it } from "vitest";
import {
  BACKUP_TOO_BIG,
  EMPTY_PROGRESS,
  MAX_BACKUP_BYTES,
  SCHEMA_VERSION,
  backupJson,
  isCurrentProgressText,
  mergeExamEdits,
  type Progress,
  parseBackup,
  parseExamSession,
  parseProgress,
  progressSummary,
  topicKey,
  withMistakes,
  withQuiz,
  withTopicStatus,
} from "@/lib/progress";

describe("parseProgress", () => {
  it("descarta o que não é do formato atual", () => {
    expect(parseProgress(null)).toBe(EMPTY_PROGRESS);
    expect(parseProgress({ version: 1, topics: { a: "seen" } })).toBe(EMPTY_PROGRESS);
  });

  it("aceita o formato atual e completa campos que faltam", () => {
    expect(parseProgress({ version: SCHEMA_VERSION, mistakes: ["q1"] })).toEqual({ ...EMPTY_PROGRESS, mistakes: ["q1"] });
  });
});

// Como o app grava desde o formato 2. Se isto deixar de ser lido, alguém perde o progresso.
describe("compatibilidade com o progresso já salvo", () => {
  const saved = {
    version: 2,
    topics: { "portugues/crase": "seen", "matematica/porcentagem": "mastered", "legislacao/normas-camara-2025": "unseen" },
    quizzes: {
      "portugues/crase": { A: { correct: 0, total: 5, data: "2026-11-20T21:03:11.402Z" } },
      "matematica/porcentagem": {
        A: { correct: 5, total: 5, data: "2026-11-21T10:00:00.000Z" },
        B: { correct: 2, total: 4, data: "2026-11-21T10:20:00.000Z" },
      },
    },
    mistakes: ["por-crase-a01"],
    attempts: [
      {
        id: "A-1795430000000",
        mockExam: "A",
        startedAt: "2026-11-22T12:00:00.000Z",
        seconds: 10800,
        order: ["q1", "q2"],
        answers: { q1: 4, q2: null },
        correct: 20,
        total: 40,
        score: 50,
        partial: false,
        qualified: true,
        byArea: { portugues: { correct: 4, total: 8 }, especificos: { correct: 16, total: 24 } },
      },
      {
        id: "B-1795530000000",
        mockExam: "B",
        startedAt: "2026-11-23T12:00:00.000Z",
        // relógio do aparelho atrasado durante a prova
        seconds: -3600,
        order: ["q3"],
        answers: {},
        correct: 0,
        total: 36,
        score: 0,
        partial: true,
        qualified: null,
        byArea: {},
      },
    ],
  };

  it("lê tudo, sem mudar nada, e o backup dele volta igual", () => {
    expect(isCurrentProgressText(JSON.stringify(saved))).toBe(true);
    expect(parseProgress(saved)).toEqual(saved);
    expect(parseBackup(backupJson(parseProgress(saved)))).toEqual({ ok: true, progress: saved });
  });

  it("continua lendo o que um backup antigo trouxe, mesmo com data ou nota impossível", () => {
    const imported = { ...saved, attempts: [{ ...saved.attempts[0], startedAt: "ontem", score: 9999 }] };
    expect(parseProgress(imported)).toEqual(imported);
  });
});

describe("parseExamSession", () => {
  const valid = {
    mockExam: "A",
    startedAt: "2026-03-01T10:00:00.000Z",
    order: ["q1", "q2"],
    answers: { q1: 0, q2: null },
    flagged: ["q2"],
    remainingSeconds: 300,
    durationSeconds: 600,
    current: 1,
  };

  it("aceita uma sessão completa", () => {
    expect(parseExamSession(valid)).toEqual(valid);
  });

  it("recusa sessão com campo faltando ou de tipo errado", () => {
    expect(parseExamSession(null)).toBeNull();
    expect(parseExamSession({ mockExam: "A", order: ["q1"] })).toBeNull();
    expect(parseExamSession({ ...valid, answers: undefined })).toBeNull();
    expect(parseExamSession({ ...valid, mockExam: "C" })).toBeNull();
    expect(parseExamSession({ ...valid, order: [] })).toBeNull();
    expect(parseExamSession({ ...valid, answers: { q1: "a" } })).toBeNull();
    expect(parseExamSession({ ...valid, flagged: "q2" })).toBeNull();
    expect(parseExamSession({ ...valid, remainingSeconds: "300" })).toBeNull();
    expect(parseExamSession({ ...valid, durationSeconds: 0 })).toBeNull();
    expect(parseExamSession({ ...valid, current: 1.5 })).toBeNull();
  });

  it("não carrega campos estranhos", () => {
    expect(parseExamSession({ ...valid, extra: 1 })).not.toHaveProperty("extra");
  });
});

describe("isCurrentProgressText", () => {
  it("reconhece só o formato atual", () => {
    expect(isCurrentProgressText(JSON.stringify(EMPTY_PROGRESS))).toBe(true);
    expect(isCurrentProgressText(JSON.stringify({ version: 1 }))).toBe(false);
    expect(isCurrentProgressText("{quebrado")).toBe(false);
    expect(isCurrentProgressText(JSON.stringify({ version: SCHEMA_VERSION }))).toBe(true);
  });

  it("não reconhece progresso da versão atual com registro quebrado", () => {
    for (const broken of [{ attempts: [null] }, { attempts: [{ id: "t1" }] }, { quizzes: { "a/b": null } }, { mistakes: [1] }, { topics: [] }]) {
      const raw = { ...EMPTY_PROGRESS, ...broken };
      expect(isCurrentProgressText(JSON.stringify(raw)), JSON.stringify(broken)).toBe(false);
      expect(parseProgress(raw)).toBe(EMPTY_PROGRESS);
    }
  });
});

describe("progressSummary", () => {
  it("resume o que o progresso tem", () => {
    const p: Progress = {
      ...EMPTY_PROGRESS,
      topics: { "a/b": "seen", "a/c": "mastered", "a/d": "unseen" },
      quizzes: { "a/b": { A: { correct: 1, total: 2, data: "x" }, B: { correct: 1, total: 2, data: "x" } } },
      mistakes: ["q1"],
    };
    expect(progressSummary(p)).toBe("2 tópicos estudados, 2 questionários, 0 simulados, 1 questão no caderno de erros");
    expect(progressSummary(EMPTY_PROGRESS)).toBe(
      "0 tópicos estudados, 0 questionários, 0 simulados, 0 questões no caderno de erros",
    );
  });
});

describe("atualizações puras", () => {
  it("marcar tópico não altera o progresso original", () => {
    const next = withTopicStatus(EMPTY_PROGRESS, topicKey("portugues", "crase"), "seen");
    expect(next.topics).toEqual({ "portugues/crase": "seen" });
    expect(EMPTY_PROGRESS.topics).toEqual({});
  });

  it("erradas entram e acertadas saem do caderno, sem repetir", () => {
    const p = withMistakes({ ...EMPTY_PROGRESS, mistakes: ["a", "b"] }, ["b", "c"], ["a"]);
    expect(p.mistakes.sort()).toEqual(["b", "c"]);
  });

  it("registrar quiz guarda o resultado do tópico e atualiza o caderno", () => {
    const r = { correct: 1, total: 2, data: "2026-03-01" };
    const p = withQuiz(EMPTY_PROGRESS, "portugues/crase", "B", r, ["q2"], ["q1"]);
    expect(p.quizzes["portugues/crase"]).toEqual({ B: r });
    expect(p.mistakes).toEqual(["q2"]);
  });
});

describe("parseBackup", () => {
  const attempt = {
    id: "t1",
    mockExam: "A",
    startedAt: "2026-11-20T10:00:00.000Z",
    seconds: 600,
    order: ["q1", "q2"],
    answers: { q1: 0, q2: null },
    correct: 1,
    total: 2,
    score: 50,
    partial: true,
    qualified: null,
    byArea: { portugues: { correct: 1, total: 2 } },
  };
  const progress = {
    ...EMPTY_PROGRESS,
    topics: { "portugues/crase": "seen" },
    quizzes: { "portugues/crase": { A: { correct: 3, total: 5, data: "2026-11-20" } } },
    mistakes: ["q2"],
    attempts: [attempt],
  };

  it("lê o que o exportar gera", () => {
    const result = parseBackup(backupJson(progress as Progress));
    expect(result).toEqual({ ok: true, progress });
  });

  it("aceita backup de antes do campo app, se o formato inteiro bate", () => {
    expect(parseBackup(JSON.stringify(progress)).ok).toBe(true);
  });

  it("recusa JSON inválido", () => {
    expect(parseBackup("{")).toEqual({ ok: false, error: "JSON inválido." });
  });

  it("recusa texto acima do tamanho máximo sem ler o JSON", () => {
    const big = JSON.stringify({ ...progress, mistakes: Array.from({ length: MAX_BACKUP_BYTES / 4 }, () => "q1") });
    expect(parseBackup(big)).toEqual({ ok: false, error: BACKUP_TOO_BIG });
  });

  it("recusa arquivo de outro app, mesmo com a mesma versão", () => {
    // um backup do fiinance também tem "version": 2
    const fiinance = { version: 2, assets: [], transactions: [], payouts: [], quotes: {}, paperTarget: null };
    expect(parseBackup(JSON.stringify(fiinance)).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ ...progress, app: "fiinance" })).ok).toBe(false);
    expect(parseBackup('{"a":1}').ok).toBe(false);
  });

  it("recusa outra versão em vez de importar um progresso vazio", () => {
    for (const version of [1, 999, "2"]) {
      const result = parseBackup(JSON.stringify({ ...progress, version }));
      expect(result).toEqual({ ok: false, error: expect.stringMatching(/outra versão/) });
    }
  });

  it("recusa o arquivo inteiro se um registro estiver quebrado", () => {
    expect(parseBackup(JSON.stringify({ ...progress, attempts: [null] })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ ...progress, attempts: [{ ...attempt, score: "50" }] })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ ...progress, topics: { x: "talvez" } })).ok).toBe(false);
    expect(parseBackup(JSON.stringify({ ...progress, mistakes: [1] })).ok).toBe(false);
    const withoutAttempts: Partial<typeof progress> = { ...progress };
    delete withoutAttempts.attempts;
    expect(parseBackup(JSON.stringify(withoutAttempts)).ok).toBe(false);
  });

  it("recusa data que não existe, nota fora de 0 a 100 e mais acertos que questões", () => {
    const quiz = { correct: 3, total: 5, data: "2026-11-20" };
    for (const broken of [
      { attempts: [{ ...attempt, startedAt: "ontem" }] },
      { attempts: [{ ...attempt, startedAt: "2026-13-45" }] },
      { attempts: [{ ...attempt, score: 9999 }] },
      { attempts: [{ ...attempt, score: -1 }] },
      { attempts: [{ ...attempt, correct: 3 }] },
      { attempts: [{ ...attempt, byArea: { portugues: { correct: 3, total: 2 } } }] },
      { quizzes: { "a/b": { A: { ...quiz, data: "ontem" } } } },
      { quizzes: { "a/b": { B: { ...quiz, correct: 6 } } } },
    ]) {
      expect(parseBackup(JSON.stringify({ ...progress, ...broken })), JSON.stringify(broken)).toEqual({
        ok: false,
        error: "Arquivo não parece ser um backup de progresso do Aprovaita.",
      });
    }
  });
});

describe("mergeExamEdits", () => {
  const base = { answers: { q1: 0, q2: 1 }, flagged: ["q1", "q2"] };

  it("junta as mudanças das duas abas, inclusive resposta limpa e marca retirada", () => {
    const mine = { answers: { q1: 3, q2: 1, q3: 2 }, flagged: ["q2", "q3"] };
    const stored = { answers: { q1: 0, q2: null, q4: 4 }, flagged: ["q1", "q4"] };
    expect(mergeExamEdits(base, mine, stored)).toEqual({
      answers: { q1: 3, q2: null, q3: 2, q4: 4 },
      flagged: ["q4", "q3"],
    });
  });

  it("na mesma questão, vale a mudança desta aba", () => {
    const mine = { ...base, answers: { q1: 3, q2: null } };
    const stored = { ...base, answers: { q1: 4, q2: 2 } };
    expect(mergeExamEdits(base, mine, stored).answers).toEqual({ q1: 3, q2: null });
  });

  it("sem nada novo, devolve os mesmos objetos", () => {
    const mine = { answers: { q1: 0, q2: 1, q3: null }, flagged: ["q2", "q1"] };
    const merged = mergeExamEdits(base, mine, base);
    expect(merged.answers).toBe(mine.answers);
    expect(merged.flagged).toBe(mine.flagged);
  });
});
