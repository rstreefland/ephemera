# Ephemera

A 100% Cloudflare free-tier side project styled as a **Moonlit Paper Theatre**, where every visit streams a completely different, self-contained interactive webpage on the fly using **Google Gemma 4 26B-A4B** on Cloudflare Workers AI.

## Features

- **100% Cloudflare Free Tier ($0/month):**
  - **Workers AI** (10,000 free Neurons/day): Uses `@cf/google/gemma-4-26b-a4b-it` with thinking disabled for fast streaming and ~150+ pages/day.
  - **Cloudflare KV** (100k reads/day, 1k writes/day, 1 GB free): Powers the Fossil Museum and Global Scene Counter. Falls back cleanly to in-memory storage during local dev if KV isn't bound yet.
- **High-Entropy Combinatorial Director (`src/entropy.ts`):** Collides **32 page formats × 48 strange subjects × 24 worlds** (36,864 concepts) with **28 aesthetics**, **16 layouts**, **20 interactive twists**, **10 typography styles**, **14 voices**, **14 signature details**, **anti-repeat shuffle decks**, and **procedurally generated HSL colour palettes** at zero extra AI cost.
- **Live Streaming Construction Mode (`/api/stream`):** Tokens stream live from Workers AI into a dark syntax-highlighted terminal before cross-fading smoothly into the rendered sandboxed webpage.
- **Fossil Museum (`/museum` & `/p/<id>`):** Click **Fossilise** to permanently preserve any generated gem in Cloudflare KV, open it anytime, or download its standalone `.html`.

## Built-In Security Controls

- **Zero Prompt Injection Surface:** No user-supplied text ever enters any LLM prompt.
- **Server-Side Fossilisation Only:** `POST /api/fossilise` accepts only `{ id }` and promotes the server-stored HTML from `ephemeral:<id>` (never accepting arbitrary client HTML), with same-origin CSRF checks and idempotent writes.
- **Defense-in-Depth Sandboxing:** Every generated HTML document has `<meta http-equiv>`, `<base>`, `<iframe>`, `<object>`, and `<embed>` stripped, gets a strict embedded `<meta http-equiv="Content-Security-Policy">` (`default-src 'none'; connect-src 'none'; form-action 'none';`), and renders inside `<iframe sandbox="allow-scripts" allow="" referrerpolicy="no-referrer">`.
- **Per-IP Rate Limiting & Bot Guards:** `/robots.txt` blocks crawlers; `/favicon.ico`, `HEAD`, and prefetch requests never touch Workers AI; `/museum` and `/health` do pure KV reads with zero AI calls.

## Commands

```bash
npm install
npm run typecheck
npm test
npm run dev
npm run deploy
```
