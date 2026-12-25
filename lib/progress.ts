import type { TopicStatus } from "@/types";

export const SCHEMA_VERSION = 2;

export type QuizResult = {
  correct: number;
  total: number;
  data: string; // ISO
};

export type Attempt = {
  id: string;
  mockExam: "A" | "B";
  startedAt: string;
  seconds: number; // tempo gasto
  order: string[]; // ids das questões, na ordem da prova
  answers: Record<string, number | null>; // questaoId -> alternativa
  correct: number;
  total: number;
  score: number;
  partial: boolean; // simulado reduzido (banco incompleto)
  qualified: boolean | null;
  byArea: Record<string, { correct: number; total: number }>;
};

/** Prova em andamento (sobrevive a recarregar a página). */
export type ExamSession = {
  mockExam: "A" | "B";
  startedAt: string;
  order: string[];
  answers: Record<string, number | null>;
  flagged: string[]; // "revisar depois"
  remainingSeconds: number;
  durationSeconds: number;
  current: number;
};

export type Progress = {
  version: number;
  topics: Record<string, TopicStatus>; // "area/slug"
  quizzes: Record<string, { A?: QuizResult; B?: QuizResult }>;
  mistakes: string[]; // ids de questões erradas (caderno de erros)
  attempts: Attempt[];
};

export const EMPTY_PROGRESS: Progress = {
  version: SCHEMA_VERSION,
  topics: {},
  quizzes: {},
  mistakes: [],
  attempts: [],
};

// Tipos e regras do progresso salvo. Funções puras: ler e gravar o localStorage fica em
// hooks/use-progress.ts e hooks/use-exam-session.ts.

// Lê só o formato atual. Dado de outra versão ou danificado não entra: fica guardado à parte, com aviso.
type Loose = Record<string, unknown>;

const isObject = (v: unknown): v is Loose => !!v && typeof v === "object" && !Array.isArray(v);

/** O texto salvo é um progresso que esta versão lê? Fora disso, ele não é usado, mas não sem aviso. */
export const isCurrentProgressText = (text: string): boolean => {
  try {
    return readProgress(JSON.parse(text)) !== null;
  } catch {
    return false;
  }
};

export const parseProgress = (raw: unknown): Progress => readProgress(raw) ?? EMPTY_PROGRESS;

/**
 * Lê o progresso no formato atual; null se for de outra versão ou se um registro estiver quebrado
 * (as telas quebrariam com ele). Campo que falta vale vazio. Não confere datas nem faixas: isso é
 * só para o backup que chega de fora (`isPlausible`), para nunca recusar o que o app já salvou.
 */
function readProgress(raw: unknown): Progress | null {
  if (!isObject(raw) || raw.version !== SCHEMA_VERSION) return null;
  const { topics = {}, quizzes = {}, mistakes = [], attempts = [] } = raw;
  const valid =
    isObject(topics) &&
    Object.values(topics).every((status) => TOPIC_STATUSES.includes(status)) &&
    isObject(quizzes) &&
    Object.values(quizzes).every(isQuizEntry) &&
    isStringList(mistakes) &&
    Array.isArray(attempts) &&
    attempts.every(isAttempt);
  if (!valid) return null;
  return {
    version: SCHEMA_VERSION,
    topics: topics as Progress["topics"],
    quizzes: quizzes as Progress["quizzes"],
    mistakes,
    attempts,
  };
}

/** Lê a prova em andamento; qualquer campo fora do formato invalida a sessão inteira. */
export function parseExamSession(raw: unknown): ExamSession | null {
  if (!isObject(raw)) return null;
  const { mockExam, startedAt, order, answers, flagged, remainingSeconds, durationSeconds, current } = raw;
  const valid =
    (mockExam === "A" || mockExam === "B") &&
    typeof startedAt === "string" &&
    isStringList(order) &&
    order.length > 0 &&
    isObject(answers) &&
    Object.values(answers).every((answer) => answer === null || isNumber(answer)) &&
    isStringList(flagged) &&
    isNumber(remainingSeconds) &&
    remainingSeconds >= 0 &&
    isNumber(durationSeconds) &&
    durationSeconds > 0 &&
    Number.isInteger(current) &&
    (current as number) >= 0;
  if (!valid) return null;
  return {
    mockExam,
    startedAt,
    order,
    answers: answers as ExamSession["answers"],
    flagged,
    remainingSeconds,
    durationSeconds,
    current: current as number,
  };
}

/** O que a pessoa muda durante a prova e que duas abas podem mudar ao mesmo tempo. */
type ExamEdits = Pick<ExamSession, "answers" | "flagged">;

/**
 * Junta o que esta aba mudou desde `base` (o último andamento em comum) com o que está salvo.
 * Onde esta aba não mexeu, vale o salvo; se as duas mudaram a mesma questão, vale esta, que é
 * a mudança mais nova. Sem diferença, devolve os mesmos objetos de `mine`.
 */
export function mergeExamEdits(base: ExamEdits, mine: ExamEdits, stored: ExamEdits): ExamEdits {
  const answers = { ...stored.answers };
  for (const [id, answer] of Object.entries(mine.answers)) {
    if (answer !== (base.answers[id] ?? null)) answers[id] = answer;
  }
  const flagged = [
    ...stored.flagged.filter((id) => mine.flagged.includes(id) || !base.flagged.includes(id)),
    ...mine.flagged.filter((id) => !stored.flagged.includes(id) && !base.flagged.includes(id)),
  ];
  const sameAnswers = Object.keys({ ...answers, ...mine.answers }).every(
    (id) => (answers[id] ?? null) === (mine.answers[id] ?? null),
  );
  const sameFlagged = flagged.length === mine.flagged.length && flagged.every((id) => mine.flagged.includes(id));
  return { answers: sameAnswers ? mine.answers : answers, flagged: sameFlagged ? mine.flagged : flagged };
}

export const topicKey = (area: string, slug: string) => `${area}/${slug}`;

const updateMistakes = (mistakes: string[], wrongIds: string[], correctIds: string[]) => {
  const set = new Set(mistakes);
  wrongIds.forEach((i) => set.add(i));
  correctIds.forEach((i) => set.delete(i));
  return [...set];
};

export const withTopicStatus = (p: Progress, key: string, status: TopicStatus): Progress => ({
  ...p,
  topics: { ...p.topics, [key]: status },
});

/** Erradas entram no caderno de erros; acertadas saem dele. */
export const withMistakes = (p: Progress, wrongIds: string[], correctIds: string[]): Progress => ({
  ...p,
  mistakes: updateMistakes(p.mistakes, wrongIds, correctIds),
});

export const withQuiz = (
  p: Progress,
  key: string,
  quiz: "A" | "B",
  r: QuizResult,
  wrongIds: string[],
  correctIds: string[],
): Progress => ({
  ...p,
  quizzes: { ...p.quizzes, [key]: { ...p.quizzes[key], [quiz]: r } },
  mistakes: updateMistakes(p.mistakes, wrongIds, correctIds),
});

/** Finalizar de novo a mesma prova (a gravação anterior falhou) substitui a tentativa, não duplica. */
export const withAttempt = (p: Progress, t: Attempt): Progress => ({
  ...p,
  attempts: [...p.attempts.filter((a) => a.mockExam !== t.mockExam || a.startedAt !== t.startedAt), t],
});

/** Identifica o arquivo de backup: um JSON de outro app nunca é lido como progresso. */
export const BACKUP_APP = "aprovaita";

const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isStringList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
const TOPIC_STATUSES: readonly unknown[] = ["unseen", "seen", "mastered"] satisfies TopicStatus[];

const isQuizResult = (v: unknown): v is QuizResult =>
  isObject(v) && isNumber(v.correct) && isNumber(v.total) && typeof v.data === "string";

const isQuizEntry = (v: unknown) =>
  isObject(v) && (v.A === undefined || isQuizResult(v.A)) && (v.B === undefined || isQuizResult(v.B));

const isScore = (v: unknown) => isObject(v) && isNumber(v.correct) && isNumber(v.total);

const isAttempt = (v: unknown): v is Attempt =>
  isObject(v) &&
  typeof v.id === "string" &&
  (v.mockExam === "A" || v.mockExam === "B") &&
  typeof v.startedAt === "string" &&
  isNumber(v.seconds) &&
  isStringList(v.order) &&
  isObject(v.answers) &&
  Object.values(v.answers).every((answer) => answer === null || isNumber(answer)) &&
  isNumber(v.correct) &&
  isNumber(v.total) &&
  isNumber(v.score) &&
  typeof v.partial === "boolean" &&
  (v.qualified === null || typeof v.qualified === "boolean") &&
  isObject(v.byArea) &&
  Object.values(v.byArea).every(isScore);

// `Date.parse` sozinho aceita texto solto ("ontem 1"): a data tem de começar como AAAA-MM-DD.
const isIsoDate = (v: string) => /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(Date.parse(v));
const isPossibleScore = ({ correct, total }: { correct: number; total: number }) => correct >= 0 && correct <= total;

/** Datas de verdade, acertos até o total e nota de 0 a 100. */
const isPlausible = (p: Progress) =>
  Object.values(p.quizzes).every(({ A, B }) =>
    [A, B].every((r) => r === undefined || (isPossibleScore(r) && isIsoDate(r.data))),
  ) &&
  p.attempts.every(
    (a) =>
      isIsoDate(a.startedAt) &&
      isPossibleScore(a) &&
      a.score >= 0 &&
      a.score <= 100 &&
      Object.values(a.byArea).every(isPossibleScore),
  );

/** O arquivo que o "Exportar JSON" baixa. */
export const backupJson = (p: Progress) => JSON.stringify({ app: BACKUP_APP, ...p }, null, 2);

const NOT_BACKUP = "Arquivo não parece ser um backup de progresso do Aprovaita.";

/**
 * Tamanho máximo do backup: um backup de verdade tem poucas dezenas de KB e o `localStorage`
 * guarda uns 5 MB. Acima disso, ler o arquivo só serve para travar a aba.
 */
export const MAX_BACKUP_BYTES = 2_000_000;
export const BACKUP_TOO_BIG = "Arquivo grande demais para ser um backup do Aprovaita (máximo de 2 MB).";

/**
 * Lê um backup exportado; devolve o progresso ou o motivo da recusa. Confere o app, a versão e
 * cada registro: um arquivo de outro app, de outra versão ou com dado quebrado ou impossível é recusado
 * inteiro, e o progresso salvo fica como está. Backups de antes do campo `app` são aceitos
 * quando o formato inteiro bate.
 */
export function parseBackup(text: string): { ok: true; progress: Progress } | { ok: false; error: string } {
  if (text.length > MAX_BACKUP_BYTES) return { ok: false, error: BACKUP_TOO_BIG };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "JSON inválido." };
  }
  if (!isObject(raw) || (raw.app !== undefined && raw.app !== BACKUP_APP)) return { ok: false, error: NOT_BACKUP };
  if (raw.version !== SCHEMA_VERSION) {
    return { ok: false, error: "Este backup é de outra versão do app e não pode ser importado." };
  }
  const progress = readProgress(raw);
  const complete = ["topics", "quizzes", "mistakes", "attempts"].every((field) => raw[field] !== undefined);
  if (!progress || !complete || !isPlausible(progress)) return { ok: false, error: NOT_BACKUP };
  return { ok: true, progress };
}

/** Resumo do progresso para a confirmação de importar ("3 tópicos estudados, 1 simulado..."). */
export const progressSummary = (p: Progress): string => {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const topics = Object.values(p.topics).filter((status) => status !== "unseen").length;
  const quizzes = Object.values(p.quizzes).reduce((sum, q) => sum + (q.A ? 1 : 0) + (q.B ? 1 : 0), 0);
  return [
    plural(topics, "tópico estudado", "tópicos estudados"),
    plural(quizzes, "questionário", "questionários"),
    plural(p.attempts.length, "simulado", "simulados"),
    plural(p.mistakes.length, "questão no caderno de erros", "questões no caderno de erros"),
  ].join(", ");
};
