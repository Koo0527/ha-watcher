"""菜鸟（淘宝 H5 MTOP 网关）自动发现客户端。

接口事实来源：GuoTrace / ParcelHelper（GPL-3.0）逆向确认的公开协议参数
（网关地址、API 名称、appKey、签名规则）。本文件为原创实现，未复制其代码。

协议要点：
- 网关 https://h5api.m.taobao.com/h5/{api}/1.0/
- 签名 md5(token & t & appKey & data_json)，token 为 cookie _m_h5_tk 前缀
- token 过期时网关会在响应 Set-Cookie 中下发新 _m_h5_tk，需携带新 cookie 重试
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import time
from dataclasses import dataclass, field
from http.cookies import SimpleCookie
from typing import Any

import aiohttp

from .const import (
    CAINIAO_READY,
    DIRECTION_RECEIVE,
    DIRECTION_SEND,
    TRACE_SOURCE_CAINIAO,
)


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
DETAIL_API = "mtop.cnwireless.CNLogisticDetailService.wapqueryLogisticPackageByMailNo"
DETAIL_VERSION = "1.0"
# 详情接口对并发/高频较敏感，多个运单依次请求且保持最小间隔，避免触发风控（RGV587）
_DETAIL_LOCK = asyncio.Lock()
_DETAIL_MIN_INTERVAL = 1.5
_last_detail_at = 0.0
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
    direction: str = DIRECTION_RECEIVE  # receive 收件 / send 寄件


@dataclass
class CainiaoTrace:
    """菜鸟详情接口返回的单个轨迹节点。"""

    time: str
    message: str
    action: str = ""


@dataclass
class CainiaoDetail:
    """菜鸟详情接口（按运单号）返回的轨迹明细。"""

    number: str
    status_code: str = ""   # logisticStatus，如 ON_THE_ROAD / TRANSPORT / SIGN
    status_text: str = ""   # logisticStatusDesc，如 运输中 / 已签收
    traces: list[CainiaoTrace] = field(default_factory=list)  # 按时间升序（旧→新）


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


# 菜鸟列表里表示「我寄出的」来源：裹裹寄件 + 天猫/淘宝退货
_SEND_PKG_SOURCES = {"GUOGUO_SEND", "TAOBAO_RETURN", "TMALL_RETURN"}
_SEND_ORDER_SOURCES = {"10", "14", "15"}  # orderSource：裹裹寄件 / 天猫退货 / 淘宝退货


def _parcel_direction(row: dict[str, Any]) -> str:
    """判断菜鸟包裹方向：我寄出的（含退货）→ send，其余（购买/收到的）→ receive。

    菜鸟列表 type=4 恒为寄件（实测覆盖 GUOGUO_SEND / TMALL_RETURN / TAOBAO_RETURN），
    1/2/3/8 为淘宝/天猫/小红书等购物或查件包裹（收件）。
    """
    pkg_type = str(row.get("type") or "").strip()
    pkg_source = str(row.get("pkgSource") or "").strip().upper()
    order_source = str(row.get("orderSource") or "").strip()
    if (
        pkg_type == "4"
        or pkg_source in _SEND_PKG_SOURCES
        or order_source in _SEND_ORDER_SOURCES
        or "SEND" in pkg_source
        or "RETURN" in pkg_source
    ):
        return DIRECTION_SEND
    return DIRECTION_RECEIVE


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

    async def _async_call(
        self, api: str, data: dict[str, Any], version: str = LIST_VERSION
    ) -> dict[str, Any]:
        if not CAINIAO_READY or not self.configured:
            raise CainiaoError("菜鸟客户端未配置（缺少有效 cookie）")

        url = f"{MTOP_BASE}/{api.lower()}/{version}/"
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
                "v": version,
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
            if (
                "RGV587" in last_ret
                or "FAIL_SYS_USER_VALIDATE" in last_ret
                or "被挤爆" in last_ret
            ):
                # 淘宝风控校验（非登录失效）：立刻上报，不再重试以免加剧风控
                raise CainiaoRateLimitError("菜鸟接口触发风控校验，请稍后再试")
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
                        direction=_parcel_direction(row),
                    )
                )

            if len(rows) < page_size:
                break

        return parcels

    async def async_get_detail(self, number: str, cp_code: str = "") -> CainiaoDetail:
        """按运单号拉取菜鸟轨迹明细（transitList，旧→新）。

        列表接口只有 lastLogisticDetail（最后一条），详情接口才有完整 transitList。
        cpCode 仅作精确匹配；部分承运商编码与快递鸟不一致，带 cpCode 失败时
        自动回退为仅 mailNo 查询（实测详情接口只带 mailNo 也能定位）。
        """
        global _last_detail_at
        if not number:
            raise CainiaoError("缺少运单号")

        payloads: list[dict[str, Any]] = []
        if cp_code:
            payloads.append({"mailNo": number, "cpCode": cp_code})
        payloads.append({"mailNo": number})

        last_err: CainiaoError | None = None
        # 串行化各个运单的详情请求并保持最小间隔
        async with _DETAIL_LOCK:
            for payload in payloads:
                wait = _DETAIL_MIN_INTERVAL - (time.monotonic() - _last_detail_at)
                if wait > 0:
                    await asyncio.sleep(wait)
                _last_detail_at = time.monotonic()
                try:
                    root = await self._async_call(DETAIL_API, payload, DETAIL_VERSION)
                except CainiaoCookieError:
                    raise
                except CainiaoRateLimitError:
                    raise
                except CainiaoError as err:
                    last_err = err
                    continue

                data = _as_dict(root.get("data"))
                if not data:
                    last_err = CainiaoError("菜鸟详情接口未返回数据")
                    continue

                traces: list[CainiaoTrace] = []
                for item in data.get("transitList") or []:
                    if not isinstance(item, dict):
                        continue
                    tm = _first(item, ("time", "acceptTime", "statusTime"))
                    msg = _first(item, ("message", "desc", "statusDesc", "acceptStation"))
                    if not tm and not msg:
                        continue
                    traces.append(
                        CainiaoTrace(time=tm, message=msg, action=_first(item, ("action",)))
                    )
                # 协议按时间升序返回；显式再排一次，兼容个别承运商乱序
                traces.sort(key=lambda t: t.time or "")
                ps = _as_dict(data.get("packageStatus"))
                return CainiaoDetail(
                    number=number,
                    status_code=_first(data, ("logisticStatus",))
                    or _first(ps, ("newStatusCode", "statusCode", "status")),
                    status_text=_first(data, ("logisticStatusDesc",))
                    or _first(ps, ("newStatusDesc", "status")),
                    traces=traces,
                )

        raise last_err or CainiaoError("菜鸟详情接口无响应")


# 菜鸟 logisticStatus / 轨迹 action → 快递鸟 State 码（sensor 展示与卡片状态用）
_CAINIAO_STATE_MAP = {
    "CREATE": "0",
    "CONSIGN": "1",
    "JIJIAN_CONSIGN": "1",
    "ACCEPT": "1",
    "GOT": "1",
    "TMS_ACCEPT": "1",
    "TRANSPORT": "2",
    "ON_THE_ROAD": "2",
    "DELIVERING": "2",
    "DELIVERING_TO_STATION": "2",
    "TMS_STATION_IN": "2",
    "TMS_STATION_OUT": "2",
    "TMS_TRANSFER": "2",
    "TMS_TRANSIT": "2",
    "SIGN": "3",
    "SIGNED": "3",
    "PROBLEM": "4",
    "ABNORMAL": "4",
    "REJECT": "4",
    "REJECTED": "4",
    "RETURN_SIGN": "5",
    "RETURN": "6",
    "RETURNING": "6",
}


def _cainiao_state(detail: CainiaoDetail) -> str:
    """把菜鸟详情状态归一到 0-6（与快递鸟 State 语义一致）。"""
    code = (detail.status_code or "").strip().upper()
    text = detail.status_text or ""
    if code in ("SIGN", "SIGNED") or "已签收" in text or "已妥收" in text:
        return "3"
    if "退签" in text:
        return "5"
    if "退回" in text:
        return "6"
    if any(k in text for k in ("疑难", "异常", "拒收")):
        return "4"
    if code in _CAINIAO_STATE_MAP:
        return _CAINIAO_STATE_MAP[code]
    if "签收" in text:
        return "3"
    if any(k in text for k in ("派送", "运输", "在途")):
        return "2"
    if any(k in text for k in ("揽收", "取件", "发货")):
        return "1"
    # 无可用状态码与文案时按轨迹动作推断
    actions = [t.action.upper() for t in detail.traces if t.action]
    if not actions or all(a == "CREATE" for a in actions):
        return "0"
    if any(a.startswith("TMS_") or a in ("TRANSPORT", "ON_THE_ROAD", "DELIVERING") for a in actions):
        return "2"
    return "1"


def detail_to_result(detail: CainiaoDetail) -> dict[str, Any]:
    """菜鸟详情 → coordinator 统一结果（与快递鸟结果同构，外加 trace_source）。"""
    state = _cainiao_state(detail)
    return {
        "state": state,
        "ischeck": state == "3",
        "traces": [{"time": t.time, "message": t.message} for t in detail.traces],
        "trace_source": TRACE_SOURCE_CAINIAO,
    }
