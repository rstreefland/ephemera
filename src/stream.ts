import { extractRawModelText } from "./html.ts";
import type { AiChatCompletionResponse, AiRunResult } from "./types.ts";

/**
 * Extracts incremental text delta from a single SSE JSON payload from Workers AI.
 * Supports both native Workers AI (`{ response: "..." }`) and OpenAI-compatible
 * (`{ choices: [{ delta: { content: "..." } }] }`) stream formats.
 */
export function extractSseDelta(jsonPayload: string): string {
  const trimmed = jsonPayload.trim();
  if (!trimmed || trimmed === "[DONE]") {
    return "";
  }
  try {
    const parsed = JSON.parse(trimmed) as {
      response?: unknown;
      choices?: Array<{
        delta?: { content?: unknown };
        message?: { content?: unknown };
      }>;
    };
    if (typeof parsed.response === "string") {
      return parsed.response;
    }
    const delta = parsed.choices?.[0]?.delta?.content;
    if (typeof delta === "string") {
      return delta;
    }
    const msg = parsed.choices?.[0]?.message?.content;
    if (typeof msg === "string") {
      return msg;
    }
  } catch {
    // Ignore malformed partial JSON frames
  }
  return "";
}

/**
 * Consumes a Workers AI result (either an SSE ReadableStream or a non-streaming
 * completion object), invoking `onChunk` for each text fragment and returning
 * the full accumulated raw string.
 */
export async function consumeAiStream(
  result: AiRunResult,
  onChunk: (text: string) => void | Promise<void>,
): Promise<string> {
  if (!(result instanceof ReadableStream)) {
    const full = extractRawModelText(result as AiChatCompletionResponse | string);
    if (full) {
      await onChunk(full);
    }
    return full;
  }

  const reader = result.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let accumulated = "";

  const processLine = async (rawLine: string) => {
    const line = rawLine.trim();
    if (!line || !line.startsWith("data:")) {
      return;
    }
    const payload = line.slice(5).trim();
    const delta = extractSseDelta(payload);
    if (delta) {
      accumulated += delta;
      await onChunk(delta);
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        await processLine(line);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) {
      for (const line of buffer.split(/\r?\n/)) {
        await processLine(line);
      }
    }
  } finally {
    reader.releaseLock();
  }

  return accumulated;
}

export function formatSseEvent(eventName: string, data: unknown): string {
  return `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
}
