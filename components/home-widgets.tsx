"use client";

import { useSyncExternalStore } from "react";
import { ProgressRing } from "./progress-ring";
import { useProgress } from "@/hooks/use-progress";

function subscribeClock(f: () => void) {
  const id = setInterval(f, 60_000);
  return () => clearInterval(id);
}

/** Contagem regressiva grande, pensada para o fundo escuro do herói da Home. */
export const Countdown = ({ targetISO, date }: { targetISO: string; date: string }) => {
  // arredonda ao minuto para o snapshot ser estável entre leituras
  const now = useSyncExternalStore(
    subscribeClock,
    () => Math.floor(Date.now() / 60_000) * 60_000,
    () => 0,
  );
  const ms = now ? new Date(targetISO).getTime() - now : 0;
  const label = (
    <p className="mb-1 text-sm font-medium text-white/75">
      {ms > 0 ? `Faltam para a prova de ${date}` : `Prova de ${date}`}
    </p>
  );
  if (ms <= 0) {
    return (
      <>
        {label}
        <p className={`font-display font-bold ${now ? "text-2xl" : "text-5xl"}`}>{now ? "A prova já aconteceu." : "—"}</p>
      </>
    );
  }
  const days = Math.floor(ms / 86_400_000);
  const hours = Math.floor((ms % 86_400_000) / 3_600_000);
  return (
    <>
      {label}
      <p className="flex items-baseline gap-2">
        <span className="font-display text-6xl font-extrabold leading-none tabular-nums sm:text-7xl">{days}</span>
        <span className="text-lg font-semibold">dias</span>
        <span className="text-base opacity-75">e {hours}h</span>
      </p>
    </>
  );
};

export const OverallProgress = ({ topicKeys }: { topicKeys: string[] }) => {
  const p = useProgress();
  const seenTopics = topicKeys.filter((c) => (p.topics[c] ?? "unseen") !== "unseen").length;
  const masteredTopics = topicKeys.filter((c) => p.topics[c] === "mastered").length;
  const pct = topicKeys.length ? (seenTopics / topicKeys.length) * 100 : 0;
  return (
    <div className="flex items-center gap-4">
      <ProgressRing value={pct} label="Conteúdo visto" size={84} />
      <p className="text-sm text-muted">
        <strong className="text-foreground">{seenTopics}</strong> de {topicKeys.length} tópicos vistos
        <br />
        <strong className="text-foreground">{masteredTopics}</strong> dominados
      </p>
    </div>
  );
};

/** Barra fina de tópicos vistos em um conjunto (usada nos cartões de área). */
export const AreaBar = ({ topicKeys }: { topicKeys: string[] }) => {
  const p = useProgress();
  const seenTopics = topicKeys.filter((c) => (p.topics[c] ?? "unseen") !== "unseen").length;
  const pct = topicKeys.length ? (seenTopics / topicKeys.length) * 100 : 0;
  return (
    <div>
      <div
        role="progressbar"
        aria-label="Tópicos vistos"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 overflow-hidden rounded-full bg-border"
      >
        <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted">
        {seenTopics}/{topicKeys.length} vistos
      </p>
    </div>
  );
};
