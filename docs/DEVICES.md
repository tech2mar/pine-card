# Supported devices

Pine Card uses the **local HTTP API** that Twinkly devices expose on your network (`/xled/v1/...`). It never uses the Twinkly cloud.

| Device / firmware | Status | Notes |
| --- | --- | --- |
| Twinkly **Strings 400** (`TWS400STP`), firmware **2.8.18** (family F) | ✅ **Tested** | Multi-movie API, 400 RGB LEDs, no measured layout (spiral shown) |
| Other Twinkly devices that report `max_movies` in `/xled/v1/gestalt` (newer generation) | 🟡 **Expected to work** | Same API as the tested one; not tested on real hardware by the author |
| Older devices without `max_movies` | 🧪 **Experimental** | One animation only (`/led/movie/*`). Saved looks are kept in Home Assistant and re-sent when you press ▶. Not tested on real hardware – please report results |
| Walls, curtains, squares, straight strings | 🟡 **Supported as a shape** | Choose *Wall / curtain* (grid, LEDs per row, zig-zag) or *Line* in the integration options. A layout measured in the Twinkly app is used automatically and drawn flat |
| RGBW devices (4 bytes per LED) | ❌ Not yet | Setup refuses with a clear message when `led_profile` is not `RGB` – planned |
| WLED | ❌ Not yet | See [WLED.md](WLED.md) |

## How the model is detected
Setup reads `/xled/v1/gestalt` (no login needed): product code, LED count, firmware family, `led_profile`. If `max_movies` is present the device stores several movies; otherwise the single-movie path is used. The LED layout (`/xled/v1/led/layout/full`) decides between the measured layout and the spiral approximation. WLED devices are recognised (`/json/info`) and the setup says that they are not supported yet.

## Help us test
If you own another model, run setup and send a short report: product code, firmware, whether upload and play work, whether a measured layout is shown. Open an issue with that.

## Finding your device
Setup searches your home network (same subnet as Home Assistant) for Twinkly devices and lists them with name and address; tick the ones you want, one entry is created per device. The search sends one tiny UDP packet to each address (only when you open the setup, never in the background). If nothing is found (other VLAN, Docker network without host access) type the address instead.
If a device later gets a new address from your router (unplugged for the vacuum cleaner, DHCP lease changed), Home Assistant sees its DHCP request (host name `twinkly_*` / `twinkly-*`) and Pine Card moves the existing entry to the new address by itself. New devices are not offered this way; use *Add integration* so there is no second discovery card next to the Twinkly integration. A fixed address (DHCP reservation) in your router is still the most reliable.

## Presets
The card has a **Presets** section: 6 pictures (smiley, pulsing heart, twinkling star, Christmas tree, snowflake, gift) for walls and curtains, and 6 colour schemes (warm white, gold sparkle, icy, candy cane, rainbow, red & green) for every shape. A picture is fitted to the wall keeping its proportions and centred; the rest stays off. Presets fill the editor, so you can still change them before sending. Pictures without movement are uploaded as 2 frames, so they use almost no device memory (the memory view shows the need before upload).

**Emoji (walls and curtains):** type any emoji or tap one of 24 favourites. The card draws it with your browser's own emoji font, shrinks it to the wall and lights each LED in the matching colour (colours are lifted a little because LEDs glow instead of reflecting; transparent and black parts stay off). The look depends on your device's emoji font, and on small walls fine details blur. Emoji are still pictures without movement, so they use almost no device memory.

## Moving pictures (walls and curtains)
On a flat layout the *Whole tree/device* effects add **Slide** (the picture moves sideways and wraps around) and **Rise** (moves up). The speed buttons ×1–×4 set how many columns/rows it moves per step. A sliding picture needs only one frame per column (a 20-column wall = 20 frames), far less than the other effects (96 frames), so it fits easily into the device memory; combined with a per-LED effect such as twinkle it uses about 100 frames. Slide and Rise are hidden on trees and strings.

## Safety notes
- Every command of the card needs an administrator account.
- Looks and uploads are checked before they are stored or sent: LED count, colour range, known effects only, frame data size, frame count and speed. Names are cleaned and escaped everywhere they are shown.
- Only the host name or IP address is accepted as address (no paths, ports or credentials).
- The network search only runs when you open the setup. The DHCP follow-up only moves an entry that already exists, and only after the device at the new address answers with the same MAC address.
- Only movies made by Pine Card (name starts with "Pine ") can be deleted from the card.
