import { PICTURES, SCHEMES, EMOJI_FAVORITES, isFlat, applyPicture, applyScheme, applyEmojiPixels, emojiSide } from "./pine-presets.js";
import { pickBand, makeT, FX, GLOBAL_FX, FRAMES, FPS, buildLayout, newLook, ledRGB, renderMovie, movieSpec, isStatic, toBase64, project, pick } from "./pine-core.js";

const SWATCHES = ["#ff3b30", "#ff9500", "#ffcc00", "#ffd9a0", "#34c759", "#00c7be", "#32ade6", "#5856d6", "#af52de", "#ff2d92", "#ffffff", "#c8102e"];
const ic = (mdi, fallback) => (customElements.get("ha-icon") ? `<ha-icon icon="${mdi}"></ha-icon>` : `<b style="font-weight:400">${fallback}</b>`);
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");

const CSS = `
:host { display:block; --fc: 255,170,60; --fc-text: #1a1a1a; --feature-h: 42px; --feature-r: var(--feature-border-radius, 12px); }
/* Preview (default): small tree, the page scrolls normally; tap opens the editor full screen in a <dialog> (top layer). */
:host(.prev) .wrap > :not(.top):not(.cvwrap):not(#qlooks):not(.status) { display:none; }
:host(.prev) .tools, :host(.prev) #entry, :host(.prev) #close { display:none; }
:host(:not(.prev)) #open, :host(:not(.prev)) #qlooks, :host(:not(.full)) #close { display:none; }
:host(.prev) canvas { touch-action:auto; cursor:pointer; }
.tapme { position:absolute; left:50%; bottom:10px; transform:translateX(-50%); padding:4px 12px; border-radius:14px; background:rgba(0,0,0,.55); color:#fff; font-size:12px; pointer-events:none; white-space:nowrap; display:flex; align-items:center; gap:6px; --mdc-icon-size:16px; }
:host(:not(.prev)) .tapme { display:none; }
#qlooks { display:flex; gap:6px; overflow-x:auto; scrollbar-width:none; touch-action:pan-x pan-y; }
#qlooks::-webkit-scrollbar { display:none; }
#qlooks:empty { display:none; }
.chip { flex:none; height:36px; border:0; border-radius:18px; padding:0 14px; background:rgba(var(--fc),0.14); color:var(--primary-text-color); font:inherit; font-size:13px; font-weight:500; cursor:pointer; display:flex; align-items:center; gap:6px; --mdc-icon-size:16px; }
.chip:hover { background:rgba(var(--fc),0.24); }
.chip.on { background:rgb(var(--fc)); color:var(--fc-text); }
dialog#dlg { box-sizing:border-box; width:100%; max-width:720px; height:100%; max-height:100%; margin:auto; border:0; border-radius:0;
  padding:max(10px, env(safe-area-inset-top)) 10px max(10px, env(safe-area-inset-bottom)); background:var(--card-background-color, var(--ha-card-background, #1c1c1c));
  color:var(--primary-text-color); overflow-y:auto; overscroll-behavior:contain; -webkit-user-select:none; user-select:none; }
dialog#dlg::backdrop { background:rgba(0,0,0,.6); }
@media (min-width:760px) { dialog#dlg { height:auto; max-height:calc(100% - 48px); border-radius:var(--ha-card-border-radius, 12px); } }
ha-card { padding:10px; overflow:hidden; border-radius:var(--ha-card-border-radius, 12px); overscroll-behavior:contain; -webkit-user-select:none; user-select:none; -webkit-tap-highlight-color:transparent; }
input[type=text] { -webkit-user-select:text; user-select:text; }
.wrap { display:flex; flex-direction:column; gap:10px; }
/* Header like the tile card: icon in a circle, two lines of text */
.top { display:flex; gap:10px; align-items:center; min-height:40px; }
.ico { width:36px; height:36px; border-radius:50%; flex:none; display:flex; align-items:center; justify-content:center;
  background:rgba(var(--fc),0.2); color:rgb(var(--fc)); --mdc-icon-size:24px; font-size:20px; transition:background .3s,color .3s; }
.info { flex:1; min-width:0; display:flex; flex-direction:column; }
.title { font-size:14px; font-weight:500; line-height:20px; color:var(--primary-text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.sub { font-size:12px; line-height:16px; color:var(--secondary-text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
select#entry { font:inherit; font-size:12px; border-radius:8px; padding:4px 6px; background:var(--card-background-color,#222); color:inherit; border:1px solid var(--divider-color,#444); }
/* Drawing area */
.cvwrap { position:relative; }
canvas { width:100%; height:420px; touch-action:none; -webkit-user-select:none; user-select:none; -webkit-touch-callout:none; -webkit-tap-highlight-color:transparent; border-radius:var(--feature-r); background:radial-gradient(ellipse at 50% 30%, #1d2230, #0b0d12 75%); cursor:crosshair; display:block; }
/* Feature bars (like tile features): 42 px, rounded, tinted background */
.feature { height:var(--feature-h); border-radius:var(--feature-r); background:rgba(var(--fc),0.14); display:flex; align-items:center; gap:4px; padding:4px; box-sizing:border-box; transition:background .3s; }
.opt { flex:1; height:100%; min-width:0; border:0; border-radius:calc(var(--feature-r) - 4px); background:transparent; color:var(--primary-text-color);
  font:inherit; font-size:13px; font-weight:500; display:flex; align-items:center; justify-content:center; gap:6px; cursor:pointer; padding:0 6px; white-space:nowrap; overflow:hidden; --mdc-icon-size:18px; transition:background .2s,color .2s; }
.opt span { overflow:hidden; text-overflow:ellipsis; }
.opt.on { background:rgb(var(--fc)); color:var(--fc-text); }
.opt:not(.on):hover { background:rgba(var(--fc),0.18); }
.tools { flex:none; width:auto; height:36px; padding:3px; }
.tools .opt { flex:none; width:36px; padding:0; }
.row2 { display:flex; gap:8px; }
.row2 > .feature { flex:1; }
/* Colors */
.sws { overflow-x:auto; touch-action:pan-x pan-y; justify-content:flex-start; gap:6px; scrollbar-width:none; padding:5px 6px; }
.sws::-webkit-scrollbar { display:none; }
.sw { width:30px; height:30px; flex:none; padding:0; border-radius:50%; border:2px solid rgba(255,255,255,0.0); cursor:pointer; box-shadow:inset 0 0 0 1px rgba(0,0,0,.25); }
.sw.on { border-color:var(--card-background-color,#1c1c1c); box-shadow:0 0 0 2px rgb(var(--fc)); }
input[type=color] { width:30px; height:30px; flex:none; padding:0; border:0; border-radius:50%; background:none; cursor:pointer; }
input[type=color]::-webkit-color-swatch-wrapper { padding:0; } input[type=color]::-webkit-color-swatch { border:0; border-radius:50%; }
/* Tile-style sliders */
.slider { padding:0; position:relative; overflow:hidden; }
.slider input { touch-action:pan-y; -webkit-appearance:none; appearance:none; width:100%; height:100%; margin:0; background:transparent; cursor:pointer; }
.slider .fill { position:absolute; left:0; top:0; bottom:0; width:var(--p,0%); background:rgba(var(--fc),0.55); pointer-events:none; border-radius:var(--feature-r) 0 0 var(--feature-r); }
.slider .lbl { z-index:1; text-shadow:0 0 3px var(--card-background-color,#1c1c1c), 0 0 6px var(--card-background-color,#1c1c1c); position:absolute; left:14px; top:0; bottom:0; display:flex; align-items:center; gap:6px; font-size:13px; font-weight:500; pointer-events:none; color:var(--primary-text-color); --mdc-icon-size:18px; }
.slider input::-webkit-slider-thumb { -webkit-appearance:none; width:6px; height:24px; border-radius:3px; background:#fff; box-shadow:0 0 2px rgba(0,0,0,.5); }
.slider input::-moz-range-thumb { width:6px; height:24px; border:0; border-radius:3px; background:#fff; }
/* Actions */
.actions { display:flex; gap:8px; }
.main { flex:1; height:var(--feature-h); border:0; border-radius:var(--feature-r); background:rgb(var(--fc)); color:var(--fc-text); font:inherit; font-size:14px; font-weight:600;
  display:flex; align-items:center; justify-content:center; gap:8px; cursor:pointer; --mdc-icon-size:20px; transition:background .3s; }
.main:disabled { opacity:.5; }
.ibtn { width:var(--feature-h); height:var(--feature-h); flex:none; border:0; border-radius:var(--feature-r); background:rgba(var(--fc),0.14); color:var(--primary-text-color); cursor:pointer; display:flex; align-items:center; justify-content:center; --mdc-icon-size:20px; font-size:16px; padding:0; }
.ibtn:hover { background:rgba(var(--fc),0.24); }
/* Collapsible sections */
details { border-radius:var(--feature-r); background:rgba(127,127,127,0.08); padding:0 10px; }
details[open] { padding-bottom:10px; }
summary { list-style:none; cursor:pointer; height:var(--feature-h); display:flex; align-items:center; gap:8px; font-size:14px; font-weight:500; --mdc-icon-size:20px; }
summary::-webkit-details-marker { display:none; }
summary::after { content:"›"; margin-left:auto; font-size:20px; transition:transform .2s; color:var(--secondary-text-color); }
details[open] summary::after { transform:rotate(90deg); }
details .feature + .feature, details .feature + .row, details .row + .looks { margin-top:8px; }
.row { display:flex; gap:8px; align-items:center; }
.chk { display:flex; align-items:center; gap:6px; font-size:13px; color:var(--secondary-text-color); white-space:nowrap; }
input[type=text] { flex:1; min-width:0; height:var(--feature-h); box-sizing:border-box; padding:0 12px; border-radius:var(--feature-r); border:0; background:rgba(127,127,127,0.12); color:var(--primary-text-color); font:inherit; }
button#save { height:var(--feature-h); border:0; border-radius:var(--feature-r); padding:0 14px; background:rgb(var(--fc)); color:var(--fc-text); font:inherit; font-weight:600; cursor:pointer; display:flex; align-items:center; gap:6px; --mdc-icon-size:18px; }
.looks { display:flex; flex-direction:column; gap:6px; margin-top:8px; }
.look { display:flex; align-items:center; gap:6px; height:var(--feature-h); padding:0 4px 0 12px; border-radius:var(--feature-r); background:rgba(127,127,127,0.12); }
.look span { flex:1; font-size:14px; font-weight:500; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.look button { width:34px; height:34px; border:0; border-radius:10px; background:transparent; color:var(--primary-text-color); cursor:pointer; --mdc-icon-size:18px; padding:0; display:flex; align-items:center; justify-content:center; }
.look button:hover { background:rgba(127,127,127,0.18); }
.status { font-size:12px; color:var(--secondary-text-color); min-height:16px; padding:0 2px; }
.err { color:var(--error-color,#f44); }
.hint { font-size:12px; color:var(--secondary-text-color); --mdc-icon-size:14px; }
.pregrid { display:grid; grid-template-columns:repeat(auto-fill,minmax(104px,1fr)); gap:6px; }
.pre { height:var(--feature-h); border:0; border-radius:var(--feature-r); background:rgba(127,127,127,0.12); color:var(--primary-text-color); font:inherit; font-size:13px; cursor:pointer; display:flex; align-items:center; gap:6px; padding:0 10px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.pre:hover { background:rgba(127,127,127,0.2); }
.pre .pg { font-size:18px; }
.emofav { grid-template-columns:repeat(auto-fill,minmax(44px,1fr)); }
.emofav .pre { justify-content:center; padding:0; font-size:22px; }
.membar { position:relative; height:14px; border-radius:7px; background:rgba(127,127,127,0.18); overflow:hidden; margin-top:4px; }
.memfill { position:absolute; left:0; top:0; bottom:0; background:rgb(var(--fc)); border-radius:7px; }
.memneed { position:absolute; top:0; bottom:0; background:repeating-linear-gradient(45deg, rgba(var(--fc),.55) 0 4px, rgba(var(--fc),.2) 4px 8px); }
.memneed.over { background:repeating-linear-gradient(45deg, var(--error-color,#f44) 0 4px, rgba(255,68,68,.3) 4px 8px); }
`;

// Names come from the device and from stored looks: never put them into HTML unescaped.
const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

class PineCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.s = { entries: [], idx: 0, tool: "paint", seg: 4, brush: 0.09, rot: 0, color: [255, 170, 60], fx: "none", sp: 1, hist: [], status: "", err: false, k: 0, lookName: "", lookId: null, busy: false };
    this._built = false;
  }
  setConfig(c) { this.config = c || {}; this._mode(); }
  getCardSize() { return this.config.inline ? 12 : 5; }
  // Preview unless the card is set to "inline" (old behaviour: everything inside the card) or the editor is open full screen.
  _mode() { const prev = !this.config.inline && !this._full; this.classList.toggle("prev", prev); this.classList.toggle("full", !!this._full); }
  _open() {
    if (this._full || this.config.inline || !this._built) return;
    const dlg = this.shadowRoot.querySelector("#dlg"), wrap = this.shadowRoot.querySelector(".wrap");
    if (!dlg || !wrap || typeof dlg.showModal !== "function") return;
    this._full = true; dlg.appendChild(wrap); this._mode(); dlg.showModal(); dlg.scrollTop = 0;
    this._w = 0; this._size(); this._ui();
  }
  _close() {
    if (!this._full) return;
    const dlg = this.shadowRoot.querySelector("#dlg"), wrap = this.shadowRoot.querySelector(".wrap");
    this._full = false; this._drag = false; this._two = null;
    this.shadowRoot.querySelector("ha-card").appendChild(wrap); if (dlg.open) dlg.close(); this._mode();
    this._w = 0; this._size(); this._ui();
  }
  set hass(h) {
    this._hass = h;
    if (this.config.offline_entity) this._applyVisibility();
    if (!this._built) { this._built = true; this._build(); this._load(); }
  }
  disconnectedCallback() { this._close(); this._stop = true; document.removeEventListener("visibilitychange", this._onVis); if (this._ro) this._ro.disconnect(); if (this._io) this._io.disconnect(); }
  connectedCallback() {
    this._stop = false;
    this._onVis = this._onVis || (() => { if (!document.hidden && (this._onboarded || (this._hiddenNow && !this.config.offline_entity))) this._recheck(); });
    document.addEventListener("visibilitychange", this._onVis);
    if (this._built) {
      if (!this._hiddenNow) this._loop();
      // After the setup guide there is no tree area yet: observe it again once the card is built.
      const wrap = this.shadowRoot && this.shadowRoot.querySelector(".cvwrap");
      if (wrap && this._ro) this._ro.observe(wrap);
      if (this._io) this._io.observe(this.cv);
    }
  }

  // Seasonal tree (opt-in, hide_when_offline: true): the card disappears while the tree is not there.
  // With offline_entity (e.g. the tree's light) it only reads that entity's state, which Home Assistant pushes anyway:
  // no polling, no network traffic. Without it the tree is asked once when the card loads and again when the
  // browser tab becomes visible, never on a timer. The dashboard editor (preview) always shows the card.
  set preview(v) { this._preview = !!v; this._applyVisibility(); }
  _offline() {
    const ent = this.config.offline_entity;
    if (ent) { const st = this._hass && this._hass.states && this._hass.states[ent]; return !st || st.state === "unavailable"; }
    const e = this.entry; return !!(e && e.error);
  }
  _applyVisibility() {
    const hide = this.config.hide_when_offline === true && !this._preview && this._offline();
    if (hide === !!this._hiddenNow) return;
    this._hiddenNow = hide;
    this.style.display = hide ? "none" : "";
    this.dispatchEvent(new CustomEvent("card-visibility-changed", { detail: { value: !hide }, bubbles: true, composed: true }));
    if (hide) this._stop = true; else { this._stop = false; if (this._built) this._kick(); }
  }
  async _recheck() {
    try {
      const r = await this._hass.callWS({ type: "pine_card/info" });
      const id = this.entry && this.entry.entry_id;
      const was = this.s.entries.map(e => !!e.error).join();
      this.s.entries = r.entries;
      if (id) this.s.idx = Math.max(0, r.entries.findIndex(e => e.entry_id === id));
      if (this._onboarded || this.s.entries.map(e => !!e.error).join() !== was) this._pick();
      else this._applyVisibility();
    } catch (e) { /* stay as is */ }
  }

  async _load() {
    try {
      const r = await this._hass.callWS({ type: "pine_card/info" });
      this.s.entries = r.entries;
      if (this.config.entry_id) this.s.idx = Math.max(0, r.entries.findIndex(e => e.entry_id === this.config.entry_id));
      this._pick();
    } catch (e) { this._say(this.t("unreachable", { e: e.message || e }), true); }
  }
  t(k, v) { return makeT(this._hass && this._hass.language)(k, v); }
  get entry() { return this.s.entries[this.s.idx]; }
  _pick() {
    const e = this.entry;
    if (!e) { this._onboarding(); return; }
    if (this._onboarded) { this._onboarded = false; this._w = 0; this._build(); }   // a tree was set up since: show the editor again without a reload
    if (e.error) this._say(e.error, true); else if (e.multi === false) this._say(this.t("legacy"));
    this.layout = buildLayout(e);
    this.look = newLook(e.leds || this.layout.pts.length, this.s.color);
    this.s.hist = []; this.s.lookId = null; this.s.lookName = "";
    this._restore(e);
    this._w = 0; if (this.cv) this._size();      // the height depends on the shape (tree or wall)
    this._render(); this._applyVisibility(); if (!this._hiddenNow) this._kick();
  }
  // Open with what the tree shows: a saved look that is playing, else the look last sent from any device.
  _same(a, b) { return !!(a && b && a.movie_id != null && a.movie_id === b.movie_id && (!a.unique_id || !b.unique_id || a.unique_id === b.unique_id)); }
  _playingLook(e = this.entry) {
    const cur = e && e.current; if (!cur || cur.mode !== "movie") return null;
    return ((e.looks) || []).find(l => this._same(l, cur)) || null;
  }
  _restore(e) {
    const ok = d => d && Array.isArray(d.leds) && d.leds.length === this.look.n;
    const l = this._playingLook(e), last = e.last;
    if (l && ok(l.data)) { this.look = JSON.parse(JSON.stringify(l.data)); this.s.lookId = l.id; this.s.lookName = l.name; }
    else if (last && ok(last.look)) {
      this.look = JSON.parse(JSON.stringify(last.look));
      const saved = ((e.looks) || []).find(x => x.id === last.look_id);
      if (saved) { this.s.lookId = saved.id; this.s.lookName = saved.name; } else if (last.name && last.name !== "Editor") this.s.lookName = last.name;
    }
    if (!this.look.global) this.look.global = { fx: "none", sp: 1 };
    const ln = this.shadowRoot.querySelector("#lname"); if (ln) ln.value = this.s.lookName || "";
  }
  // One line for the preview: what the tree is doing right now.
  _onTree() {
    const e = this.entry, cur = e && e.current; if (!cur || !cur.mode) return "";
    if (cur.mode === "off") return this.t("tree_off");
    if (cur.mode === "movie") {
      const l = this._playingLook(e), n = l ? l.name : String(cur.name || "").replace(/^Pine /, "");
      return n && n !== "Editor" ? this.t("on_tree", { n }) : this.t("on_tree_pine");
    }
    if (cur.mode === "color") return this.t("tree_color");
    if (cur.mode === "playlist") return this.t("tree_playlist");
    return this.t("tree_app");
  }
  _onboarding() {
    this._onboarded = true;      // the card shows the setup guide; _pick() builds the editor again once a tree exists
    this.style.setProperty("--fc", "255,170,60"); this.style.setProperty("--fc-text", "#1a1a1a");
    this.shadowRoot.innerHTML = `<style>${CSS}
      .steps { margin:0; padding:0; list-style:none; display:flex; flex-direction:column; gap:6px; counter-reset:s; }
      .steps li { counter-increment:s; display:flex; align-items:center; gap:10px; min-height:var(--feature-h); padding:0 12px; border-radius:var(--feature-r); background:rgba(var(--fc),0.12); font-size:14px; }
      .steps li::before { content:counter(s); width:24px; height:24px; flex:none; border-radius:50%; background:rgb(var(--fc)); color:var(--fc-text); font-weight:600; font-size:13px; display:flex; align-items:center; justify-content:center; }
      a.main { text-decoration:none; }</style>
      <ha-card><div class="wrap">
        <div class="top"><div class="ico">${ic("mdi:pine-tree", "🌲")}</div><div class="info"><span class="title">${this.t("ob_title")}</span><span class="sub">${this.t("ob_text")}</span></div></div>
        <ol class="steps"><li>${this.t("ob_1")}</li><li>${this.t("ob_2")}</li><li>${this.t("ob_3")}</li></ol>
        <a class="main" href="/config/integrations/dashboard/add?domain=pine_card">${ic("mdi:plus", "＋")}<span>${this.t("ob_btn")}</span></a>
        <div class="hint">${this.t("ob_wled")}</div></div></ha-card>`;
  }
  _say(t, err = false) { this.s.status = t; this.s.err = err; const el = this.shadowRoot.querySelector(".status"); if (el) { el.textContent = t; el.className = "status" + (err ? " err" : ""); } }

  _snap() { this.s.hist.push(JSON.stringify({ l: this.look })); if (this.s.hist.length > 40) this.s.hist.shift(); }
  _undo() { const h = this.s.hist.pop(); if (h) { this.look = JSON.parse(h).l; this._ui(); } }

  _applyToLeds(ids) {
    for (const i of ids) { const l = this.look.leds[i]; l.c = this.s.color.slice(); l.fx = this.s.fx; l.sp = this.s.sp; }
  }

  _build() {
    const root = this.shadowRoot;
    root.innerHTML = `<style>${CSS}</style><ha-card><div class="wrap">
      <div class="top"><div class="ico">${ic("mdi:pine-tree", "🌲")}</div>
        <div class="info"><span class="title">${esc(this.config.title || this.t("title"))}</span><span class="sub" id="hint"></span></div>
        <select id="entry" style="display:none"></select>
        <button class="ibtn" id="open" title="${this.t("open")}" aria-label="${this.t("open")}">${ic("mdi:pencil", "✎")}</button>
        <div class="feature tools"><button class="opt" data-tool="paint" title="${this.t("paint")}">${ic("mdi:brush", "🖌")}</button><button class="opt" data-tool="band" title="${this.t("band")}">${ic("mdi:reorder-horizontal", "☰")}</button></div>
        <button class="ibtn" id="close" title="${this.t("close")}" aria-label="${this.t("close")}">${ic("mdi:close", "✕")}</button></div>
      <div class="cvwrap"><canvas id="cv"></canvas><span class="tapme">${ic("mdi:gesture-tap", "👆")}${this.t("tap_edit")}</span></div>
      <div id="qlooks"></div>
      <div class="feature" id="segf" style="display:none"></div>
      <div class="feature slider" id="rotf"><div class="fill"></div><span class="lbl">${ic("mdi:rotate-3d-variant", "⟳")}${this.t("rotate")}</span><input type="range" id="rot" min="0" max="360" value="0" aria-label="${this.t("rotate")}"></div>
      <div class="feature sws" id="sw"><input type="color" id="col" title="${this.t("color")}"></div>
      <div class="feature" id="fx" title="${this.t("effect")}"></div>
      <div class="feature" id="gfx" title="${this.t("move")}"></div>
      <div class="row2"><div class="feature slider" id="spf"><div class="fill"></div><span class="lbl">${ic("mdi:speedometer", "⏱")}${this.t("speed")}</span><input type="range" id="sp" min="1" max="4" value="1" aria-label="${this.t("speed")}"></div>
        <div class="feature slider" id="brushf"><div class="fill"></div><span class="lbl">${ic("mdi:brush-variant", "🖌")}${this.t("brush")}</span><input type="range" id="brush" min="2" max="30" value="9" aria-label="${this.t("brush")}"></div></div>
      <div class="actions"><button class="main" id="apply">${ic("mdi:pine-tree", "✨")}<span>${this.t("apply")}</span></button>
        <button class="ibtn" id="fill" title="${this.t("fill")}">${ic("mdi:format-color-fill", "🪣")}</button><button class="ibtn" id="undo" title="${this.t("undo")}">${ic("mdi:undo", "↩︎")}</button></div>
      <div class="status"></div>
      <details id="d_pre"><summary>${ic("mdi:shape-outline", "🎨")}<span>${this.t("presets")}</span></summary>
        <div id="pre_pics" style="display:none"><div class="hint">${this.t("pre_pictures")}</div><div class="pregrid" id="pregrid_pics" style="margin-top:6px"></div></div>
        <div id="pre_emoji" style="display:none;margin-top:10px"><div class="hint">${this.t("pre_emoji")}</div>
          <div class="row" style="margin-top:6px"><input type="text" id="emo" maxlength="12" placeholder="😀"><button id="emo_go" class="ibtn" style="width:auto;padding:0 14px">${this.t("pre_place")}</button></div>
          <div class="pregrid emofav" id="emofav" style="margin-top:6px"></div></div>
        <div style="margin-top:10px"><div class="hint">${this.t("pre_schemes")}</div><div class="pregrid" id="pregrid_sch" style="margin-top:6px"></div></div>
        <div class="hint" style="margin-top:8px">${this.t("pre_note")}</div></details>
      <details id="d_looks"><summary id="looksumrow">${ic("mdi:palette-swatch-variant", "💾")}<span id="looksum">${this.t("looks")}</span></summary>
        <div class="row"><input type="text" id="lname" placeholder="${this.t("lookname")}"><button id="save">${ic("mdi:content-save", "💾")}${this.t("save")}</button></div>
        <div class="looks" id="looks"></div>
        <div class="hint" style="margin-top:12px">${ic("mdi:memory", "▦")} ${this.t("memory")}</div>
        <div class="membar"><div class="memfill" id="memfill"></div><div class="memneed" id="memneed"></div></div>
        <div class="hint" id="memline" style="margin-top:6px"></div><div class="hint" id="memlook"></div>
        <div class="hint" id="memdev" style="margin-top:2px"></div>
        <div class="hint" style="margin-top:10px">${this.t("mem_big")}</div><div class="looks" id="memlist"></div></details></div></ha-card><dialog id="dlg" aria-label="${esc(this.config.title || this.t("title"))}"></dialog>`;
    const $ = s => root.querySelector(s);
    this.cv = $("#cv"); this.ctx = this.cv.getContext("2d");
    const sw = $("#sw");
    SWATCHES.forEach(h => { const b = document.createElement("button"); b.className = "sw"; b.style.background = h; b.dataset.hex = h; sw.insertBefore(b, $("#col")); });
    sw.onclick = e => { const h = e.target.closest(".sw")?.dataset.hex; if (h) this._setColor(hex2rgb(h)); };
    $("#col").oninput = e => this._setColor(hex2rgb(e.target.value));
    const fx = $("#fx"); FX.forEach(f => { const b = document.createElement("button"); b.className = "opt"; b.dataset.fx = f.id; b.innerHTML = `${ic(f.mdi, f.icon)}<span>${this.t("fx_" + f.id)}</span>`; fx.appendChild(b); });
    fx.onclick = e => { const id = e.target.closest("[data-fx]")?.dataset.fx; if (id) this._setFx(id); };
    const g = $("#gfx"); GLOBAL_FX.forEach(f => { const b = document.createElement("button"); b.className = "opt"; b.dataset.g = f.id; b.title = this.t("g_" + f.id); b.innerHTML = `${ic(f.mdi, f.icon)}<span>${this.t("g_" + f.id)}</span>`; g.appendChild(b); });
    g.onclick = e => { const id = e.target.closest("[data-g]")?.dataset.g; if (id) { this._snap(); this.look.global.fx = id; this._ui(); } };
    // One speed for the whole look: effects and movement. New strokes use it too.
    $("#sp").onpointerdown = $("#sp").ontouchstart = () => { this._spSnap = false; };
    $("#sp").oninput = e => {
      const n = +e.target.value; if (!this._spSnap) { this._snap(); this._spSnap = true; }
      this.s.sp = n; this.look.global.sp = n; this.look.leds.forEach(l => { l.sp = n; }); this._fills();
    };
    const segf = $("#segf"); [2, 3, 4, 6, 8, 12].forEach(n => { const b = document.createElement("button"); b.className = "opt"; b.dataset.seg = n; b.innerHTML = `<span>${n}</span>`; b.title = `${n} ${this.t("segments")}`; segf.appendChild(b); });
    segf.onclick = e => { const n = +(e.target.closest("[data-seg]")?.dataset.seg); if (n) { this.s.seg = n; this._ui(); } };
    $("#fill").onclick = () => { this._snap(); this._applyToLeds(this.look.leds.keys()); this._ui(); };
    root.querySelectorAll("[data-tool]").forEach(b => b.onclick = () => { this.s.tool = b.dataset.tool; this._ui(); });
    $("#undo").onclick = () => this._undo();
    $("#brush").oninput = e => { this.s.brush = +e.target.value / 100; this._fills(); };
    $("#rot").oninput = e => { this._setRot(+e.target.value * Math.PI / 180); };
    $("#apply").onclick = () => this._upload(null);
    $("#save").onclick = () => this._save();
    $("#lname").oninput = e => { this.s.lookName = e.target.value; };
    $("#entry").onchange = e => { this.s.idx = +e.target.value; this._pick(); };
    const cv = this.cv;
    $("#open").onclick = () => this._open();
    $("#close").onclick = () => this._close();
    cv.onclick = () => { if (!this._full && !this.config.inline) this._open(); };   // a tap (not a scroll) on the preview opens the editor
    const dlg = $("#dlg");
    dlg.addEventListener("cancel", e => { e.preventDefault(); this._close(); });   // Esc / back gesture
    dlg.addEventListener("close", () => { if (this._full) this._close(); });
    $("#qlooks").onclick = async e => {
      const id = e.target.closest("[data-look]")?.dataset.look, en = this.entry; if (!id || !en) return;
      const l = (en.looks || []).find(x => x.id === id); if (!l) return;
      if (en.multi === false) { if (!l.data || !l.data.leds) return; this.look = JSON.parse(JSON.stringify(l.data)); this.s.lookName = l.name; await this._upload(l.id); return; }
      try { await this._hass.callWS({ type: "pine_card/look_play", entry_id: en.entry_id, look_id: l.id }); if (l.data && l.data.leds) this.look = JSON.parse(JSON.stringify(l.data)); en.current = { mode: "movie", movie_id: l.movie_id, unique_id: l.unique_id, name: "Pine " + l.name }; this.s.lookId = l.id; this.s.lookName = l.name; this._ui(); this._say(this.t("playing", { n: l.name })); } catch (err) { this._say(err.message || String(err), true); }
    };
    const live = () => this._full || this.config.inline;   // in the preview the tree takes no touch at all: the page scrolls
    // Mouse/pen: pointer events. Fingers: own touch handling like a trackpad (see below).
    cv.onpointerdown = e => { if (e.pointerType === "touch" || !live()) return; cv.setPointerCapture(e.pointerId); this._drag = true; this._snap(); this._touch(e); };
    cv.onpointermove = e => { if (e.pointerType === "touch" || !live()) return; if (this._drag) this._touch(e); };
    cv.onpointerup = cv.onpointercancel = e => { if (e.pointerType === "touch" || !live()) return; this._drag = false; this._ui(true); };
    // Fingers: EVERY touch event on the tree is captured (passive:false + preventDefault),
    // so the page does not scroll or shift, no pull-to-refresh, no magnifier.
    // 1 finger = paint/select, 2 fingers sideways = rotate the tree, 2 fingers up/down = scroll the page.
    const mid = t => (t[0].clientX + t[1].clientX) / 2;
    const midY = t => (t[0].clientY + t[1].clientY) / 2;
    // The element that scrolls the dashboard (HA scrolls a container or the window): first scrollable ancestor across shadow roots.
    const scroller = () => {
      for (let n = this; n; n = n.parentNode || n.host) {
        if (n.nodeType !== 1) continue;
        const o = getComputedStyle(n).overflowY;
        if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight + 1) return n;
      }
      return document.scrollingElement || document.documentElement;
    };
    const opt = { passive: false };
    cv.addEventListener("touchstart", e => {
      if (!live()) return;
      e.preventDefault();
      if (e.touches.length === 1) { this._two = null; this._drag = true; this._tt0 = performance.now(); this._snap(); this._touch(e.touches[0]); }
      else if (e.touches.length === 2) {
        if (this._drag && performance.now() - this._tt0 < 300) this._undo();     // second finger right after the first: drop the stroke that just started
        this._drag = false; this._two = { x: mid(e.touches), y: midY(e.touches), rot: this.s.rot, dir: null, sc: scroller() };
      }
    }, opt);
    cv.addEventListener("touchmove", e => {
      if (!live()) return;
      e.preventDefault();
      if (this._two && e.touches.length >= 2) {
        const t = this._two, dx = mid(e.touches) - t.x, dy = midY(e.touches) - t.y;
        // Decide once per gesture: mostly up/down = scroll the page, mostly sideways = rotate the tree.
        if (!t.dir && Math.hypot(dx, dy) > 10) { t.dir = Math.abs(dy) > Math.abs(dx) ? "y" : "x"; t.ly = midY(e.touches); }
        if (t.dir === "y") { const y = midY(e.touches); t.sc.scrollBy(0, t.ly - y); t.ly = y; }
        else if (t.dir === "x") {
          const w = cv.getBoundingClientRect().width || 1;
          this._setRot(t.rot + dx / w * Math.PI * 1.6);
        }
      } else if (this._drag && e.touches.length === 1) this._touch(e.touches[0]);
    }, opt);
    const end = e => { if (!live()) return; e.preventDefault(); if (e.touches.length === 0) { this._drag = false; this._two = null; this._ui(true); } };
    cv.addEventListener("touchend", end, opt); cv.addEventListener("touchcancel", end, opt);
    // Fixed height in pixels: depends only on the width and the (fixed) screen height,
    // not on the window height, which changes on phones whenever the address bar shows or hides.
    this._ro = new ResizeObserver(() => this._size()); this._ro.observe(root.querySelector(".cvwrap")); this._size();
    // Off screen (scrolled away, other dashboard view, closed tab): stop drawing.
    if (typeof IntersectionObserver === "function") {
      this._io = new IntersectionObserver(es => { const off = !es[es.length - 1].isIntersecting; if (off === !!this._offscreen) return; this._offscreen = off; if (!off) this._kick(); });
      this._io.observe(this.cv);
    }
  }

  _size() {
    const wrap = this.shadowRoot && this.shadowRoot.querySelector(".cvwrap"); if (!wrap) return;
    const w = wrap.clientWidth; if (!w || w === this._w) return;
    this._w = w;
    const scr = Math.max(window.screen?.height || 0, 500);
    const prev = !this.config.inline && !this._full;
    // Preview: takes no touch, so it may be tall (a real tree is higher than wide). Inline: leaves room to scroll. Full screen: big.
    const tall = this.layout && this.layout.shape === "tree";
    const h = prev ? Math.min(w * (tall ? 1.0 : 0.75), tall ? 340 : 240) : this._full ? Math.min(w * 1.5, scr * 0.56) : Math.min(w * 1.15, scr * 0.45);
    this._h = Math.round(h); this.cv.style.height = this._h + "px";
    this._kick();
  }
  // Half width of the drawing: a tree keeps the proportions of a real tree (about 0.6 × its height) instead of
  // stretching to the card's width; walls and lines still use the full width.
  _kx(W, H) { return this.layout && this.layout.shape === "tree" ? Math.min(W * 0.45, H * 0.9 * 0.31) : W * 0.45; }
  _setRot(r) {
    const T = Math.PI * 2; this.s.rot = ((r % T) + T) % T;
    const el = this.shadowRoot.querySelector("#rot"); if (el) el.value = Math.round(this.s.rot * 180 / Math.PI);
    this._fills();
  }
  _setColor(c) { this.s.color = c; this._ui(); }
  // An effect applies to the whole tree at once (colours stay); new strokes use it too.
  _setFx(id) { this.s.fx = id; if (this.look && this.look.leds.some(l => l.fx !== id)) { this._snap(); this.look.leds.forEach(l => { l.fx = id; }); } this._ui(); }

  _toBoard(e) {
    const r = this.cv.getBoundingClientRect(), W = r.width, H = r.height;
    return { sx: ((e.clientX - r.left) - W / 2) / this._kx(W, H), sy: (H * 0.95 - (e.clientY - r.top)) / (H * 0.9) };
  }
  _touch(e) {
    if (!this.layout) return;
    const p = this._toBoard(e);
    this._kick();
    if (this.s.tool === "band") { this._applyToLeds(pickBand(this.layout.pts, p.sy, this.s.seg)); return; }
    this._applyToLeds(pick(this.layout.pts, this.s.rot, this.layout.hasZ, p.sx, p.sy, this.s.brush, true));   // front side only: turn the tree to reach the back
  }

  _fills() {
    const r = this.shadowRoot, pct = (el) => el ? ((el.value - el.min) / (el.max - el.min) * 100) + "%" : "0%";
    const set = (fillSel, inp) => { const f = r.querySelector(fillSel); if (f) f.style.setProperty("--p", pct(r.querySelector(inp))); };
    set("#rotf .fill", "#rot"); set("#brushf .fill", "#brush"); set("#spf .fill", "#sp");
    this._kick();
  }
  _ui() {
    const root = this.shadowRoot, s = this.s;
    const [cr, cg, cb] = s.color, lum = (0.2126 * cr + 0.7152 * cg + 0.0722 * cb) / 255;
    this.style.setProperty("--fc", `${cr | 0},${cg | 0},${cb | 0}`);
    this.style.setProperty("--fc-text", lum > 0.6 ? "#1a1a1a" : "#ffffff");
    const flat = this.layout && isFlat(this.layout.pts);
    root.querySelectorAll("[data-g]").forEach(b => { const f = GLOBAL_FX.find(x => x.id === b.dataset.g); b.style.display = f && f.flatOnly && !flat ? "none" : ""; });
    root.querySelectorAll("[data-tool]").forEach(b => b.classList.toggle("on", b.dataset.tool === s.tool));
    root.querySelectorAll("[data-fx]").forEach(b => b.classList.toggle("on", b.dataset.fx === s.fx));
    root.querySelectorAll("[data-g]").forEach(b => b.classList.toggle("on", b.dataset.g === this.look.global.fx));
    root.querySelectorAll(".sw").forEach(b => b.classList.toggle("on", b.dataset.hex === rgb2hex(s.color)));
    root.querySelector("#col").value = rgb2hex(s.color);
    root.querySelector("#segf").style.display = s.tool === "band" ? "" : "none";
    root.querySelectorAll("[data-seg]").forEach(b => b.classList.toggle("on", +b.dataset.seg === s.seg));
    root.querySelector("#rotf").style.display = this.layout && this.layout.hasZ && s.tool !== "band" ? "" : "none";
    root.querySelector("#brushf").style.display = s.tool === "band" ? "none" : "";
    if (this.look) { s.sp = this.look.global.sp || 1; root.querySelector("#sp").value = s.sp; }
    this._fills();
    const onTree = !this.config.inline && !this._full ? this._onTree() : "";
    if (onTree) root.querySelector("#hint").textContent = onTree; else root.querySelector("#hint").textContent = [this.t(s.tool), this.t(this.layout && this.layout.real ? "layout_real" : this.layout && this.layout.shape === "wall" ? "layout_wall" : this.layout && this.layout.shape === "line" ? "layout_line" : "layout_spiral")].filter(Boolean).join(" · ");
    root.querySelector("#rot").disabled = !(this.layout && this.layout.hasZ);
    const sel = root.querySelector("#entry");
    const ek = s.entries.map(e => e.entry_id).join() + "|" + s.idx;
    if (ek !== this._ek) { this._ek = ek; sel.style.display = s.entries.length > 1 ? "" : "none";
      sel.innerHTML = s.entries.map((e, i) => `<option value="${i}" ${i === s.idx ? "selected" : ""}>${esc(e.title)}</option>`).join(""); }
    const lk = JSON.stringify(((this.entry && this.entry.looks) || []).map(l => [l.id, l.name])) + (this.entry && this.entry.multi);
    if (lk !== this._lk) { this._lk = lk; this._renderLooks(); }
    root.querySelectorAll("#qlooks [data-look]").forEach(b => { const pl = this._playingLook(); b.classList.toggle("on", !!pl && pl.id === b.dataset.look); });
    this._renderMem();
    const n = ((this.entry && this.entry.looks) || []).length;
    root.querySelector("#looksum").textContent = n ? this.t("looks_n", { n }) : this.t("looks");
  }
  _need() { return movieSpec(this.look, this.layout.pts).N; }
  _renderMem() {
    const r = this.shadowRoot, e = this.entry; if (!e || !r.querySelector("#memline")) return;
    const st = e.storage, need = this._need();
    r.querySelector("#memdev").textContent = e.device && e.device.product ? (e.device.firmware ? this.t("device", { product: e.device.product, fw: e.device.firmware }) : e.device.product) + ` · ${e.leds} LEDs` : "";
    r.querySelector("#memlook").textContent = this.t("mem_need", { n: need, kind: this.t(need === 2 ? "kind_calm" : "kind_anim") });
    if (!st || !st.capacity) { r.querySelector("#memline").textContent = e.multi === false ? this.t("storage_one") : ""; r.querySelector(".membar").style.display = "none"; return; }
    const used = st.capacity - (st.free_frames ?? 0), pct = x => Math.max(0, Math.min(100, x / st.capacity * 100));
    r.querySelector(".membar").style.display = "";
    r.querySelector("#memfill").style.width = pct(used) + "%";
    const nd = r.querySelector("#memneed"); nd.style.left = pct(used) + "%"; nd.style.width = pct(need) + "%"; nd.classList.toggle("over", need > (st.free_frames ?? 0));
    r.querySelector("#memline").textContent = this.t("mem_line", { used: used.toLocaleString(this._hass && this._hass.language), cap: st.capacity.toLocaleString(this._hass && this._hass.language), slots: st.used, max: st.max });
    const mk = JSON.stringify(st.movies);
    if (mk !== this._mk) {
      this._mk = mk; const box = r.querySelector("#memlist"); box.innerHTML = "";
      (st.movies || []).slice(0, 8).forEach(m => {
        const d = document.createElement("div"); d.className = "look";
        d.innerHTML = `<span>${esc(m.name)}</span><span class="hint" style="flex:none">${esc(m.frames)}</span>` + (m.pine ? `<button data-del="${esc(m.id)}" title="${this.t("del_tip")}">${ic("mdi:delete-outline", "✕")}</button>` : `<span class="hint" style="flex:none;width:34px;text-align:center" title="${this.t("mem_other")}">${ic("mdi:lock-outline", "🔒")}</span>`);
        d.onclick = async ev => {
          const id = ev.target.closest("[data-del]")?.dataset.del; if (!id || !confirm(this.t("mem_del_q", { n: m.name }))) return;
          try { await this._hass.callWS({ type: "pine_card/movie_delete", entry_id: e.entry_id, movie_id: +id }); await this._refresh(); } catch (err) { this._say(err.message || String(err), true); }
        };
        box.appendChild(d);
      });
    }
  }
  async _refresh() {
    const e = this.entry; if (!e) return;
    try { const r = await this._hass.callWS({ type: "pine_card/info", entry_id: e.entry_id }); Object.assign(e, r.entries[0]); this._lk = null; this._ui(); this._applyVisibility(); } catch (err) { /* keep old data */ }
  }
  _renderLooks() {
    const box = this.shadowRoot.querySelector("#looks"), e = this.entry;
    box.innerHTML = "";
    const q = this.shadowRoot.querySelector("#qlooks");
    if (q) q.innerHTML = ((e && e.looks) || []).map(l => `<button class="chip" data-look="${esc(l.id)}">${ic("mdi:play", "▶")}<span>${esc(l.name)}</span></button>`).join("");
    ((e && e.looks) || []).forEach(l => {
      const d = document.createElement("div"); d.className = "look";
      d.innerHTML = `<span>${esc(l.name)}</span><button data-a="play" title="${this.t("play_tip")}">${ic("mdi:play", "▶")}</button><button data-a="edit" title="${this.t("edit_tip")}">${ic("mdi:pencil", "✎")}</button><button data-a="del" title="${this.t("del_tip")}">${ic("mdi:delete-outline", "✕")}</button>`;
      d.onclick = async ev => {
        const a = ev.target.closest("[data-a]")?.dataset.a; if (!a) return;
        if (a === "edit") { this.look = JSON.parse(JSON.stringify(l.data)); this.s.lookId = l.id; this.s.lookName = l.name; this.shadowRoot.querySelector("#lname").value = l.name; this._ui(); }
        if (a === "play" && e.multi === false) { this.look = JSON.parse(JSON.stringify(l.data)); this.s.lookName = l.name; await this._upload(l.id); return; }
        if (a === "play") { try { await this._hass.callWS({ type: "pine_card/look_play", entry_id: e.entry_id, look_id: l.id }); this._say(this.t("playing", { n: l.name })); } catch (err) { this._say(err.message || String(err), true); } }
        if (a === "del") { if (!confirm(this.t("del_q", { n: l.name }))) return; await this._hass.callWS({ type: "pine_card/look_delete", entry_id: e.entry_id, look_id: l.id }); e.looks = e.looks.filter(x => x.id !== l.id); this._ui(); }
      };
      box.appendChild(d);
    });
  }
  _render() { this._renderPresets(); this._ui(); }

  _renderPresets() {
    const root = this.shadowRoot, de = ((this._hass && this._hass.language) || "en").startsWith("de");
    const btn = (kind, p) => `<button class="pre" data-pre="${kind}:${p.id}" title="${p.name[de ? "de" : "en"]}"><span class="pg">${p.glyph}</span><span>${p.name[de ? "de" : "en"]}</span></button>`;
    const flat = this.layout && isFlat(this.layout.pts);
    const pics = root.querySelector("#pre_pics"); if (!pics) return;
    pics.style.display = flat ? "" : "none";
    root.querySelector("#pregrid_pics").innerHTML = flat ? PICTURES.map(p => btn("pic", p)).join("") : "";
    root.querySelector("#pregrid_sch").innerHTML = SCHEMES.map(p => btn("sch", p)).join("");
    const emo = root.querySelector("#pre_emoji"); emo.style.display = flat ? "" : "none";
    root.querySelector("#emofav").innerHTML = EMOJI_FAVORITES.map(e => `<button class="pre" data-emo="${e}" title="${e}">${e}</button>`).join("");
    const place = text => {
      const first = (typeof Intl !== "undefined" && Intl.Segmenter) ? ([...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text.trim())][0] || {}).segment : [...text.trim()][0];
      if (!first || !this.layout) return;
      const side = emojiSide(this.layout.pts), S = 192;
      const big = document.createElement("canvas"); big.width = big.height = S; const bc = big.getContext("2d");
      bc.font = `${Math.round(S * 0.78)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif`;
      bc.textAlign = "center"; bc.textBaseline = "middle"; bc.fillText(first, S / 2, S / 2 + S * 0.04);
      const small = document.createElement("canvas"); small.width = small.height = side; const sc = small.getContext("2d", { willReadFrequently: true });
      sc.imageSmoothingEnabled = true; sc.imageSmoothingQuality = "high"; sc.drawImage(big, 0, 0, side, side);
      this._snap();
      applyEmojiPixels(sc.getImageData(0, 0, side, side).data, side, this.layout.pts, this.look);
      this.look.global = { fx: "none", sp: 1 }; this.s.lookId = null;
      this._ui(); this._say(this.t("pre_done"));
    };
    root.querySelector("#emo_go").onclick = () => place(root.querySelector("#emo").value);
    root.querySelector("#emo").onkeydown = e => { if (e.key === "Enter") place(e.target.value); };
    root.querySelector("#emofav").onclick = e => { const b = e.target.closest("[data-emo]"); if (b) place(b.dataset.emo); };
    root.querySelector("#d_pre").onclick = e => {
      const b = e.target.closest("[data-pre]"); if (!b || !this.layout) return;
      const [kind, id] = b.dataset.pre.split(":");
      this._snap();
      if (kind === "pic") applyPicture(PICTURES.find(p => p.id === id), this.layout.pts, this.look);
      else applyScheme(SCHEMES.find(p => p.id === id), this.layout.pts, this.look);
      this.look.global = { fx: "none", sp: 1 }; this.s.lookId = null;
      this._ui(); this._say(this.t("pre_done"));
    };
  }

  async _upload(lookId) {
    const e = this.entry; if (!e || this.s.busy) return;
    this.s.busy = true; this._say(this.t("uploading"));
    try {
      const { N, fps } = movieSpec(this.look, this.layout.pts);
      const st = e.storage, mine = (e.looks || []).find(l => l.id === lookId), own = st && (st.movies || []).find(m => m.pine && (m.name === "Pine " + (this.s.lookName || "Editor") || (mine && m.id === mine.movie_id)));
      if (st && st.free_frames != null && N > st.free_frames + (own ? own.frames : 0)) { this._say(this.t("mem_full", { need: N, free: st.free_frames }), true); return; }
      const bytes = renderMovie(this.look, this.layout.pts, N);
      const r = await this._hass.callWS({ type: "pine_card/apply", entry_id: e.entry_id, name: this.s.lookName || "Editor",
        frames: toBase64(bytes), leds: this.look.n, frames_number: N, fps, look: this.look, ...(lookId ? { look_id: lookId } : {}) });
      this._say(this.t("done"));
      this._refresh();
      return r;
    } catch (err) { this._say(err.message || String(err), true); }
    finally { this.s.busy = false; }
  }
  async _save() {
    const e = this.entry; if (!e) return;
    const name = (this.s.lookName || "").trim();
    if (!name) { this._say(this.t("need_name"), true); return; }
    // Same name as the loaded look -> update; other name -> new look (never overwrite by accident)
    const cur = (e.looks || []).find(x => x.id === this.s.lookId);
    if (cur && cur.name.toLowerCase() !== name.toLowerCase()) this.s.lookId = null;
    const same = (e.looks || []).find(x => x.name.toLowerCase() === name.toLowerCase());
    if (same) this.s.lookId = same.id;
    const look = { name, data: JSON.parse(JSON.stringify(this.look)), ...(this.s.lookId ? { id: this.s.lookId } : {}) };
    try {
      const saved = await this._hass.callWS({ type: "pine_card/look_save", entry_id: e.entry_id, look });
      this.s.lookId = saved.id;
      await this._upload(saved.id);          // puts the movie on the tree so ▶ and automations can find it
      const r = await this._hass.callWS({ type: "pine_card/info", entry_id: e.entry_id });
      e.looks = r.entries[0].looks; this._ui();
    } catch (err) { this._say(err.message || String(err), true); }
  }

  // Draw only when something changed or the next movie frame is due (the movie runs at most at FPS = 12),
  // never while the card is off screen. A calm look is drawn once, then the loop sleeps until _kick().
  _kick() { this._dirty = true; if (!this._running && !this._stop && !this._offscreen) this._loop(); }
  _loop() {
    if (this._running) return; this._running = true; this._dirty = true; this._t0 = this._t0 || performance.now();
    const tick = now => {
      if (this._stop || this._offscreen || !this.isConnected) { this._running = false; return; }
      // Home Assistant can attach the card before the tree's data has arrived: wait instead of failing,
      // and never let one bad frame end the loop for good (the tree would stay dark until a reload).
      if (this.look && this.layout) {
        try {
          if (this._dirty) { this._spec = movieSpec(this.look, this.layout.pts); this._calm = isStatic(this.look); }
          const spec = this._spec, k = this._calm ? 0 : Math.floor((now - this._t0) / (1000 / spec.fps)) % spec.N;
          if (this._dirty || k !== this._lastK) { this._dirty = false; this._lastK = k; this._draw(k, spec.N); }
          if (this._calm && !this._dirty && !this._drag) { this._running = false; return; }
        } catch (e) { this._dirty = false; if (!this._loopErr) { this._loopErr = true; console.warn("pine-card: frame skipped", e); } }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  _draw(k, N = FRAMES) {
    const cv = this.cv, ctx = this.ctx; if (!cv || !this.layout || !this.look) return;
    // Size comes from _size() (ResizeObserver), not from a layout read on every frame.
    const dpr = window.devicePixelRatio || 1, w = this._w, h = this._h;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const W = cv.width, H = cv.height; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    // Tannen-Schatten
    ctx.fillStyle = "rgba(255,255,255,0.035)"; ctx.beginPath();
    const kx = this._kx(W, H);
    if (this.layout.shape === "tree") { ctx.moveTo(W / 2, H * 0.05); ctx.lineTo(W / 2 + kx * 1.03, H * 0.95); ctx.lineTo(W / 2 - kx * 1.03, H * 0.95); ctx.closePath(); }
    else ctx.rect(W * 0.04, H * 0.04, W * 0.92, H * 0.92);
    ctx.fill();
    if (this.s.tool === "band") {                     // segment boundaries, like guide lines on paper
      ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = Math.max(1, (window.devicePixelRatio || 1)); ctx.setLineDash([6, 6]);
      for (let b = 1; b < this.s.seg; b++) { const y = H * 0.95 - (b / this.s.seg) * H * 0.9; ctx.beginPath(); ctx.moveTo(W * 0.03, y); ctx.lineTo(W * 0.97, y); ctx.stroke(); }
      ctx.setLineDash([]);
    }
    const pts = this.layout.pts, hasZ = this.layout.hasZ, rot = this.s.rot;
    // Projection, depth order, radius and alpha only change with rotation, size or layout – never with the colours.
    const key = `${rot}|${W}|${H}`;
    if (this._drawKey !== key || this._drawPts !== pts) {
      const base = Math.max(2.2 * dpr, W / 120), order = [];
      for (let i = 0; i < pts.length; i++) { const p = project(pts[i], rot, hasZ); order.push([i, p]); }
      order.sort((a, b) => a[1].depth - b[1].depth);
      this._drawCache = order.map(([i, p]) => {
        const depthK = hasZ ? 0.55 + 0.45 * (p.depth * 0.5 + 0.5) : 1;
        return { i, x: W / 2 + p.sx * kx, y: H * 0.95 - p.sy * H * 0.9, rad: base * depthK,
                 a: hasZ ? (p.depth < -0.05 ? 0.38 : 0.95) : 0.95 };
      });
      this._drawKey = key; this._drawPts = pts;
    }
    ctx.globalCompositeOperation = "lighter";
    for (const d of this._drawCache) {
      const c = ledRGB(this.look, pts, d.i, k, N);
      ctx.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${0.20 * d.a})`; ctx.beginPath(); ctx.arc(d.x, d.y, d.rad * 2.6, 0, 6.2832); ctx.fill();
      ctx.fillStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${d.a})`; ctx.beginPath(); ctx.arc(d.x, d.y, d.rad, 0, 6.2832); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }
}
class PineCardEditor extends HTMLElement {
  setConfig(c) { this._config = c || {}; this._render(); }
  set hass(h) { this._hass = h; this._render(); }
  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = f => makeT(this._hass.language)("ed_" + f.name);
      this._form.addEventListener("value-changed", e => {
        const config = { ...e.detail.value };
        for (const k of Object.keys(config)) if (config[k] === "" || config[k] === undefined || ((k === "hide_when_offline" || k === "inline") && config[k] === false)) delete config[k];
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
      });
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.data = this._config;
    this._form.schema = [
      { name: "title", selector: { text: {} } },
      { name: "inline", selector: { boolean: {} } },
      { name: "hide_when_offline", selector: { boolean: {} } },
      { name: "offline_entity", selector: { entity: { domain: "light" } } },
    ];
  }
}
customElements.define("pine-card-editor", PineCardEditor);
PineCard.getConfigElement = () => document.createElement("pine-card-editor");
PineCard.getStubConfig = () => ({});
customElements.define("pine-card", PineCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: "pine-card", name: "Pine Card", description: "Design every LED of the tree" });
