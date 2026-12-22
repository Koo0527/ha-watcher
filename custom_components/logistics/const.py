"""Constants for the HA Watcher integration."""

from homeassistant.const import Platform

DOMAIN = "logistics"

# 快递鸟 授权信息
CONF_EBUSINESS_ID = "ebusiness_id"  # 商户ID（EBusinessID）
CONF_API_KEY = "api_key"            # API Key

# 运单信息
CONF_COMPANY = "company"            # 快递公司编码（快递鸟 ShipperCode）
CONF_TRACKING_NUMBER = "tracking_number"
CONF_REMARK = "remark"              # 备注，用作实体显示名
CONF_DIRECTION = "direction"        # 运单方向：收件 / 寄件
DIRECTION_RECEIVE = "receive"       # 收件：别人寄给我的包裹
DIRECTION_SEND = "send"             # 寄件：我寄出的包裹（含退货、裹裹寄件）
CONF_ONLY_SAVE_AUTH = "only_save_auth"  # 配置流：仅保存授权信息，不添加运单
CONF_SIGNED_AT = "signed_at"        # 运单签收时间（自动清理用）
CONF_AUTO_REMOVE_DAYS = "auto_remove_days"  # 签收后 N 天自动删除

SERVICE_DISCOVER = "discover_numbers"  # 从文本发现运单服务名
SERVICE_REFRESH = "refresh_parcel"     # 手动刷新单个运单轨迹
DEFAULT_AUTO_REMOVE_DAYS = 7           # 签收后保留天数，超过后自动删除条目

# 轨迹数据源标签（sensor.trace_source 属性）
TRACE_SOURCE_CAINIAO = "cainiao"       # 菜鸟详情接口（主数据源）
TRACE_SOURCE_KUAIDINIAO = "kuaidi_niao"  # 快递鸟即时查询（兜底）

# 菜鸟自动发现（v1.3.0 起启用，协议经 GuoTrace/ParcelHelper 确认）
CONF_CAINIAO_COOKIE = "cainiao_cookie"
CONF_CAINIAO_ENABLED = "cainiao_enabled"
CAINIAO_READY = True

# 运单来源标签
CONF_SOURCE = "source"
SOURCE_NOTIFICATION = "notification"  # 通知/短信自动发现
SOURCE_CAINIAO = "cainiao"            # 菜鸟列表自动发现
SOURCE_MANUAL = "manual"              # 配置流手动添加

COOKIE_STATE_NOT_CONFIGURED = "not_configured"
COOKIE_STATE_DISABLED = "disabled"
COOKIE_STATE_VALID = "valid"
COOKIE_STATE_INVALID = "invalid"
COOKIE_STATE_ERROR = "error"

QUERY_URL = "https://api.kdniao.com/Ebusiness/EbusinessOrderHandle.aspx"
REQUEST_TYPE = "1002"  # 即时查询接口指令

# 每日刷新时刻（时, 分）：上午两次、下午两次，每天每运单共4次调用
# 免费版每日限500次，即使跟踪多个运单也远低于配额
DEFAULT_POLL_TIMES = (
    (9, 30),
    (11, 30),
    (14, 30),
    (17, 30),
)

# 快递公司编码（快递鸟 ShipperCode）-> 中文名
EXPRESS_COMPANIES = {
    "ZTO": "中通快递",
    "YTO": "圆通速递",
    "STO": "申通快递",
    "YUNDA": "韵达快递",
    "SF": "顺丰速运",
    "EMS": "EMS",
    "JD": "京东物流",
    "JT": "极兔速递",
    "DBL": "德邦快递",
    "HTKY": "百世快递",
    "ZJS": "宅急送",
    "YZPY": "邮政快递包裹",
    "CNPE": "菜鸟速递（丹鸟）",
}

# 快递鸟 State 状态码 -> 展示文案
EXPRESS_STATUS = {
    "0": "暂无轨迹",
    "1": "已揽收",
    "2": "在途",
    "3": "已签收",
    "4": "疑难件",
    "5": "退签",
    "6": "退回",
}

# 状态码 -> 卡片徽章颜色（CSS 色）
STATUS_COLOR = {
    "0": "#95a5a6",
    "1": "#2980b9",
    "2": "#e67e22",
    "3": "#27ae60",
    "4": "#c0392b",
    "5": "#95a5a6",
    "6": "#95a5a6",
}

STATUS_NONE = "暂无轨迹"

# 支持的平台
PLATFORMS = [Platform.SENSOR]
