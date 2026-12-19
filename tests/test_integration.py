"""Integration tests with the Home Assistant test harness. The tree is replaced by FakeClient (network logic: tests/test_client.py)."""
import asyncio
import base64
from unittest.mock import patch

import pytest
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.pine_card.client import TwinklyError
from custom_components.pine_card.const import DOMAIN

N = 400


class FakeClient:
    instances = []

    def __init__(self, host, session):
        self.host, self.movies_, self.cur, self.next, self.mode, self.fail = host, [], None, 1, "off", False
        self.avail = 3000
        self.lock = asyncio.Lock()
        self.multi = True
        self.legacy_uploads = 0
        self.info = {"max_movies": 55, "movie_capacity": 3000, "product_code": "TWS400STP", "fw_family": "F", "led_profile": "RGB"}
        FakeClient.instances.append(self)

    def _chk(self):
        if self.fail:
            raise TwinklyError("tree is off")

    async def firmware(self):
        return "2.8.18"

    async def is_wled(self):
        return getattr(self, "wled", False)

    async def gestalt(self):
        self._chk()
        return {"device_name": "Tree", "number_of_led": N, "mac": f"mac-{self.host}", "product_code": "TWS400STP"}

    async def layout(self):
        self._chk()
        return {"source": "2d", "synthesized": True, "coordinates": [{"x": i / N, "y": 0, "z": 0} for i in range(N)]}

    async def movies(self):
        self._chk()
        if self.multi is False:
            raise TwinklyError("/movies: Code 1104")
        return {"movies": list(self.movies_), "available_frames": self.avail}

    async def delete_movie(self, mid):
        gone = [m for m in self.movies_ if m["id"] == mid]
        self.avail += sum(m.get("frames_number", 0) for m in gone)
        self.movies_ = [m for m in self.movies_ if m["id"] != mid]

    async def set_mode(self, mode):
        self.mode = mode

    async def current(self):
        self._chk()
        m = next((x for x in self.movies_ if x["id"] == self.cur), None) if self.mode == "movie" else None
        return {"mode": self.mode, "movie_id": m and m["id"], "unique_id": m and m["unique_id"], "name": m and m["name"]}

    async def play_movie(self, mid, uid=None):
        self.cur = mid
        self.mode = "movie"

    async def upload_movie(self, name, frames, leds, fn, fps, replace=None):
        self._chk()
        if len(frames) != leds * fn * 3:
            raise TwinklyError("Movie size does not match LED count × frames")
        if self.multi is False:
            self.legacy_uploads += 1
            return {"id": 0, "unique_id": None}
        old_id, old_uid = (replace or {}).get("movie_id"), (replace or {}).get("unique_id")
        replacing = [m for m in self.movies_ if m["name"] == name or
                     (old_id is not None and m["id"] == old_id and m.get("unique_id") == old_uid)]
        if len(self.movies_) - len(replacing) >= self.info.get("max_movies", 55):
            raise TwinklyError("The tree has no free movie slot left")
        free = self.avail + sum(m.get("frames_number", 0) for m in replacing)
        if free < fn:
            raise TwinklyError("Not enough memory on the tree")
        self.movies_ = [m for m in self.movies_ if m not in replacing]
        self.avail = free - fn
        m = {"id": self.next, "name": name, "unique_id": f"U{self.next}", "frames_number": fn}
        self.next += 1
        self.movies_.append(m)
        return {"id": m["id"], "unique_id": m["unique_id"]}


def lk(name="Look", **extra):
    """The bare design, as sent by the card with apply."""
    return {"name": name, "n": N, "leds": [{"c": [255, 170, 60], "fx": "none", "sp": 1} for _ in range(N)], "global": {"fx": "none", "sp": 1}, **extra}


def card_look(name="Look", **extra):
    """The exact envelope used by the card's _save(): {name, data, id?}."""
    design = lk(name, **extra)
    design.pop("name")
    look = {"name": name, "data": design}
    if "id" in design:
        look["id"] = design.pop("id")
    return look


def frames(n=N, k=2):
    return base64.b64encode(bytes([1, 2, 3]) * n * k).decode()


@pytest.fixture
async def setup(hass, hass_ws_client):
    FakeClient.instances.clear()
    with patch("custom_components.pine_card.TwinklyClient", FakeClient), patch("custom_components.pine_card.config_flow.TwinklyClient", FakeClient):
        entry = MockConfigEntry(domain=DOMAIN, data={"host": "1.2.3.4", "leds": N, "product": "TWS400STP"}, unique_id="mac-1.2.3.4", title="Tree")
        entry.add_to_hass(hass)
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
        ws = await hass_ws_client(hass)
        yield entry, ws, FakeClient.instances[-1]


async def call(ws, type_, **kw):
    await ws.send_json({"id": call.n, "type": f"pine_card/{type_}", **kw})
    call.n += 1
    return await ws.receive_json()
call.n = 1


async def test_info(setup):
    entry, ws, _ = setup
    r = await call(ws, "info")
    e = r["result"]["entries"][0]
    assert e["leds"] == N and len(e["layout"]["coordinates"]) == N and e["looks"] == [] and e["turns"] == 9 and e["bottom_first"] is True


async def test_info_fetches_the_tree_in_parallel(setup):
    entry, ws, fake = setup
    state = {"active": 0, "max": 0}
    for name in ("firmware", "movies", "current", "layout"):
        original = getattr(fake, name)

        async def wrapped(_orig=original):
            state["active"] += 1
            state["max"] = max(state["max"], state["active"])
            try:
                await asyncio.sleep(0.02)
                return await _orig()
            finally:
                state["active"] -= 1

        setattr(fake, name, wrapped)
    r = await call(ws, "info")
    assert r["success"] and state["max"] >= 2, state


async def test_info_reports_what_is_on_the_tree(setup):
    entry, ws, fake = setup
    e = (await call(ws, "info"))["result"]["entries"][0]
    assert e["current"]["mode"] == "off" and e["last"] is None
    look = lk("Glow")
    r = await call(ws, "apply", entry_id=entry.entry_id, name="Glow", frames=frames(), leds=N, frames_number=2, fps=1.0, look=look)
    assert r["success"], r
    e = (await call(ws, "info"))["result"]["entries"][0]
    assert e["current"]["mode"] == "movie" and e["current"]["movie_id"] == r["result"]["id"] and e["current"]["name"] == "Pine Glow"
    assert e["last"]["movie_id"] == r["result"]["id"] and e["last"]["name"] == "Glow" and len(e["last"]["look"]["leds"]) == N
    assert "name" not in e["last"]["look"]
    # a broken look is refused before anything goes to the tree
    bad = await call(ws, "apply", entry_id=entry.entry_id, name="X", frames=frames(), leds=N, frames_number=2, fps=1.0, look=lk("X", leds=[]))
    assert not bad["success"] and fake.next == 2
    # an upload without look keeps the last one
    await call(ws, "apply", entry_id=entry.entry_id, name="Y", frames=frames(), leds=N, frames_number=2, fps=1.0)
    assert (await call(ws, "info"))["result"]["entries"][0]["last"]["name"] == "Glow"


async def test_info_tree_offline(setup):
    entry, ws, fake = setup
    fake.fail = True
    e = (await call(ws, "info"))["result"]["entries"][0]
    assert e["layout"] is None and "off" in e["error"]


async def test_look_lifecycle(setup, hass):
    entry, ws, fake = setup
    a = (await call(ws, "look_save", entry_id=entry.entry_id, look=card_look("Alpha")))["result"]
    assert a["id"] and a["name"] == "Alpha" and len(a["data"]["leds"]) == N
    assert (await call(ws, "info"))["result"]["entries"][0]["looks"][0]["data"] == a["data"]
    assert (await call(ws, "look_save", entry_id=entry.entry_id, look=card_look("alpha")))["error"]["code"] == "duplicate_name"
    assert (await call(ws, "look_save", entry_id=entry.entry_id, look=card_look("  ")))["error"]["code"] == "invalid_name"
    assert (await call(ws, "look_save", entry_id=entry.entry_id, look=card_look("x" * 25)))["error"]["code"] == "invalid_name"
    assert "never" in (await call(ws, "look_play", entry_id=entry.entry_id, look_id=a["id"]))["error"]["message"]

    r = await call(ws, "apply", entry_id=entry.entry_id, name="Alpha", frames=frames(), leds=N, frames_number=2, fps=1.0, look_id=a["id"])
    assert r["success"] and [m["name"] for m in fake.movies_] == ["Pine Alpha"] and fake.mode == "movie"
    assert (await call(ws, "look_play", entry_id=entry.entry_id, look_id=a["id"]))["success"]

    # Rename -> the old movie disappears on the next upload
    b = (await call(ws, "look_save", entry_id=entry.entry_id, look=card_look("Beta", id=a["id"])))["result"]
    assert b["movie_id"] == r["result"]["id"]
    await call(ws, "apply", entry_id=entry.entry_id, name="Beta", frames=frames(), leds=N, frames_number=2, fps=1.0, look_id=a["id"])
    assert [m["name"] for m in fake.movies_] == ["Pine Beta"]

    # Movie deleted on the tree by hand -> clear message
    fake.movies_.clear()
    assert "again" in (await call(ws, "look_play", entry_id=entry.entry_id, look_id=a["id"]))["error"]["message"]

    # Service for automations
    await call(ws, "apply", entry_id=entry.entry_id, name="Beta", frames=frames(), leds=N, frames_number=2, fps=1.0, look_id=a["id"])
    fake.cur = None
    await hass.services.async_call(DOMAIN, "play_look", {"entry_id": entry.entry_id, "look_id": a["id"]}, blocking=True)
    assert fake.cur is not None

    # Deleting removes the movie from the tree
    assert (await call(ws, "look_delete", entry_id=entry.entry_id, look_id=a["id"]))["success"]
    assert fake.movies_ == [] and (await call(ws, "info"))["result"]["entries"][0]["looks"] == []


@pytest.mark.parametrize("kw,text", [
    ({"frames": frames(399)}, "Frame data"),
    ({"frames": "@@@@"}, None),
    ({"entry_id": "nope"}, "not set up"),
])
async def test_apply_errors(setup, kw, text):
    entry, ws, _ = setup
    args = dict(entry_id=entry.entry_id, name="X", frames=frames(), leds=N, frames_number=2, fps=1.0) | kw
    r = await call(ws, "apply", **args)
    assert not r["success"]
    if text:
        assert text in r["error"]["message"]


async def test_apply_storage_and_slots(setup):
    entry, ws, fake = setup
    fake.avail = 1
    assert "memory" in (await call(ws, "apply", entry_id=entry.entry_id, name="G", frames=frames(), leds=N, frames_number=2, fps=1.0))["error"]["message"]
    fake.avail = 3000
    fake.movies_ = [{"id": 100 + i, "name": f"F{i}", "unique_id": f"x{i}"} for i in range(55)]
    assert "slot" in (await call(ws, "apply", entry_id=entry.entry_id, name="V", frames=frames(), leds=N, frames_number=2, fps=1.0))["error"]["message"]


async def test_device_max_movies_controls_upload_limit(setup):
    entry, ws, fake = setup
    fake.movies_ = [{"id": 1, "name": "Existing", "unique_id": "u", "frames_number": 2}]
    fake.info["max_movies"] = 1
    full = await call(ws, "apply", entry_id=entry.entry_id, name="New", frames=frames(),
                      leds=N, frames_number=2, fps=1.0)
    assert not full["success"] and "slot" in full["error"]["message"] and len(fake.movies_) == 1
    fake.info["max_movies"] = 56
    fake.movies_ = [{"id": i, "name": f"F{i}", "unique_id": f"u{i}", "frames_number": 0} for i in range(55)]
    assert (await call(ws, "info"))["result"]["entries"][0]["storage"]["max"] == 56
    accepted = await call(ws, "apply", entry_id=entry.entry_id, name="New", frames=frames(),
                          leds=N, frames_number=2, fps=1.0)
    assert accepted["success"] and len(fake.movies_) == 56


async def test_tree_offline_on_apply(setup):
    entry, ws, fake = setup
    fake.fail = True
    r = await call(ws, "apply", entry_id=entry.entry_id, name="X", frames=frames(), leds=N, frames_number=2, fps=1.0)
    assert not r["success"]


async def test_failed_replacement_keeps_previous_movie(setup):
    entry, ws, fake = setup
    saved = (await call(ws, "look_save", entry_id=entry.entry_id, look=card_look("Keep")))["result"]
    first = await call(ws, "apply", entry_id=entry.entry_id, name="Keep", frames=frames(),
                       leds=N, frames_number=2, fps=1.0, look_id=saved["id"])
    assert first["success"]
    fake.avail = 0  # replacing frees two frames, but the new version needs three
    failed = await call(ws, "apply", entry_id=entry.entry_id, name="Keep", frames=frames(k=3),
                        leds=N, frames_number=3, fps=1.0, look_id=saved["id"])
    assert not failed["success"] and "memory" in failed["error"]["message"]
    assert [m["id"] for m in fake.movies_] == [first["result"]["id"]]
    assert (await call(ws, "look_play", entry_id=entry.entry_id, look_id=saved["id"]))["success"]


async def test_non_admin_rejected(hass, hass_ws_client, hass_admin_user, hass_read_only_access_token):
    await async_setup_component(hass, DOMAIN, {})
    ws = await hass_ws_client(hass, hass_read_only_access_token)
    r = await call(ws, "info")
    assert not r["success"] and r["error"]["code"] == "unauthorized"


async def test_config_flow(hass):
    FakeClient.instances.clear()
    with patch("custom_components.pine_card.TwinklyClient", FakeClient), patch("custom_components.pine_card.config_flow.TwinklyClient", FakeClient), \
            patch("custom_components.pine_card.config_flow.async_scan", return_value={}):
        r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
        assert r["type"] == "form" and r["step_id"] == "manual"
        r = await hass.config_entries.flow.async_configure(r["flow_id"], {"host": " 9.9.9.9 "})
        assert r["type"] == "create_entry" and r["data"]["host"] == "9.9.9.9" and r["data"]["leds"] == N and r["title"] == "Tree"
        r2 = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
        r2 = await hass.config_entries.flow.async_configure(r2["flow_id"], {"host": "9.9.9.9"})
        assert r2["type"] == "abort" and r2["reason"] == "already_configured"


async def test_config_flow_unreachable(hass):
    class Down(FakeClient):
        async def gestalt(self):
            raise TwinklyError("gone")
    with patch("custom_components.pine_card.config_flow.TwinklyClient", Down), patch("custom_components.pine_card.config_flow.async_scan", return_value={}):
        r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
        r = await hass.config_entries.flow.async_configure(r["flow_id"], {"host": "9.9.9.9"})
        assert r["type"] == "form" and r["errors"] == {"base": "cannot_connect"}


async def test_options_reach_card(setup, hass):
    entry, ws, _ = setup
    r = await hass.config_entries.options.async_init(entry.entry_id)
    r = await hass.config_entries.options.async_configure(r["flow_id"], {"shape": "wall", "turns": 12.5, "columns": 20, "serpentine": False, "bottom_first": False})
    assert r["type"] == "create_entry"
    await hass.async_block_till_done()
    e = (await call(ws, "info"))["result"]["entries"][0]
    assert e["turns"] == 12.5 and e["bottom_first"] is False and e["shape"] == "wall" and e["columns"] == 20 and e["serpentine"] is False


async def test_unload(setup, hass):
    entry, ws, _ = setup
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert "unique" not in hass.data[DOMAIN]["clients"] and entry.entry_id not in hass.data[DOMAIN]["clients"]


async def test_removing_the_entry_frees_looks_and_movies(setup, hass):
    entry, ws, fake = setup
    saved = (await call(ws, "look_save", entry_id=entry.entry_id, look=card_look("Orphan")))["result"]
    r = await call(ws, "apply", entry_id=entry.entry_id, name="Orphan", frames=frames(),
                    leds=N, frames_number=2, fps=1.0, look_id=saved["id"])
    assert r["success"] and fake.movies_
    with patch("custom_components.pine_card.TwinklyClient", return_value=fake):  # the removal talks to the same tree
        assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    stored = hass.data[DOMAIN]["data"]
    assert entry.entry_id not in stored["looks"] and entry.entry_id not in stored.get("last", {})
    assert fake.movies_ == []


async def test_removing_an_unreachable_entry_still_forgets_the_looks(setup, hass):
    entry, ws, fake = setup
    assert (await call(ws, "look_save", entry_id=entry.entry_id, look=card_look("Gone")))["success"]
    fake.fail = True
    assert await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.entry_id not in hass.data[DOMAIN]["data"]["looks"]


async def test_look_save_needs_a_tree_that_is_set_up(setup, hass):
    entry, ws, _ = setup
    r = await call(ws, "look_save", entry_id="nope", look=card_look("Nowhere"))
    assert r["error"]["code"] == "unknown_entry" and "nope" not in hass.data[DOMAIN]["data"]["looks"]


async def test_play_look_service_reports_a_clear_error(setup, hass):
    from homeassistant.exceptions import HomeAssistantError
    from homeassistant.helpers.service import async_get_all_descriptions
    entry, ws, fake = setup
    with pytest.raises(HomeAssistantError, match="not set up"):
        await hass.services.async_call(DOMAIN, "play_look", {"entry_id": "nope", "look_id": "x"}, blocking=True)
    with pytest.raises(HomeAssistantError, match="Look not found"):
        await hass.services.async_call(DOMAIN, "play_look", {"entry_id": entry.entry_id, "look_id": "x"}, blocking=True)
    fields = (await async_get_all_descriptions(hass))[DOMAIN]["play_look"]["fields"]
    assert fields["entry_id"]["selector"] == {"config_entry": {"integration": "pine_card"}}


async def test_config_flow_rgbw_gets_clear_message(hass):
    class RGBW(FakeClient):
        async def gestalt(self):
            return {**await super().gestalt(), "led_profile": "RGBW"}
    with patch("custom_components.pine_card.config_flow.TwinklyClient", RGBW), patch("custom_components.pine_card.config_flow.async_scan", return_value={}):
        r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
        r = await hass.config_entries.flow.async_configure(r["flow_id"], {"host": "5.5.5.5"})
        assert r["errors"] == {"base": "rgbw_not_yet"}


async def test_config_flow_wled_gets_clear_message(hass):
    class W(FakeClient):
        wled = True
        async def gestalt(self):
            raise TwinklyError("not a Twinkly")
    with patch("custom_components.pine_card.config_flow.TwinklyClient", W), patch("custom_components.pine_card.config_flow.async_scan", return_value={}):
        r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
        r = await hass.config_entries.flow.async_configure(r["flow_id"], {"host": "5.5.5.5"})
        assert r["errors"] == {"base": "wled_not_yet"}


async def test_setup_retries_when_tree_is_off(hass):
    class Down(FakeClient):
        async def gestalt(self):
            raise TwinklyError("off")
    with patch("custom_components.pine_card.TwinklyClient", Down):
        entry = MockConfigEntry(domain=DOMAIN, data={"host": "1.1.1.1", "leds": N}, unique_id="x")
        entry.add_to_hass(hass)
        assert not await hass.config_entries.async_setup(entry.entry_id)
        from homeassistant.config_entries import ConfigEntryState
        assert entry.state is ConfigEntryState.SETUP_RETRY


async def test_legacy_model_reports_single_movie(setup):
    entry, ws, fake = setup
    fake.multi = False
    # in this test FakeClient is the same object as in the entry
    e = (await call(ws, "info"))["result"]["entries"][0]
    assert e["multi"] is False
    a = (await call(ws, "look_save", entry_id=entry.entry_id, look=card_look("Alt")))["result"]
    r = await call(ws, "look_play", entry_id=entry.entry_id, look_id=a["id"])
    assert "only one movie" in r["error"]["message"]


async def test_legacy_saved_look_can_be_sent_twice(setup):
    entry, ws, fake = setup
    fake.multi = False
    saved = (await call(ws, "look_save", entry_id=entry.entry_id, look=card_look("Alt")))["result"]
    for _ in range(2):
        r = await call(ws, "apply", entry_id=entry.entry_id, name="Alt", frames=frames(),
                       leds=N, frames_number=2, fps=1.0, look_id=saved["id"])
        assert r["success"], r
    assert fake.legacy_uploads == 2 and fake.movies_ == []


async def test_info_reports_storage(setup):
    entry, ws, fake = setup
    fake.movies_ = [{"id": 1, "name": "Glow", "unique_id": "u", "frames_number": 1440}, {"id": 2, "name": "Pine A", "unique_id": "v", "frames_number": 96}]
    fake.avail = 1234
    e = (await call(ws, "info"))["result"]["entries"][0]
    st = e["storage"]
    assert st["used"] == 2 and st["max"] == 55 and st["free_frames"] == 1234 and st["capacity"] == 3000
    assert [m["name"] for m in st["movies"]] == ["Glow", "Pine A"] and st["movies"][1]["pine"] and not st["movies"][0]["pine"]
    assert e["device"] == {"product": "TWS400STP", "fw_family": "F", "led_profile": "RGB", "firmware": "2.8.18"}
    assert e["shape"] == "tree"


async def test_movie_delete_only_pine_movies(setup):
    entry, ws, fake = setup
    fake.movies_ = [{"id": 1, "name": "Glow", "unique_id": "u", "frames_number": 1440}, {"id": 2, "name": "Pine A", "unique_id": "v", "frames_number": 96}]
    r = await call(ws, "movie_delete", entry_id=entry.entry_id, movie_id=1)
    assert not r["success"] and "Twinkly app" in r["error"]["message"]
    assert (await call(ws, "movie_delete", entry_id=entry.entry_id, movie_id=2))["success"]
    assert [m["name"] for m in fake.movies_] == ["Glow"]
    assert "not found" in (await call(ws, "movie_delete", entry_id=entry.entry_id, movie_id=99))["error"]["message"]


# --- auto discovery (scan, ticking several devices, DHCP address follow-up) ---

class Named(FakeClient):
    """Gestalt with a real-looking MAC per host so that unique ids match DHCP's spelling."""
    async def gestalt(self):
        self._chk()
        last = int(self.host.split(".")[-1])
        return {"device_name": f"Twinkly {last}", "number_of_led": N, "mac": f"AA:BB:CC:DD:EE:{last:02X}", "product_code": "TWS400STP"}


PATCH_CLIENT = ("custom_components.pine_card.config_flow.TwinklyClient", "custom_components.pine_card.TwinklyClient")


async def test_scan_results_can_be_ticked_and_each_becomes_an_entry(hass):
    found = {"10.0.0.11": "Twinkly_AAA", "10.0.0.12": "Twinkly_BBB", "10.0.0.13": "Twinkly_CCC"}
    with patch(PATCH_CLIENT[0], Named), patch(PATCH_CLIENT[1], Named), patch("custom_components.pine_card.config_flow.async_scan", return_value=found):
        r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
        assert r["type"] == "form" and r["step_id"] == "pick"
        r = await hass.config_entries.flow.async_configure(r["flow_id"], {"devices": ["10.0.0.11", "10.0.0.13"]})
        assert r["type"] == "create_entry" and r["data"]["host"] == "10.0.0.11"
        await hass.async_block_till_done()
    hosts = sorted(e.data["host"] for e in hass.config_entries.async_entries(DOMAIN))
    assert hosts == ["10.0.0.11", "10.0.0.13"]  # the 12 was not ticked


async def test_scan_hides_devices_that_are_already_set_up(hass):
    MockConfigEntry(domain=DOMAIN, data={"host": "10.0.0.11"}, unique_id="aa:bb:cc:dd:ee:0b").add_to_hass(hass)
    with patch("custom_components.pine_card.config_flow.async_scan", return_value={"10.0.0.11": "old", "10.0.0.12": "new"}):
        r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    assert r["step_id"] == "pick"
    opts = [o["value"] for o in r["data_schema"].schema["devices"].config["options"]]
    assert opts == ["10.0.0.12"]


async def test_pick_needs_a_choice_and_accepts_a_typed_address(hass):
    with patch(PATCH_CLIENT[0], Named), patch(PATCH_CLIENT[1], Named), patch("custom_components.pine_card.config_flow.async_scan", return_value={"10.0.0.11": "x"}):
        r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
        r = await hass.config_entries.flow.async_configure(r["flow_id"], {"devices": []})
        assert r["type"] == "form" and r["errors"] == {"base": "nothing_chosen"}
        r = await hass.config_entries.flow.async_configure(r["flow_id"], {"devices": [], "host": "10.0.0.77"})
        assert r["type"] == "create_entry" and r["data"]["host"] == "10.0.0.77"


async def test_dhcp_moves_a_known_tree_to_its_new_address(hass):
    from homeassistant.helpers.service_info.dhcp import DhcpServiceInfo
    e = MockConfigEntry(domain=DOMAIN, data={"host": "10.0.0.11"}, unique_id="AA:BB:CC:DD:EE:0B")  # older spelling
    e.add_to_hass(hass)
    class Same(FakeClient):
        async def gestalt(self):
            return {"device_name": "Tree", "number_of_led": N, "mac": "AA:BB:CC:DD:EE:0B"}
    with patch("custom_components.pine_card.config_flow.TwinklyClient", Same), \
            patch.object(type(hass.config_entries), "async_schedule_reload") as reload_:
        r = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": "dhcp"}, data=DhcpServiceInfo(ip="10.0.0.99", hostname="twinkly_123456", macaddress="aabbccddee0b"))
    assert r["type"] == "abort" and r["reason"] == "already_configured"
    assert e.data["host"] == "10.0.0.99" and e.unique_id == "aa:bb:cc:dd:ee:0b"
    reload_.assert_called_once_with(e.entry_id)


async def test_dhcp_ignores_unknown_devices_quietly(hass):
    from homeassistant.helpers.service_info.dhcp import DhcpServiceInfo
    r = await hass.config_entries.flow.async_init(
        DOMAIN, context={"source": "dhcp"}, data=DhcpServiceInfo(ip="10.0.0.5", hostname="twinkly_1", macaddress="112233445566"))
    assert r["type"] == "abort" and r["reason"] == "not_configured"
    assert not hass.config_entries.async_entries(DOMAIN)


# --- hardening: nothing malformed is stored, uploaded or followed ---

@pytest.mark.parametrize("mutate,code", [
    (lambda l: l.update(leds=l["leds"][:10]), "invalid_look"),                                   # wrong LED count
    (lambda l: l["leds"][0].update(c=[300, 0, 0]), "invalid_look"),                              # colour out of range
    (lambda l: l["leds"][0].update(c=[1, 2]), "invalid_look"),
    (lambda l: l["leds"][0].update(fx="<img src=x onerror=alert(1)>"), "invalid_look"),          # unknown effect
    (lambda l: l["leds"][0].update(fx=[]), "invalid_look"),                                     # unhashable effect
    (lambda l: l["leds"].__setitem__(0, 1), "invalid_look"),                                    # LED entry is not an object
    (lambda l: l.update(**{"global": {"fx": "explode", "sp": 1}}), "invalid_look"),
    (lambda l: l.update(**{"global": [1]}), "invalid_look"),
    (lambda l: l["leds"][0].update(sp=99), "invalid_look"),
])
async def test_look_save_rejects_malformed_looks(setup, mutate, code):
    entry, ws, _ = setup
    look = lk("Bad")
    mutate(look)
    look.pop("name")
    assert (await call(ws, "look_save", entry_id=entry.entry_id, look={"name": "Bad", "data": look}))["error"]["code"] == code
    assert (await call(ws, "info"))["result"]["entries"][0]["looks"] == []


async def test_look_save_keeps_only_known_fields_and_cleans_the_name(setup):
    entry, ws, _ = setup
    look = card_look("Cl\x00ean", junk={"a": 1}, **{"global": {"fx": "slide", "sp": 2}})
    look["junk"] = {"also": "ignored"}
    saved = (await call(ws, "look_save", entry_id=entry.entry_id, look=look))["result"]
    assert saved["name"] == "Clean" and "junk" not in saved and "junk" not in saved["data"]
    assert saved["data"]["global"] == {"fx": "slide", "sp": 2}


@pytest.mark.parametrize("bad_id", [None, 7, [], {}, "client-chosen"])
async def test_look_save_ignores_invalid_ids_and_client_movie_metadata(setup, bad_id):
    entry, ws, _ = setup
    look = card_look("Safe")
    look.update(id=bad_id, movie_id=99, unique_id="forged")
    saved = (await call(ws, "look_save", entry_id=entry.entry_id, look=look))["result"]
    assert isinstance(saved["id"], str) and saved["id"] != bad_id
    assert "movie_id" not in saved and "unique_id" not in saved


@pytest.mark.parametrize("kw", [
    {"leds": N + 1},                      # not this device's LED count
    {"frames_number": 3},                 # data does not match LEDs x frames x 3
    {"fps": 0.0}, {"fps": 500.0},
    {"frames_number": 5000},
])
async def test_apply_rejects_inconsistent_uploads(setup, kw):
    entry, ws, fake = setup
    args = dict(entry_id=entry.entry_id, name="X", frames=frames(), leds=N, frames_number=2, fps=1.0) | kw
    assert not (await call(ws, "apply", **args))["success"]
    assert fake.movies_ == []


@pytest.mark.parametrize("host", ["10.0.0.1/evil", "evil.com#x", "a b", "user@host", "http://x", "", "-bad.com", "x" * 300])
async def test_config_flow_rejects_odd_hosts(hass, host):
    with patch("custom_components.pine_card.config_flow.TwinklyClient", FakeClient), patch("custom_components.pine_card.config_flow.async_scan", return_value={}):
        r = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
        r = await hass.config_entries.flow.async_configure(r["flow_id"], {"host": host})
    assert r["type"] == "form" and r["errors"] == {"base": "invalid_host"}


@pytest.mark.parametrize("host", ["192.168.1.40", "twinkly-tree.local", "fe80::1", "tree"])
def test_valid_hosts_are_accepted(host):
    from custom_components.pine_card.config_flow import _valid_host
    assert _valid_host(host)


async def test_dhcp_does_not_follow_a_different_device(hass):
    from homeassistant.helpers.service_info.dhcp import DhcpServiceInfo

    class Other(FakeClient):
        async def gestalt(self):
            return {"device_name": "Not ours", "number_of_led": N, "mac": "11:22:33:44:55:66"}
    e = MockConfigEntry(domain=DOMAIN, data={"host": "10.0.0.11"}, unique_id="aa:bb:cc:dd:ee:0b")
    e.add_to_hass(hass)
    with patch("custom_components.pine_card.config_flow.TwinklyClient", Other):
        r = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": "dhcp"}, data=DhcpServiceInfo(ip="10.0.0.66", hostname="twinkly_x", macaddress="aabbccddee0b"))
    assert r["type"] == "abort" and r["reason"] == "cannot_connect" and e.data["host"] == "10.0.0.11"


async def test_dhcp_gives_up_quietly_when_the_new_address_never_answers(hass):
    from homeassistant.helpers.service_info.dhcp import DhcpServiceInfo

    class Down(FakeClient):
        async def gestalt(self):
            raise TwinklyError("not yet")
        async def is_wled(self):
            return False
    e = MockConfigEntry(domain=DOMAIN, data={"host": "10.0.0.11"}, unique_id="aa:bb:cc:dd:ee:0b")
    e.add_to_hass(hass)
    with patch("custom_components.pine_card.config_flow.TwinklyClient", Down), patch("custom_components.pine_card.config_flow.asyncio.sleep", return_value=None) as nap:
        r = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": "dhcp"}, data=DhcpServiceInfo(ip="10.0.0.66", hostname="twinkly_x", macaddress="aabbccddee0b"))
    assert r["reason"] == "cannot_connect" and e.data["host"] == "10.0.0.11" and nap.call_count == 5
