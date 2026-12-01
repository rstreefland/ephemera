export interface AiChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AiRunOptions {
  messages: AiChatMessage[];
  max_tokens?: number;
  temperature?: number;
  top_p?: number;
  stream?: boolean;
  chat_template_kwargs?: {
    enable_thinking?: boolean;
  };
}

export interface AiChatCompletionResponse {
  response?: string;
  choices?: Array<{
    message?: {
      content?: string | null;
      reasoning_content?: string | null;
    };
  }>;
}

export type AiRunResult = AiChatCompletionResponse | ReadableStream<Uint8Array> | string;

export interface AiBinding {
  run(model: string, input: AiRunOptions): Promise<AiRunResult>;
}

export interface KvPutOptions {
  expirationTtl?: number;
}

export interface KvNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: KvPutOptions): Promise<void>;
}

export interface Env {
  AI: AiBinding;
  EPHEMERA_KV?: KvNamespaceLike;
  AI_MODEL?: string;
  MAX_TOKENS?: string;
  /** Optional Worker secret (`wrangler secret put ADMIN_SECRET`) to enable manual POST /api/pool/refresh */
  ADMIN_SECRET?: string;
}

export interface EntropyPool {
  archetypes: string[];
  aesthetics: string[];
  palettes: string[];
  layouts: string[];
  interactiveTwists: string[];
  typography: string[];
  voices: string[];
  unexpectedDetails: string[];
  source: "llm" | "bootstrap";
  model: string;
  generatedAt: string;
}

export interface PageSeed {
  id: string;
  archetype: string;
  aesthetic: string;
  palette: string;
  layout: string;
  interactiveTwist: string;
  typography: string;
  voice: string;
  unexpectedDetail: string;
  poolSource: "llm" | "bootstrap";
}

export interface GeneratedPagePayload {
  html: string;
  title: string;
  incarnationNumber: number;
  seed: PageSeed;
  model: string;
  generationMs: number;
  fallback: boolean;
  fallbackReason?: string;
  kvEnabled: boolean;
  canFossilize: boolean;
  promptPreview: {
    system: string;
    user: string;
  };
}

export interface FossilSummary {
  id: string;
  incarnationNumber: number;
  title: string;
  archetype: string;
  aesthetic: string;
  palette: string;
  model: string;
  fossilizedAt: string;
}

export interface FossilRecord extends FossilSummary {
  html: string;
  seed: PageSeed;
  generationMs: number;
}

export interface EphemeralPageRecord {
  id: string;
  incarnationNumber: number;
  title: string;
  html: string;
  seed: PageSeed;
  model: string;
  generationMs: number;
  createdAt: string;
}

export interface GlobalStats {
  totalIncarnations: number;
  totalFossilized: number;
  kvEnabled: boolean;
}
