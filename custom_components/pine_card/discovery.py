"""Find Twinkly devices on the home network.

Twinkly devices answer a small UDP message on port 5555 with their address and name. A broadcast is not
answered on every network, so the message is sent to every address of the home network (one tiny packet each,
only when the user opens the setup). Nothing runs in the background.
"""
from __future__ import annotations

import asyncio
import ipaddress
import logging
from typing import Any

_LOGGER = logging.getLogger(__name__)

PORT = 5555
PROBE = b"\x01discover"
MAX_HOSTS = 1022  # up to a /22; larger networks are limited to the /24 around the adapter


def parse_reply(data: bytes, sender: str) -> dict[str, str] | None:
    """Reply = 4 bytes address (reversed) + b"OK" + name + NUL. Returns {"host", "name"} or None."""
    if len(data) < 6 or data[4:6] != b"OK":
        return None
    return {"host": sender, "name": data[6:].split(b"\x00")[0].decode("utf-8", "replace")}


def scan_plan(adapters: list[dict[str, Any]]) -> list[tuple[str, list[str]]]:
    """(local address, hosts to ask) per usable IPv4 adapter address."""
    plan: list[tuple[str, list[str]]] = []
    seen: set[str] = set()
    for adapter in adapters:
        if not adapter.get("enabled", True):
            continue
        for a in adapter.get("ipv4", []):
            addr = ipaddress.ip_address(a["address"])
            if addr.is_loopback or addr.is_link_local:
                continue
            prefix = a.get("network_prefix", 24)
            net = ipaddress.ip_network(f"{addr}/{prefix}", strict=False)
            if net.num_addresses - 2 > MAX_HOSTS:
                net = ipaddress.ip_network(f"{addr}/24", strict=False)
            if str(net) in seen:
                continue
            seen.add(str(net))
            plan.append((str(addr), [str(h) for h in net.hosts() if h != addr]))
    return plan


class _Collector(asyncio.DatagramProtocol):
    def __init__(self, found: dict[str, str]) -> None:
        self.found = found

    def datagram_received(self, data: bytes, addr: tuple[str, int]) -> None:
        r = parse_reply(data, addr[0])
        if r:
            self.found[r["host"]] = r["name"]


async def async_scan(adapters: list[dict[str, Any]], timeout: float = 3.0) -> dict[str, str]:
    """Ask every address of the home network; returns {host: device name}."""
    found: dict[str, str] = {}
    loop = asyncio.get_running_loop()
    for local, hosts in scan_plan(adapters):
        try:
            transport, _ = await loop.create_datagram_endpoint(lambda: _Collector(found), local_addr=(local, 0))
        except OSError as err:
            _LOGGER.debug("Twinkly scan: cannot use %s: %s", local, err)
            continue
        try:
            for h in hosts:
                transport.sendto(PROBE, (h, PORT))
            await asyncio.sleep(timeout)
        finally:
            transport.close()
    return found
