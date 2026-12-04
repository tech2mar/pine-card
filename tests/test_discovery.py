"""Network search: reply parsing and which addresses are asked."""
from custom_components.pine_card.discovery import PROBE, parse_reply, scan_plan


def test_parse_reply_real_device_answer():
    # answer format of a tree at 192.168.1.40: address reversed + "OK" + name + NUL
    data = b"(\x01\xa8\xc0OKTwinkly_123456\x00"
    assert parse_reply(data, "192.168.1.40") == {"host": "192.168.1.40", "name": "Twinkly_123456"}


def test_parse_reply_rejects_other_traffic():
    assert parse_reply(b"", "1.2.3.4") is None
    assert parse_reply(b"hello world", "1.2.3.4") is None
    assert PROBE == b"\x01discover"


def test_scan_plan_asks_the_home_network_without_own_address():
    plan = scan_plan([{"enabled": True, "ipv4": [{"address": "192.168.1.50", "network_prefix": 24}]}])
    assert len(plan) == 1
    local, hosts = plan[0]
    assert local == "192.168.1.50" and len(hosts) == 253 and "192.168.1.50" not in hosts and "192.168.1.40" in hosts


def test_scan_plan_skips_loopback_disabled_and_duplicates_and_caps_big_networks():
    plan = scan_plan([
        {"enabled": True, "ipv4": [{"address": "127.0.0.1", "network_prefix": 8}, {"address": "169.254.3.3", "network_prefix": 16}]},
        {"enabled": False, "ipv4": [{"address": "10.9.9.9", "network_prefix": 24}]},
        {"enabled": True, "ipv4": [{"address": "10.1.2.3", "network_prefix": 16}]},
        {"enabled": True, "ipv4": [{"address": "10.1.2.4", "network_prefix": 16}]},
    ])
    assert len(plan) == 1                      # the /16 counted once
    assert len(plan[0][1]) == 253              # limited to the /24 around the adapter (not 65 534 packets)
