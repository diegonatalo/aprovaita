import { expect, test } from "@playwright/test";
import { markSeen, quizAnswers, TOPIC, TOPIC_PATH } from "./fixtures";

test("marca o tópico como visto e mostra isso na lista da área", async ({ page }) => {
  await markSeen(page);
  const title = (await page.getByRole("heading", { level: 1 }).textContent())?.trim() ?? "";

  await page.reload();
  await expect(page.getByRole("button", { name: "Marcar como visto" })).toHaveAttribute("aria-pressed", "true");

  await page.goto(`/app/conteudo/${TOPIC.area}`);
  await expect(page.getByRole("link", { name: new RegExp(title) })).toContainText("Visto");
});

test("corrige o quiz e manda a questão errada para o caderno de erros", async ({ page }) => {
  const answers = quizAnswers();
  await page.goto(TOPIC_PATH);
  const quiz = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Quiz A — questões autorais" }),
  });

  const questions = quiz.getByRole("group");
  await expect(questions).toHaveCount(answers.length);
  for (const [i, key] of answers.entries()) {
    // Erra só a primeira questão.
    const choice = i === 0 ? (key + 1) % 4 : key;
    await questions.nth(i).getByRole("radio").nth(choice).check({ force: true });
  }
  await quiz.getByRole("button", { name: "Corrigir" }).click();
  await expect(quiz.getByText(`Você acertou ${answers.length - 1} de ${answers.length}.`)).toBeVisible();

  await page.reload();
  await expect(page.getByText(`Último resultado: ${answers.length - 1}/${answers.length}`)).toBeVisible();

  await page.goto("/app/revisao");
  await expect(page.getByText("1 questão(ões) errada(s).")).toBeVisible();
});

test("um simulado em andamento sobrevive a recarregar a página", async ({ page }) => {
  await page.goto("/app/simulado");
  await page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Simulado A — questões autorais" }) })
    .getByRole("button", { name: /^Iniciar/ })
    .click();
  await expect(page.getByRole("button", { name: "Finalizar" })).toBeVisible();
  await page.getByRole("group").first().getByRole("radio").first().check({ force: true });

  await page.reload();
  await expect(page.getByRole("heading", { name: "Prova em andamento" })).toBeVisible();
  await expect(page.getByText(/1\/\d+ respondidas/)).toBeVisible();

  await page.getByRole("button", { name: "Retomar" }).click();
  await page.getByRole("button", { name: "Finalizar" }).click();
  await page.getByRole("button", { name: "Sim, finalizar" }).click();
  await expect(page.getByRole("heading", { name: /^Resultado — Simulado A/ })).toBeVisible();
});

test("sair do simulado pelo menu para o relógio, e a prova volta pausada", async ({ page }) => {
  await page.goto("/app/simulado");
  await page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Simulado A — questões autorais" }) })
    .getByRole("button", { name: /^Iniciar/ })
    .click();
  await expect(page.getByRole("timer")).toBeVisible();

  const menu = page.getByRole("navigation", { name: "Principal" });
  await menu.getByRole("link", { name: "Progresso" }).click();
  await expect(page).toHaveURL(/\/app\/progresso$/);
  await menu.getByRole("link", { name: "Simulado" }).click();
  await expect(page.getByText("Prova pausada")).toBeVisible();

  const stopped = await page.getByRole("timer").textContent();
  await page.waitForTimeout(1500);
  await expect(page.getByRole("timer")).toHaveText(stopped!);
  await page.getByRole("button", { name: "Continuar" }).first().click();
  await expect(page.getByRole("timer")).not.toHaveText(stopped!);
});

test("a confirmação de finalizar recebe o foco e fecha com Esc", async ({ page }) => {
  await page.goto("/app/simulado");
  await page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Simulado A — questões autorais" }) })
    .getByRole("button", { name: /^Iniciar/ })
    .click();
  const finish = page.getByRole("button", { name: "Finalizar" });
  await finish.click();
  await expect(page.getByRole("alertdialog", { name: "Confirmar finalização" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Voltar à prova" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Sim, finalizar" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(finish).toBeFocused();
});

test("a mesma prova em duas abas grava uma tentativa só", async ({ page, context }) => {
  await page.goto("/app/simulado");
  await page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Simulado A — questões autorais" }) })
    .getByRole("button", { name: /^Iniciar/ })
    .click();
  await expect(page.getByRole("button", { name: "Finalizar" })).toBeVisible();

  const other = await context.newPage();
  await other.goto("/app/simulado");
  await other.getByRole("button", { name: "Retomar" }).click();
  await expect(other.getByRole("button", { name: "Finalizar" })).toBeVisible();

  await page.getByRole("button", { name: "Finalizar" }).click();
  await page.getByRole("button", { name: "Sim, finalizar" }).click();
  await expect(page.getByRole("heading", { name: /^Resultado — Simulado A/ })).toBeVisible();

  await expect(other.getByRole("heading", { name: "Prova encerrada em outra aba" })).toBeVisible();
  await other.getByRole("button", { name: "Voltar aos simulados" }).click();
  await expect(other.getByRole("heading", { name: "Prova em andamento" })).toHaveCount(0);
  await expect(other.getByRole("button", { name: "Ver" })).toHaveCount(1);

  await other.reload();
  await expect(other.getByRole("button", { name: "Ver" })).toHaveCount(1);
  await other.close();
});

test("respostas dadas na mesma prova em duas abas ficam todas salvas", async ({ page, context }) => {
  await page.goto("/app/simulado");
  await page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Simulado A — questões autorais" }) })
    .getByRole("button", { name: /^Iniciar/ })
    .click();
  await expect(page.getByRole("button", { name: "Finalizar" })).toBeVisible();

  const other = await context.newPage();
  await other.goto("/app/simulado");
  await other.getByRole("button", { name: "Retomar" }).click();
  await other.getByRole("button", { name: "Próxima" }).click();
  await other.getByRole("group").first().getByRole("radio").nth(1).check({ force: true });
  await expect(page.getByText(/1\/\d+ respondidas/)).toBeVisible();

  await page.getByRole("group").first().getByRole("radio").first().check({ force: true });
  await expect(page.getByText(/2\/\d+ respondidas/)).toBeVisible();
  await expect(other.getByText(/2\/\d+ respondidas/)).toBeVisible();
  await other.close();

  await page.reload();
  await expect(page.getByText(/2\/\d+ respondidas/)).toBeVisible();
});

test("refazer um erro marca o rádio mesmo com o quiz do tópico escondido no DOM", async ({ page }) => {
  const answers = quizAnswers();
  await page.goto(TOPIC_PATH);
  const quiz = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Quiz A — questões autorais" }),
  });
  const questions = quiz.getByRole("group");
  await expect(questions).toHaveCount(answers.length);
  for (const [i, key] of answers.entries()) {
    const choice = i === 0 ? (key + 1) % 4 : key;
    await questions.nth(i).getByRole("radio").nth(choice).check({ force: true });
  }
  await quiz.getByRole("button", { name: "Corrigir" }).click();

  // Navegação pelo menu (sem recarregar): a tela do tópico continua montada e escondida.
  await page.getByRole("link", { name: /^(Caderno de erros|Erros)$/ }).first().click();
  await page.getByRole("button", { name: /^Refazer só os erros/ }).click();
  await expect(page.getByRole("heading", { name: "Refazer erros" })).toBeVisible();

  // A mesma alternativa que ficou marcada no quiz escondido.
  const radio = page.getByRole("group").first().getByRole("radio").nth((answers[0] + 1) % 4);
  await radio.check({ force: true });
  await expect(radio).toBeChecked();
});
