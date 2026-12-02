import type { PageSeed } from "./types.ts";

export const SEED_ID_PATTERN = /^eph-[a-z2-9]{6}$/;

const FORMATS = [
  "A hyper-niche tiny museum exhibit with specimen placards",
  "A playable browser micro-game or tactile canvas toy with a live score",
  "An interactive Web Audio API pocket instrument or ambient soundscape console",
  "A 1998 local town bulletin board and live weather station",
  "A satirical peer-reviewed academic journal article with SVG charts and footnotes",
  "A municipal transit map and live departure board",
  "A deadpan bureaucratic government portal for applying for an absurd permit",
  "A classified ads and missed-connections board",
  "An illustrated natural-history field guide with clickable specimen diagrams",
  "A miniature retro desktop workspace with interactive utility panels",
  "An avant-garde interactive poetry zine where lines remix on click",
  "A precision unit converter and surreal measurement calculator",
  "A devoted fan shrine to a fictional cult 1984 movie that never existed",
  "A three-card fortune oracle or daily oblique-strategies machine",
  "A high-craft hardware product manual with an interactive dial simulator",
  "A newspaper front page from an alternate timeline with headlines and a mini crossword clue",
  "An architectural floor plan and real-estate listing for an impractical dream home",
  "A secret society recruitment manifesto with an interactive initiation riddle",
  "A vinyl record sleeve and liner notes with playable synthesised preview tones",
  "A maritime lighthouse keeper logbook with barometric readings",
  "An antique auction house lot catalogue with an interactive live bidding paddle",
  "A municipal lost-and-found registry with clickable intake tags",
  "A celestial observatory star chart and transit log",
  "An illustrated apothecary recipe card with a working kitchen timer",
  "A miniature mountain railway timetable and ticket stamper",
  "A late-night pirate radio frequency log and tuner dial",
  "A rare postage stamp collector album with magnifying inspection",
  "A subterranean cave expedition journal with depth telemetry",
  "A tasting menu for impossible culinary courses with an order builder",
  "An airline boarding pass and split-flap departure gate display",
  "An antique clockmaker repair ledger with an interactive escapement simulator",
  "An interactive pixel or geometric pattern loom where visitors weave designs",
] as const;

const SUBJECTS = [
  "lost single socks",
  "mythological insects discovered in steeped tea leaves",
  "suspiciously round rocks",
  "1990s plastic bread clips",
  "clouds that remember people's names",
  "retired lighthouse foghorns",
  "polite midnight raccoons",
  "misplaced umbrellas",
  "forgotten hotel keycards",
  "invisible sculptures",
  "subterranean cloud moths",
  "miniature Victorian elevators",
  "sleepless traffic lights",
  "vintage railway punch tickets",
  "pocket lint constellations",
  "migratory porcelain teapots",
  "courteous ghosts who oil squeaky hinges",
  "underwater post offices",
  "antique brass paperclips",
  "whispering department-store escalators",
  "origami moons",
  "left-handed brass scissors",
  "abandoned seaside payphones",
  "rain falling on corrugated tin roofs",
  "dream-sized leather suitcases",
  "mismatched winter coat buttons",
  "planets upholstered in velvet",
  "overly philosophical vending machines",
  "snowglobes with unpredictable microclimates",
  "forgotten midnight cinema ushers",
  "tiny brass pocket compasses",
  "harmonising kitchen refrigerators",
  "time-travelling public librarians",
  "rooftop pigeon dispatchers",
  "glass marbles containing tiny thunderstorms",
  "obsolete cartographic map legends",
  "haunted wooden metronomes",
  "vintage matchbook hotels",
  "cloud-harvesting silk kites",
  "brass telescope lenses",
  "nostalgic 56k dial-up modems",
  "overlooked park benches",
  "pocket-sized sundials",
  "teacups painted with secret sea charts",
  "midnight ferry captains",
  "free-range shopping carts",
  "botanical sea glass",
  "quiet 3am launderette philosophers",
] as const;

const WORLDS = [
  "set in 1974 rainy coastal Japan",
  "from 1892 foggy Vienna",
  "broadcast from 1996 dial-up Cornwall",
  "stationed at a 2089 orbital ferry terminal",
  "aboard a 1928 transatlantic ocean liner",
  "perched inside a 1967 alpine cable-car station",
  "hidden in an underground city beneath London",
  "drifting across a floating archipelago above the clouds",
  "along a quiet 1953 desert highway town",
  "from a parallel-universe 1979 Reykjavik",
  "anchored in a perpetual twilight harbour",
  "carved inside a subterranean library of salt",
  "governed by a tiny sovereign lighthouse republic",
  "tucked behind a 1983 Tokyo arcade backroom",
  "inside a 1912 Grand Hotel glass conservatory",
  "at a winter research outpost on Europa",
  "in a sleepy 1999 Scottish ferry port",
  "inside a 2044 sunken botanical dome",
  "at a 1936 mountain railway depot",
  "across a sunlit Mediterranean rooftop village",
  "aboard a 1962 mid-century North Atlantic weather ship",
  "in a misty Nordic fjord village",
  "from a 1988 community radio basement",
  "aboard an enchanted midnight sleeper train",
] as const;

const AESTHETICS = [
  "Swiss International Typographic Style: crisp grid rules, oversized grotesque headlines, disciplined whitespace",
  "Japanese Risograph print zine: grainy paper feel, two-ink off-register layering, halftone dot CSS textures",
  "1996 Web 1.0 & GeoCities charm: beveled borders, table boxes, pixel-crisp badges, sincere early-web joy",
  "Dieter Rams / Braun industrial hardware: matte warm stone surfaces, hairline rules, recessed dials, one signal accent",
  "Phosphor CRT terminal: subtle scanlines, glowing monospace tables, crisp status bar",
  "Neo-Brutalist poster: thick 3px solid ink borders, hard offset drop shadows, unapologetic chunky geometry",
  "1920s Art Deco theatrical playbill: symmetrical metallic hairline frames, geometric sunburst SVGs, refined serif elegance",
  "Botanical & natural history field parchment: warm cream paper, sepia borders, numbered catalogue plates, fine SVG sketches",
  "Architectural engineering blueprint: deep drafting background, crisp coordinate grid lines, technical callouts",
  "Bauhaus exhibition catalogue: bold geometric colour blocks, diagonal dividers, clean modernist structure",
  "1980s Memphis design studio: playful geometric confetti SVGs, squiggly borders, rotated tactile cards",
  "Sunday broadsheet editorial: classic newspaper masthead, drop caps, serif headlines, thin column rules",
  "Early-2000s Y2K translucent aqua & chrome: glossy pill tabs, soft metallic sheen, playful rounded geometry",
  "Nordic minimalist gallery: ultra-calm alabaster canvas, whisper-thin rules, museum placard metadata",
  "Retro airport flip-board & boarding pass: perforated ticket edges, split-flap typography, crisp status tags",
  "Tactile index-card & stationery desk: ruled paper lines, taped corners, stamped dates, marginalia notes",
  "Japanese ukiyo-e woodblock print: layered wave/cloud SVG bands, vertical seal stamp, calm mineral tones",
  "1970s underground subway ceramic tile signage: bold directional arrows, grid tile lines, sturdy sans-serif",
  "Victorian penny-dreadful woodcut broadside: ornamental borders, dramatic engraved headings, woodblock framing",
  "Art Nouveau botanical poster: sinuous curved SVG frames, organic motifs, decorative serif titles",
  "Mid-century hand-painted roadside motel signage: starburst SVG icons, warm retro badges, friendly display type",
  "Illuminated folio & alchemical ledger: double-ruled hairline frames, wax-seal badges, celestial marginalia",
  "1960s Polish film poster: bold cut-paper SVG silhouette, dramatic high-contrast colour blocking, expressive type",
  "Symmetrical pastel grand-hotel stationery: centred monograms, delicate borders, whimsical numbered keys",
  "Monochrome oscilloscope & physics laboratory: fine graph-paper grid, glowing vector waveform SVG, crisp switches",
  "Sun-bleached seaside postcard: scalloped stamp edges, warm vintage borders, cheerful summer typography",
  "Letterpress tarot & apothecary broadside: bold woodblock rules, diamond dividers, high-contrast ink on cotton rag",
  "Folded origami & lantern shadowplay: layered paper-cut silhouettes, soft lantern glow, tranquil spacing",
] as const;

const LAYOUTS = [
  "Asymmetric 2-column Swiss editorial grid with a sticky left index rail and scrollable artefact cards",
  "Single-screen tactile console / instrument panel centred cleanly in the viewport",
  "Classic broadsheet front-page layout with a full-width masthead banner and 3 uneven newspaper columns",
  "Modular Bento-box dashboard with 4 to 6 variably sized tiles holding distinct widgets",
  "Centred long-form zine column (max-width 740px) punctuated by pull-quotes and inline SVG diagrams",
  "Split-screen 50/50 showcase: bold poster art pinned on one side, interactive artefacts on the other",
  "Perforated dossier card stack floating on a textured canvas, with clickable section tabs",
  "Compact retro workspace with 2 to 3 styled window panels in a responsive CSS grid",
  "Horizontal gallery strip of tactile specimen cards with a live detail drawer underneath",
  "Circular centrepiece emblem surrounded by 4 symmetric corner metadata plaques and controls",
  "Ledger-table catalogue with sortable rows and a live inspector sidebar",
  "Two-page open book spread with left-hand illustrations and right-hand interactive notes",
  "Vertical timeline / departure board with expandable live status entries",
  "Stepped architectural ziggurat of overlapping offset cards with crisp borders",
  "Three-panel triptych (index, interactive main stage, field notes)",
  "Playful scattered-desk collage neatly aligned on a responsive 12-column CSS grid",
] as const;

const INTERACTIVE_TWISTS = [
  "A working 'Shuffle / Conjure Entry' button that generates new quirky specimens or log entries live on the page",
  "A live Web Audio API sound toy triggered strictly on user click (warm chimes, clicks, or ambient chords)",
  "An interactive slider and dial control panel that transforms live readings and inline SVG artwork in real time",
  "A playable clickable browser mini-game with live score, feedback, and instant reset",
  "An interactive SVG diagram where clicking different hotspots reveals witty technical annotations",
  "A working absurd unit converter or precision calculator that updates deadpan results as you type or slide",
  "A tactile 3-card oracle deck that shuffles and flips with smooth CSS 3D transitions on click",
  "An interactive stamp-pad permit form that issues a personalised stamped certificate on submit",
  "A clickable pixel or pattern canvas where visitors can paint, toggle symmetry, or clear",
  "A live filterable catalogue with tag pills and a 'Spotlight Random' button",
  "A working interactive countdown / ritual timer with start, pause, reset, and soft chime",
  "A live auction or bidding simulator with escalating quirky bids and gavel stamp",
  "A clickable Morse-code or signal-lamp transmitter that flashes visual patterns and optional audio beeps",
  "An interactive radio frequency tuner slider that reveals hidden fictional broadcasts as you sweep the band",
  "A drag-or-click specimen arrangement tray where visitors assemble their own miniature collection",
  "A live poetry or headline magnet board where clicking words swaps them into surreal combinations",
  "An interactive compass or star-wheel rotator that aligns seasonal notes and coordinates",
  "A multi-toggle laboratory switchboard where combinations unlock hidden anomalies",
  "A working miniature drum machine / step sequencer using Web Audio API triggered on user click",
  "A clickable weather-and-mood dial that smoothly shifts the scene's SVG sky and telemetry",
] as const;

const TYPOGRAPHY = [
  "Bold grotesque sans-serif display headings paired with crisp monospace metadata",
  "Refined editorial serif headlines (Georgia) paired with clean geometric sans-serif body text",
  "Full monospace aesthetic with strict tabular-nums alignment and uppercase tracking",
  "High-contrast poster typography: tightly tracked ultra-bold uppercase titles mixed with italic serif subtitles",
  "Playful humanist sans-serif paired with chunky bordered badges and oversized numeric callouts",
  "Classical book typography: Palatino/Georgia small-caps headings with generous line-height serif prose",
  "Compressed architectural uppercase headings paired with crisp tiny coordinate labels",
  "Typewriter Courier headings paired with clean modern sans-serif explanatory cards",
  "Dramatic oversized italic serif display titles paired with minimalist hairline sans-serif captions",
  "Chunky retro slab/serif display headlines paired with compact tabular ledger tables",
] as const;

const VOICES = [
  "Deadpan, overly formal museum curator taking a ridiculous subject with 100% sincerity",
  "Enthusiastic amateur hobbyist from the early web sharing their life's obsession",
  "Poetic, slightly mysterious midnight radio host",
  "Witty, sharp satirical designer poking gentle fun at bureaucracy and modern culture",
  "Warm, cosy craftsman writing a beloved neighbourhood pamphlet",
  "Crisp, methodical sci-fi field scientist logging subtle anomalies",
  "Wry, world-weary harbour master keeping meticulous tidal records",
  "Playful fairy-tale archivist who speaks in gentle riddles",
  "Earnest 1950s park ranger cataloguing strange local phenomena",
  "Dry, overly polite Victorian civil servant issuing official forms",
  "Dreamy nocturnal astronomer jotting marginalia between eclipses",
  "Spirited auctioneer describing utterly worthless treasures as priceless",
  "Calm, minimalist gallery docent speaking in hushed, reverent tones",
  "Eccentric railway stationmaster obsessed with punctuality down to the millisecond",
] as const;

const UNEXPECTED_DETAILS = [
  "Include a witty fine-print disclaimer or bogus official certification seal in the footer",
  "Include a bespoke inline SVG emblem, compass rose, or technical diagram crafted specifically for the topic",
  "Include a live status indicator (like 'BAROMETRIC MOOD: STEADY' or 'SIGNAL LOCK: 99.4%') that updates on click",
  "Include a harmless Easter egg button labeled innocuously (like 'Calibrate' or 'Do Not Press') that triggers a fun visual surprise",
  "Include a quirky fake visitor logbook entry or peer-review margin note",
  "Include a subtle animated SVG element (gentle orbit, ticking hand, or drifting cloud) using pure CSS",
  "Include a printable-looking perforated ticket stub or archive accession number in the corner",
  "Include a tiny 'Field Conditions' bar with 3 surreal live-updating metrics",
  "Include a clickable rubber-stamp badge that tilts slightly and says 'INSPECTED' or 'CERTIFIED'",
  "Include a cryptic one-sentence poem tucked quietly into the colophon",
  "Include a small interactive legend explaining 3 made-up map symbols",
  "Include a fake 'Edition & Print Run' colophon stamp referencing the seed serial",
  "Include a playful 'Switch Viewing Light' toggle (e.g. Daylight vs. Lantern Lamp) in the header",
  "Include an expandable 'Archivist Footnote' disclosure box with a funny secret backstory",
] as const;

// Rolling no-repeat history per isolate so consecutive clicks never feel repetitive
const RECENT_LIMIT = 12;
const recentFormats: number[] = [];
const recentSubjects: number[] = [];
const recentWorlds: number[] = [];
const recentAesthetics: number[] = [];

function randomInt(max: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

function pick<T>(items: readonly T[]): T {
  return items[randomInt(items.length)];
}

function pickFresh<T>(items: readonly T[], history: number[]): T {
  const maxHistory = Math.min(RECENT_LIMIT, Math.floor(items.length / 2));
  const candidates: number[] = [];
  for (let i = 0; i < items.length; i += 1) {
    if (!history.includes(i)) {
      candidates.push(i);
    }
  }
  const chosenIndex = candidates.length > 0 ? pick(candidates) : randomInt(items.length);
  history.push(chosenIndex);
  while (history.length > maxHistory) {
    history.shift();
  }
  return items[chosenIndex];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const lig = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Procedurally generates infinite high-contrast, harmonious 3-color palettes using
 * HSL color theory so no two visits ever share the exact same palette.
 */
export function generateProceduralPalette(): string {
  const baseHue = randomInt(360);
  const mood = randomInt(6);

  switch (mood) {
    case 0: {
      // Warm archival paper + deep ink + bold complementary accent
      const bg = hslToHex(32 + randomInt(22), 28 + randomInt(18), 92 + randomInt(4));
      const ink = hslToHex(baseHue, 24 + randomInt(18), 11 + randomInt(6));
      const accent = hslToHex(baseHue + 150 + randomInt(60), 68 + randomInt(18), 44 + randomInt(10));
      return `Warm paper (${bg}), deep ink (${ink}), and vivid accent (${accent})`;
    }
    case 1: {
      // Nocturnal twilight + pale moonlight + warm metallic/ember accent
      const bg = hslToHex(baseHue, 34 + randomInt(22), 9 + randomInt(6));
      const ink = hslToHex(baseHue + 30, 18 + randomInt(16), 90 + randomInt(6));
      const accent = hslToHex(baseHue + 140 + randomInt(80), 74 + randomInt(18), 60 + randomInt(12));
      return `Deep nocturnal canvas (${bg}), luminous pale text (${ink}), and glowing accent (${accent})`;
    }
    case 2: {
      // Botanical / mineral tinted surface + rich forest/slate ink + warm ochre/coral pop
      const bg = hslToHex(baseHue, 22 + randomInt(18), 89 + randomInt(6));
      const ink = hslToHex(baseHue + 10, 34 + randomInt(20), 14 + randomInt(6));
      const accent = hslToHex(baseHue + 120 + randomInt(90), 65 + randomInt(20), 45 + randomInt(10));
      return `Tinted mineral paper (${bg}), rich dark ink (${ink}), and contrasting stamp (${accent})`;
    }
    case 3: {
      // High-contrast monochrome print + single electric signal color
      const lightBg = randomInt(2) === 0;
      const bg = lightBg ? hslToHex(baseHue, 6, 94 + randomInt(4)) : hslToHex(baseHue, 10, 8 + randomInt(4));
      const ink = lightBg ? hslToHex(baseHue, 12, 9 + randomInt(4)) : hslToHex(baseHue, 8, 93 + randomInt(4));
      const accent = hslToHex(baseHue, 85 + randomInt(12), lightBg ? 46 + randomInt(8) : 58 + randomInt(10));
      return `Monochrome canvas (${bg}), crisp ink (${ink}), and single electric signal (${accent})`;
    }
    case 4: {
      // Risograph 2-ink overprint on cream rice paper
      const bg = hslToHex(38 + randomInt(14), 36 + randomInt(16), 94 + randomInt(3));
      const ink1 = hslToHex(baseHue, 66 + randomInt(18), 32 + randomInt(10));
      const ink2 = hslToHex(baseHue + 165 + randomInt(35), 72 + randomInt(18), 46 + randomInt(10));
      return `Rice paper (${bg}) with Risograph primary ink (${ink1}) and second-pass overprint (${ink2})`;
    }
    default: {
      // Rich jewel/blueprint background + crisp chalk ink + bright drafting highlight
      const bg = hslToHex(baseHue, 52 + randomInt(20), 17 + randomInt(7));
      const ink = hslToHex(baseHue + 180, 12, 94 + randomInt(4));
      const accent = hslToHex(baseHue + 60 + randomInt(120), 80 + randomInt(15), 66 + randomInt(10));
      return `Deep drafting backdrop (${bg}), chalk white (${ink}), and bright highlight (${accent})`;
    }
  }
}

export function generateSeedId(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = "";
  for (const byte of bytes) {
    suffix += alphabet[byte % alphabet.length];
  }
  return `eph-${suffix}`;
}

export function countStaticCombinations(): number {
  return (
    FORMATS.length *
    SUBJECTS.length *
    WORLDS.length *
    AESTHETICS.length *
    LAYOUTS.length *
    INTERACTIVE_TWISTS.length *
    TYPOGRAPHY.length *
    VOICES.length *
    UNEXPECTED_DETAILS.length
  );
}

export function resetEntropyHistoryForTests(): void {
  recentFormats.length = 0;
  recentSubjects.length = 0;
  recentWorlds.length = 0;
  recentAesthetics.length = 0;
}

/**
 * Rolls a fresh, radically unpredictable creative brief by colliding Format x Subject x World
 * with anti-repeat deck shuffling and a procedurally generated color palette.
 * Uses zero AI neurons and accepts zero user input.
 */
export function rollPageSeed(): PageSeed {
  const format = pickFresh(FORMATS, recentFormats);
  const subject = pickFresh(SUBJECTS, recentSubjects);
  const world = pickFresh(WORLDS, recentWorlds);

  return {
    id: generateSeedId(),
    archetype: `${format} devoted to ${subject}, ${world}.`,
    aesthetic: pickFresh(AESTHETICS, recentAesthetics),
    palette: generateProceduralPalette(),
    layout: pick(LAYOUTS),
    interactiveTwist: pick(INTERACTIVE_TWISTS),
    typography: pick(TYPOGRAPHY),
    voice: pick(VOICES),
    unexpectedDetail: pick(UNEXPECTED_DETAILS),
  };
}
