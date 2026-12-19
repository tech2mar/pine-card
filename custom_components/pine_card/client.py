"""Small async client for the local Twinkly API (xled)."""
from __future__ import annotations

import asyncio
import base64
import ipaddress
import os
import time
import uuid
from typing import Any

import aiohttp


class TwinklyError(Exception):
    """Error while talking to the tree."""


class TwinklyClient:
    def __init__(self, host: str, session: aiohttp.ClientSession) -> None:
        self.host = host
        self._s = session
        self._token: str | None = None
        try:
            url_host = f"[{host}]" if ipaddress.ip_address(host).version == 6 else host
        except ValueError:
            url_host = host  # host name or an explicit IPv4 port (the latter is used by the fake tree)
        self._origin = f"http://{url_host}"
        self._base = f"{self._origin}/xled/v1"
        self.lock = asyncio.Lock()
        self._login_lock = asyncio.Lock()
        self.multi: bool | None = None   # True: device stores several movies (/movies); False: only one (older models)
        self.info: dict = {}
        self._fw: str | None = None
        self._layout: tuple[float, dict] | None = None

    async def _raw(self, method: str, path: str, *, json: Any = None, data: bytes | None = None,
                   auth: bool = True, _attempts: int = 3) -> Any:
        headers = {}
        token = None
        if auth:
            if not self._token:
                async with self._login_lock:   # parallel reads must not each replace the tree's token
                    if not self._token:
                        await self.login()
            token = self._token
            headers["X-Auth-Token"] = token or ""
        if data is not None:
            headers["Content-Type"] = "application/octet-stream"
        try:
            async with self._s.request(method, self._base + path, json=json, data=data, headers=headers,
                                       # uploads carry a lot of data; the other requests are tiny reads of a local device
                                       timeout=aiohttp.ClientTimeout(total=60 if data is not None else 10)) as r:
                if r.status == 401 and auth and _attempts > 1:
                    # a parallel request may have logged in again meanwhile: only discard the token this request used
                    if self._token == token:
                        self._token = None
                    return await self._raw(method, path, json=json, data=data, auth=auth, _attempts=_attempts - 1)
                if r.status == 401:
                    # a real tree answers with plain text ("Invalid Token"), not JSON
                    raise TwinklyError(f"{self.host}: the tree rejected the login (401 Invalid Token) – please try again")
                body = await r.json(content_type=None)
        except (aiohttp.ClientError, TimeoutError, ValueError) as err:   # includes a non-JSON answer from a device that is not a tree
            raise TwinklyError(f"{self.host}: {err}") from err
        if isinstance(body, dict) and body.get("code", 1000) != 1000:
            raise TwinklyError(f"{path}: Code {body.get('code')}")
        return body

    async def login(self) -> None:
        for attempt in range(2):
            ch = base64.b64encode(os.urandom(32)).decode()
            r = await self._raw("POST", "/login", json={"challenge": ch}, auth=False)
            token = r.get("authentication_token")
            if not token:
                raise TwinklyError(f"{self.host}: login did not return a token")
            self._token = token
            try:
                # no retry here: this login already runs inside the login lock
                await self._raw("POST", "/verify", json={"challenge-response": r.get("challenge-response", "")}, auth=True, _attempts=1)
                return
            except TwinklyError:
                if attempt:
                    raise
                # someone else logged in between /login and /verify: start the login once more

    async def gestalt(self) -> dict:
        info = await self._raw("GET", "/gestalt", auth=False)
        self.info = info
        self.multi = "max_movies" in info
        return info

    async def is_wled(self) -> bool:
        """Detect WLED devices (not supported yet) so setup can show a clear message."""
        try:
            async with self._s.get(f"{self._origin}/json/info", timeout=aiohttp.ClientTimeout(total=8)) as r:
                j = await r.json(content_type=None)
            return isinstance(j, dict) and "ver" in j and "leds" in j
        except (aiohttp.ClientError, TimeoutError, ValueError):
            return False

    async def firmware(self) -> str | None:
        if self._fw is not None:   # the firmware does not change while the card is open
            return self._fw
        try:
            self._fw = (await self._raw("GET", "/fw/version", auth=False)).get("version")
        except TwinklyError:
            return None
        return self._fw

    async def _ensure(self) -> None:
        if self.multi is None:
            await self.gestalt()

    async def layout(self) -> dict:
        # The LED layout only changes when it is measured again in the Twinkly app; five minutes is fresh enough.
        if self._layout and time.monotonic() - self._layout[0] < 300:
            return self._layout[1]
        lay = await self._raw("GET", "/led/layout/full")
        self._layout = (time.monotonic(), lay)
        return lay

    async def movies(self) -> dict:
        return await self._raw("GET", "/movies")

    async def delete_movie(self, movie_id: int) -> None:
        try:
            await self._raw("DELETE", f"/movies/{movie_id}")
        except TwinklyError as err:
            if "Code 1102" not in str(err):
                raise
            # The device refuses to delete the movie it is playing (seen on a real tree): switch it off first.
            await self.set_mode("off")
            await self._raw("DELETE", f"/movies/{movie_id}")

    async def current(self) -> dict:
        """What the tree shows right now: its mode and, for a movie, which one (read only, nothing is changed)."""
        await self._ensure()
        m = await self._raw("GET", "/led/mode")
        out: dict[str, Any] = {"mode": m.get("mode"), "movie_id": m.get("id"), "unique_id": m.get("unique_id"), "name": m.get("name")}
        if out["mode"] == "movie" and self.multi:
            try:
                cur = await self._raw("GET", "/movies/current")
                out.update(movie_id=cur.get("id", out["movie_id"]), unique_id=cur.get("unique_id", out["unique_id"]),
                           name=cur.get("name", out["name"]))
            except TwinklyError:
                pass   # older firmware: the mode is enough
        return out

    async def set_mode(self, mode: str) -> None:
        await self._raw("POST", "/led/mode", json={"mode": mode})

    async def play_movie(self, movie_id: int, unique_id: str | None = None) -> None:
        await self._ensure()
        if not self.multi:
            await self.set_mode("movie")
            return
        body: dict[str, Any] = {"id": movie_id}
        if unique_id:
            body["unique_id"] = unique_id
        await self._raw("POST", "/movies/current", json=body)
        await self.set_mode("movie")

    async def upload_movie(self, name: str, frames: bytes, leds: int, frames_number: int, fps: float,
                           replace: dict | None = None) -> dict:
        """Upload an rgb_raw movie, replacing the same-named movie or `replace`. Returns {id, unique_id}."""
        if len(frames) != leds * frames_number * 3:
            raise TwinklyError("Movie size does not match LED count × frames")
        await self._ensure()
        if not self.multi:
            # Older models: exactly one movie (/led/movie/*) – experimental, not tested on real hardware
            await self._raw("POST", "/led/movie/config", json={"frame_delay": max(1, round(1000 / fps)), "leds_number": leds, "frames_number": frames_number})
            await self._raw("POST", "/led/movie/full", data=frames)
            return {"id": 0, "unique_id": None}
        listing = await self.movies()
        movies = listing.get("movies", [])
        old_id, old_uid = (replace or {}).get("movie_id"), (replace or {}).get("unique_id")
        replacing = [m for m in movies if m.get("name") == name or
                     (old_id is not None and m.get("id") == old_id and m.get("unique_id") == old_uid)]
        # Check before deleting anything: the movies being replaced free their slots and frames.
        max_movies = self.info.get("max_movies", 55)
        if len(movies) - len(replacing) >= max_movies:
            raise TwinklyError(f"The tree has no free movie slot left (max. {max_movies}). Please delete old looks.")
        free = listing.get("available_frames", frames_number) + sum(m.get("frames_number", 0) or 0 for m in replacing)
        if free < frames_number:
            raise TwinklyError(f"Not enough memory on the tree: {free} frames free, {frames_number} needed. Please delete old looks.")
        for m in replacing:
            await self.delete_movie(m["id"])
        uid = str(uuid.uuid4()).upper()
        new = await self._raw("POST", "/movies/new", json={
            "name": name, "unique_id": uid, "descriptor_type": "rgb_raw",
            "leds_per_frame": leds, "frames_number": frames_number, "fps": fps})
        movie_id = new.get("id")
        if movie_id is None:
            for m in (await self.movies()).get("movies", []):
                if m.get("unique_id") == uid:
                    movie_id = m["id"]
        if movie_id is None:
            raise TwinklyError("The tree did not report an id for the new movie – please try again")
        try:
            await self._raw("POST", "/movies/full", data=frames)
        except Exception:
            # /movies/new has already allocated a slot: do not leave a movie without frame data behind.
            if movie_id is not None:
                try:
                    await self.delete_movie(movie_id)
                except TwinklyError:
                    pass
            raise
        return {"id": movie_id, "unique_id": uid}
