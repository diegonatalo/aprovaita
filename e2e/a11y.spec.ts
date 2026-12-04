import { expect, test } from "@playwright/test";
import { expectNoA11yViolations } from "./axe";
import { TOPIC_PATH } from "./fixtures";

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
