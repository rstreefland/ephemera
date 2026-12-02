import { countStaticCombinations } from "./entropy.ts";
import { ensureMobileScrollable } from "./html.ts";
import type { DreamRecord, DreamSummary, GlobalStats } from "./types.ts";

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

function formatCombinations(count: number): string {
  if (count >= 1e21) return (count / 1e21).toFixed(1) + " sextillion";
  if (count >= 1e18) return (count / 1e18).toFixed(1) + " quintillion";
  if (count >= 1e15) return (count / 1e15).toFixed(1) + " quadrillion";
  if (count >= 1e12) return (count / 1e12).toFixed(1) + " trillion";
  if (count >= 1e9) return (count / 1e9).toFixed(1) + "B+";
  return count.toLocaleString();
}

/**
 * Renders The Dream Archive (`/dreams`) in Moonlit Paper Theatre style.
 */
export function renderArchivePage(dreams: DreamSummary[], stats: GlobalStats): string {
  const comboDisplay = formatCombinations(countStaticCombinations());

  const cardsHtml =
    dreams.length === 0
      ? `<div class="empty">
          <h2>No dreams have been archived yet.</h2>
          <p>Visit Ephemera to dream up a one-off webpage, then press <strong>Archive</strong> when you find one worth saving forever.</p>
          <a class="btn primary" href="/">Dream Up a Webpage &rarr;</a>
        </div>`
      : `<div class="grid">
          ${dreams
            .map((item) => {
              return `<article class="scroll-card">
                <div class="card-top">
                  <span class="dream-num">Archived Dream #${item.dreamNumber}</span>
                  <span class="tag">${escapeHtml(item.id)}</span>
                </div>
                <h3><a href="/dreams/${encodeURIComponent(item.id)}">${escapeHtml(item.title)}</a></h3>
                <p class="snippet"><strong>Aesthetic:</strong> ${escapeHtml(item.aesthetic)}</p>
                <p class="snippet"><strong>Concept:</strong> ${escapeHtml(item.archetype)}</p>
                <div class="card-meta">
                  <span>${escapeHtml(item.model.replace(/^@cf\/[^/]+\//, ""))}</span>
                  <span>${escapeHtml(formatDate(item.keptAt))}</span>
                </div>
                <div class="card-actions">
                  <a class="btn primary" href="/dreams/${encodeURIComponent(item.id)}">Open</a>
                  <a class="btn" href="/dreams/${encodeURIComponent(item.id)}/raw" download="ephemera-${item.dreamNumber}-${escapeHtml(item.id)}.html">&#8595; Download</a>
                </div>
              </article>`;
            })
            .join("\n")}
        </div>`;

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The Dream Archive | Ephemera</title>
<meta name="description" content="Explore rare, one-off AI-generated webpages that visitors chose to archive on Ephemera before they vanished forever.">
<meta name="theme-color" content="#141928">
<link rel="canonical" href="https://ephemera.streefland.co.uk/dreams">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Ephemera">
<meta property="og:title" content="The Dream Archive | Ephemera">
<meta property="og:description" content="Explore rare, one-off AI-generated webpages that visitors chose to archive on Ephemera before they vanished forever.">
<meta property="og:url" content="https://ephemera.streefland.co.uk/dreams">
<meta property="og:image" content="https://ephemera.streefland.co.uk/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="The Dream Archive | Ephemera">
<meta name="twitter:description" content="Explore rare, one-off AI-generated webpages that visitors chose to archive on Ephemera before they vanished forever.">
<meta name="twitter:image" content="https://ephemera.streefland.co.uk/og.png">
<style>
  :root {
    --sky-top: #141928;
    --sky-bottom: #231f34;
    --ink: #f6efe2;
    --muted: #c2b9ce;
    --lantern: #e6ad5e;
    --scroll-bg: rgba(246, 239, 226, 0.07);
    --border: rgba(246, 239, 226, 0.18);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100dvh;
    background:
      radial-gradient(circle at 16% 10%, rgba(230, 173, 94, 0.22), transparent 38%),
      radial-gradient(circle at 86% 14%, rgba(160, 134, 196, 0.16), transparent 38%),
      linear-gradient(170deg, var(--sky-top) 0%, var(--sky-bottom) 100%);
    color: var(--ink);
    font-family: Georgia, "Palatino Linotype", "Book Antiqua", Palatino, serif;
    padding: clamp(24px, 4.5vw, 52px) 20px 72px;
    position: relative;
    overflow-x: hidden;
  }
  .moon-ornament {
    position: fixed;
    right: clamp(16px, 4vw, 48px);
    top: clamp(16px, 3vw, 36px);
    width: 64px;
    height: 64px;
    opacity: 0.45;
    pointer-events: none;
    filter: drop-shadow(0 0 16px rgba(230, 173, 94, 0.35));
  }
  .wrap {
    position: relative;
    z-index: 2;
    width: min(1060px, 100%);
    margin: 0 auto;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 18px;
    padding-bottom: 24px;
    border-bottom: 1px solid var(--border);
    margin-bottom: 26px;
  }
  .kicker {
    margin: 0 0 6px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--lantern);
  }
  h1 {
    margin: 0;
    font-size: clamp(30px, 4.5vw, 44px);
    font-weight: 500;
    letter-spacing: 0.01em;
    color: #fbf5e8;
  }
  .subtitle {
    margin: 10px 0 0;
    color: var(--muted);
    max-width: 610px;
    font-size: 15px;
    line-height: 1.6;
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 12px;
    margin-bottom: 28px;
  }
  .stat-card {
    background: var(--scroll-bg);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 15px 18px;
  }
  .stat-label {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--lantern);
  }
  .stat-value {
    font-size: 27px;
    font-weight: 500;
    margin-top: 5px;
    color: #fbf5e8;
  }
  .stat-note {
    font-size: 12.5px;
    color: var(--muted);
    margin-top: 4px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 16px;
  }
  .scroll-card {
    background: var(--scroll-bg);
    border: 1px solid var(--border);
    border-radius: 14px;
    padding: 19px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    transition: border-color 180ms ease, transform 180ms ease;
  }
  .scroll-card:hover {
    border-color: rgba(230, 173, 94, 0.55);
    transform: translateY(-2px);
  }
  .card-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .dream-num {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--lantern);
  }
  .tag {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px;
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(246, 239, 226, 0.08);
    color: #e4d9c5;
  }
  .scroll-card h3 {
    margin: 0;
    font-size: 19px;
    font-weight: 500;
    line-height: 1.3;
  }
  .scroll-card h3 a {
    color: #fbf5e8;
    text-decoration: none;
  }
  .scroll-card h3 a:hover {
    color: var(--lantern);
  }
  .snippet {
    margin: 0;
    font-size: 13px;
    line-height: 1.5;
    color: var(--muted);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .snippet strong {
    color: #e9dfcd;
    font-weight: 600;
  }
  .card-meta {
    margin-top: auto;
    padding-top: 9px;
    border-top: 1px solid rgba(246, 239, 226, 0.1);
    display: flex;
    justify-content: space-between;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px;
    color: var(--muted);
  }
  .card-actions {
    display: flex;
    gap: 8px;
    margin-top: 4px;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 8px 15px;
    border-radius: 999px;
    border: 1px solid rgba(246, 239, 226, 0.28);
    background: rgba(246, 239, 226, 0.06);
    color: var(--ink);
    text-decoration: none;
    font-family: Georgia, "Palatino Linotype", serif;
    font-size: 12.5px;
    cursor: pointer;
    transition: background 140ms ease;
  }
  .btn:hover { background: rgba(246, 239, 226, 0.14); }
  .btn.primary {
    background: var(--lantern);
    color: #191624;
    border-color: var(--lantern);
    font-weight: 700;
  }
  .btn.primary:hover { background: #efb96d; }
  .empty {
    text-align: center;
    padding: 58px 24px;
    background: var(--scroll-bg);
    border: 1px dashed rgba(230, 173, 94, 0.35);
    border-radius: 16px;
  }
  .empty h2 { margin: 0; font-weight: 500; color: #fbf5e8; }
  .empty p { color: var(--muted); max-width: 460px; margin: 10px auto 22px; line-height: 1.6; }
  .site-footer {
    margin-top: 44px;
    padding-top: 20px;
    border-top: 1px solid var(--border);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 18px;
    font-size: 13px;
    color: var(--muted);
  }
  .site-footer a {
    color: #e9dfcd;
    text-decoration: underline;
    text-decoration-color: rgba(230, 173, 94, 0.5);
    text-underline-offset: 3px;
  }
  .site-footer a:hover { color: var(--lantern); }
</style>
</head>
<body>
  <svg class="moon-ornament" aria-hidden="true" viewBox="0 0 80 80">
    <path d="M48 12A28 28 0 1 0 68 54A22 22 0 1 1 48 12Z" fill="#e6ad5e"/>
  </svg>

  <div class="wrap">
    <header>
      <div>
        <p class="kicker">Ephemera</p>
        <h1>The Dream Archive</h1>
        <p class="subtitle">
          Every visit asks an LLM to code an original, self-contained webpage on the fly, then lets it vanish forever. This archive holds the rare dreams visitors chose to save so anyone can open or download them later.
        </p>
      </div>
      <a class="btn primary" href="/">&#8635; Dream Up a New Page</a>
    </header>

    <section class="stats">
      <div class="stat-card">
        <div class="stat-label">Dreams Born</div>
        <div class="stat-value">#${stats.totalDreams.toLocaleString()}</div>
        <div class="stat-note">Ephemeral webpages dreamt up so far</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Archived Dreams</div>
        <div class="stat-value">${stats.totalKept}</div>
        <div class="stat-note">${stats.kvEnabled ? "Saved permanently in the archive" : "Temporary dev archive"}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Possible Worlds</div>
        <div class="stat-value">${comboDisplay}</div>
        <div class="stat-note">Combinatorial briefs + infinite palettes</div>
      </div>
    </section>

    ${cardsHtml}

    <footer class="site-footer">
      <span>Created by <a href="https://rhys.streefland.co.uk" target="_blank" rel="noopener noreferrer">Rhys Streefland</a></span>
      <a href="https://github.com/rstreefland/ephemera" target="_blank" rel="noopener noreferrer">View the source on GitHub</a>
    </footer>
  </div>
</body>
</html>`;
}

/**
 * Renders a single permanently kept dream (`/dreams/<id>`) inside a sandboxed iframe
 * with a Moonlit Paper Theatre plaque HUD.
 */
export function renderDreamViewerPage(dream: DreamRecord): string {
  const safeTitle = escapeHtml(dream.title);
  const safeDesc = escapeHtml(`Archived Dream #${dream.dreamNumber} on Ephemera: ${dream.archetype}`);
  const dreamUrl = `https://ephemera.streefland.co.uk/dreams/${encodeURIComponent(dream.id)}`;
  const srcdocAttr = escapeHtml(ensureMobileScrollable(dream.html));

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safeTitle} | Ephemera Dream #${dream.dreamNumber}</title>
<meta name="description" content="${safeDesc}">
<meta name="theme-color" content="#141928">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Ephemera">
<meta property="og:title" content="${safeTitle} | Ephemera Dream #${dream.dreamNumber}">
<meta property="og:description" content="${safeDesc}">
<meta property="og:url" content="${dreamUrl}">
<meta property="og:image" content="https://ephemera.streefland.co.uk/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${safeTitle} | Ephemera Dream #${dream.dreamNumber}">
<meta name="twitter:description" content="${safeDesc}">
<meta name="twitter:image" content="https://ephemera.streefland.co.uk/og.png">
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #141928;
    color: #f6efe2;
    font-family: Georgia, "Palatino Linotype", serif;
  }
  .stage-viewport {
    position: fixed;
    inset: 0;
    z-index: 1;
    width: 100%;
    height: 100%;
    height: -webkit-fill-available;
    height: 100dvh;
    overflow: hidden;
  }
  .stage-scroll {
    width: 100%;
    height: 100%;
    overflow: auto;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior: contain;
  }
  .stage-scroll iframe {
    width: 100%;
    height: 100%;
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
    padding: 5px 6px;
    border-radius: 999px;
    background: rgba(20, 23, 38, 0.94);
    border: 1px solid rgba(230, 173, 94, 0.45);
    backdrop-filter: blur(12px);
    box-shadow: 0 12px 32px rgba(8, 10, 20, 0.5);
  }
  .hud a, .hud button {
    appearance: none;
    border: 0;
    background: transparent;
    color: #f6efe2;
    text-decoration: none;
    font: 500 12.5px/1 Georgia, "Palatino Linotype", serif;
    padding: 8px 12px;
    border-radius: 999px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    white-space: nowrap;
  }
  .hud .ico { font-style: normal; line-height: 1; }
  .hud a:hover, .hud button:hover { background: rgba(246, 239, 226, 0.12); }
  .hud a.primary { background: #e6ad5e; color: #191624; font-weight: 700; }
  @media (max-width: 640px) {
    .hud {
      left: 10px;
      right: 10px;
      bottom: max(10px, env(safe-area-inset-bottom, 0px));
      border-radius: 16px;
      padding: 5px;
      gap: 3px;
      flex-wrap: nowrap;
      align-items: stretch;
      justify-content: space-between;
    }
    .hud a, .hud button {
      flex: 1 1 0;
      min-width: 0;
      flex-direction: column;
      gap: 4px;
      padding: 7px 3px;
      border-radius: 11px;
      font-size: 10px;
      line-height: 1.1;
      text-align: center;
      white-space: normal;
    }
    .hud .ico { font-size: 14px; }
    #plaque {
      left: 10px;
      right: 10px;
      width: auto;
      bottom: calc(78px + env(safe-area-inset-bottom, 0px));
    }
  }
  #plaque {
    position: fixed;
    right: 14px;
    bottom: 68px;
    width: min(420px, calc(100vw - 28px));
    max-height: 70dvh;
    overflow: auto;
    z-index: 35;
    background: rgba(20, 23, 38, 0.96);
    border: 1px solid rgba(230, 173, 94, 0.42);
    border-radius: 14px;
    padding: 18px;
    display: none;
    font-size: 13px;
    line-height: 1.55;
  }
  #plaque.open { display: block; }
  #plaque h2 { margin: 0 0 8px; font-size: 16px; font-weight: 500; color: #fbf5e8; }
  .meta { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
  .chip {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px;
    padding: 3px 8px;
    border-radius: 999px;
    background: rgba(246, 239, 226, 0.08);
    border: 1px solid rgba(246, 239, 226, 0.14);
  }
  p { margin: 6px 0; color: #d5ccdc; }
  p strong { color: #e6ad5e; }
</style>
</head>
<body>
  <div class="stage-viewport">
    <div class="stage-scroll">
      <iframe
        title="${safeTitle}"
        sandbox="allow-scripts"
        referrerpolicy="no-referrer"
        allow=""
        scrolling="yes"
        srcdoc="${srcdocAttr}"
      ></iframe>
    </div>
  </div>

  <aside id="plaque" aria-label="Dream archive details">
    <h2>Archived Dream #${dream.dreamNumber}</h2>
    <div class="meta">
      <span class="chip">seed: ${escapeHtml(dream.id)}</span>
      <span class="chip">${escapeHtml(dream.model.replace(/^@cf\/[^/]+\//, ""))}</span>
      <span class="chip">${escapeHtml(formatDate(dream.keptAt))}</span>
    </div>
    <p><strong>Concept:</strong> ${escapeHtml(dream.archetype)}</p>
    <p><strong>Aesthetic:</strong> ${escapeHtml(dream.aesthetic)}</p>
    <p><strong>Colour Palette:</strong> ${escapeHtml(dream.palette)}</p>
  </aside>

  <nav class="hud" aria-label="Dream viewer controls">
    <a class="primary" href="/"><span class="ico" aria-hidden="true">&#8635;</span><span>New</span></a>
    <a href="/dreams"><span class="ico" aria-hidden="true">&#9790;</span><span>Dream archive</span></a>
    <a href="/dreams/${encodeURIComponent(dream.id)}/raw" download="ephemera-${dream.dreamNumber}-${escapeHtml(dream.id)}.html"><span class="ico" aria-hidden="true">&#8595;</span><span>Download</span></a>
    <button type="button" id="toggle-plaque"><span class="ico" aria-hidden="true">&#9432;</span><span>Dream #${dream.dreamNumber}</span></button>
  </nav>

  <script>
    document.getElementById("toggle-plaque").addEventListener("click", function () {
      document.getElementById("plaque").classList.toggle("open");
    });
  </script>
</body>
</html>`;
}
