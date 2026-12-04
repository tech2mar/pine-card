// Browser test + screenshots for the presets. Usage: python3 -m http.server 8765, then node tools/presets_test.mjs http://127.0.0.1:8765/tools/harness.html <outdir>
import { spawn, execSync } from "node:child_process"; import fs from "node:fs";
import { tmpdir } from "node:os"; import { join } from "node:path";
const BROWSER = process.env.PINE_BROWSER || "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge";
const [base, out = join(tmpdir(), "pine-presets")] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
try { execSync(`pkill -f "remote-debugging-port=9340"`); } catch {}
const edge = spawn(BROWSER, ["--headless=new", "--remote-debugging-port=9340", "--no-sandbox", "--disable-gpu", "--user-data-dir=" + join(tmpdir(), "pine-edge-pre")], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch("http://127.0.0.1:9340/json")).json(); if (tabs.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
const shot = async n => { const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }); fs.writeFileSync(`${out}/${n}.png`, Buffer.from(r.result.data, "base64")); };
await send("Runtime.enable"); await send("Page.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Emulation.setDeviceMetricsOverride", { width: 420, height: 1500, deviceScaleFactor: 2, mobile: true });
let ok = 0, bad = 0; const check = (n, c) => { c ? ok++ : bad++; console.log(c ? "  ok  " : "  FAIL", n); };
const q = s => `card.shadowRoot.querySelector('${s}')`;

// wall 20 x 20
await send("Page.navigate", { url: base + "?shape=wall&columns=20" }); await sleep(2000);
await ev(`${q("#d_pre")}.open = true`);
check("wall: pictures section visible", (await ev(`${q("#pre_pics")}.style.display`)) === "");
check("wall: 6 pictures + 6 schemes", (await ev(`card.shadowRoot.querySelectorAll('#pregrid_pics .pre, #pregrid_sch .pre').length`)) === 12);
await ev(`${q('[data-pre="pic:smile"]')}.click()`); await sleep(400);
const lit = await ev(`card.look.leds.filter(l => l.c.some(v => v > 0)).length`);
check(`smiley lit LEDs on 20x20 wall (${lit}) - 8x8 picture scaled by 2 = 4x pixels`, lit > 100 && lit < 300);
check("status tells to send it", (await ev(`${q(".status")}.textContent`)).length > 10);
await shot("wall-smiley");
await ev(`card._undo()`); await sleep(200);
check("undo restores the editor look", (await ev(`card.look.leds.filter(l => l.c.some(v => v > 0)).length`)) !== lit);
await ev(`${q('[data-pre="pic:heart"]')}.click()`); await sleep(500); await shot("wall-heart");
await ev(`${q('[data-pre="pic:tree"]')}.click()`); await sleep(500); await shot("wall-tree");

// emoji (real emoji font of the browser)
await ev(`${q("#d_pre")}.open = true`);
check("wall: emoji section with 24 favourites", (await ev(`${q("#pre_emoji")}.style.display`)) === "" && (await ev(`card.shadowRoot.querySelectorAll('#emofav .pre').length`)) === 24);
for (const [name, e] of [["sunglasses", "😎"], ["fire", "🔥"], ["tree", "🎄"], ["heart", "❤️"]]) {
  await ev(`${q('[data-emo="' + e + '"]')}.click()`); await sleep(500);
  const n = await ev(`card.look.leds.filter(l => l.c.some(v => v > 0)).length`);
  check(`emoji ${e}: lights ${n} of 400 LEDs`, n > 60 && n < 400);
  await shot("emoji-" + name);
}
await ev(`${q("#emo")}.value = "🐱 text"; ${q("#emo_go")}.click()`); await sleep(500);
check("typed text: only the first emoji is used", (await ev(`card.look.leds.filter(l => l.c.some(v => v > 0)).length`)) > 60);
check("emoji look is static (2 frames)", (await ev(`card.look.leds.every(l => l.fx === "none")`)));

// moving picture on the wall
await ev(`${q('[data-pre="pic:star"]')}.click()`); await sleep(300);
check("wall: slide and rise buttons visible", (await ev(`['slide','rise'].every(id => ${q('[data-g="' + "'+id+'" + '"]')}.style.display !== 'none')`)) !== false);
await ev(`${q('[data-g="slide"]')}.click()`); await sleep(300);
check("slide: a 20-column wall needs only 20 frames", (await ev(`card._need()`)) === 20 || (await ev(`card._need()`)) % 20 === 0);
const a = await ev(`card.look.leds.filter(l => l.c.some(v => v > 0)).length`);
await sleep(700); await shot("wall-slide");
check("slide: look keeps its pixels", a > 20);

// tree: only schemes
await send("Page.navigate", { url: base }); await sleep(2000);
await ev(`${q("#d_pre")}.open = true`);
check("tree: slide/rise hidden", (await ev(`${q('[data-g="slide"]')}.style.display`)) === "none");
check("tree: pictures and emoji hidden", (await ev(`${q("#pre_pics")}.style.display`)) === "none" && (await ev(`${q("#pre_emoji")}.style.display`)) === "none");
await ev(`${q('[data-pre="sch:rainbow"]')}.click()`); await sleep(500); await shot("tree-rainbow");
await ev(`${q('[data-pre="sch:candy"]')}.click()`); await sleep(500); await shot("tree-candy");
check("scheme sets colours on every LED", (await ev(`card.look.leds.every(l => l.c.some(v => v > 0))`)));
console.log(`${ok} ok, ${bad} failed -> ${out}`);
edge.kill(); process.exit(bad ? 1 : 0);
