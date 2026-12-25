// Testa as regras de public/sw.js (o arquivo servido de verdade, carregado num contexto isolado).
// Ele fica em public/ porque o navegador o baixa como está; o teste mora aqui para não ser publicado.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

const ORIGIN = "https://aprovaita.example";
const SOURCE = fs.readFileSync(path.join(process.cwd(), "public", "sw.js"), "utf8");

type FakeRequest = { url: string; method: string; mode: string; headers: Headers };
type Key = FakeRequest | string | { url: string };
type ExtendableEvent = { waitUntil: (p: Promise<unknown>) => void };
type FetchEvent = ExtendableEvent & { request: FakeRequest; respondWith: (p: Promise<Response>) => void };
type MessageEvent = ExtendableEvent & { data: unknown };
type Listener = (e: FetchEvent & MessageEvent) => void;

const request = (
  pathname: string,
  { mode = "cors", method = "GET", headers = {} as Record<string, string> } = {},
): FakeRequest => ({
  url: pathname.startsWith("http") ? pathname : `${ORIGIN}${pathname}`,
  method,
  mode,
  headers: new Headers(headers),
});

const keyOf = (r: Key) => (typeof r === "string" ? new URL(r, ORIGIN).href : r.url);
const html = (body: string) => new Response(body, { headers: { "content-type": "text/html; charset=utf-8" } });
const page = (name: string, assets: string[] = []) =>
  `<html><body>${name}${assets.map((a) => `<script src="${a}"></script>`).join("")}</body></html>`;

/** Rede de mentira: HTML das páginas, JSON do banco e texto para o resto. */
const site =
  (pages: Record<string, string[]> = {}) =>
  (r: Key) => {
    const { pathname } = new URL(keyOf(r));
    if (pathname === "/app/questoes") return Promise.resolve(Response.json([{ id: "Q1" }]));
    if (pathname.startsWith("/_next/") || pathname.includes(".")) return Promise.resolve(new Response(`file ${pathname}`));
    return Promise.resolve(html(page(pathname, pages[pathname] ?? [])));
  };
const offline = () => Promise.reject(new TypeError("Failed to fetch"));

const loadWorker = (fetchImpl: (r: Key) => Promise<Response>, stored: Record<string, Record<string, Response>> = {}) => {
  const stores = new Map<string, Map<string, Response>>();
  const open = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const entries = stores.get(name)!;
    return {
      put: async (r: Key, res: Response) => {
        // Como no navegador: regravar move a entrada para o fim da ordem de `keys()`.
        entries.delete(keyOf(r));
        entries.set(keyOf(r), res);
      },
      match: async (r: Key) => entries.get(keyOf(r))?.clone(),
      keys: async () => [...entries.keys()].map((url) => ({ url })),
      delete: async (r: Key) => entries.delete(keyOf(r)),
    };
  };
  const fetchMock = vi.fn(fetchImpl);
  const listeners: Record<string, Listener> = {};
  const context = vm.createContext({
    URL,
    Set,
    Map,
    Promise,
    fetch: fetchMock,
    caches: {
      open: async (name: string) => open(name),
      match: async (r: Key) => {
        for (const entries of stores.values()) {
          const hit = entries.get(keyOf(r));
          if (hit) return hit.clone();
        }
      },
      keys: async () => [...stores.keys()],
      delete: async (name: string) => stores.delete(name),
    },
    self: {
      location: { origin: ORIGIN },
      addEventListener: (type: string, fn: Listener) => (listeners[type] = fn),
      skipWaiting: () => {},
      clients: { claim: async () => {} },
    },
  });
  vm.runInContext(SOURCE, context);
  const constant = <T,>(name: string) => vm.runInContext(name, context) as T;
  const names = {
    shell: constant<string>("SHELL_CACHE"),
    pages: constant<string>("PAGES_CACHE"),
    assets: constant<string>("ASSETS_CACHE"),
  };
  for (const [name, entries] of Object.entries(stored)) {
    const real = names[name as keyof typeof names] ?? name;
    stores.set(real, new Map(Object.entries(entries).map(([url, res]) => [keyOf(url), res])));
  }

  /** Dispara um evento e espera tudo o que ele pediu para esperar (`waitUntil`). */
  const fire = async (type: string, extra: Record<string, unknown> = {}) => {
    const waits: Promise<unknown>[] = [];
    let response: Promise<Response> | undefined;
    listeners[type]({
      ...extra,
      waitUntil: (p: Promise<unknown>) => waits.push(p),
      respondWith: (p: Promise<Response>) => (response = p),
    } as unknown as FetchEvent & MessageEvent);
    const result = await response?.catch((error: unknown) => error);
    // `waitUntil` pode ser chamado durante a resposta: espera em rodadas até não sobrar nada.
    for (let done = 0; done < waits.length; done++) await waits[done];
    return result;
  };
  const dispatch = async (r: FakeRequest) => {
    const result = await fire("fetch", { request: r });
    if (result instanceof Error) throw result;
    return result as Response | undefined;
  };
  const has = (cache: keyof typeof names, url: string) => stores.get(names[cache])?.has(keyOf(url)) ?? false;
  const size = (cache: keyof typeof names) => stores.get(names[cache])?.size ?? 0;

  return {
    shouldCache: context.shouldCache as (r: FakeRequest, origin: string) => boolean,
    fire,
    dispatch,
    has,
    size,
    stores,
    names,
    fetchMock,
    shellPages: constant<string[]>("SHELL_PAGES"),
    maxPages: constant<number>("MAX_PAGES"),
  };
};

describe("service worker: o que intercepta", () => {
  const { shouldCache } = loadWorker(site());

  it("intercepta navegações, arquivos estáticos e o banco de questões", () => {
    expect(shouldCache(request("/app/simulado", { mode: "navigate" }), ORIGIN)).toBe(true);
    expect(shouldCache(request("/_next/static/chunks/app.js"), ORIGIN)).toBe(true);
    expect(shouldCache(request("/landing/inicio.webp"), ORIGIN)).toBe(true);
    expect(shouldCache(request("/icon.svg"), ORIGIN)).toBe(true);
    expect(shouldCache(request("/manifest.webmanifest"), ORIGIN)).toBe(true);
    expect(shouldCache(request("/app/questoes"), ORIGIN)).toBe(true);
  });

  it("nunca intercepta respostas RSC, nem pela URL nem pelos cabeçalhos do roteador", () => {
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
    // `/app` pedido fora de uma navegação (fetch comum) não recebe o HTML guardado
    expect(shouldCache(request("/app"), ORIGIN)).toBe(false);
  });

  it("não intercepta requisições RSC", async () => {
    const { dispatch } = loadWorker(site());
    expect(await dispatch(request("/app?_rsc=1"))).toBeUndefined();
  });
});

describe("service worker: pré-cache na instalação", () => {
  it("guarda as telas principais, o banco de questões e os arquivos estáticos que elas usam", async () => {
    const worker = loadWorker(site({ "/app/simulado": ["/_next/static/chunks/simulado.js"] }));
    await worker.fire("install");
    for (const p of [...worker.shellPages, "/app/questoes", "/icon.svg", "/manifest.webmanifest"]) {
      expect(worker.has("shell", p), p).toBe(true);
    }
    expect(worker.shellPages).toEqual(
      expect.arrayContaining(["/app", "/app/conteudo", "/app/simulado", "/app/revisao", "/app/progresso"]),
    );
    expect(worker.has("shell", "/_next/static/chunks/simulado.js")).toBe(true);
  });

  it("offline na instalação, não falha (as telas ficam para a próxima visita)", async () => {
    const worker = loadWorker(offline);
    await expect(worker.fire("install")).resolves.toBeUndefined();
    expect(worker.size("shell")).toBe(0);
  });

  it("não guarda como página uma resposta que não é HTML, um erro ou um redirecionamento", async () => {
    const worker = loadWorker((r) => {
      const { pathname } = new URL(keyOf(r));
      if (pathname === "/app/revisao") return Promise.resolve(new Response("erro", { status: 500 }));
      if (pathname === "/app/progresso") return Promise.resolve(Response.json({ rsc: true }));
      if (pathname === "/app/simulado") {
        const res = html("outra");
        Object.defineProperty(res, "redirected", { value: true });
        return Promise.resolve(res);
      }
      return site()(r);
    });
    await worker.fire("install");
    expect(worker.has("shell", "/app")).toBe(true);
    expect(worker.has("shell", "/app/revisao")).toBe(false);
    expect(worker.has("shell", "/app/progresso")).toBe(false);
    expect(worker.has("shell", "/app/simulado")).toBe(false);
  });
});

describe("service worker: telas abertas pelo menu", () => {
  it("guarda o HTML (e os arquivos dele) da tela que o app avisa ter aberto", async () => {
    const worker = loadWorker(site({ "/app/conteudo/matematica/porcentagem": ["/_next/static/chunks/topico.js"] }));
    await worker.fire("message", { data: { type: "page-view", path: "/app/conteudo/matematica/porcentagem" } });
    expect(worker.has("pages", "/app/conteudo/matematica/porcentagem")).toBe(true);
    expect(worker.has("assets", "/_next/static/chunks/topico.js")).toBe(true);
    // o pedido é de página comum, sem cabeçalhos do roteador: a resposta é HTML, nunca RSC
    expect(worker.fetchMock).toHaveBeenCalledWith("/app/conteudo/matematica/porcentagem", expect.anything());
  });

  it("completa as telas principais que faltam, por exemplo depois de apagar todos os dados", async () => {
    const worker = loadWorker(site());
    await worker.fire("install");
    worker.stores.clear();
    await worker.fire("message", { data: { type: "page-view", path: "/app/conteudo/matematica/porcentagem" } });
    for (const p of [...worker.shellPages, "/app/questoes", "/icon.svg"]) expect(worker.has("shell", p), p).toBe(true);

    // Com tudo guardado, a tela seguinte só baixa a si mesma.
    worker.fetchMock.mockClear();
    await worker.fire("message", { data: { type: "page-view", path: "/app/conteudo/portugues/crase" } });
    expect(worker.fetchMock.mock.calls.map(([r]) => r)).toEqual(["/app/conteudo/portugues/crase"]);
  });

  it("ignora avisos com endereço de outra origem ou fora do formato", async () => {
    const worker = loadWorker(site());
    for (const data of [
      { type: "page-view", path: "https://outro.example/x" },
      { type: "page-view", path: "//outro.example/x" },
      { type: "page-view", path: 42 },
      { type: "outro", path: "/app" },
      null,
    ]) {
      await worker.fire("message", { data });
    }
    expect(worker.fetchMock).not.toHaveBeenCalled();
  });

  it("descarta a query do endereço avisado", async () => {
    const worker = loadWorker(site());
    await worker.fire("message", { data: { type: "page-view", path: "/app/revisao?x=1" } });
    expect(worker.has("shell", "/app/revisao")).toBe(true);
    expect(worker.has("shell", "/app/revisao?x=1")).toBe(false);
  });
});

describe("service worker: respostas offline", () => {
  it("navegação para uma tela pré-carregada devolve a cópia dela", async () => {
    const worker = loadWorker(site());
    await worker.fire("install");
    worker.fetchMock.mockImplementation(offline);
    const res = await worker.dispatch(request("/app/simulado", { mode: "navigate" }));
    expect(await res?.text()).toContain("/app/simulado");
  });

  it("navegação sem cópia cai na página /app", async () => {
    const { dispatch } = loadWorker(offline, { shell: { "/app": html("cached /app") } });
    const res = await dispatch(request("/app/topico/novo", { mode: "navigate" }));
    expect(await res?.text()).toBe("cached /app");
  });

  it("um recurso que não é navegação falha em vez de receber o HTML de /app", async () => {
    const { dispatch } = loadWorker(offline, { shell: { "/app": html("cached /app") } });
    await expect(dispatch(request("/landing/nao-guardado.webp"))).rejects.toThrow("Failed to fetch");
  });

  it("o banco de questões vem da cópia guardada (simulado e revisão sem rede)", async () => {
    const { dispatch } = loadWorker(offline, { shell: { "/app/questoes": new Response("cached bank") } });
    const res = await dispatch(request("/app/questoes"));
    expect(await res?.text()).toBe("cached bank");
  });
});

describe("service worker: respostas online", () => {
  it("o banco de questões vem da rede e atualiza a cópia", async () => {
    const worker = loadWorker(site(), { shell: { "/app/questoes": new Response("old") } });
    const res = await worker.dispatch(request("/app/questoes"));
    expect(await res?.json()).toEqual([{ id: "Q1" }]);
    const stored = worker.stores.get(worker.names.shell)?.get(keyOf("/app/questoes"));
    expect(await stored?.json()).toEqual([{ id: "Q1" }]);
  });

  it("serve /_next/static/ do cache sem ir à rede", async () => {
    const worker = loadWorker(site(), { shell: { "/_next/static/a.js": new Response("cached a") } });
    const res = await worker.dispatch(request("/_next/static/a.js"));
    expect(await res?.text()).toBe("cached a");
    expect(worker.fetchMock).not.toHaveBeenCalled();
  });

  it("uma navegação guarda o HTML pelo caminho, sem a query", async () => {
    const worker = loadWorker(site());
    await worker.dispatch(request("/app/conteudo/portugues/crase?de=menu", { mode: "navigate" }));
    expect(worker.has("pages", "/app/conteudo/portugues/crase")).toBe(true);
    expect(worker.size("pages")).toBe(1);
  });

  it("ao atualizar uma tela principal, apaga do SHELL os arquivos que nenhuma tela usa mais", async () => {
    let chunk = "/_next/static/chunks/old.js";
    const worker = loadWorker((r) => site({ "/app/simulado": [chunk] })(r));
    await worker.fire("install");
    expect(worker.has("shell", "/_next/static/chunks/old.js")).toBe(true);
    chunk = "/_next/static/chunks/new.js"; // novo deploy
    await worker.dispatch(request("/app/simulado", { mode: "navigate" }));
    expect(worker.has("shell", "/_next/static/chunks/new.js")).toBe(true);
    expect(worker.has("shell", "/_next/static/chunks/old.js")).toBe(false);
  });
});

describe("service worker: limite do cache", () => {
  it("descarta as páginas mais antigas, mas nunca as telas principais nem o banco", async () => {
    const worker = loadWorker(site());
    await worker.fire("install");
    for (let i = 0; i < worker.maxPages + 5; i++) {
      await worker.dispatch(request(`/app/p${i}`, { mode: "navigate" }));
    }
    expect(worker.size("pages")).toBe(worker.maxPages);
    expect(worker.has("pages", "/app/p0")).toBe(false);
    expect(worker.has("pages", `/app/p${worker.maxPages + 4}`)).toBe(true);
    for (const p of [...worker.shellPages, "/app/questoes"]) expect(worker.has("shell", p), p).toBe(true);
  });

  it("na ativação, apaga os caches de versões antigas", async () => {
    const worker = loadWorker(site(), { "aprovaita-v4": { "/app": html("velho") } });
    await worker.fire("install");
    await worker.fire("activate");
    expect([...worker.stores.keys()].sort()).toEqual(
      [worker.names.assets, worker.names.pages, worker.names.shell].filter((n) => worker.stores.has(n)).sort(),
    );
    expect(worker.stores.has("aprovaita-v4")).toBe(false);
  });
});
