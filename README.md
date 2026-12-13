<p align="center"><img src="custom_components/pine_card/brand/icon.png" width="96" alt="Pine Card"></p>

# Pine Card

**Design every single LED of a Twinkly tree – right inside Home Assistant.**

Pine Card shows your tree on screen. Tap or paint LEDs, pick a color and an effect for just those LEDs, and send the result to the tree. Save looks and play them from a button or an automation.

<p align="center"><img src="docs/img/selection.png" width="380" alt="Pine Card editor"></p>

## Features
- 🎨 **Pick a color, then paint** – like drawing a picture: paint with your finger, or use **Band** to color whole horizontal segments (2–12) with one tap – e.g. blue at the bottom, red at the top
- 🪣 **Fill** the whole tree in one tap, undo anytime
- 🎄 **A 3D tree you can rotate** (two fingers or the slider) – plus flat **wall / curtain** and **line** layouts
- 🌈 **Color per LED** – 12 swatches plus a free color picker
- ✨ **Effect per LED** – Calm, Breathe, Twinkle, Flicker, speed 1–4
- 🌊 **Whole-tree waves** – up, down or spinning around the tree
- 💾 **Looks** – save, edit, play (▶), delete; play from automations with `pine_card.play_look`. The card shows how many of the tree's movie slots and frames are used, so the controller's limited memory never surprises you
- 🧭 **Real LED positions** – uses the layout measured in the Twinkly app; if there is none, a spiral approximation is drawn
- 🌍 English and German (follows your Home Assistant language)
- 🔒 100 % local – talks to the tree on your network, no cloud, no account

📖 **User guide:** [English](docs/GUIDE.md) · [Deutsch](docs/ANLEITUNG.md)

## Install
### With HACS (custom repository)
1. HACS → ⋮ → **Custom repositories** → add this repository, category **Integration**.
2. Install **Pine Card**, restart Home Assistant.

### Manually
Copy `custom_components/pine_card` to `<config>/custom_components/` and restart.

## Set up
1. Give the tree a **fixed IP address** in your router.
2. **Settings → Devices & services → Add integration → Pine Card**, enter the IP address.
   - Not a tree? Open the integration's **Configure** and choose the shape: **Tree** (spiral), **Wall / curtain** (grid – set LEDs per row and zig-zag) or **Line**. If you measured the layout in the Twinkly app, the real positions are used automatically.
3. Add the card to a dashboard (Edit → Add card → search **Pine Card**, or in YAML):

```yaml
type: custom:pine-card
title: Living room tree      # optional
# entry_id: ...              # optional, only if you have several trees
# inline: true               # optional: edit inside the card instead of preview + full screen
# hide_when_offline: true    # optional, off by default (see below)
# offline_entity: light.tree # optional, the tree's light, see below
```
If no tree is set up yet, the card shows a short guide with a button to the setup.

**Preview and full screen.** In the dashboard the card shows a small preview of the tree. One finger scrolls the page as usual, and saved looks play with one tap. Tap the tree (or the pencil) to open the editor full screen, where you paint and rotate. ✕, Esc or the back gesture closes it. `inline: true` keeps everything inside the card, as before 0.3.2.

**Seasonal tree?** Optional, off by default. In the card editor (or YAML) switch on `hide_when_offline`: the card then disappears while the tree is not there (unplugged in summer) and returns by itself. Pick `offline_entity` (the tree's light, e.g. from the Twinkly integration) and the card only reads that entity's state, which Home Assistant pushes anyway – no polling, no extra network traffic, fine for a Raspberry Pi 3. Without `offline_entity` the tree is asked once when the card loads and again when the browser tab becomes visible, never on a timer. In the dashboard editor the card is always shown.

<p align="center"><img src="docs/img/onboarding.png" width="380" alt="Onboarding"></p>

## Using it
Everything you need most is on one phone screen: the tree, the colors, the effects and **Send to tree**. Rarely used things are folded away under **Presets** and **Looks**.

| Do this | To get this |
| --- | --- |
| Pick a color, then **Paint** (default) + tap or drag | Paints with the current color/effect right away |
| **Band** + tap | Colors a whole horizontal segment (choose 2, 3, 4, 6, 8 or 12 segments) |
| 🪣 **Fill** | Colors every LED |
| One finger on the tree | Works like a trackpad: selects or paints, nothing else moves – no scrolling, no sideways shift, no pull-to-refresh, no magnifier. To scroll the page, use two fingers up/down or swipe next to the tree |
| Two fingers sideways | Rotate the tree |
| Two fingers up/down | Scroll the page (also when the card fills the screen) |
| Slider under the tree | Rotate the tree to reach the back (LEDs behind are dimmed) |
| **×1 … ×4** | Effect speed |
| **Movement** / **Speed** / **Brush** | Movement of the whole look (still, up, down, spin), one speed for the whole look, brush size |
| **Send to tree** | Uploads the look and plays it |
| **Looks** → name + **Save** | Keeps the look; ▶ plays it later, even from an automation. A new name creates a new look, the same name updates it |

<p align="center"><img src="docs/img/looks.png" width="380" alt="Saved looks"></p>

Play a saved look from an automation:
```yaml
action: pine_card.play_look
data:
  entry_id: "<config entry id of the tree>"
  look_id: "<look id>"
```
(The ids are returned by the websocket command `pine_card/info`; a friendlier picker is planned.)

## Memory
Twinkly controllers have limited memory for animations (e.g. 55 slots and 3,382 frames on a Strings 400). A calm look needs 2 frames, an animated one 96. The card shows what is used, what the current look needs, and the biggest movies on the tree – and checks before uploading. See the [guide](docs/GUIDE.md#memory--why-it-matters).

<p align="center"><img src="docs/img/memory.png" width="340" alt="Memory on the tree"></p>

## Supported devices
See [docs/DEVICES.md](docs/DEVICES.md). Short version: tested on a Twinkly Strings 400 (TWS400STP, firmware 2.8.18). Other Twinkly models with the same local API should work; older models are supported in an experimental mode. WLED is [planned](docs/WLED.md).

## How it works
The card renders every LED's color × effect into a seamless 8-second loop (96 frames at 12 fps) and sends it to the integration. The integration logs in to the tree's local API and uploads it as a movie, then plays it. Calm looks are only 2 frames. Each saved look uses one of the tree's 55 movie slots; deleting a look frees its slot.

## Good to know
- Pine Card and the built-in Twinkly integration can run side by side. Logging in replaces the tree's access token, the other side logs in again by itself.
- Twinkly devices can hold 55 movies and a limited number of frames. Pine Card tells you when the tree is full.
- The tree must be reachable from Home Assistant (same network / VLAN).

## Changes

What changed in each version and why: [CHANGELOG.md](CHANGELOG.md).

## Development
```
node tests/core.test.mjs      # renderer
pip install pytest-homeassistant-custom-component && pytest
```
`tools/fake_twinkly.py` is a fake tree for tests. `tools/harness.html` runs the card without Home Assistant; `tools/touch_test.mjs`, `tools/bottom_test.mjs` and `tools/paint_test.mjs` check touch handling, painting, bands and the memory check in a headless Chromium/Edge (`PINE_BROWSER=/path/to/chrome`).

## Disclaimer
Not affiliated with, endorsed by or connected to Twinkly or LEDWORKS. "Twinkly" is a trademark of its owner. Use at your own risk; the project only uses the tree's local network interface.

MIT licensed.
