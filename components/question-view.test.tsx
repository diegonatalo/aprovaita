import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";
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
