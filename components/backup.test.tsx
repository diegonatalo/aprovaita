import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearProgress, exportProgress, setTopicStatus } from "@/hooks/use-progress";
import { backupJson, EMPTY_PROGRESS, MAX_BACKUP_BYTES } from "@/lib/progress";
import { Backup } from "./backup";

const backupFile = () =>
  new File([backupJson({ ...EMPTY_PROGRESS, topics: { "x/y": "seen", "x/z": "mastered" } })], "backup.json", {
    type: "application/json",
  });

const input = () => screen.getByLabelText("Importar JSON (substitui o atual)") as HTMLInputElement;
const choose = (file: File) => fireEvent.change(input(), { target: { files: [file] } });
const topics = () => JSON.parse(exportProgress()).topics;

beforeEach(() => {
  localStorage.clear();
  clearProgress();
  setTopicStatus("a/b", "seen");
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("Backup", () => {
  it("a região que anuncia o resultado já existe antes da mensagem", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<Backup />);
    const status = screen.getByRole("status");
    expect(status).toBeEmptyDOMElement();
    choose(backupFile());
    await waitFor(() => expect(status).toHaveTextContent("Progresso importado."));
  });

  it("pede confirmação dizendo o que será substituído e importa", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<Backup />);
    choose(backupFile());

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Progresso importado."));
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("(1 tópico estudado,"));
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining("(2 tópicos estudados,"));
    expect(topics()).toEqual({ "x/y": "seen", "x/z": "mastered" });
  });

  it("aceita backups antigos pelo conteúdo, qualquer que seja o nome do arquivo", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<Backup />);
    const json = backupJson({ ...EMPTY_PROGRESS, topics: { "x/y": "seen" } });
    choose(new File([json], "progresso-concurso-2026-03-01.json", { type: "application/json" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Progresso importado."));
    expect(topics()).toEqual({ "x/y": "seen" });
  });

  it("cancelar mantém o progresso atual", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<Backup />);
    choose(backupFile());

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Importação cancelada."));
    expect(topics()).toEqual({ "a/b": "seen" });
  });

  it("arquivo grande demais é recusado antes de ser lido", async () => {
    const confirm = vi.spyOn(window, "confirm");
    render(<Backup />);
    const file = backupFile();
    Object.defineProperty(file, "size", { value: MAX_BACKUP_BYTES + 1 });
    const read = vi.spyOn(file, "text");
    choose(file);

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Arquivo grande demais"));
    expect(read).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    expect(topics()).toEqual({ "a/b": "seen" });
  });

  it("avisa quando o navegador não deixa gravar o backup, em vez de dizer que importou", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("cheio", "QuotaExceededError");
    });
    render(<Backup />);
    choose(backupFile());

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Não deu para gravar o backup"));
    vi.restoreAllMocks();
    expect(topics()).toEqual({ "a/b": "seen" });
  });

  it("arquivo inválido é recusado sem perguntar", async () => {
    const confirm = vi.spyOn(window, "confirm");
    render(<Backup />);
    choose(new File(["{quebrado"], "x.json", { type: "application/json" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("JSON inválido."));
    expect(confirm).not.toHaveBeenCalled();
  });

  it("o nome do arquivo leva a data local, mesmo depois das 21h (já amanhã em UTC)", () => {
    vi.stubEnv("TZ", "America/Sao_Paulo");
    vi.useFakeTimers({ now: new Date("2026-03-02T01:30:00.000Z") });
    // o jsdom não implementa os dois
    Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} });
    let name = "";
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      name = this.download;
    });
    render(<Backup />);
    fireEvent.click(screen.getByRole("button", { name: "Exportar JSON" }));
    expect(name).toBe("aprovaita-progresso-2026-03-01.json");
  });

  it("limpa a escolha, para aceitar o mesmo arquivo de novo", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<Backup />);
    const el = input();
    const clear = vi.spyOn(el, "value", "set");
    choose(backupFile());
    await waitFor(() => expect(clear).toHaveBeenCalledWith(""));
  });

  it("o rótulo do arquivo mostra o foco do teclado", () => {
    render(<Backup />);
    expect(input().closest("label")).toHaveClass("has-[:focus-visible]:ring-2");
  });
});
