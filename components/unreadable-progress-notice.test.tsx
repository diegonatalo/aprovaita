import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setTopicStatus } from "@/hooks/use-progress";
import { UnreadableProgressNotice } from "./unreadable-progress-notice";

const KEY = "aprovaita:progress:v1";
const UNREADABLE = "aprovaita:progress-unreadable:v1";
const old = JSON.stringify({ version: 1, topics: { "x/y": "seen" } });

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("UnreadableProgressNotice", () => {
  it("não aparece sem progresso ilegível", () => {
    setTopicStatus("a/b", "seen");
    render(<UnreadableProgressNotice />);
    expect(screen.queryByRole("heading", { name: "Progresso antigo não pôde ser lido" })).toBeNull();
  });

  it("avisa, continua depois de gravar e some ao descartar", async () => {
    localStorage.setItem(KEY, old);
    render(<UnreadableProgressNotice />);
    expect(screen.getByRole("heading", { name: "Progresso antigo não pôde ser lido" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Baixar cópia" })).toBeInTheDocument();

    setTopicStatus("a/b", "seen");
    expect(await screen.findByRole("heading", { name: "Progresso antigo não pôde ser lido" })).toBeInTheDocument();

    vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    await userEvent.click(screen.getByRole("button", { name: "Descartar" }));
    expect(localStorage.getItem(UNREADABLE)).toBe(old);

    await userEvent.click(screen.getByRole("button", { name: "Descartar" }));
    expect(localStorage.getItem(UNREADABLE)).toBeNull();
    expect(screen.queryByRole("heading", { name: "Progresso antigo não pôde ser lido" })).toBeNull();
  });
});
