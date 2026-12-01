"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { RenderedQuestion } from "@/types";

/** Banco completo já renderizado (`app/app/questoes/route.ts`), gerado no build como arquivo estático. */
export const BANK_URL = "/app/questoes";

// Banco de questões baixado de `BANK_URL` uma vez por carregamento da página e dividido entre
// simulado e revisão. Falhou (sem rede e fora do cache do service worker): `retry` tenta de novo.
export type BankState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; bank: Record<string, RenderedQuestion> };

const LOADING: BankState = { status: "loading" };
const listeners = new Set<() => void>();
let state: BankState = LOADING;
let request: Promise<void> | null = null;

function set(next: BankState) {
  state = next;
  for (const f of listeners) f();
}

function load() {
  request ??= fetch(BANK_URL)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<RenderedQuestion[]>;
    })
    .then((list) => set({ status: "ready", bank: Object.fromEntries(list.map((q) => [q.id, q])) }))
    .catch((error: unknown) => {
      console.error("Falha ao baixar o banco de questões", error);
      request = null;
      set({ status: "error" });
    });
}

function subscribe(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Questões completas (texto já em HTML), por id. Começa a baixar ao montar. */
export function useBank() {
  useEffect(load, []);
  const current = useSyncExternalStore(subscribe, () => state, () => LOADING);
  return {
    ...current,
    retry: () => {
      set(LOADING);
      load();
    },
  };
}

/** Só para testes: volta ao estado inicial. */
export function resetBankForTests() {
  state = LOADING;
  request = null;
}
