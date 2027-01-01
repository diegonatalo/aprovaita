import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations, expectNoHorizontalScroll } from "./axe";
import { markSeen, quizAnswers, TOPIC, TOPIC_PATH } from "./fixtures";

const AREA_PATHS = ["portugues", "matematica", "legislacao", "especificos"].map((area) => `/app/conteudo/${area}`);
/** Tópico sem questões da banca (aviso no lugar do Quiz B). */
const NO_EXAM_TOPIC_PATH = "/app/conteudo/legislacao/regimento-interno-camara";
/** Tópico com tabela mais larga que 320 px. */
const WIDE_TABLE_TOPIC_PATH = "/app/conteudo/legislacao/normas-camara-2025";

const PAGES = [
  { path: "/", heading: null },
  { path: "/privacidade", heading: null },
  { path: "/app", heading: null },
  { path: "/app/conteudo", heading: "O que vamos estudar hoje?" },
  { path: "/app/conteudo/especificos", heading: "Conhecimentos Específicos" },
  { path: TOPIC_PATH, heading: null },
  { path: NO_EXAM_TOPIC_PATH, heading: null },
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

    test("lista de tópicos com visto e dominado sem violações", async ({ page }) => {
      await markSeen(page);
      await page.goto(`/app/conteudo/${TOPIC.area}/porcentagem-juros-simples`);
      await page.getByRole("button", { name: "Marcar como dominado" }).click();
      await page.goto(`/app/conteudo/${TOPIC.area}`);
      const main = page.getByRole("main");
      await expect(main.getByText("Visto", { exact: true })).toBeVisible();
      await expect(main.getByText("Dominado", { exact: true })).toBeVisible();
      await expectNoA11yViolations(page);
    });

    test("resultado do simulado reduzido sem violações", async ({ page }) => {
      await startExam(page, "Simulado B — questões reais da banca");
      await page.getByRole("button", { name: "Finalizar" }).click();
      await page.getByRole("button", { name: "Sim, finalizar" }).click();
      await expect(page.getByText(/^Simulado reduzido/)).toBeVisible();
      await expectNoA11yViolations(page);
    });
  });
}

// Reflow (WCAG 1.4.10): a 320 px (zoom de 400%) nenhuma tela rola para o lado.
test.describe("320×640 sem rolagem horizontal", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const path of ["/", "/privacidade", "/termos", "/app", "/app/conteudo", ...AREA_PATHS, TOPIC_PATH, NO_EXAM_TOPIC_PATH, "/app/simulado", "/app/revisao", "/app/progresso"]) {
    test(path, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoHorizontalScroll(page);
    });
  }

  // O axe só cobra foco da caixa que rola de verdade, e a tabela só rola em tela estreita.
  test("a tabela que rola para o lado recebe o foco do teclado", async ({ page }) => {
    await page.goto(WIDE_TABLE_TOPIC_PATH);
    const tables = page.getByRole("region", { name: /^Tabela/ });
    await expect(tables.first()).toBeVisible();
    const wide = await tables.evaluateAll((all) => all.findIndex((el) => el.scrollWidth > el.clientWidth));
    expect(wide).toBeGreaterThanOrEqual(0);
    const table = tables.nth(wide);
    await expectNoA11yViolations(page);
    await table.focus();
    await expect(table).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => table.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  });

  test("prova do simulado", async ({ page }) => {
    await startExam(page);
    await expectNoHorizontalScroll(page);
  });

  test("histórico com muitas tentativas", async ({ page }) => {
    const attempts = Array.from({ length: 40 }, (_, i) => ({
      id: `A-${i}`,
      mockExam: "A",
      startedAt: new Date(Date.UTC(2026, 0, i + 1, 12)).toISOString(),
      seconds: 3600,
      order: [],
      answers: {},
      correct: 20,
      total: 40,
      score: 50,
      partial: false,
      qualified: true,
      byArea: {},
    }));
    const progress = JSON.stringify({ version: 2, topics: {}, quizzes: {}, mistakes: [], attempts });
    await page.addInitScript((text) => localStorage.setItem("aprovaita:progress:v1", text), progress);
    await page.goto("/app/simulado");
    await expect(page.getByRole("img", { name: "Evolução das notas" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});

const startExam = async (page: Page, name = "Simulado A — questões autorais") => {
  await page.goto("/app/simulado");
  await page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name }) })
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

  test("no celular, Próxima leva ao começo da questão nova", async ({ page }) => {
    // Tela baixa: a questão nunca cabe inteira, e o botão fica no pé da página.
    await page.setViewportSize({ width: 375, height: 560 });
    await startExam(page);
    const next = page.getByRole("button", { name: "Próxima" });
    await next.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await next.click();
    const heading = page.getByRole("heading", { level: 1, name: /^Simulado A — questão 2 de \d+$/ });
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("group").first()).toBeInViewport();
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
