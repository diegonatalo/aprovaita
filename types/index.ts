export type Area = "portugues" | "matematica" | "legislacao" | "especificos";
export type Subarea =
  | "administracao-geral"
  | "arquivologia"
  | "administracao-publica";
export type Origin = "authored" | "exam";
export type TopicStatus = "unseen" | "seen" | "mastered";
export type SourceStatus = "ok" | "PENDING_SOURCE";

export type ExamSource = {
  agency: string;
  year: number;
  position: string;
  number: number;
  /** Documento oficial de onde veio o gabarito (edital de divulgação etc.) e sua condição. */
  answerKeySource: string;
};

export type Question = {
  id: string;
  area: Area;
  subarea?: Subarea;
  topicSlug: string;
  origin: Origin;
  source?: ExamSource; // obrigatório se origem === "exam"
  outOfSyllabus?: true; // assunto fora do programa do edital: não entra em simulado, e a tela avisa
  statement: string; // aceita Markdown
  choices: [string, string, string, string, string]; // A–E
  answerKey: 0 | 1 | 2 | 3 | 4; // índice em `choices`
  /**
   * Ordem das alternativas na tela (índices de `choices`), quando não é a do arquivo; só em questão
   * autoral. O progresso salvo e os backups guardam o índice em `choices`, então, numa questão já
   * publicada, uma alternativa muda de letra por aqui, nunca trocando `choices` ou `answerKey` de
   * ordem. As letras do comentário são as da tela.
   */
  choiceOrder?: readonly number[];
  explanation: string; // por que a certa está certa e as outras erradas
};

export type Topic = {
  area: Area;
  subarea?: Subarea;
  slug: string;
  title: string;
  order: number;
  summary: string;
  sourceStatus: SourceStatus;
  content: string; // markdown
  authored: Question[];
  exam: Question[];
};

/** Questão com o Markdown já convertido em HTML no servidor (o cliente não leva o parser). */
export type RenderedQuestion = Omit<Question, "statement" | "choices" | "explanation"> & {
  statementHtml: string;
  choicesHtml: string[];
  explanationHtml: string;
};

/** O mínimo para contar e sortear questões, sem o texto. */
export type QuestionMeta = Pick<Question, "id" | "area" | "subarea" | "topicSlug" | "origin" | "outOfSyllabus">;
