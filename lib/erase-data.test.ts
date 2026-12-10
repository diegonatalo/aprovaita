import { describe, expect, it, vi } from "vitest";
import { appCaches, eraseAllData } from "@/lib/erase-data";
import { STORAGE_KEYS } from "@/lib/storage-keys";

describe("appCaches", () => {
  it("fica só com os caches do aprovaita", () => {
    expect(appCaches(["aprovaita-shell-v5", "fitlog-pages-v1", "aprovaita-pages-v5"])).toEqual([
      "aprovaita-shell-v5",
      "aprovaita-pages-v5",
    ]);
  });
});

describe("eraseAllData", () => {
  it("remove todas as chaves do app e os caches do service worker", async () => {
    const storage = { removeItem: vi.fn((key: string) => void key) };
    const caches = {
      keys: vi.fn(async () => ["aprovaita-shell-v5", "aprovaita-assets-v5", "outro-app"]),
      delete: vi.fn(async (name: string) => Boolean(name)),
    };
    await eraseAllData({ storage, caches });

    expect(storage.removeItem.mock.calls.map(([key]) => key).sort()).toEqual(Object.values(STORAGE_KEYS).sort());
    expect(caches.delete.mock.calls.map(([name]) => name)).toEqual(["aprovaita-shell-v5", "aprovaita-assets-v5"]);
  });

  it("funciona sem Cache Storage", async () => {
    const storage = { removeItem: vi.fn() };
    await eraseAllData({ storage });
    expect(storage.removeItem).toHaveBeenCalledTimes(Object.values(STORAGE_KEYS).length);
  });
});
