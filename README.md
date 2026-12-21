# Logistics Tracker（快递鸟物流跟踪）

一个 Home Assistant 自定义集成：通过**快递鸟免费即时查询 API** 跟踪快递运单，在仪表盘显示包裹状态与轨迹时间线，并支持签收通知、每日物流日报。

![状态](https://img.shields.io/badge/HA-custom_integration-blue) ![快递鸟](https://img.shields.io/badge/数据源-快递鸟免费即时查询-orange)

## 功能

- **配置流添加运单**：首次配置填快递鸟授权信息（商户ID + API Key），之后添加运单自动复用，无需重复输入
- **每运单一个 sensor**：状态（在途 / 已揽收 / 已签收 / 疑难件 / 退签 / 退回 / 暂无轨迹），属性含完整轨迹
- **每日定时查询**：默认每天 4 次（上午 09:30 / 11:30，下午 14:30 / 17:30），远低于免费版每日 500 次限额
- **自定义 Lovelace 卡片**：状态徽章、最新动态、轨迹时间线，跟随 HA 主题
- **中英文配置界面**

## 支持的快递公司

中通（ZTO）、圆通（YTO）、申通（STO）、韵达（YUNDA）、顺丰（SF）、EMS、京东物流（JD）、极兔（JT）、德邦（DBL）、百世（HTKY）、宅急送（ZJS）、邮政快递包裹（YZPY）、菜鸟速递（CNPE）等。如需其他公司，在 [const.py](custom_components/logistics/const.py) 的 `EXPRESS_COMPANIES` 中按快递鸟编码表添加即可。

## 安装

### 方式一：HACS（推荐）

1. HACS → 右上角菜单 → **自定义存储库**（Custom repositories）
2. 类别选择 **集成（Integration）**，填入本仓库地址
3. 点击安装，重启 Home Assistant

### 方式二：手动安装

1. 下载本仓库 Release 的 zip（或 clone）
2. 把 `custom_components/logistics/` 整个目录复制到 HA 的 `config/custom_components/logistics/`
3. 重启 Home Assistant

安装后在 **设置 → 设备与服务 → 添加集成** 搜索 **Logistics** 即可看到。

## 配置步骤

### 1. 获取快递鸟授权（免费）

1. 到 [快递鸟官网](https://www.kdniao.com) 注册并完成实名认证
2. 申请开通 **「即时查询」免费版** 接口
3. 在用户中心「我的API信息」页拿到两样东西：
   - **商户ID（EBusinessID）**
   - **API Key**

### 2. 添加集成

1. 设置 → 设备与服务 → 添加集成 → 搜索 **Logistics**
2. 第一步填写 **商户ID** 和 **API Key**（仅首次，之后添加运单自动复用）
3. 第二步选择**快递公司**、填写**运单号**和可选**备注**（备注将作为实体显示名）
4. 每个运单是一个独立配置条目，重复「添加集成」即可继续添加更多运单

配置界面语言跟随 HA 用户语言设置（支持中文/英文）。

### 3. 添加仪表盘卡片

集成会自动注册卡片资源（storage 模式仪表盘）。如果你的仪表盘使用 `mode: yaml`，需手动在 configuration.yaml 添加：

```yaml
lovelace:
  resources:
    - url: /api/logistics/card.js
      type: module
```

然后编辑仪表盘，手动添加卡片：

```yaml
type: custom:logistics-card
entity: sensor.zhongtong_yt1234567890   # 换成你的运单实体
title: ""                # 可选，覆盖默认标题
show_timeline: true      # 可选，显示轨迹时间线
max_timeline: 10         # 可选，时间线最多显示条数
```

## 查询节奏

免费即时查询接口**每日限调用 500 次**。本集成默认每天每个运单只查 **4 次**：

| 时段 | 时刻 |
|---|---|
| 上午 | 09:30、11:30 |
| 下午 | 14:30、17:30 |

另外 HA 启动/重载集成时会立即查询一次。想调整时刻，修改 [const.py](custom_components/logistics/const.py) 中的 `DEFAULT_POLL_TIMES` 后重启 HA。轨迹更新因此最多有约 2 小时延迟，适合日常跟踪，不适合追求秒级更新的场景。

## 配套自动化（可选）

### 签收通知

```yaml
automation:
  - alias: 物流签收通知
    id: logistics_signed_notify
    mode: single
    trigger:
      - platform: state
        entity_id:
          - sensor.zhongtong_yt1234567890   # 换成你的运单实体
        to: "已签收"
    condition:
      - condition: template
        value_template: >
          {{ trigger.from_state is not none
             and trigger.from_state.state not in ['已签收', 'unknown', 'unavailable', 'none'] }}
    action:
      - service: notify.persistent_notification
        data:
          title: "📦 包裹已签收"
          message: >
            {{ state_attr(trigger.entity_id, 'company_name') }} {{
              state_attr(trigger.entity_id, 'tracking_number') }} 已签收。
```

推手机请把 `notify.persistent_notification` 换成 `notify.mobile_app_你的手机名`。

### 每日物流日报（18:00，自动覆盖所有在途运单）

```yaml
automation:
  - alias: 物流每日日报
    id: logistics_daily_report
    mode: single
    trigger:
      - platform: time
        at: "18:00:00"
    action:
      - service: notify.mobile_app_你的手机名
        data:
          title: "🚚 今日物流汇总（18:00）"
          message: >
            {% set ns = namespace(lines=[]) %}
            {% for s in states.sensor
               if s.attributes.tracking_number is defined
               and s.state not in ['已签收', '暂无轨迹', 'unknown', 'unavailable'] %}
              {% set ns.lines = ns.lines + [
                s.attributes.company_name ~ ' ' ~ s.attributes.tracking_number
                ~ '【' ~ s.state ~ '】'
                ~ (s.attributes.latest_time or '')
                ~ ' ' ~ (s.attributes.latest_message or '暂无新轨迹')
              ] %}
            {% endfor %}
            {% if ns.lines | length == 0 %}
              目前没有在途的运单 🎉
            {% else %}
              共 {{ ns.lines | length }} 个在途运单：
              {% for line in ns.lines %}
              · {{ line }}
              {% endfor %}
            {% endif %}
```

## 状态码对照

| 快递鸟 State | sensor 状态 | 卡片徽章 |
|---|---|---|
| 0 / 无数据 | 暂无轨迹 | 🕐 灰色 |
| 1 | 已揽收 | 📦 蓝色 |
| 2 | 在途 | 🚚 橙色 |
| 3 | 已签收 | ✅ 绿色 |
| 4 | 疑难件 | ⚠️ 红色 |
| 5 | 退签 | ↩️ 灰色 |
| 6 | 退回 | ↩️ 灰色 |

## 常见问题

**Q：添加集成时提示"授权信息无效"？**
检查商户ID和API Key是否复制正确（注意不要带空格）；确认接口已开通且账号处于正常状态。

**Q：查不到轨迹？**
新单可能尚未揽收，传感器会显示"暂无轨迹"，等下一个查询时刻自动更新；确认快递公司选对了。

**Q：仪表盘显示"实体不存在"或卡片空白？**
确认实体 ID 正确（开发者工具 → 状态里搜运单号）；YAML 模式仪表盘需手动添加资源（见上）。

**Q：超过 500 次/天怎么办？**
减少运单数量或拉大 `DEFAULT_POLL_TIMES` 间隔；更大需求可申请快递鸟付费「物流跟踪（推送）API」，需要 HA 有公网回调地址，欢迎提 issue 讨论。

**Q：日志报错去哪看？**
设置 → 系统 → 日志，过滤 `logistics`。

## 许可

MIT
