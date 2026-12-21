"""快递鸟 即时查询 API 客户端。"""

from __future__ import annotations

import base64
import hashlib
import json
from urllib.parse import quote

import aiohttp

from .const import QUERY_URL, REQUEST_TYPE

# Reason 中出现这些关键词视为授权/签名问题
_AUTH_KEYWORDS = ("校验", "授权", "Key", "key", "用户不存在", "非法", "过期")
# Reason 中出现这些关键词视为"暂无轨迹"（新单未揽收）
_EMPTY_KEYWORDS = ("无轨迹", "未查询到", "没有查询到", "无返回", "暂无")


class KuaidiNiaoError(Exception):
    """基础异常。"""


class KuaidiNiaoAuthError(KuaidiNiaoError):
    """授权信息（EBusinessID/ApiKey）无效。"""


class KuaidiNiaoQueryError(KuaidiNiaoError):
    """查询失败（运单号、快递公司非法等）。"""


class KuaidiNiaoClient:
    """快递鸟 即时查询（免费版）的最小封装。

    签名规则：DataSign = urlencode(base64(md5(RequestData + ApiKey)))
    """

    def __init__(self, session: aiohttp.ClientSession, ebusiness_id: str, api_key: str) -> None:
        self._session = session
        self._ebusiness_id = ebusiness_id
        self._api_key = api_key

    def _sign(self, request_data: str) -> str:
        digest = hashlib.md5((request_data + self._api_key).encode("utf-8")).hexdigest()
        return quote(base64.b64encode(digest.encode("utf-8")).decode("utf-8"))

    async def async_recognize(self, number: str) -> str | None:
        """快递鸟单号识别（指令2002）：返回可能性最高的快递公司编码。

        无法识别时返回 None。
        """
        request_data = json.dumps({"LogisticCode": number}, ensure_ascii=False)
        payload = {
            "RequestData": request_data,
            "EBusinessID": self._ebusiness_id,
            "RequestType": "2002",
            "DataSign": self._sign(request_data),
            "DataType": "2",
        }
        headers = {"Content-Type": "application/x-www-form-urlencoded;charset=utf-8"}
        try:
            async with self._session.post(
                QUERY_URL, data=payload, headers=headers, timeout=aiohttp.ClientTimeout(total=15)
            ) as resp:
                result = await resp.json(content_type=None)
        except (aiohttp.ClientError, TimeoutError, ValueError) as err:
            raise KuaidiNiaoQueryError(f"识别请求失败: {err}") from err

        if isinstance(result, dict) and result.get("Success"):
            shippers = result.get("Shippers") or []
            if shippers:
                return shippers[0].get("ShipperCode")
        return None

    async def async_query(self, company: str, number: str) -> dict:
        """查询运单轨迹（免费即时查询，指令1002）。

        返回归一化结果：{"state": 状态码字符串, "traces": [...], "ischeck": bool}。
        新单"暂无轨迹"不算错误（免费版无轨迹时 Success=false、Reason=null）。
        """
        request_data = json.dumps(
            {
                "OrderCode": "",
                "ShipperCode": company,
                "LogisticCode": number,
            },
            ensure_ascii=False,
        )
        payload = {
            "RequestData": request_data,
            "EBusinessID": self._ebusiness_id,
            "RequestType": REQUEST_TYPE,
            "DataSign": self._sign(request_data),
            "DataType": "2",
        }
        headers = {"Content-Type": "application/x-www-form-urlencoded;charset=utf-8"}
        try:
            async with self._session.post(
                QUERY_URL, data=payload, headers=headers, timeout=aiohttp.ClientTimeout(total=15)
            ) as resp:
                result = await resp.json(content_type=None)
        except (aiohttp.ClientError, TimeoutError, ValueError) as err:
            raise KuaidiNiaoQueryError(f"网络请求失败: {err}") from err

        if not isinstance(result, dict):
            raise KuaidiNiaoQueryError(f"响应格式异常: {result!r}")

        success = bool(result.get("Success"))
        reason = str(result.get("Reason") or "")
        state = str(result.get("State", "")) or None
        traces = result.get("Traces") or []

        if success:
            return {
                "state": state,
                "ischeck": state == "3",
                "traces": [
                    {
                        "time": t.get("AcceptTime", ""),
                        "message": (t.get("AcceptStation", "") + (f"（{t['Remark']}）" if t.get("Remark") else "")).strip(),
                    }
                    for t in traces
                ],
                "raw": result,
            }

        # 失败响应分类
        if any(k in reason for k in _AUTH_KEYWORDS):
            raise KuaidiNiaoAuthError(reason or "授权无效")
        if any(k in reason for k in _EMPTY_KEYWORDS) or state in (None, "0"):
            # 查不到轨迹：可能是新单尚未揽收
            return {"state": None, "ischeck": False, "traces": [], "raw": result}
        raise KuaidiNiaoQueryError(reason or "查询失败")
