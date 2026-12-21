"""The Logistics Tracker integration."""

from __future__ import annotations

import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import KuaidiNiaoClient, KuaidiNiaoError
from .const import (
    CONF_API_KEY,
    CONF_EBUSINESS_ID,
    DEFAULT_POLL_TIMES,
    DOMAIN,
    PLATFORMS,
)

_LOGGER = logging.getLogger(__name__)


class LogisticsCoordinator(DataUpdateCoordinator[dict | None]):
    """按运单查询快递鸟，每日定时刷新（上午两次、下午两次）。"""

    def __init__(self, hass: HomeAssistant, client: KuaidiNiaoClient, entry: ConfigEntry) -> None:
        super().__init__(
            hass,
            _LOGGER,
            name=f"logistics_{entry.data['tracking_number']}",
            update_interval=None,  # 禁用均匀轮询，改用每日定时刷新
        )
        self.client = client
        self.entry = entry
        self._time_unsubs = []

    def schedule_daily_refresh(self) -> None:
        """在 DEFAULT_POLL_TIMES 指定的时刻各触发一次刷新。"""
        for hour, minute in DEFAULT_POLL_TIMES:
            self._time_unsubs.append(
                async_track_time_change(
                    self.hass, self._scheduled_refresh, hour=hour, minute=minute, second=0
                )
            )

    async def _scheduled_refresh(self, now) -> None:
        await self.async_refresh()

    async def async_shutdown(self) -> None:
        """取消定时器。"""
        while self._time_unsubs:
            self._time_unsubs.pop()()

    async def _async_update_data(self) -> dict | None:
        try:
            return await self.client.async_query(
                self.entry.data["company"],
                self.entry.data["tracking_number"],
            )
        except KuaidiNiaoError as err:
            raise UpdateFailed(str(err)) from err


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """注册卡片静态资源 HTTP 视图。"""
    from .http import CardView

    hass.http.register_view(CardView(hass))
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    client = KuaidiNiaoClient(
        async_get_clientsession(hass),
        entry.data[CONF_EBUSINESS_ID],
        entry.data[CONF_API_KEY],
    )
    coordinator = LogisticsCoordinator(hass, client, entry)
    await coordinator.async_config_entry_first_refresh()
    coordinator.schedule_daily_refresh()

    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    _ensure_lovelace_resource(hass)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unload_ok:
        coordinator = hass.data[DOMAIN].pop(entry.entry_id)
        await coordinator.async_shutdown()
    return unload_ok


def _ensure_lovelace_resource(hass: HomeAssistant) -> None:
    """尽力在仪表盘（storage 模式）自动注册卡片资源，失败则提示手动添加。"""
    CARD_URL = "/api/logistics/card.js"

    def _register() -> None:
        lovelace = hass.data.get("lovelace")
        if lovelace is None:
            return
        resources = lovelace.get("resources") if isinstance(lovelace, dict) else getattr(lovelace, "resources", None)
        if resources is None:
            return
        existing = [r["url"] for r in resources.async_items() if isinstance(r, dict)]
        if CARD_URL not in existing:
            hass.async_create_task(resources.async_create_item({"url": CARD_URL, "type": "module"}))
            _LOGGER.info("已自动注册 Lovelace 资源: %s", CARD_URL)

    try:
        _register()
    except Exception:  # noqa: BLE001 - 注册失败不影响集成运行
        _LOGGER.warning(
            "自动注册 Lovelace 资源失败，请在仪表盘手动添加资源 %s", CARD_URL
        )
