// Testa as regras de public/sw.js (o arquivo servido de verdade, carregado num contexto isolado).
// Ele fica em public/ porque o navegador o baixa como está; o teste mora aqui para não ser publicado.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

const ORIGIN = "https://aprovaita.example";
const SOURCE = fs.readFileSync(path.join(process.cwd(), "public", "sw.js"), "utf8");

type FakeRequest = { url: string; method: string; mode: string; headers: Headers };
type FetchEvent = { request: FakeRequest; respondWith: (p: Promise<Response>) => void };

const request = (
  pathname: string,
  { mode = "cors", method = "GET", headers = {} as Record<string, string> } = {},
): FakeRequest => ({
  url: pathname.startsWith("http") ? pathname : `${ORIGIN}${pathname}`,
  method,
  mode,
  headers: new Headers(headers),
});

const keyOf = (r: FakeRequest | string) => (typeof r === "string" ? new URL(r, ORIGIN).href : r.url);

const loadWorker = (fetchImpl: (r: FakeRequest) => Promise<Response>, stored: string[] = []) => {
  const entries = new Map<string, Response>(stored.map((url) => [keyOf(url), new Response(`cached ${url}`)]));
  const cache = {
    put: vi.fn(async (r: FakeRequest, res: Response) => void entries.set(keyOf(r), res)),
    keys: async () => [...entries.keys()],
    delete: async (k: string) => entries.delete(k),
  };
  const listeners: Record<string, (e: FetchEvent) => void> = {};
  const context = vm.createContext({
    URL,
    fetch: vi.fn(fetchImpl),
    caches: {
      open: async () => cache,
      match: async (r: FakeRequest | string) => entries.get(keyOf(r))?.clone(),
      keys: async () => [],
    },
    self: {
      location: { origin: ORIGIN },
      addEventListener: (type: string, fn: (e: FetchEvent) => void) => (listeners[type] = fn),
    },
  });
  vm.runInContext(SOURCE, context);
  const shouldCache = context.shouldCache as (r: FakeRequest, origin: string) => boolean;
  const dispatch = (r: FakeRequest) => {
    let result: Promise<Response> | undefined;
    listeners.fetch({ request: r, respondWith: (p) => (result = p) });
    return result;
  };
  return { shouldCache, dispatch, entries, cache, maxEntries: vm.runInContext("MAX_ENTRIES", context) as number };
};

const offline = () => Promise.reject(new TypeError("Failed to fetch"));
const online = () => Promise.resolve(new Response("fresh"));

describe("service worker: o que entra no cache", () => {
  const { shouldCache } = loadWorker(online);

  it("guarda navegações e arquivos estáticos do app", () => {
    expect(shouldCache(request("/app/simulado", { mode: "navigate" }), ORIGIN)).toBe(true);
    expect(shouldCache(request("/_next/static/chunks/app.js"), ORIGIN)).toBe(true);
    expect(shouldCache(request("/landing/inicio.webp"), ORIGIN)).toBe(true);
    expect(shouldCache(request("/icon.svg"), ORIGIN)).toBe(true);
    expect(shouldCache(request("/manifest.webmanifest"), ORIGIN)).toBe(true);
    expect(shouldCache(request("/app/questoes"), ORIGIN)).toBe(true);
  });

  it("nunca guarda respostas RSC, nem pela URL nem pelos cabeçalhos do roteador", () => {
    expect(shouldCache(request("/app/estudar?_rsc=abc123"), ORIGIN)).toBe(false);
    expect(shouldCache(request("/app/estudar?_rsc=abc123", { mode: "navigate" }), ORIGIN)).toBe(false);
    expect(shouldCache(request("/app/estudar", { headers: { RSC: "1" } }), ORIGIN)).toBe(false);
    expect(shouldCache(request("/app", { headers: { "Next-Router-Prefetch": "1" } }), ORIGIN)).toBe(false);
    expect(shouldCache(request("/app", { headers: { "Next-Router-State-Tree": "x" } }), ORIGIN)).toBe(false);
  });

  it("ignora outros métodos, outras origens e recursos que não são do app", () => {
    expect(shouldCache(request("/app", { mode: "navigate", method: "POST" }), ORIGIN)).toBe(false);
    expect(shouldCache(request("https://outro.example/_next/static/a.js"), ORIGIN)).toBe(false);
    expect(shouldCache(request("/_next/image?url=x"), ORIGIN)).toBe(false);
    expect(shouldCache(request("/api/qualquer"), ORIGIN)).toBe(false);
  });
});

describe("service worker: respostas", () => {
  it("não intercepta requisições RSC", () => {
    const { dispatch } = loadWorker(online);
    expect(dispatch(request("/app?_rsc=1"))).toBeUndefined();
  });

  it("offline, uma navegação sem cache cai na página /app", async () => {
    const { dispatch } = loadWorker(offline, ["/app"]);
    const res = await dispatch(request("/app/topico/novo", { mode: "navigate" }));
    expect(await res?.text()).toBe("cached /app");
  });

  it("offline, um recurso que não é navegação falha em vez de receber o HTML de /app", async () => {
    const { dispatch } = loadWorker(offline, ["/app"]);
    await expect(dispatch(request("/landing/nao-guardado.webp"))).rejects.toThrow("Failed to fetch");
  });

  it("offline, devolve a cópia guardada do próprio recurso", async () => {
    const { dispatch } = loadWorker(offline, ["/app", "/app/estudar"]);
    const res = await dispatch(request("/app/estudar", { mode: "navigate" }));
    expect(await res?.text()).toBe("cached /app/estudar");
  });

  it("offline, o banco de questões vem da cópia guardada (simulado e revisão sem rede)", async () => {
    const { dispatch } = loadWorker(offline, ["/app/questoes"]);
    const res = await dispatch(request("/app/questoes"));
    expect(await res?.text()).toBe("cached /app/questoes");
  });

  it("online, o banco de questões vem da rede e atualiza a cópia", async () => {
    const { dispatch, entries } = loadWorker(online, ["/app/questoes"]);
    const res = await dispatch(request("/app/questoes"));
    expect(await res?.text()).toBe("fresh");
    expect(await entries.get(`${ORIGIN}/app/questoes`)?.text()).toBe("fresh");
  });

  it("serve /_next/static/ do cache sem ir à rede", async () => {
    const fetchImpl = vi.fn(online);
    const { dispatch } = loadWorker(fetchImpl, ["/_next/static/a.js"]);
    const res = await dispatch(request("/_next/static/a.js"));
    expect(await res?.text()).toBe("cached /_next/static/a.js");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("limita o cache, descartando as entradas mais antigas", async () => {
    const { dispatch, entries, maxEntries } = loadWorker(online);
    for (let i = 0; i < maxEntries + 5; i++) await dispatch(request(`/app/p${i}`, { mode: "navigate" }));
    expect(entries.size).toBe(maxEntries);
    expect(entries.has(`${ORIGIN}/app/p0`)).toBe(false);
    expect(entries.has(`${ORIGIN}/app/p${maxEntries + 4}`)).toBe(true);
  });
});
