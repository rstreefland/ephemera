import { extractRawModelText } from "./html.ts";
import { getCachedPool, saveCachedPool } from "./storage.ts";
import type { AiChatCompletionResponse, AiRunOptions, EntropyPool, Env } from "./types.ts";

const DEFAULT_POOL_MODEL = "@cf/google/gemma-4-26b-a4b-it";

/**
 * Compact cold-start / offline fallback pool used only when Workers AI is unavailable
 * or a single field is missing from the LLM-generated pool.
 */
export const BOOTSTRAP_POOL: EntropyPool = {
  archetypes: [
    "A hyper-niche tiny museum dedicated to an absurd everyday object (lost single socks, hotel soap bars, or 1990s bread clips)",
    "An over-engineered SaaS landing page for an impossible service (cloud storage for dreams or latency-free nostalgia)",
    "A 1998 local coastal town bulletin board and weather station for a fictional village",
    "An interactive Web Audio API pocket instrument or ambient soundscape synthesizer",
    "A playable browser micro-game or tactile physics/canvas toy with a live discovery counter",
    "A satirical peer-reviewed journal article with interactive SVG charts and footnotes about something trivial",
    "A fictional municipal transit map & live departure board for an underground city of clouds or time travelers",
    "A deadpan government permit portal for an absurd license (e.g., License to Own a Suspiciously Round Rock)",
  ],
  aesthetics: [
    "Swiss International Typographic Style — crisp grid lines, oversized Helvetica-like headlines, generous whitespace",
    "Japanese Risograph print zine — tactile paper grain feel, off-register ink layering, halftone dot patterns",
    "1996 Web 1.0 & GeoCities charm — beveled borders, table-style boxes, pixel-crisp badges, sincere nostalgia",
    "Dieter Rams / Braun industrial design — matte warm gray surfaces, hairline rules, single signal-orange accent",
    "Phosphor CRT terminal — scanline overlay, glowing monospace tables, command-line status bar",
    "Neo-Brutalist poster — thick 3px solid black borders, hard offset drop shadows, chunky unapologetic geometry",
    "Architectural engineering blueprint — deep Prussian blue background, crisp white grid coordinates and callouts",
    "1920s Art Deco theatrical playbill — symmetrical gold hairline frames, geometric sunburst SVGs, refined serif elegance",
  ],
  palettes: [
    "Warm newsprint (#f5f0e6), charcoal ink (#181818), and vermilion red (#d9381e)",
    "Deep Prussian blueprint (#0c2d48), chalk white (#f4f8fb), and drafting cyan (#5ce1e6)",
    "Sun-bleached terracotta (#c85a32), bone cream (#faf3e8), and deep olive (#2f3e2e)",
    "Pitch obsidian (#0a0c0b), phosphor emerald (#39ff88), and dim moss (#143824)",
    "Acid chartreuse (#d9ff3b), jet black (#111111), and stark white (#ffffff)",
    "Braun matte stone (#e6e4df), graphite (#232323), and signal orange (#ff4d00)",
    "Midnight indigo (#11152c), gilded brass (#e2b75b), and ivory (#f7f2e7)",
    "Risograph coral (#ff6b6b), teal ink (#007f8c), on warm rice paper (#fbf7ef)",
  ],
  layouts: [
    "Asymmetric 2-column Swiss editorial grid with a sticky left index rail and rich scrollable cards",
    "Single-screen tactile console / instrument panel centered cleanly in the viewport",
    "Classic Sunday broadsheet front-page layout with a full-width masthead banner and 3 uneven columns",
    "Modular Bento-box dashboard with 4–6 variably sized tiles holding distinct visual or interactive widgets",
    "Centered zine / manifesto column (max-width 740px) punctuated by full-bleed pull-quotes and SVG diagrams",
    "Split-screen 50/50 showcase: bold poster art pinned on one side, interactive artifacts on the other",
  ],
  interactiveTwists: [
    "A working 'Shuffle / Remix' button that dynamically generates new quirky entries right on the page",
    "A live Web Audio API sound toy triggered strictly on user click (synthesized chimes, clicks, or chords)",
    "An interactive dial/slider panel that transforms the page's live readings or SVG artwork in real time",
    "A playable clickable mini-game or discovery puzzle built with vanilla JS and instant reset",
    "An interactive SVG specimen diagram where clicking parts reveals witty technical annotations",
    "A working absurd unit converter or calculator that computes deadpan results live as you type",
    "A tactile 3-card oracle deck that shuffles and flips with smooth CSS 3D transitions on click",
    "An interactive stamp-pad permit form that issues a personalized stamped certificate on submit",
  ],
  typography: [
    "Bold grotesque sans-serif display headings paired with crisp monospace metadata",
    "Refined editorial serif headlines (Georgia) paired with clean geometric sans-serif body text",
    "Full monospace aesthetic with strict tabular-nums alignment and uppercase tracking",
    "High-contrast poster typography: tightly tracked ultra-bold uppercase titles mixed with italic serif subtitles",
  ],
  voices: [
    "Deadpan, overly formal museum curator taking a ridiculous subject with 100% sincerity",
    "Enthusiastic amateur hobbyist from the early web sharing their life's obsession",
    "Poetic, slightly mysterious midnight radio host",
    "Witty, sharp satirical designer poking gentle fun at modern tech culture",
    "Crisp, methodical sci-fi field scientist logging anomalies",
  ],
  unexpectedDetails: [
    "Include a tiny fabricated 'Edition / Archive Serial' stamp incorporating the page seed",
    "Include a witty fine-print disclaimer or bogus certification seal in the footer",
    "Include a bespoke inline SVG emblem or technical diagram crafted specifically for the topic",
    "Include a live status indicator that updates interactively when you click around",
    "Include a hidden Easter egg button labeled innocuously (like 'Do Not Press' or 'Calibrate') that triggers a fun visual surprise",
  ],
  source: "bootstrap",
  model: "builtin-bootstrap",
  generatedAt: new Date(0).toISOString(),
};

const POOL_SYSTEM_PROMPT = `You are a creative director inventing raw ingredients for a generative art website called Ephemera.
Output ONLY a single valid JSON object with NO markdown fences, NO commentary, and NO <think> tags.
Every string must be safe-for-work, vivid, original, quirky, specific, and completely free of generic AI/SaaS clichés (no "AI assistant", no "future of tech", no generic purple gradients).`;

const POOL_USER_PROMPT = `Invent a fresh, wildly varied, safe-for-work creative ingredient pool for generating surreal, funny, high-craft single-page websites.
Return ONLY valid JSON with these exact 8 keys, each mapping to an array of concise 1-sentence strings:
- "archetypes": 8 wildly different webpage concepts (tiny museums, fake portals, micro-games, retro bulletins, bizarre tools, alternate-history zines, audio toys, etc.)
- "aesthetics": 8 distinct visual art movements or eras (printmaking, signage, industrial design, retro computing, editorial, architecture, etc.)
- "palettes": 8 striking 3-color palettes with explicit hex codes
- "layouts": 6 distinct structural page layouts
- "interactiveTwists": 8 fun, self-contained vanilla JS micro-interactions (no external APIs)
- "typography": 5 distinct system-font typography pairings/hierarchies
- "voices": 5 distinct editorial personas/tones
- "unexpectedDetails": 5 delightful small Easter eggs or signature visual details

Return pure JSON starting with { and ending with }.`;

type PoolArrayKey =
  | "archetypes"
  | "aesthetics"
  | "palettes"
  | "layouts"
  | "interactiveTwists"
  | "typography"
  | "voices"
  | "unexpectedDetails";

const POOL_KEYS: readonly PoolArrayKey[] = [
  "archetypes",
  "aesthetics",
  "palettes",
  "layouts",
  "interactiveTwists",
  "typography",
  "voices",
  "unexpectedDetails",
];

function sanitizeStringArray(input: unknown, fallback: string[], minItems = 3): string[] {
  if (!Array.isArray(input)) return fallback;
  const cleaned = input
    .filter((v): v is string => typeof v === "string")
    .map((v) =>
      v
        .replace(/[<>]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 220),
    )
    .filter((v) => v.length >= 8);
  const unique = Array.from(new Set(cleaned));
  return unique.length >= minItems ? unique : fallback;
}

export function parseLlmPoolJson(raw: string, model: string): EntropyPool | null {
  if (!raw || typeof raw !== "string") return null;

  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) {
    cleaned = fence[1].trim();
  }

  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }

  let validKeyCount = 0;
  const result: Record<PoolArrayKey, string[]> = {
    archetypes: BOOTSTRAP_POOL.archetypes,
    aesthetics: BOOTSTRAP_POOL.aesthetics,
    palettes: BOOTSTRAP_POOL.palettes,
    layouts: BOOTSTRAP_POOL.layouts,
    interactiveTwists: BOOTSTRAP_POOL.interactiveTwists,
    typography: BOOTSTRAP_POOL.typography,
    voices: BOOTSTRAP_POOL.voices,
    unexpectedDetails: BOOTSTRAP_POOL.unexpectedDetails,
  };

  for (const key of POOL_KEYS) {
    const arr = sanitizeStringArray(parsed[key], BOOTSTRAP_POOL[key]);
    if (arr !== BOOTSTRAP_POOL[key]) {
      validKeyCount += 1;
    }
    result[key] = arr;
  }

  if (validKeyCount < 4) {
    return null;
  }

  return {
    ...result,
    source: "llm",
    model,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Fetches today's LLM-dreamed entropy pool from KV (cached for 24h, ~25 Neurons/day),
 * or asks Cloudflare Workers AI (Gemma 4) to invent a fresh batch of creative ingredients.
 */
export async function getEntropyPool(
  env: Env,
  options?: { forceRefresh?: boolean },
): Promise<EntropyPool> {
  if (!options?.forceRefresh) {
    const cached = await getCachedPool(env);
    if (cached && cached.archetypes?.length >= 3) {
      return cached;
    }
  }

  if (!env.AI || typeof env.AI.run !== "function") {
    return BOOTSTRAP_POOL;
  }

  const model = env.AI_MODEL?.trim() || DEFAULT_POOL_MODEL;
  const aiOptions: AiRunOptions = {
    messages: [
      { role: "system", content: POOL_SYSTEM_PROMPT },
      { role: "user", content: POOL_USER_PROMPT },
    ],
    max_tokens: 1400,
    temperature: 1.0,
    top_p: 0.95,
    chat_template_kwargs: { enable_thinking: false },
  };

  try {
    const result = await env.AI.run(model, aiOptions);
    if (result instanceof ReadableStream) {
      return BOOTSTRAP_POOL;
    }
    const rawText = extractRawModelText(result as AiChatCompletionResponse | string);
    const pool = parseLlmPoolJson(rawText, model);
    if (pool) {
      await saveCachedPool(env, pool);
      return pool;
    }
  } catch {
    // Fall back silently to bootstrap pool so page generation never breaks
  }

  return BOOTSTRAP_POOL;
}
