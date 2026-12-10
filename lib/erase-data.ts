import { STORAGE_KEYS } from "@/lib/storage-keys";

/** Prefixo dos caches do service worker (`public/sw.js`). */
export const CACHE_PREFIX = "aprovaita-";

/** Só os caches deste app: em `localhost`, outros projetos dividem o mesmo Cache Storage. */
export const appCaches = (names: string[]) => names.filter((name) => name.startsWith(CACHE_PREFIX));

type EraseTargets = {
  storage: Pick<Storage, "removeItem">;
  /** Ausente em navegadores sem Cache Storage (ou fora de HTTPS). */
  caches?: Pick<CacheStorage, "keys" | "delete">;
};

/** Apaga tudo o que o app guarda no navegador: as chaves do `localStorage` e a cópia offline. */
export const eraseAllData = async ({ storage, caches }: EraseTargets) => {
  for (const key of Object.values(STORAGE_KEYS)) storage.removeItem(key);
  if (!caches) return;
  for (const name of appCaches(await caches.keys())) await caches.delete(name);
};
