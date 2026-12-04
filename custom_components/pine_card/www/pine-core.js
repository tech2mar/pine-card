// Pine Card – core without UI (runs in the browser and in Node, unit-tested).
export const FX = [
  { id: "none", icon: "●", mdi: "mdi:lightbulb-on-outline" },
  { id: "breathe", icon: "◐", mdi: "mdi:sine-wave" },
  { id: "twinkle", icon: "✦", mdi: "mdi:creation" },
  { id: "flicker", icon: "🕯", mdi: "mdi:candle" },
];
export const GLOBAL_FX = [
  { id: "none", icon: "✕", mdi: "mdi:close" },
  { id: "up", icon: "↑", mdi: "mdi:arrow-up-bold" },
  { id: "down", icon: "↓", mdi: "mdi:arrow-down-bold" },
  { id: "spin", icon: "⟳", mdi: "mdi:rotate-3d-variant" },
];

export const I18N = {
  en: {
    title: "Pine Card", select: "Select", paint: "Paint", all: "All", none: "None", invert: "Invert",
    tool: "Tool", brush: "Brush", through: "through the tree", rotate: "Rotate", color: "Color", effect: "Effect", speed: "Speed",
    whole: "Whole tree", apply: "Send to tree", lookname: "Name for this look", save: "Save",
    fx_none: "Calm", fx_breathe: "Breathe", fx_twinkle: "Twinkle", fx_flicker: "Flicker",
    g_none: "Off", g_up: "Up", g_down: "Down", g_spin: "Spin",
    selected: "{n} LEDs selected", layout_real: "measured layout", layout_spiral: "spiral approximation",
    play_tip: "Play on the tree", edit_tip: "Load into editor", del_tip: "Delete", del_q: "Delete “{n}”?",
    uploading: "Sending to the tree …", done: "Done – the tree shows your look.", playing: "“{n}” is playing.",
    need_name: "Please enter a name.", unreachable: "Pine Card is not reachable: {e}",
    legacy: "This model stores only one animation. Looks are saved here and re-sent when you press ▶.",
    ob_title: "Welcome to Pine Card", ob_text: "Set up your tree once, then come back to this card:",
    ob_1: "Give the tree a fixed IP address in your router.", ob_2: "Open the setup and enter that IP address.", ob_3: "Reload this page.",
    more: "Brush & whole tree", looks: "Looks", looks_n: "Looks ({n})", sel_n: "{n} selected",
    ob_btn: "Set up a tree", ob_wled: "WLED devices are not supported yet.",
  },
  de: {
    title: "Pine Card", select: "Wählen", paint: "Malen", all: "Alle", none: "Keine", invert: "Umkehren",
    tool: "Werkzeug", brush: "Pinsel", through: "durch den Baum", rotate: "Drehen", color: "Farbe", effect: "Effekt", speed: "Tempo",
    whole: "Ganzer Baum", apply: "Auf den Baum", lookname: "Name für diesen Look", save: "Speichern",
    fx_none: "Ruhig", fx_breathe: "Atmen", fx_twinkle: "Funkeln", fx_flicker: "Flackern",
    g_none: "Aus", g_up: "Hoch", g_down: "Runter", g_spin: "Drehen",
    selected: "{n} LEDs gewählt", layout_real: "eingemessenes Layout", layout_spiral: "Spiral-Näherung",
    play_tip: "Auf dem Baum abspielen", edit_tip: "In den Editor laden", del_tip: "Löschen", del_q: "„{n}“ löschen?",
    uploading: "Wird auf den Baum geladen …", done: "Fertig – der Baum zeigt deinen Look.", playing: "„{n}“ läuft.",
    need_name: "Bitte einen Namen eintragen.", unreachable: "Pine Card nicht erreichbar: {e}",
    legacy: "Dieses Modell speichert nur eine Animation. Looks werden hier gespeichert und bei ▶ neu gesendet.",
    ob_title: "Willkommen bei Pine Card", ob_text: "Richte deinen Baum einmal ein und kehre dann zu dieser Karte zurück:",
    ob_1: "Gib dem Baum im Router eine feste IP-Adresse.", ob_2: "Öffne die Einrichtung und trage die IP-Adresse ein.", ob_3: "Lade diese Seite neu.",
    more: "Pinsel & ganzer Baum", looks: "Looks", looks_n: "Looks ({n})", sel_n: "{n} gewählt",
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

// Measured layout from the Twinkly app (x -1..1, y 0..1, maybe z) or a spiral approximation.
export function buildLayout(info) {
  const lay = info.layout;
  const n = info.leds || (lay && lay.coordinates.length) || 0;
  if (lay && !lay.synthesized && lay.coordinates && lay.coordinates.length === n) {
    const c = lay.coordinates;
    const ys = c.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys);
    const zs = c.map(p => p.z || 0);
    const hasZ = Math.max(...zs) - Math.min(...zs) > 0.05;
    return { real: true, hasZ, pts: c.map(p => ({ x: p.x, y: hi > lo ? (p.y - lo) / (hi - lo) : 0.5, z: p.z || 0 })) };
  }
  return { real: false, hasZ: true, pts: spiralLayout(n, info.turns, info.bottom_first) };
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
    case "twinkle": { const s = Math.max(0, Math.sin(TAU * (ph + p))); return 0.18 + 0.82 * Math.pow(s, 8); }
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

// Color of one LED in frame k (0..N-1) -> [r,g,b] 0..255
export function ledRGB(look, pts, i, k, N = FRAMES) {
  const led = look.leds[i], f = ledFactor(i, led, k, N) * globalFactor(pts[i], look.global, k, N);
  return [led.c[0] * f, led.c[1] * f, led.c[2] * f];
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
