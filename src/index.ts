import { renderArchivePage, renderDreamViewerPage } from "./archive.ts";
import { countStaticCombinations, rollPageSeed, SEED_ID_PATTERN } from "./entropy.ts";
import { renderFallbackPage } from "./fallback.ts";
import {
  extractHtmlTitle,
  extractRawModelText,
  GENERATED_PAGE_HEADER_CSP,
  sanitizeGeneratedHtml,
} from "./html.ts";
import { buildGenerationMessages, buildUserPrompt, WEBPAGE_SYSTEM_PROMPT } from "./prompt.ts";
import { renderHostShell } from "./shell.ts";
import {
  getGlobalStats,
  getKeptDream,
  isKvEnabled,
  keepDreamById,
  listKeptDreams,
  nextDreamNumber,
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
 * Security headers applied to Ephemera's own HTML shells (/, /dreams, /dreams/<id>).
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

// Moonlit Paper Theatre crescent moon favicon
const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#141928"/><path d="M38 12A20 20 0 1 0 52 44A15 15 0 1 1 38 12Z" fill="#e6ad5e"/></svg>`;

// Lightweight best-effort per-isolate rate limiter
const RATE_WINDOW_MS = 60_000;
const MAX_GENERATE_PER_MIN = 12;
const MAX_KEEP_PER_MIN = 6;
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

const CRAWLER_UA_PATTERN =
  /googlebot|bingbot|duckduckbot|baiduspider|yandexbot|slurp|applebot|semrushbot|ahrefsbot|mj12bot|bytespider|gptbot|claudebot|ccbot|facebookexternalhit|twitterbot|slackbot|discordbot|linkedinbot|whatsapp/i;

function isCrawlerUserAgent(request: Request): boolean {
  const ua = request.headers.get("user-agent") ?? "";
  return CRAWLER_UA_PATTERN.test(ua);
}

function isQuotaError(message: string): boolean {
  return /quota|neuron|limit|429|rate.?limit|daily/i.test(message);
}

/**
 * Sanitises error details so internal stack traces or upstream internals
 * are never exposed to visitors.
 */
function toSafePublicError(rawMessage: string): string {
  if (isQuotaError(rawMessage)) {
    return "Daily free AI allowance reached (resets at 00:00 UTC)";
  }
  if (/binding/i.test(rawMessage)) {
    return "AI generator is not configured";
  }
  return "AI generator is temporarily unavailable";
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

function buildAiOptions(seed: PageSeed, maxTokens: number, stream: boolean): AiRunOptions {
  return {
    messages: buildGenerationMessages(seed),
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
  dreamNumber: number;
  promptPreview: { system: string; user: string };
}> {
  const dreamNumber = await nextDreamNumber(env);
  const seed = rollPageSeed();
  const promptPreview = {
    system: WEBPAGE_SYSTEM_PROMPT,
    user: buildUserPrompt(seed),
  };

  return { seed, dreamNumber, promptPreview };
}

async function buildCompletedPayload(
  env: Env,
  ctx: {
    seed: PageSeed;
    dreamNumber: number;
    promptPreview: { system: string; user: string };
    startedAt: number;
  },
  html: string,
  model: string,
  fallback: boolean,
  fallbackReason?: string,
): Promise<GeneratedPagePayload> {
  const title = extractHtmlTitle(html, `Dream #${ctx.dreamNumber}`);
  const generationMs = Date.now() - ctx.startedAt;

  // Store only genuinely AI-generated dreams (never offline fallback pages) so
  // `POST /api/keep` can promote them strictly server-side by ID.
  if (!fallback) {
    await saveEphemeralPage(env, {
      id: ctx.seed.id,
      dreamNumber: ctx.dreamNumber,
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
    dreamNumber: ctx.dreamNumber,
    seed: ctx.seed,
    model,
    generationMs,
    fallback,
    fallbackReason,
    kvEnabled: isKvEnabled(env),
    canKeep: !fallback,
    promptPreview: ctx.promptPreview,
  };
}

export async function generateDynamicPage(env: Env): Promise<GeneratedPagePayload> {
  const startedAt = Date.now();
  const { seed, dreamNumber, promptPreview } = await prepareGenerationContext(env);
  const maxTokens = parseMaxTokens(env.MAX_TOKENS);
  const model = getModel(env);
  const baseCtx = { seed, dreamNumber, promptPreview, startedAt };

  if (!env.AI || typeof env.AI.run !== "function") {
    const reason = toSafePublicError("AI binding not configured");
    return buildCompletedPayload(
      env,
      baseCtx,
      renderFallbackPage(seed, reason),
      "offline-fallback",
      true,
      reason,
    );
  }

  let safeReason = "AI generator is temporarily unavailable";
  try {
    const options = buildAiOptions(seed, maxTokens, false);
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
        const { seed, dreamNumber, promptPreview } = await prepareGenerationContext(env);
        const maxTokens = parseMaxTokens(env.MAX_TOKENS);
        const model = getModel(env);
        const baseCtx = { seed, dreamNumber, promptPreview, startedAt };

        send("meta", {
          seed,
          dreamNumber,
          model,
          kvEnabled: isKvEnabled(env),
          promptPreview,
        });

        if (!env.AI || typeof env.AI.run !== "function") {
          const reason = toSafePublicError("AI binding not configured");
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

        let safeReason = "AI generator is temporarily unavailable";
        try {
          const options = buildAiOptions(seed, maxTokens, true);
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

async function handleKeepRequest(request: Request, url: URL, env: Env): Promise<Response> {
  if (!isSameOriginPost(request, url)) {
    return Response.json({ error: "Cross-origin requests are not allowed" }, { status: 403 });
  }

  if (!checkRateLimit(request, "keep", MAX_KEEP_PER_MIN)) {
    return Response.json({ error: "Too many keep requests" }, { status: 429 });
  }

  let body: { id?: unknown };
  try {
    body = (await request.json()) as { id?: unknown };
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (typeof body.id !== "string" || !SEED_ID_PATTERN.test(body.id)) {
    return Response.json({ error: "Invalid or missing dream seed id" }, { status: 400 });
  }

  const kept = await keepDreamById(env, body.id);
  if (!kept) {
    return Response.json(
      { error: "Dream not found or expired; only recently generated dreams can be kept" },
      { status: 404 },
    );
  }

  return Response.json(
    {
      ok: true,
      id: kept.summary.id,
      url: `/dreams/${kept.summary.id}`,
      alreadyKept: kept.alreadyKept,
      kvEnabled: isKvEnabled(env),
      summary: kept.summary,
    },
    { status: kept.alreadyKept ? 200 : 201 },
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;

    // Never burn free AI allowance on HEAD or speculative browser prefetches.
    if (request.method === "HEAD") {
      return new Response(null, { status: 200 });
    }
    if (isPrefetchRequest(request)) {
      return new Response(null, { status: 204 });
    }

    if (request.method === "POST") {
      if (pathname === "/api/keep") {
        return handleKeepRequest(request, url, env);
      }
      return new Response("Method Not Allowed", { status: 405 });
    }

    if (request.method !== "GET") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    // Allow search engines to index / and /dreams (0 AI neurons), while blocking /api/ and /raw.
    if (pathname === "/robots.txt") {
      return new Response(
        [
          "User-agent: *",
          "Allow: /",
          "Disallow: /api/",
          "Disallow: /raw",
          `Sitemap: ${url.origin}/sitemap.xml`,
          "",
        ].join("\n"),
        {
          headers: {
            ...BASE_SECURITY_HEADERS,
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=86400",
          },
        },
      );
    }

    if (pathname === "/sitemap.xml") {
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${url.origin}/</loc></url>\n  <url><loc>${url.origin}/dreams</loc></url>\n</urlset>\n`;
      return new Response(xml, {
        headers: {
          ...BASE_SECURITY_HEADERS,
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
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
          combinations: countStaticCombinations(),
          ...stats,
        },
        { headers: { ...BASE_SECURITY_HEADERS, "Cache-Control": "no-store" } },
      );
    }

    // The Dream Archive JSON API & HTML Gallery (pure KV reads, never calls AI)
    if (pathname === "/api/dreams") {
      const [dreams, stats] = await Promise.all([
        listKeptDreams(env),
        getGlobalStats(env),
      ]);
      return Response.json(
        {
          stats,
          combinations: countStaticCombinations(),
          dreams,
        },
        { headers: { ...BASE_SECURITY_HEADERS, "Cache-Control": "no-store" } },
      );
    }

    if (pathname === "/dreams") {
      const [dreams, stats] = await Promise.all([
        listKeptDreams(env),
        getGlobalStats(env),
      ]);
      return new Response(renderArchivePage(dreams, stats), {
        headers: {
          ...BASE_SECURITY_HEADERS,
          "Content-Security-Policy": SHELL_CSP,
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    // Kept Dream Permalink Viewer: /dreams/<id> and /dreams/<id>/raw
    const dreamMatch = pathname.match(/^\/dreams\/(eph-[a-z2-9]{6})(\/raw)?$/);
    if (dreamMatch) {
      const [, dreamId, isRaw] = dreamMatch;
      const dream = await getKeptDream(env, dreamId);
      if (!dream) {
        return new Response("Dream not found in the Dream Archive.", {
          status: 404,
          headers: BASE_SECURITY_HEADERS,
        });
      }
      if (isRaw) {
        return new Response(dream.html, {
          headers: {
            ...BASE_SECURITY_HEADERS,
            "Content-Type": "text/html; charset=utf-8",
            "Content-Security-Policy": GENERATED_PAGE_HEADER_CSP,
            "X-Robots-Tag": "noindex, nofollow",
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Ephemera-Dream": String(dream.dreamNumber),
          },
        });
      }
      return new Response(renderDreamViewerPage(dream), {
        headers: {
          ...BASE_SECURITY_HEADERS,
          "Content-Security-Policy": SHELL_CSP,
          "X-Robots-Tag": "noindex, nofollow",
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        },
      });
    }

    // Block crawlers and rate-limit generation endpoints so bots never burn free AI allowance
    if (
      pathname === "/api/stream" ||
      pathname === "/api/generate" ||
      pathname === "/raw" ||
      searchParams.get("raw") === "1"
    ) {
      if (isCrawlerUserAgent(request)) {
        return Response.json(
          { error: "Automated crawlers are not permitted on generation endpoints" },
          {
            status: 403,
            headers: { ...BASE_SECURITY_HEADERS, "X-Robots-Tag": "noindex, nofollow" },
          },
        );
      }
      if (!checkRateLimit(request, "generate", MAX_GENERATE_PER_MIN)) {
        return Response.json(
          { error: "Rate limit exceeded; please wait a moment before dreaming up another page" },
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
          "X-Ephemera-Dream": String(payload.dreamNumber),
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
          "X-Ephemera-Dream": String(payload.dreamNumber),
          "X-AI-Model": payload.model,
          "X-Generation-Ms": String(payload.generationMs),
          "X-Fallback-Mode": payload.fallback ? "1" : "0",
        },
      });
    }

    // Default `/`: Instant Moonlit Paper Theatre Live Streaming Shell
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
