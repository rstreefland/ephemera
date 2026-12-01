# Ephemera

A 100% Cloudflare free-tier side project where **every visit streams a completely different, self-contained interactive webpage on the fly** using **Google Gemma 4 26B-A4B** on Cloudflare Workers AI.

## Features

- **100% Cloudflare Free Tier ($0/month):**
  - **Workers AI** (10,000 free Neurons/day): Uses `@cf/google/gemma-4-26b-a4b-it` (~61 Neurons/page ≈ **130–165 freshly generated pages/day**).
  - **Cloudflare KV** (100k reads/day, 1k writes/day, 1 GB free): Powers the Fossil Museum, Global Incarnation Counter, and 24-hour LLM-Dreamed Idea Pool. Falls back cleanly to in-memory storage during local dev if KV isn't bound yet.
- **LLM-Dreamed Idea Pool (`src/pool.ts`):** Once every 24 hours (~25 Neurons/day), Gemma 4 invents a fresh pool of archetypes, aesthetics, palettes, layouts, interactive twists, voices, and signature details—cached in KV so every visit rolls a random combination at zero extra AI cost.
- **Live Streaming Construction Mode (`/api/stream`):** Tokens stream live from Workers AI into a dark-glass code viewport before cross-fading smoothly into the rendered sandboxed webpage.
- **Fossil Museum (`/museum` & `/p/<id>`):** Click **📌 Fossilize** to permanently save any generated gem in Cloudflare KV under a shareable permalink.
- **Global Incarnation Counter:** Every generated page receives a sequential incarnation number (`Incarnation #1`, `#2`, `#3`…).

## Built-In Security Controls

- **Zero Prompt Injection Surface:** No user-supplied text (no custom themes, no mutation prompts) ever enters any LLM prompt.
- **Server-Side Fossilization Only:** `POST /api/fossilize` accepts only `{ id }` and promotes the server-stored HTML from `ephemeral:<id>` (never accepting arbitrary client HTML), with same-origin CSRF checks and idempotent writes.
- **Defense-in-Depth Sandboxing:** Every generated HTML document has `<meta http-equiv>`, `<base>`, `<iframe>`, `<object>`, and `<embed>` stripped, gets a strict embedded `<meta http-equiv="Content-Security-Policy">` (`default-src 'none'; connect-src 'none'; form-action 'none';`), and renders inside `<iframe sandbox="allow-scripts" allow="" referrerpolicy="no-referrer">`.
- **Admin-Gated Pool Refresh & Rate Limiting:** `POST /api/pool/refresh` is disabled unless `ADMIN_SECRET` is configured (`wrangler secret put ADMIN_SECRET`). Generation and fossilize endpoints enforce per-IP isolate rate limits (and you can add 1 free Cloudflare WAF rate-limiting rule in the Cloudflare Dashboard for global edge-wide enforcement).

## Quickstart & Deploy

```bash
npm install
npx wrangler login
npx wrangler kv namespace create EPHEMERA_KV
```

Uncomment `kv_namespaces` in `wrangler.jsonc` with your returned namespace `id`, then:

```bash
npm run dev      # Local dev against remote Workers AI
npm run deploy   # Deploy to your free *.workers.dev URL
npm test         # Run unit & security tests locally
```

## Routes

- `/` — Live Streaming Construction Shell
- `/api/stream` — SSE stream (`event: meta`, `event: chunk`, `event: complete`)
- `/api/generate` — Non-streaming JSON generation endpoint
- `/raw` (or `/?raw=1`) — Direct standalone LLM-generated HTML with strict CSP
- `/museum` & `/api/museum` — Fossil Museum gallery & JSON index
- `/p/<id>` & `/p/<id>/raw` — Permanent Fossil viewer & raw HTML download
- `POST /api/fossilize` — Promotes a server-generated page ID to a permanent Fossil
- `GET /api/pool` — Inspect today's LLM-dreamed idea pool
- `POST /api/pool/refresh` — Admin-only manual refresh (requires `Authorization: Bearer <ADMIN_SECRET>`)
- `/health` — Zero-AI status & global stats
