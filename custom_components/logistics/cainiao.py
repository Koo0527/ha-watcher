"""菜鸟（淘宝 H5 MTOP 网关）自动发现客户端。

接口事实来源：GuoTrace / ParcelHelper（GPL-3.0）逆向确认的公开协议参数
（网关地址、API 名称、appKey、签名规则）。本文件为原创实现，未复制其代码。

协议要点：
- 网关 https://h5api.m.taobao.com/h5/{api}/1.0/
- 签名 md5(token & t & appKey & data_json)，token 为 cookie _m_h5_tk 前缀
- token 过期时网关会在响应 Set-Cookie 中下发新 _m_h5_tk，需携带新 cookie 重试
"""

from __future__ import annotations

import hashlib
import json
import time
from dataclasses import dataclass, field
from http.cookies import SimpleCookie
from typing import Any

import aiohttp

from .const import CAINIAO_READY


class CainiaoError(Exception):
    """菜鸟接口基础异常。"""


class CainiaoCookieError(CainiaoError):
    """cookie 登录态失效。"""


class CainiaoRateLimitError(CainiaoError):
    """接口限流。"""


MTOP_BASE = "https://h5api.m.taobao.com/h5"
MTOP_APP_KEY = "12574478"
LIST_API = "mtop.cainiao.lpc.packageservice.queryPdsPackageDataList"
LIST_VERSION = "1.0"
DEFAULT_USER_AGENT = (
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/122.0 Mobile Safari/537.36"
)

# 身份字段用于账号指纹；签名 token 字段单独参与签名
_IDENTITY_KEYS = ("unb", "lgc", "tracknick", "_nk_", "cookie2")


@dataclass
class CainiaoParcel:
    """菜鸟列表返回的单个运单。"""

    number: str
    company: str = ""       # 承运商名称/编码（用于映射快递鸟 ShipperCode）
    status_text: str = ""
    status_code: str = ""   # 菜鸟原始状态码，如 TRANSPORT / CONSIGN / SIGN


def normalize_cookie(raw: str) -> dict[str, str]:
    """接受两种格式：EditThisCookie JSON 数组、浏览器 Cookie 头字符串。"""
    raw = (raw or "").strip()
    if not raw:
        return {}
    if raw.startswith("["):
        try:
            items = json.loads(raw)
            if isinstance(items, list):
                return {
                    str(item["name"]).strip(): str(item["value"]).strip()
                    for item in items
                    if isinstance(item, dict) and item.get("name")
                }
        except (ValueError, TypeError, KeyError):
            pass
    cookies: dict[str, str] = {}
    for section in raw.split(";"):
        name, sep, value = section.strip().partition("=")
        if sep and name:
            cookies[name.strip()] = value.strip()
    return cookies


def format_cookie_header(cookies: dict[str, str]) -> str:
    return "; ".join(f"{k}={v}" for k, v in cookies.items() if k and v)


def extract_token(cookies: dict[str, str]) -> str:
    """_m_h5_tk 值的前缀段即为签名 token。"""
    return cookies.get("_m_h5_tk", "").split("_", 1)[0]


def _md5(text: str) -> str:
    return hashlib.md5(text.encode("utf-8")).hexdigest()


def _as_dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _first(row: dict[str, Any], keys: tuple[str, ...]) -> str:
    for key in keys:
        value = row.get(key)
        if isinstance(value, (str, int, float)) and str(value).strip():
            return str(value).strip()
    return ""


class CainiaoClient:
    """菜鸟 H5 MTOP 客户端（列表查询 + token 自动轮换）。"""

    def __init__(
        self,
        session: aiohttp.ClientSession,
        cookie: str,
        user_agent: str = DEFAULT_USER_AGENT,
    ) -> None:
        self._session = session
        self._cookies = normalize_cookie(cookie)
        self._user_agent = user_agent

    @property
    def configured(self) -> bool:
        return bool(self._cookies) and bool(extract_token(self._cookies))

    @property
    def account_hint(self) -> str:
        """脱敏的账号提示（不回显完整 cookie）。"""
        for key in ("tracknick", "_nk_", "lgc", "unb"):
            value = self._cookies.get(key, "")
            if value:
                return f"{key}:{value[:2]}***" if len(value) > 4 else key
        return "cainiao"

    def _sign(self, token: str, t: str, data_json: str) -> str:
        return _md5(f"{token}&{t}&{MTOP_APP_KEY}&{data_json}")

    def _absorb_set_cookies(self, response: aiohttp.ClientResponse) -> None:
        """网关下发的新 _m_h5_tk 必须并入会话，供下次签名使用。"""
        for raw in response.headers.getall("Set-Cookie", []):
            try:
                simple = SimpleCookie()
                simple.load(raw)
            except Exception:  # noqa: BLE001 - 忽略无法解析的 Set-Cookie
                continue
            for key, morsel in simple.items():
                if morsel.value:
                    self._cookies[key] = morsel.value

    async def _async_call(self, api: str, data: dict[str, Any]) -> dict[str, Any]:
        if not CAINIAO_READY or not self.configured:
            raise CainiaoError("菜鸟客户端未配置（缺少有效 cookie）")

        url = f"{MTOP_BASE}/{api.lower()}/{LIST_VERSION}/"
        data_json = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        last_ret = ""

        for _attempt in range(3):
            timestamp = str(int(time.time() * 1000))
            params = {
                "jsv": "2.7.4",
                "appKey": MTOP_APP_KEY,
                "t": timestamp,
                "sign": self._sign(extract_token(self._cookies), timestamp, data_json),
                "api": api,
                "v": LIST_VERSION,
                "type": "originaljson",
                "dataType": "json",
                "data": data_json,
            }
            headers = {
                "Cookie": format_cookie_header(self._cookies),
                "User-Agent": self._user_agent,
                "Referer": "https://h5.m.taobao.com/",
                "Accept": "application/json",
            }
            try:
                async with self._session.get(
                    url, params=params, headers=headers,
                    timeout=aiohttp.ClientTimeout(total=20),
                    allow_redirects=False,
                ) as response:
                    self._absorb_set_cookies(response)
                    if response.status == 429:
                        raise CainiaoRateLimitError("菜鸟接口限流")
                    if response.status in (401, 403):
                        raise CainiaoCookieError("会话失效或需要验证")
                    if response.status != 200:
                        raise CainiaoError(f"接口 HTTP {response.status}")
                    result = await response.json(content_type=None)
            except (aiohttp.ClientError, TimeoutError, ValueError) as err:
                raise CainiaoError(f"网络请求失败: {err}") from err

            if not isinstance(result, dict):
                raise CainiaoError("响应格式异常")

            ret_values = result.get("ret") or []
            last_ret = ";".join(str(r) for r in ret_values) if isinstance(ret_values, list) else str(ret_values)

            if "SUCCESS" in last_ret:
                return result
            if "SESSION_EXPIRED" in last_ret or "FAIL_SYS_SESSION" in last_ret:
                raise CainiaoCookieError("登录态已失效")
            if "TOKEN_EXPIRED" in last_ret or "TOKEN_EMPTY" in last_ret:
                # 网关已通过 Set-Cookie 下发新 token，直接重试
                continue
            if "API_NOT" in last_ret or "API_UNAUTHORIZED" in last_ret:
                raise CainiaoError("接口不存在或账号无权限访问")
            # 其他 ret 错误也重试一次（签名漂移场景）
            continue

        raise CainiaoError(f"菜鸟接口未返回可用数据（{last_ret[:80]}）")

    async def async_list_parcels(self, max_pages: int = 3) -> list[CainiaoParcel]:
        """拉取名下运单列表（每页 50 条，默认最多 3 页）。"""
        parcels: list[CainiaoParcel] = []
        seen: set[str] = set()
        page_size = 50

        for page in range(1, max_pages + 1):
            root = await self._async_call(
                LIST_API,
                {
                    "pageSize": page_size,
                    "currentPage": page,
                    "needTemporality": True,
                    "needDynInfo": "{'needFindTemporality':true,'needAppointment':true}",
                },
            )
            data = _as_dict(root.get("data"))
            rows = data.get("packages") or _as_dict(data.get("data")).get("packages") or []
            if not isinstance(rows, list):
                break

            for row in rows:
                if not isinstance(row, dict):
                    continue
                number = _first(row, ("mailNo", "mail_no", "waybillNo", "trackingNumber"))
                if not number or number in seen:
                    continue
                seen.add(number)
                parcels.append(
                    CainiaoParcel(
                        number=number,
                        company=_first(
                            row,
                            (
                                "partnerName",
                                "partnerCode",
                                "cpName",
                                "companyName",
                                "carrierName",
                                "cpCode",
                                "expressCompanyName",
                                "logo",
                            ),
                        ),
                        status_text=_first(row, ("logisticsStatusDesc", "statusDesc", "logisticsStatus")),
                        status_code=_first(row, ("logisticsStatus", "logisticsStatusCode")),
                    )
                )

            if len(rows) < page_size:
                break

        return parcels
