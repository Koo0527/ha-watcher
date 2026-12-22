# 更新日志

## v1.5.0 — 2026-12-23

### 集成

- **收件 / 寄件方向**：菜鸟自动发现按包裹类型判定方向（`type=4`，或 `pkgSource` 为 `GUOGUO_SEND` / `TMALL_RETURN` / `TAOBAO_RETURN`，或 `orderSource` 为 `10/14/15` → 寄件，其余 → 收件）；自动发现建档写入 `direction`，手动添加与运单选项流程可选择 / 修改，sensor 新增 `direction` 属性。
- **菜鸟详情接口节流**：详情请求全局串行并保持 1.5 秒最小间隔；遇到风控校验 `RGV587` 不重试，直接回退快递鸟。
- **卡片资源**：`/api/logistics/card.js` 改为提供新版卡片脚本 [`lovelace/logi-cards.js`](custom_components/logistics/lovelace/logi-cards.js)（旧版 `logistics-card.js` 已移除）。
- `manifest.json` 版本升至 1.5.0，README 更新卡片、方向、待取件与刷新说明。

### Lovelace 卡片（`logi-cards.js`，纯前端读取实体状态）

- `custom:logi-board`：按 `direction` 自动分「收件 / 寄件」两栏，内嵌运单卡保留刷新状态。
- `custom:logi-pickup`（新增）：待取件卡片。已派送成功 / 已签收且未取走的收件运单不再显示在收件栏，改显示在此卡；第一行为送达地点标签与取件码（驿站 / 快递柜的大号加粗、点击复制），第二行为平台标签 + 快递公司 + 运单号；已取走后两处都不再显示。
- **平台徽标**：方块图标优先显示电商平台品牌徽标（淘宝、天猫、京东、拼多多、抖音、小红书、得物、唯品会、闲鱼、1688 等），识别不到时显示快递公司名称首字；识别顺序为卡片 `platform_map` → 实体属性（`platform` / `order_source` / `pkg_source` / `shop` 等）→ 备注与轨迹文案关键词。
- `custom:logi-hero`：统计改为 收件 / 待取件 / 寄件 / 最近扫描。
- `custom:logi-guide`：可折叠的使用说明卡片。
- 窄屏布局：仪表盘网格列宽使用 `minmax(0, 1fr)`，避免 320px 视口被内容撑宽。

### 升级

覆盖 `custom_components/logistics/`（含 `lovelace/logi-cards.js`）后重启 Home Assistant。历史运单默认按收件处理，可在集成选项中改为寄件。

## v1.4.0 — 2026-12-23

- 运单轨迹明细改由菜鸟详情接口（`transitList`）提供，快递鸟即时查询降为兜底；sensor 新增 `trace_source` 属性。
- 新增服务 `logistics.refresh_parcel`；卡片新增刷新按钮与加载中 / 已更新 / 失败反馈。
