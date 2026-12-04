# Supported devices

Pine Card uses the **local HTTP API** that Twinkly devices expose on your network (`/xled/v1/...`). It never uses the Twinkly cloud.

| Device / firmware | Status | Notes |
| --- | --- | --- |
| Twinkly **Strings 400** (`TWS400STP`), firmware **2.8.18** (family F) | ✅ **Tested** | Multi-movie API, 400 RGB LEDs, no measured layout (spiral shown) |
| Other Twinkly devices that report `max_movies` in `/xled/v1/gestalt` (newer generation) | 🟡 **Expected to work** | Same API as the tested one; not tested on real hardware by the author |
| Older devices without `max_movies` | 🧪 **Experimental** | One animation only (`/led/movie/*`). Saved looks are kept in Home Assistant and re-sent when you press ▶. Not tested on real hardware – please report results |
| Walls, curtains, squares, straight strings | 🟡 **Supported as a shape** | Choose *Wall / curtain* (grid, LEDs per row, zig-zag) or *Line* in the integration options. A layout measured in the Twinkly app is used automatically and drawn flat |
| RGBW devices (4 bytes per LED) | ❌ Not yet | Detected value `led_profile` other than `RGB` – planned |
| WLED | ❌ Not yet | See [WLED.md](WLED.md) |

## How the model is detected
Setup reads `/xled/v1/gestalt` (no login needed): product code, LED count, firmware family, `led_profile`. If `max_movies` is present the device stores several movies; otherwise the single-movie path is used. The LED layout (`/xled/v1/led/layout/full`) decides between the measured layout and the spiral approximation. WLED devices are recognised (`/json/info`) and the setup says that they are not supported yet.

## Help us test
If you own another model, run setup and send a short report: product code, firmware, whether upload and play work, whether a measured layout is shown. Open an issue with that.
