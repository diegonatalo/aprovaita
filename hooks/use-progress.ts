"use client";

import { useSyncExternalStore } from "react";
import {
  EMPTY_PROGRESS,
  backupJson,
  isCurrentProgressText,
  parseBackup,
  parseProgress,
  withAttempt,
  withMistakes,
  withQuiz,
  withTopicStatus,
  type Attempt,
  type Progress,
  type QuizResult,
} from "@/lib/progress";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import type { TopicStatus } from "@/types";

let cachedText: string | null | undefined;
let cachedObject: Progress = EMPTY_PROGRESS;
const listeners = new Set<() => void>();

function readRaw(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.progress);
  } catch {
    return null;
  }
}

function snapshot(): Progress {
  const text = readRaw();
  if (text !== cachedText) {
    cachedText = text;
    try {
      cachedObject = text ? parseProgress(JSON.parse(text)) : EMPTY_PROGRESS;
    } catch {
      cachedObject = EMPTY_PROGRESS;
    }
  }
  return cachedObject;
}

function readUnreadable(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.progressUnreadable);
  } catch {
    return null;
  }
}

/** Texto salvo que esta versão não lê (outra versão ou dado quebrado); null se não houver. */
function unreadableSnapshot(): string | null {
  const copy = readUnreadable();
  if (copy !== null) return copy;
  const text = readRaw();
  return text !== null && !isCurrentProgressText(text) ? text : null;
}

const notify = () => listeners.forEach((f) => f());

type Change = (p: Progress) => Progress;

/**
 * Mudanças que o navegador não deixou gravar. A próxima gravação tenta todas de novo, sobre o que
 * estiver salvo na hora (outra aba pode ter gravado no meio), e o aviso aparece enquanto houver alguma.
 */
let unsaved: Change[] = [];

const withUnsaved = () => unsaved.reduce((p, change) => change(p), snapshot());

/** Aplica a mudança e grava; false se o navegador não deixou. */
function update(change: Change): boolean {
  unsaved = [...unsaved, change];
  return save(withUnsaved());
}

/** Grava o progresso; false se o navegador não deixou (armazenamento indisponível ou cheio). */
function save(p: Progress): boolean {
  let saved = false;
  try {
    // Sem migrar: o progresso que não dá para ler é guardado à parte antes da primeira gravação,
    // para a pessoa ver o aviso e baixar uma cópia. Se nem a cópia couber, nada é sobrescrito.
    const text = readRaw();
    if (text !== null && !isCurrentProgressText(text) && readUnreadable() === null) {
      localStorage.setItem(STORAGE_KEYS.progressUnreadable, text);
    }
    localStorage.setItem(STORAGE_KEYS.progress, JSON.stringify(p));
    saved = true;
    unsaved = [];
  } catch {
    // armazenamento indisponível ou cheio: o progresso não persiste
  }
  notify();
  return saved;
}

function subscribe(f: () => void) {
  listeners.add(f);
  window.addEventListener("storage", f);
  return () => {
    listeners.delete(f);
    window.removeEventListener("storage", f);
  };
}

/** Progresso salvo no navegador; vazio no servidor e antes da hidratação. */
export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY_PROGRESS);
}

/** Há mudança que o navegador não deixou gravar? */
export function useSaveFailed(): boolean {
  return useSyncExternalStore(subscribe, () => unsaved.length > 0, () => false);
}

/** Progresso salvo que esta versão do app não conseguiu ler, até a pessoa descartá-lo. */
export function useUnreadableProgress(): string | null {
  return useSyncExternalStore(subscribe, unreadableSnapshot, () => null);
}

/** Apaga de vez o progresso que não pôde ser lido (a cópia e, se ainda estiver lá, o original). */
export function discardUnreadableProgress() {
  try {
    localStorage.removeItem(STORAGE_KEYS.progressUnreadable);
    const text = readRaw();
    if (text !== null && !isCurrentProgressText(text)) localStorage.removeItem(STORAGE_KEYS.progress);
  } catch {}
  notify();
}

// As quatro ações devolvem false se o navegador não deixou gravar.

export const setTopicStatus = (key: string, status: TopicStatus) => update((p) => withTopicStatus(p, key, status));

export const recordQuiz = (key: string, quiz: "A" | "B", r: QuizResult, wrongIds: string[], correctIds: string[]) =>
  update((p) => withQuiz(p, key, quiz, r, wrongIds, correctIds));

export const recordMistakes = (wrongIds: string[], correctIds: string[]) =>
  update((p) => withMistakes(p, wrongIds, correctIds));

export const saveAttempt = (t: Attempt) => update((p) => withAttempt(p, t));

/** O arquivo de backup, com o que ainda não deu para gravar. */
export function exportProgress(): string {
  return backupJson(withUnsaved());
}

/** Progresso salvo agora, para comparar com um backup antes de importar. */
export function currentProgress(): Progress {
  return snapshot();
}

export function importProgress(text: string): { ok: boolean; error?: string } {
  const result = parseBackup(text);
  if (!result.ok) return { ok: false, error: result.error };
  if (!save(result.progress)) {
    return { ok: false, error: "Não deu para gravar o backup neste navegador (armazenamento cheio ou bloqueado). O progresso anterior continua." };
  }
  return { ok: true };
}

/** Avisa as telas depois que "Apagar todos os dados" removeu o progresso do navegador. */
export function progressErased() {
  unsaved = [];
  notify();
}

export function clearProgress() {
  save(EMPTY_PROGRESS);
}
