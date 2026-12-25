// Service worker: deixa o app usável offline depois da 1ª visita (a qualquer página, até a landing).
//
// Três caches:
// - SHELL: as telas principais do app (`SHELL_PAGES`), o banco de questões (`/app/questoes`), ícone,
//   manifesto e os arquivos de `/_next/static/` que essas telas usam. Baixado no `install` e
//   atualizado a cada visita online; nunca passa pelo corte, então o essencial não some.
// - PAGES: HTML de outras páginas visitadas (tópicos, por exemplo). Corte nas MAX_PAGES mais antigas.
// - ASSETS: outros arquivos de `/_next/static/` e de `/landing/`. Corte nos MAX_ASSETS mais antigos.
//
// Só guarda HTML pedido como página (navegação ou o pedido do próprio SW sem cabeçalhos do roteador,
// conferindo o `content-type`); nunca respostas RSC (`?_rsc`, cabeçalho `RSC` ou `Next-Router-*`),
// que mudam a cada navegação e encheriam o cache. O app avisa o SW (`postMessage`) a cada tela aberta,
// inclusive pelo menu (que é RSC, não navegação), e o SW guarda o HTML dessa tela.
// Estratégias: `/_next/static/` (imutável) vem do cache primeiro; o resto, rede primeiro.
// Offline, só navegações caem na página `/app`; outros recursos falham normalmente.
// Mude VERSION para descartar caches antigos. Regras testadas em lib/service-worker.test.ts.
const VERSION = "v5";
const SHELL_CACHE = `aprovaita-shell-${VERSION}`;
const PAGES_CACHE = `aprovaita-pages-${VERSION}`;
const ASSETS_CACHE = `aprovaita-assets-${VERSION}`;
const MAX_PAGES = 60;
const MAX_ASSETS = 200;
const OFFLINE_FALLBACK = "/app";
const SHELL_PAGES = [
  "/app",
  "/app/conteudo",
  "/app/conteudo/portugues",
  "/app/conteudo/matematica",
  "/app/conteudo/legislacao",
  "/app/conteudo/especificos",
  "/app/simulado",
  "/app/revisao",
  "/app/progresso",
];
const SHELL_FILES = ["/app/questoes", "/icon.svg", "/manifest.webmanifest"];
const ASSET_PATTERN = /\/_next\/static\/[^"'\s)\\<>]+/g;

function isRscRequest(request) {
  const url = new URL(request.url);
  return (
    url.searchParams.has("_rsc") ||
    request.headers.has("RSC") ||
    request.headers.has("Next-Router-Prefetch") ||
    request.headers.has("Next-Router-State-Tree") ||
    request.headers.has("Next-Router-Segment-Prefetch")
  );
}

function isImmutableAsset(request) {
  return new URL(request.url).pathname.startsWith("/_next/static/");
}

function shouldCache(request, origin) {
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== origin || isRscRequest(request)) return false;
  if (request.mode === "navigate") return true;
  return isImmutableAsset(request) || url.pathname.startsWith("/landing/") || SHELL_FILES.includes(url.pathname);
}

function isHtml(response) {
  return (response.headers.get("content-type") || "").includes("text/html");
}

/** Resposta que pode ir para o cache como a página `path` (redirecionamentos e erros ficam de fora). */
function isStorablePage(response) {
  return response.ok && !response.redirected && isHtml(response);
}

/** Endereços de `/_next/static/` citados no HTML (scripts, CSS, fontes e chunks do payload RSC). */
function assetsOf(html) {
  return [...new Set(html.match(ASSET_PATTERN) || [])];
}

/** Caminho interno aceito no aviso do app: só páginas do próprio site, sem query nem outra origem. */
function pagePath(value, origin) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return null;
  const url = new URL(value, origin);
  return url.origin === origin ? url.pathname : null;
}

async function trimCache(cache, max) {
  const keys = await cache.keys();
  // `keys()` vem na ordem de inserção (regravar move para o fim): apaga as entradas mais antigas.
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)));
}

/** Põe em `cache` os arquivos de `/_next/static/` que faltam nele. Falhas são ignoradas. */
async function cacheAssets(cache, urls, { skipIfCachedAnywhere = false } = {}) {
  await Promise.all(
    urls.map(async (url) => {
      if (await (skipIfCachedAnywhere ? caches : cache).match(url)) return;
      try {
        // Já guardado em outro cache (ex.: ASSETS)? Copia de lá em vez de baixar de novo.
        const response = (await caches.match(url)) ?? (await fetch(url));
        if (response.ok) await cache.put(url, response);
      } catch {
        // offline ou arquivo de um deploy antigo: fica para a próxima visita
      }
    }),
  );
}

/** Remove do SHELL os arquivos estáticos que nenhuma tela principal guardada cita mais (deploys antigos). */
async function pruneShellAssets(cache) {
  const used = new Set();
  for (const path of SHELL_PAGES) {
    const page = await cache.match(path);
    if (page) for (const url of assetsOf(await page.text())) used.add(url);
  }
  const stale = (await cache.keys()).filter((k) => {
    const url = new URL(k.url);
    return url.pathname.startsWith("/_next/static/") && !used.has(url.pathname + url.search);
  });
  await Promise.all(stale.map((k) => cache.delete(k)));
}

// Gravações no SHELL uma de cada vez, para a limpeza de uma não apagar os arquivos que outra acabou de baixar.
let shellQueue = Promise.resolve();
function inShellQueue(task) {
  const run = shellQueue.then(task, task);
  shellQueue = run.catch(() => {});
  return run;
}

/** Guarda o HTML de `path` e os arquivos estáticos que ele usa. */
async function storePage(path, response) {
  const html = await response.clone().text();
  if (SHELL_PAGES.includes(path)) {
    await inShellQueue(async () => {
      const cache = await caches.open(SHELL_CACHE);
      await cache.put(path, response);
      await cacheAssets(cache, assetsOf(html));
      await pruneShellAssets(cache);
    });
  } else {
    const pages = await caches.open(PAGES_CACHE);
    await pages.put(path, response);
    await trimCache(pages, MAX_PAGES);
    const assets = await caches.open(ASSETS_CACHE);
    await cacheAssets(assets, assetsOf(html), { skipIfCachedAnywhere: true });
    await trimCache(assets, MAX_ASSETS);
  }
}

const pending = new Map();

/** Baixa e guarda a página `path` (uma vez por vez para cada endereço). */
function cachePage(path) {
  if (!pending.has(path)) {
    const task = fetch(path, { credentials: "same-origin" })
      .then((response) => (isStorablePage(response) ? storePage(path, response) : undefined))
      .catch(() => {})
      .finally(() => pending.delete(path));
    pending.set(path, task);
  }
  return pending.get(path);
}

async function storeResource(request, response) {
  const path = new URL(request.url).pathname;
  if (SHELL_FILES.includes(path)) {
    await (await caches.open(SHELL_CACHE)).put(path, response);
    return;
  }
  const cache = await caches.open(ASSETS_CACHE);
  await cache.put(request, response);
  await trimCache(cache, MAX_ASSETS);
}

async function handle(event) {
  const { request } = event;
  const path = new URL(request.url).pathname;
  const navigate = request.mode === "navigate";
  if (isImmutableAsset(request)) {
    const cached = await caches.match(request);
    if (cached) return cached;
  }
  try {
    const response = await fetch(request);
    if (navigate) {
      if (isStorablePage(response)) event.waitUntil(storePage(path, response.clone()).catch(() => {}));
    } else if (response.ok) {
      event.waitUntil(storeResource(request, response.clone()).catch(() => {}));
    }
    return response;
  } catch (error) {
    const cached = navigate ? await caches.match(path) : await caches.match(SHELL_FILES.includes(path) ? path : request);
    if (cached) return cached;
    if (navigate) {
      const fallback = await caches.match(OFFLINE_FALLBACK);
      if (fallback) return fallback;
    }
    throw error;
  }
}

async function cacheShellFile(cache, path) {
  try {
    const response = await fetch(path);
    if (response.ok) await cache.put(path, response);
  } catch {
    // offline: fica para a próxima visita
  }
}

/**
 * Baixa o que falta do que o app precisa offline: tudo, na instalação; depois, o que uma falha deixou
 * de fora ou o "Apagar todos os dados" removeu. Uma falha não impede o resto.
 */
async function fillShell() {
  const cache = await caches.open(SHELL_CACHE);
  const ifMissing = async (path, store) => ((await cache.match(path)) ? undefined : store(path));
  await Promise.all([
    ...SHELL_PAGES.map((path) => ifMissing(path, cachePage)),
    ...SHELL_FILES.map((path) => ifMissing(path, (file) => cacheShellFile(cache, file))),
  ]);
}

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(fillShell());
});

self.addEventListener("activate", (e) => {
  const current = [SHELL_CACHE, PAGES_CACHE, ASSETS_CACHE];
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => !current.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// O app avisa a cada tela aberta (inclusive pelo menu); o SW guarda o HTML dela para usar offline
// e completa as telas principais que faltarem.
self.addEventListener("message", (e) => {
  const path = e.data && e.data.type === "page-view" ? pagePath(e.data.path, self.location.origin) : null;
  if (path) e.waitUntil(cachePage(path).then(fillShell));
});

self.addEventListener("fetch", (e) => {
  if (!shouldCache(e.request, self.location.origin)) return;
  e.respondWith(handle(e));
});
