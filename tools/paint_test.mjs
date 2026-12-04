// Paint workflow: pick a color first, then paint; band tool; fill. Usage: node tools/paint_test.mjs <harness url>
import { spawn, execSync } from "node:child_process";
import { tmpdir } from "node:os"; import { join } from "node:path";
const BROWSER = process.env.PINE_BROWSER || "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge";
try { execSync(`pkill -f "remote-debugging-port=9340"`); } catch {}
const edge = spawn(BROWSER, ["--headless=new", "--remote-debugging-port=9340", "--no-sandbox", "--disable-gpu", "--user-data-dir=" + join(tmpdir(), "pine-edge-paint"), "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let tabs;
for (let i = 0; i < 40; i++) { try { tabs = await (await fetch("http://127.0.0.1:9340/json")).json(); if (tabs.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { const r = (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result; return r?.exceptionDetails ? "JS error " + r.exceptionDetails.exception?.description : r?.result?.value; };
await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, screenWidth: 390, screenHeight: 844, deviceScaleFactor: 2, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await send("Page.navigate", { url: process.argv[2] }); await sleep(2500);
let ok = 0, bad = 0; const check = (n, c, x = "") => { c ? ok++ : bad++; console.log(c ? "  ok  " : "  FAIL", n, c ? "" : x); };
const q = s => `card.shadowRoot.querySelector('${s}')`;
const touch = (type, pts) => send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
const r = JSON.parse(await ev(`(()=>{const b=${q("#cv")}.getBoundingClientRect();return JSON.stringify({l:b.left,t:b.top,w:b.width,h:b.height})})()`));
const at = (fx, fy) => [r.l + r.w * fx, r.t + r.h * fy];
const red = `card.look.leds.filter(l=>l.c[0]===255&&l.c[1]===59&&l.c[2]===48).length`;
check("default tool is Paint", await ev(`card.s.tool`) === "paint");
// 1) choose a color, then paint a stroke
await ev(`${q('[data-hex="#ff3b30"]')}.click(); 1`);
check("choosing a color alone changes no LED", await ev(red) === 0, await ev(red));
await touch("touchStart", [at(0.35, 0.6)]); for (let i = 1; i <= 8; i++) { await touch("touchMove", [at(0.35 + i * 0.04, 0.6)]); await sleep(16); } await touch("touchEnd", []); await sleep(200);
const painted = await ev(red); check(`painting a stroke colors LEDs (${painted})`, painted > 3 && painted < 120, painted);
// 2) band tool: tap the bottom segment
await ev(`${q('[data-tool="band"]')}.click(); 1`);
check("segment bar is shown for Band", await ev(`${q("#segf")}.style.display`) === "");
await ev(`${q('[data-seg="4"]')}.click(); ${q('[data-hex="#32ade6"]')}.click(); 1`);
await touch("touchStart", [at(0.5, 0.9)]); await touch("touchEnd", []); await sleep(200);
const band = JSON.parse(await ev(`JSON.stringify((()=>{const p=card.layout.pts;let inB=0,outB=0,tot=0;card.look.leds.forEach((l,i)=>{const blue=l.c[0]===50&&l.c[1]===173&&l.c[2]===230;const lo=Math.min(3,Math.floor(p[i].y*4))===0;if(lo){tot++;if(blue)inB++;}else if(blue)outB++;});return {inB,outB,tot}})())`));
check(`tap fills the whole bottom quarter (${band.inB}/${band.tot})`, band.inB === band.tot && band.tot > 50, JSON.stringify(band));
check("nothing outside that band changed", band.outB === 0, band.outB);
// 3) other color in the top band -> "bottom one color, top another"
await ev(`${q('[data-hex="#ffcc00"]')}.click(); 1`);
await touch("touchStart", [at(0.5, 0.15)]); await touch("touchEnd", []); await sleep(200);
const top = await ev(`card.look.leds.filter((l,i)=>Math.min(3,Math.floor(card.layout.pts[i].y*4))===3&&l.c[0]===255&&l.c[1]===204).length`);
check(`top band in a second color (${top} LEDs)`, top > 50, top);
// 4) fill everything + undo
await ev(`${q('[data-hex="#34c759"]')}.click(); ${q("#fill")}.click(); 1`);
check("fill colors every LED", await ev(`card.look.leds.every(l=>l.c[0]===52&&l.c[1]===199)`) === true);
await ev(`${q("#undo")}.click(); 1`);
check("undo brings the picture back", await ev(`card.look.leds.some(l=>l.c[0]===255&&l.c[1]===204)`) === true);
// 5) memory: shows usage and blocks an animated look that does not fit
await ev(`card.entry.storage={used:18,max:55,free_frames:50,capacity:3382,movies:[{id:15,name:"Warm glow",frames:1440,pine:false},{id:20,name:"Pine X",frames:96,pine:true}]}; card._mk=null; card._ui(); 1`);
check("memory line shows frames and slots", /3[.,\u202f]?382/.test(await ev(`${q("#memline")}.textContent`)) && /18/.test(await ev(`${q("#memline")}.textContent`)), await ev(`${q("#memline")}.textContent`));
check("only Pine movies get a delete button", await ev(`card.shadowRoot.querySelectorAll('#memlist [data-del]').length`) === 1);
await ev(`card.look.leds.forEach(l=>l.fx="twinkle"); card._ui(); 1`);
check("need shows 96 frames for an animated look", /96/.test(await ev(`${q("#memlook")}.textContent`)));
check("need bar turns red when it does not fit", await ev(`${q("#memneed")}.classList.contains("over")`) === true);
const before = await ev(`window.__calls.filter(c=>c.type==="pine_card/apply").length`);
await ev(`card.s.lookName="Big"; ${q("#apply")}.click(); 1`); await sleep(400);
check("upload is blocked with a clear message", await ev(`window.__calls.filter(c=>c.type==="pine_card/apply").length`) === before && /memory|Speicher/.test(await ev(`${q(".status")}.textContent`)), await ev(`${q(".status")}.textContent`));
await ev(`card.look.leds.forEach(l=>l.fx="none"); card._ui(); 1`);
check("a calm look (2 frames) still fits", /\b2\b/.test(await ev(`${q("#memlook")}.textContent`)) && await ev(`${q("#memneed")}.classList.contains("over")`) === false);
console.log(`\n${ok} ok, ${bad} failed`); ws.close(); edge.kill(); process.exit(bad ? 1 : 0);
