// Pine Card – ready-made looks. Pictures (pixel art) for flat layouts (walls, curtains), colour schemes for every shape.
// Pure functions, no UI (runs in the browser and in Node, unit-tested).

const PAL = {
  ".": [0, 0, 0], y: [255, 205, 40], k: [0, 0, 0], r: [235, 30, 40], p: [255, 120, 160], g: [25, 170, 65],
  b: [140, 80, 30], c: [150, 210, 255], w: [255, 255, 255], o: [255, 130, 20],
};

// 8 x 8 pictures. "." = off. Each preset may animate colours (fx) per palette letter.
export const PICTURES = [
  { id: "smile", glyph: "😊", name: { en: "Smiley", de: "Smiley" }, fxOf: {}, art: [
    "..yyyy..", ".yyyyyy.", "yy.yy.yy", "yyyyyyyy", "y.yyyy.y", "yy....yy", ".yyyyyy.", "..yyyy.." ] },
  { id: "heart", glyph: "❤️", name: { en: "Heart (pulsing)", de: "Herz (pulsierend)" }, fxOf: { r: "breathe", p: "breathe" }, art: [
    ".rr..rr.", "rprrrrrr", "rrrrrrrr", "rrrrrrrr", ".rrrrrr.", "..rrrr..", "...rr...", "........" ] },
  { id: "star", glyph: "⭐", name: { en: "Star (twinkling)", de: "Stern (funkelnd)" }, fxOf: { y: "twinkle" }, art: [
    "...yy...", "...yy...", "yyyyyyyy", ".yyyyyy.", "..yyyy..", ".yyyyyy.", ".yy..yy.", "yy....yy" ] },
  { id: "tree", glyph: "🎄", name: { en: "Christmas tree", de: "Weihnachtsbaum" }, fxOf: { y: "twinkle" }, art: [
    "...yy...", "...gg...", "..gggg..", ".gggggg.", "..gggg..", ".gggggg.", "gggggggg", "...bb..." ] },
  { id: "flake", glyph: "❄️", name: { en: "Snowflake", de: "Schneeflocke" }, fxOf: { c: "twinkle" }, art: [
    "c..cc..c", ".c.cc.c.", "..cccc..", "cccccccc", "cccccccc", "..cccc..", ".c.cc.c.", "c..cc..c" ] },
  { id: "gift", glyph: "🎁", name: { en: "Gift", de: "Geschenk" }, fxOf: {}, art: [
    ".yy..yy.", "..yyyy..", "rrryyrrr", "rrryyrrr", "rrryyrrr", "rrryyrrr", "rrryyrrr", "rrryyrrr" ] },
];

const hsv = (h, s, v) => { const f = n => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)].map(x => Math.round(x * 255)); };

// Colour schemes work on any shape: they only use the height (y) and the position in the string.
export const SCHEMES = [
  { id: "warm", glyph: "🕯️", name: { en: "Warm white", de: "Warmweiß" }, paint: () => ({ c: [255, 180, 90], fx: "none" }) },
  { id: "gold", glyph: "✨", name: { en: "Gold sparkle", de: "Goldfunkeln" }, paint: () => ({ c: [255, 190, 40], fx: "twinkle" }) },
  { id: "ice", glyph: "🧊", name: { en: "Icy", de: "Eisblau" }, paint: (_, i) => ({ c: i % 3 ? [140, 200, 255] : [255, 255, 255], fx: "twinkle" }) },
  { id: "candy", glyph: "🍬", name: { en: "Candy cane", de: "Zuckerstange" }, paint: pt => ({ c: Math.floor(pt.y * 10) % 2 ? [235, 30, 40] : [255, 255, 255], fx: "none" }) },
  { id: "rainbow", glyph: "🌈", name: { en: "Rainbow", de: "Regenbogen" }, paint: pt => ({ c: hsv(Math.min(0.99, pt.y) * 0.85, 1, 1), fx: "none" }) },
  { id: "redgreen", glyph: "🎅", name: { en: "Red & green", de: "Rot & Grün" }, paint: (_, i) => ({ c: i % 2 ? [235, 30, 40] : [25, 170, 65], fx: "breathe" }) },
];

// Regular grid (wall, curtain): distinct x and y values. Returns null for irregular (measured) layouts.
export function gridOf(pts) {
  const u = a => [...new Set(a.map(v => Math.round(v * 1000)))].sort((p, q) => p - q);
  const xs = u(pts.map(p => p.x)), ys = u(pts.map(p => p.y));
  if (xs.length < 2 || ys.length < 2 || xs.length > 80 || ys.length > 80 || xs.length * ys.length > pts.length * 1.3) return null;
  const xi = new Map(xs.map((v, i) => [v, i])), yi = new Map(ys.map((v, i) => [v, i]));
  return { cols: xs.length, rows: ys.length, at: pts.map(p => [xi.get(Math.round(p.x * 1000)), yi.get(Math.round(p.y * 1000))]) };
}

export const isFlat = pts => pts.length > 0 && pts.every(p => !p.z);

// Places a W x H picture on a flat layout: fitted keeping its proportions, centred, the rest stays off.
// sample(ax, ay) -> { c:[r,g,b], fx } or null (off); ay counts from the top.
export function placeGrid(W, H, sample, pts, look) {
  const g = gridOf(pts);
  const bbox = a => [Math.min(...a), Math.max(...a)];
  const [x0, x1] = bbox(pts.map(p => p.x)), [y0, y1] = bbox(pts.map(p => p.y));
  pts.forEach((p, i) => {
    let ax, ay;
    if (g) {
      const s = Math.min(g.cols / W, g.rows / H), ox = (g.cols - W * s) / 2, oy = (g.rows - H * s) / 2;
      const gx = g.at[i][0] + 0.5 - ox, gy = g.at[i][1] + 0.5 - oy;
      ax = gx < 0 ? -1 : Math.floor(gx / s); ay = gy < 0 ? -1 : H - 1 - Math.floor(gy / s);
    } else {  // irregular layout: stretch over the bounding box
      ax = Math.min(W - 1, Math.floor((x1 > x0 ? (p.x - x0) / (x1 - x0) : 0.5) * W));
      ay = H - 1 - Math.min(H - 1, Math.floor((y1 > y0 ? (p.y - y0) / (y1 - y0) : 0.5) * H));
    }
    const px = ax >= 0 && ax < W && ay >= 0 && ay < H ? sample(ax, ay) : null;
    look.leds[i] = px ? { c: px.c.slice(), fx: px.fx || "none", sp: 1 } : { c: [0, 0, 0], fx: "none", sp: 1 };
  });
  return look;
}

export function applyPicture(pic, pts, look) {
  const H = pic.art.length, W = pic.art[0].length;
  return placeGrid(W, H, (ax, ay) => { const ch = pic.art[ay][ax]; return ch === "." ? null : { c: PAL[ch] || PAL["."], fx: pic.fxOf[ch] || "none" }; }, pts, look);
}

// LEDs glow, they do not reflect: lift saturation a little and the mid tones, keep dark parts dark.
export function tuneColor([r, g, b]) {
  const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, d = mx - mn;
  const mid = (mx + mn) / 2, k = 1.35;
  const f = v => { const x = v / 255, o = mx > 0 ? mid + (x - mid) * k : 0; return Math.round(Math.max(0, Math.min(1, Math.pow(Math.max(0, o), 0.85))) * 255); };
  return d < 0.02 ? [r, g, b].map(v => Math.round(Math.pow(v / 255, 0.85) * 255)) : [f(r), f(g), f(b)];
}

// pixels: Uint8ClampedArray RGBA of a side x side image (not premultiplied). Mostly transparent / near-black = off.
export function applyEmojiPixels(pixels, side, pts, look) {
  return placeGrid(side, side, (ax, ay) => {
    const o = (ay * side + ax) * 4, a = pixels[o + 3] / 255;
    if (a < 0.4) return null;
    const c = tuneColor([pixels[o], pixels[o + 1], pixels[o + 2]]);
    return Math.max(...c) < 24 ? null : { c, fx: "none" };
  }, pts, look);
}

// Edge length (in LEDs) of the square the emoji is drawn into on this layout.
export function emojiSide(pts) { const g = gridOf(pts); return g ? Math.min(g.cols, g.rows) : 16; }

export const EMOJI_FAVORITES = ["😀", "😍", "😎", "🥳", "😂", "😢", "😡", "🤖", "👻", "🎃", "🎄", "🎅", "⛄", "❄️", "⭐", "🌟", "❤️", "💚", "💙", "💛", "🔥", "🌈", "🎁", "🔔"];

export function applyScheme(scheme, pts, look) {
  pts.forEach((p, i) => { const r = scheme.paint(p, i); look.leds[i] = { c: r.c.slice(), fx: r.fx, sp: 1 }; });
  return look;
}
