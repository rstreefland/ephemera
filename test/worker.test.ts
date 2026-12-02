import assert from "node:assert/strict";
import test from "node:test";

import {
  countStaticCombinations,
  generateProceduralPalette,
  resetEntropyHistoryForTests,
  rollPageSeed,
} from "../src/entropy.ts";
import {
  ensureMobileScrollable,
  extractHtmlTitle,
  extractRawModelText,
  GENERATED_PAGE_META_CSP,
  sanitizeGeneratedHtml,
} from "../src/html.ts";
import worker, { resetRateLimitsForTests } from "../src/index.ts";
import { buildGenerationMessages } from "../src/prompt.ts";
import { resetMemoryStoreForTests } from "../src/storage.ts";
import { extractSseDelta } from "../src/stream.ts";
import type { AiRunOptions, Env, GeneratedPagePayload, KvNamespaceLike } from "../src/types.ts";

const SAMPLE_VALID_HTML = `<!DOCTYPE html>
<html lang="en-GB">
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
  resetEntropyHistoryForTests();
});

test("rollPageSeed avoids consecutive repeats and generates procedural hex palettes", () => {
  assert.ok(countStaticCombinations() > 1e21, "expected over a sextillion static combinations");

  const rolls = Array.from({ length: 40 }, () => rollPageSeed());
  const uniqueArchetypes = new Set(rolls.map((r) => r.archetype));
  const uniqueAesthetics = new Set(rolls.map((r) => r.aesthetic));
  const uniquePalettes = new Set(rolls.map((r) => r.palette));

  assert.equal(uniqueArchetypes.size, 40);
  assert.equal(uniqueAesthetics.size, 40);
  assert.ok(uniquePalettes.size >= 35);

  const palette = generateProceduralPalette();
  const hexes = palette.match(/#[0-9a-f]{6}/gi) ?? [];
  assert.equal(hexes.length, 3);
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
  assert.ok(
    cleaned.includes(
      `<meta http-equiv="Content-Security-Policy" content="${GENERATED_PAGE_META_CSP}">`,
    ),
  );
  assert.ok(!cleaned.includes("evil.example"));
  assert.ok(!/<base\b/i.test(cleaned));
  assert.ok(!/<iframe\b/i.test(cleaned));
  assert.ok(!/<object\b/i.test(cleaned));
  assert.ok(!/<embed\b/i.test(cleaned));
  assert.ok(cleaned.includes('name="viewport"'));
  assert.ok(cleaned.includes("data-ephemera-mobile"));
  assert.equal(ensureMobileScrollable(cleaned), cleaned);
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
  const promptsSent: string[] = [];
  const env: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run(model, options: AiRunOptions) {
        assert.equal(model, "@cf/google/gemma-4-26b-a4b-it");
        assert.equal(options.chat_template_kwargs?.enable_thinking, false);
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

  const seed = rollPageSeed();
  const msgs = buildGenerationMessages(seed);
  assert.ok(msgs[0].content.includes("UK English"));
  assert.ok(msgs[0].content.includes("never use em-dashes"));
  assert.ok(msgs[1].content.includes(seed.archetype));
});

test("Server-side POST /api/keep rejects forged HTML, blocks CSRF, and is idempotent", async () => {
  const kv = createMockKv();
  const env: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run() {
        return { response: SAMPLE_VALID_HTML };
      },
    },
  };

  const csrfRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/keep", {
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

  const forgedRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/keep", {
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

  const genRes = await worker.fetch(new Request("https://ephemera.workers.dev/api/generate"), env);
  const gen = (await genRes.json()) as GeneratedPagePayload;
  assert.equal(gen.canKeep, true);
  assert.equal(gen.dreamNumber, 1);

  const keepRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/keep", {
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
  assert.equal(keepRes.status, 201);
  const keepJson = (await keepRes.json()) as { url: string };
  assert.equal(keepJson.url, `/dreams/${gen.seed.id}`);

  const rawDream = await worker.fetch(
    new Request(`https://ephemera.workers.dev/dreams/${gen.seed.id}/raw`),
    env,
  );
  assert.equal(rawDream.status, 200);
  const rawHtml = await rawDream.text();
  assert.ok(rawHtml.includes("Official Pebble Registry"));
  assert.ok(!rawHtml.includes("TAMPERED"));
  assert.ok(rawHtml.includes(`http-equiv="Content-Security-Policy"`));

  const viewerRes = await worker.fetch(
    new Request(`https://ephemera.workers.dev/dreams/${gen.seed.id}`),
    env,
  );
  assert.equal(viewerRes.status, 200);
  const viewerHtml = await viewerRes.text();
  assert.ok(viewerHtml.includes('class="stage-scroll"'));
  assert.ok(viewerHtml.includes('scrolling="yes"'));
  assert.ok(viewerHtml.includes("data-ephemera-mobile"));

  // Verify Dream Archive uses Open, Download, footer links, zero em-dashes, and zero Cloudflare copy
  const archiveRes = await worker.fetch(new Request("https://ephemera.workers.dev/dreams"), env);
  const archiveHtml = await archiveRes.text();
  assert.ok(archiveHtml.includes("The Dream Archive"));
  assert.ok(archiveHtml.includes(">Open</a>"));
  assert.ok(archiveHtml.includes("Download</a>"));
  assert.ok(archiveHtml.includes("Rhys Streefland"));
  assert.ok(archiveHtml.includes("View the source on GitHub"));
  assert.ok(!archiveHtml.includes("Cloudflare"));
  assert.ok(!archiveHtml.includes("\u2014"));

  const putsBefore = kv.puts;
  const repeatRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/keep", {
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
  assert.equal(kv.puts, putsBefore);
});

test("GET /api/stream streams Gemma 4 chunks and Moonlit shell has Keep, Archive, Download, and footer", async () => {
  const kv = createMockKv();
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
  assert.ok(text.includes(`"dreamNumber":1`));

  const shellRes = await worker.fetch(new Request("https://ephemera.workers.dev/"), env);
  assert.equal(shellRes.headers.get("x-frame-options"), "DENY");
  assert.ok(shellRes.headers.get("content-security-policy")?.includes("frame-ancestors 'none'"));
  const shellHtml = await shellRes.text();
  assert.ok(shellHtml.includes("Dreaming up a new webpage..."));
  assert.ok(shellHtml.includes("Archive"));
  assert.ok(shellHtml.includes("Dream archive"));
  assert.ok(shellHtml.includes("/dreams"));
  assert.ok(shellHtml.includes("Download"));
  assert.ok(shellHtml.includes("Rhys Streefland"));
  assert.ok(shellHtml.includes("View the source on GitHub"));
  assert.ok(!shellHtml.includes("Cloudflare"));
  assert.ok(!shellHtml.includes("Moonlit Paper Theatre"));
  assert.ok(!shellHtml.includes("\u2014"));
  assert.ok(shellHtml.includes('class="stage-scroll"'));
  assert.ok(shellHtml.includes('scrolling="yes"'));
});

test("Quota errors sanitise internal messages, disable keep, and rate limiter caps bursts", async () => {
  const kv = createMockKv();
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
  assert.equal(body.canKeep, false);
  assert.ok(!body.fallbackReason?.includes("stack trace"));
  assert.ok(!body.fallbackReason?.includes("Cloudflare"));
  assert.ok(body.fallbackReason?.includes("00:00 UTC"));
  assert.ok(body.html.includes("Browse the Dream archive"));

  const keepRes = await worker.fetch(
    new Request("https://ephemera.workers.dev/api/keep", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://ephemera.workers.dev" },
      body: JSON.stringify({ id: body.seed.id }),
    }),
    quotaEnv,
  );
  assert.equal(keepRes.status, 404);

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
  assert.equal(got429, true);
});

test("Dream Archive and health endpoints never call AI", async () => {
  const kv = createMockKv();
  let aiCalls = 0;
  const env: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run() {
        aiCalls += 1;
        return { response: SAMPLE_VALID_HTML };
      },
    },
  };

  const [archiveRes, archiveApiRes, healthRes] = await Promise.all([
    worker.fetch(new Request("https://ephemera.workers.dev/dreams"), env),
    worker.fetch(new Request("https://ephemera.workers.dev/api/dreams"), env),
    worker.fetch(new Request("https://ephemera.workers.dev/health"), env),
  ]);

  assert.equal(archiveRes.status, 200);
  assert.equal(archiveApiRes.status, 200);
  assert.equal(healthRes.status, 200);
  assert.equal(aiCalls, 0);
});

test("SEO, Open Graph tags, sitemap, and crawler protection on AI endpoints work cleanly", async () => {
  const kv = createMockKv();
  let aiCalls = 0;
  const env: Env = {
    EPHEMERA_KV: kv,
    AI: {
      async run() {
        aiCalls += 1;
        return { response: SAMPLE_VALID_HTML };
      },
    },
  };

  const robotsRes = await worker.fetch(new Request("https://ephemera.streefland.co.uk/robots.txt"), env);
  assert.equal(robotsRes.status, 200);
  const robots = await robotsRes.text();
  assert.ok(robots.includes("Allow: /"));
  assert.ok(robots.includes("Disallow: /api/"));
  assert.ok(robots.includes("Disallow: /raw"));
  assert.ok(robots.includes("Sitemap: https://ephemera.streefland.co.uk/sitemap.xml"));

  const sitemapRes = await worker.fetch(new Request("https://ephemera.streefland.co.uk/sitemap.xml"), env);
  assert.equal(sitemapRes.status, 200);
  const sitemap = await sitemapRes.text();
  assert.ok(sitemap.includes("https://ephemera.streefland.co.uk/"));
  assert.ok(sitemap.includes("https://ephemera.streefland.co.uk/dreams"));

  const homeRes = await worker.fetch(new Request("https://ephemera.streefland.co.uk/"), env);
  const homeHtml = await homeRes.text();
  assert.ok(homeHtml.includes('property="og:image" content="https://ephemera.streefland.co.uk/og.png"'));
  assert.ok(homeHtml.includes('name="twitter:card" content="summary_large_image"'));

  const dreamsRes = await worker.fetch(new Request("https://ephemera.streefland.co.uk/dreams"), env);
  assert.equal(dreamsRes.headers.get("x-robots-tag"), null);
  assert.ok((await dreamsRes.text()).includes('property="og:title" content="The Dream Archive | Ephemera"'));

  // Even if Googlebot executes JS and hits /api/stream, it is blocked at 0 AI cost
  const botRes = await worker.fetch(
    new Request("https://ephemera.streefland.co.uk/api/stream", {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" },
    }),
    env,
  );
  assert.equal(botRes.status, 403);
  assert.equal(aiCalls, 0);
});
