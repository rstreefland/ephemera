import { SEED_ID_PATTERN } from "./entropy.ts";
import type {
  EntropyPool,
  Env,
  EphemeralPageRecord,
  FossilRecord,
  FossilSummary,
  GlobalStats,
  KvNamespaceLike,
} from "./types.ts";

const KEY_INCARNATION_COUNT = "meta:incarnation_count";
const KEY_MUSEUM_INDEX = "museum:index";
const KEY_POOL_CURRENT = "pool:current";
const KEY_FOSSIL_PREFIX = "fossil:";
const KEY_EPHEMERAL_PREFIX = "ephemeral:";

const MAX_MUSEUM_INDEX = 100;
const EPHEMERAL_TTL_SECONDS = 60 * 60; // 1 hour window to fossilize a newly generated page
const POOL_TTL_SECONDS = 24 * 60 * 60; // 24 hours

interface MemoryEntry {
  value: string;
  expiresAt?: number;
}

const memoryStore = new Map<string, MemoryEntry>();

function getMemoryStore(): KvNamespaceLike {
  return {
    async get(key: string): Promise<string | null> {
      const entry = memoryStore.get(key);
      if (!entry) return null;
      if (entry.expiresAt && Date.now() > entry.expiresAt) {
        memoryStore.delete(key);
        return null;
      }
      return entry.value;
    },
    async put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void> {
      memoryStore.set(key, {
        value,
        expiresAt: options?.expirationTtl ? Date.now() + options.expirationTtl * 1000 : undefined,
      });
    },
  };
}

export function resetMemoryStoreForTests(): void {
  memoryStore.clear();
}

export function isKvEnabled(env: Env): boolean {
  return Boolean(env.EPHEMERA_KV && typeof env.EPHEMERA_KV.get === "function");
}

function getStore(env: Env): KvNamespaceLike {
  return isKvEnabled(env) ? env.EPHEMERA_KV! : getMemoryStore();
}

function safeJsonParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function nextIncarnationNumber(env: Env): Promise<number> {
  const store = getStore(env);
  const current = Number.parseInt((await store.get(KEY_INCARNATION_COUNT)) ?? "0", 10);
  const next = (Number.isFinite(current) && current >= 0 ? current : 0) + 1;
  await store.put(KEY_INCARNATION_COUNT, String(next));
  return next;
}

export async function getGlobalStats(env: Env): Promise<GlobalStats> {
  const store = getStore(env);
  const [rawCount, rawIndex] = await Promise.all([
    store.get(KEY_INCARNATION_COUNT),
    store.get(KEY_MUSEUM_INDEX),
  ]);
  const totalIncarnations = Number.parseInt(rawCount ?? "0", 10) || 0;
  const index = safeJsonParse<FossilSummary[]>(rawIndex) ?? [];
  return {
    totalIncarnations,
    totalFossilized: index.length,
    kvEnabled: isKvEnabled(env),
  };
}

/**
 * Temporarily stores the server-generated page (1h TTL) so `POST /api/fossilize`
 * can promote it purely by ID—never accepting untrusted HTML from the client.
 */
export async function saveEphemeralPage(env: Env, record: EphemeralPageRecord): Promise<void> {
  const store = getStore(env);
  await store.put(`${KEY_EPHEMERAL_PREFIX}${record.id}`, JSON.stringify(record), {
    expirationTtl: EPHEMERAL_TTL_SECONDS,
  });
}

/**
 * Promotes a server-generated ephemeral page to a permanent Fossil in KV.
 * Idempotent: if already fossilized, returns immediately without burning extra KV writes.
 */
export async function fossilizeById(
  env: Env,
  id: string,
): Promise<{ summary: FossilSummary; alreadyFossilized: boolean } | null> {
  if (!SEED_ID_PATTERN.test(id)) {
    return null;
  }

  const store = getStore(env);

  const existingFossil = safeJsonParse<FossilRecord>(await store.get(`${KEY_FOSSIL_PREFIX}${id}`));
  if (existingFossil) {
    return {
      alreadyFossilized: true,
      summary: {
        id: existingFossil.id,
        incarnationNumber: existingFossil.incarnationNumber,
        title: existingFossil.title,
        archetype: existingFossil.archetype,
        aesthetic: existingFossil.aesthetic,
        palette: existingFossil.palette,
        model: existingFossil.model,
        fossilizedAt: existingFossil.fossilizedAt,
      },
    };
  }

  const ephemeral = safeJsonParse<EphemeralPageRecord>(
    await store.get(`${KEY_EPHEMERAL_PREFIX}${id}`),
  );
  if (!ephemeral) {
    return null;
  }

  const summary: FossilSummary = {
    id: ephemeral.id,
    incarnationNumber: ephemeral.incarnationNumber,
    title: ephemeral.title,
    archetype: ephemeral.seed.archetype,
    aesthetic: ephemeral.seed.aesthetic,
    palette: ephemeral.seed.palette,
    model: ephemeral.model,
    fossilizedAt: new Date().toISOString(),
  };

  const fossilRecord: FossilRecord = {
    ...summary,
    html: ephemeral.html,
    seed: ephemeral.seed,
    generationMs: ephemeral.generationMs,
  };

  await store.put(`${KEY_FOSSIL_PREFIX}${id}`, JSON.stringify(fossilRecord));

  const index = safeJsonParse<FossilSummary[]>(await store.get(KEY_MUSEUM_INDEX)) ?? [];
  const filtered = index.filter((item) => item.id !== id);
  const updated = [summary, ...filtered].slice(0, MAX_MUSEUM_INDEX);
  await store.put(KEY_MUSEUM_INDEX, JSON.stringify(updated));

  return { summary, alreadyFossilized: false };
}

export async function getFossil(env: Env, id: string): Promise<FossilRecord | null> {
  if (!SEED_ID_PATTERN.test(id)) {
    return null;
  }
  const store = getStore(env);
  return safeJsonParse<FossilRecord>(await store.get(`${KEY_FOSSIL_PREFIX}${id}`));
}

export async function listMuseumFossils(env: Env): Promise<FossilSummary[]> {
  const store = getStore(env);
  return safeJsonParse<FossilSummary[]>(await store.get(KEY_MUSEUM_INDEX)) ?? [];
}

export async function getCachedPool(env: Env): Promise<EntropyPool | null> {
  const store = getStore(env);
  return safeJsonParse<EntropyPool>(await store.get(KEY_POOL_CURRENT));
}

export async function saveCachedPool(env: Env, pool: EntropyPool): Promise<void> {
  const store = getStore(env);
  await store.put(KEY_POOL_CURRENT, JSON.stringify(pool), {
    expirationTtl: POOL_TTL_SECONDS,
  });
}
