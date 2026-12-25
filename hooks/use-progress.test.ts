import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearProgress,
  discardUnreadableProgress,
  exportProgress,
  importProgress,
  recordMistakes,
  recordQuiz,
  saveAttempt,
  setTopicStatus,
  useSaveFailed,
  useUnreadableProgress,
} from "@/hooks/use-progress";
import { topicKey, SCHEMA_VERSION, type Attempt, type Progress } from "@/lib/progress";

const KEY = "aprovaita:progress:v1";
const read = () => JSON.parse(exportProgress()) as Progress;

const attempt = (id: string): Attempt => ({
  id,
  mockExam: "A",
  startedAt: "2026-01-01T10:00:00.000Z",
  seconds: 600,
  order: ["1"],
  answers: { "1": 0 },
  correct: 1,
  total: 1,
  score: 100,
  partial: true,
  qualified: null,
  byArea: { portugues: { correct: 1, total: 1 } },
});

beforeEach(() => {
  localStorage.clear();
  clearProgress();
  localStorage.clear();
});

describe("progresso", () => {
  it("começa vazio", () => {
    expect(read()).toEqual({
      app: "aprovaita",
      version: SCHEMA_VERSION,
      topics: {},
      quizzes: {},
      mistakes: [],
      attempts: [],
    });
  });

  it("monta a chave do tópico", () => {
    expect(topicKey("portugues", "crase")).toBe("portugues/crase");
  });

  it("grava o status de um tópico e persiste no localStorage", () => {
    setTopicStatus("portugues/crase", "mastered");
    expect(read().topics).toEqual({ "portugues/crase": "mastered" });
    expect(JSON.parse(localStorage.getItem(KEY)!).topics).toEqual({
      "portugues/crase": "mastered",
    });
  });

  it("registra o resultado do quiz e atualiza o caderno de erros", () => {
    recordMistakes(["q1", "q2"], []);
    recordQuiz("portugues/crase", "A", { correct: 1, total: 2, data: "x" }, ["q3"], ["q1"]);

    const progress = read();
    expect(progress.quizzes["portugues/crase"].A).toEqual({ correct: 1, total: 2, data: "x" });
    expect(progress.mistakes.sort()).toEqual(["q2", "q3"]);
  });

  it("não repete questões no caderno de erros", () => {
    recordMistakes(["q1"], []);
    recordMistakes(["q1"], []);
    expect(read().mistakes).toEqual(["q1"]);
  });

  it("guarda as tentativas de simulado em ordem", () => {
    saveAttempt(attempt("a"));
    saveAttempt({ ...attempt("b"), startedAt: "2026-01-02T10:00:00.000Z" });
    expect(read().attempts.map((a) => a.id)).toEqual(["a", "b"]);
  });

  it("clearProgress apaga tudo", () => {
    setTopicStatus("portugues/crase", "seen");
    clearProgress();
    expect(read().topics).toEqual({});
  });
});

describe("importProgress", () => {
  it("restaura um backup exportado", () => {
    setTopicStatus("matematica/porcentagem", "seen");
    const backup = exportProgress();
    clearProgress();

    expect(importProgress(backup)).toEqual({ ok: true });
    expect(read().topics).toEqual({ "matematica/porcentagem": "seen" });
  });

  it("recusa JSON inválido", () => {
    expect(importProgress("{não é json")).toEqual({ ok: false, error: "JSON inválido." });
  });

  it("recusa arquivo sem versão", () => {
    const result = importProgress(JSON.stringify({ topics: {} }));
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/backup/);
  });

  it("recusa backup de outra versão e mantém o progresso", () => {
    setTopicStatus("a/b", "seen");
    const result = importProgress(JSON.stringify({ version: 1, topics: { "x/y": "seen" } }));
    expect(result.ok).toBe(false);
    expect(read().topics).toEqual({ "a/b": "seen" });
  });

  it("recusa campos com tipo errado e mantém o progresso", () => {
    setTopicStatus("a/b", "seen");
    const result = importProgress(JSON.stringify({ version: SCHEMA_VERSION, topics: [], quizzes: {}, mistakes: "x", attempts: [] }));
    expect(result.ok).toBe(false);
    expect(read().topics).toEqual({ "a/b": "seen" });
  });
});

describe("quando o navegador não deixa gravar", () => {
  afterEach(() => vi.restoreAllMocks());

  it("as ações devolvem false, e a gravação seguinte leva o que ficou pendente", () => {
    expect(setTopicStatus("a/b", "seen")).toBe(true);
    const { result, rerender } = renderHook(() => useSaveFailed());
    expect(result.current).toBe(false);

    const full = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("cheio", "QuotaExceededError");
    });
    expect(setTopicStatus("a/c", "mastered")).toBe(false);
    expect(recordQuiz("a/b", "A", { correct: 0, total: 1, data: "2026-12-01T10:00:00.000Z" }, ["q1"], [])).toBe(false);
    expect(recordMistakes(["q2"], [])).toBe(false);
    expect(saveAttempt(attempt("a"))).toBe(false);
    rerender();
    expect(result.current).toBe(true);
    full.mockRestore();

    // Outra aba gravou no meio: a mudança pendente entra por cima, sem apagar a dela.
    localStorage.setItem(KEY, JSON.stringify({ version: SCHEMA_VERSION, topics: { "a/z": "seen" }, quizzes: {}, mistakes: [], attempts: [] }));
    expect(setTopicStatus("a/d", "seen")).toBe(true);
    rerender();
    expect(result.current).toBe(false);
    const saved = JSON.parse(localStorage.getItem(KEY)!) as Progress;
    expect(saved.topics).toEqual({ "a/z": "seen", "a/c": "mastered", "a/d": "seen" });
    expect(saved.mistakes).toEqual(["q1", "q2"]);
    expect(saved.attempts).toHaveLength(1);
  });
});

describe("progresso que esta versão não lê", () => {
  const UNREADABLE = "aprovaita:progress-unreadable:v1";
  const old = JSON.stringify({ version: 1, topics: { "x/y": "seen" } });

  it("avisa e guarda uma cópia antes da primeira gravação", () => {
    localStorage.setItem(KEY, old);
    const { result, rerender } = renderHook(() => useUnreadableProgress());
    expect(result.current).toBe(old);

    setTopicStatus("a/b", "seen");
    rerender();
    expect(localStorage.getItem(UNREADABLE)).toBe(old);
    expect(read().topics).toEqual({ "a/b": "seen" });
    expect(result.current).toBe(old);

    // Uma segunda gravação não troca a cópia guardada.
    setTopicStatus("a/c", "seen");
    expect(localStorage.getItem(UNREADABLE)).toBe(old);
  });

  it("também guarda um JSON danificado", () => {
    localStorage.setItem(KEY, "{quebrado");
    setTopicStatus("a/b", "seen");
    expect(localStorage.getItem(UNREADABLE)).toBe("{quebrado");
  });

  it("também guarda, na versão atual, um progresso com registro quebrado", () => {
    const damaged = JSON.stringify({ version: SCHEMA_VERSION, topics: { "x/y": "seen" }, quizzes: {}, mistakes: [], attempts: [null] });
    localStorage.setItem(KEY, damaged);
    const { result } = renderHook(() => useUnreadableProgress());
    expect(result.current).toBe(damaged);
    expect(read().attempts).toEqual([]);

    setTopicStatus("a/b", "seen");
    expect(localStorage.getItem(UNREADABLE)).toBe(damaged);
  });

  it("descartar apaga a cópia e o original ilegível, mas não o progresso atual", () => {
    localStorage.setItem(KEY, old);
    const { result, rerender } = renderHook(() => useUnreadableProgress());
    discardUnreadableProgress();
    rerender();
    expect(result.current).toBeNull();
    expect(localStorage.getItem(KEY)).toBeNull();

    localStorage.setItem(KEY, old);
    setTopicStatus("a/b", "seen");
    discardUnreadableProgress();
    expect(localStorage.getItem(UNREADABLE)).toBeNull();
    expect(read().topics).toEqual({ "a/b": "seen" });
  });

  it("sem dado antigo, não há aviso", () => {
    setTopicStatus("a/b", "seen");
    const { result } = renderHook(() => useUnreadableProgress());
    expect(result.current).toBeNull();
    expect(localStorage.getItem(UNREADABLE)).toBeNull();
  });
});
