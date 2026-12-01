import type { BankState } from "@/hooks/use-bank";

/** Aviso enquanto o banco de questões baixa, ou se o download falhar. Pronto: não mostra nada. */
export const BankStatus = ({ state, onRetry }: { state: BankState; onRetry: () => void }) => {
  if (state.status === "ready") return null;
  if (state.status === "loading") {
    return (
      <p role="status" className="text-sm text-muted">
        Carregando as questões…
      </p>
    );
  }
  return (
    <div role="alert" className="space-y-2 rounded-2xl border-2 border-warning bg-card p-4 text-sm">
      <p>Não foi possível carregar as questões. Confira a conexão e tente de novo.</p>
      <button onClick={onRetry} className="btn btn-ghost btn-sm">
        Tentar de novo
      </button>
    </div>
  );
};
