# WLED – plan

WLED is a good fit for the same card (individual LED colors on strips and trees), but it works differently from Twinkly:

| | Twinkly | WLED |
| --- | --- | --- |
| Stores animations on the device | yes (movies) | no (presets, effects) |
| Per-LED colors | upload a movie | JSON API (`/json/state`, `seg[].i`) or realtime UDP (DDP / DNRGB) |
| Layout | measured in the app (optional) | none – strip order only |

## Design
1. **Backend abstraction.** `TreeBackend` with `detect()`, `info()`, `layout()`, `show(frames, fps)`. Backends: `TwinklyBackend` (exists), `WledBackend` (new). Setup tries `/xled/v1/gestalt`, then `/json/info`, and picks the backend automatically.
2. **Static looks** (no effects) → one JSON call, stored on the device as a WLED preset. Runs without Home Assistant.
3. **Animated looks** → Home Assistant streams the rendered frames over UDP (DDP) at 12 fps while the look plays. Looks that need streaming stop when Home Assistant is down – the card says so.
4. **Layout** – WLED has none, so the card offers the spiral (trees) or a straight line / matrix (strips), chosen in the options.

## Open questions
- Presets vs. streaming for animated looks (device independence vs. smoothness).
- LED count limits for the JSON route (use chunking).

Not started. Tell me if you would like to test with your WLED device.
