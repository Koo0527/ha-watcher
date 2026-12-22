"""Config flow for HA Watcher."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant import config_entries
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers import selector
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .api import KuaidiNiaoAuthError, KuaidiNiaoClient, KuaidiNiaoQueryError
from .cainiao import CainiaoClient, CainiaoCookieError, CainiaoError
from .const import (
    CAINIAO_READY,
    CONF_API_KEY,
    CONF_AUTO_REMOVE_DAYS,
    CONF_CAINIAO_COOKIE,
    CONF_CAINIAO_ENABLED,
    CONF_COMPANY,
    CONF_DIRECTION,
    CONF_EBUSINESS_ID,
    CONF_REMARK,
    CONF_SOURCE,
    CONF_TRACKING_NUMBER,
    DEFAULT_AUTO_REMOVE_DAYS,
    DIRECTION_RECEIVE,
    DIRECTION_SEND,
    DOMAIN,
    EXPRESS_COMPANIES,
    SOURCE_MANUAL,
)


def _direction_selector() -> selector.SelectSelector:
    """收件 / 寄件下拉选择（标签走 translations 的 selector.direction）。"""
    return selector.SelectSelector(
        selector.SelectSelectorConfig(
            options=[DIRECTION_RECEIVE, DIRECTION_SEND],
            translation_key=CONF_DIRECTION,
            mode=selector.SelectSelectorMode.DROPDOWN,
        )
    )


def _track_schema() -> vol.Schema:
    return vol.Schema(
        {
            vol.Required(CONF_COMPANY): vol.In(
                {code: name for code, name in EXPRESS_COMPANIES.items()}
            ),
            vol.Required(CONF_TRACKING_NUMBER): str,
            vol.Optional(CONF_REMARK, default=""): str,
            vol.Optional(CONF_DIRECTION, default=DIRECTION_RECEIVE): _direction_selector(),
        }
    )


def _settings_entry(hass, ref):
    """找到全局设置条目（无运单号、含授权信息的条目）。"""
    for entry in hass.config_entries.async_entries(ref):
        if not entry.data.get(CONF_TRACKING_NUMBER) and entry.data.get(CONF_EBUSINESS_ID):
            return entry
    return None


class LogisticsConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """处理 HA Watcher 配置流。"""

    VERSION = 1

    def __init__(self) -> None:
        self._creds: dict[str, str] = {}

    def _existing_creds(self) -> dict[str, str] | None:
        for entry in self.hass.config_entries.async_entries(DOMAIN):
            if entry.data.get(CONF_EBUSINESS_ID) and entry.data.get(CONF_API_KEY):
                return {
                    CONF_EBUSINESS_ID: entry.data[CONF_EBUSINESS_ID],
                    CONF_API_KEY: entry.data[CONF_API_KEY],
                }
        return None

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """第一步：快递鸟授权（已有则复用），通过后进入功能菜单。"""
        creds = self._existing_creds()
        if creds is not None:
            self._creds = creds
            return await self._show_menu()

        errors: dict[str, str] = {}
        if user_input is not None:
            self._creds = {
                CONF_EBUSINESS_ID: user_input[CONF_EBUSINESS_ID].strip(),
                CONF_API_KEY: user_input[CONF_API_KEY].strip(),
            }
            client = KuaidiNiaoClient(
                async_get_clientsession(self.hass),
                self._creds[CONF_EBUSINESS_ID],
                self._creds[CONF_API_KEY],
            )
            # 快递鸟校验签名在先：探测请求未抛授权错误即凭据有效
            try:
                await client.async_query("ZTO", "00000000000000")
            except KuaidiNiaoAuthError:
                errors["base"] = "auth_failed"
            except KuaidiNiaoQueryError:
                errors["base"] = "query_failed"
            else:
                return await self._show_menu()

            return self.async_show_form(
                step_id="user",
                data_schema=vol.Schema(
                    {
                        vol.Required(CONF_EBUSINESS_ID): str,
                        vol.Required(CONF_API_KEY): str,
                    }
                ),
                errors=errors,
            )

        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_EBUSINESS_ID): str,
                    vol.Required(CONF_API_KEY): str,
                }
            ),
        )

    async def _show_menu(self) -> FlowResult:
        menu = ["track", "cainiao", "save_auth"] if CAINIAO_READY else ["track", "save_auth"]
        return self.async_show_menu(step_id="menu", menu_options=menu)

    async def async_step_menu(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """功能菜单：添加运单 / 菜鸟自动发现 / 仅保存授权。"""
        return await self._show_menu()

    async def async_step_track(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """手动添加运单。"""
        errors: dict[str, str] = {}
        if user_input is not None:
            company = user_input[CONF_COMPANY]
            number = user_input[CONF_TRACKING_NUMBER].strip()

            for entry in self.hass.config_entries.async_entries(DOMAIN):
                if (
                    entry.data.get(CONF_COMPANY) == company
                    and entry.data.get(CONF_TRACKING_NUMBER) == number
                ):
                    return self.async_abort(reason="already_configured")

            client = KuaidiNiaoClient(
                async_get_clientsession(self.hass),
                self._creds[CONF_EBUSINESS_ID],
                self._creds[CONF_API_KEY],
            )
            try:
                await client.async_query(company, number)
            except KuaidiNiaoAuthError:
                errors["base"] = "auth_failed"
            except KuaidiNiaoQueryError:
                errors["base"] = "query_failed"

            if not errors:
                await self.async_set_unique_id(f"{company}_{number}")
                self._abort_if_unique_id_configured()
                return self.async_create_entry(
                    title=user_input.get(CONF_REMARK)
                    or f"{EXPRESS_COMPANIES.get(company, company)} {number}",
                    data={
                        **self._creds,
                        **user_input,
                        CONF_TRACKING_NUMBER: number,
                        CONF_SOURCE: SOURCE_MANUAL,
                    },
                )

        return self.async_show_form(
            step_id="track",
            data_schema=_track_schema(),
            errors=errors,
        )

    async def async_step_save_auth(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """仅保存授权信息（菜单完成项），运单交给自动发现。"""
        await self.async_set_unique_id(f"creds_{self._creds[CONF_EBUSINESS_ID]}")
        self._abort_if_unique_id_configured()
        return self.async_create_entry(
            title="HA Watcher 设置",
            data={
                **self._creds,
                CONF_COMPANY: "",
                CONF_TRACKING_NUMBER: "",
                CONF_REMARK: "",
            },
        )

    async def async_step_discover(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """自动发现建档：discover_numbers 服务触发，数据来自 pending_discover。"""
        pending_map = self.hass.data[DOMAIN].get("pending_discover", {}) or {}
        pending = pending_map.pop("_next", None)
        if pending is None:
            pending = pending_map.pop(self.flow_id, None)
        pending = pending or {}

        company = pending.get(CONF_COMPANY)
        number = pending.get(CONF_TRACKING_NUMBER)
        creds = pending.get("creds", {})
        remark = pending.get(CONF_REMARK, "")
        source = pending.get(CONF_SOURCE, SOURCE_MANUAL)
        direction = pending.get(CONF_DIRECTION, DIRECTION_RECEIVE)

        await self.async_set_unique_id(f"{company}_{number}")
        self._abort_if_unique_id_configured()
        return self.async_create_entry(
            title=remark or f"{EXPRESS_COMPANIES.get(company, company)} {number}",
            data={
                **creds,
                CONF_COMPANY: company,
                CONF_TRACKING_NUMBER: number,
                CONF_REMARK: remark,
                CONF_SOURCE: source,
                CONF_DIRECTION: direction or DIRECTION_RECEIVE,
            },
        )

    async def async_step_cainiao(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """配置菜鸟自动发现：粘贴 cookie 并立即测试拉取。"""
        errors: dict[str, str] = {}
        if user_input is not None:
            if not CAINIAO_READY:
                errors["base"] = "not_ready"
            else:
                client = CainiaoClient(
                    async_get_clientsession(self.hass),
                    user_input[CONF_CAINIAO_COOKIE],
                )
                try:
                    await client.async_list_parcels()
                except CainiaoCookieError:
                    errors["base"] = "cookie_invalid"
                except CainiaoError:
                    errors["base"] = "cainiao_error"
                else:
                    data = {
                        **self._creds,
                        CONF_COMPANY: "",
                        CONF_TRACKING_NUMBER: "",
                        CONF_REMARK: "",
                        CONF_CAINIAO_COOKIE: user_input[CONF_CAINIAO_COOKIE].strip(),
                        CONF_CAINIAO_ENABLED: True,
                    }
                    settings = _settings_entry(self.hass, DOMAIN)
                    if settings is not None:
                        self.hass.config_entries.async_update_entry(settings, data=data)
                        return self.async_abort(reason="cainiao_configured")
                    await self.async_set_unique_id(
                        f"creds_{self._creds[CONF_EBUSINESS_ID]}"
                    )
                    self._abort_if_unique_id_configured()
                    return self.async_create_entry(title="HA Watcher 设置", data=data)

        return self.async_show_form(
            step_id="cainiao",
            data_schema=vol.Schema(
                {vol.Required(CONF_CAINIAO_COOKIE): str}
            ),
            errors=errors,
        )

    @staticmethod
    def async_get_options_flow(config_entry: config_entries.ConfigEntry):
        return LogisticsOptionsFlow(config_entry)


class LogisticsOptionsFlow(config_entries.OptionsFlow):
    """设置条目选项：签收保留天数 + 菜鸟发现开关/更新 cookie。"""

    def __init__(self, config_entry: config_entries.ConfigEntry) -> None:
        self.entry = config_entry

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        is_settings = not self.entry.data.get(CONF_TRACKING_NUMBER)
        if user_input is not None:
            # 未填写新 cookie 时保留旧值
            if (
                is_settings
                and CONF_CAINIAO_COOKIE in user_input
                and not user_input[CONF_CAINIAO_COOKIE]
            ):
                user_input.pop(CONF_CAINIAO_COOKIE)
            return self.async_create_entry(title="", data=user_input)

        schema: dict[Any, Any] = {
            vol.Required(
                CONF_AUTO_REMOVE_DAYS,
                default=self.entry.options.get(CONF_AUTO_REMOVE_DAYS, DEFAULT_AUTO_REMOVE_DAYS),
            ): vol.All(vol.Coerce(int), vol.Range(min=1, max=60)),
        }
        if is_settings and CAINIAO_READY:
            schema[vol.Required(
                CONF_CAINIAO_ENABLED,
                default=self.entry.options.get(CONF_CAINIAO_ENABLED, True),
            )] = bool
            schema[vol.Optional(CONF_CAINIAO_COOKIE, default="")] = str
        elif not is_settings:
            schema[vol.Required(
                CONF_DIRECTION,
                default=self.entry.options.get(CONF_DIRECTION)
                or self.entry.data.get(CONF_DIRECTION, DIRECTION_RECEIVE),
            )] = _direction_selector()

        return self.async_show_form(step_id="init", data_schema=vol.Schema(schema))
