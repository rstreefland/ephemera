# Ephemera

A side project styled as a **Moonlit Paper Theatre**, where every visit dreams up and streams a completely different, self-contained interactive webpage on the fly using **Google Gemma 4 26B-A4B**.

## Features

- **Free-Tier Architecture ($0/month):** Runs on a serverless Worker with a free daily AI allowance and KV archive storage.
- **High-Entropy Combinatorial Director (`src/entropy.ts`):** Collides **32 page formats × 48 strange subjects × 24 worlds** (36,864 concepts) with **28 aesthetics**, **16 layouts**, **20 interactive twists**, **10 typography styles**, **14 voices**, **14 signature details**, **anti-repeat shuffle decks**, and **procedurally generated HSL colour palettes** at zero extra AI cost.
- **Live Streaming Construction Mode (`/api/stream`):** Tokens stream live into a dark syntax-highlighted terminal before cross-fading smoothly into the rendered sandboxed webpage.
- **The Dream Archive (`/dreams` & `/dreams/<id>`):** Click **Keep** to permanently save any dream in the archive, open it anytime, or download its standalone `.html`.

## Built-In Security Controls

- **Zero Prompt Injection Surface:** No user-supplied text ever enters any LLM prompt.
- **Server-Side Archiving Only:** `POST /api/keep` accepts only `{ id }` and promotes the server-stored HTML from `ephemeral:<id>` (never accepting arbitrary client HTML), with same-origin CSRF checks and idempotent writes.
- **Defence-in-Depth Sandboxing:** Every generated HTML document has `<meta http-equiv>`, `<base>`, `<iframe>`, `<object>`, and `<embed>` stripped, gets a strict embedded `<meta http-equiv="Content-Security-Policy">` (`default-src 'none'; connect-src 'none'; form-action 'none';`), and renders inside `<iframe sandbox="allow-scripts" allow="" referrerpolicy="no-referrer">`.
- **Per-IP Rate Limiting & Bot Guards:** `/robots.txt` blocks crawlers; `/favicon.ico`, `HEAD`, and prefetch requests never touch AI; `/dreams` and `/health` do pure archive reads with zero AI calls.

## Commands

```bash
npm install
npm run typecheck
npm test
npm run dev
npm run deploy
```
