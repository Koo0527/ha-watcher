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
    CONF_REMARK,
    CONF_TRACKING_NUMBER,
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
            "status_code": data.get("state"),
            "is_signed": data.get("ischeck") is True,
            "latest_message": latest.get("message") if latest else None,
            "latest_time": latest.get("time") if latest else None,
            "trace": [
                {"time": item.get("time"), "message": item.get("message")}
                for item in trace
            ],
            "last_update": getattr(self.coordinator, "last_update_success_time", None),
        }
