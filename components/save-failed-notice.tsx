"use client";

import { useId } from "react";
import { downloadBackup } from "@/components/backup";
import { useSaveFailed } from "@/hooks/use-progress";

/**
 * Aviso único de que o navegador recusou gravar o progresso (armazenamento cheio ou bloqueado).
 * Some quando uma gravação volta a funcionar, porque ela leva junto o que ficou pendente.
 */
export const SaveFailedNotice = () => {
  const titleId = useId();
  const failed = useSaveFailed();
  return (
    <div role="alert">
      {failed && (
        <section aria-labelledby={titleId} className="mb-6 space-y-3 rounded-2xl border-2 border-error bg-card p-4">
          <h2 id={titleId} className="font-bold">
            Seu progresso não está sendo salvo
          </h2>
          <p className="text-sm text-muted">
            O navegador recusou a gravação (armazenamento cheio ou bloqueado). O que você fez agora se perde ao fechar
            ou recarregar esta aba: exporte um backup e libere espaço no navegador. Um simulado que você finalizou
            continua em andamento, para finalizar de novo.
          </p>
          <button onClick={downloadBackup} className="btn btn-primary">
            Exportar backup
          </button>
        </section>
      )}
    </div>
  );
};
