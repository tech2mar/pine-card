"""Setup: enter the tree's address; the device is checked."""
from __future__ import annotations

import asyncio
import ipaddress
import re

import voluptuous as vol
from homeassistant import config_entries
from homeassistant.components import network
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.device_registry import format_mac
from homeassistant.helpers.selector import (
    SelectOptionDict,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
)
from homeassistant.helpers.service_info.dhcp import DhcpServiceInfo

from .client import TwinklyClient, TwinklyError
from .const import (
    CONF_BOTTOM_FIRST,
    CONF_COLUMNS,
    CONF_HOST,
    CONF_SERPENTINE,
    CONF_SHAPE,
    CONF_TURNS,
    DEFAULT_TURNS,
    DOMAIN,
    SHAPES,
)
from .discovery import async_scan

_HOSTNAME = re.compile(r"^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$")
DHCP_TRIES, DHCP_WAIT = 6, 5  # a device that just asked for an address needs a few seconds before it answers


def _valid_host(host: str) -> bool:
    """IP address or plain host name only (no paths, ports, credentials)."""
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return bool(_HOSTNAME.match(host))


def _norm(mac: str | None) -> str | None:
    return format_mac(mac) if mac else None


class PineCardFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    def __init__(self) -> None:
        self._found: dict[str, str] = {}

    # --- helpers ---
    def _entry_for(self, mac: str | None):
        """The existing entry of this device (unique ids written earlier may differ in spelling only)."""
        if not mac:
            return None
        return next((e for e in self._async_current_entries(include_ignore=False) if _norm(e.unique_id) == mac), None)

    def _follow(self, entry, host: str, mac: str) -> None:
        """Known device on a new address: keep the entry, point it at the new host."""
        moved = entry.data.get(CONF_HOST) != host
        if moved or entry.unique_id != mac:
            self.hass.config_entries.async_update_entry(entry, data={**entry.data, CONF_HOST: host}, unique_id=mac)
            if moved:
                self.hass.config_entries.async_schedule_reload(entry.entry_id)

    async def _probe(self, host: str):
        """(info, error) of the device at host."""
        if not _valid_host(host):
            return None, "invalid_host"
        client = TwinklyClient(host, async_get_clientsession(self.hass))
        try:
            return await client.gestalt(), None
        except TwinklyError:
            return None, ("wled_not_yet" if await client.is_wled() else "cannot_connect")

    async def _create(self, host: str):
        """Entry for the device at host, or (None, error)."""
        info, err = await self._probe(host)
        if err:
            return None, err
        profile = info.get("led_profile")
        if profile and profile != "RGB":
            return None, "rgbw_not_yet"   # the movie format is RGB only; fail at setup, not at the first upload
        mac = _norm(info.get("mac")) or host
        existing = self._entry_for(mac)
        if existing:
            self._follow(existing, host, mac)
            return self.async_abort(reason="already_configured"), None
        await self.async_set_unique_id(mac)
        self._abort_if_unique_id_configured(updates={CONF_HOST: host})
        return self.async_create_entry(
            title=info.get("device_name", host),
            data={CONF_HOST: host, "leds": info.get("number_of_led", 0), "product": info.get("product_code", ""), "fw_family": info.get("fw_family", "")}), None

    # --- steps ---
    async def async_step_user(self, user_input=None):
        """Search the home network first; fall back to typing the address."""
        adapters = await network.async_get_adapters(self.hass)
        found = await async_scan(adapters)
        configured = {e.data.get(CONF_HOST) for e in self._async_current_entries(include_ignore=False)}
        self._found = {h: n for h, n in found.items() if h not in configured}
        if not self._found:
            return await self.async_step_manual()
        return await self.async_step_pick()

    async def async_step_pick(self, user_input=None):
        errors = {}
        if user_input is not None:
            hosts = list(user_input.get("devices", []))
            manual = (user_input.get(CONF_HOST) or "").strip()
            if manual and manual not in hosts:
                hosts.append(manual)
            if not hosts:
                errors["base"] = "nothing_chosen"
            else:
                first, *rest = hosts
                result, err = await self._create(first)
                if err:
                    errors["base"] = err
                else:
                    for h in rest:  # one entry per ticked device; failures of the others do not stop the first
                        self.hass.async_create_task(self.hass.config_entries.flow.async_init(
                            DOMAIN, context={"source": config_entries.SOURCE_IMPORT}, data={CONF_HOST: h}))
                    return result
        options = [SelectOptionDict(value=h, label=f"{n} · {h}") for h, n in sorted(self._found.items())]
        schema = vol.Schema({
            vol.Optional("devices", default=[o["value"] for o in options]): SelectSelector(SelectSelectorConfig(options=options, multiple=True, mode=SelectSelectorMode.LIST)),
            vol.Optional(CONF_HOST): str,
        })
        return self.async_show_form(step_id="pick", data_schema=schema, errors=errors)

    async def async_step_manual(self, user_input=None):
        errors = {}
        if user_input is not None:
            result, err = await self._create(user_input[CONF_HOST].strip())
            if not err:
                return result
            errors["base"] = err
        return self.async_show_form(step_id="manual", data_schema=vol.Schema({vol.Required(CONF_HOST): str}), errors=errors)

    async def async_step_import(self, data):
        """Further devices ticked in the setup list (one flow each)."""
        result, err = await self._create(data[CONF_HOST])
        return self.async_abort(reason=err) if err else result

    async def async_step_dhcp(self, discovery_info: DhcpServiceInfo):
        """A Twinkly asked the router for an address. Only keeps known devices up to date (new ones: use setup),
        so a tree that got a new address after being unplugged is found again without any polling."""
        mac = _norm(discovery_info.macaddress)
        entry = self._entry_for(mac)
        if entry is None:
            return self.async_abort(reason="not_configured")
        for attempt in range(DHCP_TRIES):  # trust the new address only if the device there really is this device
            info, err = await self._probe(discovery_info.ip)
            if not err:
                break
            if attempt < DHCP_TRIES - 1:
                await asyncio.sleep(DHCP_WAIT)
        else:
            return self.async_abort(reason="cannot_connect")
        if _norm(info.get("mac")) != mac:
            return self.async_abort(reason="cannot_connect")
        self._follow(entry, discovery_info.ip, mac)
        return self.async_abort(reason="already_configured")

    @staticmethod
    @callback
    def async_get_options_flow(entry):
        return OptionsFlow()


class OptionsFlow(config_entries.OptionsFlow):
    async def async_step_init(self, user_input=None):
        if user_input is not None:
            return self.async_create_entry(data=user_input)
        o = self.config_entry.options
        return self.async_show_form(step_id="init", data_schema=vol.Schema({
            vol.Required(CONF_SHAPE, default=o.get(CONF_SHAPE, "tree")): SelectSelector(SelectSelectorConfig(options=SHAPES, translation_key="shape", mode=SelectSelectorMode.LIST)),
            vol.Required(CONF_TURNS, default=o.get(CONF_TURNS, DEFAULT_TURNS)): vol.All(vol.Coerce(float), vol.Range(min=1, max=30)),
            vol.Required(CONF_COLUMNS, default=o.get(CONF_COLUMNS, 10)): vol.All(vol.Coerce(int), vol.Range(min=1, max=500)),
            vol.Required(CONF_SERPENTINE, default=o.get(CONF_SERPENTINE, True)): bool,
            vol.Required(CONF_BOTTOM_FIRST, default=o.get(CONF_BOTTOM_FIRST, True)): bool,
        }))
