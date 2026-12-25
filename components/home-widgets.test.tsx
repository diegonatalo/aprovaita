import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Countdown } from "./home-widgets";

const EXAM_DAY = "2026-12-06T08:00:00-03:00";

afterEach(() => vi.useRealTimers());

describe("Countdown", () => {
  it("antes da prova, diz quanto falta", () => {
    vi.useFakeTimers({ now: new Date("2026-12-03T06:00:00-03:00") });
    render(<Countdown targetISO={EXAM_DAY} date="06/12/2026" />);
    expect(screen.getByText("Faltam para a prova de 06/12/2026")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("e 2h")).toBeInTheDocument();
  });

  it("depois da prova, não diz que ainda falta", () => {
    vi.useFakeTimers({ now: new Date(EXAM_DAY) });
    render(<Countdown targetISO={EXAM_DAY} date="06/12/2026" />);
    expect(screen.getByText("Prova de 06/12/2026")).toBeInTheDocument();
    expect(screen.getByText("A prova já aconteceu.")).toBeInTheDocument();
    expect(screen.queryByText(/Faltam/)).not.toBeInTheDocument();
  });
});
