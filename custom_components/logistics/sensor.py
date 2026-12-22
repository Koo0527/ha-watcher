"""Sensor entity for each tracking entry."""

from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import (
    CONF_COMPANY,
    CONF_DIRECTION,
    CONF_REMARK,
    CONF_TRACKING_NUMBER,
    COOKIE_STATE_DISABLED,
    COOKIE_STATE_ERROR,
    COOKIE_STATE_INVALID,
    COOKIE_STATE_VALID,
    DIRECTION_RECEIVE,
    DOMAIN,
    EXPRESS_COMPANIES,
    EXPRESS_STATUS,
    STATUS_NONE,
)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    coordinator = hass.data[DOMAIN][entry.entry_id]
    if not entry.data.get(CONF_TRACKING_NUMBER):
        async_add_entities([DiscoveryStatusSensor(coordinator, entry)])
    else:
        async_add_entities([LogisticsSensor(coordinator, entry)])


class LogisticsSensor(CoordinatorEntity, SensorEntity):
    """单个运单的物流状态传感器。"""

    _attr_icon = "mdi:package-variant-closed"

    def __init__(self, coordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        self._entry = entry
        company = entry.data[CONF_COMPANY]
        company_name = EXPRESS_COMPANIES.get(company, company)
        remark = entry.data.get(CONF_REMARK, "")

        self._attr_unique_id = entry.entry_id
        self._attr_name = remark or f"{company_name} {entry.data[CONF_TRACKING_NUMBER]}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name=self._attr_name,
            manufacturer="快递鸟",
            model=f"{company_name} 运单 {entry.data[CONF_TRACKING_NUMBER]}",
        )

    @property
    def native_value(self) -> str | None:
        data = self.coordinator.data
        if not data:
            return None
        state = data.get("state")
        if state is None:
            return STATUS_NONE
        return EXPRESS_STATUS.get(state, f"未知状态({state})")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        data = self.coordinator.data or {}
        trace = data.get("traces") or []
        latest = trace[-1] if trace else None
        return {
            "company": self._entry.data[CONF_COMPANY],
            "company_name": EXPRESS_COMPANIES.get(self._entry.data[CONF_COMPANY]),
            "tracking_number": self._entry.data[CONF_TRACKING_NUMBER],
            "source": self._entry.data.get("source", "manual"),
            "direction": self._entry.options.get(CONF_DIRECTION)
            or self._entry.data.get(CONF_DIRECTION, DIRECTION_RECEIVE),
            "trace_source": data.get("trace_source", "kuaidi_niao"),
            "status_code": data.get("state"),
            "is_signed": data.get("ischeck") is True,
            "latest_message": latest.get("message") if latest else None,
            "latest_time": latest.get("time") if latest else None,
            "trace": [
                {"time": item.get("time"), "message": item.get("message")}
                for item in trace
            ],
            "last_update": data.get("fetched_at")
            or getattr(self.coordinator, "last_update_success_time", None),
        }


class DiscoveryStatusSensor(CoordinatorEntity, SensorEntity):
    """发现状态 sensor：显示菜鸟 cookie 状态与自动发现统计（挂在设置条目下）。"""

    _attr_icon = "mdi:radar"

    _STATE_ICON = {
        COOKIE_STATE_VALID: "mdi:check-circle",
        COOKIE_STATE_INVALID: "mdi:alert-circle",
        COOKIE_STATE_ERROR: "mdi:alert",
        COOKIE_STATE_DISABLED: "mdi:pause-circle",
    }

    def __init__(self, coordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        self._entry = entry
        self._attr_unique_id = f"{entry.entry_id}_discovery"
        self._attr_name = "发现状态"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)},
            name="HA Watcher 设置",
            manufacturer="HA Watcher",
            model="自动发现服务",
        )

    @property
    def native_value(self) -> str:
        return (self.coordinator.data or {}).get("cookie_state", "not_configured")

    @property
    def icon(self) -> str:
        state = self.native_value
        if state == COOKIE_STATE_VALID:
            return self._STATE_ICON[COOKIE_STATE_VALID]
        if state in (COOKIE_STATE_INVALID, COOKIE_STATE_ERROR):
            return self._STATE_ICON[state]
        return self._attr_icon

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        data = self.coordinator.data or {}
        state = data.get("cookie_state")
        return {
            "enabled": data.get("enabled", True),
            "cookie_state": state,
            "cookie_ok": state == COOKIE_STATE_VALID,
            "last_run": data.get("last_run"),
            "created_last_run": data.get("created_last_run", 0),
            "discovered_total": data.get("discovered_total", 0),
        }
