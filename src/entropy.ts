import { BOOTSTRAP_POOL } from "./pool.ts";
import type { EntropyPool, PageSeed } from "./types.ts";

export const SEED_ID_PATTERN = /^eph-[a-z2-9]{6}$/;

function randomIndex(max: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

function pick<T>(items: readonly T[]): T {
  return items[randomIndex(items.length)];
}

export function generateSeedId(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = "";
  for (const byte of bytes) {
    suffix += alphabet[byte % alphabet.length];
  }
  return `eph-${suffix}`;
}

export function countPoolCombinations(pool: EntropyPool): number {
  return (
    pool.archetypes.length *
    pool.aesthetics.length *
    pool.palettes.length *
    pool.layouts.length *
    pool.interactiveTwists.length *
    pool.typography.length *
    pool.voices.length *
    pool.unexpectedDetails.length
  );
}

/**
 * Rolls a fresh creative brief strictly from the active server-controlled EntropyPool
 * (LLM-dreamed daily pool or bootstrap fallback). Accepts zero user text so prompt
 * injection is structurally impossible.
 */
export function rollPageSeed(pool: EntropyPool = BOOTSTRAP_POOL): PageSeed {
  return {
    id: generateSeedId(),
    archetype: pick(pool.archetypes),
    aesthetic: pick(pool.aesthetics),
    palette: pick(pool.palettes),
    layout: pick(pool.layouts),
    interactiveTwist: pick(pool.interactiveTwists),
    typography: pick(pool.typography),
    voice: pick(pool.voices),
    unexpectedDetail: pick(pool.unexpectedDetails),
    poolSource: pool.source,
  };
}
