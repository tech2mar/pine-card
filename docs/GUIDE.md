# Pine Card – user guide

## What you can do
- **Paint your tree like a picture.** Pick a color, then paint LEDs with your finger or mouse.
- **Color whole bands.** Split the tree into 2–12 horizontal segments and color each with one tap (e.g. blue at the bottom, gold in the middle, red at the top).
- **Give LEDs an effect.** Calm, Breathe, Twinkle or Flicker, speed ×1–×4 – per LED.
- **Waves over the whole tree.** Up, down or spinning around the tree.
- **Save looks** and play them later – from the card (▶) or from an automation (`pine_card.play_look`).
- **See the tree's memory** – how much is used, what a look needs, and which movies take the most space.

## Quick start
1. Give the tree a fixed IP address in your router.
2. Settings → Devices & services → Add integration → **Pine Card** → enter the IP.
3. Add the card: `type: custom:pine-card`.
4. Pick a color → paint → **Send to tree**.
5. Open **Looks**, enter a name, **Save**.

## The tools (top right)
| Tool | What it does |
| --- | --- |
| 🖌 **Paint** (default) | Paints with the current color and effect wherever you touch |
| ☰ **Band** | Choose the number of segments; a tap colors that whole segment all around the tree |
| ☝️ **Select** | Collect LEDs first, then change their color/effect. *All*, *None* and *Invert* appear here |

Below the tree: **colors**, **effect**, **speed**, then **Send to tree**, 🪣 **Fill** (whole tree) and ↩︎ **Undo**.

### Touch
- **One finger on the tree** paints/selects – the page does not move.
- **Two fingers sideways** rotate the tree. The slider below the tree does the same.
- **Two fingers up/down** scroll the page – handy when the card fills the whole screen. Swiping next to the tree (header, sliders, color row) scrolls too.

## Looks and automations
- **Save** stores the look in Home Assistant *and* puts it on the tree as a movie.
- A **new name** creates a new look; the **same name** updates it.
- ▶ plays it, ✎ loads it into the editor, 🗑 deletes it (and frees its memory on the tree).
- In automations use the action `pine_card.play_look` with the tree's config entry id and the look id.

## Memory – why it matters
Twinkly controllers have a fixed amount of memory for animations ("movies"):

| | Example: Twinkly Strings 400 |
| --- | --- |
| Movie slots | 55 |
| Memory | 3,382 frames (one frame = one color for every LED) |
| A **calm** Pine look | 2 frames |
| An **animated** Pine look | 96 frames (an 8-second loop at 12 fps) |

The built-in Twinkly effects and your own effects from the Twinkly app use the same memory. On a tree with many effects only a few hundred frames may be free.

Open **Memory on the tree** in the card to see:

<p align="center"><img src="img/memory.png" width="360" alt="Memory on the tree"></p>

- a bar: used memory, and (striped) what the current look would need – **red** if it does not fit,
- *x of y frames used · slots used*,
- the device model and firmware,
- the biggest movies on the tree.

**To free memory:** delete Pine looks you no longer need (🗑 in *Looks* or in the memory list – only movies made by Pine Card can be deleted there). Twinkly's own effects are marked with a lock; remove those in the Twinkly app. Or make a look calm – it needs just 2 frames.

The card checks the memory **before** uploading and tells you if a look does not fit.

## Supported devices
| Device | Status |
| --- | --- |
| Twinkly Strings 400 (TWS400STP), firmware 2.8.18 | ✅ Tested |
| Other Twinkly devices of the newer generation (they report `max_movies`) | 🟡 Should work – same local API |
| Older Twinkly devices (one animation only) | 🧪 Experimental – looks are kept in Home Assistant and re-sent on ▶ |
| Walls, curtains, squares, straight strings | 🟡 Choose the shape in the integration options (*Wall / curtain* or *Line*) |
| RGBW models | ❌ Not yet |
| WLED | ❌ Planned |

Details: [DEVICES.md](DEVICES.md).

## Troubleshooting
| Problem | Fix |
| --- | --- |
| "The tree does not answer" during setup | Same network/VLAN? Tree switched on? Use its IP, not the name |
| LEDs on screen don't match the real tree | No layout was measured: measure it in the Twinkly app, or adjust *turns* / *bottom first* in the options |
| "Not enough memory" | Delete old looks, remove effects in the Twinkly app, or use a calm look |
| The built-in Twinkly integration shows "unavailable" for a moment | Normal: both log in to the tree; it reconnects by itself |
