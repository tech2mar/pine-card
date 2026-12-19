// Smoke test without a local server: files are served from disk by request interception. Usage: NODE_PATH=$(npm root -g) node tools/smoke_test.cjs <repo> <outdir>
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = process.argv[2], OUT = process.argv[3];
fs.mkdirSync(OUT, { recursive: true });
const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" };
(async () => {
  const b = await chromium.launch(process.env.PINE_BROWSER ? { executablePath: process.env.PINE_BROWSER } : {});
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  let ok = 0, bad = 0; const check = (n, c, x = "") => { c ? ok++ : bad++; console.log(c ? "  ok  " : "  FAIL", n, c ? "" : x); };
  const errs = [];
  const open = async q => {
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(String(e))); p.on("console", m => { if (m.type() === "error" || m.type() === "warning") errs.push(m.text()); });
    await p.route("http://pine.test/**", r => { const f = path.join(ROOT, new URL(r.request().url()).pathname); r.fulfill({ status: fs.existsSync(f) ? 200 : 404, contentType: types[path.extname(f)] || "text/plain", body: fs.existsSync(f) ? fs.readFileSync(f) : "" }); });
    await p.goto("http://pine.test/tools/harness.html" + q); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.card = document.querySelector("pine-card"); window.q = s => card.shadowRoot.querySelector(s); });
    return p;
  };
  // Inline editor
  let p = await open("");
  check("card built, tree has LEDs", await p.evaluate(() => card.layout && card.layout.pts.length === 400));
  check("select tool gone", await p.evaluate(() => !q('[data-tool=select]') && !q('#selbtns') && !q('#through')));
  check("tools: paint + band", await p.evaluate(() => [...card.shadowRoot.querySelectorAll('[data-tool]')].map(b => b.dataset.tool).join() === "paint,band"));
  check("only 2 collapsible sections", await p.evaluate(() => card.shadowRoot.querySelectorAll('details').length === 2), await p.evaluate(() => [...card.shadowRoot.querySelectorAll('details')].map(d => d.id).join()));
  check("movement row visible", await p.evaluate(() => q('#gfx').offsetParent !== null && q('#gfx').querySelectorAll('[data-g]').length >= 4));
  check("memory bar inside looks", await p.evaluate(() => !!q('#d_looks .membar') && !!q('#d_looks #memlist')));
  // Calm look: loop must go to sleep
  await p.waitForTimeout(500);
  check("calm look: loop sleeps", await p.evaluate(() => card._running === false), await p.evaluate(() => card._running));
  const draws = async ms => p.evaluate(async ms => { let n = 0; const o = card._draw.bind(card); card._draw = (...a) => { n++; o(...a); }; await new Promise(r => setTimeout(r, ms)); card._draw = o; return n; }, ms);
  check("calm look: 0 draws in 1 s", (await draws(1000)) === 0);
  // Paint with a finger
  const r = await p.evaluate(() => { const b = q('#cv').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
  await p.evaluate(() => { card.s.tool = "paint"; card.s.color = [1, 2, 3]; card._ui(); });
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  await touch("touchStart", [[r.x, r.y + 80]]); for (let i = 1; i <= 10; i++) { await touch("touchMove", [[r.x, r.y + 80 - i * 16]]); await p.waitForTimeout(16); } await touch("touchEnd", []); await p.waitForTimeout(300);
  const painted = await p.evaluate(() => card.look.leds.filter(l => l.c[0] === 1 && l.c[1] === 2).length);
  check(`finger paints LEDs (${painted})`, painted > 0);
  check("after painting the loop sleeps again", await p.evaluate(() => card._running === false));
  // Two fingers rotate
  const rot0 = await p.evaluate(() => card.s.rot);
  await touch("touchStart", [[r.x - 60, r.y], [r.x + 60, r.y]]); for (let i = 1; i <= 10; i++) { await touch("touchMove", [[r.x - 60 + i * 12, r.y], [r.x + 60 + i * 12, r.y]]); await p.waitForTimeout(16); } await touch("touchEnd", []); await p.waitForTimeout(200);
  check("two fingers rotate", Math.abs((await p.evaluate(() => card.s.rot)) - rot0) > 0.3);
  check("two fingers do not paint", (await p.evaluate(() => card.look.leds.filter(l => l.c[0] === 1 && l.c[1] === 2).length)) === painted);
  // Undo
  await p.evaluate(() => q('#undo').click());
  check("undo works", await p.evaluate(() => card.look.leds.filter(l => l.c[0] === 1 && l.c[1] === 2).length) < painted);
  // Saving uses the same {name, data} envelope as the real backend contract and then uploads that look.
  await p.evaluate(() => { const n = q('#lname'); n.value = "Smoke look"; n.dispatchEvent(new Event("input")); q('#save').click(); });
  await p.waitForTimeout(400);
  check("save: card envelope, stored data and upload", await p.evaluate(() => {
    const save = window.__calls.filter(m => m.type === "pine_card/look_save").at(-1);
    const apply = window.__calls.filter(m => m.type === "pine_card/apply").at(-1);
    return save?.look?.name === "Smoke look" && save.look.data?.leds?.length === 400 &&
      apply?.look_id === "L1" && card.entry.looks[0]?.data?.leds?.length === 400;
  }));
  // Effect tap applies to the whole tree, colours stay, one undo step
  { const before = await p.evaluate(() => JSON.stringify(card.look.leds.map(l => l.c)));
    await p.evaluate(() => q('[data-fx=breathe]').click());
    check("effect tap: all LEDs get the effect", await p.evaluate(() => card.look.leds.every(l => l.fx === "breathe")));
    check("effect tap: colours unchanged", (await p.evaluate(() => JSON.stringify(card.look.leds.map(l => l.c)))) === before);
    await p.evaluate(() => q('#undo').click());
    check("effect tap: one undo step", await p.evaluate(() => card.look.leds.every(l => l.fx !== "breathe"))); }
  check("slider label above the thumb", await p.evaluate(() => getComputedStyle(q('#brushf .lbl')).zIndex === "1"));
  // Animated: twinkle -> max 12 draws/s
  await p.evaluate(() => { q('[data-fx=twinkle]').click(); q('#fill').click(); });
  await p.waitForTimeout(300);
  const n = await draws(2000);
  check(`animated: about 12 draws/s, not 60 (${n} in 2 s)`, n >= 16 && n <= 30, n);
  // One speed slider sets everything
  await p.evaluate(() => { const s = q('#sp'); s.value = 3; s.dispatchEvent(new Event('input')); });
  check("speed slider sets look + all LEDs", await p.evaluate(() => card.look.global.sp === 3 && card.look.leds.every(l => l.sp === 3)));
  await p.evaluate(() => q('#undo').click());
  check("speed change is one undo step", await p.evaluate(() => card.look.global.sp !== 3 || card.look.leds.some(l => l.sp !== 3)));
  // Movement button
  await p.evaluate(() => q('[data-g=spin]').click());
  check("movement: spin set", await p.evaluate(() => card.look.global.fx === "spin"));
  // Off screen: no drawing
  await p.evaluate(() => { const d = document.createElement("div"); d.style.height = "3000px"; document.body.prepend(d); window.scrollTo(0, 0); });
  await p.waitForTimeout(500);
  check("off screen: loop stopped", await p.evaluate(() => card._offscreen === true && card._running === false), await p.evaluate(() => [card._offscreen, card._running]));
  await p.evaluate(() => document.querySelector("pine-card").scrollIntoView()); await p.waitForTimeout(500);
  check("back on screen: draws again", (await draws(1000)) > 5);
  // Band tool hides brush
  await p.evaluate(() => { q('[data-tool=band]').click(); });
  check("band: brush slider hidden, segments shown", await p.evaluate(() => q('#brushf').style.display === "none" && q('#segf').style.display === ""));
  await p.screenshot({ path: OUT + "/editor.png", fullPage: true });
  // Preview mode
  p = await open("?prev=1");
  check("preview: tree drawn, look chip shown", await p.evaluate(() => !!q('#qlooks [data-look=L1]') && card._w > 0));
  await p.evaluate(() => q('#cv').click()); await p.waitForTimeout(400);
  check("preview: tap opens full screen", await p.evaluate(() => q('#dlg').open && card._full));
  check("full screen: canvas sized", await p.evaluate(() => card._h > 300), await p.evaluate(() => card._h));
  await p.screenshot({ path: OUT + "/fullscreen.png" });
  await p.evaluate(() => q('#close').click()); await p.waitForTimeout(300);
  check("close returns to preview", await p.evaluate(() => !q('#dlg').open && !card._full));
  // Setup guide (no tree yet): re-attaching the card must not throw, and a tree set up later appears without a reload
  const tree = await p.evaluate(() => card.entry);
  await p.evaluate(() => { card.s.entries = []; card._pick(); });
  check("setup guide shown", await p.evaluate(() => card._onboarded === true && card.shadowRoot.querySelectorAll("ol.steps").length === 1));
  await p.evaluate(() => { const c = document.querySelector("pine-card"); const n = c.parentNode, x = c.nextSibling; c.remove(); n.insertBefore(c, x); });
  await p.waitForTimeout(400);
  check("setup guide: re-attached without errors", errs.length === 0, errs.join(" | ")); errs.length = 0;
  await p.evaluate(() => card._recheck());
  await p.waitForTimeout(400);
  check("setup guide: tree set up later appears without reload", await p.evaluate(() => card._onboarded === false && card.layout.pts.length === 400 && !!q("#apply")));
  await p.evaluate(tree2 => { card.s.entries = [tree2]; }, tree);
  const own = errs.filter(e => !/favicon/.test(e));
  check("no JS errors/warnings", own.length === 0, own.join(" | "));
  console.log(`\n${ok} ok, ${bad} failed`); await b.close(); process.exit(bad ? 1 : 0);
})();
