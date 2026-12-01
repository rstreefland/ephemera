import { countPoolCombinations, rollPageSeed, SEED_ID_PATTERN } from "./entropy.ts";
import { renderFallbackPage } from "./fallback.ts";
import {
  extractHtmlTitle,
  extractRawModelText,
  GENERATED_PAGE_HEADER_CSP,
  sanitizeGeneratedHtml,
} from "./html.ts";
import { renderFossilViewerPage, renderMuseumPage } from "./museum.ts";
import { BOOTSTRAP_POOL, getEntropyPool } from "./pool.ts";
import { buildGenerationMessages, buildUserPrompt, WEBPAGE_SYSTEM_PROMPT } from "./prompt.ts";
import { renderHostShell } from "./shell.ts";
import {
  fossilizeById,
  getCachedPool,
  getFossil,
  getGlobalStats,
  isKvEnabled,
  listMuseumFossils,
  nextIncarnationNumber,
  saveEphemeralPage,
} from "./storage.ts";
import { consumeAiStream, formatSseEvent } from "./stream.ts";
import type {
  AiChatCompletionResponse,
  AiRunOptions,
  Env,
  GeneratedPagePayload,
  PageSeed,
} from "./types.ts";

const DEFAULT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
const DEFAULT_MAX_TOKENS = 3400;

/**
 * Security headers applied to Ephemera's own HTML shells (/, /museum, /p/<id>).
 */
const SHELL_CSP = [
  "default-src 'self'",
  "style-src 'unsafe-inline'",
  "script-src 'unsafe-inline'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const BASE_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
};

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#090a0e"/><circle cx="32" cy="32" r="18" fill="none" stroke="#8b6cff" stroke-width="5"/><circle cx="32" cy="32" r="7" fill="#34d399"/></svg>`;

// Lightweight best-effort per-isolate rate limiter (pair with Cloudflare Free WAF rule for edge-wide enforcement)
const RATE_WINDOW_MS = 60_000;
const MAX_GENERATE_PER_MIN = 12;
const MAX_FOSSILIZE_PER_MIN = 6;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function resetRateLimitsForTests(): void {
  rateBuckets.clear();
}

function checkRateLimit(request: Request, bucketName: string, limit: number): boolean {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const key = `${bucketName}:${ip}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);

  if (!entry || now >= entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }

  if (entry.count >= limit) {
    return false;
  }

  entry.count += 1;
  return true;
}

function parseMaxTokens(raw?: string): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_MAX_TOKENS;
  }
  return Math.min(4096, Math.max(800, parsed));
}

function isPrefetchRequest(request: Request): boolean {
  const purpose = (request.headers.get("purpose") ?? "").toLowerCase();
  const secPurpose = (request.headers.get("sec-purpose") ?? "").toLowerCase();
  return purpose.includes("prefetch") || secPurpose.includes("prefetch");
}

function isQuotaError(message: string): boolean {
  return /quota|neuron|limit|429|rate.?limit|daily/i.test(message);
}

/**
 * Sanitizes error details so internal stack traces or Cloudflare API internals
 * are never exposed to visitors.
 */
function toSafePublicError(rawMessage: string): string {
  if (isQuotaError(rawMessage)) {
    return "Daily free-tier neuron allowance reached (resets at 00:00 UTC)";
  }
  if (/binding/i.test(rawMessage)) {
    return "Workers AI binding is not configured";
  }
  return "Workers AI is temporarily unavailable";
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * CSRF protection for state-changing POST endpoints:
 * Ensures browser requests originate from the same origin.
 */
function isSameOriginPost(request: Request, url: URL): boolean {
  const secFetchSite = (request.headers.get("sec-fetch-site") ?? "").toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) {
    return false;
  }
  return true;
}

function getModel(env: Env): string {
  return env.AI_MODEL?.trim() || DEFAULT_MODEL;
}

function buildAiOptions(
  seed: PageSeed,
  incarnationNumber: number,
  maxTokens: number,
  stream: boolean,
): AiRunOptions {
  return {
    messages: buildGenerationMessages(seed, incarnationNumber),
    max_tokens: maxTokens,
    temperature: 0.95,
    top_p: 0.95,
    stream,
    // Disable Gemma 4's default thinking mode so 100% of tokens and latency go
    // straight into streaming complete HTML/CSS/JS instead of hidden reasoning.
    chat_template_kwargs: { enable_thinking: false },
  };
}

async function prepareGenerationContext(env: Env): Promise<{
  seed: PageSeed;
  incarnationNumber: number;
  promptPreview: { system: string; user: string };
}> {
  const [pool, incarnationNumber] = await Promise.all([
    getEntropyPool(env),
    nextIncarnationNumber(env),
  ]);

  const seed = rollPageSeed(pool);
  const promptPreview = {
    system: WEBPAGE_SYSTEM_PROMPT,
    user: buildUserPrompt(seed, incarnationNumber),
  };

  return { seed, incarnationNumber, promptPreview };
}

async function buildCompletedPayload(
  env: Env,
  ctx: {
    seed: PageSeed;
    incarnationNumber: number;
    promptPreview: { system: string; user: string };
    startedAt: number;
  },
  html: string,
  model: string,
  fallback: boolean,
  fallbackReason?: string,
): Promise<GeneratedPagePayload> {
  const title = extractHtmlTitle(html, `Ephemera #${ctx.incarnationNumber}`);
  const generationMs = Date.now() - ctx.startedAt;

  // Store only genuinely AI-generated pages (never offline fallback pages) so
  // `POST /api/fossilize` can promote them strictly server-side by ID.
  if (!fallback) {
    await saveEphemeralPage(env, {
      id: ctx.seed.id,
      incarnationNumber: ctx.incarnationNumber,
      title,
      html,
      seed: ctx.seed,
      model,
      generationMs,
      createdAt: new Date().toISOString(),
    });
  }

  return {
    html,
    title,
    incarnationNumber: ctx.incarnationNumber,
    seed: ctx.seed,
    model,
    generationMs,
    fallback,
    fallbackReason,
    kvEnabled: isKvEnabled(env),
    canFossilize: !fallback,
    promptPreview: ctx.promptPreview,
  };
}

export async function generateDynamicPage(env: Env): Promise<GeneratedPagePayload> {
  const startedAt = Date.now();
  const { seed, incarnationNumber, promptPreview } = await prepareGenerationContext(env);
  const maxTokens = parseMaxTokens(env.MAX_TOKENS);
  const model = getModel(env);
  const baseCtx = { seed, incarnationNumber, promptPreview, startedAt };

  if (!env.AI || typeof env.AI.run !== "function") {
    const reason = toSafePublicError("Workers AI binding not configured");
    return buildCompletedPayload(
      env,
      baseCtx,
      renderFallbackPage(seed, reason),
      "offline-fallback",
      true,
      reason,
    );
  }

  let safeReason = "Workers AI is temporarily unavailable";
  try {
    const options = buildAiOptions(seed, incarnationNumber, maxTokens, false);
    const result = await env.AI.run(model, options);
    const rawText =
      result instanceof ReadableStream
        ? await consumeAiStream(result, () => {})
        : extractRawModelText(result as AiChatCompletionResponse | string);
    const html = sanitizeGeneratedHtml(rawText);
    if (html) {
      return buildCompletedPayload(env, baseCtx, html, model, false);
    }
    safeReason = "Model returned an incomplete webpage";
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    safeReason = toSafePublicError(message);
  }

  return buildCompletedPayload(
    env,
    baseCtx,
    renderFallbackPage(seed, safeReason),
    "offline-fallback",
    true,
    safeReason,
  );
}

function handleStreamGeneration(env: Env): Response {
  const encoder = new TextEncoder();
  const startedAt = Date.now();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(formatSseEvent(event, data)));
      };

      try {
        const { seed, incarnationNumber, promptPreview } = await prepareGenerationContext(env);
        const maxTokens = parseMaxTokens(env.MAX_TOKENS);
        const model = getModel(env);
        const baseCtx = { seed, incarnationNumber, promptPreview, startedAt };

        send("meta", {
          seed,
          incarnationNumber,
          model,
          kvEnabled: isKvEnabled(env),
          promptPreview,
        });

        if (!env.AI || typeof env.AI.run !== "function") {
          const reason = toSafePublicError("Workers AI binding not configured");
          const payload = await buildCompletedPayload(
            env,
            baseCtx,
            renderFallbackPage(seed, reason),
            "offline-fallback",
            true,
            reason,
          );
          send("complete", payload);
          controller.close();
          return;
        }

        let safeReason = "Workers AI is temporarily unavailable";
        try {
          const options = buildAiOptions(seed, incarnationNumber, maxTokens, true);
          const result = await env.AI.run(model, options);
          const rawText = await consumeAiStream(result, (chunk) => {
            send("chunk", { text: chunk });
          });
          const html = sanitizeGeneratedHtml(rawText);
          if (html) {
            const payload = await buildCompletedPayload(env, baseCtx, html, model, false);
            send("complete", payload);
            controller.close();
            return;
          }
          safeReason = "Model returned an incomplete webpage";
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          safeReason = toSafePublicError(message);
        }

        const fallbackPayload = await buildCompletedPayload(
          env,
          baseCtx,
          renderFallbackPage(seed, safeReason),
          "offline-fallback",
          true,
          safeReason,
        );
        send("complete", fallbackPayload);
        controller.close();
      } catch {
        send("error", { message: "Unexpected generation error" });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      ...BASE_SECURITY_HEADERS,
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
      Connection: "keep-alive",
    },
  });
}

async function handleFossilizeRequest(request: Request, url: URL, env: Env): Promise<Response> {
  if (!isSameOriginPost(request, url)) {
    return Response.json({ error: "Cross-origin requests are not allowed" }, { status: 403 });
  }

  if (!checkRateLimit(request, "fossilize", MAX_FOSSILIZE_PER_MIN)) {
    return Response.json({ error: "Too many fossilize requests" }, { status: 429 });
  }

  let body: { id?: unknown };
  try {
    body = (await request.json()) as { id?: unknown };
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof body.id !== "string" || !SEED_ID_PATTERN.test(body.id)) {
    return Response.json({ error: "Invalid or missing page seed id" }, { status: 400 });
  }

  const promoted = await fossilizeById(env, body.id);
  if (!promoted) {
    return Response.json(
      { error: "Page not found or expired; only recently generated pages can be fossilized" },
      { status: 404 },
    );
  }

  return Response.json(
    {
      ok: true,
      id: promoted.summary.id,
      url: `/p/${promoted.summary.id}`,
      alreadyFossilized: promoted.alreadyFossilized,
      kvEnabled: isKvEnabled(env),
      summary: promoted.summary,
    },
    { status: promoted.alreadyFossilized ? 200 : 201 },
  );
}

async function handleAdminPoolRefresh(request: Request, env: Env): Promise<Response> {
  const configuredSecret = env.ADMIN_SECRET?.trim();
  if (!configuredSecret) {
    return Response.json({ error: "Manual pool refresh is disabled" }, { status: 403 });
  }

  const authHeader = request.headers.get("authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !constantTimeEquals(match[1].trim(), configuredSecret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pool = await getEntropyPool(env, { forceRefresh: true });
  return Response.json({
    ok: true,
    source: pool.source,
    model: pool.model,
    generatedAt: pool.generatedAt,
    combinations: countPoolCombinations(pool),
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;

    // Never burn free AI neurons on HEAD or speculative browser prefetches.
    if (request.method === "HEAD") {
      return new Response(null, { status: 200 });
    }
    if (isPrefetchRequest(request)) {
      return new Response(null, { status: 204 });
    }

    // POST endpoints
    if (request.method === "POST") {
      if (pathname === "/api/fossilize") {
        return handleFossilizeRequest(request, url, env);
      }
      if (pathname === "/api/pool/refresh") {
        return handleAdminPoolRefresh(request, env);
      }
      return new Response("Method Not Allowed", { status: 405 });
    }

    if (request.method !== "GET") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    // Block crawlers so search bots don't drain your daily 10,000 free neurons.
    if (pathname === "/robots.txt") {
      return new Response("User-agent: *\nDisallow: /\n", {
        headers: {
          ...BASE_SECURITY_HEADERS,
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    if (pathname === "/favicon.ico") {
      return new Response(FAVICON_SVG, {
        headers: {
          ...BASE_SECURITY_HEADERS,
          "Content-Type": "image/svg+xml",
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    if (pathname === "/health") {
      const stats = await getGlobalStats(env);
      return Response.json(
        {
          ok: true,
          name: "Ephemera",
          model: getModel(env),
          ...stats,
        },
        { headers: { ...BASE_SECURITY_HEADERS, "Cache-Control": "no-store" } },
      );
    }

    // Inspect active idea pool (pure KV read — never calls Workers AI)
    if (pathname === "/api/pool") {
      const pool = (await getCachedPool(env)) ?? BOOTSTRAP_POOL;
      return Response.json(
        {
          ...pool,
          combinations: countPoolCombinations(pool),
        },
        { headers: { ...BASE_SECURITY_HEADERS, "Cache-Control": "no-store" } },
      );
    }

    // Fossil Museum JSON API & HTML Gallery (pure KV reads — never calls Workers AI)
    if (pathname === "/api/museum") {
      const [fossils, stats, cachedPool] = await Promise.all([
        listMuseumFossils(env),
        getGlobalStats(env),
        getCachedPool(env),
      ]);
      const pool = cachedPool ?? BOOTSTRAP_POOL;
      return Response.json(
        {
          stats,
          pool: {
            source: pool.source,
            model: pool.model,
            generatedAt: pool.generatedAt,
            combinations: countPoolCombinations(pool),
          },
          fossils,
        },
        { headers: { ...BASE_SECURITY_HEADERS, "Cache-Control": "no-store" } },
      );
    }

    if (pathname === "/museum") {
      const [fossils, stats, cachedPool] = await Promise.all([
        listMuseumFossils(env),
        getGlobalStats(env),
        getCachedPool(env),
      ]);
      const pool = cachedPool ?? BOOTSTRAP_POOL;
      return new Response(renderMuseumPage(fossils, stats, pool), {
        headers: {
          ...BASE_SECURITY_HEADERS,
          "Content-Security-Policy": SHELL_CSP,
          "X-Robots-Tag": "noindex, nofollow",
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    // Fossilized Permalink Viewer: /p/<id> and /p/<id>/raw
    const fossilMatch = pathname.match(/^\/p\/(eph-[a-z2-9]{6})(\/raw)?$/);
    if (fossilMatch) {
      const [, fossilId, isRaw] = fossilMatch;
      const fossil = await getFossil(env, fossilId);
      if (!fossil) {
        return new Response("Fossil not found in the Ephemera Museum.", {
          status: 404,
          headers: BASE_SECURITY_HEADERS,
        });
      }
      if (isRaw) {
        return new Response(fossil.html, {
          headers: {
            ...BASE_SECURITY_HEADERS,
            "Content-Type": "text/html; charset=utf-8",
            "Content-Security-Policy": GENERATED_PAGE_HEADER_CSP,
            "X-Robots-Tag": "noindex, nofollow",
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Ephemera-Incarnation": String(fossil.incarnationNumber),
          },
        });
      }
      return new Response(renderFossilViewerPage(fossil), {
        headers: {
          ...BASE_SECURITY_HEADERS,
          "Content-Security-Policy": SHELL_CSP,
          "X-Robots-Tag": "noindex, nofollow",
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    // Rate-limit generation endpoints
    if (pathname === "/api/stream" || pathname === "/api/generate" || pathname === "/raw" || searchParams.get("raw") === "1") {
      if (!checkRateLimit(request, "generate", MAX_GENERATE_PER_MIN)) {
        return Response.json(
          { error: "Rate limit exceeded — please wait a moment before rolling another page" },
          { status: 429, headers: BASE_SECURITY_HEADERS },
        );
      }
    }

    if (pathname === "/api/stream") {
      return handleStreamGeneration(env);
    }

    if (pathname === "/api/generate") {
      const payload = await generateDynamicPage(env);
      return Response.json(payload, {
        headers: {
          ...BASE_SECURITY_HEADERS,
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
          "X-Page-Seed": payload.seed.id,
          "X-Ephemera-Incarnation": String(payload.incarnationNumber),
          "X-AI-Model": payload.model,
        },
      });
    }

    if (pathname === "/raw" || searchParams.get("raw") === "1") {
      const payload = await generateDynamicPage(env);
      return new Response(payload.html, {
        headers: {
          ...BASE_SECURITY_HEADERS,
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
          "Content-Security-Policy": GENERATED_PAGE_HEADER_CSP,
          "X-Robots-Tag": "noindex, nofollow",
          "X-Page-Seed": payload.seed.id,
          "X-Ephemera-Incarnation": String(payload.incarnationNumber),
          "X-AI-Model": payload.model,
          "X-Generation-Ms": String(payload.generationMs),
          "X-Fallback-Mode": payload.fallback ? "1" : "0",
        },
      });
    }

    // Default `/`: Instant Live Streaming Construction Shell
    return new Response(renderHostShell(), {
      headers: {
        ...BASE_SECURITY_HEADERS,
        "Content-Security-Policy": SHELL_CSP,
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  },
};
