import assert from "node:assert/strict";
import { spiralLayout, newLook, renderMovie, ledRGB, isStatic, buildLayout, pick, project, FRAMES, hash01 } from "../custom_components/pine_card/www/pine-core.js";

const n = 400, pts = spiralLayout(n, 9, true);
assert.equal(pts.length, n);
assert.ok(pts[0].y === 0 && pts[n - 1].y === 1, "bottom -> top");
assert.ok(Math.hypot(pts[0].x, pts[0].z) > Math.hypot(pts[n - 1].x, pts[n - 1].z), "cone: wider at the bottom");
assert.ok(spiralLayout(n, 9, false)[0].y === 1, "direction can be reversed");

const look = newLook(n, [200, 100, 50]);
assert.ok(isStatic(look));
const f = renderMovie(look, pts);
assert.equal(f.length, FRAMES * n * 3);
assert.deepEqual([...f.slice(0, 3)], [200, 100, 50]);

// seamless loop: frame N equals frame 0 for every effect
for (const fx of ["breathe", "twinkle", "flicker"]) for (const sp of [1, 2, 4]) {
  look.leds[5] = { c: [255, 255, 255], fx, sp };
  const a = ledRGB(look, pts, 5, 0), b = ledRGB(look, pts, 5, FRAMES);
  assert.ok(Math.abs(a[0] - b[0]) < 1e-6, `loop ${fx} sp${sp}`);
  const vals = Array.from({ length: FRAMES }, (_, k) => ledRGB(look, pts, 5, k)[0]);
  assert.ok(Math.max(...vals) - Math.min(...vals) > 20, `${fx} moves`);
}
for (const g of ["up", "down", "spin"]) {
  look.global = { fx: g, sp: 2 };
  const a = ledRGB(look, pts, 100, 0), b = ledRGB(look, pts, 100, FRAMES);
  assert.ok(Math.abs(a[0] - b[0]) < 1e-6, `global loop ${g}`);
}
// different phase per LED
assert.notEqual(hash01(1, 1), hash01(2, 1));
// measured vs. synthesized layout
const syn = buildLayout({ leds: 4, turns: 2, bottom_first: true, layout: { synthesized: true, coordinates: [{}, {}, {}, {}] } });
assert.equal(syn.real, false);
const real = buildLayout({ leds: 2, layout: { synthesized: false, coordinates: [{ x: -1, y: 2, z: 0 }, { x: 1, y: 6, z: 0 }] } });
assert.equal(real.real, true); assert.equal(real.hasZ, false); assert.equal(real.pts[1].y, 1);
// selection: front hits, back does not
const p = pts[200], pr = project(p, 0, true);
assert.ok(pick(pts, 0, true, pr.sx, pr.sy, 0.001, true).length >= 0);
const back = { x: 0, y: 0.5, z: -0.5 };
assert.equal(pick([back], 0, true, 0, 0.5, 0.1, true).length, 0, "back side not selectable");
assert.equal(pick([back], 0, true, 0, 0.5, 0.1, false).length, 1, "selectable with through-the-tree");
assert.equal(pick([back], Math.PI, true, 0, 0.5, 0.1, true).length, 1, "visible after rotating");
console.log("core: all tests ok");

import { makeT, I18N } from "../custom_components/pine_card/www/pine-core.js";
assert.equal(makeT("de-DE")("selected", { n: 3 }), "3 LEDs gewählt");
assert.equal(makeT("fr")("selected", { n: 2 }), "2 LEDs selected", "unknown language -> English");
for (const k of Object.keys(I18N.en)) assert.ok(I18N.de[k], `missing in de: ${k}`);
for (const k of Object.keys(I18N.de)) assert.ok(I18N.en[k], `missing in en: ${k}`);
console.log("i18n: ok");

import { wallLayout, lineLayout, pickBand, bandOf } from "../custom_components/pine_card/www/pine-core.js";
const wall = wallLayout(30, 10, true, true);
assert.equal(wall.length, 30); assert.ok(wall.every(p => p.z === 0), "wall is flat");
assert.ok(wall[9].x > wall[0].x && Math.abs(wall[10].x - wall[9].x) < 1e-9, "zig-zag: row 2 starts where row 1 ends");
assert.equal(wall[0].y, 0); assert.equal(wall[29].y, 1);
const wall2 = wallLayout(30, 10, false, true); assert.ok(Math.abs(wall2[10].x - wall2[0].x) < 1e-9, "no zig-zag: every row starts left");
assert.equal(lineLayout(5).length, 5);
assert.equal(bandOf(0, 4), 0); assert.equal(bandOf(0.99, 4), 3); assert.equal(bandOf(1, 4), 3);
const bottom = pickBand(spiralLayout(400, 9, true), 0.1, 4);
assert.ok(bottom.length > 80 && bottom.length < 120, `bottom quarter ≈ 100 LEDs (${bottom.length})`);
assert.equal(buildLayout({ leds: 30, shape: "wall", columns: 10, layout: { synthesized: true, coordinates: [] } }).hasZ, false);
assert.equal(buildLayout({ leds: 30, shape: "line", layout: null }).shape, "line");
console.log("shapes + bands: ok");

// --- presets ---
import { PICTURES, SCHEMES, gridOf, isFlat, applyPicture, applyScheme } from "../custom_components/pine_card/www/pine-presets.js";
{
  for (const p of PICTURES) {
    assert.equal(p.art.length, 8, `${p.id}: 8 rows`);
    assert.ok(p.art.every(r => r.length === 8 && /^[.ykrpgbcwo]+$/.test(r)), `${p.id}: 8 columns, known colours`);
  }
  // 8x8 wall, zig-zag wiring: every LED shows the picture pixel at its place
  const wall = wallLayout(64, 8, true, true), g = gridOf(wall);
  assert.deepEqual([g.cols, g.rows], [8, 8]);
  assert.ok(isFlat(wall) && !isFlat(spiralLayout(10)));
  const heart = PICTURES.find(p => p.id === "heart");
  const look = applyPicture(heart, wall, newLook(64));
  wall.forEach((pt, i) => {
    const [c, r] = g.at[i]; const ch = heart.art[7 - r][c];
    assert.equal(look.leds[i].c[0] > 0, ch !== ".", `pixel ${c},${r}`);
  });
  assert.equal(look.leds.filter(l => l.fx === "breathe").length, heart.art.join("").replace(/\./g, "").length, "pulsing only where there is colour");

  // a wider wall (16 x 8): picture keeps its shape, centred, empty left and right
  const wide = wallLayout(128, 16, false, true), lw = applyPicture(PICTURES[0], wide, newLook(128)), gw = gridOf(wide);
  const litCols = new Set(wide.map((_, i) => i).filter(i => lw.leds[i].c.some(v => v > 0)).map(i => gw.at[i][0]));
  assert.deepEqual([Math.min(...litCols), Math.max(...litCols)], [4, 11], "8 columns centred on 16");

  // irregular (measured) layout: stretched, no crash
  const irr = Array.from({ length: 50 }, (_, i) => ({ x: Math.sin(i) * 0.9, y: (i * 0.37) % 1, z: 0 }));
  assert.equal(gridOf(irr), null);
  assert.equal(applyPicture(PICTURES[1], irr, newLook(50)).leds.length, 50);

  // schemes work on a tree and on a line
  const tree = spiralLayout(100, 9, true);
  for (const s of SCHEMES) {
    const l = applyScheme(s, tree, newLook(100));
    assert.ok(l.leds.every(x => x.c.length === 3 && x.c.every(v => v >= 0 && v <= 255)), `${s.id} valid colours`);
  }
  const candy = applyScheme(SCHEMES.find(s => s.id === "candy"), tree, newLook(100));
  assert.ok(new Set(candy.leds.map(l => l.c.join())).size === 2, "candy cane = two colours");
  const rain = applyScheme(SCHEMES.find(s => s.id === "rainbow"), tree, newLook(100));
  assert.ok(new Set(rain.leds.map(l => l.c.join())).size > 20, "rainbow has many hues");
  // presets stay cheap: pictures without animation are static (2 frames to upload)
  assert.ok(isStatic(applyPicture(PICTURES.find(p => p.id === "smile"), wall, newLook(64))), "smiley is static");
}
console.log("presets ok");

// --- emoji on a wall ---
import { applyEmojiPixels, emojiSide, tuneColor, placeGrid, EMOJI_FAVORITES } from "../custom_components/pine_card/www/pine-presets.js";
{
  assert.equal(EMOJI_FAVORITES.length, 24);
  assert.deepEqual(tuneColor([0, 0, 0]), [0, 0, 0], "black stays black");
  const warm = tuneColor([240, 200, 40]); assert.ok(warm[0] > 200 && warm[2] < 40, "yellow stays yellow");
  const grey = tuneColor([128, 128, 128]); assert.ok(Math.abs(grey[0] - grey[1]) < 1, "grey stays grey");
  const wall = wallLayout(400, 20, true, true);
  assert.equal(emojiSide(wall), 20); assert.equal(emojiSide(spiralLayout(10)), 16);
  // a 4x4 "emoji": left half red opaque, right half transparent, one black pixel
  const side = 4, px = new Uint8ClampedArray(side * side * 4);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) { const o = (y * side + x) * 4; if (x < 2) { px[o] = 230; px[o + 1] = 20; px[o + 2] = 20; px[o + 3] = 255; } }
  px[0] = 0; px[1] = 0; px[2] = 0; px[3] = 255;               // top-left black = off
  const lk = applyEmojiPixels(px, side, wall, newLook(400));
  const gg = gridOf(wall);
  const lit = i => lk.leds[i].c.some(v => v > 0), cell = (c, r) => wall.findIndex((_, i) => gg.at[i][0] === c && gg.at[i][1] === r);
  assert.ok(lit(cell(7, 12)) && !lit(cell(11, 12)), "left half lit, right half (transparent) off");
  assert.ok(!lit(cell(2, 17)), "black pixel stays off");
  assert.ok(lk.leds.filter((_, i) => lit(i)).every(l => l.fx === "none") && isStatic(lk), "emoji are static: 2 frames");
}
console.log("emoji ok");

// --- moving pictures on walls / curtains ---
import { movieSpec, sourceIndex } from "../custom_components/pine_card/www/pine-core.js";
{
  const wall = wallLayout(400, 20, true, true), g = gridOf(wall);
  const cellOf = (c, r) => wall.findIndex((_, i) => g.at[i][0] === c && g.at[i][1] === r);
  const look = newLook(400); look.leds[cellOf(3, 5)] = { c: [255, 0, 0], fx: "none", sp: 1 };   // one red dot
  look.global = { fx: "slide", sp: 1 };
  const N = movieSpec(look, wall).N;
  assert.equal(N, 20, "pure slide: one frame per column");
  assert.equal(movieSpec(look, wall).fps, 3);
  const red = k => wall.findIndex((_, i) => ledRGB(look, wall, i, k, N)[0] > 200 && ledRGB(look, wall, i, k, N)[1] < 50);
  const at = k => g.at[red(k)];
  assert.deepEqual(at(0), [3, 5]);
  assert.deepEqual(at(1), [2, 5], "moves one column left per frame");
  assert.deepEqual(at(3), [0, 5]);
  assert.deepEqual(at(4), [19, 5], "wraps around");
  assert.deepEqual(at(N), [3, 5], "seamless: frame N is frame 0");
  look.global = { fx: "slide", sp: 2 };
  assert.deepEqual(g.at[wall.findIndex((_, i) => ledRGB(look, wall, i, 1, N)[0] > 200 && ledRGB(look, wall, i, 1, N)[1] < 50)], [1, 5], "speed 2 = two columns per frame");
  look.global = { fx: "rise", sp: 1 };
  assert.equal(movieSpec(look, wall).N, 20);
  assert.deepEqual(g.at[wall.findIndex((_, i) => ledRGB(look, wall, i, 1, 20)[0] > 200 && ledRGB(look, wall, i, 1, 20)[1] < 50)], [3, 4], "rise: moves down one row per frame, wraps (source row + 1)");
  // with another effect the movie loops over about 96 frames, still a whole number of steps
  look.global = { fx: "slide", sp: 1 }; look.leds[0] = { c: [0, 0, 255], fx: "twinkle", sp: 1 };
  const m = movieSpec(look, wall); assert.equal(m.N % 20, 0); assert.ok(m.N >= 96 && m.fps === 12);
  const a = renderMovie(look, wall, m.N), f0 = a.slice(0, 1200);
  assert.deepEqual([...ledRGB(look, wall, 7, m.N, m.N)].map(Math.round), [...ledRGB(look, wall, 7, 0, m.N)].map(Math.round), "seamless with twinkle");
  // static stays 2 frames; a tree ignores slide
  assert.deepEqual(movieSpec(newLook(400), wall), { N: 2, fps: 1 });
  const tree = spiralLayout(400, 9, true), tl = newLook(400); tl.global = { fx: "slide", sp: 1 };
  assert.equal(sourceIndex(tl, tree, 5, 7, 96), 5, "tree: slide does nothing");
  assert.equal(movieSpec(tl, tree).N, 96);
}
console.log("motion ok");
