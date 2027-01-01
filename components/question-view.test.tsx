import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { RenderedQuestion } from "@/types";
import { QuestionView } from "./question-view";

const question: RenderedQuestion = {
  id: "q1",
  area: "portugues",
  topicSlug: "concordancia",
  origin: "authored",
  statementHtml: "<p>Enunciado</p>",
  choicesHtml: ["alt-a", "alt-b", "alt-c", "alt-d", "alt-e"],
  answerKey: 0,
  explanationHtml: "",
};

const Controlled = () => {
  const [choice, setChoice] = useState<number | null>(null);
  return <QuestionView question={question} number={1} choice={choice} onChoose={setChoice} reveal={false} />;
};

describe("QuestionView", () => {
  it("põe a letra no nome da alternativa e, ao revelar, diz a correta e a escolhida", () => {
    const { rerender } = render(<Controlled />);
    expect(screen.getByRole("radio", { name: "A) alt-a" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "E) alt-e" })).toBeInTheDocument();

    rerender(<QuestionView question={question} number={1} choice={2} reveal />);
    expect(screen.getByRole("radio", { name: "A) alt-a (correta)" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "C) alt-c (sua resposta)" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "B) alt-b" })).toBeInTheDocument();
  });

  it("com outra ordem na tela, a letra muda, mas a resposta salva continua na mesma alternativa", async () => {
    const reordered = { ...question, choiceOrder: [3, 1, 2, 0, 4] };
    const onChoose = vi.fn<(i: number) => void>();
    const { rerender } = render(<QuestionView question={reordered} number={1} choice={null} onChoose={onChoose} reveal={false} />);
    expect(screen.getAllByRole("radio").map((radio) => radio.closest("label")?.textContent)).toEqual([
      expect.stringContaining("alt-d"),
      expect.stringContaining("alt-b"),
      expect.stringContaining("alt-c"),
      expect.stringContaining("alt-a"),
      expect.stringContaining("alt-e"),
    ]);
    await userEvent.click(screen.getByRole("radio", { name: "A) alt-d" }));
    expect(onChoose).toHaveBeenCalledWith(3);

    // Respostas 0 (certa) e 3 (errada) gravadas quando a tela seguia a ordem do arquivo.
    rerender(<QuestionView question={reordered} number={1} choice={0} reveal />);
    expect(screen.getByRole("radio", { name: "D) alt-a (correta) (sua resposta)" })).toBeChecked();
    expect(screen.getByText(/^Gabarito: D/)).toHaveTextContent("você acertou");
    rerender(<QuestionView question={reordered} number={1} choice={3} reveal />);
    expect(screen.getByRole("radio", { name: "A) alt-d (sua resposta)" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "D) alt-a (correta)" })).not.toBeChecked();
  });

  it("avisa no nome da questão quando o assunto está fora do programa do edital", () => {
    const { rerender } = render(<QuestionView question={{ ...question, outOfSyllabus: true }} number={1} choice={null} reveal={false} />);
    expect(screen.getByRole("group", { name: /Questão autoral\s*· Fora do programa do edital$/ })).toBeInTheDocument();
    rerender(<QuestionView question={question} number={1} choice={null} reveal={false} />);
    expect(screen.queryByText(/Fora do programa/)).toBeNull();
  });

  it("da fonte do gabarito, mostra só o que ela afirma", () => {
    const answerKeySource = "Gabarito da prova objetiva. O gabarito não informa se é preliminar ou definitivo.";
    const source = { agency: "Itanhaém/SP (VUNESP)", year: 2017, position: "Agente", number: 3, answerKeySource };
    render(<QuestionView question={{ ...question, origin: "exam", source }} number={1} choice={0} reveal />);
    expect(screen.getByText(/^Fonte do gabarito:/).textContent).toBe(`Fonte do gabarito: ${answerKeySource}`);
  });

  it("a mesma questão numa tela escondida não desmarca o rádio da tela visível (cacheComponents)", async () => {
    const user = userEvent.setup();
    render(
      <>
        <div data-testid="hidden" style={{ display: "none" }}>
          <QuestionView question={question} number={1} choice={2} reveal />
        </div>
        <div data-testid="visible">
          <Controlled />
        </div>
      </>,
    );
    const hidden = within(screen.getByTestId("hidden")).getAllByRole("radio", { hidden: true });
    const visible = within(screen.getByTestId("visible")).getAllByRole("radio");
    expect(hidden[0].getAttribute("name")).not.toBe(visible[0].getAttribute("name"));

    await user.click(visible[1]);
    expect(visible[1]).toBeChecked();
    expect(hidden[2]).toBeChecked();
  });
});
