// Service worker: deixa o site usável offline depois da 1ª visita.
// Guarda só páginas (navegações), arquivos estáticos e o banco de questões
// (`/app/questoes`, que simulado e revisão baixam à parte); nunca respostas RSC (`?_rsc`,
// cabeçalho `RSC` ou `Next-Router-*`), que mudam a cada navegação e encheriam o cache.
// Estratégias: `/_next/static/` (imutável) vem do cache primeiro; o resto, rede primeiro.
// Offline, só navegações caem na página `/app`; outros recursos falham normalmente.
// Mude VERSION para descartar caches antigos. Regras testadas em lib/service-worker.test.ts.
const VERSION = "v4";
const CACHE = `aprova-ita-${VERSION}`;
const MAX_ENTRIES = 80;
const OFFLINE_FALLBACK = "/app";
const STATIC_FILES = ["/icon.svg", "/manifest.webmanifest", "/app/questoes"];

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
  return (
    isImmutableAsset(request) || url.pathname.startsWith("/landing/") || STATIC_FILES.includes(url.pathname)
  );
}

async function trimCache(cache) {
  const keys = await cache.keys();
  // `keys()` vem na ordem de inserção: apaga as entradas mais antigas.
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ENTRIES)).map((k) => cache.delete(k)));
}

async function store(request, response) {
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
  await trimCache(cache);
}

async function handle(request) {
  if (isImmutableAsset(request)) {
    const cached = await caches.match(request);
    if (cached) return cached;
  }
  try {
    const response = await fetch(request);
    if (response.ok) await store(request, response.clone());
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.mode === "navigate") {
      const fallback = await caches.match(OFFLINE_FALLBACK);
      if (fallback) return fallback;
    }
    throw error;
  }
}

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  if (!shouldCache(e.request, self.location.origin)) return;
  e.respondWith(handle(e.request));
});
