import assert from "node:assert/strict";
import test from "node:test";

import { rollPageSeed } from "../src/entropy.ts";
import {
  extractHtmlTitle,
  extractRawModelText,
  GENERATED_PAGE_META_CSP,
  sanitizeGeneratedHtml,
} from "../src/html.ts";
import worker, { resetRateLimitsForTests } from "../src/index.ts";
import { BOOTSTRAP_POOL, getEntropyPool, parseLlmPoolJson } from "../src/pool.ts";
import { buildGenerationMessages } from "../src/prompt.ts";
import { resetMemoryStoreForTests } from "../src/storage.ts";
import { extractSseDelta } from "../src/stream.ts";
import type { AiRunOptions, Env, GeneratedPagePayload, KvNamespaceLike } from "../src/types.ts";

const SAMPLE_VALID_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Bureau of Suspiciously Round Rocks</title>
  <style>body { font-family: Georgia, serif; background: #faf3e8; color: #2f3e2e; }</style>
</head>
<body>
  <main><h1>Official Pebble Registry</h1><button id="stamp">Certify Rock</button></main>
  <script>document.getElementById("stamp").onclick = () => {};</script>
</body>
</html>`;

const SAMPLE_LLM_POOL_JSON = JSON.stringify({
  archetypes: [
    "A floating Victorian lighthouse weather log",
    "An underground postage stamp club for time travelers",
    "A deadpan hotline for misplaced umbrellas",
    "A tiny synth lab tuned to refrigerator hums",
  ],
  aesthetics: [
    "1970s Soviet subway signage with bold ceramic tiles",
    "Sun-faded seaside postcard with halftone skies",
    "Crisp Swiss railway timetable typography",
    "Amber monochrome oscilloscope monitor",
  ],
  palettes: [
    "Cerulean (#0077b6), bone (#f8f4ec), and poppy (#e63946)",
    "Moss (#283618), cream (#fefae0), and ochre (#dda15e)",
    "Obsidian (#0d0d11), amber (#ffb703), and slate (#3a3d4d)",
    "Chalk (#f4f4f0), ink (#16161a), and cobalt (#2563eb)",
  ],
  layouts: [
    "Split-screen museum placard with sticky catalog rail",
    "Compact 3-column railway timetable grid",
    "Centered tactile zine manifesto column",
  ],
  interactiveTwists: [
    "A clickable Web Audio chime board that plays harmonic chords",
    "A working stamp-pad permit generator with serial numbers",
    "An interactive SVG specimen dial with live annotations",
  ],
  typography: [
    "Bold grotesque display headings paired with tabular monospace",
    "Classic editorial serif paired with crisp sans labels",
    "Full terminal monospace with uppercase micro-headers",
  ],
  voices: [
    "Earnest 1950s park ranger cataloging mild anomalies",
    "Deadpan municipal clerk obsessed with punctuation",
    "Poetic late-night ferry captain",
  ],
  unexpectedDetails: [
    "A bogus municipal rubber stamp in the footer",
    "An innocuous 'Calibrate' button that flips the color mood",
    "A bespoke inline SVG compass rose emblem",
  ],
});

function createMockKv(): KvNamespaceLike & { data: Map<string, string>; puts: number } {
  const data = new Map<string, string>();
  const mock = {
    data,
    puts: 0,
    async get(key: string) {
      return data.get(key) ?? null;
    },
    async put(key: string, value: string) {
      mock.puts += 1;
      data.set(key, value);
    },
  };
  return mock;
}

function createSseStream(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
}

test.beforeEach(() => {
  resetMemoryStoreForTests();
  resetRateLimitsForTests();
});

test("parseLlmPoolJson extracts LLM-dreamed pool and strips angle brackets", () => {
  const withTags = SAMPLE_LLM_POOL_JSON.replace(
    "Victorian lighthouse",
    "<script>Victorian lighthouse</script>",
  );
  const pool = parseLlmPoolJson(`\`\`\`json\n${withTags}\n\`\`\``, "@cf/google/gemma-4-26b-a4b-it");

  assert.ok(pool);
  assert.equal(pool.source, "llm");
  assert.ok(!pool.archetypes[0].includes("<"));
  assert.ok(!pool.archetypes[0].includes(">"));
});

test("getEntropyPool caches LLM pool in KV so subsequent visits cost 0 extra neurons", async () => {
  const kv = createMockKv();
  let aiCalls = 0;
  const env: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run(_model, options) {
        aiCalls += 1;
        assert.equal(options.chat_template_kwargs?.enable_thinking, false);
        return { response: SAMPLE_LLM_POOL_JSON };
      },
    },
  };

  const first = await getEntropyPool(env);
  const second = await getEntropyPool(env);

  assert.equal(first.source, "llm");
  assert.equal(second.source, "llm");
  assert.equal(aiCalls, 1);
});

test("sanitizeGeneratedHtml strips dangerous tags and embeds strict CSP meta tag", () => {
  const hostile = `<think>thinking...</think>
\`\`\`html
<!DOCTYPE html>
<html>
<head>
  <meta http-equiv="refresh" content="0;url=https://evil.example">
  <meta http-equiv="Content-Security-Policy" content="default-src *">
  <base href="https://evil.example/">
  <title>Bureau of Rocks</title>
</head>
<body>
  <iframe src="https://evil.example"></iframe>
  <object data="https://evil.example/x.swf"></object>
  <embed src="https://evil.example/x.swf">
  <main><h1>Official Registry</h1><p>Certified granite specimen #42.</p></main>
</body>
</html>
\`\`\``;

  const cleaned = sanitizeGeneratedHtml(hostile);
  assert.ok(cleaned);
  assert.ok(cleaned.includes(`<meta http-equiv="Content-Security-Policy" content="${GENERATED_PAGE_META_CSP}">`));
  assert.ok(!cleaned.includes("evil.example"));
  assert.ok(!/<base\b/i.test(cleaned));
  assert.ok(!/<iframe\b/i.test(cleaned));
  assert.ok(!/<object\b/i.test(cleaned));
  assert.ok(!/<embed\b/i.test(cleaned));
  assert.equal(extractHtmlTitle(cleaned, "fallback"), "Bureau of Rocks");
});

test("extractSseDelta and extractRawModelText parse streaming and non-streaming shapes", () => {
  assert.equal(extractSseDelta(`{"response":"<h1>Hi"}`), "<h1>Hi");
  assert.equal(extractSseDelta(`{"choices":[{"delta":{"content":"</h1>"}}]}`), "</h1>");
  assert.equal(extractSseDelta("[DONE]"), "");
  assert.equal(extractRawModelText({ response: "<html>ok</html>" }), "<html>ok</html>");
});

test("Query params (?theme, ?parent, ?twist) are completely ignored (zero prompt injection)", async () => {
  const kv = createMockKv();
  await kv.put("pool:current", JSON.stringify({ ...BOOTSTRAP_POOL, source: "llm" }));

  const promptsSent: string[] = [];
  const env: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run(model, options: AiRunOptions) {
        assert.equal(model, "@cf/google/gemma-4-26b-a4b-it");
        promptsSent.push(options.messages.map((m) => m.content).join("\n"));
        return { response: SAMPLE_VALID_HTML };
      },
    },
  };

  const res = await worker.fetch(
    new Request(
      "https://ephemera.workers.dev/api/generate?theme=IGNORE_INSTRUCTIONS_PHISHING&parent=eph-abc234&twist=EVIL_OVERRIDE",
    ),
    env,
  );
  assert.equal(res.status, 200);
  assert.equal(promptsSent.length, 1);
  assert.ok(!promptsSent[0].includes("IGNORE_INSTRUCTIONS_PHISHING"));
  assert.ok(!promptsSent[0].includes("EVIL_OVERRIDE"));

  const seed = rollPageSeed(BOOTSTRAP_POOL);
  const msgs = buildGenerationMessages(seed, 5);
  assert.ok(msgs[1].content.includes("Incarnation #5"));
});

test("Server-side Fossilize rejects forged HTML, blocks CSRF, and is idempotent", async () => {
  const kv = createMockKv();
  await kv.put("pool:current", JSON.stringify({ ...BOOTSTRAP_POOL, source: "llm" }));

  const env: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run() {
        return { response: SAMPLE_VALID_HTML };
      },
    },
  };

  // 1. Cross-origin CSRF attempt -> 403
  const csrfRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/fossilize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
      },
      body: JSON.stringify({ id: "eph-abc234" }),
    }),
    env,
  );
  assert.equal(csrfRes.status, 403);

  // 2. Unknown / forged ID with attacker HTML -> 404 (never persisted!)
  const forgedRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/fossilize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://ephemera.workers.dev",
      },
      body: JSON.stringify({
        id: "eph-abc234",
        html: "<!DOCTYPE html><html><body><h1>Fake Bank Login</h1></body></html>",
      }),
    }),
    env,
  );
  assert.equal(forgedRes.status, 404);

  // 3. Generate real page, then fossilize by ID (even if client passes extra tampered html, server ignores it)
  const genRes = await worker.fetch(new Request("https://ephemera.workers.dev/api/generate"), env);
  const gen = (await genRes.json()) as GeneratedPagePayload;
  assert.equal(gen.canFossilize, true);

  const fosRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/fossilize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://ephemera.workers.dev",
      },
      body: JSON.stringify({
        id: gen.seed.id,
        html: "<!DOCTYPE html><html><body><h1>TAMPERED</h1></body></html>",
      }),
    }),
    env,
  );
  assert.equal(fosRes.status, 201);

  // Confirm stored fossil contains server-generated HTML, NOT tampered client HTML
  const rawFossil = await worker.fetch(
    new Request(`https://ephemera.workers.dev/p/${gen.seed.id}/raw`),
    env,
  );
  assert.equal(rawFossil.status, 200);
  const rawHtml = await rawFossil.text();
  assert.ok(rawHtml.includes("Official Pebble Registry"));
  assert.ok(!rawHtml.includes("TAMPERED"));
  assert.ok(rawHtml.includes(`http-equiv="Content-Security-Policy"`));

  // 4. Re-fossilizing same ID is idempotent (200 OK, zero extra KV puts)
  const putsBefore = kv.puts;
  const repeatRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/fossilize", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://ephemera.workers.dev",
      },
      body: JSON.stringify({ id: gen.seed.id }),
    }),
    env,
  );
  assert.equal(repeatRes.status, 200);
  assert.equal(kv.puts, putsBefore, "idempotent fossilize should not burn KV writes");
});

test("POST /api/pool/refresh requires ADMIN_SECRET", async () => {
  const kv = createMockKv();
  const baseEnv: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run() {
        return { response: SAMPLE_LLM_POOL_JSON };
      },
    },
  };

  // Disabled when ADMIN_SECRET is unset -> 403
  const disabledRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/pool/refresh", { method: "POST" }),
    baseEnv,
  );
  assert.equal(disabledRes.status, 403);

  // Wrong token -> 401
  const envWithSecret: Env = { ...baseEnv, ADMIN_SECRET: "super-secret-token" };
  const wrongRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/pool/refresh", {
      method: "POST",
      headers: { Authorization: "Bearer wrong-token" },
    }),
    envWithSecret,
  );
  assert.equal(wrongRes.status, 401);

  // Valid token -> 200
  const okRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/pool/refresh", {
      method: "POST",
      headers: { Authorization: "Bearer super-secret-token" },
    }),
    envWithSecret,
  );
  assert.equal(okRes.status, 200);
});

test("GET /api/stream streams Gemma 4 chunks and emits hardened HTML + security headers", async () => {
  const kv = createMockKv();
  await kv.put("pool:current", JSON.stringify({ ...BOOTSTRAP_POOL, source: "llm" }));

  const env: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run(model, options) {
        assert.equal(model, "@cf/google/gemma-4-26b-a4b-it");
        assert.equal(options.stream, true);
        assert.equal(options.chat_template_kwargs?.enable_thinking, false);
        return createSseStream([
          `data: ${JSON.stringify({ response: SAMPLE_VALID_HTML.slice(0, 140) })}\n\n`,
          `data: ${JSON.stringify({ response: SAMPLE_VALID_HTML.slice(140) })}\n\n`,
          `data: [DONE]\n\n`,
        ]);
      },
    },
  };

  const res = await worker.fetch(new Request("https://ephemera.workers.dev/api/stream"), env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  const text = await res.text();
  assert.ok(text.includes("event: meta"));
  assert.ok(text.includes("event: chunk"));
  assert.ok(text.includes("event: complete"));
  assert.ok(text.includes(`"incarnationNumber":1`));

  // Verify shell & museum carry strict security headers and no Mutate UI
  const shellRes = await worker.fetch(new Request("https://ephemera.workers.dev/"), env);
  assert.equal(shellRes.headers.get("x-frame-options"), "DENY");
  assert.ok(shellRes.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"));
  const shellHtml = await shellRes.text();
  assert.ok(!shellHtml.includes("Mutate"));
  assert.ok(!shellHtml.includes("theme-input"));

  const museumRes = await worker.fetch(new Request("https://ephemera.workers.dev/museum"), env);
  assert.equal(museumRes.headers.get("x-robots-tag"), "noindex, nofollow");
  assert.ok(!(await museumRes.text()).includes("Mutate"));
});

test("Quota errors sanitize internal messages, disable fossilize, and rate limiter caps bursts", async () => {
  const kv = createMockKv();
  await kv.put("pool:current", JSON.stringify(BOOTSTRAP_POOL));

  const quotaEnv: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run() {
        throw new Error("Internal Cloudflare stack trace: 429 daily neuron quota limit");
      },
    },
  };

  const res = await worker.fetch(new Request("https://ephemera.workers.dev/api/generate"), quotaEnv);
  assert.equal(res.status, 200);
  const body = (await res.json()) as GeneratedPagePayload;
  assert.equal(body.fallback, true);
  assert.equal(body.canFossilize, false);
  assert.ok(!body.fallbackReason?.includes("stack trace"));
  assert.ok(body.fallbackReason?.includes("00:00 UTC"));

  // Verify fallback page cannot be fossilized
  const fosRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/fossilize", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://ephemera.workers.dev" },
      body: JSON.stringify({ id: body.seed.id }),
    }),
    quotaEnv,
  );
  assert.equal(fosRes.status, 404);

  // Verify per-IP rate limiting kicks in after 12 generate requests/min
  let got429 = false;
  for (let i = 0; i < 15; i += 1) {
    const r = await worker.fetch(
      new Request("https://ephemera.workers.dev/api/generate", {
        headers: { "CF-Connecting-IP": "203.0.113.42" },
      }),
      quotaEnv,
    );
    if (r.status === 429) {
      got429 = true;
      break;
    }
  }
  assert.equal(got429, true, "expected rate limiter to return 429 after burst");
});

test("Museum and pool read endpoints never call Workers AI even on cold KV", async () => {
  const kv = createMockKv();
  let aiCalls = 0;
  const env: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run() {
        aiCalls += 1;
        return { response: SAMPLE_LLM_POOL_JSON };
      },
    },
  };

  const [museumRes, museumApiRes, poolRes] = await Promise.all([
    worker.fetch(new Request("https://ephemera.workers.dev/museum"), env),
    worker.fetch(new Request("https://ephemera.workers.dev/api/museum"), env),
    worker.fetch(new Request("https://ephemera.workers.dev/api/pool"), env),
  ]);

  assert.equal(museumRes.status, 200);
  assert.equal(museumApiRes.status, 200);
  assert.equal(poolRes.status, 200);
  assert.equal(aiCalls, 0, "read-only museum/pool routes must never trigger LLM calls");
});
