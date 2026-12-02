"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const enabled = () => process.env.NODE_ENV === "production" && "serviceWorker" in navigator;

/**
 * Registra o service worker (só em produção, para não atrapalhar o `next dev`) e avisa a ele cada
 * tela aberta, inclusive pelo menu (navegação RSC, que o SW não guarda), para ele guardar o HTML
 * dessa tela e ela abrir sem internet depois.
 */
export const RegisterServiceWorker = () => {
  const pathname = usePathname();

  useEffect(() => {
    if (enabled()) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  useEffect(() => {
    if (!enabled() || !pathname) return;
    navigator.serviceWorker.ready
      .then((registration) => registration.active?.postMessage({ type: "page-view", path: pathname }))
      .catch(() => {});
  }, [pathname]);

  return null;
};
