import { afterEach, describe, expect, it, vi } from "vitest";

describe("SITE_URL", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  // o valor padrão muda em cada projeto: aqui basta ser um endereço que o layout aceite
  it.each(["", undefined])("com NEXT_PUBLIC_SITE_URL=%j, usa o endereço padrão", async (value) => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", value);
    vi.resetModules();
    expect((await import("@/lib/site")).SITE_URL).toMatch(/^https?:\/\/[^/]+$/);
  });

  it("com um domínio próprio, tira a barra do fim", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://exemplo.test/");
    vi.resetModules();
    expect((await import("@/lib/site")).SITE_URL).toBe("https://exemplo.test");
  });
});
