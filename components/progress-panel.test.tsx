import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { clearProgress, recordMistakes } from "@/hooks/use-progress";
import { loadBank } from "@/lib/bank";
import { ProgressPanel } from "./progress-panel";

beforeEach(() => {
  localStorage.clear();
  clearProgress();
});

describe("ProgressPanel", () => {
  it("conta no caderno de erros só as questões que ainda estão no banco, como a revisão", () => {
    recordMistakes(["q1", "sumiu"], []);
    const { rerender } = render(<ProgressPanel topics={[]} questionIds={["q1", "q2"]} />);
    expect(screen.getByText(/^Você tem 1 questão/)).toBeInTheDocument();
    rerender(<ProgressPanel topics={[]} questionIds={["q2"]} />);
    expect(screen.queryByText(/^Você tem/)).toBeNull();
  });

  it("a nota dos gabaritos cita cada prova cuja fonte não confirma se ele é o preliminar", () => {
    render(<ProgressPanel topics={[]} questionIds={[]} />);
    const note = screen.getByText(/as questões da banca usam o gabarito/);
    const unconfirmed = loadBank().questions.flatMap(({ source }) =>
      source && /não informa se|não foi possível confirmar/i.test(source.answerKeySource) ? [source] : [],
    );
    expect(unconfirmed.length).toBeGreaterThan(0);
    for (const { agency, year } of unconfirmed) {
      const city = ["Itanhaém", "Piracicaba"].find((name) => agency.includes(name));
      expect(city, agency).toBeDefined();
      expect(note).toHaveTextContent(`${city} (${year})`);
    }
  });
});
