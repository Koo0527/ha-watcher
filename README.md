# HA Watcher（物流跟踪）

一个 Home Assistant 自定义集成：通过**菜鸟详情接口**（主数据源）与**快递鸟即时查询 API**（兜底）跟踪快递运单，在仪表盘显示包裹状态与轨迹时间线，并支持运单自动发现、手动刷新、签收通知、每日物流日报。

> 数据源：菜鸟（轨迹明细）+ 快递鸟（兜底）；集成显示名：HA Watcher；内部域名：`logistics`（服务调用为 `logistics.xxx`）。

![状态](https://img.shields.io/badge/HA-custom_integration-blue) ![快递鸟](https://img.shields.io/badge/数据源-快递鸟免费即时查询-orange)

## 功能

- **配置流添加运单**：首次配置填快递鸟授权信息（商户ID + API Key），之后添加运单自动复用，无需重复输入
- **运单自动发现**：提供 `logistics.discover_numbers` 服务，把淘宝/菜鸟/快递短信等通知文本传给它，自动提取单号、识别快递公司、创建跟踪条目，全程无需手动添加
- **每运单一个 sensor**：状态（在途 / 已揽收 / 已签收 / 疑难件 / 退签 / 退回 / 暂无轨迹），属性含完整轨迹
- **签收自动清理**：运单签收 7 天后（可改）自动删除条目，保持列表干净
- **菜鸟轨迹优先**：配置菜鸟 Cookie 后，轨迹明细（`transitList`）直接取自菜鸟详情接口；快递鸟即时查询降为兜底，菜鸟正常时不再定时调用快递鸟
- **手动刷新**：`logistics.refresh_parcel` 服务立即从菜鸟重拉指定运单并更新实体；仪表盘卡片右上角刷新按钮带加载中 / 已更新 / 失败反馈
- **收件 / 寄件分区**：菜鸟自动发现按包裹类型判定方向（裹裹寄件、天猫/淘宝退货 → 寄件，其余 → 收件），运单 sensor 带 `direction` 属性（`receive` / `send`）；手动添加可选方向，选项里可随时调整；仪表盘 `custom:logi-board` 将收件与寄件分栏展示
- **每日定时查询**：默认每天 4 次（09:30 / 11:30 / 14:30 / 17:30）刷新轨迹
- **自定义 Lovelace 卡片**：概览统计（收件 / 待取件 / 寄件）、待取件卡（已送达驿站/快递柜/家门口，取件码大号显示可复制）、收件/寄件分区板、运单卡（平台徽标、状态徽章、最新动态、轨迹时间线、刷新按钮）、可折叠使用说明卡，跟随 HA 主题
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

安装后在 **设置 → 设备与服务 → 添加集成** 搜索 **HA Watcher** 即可看到。

## 配置步骤

### 1. 获取快递鸟授权（免费）

1. 到 [快递鸟官网](https://www.kdniao.com) 注册并完成实名认证
2. 申请开通 **「即时查询」免费版** 接口
3. 在用户中心「我的API信息」页拿到两样东西：
   - **商户ID（EBusinessID）**
   - **API Key**

### 2. 添加集成

1. 设置 → 设备与服务 → 添加集成 → 搜索 **HA Watcher**
2. 第一步填写 **商户ID** 和 **API Key**（仅首次，之后添加运单自动复用）
3. 第二步选择**快递公司**、填写**运单号**和可选**备注**（备注将作为实体显示名），并选择**包裹方向**（收件 / 寄件，默认收件）
4. 每个运单是一个独立配置条目，重复「添加集成」即可继续添加更多运单

配置界面语言跟随 HA 用户语言设置（支持中文/英文）。

> **不想手动添加运单？** 配置时勾选「仅保存授权信息」即可跳过添加运单，然后启用下文的「运单自动发现」，运单会自动出现。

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
# 全部运单按「收件 / 寄件」分区展示（推荐）
type: custom:logi-board
show_timeline: true      # 可选，显示轨迹时间线
max_timeline: 10         # 可选，时间线最多显示条数
platform_map:            # 可选，手动指定运单所属电商平台（实体 ID → 平台）
  sensor.zhongtong_yt_demo: taobao
```

- `custom:logi-pickup`：待取件卡片，自动列出已派送成功（驿站 / 快递柜 / 家门口）且尚未取走的收件运单。第一行为送达地点标签，驿站/快递柜旁大号加粗显示取件码（点击复制）；第二行为电商平台标签 + 快递公司 + 运单号。已送达的运单不再出现在 `logi-board` 的收件栏，取走后两处都不再显示（纯前端解析轨迹文案，不额外请求接口）。
- `custom:logi-parcel`（需要 `entity`）：单张运单卡片；`custom:logi-hero`、`custom:logi-status`、`custom:logi-update`、`custom:logi-guide`：概览统计、连接与发现状态、版本、可折叠使用说明。
- **平台徽标**：方块图标在能识别电商平台时显示平台品牌徽标（淘宝、天猫、京东、拼多多、抖音、小红书、得物、唯品会、闲鱼、1688 等）；识别依据依次为卡片 `platform_map` → 实体属性（`platform` / `order_source` / `pkg_source` / `shop` 等）→ 备注与轨迹文案关键词；都识别不到时显示快递公司名称首字。
- 卡片脚本由集成通过 `/api/logistics/card.js` 提供，源码在 [custom_components/logistics/lovelace/logi-cards.js](custom_components/logistics/lovelace/logi-cards.js)；也可复制到 `/config/www/` 后注册 `/local/...` 资源。后者改了脚本记得把 `?v=` 版本号加一（`/local/` 有 31 天缓存）。

## 轨迹数据源与刷新节奏

- **主数据源：菜鸟详情接口**（`mtop.cnwireless.CNLogisticDetailService.wapqueryLogisticPackageByMailNo`）。配置并启用菜鸟 Cookie 后，每个运单优先用它拉取完整 `transitList` 轨迹明细；sensor 的 `trace_source` 属性标明来源（`cainiao` / `kuaidi_niao`）。
- **兜底：快递鸟即时查询**。仅当菜鸟未配置/被停用/Cookie 失效/详情接口失败时才调用快递鸟；菜鸟正常时不再消耗快递鸟的每日 500 次额度（单号识别与配置校验仍使用快递鸟）。详情接口请求全局串行并保持 1.5 秒最小间隔；遇到菜鸟风控校验（`RGV587`）时不重试，直接回退快递鸟，避免触发更严格限制。
- **定时刷新**：每天 4 个时刻（09:30、11:30、14:30、17:30），HA 启动/重载集成时额外刷新一次。想调整时刻，修改 [const.py](custom_components/logistics/const.py) 中的 `DEFAULT_POLL_TIMES` 后重启 HA。
- **手动刷新**：调用 `logistics.refresh_parcel` 服务（`entity_id` 为目标运单 sensor）即可立即重拉并更新实体；服务返回 `ok`、`source`、`traces`、`state` 等信息，仪表盘卡片的刷新按钮即调用此服务。

```yaml
action:
  - service: logistics.refresh_parcel
    data:
      entity_id: sensor.zhongtong_yt_demo
```

## 运单自动发现

安装时统一设置好快递鸟授权（第一步勾选「仅保存授权信息」即可），之后运单**自动发现、自动清理**，全程无需手动添加。

工作原理：集成提供 `logistics.discover_numbers` 服务，输入任何包含快递单号的文本（发货通知、快递短信、菜鸟提醒），它自动完成三件事：

1. 从文本中提取疑似运单号（自动过滤手机号、日期等误报）
2. 调用快递鸟「单号识别」接口判定快递公司
3. 自动创建跟踪条目并生成 sensor，同时弹出通知告知结果

### 自动转发通知（Android 推荐）

在手机 HA 伴侣 App 中开启 **设置 → 通知传感器（Notification sensor）**，然后添加自动化，把收到的快递相关通知自动送入发现服务：

```yaml
automation:
  - alias: 快递通知自动发现
    trigger:
      # 换成你的设备通知传感器，可在开发者工具搜 last_notification
      - platform: state
        entity_id: sensor.pixel_last_notification
    condition:
      # 只处理包含单号特征的文本，避免无关通知触发
      - condition: template
        value_template: >
          {{ (trigger.to_state.state ~ ' ' ~ trigger.to_state.attributes.title)
             is match '.*[A-Za-z0-9]{10,20}.*' }}
    action:
      - service: logistics.discover_numbers
        data:
          text: >
            {{ trigger.to_state.attributes.title }}
            {{ trigger.to_state.state }}
```

也可在 **开发者工具 → 服务** 中手动调用 `logistics.discover_numbers`，粘贴任意含单号的文本测试。

### 签收自动清理

运单签收后保留 **7 天**（每天 20:00 检查一次），随后自动删除对应条目和 sensor，历史轨迹也随之移除。想调整保留天数，修改 [const.py](custom_components/logistics/const.py) 中的 `DEFAULT_AUTO_REMOVE_DAYS`。

## 菜鸟自动发现与菜鸟轨迹（v1.3.0 发现 / v1.4.0 轨迹主数据源）

通过**淘宝 H5 MTOP 网关**（`h5api.m.taobao.com`，协议经 GuoTrace/ParcelHelper 确认）拉取名下运单并自动建档；v1.4.0 起运单的**轨迹明细也直接来自菜鸟详情接口**（`transitList`），与菜鸟 App 展示一致，快递鸟降为兜底：

1. 在手机或电脑浏览器登录 `h5.m.taobao.com/mlapp/olist.html`（淘宝/菜鸟包裹页）
2. 复制该域的完整 Cookie（必须含 `unb`、`_m_h5_tk` 等字段；支持 EditThisCookie JSON 数组或原始 Cookie 头两种格式）
3. 添加集成 → 菜单选「菜鸟发现」→ 粘贴 Cookie → 测试通过即启用
4. Cookie 失效时「发现状态」sensor 变为 `invalid` 并推送提醒，到设置条目选项里粘贴新 Cookie 即可

每天 4 个定时时刻拉取绑定账号近 3 个月的包裹，自动建档（承运商自动映射快递鸟编码，缺失时回退单号识别），与通知发现互为兜底。Cookie 只存 HA 本地，日志不回显。

**包裹方向判定**（v1.5.0）：列表接口的 `type=4` 及 `pkgSource` 为 `GUOGUO_SEND` / `TMALL_RETURN` / `TAOBAO_RETURN`（裹裹寄件、退货）识别为**寄件**，其余（淘宝/天猫/小红书等购物与查件）识别为**收件**，建档时写入 `direction` 字段。手动添加默认收件，可在对应运单的「配置」选项里改为寄件。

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
          - sensor.zhongtong_yt_demo   # 换成你的运单实体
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
