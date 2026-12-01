/** Chaves do localStorage usadas pelo app (todas em um só lugar). */
export const STORAGE_KEYS = {
  progress: "aprovaita:progress:v1",
  /** Cópia do progresso que esta versão não conseguiu ler, guardada até a pessoa ver o aviso. */
  progressUnreadable: "aprovaita:progress-unreadable:v1",
  examSession: "aprovaita:exam-session:v1",
  theme: "aprovaita:theme:v1",
} as const;
