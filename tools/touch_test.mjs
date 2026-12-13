// Touch test "like a trackpad". Usage: python3 -m http.server 8765, then node tools/touch_test.mjs http://127.0.0.1:8765/tools/harness.html
import { spawn, execSync } from "node:child_process";
import { tmpdir } from "node:os"; import { join } from "node:path";
// Browser: set PINE_BROWSER to a Chrome/Chromium/Edge binary (default: Microsoft Edge on macOS).
const BROWSER = process.env.PINE_BROWSER || "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge";

try { execSync(`pkill -f "remote-debugging-port=9337"`); } catch {}
const url = process.argv[2];
const edge = spawn(BROWSER, ["--headless=new", "--remote-debugging-port=9337", "--no-sandbox", "--disable-gpu", "--user-data-dir=" + join(tmpdir(), "pine-edge-touch"), "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch("http://127.0.0.1:9337/json")).json(); if (tabs.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { const r = (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result; return r?.exceptionDetails ? "JS-Fehler " + r.exceptionDetails.exception?.description : r?.result?.value; };
const metrics = (h) => send("Emulation.setDeviceMetricsOverride", { width: 390, height: h, screenWidth: 390, screenHeight: 844, deviceScaleFactor: 2, mobile: true });
await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await metrics(600); await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await send("Page.navigate", { url }); await sleep(2500);
let ok = 0, bad = 0; const check = (n, c, x = "") => { c ? ok++ : bad++; console.log(c ? "  ok  " : "  FAIL", n, c ? "" : x); };
const R = async () => JSON.parse(await ev(`(()=>{const r=card.shadowRoot.querySelector('#cv').getBoundingClientRect();return JSON.stringify({l:r.left,t:r.top,w:r.width,h:r.height})})()`));
const touch = (type, pts) => send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
const stroke = async (pts) => { await touch("touchStart", [pts[0]]); for (const p of pts.slice(1)) { await touch("touchMove", [p]); await sleep(16); } await touch("touchEnd", []); await sleep(200); };
const scroll = async () => JSON.parse(await ev(`JSON.stringify([window.scrollX, window.scrollY])`));
await ev(`card.s.tool='paint'; card.s.color=[1,2,3]; card.look.leds.forEach(l=>{l.c=[200,0,0]}); card._ui();`);
await ev(`window.__rl=0; const o=card._renderLooks.bind(card); card._renderLooks=()=>{window.__rl++; o();}; 1`);
let r = await R(); const cx = r.l + r.w / 2, cy = r.t + r.h / 2;
// 1) swipe up/down on the tree
await stroke(Array.from({ length: 12 }, (_, i) => [cx, cy + 120 - i * 20]));
let sc = await scroll(); check(`swipe up: page stays put (scroll ${sc})`, sc[0] === 0 && sc[1] === 0, sc);
check("swipe up: paints", await ev(`card.look.leds.filter(l=>l.c[0]===1&&l.c[1]===2).length`) > 0);
await stroke(Array.from({ length: 12 }, (_, i) => [cx, cy - 120 + i * 20]));
sc = await scroll(); check(`swipe down: page stays put (scroll ${sc})`, sc[1] === 0, sc);
// 2) sideways
await stroke(Array.from({ length: 12 }, (_, i) => [cx - 140 + i * 25, cy]));
sc = await scroll(); check(`swipe sideways: nothing shifts (scroll ${sc})`, sc[0] === 0 && sc[1] === 0, sc);
check("look list not re-rendered while drawing", await ev(`window.__rl`) === 0, await ev(`window.__rl`));
// 3) two fingers rotate
const selBefore = await ev(`card.look.leds.filter(l=>l.c[0]===1&&l.c[1]===2).length`); const rot0 = await ev(`card.s.rot`);
await touch("touchStart", [[cx - 60, cy], [cx + 60, cy]]);
for (let i = 1; i <= 10; i++) { await touch("touchMove", [[cx - 60 + i * 12, cy], [cx + 60 + i * 12, cy]]); await sleep(16); }
await touch("touchEnd", []); await sleep(200);
const rot1 = await ev(`card.s.rot`);
check(`two fingers rotate the tree (${rot0.toFixed(2)} → ${rot1.toFixed(2)})`, Math.abs(rot1 - rot0) > 0.3);
check("two fingers do not paint", await ev(`card.look.leds.filter(l=>l.c[0]===1&&l.c[1]===2).length`) === selBefore, `${selBefore} → ${await ev(`card.look.leds.filter(l=>l.c[0]===1&&l.c[1]===2).length`)}`);
check("rotate slider follows", Math.abs(await ev(`+card.shadowRoot.querySelector('#rot').value`) - Math.round(rot1 * 180 / Math.PI)) <= 1);
// 3b) two fingers up/down scroll the page, do not rotate or paint
{ const rotA = await ev(`card.s.rot`), selA = await ev(`card.look.leds.filter(l=>l.c[0]===1&&l.c[1]===2).length`); r = await R(); const y0 = r.t + r.h * 0.7;
  await touch("touchStart", [[cx - 50, y0], [cx + 50, y0]]);
  for (let i = 1; i <= 10; i++) { await touch("touchMove", [[cx - 50, y0 - i * 15], [cx + 50, y0 - i * 15]]); await sleep(16); }
  await touch("touchEnd", []); await sleep(200);
  const sy = (await scroll())[1];
  check(`two fingers up scroll the page (scrollY=${sy})`, sy > 60, sy);
  check("two fingers up do not rotate", Math.abs(await ev(`card.s.rot`) - rotA) < 0.01);
  { const sb = await ev(`card.look.leds.filter(l=>l.c[0]===1&&l.c[1]===2).length`); check("two fingers up do not paint", sb === selA, `${selA} → ${sb}`); }
  await ev(`window.scrollTo(0,0); 1`); await sleep(200); }
// 4) long press selects no text
await touch("touchStart", [[cx, cy]]); await sleep(900); await touch("touchEnd", []); await sleep(200);
check("long press selects no text", (await ev(`String(window.getSelection())`)) === "");
// 5) height stays when the address bar shows/hides (window height changes, screen does not)
const h0 = (await R()).h; await metrics(520); await sleep(500); const h1 = (await R()).h; await metrics(680); await sleep(500); const h2 = (await R()).h;
check(`tree height stays fixed (${h0} / ${h1} / ${h2} px)`, h0 === h1 && h1 === h2);
// 6) swiping next to the tree still scrolls the page
await metrics(520); await sleep(300);
const hdr = JSON.parse(await ev(`(()=>{const r=card.shadowRoot.querySelector('.top').getBoundingClientRect();return JSON.stringify([r.left+60,r.top+r.height/2])})()`));
await send("Input.synthesizeScrollGesture", { x: hdr[0], y: hdr[1], yDistance: -250, xDistance: 0, gestureSourceType: "touch", speed: 800 }); await sleep(700);
check(`swiping on the header scrolls the page (scrollY=${(await scroll())[1]})`, (await scroll())[1] > 60);
// 7) swiping up/down on the rotate slider scrolls the page too
await ev(`window.scrollTo(0,0); 1`); await sleep(300);
const rs = JSON.parse(await ev(`(()=>{const r=card.shadowRoot.querySelector('#rotf').getBoundingClientRect();return JSON.stringify([r.left+r.width/2,r.top+r.height/2])})()`));
await send("Input.synthesizeScrollGesture", { x: rs[0], y: rs[1], yDistance: -200, xDistance: 0, gestureSourceType: "touch", speed: 800 }); await sleep(700);
check(`swiping on the rotate slider scrolls the page (scrollY=${(await scroll())[1]})`, (await scroll())[1] > 60);
console.log(`\n${ok} ok, ${bad} failed`);
ws.close(); edge.kill(); process.exit(bad ? 1 : 0);
