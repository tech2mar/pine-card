// Test: opt-in hiding of the card while the tree is not there (hide_when_offline, optional offline_entity).
// Usage: python3 -m http.server 8765, then node tools/visibility_test.mjs http://127.0.0.1:8765/tools/harness.html
import { spawn, execSync } from "node:child_process";
import { tmpdir } from "node:os"; import { join } from "node:path";
const BROWSER = process.env.PINE_BROWSER || "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge";
try { execSync(`pkill -f "remote-debugging-port=9338"`); } catch {}
const base = process.argv[2];
const edge = spawn(BROWSER, ["--headless=new", "--remote-debugging-port=9338", "--no-sandbox", "--disable-gpu", "--user-data-dir=" + join(tmpdir(), "pine-edge-vis")], { stdio: "ignore" });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch("http://127.0.0.1:9338/json")).json(); if (tabs.length) break; } catch {} await sleep(250); }
const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send("Runtime.enable"); await send("Page.enable"); await send("Network.setCacheDisabled", { cacheDisabled: true });
let ok = 0, bad = 0; const check = (n, c) => { c ? ok++ : bad++; console.log(c ? "  ok  " : "  FAIL", n); };
const open = async q => { await send("Page.navigate", { url: base + q }); await sleep(2000); };
const shown = () => ev(`card.style.display !== "none"`);
const infoCalls = () => ev(`window.__calls.filter(c => c.type === "pine_card/info").length`);

// default: off, nothing hidden, even with the tree offline
await open("?offline=1");
check("default (option off): offline tree does NOT hide the card", await shown());

// opt-in without entity: asked once on load, no timer
await open("?offline=0&hide=1");
check("opt-in, tree reachable: visible", await shown());
await open("?offline=1&hide=1");
check("opt-in, tree offline: hidden", !(await shown()));
const n0 = await infoCalls(); await sleep(3000);
check("hidden card does not poll (no timer)", (await infoCalls()) === n0);
await ev(`window.__offline = false; Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange"))`); await sleep(700);
check("tab becomes visible, tree back: card visible again", await shown());
check("hidden card tells the dashboard (card-visibility-changed)", await ev(`(()=>{ let got=null; card.addEventListener("card-visibility-changed", e => got = e.detail.value); window.__offline = true; card.s.entries.forEach(e => e.error = "x"); card._applyVisibility(); return got === false; })()`));
await ev(`card.preview = true`);
check("dashboard editor (preview): always shown", await shown());
await ev(`card.preview = false`);
check("leaving the editor: hidden again", !(await shown()));

// entity mode: follows the state, no WS calls at all
await open("?offline=0&hide=1&ent=light.tree");
check("entity on: visible", await shown());
const m0 = await infoCalls();
await ev(`window.__states = { "light.tree": { state: "unavailable" } }; card.hass = card._hass`); await sleep(200);
check("entity unavailable: hidden at once", !(await shown()));
await ev(`window.__states = {}; card.hass = card._hass`); await sleep(200);
check("entity gone: hidden", !(await shown()));
await ev(`window.__states = { "light.tree": { state: "off" } }; card.hass = card._hass`); await sleep(200);
check("entity back (off is fine): visible again", await shown());
check("entity mode made no extra info calls", (await infoCalls()) === m0);

// editor element
check("card has a visual editor (getConfigElement)", await ev(`typeof customElements.get("pine-card").getConfigElement === "function" && customElements.get("pine-card").getConfigElement().tagName === "PINE-CARD-EDITOR"`));

console.log(`${ok} ok, ${bad} failed`);
edge.kill(); process.exit(bad ? 1 : 0);
