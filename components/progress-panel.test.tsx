import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { loadBank } from "@/lib/bank";
import { ProgressPanel } from "./progress-panel";

describe("ProgressPanel", () => {
  it("a nota dos gabaritos cita cada prova cuja fonte não confirma se ele é o preliminar", () => {
    render(<ProgressPanel topics={[]} />);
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
