import { SEED_ID_PATTERN } from "./entropy.ts";
import type {
  DreamRecord,
  DreamSummary,
  Env,
  EphemeralPageRecord,
  GlobalStats,
  KvNamespaceLike,
} from "./types.ts";

// Existing KV key names preserved so previously kept dreams remain intact in live KV.
const KEY_DREAM_COUNT = "meta:incarnation_count";
const KEY_ARCHIVE_INDEX = "museum:index";
const KEY_DREAM_PREFIX = "fossil:";
const KEY_EPHEMERAL_PREFIX = "ephemeral:";

const MAX_ARCHIVE_INDEX = 100;
const EPHEMERAL_TTL_SECONDS = 60 * 60; // 1 hour window to keep a newly generated dream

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

/** Normalises legacy KV records (incarnationNumber/fossilizedAt) into DreamSummary. */
function normaliseSummary(raw: Record<string, unknown>): DreamSummary {
  return {
    id: String(raw.id ?? ""),
    dreamNumber: Number(raw.dreamNumber ?? raw.incarnationNumber ?? 1),
    title: String(raw.title ?? "Untitled Dream"),
    archetype: String(raw.archetype ?? ""),
    aesthetic: String(raw.aesthetic ?? ""),
    palette: String(raw.palette ?? ""),
    model: String(raw.model ?? ""),
    keptAt: String(raw.keptAt ?? raw.fossilizedAt ?? new Date(0).toISOString()),
  };
}

export async function nextDreamNumber(env: Env): Promise<number> {
  const store = getStore(env);
  const current = Number.parseInt((await store.get(KEY_DREAM_COUNT)) ?? "0", 10);
  const next = (Number.isFinite(current) && current >= 0 ? current : 0) + 1;
  await store.put(KEY_DREAM_COUNT, String(next));
  return next;
}

export async function getGlobalStats(env: Env): Promise<GlobalStats> {
  const store = getStore(env);
  const [rawCount, rawIndex] = await Promise.all([
    store.get(KEY_DREAM_COUNT),
    store.get(KEY_ARCHIVE_INDEX),
  ]);
  const totalDreams = Number.parseInt(rawCount ?? "0", 10) || 0;
  const index = safeJsonParse<Record<string, unknown>[]>(rawIndex) ?? [];
  return {
    totalDreams,
    totalKept: index.length,
    kvEnabled: isKvEnabled(env),
  };
}

/**
 * Temporarily stores the server-generated dream (1h TTL) so `POST /api/keep`
 * can promote it purely by ID, never accepting untrusted HTML from the client.
 */
export async function saveEphemeralPage(env: Env, record: EphemeralPageRecord): Promise<void> {
  const store = getStore(env);
  await store.put(`${KEY_EPHEMERAL_PREFIX}${record.id}`, JSON.stringify(record), {
    expirationTtl: EPHEMERAL_TTL_SECONDS,
  });
}

/**
 * Promotes a server-generated ephemeral dream into the permanent Dream Archive.
 * Idempotent: if already kept, returns immediately without extra KV writes.
 */
export async function keepDreamById(
  env: Env,
  id: string,
): Promise<{ summary: DreamSummary; alreadyKept: boolean } | null> {
  if (!SEED_ID_PATTERN.test(id)) {
    return null;
  }

  const store = getStore(env);

  const existing = safeJsonParse<Record<string, unknown>>(
    await store.get(`${KEY_DREAM_PREFIX}${id}`),
  );
  if (existing) {
    return {
      alreadyKept: true,
      summary: normaliseSummary(existing),
    };
  }

  const ephemeral = safeJsonParse<EphemeralPageRecord>(
    await store.get(`${KEY_EPHEMERAL_PREFIX}${id}`),
  );
  if (!ephemeral) {
    return null;
  }

  const summary: DreamSummary = {
    id: ephemeral.id,
    dreamNumber: ephemeral.dreamNumber,
    title: ephemeral.title,
    archetype: ephemeral.seed.archetype,
    aesthetic: ephemeral.seed.aesthetic,
    palette: ephemeral.seed.palette,
    model: ephemeral.model,
    keptAt: new Date().toISOString(),
  };

  const record: DreamRecord = {
    ...summary,
    html: ephemeral.html,
    seed: ephemeral.seed,
    generationMs: ephemeral.generationMs,
  };

  await store.put(`${KEY_DREAM_PREFIX}${id}`, JSON.stringify(record));

  const rawIndex = safeJsonParse<Record<string, unknown>[]>(await store.get(KEY_ARCHIVE_INDEX)) ?? [];
  const existingSummaries = rawIndex.map(normaliseSummary).filter((item) => item.id !== id);
  const updated = [summary, ...existingSummaries].slice(0, MAX_ARCHIVE_INDEX);
  await store.put(KEY_ARCHIVE_INDEX, JSON.stringify(updated));

  return { summary, alreadyKept: false };
}

export async function getKeptDream(env: Env, id: string): Promise<DreamRecord | null> {
  if (!SEED_ID_PATTERN.test(id)) {
    return null;
  }
  const store = getStore(env);
  const raw = safeJsonParse<Record<string, unknown>>(await store.get(`${KEY_DREAM_PREFIX}${id}`));
  if (!raw || typeof raw.html !== "string") {
    return null;
  }
  const summary = normaliseSummary(raw);
  return {
    ...summary,
    html: raw.html,
    seed: raw.seed as DreamRecord["seed"],
    generationMs: Number(raw.generationMs ?? 0),
  };
}

export async function listKeptDreams(env: Env): Promise<DreamSummary[]> {
  const store = getStore(env);
  const rawIndex = safeJsonParse<Record<string, unknown>[]>(await store.get(KEY_ARCHIVE_INDEX)) ?? [];
  return rawIndex.map(normaliseSummary);
}
