"use client";

import { useId } from "react";
import { discardUnreadableProgress, useUnreadableProgress } from "@/hooks/use-progress";
import { localDay } from "@/lib/format";

/**
 * Progresso salvo que esta versão não lê (outra versão ou dado danificado). Não há migração:
 * a pessoa fica sabendo, pode baixar a cópia e decide quando apagá-la.
 */
export const UnreadableProgressNotice = () => {
  const titleId = useId();
  const text = useUnreadableProgress();
  if (text === null) return null;

  function download() {
    const blob = new Blob([text ?? ""], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `aprovaita-progresso-nao-lido-${localDay(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function discard() {
    if (window.confirm("Apagar de vez o progresso que não pôde ser lido? Isso não pode ser desfeito.")) {
      discardUnreadableProgress();
    }
  }

  return (
    <section aria-labelledby={titleId} className="mb-6 space-y-3 rounded-2xl border-2 border-warning bg-card p-4">
      <h2 id={titleId} className="font-bold">
        Progresso antigo não pôde ser lido
      </h2>
      <p className="text-sm text-muted">
        Este navegador tem um progresso salvo por outra versão do app (ou danificado), que esta versão não consegue
        ler. Ele não foi apagado: baixe uma cópia para guardar e, depois, descarte-o. O que você fizer agora começa de
        um progresso novo.
      </p>
      <div className="flex flex-wrap gap-2">
        <button onClick={download} className="btn btn-primary">
          Baixar cópia
        </button>
        <button onClick={discard} className="btn btn-ghost">
          Descartar
        </button>
      </div>
    </section>
  );
};
