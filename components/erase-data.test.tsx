import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearProgress, exportProgress, setTopicStatus } from "@/hooks/use-progress";
import { STORAGE_KEYS } from "@/lib/storage-keys";
import { EraseData } from "./erase-data";
import { ThemeButton } from "./nav";

const button = () => screen.getByRole("button", { name: "Apagar todos os dados" });

beforeEach(() => {
  localStorage.clear();
  clearProgress();
  setTopicStatus("a/b", "seen");
  localStorage.setItem(STORAGE_KEYS.theme, "dark");
});
afterEach(() => vi.restoreAllMocks());

describe("EraseData", () => {
  it("pede confirmação, sugere o backup e apaga as chaves do app", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<EraseData />);
    fireEvent.click(button());

    expect(await screen.findByRole("status")).toHaveTextContent("os dados do Aprova Ita foram apagados");
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("exporte um backup antes"));
    for (const key of Object.values(STORAGE_KEYS)) expect(localStorage.getItem(key)).toBeNull();
    expect(JSON.parse(exportProgress()).topics).toEqual({});
  });

  it("volta ao tema do sistema assim que apaga a escolha", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    document.documentElement.classList.add("dark");
    render(
      <>
        <ThemeButton />
        <EraseData />
      </>,
    );
    fireEvent.click(button());

    // O matchMedia dos testes não casa com nada: o tema do sistema é o claro.
    expect(await screen.findByRole("button", { name: "Mudar para tema escuro" })).toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass("dark");
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBeNull();
  });

  it("cancelar mantém tudo", () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<EraseData />);
    fireEvent.click(button());

    expect(screen.getByRole("status")).toHaveTextContent("Nada foi apagado.");
    expect(JSON.parse(exportProgress()).topics).toEqual({ "a/b": "seen" });
    expect(localStorage.getItem(STORAGE_KEYS.theme)).toBe("dark");
  });
});
