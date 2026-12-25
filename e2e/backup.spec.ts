import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { markSeen, TOPIC_PATH } from "./fixtures";

const backupStatus = (page: Page) => page.getByRole("region", { name: "Backup do progresso" }).getByRole("status");

test("exporta o progresso e importa em outro navegador", async ({ page, browser }, testInfo) => {
  await markSeen(page);

  await page.goto("/app/progresso");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar JSON" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^aprovaita-progresso-\d{4}-\d{2}-\d{2}\.json$/);
  const file = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(file);

  // Outro contexto é outro navegador, sem progresso salvo.
  const other = await browser.newContext();
  const fresh = await other.newPage();
  await fresh.goto(TOPIC_PATH);
  await expect(fresh.getByRole("button", { name: "Marcar como visto" })).toHaveAttribute("aria-pressed", "false");

  await fresh.goto("/app/progresso");
  fresh.once("dialog", (dialog) => dialog.accept());
  await fresh.getByLabel("Importar JSON (substitui o atual)").setInputFiles(file);
  await expect(backupStatus(fresh)).toHaveText("Progresso importado.");

  await fresh.goto(TOPIC_PATH);
  await expect(fresh.getByRole("button", { name: "Marcar como visto" })).toHaveAttribute("aria-pressed", "true");
  await other.close();
});

test("recusa o backup de outro app sem apagar o progresso", async ({ page }) => {
  await markSeen(page);
  await page.goto("/app/progresso");
  // um backup do fiinance também tem "version": 2
  await page.getByLabel("Importar JSON (substitui o atual)").setInputFiles({
    name: "fiinance.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ version: 2, assets: [], transactions: [], payouts: [], quotes: {}, paperTarget: null })),
  });
  await expect(backupStatus(page)).toHaveText(/não parece ser um backup de progresso do Aprovaita/);

  await page.goto(TOPIC_PATH);
  await expect(page.getByRole("button", { name: "Marcar como visto" })).toHaveAttribute("aria-pressed", "true");
});

test("recusa um arquivo que não é progresso", async ({ page }) => {
  await page.goto("/app/progresso");
  await page.getByLabel("Importar JSON (substitui o atual)").setInputFiles({
    name: "qualquer.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"nada": true}'),
  });
  await expect(backupStatus(page)).not.toHaveText("Progresso importado.");
});

test("importar pede confirmação; cancelar mantém o progresso e o mesmo arquivo serve de novo", async ({ page }) => {
  await markSeen(page);
  await page.goto("/app/progresso");
  const empty = {
    name: "vazio.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ app: "aprovaita", version: 2, topics: {}, quizzes: {}, mistakes: [], attempts: [] }),
    ),
  };
  const input = page.getByLabel("Importar JSON (substitui o atual)");

  let question = "";
  page.once("dialog", (dialog) => {
    question = dialog.message();
    return dialog.dismiss();
  });
  await input.setInputFiles(empty);
  await expect(backupStatus(page)).toHaveText(/Importação cancelada/);
  expect(question).toContain("(1 tópico estudado,");
  expect(question).toContain("(0 tópicos estudados,");

  page.once("dialog", (dialog) => dialog.accept());
  await input.setInputFiles(empty);
  await expect(backupStatus(page)).toHaveText("Progresso importado.");

  await page.goto(TOPIC_PATH);
  await expect(page.getByRole("button", { name: "Marcar como visto" })).toHaveAttribute("aria-pressed", "false");
});

test("progresso de outra versão: avisa, guarda até a pessoa baixar e descartar", async ({ page }) => {
  const old = JSON.stringify({ version: 1, topics: { "x/y": "seen" } });
  await page.goto("/app");
  await page.evaluate((text) => localStorage.setItem("aprovaita:progress:v1", text), old);
  await page.reload();
  const notice = page.getByRole("heading", { name: "Progresso antigo não pôde ser lido" });
  await expect(notice).toBeVisible();

  // Estudar não apaga o dado antigo antes de a pessoa decidir.
  await markSeen(page);
  await expect(notice).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Baixar cópia" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^aprovaita-progresso-nao-lido-\d{4}-\d{2}-\d{2}\.json$/);
  const saved = await download.path();
  expect(readFileSync(saved, "utf8")).toBe(old);

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Descartar" }).click();
  await expect(notice).toHaveCount(0);

  await page.reload();
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Marcar como visto" })).toHaveAttribute("aria-pressed", "true");
});

test("progresso danificado: Simulado e Progresso abrem, e a cópia baixada é o texto original", async ({ page }) => {
  const damaged = JSON.stringify({ version: 2, topics: { "x/y": "seen" }, quizzes: {}, mistakes: [], attempts: [null] });
  await page.goto("/app");
  await page.evaluate((text) => localStorage.setItem("aprovaita:progress:v1", text), damaged);

  await page.goto("/app/simulado");
  await expect(page.getByRole("heading", { level: 1, name: "Simulados" })).toBeVisible();
  await page.goto("/app/progresso");
  await expect(page.getByRole("button", { name: "Exportar JSON" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Apagar todos os dados" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Progresso antigo não pôde ser lido" })).toBeVisible();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Baixar cópia" }).click(),
  ]);
  expect(readFileSync(await download.path(), "utf8")).toBe(damaged);
});
