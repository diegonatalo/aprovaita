"use client";

import { useId, useState } from "react";
import { clearExamSession } from "@/hooks/use-exam-session";
import { currentProgress, progressErased } from "@/hooks/use-progress";
import { eraseAllData } from "@/lib/erase-data";
import { progressSummary } from "@/lib/progress";
import { STORAGE_KEYS } from "@/lib/storage-keys";

export const EraseData = () => {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const titleId = useId();

  async function erase() {
    if (busy) return;
    const confirmed = window.confirm(
      `Apagar todos os dados deste navegador (${progressSummary(currentProgress())}, o simulado em andamento, ` +
        "o tema e a cópia offline)? Se quiser guardar o progresso, exporte um backup antes. Isso não pode ser desfeito.",
    );
    if (!confirmed) {
      setMessage("Nada foi apagado.");
      return;
    }
    setBusy(true);
    try {
      await eraseAllData({ storage: localStorage, caches: "caches" in window ? window.caches : undefined });
      setMessage("Pronto: os dados do Aprova Ita foram apagados deste navegador.");
    } catch {
      setMessage("Não foi possível apagar tudo. Limpe os dados deste site nas configurações do navegador.");
    } finally {
      progressErased();
      clearExamSession();
      // O navegador só avisa as outras abas; aqui, o aviso faz o `useTheme` voltar ao tema do sistema.
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEYS.theme }));
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby={titleId} className="space-y-3 card p-4">
      <h2 id={titleId} className="font-bold">
        Apagar todos os dados
      </h2>
      <p className="text-sm text-muted">
        Remove deste navegador o progresso, o simulado em andamento, a escolha de tema e a cópia das telas para usar sem
        internet. Exporte um backup antes se quiser guardar o progresso.
      </p>
      <button onClick={erase} aria-disabled={busy} className="btn btn-ghost">
        Apagar todos os dados
      </button>
      <p role="status" className="text-sm">
        {message}
      </p>
    </section>
  );
};
