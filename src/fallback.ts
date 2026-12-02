import type { PageSeed } from "./types.ts";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Served gracefully in Moonlit Paper Theatre style when the free daily AI
 * allowance is exhausted or generation temporarily fails.
 */
export function renderFallbackPage(seed: PageSeed, reason: string): string {
  const safeReason = escapeHtml(reason);
  const safeSeedId = escapeHtml(seed.id);

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Resting Until 00:00 UTC | ${safeSeedId}</title>
<style>
  :root {
    --sky-top: #141928;
    --sky-bottom: #231f34;
    --ink: #f6efe2;
    --muted: #c2b9ce;
    --lantern: #e6ad5e;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100dvh;
    background:
      radial-gradient(circle at 20% 16%, rgba(230, 173, 94, 0.24), transparent 44%),
      linear-gradient(170deg, var(--sky-top) 0%, var(--sky-bottom) 100%);
    color: var(--ink);
    font-family: Georgia, "Palatino Linotype", serif;
    display: grid;
    place-items: center;
    padding: 24px 20px 88px;
  }
  main {
    width: min(620px, 100%);
    background: rgba(246, 239, 226, 0.07);
    border: 1px solid rgba(230, 173, 94, 0.42);
    border-radius: 16px;
    padding: clamp(24px, 4vw, 40px);
    box-shadow: 0 24px 60px rgba(8, 10, 20, 0.5);
  }
  .kicker {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: var(--lantern);
    margin: 0 0 10px;
  }
  h1 {
    font-size: clamp(26px, 4.5vw, 38px);
    font-weight: 500;
    line-height: 1.15;
    margin: 0 0 12px;
    color: #fbf5e8;
  }
  p {
    line-height: 1.6;
    color: var(--muted);
    margin: 0 0 18px;
    font-size: 15.5px;
  }
  .timer {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 15px 18px;
    border-radius: 10px;
    border: 1px solid rgba(230, 173, 94, 0.35);
    background: rgba(20, 23, 38, 0.55);
    margin-bottom: 22px;
  }
  .timer-label {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--lantern);
  }
  .timer-value {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: clamp(22px, 4vw, 30px);
    font-weight: 700;
    color: #fbf5e8;
  }
  .archive-cta {
    border-top: 1px solid rgba(246, 239, 226, 0.14);
    padding-top: 20px;
  }
  .cta-title {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    margin: 0 0 8px;
    color: var(--lantern);
  }
  .archive-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: Georgia, "Palatino Linotype", serif;
    font-size: 13.5px;
    font-weight: 700;
    padding: 10px 18px;
    border-radius: 999px;
    border: 1px solid var(--lantern);
    background: var(--lantern);
    color: #191624;
    text-decoration: none;
    cursor: pointer;
  }
  .archive-btn:hover { background: #efb96d; }
  .status-note {
    margin: 18px 0 0;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10.5px;
    color: var(--muted);
  }
  footer {
    margin-top: 20px;
    padding-top: 14px;
    border-top: 1px solid rgba(246, 239, 226, 0.14);
    font-size: 12px;
    color: var(--muted);
    display: flex;
    justify-content: space-between;
    gap: 10px 16px;
    flex-wrap: wrap;
  }
  footer a {
    color: #e9dfcd;
    text-decoration: underline;
    text-decoration-color: rgba(230, 173, 94, 0.5);
    text-underline-offset: 3px;
  }
  footer a:hover { color: var(--lantern); }
</style>
</head>
<body>
  <main>
    <p class="kicker">Ephemera &middot; Seed ${safeSeedId}</p>
    <h1>The paper lantern is resting until midnight UTC.</h1>
    <p>
      Ephemera runs on a free daily AI allowance. Today&rsquo;s lantern oil has run low or hit a brief pause, and the theatre reopens automatically at 00:00 UTC.
    </p>
    <div class="timer">
      <span class="timer-label">Next Daily Reset (00:00 UTC)</span>
      <span class="timer-value" id="countdown">--:--:--</span>
    </div>
    <section class="archive-cta">
      <p class="cta-title">Still Open 24/7</p>
      <p>
        While the generator is resting, you can still explore past webpages that visitors chose to keep in the Dream Archive.
      </p>
      <a class="archive-btn" id="open-archive" href="/dreams">Browse the Dream Archive &rarr;</a>
    </section>
    <p class="status-note">Status: ${safeReason}</p>
    <footer>
      <span>Created by <a href="https://rhys.streefland.co.uk" target="_blank" rel="noopener noreferrer">Rhys Streefland</a></span>
      <a href="https://github.com/rstreefland/ephemera" target="_blank" rel="noopener noreferrer">View the source on GitHub</a>
    </footer>
  </main>
  <script>
    (function () {
      function updateCountdown() {
        var now = new Date();
        var nextUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
        var diff = Math.max(0, Math.floor((nextUtc - now) / 1000));
        var h = String(Math.floor(diff / 3600)).padStart(2, "0");
        var m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
        var s = String(diff % 60).padStart(2, "0");
        document.getElementById("countdown").textContent = h + ":" + m + ":" + s;
      }
      updateCountdown();
      setInterval(updateCountdown, 1000);

      var btn = document.getElementById("open-archive");
      if (window.parent && window.parent !== window) {
        btn.addEventListener("click", function (ev) {
          ev.preventDefault();
          window.parent.postMessage("ephemera:open-archive", "*");
        });
      }
    })();
  </script>
</body>
</html>`;
}
