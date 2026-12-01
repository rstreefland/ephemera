/**
 * Ephemera Host Shell served on `/`.
 * Features:
 * - Live Streaming Construction Mode (SSE `/api/stream` showing live code being written,
 *   then cross-fading smoothly into the rendered sandboxed webpage)
 * - Floating HUD: New Page (R), Fossilize (server-side by ID only), Museum link, Save HTML, Seed Drawer
 * - Zero user-supplied text ever reaches the LLM prompt
 */
export function renderHostShell(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ephemera — Every Visit Is a New Webpage</title>
<style>
  :root {
    --shell-bg: #090a0e;
    --shell-ink: #f4f4f6;
    --shell-muted: #9499a8;
    --shell-panel: rgba(15, 17, 24, 0.9);
    --shell-border: rgba(255, 255, 255, 0.14);
    --shell-accent: #8b6cff;
    --shell-mint: #34d399;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--shell-bg);
    color: var(--shell-ink);
    font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }

  #stage {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100dvh;
    border: 0;
    display: block;
    background: #fff;
    opacity: 0;
    transition: opacity 320ms ease;
  }
  #stage.ready {
    opacity: 1;
  }

  /* Live Streaming Construction Stage */
  #constructor {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    padding: clamp(14px, 3vw, 28px) clamp(14px, 3vw, 28px) 84px;
    background:
      radial-gradient(circle at 18% 15%, rgba(139, 108, 255, 0.16), transparent 42%),
      radial-gradient(circle at 82% 85%, rgba(52, 211, 153, 0.12), transparent 45%),
      var(--shell-bg);
    transition: opacity 320ms ease, visibility 320ms ease;
  }
  #constructor.hidden {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }

  .ctor-shell {
    width: min(980px, 100%);
    height: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
  }

  .ctor-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .pulse-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--shell-mint);
    box-shadow: 0 0 12px var(--shell-mint);
    animation: pulse 1.1s ease-in-out infinite;
  }
  @keyframes pulse {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(0.75); opacity: 0.5; }
  }
  .ctor-title {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }
  .ctor-stats {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
  }
  .badge {
    padding: 4px 8px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(255, 255, 255, 0.08);
    color: #d6dae6;
  }
  .badge.accent {
    background: rgba(139, 108, 255, 0.18);
    border-color: rgba(139, 108, 255, 0.4);
    color: #dcd4ff;
  }
  .badge.mint {
    background: rgba(52, 211, 153, 0.15);
    border-color: rgba(52, 211, 153, 0.35);
    color: #a7f3d0;
  }

  .brief-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 8px;
  }
  .brief-pill {
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 10px;
    padding: 8px 11px;
    font-size: 12px;
    line-height: 1.4;
    color: #d7dbe7;
  }
  .brief-pill strong {
    display: block;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.09em;
    color: var(--shell-muted);
    margin-bottom: 3px;
  }

  .code-window {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    border-radius: 12px;
    border: 1px solid var(--shell-border);
    background: rgba(7, 9, 14, 0.92);
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    overflow: hidden;
  }
  .code-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 9px 14px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(255, 255, 255, 0.03);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    color: var(--shell-muted);
  }
  .dots { display: inline-flex; gap: 6px; align-items: center; }
  .dots span { width: 9px; height: 9px; border-radius: 50%; background: rgba(255,255,255,0.2); }
  .dots span:nth-child(1) { background: #ff5f56; }
  .dots span:nth-child(2) { background: #ffbd2e; }
  .dots span:nth-child(3) { background: #27c93f; }

  #live-code {
    flex: 1;
    margin: 0;
    padding: 14px 16px;
    overflow: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    line-height: 1.55;
    color: #b7f5d8;
    white-space: pre-wrap;
    word-break: break-word;
  }
  #live-code::after {
    content: "\\258B";
    color: var(--shell-accent);
    animation: blink 700ms steps(2) infinite;
  }
  @keyframes blink { 50% { opacity: 0; } }

  /* Floating HUD */
  .hud {
    position: fixed;
    right: 14px;
    bottom: 14px;
    z-index: 30;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 5px;
    padding: 5px;
    border-radius: 999px;
    background: var(--shell-panel);
    border: 1px solid var(--shell-border);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.42);
    max-width: calc(100vw - 28px);
  }
  .hud button, .hud a {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--shell-ink);
    text-decoration: none;
    font: 500 12px/1 ui-sans-serif, system-ui, sans-serif;
    padding: 8px 11px;
    border-radius: 999px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    transition: background 140ms ease, transform 100ms ease;
    white-space: nowrap;
  }
  .hud button:hover:not(:disabled), .hud a:hover {
    background: rgba(255, 255, 255, 0.12);
  }
  .hud button:active:not(:disabled) { transform: scale(0.97); }
  .hud button:disabled { opacity: 0.4; cursor: not-allowed; }
  .hud button.primary {
    background: #fff;
    color: #090a0e;
    font-weight: 600;
  }
  .hud button.primary:hover:not(:disabled) { background: #e8e9f2; }
  .hud button.fossilized {
    background: rgba(52, 211, 153, 0.2);
    color: #a7f3d0;
    border: 1px solid rgba(52, 211, 153, 0.35);
  }

  /* Seed Drawer */
  .panel {
    position: fixed;
    right: 14px;
    bottom: 68px;
    width: min(440px, calc(100vw - 28px));
    max-height: min(74dvh, 580px);
    overflow: auto;
    z-index: 35;
    background: rgba(13, 15, 22, 0.96);
    border: 1px solid var(--shell-border);
    border-radius: 14px;
    padding: 16px;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    box-shadow: 0 18px 50px rgba(0, 0, 0, 0.55);
    display: none;
    font-size: 12.5px;
    line-height: 1.5;
  }
  .panel.open { display: block; }
  .panel h2 {
    margin: 0 0 10px;
    font-size: 14px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .close-btn {
    background: none;
    border: 0;
    color: var(--shell-muted);
    cursor: pointer;
    font-size: 17px;
    padding: 2px 6px;
  }
  .meta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
  }
  .chip {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    padding: 3px 8px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.08);
    color: #d6d8e1;
  }
  .brief-list {
    margin: 0 0 12px;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 6px;
  }
  .brief-list li {
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-radius: 8px;
    padding: 7px 9px;
  }
  .brief-list strong {
    display: block;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--shell-muted);
    margin-bottom: 2px;
  }
  .pool-bar {
    padding: 8px 10px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.04);
    font-size: 11.5px;
    color: var(--shell-muted);
  }
  details { margin-top: 10px; }
  details summary {
    cursor: pointer;
    color: var(--shell-muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
  }
  details pre {
    margin: 8px 0 0;
    padding: 10px;
    border-radius: 8px;
    background: rgba(0, 0, 0, 0.45);
    color: #cfd3df;
    font-size: 11px;
    overflow: auto;
    white-space: pre-wrap;
    word-break: break-word;
  }
  #toast {
    position: fixed;
    left: 50%;
    bottom: 76px;
    transform: translateX(-50%) translateY(10px);
    z-index: 40;
    background: rgba(15, 17, 24, 0.96);
    border: 1px solid rgba(52, 211, 153, 0.4);
    color: #d1fae5;
    padding: 8px 14px;
    border-radius: 999px;
    font-size: 12px;
    opacity: 0;
    pointer-events: none;
    transition: opacity 180ms ease, transform 180ms ease;
  }
  #toast.show {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
</style>
</head>
<body>
  <iframe
    id="stage"
    title="Ephemera generated webpage"
    sandbox="allow-scripts"
    referrerpolicy="no-referrer"
    allow=""
  ></iframe>

  <section id="constructor" role="status" aria-live="polite">
    <div class="ctor-shell">
      <header class="ctor-header">
        <div class="brand-row">
          <span class="pulse-dot" aria-hidden="true"></span>
          <h1 class="ctor-title">Ephemera — Constructing a one-of-a-kind webpage&hellip;</h1>
        </div>
        <div class="ctor-stats">
          <span class="badge accent" id="stat-incarnation">Incarnation #&hellip;</span>
          <span class="badge mint" id="stat-pool">Pool: loading</span>
          <span class="badge" id="stat-chars">0 chars</span>
          <span class="badge" id="stat-elapsed">0.0s</span>
        </div>
      </header>

      <div class="brief-strip" id="brief-strip">
        <div class="brief-pill"><strong>Concept</strong>Rolling creative DNA&hellip;</div>
        <div class="brief-pill"><strong>Aesthetic</strong>Selecting visual era&hellip;</div>
        <div class="brief-pill"><strong>Interactive Twist</strong>Designing micro-toy&hellip;</div>
      </div>

      <div class="code-window">
        <div class="code-topbar">
          <span class="dots"><span></span><span></span><span></span></span>
          <span id="code-filename">live-stream.html</span>
          <span id="code-model">Gemma 4 · Cloudflare Workers AI</span>
        </div>
        <pre id="live-code">Connecting to Cloudflare Workers AI stream...</pre>
      </div>
    </div>
  </section>

  <!-- Seed & Prompt Drawer -->
  <aside id="drawer" class="panel" aria-label="Incarnation seed and prompt">
    <h2>
      <span id="drawer-title">Incarnation Details</span>
      <button type="button" class="close-btn" id="close-drawer" aria-label="Close details">&times;</button>
    </h2>
    <div class="meta-row" id="meta-chips"></div>
    <ul class="brief-list" id="brief-list"></ul>
    <div class="pool-bar" id="pool-status">Idea pool: checking&hellip;</div>
    <details>
      <summary>Inspect raw LLM prompt</summary>
      <pre id="prompt-dump"></pre>
    </details>
  </aside>

  <div id="toast" role="status" aria-live="polite"></div>

  <nav class="hud" aria-label="Ephemera controls">
    <button type="button" class="primary" id="btn-reroll" title="Generate a brand-new page (shortcut: R)">&#8635; New</button>
    <button type="button" id="btn-fossilize" title="Preserve this page forever in the Fossil Museum" disabled>&#128204; Fossilize</button>
    <a href="/museum" title="Browse the Fossil Museum">&#127963; Museum</a>
    <button type="button" id="btn-save" title="Download standalone HTML file" disabled>&#8595; Save</button>
    <button type="button" id="btn-info" title="Inspect seed &amp; prompt" disabled>&#9432; Seed</button>
  </nav>

  <script>
    (function () {
      var stage = document.getElementById("stage");
      var ctor = document.getElementById("constructor");
      var statIncarnation = document.getElementById("stat-incarnation");
      var statPool = document.getElementById("stat-pool");
      var statChars = document.getElementById("stat-chars");
      var statElapsed = document.getElementById("stat-elapsed");
      var briefStrip = document.getElementById("brief-strip");
      var codeFilename = document.getElementById("code-filename");
      var codeModel = document.getElementById("code-model");
      var liveCode = document.getElementById("live-code");

      var btnReroll = document.getElementById("btn-reroll");
      var btnFossilize = document.getElementById("btn-fossilize");
      var btnSave = document.getElementById("btn-save");
      var btnInfo = document.getElementById("btn-info");

      var drawer = document.getElementById("drawer");
      var closeDrawer = document.getElementById("close-drawer");
      var metaChips = document.getElementById("meta-chips");
      var briefList = document.getElementById("brief-list");
      var promptDump = document.getElementById("prompt-dump");
      var poolStatus = document.getElementById("pool-status");
      var toastEl = document.getElementById("toast");

      var currentPayload = null;
      var activeSource = null;
      var elapsedTimer = null;
      var toastTimer = null;
      var loading = false;
      var fossilizedUrl = null;

      function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 2800);
      }

      function setBriefStrip(seed) {
        briefStrip.innerHTML = "";
        var items = [
          ["Concept", seed.archetype],
          ["Aesthetic", seed.aesthetic],
          ["Interactive Twist", seed.interactiveTwist]
        ];
        items.forEach(function (pair) {
          var div = document.createElement("div");
          div.className = "brief-pill";
          var strong = document.createElement("strong");
          strong.textContent = pair[0];
          div.appendChild(strong);
          div.appendChild(document.createTextNode(pair[1]));
          briefStrip.appendChild(div);
        });
      }

      function renderDrawer(payload) {
        metaChips.innerHTML = "";
        var chips = [
          "Incarnation #" + payload.incarnationNumber,
          "seed: " + payload.seed.id,
          "model: " + payload.model.replace(/^@cf\\/[^/]+\\//, ""),
          payload.generationMs + "ms",
          payload.kvEnabled ? "KV: persistent" : "KV: local memory"
        ];
        chips.forEach(function (label) {
          var span = document.createElement("span");
          span.className = "chip";
          span.textContent = label;
          metaChips.appendChild(span);
        });

        briefList.innerHTML = "";
        var rows = [
          ["Concept", payload.seed.archetype],
          ["Aesthetic", payload.seed.aesthetic],
          ["Palette", payload.seed.palette],
          ["Interactive Twist", payload.seed.interactiveTwist],
          ["Voice", payload.seed.voice]
        ];
        rows.forEach(function (pair) {
          var li = document.createElement("li");
          var strong = document.createElement("strong");
          strong.textContent = pair[0];
          li.appendChild(strong);
          li.appendChild(document.createTextNode(pair[1]));
          briefList.appendChild(li);
        });

        poolStatus.textContent =
          payload.seed.poolSource === "llm"
            ? "Idea pool: LLM-dreamed daily by Gemma 4 (auto-refreshes every 24h)"
            : "Idea pool: bootstrap fallback";

        promptDump.textContent =
          "=== SYSTEM ===\\n" + payload.promptPreview.system +
          "\\n\\n=== USER ===\\n" + payload.promptPreview.user;

        btnInfo.textContent = "\\u24D8 #" + payload.incarnationNumber;
      }

      function resetFossilButton() {
        fossilizedUrl = null;
        btnFossilize.classList.remove("fossilized");
        btnFossilize.innerHTML = "&#128204; Fossilize";
      }

      function finishWithPayload(payload) {
        currentPayload = payload;
        clearInterval(elapsedTimer);
        statElapsed.textContent = (payload.generationMs / 1000).toFixed(1) + "s";
        document.title = payload.title + " — Ephemera #" + payload.incarnationNumber;
        renderDrawer(payload);
        resetFossilButton();
        btnFossilize.disabled = !payload.canFossilize;
        btnSave.disabled = false;
        btnInfo.disabled = false;
        btnReroll.disabled = false;
        loading = false;

        stage.onload = function () {
          stage.classList.add("ready");
          ctor.classList.add("hidden");
        };
        stage.srcdoc = payload.html;
      }

      function startStream() {
        if (activeSource) {
          activeSource.close();
          activeSource = null;
        }
        drawer.classList.remove("open");
        loading = true;
        btnReroll.disabled = true;
        btnFossilize.disabled = true;
        btnSave.disabled = true;
        resetFossilButton();

        stage.classList.remove("ready");
        ctor.classList.remove("hidden");

        var startedAt = Date.now();
        var streamedText = "";
        liveCode.textContent = "";
        statChars.textContent = "0 chars";
        statElapsed.textContent = "0.0s";

        clearInterval(elapsedTimer);
        elapsedTimer = setInterval(function () {
          statElapsed.textContent = ((Date.now() - startedAt) / 1000).toFixed(1) + "s";
        }, 100);

        var es = new EventSource("/api/stream");
        activeSource = es;

        es.addEventListener("meta", function (ev) {
          var meta = JSON.parse(ev.data);
          statIncarnation.textContent = "Incarnation #" + meta.incarnationNumber;
          statPool.textContent = meta.seed.poolSource === "llm" ? "Pool: LLM-dreamed" : "Pool: bootstrap";
          codeFilename.textContent = meta.seed.id + ".html";
          codeModel.textContent = meta.model.replace(/^@cf\\/[^/]+\\//, "");
          setBriefStrip(meta.seed);
        });

        es.addEventListener("chunk", function (ev) {
          var data = JSON.parse(ev.data);
          if (!data.text) return;
          streamedText += data.text;
          liveCode.textContent = streamedText;
          liveCode.scrollTop = liveCode.scrollHeight;
          statChars.textContent = streamedText.length.toLocaleString() + " chars";
        });

        es.addEventListener("complete", function (ev) {
          es.close();
          activeSource = null;
          finishWithPayload(JSON.parse(ev.data));
        });

        es.onerror = function () {
          if (!loading) return;
          es.close();
          activeSource = null;
          fetch("/api/generate", { cache: "no-store" })
            .then(function (r) {
              if (!r.ok) throw new Error("HTTP " + r.status);
              return r.json();
            })
            .then(finishWithPayload)
            .catch(function (err) {
              clearInterval(elapsedTimer);
              loading = false;
              btnReroll.disabled = false;
              liveCode.textContent = "Unable to generate right now (" + err.message + "). Click New to retry.";
            });
        };
      }

      btnReroll.addEventListener("click", startStream);
      btnInfo.addEventListener("click", function () { drawer.classList.toggle("open"); });
      closeDrawer.addEventListener("click", function () { drawer.classList.remove("open"); });

      btnFossilize.addEventListener("click", async function () {
        if (!currentPayload || !currentPayload.canFossilize) return;
        if (fossilizedUrl) {
          if (navigator.clipboard) {
            navigator.clipboard.writeText(fossilizedUrl).catch(function () {});
          }
          showToast("Copied permalink: " + fossilizedUrl);
          return;
        }
        btnFossilize.disabled = true;
        try {
          var res = await fetch("/api/fossilize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: currentPayload.seed.id })
          });
          if (!res.ok) throw new Error("HTTP " + res.status);
          var saved = await res.json();
          fossilizedUrl = window.location.origin + saved.url;
          btnFossilize.classList.add("fossilized");
          btnFossilize.textContent = "✓ Fossilized · Copy Link";
          if (navigator.clipboard) {
            navigator.clipboard.writeText(fossilizedUrl).catch(function () {});
          }
          showToast("Fossilized in Museum! Permalink copied: " + saved.url);
        } catch (err) {
          showToast("Could not fossilize (" + err.message + ")");
        } finally {
          btnFossilize.disabled = false;
        }
      });

      btnSave.addEventListener("click", function () {
        if (!currentPayload) return;
        var blob = new Blob([currentPayload.html], { type: "text/html;charset=utf-8" });
        var link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = "ephemera-" + currentPayload.incarnationNumber + "-" + currentPayload.seed.id + ".html";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
      });

      document.addEventListener("keydown", function (event) {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        var key = event.key.toLowerCase();
        if (key === "r") {
          startStream();
        } else if (key === "escape") {
          drawer.classList.remove("open");
        }
      });

      startStream();
    })();
  </script>
</body>
</html>`;
}
