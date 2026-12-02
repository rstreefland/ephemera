import type { AiChatCompletionResponse } from "./types.ts";

/**
 * Strict CSP embedded inside every generated HTML document (and sent as an HTTP header
 * on /raw and /p/<id>/raw). Blocks all external network fetches, external images/scripts,
 * forms, plugins, and base-URI hijacking to enforce 100% self-contained pages even inside
 * <iframe srcdoc>.
 */
export const GENERATED_PAGE_META_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  "script-src 'unsafe-inline'",
  "img-src data:",
  "font-src data:",
  "media-src data:",
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
  "object-src 'none'",
].join("; ");

export const GENERATED_PAGE_HEADER_CSP = `${GENERATED_PAGE_META_CSP}; frame-ancestors 'none'`;

const CSP_META_TAG = `<meta http-equiv="Content-Security-Policy" content="${GENERATED_PAGE_META_CSP}">`;
const VIEWPORT_META_TAG = `<meta name="viewport" content="width=device-width, initial-scale=1">`;
const MOBILE_SCROLL_STYLE_TAG = `<style data-ephemera-mobile>
@media (max-width: 768px), (hover: none) and (pointer: coarse) {
  html {
    height: auto !important;
    min-height: 100% !important;
    overflow-y: auto !important;
    -webkit-overflow-scrolling: touch;
    touch-action: auto !important;
  }
  body {
    height: auto !important;
    min-height: 100% !important;
    max-height: none !important;
    overflow-y: visible !important;
    touch-action: auto !important;
    padding-bottom: calc(88px + env(safe-area-inset-bottom, 0px)) !important;
  }
}
</style>`;

/**
 * Ensures generated webpages remain scrollable on mobile touch viewports even when an LLM
 * styles html/body with fixed 100vh heights or overflow: hidden, and guarantees a viewport
 * meta tag is present. Idempotent so it is safe to run on already-archived dreams.
 */
export function ensureMobileScrollable(html: string): string {
  let out = html;

  if (!/<meta\b[^>]*\bname\s*=\s*["']?viewport["']?/i.test(out)) {
    if (/<head\b[^>]*>/i.test(out)) {
      out = out.replace(/<head\b[^>]*>/i, (match) => `${match}\n${VIEWPORT_META_TAG}`);
    } else {
      out = `${VIEWPORT_META_TAG}\n${out}`;
    }
  }

  if (!out.includes("data-ephemera-mobile")) {
    if (/<\/head>/i.test(out)) {
      out = out.replace(/<\/head>/i, `${MOBILE_SCROLL_STYLE_TAG}\n</head>`);
    } else if (/<head\b[^>]*>/i.test(out)) {
      out = out.replace(/<head\b[^>]*>/i, (match) => `${match}\n${MOBILE_SCROLL_STYLE_TAG}`);
    } else {
      out = `${MOBILE_SCROLL_STYLE_TAG}\n${out}`;
    }
  }

  return out;
}

/**
 * Normalizes different Workers AI response shapes (OpenAI-style `choices` vs
 * legacy `{ response: string }` vs raw string).
 */
export function extractRawModelText(result: AiChatCompletionResponse | string): string {
  if (typeof result === "string") {
    return result;
  }

  const choiceContent = result.choices?.[0]?.message?.content;
  if (typeof choiceContent === "string" && choiceContent.trim().length > 0) {
    return choiceContent;
  }

  if (typeof result.response === "string" && result.response.trim().length > 0) {
    return result.response;
  }

  const reasoning = result.choices?.[0]?.message?.reasoning_content;
  if (typeof reasoning === "string" && /<html[\s>]|<!doctype\s+html/i.test(reasoning)) {
    return reasoning;
  }

  return "";
}

/**
 * Removes potentially dangerous tags (meta refresh/CSP overrides, base tags, nested
 * frames/objects) and injects our strict self-contained CSP meta tag at the top of <head>.
 */
function hardenHtmlDocument(html: string): string {
  let hardened = html
    // Strip any meta http-equiv (e.g., meta refresh redirect or weaker CSP)
    .replace(/<meta\b[^>]*\bhttp-equiv\b[^>]*>/gi, "")
    // Strip <base> tags
    .replace(/<base\b[^>]*>/gi, "")
    // Strip nested iframes, objects, and embeds
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, "")
    .replace(/<iframe\b[^>]*>/gi, "")
    .replace(/<object\b[\s\S]*?<\/object>/gi, "")
    .replace(/<embed\b[^>]*>/gi, "");

  if (/<head\b[^>]*>/i.test(hardened)) {
    hardened = hardened.replace(/<head\b[^>]*>/i, (match) => `${match}\n${CSP_META_TAG}`);
  } else if (/<html\b[^>]*>/i.test(hardened)) {
    hardened = hardened.replace(
      /<html\b[^>]*>/i,
      (match) => `${match}\n<head>\n${CSP_META_TAG}\n</head>`,
    );
  } else {
    hardened = `${CSP_META_TAG}\n${hardened}`;
  }

  return ensureMobileScrollable(hardened);
}

/**
 * Strips <think> blocks, markdown code fences, and conversational prose around
 * the LLM's HTML output, hardens the HTML with a strict embedded CSP meta tag,
 * and returns a clean standalone HTML5 document (or null if unusable).
 */
export function sanitizeGeneratedHtml(raw: string): string | null {
  if (!raw || typeof raw !== "string") {
    return null;
  }

  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  if (/^<think>/i.test(cleaned)) {
    const htmlStart = cleaned.search(/<!doctype\s+html|<html[\s>]/i);
    if (htmlStart !== -1) {
      cleaned = cleaned.slice(htmlStart);
    }
  }

  const fenceMatch = cleaned.match(/```(?:html|htm)?\s*([\s\S]*?)```/i);
  if (fenceMatch && /<html|<body|<!doctype/i.test(fenceMatch[1])) {
    cleaned = fenceMatch[1].trim();
  } else {
    cleaned = cleaned.replace(/^```(?:html|htm)?\s*/i, "").replace(/\s*```$/i, "").trim();
  }

  const docStart = cleaned.search(/<!doctype\s+html|<html[\s>]/i);
  if (docStart === -1) {
    if (/<(style|div|main|section|header|h1|canvas|svg)[\s>]/i.test(cleaned)) {
      const wrapped = `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Untitled Ephemera</title>\n</head>\n<body>\n${cleaned}\n</body>\n</html>`;
      return hardenHtmlDocument(wrapped);
    }
    return null;
  }

  cleaned = cleaned.slice(docStart);
  const docEnd = cleaned.search(/<\/html>/i);
  if (docEnd !== -1) {
    cleaned = cleaned.slice(0, docEnd + "</html>".length);
  } else {
    if (!/<\/body>/i.test(cleaned)) {
      cleaned += "\n</body>";
    }
    cleaned += "\n</html>";
  }

  if (!/^<!doctype\s+html/i.test(cleaned)) {
    cleaned = `<!DOCTYPE html>\n${cleaned}`;
  }

  if (cleaned.length < 120) {
    return null;
  }

  return hardenHtmlDocument(cleaned);
}

export function extractHtmlTitle(html: string, fallbackTitle: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) {
    return fallbackTitle;
  }
  const title = match[1].replace(/\s+/g, " ").trim();
  return title.length > 0 ? title.slice(0, 120) : fallbackTitle;
}
