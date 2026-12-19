"""Fake Twinkly tree (standard library only) for tests: python3 tools/fake_twinkly.py [port]"""
import base64, json, os, random, sys, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

STATE = {"legacy": False, "legacy_movie": None, "legacy_cfg": None, "avail": 3000, "max_movies": 55, "token": None, "movies": [], "mode": "movie", "current": None, "next": 1, "pending": None, "frames": {}, "log": []}
LEDS = 400


class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def _send(self, obj, code=200):
        b = json.dumps(obj).encode(); self.send_response(code)
        self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)

    def _wait(self):
        # real devices answer with varying latency; set jitter (seconds) to reproduce token races
        if STATE.get("jitter"): time.sleep(random.uniform(0, STATE["jitter"]))

    def _auth(self):
        if STATE["token"] and self.headers.get("X-Auth-Token") == STATE["token"]: return True
        # a real tree answers 401 with plain text, not JSON
        b = b"Invalid Token"
        self.send_response(401); self.send_header("Content-Type", "text/html"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
        return False

    def _body(self):
        n = int(self.headers.get("Content-Length", 0)); return self.rfile.read(n) if n else b""

    def do_GET(self):
        self._wait()
        p = self.path.split("/xled/v1", 1)[-1]; STATE["log"].append(("GET", p))
        if p == "/gestalt" and STATE.get("bad_json"):
            b = b"<html>this is not a twinkly</html>"
            self.send_response(200); self.send_header("Content-Type", "text/html"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
            return
        if p == "/gestalt":
            g = {"product_code": "TWS400STP", "device_name": "Christmas tree", "number_of_led": LEDS, "mac": "aa:bb", "code": 1000}
            if not STATE["legacy"]: g["max_movies"] = STATE["max_movies"]; g["movie_capacity"] = 3382
            return self._send(g)
        if p == "/fw/version": return self._send({"version": "2.8.18", "code": 1000})
        if not self._auth(): return
        if p == "/led/layout/full": return self._send({"source": "2d", "synthesized": True, "coordinates": [{"x": i / LEDS, "y": 0, "z": 0} for i in range(LEDS)], "code": 1000})
        if STATE["legacy"] and p.startswith("/movies"): return self._send({"code": 1104}, 404)
        if p == "/movies":
            shown = [m for m in STATE["movies"] if not (STATE.get("no_id") and m is STATE["pending"])]
            return self._send({"movies": shown, "available_frames": STATE["avail"], "code": 1000})
        if p == "/led/mode": return self._send({"mode": STATE.get("mode", "off"), "code": 1000})
        if p == "/movies/current":
            m = next((x for x in STATE["movies"] if x.get("id") == STATE.get("current")), None)
            return self._send({**({"id": m["id"], "unique_id": m.get("unique_id"), "name": m.get("name")} if m else {}), "code": 1000})
        self._send({"code": 1000})

    def do_DELETE(self):
        self._wait()
        p = self.path.split("/xled/v1", 1)[-1]; STATE["log"].append(("DELETE", p))
        if not self._auth(): return
        mid = int(p.rsplit("/", 1)[-1])
        if STATE.get("current") == mid and STATE.get("mode") == "movie":   # real devices refuse to delete the movie they are playing
            return self._send({"code": 1102})
        STATE["frames"].pop(mid, None); STATE["avail"] += sum(m.get("frames_number", 0) for m in STATE["movies"] if m["id"] == mid); STATE["movies"] = [m for m in STATE["movies"] if m["id"] != mid]; self._send({"code": 1000})

    def do_POST(self):
        self._wait()
        p = self.path.split("/xled/v1", 1)[-1]; raw = self._body(); STATE["log"].append(("POST", p))
        if p == "/login":
            STATE["token"] = base64.b64encode(os.urandom(8)).decode()
            return self._send({"authentication_token": STATE["token"], "challenge-response": "x", "code": 1000})
        if p.startswith("/__") and p != "/__state": pass
        elif not self._auth(): return
        if p == "/verify": return self._send({"code": 1000})
        j = json.loads(raw) if raw and p not in ("/movies/full", "/led/movie/full") else {}
        if STATE["legacy"] and p.startswith("/movies"): return self._send({"code": 1104}, 404)
        if p == "/led/movie/config": STATE["legacy_cfg"] = j; return self._send({"code": 1000})
        if p == "/led/movie/full":
            c = STATE["legacy_cfg"]
            if not c or len(raw) != c["leds_number"] * c["frames_number"] * 3: return self._send({"code": 1103}, 400)
            STATE["legacy_movie"] = len(raw); return self._send({"code": 1000})
        if p == "/movies/new":
            m = {"id": STATE["next"], "name": j["name"], "unique_id": j["unique_id"], "descriptor_type": "rgb_raw", "frames_number": j["frames_number"], "leds_per_frame": j["leds_per_frame"], "fps": j["fps"]}
            STATE["next"] += 1; STATE["movies"].append(m); STATE["pending"] = m; STATE["avail"] -= j["frames_number"]
            return self._send({"code": 1000} if STATE.get("no_id") else {"id": m["id"], "code": 1000})
        if p == "/movies/full":
            if STATE.get("fail_full"): return self._send({"code": 1103}, 400)
            m = STATE["pending"]; need = m["frames_number"] * m["leds_per_frame"] * 3
            if len(raw) != need: return self._send({"code": 1103}, 400)
            STATE["frames"][m["id"]] = raw; return self._send({"code": 1000, "frames_number": m["frames_number"]})
        if p == "/movies/current": STATE["current"] = j.get("id"); return self._send({"code": 1000})
        if p == "/led/mode": STATE["mode"] = j["mode"]; return self._send({"code": 1000})
        if p == "/__set": STATE.update(j); return self._send({"code": 1000})
        if p == "/__expire": STATE["token"] = None; return self._send({"code": 1000})
        if p == "/__fill":
            for _ in range(j["n"]):
                STATE["movies"].append({"id": STATE["next"], "name": j.get("name", f"F{STATE['next']}"), "unique_id": str(uuid.uuid4()).upper(), "frames_number": j.get("frames", 100)}); STATE["next"] += 1
            return self._send({"code": 1000})
        if p == "/__state": return self._send({k: v for k, v in STATE.items() if k != "frames"} | {"frame_sizes": {k: len(v) for k, v in STATE["frames"].items()}})
        self._send({"code": 1000})


if __name__ == "__main__":
    # reachable from other devices only on request (FAKE_TWINKLY_PUBLIC=1): the fake has unauthenticated test endpoints
    host = "0.0.0.0" if os.environ.get("FAKE_TWINKLY_PUBLIC") else "127.0.0.1"
    ThreadingHTTPServer((host, int(sys.argv[1]) if len(sys.argv) > 1 else 8766), H).serve_forever()
