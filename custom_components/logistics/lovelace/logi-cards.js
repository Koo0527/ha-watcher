/* Logistics Pro — custom cards for Home Assistant
 * custom:logi-hero    概览（收件 / 寄件统计 + 菜鸟连接状态）
 * custom:logi-board   收件 / 寄件分区板（自动列出全部运单，两栏展示）
 * custom:logi-parcel  运单卡片（承运商、状态、时间线）
 * custom:logi-status  连接与发现（授权 / 扫描统计）
 * custom:logi-update  集成版本
 * custom:logi-guide   使用说明（底部可折叠）
 */
(function () {
  "use strict";

  const STATUS_ENTITY_DEFAULT = "sensor.ha_watcher_she_zhi_fa_xian_zhuang_tai";

  const ICONS = {
    truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 17h1"/><path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>',
    package: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
    radio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
    inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.99-5.54 9.6-7.35 11.07a1 1 0 0 1-1.3 0C9.54 19.6 4 14.99 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></svg>',
    locker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9.5 3v18"/><circle cx="13.4" cy="12" r="1"/><path d="M15.5 6h2M15.5 18h2"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z"/></svg>',
    truckArt: '<svg viewBox="0 0 320 160" width="320" height="160" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 118h34" stroke-dasharray="3 9"/><path d="M52 118c26 0 36-38 78-38s48 30 100 30h46" stroke-dasharray="5 10"/><path d="M96 96h74V44H60v52h14"/><path d="M170 96h14V72l-20-28h-48"/><path d="M198 96h14V78a10 10 0 0 0-2.9-7.1L202 62h-18"/><circle cx="86" cy="109" r="13"/><circle cx="196" cy="109" r="13"/><path d="M52 62h34M66 76h42" opacity=".7"/></svg>'
  };

  const CARRIERS = {
    JT:    { short: "极", fg: "#b91c1c", dark: "#fca5a5", bg: "rgba(220,38,38,.12)" },
    JTSD:  { short: "极", fg: "#b91c1c", dark: "#fca5a5", bg: "rgba(220,38,38,.12)" },
    YUNDA: { short: "韵", fg: "#b45309", dark: "#fcd34d", bg: "rgba(217,119,6,.14)" },
    ZTO:   { short: "中", fg: "#1d4ed8", dark: "#93c5fd", bg: "rgba(37,99,235,.12)" },
    SF:    { short: "顺", fg: "#334155", dark: "#e2e8f0", bg: "rgba(100,116,139,.16)" },
    YTO:   { short: "圆", fg: "#4338ca", dark: "#a5b4fc", bg: "rgba(79,70,229,.12)" },
    STO:   { short: "申", fg: "#c2410c", dark: "#fdba74", bg: "rgba(234,88,12,.12)" },
    JD:    { short: "京", fg: "#b91c1c", dark: "#fca5a5", bg: "rgba(220,38,38,.12)" },
    EMS:   { short: "E",  fg: "#15803d", dark: "#86efac", bg: "rgba(22,163,74,.12)" },
    HTKY:  { short: "百", fg: "#9d174d", dark: "#f9a8d4", bg: "rgba(219,39,119,.12)" },
    CNPE:  { short: "菜", fg: "#1e40af", dark: "#93c5fd", bg: "rgba(37,99,235,.12)" },
    ZMKM:  { short: "菜", fg: "#1e40af", dark: "#93c5fd", bg: "rgba(37,99,235,.12)" }
  };
  const TINTS = [
    { fg: "#1d4ed8", dark: "#93c5fd", bg: "rgba(37,99,235,.12)" },
    { fg: "#b45309", dark: "#fcd34d", bg: "rgba(217,119,6,.14)" },
    { fg: "#15803d", dark: "#86efac", bg: "rgba(22,163,74,.12)" },
    { fg: "#b91c1c", dark: "#fca5a5", bg: "rgba(220,38,38,.12)" },
    { fg: "#6d28d9", dark: "#c4b5fd", bg: "rgba(124,58,237,.12)" },
    { fg: "#0e7490", dark: "#67e8f9", bg: "rgba(8,145,178,.12)" }
  ];

  /* 电商平台：离线内联品牌色 + 字标/图形标（不依赖外链资源） */
  const PLATFORMS = {
    taobao: {
      name: "淘宝", bg: "#ff5000", fg: "#ffffff",
      mark: '<span class="pf-txt">淘</span>'
    },
    tmall: {
      name: "天猫", bg: "#ff0036", fg: "#ffffff",
      mark: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M4.6 4.2 9 7.2h6l4.4-3-.8 6A7.3 7.3 0 1 1 5.4 10.2l-.8-6Zm4.6 8.4a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7Zm5.6 0a1.35 1.35 0 1 0 0 2.7 1.35 1.35 0 0 0 0-2.7Z"/></svg>'
    },
    jd: {
      name: "京东", bg: "#e1251b", fg: "#ffffff",
      mark: '<span class="pf-txt">京</span>'
    },
    pdd: {
      name: "拼多多", bg: "#e02e24", fg: "#ffffff",
      mark: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.7 4.5 13.1a5.25 5.25 0 0 1 7.5-7.2 5.25 5.25 0 0 1 7.5 7.2L12 20.7Z"/></svg>'
    },
    douyin: {
      name: "抖音", bg: "#161823", fg: "#ffffff",
      mark: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14.5 4v10a3.8 3.8 0 1 1-3.2-3.75" stroke="#25f4ee" stroke-width="2.5" stroke-linecap="round" transform="translate(-1 -.7)"/><path d="M14.5 4v10a3.8 3.8 0 1 1-3.2-3.75" stroke="#fe2c55" stroke-width="2.5" stroke-linecap="round" transform="translate(.9 .7)"/><path d="M14.5 4v10a3.8 3.8 0 1 1-3.2-3.75M14.5 4c.5 2.1 1.9 3.5 4 3.9" stroke="#fff" stroke-width="2.3" stroke-linecap="round"/></svg>'
    },
    xhs: {
      name: "小红书", bg: "#ff2442", fg: "#ffffff",
      mark: '<span class="pf-txt pf-sm">小红书</span>'
    },
    dewu: {
      name: "得物", bg: "#0bbfbf", fg: "#ffffff",
      mark: '<span class="pf-txt pf-sm">得物</span>'
    },
    vip: {
      name: "唯品会", bg: "#f10180", fg: "#ffffff",
      mark: '<span class="pf-txt pf-sm">唯品会</span>'
    },
    xianyu: {
      name: "闲鱼", bg: "#ffe60f", fg: "#111827",
      mark: '<span class="pf-txt">鱼</span>'
    },
    alibaba: {
      name: "1688", bg: "#ff6a00", fg: "#ffffff",
      mark: '<span class="pf-txt pf-xs">1688</span>'
    },
    taote: {
      name: "淘特", bg: "#ff6a00", fg: "#ffffff",
      mark: '<span class="pf-txt">特</span>'
    },
    kuaishou: {
      name: "快手", bg: "#ff4906", fg: "#ffffff",
      mark: '<span class="pf-txt">快</span>'
    },
    meituan: {
      name: "美团", bg: "#ffd100", fg: "#1f2937",
      mark: '<span class="pf-txt">美</span>'
    },
    wechat: {
      name: "微信小店", bg: "#07c160", fg: "#ffffff",
      mark: '<span class="pf-txt">微</span>'
    },
    suning: {
      name: "苏宁易购", bg: "#ffaa00", fg: "#1f2937",
      mark: '<span class="pf-txt">苏</span>'
    }
  };
  const PLATFORM_CODE_RULES = [
    ["tmall", "tmall"], ["taote", "taote"], ["taobao", "taobao"],
    ["pinduoduo", "pdd"], ["pdd", "pdd"], ["douyin", "douyin"],
    ["xiaohongshu", "xhs"], ["xhs", "xhs"], ["dewu", "dewu"], ["poizon", "dewu"],
    ["vipshop", "vip"], ["xianyu", "xianyu"], ["1688", "alibaba"], ["alibaba", "alibaba"],
    ["kuaishou", "kuaishou"], ["meituan", "meituan"], ["weixin", "wechat"], ["wechat", "wechat"],
    ["suning", "suning"], ["jd", "jd"]
  ];
  const PLATFORM_TEXT_RULES = [
    [/天猫|tmall/i, "tmall"],
    [/淘特|taote/i, "taote"],
    [/淘宝|taobao/i, "taobao"],
    [/京东(?!快递|物流)/i, "jd"],
    [/拼多多|pinduoduo|\bpdd\b/i, "pdd"],
    [/抖音|抖店|douyin/i, "douyin"],
    [/小红书|xiaohongshu|\bxhs\b/i, "xhs"],
    [/得物|dewu|poizon/i, "dewu"],
    [/唯品会|vipshop/i, "vip"],
    [/闲鱼|xianyu/i, "xianyu"],
    [/1688|阿里巴巴|阿里批发|alibaba/i, "alibaba"],
    [/快手|kuaishou/i, "kuaishou"],
    [/美团|meituan/i, "meituan"],
    [/微信小店|视频号小店|wechat/i, "wechat"],
    [/苏宁|suning/i, "suning"]
  ];

  function platformFromValue(v) {
    if (v == null) return null;
    var s = String(v).trim();
    if (!s) return null;
    var low = s.toLowerCase().replace(/[\s_\-]+/g, "");
    if (PLATFORMS[low]) return low;
    for (var i = 0; i < PLATFORM_CODE_RULES.length; i++) {
      if (low.indexOf(PLATFORM_CODE_RULES[i][0]) >= 0) return PLATFORM_CODE_RULES[i][1];
    }
    for (var j = 0; j < PLATFORM_TEXT_RULES.length; j++) {
      if (PLATFORM_TEXT_RULES[j][0].test(s)) return PLATFORM_TEXT_RULES[j][1];
    }
    return null;
  }
  function platformObj(key) {
    if (!key || !PLATFORMS[key]) return null;
    var p = PLATFORMS[key];
    return { key: key, name: p.name, bg: p.bg, fg: p.fg, mark: p.mark };
  }
  /* 平台识别顺序：卡片 platform_map 覆盖 → 显式属性（platform/order_source/pkg_source 等）→ 备注/轨迹文案关键词 */
  function resolvePlatform(attrs, cfg, entityId) {
    attrs = attrs || {};
    cfg = cfg || {};
    var map = cfg.platform_map || cfg.platforms;
    if (map && typeof map === "object") {
      var raw = map[entityId] || (attrs.tracking_number && map[attrs.tracking_number]);
      var mk = platformFromValue(raw);
      if (mk) return platformObj(mk);
    }
    if (cfg.platform) {
      var ck = platformFromValue(cfg.platform);
      if (ck) return platformObj(ck);
    }
    var fields = [
      "platform", "platform_name", "platform_code", "ecommerce", "ecommerce_platform",
      "order_platform", "order_source", "ordersource", "pkg_source", "pkgsource",
      "source_platform", "mall", "mall_name", "shop", "shop_name"
    ];
    for (var i = 0; i < fields.length; i++) {
      if (attrs[fields[i]] != null) {
        var fk = platformFromValue(attrs[fields[i]]);
        if (fk) return platformObj(fk);
      }
    }
    var texts = [attrs.remark, attrs.friendly_name, attrs.latest_message];
    var tr = Array.isArray(attrs.trace) ? attrs.trace : [];
    for (var j = 0; j < tr.length; j++) {
      if (tr[j] && tr[j].message) texts.push(tr[j].message);
    }
    var joined = texts.filter(Boolean).join("\n");
    if (joined) {
      for (var k = 0; k < PLATFORM_TEXT_RULES.length; k++) {
        if (PLATFORM_TEXT_RULES[k][0].test(joined)) return platformObj(PLATFORM_TEXT_RULES[k][1]);
      }
    }
    return null;
  }
  function platformBadgeHtml(pf) {
    if (!pf) return "";
    return '<div class="badge pf" style="background:' + pf.bg + ";color:" + pf.fg + '" title="来自 ' + esc(pf.name) + '" aria-label="来自 ' + esc(pf.name) + '">' + pf.mark + "</div>";
  }
  function platformTagHtml(pf) {
    if (!pf) return "";
    return '<span class="pf-tag"><span class="pf-mini" style="background:' + pf.bg + ";color:" + pf.fg + '">' + pf.mark + "</span>" + esc(pf.name) + "</span>";
  }

  const STATUS_MAP = {
    "暂无轨迹": { c: "neutral" },
    "已揽收": { c: "blue" },
    "在途": { c: "orange" },
    "已签收": { c: "green" },
    "疑难件": { c: "red" },
    "退签": { c: "purple" },
    "退回": { c: "purple" }
  };
  const CODE_TEXT = { "0": "暂无轨迹", "1": "已揽收", "2": "在途", "3": "已签收", "4": "疑难件", "5": "退签", "6": "退回" };
  const SOURCE_TEXT = { cainiao: "菜鸟自动发现", manual: "手动添加", notification: "短信/通知识别" };

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function toDate(v) {
    if (!v) return null;
    var d = new Date(v);
    if (isNaN(d.getTime()) && typeof v === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(v)) {
      d = new Date(v.replace(" ", "T"));
    }
    return isNaN(d.getTime()) ? null : d;
  }
  function fmtAbs(d) {
    if (!d) return "—";
    return pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }
  function fmtRel(d) {
    if (!d) return "—";
    var ms = Date.now() - d.getTime();
    if (ms < 0) return "刚刚";
    var m = Math.floor(ms / 60000);
    if (m < 1) return "刚刚";
    if (m < 60) return m + " 分钟前";
    var h = Math.floor(m / 60);
    if (h < 24) return h + " 小时前";
    var dd = Math.floor(h / 24);
    if (dd === 1) return "昨天";
    if (dd < 7) return dd + " 天前";
    return fmtAbs(d);
  }
  function fmtTraceTime(v) {
    var d = toDate(v);
    return d ? fmtAbs(d) : String(v || "—");
  }
  function sourceText(src) {
    return SOURCE_TEXT[src] || src || "手动添加";
  }
  function carrierMeta(code, name) {
    var key = String(code || "").toUpperCase();
    if (CARRIERS[key]) return CARRIERS[key];
    var nm = String(name || "").trim();
    var short = nm ? Array.from(nm)[0] : "?";
    var h = 0;
    var src = key || nm;
    for (var i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) >>> 0;
    var t = TINTS[h % TINTS.length];
    return { short: short, fg: t.fg, dark: t.dark, bg: t.bg };
  }
  function statusOf(stateObj) {
    if (!stateObj) return { t: "未找到", c: "red" };
    var st = String(stateObj.state || "");
    var a = stateObj.attributes || {};
    if (st === "unavailable") return { t: "实体不可用", c: "red" };
    if (st === "unknown" || !st) return { t: "待查询", c: "neutral" };
    if (a.is_signed === true) return { t: "已签收", c: "green" };
    if (STATUS_MAP[st]) return { t: st, c: STATUS_MAP[st].c };
    if (st.indexOf("已签收") >= 0) return { t: st, c: "green" };
    var code = a.status_code != null ? String(a.status_code) : "";
    var ct = CODE_TEXT[code];
    if (ct) return { t: ct, c: (STATUS_MAP[ct] || { c: "neutral" }).c };
    if (st.indexOf("未知状态") >= 0) return { t: st, c: "neutral" };
    return { t: st, c: "blue" };
  }

  /* ---------------- 待取件识别（纯前端解析轨迹文案，不请求任何接口） ---------------- */
  const PICKUP_CUE = /(已签收|签收成功|已妥投|妥投|已代收|代签收|已送达|派送成功|派件成功|已投递|已按约|已放至|已放入|已放于|已存放|已存入|已存放|已放置|已入柜|已上架|待取件|待领取|请取件|请及时取件|取件码|凭取件码|提货码|已到[^，。；\n]{0,14}(?:驿站|快递柜|丰巢|自提柜|代收点|快递超市|服务站)|已到达[^，。；\n]{0,14}(?:驿站|快递柜|丰巢|自提柜|代收点|快递超市|服务站))/;
  const PICKED_CUE = /(您已取件|您已取走|用户已取件|本人已取|已取走|已领走|已领取|已出库|已取件成功)/;

  function isPickedMsg(msg) {
    if (!msg) return false;
    if (!PICKED_CUE.test(msg)) return false;
    if (/(快递员|揽收员|业务员|上门取件|揽收|寄件)/.test(msg) && !/(您已取|用户已取|本人已取|已取走|已出库)/.test(msg)) return false;
    return true;
  }
  function hasDeliverCue(msg) {
    if (!msg) return false;
    if (isPickedMsg(msg)) return false;
    if (!PICKUP_CUE.test(msg)) return false;
    var t = msg.replace(/(正在派送|派送中|安排派送|即将派送|待派送|待揽收|将派送|发往|已离开)/g, "");
    return PICKUP_CUE.test(t);
  }
  function latestTraceOf(a) {
    var tr = Array.isArray(a.trace) ? a.trace.slice() : [];
    if (tr.length && tr.every(function (t) { return t && toDate(t.time); })) {
      tr.sort(function (x, y) { return toDate(y.time) - toDate(x.time); });
    } else if (tr.length) {
      tr.reverse();
    }
    var latest = tr[0] && tr[0].message ? String(tr[0].message) : "";
    return { msg: latest || String(a.latest_message || ""), traces: tr };
  }
  function recentMessages(a, limit) {
    var info = latestTraceOf(a);
    var max = limit || 6;
    var out = [];
    function add(m) { if (m && out.indexOf(m) < 0) out.push(String(m)); }
    add(a.latest_message);
    add(info.msg);
    var tr = info.traces || [];
    for (var i = 0; i < tr.length && out.length < max; i++) add(tr[i] && tr[i].message);
    return out.slice(0, max);
  }
  function cleanPlace(label) {
    var s = String(label || "")
      .replace(/^[\s【】\[\]（）()：:，,。；;\-—]+|[\s【】\[\]（）()：:，,。；;\-—]+$/g, "")
      .replace(/^(?:您的|您|快件|包裹|快递|货物|该件)+/, "");
    return s.slice(0, 18);
  }
  function cleanCode(v) {
    return String(v || "").replace(/^[\s：:，,；;]+|[\s，,；;。.]+$/g, "");
  }
  function detectPlace(texts) {
    texts = texts || [];
    var joined = texts.filter(Boolean).join("\n");
    if (!joined) return null;
    // 1) 优先提取带具体地名的站点（如「XX花园菜鸟驿站」「XX小区快递柜」）
    var verb = "(?:到达|送达|送至|送到|送于|投递至|投递到|放至|放在|放于|放入|存放于|存放至|存入|置于|位于|在|到)";
    var m = joined.match(new RegExp(verb + "\\s*([\\u4e00-\\u9fa5A-Za-z0-9·]{2,14}?(?:快递柜|自提柜))"));
    if (m) return { kind: "locker", label: cleanPlace(m[1]) };
    m = joined.match(new RegExp(verb + "\\s*([\\u4e00-\\u9fa5A-Za-z0-9·]{2,16}?(?:驿站|快递超市|代收点|服务站|小站))"));
    if (m) return { kind: "station", label: cleanPlace(m[1]) };
    // 2) 方括号内的品牌/站点名（【菜鸟驿站】【丰巢】等）
    for (var i = 0; i < texts.length; i++) {
      var t = texts[i] || "";
      var brackets = t.match(/【[^】]{1,26}】/g) || [];
      for (var j = 0; j < brackets.length; j++) {
        var inner = cleanPlace(brackets[j].slice(1, -1));
        if (/快递柜|自提柜|丰巢|速递易|蜜蜂箱/.test(inner)) {
          if (inner === "丰巢") inner = "丰巢快递柜";
          return { kind: "locker", label: inner };
        }
      }
      for (var j2 = 0; j2 < brackets.length; j2++) {
        var inner2 = cleanPlace(brackets[j2].slice(1, -1));
        if (/驿站|快递超市|代收点|服务站|小站|服务中心/.test(inner2)) return { kind: "station", label: inner2 };
      }
    }
    // 3) 关键词兜底
    if (/丰巢|速递易|蜜蜂箱|自提柜/.test(joined)) {
      var box = joined.match(/(丰巢|速递易|蜜蜂箱|自提柜)/)[1];
      return { kind: "locker", label: box === "自提柜" ? "快递柜" : (box === "丰巢" ? "丰巢快递柜" : box) };
    }
    if (/菜鸟驿站/.test(joined)) return { kind: "station", label: "菜鸟驿站" };
    if (/驿站/.test(joined)) return { kind: "station", label: "驿站" };
    if (/快递柜|自提柜/.test(joined)) return { kind: "locker", label: "快递柜" };
    if (/家门口|家门前|门前|门口|入户门/.test(joined)) return { kind: "door", label: "家门口" };
    if (/公司前台|前台/.test(joined)) return { kind: "door", label: "前台" };
    if (/门卫/.test(joined)) return { kind: "door", label: "门卫" };
    if (/保安室|保安亭/.test(joined)) return { kind: "door", label: "保安室" };
    if (/物业/.test(joined)) return { kind: "door", label: "物业代收" };
    if (/信报箱|信箱/.test(joined)) return { kind: "door", label: "信箱" };
    if (/快递架|货架/.test(joined)) return { kind: "station", label: "快递货架" };
    return null;
  }
  function detectPickupCode(texts, place) {
    var arr = texts && texts.length ? texts : [""];
    for (var n = 0; n < arr.length; n++) {
      var t = arr[n] || "";
      var m = t.match(/(?:取件码|取件号码|取货码|提货码)[为是：:\s]*([A-Za-z0-9][A-Za-z0-9*\-]{1,23})/);
      if (m) return cleanCode(m[1]);
      m = t.match(/(?:凭|请输入|输入)取件码[：:\s]*([A-Za-z0-9][A-Za-z0-9*\-]{1,23})/);
      if (m) return cleanCode(m[1]);
      m = t.match(/(?:柜门|取件密码|密码)[：:\s]*(\d{4,8})/);
      if (m) return cleanCode(m[1]);
    }
    var joined = arr.join("\n");
    if (/取件|驿站|快递柜|丰巢|自提/.test(joined) || (place && place.kind !== "door")) {
      var m2 = joined.match(/(?:^|[^0-9A-Za-z\-])([A-Za-z]?\d{1,3}-\d{1,2}-\d{3,4})(?![0-9A-Za-z\-])/);
      if (m2) return m2[1];
      var m3 = joined.match(/(?:取件码|密码|取件)\s*(?:为|是)?\s*[：:]?\s*(\d{6,8})(?![0-9])/);
      if (m3) return m3[1];
    }
    return "";
  }
  /* 返回 null=未送达；{picked:true}=已取走；否则为待取件（含地点/取件码） */
  function pickupInfo(s) {
    if (!s) return null;
    var a = s.attributes || {};
    if (a.direction === "send") return null;
    var texts = recentMessages(a, 6);
    var latestMsg = texts[0] || "";
    if (isPickedMsg(latestMsg)) return { picked: true };
    var st = statusOf(s);
    var signed = a.is_signed === true || st.t === "已签收" || st.t === "已妥投" || st.t === "已代收";
    var delivered = signed || hasDeliverCue(latestMsg);
    if (!delivered) return null;
    var place = detectPlace(texts);
    var code = detectPickupCode(texts, place);
    var kind = place ? place.kind : (code ? "station" : "signed");
    return {
      picked: false,
      kind: kind,
      place: place ? place.label : "",
      code: code,
      signed: signed
    };
  }
  async function copyText(txt) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(txt);
        return true;
      }
    } catch (e) { /* fall through */ }
    try {
      var ta = document.createElement("textarea");
      ta.value = txt;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (e2) { return false; }
  }

  const BASE_CSS = `
    :host{
      display:block;
      --lg-surface:#ffffff;
      --lg-surface-2:#f8fafc;
      --lg-ink:#0f172a;
      --lg-ink-2:#475569;
      --lg-ink-3:#64748b;
      --lg-line:#e2e8f0;
      --lg-line-2:#eef2f7;
      --lg-muted:#f1f5f9;
      --lg-primary:#2563eb;
      --lg-primary-ink:#1d4ed8;
      --lg-blue-bg:#dbeafe;
      --lg-blue-ink:#1d4ed8;
      --lg-blue-hover:#cfe0fd;
      --lg-orange-bg:#ffedd5;
      --lg-orange-ink:#c2410c;
      --lg-green-bg:#dcfce7;
      --lg-green-ink:#15803d;
      --lg-red-bg:#fee2e2;
      --lg-red-ink:#b91c1c;
      --lg-purple-bg:#ede9fe;
      --lg-purple-ink:#6d28d9;
      --lg-radius:16px;
      --lg-shadow:0 1px 2px rgba(15,23,42,.04),0 10px 28px -18px rgba(37,99,235,.24);
      font-family:"Fira Sans",-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
      color:var(--lg-ink);
      -webkit-font-smoothing:antialiased;
    }
    :host([data-dark="1"]){
      --lg-surface:#111a2b;
      --lg-surface-2:#0c1424;
      --lg-ink:#f1f5f9;
      --lg-ink-2:#a8b6ca;
      --lg-ink-3:#8b9bb1;
      --lg-line:#243247;
      --lg-line-2:#1a2638;
      --lg-muted:#1e293b;
      --lg-primary:#3b82f6;
      --lg-primary-ink:#93c5fd;
      --lg-blue-bg:#172554;
      --lg-blue-ink:#93c5fd;
      --lg-blue-hover:#1e3a8a;
      --lg-orange-bg:#431407;
      --lg-orange-ink:#fdba74;
      --lg-green-bg:#052e16;
      --lg-green-ink:#4ade80;
      --lg-red-bg:#450a0a;
      --lg-red-ink:#fca5a5;
      --lg-purple-bg:#2e1065;
      --lg-purple-ink:#c4b5fd;
      --lg-shadow:0 1px 2px rgba(0,0,0,.35),0 14px 32px -20px rgba(0,0,0,.7);
    }
    *,*::before,*::after{box-sizing:border-box;}
    .mono{font-family:"Fira Code",ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;font-variant-numeric:tabular-nums;}
    .card{background:var(--lg-surface);border:1px solid var(--lg-line);border-radius:var(--lg-radius);box-shadow:var(--lg-shadow);overflow:hidden;font-family:inherit;color:var(--lg-ink);}
    .pill{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;font-size:12px;font-weight:600;line-height:1;white-space:nowrap;}
    .pdot{width:6px;height:6px;border-radius:50%;background:currentColor;flex:none;}
    .pill.neutral{background:var(--lg-muted);color:var(--lg-ink-2);border:1px solid var(--lg-line);}
    .pill.blue{background:var(--lg-blue-bg);color:var(--lg-blue-ink);}
    .pill.orange{background:var(--lg-orange-bg);color:var(--lg-orange-ink);}
    .pill.green{background:var(--lg-green-bg);color:var(--lg-green-ink);}
    .pill.red{background:var(--lg-red-bg);color:var(--lg-red-ink);}
    .pill.purple{background:var(--lg-purple-bg);color:var(--lg-purple-ink);}
    /* 电商平台 logo 字标 / 小标签 */
    .pf-txt{display:block;font-weight:800;font-size:21px;line-height:1;letter-spacing:-.02em;font-family:"PingFang SC","Microsoft YaHei",-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;white-space:nowrap;}
    .pf-txt.pf-sm{font-size:11.5px;letter-spacing:-.02em;}
    .pf-txt.pf-xs{font-size:11px;letter-spacing:-.04em;font-family:"Fira Code",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;}
    .badge.pf{padding:0;}
    .badge.pf svg{width:25px;height:25px;display:block;}
    .pf-tag{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:600;color:var(--lg-ink-2);white-space:nowrap;flex:none;}
    .pf-mini{width:18px;height:18px;border-radius:5px;display:inline-grid;place-items:center;flex:none;overflow:hidden;line-height:1;}
    .pf-mini svg{width:11px;height:11px;display:block;}
    .pf-mini .pf-txt{font-size:10.5px;}
    .pf-mini .pf-txt.pf-sm{font-size:5.8px;letter-spacing:-.03em;}
    .pf-mini .pf-txt.pf-xs{font-size:5.6px;letter-spacing:-.04em;}
  `;

  class LogiCard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      this._hass = null;
      this._config = {};
      this._sig = null;
    }
    set hass(hass) {
      this._hass = hass;
      if (hass && hass.themes) {
        this.dataset.dark = hass.themes.darkMode ? "1" : "0";
      }
      var sig = this._signature();
      if (sig !== this._sig) {
        this._sig = sig;
        this._render();
      }
    }
    get hass() { return this._hass; }
    setConfig(config) {
      this._config = config || {};
      this._sig = null;
      if (this._hass) this._render();
    }
    connectedCallback() {
      if (this._hass) this._render();
    }
    _signature() { return ""; }
    _state(id) {
      if (!this._hass || !this._hass.states) return undefined;
      return this._hass.states[id];
    }
    _parcels() {
      var st = (this._hass && this._hass.states) || {};
      return Object.keys(st).map(function (k) { return st[k]; }).filter(function (s) {
        return s && s.entity_id && s.entity_id.indexOf("sensor.") === 0 && s.attributes &&
          Object.prototype.hasOwnProperty.call(s.attributes, "tracking_number");
      });
    }
    _direction(p) {
      return p && p.attributes && p.attributes.direction === "send" ? "send" : "receive";
    }
    _render() {}
    getCardSize() { return 4; }
  }

  /* ---------------- hero ---------------- */
  class LogiHeroCard extends LogiCard {
    getCardSize() { return 4; }
    _signature() {
      if (!this._hass) return "";
      var s = this._state(this._config.status_entity || STATUS_ENTITY_DEFAULT);
      var a = (s && s.attributes) || {};
      var ps = this._parcels();
      return JSON.stringify([
        Math.floor(Date.now() / 60000),
        s ? [s.state, a.cookie_state, a.cookie_ok, a.enabled, a.last_run] : null,
        ps.map(function (p) {
          var a = p.attributes || {};
          return [p.entity_id, p.state, a.status_code, a.is_signed, a.direction, a.latest_message];
        })
      ]);
    }
    _render() {
      if (!this._hass) return;
      var cfg = this._config || {};
      var s = this._state(cfg.status_entity || STATUS_ENTITY_DEFAULT);
      var a = (s && s.attributes) || {};
      var parcels = this._parcels();
      var recv = 0, send = 0, pickup = 0;
      parcels.forEach(function (p) {
        if (this._direction(p) === "send") {
          send += 1;
        } else {
          var pk = pickupInfo(p);
          if (!pk) recv += 1;
          else if (!pk.picked) pickup += 1;
        }
      }, this);
      var lastRun = toDate(a.last_run);

      var connCls = "ok", connText = "菜鸟已连接";
      if (!s || s.state === "unavailable" || s.state === "unknown") {
        connCls = "err"; connText = "状态不可用";
      } else if (a.cookie_ok === true) {
        connCls = "ok"; connText = "菜鸟已连接";
      } else if (!a.cookie_state || a.cookie_state === "not_configured") {
        connCls = "warn"; connText = "菜鸟未授权";
      } else {
        connCls = "warn"; connText = "需要检查授权";
      }

      var title = esc(cfg.title || "物流跟踪");
      var sub = esc(cfg.subtitle || "菜鸟自动发现 · 只收录未签收运单 · 轨迹来自菜鸟");

      this.shadowRoot.innerHTML =
        "<style>" + BASE_CSS + HERO_CSS + "</style>" +
        '<div class="hero">' +
          '<div class="deco">' + ICONS.truckArt + "</div>" +
          '<div class="top">' +
            '<div class="brand">' +
              '<div class="brand-ic">' + ICONS.truck + "</div>" +
              "<div>" +
                '<div class="eyebrow">LOGISTICS TRACKER</div>' +
                "<h1>" + title + "</h1>" +
              "</div>" +
            "</div>" +
            '<div class="conn ' + connCls + '"><span class="conn-dot"></span>' + connText + "</div>" +
          "</div>" +
          '<p class="sub">' + sub + "</p>" +
          '<div class="stats">' +
            '<div class="stat"><div class="stat-l">收件</div><div class="stat-v"><span class="num">' + recv + '</span><span class="unit">件</span></div><div class="stat-s">别人寄给我 · 待签收</div></div>' +
            '<div class="stat' + (pickup > 0 ? " warm" : "") + '"><div class="stat-l">待取件</div><div class="stat-v"><span class="num">' + pickup + '</span><span class="unit">件</span></div><div class="stat-s">已送达 · 等待领取</div></div>' +
            '<div class="stat"><div class="stat-l">寄件</div><div class="stat-v"><span class="num">' + send + '</span><span class="unit">件</span></div><div class="stat-s">我寄出的包裹</div></div>' +
            '<div class="stat"><div class="stat-l">最近扫描</div><div class="stat-v small">' + (lastRun ? fmtRel(lastRun) : "—") + '</div><div class="stat-s">' + (lastRun ? fmtAbs(lastRun) : "尚未扫描") + "</div></div>" +
          "</div>" +
        "</div>";
    }
  }

  const HERO_CSS = `
    .hero{position:relative;overflow:hidden;border-radius:20px;padding:26px 28px 24px;color:#fff;border:1px solid rgba(255,255,255,.16);
      background:radial-gradient(720px 320px at 92% -30%,rgba(147,197,253,.55),transparent 62%),radial-gradient(520px 300px at 108% 118%,rgba(234,88,12,.32),transparent 60%),linear-gradient(135deg,#1e3a8a 0%,#2563eb 54%,#3b82f6 100%);
      box-shadow:0 20px 44px -24px rgba(30,64,175,.7);}
    :host([data-dark="1"]) .hero{background:radial-gradient(720px 320px at 92% -30%,rgba(96,165,250,.32),transparent 62%),radial-gradient(520px 300px at 108% 118%,rgba(234,88,12,.22),transparent 60%),linear-gradient(135deg,#0f1f4d 0%,#1d4ed8 58%,#2563eb 100%);border-color:rgba(255,255,255,.1);box-shadow:0 20px 44px -26px rgba(0,0,0,.8);}
    .deco{position:absolute;right:-8px;bottom:-18px;color:rgba(255,255,255,.15);pointer-events:none;}
    .deco svg{display:block;}
    .top{position:relative;display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;}
    .brand{display:flex;align-items:center;gap:14px;min-width:0;}
    .brand-ic{width:46px;height:46px;border-radius:14px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.24);display:grid;place-items:center;flex:none;}
    .brand-ic svg{width:24px;height:24px;}
    .eyebrow{font-size:11px;font-weight:600;letter-spacing:.16em;opacity:.86;}
    h1{margin:3px 0 0;font-size:26px;line-height:1.15;font-weight:650;letter-spacing:.01em;}
    .sub{position:relative;margin:10px 0 0;font-size:13px;opacity:.9;line-height:1.5;}
    .conn{position:relative;display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border-radius:999px;font-size:12.5px;font-weight:500;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.22);white-space:nowrap;}
    .conn-dot{width:7px;height:7px;border-radius:50%;background:#4ade80;box-shadow:0 0 0 3px rgba(74,222,128,.25);}
    .conn.warn .conn-dot{background:#fbbf24;box-shadow:0 0 0 3px rgba(251,191,36,.25);}
    .conn.err .conn-dot{background:#f87171;box-shadow:0 0 0 3px rgba(248,113,113,.25);}
    .stats{position:relative;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:22px;}
    .stat{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:12px 14px 11px;}
    .stat-l{font-size:12px;opacity:.9;font-weight:500;}
    .stat-v{margin-top:4px;display:flex;align-items:baseline;gap:4px;line-height:1.1;}
    .num{font-size:26px;font-weight:650;font-family:"Fira Code",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;}
    .unit{font-size:12px;opacity:.82;}
    .stat-v.small{font-size:17px;font-weight:600;line-height:1.35;}
    .stat-s{margin-top:4px;font-size:12px;opacity:.86;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .stat.warm .num{color:#fed7aa;}
    @media (max-width:760px){
      .hero{padding:20px 18px 18px;border-radius:18px;}
      h1{font-size:22px;}
      .stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}
      .deco{right:-40px;bottom:-26px;}
      .num{font-size:23px;}
    }
    @media (max-width:480px){
      .hero{padding:16px 14px 14px;border-radius:16px;}
      .top{align-items:center;flex-wrap:nowrap;gap:8px;}
      .brand{gap:10px;}
      .brand-ic{width:40px;height:40px;border-radius:12px;}
      .brand-ic svg{width:21px;height:21px;}
      .eyebrow{display:none;}
      h1{margin:0;font-size:20px;white-space:nowrap;}
      .conn{margin-left:auto;flex:none;padding:6px 10px;font-size:11.5px;gap:6px;}
      .conn-dot{width:6px;height:6px;box-shadow:0 0 0 2px rgba(74,222,128,.25);}
      .conn.warn .conn-dot{box-shadow:0 0 0 2px rgba(251,191,36,.25);}
      .conn.err .conn-dot{box-shadow:0 0 0 2px rgba(248,113,113,.25);}
      .sub{margin-top:8px;font-size:12px;line-height:1.5;opacity:.88;}
      .stats{margin-top:13px;gap:8px;}
      .stat{padding:10px 11px 9px;border-radius:12px;}
      .stat-l{font-size:11.5px;}
      .stat-v{margin-top:2px;}
      .num{font-size:22px;}
      .stat-v.small{font-size:15px;}
      .stat-s{margin-top:3px;font-size:11.5px;}
      .deco{right:-64px;bottom:-28px;color:rgba(255,255,255,.11);}
    }
  `;

  /* ---------------- parcel ---------------- */
  class LogiParcelCard extends LogiCard {
    constructor() {
      super();
      this._rf = { state: "idle", msg: "", timer: null };
    }
    setConfig(config) {
      if (!config || !config.entity) {
        throw new Error("logi-parcel 需要配置 entity");
      }
      super.setConfig(config);
    }
    getCardSize() { return 4; }
    _signature() {
      var e = this._config && this._config.entity;
      if (!e || !this._hass) return "";
      var s = this._state(e);
      if (!s) return "missing:" + e;
      var a = s.attributes || {};
      var tr = Array.isArray(a.trace) ? a.trace : [];
      var last = tr.length ? tr[tr.length - 1] : null;
      var pf = resolvePlatform(a, this._config || {}, e);
      return JSON.stringify([s.state, a.status_code, a.is_signed, a.direction, a.latest_time, a.latest_message, a.last_update, tr.length, last, pf ? pf.key : ""]);
    }
    _render() {
      if (!this._hass) return;
      var cfg = this._config || {};
      var s = this._state(cfg.entity);
      if (!s) {
        this.shadowRoot.innerHTML = "<style>" + BASE_CSS + PARCEL_CSS + "</style>" +
          '<div class="card"><div class="miss">未找到运单实体 <span class="mono">' + esc(cfg.entity) + "</span></div></div>";
        return;
      }
      var a = s.attributes || {};
      var dark = !!(this._hass.themes && this._hass.themes.darkMode);
      var cm = carrierMeta(a.company, a.company_name);
      var st = statusOf(s);
      var traces = Array.isArray(a.trace) ? a.trace.slice() : [];
      if (traces.length && traces.every(function (t) { return toDate(t.time); })) {
        traces.sort(function (x, y) { return toDate(y.time) - toDate(x.time); });
      } else if (traces.length) {
        traces.reverse();
      }
      var max = Number(cfg.max_timeline) || 10;
      traces = traces.slice(0, max);
      var showTl = cfg.show_timeline !== false;
      var carrierName = cfg.title || a.company_name || a.friendly_name || "未知快递";
      var num = a.tracking_number || "";
      var upd = toDate(a.last_update);
      var badgeFg = dark ? (cm.dark || cm.fg) : cm.fg;
      var srcIcon = a.source === "cainiao" ? ICONS.radio : ICONS.package;
      var dir = a.direction === "send" ? "send" : "receive";
      var dirText = dir === "send" ? "寄件" : "收件";
      var pf = dir === "receive" ? resolvePlatform(a, cfg, s.entity_id) : null;
      var badgeHtml = pf
        ? platformBadgeHtml(pf)
        : '<div class="badge" style="background:' + cm.bg + ";color:" + badgeFg + '">' + esc(cm.short) + "</div>";

      var body = "";
      if (showTl) {
        if (traces.length) {
          body = '<ol class="tl" aria-label="物流轨迹">' + traces.map(function (t, i) {
            return '<li class="tl-i' + (i === 0 ? " latest c-" + st.c : "") + '">' +
              '<span class="tl-dot" aria-hidden="true"></span>' +
              '<div class="tl-row"><span class="tl-tm mono">' + esc(fmtTraceTime(t.time)) + "</span>" +
              (i === 0 ? '<span class="tl-tag">最新</span>' : "") + "</div>" +
              '<div class="tl-msg">' + esc(t.message || "—") + "</div>" +
              "</li>";
          }).join("") + "</ol>";
        } else {
          body = '<div class="empty">' +
            '<div class="steps" aria-hidden="true">' +
              '<span class="step on"><i></i>待揽收</span>' +
              '<span class="step"><i></i>运输中</span>' +
              '<span class="step"><i></i>已签收</span>' +
            "</div>" +
            '<div class="empty-s">暂无物流轨迹，快递揽收后会自动更新</div>' +
          "</div>";
        }
      }

      this.shadowRoot.innerHTML =
        "<style>" + BASE_CSS + PARCEL_CSS + "</style>" +
        '<div class="card">' +
          '<div class="head">' +
            badgeHtml +
            '<div class="ident">' +
              '<div class="line1">' +
                '<span class="carrier">' + esc(carrierName) + "</span>" +
                '<span class="pill ' + st.c + '"><span class="pdot"></span>' + esc(st.t) + "</span>" +
                '<button class="refresh" type="button" aria-label="刷新轨迹" title="刷新轨迹">' +
                  '<span class="ic-rf">' + ICONS.refresh + "</span>" +
                  '<span class="ic-ok">' + ICONS.check + "</span>" +
                "</button>" +
              "</div>" +
              '<div class="line2">' +
                '<span class="tnum mono">' + esc(num) + "</span>" +
                (num ? '<button class="copy" type="button" aria-label="复制单号" title="复制单号"><span class="ic-copy">' + ICONS.copy + '</span><span class="ic-check">' + ICONS.check + "</span></button>" : "") +
              "</div>" +
            "</div>" +
          "</div>" +
          body +
          '<div class="foot">' +
            '<span class="foot-l"><span class="dir-tag ' + dir + '">' + dirText + '</span>' + srcIcon + '<span class="foot-src">' + esc(sourceText(a.source)) + "</span></span>" +
            '<span class="foot-r mono">' + (upd ? "更新于 " + fmtAbs(upd) : "尚未更新") + "</span>" +
            '<span class="rf-msg" role="status" aria-live="polite"></span>' +
          "</div>" +
        "</div>";

      var btn = this.shadowRoot.querySelector(".copy");
      if (btn) {
        var self = this;
        btn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          self._copy(btn);
        });
      }
      var rfBtn = this.shadowRoot.querySelector(".refresh");
      if (rfBtn) {
        var self3 = this;
        rfBtn.addEventListener("click", function (ev) {
          ev.stopPropagation();
          self3._refresh();
        });
      }
      this._applyRefreshUI();
    }

    _applyRefreshUI() {
      var root = this.shadowRoot;
      if (!root) return;
      var rf = this._rf || { state: "idle", msg: "" };
      var st = rf.state || "idle";
      var btn = root.querySelector(".refresh");
      if (btn) {
        btn.classList.toggle("loading", st === "loading");
        btn.classList.toggle("done", st === "done");
        btn.classList.toggle("error", st === "error");
        btn.setAttribute("aria-busy", st === "loading" ? "true" : "false");
        btn.setAttribute("aria-label", st === "loading" ? "正在刷新轨迹" : (st === "done" ? "已更新" : "刷新轨迹"));
        btn.title = st === "loading" ? "正在刷新…" : "刷新轨迹";
      }
      var foot = root.querySelector(".foot");
      var msg = root.querySelector(".rf-msg");
      if (foot && msg) {
        foot.classList.toggle("rf-on", st !== "idle");
        foot.classList.toggle("rf-loading", st === "loading");
        foot.classList.toggle("rf-done", st === "done");
        foot.classList.toggle("rf-error", st === "error");
        msg.textContent = st === "idle" ? "" : (rf.msg || "");
        msg.setAttribute("role", st === "error" ? "alert" : "status");
      }
    }

    async _refresh() {
      var rf = this._rf;
      if (rf.state === "loading") return;
      if (rf.timer) { clearTimeout(rf.timer); rf.timer = null; }
      var self = this;
      rf.state = "loading";
      rf.msg = "正在从菜鸟拉取最新轨迹…";
      this._applyRefreshUI();
      var res = null;
      try {
        if (!this._hass || !this._hass.callWS) throw new Error("no hass");
        var ret = await this._hass.callWS({
          type: "call_service",
          domain: "logistics",
          service: "refresh_parcel",
          service_data: { entity_id: this._config.entity },
          return_response: true
        });
        res = (ret && ret.response) ? ret.response : ret;
      } catch (err) {
        res = { ok: false, message: "刷新失败，请稍后重试" };
      }
      if (res && res.ok) {
        rf.state = "done";
        var src = res.source === "cainiao" ? "菜鸟" : "快递鸟兜底";
        rf.msg = "已更新 · " + src + " · " + (Number(res.traces) || 0) + " 条轨迹";
      } else {
        rf.state = "error";
        rf.msg = (res && res.error === "refresh_failed") ? "刷新失败，请稍后重试" : ((res && res.message) || "刷新失败，请稍后重试");
      }
      this._applyRefreshUI();
      rf.timer = setTimeout(function () {
        rf.state = "idle";
        rf.msg = "";
        rf.timer = null;
        self._applyRefreshUI();
      }, 2600);
    }
    async _copy(btn) {
      var s = this._state(this._config.entity);
      var txt = s && s.attributes && s.attributes.tracking_number;
      if (!txt) return;
      var ok = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(txt);
          ok = true;
        }
      } catch (e) { ok = false; }
      if (!ok) {
        try {
          var ta = document.createElement("textarea");
          ta.value = txt;
          ta.setAttribute("readonly", "");
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          ok = document.execCommand("copy");
          ta.remove();
        } catch (e2) { ok = false; }
      }
      if (!ok) {
        btn.classList.add("fail");
        setTimeout(function () { btn.classList.remove("fail"); }, 1400);
        return;
      }
      btn.classList.add("copied");
      btn.setAttribute("aria-label", "已复制");
      setTimeout(function () {
        btn.classList.remove("copied");
        btn.setAttribute("aria-label", "复制单号");
      }, 1600);
    }
  }

  const PARCEL_CSS = `
    .head{display:flex;align-items:center;gap:14px;padding:18px 18px 0;}
    .badge{width:46px;height:46px;border-radius:14px;display:grid;place-items:center;font-size:17px;font-weight:700;flex:none;line-height:1;}
    .ident{flex:1;min-width:0;}
    .line1{display:flex;align-items:center;gap:10px;min-width:0;}
    .carrier{font-size:16px;font-weight:650;color:var(--lg-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:.01em;}
    .line1 .pill{margin-left:auto;flex:none;}
    .line2{margin-top:5px;display:flex;align-items:center;gap:4px;min-width:0;}
    .tnum{font-size:13px;color:var(--lg-ink-2);letter-spacing:.02em;user-select:all;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .copy{flex:none;width:36px;height:36px;padding:0;margin:-4px 0 -4px -4px;border:0;border-radius:9px;background:transparent;color:var(--lg-ink-3);display:grid;place-items:center;cursor:pointer;transition:background .15s,color .15s;}
    .copy svg{width:15px;height:15px;}
    .copy:hover{background:var(--lg-surface-2);color:var(--lg-ink);}
    .copy:focus-visible{outline:2px solid var(--lg-primary);outline-offset:1px;}
    .copy .ic-copy,.copy .ic-check{display:inline-flex;}
    .copy .ic-check{display:none;}
    .copy.copied{color:var(--lg-green-ink);background:var(--lg-green-bg);}
    .copy.copied .ic-copy{display:none;}
    .copy.copied .ic-check{display:inline-flex;}
    .copy.fail{color:var(--lg-red-ink);}
    .refresh{flex:none;width:34px;height:34px;padding:0;margin:-4px -8px -4px 0;border:0;border-radius:10px;background:transparent;color:var(--lg-ink-3);display:grid;place-items:center;cursor:pointer;transition:background .15s,color .15s;}
    .refresh .ic-rf,.refresh .ic-ok{grid-area:1/1;display:grid;place-items:center;}
    .refresh svg{width:17px;height:17px;display:block;}
    .refresh .ic-ok{display:none;}
    .refresh:hover{background:var(--lg-surface-2);color:var(--lg-primary-ink);}
    .refresh:focus-visible{outline:2px solid var(--lg-primary);outline-offset:1px;}
    .refresh.loading{color:var(--lg-blue-ink);background:var(--lg-blue-bg);}
    .refresh.loading .ic-rf svg{animation:lg-spin .9s linear infinite;}
    .refresh.done{color:var(--lg-green-ink);background:var(--lg-green-bg);}
    .refresh.done .ic-rf{display:none;}
    .refresh.done .ic-ok{display:grid;}
    .refresh.error{color:var(--lg-red-ink);background:var(--lg-red-bg);}
    @keyframes lg-spin{to{transform:rotate(360deg);}}
    .empty{margin:16px 18px 0;padding:14px 14px 12px;border-radius:12px;background:var(--lg-surface-2);border:1px dashed var(--lg-line);}
    .steps{display:flex;}
    .step{position:relative;flex:1;text-align:center;padding-top:17px;font-size:11.5px;color:var(--lg-ink-3);white-space:nowrap;}
    .step::before{content:'';position:absolute;top:5px;left:0;right:0;height:2px;background:var(--lg-line);}
    .step:first-child::before{left:50%;}
    .step:last-child::before{right:50%;}
    .step i{position:absolute;top:0;left:50%;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--lg-surface);border:2px solid var(--lg-line);}
    .step.on{color:var(--lg-primary-ink);font-weight:600;}
    .step.on i{border-color:var(--lg-primary);background:var(--lg-primary);box-shadow:0 0 0 3px rgba(37,99,235,.14);}
    .empty-s{margin-top:11px;text-align:center;font-size:12px;color:var(--lg-ink-2);line-height:1.5;}
    .tl{list-style:none;margin:16px 0 0;padding:0 18px;}
    .tl-i{position:relative;padding:0 0 16px 22px;}
    .tl-i:last-child{padding-bottom:0;}
    .tl-i::before{content:'';position:absolute;left:5px;top:16px;bottom:-4px;width:2px;background:var(--lg-line);}
    .tl-i:last-child::before{display:none;}
    .tl-dot{position:absolute;left:0;top:4px;width:12px;height:12px;border-radius:50%;background:var(--lg-surface);border:2px solid var(--lg-ink-3);}
    .tl-i.latest .tl-dot{border-color:var(--lg-primary);background:var(--lg-primary);box-shadow:0 0 0 3px rgba(37,99,235,.14);}
    .tl-row{display:flex;align-items:center;gap:8px;}
    .tl-tm{font-size:12px;color:var(--lg-ink-3);}
    .tl-tag{font-size:11px;font-weight:600;color:var(--lg-primary-ink);background:var(--lg-blue-bg);padding:2px 7px;border-radius:999px;line-height:1.3;}
    .tl-i.latest.c-green .tl-dot{border-color:var(--lg-green-ink);background:var(--lg-green-ink);box-shadow:0 0 0 3px rgba(22,163,74,.16);}
    .tl-i.latest.c-green .tl-tag{color:var(--lg-green-ink);background:var(--lg-green-bg);}
    .tl-i.latest.c-orange .tl-dot{border-color:var(--lg-orange-ink);background:var(--lg-orange-ink);box-shadow:0 0 0 3px rgba(234,88,12,.16);}
    .tl-i.latest.c-orange .tl-tag{color:var(--lg-orange-ink);background:var(--lg-orange-bg);}
    .tl-i.latest.c-red .tl-dot{border-color:var(--lg-red-ink);background:var(--lg-red-ink);box-shadow:0 0 0 3px rgba(220,38,38,.16);}
    .tl-i.latest.c-red .tl-tag{color:var(--lg-red-ink);background:var(--lg-red-bg);}
    .tl-i.latest.c-purple .tl-dot{border-color:var(--lg-purple-ink);background:var(--lg-purple-ink);box-shadow:0 0 0 3px rgba(124,58,237,.16);}
    .tl-i.latest.c-purple .tl-tag{color:var(--lg-purple-ink);background:var(--lg-purple-bg);}
    .tl-i.latest.c-neutral .tl-dot{border-color:var(--lg-ink-3);background:var(--lg-ink-3);box-shadow:0 0 0 3px rgba(100,116,139,.16);}
    .tl-msg{margin-top:4px;font-size:13px;line-height:1.6;color:var(--lg-ink-2);word-break:break-word;}
    .tl-i.latest .tl-msg{color:var(--lg-ink);font-weight:500;}
    .foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:16px;padding:11px 18px;border-top:1px solid var(--lg-line-2);font-size:12px;color:var(--lg-ink-3);}
    .foot-l{display:inline-flex;align-items:center;gap:6px;min-width:0;}
    .foot-l svg{width:13px;height:13px;flex:none;}
    .dir-tag{display:inline-flex;align-items:center;padding:2px 7px;border-radius:999px;font-size:11px;font-weight:600;line-height:1.35;white-space:nowrap;flex:none;}
    .dir-tag.receive{background:var(--lg-blue-bg);color:var(--lg-blue-ink);}
    .dir-tag.send{background:var(--lg-orange-bg);color:var(--lg-orange-ink);}
    .foot-src{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}
    .foot-r{white-space:nowrap;flex:none;}
    .rf-msg{display:none;align-items:center;gap:6px;min-width:0;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .foot.rf-on{justify-content:flex-start;}
    .foot.rf-on .foot-l,.foot.rf-on .foot-r{display:none;}
    .foot.rf-on .rf-msg{display:inline-flex;}
    .foot.rf-loading .rf-msg{color:var(--lg-blue-ink);}
    .foot.rf-done .rf-msg{color:var(--lg-green-ink);}
    .foot.rf-error .rf-msg{color:var(--lg-red-ink);}
    .miss{padding:20px 18px;font-size:13px;color:var(--lg-ink-2);}
    @media (pointer:coarse){
      .copy{width:44px;height:44px;margin:-8px -6px -8px -6px;}
      .refresh{width:44px;height:44px;margin:-10px -8px -10px 0;}
    }
    @media (max-width:520px){
      .head{padding:14px 14px 0;gap:11px;}
      .badge{width:42px;height:42px;border-radius:12px;font-size:16px;}
      .carrier{font-size:15.5px;}
      .empty{margin:12px 14px 0;padding:12px 10px 11px;}
      .tl{margin-top:13px;padding:0 14px;}
      .tl-i{padding-bottom:14px;}
      .foot{margin-top:13px;padding:10px 14px;gap:8px;}
    }
    @media (max-width:360px){
      .line1{gap:6px;}
      .carrier{font-size:14.5px;}
      .line1 .pill{font-size:11px;padding:4px 8px;gap:5px;}
      .tnum{font-size:12.5px;}
      .step{font-size:11px;}
      .empty-s{font-size:11.5px;}
      .foot{font-size:11px;gap:6px;}
      .foot-l{gap:4px;}
    }
  `;

  /* ---------------- status ---------------- */
  class LogiStatusCard extends LogiCard {
    getCardSize() { return 5; }
    _signature() {
      if (!this._hass) return "";
      var s = this._state(this._config.entity || STATUS_ENTITY_DEFAULT);
      if (!s) return "missing";
      var a = s.attributes || {};
      return JSON.stringify([Math.floor(Date.now() / 60000), s.state, a.enabled, a.cookie_state, a.cookie_ok, a.last_run, a.discovered_total, a.created_last_run]);
    }
    _render() {
      if (!this._hass) return;
      var cfg = this._config || {};
      var s = this._state(cfg.entity || STATUS_ENTITY_DEFAULT);
      var a = (s && s.attributes) || {};
      var pill = { t: "未连接", c: "red" };
      var authT = "未配置", authSub = "尚未保存菜鸟授权", authC = "neutral";
      if (s && s.state !== "unavailable" && s.state !== "unknown") {
        var cs = a.cookie_state || s.state;
        if (a.cookie_ok === true || cs === "valid") {
          pill = { t: "运行正常", c: "green" };
          authT = "有效"; authSub = "Cookie 有效 · 自动同步菜鸟包裹"; authC = "green";
        } else if (cs === "not_configured") {
          pill = { t: "待配置", c: "orange" };
          authT = "未配置"; authSub = "在集成选项中保存菜鸟 Cookie"; authC = "orange";
        } else if (cs === "disabled") {
          pill = { t: "已停用", c: "neutral" };
          authT = "已停用"; authSub = "自动发现已关闭"; authC = "neutral";
        } else if (cs === "invalid" || cs === "expired") {
          pill = { t: "授权失效", c: "red" };
          authT = "已失效"; authSub = "请更新菜鸟 Cookie"; authC = "red";
        } else if (cs === "error") {
          pill = { t: "连接异常", c: "red" };
          authT = "异常"; authSub = "同步出错，请查看集成日志"; authC = "red";
        } else {
          pill = { t: "需检查", c: "orange" };
          authT = String(cs); authSub = "请检查授权状态"; authC = "orange";
        }
      } else if (s) {
        pill = { t: "不可用", c: "red" };
        authT = "不可用"; authSub = "实体状态不可用，请检查集成"; authC = "red";
      }
      var lastRun = toDate(a.last_run);
      var enabled = a.enabled !== false;
      var disc = a.discovered_total == null ? 0 : a.discovered_total;
      var created = a.created_last_run == null ? 0 : a.created_last_run;

      this.shadowRoot.innerHTML =
        "<style>" + BASE_CSS + STATUS_CSS + "</style>" +
        '<div class="card">' +
          '<div class="head">' +
            '<div class="h-ic">' + ICONS.radio + "</div>" +
            '<div class="h-t">连接与发现</div>' +
            '<span class="pill ' + pill.c + '"><span class="pdot"></span>' + esc(pill.t) + "</span>" +
          "</div>" +
          '<div class="body">' +
            '<div class="auth">' +
              '<div class="auth-l">' +
                '<div class="lbl">菜鸟授权</div>' +
                '<div class="sub">' + esc(authSub) + "</div>" +
              "</div>" +
              '<span class="pill ' + authC + '"><span class="pdot"></span>' + esc(authT) + "</span>" +
            "</div>" +
            '<div class="rows">' +
              '<div class="row"><span class="r-l">自动发现</span><span class="r-v ' + (enabled ? "on" : "off") + '">' + (enabled ? "已开启" : "已关闭") + "</span></div>" +
              '<div class="row"><span class="r-l">累计发现运单</span><span class="r-v mono">' + esc(disc) + "<small>件</small></span></div>" +
              '<div class="row"><span class="r-l">上次新增运单</span><span class="r-v mono">' + esc(created) + "<small>件</small></span></div>" +
              '<div class="row"><span class="r-l">上次扫描时间</span><span class="r-v2"><b>' + (lastRun ? fmtRel(lastRun) : "—") + '</b><small class="mono">' + (lastRun ? fmtAbs(lastRun) : "尚未扫描") + "</small></span></div>" +
            "</div>" +
            '<div class="note">统计为本次运行累计，重启 Home Assistant 后重新计数。</div>' +
          "</div>" +
        "</div>";
    }
  }

  const STATUS_CSS = `
    .head{display:flex;align-items:center;gap:10px;padding:18px 18px 0;}
    .h-ic{width:34px;height:34px;border-radius:10px;background:var(--lg-blue-bg);color:var(--lg-blue-ink);display:grid;place-items:center;flex:none;}
    .h-ic svg{width:18px;height:18px;}
    .h-t{font-size:15px;font-weight:650;color:var(--lg-ink);}
    .head .pill{margin-left:auto;}
    .body{padding:6px 18px 16px;}
    .auth{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0 13px;border-bottom:1px solid var(--lg-line-2);}
    .lbl{font-size:13px;font-weight:600;color:var(--lg-ink);}
    .sub{margin-top:3px;font-size:12px;color:var(--lg-ink-3);line-height:1.45;}
    .rows{display:flex;flex-direction:column;}
    .row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--lg-line-2);}
    .row:last-child{border-bottom:none;padding-bottom:2px;}
    .r-l{font-size:13px;color:var(--lg-ink-2);}
    .r-v{font-size:13.5px;font-weight:600;color:var(--lg-ink);display:inline-flex;align-items:baseline;gap:3px;}
    .r-v small{font-size:11px;font-weight:500;color:var(--lg-ink-3);}
    .r-v.on{color:var(--lg-green-ink);}
    .r-v.off{color:var(--lg-ink-3);}
    .r-v2{display:flex;flex-direction:column;align-items:flex-end;gap:2px;text-align:right;}
    .r-v2 b{font-size:13.5px;font-weight:600;color:var(--lg-ink);}
    .r-v2 small{font-size:11px;color:var(--lg-ink-3);}
    .note{margin-top:10px;font-size:12px;color:var(--lg-ink-3);line-height:1.5;}
    @media (max-width:520px){
      .head{padding:14px 14px 0;gap:9px;}
      .h-ic{width:32px;height:32px;border-radius:9px;}
      .h-t{font-size:14.5px;}
      .body{padding:4px 14px 14px;}
      .auth{padding:11px 0 12px;}
      .row{padding:9px 0;}
      .note{font-size:11.5px;}
    }
  `;

  /* ---------------- update ---------------- */
  class LogiUpdateCard extends LogiCard {
    getCardSize() { return 3; }
    _signature() {
      if (!this._hass) return "";
      var s = this._state(this._config.entity);
      if (!s) return "missing";
      var a = s.attributes || {};
      return JSON.stringify([s.state, a.installed_version, a.latest_version, a.release_url, a.friendly_name]);
    }
    _render() {
      if (!this._hass) return;
      var cfg = this._config || {};
      var s = this._state(cfg.entity);
      var a = (s && s.attributes) || {};
      var installed = a.installed_version || "";
      var latest = a.latest_version || "";
      var link = a.release_url || "";
      var name = cfg.title || a.friendly_name || "HA Watcher";
      var pill = { t: "未知", c: "neutral" };
      if (!s || s.state === "unavailable" || s.state === "unknown") {
        pill = { t: "不可用", c: "neutral" };
      } else if (installed && latest && installed === latest) {
        pill = { t: "已是最新", c: "green" };
      } else if (latest) {
        pill = { t: "可更新", c: "orange" };
      } else {
        pill = { t: "未知", c: "neutral" };
      }
      var href = /^https?:\/\//i.test(link) ? link : "";
      this.shadowRoot.innerHTML =
        "<style>" + BASE_CSS + UPDATE_CSS + "</style>" +
        '<div class="card">' +
          '<div class="head">' +
            '<div class="h-ic">' + ICONS.package + "</div>" +
            '<div class="h-t">集成版本</div>' +
            '<span class="pill ' + pill.c + '"><span class="pdot"></span>' + esc(pill.t) + "</span>" +
          "</div>" +
          '<div class="body">' +
            '<div class="name">' + esc(name) + "</div>" +
            '<div class="vers">' +
              '<div class="ver"><span>已安装</span><b class="mono">' + esc(installed || "—") + "</b></div>" +
              '<div class="ver"><span>最新版本</span><b class="mono">' + esc(latest || "—") + "</b></div>" +
            "</div>" +
            (href ? '<a class="link" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">查看更新日志' + ICONS.external + "</a>" : "") +
          "</div>" +
        "</div>";
    }
  }

  const UPDATE_CSS = `
    .head{display:flex;align-items:center;gap:10px;padding:18px 18px 0;}
    .h-ic{width:34px;height:34px;border-radius:10px;background:var(--lg-orange-bg);color:var(--lg-orange-ink);display:grid;place-items:center;flex:none;}
    .h-ic svg{width:18px;height:18px;}
    .h-t{font-size:15px;font-weight:650;color:var(--lg-ink);}
    .head .pill{margin-left:auto;}
    .body{padding:12px 18px 16px;}
    .name{font-size:13px;color:var(--lg-ink-2);line-height:1.45;}
    .vers{margin-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:10px;}
    .ver{background:var(--lg-surface-2);border:1px solid var(--lg-line-2);border-radius:10px;padding:9px 11px;display:flex;flex-direction:column;gap:3px;}
    .ver span{font-size:12px;color:var(--lg-ink-3);}
    .ver b{font-size:13.5px;font-weight:600;color:var(--lg-ink);}
    .link{margin-top:13px;display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:var(--lg-blue-ink);text-decoration:none;padding:7px 11px;border-radius:9px;background:var(--lg-blue-bg);transition:background .15s;}
    .link svg{width:13px;height:13px;}
    .link:hover{background:var(--lg-blue-hover);}
    .link:focus-visible{outline:2px solid var(--lg-primary);outline-offset:2px;}
    @media (max-width:520px){
      .head{padding:14px 14px 0;gap:9px;}
      .h-ic{width:32px;height:32px;border-radius:9px;}
      .h-t{font-size:14.5px;}
      .body{padding:10px 14px 14px;}
      .vers{gap:8px;}
      .ver{padding:8px 10px;}
      .link{margin-top:11px;}
    }
  `;

  /* ---------------- guide ---------------- */
  class LogiGuideCard extends LogiCard {
    getCardSize() { return 1; }
    _signature() { return "guide"; }
    _render() {
      this.shadowRoot.innerHTML =
        "<style>" + BASE_CSS + GUIDE_CSS + "</style>" +
        '<details class="card guide">' +
          '<summary class="g-head">' +
            '<span class="g-ic">' + ICONS.book + "</span>" +
            '<span class="g-tt"><b>使用说明</b><small>添加运单 · 自动发现</small></span>' +
            '<span class="g-state"><span class="s-open">展开</span><span class="s-close">收起</span></span>' +
            '<span class="g-chev">' + ICONS.chevron + "</span>" +
          "</summary>" +
          '<div class="g-body"><div class="g-grid">' +
            "<section class=\"g-sec\">" +
              '<div class="g-h"><span class="g-n">1</span>手动添加运单</div>' +
              '<ol class="steps-list">' +
                "<li>打开 <b>设置 → 设备与服务</b>，点右下角 <b>添加集成</b>，搜索 <b>HA Watcher</b>。</li>" +
                "<li>首次需填写快递鸟 <b>商户ID（EBusinessID）</b>和 <b>API Key</b>，校验通过后进入功能菜单；已保存过授权会自动跳过这一步。</li>" +
                "<li>选择 <b>添加运单</b>，选择快递公司、填写运单号并选择包裹方向（<b>收件 / 寄件</b>）；备注可选，会显示为卡片标题。</li>" +
                "<li>保存后自动生成运单实体。编辑仪表盘 → 添加卡片 → 搜索 <b>物流 · 运单</b>，选择对应实体即可。</li>" +
              "</ol>" +
              '<div class="g-tip">每个运单是独立的配置条目，再次「添加集成」可继续添加更多运单。</div>' +
            "</section>" +
            "<section class=\"g-sec\">" +
              '<div class="g-h"><span class="g-n">2</span>菜鸟自动发现</div>' +
              '<ol class="steps-list">' +
                "<li>打开 <b>设置 → 设备与服务 → HA Watcher → 配置</b>，粘贴已登录的菜鸟/淘宝 Cookie，并勾选 <b>启用菜鸟自动发现</b>。</li>" +
                "<li>集成按定时任务同步菜鸟包裹，<b>只收录未签收运单</b>：已签收的不新建，同一单号不会重复。</li>" +
                "<li>轨迹每天 4 次自动刷新（09:30 / 11:30 / 14:30 / 17:30）；签收 7 天后自动清理，保留天数可在选项中修改。</li>" +
                "<li>Cookie 失效时「连接与发现」会提示授权失效，重新粘贴新的 Cookie 即可恢复。</li>" +
              "</ol>" +
              '<div class="g-tip">还可在「开发者工具 → 服务」调用 <code>logistics.discover_numbers</code>，从短信/通知文本中提取单号并自动建档。</div>' +
            "</section>" +
          "</div></div>" +
        "</details>";
    }
  }

  const GUIDE_CSS = `
    .guide{display:block;}
    .g-head{display:flex;align-items:center;gap:11px;padding:15px 18px;cursor:pointer;user-select:none;-webkit-user-select:none;list-style:none;outline:none;}
    .g-head::-webkit-details-marker{display:none;}
    .g-head::marker{content:"";}
    .g-ic{width:34px;height:34px;border-radius:10px;background:var(--lg-muted);color:var(--lg-ink-2);display:grid;place-items:center;flex:none;transition:background .15s,color .15s;}
    .g-ic svg{width:18px;height:18px;}
    .g-tt{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;}
    .g-tt b{font-size:14.5px;font-weight:650;color:var(--lg-ink);line-height:1.3;}
    .g-tt small{font-size:12px;color:var(--lg-ink-3);line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
    .g-state{font-size:12px;font-weight:600;color:var(--lg-blue-ink);background:var(--lg-blue-bg);padding:4px 10px;border-radius:999px;line-height:1.2;white-space:nowrap;flex:none;}
    .s-close{display:none;}
    .guide[open] .s-open{display:none;}
    .guide[open] .s-close{display:inline;}
    .g-chev{width:28px;height:28px;display:grid;place-items:center;color:var(--lg-ink-3);flex:none;transition:transform .2s ease,color .15s;}
    .g-chev svg{width:18px;height:18px;display:block;}
    .guide[open] .g-chev{transform:rotate(180deg);color:var(--lg-ink);}
    .g-head:hover .g-ic{background:var(--lg-blue-bg);color:var(--lg-blue-ink);}
    .g-head:hover .g-chev{color:var(--lg-ink);}
    .g-head:focus-visible{outline:2px solid var(--lg-primary);outline-offset:-2px;border-radius:var(--lg-radius);}
    .g-body{padding:2px 18px 18px;border-top:1px solid var(--lg-line-2);}
    .g-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;padding-top:16px;}
    .g-sec{min-width:0;}
    .g-h{display:flex;align-items:center;gap:8px;font-size:13.5px;font-weight:650;color:var(--lg-ink);margin:0 0 11px;line-height:1.3;}
    .g-n{width:22px;height:22px;border-radius:7px;background:var(--lg-blue-bg);color:var(--lg-blue-ink);font-size:12px;font-weight:700;display:grid;place-items:center;flex:none;font-family:"Fira Code",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;line-height:1;}
    .steps-list{list-style:none;margin:0;padding:0;counter-reset:st;display:flex;flex-direction:column;gap:8px;}
    .steps-list li{position:relative;padding-left:26px;font-size:12.5px;line-height:1.65;color:var(--lg-ink-2);overflow-wrap:anywhere;}
    .steps-list li::before{counter-increment:st;content:counter(st);position:absolute;left:0;top:2px;width:18px;height:18px;border-radius:50%;background:var(--lg-muted);color:var(--lg-ink-3);font-size:11px;font-weight:600;display:grid;place-items:center;line-height:1;}
    .steps-list b{font-weight:600;color:var(--lg-ink);}
    .g-tip{margin-top:11px;padding:9px 11px;border-radius:10px;background:var(--lg-surface-2);border:1px solid var(--lg-line-2);font-size:12px;line-height:1.6;color:var(--lg-ink-3);overflow-wrap:anywhere;}
    code{padding:1px 5px;border-radius:5px;background:var(--lg-muted);border:1px solid var(--lg-line-2);font-family:"Fira Code",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11.5px;color:var(--lg-ink);white-space:nowrap;}
    @media (max-width:820px){
      .g-grid{grid-template-columns:1fr;gap:0;}
      .g-sec + .g-sec{margin-top:14px;padding-top:14px;border-top:1px solid var(--lg-line-2);}
    }
    @media (max-width:520px){
      .g-head{padding:13px 14px;gap:9px;}
      .g-ic{width:32px;height:32px;border-radius:9px;}
      .g-tt b{font-size:14px;}
      .g-body{padding:2px 14px 14px;}
      .g-grid{padding-top:13px;}
      .g-h{font-size:13px;margin-bottom:10px;}
      .steps-list{gap:7px;}
      .steps-list li{font-size:12px;line-height:1.65;}
      .g-tip{font-size:11.5px;padding:8px 10px;}
    }
  `;

  /* ---------------- pickup（待取件：已送达驿站 / 快递柜 / 家门口） ---------------- */
  class LogiPickupCard extends LogiCard {
    getCardSize() { return 3; }
    _items() {
      var ps = this._parcels();
      var out = [];
      for (var i = 0; i < ps.length; i++) {
        var info = pickupInfo(ps[i]);
        if (info && !info.picked) out.push({ s: ps[i], info: info });
      }
      out.sort(function (x, y) {
        var cx = (x.info.kind === "station" || x.info.kind === "locker") && x.info.code ? 0 : 1;
        var cy = (y.info.kind === "station" || y.info.kind === "locker") && y.info.code ? 0 : 1;
        if (cx !== cy) return cx - cy;
        var tx = toDate(x.s.attributes && x.s.attributes.latest_time);
        var ty = toDate(y.s.attributes && y.s.attributes.latest_time);
        if (tx && ty && tx.getTime() !== ty.getTime()) return ty.getTime() - tx.getTime();
        return String(x.s.entity_id).localeCompare(String(y.s.entity_id));
      });
      return out;
    }
    _signature() {
      if (!this._hass) return "";
      var cfg = this._config || {};
      var items = this._items().map(function (x) {
        var a = x.s.attributes || {};
        var pf = resolvePlatform(a, cfg, x.s.entity_id);
        return [x.s.entity_id, x.s.state, a.direction || "receive", a.is_signed, x.info.kind, x.info.place, x.info.code, a.latest_time, a.latest_message, pf ? pf.key : ""];
      });
      return JSON.stringify([Math.floor(Date.now() / 60000), items]);
    }
    _render() {
      if (!this._hass) return;
      var cfg = this._config || {};
      var items = this._items();
      var pillCls = items.length ? "orange" : "neutral";
      var body;
      if (!items.length) {
        body = '<div class="pk-empty">' +
          '<span class="ge-ic">' + ICONS.inbox + "</span>" +
          "<b>暂无待取件包裹</b>" +
          "<small>收件中的快件派送成功后会移到此处</small>" +
        "</div>";
      } else {
        body = '<div class="pk-list">' + items.map(function (x) {
          var a = x.s.attributes || {};
          var info = x.info;
          var pf = resolvePlatform(a, cfg, x.s.entity_id);
          var carrierName = cfg.title || a.company_name || a.friendly_name || "未知快递";
          var kindCls = info.kind === "locker" || info.kind === "door" || info.kind === "station" ? info.kind : "signed";
          var placeLabel = info.place || (kindCls === "signed" ? "已送达 · 待取件" : "待取件");
          var placeIcon = kindCls === "locker" ? ICONS.locker : (kindCls === "door" ? ICONS.home : (kindCls === "station" ? ICONS.pin : ICONS.check));
          var showCode = !!info.code && (kindCls === "station" || kindCls === "locker");
          var codeHtml = showCode
            ? '<span class="pk-codewrap"><span class="pk-codelbl">取件码</span>' +
              '<button class="pk-code mono" type="button" data-code="' + esc(info.code) + '" title="点击复制取件码" aria-label="复制取件码 ' + esc(info.code) + '">' + esc(info.code) + "</button></span>"
            : "";
          return '<div class="pk-item" data-kind="' + kindCls + '">' +
            '<div class="pk-r1">' +
              '<span class="pk-place ' + kindCls + '"><span class="pk-ic">' + placeIcon + "</span>" + esc(placeLabel) + "</span>" +
              codeHtml +
            "</div>" +
            '<div class="pk-r2">' +
              platformTagHtml(pf) +
              '<span class="pk-carrier">' + esc(carrierName) + "</span>" +
              '<span class="pk-dot" aria-hidden="true">·</span>' +
              '<span class="pk-num mono">' + esc(a.tracking_number || "—") + "</span>" +
            "</div>" +
          "</div>";
        }).join("") + "</div>";
      }
      this.shadowRoot.innerHTML =
        "<style>" + BASE_CSS + PICKUP_CSS + "</style>" +
        '<div class="card pk">' +
          '<div class="pk-head">' +
            '<div class="pk-hic">' + ICONS.inbox + "</div>" +
            '<div class="pk-htt"><b>待取件</b><small>已送达驿站 / 快递柜 / 家门口，等待领取</small></div>' +
            '<span class="pill ' + pillCls + '"><span class="pdot"></span><b>' + items.length + "</b> 件</span>" +
          "</div>" +
          body +
        "</div>";
      var listEl = this.shadowRoot.querySelector(".pk-list");
      if (listEl) {
        var self = this;
        listEl.addEventListener("click", function (ev) {
          var btn = ev.target && ev.target.closest ? ev.target.closest(".pk-code") : null;
          if (btn) self._copyCode(btn);
        });
      }
    }
    async _copyCode(btn) {
      var code = btn.getAttribute("data-code") || "";
      if (!code) return;
      var ok = await copyText(code);
      if (!ok) {
        btn.classList.add("fail");
        setTimeout(function () { btn.classList.remove("fail"); }, 1400);
        return;
      }
      btn.classList.add("copied");
      var prev = btn.textContent;
      btn.textContent = "已复制";
      setTimeout(function () {
        btn.classList.remove("copied");
        btn.textContent = prev;
      }, 1400);
    }
  }

  const PICKUP_CSS = `
    .pk{overflow:hidden;}
    .pk-head{display:flex;align-items:center;gap:11px;padding:16px 18px 0;}
    .pk-hic{width:36px;height:36px;border-radius:11px;background:var(--lg-orange-bg);color:var(--lg-orange-ink);display:grid;place-items:center;flex:none;}
    .pk-hic svg{width:19px;height:19px;}
    .pk-htt{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;}
    .pk-htt b{font-size:15.5px;font-weight:650;color:var(--lg-ink);line-height:1.25;}
    .pk-htt small{font-size:12px;color:var(--lg-ink-3);line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .pk-head .pill{margin-left:auto;flex:none;}
    .pk-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px;padding:13px 18px 18px;}
    .pk-item{background:var(--lg-surface-2);border:1px solid var(--lg-line-2);border-radius:13px;padding:12px 14px 11px;min-width:0;transition:border-color .15s;}
    .pk-item:hover{border-color:var(--lg-line);}
    .pk-r1{display:flex;align-items:center;flex-wrap:wrap;gap:8px 10px;min-width:0;}
    .pk-place{display:inline-flex;align-items:center;gap:5px;padding:4px 9px 4px 6px;border-radius:8px;font-size:12px;font-weight:650;line-height:1.3;white-space:nowrap;flex:none;max-width:100%;overflow:hidden;text-overflow:ellipsis;}
    .pk-ic{width:15px;height:15px;display:inline-grid;place-items:center;flex:none;}
    .pk-ic svg{width:14px;height:14px;display:block;}
    .pk-place.station{background:var(--lg-green-bg);color:var(--lg-green-ink);}
    .pk-place.locker{background:var(--lg-blue-bg);color:var(--lg-blue-ink);}
    .pk-place.door{background:var(--lg-purple-bg);color:var(--lg-purple-ink);}
    .pk-place.signed{background:var(--lg-green-bg);color:var(--lg-green-ink);}
    .pk-codewrap{display:inline-flex;align-items:baseline;gap:6px;margin-left:auto;flex:none;}
    .pk-codelbl{font-size:11px;font-weight:500;color:var(--lg-ink-3);white-space:nowrap;}
    .pk-code{appearance:none;-webkit-appearance:none;border:0;background:transparent;padding:0 2px;margin:0;font-family:"Fira Code",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:27px;font-weight:700;line-height:1.05;letter-spacing:.01em;color:var(--lg-ink);cursor:pointer;border-radius:6px;transition:color .15s,background .15s;}
    .pk-code:hover{color:var(--lg-primary-ink);}
    .pk-code:focus-visible{outline:2px solid var(--lg-primary);outline-offset:2px;}
    .pk-code.copied{font-size:16px;color:var(--lg-green-ink);background:var(--lg-green-bg);padding:4px 8px;font-family:inherit;font-weight:600;}
    .pk-code.fail{color:var(--lg-red-ink);}
    .pk-r2{margin-top:8px;display:flex;align-items:center;flex-wrap:wrap;gap:4px 6px;font-size:12px;color:var(--lg-ink-3);min-width:0;line-height:1.4;}
    .pk-carrier{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;}
    .pk-dot{opacity:.65;flex:none;}
    .pk-num{font-size:11.5px;color:var(--lg-ink-2);letter-spacing:.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;user-select:all;}
    .pk-empty{display:flex;flex-direction:column;align-items:center;gap:3px;margin:13px 18px 18px;padding:18px 12px;border:1px dashed var(--lg-line);border-radius:13px;text-align:center;background:var(--lg-surface-2);}
    .pk-empty .ge-ic{width:34px;height:34px;border-radius:10px;background:var(--lg-muted);color:var(--lg-ink-3);display:grid;place-items:center;margin-bottom:3px;}
    .pk-empty .ge-ic svg{width:17px;height:17px;}
    .pk-empty b{font-size:13px;font-weight:600;color:var(--lg-ink-2);}
    .pk-empty small{font-size:11.5px;color:var(--lg-ink-3);line-height:1.45;}
    @media (max-width:520px){
      .pk-head{padding:14px 14px 0;gap:9px;}
      .pk-hic{width:32px;height:32px;border-radius:9px;}
      .pk-hic svg{width:17px;height:17px;}
      .pk-htt b{font-size:14.5px;}
      .pk-htt small{font-size:11.5px;}
      .pk-list{padding:11px 14px 14px;gap:9px;grid-template-columns:minmax(0,1fr);}
      .pk-item{padding:11px 12px 10px;border-radius:12px;}
      .pk-code{font-size:24px;}
      .pk-r2{font-size:11.5px;margin-top:7px;}
      .pk-num{font-size:11px;}
      .pk-empty{margin:11px 14px 14px;padding:16px 12px;}
    }
    @media (max-width:360px){
      .pk-code{font-size:21px;}
      .pk-codelbl{font-size:10px;}
      .pk-place{font-size:11.5px;padding:3px 8px 3px 5px;}
    }
  `;

  /* ---------------- board（收件 / 寄件分区） ---------------- */
  class LogiBoardCard extends LogiCard {
    constructor() {
      super();
      this._children = new Map();
      this._built = false;
    }
    set hass(hass) {
      this._hass = hass;
      if (hass && hass.themes) {
        this.dataset.dark = hass.themes.darkMode ? "1" : "0";
      }
      var sig = this._signature();
      if (sig !== this._sig) {
        this._sig = sig;
        this._render();
      }
      // 分区签名未变时也把最新 hass 传给内嵌运单卡（轨迹文案、刷新反馈实时更新）
      if (this._children) {
        this._children.forEach(function (child) { child.hass = hass; });
      }
    }
    get hass() { return this._hass; }
    setConfig(config) {
      super.setConfig(config || {});
      var self = this;
      if (this._children) {
        this._children.forEach(function (child) {
          child.setConfig(self._childConfig(child._config && child._config.entity));
        });
      }
    }
    getCardSize() { return 8; }
    _childConfig(entity) {
      var cfg = this._config || {};
      return {
        type: "custom:logi-parcel",
        entity: entity,
        show_timeline: cfg.show_timeline !== false,
        max_timeline: Number(cfg.max_timeline) || 10,
        platform_map: cfg.platform_map,
        platform: cfg.platform
      };
    }
    _signature() {
      if (!this._hass) return "";
      var ps = this._parcels();
      return JSON.stringify([
        Math.floor(Date.now() / 60000),
        ps.map(function (p) {
          var a = p.attributes || {};
          var tr = Array.isArray(a.trace) ? a.trace : [];
          return [p.entity_id, p.state, a.direction || "receive", a.status_code, a.is_signed, tr.length, a.latest_message, a.latest_time, tr[tr.length - 1] && tr[tr.length - 1].message];
        })
      ]);
    }
    _sortGroup(list) {
      var rank = function (p) {
        var st = statusOf(p).t;
        if (st === "在途") return 0;
        if (st === "已揽收") return 1;
        if (st === "暂无轨迹" || st === "待查询") return 2;
        if (st === "已签收") return 6;
        return 3;
      };
      list.sort(function (a, b) {
        var ra = rank(a), rb = rank(b);
        if (ra !== rb) return ra - rb;
        var ta = toDate(a.attributes && a.attributes.latest_time);
        var tb = toDate(b.attributes && b.attributes.latest_time);
        if (ta && tb && ta.getTime() !== tb.getTime()) return tb.getTime() - ta.getTime();
        return String(a.entity_id).localeCompare(String(b.entity_id));
      });
    }
    _build() {
      this._children = new Map();
      this._built = true;
      this.shadowRoot.innerHTML =
        "<style>" + BASE_CSS + BOARD_CSS + "</style>" +
        '<div class="board">' +
          '<section class="grp" data-dir="receive">' +
            '<div class="grp-head">' +
              '<span class="grp-ic">' + ICONS.inbox + "</span>" +
              '<div class="grp-tt"><b>收件</b><small>别人寄给我 · 在途 / 待签收</small></div>' +
              '<span class="grp-cnt mono" data-dir="receive"><b>0</b> 件</span>' +
            "</div>" +
            '<div class="grp-list" data-dir="receive"></div>' +
            '<div class="grp-empty" data-dir="receive" hidden><span class="ge-ic">' + ICONS.package + "</span><b>暂无收件运单</b><small>派送成功的快件会移到「待取件」卡片</small></div>" +
          "</section>" +
          '<section class="grp" data-dir="send">' +
            '<div class="grp-head">' +
              '<span class="grp-ic">' + ICONS.send + "</span>" +
              '<div class="grp-tt"><b>寄件</b><small>我寄出的 · 等待送达</small></div>' +
              '<span class="grp-cnt mono" data-dir="send"><b>0</b> 件</span>' +
            "</div>" +
            '<div class="grp-list" data-dir="send"></div>' +
            '<div class="grp-empty" data-dir="send" hidden><span class="ge-ic">' + ICONS.package + "</span><b>暂无寄件运单</b><small>菜鸟自动发现或手动添加后会出现在这里</small></div>" +
          "</section>" +
        "</div>";
    }
    _render() {
      if (!this._hass) return;
      if (!this._built || !this.shadowRoot.querySelector(".board")) this._build();
      var ps = this._parcels();
      var groups = { receive: [], send: [] };
      var allSeen = {};
      for (var i = 0; i < ps.length; i++) {
        var dir = this._direction(ps[i]);
        if (dir === "receive" && pickupInfo(ps[i])) continue; // 已派送成功 / 已取件：收件里不再显示（待取件卡展示）
        groups[dir].push(ps[i]);
        allSeen[ps[i].entity_id] = true;
      }
      this._sortGroup(groups.receive);
      this._sortGroup(groups.send);
      var self = this;
      ["receive", "send"].forEach(function (dir) {
        var items = groups[dir];
        var listEl = self.shadowRoot.querySelector('.grp-list[data-dir="' + dir + '"]');
        var cntEl = self.shadowRoot.querySelector('.grp-cnt[data-dir="' + dir + '"]');
        var emptyEl = self.shadowRoot.querySelector('.grp-empty[data-dir="' + dir + '"]');
        if (!listEl) return;
        items.forEach(function (p, idx) {
          var el = self._children.get(p.entity_id);
          if (!el) {
            el = document.createElement("logi-parcel");
            el.setConfig(self._childConfig(p.entity_id));
            el.hass = self._hass;
            self._children.set(p.entity_id, el);
          }
          var ref = listEl.children[idx] || null;
          if (ref !== el) listEl.insertBefore(el, ref);
        });
        Array.prototype.slice.call(listEl.children).forEach(function (ch) {
          var eid = ch._config && ch._config.entity;
          if (!allSeen[eid]) {
            listEl.removeChild(ch);
            self._children.delete(eid);
          }
        });
        if (cntEl) cntEl.innerHTML = "<b>" + items.length + "</b> 件";
        if (emptyEl) {
          if (items.length) emptyEl.setAttribute("hidden", "");
          else emptyEl.removeAttribute("hidden");
        }
      });
    }
  }

  const BOARD_CSS = `
    :host{display:block;}
    .board{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start;}
    .grp{display:flex;flex-direction:column;gap:10px;min-width:0;}
    .grp-head{display:flex;align-items:center;gap:9px;padding:2px 4px 0;min-width:0;}
    .grp-ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;flex:none;}
    .grp-ic svg{width:18px;height:18px;}
    .grp[data-dir="receive"] .grp-ic{background:var(--lg-blue-bg);color:var(--lg-blue-ink);}
    .grp[data-dir="send"] .grp-ic{background:var(--lg-orange-bg);color:var(--lg-orange-ink);}
    .grp-tt{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;}
    .grp-tt b{font-size:15px;font-weight:650;color:var(--lg-ink);line-height:1.25;}
    .grp-tt small{font-size:12px;color:var(--lg-ink-3);line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    .grp-cnt{flex:none;margin-left:auto;display:inline-flex;align-items:baseline;gap:3px;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:600;line-height:1.2;white-space:nowrap;}
    .grp-cnt b{font-size:13px;font-weight:700;}
    .grp[data-dir="receive"] .grp-cnt{background:var(--lg-blue-bg);color:var(--lg-blue-ink);}
    .grp[data-dir="send"] .grp-cnt{background:var(--lg-orange-bg);color:var(--lg-orange-ink);}
    .grp-list{display:flex;flex-direction:column;gap:10px;min-width:0;}
    .grp-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:22px 14px;border:1px dashed var(--lg-line);border-radius:var(--lg-radius);background:var(--lg-surface);text-align:center;}
    .grp-empty[hidden]{display:none;}
    .ge-ic{width:36px;height:36px;border-radius:11px;background:var(--lg-muted);color:var(--lg-ink-3);display:grid;place-items:center;margin-bottom:3px;}
    .ge-ic svg{width:18px;height:18px;}
    .grp-empty b{font-size:13px;font-weight:600;color:var(--lg-ink-2);line-height:1.4;}
    .grp-empty small{font-size:11.5px;color:var(--lg-ink-3);line-height:1.5;}
    @media (max-width:820px){
      .board{grid-template-columns:1fr;gap:16px;}
    }
    @media (max-width:520px){
      .board{gap:14px;}
      .grp{gap:9px;}
      .grp-head{gap:8px;padding:0 2px;}
      .grp-ic{width:32px;height:32px;border-radius:9px;}
      .grp-ic svg{width:17px;height:17px;}
      .grp-tt b{font-size:14.5px;}
      .grp-tt small{font-size:11.5px;}
      .grp-cnt{padding:4px 9px;font-size:11px;}
      .grp-cnt b{font-size:12.5px;}
      .grp-list{gap:9px;}
      .grp-empty{padding:18px 12px;border-radius:14px;}
    }
  `;

  function define(tag, cls) {
    if (!customElements.get(tag)) customElements.define(tag, cls);
  }
  define("logi-hero", LogiHeroCard);
  define("logi-pickup", LogiPickupCard);
  define("logi-board", LogiBoardCard);
  define("logi-parcel", LogiParcelCard);
  define("logi-status", LogiStatusCard);
  define("logi-update", LogiUpdateCard);
  define("logi-guide", LogiGuideCard);

  window.customCards = window.customCards || [];
  [
    { type: "logi-hero", name: "物流 · 概览", description: "物流跟踪概览：收件 / 待取件 / 寄件统计与菜鸟连接状态" },
    { type: "logi-pickup", name: "物流 · 待取件", description: "已送达驿站 / 快递柜 / 家门口等待领取的包裹与取件码" },
    { type: "logi-board", name: "物流 · 收件寄件分区", description: "自动列出全部运单，按收件 / 寄件分栏展示" },
    { type: "logi-parcel", name: "物流 · 运单", description: "单张运单卡片：承运商、状态与物流轨迹" },
    { type: "logi-status", name: "物流 · 连接与发现", description: "菜鸟授权与自动发现统计" },
    { type: "logi-update", name: "物流 · 版本", description: "集成版本与更新日志入口" },
    { type: "logi-guide", name: "物流 · 使用说明", description: "可折叠的添加运单与自动发现使用说明" }
  ].forEach(function (c) {
    if (!window.customCards.some(function (x) { return x && x.type === c.type; })) {
      window.customCards.push(c);
    }
  });
})();
