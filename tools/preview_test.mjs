// Preview test (default mode): the card is a small preview, one finger scrolls the PAGE, a tap opens the editor full screen.
// Usage: python3 -m http.server 8765, then node tools/preview_test.mjs "http://127.0.0.1:8765/tools/harness.html?prev=1"
import { spawn, execSync } from "node:child_process";
import { tmpdir } from "node:os"; import { join } from "node:path";
const BROWSER = process.env.PINE_BROWSER || "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge";
try { execSync(`pkill -f "remote-debugging-port=9338"`); } catch {}
const url = process.argv[2];
const edge = spawn(BROWSER, ["--headless=new", "--remote-debugging-port=9338", "--no-sandbox", "--disable-gpu", "--user-data-dir=" + join(tmpdir(), "pine-edge-prev"), "about:blank"], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch("http://127.0.0.1:9338/json")).json(); if (tabs.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => { const r = (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result; return r?.exceptionDetails ? "JS-Fehler " + r.exceptionDetails.exception?.description : r?.result?.value; };
await send("Runtime.enable"); await send("Page.enable"); await send("Network.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 700, screenWidth: 390, screenHeight: 844, deviceScaleFactor: 2, mobile: true });
await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
await send("Page.navigate", { url }); await sleep(2500);
let ok = 0, bad = 0; const check = (n, c, x = "") => { c = c === true || (typeof c === "number" && c) || false; c ? ok++ : bad++; console.log(c ? "  ok  " : "  FAIL", n, c ? "" : x); };
const R = async () => JSON.parse(await ev(`(()=>{const r=card.shadowRoot.querySelector('#cv').getBoundingClientRect();return JSON.stringify({l:r.left,t:r.top,w:r.width,h:r.height})})()`));
const touch = (type, pts) => send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
const stroke = async (pts) => { await touch("touchStart", [pts[0]]); for (const p of pts.slice(1)) { await touch("touchMove", [p]); await sleep(16); } await touch("touchEnd", []); await sleep(400); };
const look = () => ev(`JSON.stringify(card.look.leds.map(l=>l.c))`);
const sy = () => ev(`window.scrollY`);

check("starts as preview", await ev(`card.classList.contains('prev')`));
await ev(`card.scrollIntoView({block:'center'})`); await sleep(300);
let r = await R(); check(`preview tree compact (${Math.round(r.h)} px)`, r.h <= 340, r.h);
check("editor controls hidden in preview", await ev(`getComputedStyle(card.shadowRoot.querySelector('#apply').parentNode).display`) === "none");
check("quick look chip shown", await ev(`!!card.shadowRoot.querySelector('#qlooks [data-look=L1]')`));
const cx = r.l + r.w / 2, cy = r.t + r.h / 2, l0 = await look();
// 1) one finger up on the tree: page scrolls down, nothing painted
let y0 = await sy();
await stroke(Array.from({ length: 10 }, (_, i) => [cx, cy + 80 - i * 18]));
let y1 = await sy(); check(`swipe up on tree scrolls page (${y0} -> ${y1})`, y1 > y0 + 40, [y0, y1]);
check("swipe did not paint", await look() === l0);
await stroke(Array.from({ length: 10 }, (_, i) => [cx, 200 - 80 + i * 18]));
let y2 = await sy(); check(`swipe down scrolls back (${y1} -> ${y2})`, y2 < y1 - 40, [y1, y2]);
check("still preview after swipes", await ev(`card.classList.contains('prev') && !card.shadowRoot.querySelector('#dlg').open`));
// 2) quick look plays without opening
await ev(`window.__calls.length=0; card.shadowRoot.querySelector('#qlooks [data-look=L1]').click()`); await sleep(200);
check("chip plays look", await ev(`window.__calls.some(m=>m.type==='pine_card/look_play'&&m.look_id==='L1')`));
check("chip shows the look on the preview", await ev(`card.look.leds[0].c[1]===120`));
check("chip does not open editor", await ev(`!card.shadowRoot.querySelector('#dlg').open`));
// 3) tap opens full screen
await ev(`card.scrollIntoView({block:'center'})`); await sleep(300); r = await R();
await touch("touchStart", [[r.l + r.w / 2, r.t + r.h / 2]]); await sleep(60); await touch("touchEnd", []); await sleep(500);
check("tap opens dialog", await ev(`card.shadowRoot.querySelector('#dlg').open && card.classList.contains('full') && !card.classList.contains('prev')`));
check("editor inside dialog", await ev(`!!card.shadowRoot.querySelector('#dlg .wrap #apply')`));
r = await R(); check(`full tree bigger (${Math.round(r.h)} px)`, r.h > 400, r.h);
check("dialog covers screen", await ev(`(()=>{const b=card.shadowRoot.querySelector('#dlg').getBoundingClientRect();return b.width>=389&&b.height>=699})()`));
// 4) in full screen one finger paints, page does not move
const ys = await sy();
await ev(`card.s.tool='paint'; card.s.color=[0,255,0]; card._ui()`);
await stroke(Array.from({ length: 10 }, (_, i) => [r.l + r.w / 2, r.t + r.h * 0.8 - i * r.h * 0.06]));
check("full: one finger paints", await ev(`card.look.leds.some(l=>l.c[1]===255&&l.c[0]===0)`));
check("full: page did not scroll", await sy() === ys, [ys, await sy()]);
// 5) close button
await ev(`card.shadowRoot.querySelector('#close').click()`); await sleep(300);
check("close returns to preview", await ev(`!card.shadowRoot.querySelector('#dlg').open && card.classList.contains('prev') && !!card.shadowRoot.querySelector('ha-card > .wrap')`));
r = await R(); check(`preview compact again (${Math.round(r.h)} px)`, r.h <= 340, r.h);
check("painting kept in preview", await ev(`card.look.leds.some(l=>l.c[1]===255&&l.c[0]===0)`));
// 6) Escape closes
await ev(`card._open()`); await sleep(200);
await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await sleep(300);
check("Escape closes", await ev(`!card.shadowRoot.querySelector('#dlg').open && card.classList.contains('prev')`));
// 7) pencil button opens
await ev(`card.shadowRoot.querySelector('#open').click()`); await sleep(200);
check("pencil opens", await ev(`card.shadowRoot.querySelector('#dlg').open`));
await ev(`card._close()`);
// 8) like Home Assistant: card re-attached before the tree's data arrived -> the tree must still be drawn
await send("Page.navigate", { url: url + (url.includes("?") ? "&" : "?") + "late=1" }); await sleep(3500);
const lit = await ev(`(()=>{const cv=card.shadowRoot.querySelector('#cv'),d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]>200)n++;return n})()`);
check(`tree drawn after early re-attach (${lit} bright pixels)`, lit > 500, lit);
// 9) opens with what the tree shows
const go = async q => { await send("Page.navigate", { url: url + "&" + q }); await sleep(2500); };
const hint = () => ev(`card.shadowRoot.querySelector('#hint').textContent`);
await go("playing=1");
check("playing look loaded into preview", await ev(`card.look.leds[0].c[1]===120 && card.s.lookName==='Warm glow'`));
check(`line shows what is on the tree (${await hint()})`, (await hint()) === "On the tree: Warm glow");
check("playing chip highlighted", await ev(`card.shadowRoot.querySelector('#qlooks [data-look=L1]').classList.contains('on')`));
await go("last=1");
check("last sent look restored when nothing known is playing", await ev(`card.look.leds[0].c[2]===255 && card.look.leds[0].c[0]===0 && card.s.lookName==='Blue'`));
await go("app=1&last=1");
check(`app effect named (${await hint()})`, (await hint()) === "On the tree: an effect from the Twinkly app");
// 10) a tree is drawn like a tree: taller than wide
const ext = JSON.parse(await ev(`(()=>{const cv=card.shadowRoot.querySelector('#cv'),W=cv.width,H=cv.height,d=cv.getContext('2d').getImageData(0,0,W,H).data;let x0=W,x1=0,y0=H,y1=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(d[i]+d[i+1]+d[i+2]>300){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}return JSON.stringify({w:x1-x0,h:y1-y0,W,H,css:cv.getBoundingClientRect().height})})()`));
check(`preview tree taller than wide (${ext.w}×${ext.h}, card ${Math.round(ext.css)} px)`, ext.h > ext.w * 1.2 && ext.css >= 300, ext);
await ev(`card._open()`); await sleep(500);
const ext2 = JSON.parse(await ev(`(()=>{const cv=card.shadowRoot.querySelector('#cv'),W=cv.width,H=cv.height,d=cv.getContext('2d').getImageData(0,0,W,H).data;let x0=W,x1=0,y0=H,y1=0;for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2){const i=(y*W+x)*4;if(d[i]+d[i+1]+d[i+2]>300){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}return JSON.stringify({w:x1-x0,h:y1-y0})})()`));
check(`full screen tree taller than wide (${ext2.w}×${ext2.h})`, ext2.h > ext2.w * 1.2, ext2);
// paint hits still land under the finger with the narrower tree
await ev(`card.s.tool='paint'; card.s.color=[0,255,0]; card._ui()`);
r = await R(); await stroke([[r.l + r.w / 2, r.t + r.h * 0.6], [r.l + r.w / 2, r.t + r.h * 0.62]]);
check("tap in the middle paints LEDs in the middle", await ev(`(()=>{const ids=card.look.leds.map((l,i)=>l.c[1]===255&&l.c[0]===0?i:-1).filter(i=>i>=0);if(!ids.length)return false;const {project}=window;return ids.length<60})()`));
// 11) sending remembers the look
await ev(`window.__calls.length=0; card.shadowRoot.querySelector('#apply').click()`); await sleep(800);
check("apply sends the look along", await ev(`(()=>{const m=window.__calls.find(x=>x.type==='pine_card/apply');return !!(m&&m.look&&m.look.leds.length===400)})()`));
console.log(`\n${ok} ok, ${bad} failed`);
edge.kill(); process.exit(bad ? 1 : 0);
