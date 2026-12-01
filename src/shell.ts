/**
 * Ephemera Host Shell served on `/`.
 * Theme: Moonlit Paper Theater (deep indigo night sky, warm shoji lantern glow,
 * mulberry paper scroll for live streaming code, crescent moon & paper-cut silhouettes).
 */
export function renderHostShell(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ephemera: Every Visit Is a New Webpage</title>
<style>
  :root {
    --sky-top: #141928;
    --sky-bottom: #231f34;
    --paper: #f6efe2;
    --paper-ink: #241f2d;
    --ink: #f6efe2;
    --muted: #c2b9ce;
    --lantern: #e6ad5e;
    --lantern-soft: rgba(230, 173, 94, 0.2);
    --scroll-bg: rgba(246, 239, 226, 0.07);
    --border: rgba(246, 239, 226, 0.18);
    --panel-bg: rgba(20, 23, 38, 0.94);
    --sage: #8fd1b5;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: var(--sky-top);
    color: var(--ink);
    font-family: Georgia, "Palatino Linotype", "Book Antiqua", Palatino, serif;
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
    transition: opacity 360ms ease;
  }
  #stage.ready {
    opacity: 1;
  }

  /* Moonlit Paper Theater Live Stage */
  #constructor {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: flex;
    flex-direction: column;
    padding: clamp(16px, 3.2vw, 32px) clamp(16px, 3.2vw, 32px) 84px;
    background:
      radial-gradient(circle at 18% 12%, rgba(230, 173, 94, 0.24), transparent 42%),
      radial-gradient(circle at 86% 16%, rgba(160, 134, 196, 0.16), transparent 40%),
      linear-gradient(170deg, var(--sky-top) 0%, var(--sky-bottom) 100%);
    transition: opacity 360ms ease, visibility 360ms ease;
    overflow: hidden;
  }
  #constructor.hidden {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }

  .theater-sky {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
  }
  .moon-svg {
    position: absolute;
    right: clamp(18px, 4vw, 52px);
    top: clamp(14px, 3vw, 34px);
    width: clamp(54px, 6vw, 76px);
    height: auto;
    opacity: 0.72;
    filter: drop-shadow(0 0 18px rgba(230, 173, 94, 0.35));
  }
  .hills-svg {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    width: 100%;
    height: 130px;
    opacity: 0.28;
  }

  .ctor-shell {
    position: relative;
    z-index: 2;
    width: min(960px, 100%);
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
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
  }
  .kicker {
    margin: 0 0 4px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--lantern);
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .lantern-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--lantern);
    box-shadow: 0 0 12px var(--lantern);
    animation: breathe 1.8s ease-in-out infinite;
  }
  @keyframes breathe {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(0.72); opacity: 0.5; }
  }
  .ctor-title {
    margin: 0;
    font-size: clamp(22px, 3vw, 30px);
    font-weight: 500;
    letter-spacing: 0.01em;
    color: #fbf5e8;
  }
  .ctor-intro {
    margin: 4px 0 0;
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--muted);
    max-width: 680px;
  }

  .ctor-stats {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
  }
  .badge {
    padding: 4px 9px;
    border-radius: 999px;
    background: rgba(246, 239, 226, 0.08);
    border: 1px solid rgba(246, 239, 226, 0.18);
    color: #e9e0cf;
  }
  .badge.lantern {
    background: rgba(230, 173, 94, 0.16);
    border-color: rgba(230, 173, 94, 0.45);
    color: #f6cf92;
  }

  .brief-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    gap: 10px;
  }
  .brief-pill {
    background: var(--scroll-bg);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 9px 12px;
    font-size: 12.5px;
    line-height: 1.45;
    color: #ece3d2;
  }
  .brief-pill strong {
    display: block;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 9.5px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: var(--lantern);
    margin-bottom: 3px;
  }

  /* Shoji Paper Lantern Code Scroll */
  .shoji-frame {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    border-radius: 12px;
    border: 1px solid rgba(230, 173, 94, 0.42);
    background: rgba(246, 239, 226, 0.94);
    box-shadow:
      0 22px 60px rgba(8, 10, 20, 0.55),
      0 0 42px rgba(230, 173, 94, 0.12);
    overflow: hidden;
  }
  .shoji-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 14px;
    border-bottom: 1px solid rgba(36, 31, 45, 0.14);
    background: rgba(230, 173, 94, 0.14);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    color: #5d4f43;
  }
  .shoji-label {
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  #live-code {
    flex: 1;
    margin: 0;
    padding: 14px 16px;
    overflow: auto;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    line-height: 1.55;
    color: var(--paper-ink);
    white-space: pre-wrap;
    word-break: break-word;
  }
  #live-code::after {
    content: "\\258B";
    color: #c27824;
    animation: blink 750ms steps(2) infinite;
  }
  @keyframes blink { 50% { opacity: 0; } }

  /* Floating Moonlit HUD */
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
    padding: 5px 6px;
    border-radius: 999px;
    background: var(--panel-bg);
    border: 1px solid rgba(230, 173, 94, 0.45);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    box-shadow: 0 12px 32px rgba(8, 10, 20, 0.5);
    max-width: calc(100vw - 28px);
  }
  .hud button, .hud a {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--ink);
    text-decoration: none;
    font: 500 12.5px/1 Georgia, "Palatino Linotype", serif;
    padding: 8px 12px;
    border-radius: 999px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    transition: background 140ms ease, transform 100ms ease;
    white-space: nowrap;
  }
  .hud button:hover:not(:disabled), .hud a:hover {
    background: rgba(246, 239, 226, 0.12);
  }
  .hud button:active:not(:disabled) { transform: scale(0.97); }
  .hud button:disabled { opacity: 0.4; cursor: not-allowed; }
  .hud button.primary {
    background: var(--lantern);
    color: #191624;
    font-weight: 700;
  }
  .hud button.primary:hover:not(:disabled) { background: #efb96d; }
  .hud button.fossilized {
    background: rgba(143, 209, 181, 0.18);
    color: #c2f0dc;
    border: 1px solid rgba(143, 209, 181, 0.4);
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
    background: var(--panel-bg);
    border: 1px solid rgba(230, 173, 94, 0.42);
    border-radius: 14px;
    padding: 18px;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    box-shadow: 0 20px 54px rgba(6, 8, 18, 0.65);
    display: none;
    font-size: 13px;
    line-height: 1.5;
  }
  .panel.open { display: block; }
  .panel h2 {
    margin: 0 0 8px;
    font-size: 16px;
    font-weight: 500;
    color: #fbf5e8;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .drawer-about {
    margin: 0 0 12px;
    font-size: 12px;
    color: var(--muted);
    line-height: 1.5;
  }
  .close-btn {
    background: none;
    border: 0;
    color: var(--muted);
    cursor: pointer;
    font-size: 18px;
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
    font-size: 10.5px;
    padding: 3px 8px;
    border-radius: 999px;
    background: rgba(246, 239, 226, 0.08);
    border: 1px solid rgba(246, 239, 226, 0.14);
    color: #e6dcc8;
  }
  .brief-list {
    margin: 0 0 12px;
    padding: 0;
    list-style: none;
    display: grid;
    gap: 6px;
  }
  .brief-list li {
    background: rgba(246, 239, 226, 0.05);
    border: 1px solid rgba(246, 239, 226, 0.1);
    border-radius: 9px;
    padding: 8px 10px;
    font-size: 12.5px;
  }
  .brief-list strong {
    display: block;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 9.5px;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: var(--lantern);
    margin-bottom: 2px;
  }
  details { margin-top: 10px; }
  details summary {
    cursor: pointer;
    color: var(--muted);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
  }
  details pre {
    margin: 8px 0 0;
    padding: 10px;
    border-radius: 8px;
    background: rgba(8, 10, 18, 0.6);
    color: #dfd6c4;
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
    background: var(--panel-bg);
    border: 1px solid rgba(230, 173, 94, 0.55);
    color: #fbe5bd;
    padding: 8px 15px;
    border-radius: 999px;
    font-size: 12.5px;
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
    <div class="theater-sky" aria-hidden="true">
      <svg class="moon-svg" viewBox="0 0 80 80">
        <path d="M48 12A28 28 0 1 0 68 54A22 22 0 1 1 48 12Z" fill="#e6ad5e"/>
        <circle cx="20" cy="20" r="1.4" fill="#f6efe2" opacity="0.7"/>
        <circle cx="66" cy="24" r="1.1" fill="#f6efe2" opacity="0.5"/>
        <circle cx="14" cy="56" r="1.2" fill="#f6efe2" opacity="0.5"/>
      </svg>
      <svg class="hills-svg" viewBox="0 0 1440 160" preserveAspectRatio="none">
        <path d="M0,120 Q240,40 480,105 T960,85 T1440,110 L1440,160 L0,160 Z" fill="#0d101b"/>
        <path d="M0,140 Q360,85 720,130 T1440,95 L1440,160 L0,160 Z" fill="#090b14"/>
      </svg>
    </div>

    <div class="ctor-shell">
      <header class="ctor-header">
        <div>
          <p class="kicker"><span class="lantern-dot" aria-hidden="true"></span>Ephemera &middot; Moonlit Paper Theater</p>
          <h1 class="ctor-title">Folding a new webpage into light&hellip;</h1>
          <p class="ctor-intro">
            Every visit asks an AI to dream up and hand-code a completely original, self-contained webpage on the fly. When you roll again it vanishes forever, unless you fossilize it in the Museum.
          </p>
        </div>
        <div class="ctor-stats">
          <span class="badge lantern" id="stat-incarnation">Scene #&hellip;</span>
          <span class="badge" id="stat-chars">0 chars</span>
          <span class="badge" id="stat-elapsed">0.0s</span>
        </div>
      </header>

      <div class="brief-strip" id="brief-strip">
        <div class="brief-pill"><strong>Concept</strong>Rolling creative coordinates&hellip;</div>
        <div class="brief-pill"><strong>Aesthetic</strong>Choosing visual craft&hellip;</div>
        <div class="brief-pill"><strong>Interactive Twist</strong>Preparing pocket toy&hellip;</div>
      </div>

      <div class="shoji-frame">
        <div class="shoji-bar">
          <span class="shoji-label" id="code-filename">lantern-scroll.html</span>
          <span id="code-model">Gemma 4 &middot; Cloudflare Workers AI</span>
        </div>
        <pre id="live-code">Warming the lantern and connecting to the live stream...</pre>
      </div>
    </div>
  </section>

  <!-- Seed & Prompt Drawer -->
  <aside id="drawer" class="panel" aria-label="Incarnation seed and prompt">
    <h2>
      <span id="drawer-title">Incarnation Details</span>
      <button type="button" class="close-btn" id="close-drawer" aria-label="Close details">&times;</button>
    </h2>
    <p class="drawer-about">
      Ephemera creates a one-of-a-kind webpage for every single visit. Keep this one forever by clicking Fossilize, or download its standalone HTML file.
    </p>
    <div class="meta-row" id="meta-chips"></div>
    <ul class="brief-list" id="brief-list"></ul>
    <details>
      <summary>Inspect raw LLM prompt</summary>
      <pre id="prompt-dump"></pre>
    </details>
  </aside>

  <div id="toast" role="status" aria-live="polite"></div>

  <nav class="hud" aria-label="Ephemera controls">
    <button type="button" class="primary" id="btn-reroll" title="Conjure a brand-new webpage (shortcut: R)">&#8635; New</button>
    <button type="button" id="btn-fossilize" title="Preserve this webpage forever in the Fossil Museum" disabled>&#128204; Fossilize</button>
    <a href="/museum" title="Visit the Fossil Museum">&#127963; Museum</a>
    <button type="button" id="btn-download" title="Download standalone HTML file" disabled>&#8595; Download</button>
    <button type="button" id="btn-info" title="Inspect seed &amp; prompt" disabled>&#9432; Seed</button>
  </nav>

  <script>
    (function () {
      var stage = document.getElementById("stage");
      var ctor = document.getElementById("constructor");
      var statIncarnation = document.getElementById("stat-incarnation");
      var statChars = document.getElementById("stat-chars");
      var statElapsed = document.getElementById("stat-elapsed");
      var briefStrip = document.getElementById("brief-strip");
      var codeFilename = document.getElementById("code-filename");
      var codeModel = document.getElementById("code-model");
      var liveCode = document.getElementById("live-code");

      var btnReroll = document.getElementById("btn-reroll");
      var btnFossilize = document.getElementById("btn-fossilize");
      var btnDownload = document.getElementById("btn-download");
      var btnInfo = document.getElementById("btn-info");

      var drawer = document.getElementById("drawer");
      var closeDrawer = document.getElementById("close-drawer");
      var metaChips = document.getElementById("meta-chips");
      var briefList = document.getElementById("brief-list");
      var promptDump = document.getElementById("prompt-dump");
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
          "Scene #" + payload.incarnationNumber,
          "seed: " + payload.seed.id,
          "model: " + payload.model.replace(/^@cf\\/[^/]+\\//, ""),
          payload.generationMs + "ms",
          payload.kvEnabled ? "archive: persistent" : "archive: local memory"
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
        document.title = payload.title + " | Ephemera #" + payload.incarnationNumber;
        renderDrawer(payload);
        resetFossilButton();
        btnFossilize.disabled = !payload.canFossilize;
        btnDownload.disabled = false;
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
        btnDownload.disabled = true;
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
          statIncarnation.textContent = "Scene #" + meta.incarnationNumber;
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
          loading = false;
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
          showToast("Kept in the Museum! Permalink copied: " + saved.url);
        } catch (err) {
          showToast("Could not fossilize (" + err.message + ")");
        } finally {
          btnFossilize.disabled = false;
        }
      });

      btnDownload.addEventListener("click", function () {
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
