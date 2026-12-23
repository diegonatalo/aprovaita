"use client";

import { useId, useState } from "react";
import { currentProgress, exportProgress, importProgress } from "@/hooks/use-progress";
import { localDay } from "@/lib/format";
import { BACKUP_TOO_BIG, MAX_BACKUP_BYTES, parseBackup, progressSummary } from "@/lib/progress";

export const Backup = () => {
  const [message, setMessage] = useState("");
  const titleId = useId();

  function exportData() {
    const blob = new Blob([exportProgress()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `aprovaita-progresso-${localDay(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function importData(input: HTMLInputElement) {
    const file = input.files?.[0];
    // Limpa a escolha: escolher o mesmo arquivo de novo volta a disparar a importação.
    input.value = "";
    if (!file) return;
    // Confere antes de ler: ler um arquivo enorme trava a aba.
    if (file.size > MAX_BACKUP_BYTES) {
      setMessage(BACKUP_TOO_BIG);
      return;
    }
    const text = await file.text();
    const parsed = parseBackup(text);
    if (!parsed.ok) {
      setMessage(parsed.error);
      return;
    }
    const confirmed = window.confirm(
      `Importar este backup? O progresso salvo neste navegador (${progressSummary(currentProgress())}) ` +
        `será substituído pelo do arquivo (${progressSummary(parsed.progress)}). Isso não pode ser desfeito.`,
    );
    if (!confirmed) {
      setMessage("Importação cancelada. O progresso atual continua como estava.");
      return;
    }
    const r = importProgress(text);
    setMessage(r.ok ? "Progresso importado." : (r.error ?? "Falha ao importar."));
  }

  return (
    <section aria-labelledby={titleId} className="space-y-3 card p-4">
      <h2 id={titleId} className="font-bold">
        Backup do progresso
      </h2>
      <p className="text-sm text-muted">
        O progresso fica só neste navegador. Exporte de vez em quando para não perder nada e para
        levar ao celular. O arquivo leva os tópicos estudados, os questionários, o caderno de erros e os simulados
        terminados (o simulado em andamento não entra).
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={exportData} className="btn btn-primary">
          Exportar JSON
        </button>
        <label className="cursor-pointer btn btn-ghost has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent">
          Importar JSON (substitui o atual)
          <input type="file" accept="application/json" className="sr-only" onChange={(e) => importData(e.currentTarget)} />
        </label>
      </div>
      {message && <p role="status" className="text-sm">{message}</p>}
    </section>
  );
};
