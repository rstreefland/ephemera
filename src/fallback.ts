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
 * Served gracefully when the free 10,000 neurons/day Workers AI quota is exhausted
 * or the model temporarily errors. Still fun and interactive on its own!
 */
export function renderFallbackPage(seed: PageSeed, reason: string): string {
  const safeReason = escapeHtml(reason);
  const safeSeedId = escapeHtml(seed.id);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Resting Until 00:00 UTC — ${safeSeedId}</title>
<style>
  :root {
    --bg: #f6f1e7;
    --ink: #1b1917;
    --muted: #675f56;
    --accent: #d94e2a;
    --card: #fffdf8;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100dvh;
    background:
      radial-gradient(circle at 20% 18%, rgba(217, 78, 42, 0.14), transparent 42%),
      radial-gradient(circle at 82% 76%, rgba(27, 25, 23, 0.08), transparent 45%),
      var(--bg);
    color: var(--ink);
    font-family: ui-serif, Georgia, Cambria, serif;
    display: grid;
    place-items: center;
    padding: 24px 20px 88px;
  }
  main {
    width: min(680px, 100%);
    background: var(--card);
    border: 2px solid var(--ink);
    box-shadow: 8px 8px 0 var(--ink);
    padding: clamp(22px, 4vw, 38px);
  }
  .kicker {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--accent);
    margin: 0 0 10px;
  }
  h1 {
    font-size: clamp(28px, 5vw, 44px);
    line-height: 1.08;
    margin: 0 0 14px;
  }
  p {
    line-height: 1.6;
    color: var(--muted);
    margin: 0 0 18px;
    font-size: 17px;
  }
  .timer {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 18px;
    border: 1.5px dashed var(--ink);
    background: var(--bg);
    margin-bottom: 22px;
  }
  .timer-label {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }
  .timer-value {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: clamp(22px, 4vw, 30px);
    font-weight: 700;
    color: var(--ink);
  }
  .toy {
    border-top: 1px solid rgba(27, 25, 23, 0.18);
    padding-top: 20px;
  }
  .toy-title {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    margin: 0 0 10px;
    color: var(--ink);
  }
  .oracle-box {
    min-height: 82px;
    display: flex;
    align-items: center;
    padding: 14px 16px;
    background: #1b1917;
    color: #f6f1e7;
    font-size: 18px;
    line-height: 1.45;
    margin-bottom: 12px;
  }
  button {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.04em;
    padding: 10px 16px;
    border: 2px solid var(--ink);
    background: var(--accent);
    color: #fff;
    cursor: pointer;
    box-shadow: 3px 3px 0 var(--ink);
    transition: transform 0.1s ease;
  }
  button:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 var(--ink); }
  footer {
    margin-top: 22px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    color: var(--muted);
    display: flex;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
</style>
</head>
<body>
  <main>
    <p class="kicker">Free-Tier AI Nap Mode &bull; Seed ${safeSeedId}</p>
    <h1>The dream machine is recharging its neurons.</h1>
    <p>
      This site runs 100% on Cloudflare Workers AI&rsquo;s free daily allowance (10,000 Neurons/day, zero dollars spent).
      We hit today&rsquo;s cap or ran into a brief hiccup, so the LLM is taking a breather until midnight UTC.
    </p>
    <div class="timer">
      <span class="timer-label">Next Free Neuron Reset (00:00 UTC)</span>
      <span class="timer-value" id="countdown">--:--:--</span>
    </div>
    <section class="toy">
      <p class="toy-title">Offline Pocket Muse (Zero Neurons Used)</p>
      <div class="oracle-box" id="muse">Click below to conjure a tiny webpage idea locally in your browser.</div>
      <button type="button" id="roll-muse">Conjure Offline Idea</button>
    </section>
    <footer>
      <span>Status: ${safeReason}</span>
      <span>100% Free Tier Protected</span>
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

      var styles = ["Swiss grid", "1997 GeoCities", "Blueprint schematic", "Art Deco playbill", "Risograph zine", "CRT terminal"];
      var topics = [
        "a museum of forgotten hotel keycards",
        "an enterprise dashboard for migrating geese",
        "a weather report for a floating Victorian teapot",
        "a secret society of polite raccoons",
        "an interactive synthesizer tuned to rain on tin roofs",
        "a 2094 classifieds board for secondhand time machines"
      ];
      var twists = [
        "with a button that flips gravity",
        "with an absurdly formal certification stamper",
        "with live ASCII barometric telemetry",
        "with a 3-card daily oblique oracle",
        "with a playable clicker for collecting rare clouds"
      ];
      function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
      document.getElementById("roll-muse").addEventListener("click", function () {
        document.getElementById("muse").textContent =
          "Imagine a " + pick(styles) + " webpage for " + pick(topics) + ", " + pick(twists) + ".";
      });
    })();
  </script>
</body>
</html>`;
}
