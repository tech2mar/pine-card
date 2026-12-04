"""Setup: enter the tree's address; the device is checked."""
from __future__ import annotations

import voluptuous as vol
from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .client import TwinklyClient, TwinklyError
from homeassistant.helpers.selector import SelectSelector, SelectSelectorConfig, SelectSelectorMode

from .const import CONF_BOTTOM_FIRST, CONF_COLUMNS, CONF_HOST, CONF_SERPENTINE, CONF_SHAPE, CONF_TURNS, DEFAULT_TURNS, DOMAIN, SHAPES


class PineCardFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        errors = {}
        if user_input is not None:
            host = user_input[CONF_HOST].strip()
            try:
                info = await TwinklyClient(host, async_get_clientsession(self.hass)).gestalt()
            except TwinklyError:
                errors["base"] = "wled_not_yet" if await TwinklyClient(host, async_get_clientsession(self.hass)).is_wled() else "cannot_connect"
            else:
                await self.async_set_unique_id(info.get("mac", host))
                self._abort_if_unique_id_configured()
                return self.async_create_entry(
                    title=info.get("device_name", host),
                    data={CONF_HOST: host, "leds": info.get("number_of_led", 0), "product": info.get("product_code", ""), "fw_family": info.get("fw_family", "")})
        return self.async_show_form(step_id="user", data_schema=vol.Schema({vol.Required(CONF_HOST): str}), errors=errors)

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
