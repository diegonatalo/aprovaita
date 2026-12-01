"use client";

import { useSyncExternalStore } from "react";
import { parseExamSession, type ExamSession } from "@/lib/progress";
import { STORAGE_KEYS } from "@/lib/storage-keys";

// Prova em andamento (chave separada; gravar não notifica, para não re-renderizar a cada tique).
// Outra aba que finaliza, descarta ou começa uma prova avisa esta pelo evento `storage`.
const listeners = new Set<() => void>();

type Stored = { session: ExamSession | null; invalid: boolean };
const NONE: Stored = { session: null, invalid: false };

let cachedText: string | null | undefined;
let cached: Stored = NONE;

function readRaw(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.examSession);
  } catch {
    return null;
  }
}

function snapshot(): Stored {
  const t = readRaw();
  if (t !== cachedText) {
    cachedText = t;
    let session: ExamSession | null = null;
    try {
      session = t ? parseExamSession(JSON.parse(t)) : null;
    } catch {}
    cached = { session, invalid: t !== null && session === null };
  }
  return cached;
}

function subscribe(f: () => void) {
  listeners.add(f);
  const stop = onExamSessionChangedElsewhere(f);
  return () => {
    listeners.delete(f);
    stop();
  };
}

/** Prova em andamento salva; `invalid` quando há algo salvo que não é uma sessão válida. */
export function useStoredExamSession(): Stored {
  return useSyncExternalStore(subscribe, snapshot, () => NONE);
}

export function useExamSession(): ExamSession | null {
  return useStoredExamSession().session;
}

/** Lê a sessão salva agora (para conferir, antes de gravar, se outra aba não a encerrou). */
export function readExamSession(): ExamSession | null {
  return snapshot().session;
}

/** Avisa quando a sessão salva muda em outra aba. */
export function onExamSessionChangedElsewhere(f: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEYS.examSession) f();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

/** Grava a sessão; devolve false se o armazenamento recusou. */
export function saveExamSession(a: ExamSession, notify = false): boolean {
  let saved = true;
  try {
    localStorage.setItem(STORAGE_KEYS.examSession, JSON.stringify(a));
  } catch {
    saved = false;
  }
  if (notify) listeners.forEach((f) => f());
  return saved;
}

export function clearExamSession() {
  try {
    localStorage.removeItem(STORAGE_KEYS.examSession);
  } catch {}
  listeners.forEach((f) => f());
}
