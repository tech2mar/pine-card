// Checks: painting at the bottom of the tree hits LEDs and does NOT move the rotate slider. Usage: node tools/bottom_test.mjs <harness url>
import { spawn, execSync } from "node:child_process";
import { tmpdir } from "node:os"; import { join } from "node:path";
// Browser: set PINE_BROWSER to a Chrome/Chromium/Edge binary (default: Microsoft Edge on macOS).
const BROWSER = process.env.PINE_BROWSER || "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge";

try { execSync(`pkill -f "remote-debugging-port=9339"`); } catch {}
const edge = spawn(BROWSER, ["--headless=new", "--remote-debugging-port=9339", "--no-sandbox", "--disable-gpu", "--user-data-dir=" + join(tmpdir(), "pine-edge-bot"), "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms)); let tabs;
for (let i = 0; i < 40; i++) { try { tabs = await (await fetch("http://127.0.0.1:9339/json")).json(); if (tabs.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { const r = (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result; return r?.exceptionDetails ? "JS-Fehler " + r.exceptionDetails.exception?.description : r?.result?.value; };
await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 780, deviceScaleFactor: 2, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await send("Page.navigate", { url: process.argv[2] }); await sleep(2500);
let ok = 0, bad = 0; const check = (n, c, x = "") => { c ? ok++ : bad++; console.log(c ? "  ok  " : "  FAIL", n, c ? "" : x); };

const g = JSON.parse(await ev(`(()=>{const cv=card.shadowRoot.querySelector('#cv'),r=cv.getBoundingClientRect();const rot=card.shadowRoot.querySelector('#rot').getBoundingClientRect();return JSON.stringify({l:r.left,t:r.top,w:r.width,h:r.height,rotTop:rot.top,rotBottom:rot.bottom,canvasBottom:r.bottom})})()`));
console.log("canvas bottom:", Math.round(g.canvasBottom), "| slider:", Math.round(g.rotTop), "–", Math.round(g.rotBottom));
const overlap = g.rotTop < g.canvasBottom - 1;
check("rotate slider does NOT cover the drawing area", !overlap, `overlap: slider from ${Math.round(g.rotTop)}, canvas to ${Math.round(g.canvasBottom)}`);
// swipe along the bottom edge (y = 94 %) -> must select LEDs and not rotate
const y = g.t + g.h * 0.94, x0 = g.l + g.w * 0.25, x1 = g.l + g.w * 0.75;
await ev(`card.s.tool='paint'; card.s.color=[1,2,3]; card.look.leds.forEach(l=>{l.c=[200,0,0]}); card._ui(); card.s.brush=0.12; card.s.rot=0; card.shadowRoot.querySelector('#rot').value=0`);
await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y }] });
for (let i = 1; i <= 8; i++) { await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + (x1 - x0) * i / 8, y }] }); await sleep(30); }
await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await sleep(300);
check("swiping at the bottom edge paints LEDs", await ev(`card.look.leds.filter(l=>l.c[0]===1&&l.c[1]===2).length`) > 0, await ev(`card.look.leds.filter(l=>l.c[0]===1&&l.c[1]===2).length`));
check("tree was not rotated", Math.abs(await ev(`card.s.rot`)) < 0.001, await ev(`card.s.rot`));
console.log(`\n${ok} ok, ${bad} failed`); ws.close(); edge.kill(); process.exit(bad ? 1 : 0);
