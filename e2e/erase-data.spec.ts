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
