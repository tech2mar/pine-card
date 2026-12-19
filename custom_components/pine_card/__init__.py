"""Pine Card – design every LED of a Twinkly tree."""
from __future__ import annotations

import asyncio
import base64
import logging
import uuid
from pathlib import Path

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import ConfigEntryNotReady, HomeAssistantError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.storage import Store

from .client import TwinklyClient, TwinklyError
from .const import (
    CARD_URL,
    CONF_BOTTOM_FIRST,
    CONF_COLUMNS,
    CONF_HOST,
    CONF_SERPENTINE,
    CONF_SHAPE,
    CONF_TURNS,
    DEFAULT_TURNS,
    DOMAIN,
    MOVIE_PREFIX,
    STORE_KEY,
    STORE_VERSION,
)

_LOGGER = logging.getLogger(__name__)
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
VERSION = "0.4.4"
FX_IDS = {"none", "breathe", "twinkle", "flicker"}
GLOBAL_FX_IDS = {"none", "up", "down", "spin", "slide", "rise"}
MAX_LEDS = 2000
MAX_FRAMES = 2000
MAX_LOOKS = 200


def _bad(msg: str) -> ValueError:
    return ValueError(msg)


def _clean_look(look: dict, leds_expected: int) -> dict:
    """Keep only the design itself and reject malformed values with a controlled error."""
    if not isinstance(look, dict):
        raise _bad("Look must be an object")
    items = look.get("leds")
    if not isinstance(items, list) or not 1 <= len(items) <= MAX_LEDS or (leds_expected and len(items) != leds_expected):
        raise _bad("Look has the wrong number of LEDs")
    def number(value):
        return isinstance(value, (int, float)) and not isinstance(value, bool)

    out = []
    for l in items:
        if not isinstance(l, dict):
            raise _bad("LED entries must be objects")
        c, fx, sp = l.get("c"), l.get("fx", "none"), l.get("sp", 1)
        if not (isinstance(c, list) and len(c) == 3 and all(number(v) and 0 <= v <= 255 for v in c)):
            raise _bad("Invalid LED colour")
        if not isinstance(fx, str) or fx not in FX_IDS or not number(sp) or not 0 < sp <= 8:
            raise _bad("Invalid LED effect")
        out.append({"c": [round(v) for v in c], "fx": fx, "sp": sp})
    g = look.get("global", {})
    if g is None:
        g = {}
    if not isinstance(g, dict):
        raise _bad("Global effect must be an object")
    gfx, gsp = g.get("fx", "none"), g.get("sp", 1)
    if not isinstance(gfx, str) or gfx not in GLOBAL_FX_IDS or not number(gsp) or not 0 < gsp <= 8:
        raise _bad("Invalid global effect")
    return {"n": len(out), "leds": out, "global": {"fx": gfx, "sp": gsp}}


def _check_upload(raw: bytes, leds: int, frames: int, fps: float, leds_expected: int) -> None:
    if not 1 <= leds <= MAX_LEDS or (leds_expected and leds != leds_expected):
        raise _bad("Wrong number of LEDs for this device")
    if not 1 <= frames <= MAX_FRAMES or not 0.1 <= fps <= 60:
        raise _bad("Invalid frame count or speed")
    if len(raw) != leds * frames * 3:
        raise _bad("Frame data does not match LEDs x frames x 3")


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    hass.data.setdefault(DOMAIN, {"clients": {}, "store": Store(hass, STORE_VERSION, STORE_KEY), "data": None})
    www = Path(__file__).parent / "www"
    await hass.http.async_register_static_paths([StaticPathConfig(CARD_URL, str(www), cache_headers=False)])
    add_extra_js_url(hass, f"{CARD_URL}/pine-card.js?v={VERSION}", es5=False)
    websocket_api.async_register_command(hass, ws_info)
    websocket_api.async_register_command(hass, ws_apply)
    websocket_api.async_register_command(hass, ws_look_save)
    websocket_api.async_register_command(hass, ws_look_delete)
    websocket_api.async_register_command(hass, ws_look_play)
    websocket_api.async_register_command(hass, ws_movie_delete)

    async def play_look(call: ServiceCall) -> None:
        try:
            await _play(hass, call.data["entry_id"], call.data["look_id"])
        except TwinklyError as err:   # a clear message in the automation instead of an error trace
            raise HomeAssistantError(str(err)) from err

    hass.services.async_register(DOMAIN, "play_look", play_look, vol.Schema({
        vol.Required("entry_id"): str, vol.Required("look_id"): str}))
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    client = TwinklyClient(entry.data[CONF_HOST], async_get_clientsession(hass))
    try:
        await client.gestalt()                       # detects whether the device can store several movies
    except TwinklyError as err:
        raise ConfigEntryNotReady(str(err)) from err
    hass.data[DOMAIN]["clients"][entry.entry_id] = client
    entry.async_on_unload(entry.add_update_listener(lambda h, e: h.config_entries.async_reload(e.entry_id)))
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    hass.data[DOMAIN]["clients"].pop(entry.entry_id, None)
    return True


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Forget the entry's looks and take its movies off the tree, so their slots and frames are free again."""
    data = await _data(hass)
    looks = data["looks"].pop(entry.entry_id, [])
    data.get("last", {}).pop(entry.entry_id, None)
    await hass.data[DOMAIN]["store"].async_save(data)
    if not any(m.get("movie_id") is not None for m in looks):
        return
    client = TwinklyClient(entry.data[CONF_HOST], async_get_clientsession(hass))
    try:
        await client.gestalt()
        if not client.multi:
            return
        for look in looks:
            for m in (await client.movies()).get("movies", []):
                if m["id"] == look["movie_id"] and m.get("unique_id") == look.get("unique_id"):
                    await client.delete_movie(m["id"])
    except TwinklyError as err:
        _LOGGER.warning("Could not remove the movies of %s from the tree: %s", entry.title, err)


async def _data(hass: HomeAssistant) -> dict:
    d = hass.data[DOMAIN]
    if d["data"] is None:
        d["data"] = await d["store"].async_load() or {"looks": {}}
    return d["data"]


def _client(hass: HomeAssistant, entry_id: str) -> TwinklyClient:
    c = hass.data[DOMAIN]["clients"].get(entry_id)
    if c is None:
        raise TwinklyError("Tree is not set up")
    return c


async def _play(hass: HomeAssistant, entry_id: str, look_id: str) -> None:
    client = _client(hass, entry_id)
    if not client.multi:
        raise TwinklyError("This model stores only one movie – please send the look again from the card")
    looks = (await _data(hass))["looks"].get(entry_id, [])
    look = next((x for x in looks if x["id"] == look_id), None)
    if look is None or look.get("movie_id") is None:
        raise TwinklyError("Look not found or never sent to the tree")
    present = {m["id"]: m for m in (await client.movies()).get("movies", [])}
    m = present.get(look["movie_id"])
    if m is None or m.get("unique_id") != look.get("unique_id"):
        raise TwinklyError("The movie is no longer on the tree – send the look to the tree again")
    await client.play_movie(m["id"], m.get("unique_id"))


def _entry_info(hass: HomeAssistant, entry: ConfigEntry) -> dict:
    return {"entry_id": entry.entry_id, "title": entry.title, "host": entry.data[CONF_HOST],
            "leds": entry.data.get("leds", 0), "product": entry.data.get("product", ""),
            "turns": entry.options.get(CONF_TURNS, DEFAULT_TURNS),
            "bottom_first": entry.options.get(CONF_BOTTOM_FIRST, True),
            "shape": entry.options.get(CONF_SHAPE, "tree"), "columns": entry.options.get(CONF_COLUMNS, 10),
            "serpentine": entry.options.get(CONF_SERPENTINE, True)}


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "pine_card/info", vol.Optional("entry_id"): str})
@websocket_api.async_response
async def ws_info(hass, connection, msg):
    data = await _data(hass)
    out = []
    for e in hass.config_entries.async_entries(DOMAIN):
        if msg.get("entry_id") and e.entry_id != msg["entry_id"]:
            continue
        info = _entry_info(hass, e)
        info["looks"] = data["looks"].get(e.entry_id, [])
        info["last"] = data.get("last", {}).get(e.entry_id)     # the look last sent to the tree, from any device
        info["current"] = None
        info["multi"] = getattr(hass.data[DOMAIN]["clients"].get(e.entry_id), "multi", True)
        info["storage"] = None
        try:
            client = _client(hass, e.entry_id)

            async def current_or_none():
                try:
                    return await client.current()
                except TwinklyError:
                    return None

            # independent reads of the tree run in parallel; layout and firmware come from the client's short cache
            fw, listing, cur, lay = await asyncio.gather(
                client.firmware(), client.movies() if client.multi else asyncio.sleep(0, result=None),
                current_or_none(), client.layout())
            info["device"] = {"product": client.info.get("product_code"), "fw_family": client.info.get("fw_family"),
                              "led_profile": client.info.get("led_profile"), "firmware": fw}
            if client.multi:
                movies = listing.get("movies", [])
                info["storage"] = {"used": len(movies), "max": client.info.get("max_movies", 55),
                                   "free_frames": listing.get("available_frames"),
                                   "capacity": client.info.get("movie_capacity"),
                                   "movies": sorted(({"id": m.get("id"), "name": m.get("name", ""), "frames": m.get("frames_number", 0),
                                                      "pine": str(m.get("name", "")).startswith(MOVIE_PREFIX)} for m in movies),
                                                    key=lambda m: -(m["frames"] or 0))}
            info["current"] = cur
            info["layout"] = {"source": lay.get("source"), "synthesized": lay.get("synthesized", False),
                              "coordinates": lay.get("coordinates", [])}
        except TwinklyError as err:
            info["layout"] = None
            info["error"] = str(err)
        out.append(info)
    connection.send_result(msg["id"], {"entries": out})


@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "pine_card/apply", vol.Required("entry_id"): str, vol.Required("name"): str,
    vol.Required("frames"): str, vol.Required("leds"): int, vol.Required("frames_number"): int,
    vol.Required("fps"): vol.Coerce(float), vol.Optional("look_id"): str, vol.Optional("look"): dict})
@websocket_api.async_response
async def ws_apply(hass, connection, msg):
    try:
        client = _client(hass, msg["entry_id"])
        raw = base64.b64decode(msg["frames"], validate=True)
        entry = hass.config_entries.async_get_entry(msg["entry_id"])
        _check_upload(raw, msg["leds"], msg["frames_number"], msg["fps"], (entry.data.get("leds", 0) if entry else 0))
        sent = _clean_look(msg["look"], entry.data.get("leds", 0) if entry else 0) if msg.get("look") else None
        name = (MOVIE_PREFIX + "".join(ch for ch in msg["name"].strip() if ch.isprintable()))[:32]
        data = await _data(hass)
        looks = data["looks"].get(msg["entry_id"], [])
        mine = next((x for x in looks if x["id"] == msg.get("look_id")), None)
        async with client.lock:
            res = await client.upload_movie(name, raw, msg["leds"], msg["frames_number"], msg["fps"], replace=mine)
            await client.play_movie(res["id"], res["unique_id"])
        if mine:
            mine["movie_id"], mine["unique_id"] = res["id"], res["unique_id"]
        if sent:      # remember what is on the tree, so every device opens the card with it
            data.setdefault("last", {})[msg["entry_id"]] = {"look": sent, "name": msg["name"].strip()[:24], "look_id": msg.get("look_id"),
                                                            "movie_id": res["id"], "unique_id": res["unique_id"]}
        if mine or sent:
            await hass.data[DOMAIN]["store"].async_save(data)
        connection.send_result(msg["id"], res)
    except (TwinklyError, ValueError) as err:
        connection.send_error(msg["id"], "twinkly_error", str(err))


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "pine_card/look_save", vol.Required("entry_id"): str,
                                  vol.Required("look"): dict})
@websocket_api.async_response
async def ws_look_save(hass, connection, msg):
    data = await _data(hass)
    entry = hass.config_entries.async_get_entry(msg["entry_id"])
    if entry is None:      # looks belong to a tree that is set up
        connection.send_error(msg["id"], "unknown_entry", "Tree is not set up")
        return
    looks = data["looks"].setdefault(msg["entry_id"], [])
    raw = msg["look"]
    try:
        # The card wraps the actual design in `data`; keep that envelope in the store.
        cleaned = _clean_look(raw.get("data") or {}, entry.data.get("leds", 0) if entry else 0)
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_look", str(err))
        return
    name = "".join(ch for ch in str(raw.get("name", "")).strip() if ch.isprintable())
    if not name or len(name) > 24:
        connection.send_error(msg["id"], "invalid_name", "Name: 1–24 characters")
        return
    requested_id = raw.get("id")
    existing = next((x for x in looks if isinstance(requested_id, str) and x["id"] == requested_id), None)
    if len(looks) >= MAX_LOOKS and existing is None:
        connection.send_error(msg["id"], "too_many_looks", f"At most {MAX_LOOKS} looks")
        return
    if any(x["name"].lower() == name.lower() and x is not existing for x in looks):
        connection.send_error(msg["id"], "duplicate_name", "This name already exists")
        return
    look = {"id": existing["id"] if existing else uuid.uuid4().hex[:10], "name": name, "data": cleaned}
    if existing:
        # Movie identity belongs to the server-side look, never to a client-supplied payload.
        look["movie_id"], look["unique_id"] = existing.get("movie_id"), existing.get("unique_id")
        looks[looks.index(existing)] = look
    else:
        looks.append(look)
    await hass.data[DOMAIN]["store"].async_save(data)
    connection.send_result(msg["id"], look)


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "pine_card/look_delete", vol.Required("entry_id"): str,
                                  vol.Required("look_id"): str})
@websocket_api.async_response
async def ws_look_delete(hass, connection, msg):
    data = await _data(hass)
    looks = data["looks"].get(msg["entry_id"], [])
    gone = [x for x in looks if x["id"] == msg["look_id"]]
    data["looks"][msg["entry_id"]] = [x for x in looks if x["id"] != msg["look_id"]]
    await hass.data[DOMAIN]["store"].async_save(data)
    try:  # remove the movie from the tree to free its memory
        client = _client(hass, msg["entry_id"])
        for g in gone:
            if g.get("movie_id") is not None:
                for m in (await client.movies()).get("movies", []):
                    if m["id"] == g["movie_id"] and m.get("unique_id") == g.get("unique_id"):
                        await client.delete_movie(m["id"])
    except TwinklyError as err:
        _LOGGER.warning("Could not delete movie: %s", err)
    connection.send_result(msg["id"], True)


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "pine_card/look_play", vol.Required("entry_id"): str,
                                  vol.Required("look_id"): str})
@websocket_api.async_response
async def ws_look_play(hass, connection, msg):
    try:
        await _play(hass, msg["entry_id"], msg["look_id"])
        connection.send_result(msg["id"], True)
    except TwinklyError as err:
        connection.send_error(msg["id"], "twinkly_error", str(err))


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "pine_card/movie_delete", vol.Required("entry_id"): str,
                                  vol.Required("movie_id"): int})
@websocket_api.async_response
async def ws_movie_delete(hass, connection, msg):
    """Delete a movie from the tree – only movies made by Pine Card (name starts with the Pine prefix)."""
    try:
        client = _client(hass, msg["entry_id"])
        async with client.lock:
            m = next((x for x in (await client.movies()).get("movies", []) if x.get("id") == msg["movie_id"]), None)
            if m is None:
                raise TwinklyError("Movie not found on the tree")
            if not str(m.get("name", "")).startswith(MOVIE_PREFIX):
                raise TwinklyError("Only movies made by Pine Card can be deleted here – use the Twinkly app for others")
            await client.delete_movie(m["id"])
        data = await _data(hass)
        for look in data["looks"].get(msg["entry_id"], []):
            if look.get("movie_id") == m["id"] and look.get("unique_id") == m.get("unique_id"):
                look["movie_id"] = look["unique_id"] = None
        await hass.data[DOMAIN]["store"].async_save(data)
        connection.send_result(msg["id"], True)
    except TwinklyError as err:
        connection.send_error(msg["id"], "twinkly_error", str(err))
