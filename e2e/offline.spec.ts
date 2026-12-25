import { expect, type Page, test } from "@playwright/test";
import { TOPIC_PATH } from "./fixtures";

const LAW_PATH = "/app/conteudo/legislacao/lei-organica-itanhaem";
const RULES_PATH = "/app/conteudo/legislacao/regimento-interno-camara";

/** Espera o service worker guardar `path` (o pré-cache roda em segundo plano). */
const waitForCached = (page: Page, path: string) =>
  expect
    .poll(() => page.evaluate(async (p) => Boolean(await caches.match(p)), path), { timeout: 30_000 })
    .toBe(true);

test("depois da 1ª visita pela landing, o app abre e funciona sem internet", async ({ page, context }) => {
  // Entra pela landing e abre o app pelo botão (navegação do cliente, não carga completa).
  await page.goto("/");
  await page.getByRole("link", { name: "Abrir o app" }).first().click();
  await expect(page).toHaveURL(/\/app$/);
  for (const path of ["/app", "/app/simulado", "/app/revisao", "/app/progresso", "/app/questoes"]) {
    await waitForCached(page, path);
  }

  // Um tópico aberto pelo menu (navegação RSC) também fica guardado.
  await page.getByRole("link", { name: "Estudar" }).first().click();
  await page.getByRole("link", { name: "Matemática" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Matemática" })).toBeVisible();
  await page.locator(`a[href="${TOPIC_PATH}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`${TOPIC_PATH}$`));
  const topicTitle = (await page.getByRole("heading", { level: 1 }).textContent())?.trim() ?? "";
  expect(topicTitle).not.toBe("");
  await waitForCached(page, TOPIC_PATH);

  // Dois tópicos que se citam no texto.
  for (const path of [LAW_PATH, RULES_PATH]) {
    await page.goto(path);
    await waitForCached(page, path);
  }

  await context.setOffline(true);

  // O link de um tópico para o outro funciona sem internet (sem passar por redirecionamento).
  await page.getByRole("article").getByRole("link", { name: "Lei Orgânica" }).first().click();
  await expect(page).toHaveURL(new RegExp(`${LAW_PATH}$`));
  await expect(page.getByRole("heading", { level: 1, name: /Lei Orgânica/ })).toBeVisible();

  // Abrir o app do zero, sem internet.
  await page.goto("/app");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Trocar de tela pelo menu, sem internet.
  await page.getByRole("link", { name: "Erros" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Caderno de erros" })).toBeVisible();
  await page.getByRole("link", { name: "Progresso" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Progresso" })).toBeVisible();

  // Simulado sem internet: o banco de questões vem do cache.
  await page.goto("/app/simulado");
  await expect(page.getByRole("heading", { level: 1, name: "Simulados" })).toBeVisible();
  await page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Simulado A — questões autorais" }) })
    .getByRole("button", { name: /^Iniciar/ })
    .click();
  await expect(page.getByRole("button", { name: "Finalizar" })).toBeVisible();
  await expect(page.getByRole("group").first().getByRole("radio").first()).toBeAttached();

  // O tópico aberto antes pelo menu também abre sem internet.
  await page.goto(TOPIC_PATH);
  await expect(page.getByRole("heading", { level: 1, name: topicTitle })).toBeVisible();

  await context.setOffline(false);
});
