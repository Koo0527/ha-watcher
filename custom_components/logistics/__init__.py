"""The HA Watcher integration."""

from __future__ import annotations

import logging

import voluptuous as vol
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.util import dt as dt_util

from .api import KuaidiNiaoClient, KuaidiNiaoError
from .cainiao import (
    CainiaoClient,
    CainiaoCookieError,
    CainiaoError,
    detail_to_result,
)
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
    CONF_SIGNED_AT,
    CONF_TRACKING_NUMBER,
    COOKIE_STATE_DISABLED,
    COOKIE_STATE_ERROR,
    COOKIE_STATE_INVALID,
    COOKIE_STATE_NOT_CONFIGURED,
    COOKIE_STATE_VALID,
    DEFAULT_AUTO_REMOVE_DAYS,
    DEFAULT_POLL_TIMES,
    DIRECTION_RECEIVE,
    DOMAIN,
    EXPRESS_COMPANIES,
    PLATFORMS,
    SERVICE_DISCOVER,
    SERVICE_REFRESH,
    SOURCE_CAINIAO,
    SOURCE_NOTIFICATION,
    TRACE_SOURCE_CAINIAO,
    TRACE_SOURCE_KUAIDINIAO,
)
from .discovery import extract_numbers

_LOGGER = logging.getLogger(__name__)

DISCOVER_SCHEMA = vol.Schema(
    {
        vol.Required("text"): str,
        vol.Optional("remark", default=""): str,
    }
)

REFRESH_SCHEMA = vol.Schema({vol.Required("entity_id"): str})


def _settings_entry(hass: HomeAssistant):
    """全局设置条目（无运单号、含授权信息）。"""
    for entry in hass.config_entries.async_entries(DOMAIN):
        if not entry.data.get(CONF_TRACKING_NUMBER) and entry.data.get(CONF_EBUSINESS_ID):
            return entry
    return None


def _cainiao_cookie(hass: HomeAssistant) -> tuple[str, bool]:
    """读取当前的菜鸟授权配置（仅内存使用，绝不写入日志）。"""
    settings = _settings_entry(hass)
    if settings is None:
        return "", False
    cookie = (
        settings.options.get(CONF_CAINIAO_COOKIE)
        or settings.data.get(CONF_CAINIAO_COOKIE)
        or ""
    )
    enabled = bool(settings.options.get(CONF_CAINIAO_ENABLED, True))
    return cookie, enabled


def _new_cainiao_client(hass: HomeAssistant) -> CainiaoClient | None:
    """按当前选项构造菜鸟客户端；每次现取 cookie，选项更新后无需重载即可生效。"""
    if not CAINIAO_READY:
        return None
    cookie, enabled = _cainiao_cookie(hass)
    if not enabled or not cookie:
        return None
    client = CainiaoClient(async_get_clientsession(hass), cookie)
    return client if client.configured else None


def _auto_remove_days(hass: HomeAssistant) -> int:
    """签收保留天数：优先取全局设置条目的选项。"""
    settings = _settings_entry(hass)
    if settings is not None:
        return settings.options.get(CONF_AUTO_REMOVE_DAYS, DEFAULT_AUTO_REMOVE_DAYS)
    return DEFAULT_AUTO_REMOVE_DAYS


class LogisticsCoordinator(DataUpdateCoordinator[dict | None]):
    """按运单查询快递鸟，每日定时刷新。"""

    def __init__(self, hass: HomeAssistant, client: KuaidiNiaoClient, entry: ConfigEntry) -> None:
        super().__init__(
            hass,
            _LOGGER,
            name=f"ha_watcher_{entry.data[CONF_TRACKING_NUMBER]}",
            update_interval=None,
        )
        self.client = client
        self.entry = entry
        self._time_unsubs = []

    def schedule_daily_refresh(self) -> None:
        for hour, minute in DEFAULT_POLL_TIMES:
            self._time_unsubs.append(
                async_track_time_change(
                    self.hass, self._scheduled_refresh, hour=hour, minute=minute, second=0
                )
            )

    async def _scheduled_refresh(self, now) -> None:
        await self.async_refresh()

    async def async_shutdown(self) -> None:
        while self._time_unsubs:
            self._time_unsubs.pop()()

    async def _async_fetch_cainiao(self) -> dict | None:
        """菜鸟详情接口（主数据源）；未启用/失效/失败时返回 None，交给快递鸟兜底。"""
        client = _new_cainiao_client(self.hass)
        if client is None:
            return None
        try:
            detail = await client.async_get_detail(
                self.entry.data[CONF_TRACKING_NUMBER],
                self.entry.data.get(CONF_COMPANY, ""),
            )
        except CainiaoCookieError as err:
            _LOGGER.warning("菜鸟登录态失效，本次回退快递鸟查询: %s", err)
            return None
        except CainiaoError as err:
            _LOGGER.warning("菜鸟轨迹查询失败，本次回退快递鸟查询: %s", err)
            return None
        if not detail.traces:
            # 尚未揽收的新单可能暂无 transitList，状态仍以菜鸟返回为准
            _LOGGER.debug(
                "菜鸟详情暂无轨迹: %s", self.entry.data[CONF_TRACKING_NUMBER]
            )
        return detail_to_result(detail)

    async def _async_fetch_kuaidiniao(self) -> dict:
        """快递鸟即时查询（兜底数据源）。"""
        try:
            result = await self.client.async_query(
                self.entry.data[CONF_COMPANY],
                self.entry.data[CONF_TRACKING_NUMBER],
            )
        except KuaidiNiaoError as err:
            raise UpdateFailed(str(err)) from err
        result = dict(result)
        result["trace_source"] = TRACE_SOURCE_KUAIDINIAO
        return result

    async def _async_update_data(self) -> dict | None:
        # 轨迹优先走菜鸟详情接口；未配置/停用/失败时才调用快递鸟（不再定时轮询快递鸟）
        result = await self._async_fetch_cainiao()
        if result is None:
            result = await self._async_fetch_kuaidiniao()
        result = dict(result)
        result["fetched_at"] = dt_util.utcnow().isoformat()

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
            _auto_remove_days(self.hass),
        )


class DiscoveryCoordinator(DataUpdateCoordinator[dict]):
    """全局发现协调器：菜鸟拉列表 → 自动建档。挂在设置条目下。"""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        super().__init__(hass, _LOGGER, name="ha_watcher_discovery", update_interval=None)
        self.entry = entry
        self._time_unsubs = []
        self.discovered_total = 0
        self._last_notified_state: str | None = None
        self._client = None
        cookie = entry.options.get(CONF_CAINIAO_COOKIE) or entry.data.get(CONF_CAINIAO_COOKIE)
        if cookie:
            self._client = CainiaoClient(async_get_clientsession(hass), cookie)

    def schedule_daily(self) -> None:
        for hour, minute in DEFAULT_POLL_TIMES:
            self._time_unsubs.append(
                async_track_time_change(
                    self.hass, self._scheduled_refresh, hour=hour, minute=minute, second=0
                )
            )

    async def _scheduled_refresh(self, now) -> None:
        await self.async_refresh()

    async def async_shutdown(self) -> None:
        while self._time_unsubs:
            self._time_unsubs.pop()()

    def _status(self, created: int = 0) -> dict:
        return {
            "cookie_state": getattr(self, "cookie_state", COOKIE_STATE_NOT_CONFIGURED),
            "last_run": dt_util.utcnow().isoformat(),
            "created_last_run": created,
            "discovered_total": self.discovered_total,
            "enabled": self.entry.options.get(CONF_CAINIAO_ENABLED, True),
        }

    def _notify_state_change(self, state: str, message: str) -> None:
        """cookie 状态变化时只提醒一次，避免每个定时点重复推送。"""
        if self._last_notified_state != state:
            self._last_notified_state = state
            hass = self.hass
            hass.components.persistent_notification.async_create(
                message, title="HA Watcher（菜鸟自动发现）"
            )

    async def _async_update_data(self) -> dict:
        if not CAINIAO_READY:
            self.cookie_state = COOKIE_STATE_NOT_CONFIGURED
            return self._status()

        if not self.entry.options.get(CONF_CAINIAO_ENABLED, True):
            self.cookie_state = COOKIE_STATE_DISABLED
            return self._status()

        if self._client is None:
            self.cookie_state = COOKIE_STATE_NOT_CONFIGURED
            return self._status()

        try:
            parcels = await self._client.async_list_parcels()
        except CainiaoCookieError:
            self.cookie_state = COOKIE_STATE_INVALID
            self._notify_state_change(
                COOKIE_STATE_INVALID,
                "菜鸟 cookie 已失效，请到「HA Watcher 设置」条目的选项里粘贴新 cookie。",
            )
            return self._status()
        except CainiaoError as err:
            self.cookie_state = COOKIE_STATE_ERROR
            self._notify_state_change(COOKIE_STATE_ERROR, f"菜鸟接口调用失败：{err}")
            return self._status()

        self.cookie_state = COOKIE_STATE_VALID
        created = 0
        for parcel in parcels:
            if await self._create_parcel_entry(parcel):
                created += 1
        self.discovered_total += created
        if created:
            _LOGGER.info("菜鸟自动发现新增 %s 个运单", created)
        return self._status(created)

    async def _create_parcel_entry(self, parcel) -> bool:
        """按菜鸟运单自动建档：公司名映射 ShipperCode，缺失时回退快递鸟识别。"""
        number = getattr(parcel, "number", "")
        if not number:
            return False

        # 已签收的包裹不自动建档（只跟踪未签收运单）
        if _is_signed(parcel):
            return False

        existing = {
            e.data.get(CONF_TRACKING_NUMBER)
            for e in self.hass.config_entries.async_entries(DOMAIN)
        }
        if number in existing:
            return False

        creds = _find_creds(self.hass)
        if creds is None:
            return False

        company_code = _match_company(getattr(parcel, "company", ""))
        if not company_code:
            client = KuaidiNiaoClient(
                async_get_clientsession(self.hass),
                creds[CONF_EBUSINESS_ID],
                creds[CONF_API_KEY],
            )
            try:
                company_code = await client.async_recognize(number)
            except KuaidiNiaoError as err:
                _LOGGER.warning("识别单号 %s 失败: %s", number, err)
                return False
        if not company_code:
            _LOGGER.info("菜鸟运单 %s 无法确定快递公司，跳过", number)
            return False

        # 注意：source=discover 时 async_init 会立即执行 async_step_discover，
        # 因此 pending 必须在 async_init 之前放入固定槽位（key "_next"）。
        pending = self.hass.data[DOMAIN].setdefault("pending_discover", {})
        pending["_next"] = {
            "creds": creds,
            CONF_COMPANY: company_code,
            CONF_TRACKING_NUMBER: number,
            CONF_REMARK: "",
            CONF_SOURCE: SOURCE_CAINIAO,
            CONF_DIRECTION: getattr(parcel, "direction", DIRECTION_RECEIVE)
            or DIRECTION_RECEIVE,
        }
        result = await self.hass.config_entries.flow.async_init(
            DOMAIN, context={"source": "discover"}
        )
        if isinstance(result, dict) and result.get("type") == "form":
            result = await self.hass.config_entries.flow.async_configure(
                result["flow_id"], {}
            )
        if isinstance(result, dict) and result.get("type") == "create_entry":
            _LOGGER.info("菜鸟自动发现新增运单 %s（%s）", number, company_code)
            return True
        return False


def _is_signed(parcel) -> bool:
    """菜鸟包裹是否已签收（状态码 SIGN 或文案含已签收）。"""
    code = (getattr(parcel, "status_code", "") or "").strip().upper()
    text = getattr(parcel, "status_text", "") or ""
    return code in ("SIGN", "SIGNED") or "已签收" in text


def _match_company(cainiao_name: str) -> str | None:
    """菜鸟承运商名称/编码 → 快递鸟 ShipperCode。"""
    if not cainiao_name:
        return None
    name = cainiao_name.strip().upper()
    # 菜鸟 partnerName/partnerCode 与快递鸟编码不一致的别名
    alias = {
        "京东快递": "JD",
        "JDLEX": "JD",
        "菜鸟速递": "CNPE",
        "ZMKM": "CNPE",
    }
    if name in alias:
        return alias[name]
    # 快递鸟编码直接命中（菜鸟有时返回 ZTO/SF 等编码）
    if name in EXPRESS_COMPANIES:
        return name
    # 中文名匹配（"中通快递"↔"中通"等包含关系）
    for code, cn_name in EXPRESS_COMPANIES.items():
        if cn_name in cainiao_name or cainiao_name in cn_name:
            return code
    return None


def _find_creds(hass: HomeAssistant) -> dict[str, str] | None:
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.data.get(CONF_EBUSINESS_ID) and entry.data.get(CONF_API_KEY):
            return {
                CONF_EBUSINESS_ID: entry.data[CONF_EBUSINESS_ID],
                CONF_API_KEY: entry.data[CONF_API_KEY],
            }
    return None


def _notify(hass: HomeAssistant, message: str) -> None:
    hass.components.persistent_notification.async_create(message, title="HA Watcher（自动发现）")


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

            # 同 _create_parcel_entry：pending 先放 "_next"，async_init 会立即执行 discover 步骤
            pending = hass.data[DOMAIN].setdefault("pending_discover", {})
            pending["_next"] = {
                "creds": creds,
                CONF_COMPANY: company,
                CONF_TRACKING_NUMBER: num,
                CONF_REMARK: remark,
                CONF_SOURCE: SOURCE_NOTIFICATION,
            }
            result = await hass.config_entries.flow.async_init(
                DOMAIN, context={"source": "discover"}
            )
            if isinstance(result, dict) and result.get("type") == "form":
                result = await hass.config_entries.flow.async_configure(
                    result["flow_id"], {}
                )
            if isinstance(result, dict) and result.get("type") == "create_entry":
                created.append(f"{EXPRESS_COMPANIES.get(company, company)} {num}")
                existing.add(num)

        lines = []
        if created:
            lines.append("✅ 新增运单：" + "、".join(created))
        if skipped:
            lines.append("↩️ 已存在，跳过：" + "、".join(skipped))
        if unknown:
            lines.append("❓ 无法识别快递公司：" + "、".join(unknown))
        _notify(hass, "\n".join(lines))

    hass.services.async_register(
        DOMAIN, SERVICE_DISCOVER, _handle_discover, schema=DISCOVER_SCHEMA
    )

    async def _handle_refresh(call: ServiceCall) -> dict:
        """手动刷新单个运单：菜鸟优先、快递鸟兜底，返回响应供卡片展示结果。"""
        entity_id = call.data["entity_id"]
        ent_reg = er.async_get(hass)
        ent = ent_reg.async_get(entity_id)
        if ent is None or ent.platform != DOMAIN:
            return {"ok": False, "error": "unknown_entity", "message": "找不到该物流运单实体"}
        coordinator = hass.data.get(DOMAIN, {}).get(ent.unique_id)
        if not isinstance(coordinator, LogisticsCoordinator):
            return {"ok": False, "error": "not_refreshable", "message": "该实体不支持刷新轨迹"}
        await coordinator.async_refresh()
        if not coordinator.last_update_success:
            return {"ok": False, "error": "refresh_failed", "message": "刷新失败，请检查菜鸟授权或网络"}
        data = coordinator.data or {}
        return {
            "ok": True,
            "entity_id": entity_id,
            "source": data.get("trace_source", TRACE_SOURCE_KUAIDINIAO),
            "traces": len(data.get("traces") or []),
            "state": data.get("state"),
            "signed": bool(data.get("ischeck")),
            "updated": dt_util.utcnow().isoformat(),
        }

    hass.services.async_register(
        DOMAIN,
        SERVICE_REFRESH,
        _handle_refresh,
        schema=REFRESH_SCHEMA,
        supports_response=SupportsResponse.OPTIONAL,
    )


def _schedule_cleanup(hass: HomeAssistant) -> None:
    """每天 20:00 清理签收超期的运单条目。"""

    if hass.data[DOMAIN].get("_cleanup_unsub") is not None:
        return

    async def _cleanup(now) -> None:
        days = _auto_remove_days(hass)
        for entry in list(hass.config_entries.async_entries(DOMAIN)):
            signed_at = entry.data.get(CONF_SIGNED_AT)
            if not signed_at:
                continue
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
    hass.http.register_view(CardView())
    _register_services(hass)
    _schedule_cleanup(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    hass.data.setdefault(DOMAIN, {})

    if not entry.data.get(CONF_TRACKING_NUMBER):
        # 全局设置条目：承载发现协调器与状态 sensor
        coordinator = DiscoveryCoordinator(hass, entry)
        await coordinator.async_config_entry_first_refresh()
        coordinator.schedule_daily()
        hass.data[DOMAIN][entry.entry_id] = coordinator
        await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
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
            hass.async_create_task(resources.async_create_item({"url": CARD_URL, "res_type": "module"}))
            _LOGGER.info("已自动注册 Lovelace 资源: %s", CARD_URL)

    try:
        _register()
    except Exception:  # noqa: BLE001 - 注册失败不影响集成运行
        _LOGGER.warning(
            "自动注册 Lovelace 资源失败，请在仪表盘手动添加资源 %s", CARD_URL
        )
