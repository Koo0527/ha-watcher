"""菜鸟裹裹 自动发现客户端（骨架）。

等待用户提供有效 cookie / 抓包样本后补全：
- LIST_API_PATH：抓包到的列表接口路径（如 /h5/mtop.xxx/1.0/）
- APP_KEY：抓包请求中的 appKey
- _parse_parcels：按真实响应 JSON 结构解析运单列表

签名算法（MTOP H5 网关通用，实现待验证）：
sign = md5(token + "&" + t + "&" + appKey + "&" + data)
其中 token 取自 cookie 的 _m_h5_tk 字段（下划线前半段）。
"""

from __future__ import annotations

import hashlib
import json
import time
from dataclasses import dataclass, field

import aiohttp

from .const import CAINIAO_READY


class CainiaoError(Exception):
    """菜鸟接口基础异常。"""


class CainiaoCookieError(CainiaoError):
    """cookie 登录态失效。"""


@dataclass
class CainiaoParcel:
    """菜鸟返回的单个运单。"""

    number: str
    company: str = ""          # 菜鸟返回的快递公司名，映射 ShipperCode 用
    status_text: str = ""
    traces: list[dict] = field(default_factory=list)


class CainiaoClient:
    """菜鸟 H5 MTOP 客户端骨架：接口路径与解析留待抓包后填充。"""

    LIST_API_PATH = ""   # TODO: 抓包后填入，如 "/h5/mtop.xxx.queryparcellist/1.0/"
    APP_KEY = ""         # TODO: 抓包后填入

    def __init__(self, session: aiohttp.ClientSession, cookie: str) -> None:
        self._session = session
        self._cookie = cookie.strip()

    @property
    def configured(self) -> bool:
        return bool(self.LIST_API_PATH and self.APP_KEY and self._cookie)

    @staticmethod
    def _extract_token(cookie: str) -> str:
        """从 cookie 中取 _m_h5_tk 的 token 段。"""
        for part in cookie.split(";"):
            if "_m_h5_tk" in part and "=" in part:
                value = part.split("=", 1)[1].strip()
                return value.split("_")[0]
        return ""

    def _sign(self, token: str, t: str, data: str) -> str:
        raw = f"{token}&{t}&{self.APP_KEY}&{data}"
        return hashlib.md5(raw.encode("utf-8")).hexdigest()

    async def async_list_parcels(self) -> list[CainiaoParcel]:
        """拉取名下运单列表。真实实现待抓包后补全。"""
        if not CAINIAO_READY or not self.configured:
            raise CainiaoError("菜鸟接口参数尚未配置（等待抓包样本）")

        t = str(int(time.time() * 1000))
        data = json.dumps({}, separators=(",", ":"))  # TODO: 按抓包请求体补全
        token = self._extract_token(self._cookie)
        payload = {
            "appKey": self.APP_KEY,
            "t": t,
            "sign": self._sign(token, t, data),
            "data": data,
            # TODO: 按抓包补全其余网关参数（api、v、type、cookie 头等）
        }
        url = f"https://h5api.m.cainiao.com{self.LIST_API_PATH}"
        headers = {"Cookie": self._cookie}
        try:
            async with self._session.get(
                url, params=payload, headers=headers, timeout=aiohttp.ClientTimeout(total=15)
            ) as resp:
                result = await resp.json(content_type=None)
        except (aiohttp.ClientError, TimeoutError, ValueError) as err:
            raise CainiaoError(f"网络请求失败: {err}") from err

        return self._parse_parcels(result)

    def _parse_parcels(self, result: dict) -> list[CainiaoParcel]:
        """解析运单列表。TODO: 按真实响应结构实现。"""
        ret = str(result.get("ret", [""]))
        if "FAIL_SYS_SESSION_EXPIRED" in ret or "SESSION_EXPIRED" in ret:
            raise CainiaoCookieError("cookie 登录态失效")
        # TODO: 解析 data.data 中的运单列表 → list[CainiaoParcel]
        return []
