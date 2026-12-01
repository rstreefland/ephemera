import { countPoolCombinations } from "./entropy.ts";
import type { EntropyPool, FossilRecord, FossilSummary, GlobalStats } from "./types.ts";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toISOString().replace("T", " ").slice(0, 16) + " UTC";
  } catch {
    return iso;
  }
}

/**
 * Renders the Ephemera Fossil Museum (`/museum`):
 * Shows global incarnation counter, active idea pool status, and every visitor-fossilized specimen.
 */
export function renderMuseumPage(
  fossils: FossilSummary[],
  stats: GlobalStats,
  pool: EntropyPool,
): string {
  const combos = countPoolCombinations(pool);

  const cardsHtml =
    fossils.length === 0
      ? `<div class="empty">
          <h2>The museum shelves are still empty.</h2>
          <p>Roll a webpage on Ephemera and click <strong>&#128204; Fossilize</strong> when you discover a masterpiece worth preserving forever.</p>
          <a class="btn primary" href="/">Conjure a Webpage &rarr;</a>
        </div>`
      : `<div class="grid">
          ${fossils
            .map((item) => {
              return `<article class="card">
                <div class="card-top">
                  <span class="incarnation">Incarnation #${item.incarnationNumber}</span>
                  <span class="tag">${escapeHtml(item.id)}</span>
                </div>
                <h3><a href="/p/${encodeURIComponent(item.id)}">${escapeHtml(item.title)}</a></h3>
                <p class="snippet"><strong>Aesthetic:</strong> ${escapeHtml(item.aesthetic)}</p>
                <p class="snippet"><strong>Concept:</strong> ${escapeHtml(item.archetype)}</p>
                <div class="card-meta">
                  <span>${escapeHtml(item.model.replace(/^@cf\/[^/]+\//, ""))}</span>
                  <span>${escapeHtml(formatDate(item.fossilizedAt))}</span>
                </div>
                <div class="card-actions">
                  <a class="btn primary" href="/p/${encodeURIComponent(item.id)}">Open Fossil</a>
                  <a class="btn" href="/p/${encodeURIComponent(item.id)}/raw" download="ephemera-${item.incarnationNumber}-${escapeHtml(item.id)}.html">&#8595; HTML</a>
                </div>
              </article>`;
            })
            .join("\n")}
        </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fossil Museum — Ephemera</title>
<style>
  :root {
    --bg: #0b0c10;
    --card: #131620;
    --ink: #f4f4f6;
    --muted: #989eb0;
    --border: rgba(255, 255, 255, 0.12);
    --mint: #34d399;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100dvh;
    background:
      radial-gradient(circle at 12% 10%, rgba(139, 108, 255, 0.16), transparent 36%),
      radial-gradient(circle at 88% 12%, rgba(52, 211, 153, 0.12), transparent 36%),
      var(--bg);
    color: var(--ink);
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    padding: clamp(20px, 4vw, 44px) 20px 64px;
  }
  .wrap { width: min(1080px, 100%); margin: 0 auto; }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    padding-bottom: 22px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 24px;
  }
  .kicker {
    margin: 0 0 6px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11.5px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--mint);
  }
  h1 { margin: 0; font-size: clamp(28px, 4.5vw, 42px); letter-spacing: -0.025em; }
  .subtitle { margin: 8px 0 0; color: var(--muted); max-width: 560px; font-size: 15px; line-height: 1.5; }
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 12px;
    margin-bottom: 28px;
  }
  .stat-card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 14px 16px;
  }
  .stat-label {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
  }
  .stat-value {
    font-size: 26px;
    font-weight: 700;
    margin-top: 4px;
    letter-spacing: -0.02em;
  }
  .stat-note { font-size: 12px; color: var(--muted); margin-top: 4px; }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 16px;
  }
  .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .card-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .incarnation {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px;
    font-weight: 700;
    color: var(--mint);
  }
  .tag {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    padding: 3px 8px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    color: #d6dae6;
  }
  .card h3 { margin: 0; font-size: 18px; line-height: 1.25; }
  .card h3 a { color: var(--ink); text-decoration: none; }
  .card h3 a:hover { text-decoration: underline; }
  .snippet {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: var(--muted);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .card-meta {
    margin-top: auto;
    padding-top: 8px;
    border-top: 1px solid rgba(255, 255, 255, 0.07);
    display: flex;
    justify-content: space-between;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    color: var(--muted);
  }
  .card-actions { display: flex; gap: 8px; margin-top: 4px; }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 9px 14px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: rgba(255, 255, 255, 0.06);
    color: var(--ink);
    text-decoration: none;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
  }
  .btn:hover { background: rgba(255, 255, 255, 0.12); }
  .btn.primary { background: #fff; color: #0b0c10; border-color: #fff; }
  .btn.primary:hover { background: #e8e9f2; }
  .empty {
    text-align: center;
    padding: 56px 24px;
    background: var(--card);
    border: 1px dashed var(--border);
    border-radius: 16px;
  }
  .empty p { color: var(--muted); max-width: 440px; margin: 10px auto 20px; line-height: 1.5; }
</style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <p class="kicker">Ephemera Archive &bull; Permanent KV Specimens</p>
        <h1>The Fossil Museum</h1>
        <p class="subtitle">
          Most Ephemera webpages live for a single visit and vanish forever. These are the rare incarnations visitors chose to fossilize in amber.
        </p>
      </div>
      <a class="btn primary" href="/">&#8635; Roll a Brand-New Page</a>
    </header>

    <section class="stats">
      <div class="stat-card">
        <div class="stat-label">Incarnations Born</div>
        <div class="stat-value">#${stats.totalIncarnations.toLocaleString()}</div>
        <div class="stat-note">Global ephemeral pages generated</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Fossilized Specimens</div>
        <div class="stat-value">${stats.totalFossilized}</div>
        <div class="stat-note">${stats.kvEnabled ? "Persisted in Cloudflare KV" : "Local in-memory dev store"}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Active Idea Pool</div>
        <div class="stat-value">${pool.source === "llm" ? "LLM-Dreamed" : "Bootstrap"}</div>
        <div class="stat-note">${combos.toLocaleString()} combinations in today&rsquo;s pool</div>
      </div>
    </section>

    ${cardsHtml}
  </div>
</body>
</html>`;
}

/**
 * Renders a single permanently fossilized page (`/p/<id>`) inside a sandboxed iframe
 * with a Museum Plaque HUD.
 */
export function renderFossilViewerPage(fossil: FossilRecord): string {
  const safeTitle = escapeHtml(fossil.title);
  const srcdocAttr = escapeHtml(fossil.html);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle} — Ephemera Fossil #${fossil.incarnationNumber}</title>
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #090a0e;
    color: #f4f4f6;
    font-family: ui-sans-serif, system-ui, sans-serif;
  }
  iframe {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100dvh;
    border: 0;
    display: block;
    background: #fff;
  }
  .hud {
    position: fixed;
    right: 14px;
    bottom: 14px;
    z-index: 30;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
    padding: 5px;
    border-radius: 999px;
    background: rgba(15, 17, 24, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.14);
    backdrop-filter: blur(12px);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.42);
  }
  .hud a, .hud button {
    appearance: none;
    border: 0;
    background: transparent;
    color: #f4f4f6;
    text-decoration: none;
    font: 500 12px/1 ui-sans-serif, system-ui, sans-serif;
    padding: 8px 11px;
    border-radius: 999px;
    cursor: pointer;
    white-space: nowrap;
  }
  .hud a:hover, .hud button:hover { background: rgba(255, 255, 255, 0.12); }
  .hud a.primary { background: #fff; color: #090a0e; font-weight: 600; }
  #plaque {
    position: fixed;
    right: 14px;
    bottom: 68px;
    width: min(420px, calc(100vw - 28px));
    max-height: 70dvh;
    overflow: auto;
    z-index: 35;
    background: rgba(13, 15, 22, 0.96);
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 14px;
    padding: 16px;
    display: none;
    font-size: 12.5px;
    line-height: 1.5;
  }
  #plaque.open { display: block; }
  #plaque h2 { margin: 0 0 8px; font-size: 15px; }
  .meta { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
  .chip {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    padding: 3px 8px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.08);
  }
  p { margin: 6px 0; color: #c8cddb; }
</style>
</head>
<body>
  <iframe
    title="${safeTitle}"
    sandbox="allow-scripts"
    referrerpolicy="no-referrer"
    allow=""
    srcdoc="${srcdocAttr}"
  ></iframe>

  <aside id="plaque" aria-label="Museum specimen plaque">
    <h2>Fossilized Specimen #${fossil.incarnationNumber}</h2>
    <div class="meta">
      <span class="chip">seed: ${escapeHtml(fossil.id)}</span>
      <span class="chip">${escapeHtml(fossil.model.replace(/^@cf\/[^/]+\//, ""))}</span>
      <span class="chip">${escapeHtml(formatDate(fossil.fossilizedAt))}</span>
    </div>
    <p><strong>Concept:</strong> ${escapeHtml(fossil.archetype)}</p>
    <p><strong>Aesthetic:</strong> ${escapeHtml(fossil.aesthetic)}</p>
    <p><strong>Palette:</strong> ${escapeHtml(fossil.palette)}</p>
  </aside>

  <nav class="hud" aria-label="Fossil viewer controls">
    <a class="primary" href="/">&#8635; Roll Fresh</a>
    <a href="/museum">&#127963; Museum</a>
    <a href="/p/${encodeURIComponent(fossil.id)}/raw" download="ephemera-${fossil.incarnationNumber}-${escapeHtml(fossil.id)}.html">&#8595; Save</a>
    <button type="button" id="toggle-plaque">&#9432; Plaque #${fossil.incarnationNumber}</button>
  </nav>

  <script>
    document.getElementById("toggle-plaque").addEventListener("click", function () {
      document.getElementById("plaque").classList.toggle("open");
    });
  </script>
</body>
</html>`;
}
