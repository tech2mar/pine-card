"""Client test against the fake tree: python3 tests/test_client.py (needs aiohttp)."""
import asyncio, importlib.util, os, subprocess, sys, time, json, urllib.request
import aiohttp
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("client", f"{root}/custom_components/pine_card/client.py"); client = importlib.util.module_from_spec(spec); spec.loader.exec_module(client)

async def run(port):
    async with aiohttp.ClientSession() as s:
        c = client.TwinklyClient(f"127.0.0.1:{port}", s)
        g = await c.gestalt(); assert g["number_of_led"] == 400
        lay = await c.layout(); assert lay["synthesized"] and len(lay["coordinates"]) == 400
        n, fps = 2, 1.0
        r1 = await c.upload_movie("Pine Test", bytes([255, 0, 0] * 400 * n), 400, n, fps); assert r1["id"] == 1
        r2 = await c.upload_movie("Pine Test", bytes([0, 255, 0] * 400 * n), 400, n, fps)   # same name -> replaced
        names = [m["name"] for m in (await c.movies())["movies"]]; assert names == ["Pine Test"], names
        await c.play_movie(r2["id"], r2["unique_id"])
        await c.delete_movie(r2["id"])   # the movie is playing: a real device answers code 1102, the client switches off first and retries
        assert (await c.movies())["movies"] == []
        r2 = await c.upload_movie("Pine Test", bytes([0, 255, 0] * 400 * n), 400, n, fps)
        await c.play_movie(r2["id"], r2["unique_id"])
        try: await c.upload_movie("x", b"abc", 400, 2, 1); raise SystemExit("wrong size should have failed")
        except client.TwinklyError: pass
        # older device (no /movies, a single movie)
        fake_set = lambda d: urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}/xled/v1/__set", data=json.dumps(d).encode()))
        fake_set({"legacy": True})
        old = client.TwinklyClient(f"127.0.0.1:{port}", s)
        g = await old.gestalt(); assert old.multi is False and "max_movies" not in g
        res = await old.upload_movie("egal", bytes([7, 7, 7] * 400 * 3), 400, 3, 12.0); assert res == {"id": 0, "unique_id": None}
        await old.play_movie(0)
        stl = json.load(urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}/xled/v1/__state", data=b"{}", headers={"X-Auth-Token": old._token})))
        assert stl["legacy_movie"] == 400 * 3 * 3 and stl["legacy_cfg"]["frame_delay"] == 83 and stl["mode"] == "movie", stl
        fake_set({"legacy": False})
        # token expired -> log in again
        c._token = "alt"; assert len((await c.movies())["movies"]) == 1
        st = json.load(urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}/xled/v1/__state", data=b"{}", headers={"X-Auth-Token": c._token})))
        assert st["mode"] == "movie" and st["current"] == r2["id"], st
        assert list(st["frame_sizes"].values()) == [400 * 2 * 3], st
        cur = await c.current()      # what is on the tree: read only
        assert cur["mode"] == "movie" and cur["movie_id"] == r2["id"] and cur["unique_id"] == r2["unique_id"], cur
        await c.set_mode("off"); assert (await c.current())["mode"] == "off"
        # A replacement that still does not fit after reclaiming its two old frames must not delete the old movie.
        fake_set({"avail": 0})
        try:
            await c.upload_movie("Pine Test", bytes([1, 2, 3] * 400 * 3), 400, 3, 1.0, replace=r2)
            raise SystemExit("too-large replacement should have failed")
        except client.TwinklyError: pass
        st = json.load(urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}/xled/v1/__state", data=b"{}", headers={"X-Auth-Token": c._token})))
        assert [m["id"] for m in st["movies"]] == [r2["id"]], st
        # If the frame upload fails after /movies/new, the incomplete new movie is cleaned up.
        fake_set({"avail": 3000, "fail_full": True})
        try:
            await c.upload_movie("Pine Broken", bytes([1, 2, 3] * 400 * 2), 400, 2, 1.0)
            raise SystemExit("failed frame upload should have raised")
        except client.TwinklyError: pass
        fake_set({"fail_full": False})
        st = json.load(urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}/xled/v1/__state", data=b"{}", headers={"X-Auth-Token": c._token})))
        assert [m["name"] for m in st["movies"]] == ["Pine Test"] and st["avail"] == 3000, st
        # The device-reported slot limit wins, both below and above the old hard-coded 55.
        fake_set({"max_movies": 1}); await c.gestalt()
        try:
            await c.upload_movie("Pine Other", bytes([1, 2, 3] * 400 * 2), 400, 2, 1.0)
            raise SystemExit("device slot limit should have failed")
        except client.TwinklyError as err: assert "max. 1" in str(err)
        fake_set({"max_movies": 56}); await c.gestalt()
        await c._raw("POST", "/__fill", json={"n": 54, "frames": 0})
        await c.upload_movie("Pine Other", bytes([1, 2, 3] * 400 * 2), 400, 2, 1.0)
        assert len((await c.movies())["movies"]) == 56
        # layout and firmware come from the client's cache on the second call
        def log_count(path):
            st = json.load(urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}/xled/v1/__state", data=b"{}", headers={"X-Auth-Token": c._token})))
            return sum(1 for _, p in st["log"] if p == path)
        f0, l0 = log_count("/fw/version"), log_count("/led/layout/full")
        assert (await c.firmware()) == "2.8.18"
        await c.layout()
        await c.firmware(); await c.layout()
        assert log_count("/fw/version") == f0 + 1 and log_count("/led/layout/full") == l0, "second layout call must use the cache"
        c._layout = (c._layout[0] - 400, c._layout[1])   # expired cache -> fetched again
        await c.layout()
        assert log_count("/led/layout/full") == l0 + 1
        # five parallel calls with an empty token must log in exactly once
        fresh = client.TwinklyClient(f"127.0.0.1:{port}", s)
        await fresh.gestalt()
        def logins(token):
            st = json.load(urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}/xled/v1/__state", data=b"{}", headers={"X-Auth-Token": token})))
            return sum(1 for method, p in st["log"] if method == "POST" and p == "/login")
        before = logins(c._token)
        await asyncio.gather(*(fresh.movies() for _ in range(5)))
        assert logins(fresh._token) == before + 1, "parallel calls must share one login"
        # a device that answers HTML instead of JSON -> TwinklyError, not an unhandled JSON error
        fake_set({"bad_json": True})
        try:
            await fresh.gestalt(); raise SystemExit("HTML answer should have failed")
        except client.TwinklyError: pass
        fake_set({"bad_json": False})
        # /movies/new without a usable id -> clear error instead of play_movie(None)
        fake_set({"movies": [], "max_movies": 60, "no_id": True}); await fresh.gestalt()
        try:
            await fresh.upload_movie("Pine NoId", bytes([1, 2, 3] * 400 * 2), 400, 2, 1.0)
            raise SystemExit("missing movie id should have failed")
        except client.TwinklyError as err: assert "id" in str(err)
        fake_set({"no_id": False})
        # #20: a foreign login during parallel reads must not break them (real tree answers 401 as plain text)
        fake_set({"jitter": 0.03})
        other = client.TwinklyClient(f"127.0.0.1:{port}", s)
        await other.gestalt()
        def foreign_login():
            urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}/xled/v1/login", data=json.dumps({"challenge": "fremd"}).encode()))
        for _ in range(10):
            stranger = asyncio.create_task(asyncio.to_thread(foreign_login))
            await asyncio.gather(*(other.movies() for _ in range(7)))
            await stranger
        fake_set({"jitter": 0})


def _run_all():
    import socket
    s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
    srv = subprocess.Popen([sys.executable, f"{root}/tools/fake_twinkly.py", str(port)]); time.sleep(0.8)
    try:
        asyncio.run(run(port))
    finally:
        srv.terminate()


def test_client_against_fake(socket_enabled):
    _run_all()


def test_reads_wait_less_long_than_uploads():
    seen = []
    class Session:
        def request(self, method, url, **kw):
            seen.append((kw.get("data") is not None, kw["timeout"].total))
            raise aiohttp.ClientError("stop here")
    async def run():
        c = client.TwinklyClient("127.0.0.1", Session())
        for body in (None, b"x"):
            try:
                await c._raw("POST", "/x", data=body, auth=False)
            except client.TwinklyError:
                pass
    asyncio.run(run())
    assert seen == [(False, 10), (True, 60)], seen


def test_ipv6_url_is_bracketed():
    c = client.TwinklyClient("2001:db8::1", None)
    assert c._origin == "http://[2001:db8::1]"
    assert c._base == "http://[2001:db8::1]/xled/v1"


if __name__ == "__main__":
    _run_all()
    print("client: alle Tests ok")
