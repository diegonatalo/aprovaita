"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

type ErrorScreenProps = {
  error: unknown;
  retry: () => void;
};

/**
 * Tela de erro. O elemento que tinha o foco some junto com a tela que quebrou, então o foco
 * vai para o título: o leitor de tela lê "Algo deu errado" e o Tab segue para os botões.
 */
export const ErrorScreen = ({ error, retry }: ErrorScreenProps) => {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    console.error(error);
  }, [error]);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <main id="conteudo" className="mx-auto max-w-xl space-y-6 px-4 py-10 text-center">
      <h1 ref={headingRef} tabIndex={-1} className="font-display text-2xl font-bold focus:outline-none">
        Algo deu errado
      </h1>
      <p className="text-muted">
        Esta página encontrou um erro inesperado. Tente de novo ou volte ao início para continuar estudando.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => retry()} className="btn btn-primary">
          Tentar de novo
        </button>
        <Link href="/" className="btn btn-ghost">
          Ir para o início
        </Link>
      </div>
    </main>
  );
};
