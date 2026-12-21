"""The Logistics Tracker integration."""

from __future__ import annotations

import logging

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .api import KuaidiNiaoClient, KuaidiNiaoError
from .const import (
    CONF_API_KEY,
    CONF_AUTO_REMOVE_DAYS,
    CONF_COMPANY,
    CONF_EBUSINESS_ID,
    CONF_REMARK,
    CONF_SIGNED_AT,
    CONF_TRACKING_NUMBER,
    DEFAULT_AUTO_REMOVE_DAYS,
    DEFAULT_POLL_TIMES,
    DOMAIN,
    PLATFORMS,
    SERVICE_DISCOVER,
    EXPRESS_COMPANIES,
)
from .discovery import extract_numbers

_LOGGER = logging.getLogger(__name__)

DISCOVER_SCHEMA = vol.Schema(
    {
        vol.Required("text"): str,
        vol.Optional("remark", default=""): str,
    }
)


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
            result = await self.client.async_query(
                self.entry.data[CONF_COMPANY],
                self.entry.data[CONF_TRACKING_NUMBER],
            )
        except KuaidiNiaoError as err:
            raise UpdateFailed(str(err)) from err

        # 首次发现签收时记录时间，供自动清理判断
        if result.get("state") == "3" and not self.entry.data.get(CONF_SIGNED_AT):
            self.hass.async_create_task(self._mark_signed())
        return result

    async def _mark_signed(self) -> None:
        self.hass.config_entries.async_update_entry(
            self.entry,
            data={**self.entry.data, CONF_SIGNED_AT: dt_util.utcnow().isoformat()},
        )
        _LOGGER.info(
            "运单 %s 已签收，将于签收 %s 天后自动清理",
            self.entry.data[CONF_TRACKING_NUMBER],
            self.entry.options.get(CONF_AUTO_REMOVE_DAYS, DEFAULT_AUTO_REMOVE_DAYS),
        )


def _find_creds(hass: HomeAssistant) -> dict[str, str] | None:
    """从已有条目中找到快递鸟授权信息。"""
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.data.get(CONF_EBUSINESS_ID) and entry.data.get(CONF_API_KEY):
            return {
                CONF_EBUSINESS_ID: entry.data[CONF_EBUSINESS_ID],
                CONF_API_KEY: entry.data[CONF_API_KEY],
            }
    return None


def _notify(hass: HomeAssistant, message: str) -> None:
    hass.components.persistent_notification.async_create(
        message, title="物流跟踪（自动发现）"
    )


def _register_services(hass: HomeAssistant) -> None:
    """注册 discover_numbers 服务：从文本提取运单号并自动建档。"""

    async def _handle_discover(call: ServiceCall) -> None:
        text: str = call.data["text"]
        remark: str = call.data["remark"]

        numbers = extract_numbers(text)
        if not numbers:
            _notify(hass, "文本中未发现疑似快递单号。")
            return

        creds = _find_creds(hass)
        if creds is None:
            _notify(hass, "尚未配置快递鸟授权信息，请先通过「添加集成」完成一次配置。")
            return

        client = KuaidiNiaoClient(
            async_get_clientsession(hass), creds[CONF_EBUSINESS_ID], creds[CONF_API_KEY]
        )
        existing = {
            e.data.get(CONF_TRACKING_NUMBER)
            for e in hass.config_entries.async_entries(DOMAIN)
        }
        created: list[str] = []
        skipped: list[str] = []
        unknown: list[str] = []

        for num in numbers:
            if num in existing:
                skipped.append(num)
                continue
            try:
                company = await client.async_recognize(num)
            except KuaidiNiaoError as err:
                _LOGGER.warning("识别单号 %s 失败: %s", num, err)
                company = None
            if not company:
                unknown.append(num)
                continue

            flow = await hass.config_entries.flow.async_init(
                DOMAIN, context={"source": "discover"}
            )
            pending = hass.data[DOMAIN].setdefault("pending_discover", {})
            pending[flow["flow_id"]] = {
                "creds": creds,
                CONF_COMPANY: company,
                CONF_TRACKING_NUMBER: num,
                CONF_REMARK: remark,
            }
            result = await hass.config_entries.flow.async_configure(flow["flow_id"], {})
            if result["type"] == "create_entry":
                created.append(f"{EXPRESS_COMPANIES.get(company, company)} {num}")
                existing.add(num)

        lines = []
        if created:
            lines.append("✅ 新增运单：" + "、".join(created))
        if skipped:
            lines.append("↩️ 已存在，跳过：" + "、".join(skipped))
        if unknown:
            lines.append(
                "❓ 无法识别快递公司：" + "、".join(unknown)
                + "（可能是非快递单号，或识别接口未覆盖）"
            )
        _notify(hass, "\n".join(lines))

    hass.services.async_register(
        DOMAIN, SERVICE_DISCOVER, _handle_discover, schema=DISCOVER_SCHEMA
    )


def _schedule_cleanup(hass: HomeAssistant) -> None:
    """每天 20:00 清理签收超期的运单条目。"""

    if hass.data[DOMAIN].get("_cleanup_unsub") is not None:
        return

    async def _cleanup(now) -> None:
        for entry in list(hass.config_entries.async_entries(DOMAIN)):
            signed_at = entry.data.get(CONF_SIGNED_AT)
            if not signed_at:
                continue
            days = entry.options.get(CONF_AUTO_REMOVE_DAYS, DEFAULT_AUTO_REMOVE_DAYS)
            signed_dt = dt_util.parse_datetime(signed_at)
            if signed_dt is None:
                continue
            if (dt_util.utcnow() - signed_dt).days >= days:
                _LOGGER.info(
                    "运单 %s 签收超过 %s 天，自动删除条目",
                    entry.data.get(CONF_TRACKING_NUMBER),
                    days,
                )
                await hass.config_entries.async_remove(entry.entry_id)

    hass.data[DOMAIN]["_cleanup_unsub"] = async_track_time_change(
        hass, _cleanup, hour=20, minute=0, second=0
    )


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """注册卡片 HTTP 视图、发现服务与每日清理任务。"""
    from .http import CardView

    hass.data.setdefault(DOMAIN, {})
    hass.http.register_view(CardView(hass))
    _register_services(hass)
    _schedule_cleanup(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    hass.data.setdefault(DOMAIN, {})

    if not entry.data.get(CONF_TRACKING_NUMBER):
        # 仅授权条目：只提供凭据，不生成传感器
        hass.data[DOMAIN][entry.entry_id] = None
        _ensure_lovelace_resource(hass)
        return True

    client = KuaidiNiaoClient(
        async_get_clientsession(hass),
        entry.data[CONF_EBUSINESS_ID],
        entry.data[CONF_API_KEY],
    )
    coordinator = LogisticsCoordinator(hass, client, entry)
    await coordinator.async_config_entry_first_refresh()
    coordinator.schedule_daily_refresh()

    hass.data[DOMAIN][entry.entry_id] = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    _ensure_lovelace_resource(hass)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    coordinator = hass.data[DOMAIN].get(entry.entry_id)
    if coordinator is None:
        # 仅授权条目
        hass.data[DOMAIN].pop(entry.entry_id, None)
        return True

    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unload_ok:
        hass.data[DOMAIN].pop(entry.entry_id)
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
