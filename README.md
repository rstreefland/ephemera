# Ephemera

Every visit to **Ephemera** asks an LLM to design and code a completely original, self-contained webpage on the fly. Tokens stream live into a dark syntax-highlighted terminal before cross-fading into the finished interactive webpage. Once you dream up another, the previous page vanishes forever, unless you choose to save it to the **Dream archive**.

Live at [ephemera.streefland.co.uk](https://ephemera.streefland.co.uk/) · [Dream archive](https://ephemera.streefland.co.uk/dreams)

---

## Motivation

Ephemera is an experiment with three goals:

1. **Exploring the future of on-demand UI:** What might the web feel like when interfaces are no longer static templates fetched from a server, but living artefacts dreamed up, coded, and streamed on demand for a single moment?
2. **Stretching free-tier open models:** Can a fast, free-tier model like **Google Gemma 4 26B-A4B** running on Cloudflare Workers AI's daily free allowance (10,000 Neurons/day, $0/month) consistently produce surprising, witty, self-contained HTML/CSS/SVG/JS experiences without falling into generic "AI slop" templates?
3. **A bit of a modern art experiment:** Treating a webpage like a fleeting digital installation or dream that exists for a single visitor and disappears the moment you move on, unless someone decides it is worth keeping in the Dream archive.

This project was built using **Gemini 4 Neon**.

---

## How It Works (Architecture)

```text
Visitor opens /
   │
   ▼
Instant Host Shell (src/shell.ts) ──► Zero AI calls, paints in <30ms
   │
   │  EventSource GET /api/stream
   ▼
Cloudflare Worker (src/index.ts)
   ├── 1. Entropy Engine (src/entropy.ts)
   │      Collides Format × Subject × World × Aesthetic × Layout ×
   │      Interactive Twist × Typography × Voice × Signature Detail
   │      + procedural HSL colour palette + anti-repeat shuffle deck
   │      (Zero AI neurons, zero user input)
   │
   ├── 2. Workers AI Stream (src/prompt.ts + src/stream.ts)
   │      Streams raw HTML5/CSS/SVG/JS from @cf/google/gemma-4-26b-a4b-it
   │      with thinking disabled (enable_thinking: false)
   │      Emits SSE: event: meta → event: chunk → event: complete
   │
   ├── 3. HTML Hardening (src/html.ts)
   │      Strips markdown fences, <think>, <meta http-equiv>, <base>,
   │      <iframe>, <object>, <embed> and embeds a strict CSP <meta> tag
   │
   └── 4. Cloudflare KV (src/storage.ts)
          • Increments global dream counter (meta:incarnation_count)
          • Caches generated HTML temporarily for 1h (ephemeral:<id>)
          • POST /api/keep promotes server-stored HTML by ID only
            into permanent archive keys read by GET /dreams & /dreams/<id>
```

### Preventing LLM Mode Collapse
If you ask an LLM to *"make a random website"*, it quickly collapses into the same handful of clichés. Ephemera avoids this before inference even begins by rolling an orthogonal creative brief across **9 massive curated arrays** (**2,351 unique entries**: 362 formats, 543 subjects, 279 worlds, 313 aesthetics, 181 layouts, 230 interactive twists, 115 typography pairings, 164 voices, and 164 signature details = **2.2 sextillion** static briefs) plus **procedurally generated 3-colour HSL palettes** and a per-isolate **anti-repeat shuffle deck** (last 40 picks excluded).

### Security & Free-Tier Protections
- **Zero prompt-injection surface:** No user-supplied text ever reaches the LLM prompt.
- **Server-side archiving only:** `POST /api/keep` accepts only `{ id }` and promotes the server-stored HTML from `ephemeral:<id>` (never accepting arbitrary client HTML), enforced with same-origin CSRF checks and idempotent writes.
- **Defence-in-depth sandboxing:** Generated pages render inside `<iframe sandbox="allow-scripts" allow="" referrerpolicy="no-referrer">` with an embedded strict CSP (`default-src 'none'; connect-src 'none'; form-action 'none';`) so generated code cannot make external requests, submit forms, or escape the frame.
- **Quota & bot guards:** `/robots.txt` allows indexing of `/` and `/dreams` while disallowing `/api/` and `/raw`, and AI endpoints reject known crawler user agents so indexing costs zero AI neurons; `/favicon.ico`, `HEAD`, `/health`, `/dreams`, and prefetch requests never call AI; per-IP rate limiting caps burst traffic; and if the daily 10,000-Neuron allowance runs out, visitors see a moonlit resting page with a live countdown to `00:00 UTC` and a link to browse the Dream archive.

---

## Project Structure

| File | Role |
| :--- | :--- |
| `src/index.ts` | Cloudflare Worker router, SSE streaming, rate limiting, and security headers |
| `src/entropy.ts` | Combinatorial creative director, anti-repeat shuffle decks, and procedural HSL palette generator |
| `src/prompt.ts` | System & user prompts tuned for concise, self-contained UK English HTML5/CSS/SVG/JS |
| `src/stream.ts` | Workers AI SSE stream consumer and event formatter |
| `src/html.ts` | Output extractor, dangerous-tag stripper, and embedded CSP hardener |
| `src/shell.ts` | Instant dark-terminal streaming shell, sandboxed iframe stage, and floating HUD |
| `src/archive.ts` | The Dream Archive (`/dreams`) and single-dream viewer (`/dreams/<id>`) |
| `src/fallback.ts` | Graceful quota-exhausted resting screen with `00:00 UTC` countdown |
| `src/storage.ts` | Cloudflare KV persistence with automatic in-memory fallback for local development |
| `test/worker.test.ts` | Unit and security test suite run via Node's built-in test runner |

---

## Local Development & Deployment

```bash
npm install
npm run typecheck
npm test
npm run dev      # Run locally against remote Workers AI
npm run deploy   # Deploy to Cloudflare Workers
```

---

## Licence

MIT Licence. See [LICENSE](./LICENSE) for details.
