import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations, expectNoHorizontalScroll } from "./axe";
import { quizAnswers, TOPIC_PATH } from "./fixtures";

const PAGES = [
  { path: "/", heading: null },
  { path: "/privacidade", heading: null },
  { path: "/app", heading: null },
  { path: "/app/conteudo", heading: "O que vamos estudar hoje?" },
  { path: TOPIC_PATH, heading: null },
  { path: "/app/simulado", heading: "Simulados" },
];

// Sem escolha salva, o tema segue o sistema: o colorScheme do navegador escolhe o tema.
for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`tema ${colorScheme === "dark" ? "escuro" : "claro"}`, () => {
    test.use({ colorScheme });

    for (const { path, heading } of PAGES) {
      test(`${path} sem violações de acessibilidade`, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1, ...(heading ? { name: heading } : {}) })).toBeVisible();
        const html = expect(page.locator("html"));
        await (colorScheme === "dark" ? html.toHaveClass(/dark/) : html.not.toHaveClass(/dark/));
        await expectNoA11yViolations(page);
      });
    }
  });
}

// Reflow (WCAG 1.4.10): a 320 px (zoom de 400%) nenhuma tela rola para o lado.
test.describe("320×640 sem rolagem horizontal", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const path of ["/", "/privacidade", "/termos", "/app", "/app/conteudo", TOPIC_PATH, "/app/simulado", "/app/revisao", "/app/progresso"]) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoHorizontalScroll(page);
    });
  }

  test("prova do simulado", async ({ page }) => {
    await startExam(page);
    await expectNoHorizontalScroll(page);
  });
});

const startExam = async (page: Page) => {
  await page.goto("/app/simulado");
  await page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Simulado A — questões autorais" }) })
    .getByRole("button", { name: /^Iniciar/ })
    .click();
};

test.describe("foco", () => {
  test("o Pular para o conteúdo aparece por cima da barra lateral", async ({ page }) => {
    await page.goto("/app");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
    await expect(skip).toBeFocused();
    // o que está no centro do link é o próprio link, não a barra lateral
    const onTop = await skip.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    });
    expect(onTop).toBe(true);
  });

  test("quiz: avisa o que falta, foca o resultado e volta à 1ª questão ao refazer", async ({ page }) => {
    await page.goto(TOPIC_PATH);
    const quiz = page.locator("section").filter({
      has: page.getByRole("heading", { name: "Quiz A — questões autorais" }),
    });
    const questions = quiz.getByRole("group");

    await quiz.getByRole("button", { name: "Corrigir" }).click();
    await expect(quiz.getByRole("status")).toHaveText(/^Faltam responder as questões 1, 2/);
    await expect(questions.first().getByRole("radio").first()).toBeFocused();
    // a letra faz parte do nome da alternativa
    await expect(questions.first().getByRole("radio", { name: /^A\) / })).toHaveCount(1);

    for (const [i] of quizAnswers().entries()) await questions.nth(i).getByRole("radio").first().check({ force: true });
    await quiz.getByRole("button", { name: "Corrigir" }).click();
    await expect(quiz.getByText(/^Você acertou \d+ de \d+\.$/)).toBeFocused();
    await expect(quiz.getByRole("radio", { name: /\(correta\)/ })).toHaveCount(quizAnswers().length);

    await quiz.getByRole("button", { name: "Refazer" }).click();
    await expect(questions.first().getByRole("radio").first()).toBeFocused();
  });

  test("simulado: o foco segue para o título da prova, do resultado e dos simulados", async ({ page }) => {
    await startExam(page);
    await expect(page.getByRole("heading", { level: 1, name: /^Simulado A — questão 1 de \d+$/ })).toBeFocused();

    await page.getByRole("button", { name: "Finalizar" }).click();
    await page.getByRole("button", { name: "Sim, finalizar" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Resultado — Simulado A" })).toBeFocused();

    await page.getByRole("button", { name: "← Voltar aos simulados" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Simulados" })).toBeFocused();
  });

  test("no celular, as barras fixas não cobrem o controle focado na prova", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await startExam(page);
    const sheet = page.getByRole("button", { name: /^Folha de respostas/ });
    await page.getByRole("button", { name: "Revisar depois" }).focus();
    await page.keyboard.press("Tab");
    await expect(sheet).toBeFocused();

    const box = await sheet.boundingBox();
    const navTop = await page
      .getByRole("navigation", { name: "Principal" })
      .evaluate((nav) => nav.getBoundingClientRect().top);
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(navTop);
  });
});
