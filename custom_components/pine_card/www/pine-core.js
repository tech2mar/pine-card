// Pine Card – core without UI (runs in the browser and in Node, unit-tested).
export const FX = [
  { id: "none", icon: "●", mdi: "mdi:lightbulb-on-outline" },
  { id: "breathe", icon: "◐", mdi: "mdi:sine-wave" },
  { id: "twinkle", icon: "✦", mdi: "mdi:creation" },
  { id: "flicker", icon: "🕯", mdi: "mdi:candle" },
];
import { gridOf } from "./pine-presets.js";

export const GLOBAL_FX = [
  { id: "none", icon: "✕", mdi: "mdi:close" },
  { id: "up", icon: "↑", mdi: "mdi:arrow-up-bold" },
  { id: "down", icon: "↓", mdi: "mdi:arrow-down-bold" },
  { id: "spin", icon: "⟳", mdi: "mdi:rotate-3d-variant" },
  { id: "slide", icon: "⇠", mdi: "mdi:arrow-left-bold", flatOnly: true },   // walls / curtains: the picture moves sideways, wraps around
  { id: "rise", icon: "⇡", mdi: "mdi:arrow-up-bold-box", flatOnly: true },  // walls / curtains: the picture moves up, wraps around
];

export const I18N = {
  en: {
    title: "Pine Card", select: "Select", paint: "Paint", all: "All", none: "None", invert: "Invert",
    tool: "Tool", brush: "Brush", through: "through the tree", rotate: "Rotate", color: "Color", effect: "Effect", speed: "Speed",
    whole: "Whole tree", apply: "Send to tree", lookname: "Name for this look", save: "Save", undo: "Undo",
    fx_none: "Calm", fx_breathe: "Breathe", fx_twinkle: "Twinkle", fx_flicker: "Flicker",
    move: "Movement", g_none: "Still", g_up: "Up", g_down: "Down", g_spin: "Spin", g_slide: "Slide", g_rise: "Rise",
    selected: "{n} LEDs selected", layout_real: "measured layout", layout_spiral: "spiral approximation",
    play_tip: "Play on the tree", edit_tip: "Load into editor", del_tip: "Delete", del_q: "Delete “{n}”?",
    uploading: "Sending to the tree …", done: "Done – the tree shows your look.", playing: "“{n}” is playing.",
    need_name: "Please enter a name.", unreachable: "Pine Card is not reachable: {e}",
    ed_title: "Title (optional)", ed_inline: "Edit inside the dashboard (off: small preview, tap opens the editor full screen)", open: "Open editor", close: "Close", tap_edit: "Tap to design",
    on_tree: "On the tree: {n}", on_tree_pine: "On the tree: a Pine look", tree_off: "The tree is off", tree_color: "On the tree: a single colour", tree_playlist: "On the tree: a playlist", tree_app: "On the tree: an effect from the Twinkly app", ed_hide_when_offline: "Hide the card while the tree is not there (seasonal tree)", ed_offline_entity: "Tree light to watch (recommended, no polling)",
    legacy: "This model stores only one animation. Looks are saved here and re-sent when you press ▶.",
    ob_title: "Welcome to Pine Card", ob_text: "Set up your tree once, then come back to this card:",
    ob_1: "Give the tree a fixed IP address in your router.", ob_2: "Open the setup and enter that IP address.", ob_3: "Reload this page.",
    pre_emoji: "Emoji (any emoji, walls and curtains)", pre_place: "Place",
    presets: "Presets", pre_pictures: "Pictures (walls, curtains)", pre_schemes: "Colour schemes", pre_note: "Presets fill the editor; press “Send to tree” to send them to the device. Pictures without movement need very little memory.", pre_done: "Preset placed in the editor. Press “Send to tree” to send it.",
    more: "Brush & whole tree", looks: "Looks", looks_n: "Looks ({n})", sel_n: "{n} selected",
    band: "Band", fill: "Fill everything", segments: "Segments", layout_wall: "wall", layout_line: "line",
    storage: "{used} of {max} slots used · {free} frames free", storage_one: "This model stores one animation",
    memory: "Memory on the tree", mem_line: "{used} of {cap} frames used · {slots} of {max} slots", mem_need: "This look needs {n} frames ({kind})", kind_calm: "calm", kind_anim: "animated, 8 s", mem_full: "Not enough memory on the tree: {need} frames needed, {free} free. Delete looks below, or make the look calm (needs only 2 frames).", mem_big: "Biggest movies on the tree", mem_del_q: "Delete “{n}” from the tree?", mem_other: "Twinkly effect – manage it in the Twinkly app", device: "{product} · firmware {fw}",
    ob_btn: "Set up a tree", ob_wled: "WLED devices are not supported yet.",
  },
  de: {
    title: "Pine Card", select: "Wählen", paint: "Malen", all: "Alle", none: "Keine", invert: "Umkehren",
    tool: "Werkzeug", brush: "Pinsel", through: "durch den Baum", rotate: "Drehen", color: "Farbe", effect: "Effekt", speed: "Tempo",
    whole: "Ganzer Baum", apply: "Auf den Baum", lookname: "Name für diesen Look", save: "Speichern", undo: "Rückgängig",
    fx_none: "Ruhig", fx_breathe: "Atmen", fx_twinkle: "Funkeln", fx_flicker: "Flackern",
    move: "Bewegung", g_none: "Still", g_up: "Hoch", g_down: "Runter", g_spin: "Drehen", g_slide: "Schieben", g_rise: "Steigen",
    selected: "{n} LEDs gewählt", layout_real: "eingemessenes Layout", layout_spiral: "Spiral-Näherung",
    play_tip: "Auf dem Baum abspielen", edit_tip: "In den Editor laden", del_tip: "Löschen", del_q: "„{n}“ löschen?",
    uploading: "Wird auf den Baum geladen …", done: "Fertig – der Baum zeigt deinen Look.", playing: "„{n}“ läuft.",
    need_name: "Bitte einen Namen eintragen.", unreachable: "Pine Card nicht erreichbar: {e}",
    ed_title: "Titel (optional)", ed_inline: "Direkt im Dashboard bearbeiten (aus: kleine Vorschau, Antippen öffnet Vollbild)", open: "Gestalten öffnen", close: "Schließen", tap_edit: "Antippen zum Gestalten",
    on_tree: "Auf dem Baum: {n}", on_tree_pine: "Auf dem Baum: ein Pine-Look", tree_off: "Der Baum ist aus", tree_color: "Auf dem Baum: eine Farbe", tree_playlist: "Auf dem Baum: eine Playlist", tree_app: "Auf dem Baum: ein Effekt aus der Twinkly-App", ed_hide_when_offline: "Karte ausblenden, solange der Baum nicht da ist (Baum nur zur Saison)", ed_offline_entity: "Baum-Licht beobachten (empfohlen, ohne Abfragen)",
    legacy: "Dieses Modell speichert nur eine Animation. Looks werden hier gespeichert und bei ▶ neu gesendet.",
    ob_title: "Willkommen bei Pine Card", ob_text: "Richte deinen Baum einmal ein und kehre dann zu dieser Karte zurück:",
    ob_1: "Gib dem Baum im Router eine feste IP-Adresse.", ob_2: "Öffne die Einrichtung und trage die IP-Adresse ein.", ob_3: "Lade diese Seite neu.",
    pre_emoji: "Emoji (beliebig, Wände und Vorhänge)", pre_place: "Platzieren",
    presets: "Vorlagen", pre_pictures: "Bilder (Wände, Vorhänge)", pre_schemes: "Farbschemata", pre_note: "Vorlagen füllen den Editor; mit „Auf den Baum“ gehen sie aufs Gerät. Bilder ohne Bewegung brauchen kaum Speicher.", pre_done: "Vorlage im Editor. Mit „Auf den Baum“ senden.",
    more: "Pinsel & ganzer Baum", looks: "Looks", looks_n: "Looks ({n})", sel_n: "{n} gewählt",
    band: "Band", fill: "Alles füllen", segments: "Segmente", layout_wall: "Wand", layout_line: "Linie",
    storage: "{used} von {max} Plätzen belegt · {free} Bilder frei", storage_one: "Dieses Modell speichert eine Animation",
    memory: "Speicher auf dem Baum", mem_line: "{used} von {cap} Bildern belegt · {slots} von {max} Plätzen", mem_need: "Dieser Look braucht {n} Bilder ({kind})", kind_calm: "ruhig", kind_anim: "bewegt, 8 s", mem_full: "Zu wenig Speicher auf dem Baum: {need} Bilder nötig, {free} frei. Unten Looks löschen oder den Look ruhig machen (braucht nur 2 Bilder).", mem_big: "Größte Filme auf dem Baum", mem_del_q: "„{n}“ vom Baum löschen?", mem_other: "Twinkly-Effekt – in der Twinkly-App verwalten", device: "{product} · Firmware {fw}",
    ob_btn: "Baum einrichten", ob_wled: "WLED-Geräte werden noch nicht unterstützt.",
  },
};
export function makeT(lang) {
  const d = I18N[(lang || "en").slice(0, 2)] || I18N.en;
  return (k, v = {}) => (d[k] ?? I18N.en[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? "");
}
export const FRAMES = 96;      // frames per loop
export const FPS = 12;         // frames per second -> 8 s loop

// fixed pseudo-random number per LED (same phase in preview and movie)
export function hash01(i, salt = 0) {
  let x = (i * 2654435761 + salt * 40503 + 12345) >>> 0;
  x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; x = Math.imul(x, 3266489917) >>> 0; x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

// Position of each LED: {x,y,z}, y 0=bottom..1=top, x/z -1..1 around the axis (cone).
export function spiralLayout(n, turns = 9, bottomFirst = true) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    const y = bottomFirst ? t : 1 - t;
    const a = turns * 2 * Math.PI * t;
    const r = 0.06 + 0.94 * (1 - y);
    pts.push({ x: r * Math.sin(a), y, z: r * Math.cos(a) });
  }
  return pts;
}

// Wall / curtain: rows of `cols` LEDs, optionally zig-zag (serpentine). Flat (z = 0).
export function wallLayout(n, cols = 10, serpentine = true, bottomFirst = true) {
  cols = Math.max(1, Math.round(cols)); const rows = Math.max(1, Math.ceil(n / cols)); const pts = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols); let c = i % cols;
    if (serpentine && r % 2) c = cols - 1 - c;
    let y = rows > 1 ? r / (rows - 1) : 0.5; if (!bottomFirst) y = 1 - y;
    pts.push({ x: cols > 1 ? (-1 + 2 * c / (cols - 1)) * 0.92 : 0, y, z: 0 });
  }
  return pts;
}

// Straight string, left to right.
export function lineLayout(n) {
  return Array.from({ length: n }, (_, i) => ({ x: n > 1 ? (-1 + 2 * i / (n - 1)) * 0.95 : 0, y: 0.5, z: 0 }));
}

// Horizontal segment (band) of an LED, 0 = bottom.
export function bandOf(y, segments) { return Math.min(segments - 1, Math.max(0, Math.floor(y * segments))); }
export function pickBand(pts, y, segments) {
  const b = bandOf(y, segments), out = [];
  for (let i = 0; i < pts.length; i++) if (bandOf(pts[i].y, segments) === b) out.push(i);
  return out;
}

// Measured layout from the Twinkly app (x -1..1, y 0..1, maybe z) or a spiral approximation.
export function buildLayout(info) {
  const lay = info.layout;
  const n = info.leds || (lay && lay.coordinates.length) || 0;
  if (lay && !lay.synthesized && lay.coordinates && lay.coordinates.length === n) {
    const c = lay.coordinates;
    const ys = c.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys);
    const zs = c.map(p => p.z || 0);
    const hasZ = Math.max(...zs) - Math.min(...zs) > 0.05;
    return { real: true, hasZ, shape: hasZ ? "tree" : "flat", pts: c.map(p => ({ x: p.x, y: hi > lo ? (p.y - lo) / (hi - lo) : 0.5, z: p.z || 0 })) };
  }
  if (info.shape === "wall") return { real: false, hasZ: false, shape: "wall", pts: wallLayout(n, info.columns, info.serpentine !== false, info.bottom_first !== false) };
  if (info.shape === "line") return { real: false, hasZ: false, shape: "line", pts: lineLayout(n) };
  return { real: false, hasZ: true, shape: "tree", pts: spiralLayout(n, info.turns, info.bottom_first) };
}

// A look: { n, leds:[{c:[r,g,b], fx, sp}], global:{fx, sp} }
export function newLook(n, color = [255, 170, 60]) {
  return { n, leds: Array.from({ length: n }, () => ({ c: color.slice(), fx: "none", sp: 1 })), global: { fx: "none", sp: 1 } };
}

const TAU = 2 * Math.PI;
function ledFactor(i, led, k, N) {
  const p = hash01(i, 1), sp = led.sp || 1, ph = k / N * sp;
  switch (led.fx) {
    case "breathe": return 0.30 + 0.70 * (0.5 + 0.5 * Math.sin(TAU * (ph + p)));
    case "twinkle": { const s = Math.max(0, Math.sin(TAU * (ph + p))); return 0.45 + 0.55 * Math.pow(s, 8); }   // tree stays lit, sparkles on top
    case "flicker": return Math.min(1, 0.72 + 0.16 * Math.sin(TAU * (3 * sp * k / N + p)) + 0.12 * Math.sin(TAU * (7 * sp * k / N + hash01(i, 2))));
    default: return 1;
  }
}
function globalFactor(pt, g, k, N) {
  const sp = g.sp || 1, ph = k / N * sp;
  switch (g.fx) {
    case "up": return 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(TAU * (ph - pt.y * 1.0)));
    case "down": return 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(TAU * (ph + pt.y * 1.0)));
    case "spin": return 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(TAU * (ph - Math.atan2(pt.x, pt.z) / TAU)));
    default: return 1;
  }
}

// Moving pictures on a flat grid (walls, curtains): which LED's colour sits at this LED in frame k.
const GRIDS = new WeakMap();
function gridCache(pts) {
  let g = GRIDS.get(pts);
  if (g === undefined) {
    const base = gridOf(pts);
    if (base) { const idx = Array.from({ length: base.cols }, () => Array(base.rows).fill(-1)); base.at.forEach(([c, r], i) => { idx[c][r] = i; }); g = { ...base, idx }; } else g = null;
    GRIDS.set(pts, g);
  }
  return g;
}
const moves = look => look.global.fx === "slide" || look.global.fx === "rise";
export function sourceIndex(look, pts, i, k, N) {
  if (!moves(look)) return i;
  const g = gridCache(pts); if (!g) return i;
  const sp = Math.max(1, Math.round(look.global.sp || 1)), [c, r] = g.at[i];
  const j = look.global.fx === "slide"
    ? g.idx[(c + Math.floor(k * g.cols * sp / N)) % g.cols][r]
    : g.idx[c][(r + Math.floor(k * g.rows * sp / N)) % g.rows];
  return j < 0 ? i : j;   // grid with holes: the LED keeps its own colour
}

// Color of one LED in frame k (0..N-1) -> [r,g,b] 0..255
export function ledRGB(look, pts, i, k, N = FRAMES) {
  const j = sourceIndex(look, pts, i, k, N), led = look.leds[j], f = ledFactor(j, led, k, N) * globalFactor(pts[i], look.global, k, N);
  return [led.c[0] * f, led.c[1] * f, led.c[2] * f];
}

// How many frames and at which speed a look is sent to the device (also used by the preview).
// Static: 2 frames. Sliding/rising pictures without other effects: one frame per step (a 20-column wall = 20 frames).
export function movieSpec(look, pts) {
  if (isStatic(look)) return { N: 2, fps: 1 };
  const g = moves(look) ? gridCache(pts) : null;
  if (g) {
    const steps = look.global.fx === "slide" ? g.cols : g.rows;
    if (look.leds.every(l => l.fx === "none")) return { N: steps, fps: Math.max(2, Math.min(FPS, Math.round(steps / 8))) };
    return { N: steps * Math.ceil(FRAMES / steps), fps: FPS };  // other effects loop over the same frames: a whole number of steps
  }
  return { N: FRAMES, fps: FPS };
}

// Whole movie as bytes (frames × LEDs × RGB), seamless loop
export function renderMovie(look, pts, N = FRAMES) {
  const n = look.n, out = new Uint8Array(N * n * 3);
  let o = 0;
  for (let k = 0; k < N; k++)
    for (let i = 0; i < n; i++) {
      const c = ledRGB(look, pts, i, k, N);
      out[o++] = Math.max(0, Math.min(255, Math.round(c[0])));
      out[o++] = Math.max(0, Math.min(255, Math.round(c[1])));
      out[o++] = Math.max(0, Math.min(255, Math.round(c[2])));
    }
  return out;
}

export function isStatic(look) {
  return look.global.fx === "none" && look.leds.every(l => l.fx === "none");
}

export function toBase64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return typeof btoa === "function" ? btoa(s) : Buffer.from(s, "binary").toString("base64");
}

// Projection: rotation rot (rad) -> screen {sx, sy, depth}
export function project(pt, rot, hasZ) {
  if (!hasZ) return { sx: pt.x, sy: pt.y, depth: 1 };
  const c = Math.cos(rot), s = Math.sin(rot);
  return { sx: pt.x * c + pt.z * s, sy: pt.y, depth: -pt.x * s + pt.z * c };
}

// Which LEDs are inside the brush (screen coords sx,sy, radius r)? frontOnly: front half only
export function pick(pts, rot, hasZ, sx, sy, r, frontOnly = true) {
  const hit = [];
  for (let i = 0; i < pts.length; i++) {
    const p = project(pts[i], rot, hasZ);
    if (frontOnly && hasZ && p.depth < -0.05) continue;
    const dx = p.sx - sx, dy = p.sy - sy;
    if (dx * dx + dy * dy <= r * r) hit.push(i);
  }
  return hit;
}
