import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetBankForTests } from "@/hooks/use-bank";
import type { TopicInfo } from "@/lib/bank";
import { recordMistakes } from "@/hooks/use-progress";
import type { RenderedQuestion } from "@/types";
import { ReviewApp } from "./review-app";

const question = (
  id: string,
  area: RenderedQuestion["area"],
  topicSlug: string,
  answerKey: RenderedQuestion["answerKey"],
): RenderedQuestion => ({
  id,
  area,
  topicSlug,
  origin: "authored",
  statementHtml: `<p>Enunciado ${id}</p>`,
  choicesHtml: [`${id}-a`, `${id}-b`, `${id}-c`, `${id}-d`, `${id}-e`],
  answerKey,
  explanationHtml: "",
});

const questions = [
  question("p1", "portugues", "crase", 0),
  question("p2", "portugues", "crase", 1),
  question("m1", "matematica", "porcentagem", 2),
  question("ok", "matematica", "porcentagem", 0),
];

const info: Record<string, TopicInfo> = {
  "portugues/crase": { title: "Crase", area: "portugues" },
  "matematica/porcentagem": { title: "Porcentagem", area: "matematica" },
};

const begin = () => userEvent.click(screen.getByRole("button", { name: /Refazer só os erros/ }));

// Abre a revisão e espera os textos das questões, que chegam depois da página.
const open = async () => {
  render(<ReviewApp info={info} />);
  await screen.findByLabelText("Área");
};

beforeEach(() => {
  resetBankForTests();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(questions)));
  localStorage.clear();
  recordMistakes(["p1", "p2", "m1"], []);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ReviewApp", () => {
  it("sem conseguir salvar, não diz que as acertadas saíram do caderno", async () => {
    await open();
    await userEvent.selectOptions(screen.getByLabelText("Área"), "matematica");
    await begin();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("cheio", "QuotaExceededError");
    });
    await userEvent.click(screen.getByRole("radio", { name: "C) m1-c" }));
    await userEvent.click(screen.getByRole("button", { name: "Corrigir" }));
    expect(
      screen.getByText("Você acertou 1 de 1. O navegador não deixou salvar: o caderno de erros continua como estava."),
    ).toHaveFocus();
  });

  it("mostra que está carregando antes de as questões chegarem", async () => {
    render(<ReviewApp info={info} />);
    expect(screen.getByRole("status")).toHaveTextContent("Carregando as questões");
    expect(await screen.findByText(/3 questão\(ões\) errada\(s\)/)).toBeInTheDocument();
  });

  it("lista só as questões do caderno de erros", async () => {
    await open();
    expect(screen.getByText(/3 questão\(ões\) errada\(s\)/)).toBeInTheDocument();
    expect(screen.queryByText("Enunciado ok")).toBeNull();
    expect(screen.getByRole("button", { name: "Refazer só os erros (3)" })).toBeEnabled();
  });

  it("filtra por área e mostra só os tópicos dela", async () => {
    await open();
    await userEvent.selectOptions(screen.getByLabelText("Área"), "matematica");
    expect(screen.getByRole("button", { name: "Refazer só os erros (1)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Porcentagem" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Crase" })).toBeNull();
  });

  it("caderno vazio para o filtro não deixa começar", async () => {
    localStorage.clear();
    await open();
    expect(screen.getByText("Nada no caderno para este filtro.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refazer só os erros (0)" })).toBeDisabled();
  });

  it("refazer: corrige só com tudo respondido e tira as acertadas do caderno", async () => {
    await open();
    await userEvent.selectOptions(screen.getByLabelText("Área"), "portugues");
    await begin();
    expect(screen.getByRole("heading", { name: "Refazer erros" })).toHaveFocus();

    await userEvent.click(screen.getByRole("radio", { name: "A) p1-a" }));
    await userEvent.click(screen.getByRole("button", { name: "Corrigir" }));
    // com questão em branco, diz qual falta e leva o foco até ela
    expect(screen.getByRole("status")).toHaveTextContent("Falta responder a questão 2.");
    expect(screen.getByRole("radio", { name: "A) p2-a" })).toHaveFocus();
    expect(screen.queryByText(/Você acertou/)).toBeNull();

    await userEvent.click(screen.getByRole("radio", { name: "A) p2-a" }));
    await userEvent.click(screen.getByRole("button", { name: "Corrigir" }));
    expect(screen.getByText(/Você acertou 1 de 2/)).toHaveFocus();

    await userEvent.click(screen.getByRole("button", { name: "← Voltar ao caderno" }));
    expect(screen.getByRole("heading", { level: 1, name: "Caderno de erros" })).toHaveFocus();
    expect(screen.getByText(/2 questão\(ões\) errada\(s\)/)).toBeInTheDocument();
    expect(screen.queryByText("Enunciado p1")).toBeNull();
  });

  it("acertar tudo do filtro solta o filtro: o caderno mostra o que falta", async () => {
    await open();
    await userEvent.selectOptions(screen.getByLabelText("Área"), "portugues");
    await userEvent.selectOptions(screen.getByLabelText("Tópico"), "portugues/crase");
    await begin();
    await userEvent.click(screen.getByRole("radio", { name: "A) p1-a" }));
    await userEvent.click(screen.getByRole("radio", { name: "B) p2-b" }));
    await userEvent.click(screen.getByRole("button", { name: "Corrigir" }));
    await userEvent.click(screen.getByRole("button", { name: "← Voltar ao caderno" }));

    expect(screen.getByText("Enunciado m1")).toBeInTheDocument();
    expect(screen.getByLabelText("Área")).toHaveDisplayValue("Todas");
    expect(screen.getByLabelText("Tópico")).toHaveDisplayValue("Todos");
    expect(screen.getByRole("button", { name: "Refazer só os erros (1)" })).toBeEnabled();
  });

  it("o tópico escolhido que sai do caderno deixa de filtrar", async () => {
    await open();
    await userEvent.selectOptions(screen.getByLabelText("Tópico"), "portugues/crase");
    act(() => recordMistakes([], ["p1", "p2"]));
    expect(screen.getByLabelText("Tópico")).toHaveDisplayValue("Todos");
    expect(screen.getByText("Enunciado m1")).toBeInTheDocument();
  });
});
