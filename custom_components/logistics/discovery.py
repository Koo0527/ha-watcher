"""从文本（通知/短信）中提取快递单号。"""

from __future__ import annotations

import re

# 10-20 位字母数字组合，其中数字不少于 8 位（覆盖顺丰SF+13位、中通12位、
# 京东12-15位、EMS两位字母+9位+CN 等主流格式）
# 注意：Python 正则中中文也是 \w，不能用 \b，改用显式前后瞻保证完整切词
_NUMBER_RE = re.compile(r"(?<![A-Za-z0-9])(?=[A-Za-z0-9]*\d{8,})[A-Za-z0-9]{10,20}(?![A-Za-z0-9])")


def extract_numbers(text: str) -> list[str]:
    """提取候选运单号，过滤手机号、日期、400热线、明显误报。"""
    candidates: list[str] = []
    for token in _NUMBER_RE.findall(text or ""):
        token = token.upper()
        if token in candidates:
            continue
        digits = sum(ch.isdigit() for ch in token)
        if digits < 8:
            continue
        # 11 位纯数字且以 1 开头：大概率是手机号
        if len(token) == 11 and token.isdigit() and token.startswith("1"):
            continue
        # 13 位纯数字且以 86 开头：带国家码的手机号
        if len(token) == 13 and token.isdigit() and token.startswith("86"):
            continue
        # 纯数字以 400 开头：客服热线
        if len(token) >= 10 and token.isdigit() and token.startswith("400"):
            continue
        # 全部相同字符：明显误报
        if len(set(token)) == 1:
            continue
        candidates.append(token)
    return candidates
