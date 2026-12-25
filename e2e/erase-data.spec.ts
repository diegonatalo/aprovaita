import { expect, test } from "@playwright/test";
import { markSeen, TOPIC_PATH } from "./fixtures";

test("apaga todos os dados do navegador pelo próprio app", async ({ page }) => {
  await markSeen(page);
  await page.goto("/app/progresso");

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Apagar todos os dados" }).click();
  await expect(
    page.getByRole("region", { name: "Apagar todos os dados" }).getByRole("status"),
  ).toHaveText(/foram apagados deste navegador/);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("aprovaita:")))).toEqual([]);

  await page.goto(TOPIC_PATH);
  await expect(page.getByRole("button", { name: "Marcar como visto" })).toHaveAttribute("aria-pressed", "false");
});

test("depois de apagar, volta ao tema do sistema e refaz a cópia para usar sem internet", async ({ page }) => {
  const shellHas = (path: string) => page.evaluate(async (p) => Boolean(await caches.match(p)), path);
  await page.goto("/app/progresso");
  await expect.poll(() => shellHas("/app/simulado"), { timeout: 30_000 }).toBe(true);
  await page.getByRole("button", { name: "Mudar para tema escuro" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Apagar todos os dados" }).click();
  await expect(page.getByRole("region", { name: "Apagar todos os dados" }).getByRole("status")).toHaveText(
    /foram apagados deste navegador/,
  );
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  expect(await shellHas("/app/simulado")).toBe(false);

  // Outra tela qualquer: as principais voltam ao cache sem precisar abrir cada uma.
  await page.goto(TOPIC_PATH);
  for (const path of ["/app", "/app/simulado", "/app/questoes"]) {
    await expect.poll(() => shellHas(path), { timeout: 30_000 }).toBe(true);
  }
});

test("cancelar não apaga nada", async ({ page }) => {
  await markSeen(page);
  await page.goto("/app/progresso");

  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "Apagar todos os dados" }).click();
  await expect(page.getByRole("region", { name: "Apagar todos os dados" }).getByRole("status")).toHaveText(
    "Nada foi apagado.",
  );

  await page.goto(TOPIC_PATH);
  await expect(page.getByRole("button", { name: "Marcar como visto" })).toHaveAttribute("aria-pressed", "true");
});
