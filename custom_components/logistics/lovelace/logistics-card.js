/**
 * logistics-card — Home Assistant 物流轨迹自定义卡片
 *
 * 用法：
 *   type: custom:logistics-card
 *   entity: sensor.zhongtong_yt1234567890
 *   title: ""          # 可选，覆盖默认标题
 *   show_timeline: true  # 可选，显示轨迹时间线
 *   max_timeline: 8    # 可选，时间线最多显示条数
 */
class LogisticsCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = {};
  }

  set hass(hass) {
    if (!hass) return;
    this._hass = hass;
    this._render();
  }

  setConfig(config) {
    if (!config || !config.entity) {
      throw new Error("logistics-card 需要配置 entity");
    }
    this._config = {
      entity: config.entity,
      title: config.title || "",
      show_timeline: config.show_timeline !== false,
      max_timeline: config.max_timeline || 10,
    };
    this._render();
  }

  getCardSize() {
    return 3;
  }

  static getConfigElement() {
    // 简化：不提供可视化编辑器，YAML 或通用编辑器即可
    return undefined;
  }

  _statusInfo(attrs) {
    // 快递鸟 State 状态码：0无轨迹 1已揽收 2在途 3签收 4疑难 5退签 6退回
    const map = {
      0: { text: "暂无轨迹", color: "#95a5a6", icon: "🕐" },
      1: { text: "已揽收", color: "#2980b9", icon: "📦" },
      2: { text: "在途", color: "#e67e22", icon: "🚚" },
      3: { text: "已签收", color: "#27ae60", icon: "✅" },
      4: { text: "疑难件", color: "#c0392b", icon: "⚠️" },
      5: { text: "退签", color: "#95a5a6", icon: "↩️" },
      6: { text: "退回", color: "#95a5a6", icon: "↩️" },
    };
    const code = attrs?.status_code;
    if (code === null || code === undefined) {
      return { text: "暂无轨迹", color: "#7f8c8d", icon: "🕐" };
    }
    return map[code] || { text: "未知", color: "#7f8c8d", icon: "❓" };
  }

  _render() {
    if (!this._hass || !this._config.entity) return;
    const stateObj = this._hass.states[this._config.entity];
    if (!stateObj) {
      this.shadowRoot.innerHTML = this._style() + `
        <ha-card>
          <div class="missing">实体 ${this._config.entity} 不存在</div>
        </ha-card>`;
      return;
    }

    const attrs = stateObj.attributes;
    const status = this._statusInfo(attrs);
    const trace = attrs.trace || [];
    const latest = trace.length ? trace[trace.length - 1] : null;
    const timeline = [...trace].reverse().slice(0, this._config.max_timeline);
    const title = this._config.title || attrs.company_name || stateObj.attributes.friendly_name || "";
    const number = attrs.tracking_number || "";
    const signed = attrs.is_signed;

    const timelineHtml = this._config.show_timeline && timeline.length
      ? `<div class="timeline">
          ${timeline
            .map(
              (item, i) => `
            <div class="trace ${i === 0 ? "latest" : ""}">
              <div class="dot"></div>
              <div class="content">
                <div class="time">${item.time || ""}</div>
                <div class="msg">${item.message || ""}</div>
              </div>
            </div>`
            )
            .join("")}
        </div>`
      : "";

    this.shadowRoot.innerHTML = this._style() + `
      <ha-card>
        <div class="header">
          <div class="title">
            <span class="icon">${status.icon}</span>
            <span>${title}</span>
            <span class="number">${number}</span>
          </div>
          <span class="badge" style="background:${status.color}">${status.text}</span>
        </div>
        ${
          latest
            ? `<div class="latest">${latest.message || ""}</div>
               <div class="latest-time">${latest.time || ""}</div>`
            : `<div class="latest muted">暂无物流轨迹，等待揽收…</div>`
        }
        ${timelineHtml}
        ${
          signed
            ? `<div class="footer signed">✔ 本运单已签收</div>`
            : `<div class="footer">更新于 ${attrs.last_update || "—"}</div>`
        }
      </ha-card>`;
  }

  _style() {
    return `
      <style>
        :host { display: block; }
        ha-card {
          padding: 16px;
          border-radius: var(--ha-card-border-radius, 12px);
          background: var(--ha-card-background, var(--card-background-color, #fff));
          color: var(--primary-text-color);
        }
        .missing { padding: 16px; color: var(--error-color); }
        .header {
          display: flex; align-items: center; justify-content: space-between;
          margin-bottom: 10px;
        }
        .title {
          display: flex; align-items: center; gap: 8px;
          font-size: 1.05em; font-weight: 600;
          min-width: 0; flex-wrap: wrap;
        }
        .number {
          font-size: 0.8em; opacity: 0.55;
          font-family: var(--paper-font-caption_-_font-family, monospace);
        }
        .badge {
          color: #fff; padding: 3px 10px; border-radius: 999px;
          font-size: 0.8em; font-weight: 600; white-space: nowrap;
        }
        .latest {
          font-size: 0.95em; line-height: 1.5; margin: 4px 0 2px;
        }
        .latest-time { font-size: 0.78em; opacity: 0.55; margin-bottom: 6px; }
        .muted { opacity: 0.6; }
        .timeline { margin-top: 12px; position: relative; padding-left: 4px; }
        .trace {
          display: flex; gap: 12px; position: relative; padding-bottom: 14px;
        }
        .trace:last-child { padding-bottom: 2px; }
        .dot {
          width: 9px; height: 9px; border-radius: 50%;
          background: var(--divider-color, #ccc); margin-top: 5px;
          flex-shrink: 0; position: relative; z-index: 1;
        }
        .trace.latest .dot {
          background: var(--accent-color, #03a9f4);
          box-shadow: 0 0 0 3px rgba(3,169,244,0.2);
        }
        .trace::before {
          content: ""; position: absolute; left: 8px; top: 14px; bottom: 0;
          width: 2px; background: var(--divider-color, #e5e5e5);
        }
        .trace:last-child::before { display: none; }
        .content { min-width: 0; }
        .time { font-size: 0.75em; opacity: 0.55; margin-bottom: 2px; }
        .msg { font-size: 0.88em; line-height: 1.45; word-break: break-word; }
        .trace.latest .msg { color: var(--primary-color); font-weight: 500; }
        .footer {
          margin-top: 12px; font-size: 0.72em; opacity: 0.45;
          border-top: 1px solid var(--divider-color, #eee); padding-top: 8px;
        }
        .footer.signed { color: #27ae60; opacity: 0.9; font-weight: 600; }
      </style>`;
  }
}

customElements.define("logistics-card", LogisticsCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "logistics-card",
  name: "Logistics Card (物流卡片)",
  preview: false,
  description: "显示快递鸟物流包裹状态与轨迹时间线",
});
