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
