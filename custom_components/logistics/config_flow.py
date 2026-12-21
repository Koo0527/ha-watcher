"""Config flow to add logistics tracking entries."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant import config_entries
from homeassistant.data_entry_flow import FlowResult
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .api import KuaidiNiaoAuthError, KuaidiNiaoClient, KuaidiNiaoQueryError
from .const import (
    CONF_API_KEY,
    CONF_COMPANY,
    CONF_EBUSINESS_ID,
    CONF_ONLY_SAVE_AUTH,
    CONF_REMARK,
    CONF_TRACKING_NUMBER,
    DOMAIN,
    EXPRESS_COMPANIES,
)


def _track_schema() -> vol.Schema:
    return vol.Schema(
        {
            vol.Required(CONF_COMPANY): vol.In(
                {code: name for code, name in EXPRESS_COMPANIES.items()}
            ),
            vol.Required(CONF_TRACKING_NUMBER): str,
            vol.Optional(CONF_REMARK, default=""): str,
            vol.Optional(CONF_ONLY_SAVE_AUTH, default=False): bool,
        }
    )


class LogisticsConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """处理物流集成配置流。"""

    VERSION = 1

    def __init__(self) -> None:
        self._creds: dict[str, str] = {}

    def _existing_creds(self) -> dict[str, str] | None:
        """复用已有条目里的授权信息，后续运单不必重复填写。"""
        for entry in self.hass.config_entries.async_entries(DOMAIN):
            if entry.data.get(CONF_EBUSINESS_ID) and entry.data.get(CONF_API_KEY):
                return {
                    CONF_EBUSINESS_ID: entry.data[CONF_EBUSINESS_ID],
                    CONF_API_KEY: entry.data[CONF_API_KEY],
                }
        return None

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """第一步：授权信息（已有条目则跳过）或直接进入运单表单。"""
        creds = self._existing_creds()
        if creds is not None:
            self._creds = creds
            return await self.async_step_track()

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
            # 快递鸟校验签名在先：探测请求若未抛授权错误，说明凭据有效
            try:
                await client.async_query("ZTO", "00000000000000")
            except KuaidiNiaoAuthError:
                errors["base"] = "auth_failed"
            except KuaidiNiaoQueryError:
                errors["base"] = "query_failed"
            else:
                return await self.async_step_track()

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

    async def async_step_track(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """第二步：添加运单（或仅保存授权信息）。"""
        errors: dict[str, str] = {}
        if user_input is not None:
            creds = self._creds

            # 勾选"仅保存授权信息"：创建凭据条目，供自动发现复用
            if user_input.get(CONF_ONLY_SAVE_AUTH):
                await self.async_set_unique_id(f"creds_{creds[CONF_EBUSINESS_ID]}")
                self._abort_if_unique_id_configured()
                return self.async_create_entry(
                    title="快递鸟授权信息",
                    data={
                        **creds,
                        CONF_COMPANY: user_input[CONF_COMPANY],
                        CONF_TRACKING_NUMBER: "",
                        CONF_REMARK: "",
                    },
                )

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
                # "暂无轨迹"返回空结果不抛异常，可正常创建条目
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
                    data={**self._creds, **user_input, CONF_TRACKING_NUMBER: number},
                )

        return self.async_show_form(
            step_id="track",
            data_schema=_track_schema(),
            errors=errors,
        )

    async def async_step_discover(self, user_input: dict[str, Any] | None = None) -> FlowResult:
        """自动发现建档：由 discover_numbers 服务触发，数据来自 pending_discover。"""
        pending = (self.hass.data[DOMAIN].get("pending_discover", {}) or {}).pop(
            self.flow_id, None
        ) or {}

        company = pending.get(CONF_COMPANY)
        number = pending.get(CONF_TRACKING_NUMBER)
        creds = pending.get("creds", {})
        remark = pending.get(CONF_REMARK, "")

        await self.async_set_unique_id(f"{company}_{number}")
        self._abort_if_unique_id_configured()
        return self.async_create_entry(
            title=remark or f"{EXPRESS_COMPANIES.get(company, company)} {number}",
            data={**creds, CONF_COMPANY: company, CONF_TRACKING_NUMBER: number, CONF_REMARK: remark},
        )
