/* 双色球 · 数据台 —— 纯前端，离线可算 */

/* ---------------- v1150：壳内「页面本地、数据远端」适配 ----------------
   壳（iOS WKWebView）把 index.html / app.js / style.css + 核心素材打进 App 包，
   由包内 file:// 加载；数据与接口仍走服务端。壳在文档开始前注入
   window.__XCZ_BASE = "http://host:port"（服务端根地址）。
   浏览器直连、局域网 http 打开都没有这个变量，整段不生效。 */
(function () {
  var B = (typeof window.__XCZ_BASE === 'string') ? window.__XCZ_BASE.trim() : '';
  if (!B) return;
  B = B.replace(/\/+$/, '');
  window.__XCZ_REMOTE = B;

  function external(u) { return /^[a-z][a-z0-9+.\-]*:/i.test(u) || u.slice(0, 2) === '//'; }
  function abs(u) {
    if (typeof u !== 'string' || !u || external(u)) return u;
    return B + '/' + u.replace(/^\.?\//, '');
  }
  window.__XCZ_ABS = abs;

  // 1) fetch：api/*、data/*、index.html?t= 统一挂到服务端
  var of = window.fetch;
  if (typeof of === 'function') {
    window.fetch = function (u, o) {
      if (typeof u === 'string') u = abs(u);
      return of.call(window, u, o);
    };
  }

  // 2) 图片：包里没带的素材回源服务端（包内清单由 build_web.py 生成 assetmap.js）
  var LOCAL = window.__XCZ_LOCAL_ASSETS || {};
  function fixImg(el) {
    var s = el.getAttribute('src');
    if (!s || !/^(assets|icons)\//.test(s)) return;
    if (LOCAL[s.replace(/\?.*$/, '')] === 1) return;
    el.setAttribute('src', abs(s));
  }
  function scan(node) {
    if (!node || node.nodeType !== 1) return;
    if (node.tagName === 'IMG') fixImg(node);
    var list = node.getElementsByTagName ? node.getElementsByTagName('img') : null;
    if (list) for (var i = 0; i < list.length; i++) fixImg(list[i]);
  }
  function boot() {
    try { scan(document.body); } catch (e) { }
    try {
      new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (m.type === 'attributes') { fixImg(m.target); continue; }
          for (var j = 0; j < m.addedNodes.length; j++) scan(m.addedNodes[j]);
        }
      }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    } catch (e) { }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

(function () {
  'use strict';

  var D = null;
  var state = {
    tab: 'home',
    tool: '',              // '' | trend | diag | chart | digit
    chart: 'sum',          // 图表工具里的当前图表
    toolTab: 'chart',      // chart | tool
    digit: '',             // 数字选号的输入串
    digitNote: null,       // 生成结果
    trendMode: 'base',     // base | red | blue | miss | shape
    weekWd: 2,             // v1403 开奖日走势：0 周日 | 2 周二 | 4 周四
    trendN: 30,            // 30 | 50 | 100
    trendShow: 200,        // 走势图一次最多渲染多少期（1000 期档位分段展开，防手机卡死）
    hl: 0,                 // 走势图高亮号码
    pickR: [], pickB: [],
    agSvc: false, agRen: false, agreeDoc: 'service',   // v694 协议勾选
    fromMine: false,       // v728 底栏高亮用：二级页是否从「我的」点进来
    qkIssue: '', qkRes: null,                          // v697 快速查奖
    ptsLog: null,                                      // v699 积分明细
    ptsStat: null,                                     // v949 累计获得/消耗 + 条数
    ptsF: 'all', ptsN: 24,                             // v949 明细页：筛选档 / 已展开条数
    nickIn: '', kfMsg: '', kfCat: '会员与订单', kfNo: '',   // v700 昵称 / 客服
    tkRows: null,   // v704 互动记录
    shrinkR: [], shrinkB: [], shrinkDan: [],   // 缩水过滤：自选红球 / 蓝球 / 胆码
    shrinkSel: {},                             // 缩水过滤：16 项条件的选择（空 = 不限）
    shrinkTolLo: '', shrinkTolHi: '',          // 容错个数区间
    shrinkDanOn: 0,                            // 自选号码弹窗里是否在「设胆」模式
    shrinkSheet: '', shrinkTmp: null,          // 条件底部面板的临时选择
    shrinkExpanded: 0,                         // 结果列表是否展开
    shrinkMissKind: 'red', shrinkMissWin: 100, // 遗漏统计：红/蓝、窗口期数
    followIdx: -1,         // 历史跟随选中的期（索引）
    wheelN: 10,            // 旋转矩阵号码池大小
    wheelRes: null,        // 旋转矩阵结果缓存
    detail: '',            // 开奖详情：期号（空=开奖列表）
    ddNav: false,          // 详情是否由底部导航直接进入（返回条指向「近20期」）
    ddTab: 'prize',        // prize 奖金明细 | news 中奖新闻
    ddMore: false,         // 奖金明细是否展开全部奖项
    tkIssue: '',           // 拍票查奖：核对期号（空=最新一期）
    tkR: [], tkB: [],      // 当前正在录入的一注
    tkD: [],               // 胆球（胆拖：每注必含，拖球从 tkR 里补）
    tkDanOn: 0,            // 手工录入是否在「标胆」模式
    tkManPop: 0,           // 手工录入弹窗是否打开
    tkPasteTxt: '',        // 弹窗里粘贴框的临时内容（重绘不丢）
    tkMultPick: 1,         // 手工录入时的倍数（票面每注后面的「1 倍/2 倍」）
    tkWays: [],            // 票内已录入的注（每注带 m 倍数）
    tkPhoto: '',           // 票面照片（压缩后的 dataURL，只存本机）
    tkPhotoHi: '',         // 同图的高清版，只给 OCR 用
    tkShow: 'pick',        // pick 录入 | result 结果
    tkOcr: null,           // {st:'run'|'done'|'fail', n, msg} 在线识别票面号码
    tkOcrLines: [],        // 识别出的完整注（"09 11 22 27 30 33 05"）
    tkOcrRaw: [],          // 识别出但残缺的行（填进粘贴框让人补齐）
    tkAuto: 0,             // 进入页面自动开一次相机的标记（0 未试 | 1 已试）
    tkCamOff: false,       // 摄像头被拒/不可用，之后不再自动开
    tkNative: 0,           // v1171：这张票是原生拍的（原图在壳里，重识别走 Vision）
    simN: 5,               // 模拟选号：注数
    simMode: 'even',       // 模拟选号：even 均匀 | hot 偏热 | cold 偏冷
    simRes: [],            // 模拟选号结果
    shakeReds: [], shakeB: 0, shakeOn: false, shakeDone: 0,   // 模拟摇奖
    shakeList: false,      // 模拟摇奖：是否在「选号单」三级页
    haloN: 1, msqN: 1,    // 图阵：叠加最近几期（1/3/5）
    skRes: null,           // 摇奖器本次摇出的号码
    skRun: false,          // 正在摇
    skMult: 1,             // 选号单倍数
    calcIssue: '',         // 奖金计算：期号
    calcText: '',          // 奖金计算：输入
    calcRes: null,         // 奖金计算：结果
    tipsOpen: -1,          // 经验技巧：展开的条目
    tipsKnow: false,       // 经验技巧：购彩常识是否展开（v1111 做薄，默认收起成一行）
    tipsMore: false,       // 经验技巧：是否已展开全部（v1114 起改由 tipsLimit 记数）
    tipsLimit: 13,         // 经验技巧：首屏条数，点「显示更多」每次 +13
    tipsCat: 'all',        // 经验技巧：当前分类筛选
    tipsFrom: '',          // 经验技巧：从哪个页进（home/tools）
    cmTab: 'share',        // 社区互动：focus 关注 | share 分享 | rec 推荐 | video 视频
    cmTopic: '',           // 社区互动：正在看的话题（空=列表）
  };
  var cdTimer = null;
  var tvTimer = null;
  var POOL = {};   // 官方奖池/销量（data/pool.json，缺失时页面自动退回和值/跨度）
  var DETAIL = { items: {} };  // 官方开奖详情（data/draw_detail.json：奖金明细/一等奖地区/派奖）
  var NEWS = { items: [] };    // 官方资讯（data/news.json：中国福彩网文章标题/来源/缩略图/原文链接）
  var ADS = { items: [] };     // 广告位（data/ads.json：位置 key / 图 / 标题 / 副标题 / 跳转 / 上下线 / 可关闭）
  var LIVE = null;            // 实时数据（data/live.json：期号 / 奖池 / 上期号码）
  var CFG = null;              // 后台配置（data/config.json：公告条 / 会员文案 / 入口显隐）
  var NOTE_OVR = null;         // 后台人工改号（data/notes_override.json，覆盖当期预测号码）

  // 会员：价格 / 开通状态 / 权益 / 会员工具 全部读 data/config.json 的 member，
  // 后台改完保存即生效；下面的默认值只在配置缺字段时兜底。
  var MEMBER_DEF = { price: 98, orig: 1372, save: 1274, unit: '一年', payUrl: '', status: 'demo' };
  // 两档定价：svip = config.member.*（年度，原有主档）；vip = config.member.vip.*（月度，后台「VIP 档」）
  var PLAN_DEF = {
    vip: { name: 'VIP', price: 30, orig: 365, save: 335, unit: '一个月', days: 30, status: 'demo' },
    svip: { name: 'SVIP', price: 98, orig: 1372, save: 1274, unit: '一年', days: 365, status: 'demo' }
  };
  var VIP_TOOL_DEF = ['diag', 'shrink', 'follow', 'distsel', 'wheel'];
  var VIP_TOOL_NAME = { diag: '号码诊断', shrink: '缩水过滤', follow: '历史跟随', distsel: '选号分布', wheel: '旋转矩阵' };
  var VIP_TOOLS = { diag: 1, shrink: 1, follow: 1, distsel: 1, wheel: 1 };   // 兜底
  // 12 张图表的中文名兜底（配置里 charts.list 有 t 时以配置为准）
  var CHART_LABEL = {
    trend: '基本走势', btrend: '蓝球综合', miss: '红球遗漏',
    red: '红球走势', blue: '蓝球走势',
    sum: '和值走势', span: '跨度走势', '012': '三路组合', wx: '五行走势',
    redfreq: '红球号码', tail: '尾数分布', cons: '连号走势',
    head: '红球头尾', sumtail: '和尾走势', bluetail: '蓝球尾数', hot: '冷热热点',
    // v1403：走势图目录对齐（分类走势 / 数值走势 / 遗漏细分）
    big: '大小走势', odd: '奇偶走势', prime: '红球质合', road: '红 012 路',
    zone: '区间走势', ac: 'AC 值走势', repeat: '重号走势', week: '开奖日走势',
    bmiss: '蓝球遗漏', summiss: '和值遗漏',
    dxmiss: '大小比遗漏', jomiss: '奇偶比遗漏', kdmiss: '跨度遗漏', zhmiss: '质合比遗漏'
  };
  function numOr(v, d) { var n = Number(v); return isFinite(n) && n > 0 ? n : d; }
  // 单档价签（价格 / 划线价 / 立省 / 周期 / 天数）
  function planCfg(o, def) {
    o = o || {};
    var price = numOr(o.price, def.price), orig = numOr(o.orig, def.orig);
    var save = (o.save === 0) ? 0 : numOr(o.save, def.save);
    if (save === def.save && orig !== def.orig) save = Math.max(0, orig - price);
    return {
      name: o.name || def.name, price: price, orig: orig, save: save,
      unit: o.unit || def.unit, days: Math.round(numOr(o.days, def.days)),
      payUrl: o.payUrl || '', status: o.status || def.status, note: o.note || ''
    };
  }
  function memCfg() {
    var m = (CFG && CFG.member) || {}, price = numOr(m.price, MEMBER_DEF.price), orig = numOr(m.orig, MEMBER_DEF.orig);
    var save = (m.save === 0) ? 0 : numOr(m.save, MEMBER_DEF.save);
    if (save === MEMBER_DEF.save && orig !== MEMBER_DEF.orig) save = Math.max(0, orig - price);
    return {
      title: m.title || '数字彩会员', sub: m.sub || '',
      btn: m.btn || '立即开通', btnVip: m.btnVip || '查看权益',
      price: price, orig: orig, save: save,
      unit: m.unit || MEMBER_DEF.unit,
      payUrl: m.payUrl || '', status: m.status || MEMBER_DEF.status,
      rights: (m.rights && m.rights.length) ? m.rights : null,
      vipTools: (m.vipTools && m.vipTools.length) ? m.vipTools : VIP_TOOL_DEF.slice(),
      note: m.note || '',
      agreements: m.agreements || null,
      autoRenew: !!m.autoRenew,
      plan: { vip: planCfg(m.vip, PLAN_DEF.vip), svip: planCfg(m, PLAN_DEF.svip) }
    };
  }
  function vipPlanSel() {
    var k = '';
    try { k = localStorage.getItem('tbVipPlan') || ''; } catch (e) { }
    return (k === 'vip' || k === 'svip') ? k : 'svip';
  }
  function vipPlan() { return memCfg().plan[vipPlanSel()]; }
  function vipToolSet() { var o = {}, xs = memCfg().vipTools; xs.forEach(function (k) { o[k] = 1; }); return o; }
  function vipToolNames() {
    return memCfg().vipTools.map(function (k) { return VIP_TOOL_NAME[k] || k; }).join(' / ');
  }
  function chartCfg(k) {
    var cs = (CFG && CFG.charts && CFG.charts.list) || [], i;
    for (i = 0; i < cs.length; i++) if (cs[i] && cs[i].k === k) return cs[i];
    return null;
  }
  function chartOff(k) { var c = chartCfg(k); return !!(c && c.on === false); }
  function chartVip(k) { var c = chartCfg(k); return !!(c && c.vip); }
  function chartTitle(k) { var c = chartCfg(k); return (c && c.t) || CHART_LABEL[k] || k; }

  var $ = function (s) { return document.querySelector(s); };
  var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
  var comma = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  var pct = function (v, d) { return (v * 100).toFixed(d === undefined ? 1 : d) + '%'; };

  function ball(n, blue, cls) {
    return '<span class="ball' + (blue ? ' blue' : '') + (cls ? ' ' + cls : '') + '">' + pad(n) + '</span>';
  }

  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.classList.remove('show'); }, 1800);
  }
  // 轻量结果通知：底部滑入一条卡片，不遮页面、不打断操作
  // kind='up' 等级升级 / kind='ok' 开通·兑换成功；点右侧按钮跳对应页
  function pushNote(kind, title, sub, btnTx, goKey) {
    var el = document.getElementById('pushNote');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pushNote';
      document.body.appendChild(el);
      el.onclick = function (e) { if (e.target === el) hideNote(el); };
    }
    el.className = 'pnote ' + (kind === 'ok' ? 'ok' : 'up');
    el.innerHTML = '<i class="pn-ic">' + (kind === 'ok' ? '✓' : '↑') + '</i>' +
      '<div class="pn-tx"><b>' + title + '</b><small>' + sub + '</small></div>' +
      '<button class="pn-b">' + (btnTx || '知道了') + '</button>';
    var btn = el.querySelector('.pn-b');
    btn.onclick = function (e) {
      e.stopPropagation();
      hideNote(el);
      if (goKey) { try { window.GO(goKey); } catch (x) { } }
    };
    void el.offsetWidth;
    el.classList.add('on');
    clearTimeout(el._t);
    el._t = setTimeout(function () { hideNote(el); }, kind === 'ok' ? 5200 : 3400);
  }
  function hideNote(el) {
    el.classList.remove('on');
    clearTimeout(el._t);
  }

  // ------------------------------------------------ 组合数
  var combCache = {};
  function C(n, k) {
    if (k < 0 || k > n) return 0;
    var key = n + '_' + k;
    if (combCache[key] !== undefined) return combCache[key];
    var r = 1;
    for (var i = 0; i < k; i++) r = r * (n - i) / (i + 1);
    r = Math.round(r);
    combCache[key] = r;
    return r;
  }

  // ------------------------------------------------ 数据
  // 主数据只下一次，失败自动重试两次（弱网 / 冷启动首包抖动时不要直接报错）
  function fetchRetry(url, tries) {
    var n = tries || 3;
    function once(i) {
      return fetch(url, { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).catch(function (e) {
        if (i + 1 >= n) throw e;
        return new Promise(function (res) { setTimeout(res, 500 * (i + 1)); }).then(function () { return once(i + 1); });
      });
    }
    return once(0);
  }
  function load() {
    var poolReady = fetch('data/pool.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (p) { if (p && p.issues) POOL = p.issues; })
      .catch(function () { /* 无奖池数据时静默降级 */ });
    var detailReady = fetch('data/draw_detail.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (x) { if (x && x.items) DETAIL = x; })
      .catch(function () { /* 无详情数据时详情页降级为和值/跨度 */ });
    var newsReady = fetch('data/news.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (x) { if (x && x.items) NEWS = x; })
      .catch(function () { /* 无资讯数据时「更多资讯」退回本地生成的条目 */ });
    var adsReady = fetch('data/ads.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (x) { if (x && x.items) ADS = x; })
      .catch(function () { /* 没配广告就整页无广告，不影响任何功能 */ });
    var liveReady = fetch('data/live.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (x) { if (x) LIVE = x; })
      .catch(function () { /* 没有实时数据时文字层退回静态文案 */ });
    var cfgReady = fetch('data/config.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (x) { if (x) CFG = x; })
      .catch(function () { /* 没配置就按默认走 */ });
    var ovrReady = fetch('data/notes_override.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (x) { if (x && x.notes) NOTE_OVR = x; })
      .catch(function () { /* 没人工改号就用模型给的 10 注 */ });
    return fetchRetry('data/app_data.json')
      .then(function (d) {
        D = d;
        // v1051：数据换了一版，页面栈里存的那几棵旧树全部作废，下次重画
        try { if (window.PAGE_CACHE) window.PAGE_CACHE.clear(); } catch (e3) { }
        return Promise.all([poolReady, detailReady, newsReady, adsReady, cfgReady, ovrReady, liveReady]);
      })
      .then(function () { applyOverrides(); })
      .catch(function (e) {
        var srv = nativeSrv() ? ('<div style="margin-top:14px;text-align:center">' +
          '<button class="btn primary" onclick="XCZ_SERVER()">修改数据服务地址</button>' +
          '<div class="hint" style="margin-top:8px">手机连着电脑的 Wi-Fi，地址要和电脑上的一致。' +
          '当前：' + (srvAddr() || '（未设置）') + '</div></div>') : '';
        $('#view').innerHTML =
          '<div class="loading"><div><div class="skel"></div>' +
          '<div>数据加载失败：' + e.message + '</div>' +
          '<div style="margin-top:12px;text-align:center"><button class="btn primary" onclick="location.reload()">重试一下</button></div>' +
          srv +
          '<div class="hint" style="margin-top:12px;text-align:center">请用本地服务器打开（详见 README）<br>直接双击 file:// 打开会被浏览器拦截</div></div></div>';
        throw e;
      });
  }

  // ------------------------------------------------ 后台配置与人工注单
  function applyOverrides() {
    if (!D || !D.forecast) return;
    var f = D.forecast;
    if (NOTE_OVR && String(NOTE_OVR.period) === String(f.period) && (NOTE_OVR.notes || []).length === 10) {
      f.notes = NOTE_OVR.notes;
      f.noteScores = null;                       // 人工改号没有模型分，前台不显示分数列
      if ((NOTE_OVR.blueCandidates || []).length) f.blueCandidates = NOTE_OVR.blueCandidates;
      if (NOTE_OVR.ts) f.ts = NOTE_OVR.ts;
    }
  }
  function cfgGet(section, key, dflt) {
    var s = CFG && CFG[section];
    return (s && s[key] !== undefined && s[key] !== '') ? s[key] : dflt;
  }
  function chartNums() {
    var L = cfgGet('charts', 'list', []) || [], v = 0;
    for (var i = 0; i < L.length; i++) { if (L[i] && L[i].vip) v++; }
    return { all: L.length, vip: v };
  }
  function growCapTx() {
    var L = cfgGet('grow', 'levels', []) || [];
    function f(x) { x = Number(x || 0); return x >= 99 ? '全开' : (x + ' 张'); }
    return '按成长等级：Lv1 ' + f((L[0] || {}).charts) + '、Lv2 ' + f((L[1] || {}).charts);
  }
  function hiddenGo(go) {
    var hide = (CFG && CFG.features && CFG.features.hide) || [];
    return hide.indexOf(go) >= 0;
  }

  // ------------------------------------------------ 首页（宫格版式）
  var IC = {
    ball: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" stroke-width="2.1"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4.3 17.1l5-6.6 3.8 3.4 6.1-7.6" fill="none" stroke="currentColor" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="19.4" cy="6.2" r="1.7" fill="currentColor"/></svg>',
    grid: '<svg viewBox="0 0 24 24"><circle cx="6.4" cy="8.5" r="2.05" fill="currentColor"/><circle cx="12" cy="8.5" r="2.05" fill="currentColor"/><circle cx="17.6" cy="8.5" r="2.05" fill="currentColor"/><circle cx="6.4" cy="15.5" r="2.05" fill="currentColor"/><circle cx="12" cy="15.5" r="2.05" fill="currentColor"/><circle cx="17.6" cy="15.5" r="2.05" fill="currentColor"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="10.4" cy="10.4" r="6.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M15.2 15.2l4.6 4.6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    bars: '<svg viewBox="0 0 24 24"><rect x="3.9" y="10.6" width="4.6" height="9.4" rx="2.2" fill="currentColor"/><rect x="9.7" y="5.2" width="4.6" height="14.8" rx="2.2" fill="currentColor"/><rect x="15.5" y="8.2" width="4.6" height="11.8" rx="2.2" fill="currentColor"/></svg>',
    pie: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.1" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 12V3.9a8.1 8.1 0 0 1 8.1 8.1z" fill="currentColor"/></svg>',
    pct: '<svg viewBox="0 0 24 24"><circle cx="7.4" cy="7.4" r="3.5" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="16.6" cy="16.6" r="3.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M18.6 5.4L5.4 18.6" stroke="currentColor" stroke-width="2.7" stroke-linecap="round"/></svg>',
    doc: '<svg viewBox="0 0 24 24"><path d="M6.4 3.5h6.5L18 8v12.5H6.4z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/><path d="M8.9 12.3h6.2M8.9 15.7h4.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    funnel: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 5.2h16l-6.1 7.3v6.1l-3.8 1.9v-8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
    follow: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 16.2a7 7 0 1 1 2.6 3.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.3 20.3V16h4.3" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="1.9" fill="currentColor"/></svg>',
    cube: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 3.4l8 4.3v8.6l-8 4.3-8-4.3V7.7z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.2 7.9l7.8 4.2 7.8-4.2M12 12.1v8.4" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
    crown: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3.6 8.2l4.2 3.2L12 5.4l4.2 6 4.2-3.2-1.6 10.6H5.2z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M5.4 19.2h13.2" stroke="currentColor" stroke-width="1.5"/></svg>',
    cam: '<svg viewBox="0 0 24 24"><rect x="2.8" y="7.6" width="18.4" height="12.2" rx="3.4" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M8.3 7.6l1.5-2.5h4.4l1.5 2.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><circle cx="12" cy="13.6" r="3.3" fill="none" stroke="currentColor" stroke-width="2.1"/></svg>',
    play: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M10.2 8.6l5.6 3.4-5.6 3.4z" fill="currentColor"/></svg>',
    dice: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4.2" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="9" cy="9" r="1.65" fill="currentColor"/><circle cx="15" cy="9" r="1.65" fill="currentColor"/><circle cx="9" cy="15" r="1.65" fill="currentColor"/><circle cx="15" cy="15" r="1.65" fill="currentColor"/></svg>',
    spin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="11.4" r="7.8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.6 21.4h6.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="9.4" cy="9.6" r="1.7" fill="currentColor"/><circle cx="12.4" cy="13" r="1.7" fill="currentColor"/><circle cx="15" cy="9.2" r="1.7" fill="currentColor"/></svg>',
    calc: '<svg viewBox="0 0 24 24"><rect x="4.6" y="2.8" width="14.8" height="18.4" rx="3" fill="none" stroke="currentColor" stroke-width="2.1"/><rect x="7.6" y="5.8" width="8.8" height="3.2" rx="1.2" fill="currentColor"/><circle cx="9.4" cy="12.6" r="1.25" fill="currentColor"/><circle cx="12" cy="12.6" r="1.25" fill="currentColor"/><circle cx="14.6" cy="12.6" r="1.25" fill="currentColor"/><circle cx="9.4" cy="16.4" r="1.25" fill="currentColor"/><circle cx="12" cy="16.4" r="1.25" fill="currentColor"/><circle cx="14.6" cy="16.4" r="1.25" fill="currentColor"/></svg>',
    pic: '<svg viewBox="0 0 24 24" width="26" height="26"><rect x="3.4" y="4.6" width="17.2" height="14.8" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.6" cy="9.6" r="1.8" fill="currentColor"/><path d="M4.6 17.4l4.8-4.4 3.4 3 2.8-2.4 3.8 3.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    kbd: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6.6" width="18" height="10.8" rx="2.6" stroke-width="1.9"/><g fill="currentColor" stroke="none"><circle cx="7.4" cy="10.4" r=".95"/><circle cx="12" cy="10.4" r=".95"/><circle cx="16.6" cy="10.4" r=".95"/><circle cx="7.4" cy="13.6" r=".95"/><circle cx="12" cy="13.6" r=".95"/><circle cx="16.6" cy="13.6" r=".95"/></g></svg>',
    trash: '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M5.4 7.2h13.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8.4 7.2V5.2h7.2v2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7 7.2l.8 11.4a1.6 1.6 0 0 0 1.6 1.5h6.2a1.6 1.6 0 0 0 1.6-1.5l.8-11.4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
    palette: '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 4.3c-4.4 0-7.7 2.9-7.7 6.6 0 3.6 3.1 6.2 6.8 6.2.9 0 1.6-.7 1.6-1.6 0-.5-.2-.9-.5-1.3-.3-.4-.5-.7-.5-1.2 0-.9.7-1.6 1.6-1.6h1.7c2 0 3.5-1.5 3.5-3.4 0-2.2-2.6-3.7-6.5-3.7z" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="8.4" cy="8.7" r="1.5" fill="currentColor"/><circle cx="12.5" cy="7.4" r="1.4" fill="#ff8a5c"/><circle cx="7.6" cy="13.1" r="1.5" fill="currentColor"/></svg>',
  };

  // ---- Lucide 图标（统一 24 栅格 / 圆头描边），宫格专用 ----
  IC.lscan = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/></svg>';
  IC.ltv = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="3"/><path d="M7 21h10"/><path d="M10.4 7.6l4.4 2.8-4.4 2.8z" fill="currentColor" stroke="none"/></svg>';
  IC.ldice = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><g fill="currentColor" stroke="none"><circle cx="8.3" cy="8.3" r="1.85"/><circle cx="15.7" cy="8.3" r="1.85"/><circle cx="12" cy="12" r="1.85"/><circle cx="8.3" cy="15.7" r="1.85"/><circle cx="15.7" cy="15.7" r="1.85"/></g></svg>';
  IC.lspark = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0L14.06 8.5A2 2 0 0 0 15.5 9.94l6.14 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z"/><path d="M19 3.4v3M20.5 5h-3"/></svg>';
  IC.lflask = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2v6a2 2 0 0 0 .25.96l5.5 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.75-2.96l5.5-10.08A2 2 0 0 0 10 8V2"/><path d="M6.45 15h11.1"/><path d="M8.5 2h7"/></svg>';
  IC.lcalc = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="3"/><path d="M8 6.6h8"/><path d="M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01"/></svg>';
  IC.lbulb = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.8.8 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>';
  IC.lcrown = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M11.56 3.27a.5.5 0 0 1 .88 0L15.39 8.87a1 1 0 0 0 1.51.29L21.18 5.5a.5.5 0 0 1 .8.52l-2.83 10.25a1 1 0 0 1-.96.73H5.81a1 1 0 0 1-.96-.73L2.02 6.02a.5.5 0 0 1 .8-.52L7.1 9.16a1 1 0 0 0 1.51-.29z"/><path d="M5 21h14"/></svg>';

  // 宫格角标：后台 config.badges 覆盖，留空则不显示
  function tileBadge(go, def) {
    var bm = CFG && CFG.badges;
    if (bm && Object.prototype.hasOwnProperty.call(bm, go)) {
      var v = bm[go];
      v = (v === null || v === undefined) ? '' : String(v).trim();
      return v.length > 6 ? v.slice(0, 6) : v;
    }
    return def || '';
  }

  var TILES = [
    { go: 'ticket', t: '拍票查奖', c: 'ta', img: 'assets/gi/ticket.png?v=848', b: '新' },
    { go: 'live', t: '开奖直播', c: 'tb', img: 'assets/gi/live.png?v=848', b: '今日' },
    { go: 'prob', t: 'AI 推荐', c: 'td', img: 'assets/gi/ai.png?v=848', b: '10注' },
    { go: 'channel', t: '荐票频道', c: 'td', img: 'assets/gi/channel.png?v=1396', b: '多源' },
    { go: 'simpick', t: '模拟选号', c: 'tc', img: 'assets/gi/pick.png?v=848' },
    { go: 'shake', t: '模拟摇奖', c: 'te', img: 'assets/gi/shake.png?v=848' },
    { go: 'toolbox', t: '工具箱', c: 'tf', img: 'assets/gi/calc.png?v=848' },
    { go: 'tips', t: '经验技巧', c: 'tg', img: 'assets/gi/tips.png?v=848' },
    { go: 'charts', t: '走势图', c: 'ti', img: 'assets/gi/chart_or.png?v=848' },
    { go: 'news', t: '情报资讯', c: 'tj', img: 'assets/gi/news.png?v=848' },
    { go: 'member', t: '会员专区', c: 'th', img: 'assets/gi/vip.webp?v=848', b: '免广告' }
  ];

  // v1209：SVIP 暗金皮肤改用重绘的暗金浮雕图标（形状不变，只换配色）；其它皮肤仍走原彩色图
  var GI_GOLD = ['ai', 'calc', 'chart', 'chart_or', 'live', 'news', 'pick', 'shake', 'ticket', 'tips', 'vip'];
  var ASST_GOLD = ['diag', 'shrink', 'follow', 'dist', 'wheel', 'lab'];
  // v1224：曜石金极简（ob）走第三套图标目录；暗金浮雕（kt）沿用 gold 目录
  function giSrc(src) {
    if (!src) return src;
    var skin = '';
    try {
      if (document.documentElement.classList.contains('mblack-ob')) skin = 'ob';
      else if (document.documentElement.classList.contains('mgold-kt')) skin = 'kt';
      else if (typeof themeSkin === 'function') skin = themeSkin();
    } catch (eG) { }
    var mineTop = false;
    try { mineTop = state.tab === 'mine' && !state.tool; } catch (eM) { }
    if (skin === 'ob' && mineTop) return src;
    if (skin === 'kt' && mineTop) return src;
    if (skin !== 'kt' && skin !== 'ob') return src;
    var dir = skin === 'ob' ? 'ob' : 'gold';
    // v1298：gold 图标重新抠底，版本号抬到 1298 让浏览器/壳丢掉旧的棕底缓存图
    var ver = skin === 'ob' ? '1224' : '1389';
    var p = String(src).split('?')[0];
    var m = /^assets\/gi\/([a-z0-9_]+)\.(png|webp|jpe?g)$/i.exec(p);
    if (m) {
      var n = m[1].toLowerCase();
      if (GI_GOLD.indexOf(n) < 0) return src;
      // v1311：gold 改为矢量 SVG（任意尺寸都不糊），ob 仍用位图
      // v1335: 除 ai / live（定稿手写矢量）外，gold 全部走 264px 高清位图，保细节
      if (dir === 'gold') return 'assets/gi/gold_big/' + n + '.png?v=' + ver;
      return 'assets/gi/' + dir + '/' + n + '.png?v=' + ver;
    }
    // v1211：助选工具箱的红色描边线稿同步出暗金版
    var m2 = /^assets\/asst2\/([a-z0-9_]+)\.(png|webp|jpe?g)$/i.exec(p);
    if (m2) {
      var n2 = m2[1].toLowerCase();
      if (ASST_GOLD.indexOf(n2) < 0) return src;
      // v1226：服务端只放行 /assets/gi/ 下的新目录，ob 版工具箱线稿放在 gi/ob/ 里用 a_ 前缀
      if (skin === 'ob') return 'assets/gi/ob/a_' + n2 + '.png?v=1226';
      // v1338：gold 助选走 128px 硬边纯金位图（由 SVG 448px 渲染后卡边，32px 显示更实）
      if (dir === 'gold' && n2 !== 'lab') return 'assets/asst2/gold_big/' + n2 + '.png?v=' + ver;
      return 'assets/asst2/' + dir + '/' + n2 + '.png?v=' + ver;
    }
    return src;
  }

  // 首页宫格：名称 / 顺序 / 显隐 都读后台 config.nav.tiles，缺项或异常时回落默认表
  function tilesCfg() {
    var a = (CFG && CFG.nav && Array.isArray(CFG.nav.tiles)) ? CFG.nav.tiles : null;
    if (!a || !a.length) return TILES;
    var byGo = {};
    TILES.forEach(function (x) { byGo[x.go] = x; });
    var out = [];
    a.forEach(function (o) {
      if (!o || !o.go) return;
      if (o.on === false) return;
      var d = byGo[o.go];
      if (!d) return;
      var it = {};
      Object.keys(d).forEach(function (k) { it[k] = d[k]; });
      var nm = String(o.t === null || o.t === undefined ? '' : o.t).trim();
      if (nm) it.t = nm.length > 8 ? nm.slice(0, 8) : nm;
      out.push(it);
    });
    return out.length ? out : TILES;
  }

  // 底栏 5 个名字：config.nav.tabs 覆盖，太长的不认（避免撑坏底栏）
  function paintNav() {
    var c = (CFG && CFG.nav && CFG.nav.tabs) || {};
    var els = document.querySelectorAll('.tabbar .tab');
    for (var i = 0; i < els.length; i++) {
      var k = els[i].getAttribute('data-tab');
      var nm = (c && /^[A-Za-z_-]+$/.test(String(k || ''))) ? c[k] : '';
      nm = String(nm || '').trim();
      if (!nm || nm.length > 5) continue;
      var sp = els[i].querySelector('.tl') || els[i].lastElementChild;
      if (sp) sp.textContent = nm;
    }
  }

  var ASST = [
    { go: 'diag', t: '号码诊断', ic: 'search', img: 'assets/asst2/diag.png?v=853' },
    { go: 'shrink', t: '缩水过滤', ic: 'funnel', img: 'assets/asst2/shrink.png?v=853' },
    { go: 'follow', t: '历史跟随', ic: 'follow', img: 'assets/asst2/follow.png?v=853' },
    { go: 'distsel', t: '选号分布', ic: 'grid', img: 'assets/asst2/dist.png?v=853' },
    { go: 'wheel', t: '旋转矩阵', ic: 'cube', img: 'assets/asst2/wheel.png?v=853' }
  ];

  // 数据没加载完就点弹窗/深链时先记下来，等首屏画完再跳，避免被首页首渲染盖掉
  var BOOT_DONE = false, PENDING_GO = null;
  var GW_PASS = {};   // 本次会话已放行的图表；真正的每日额度仍由服务端按天记账

  function dayKey() {
    var dt = new Date();
    return dt.getFullYear() + '-' + ('0' + (dt.getMonth() + 1)).slice(-2) + '-' + ('0' + dt.getDate()).slice(-2);
  }

  // 免费图表每日额度：在期会员 / Lv3 起不限，Lv1 每天 3 张、Lv2 5 张（随「成长等级」页自动，接口异常时不挡人）。
  window.GW_ALLOW = function (k, cb) {
    var uid = '';
    try { uid = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    fetch('api/grow/chart', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: uid, k: k })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) { cb(true, ''); return; }
      try {
        if (d.cap > 0) localStorage.setItem('ssq_gw_chart', JSON.stringify({ cap: d.cap, used: d.used, lvl: d.lvl, day: dayKey() }));
      } catch (e) { }
      cb(!!d.allow, d.msg || '', d);
    }).catch(function () { cb(true, ''); });
  };

  // 心跳等别的闭包要重绘时用这个（render 本身是私有的）
  window.RENDER = render;
  window.PNOTE = pushNote;

  window.GO = function (k) {
    var top = function () { window.scrollTo({ top: 0 }); };
    k = String(k || '');
    if (!BOOT_DONE && k !== 'home') { PENDING_GO = k; return; }
    // v1185b：从拍票页点返回胶囊 / 底栏离开时，先把取景画面收掉 —— 别等 render 那一拍，
    // 原生层不会随页面内容切换消失，晚一帧都能看到旧画面停在新页面上
    if (typeof tkCamLive !== 'undefined' && tkCamLive && k !== 'ticket') tkNCamStop();
    // v689 绕胆图 / 彩迷推荐：SVIP 黑金独享
    var _myTier = Number(((window.GROW_INFO ? window.GROW_INFO() : null) || {}).vip || 0) || (vipActive() ? 1 : 0);
    if ((k === 'dan' || k === 'star') && _myTier < 2) {
      try { toast('这是 SVIP 黑金权益，先看下档位说明'); } catch (e) { }
      try { window.EV && window.EV('gate_block', k); } catch (e) { }
      state.tab = 'tools'; state.tool = 'member'; state.toolTab = 'tool'; render(); top(); return;
    }
    // 会员专属工具：非会员不进去，先到会员页说明权益
    if ((vipToolSet()[k] || chartVip(k)) && !vipActive()) {
      try { toast('这是会员功能，先看下会员权益'); } catch (e) { }
      state.tab = 'tools'; state.tool = 'member'; render(); top(); return;
    }
    // 免费图表按成长等级算每日额度（同一张当天重复打开不重复扣）
    if (CHART_LABEL[k] && !vipActive() && !chartVip(k) && !chartOff(k) && !GW_PASS[k]) {
      window.GW_ALLOW(k, function (allow, msg) {
        if (!allow) {
          try { window.EV && window.EV('gate_block', k); } catch (e) { }
          try { toast((msg || '今天的免费图表额度用完了') + '，Lv3 老手起全开'); } catch (e) { }
          state.tab = 'tools'; state.tool = 'member'; state.chart = ''; render(); top(); return;
        }
        GW_PASS[k] = 1;
        window.GO(k);
      });
      return;
    }
    // 后台关掉的图表：直接深链进来也不给看，回到工具箱
    if (chartOff(k)) {
      try { toast('这个图表暂时关闭了'); } catch (e) { }
      state.tab = 'tools'; state.tool = ''; state.chart = ''; render(); top(); return;
    }
    // 功能深链：draw:期号 → 直接打开那一期详情
    if (k.indexOf('draw:') === 0) {
      var cd = k.slice(5);
      if (cd && typeof window.OPEN_DRAW === 'function') { window.OPEN_DRAW(cd); return; }
      k = 'draw';
    }
    // 去别的页面时先清掉「开奖详情」，否则返回键会先退回详情
    if (state.detail && k !== 'draw' && k !== 'home' && k !== 'drawlist') { state.detail = ''; state.ddNav = false; state.ddTab = 'prize'; state.ddMore = false; }
    if (k === 'home') {
      // v1042：已经在首页就不整页重建。首页近 3000px，一次 render + 整页重绘真机 30~65ms，
      // 而 v1041 日志里所有长帧的时间戳都跟在「DOWN home」后面 —— 手指碰到首页上任何
      // 带 data-go="home" 的地方（标题、logo、卡片空位冒泡上去），都会把整页拆了重画一遍，
      // 画出来的还是同一张。点首页真正的意图只是「回到顶部」，那就只回顶部。
      if (state.tab === 'home' && !state.tool && !state.detail && !state.fromMine) { top(); return; }
      state.tab = 'home'; state.fromMine = false; render(); top(); return;
    }
    // 底部「开奖」= 近 20 期列表优先；当期详情点「本期详情」或某一行进入
    if (k === 'draw' || k === 'drawlist') {
      state.tab = 'draw'; state.detail = ''; state.ddNav = false; state.fromMine = false; render(); top(); return;
    }
    if (k === 'rec') { state.tab = 'rec'; state.fromMine = false; render(); top(); return; }
    if (k === 'mine') { state.tab = 'mine'; state.fromMine = true; render(); top(); return; }
    // 图表 / 工具拆成两页：charts=走势图（只放图表），toolbox=工具箱（只放工具）
    if (k === 'charts' || k === 'tools') { state.tab = 'tools'; state.tool = ''; state.toolTab = 'chart'; state.comm = false; state.fromMine = false; render(); top(); return; }
    if (k === 'toolbox') { state.tab = 'tools'; state.tool = ''; state.toolTab = 'tool'; state.comm = false; state.fromMine = false; render(); top(); return; }
    if (k === 'trend') { state.tab = 'tools'; state.tool = 'trend'; state.trendMode = 'base'; state.hl = 0; render(); top(); return; }
    if (k === 'btrend') { state.tab = 'tools'; state.tool = 'trend'; state.trendMode = 'blue'; state.hl = 0; render(); top(); return; }
    if (k === 'red') { state.tab = 'tools'; state.tool = 'trend'; state.trendMode = 'red'; state.hl = 0; render(); top(); return; }
    if (k === 'blue') { state.tab = 'tools'; state.tool = 'trend'; state.trendMode = 'blue'; state.hl = 0; render(); top(); return; }
    if (k === 'cons') { state.tab = 'tools'; state.tool = 'trend'; state.trendMode = 'cons'; state.hl = 0; render(); top(); return; }
    if (k === 'rep') { state.tab = 'tools'; state.tool = 'trend'; state.trendMode = 'rep'; state.hl = 0; render(); top(); return; }
    if (k === 'odd') { state.tab = 'tools'; state.tool = 'trend'; state.trendMode = 'odd'; state.hl = 0; render(); top(); return; }
    if (k === 'big') { state.tab = 'tools'; state.tool = 'trend'; state.trendMode = 'big'; state.hl = 0; render(); top(); return; }
    if (k === 'miss') { state.tab = 'tools'; state.tool = 'trend'; state.trendMode = 'miss'; state.hl = 0; render(); top(); return; }
    if (k === 'shape') { state.tab = 'tools'; state.tool = 'trend'; state.trendMode = 'shape'; state.hl = 0; render(); top(); return; }
    if (k === 'diag') { state.tab = 'tools'; state.tool = 'diag'; render(); top(); return; }
    if (k === 'shrink') { state.tab = 'tools'; state.tool = 'shrink'; render(); top(); return; }
    if (k === 'follow') { state.tab = 'tools'; state.tool = 'follow'; render(); top(); return; }
    if (k === 'distsel') { state.tab = 'tools'; state.tool = 'distsel'; render(); top(); return; }
    if (k === 'wheel') { state.tab = 'tools'; state.tool = 'wheel'; render(); top(); return; }
    if (k === 'dan') { state.tab = 'tools'; state.tool = 'dan'; render(); top(); return; }
    if (k === 'star') { state.tab = 'tools'; state.tool = 'star'; render(); top(); return; }
    if (k === 'agree') { state.tab = 'tools'; state.tool = 'agree'; state.agreeDoc = 'service'; render(); top(); return; }
    if (k === 'agreerenew') { state.tab = 'tools'; state.tool = 'agree'; state.agreeDoc = 'renew'; render(); top(); return; }
    if (k === 'quick') { state.tab = 'tools'; state.tool = 'quick'; state.qkRes = null; render(); top(); return; }
    if (k === 'coupon') { state.tab = 'tools'; state.tool = 'coupon'; render(); top(); return; }
    if (k === 'pts') { state.tab = 'tools'; state.tool = 'pts'; state.ptsLog = null; render(); top(); return; }
    if (k === 'ptsd') { state.tab = 'tools'; state.tool = 'ptsd'; state.ptsF = 'all'; state.ptsN = 24; render(); top(); return; }
    if (k === 'nick') { state.tab = 'tools'; state.tool = 'nick'; state.nickIn = ''; render(); top(); return; }
    if (k === 'kf') { state.tab = 'tools'; state.tool = 'kf'; state.kfNo = ''; render(); top(); return; }
    if (k === 'tklist') { state.tab = 'tools'; state.tool = 'tklist'; state.tkRows = null; render(); top(); return; }
    if (k === 'member') { state.tab = 'tools'; state.tool = 'member'; render(); top(); return; }
    if (k === 'shrink') { state.tab = 'tools'; state.tool = 'shrink'; render(); top(); return; }
    if (k === 'follow') { state.tab = 'tools'; state.tool = 'follow'; state.followIdx = Math.max(0, D.all.length - 6); render(); top(); return; }
    if (k === 'ticket') { state.tab = 'tools'; state.tool = 'ticket'; state.tkAuto = 0; render(); top(); return; }
    if (k === 'live') { state.tab = 'tools'; state.tool = 'live'; render(); top(); return; }
    if (k === 'simpick') { state.tab = 'tools'; state.tool = 'simpick'; render(); top(); return; }
    if (k === 'shake') { state.tab = 'tools'; state.tool = 'shake'; state.shakeList = false; state.skRun = false; render(); top(); return; }
    if (k === 'halo') { state.tab = 'tools'; state.tool = 'halo'; render(); top(); return; }
    if (k === 'msq') { state.tab = 'tools'; state.tool = 'msq'; render(); top(); return; }
    if (k === 'calc') { state.tab = 'tools'; state.tool = 'calc'; render(); top(); return; }
    if (k === 'tips') { state.tipsFrom = state.tab === 'home' ? 'home' : 'tools'; state.tab = 'tools'; state.tool = 'tips'; render(); top(); return; }
    if (k === 'news') { state.tab = 'tools'; state.tool = 'news'; render(); top(); return; }
    if (k === 'distsel') { state.tab = 'tools'; state.tool = 'distsel'; render(); top(); return; }
    if (k === 'wheel') { state.tab = 'tools'; state.tool = 'wheel'; render(); top(); return; }
    if (k === 'member') { state.tab = 'tools'; state.tool = 'member'; render(); top(); return; }
    if (k === 'channel') { state.tab = 'tools'; state.tool = 'channel'; state.comm = false; state.detail = ''; render(); top(); return; }
    if (k === 'prob') {
      state.tab = 'rec'; render(); top();
      setTimeout(function () {
        var ts = document.querySelectorAll('.sec-title');
        for (var i = 0; i < ts.length; i++) if (ts[i].textContent.indexOf('AI') >= 0) { ts[i].scrollIntoView({ block: 'start' }); break; }
      }, 80);
      return;
    }
    var btn = document.querySelector('.tab[data-tab="' + k + '"]');
    if (btn) btn.click();
  };

  // 开奖详情：从最新开奖卡片的 › 进入，或从开奖列表某期点进去
  window.OPEN_DRAW = function (code) {
    state.tab = 'draw'; state.detail = code; state.ddNav = false; state.ddTab = 'prize'; state.ddMore = false;
    render(); window.scrollTo({ top: 0 });
  };
  window.DD_TAB = function (t) { state.ddTab = t; render(); };
  window.DD_MORE = function () { state.ddMore = true; render(); };

  // 页面副标题（顶栏撤掉后，每个页签自己起一行小字）
  var WK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  function cnDate(iso) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return '';
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return (+p[1]) + '月' + (+p[2]) + '日 ' + (isNaN(d.getTime()) ? '' : WK[d.getDay()]);
  }
  function subLine(txt) {
    return '<div class="home-sub"><i></i>' + txt + '</div>';
  }

  function viewHome() {
    var m = D.meta, f = D.forecast, t = D.txt;
    var last = D.all[D.all.length - 1];

    var h = '';

    // v1058：按用户要求去掉首页顶部那行「● 当前最新一期：X月X日 · 第N期」小字。
    // 这行原本是撤掉顶栏后补的副标题，但期号/日期在下面开奖卡里本来就写得很清楚，
    // 属于重复信息，首页直接以开奖卡组开头更干净。subLine() 仍供其它视图复用。

    // 后台配的公告条（config.json → announce）
    if (CFG && CFG.announce && CFG.announce.on && CFG.announce.text) {
      h += '<div class="home-ann"' + (CFG.announce.go ? ' onclick="GO(\'' + CFG.announce.go + '\')"' : '') + '>' +
        '<span>' + CFG.announce.text + '</span>' +
        (CFG.announce.go ? '<i>›</i>' : '') + '</div>';
    }

    // 最新开奖横滑（左竖标签 + 卡组）
    h += '<div class="live">' +
      '<div class="live-lab"><img class="lab-ic" src="assets/lab_play_s.png" alt=""><span>最新<br>开奖</span></div>' +
      '<div class="live-strip" id="liveStrip">' + liveCards() +
      '<div class="live-more" onclick="GO(\'drawlist\')"><i class="lm-arr">》</i><span>更多开奖</span></div>' +
      '</div></div>' +
      '<div class="ldots" id="liveDots"><i class="on"></i><i></i><i></i></div>';

    // 功能宫格
    h += '<div class="fgrid">';
    tilesCfg().forEach(function (x) {
      if (hiddenGo(x.go)) return;   // 后台关掉的入口不显示
      var bd = tileBadge(x.go, x.b);
      h += '<button class="ftile" onclick="GO(\'' + x.go + '\')">' +
        (bd ? '<span class="fnew">' + bd + '</span>' : '') +
        '<span class="tic ' + x.c + '">' + (x.img ? '<img class="gi" src="' + giSrc(x.img) + '" alt="">' : IC[x.ic]) + '</span>' +
        '<span>' + x.t + '</span></button>';
    });
    h += '</div>';

    // 宫格下方广告位（首屏之后的第一个停顿点）
    h += adBanner('homeBanner');

    // 快讯：斜标 + 滚动条（滚动最新资讯标题，点标题看站内正文）
    var tick = newsTicker(5);
    h += '<div class="nx2"><i class="nx3-bd"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4.6 13.4h5.6L10.4 22l9-11.6h-5.8z"/></svg></i>' +
      '<b class="nx3-tt">福彩快讯</b>' +
      '<div class="nx2-tv" onclick="GO(\'news\')"><div class="nx-list" id="tvList">' +
      (tick.length ? tick.map(function (x) {
        return '<div class="nx2-it" onclick="event.stopPropagation();NXP_OPEN(\'' + x.url + '\')">' + x.t + '</div>';
      }).join('') : hitTicker().slice(0, 5).map(function (t) {
        return '<div class="nx2-it">' + t + '</div>';
      }).join('')) +
      '</div></div><span class="nx2-ar">›</span></div>';

    // 活动横幅（照参考双卡版式，内容为本应用自己的模块）
    h += '<div class="promo2">' +
      '<div class="pm-l" onclick="GO(\'news\')">' +
      '<img class="pm-lart" src="assets/promo/hero_l.jpg?v=509" alt="">' +
      '<div class="pm-tx">' +
      '<span class="pm-kick">数据台 · 双色球</span>' +
      '<b class="pm-ttl">情报模块<br>重磅上线！</b>' +
      '<span class="pm-sub">走势 · 遗漏 · 形态</span>' +
      '<span class="pm-btn">立即体验 →</span>' +
      '</div></div>' +
      '<div class="pm-r" onclick="GO(\'prob\')">' +
      '<img class="pm-rart" src="assets/promo/hero_r.jpg?v=509" alt="">' +
      '<b class="pm-rt">本期<br>10 注</b>' +
      '<span class="pm-tags">#模拟单 #十注</span>' +
      '<span class="pm-rbtn">查看</span>' +
      '</div></div>';


    // 倒计时
    h += '<div class="cd" id="cdBox"></div>';

    // 助选工具箱：黄丝带标题 + 五列图标网格
    h += '<div class="astb">' +
      '<div class="astb-hd">' +
      '<span class="astb-tt"><img class="astb-lgo" src="' + giSrc('assets/asst2/lab.png?v=853') + '" alt=""><b>助</b><i>选</i>工具箱</span>' +
      '<button class="astb-more" onclick="GO(\'tools\')">全部工具 ›</button></div>' +
      '<div class="astb-grid">' + ASST.map(function (x) {
        return '<button class="astb-it" onclick="GO(\'' + x.go + '\')"><span class="astb-ic">' +
          (x.img ? '<img src="' + giSrc(x.img) + '" alt="">' : IC[x.ic]) + '</span>' +
          '<span class="astb-tx">' + x.t + '</span></button>';
      }).join('') + '</div></div>';


    // 会员横幅：后台「广告位 · 首页会员条」配了图才出；未配图不再回落会员金条（首页已去掉该条）
    h += bandHome();

    // 资讯板块（要闻 / 数据 / 科普）——首页最下面
    h += '<div id="nxpSec" class="n2">' + viewNxp() + '</div>';

    h += '<div class="disclaim">数据来自本地开奖库（' + m.total + ' 期，' + m.first + '→' + m.last + '）。仅做开奖记录与历史统计展示，不含任何投注、代购或资金功能。</div>';
    return h;
  }

  function weekOf(dstr) {
    var d = new Date(dstr + 'T00:00:00');
    if (isNaN(d.getTime())) return '';
    return '周' + ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
  }

  // 奖池/销量格式化：>=1亿用亿，否则用万
  function money(n) {
    if (!n) return '';
    if (n >= 1e8) return (n / 1e8).toFixed(2) + '亿';
    return Math.round(n / 1e4) + '万';
  }

  // 本期预测命中（数据快讯内容）
  function hitTicker() {
    var rv = D.review, out = [];
    if (!rv) return out;
    var f = D.forecast || {}, bc = f.blueCandidates || [];
    out.push('第 ' + rv.period + ' 期开奖 ' + rv.red.map(pad).join(' ') + ' ＋ ' + pad(rv.blue));
    out.push(rv.period + ' 期 10 注命中：最好一注 ' + rv.bestRed + ' 红 · 平均每注 ' + (rv.avgRed || 0).toFixed(2) + ' 红');
    (rv.notes || []).forEach(function (rs, k) {
      var c = rs.filter(function (x) { return rv.red.indexOf(x) >= 0; }).length;
      if (c) out.push('第 ' + (k + 1) + ' 注命中 ' + c + ' 红 · ' + rs.map(pad).join(' '));
    });
    return out;
  }

  // 资讯快讯：派奖 / 中奖稿优先，其次按日期倒序，不足 5 条用「更多资讯」补齐
  function newsTicker(n) {
    n = n || 5;
    var hotKw = /派奖|加奖|一等奖|中出|中奖|喜领|领走/;
    var rank = function (x) { return hotKw.test(x.t) ? 0 : 1; };
    var cmp = function (a, b) {
      var ra = rank(a), rb = rank(b);
      if (ra !== rb) return ra - rb;
      return String(b.date || '').localeCompare(String(a.date || ''));
    };
    var items = ((NEWS && NEWS.items) || []).filter(function (x) {
      // 只滚双色球 / 福彩口径的稿子，体彩、大乐透不进来
      return x.url && !/体彩|大乐透|竞彩|排列|七星彩|七乐彩/.test(x.t);
    });
    var hot = items.filter(function (x) { return x.cat === 'win' || x.cat === 'act'; }).sort(cmp).slice(0, 4);
    var more = items.filter(function (x) { return x.cat === 'news'; }).sort(cmp);
    return hot.concat(more).slice(0, n);
  }

  // ------------------------------------------------ 广告位（data/ads.json 配，前端只按位置 key 渲染）
  // v584：广告图支持外链 —— https://、//、data: 原样使用；本地路径才补版本号
  function imgSrc(u, def) {
    var s = u || def || '';
    if (!s) return '';
    if (/^(https?:)?\/\//i.test(s) || /^data:/i.test(s)) return s;
    return s + (s.indexOf('?') >= 0 ? '&' : '?') + 'v=601';
  }
  var ADS_OFF_KEY = 'tbAdsOff';
  var ADS_CLOSED_KEY = 'tbAdClosed';
  var VIP_KEY = 'tbVipUntil';
  // v728 从「我的」点进来的二级页，底栏亮「我的」（不再是首页）
  var MINE_SUB = { pts: 1, ptsd: 1, ticket: 1, shake: 1, coupon: 1, tklist: 1, msg: 1,
                   fav: 1, setting: 1, kf: 1, nick: 1, agree: 1, member: 1 };
  var AD_MUTE_DAYS = 7;
  function adToday() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  // 会员状态：本地记录到期日（接支付后由服务端下发并覆盖）
  function vipActive() {
    try {
      var until = localStorage.getItem(VIP_KEY) || '';
      return !!until && adToday() <= until;
    } catch (e) { return false; }
  }
  // AI 推荐方案分档：0 未开通 / 1 VIP / 2 SVIP。先读服务端下发的等级，再退回本地到期日
  function aiTier() {
    var g = (window.GROW_INFO ? window.GROW_INFO() : null) || {};
    var t = Number(g.vip || 0) || 0;
    if (!t && vipActive()) t = 1;
    return t;
  }
  // v1178：会员专属工具 / 图表的门槛 —— 给图标右上角的小标用
  //   VIP = 后台标了会员（图表 chartVip、工具 vipToolSet）
  //   SVIP = 黑金独享（绕胆图 dan / 彩迷推荐 star，与 GO() 的拦截口径一致）
  //   两者都命中时只标 VIP（门槛取低的那个，不让同一个图标冒两个标）
  function toolTier(k) {
    k = String(k || '');
    if (!k) return '';
    var isVip = !!(vipToolSet()[k] || chartVip(k));
    var isSvip = (k === 'dan' || k === 'star');
    if (isVip) return 'VIP';
    if (isSvip) return 'SVIP';
    return '';
  }
  function tierTagOfAct(act) {
    var m = /(?:ACT|CH|GO)\('([^']+)'\)/.exec(String(act || ''));
    return m ? toolTier(m[1]) : '';
  }

  // 点 × 的记录：改成「本次打开不再显示」（会话级），重开页面就回来
  function adClosedThis(id) {
    try { return !!sessionStorage.getItem('ssq_adclosed_' + id); } catch (e) { return false; }
  }
  // 旧版 7 天静音记录解析（保留兼容，不再参与过滤）
  function adClosedList() {
    try {
      var v = JSON.parse(localStorage.getItem(ADS_CLOSED_KEY) || '{}');
      if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
      return v;
    } catch (e) { return {}; }
  }
  function adsAt(pos) {
    if (localStorage.getItem(ADS_OFF_KEY) === '1') return [];
    if (vipActive()) return [];
    var today = adToday();
    return ((ADS && ADS.items) || []).filter(function (a) {
      if (!a || a.on === false || a.pos !== pos) return false;
      var pl = a.plat || ['phone', 'pc', 'app'];
      if (pl.indexOf(popPlat()) < 0) return false;
      if (a.start && today < a.start) return false;
      if (a.end && today > a.end) return false;
      if (adClosedThis(a.id)) return false;
      if (!adFreqOk(a)) return false;
      return true;
    });
  }
  // 展示频率（和弹窗广告同一套口径）：always 每次都出 / session 本次打开一次 /
  // day 每天一次 / week 每周一次 / month 每月一次。按「曝光」计时，不看点击
  var AD_SEEN_KEY = 'ssq_adseen_';
  function adSeenAt(id) {
    try { return parseInt(localStorage.getItem(AD_SEEN_KEY + id) || '0', 10) || 0; } catch (e) { return 0; }
  }
  function adMarkSeen(id) {
    try { localStorage.setItem(AD_SEEN_KEY + id, String(Date.now())); } catch (e) { }
    try { sessionStorage.setItem('ssq_adsess_' + id, '1'); } catch (e) { }
  }
  function adFreqOk(a) {
    var f = a.freq || 'always';
    if (f === 'session') {
      try { return !sessionStorage.getItem('ssq_adsess_' + a.id); } catch (e) { return true; }
    }
    var gap = f === 'day' ? 864e5 : f === 'week' ? 7 * 864e5 : f === 'month' ? 30 * 864e5 : 0;
    if (!gap) return true;
    var last = adSeenAt(a.id);
    return !last || Date.now() - last >= gap;
  }
  // 广告位数据：曝光按「一次页面加载里同一个位只记一次」去重，点/关各记一次
  var IMP_SENT = {};
  function AD_STAT(id, ev) {
    try {
      if (!id) return;
      if (ev === 'imp') { if (IMP_SENT[id]) return; IMP_SENT[id] = 1; adMarkSeen(id); }
      var body = JSON.stringify({ id: id, ev: ev });
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: 'application/json' });
        if (navigator.sendBeacon('api/ads/stat', blob)) return;
      }
      fetch('api/ads/stat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: body, keepalive: true
      }).catch(function () { });
    } catch (e) { /* 本地直开 file:// 时报不上来，静默跳过 */ }
  }
  window.AD_CLICK = function (id) {
    var a = ((ADS && ADS.items) || []).filter(function (x) { return x.id === id; })[0];
    if (!a) return;
    AD_STAT(id, 'click');
    if (a.go) { GO(a.go); return; }
    if (a.url) { try { window.open(a.url, '_blank'); return; } catch (e) { } }
    toast('广告位：' + (a.title || '待配置'));
  };
  window.AD_CLOSE = function (id, ev) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    AD_STAT(id, 'close');
    try { sessionStorage.setItem('ssq_adclosed_' + id, '1'); } catch (e) { }
    toast('已隐藏，本次打开不再显示');
    render();
  };
  function adX(a) {
    return a.closable === false ? '' :
      '<button class="ad-x" aria-label="关闭广告" onclick="AD_CLOSE(\'' + a.id + '\', event)">×</button>';
  }
  // 首页宫格下方的横版位（336×112）
  function adBanner(pos) {
    var xs = adsAt(pos);
    if (!xs.length) return '';
    var a = xs[0];
    AD_STAT(a.id, 'imp');
    return '<div class="adhome" onclick="AD_CLICK(\'' + a.id + '\')">' +
      '<img class="adh-bg" src="' + imgSrc(a.img, 'assets/ads/home_a.jpg') + '" alt="">' +
      '<div class="adh-tx"><em class="adh-tag">推广</em>' +
      '<b>' + (a.title || '') + '</b><i>' + (a.sub || '') + '</i></div>' +
      '<span class="adh-btn">' + (a.btn || '了解详情') + '</span>' + adX(a) + '</div>';
  }
  // 资讯列表里的原生条（和普通条目同版式，只把角标标成「推广」）
  function adRow(pos, idx) {
    var xs = adsAt(pos);
    var a = xs[idx];
    if (!a) return '';
    AD_STAT(a.id, 'imp');
    return '<div class="nxp-it adrow" onclick="AD_CLICK(\'' + a.id + '\')">' +
      '<div class="nxp-bd"><b>' + (a.title || '') + '</b>' +
      '<div class="nxp-mt"><em class="nxp-chip adchip">推广</em><i>' + (a.sub || '') + '</i></div></div>' +
      '<img class="nxp-th" src="' + imgSrc(a.img, 'assets/nxp/c_sj.jpg') + '" alt="" loading="lazy"></div>';
  }
  // 我的页「两张宽卡」下方的横版位（336×112）
  function adMine(pos) {
    var xs = adsAt(pos);
    if (!xs.length) return '';
    var a = xs[0];
    AD_STAT(a.id, 'imp');
    var lit = /mine_light/.test(a.img || '') ? ' light' : '';
    return '<div class="admine' + lit + '" onclick="AD_CLICK(\'' + a.id + '\')">' +
      '<img class="adh-bg" src="' + imgSrc(a.img, 'assets/ads/mine_a.jpg') + '" alt="">' +
      '<div class="adh-tx"><em class="adh-tag">推广</em>' +
      '<b>' + (a.title || '') + '</b><i>' + (a.sub || '') + '</i></div>' +
      '<span class="adh-btn">' + (a.btn || '了解详情') + '</span>' + adX(a) + '</div>';
  }
  // 首页会员条（homeMember）：后台广告位配了启用项就整宽出图；没配就什么都不出（原会员金条已下线）
  function bandHome() {
    var xs = adsAt('homeMember');
    if (xs.length) {
      var a = xs[0];
      AD_STAT(a.id, 'imp');
      return '<div class="aibb" onclick="AD_CLICK(\'' + a.id + '\')">' +
        '<img src="' + imgSrc(a.img, 'assets/ads/banner_newuser.webp') + '" alt="">' + adX(a) + '</div>';
    }
    return '';
  }
  // 底部导航上方的浮动广告条（后台广告位 floatBottom）：整宽一张图，贴在 tabbar 上方浮着
  function floatAdMount() {
    var old = document.getElementById('floatAd');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    // 只投首页：切到开奖/推荐/社区/我的，或进了工具/摇奖等满屏页，都不挂这条浮动广告
    if (state.tab !== 'home' || state.tool) return;
    var xs = adsAt('floatBottom');
    if (!xs.length) return;
    var a = xs[0];
    AD_STAT(a.id, 'imp');
    var el = document.createElement('div');
    el.className = 'aif';
    el.id = 'floatAd';
    el.innerHTML = '<button class="aif-bd" onclick="AD_CLICK(\'' + a.id + '\')">' +
      '<img src="' + imgSrc(a.img, 'assets/ads/banner_newuser_float.webp') + '" alt="' + (a.title || '活动') + '"></button>' +
      adX(a);
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('on'); });
  }
  // 资讯阅读层文末位
  function adEnd(pos) {    var xs = adsAt(pos);
    if (!xs.length) return '';
    var a = xs[0];
    AD_STAT(a.id, 'imp');
    return '<div class="adend" onclick="AD_CLICK(\'' + a.id + '\')">' +
      '<img src="' + imgSrc(a.img, 'assets/ads/read_a.jpg') + '" alt="" loading="lazy">' +
      '<div class="adend-tx"><b>' + (a.title || '') + '</b><i>' + (a.sub || '') + '</i>' +
      '<span>' + (a.btn || '了解详情') + ' ›</span></div>' +
      '<em class="adend-tag">推广</em>' + adX(a) + '</div>';
  }

  // 开奖页：最新一期卡片与「近期开奖」之间的细横条
  function adMid(pos) {
    var xs = adsAt(pos);
    if (!xs.length) return '';
    var a = xs[0];
    AD_STAT(a.id, 'imp');
    return '<div class="admid" onclick="AD_CLICK(\'' + a.id + '\')">' +
      '<em class="admid-tag">推广</em>' +
      '<div class="admid-tx"><b>' + (a.title || '') + '</b><i>' + (a.sub || '') + '</i></div>' +
      (a.img ? '<img class="admid-th" src="' + imgSrc(a.img) + '" alt="" loading="lazy">' : '') +
      adX(a) + '</div>';
  }

  // ------------------------------------------------ 弹窗广告（视觉组件，时机待定）
  // 每套弹窗一个主题：member 会员 / shake 摇奖 / diag 诊断
  var POP_ADS = {
    member: {
      tag: '推广', t1: '一期 10 注', t2: '存下来慢慢复盘',
      s: '走势 · 遗漏 · 模拟单 · 诊断<br>一个页面看完，不用来回跳',
      cta: '进入会员专区', go: 'member', mark: '10',
      note: '模拟单仅供对照，不涉及投注与兑奖'
    },
    shake: {
      tag: '推广', t1: '先摇一注', t2: '再慢慢挑',
      s: '32 红 16 蓝，本机随机出号<br>出完直接拿去诊断',
      cta: '去摇一把', go: 'shake', mark: '6+1',
      note: '随机出号，不与官方开奖数据混算'
    },
    tip: {
      tag: '推广', t1: '一个选号习惯', t2: '30 秒看懂',
      s: '不背公式，只看走势与遗漏<br>每天一条，攒出自己的手感',
      cta: '去看经验技巧', go: 'tips', mark: 'A+',
      note: '方法论内容，不荐号、不承诺收益'
    },
    diag: {
      tag: '推广', t1: '这注号码', t2: '先过一遍机器',
      s: '红蓝命中率 · 冷热结构 · 逐期比对<br>选号单先体检，再决定留不留',
      cta: '免费诊断', go: 'diag', mark: '✓',
      note: '只做结构对照，不代表中奖概率'
    }
  };

  // ---- 弹窗广告：后台「模板 + 列表」模式（config.pops.list）
  // 每条自带 投放端(plat) / 触发(trigger) / 频道(page) / 频率(freq)，互不影响；
  // 同屏只弹一个；会员可跳过；条目 id 即存储键，所以同一条不会重复打扰
  var POP_ADS = {
    member: {
      tag: '推广', t1: '一期 10 注', t2: '存下来慢慢复盘',
      s: '走势 · 遗漏 · 模拟单 · 诊断<br>一个页面看完，不用来回跳',
      cta: '进入会员专区', go: 'member', mark: '10',
      note: '模拟单仅供对照，不涉及投注与兑奖'
    },
    shake: {
      tag: '推广', t1: '先摇一注', t2: '再慢慢挑',
      s: '32 红 16 蓝，本机随机出号<br>出完直接拿去诊断',
      cta: '去摇一把', go: 'shake', mark: '6+1',
      note: '随机出号，不与官方开奖数据混算'
    },
    tip: {
      tag: '推广', t1: '一个选号习惯', t2: '30 秒看懂',
      s: '不背公式，只看走势与遗漏<br>每天一条，攒出自己的手感',
      cta: '去看经验技巧', go: 'tips', mark: 'A+',
      note: '方法论内容，不荐号、不承诺收益'
    },
    diag: {
      tag: '推广', t1: '这注号码', t2: '先过一遍机器',
      s: '红蓝命中率 · 冷热结构 · 逐期比对<br>选号单先体检，再决定留不留',
      cta: '免费诊断', go: 'diag', mark: '✓',
      note: '只做结构对照，不代表中奖概率'
    },
    generic: {
      tag: '推广', t1: '站点推荐', t2: '点开看看',
      s: '开奖、走势、技巧与彩市情报<br>按分类看，不打扰正文',
      cta: '去看看', go: '', mark: '荐',
      note: '内容由站点编辑整理，仅供查阅'
    }
  };

  function popArt(k) {
    if (k === 'member') {
      return '<svg class="pop-ic" viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round">' +
        '<path d="M10 34h28M12 34l-3-16 8.5 6L24 10l6.5 14 8.5-6-3 16" stroke-linecap="round"/>' +
        '<circle cx="24" cy="6.6" r="1.9" fill="#fff" stroke="none"/></svg>';
    }
    if (k === 'shake') {
      return '<div class="pop-balls"><i class="pb r1">09</i><i class="pb r2">22</i><i class="pb b1">05</i></div>';
    }
    if (k === 'tip') {
      return '<svg class="pop-ic" viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="1.6">' +
        '<path d="M24 8.4a9.6 9.6 0 00-5.6 17.4v3.4h11.2v-3.4A9.6 9.6 0 0024 8.4z" stroke-linejoin="round"/>' +
        '<path d="M19.4 33.6h9.2M20.6 37.4h6.8" stroke-linecap="round"/></svg>';
    }
    if (k === 'diag') {
      return '<svg class="pop-ic" viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="1.6">' +
        '<circle cx="21" cy="21" r="11"/><path d="M29 29l9 9" stroke-linecap="round"/>' +
        '<path d="M16.6 21.4l3.4 3.4 7-7.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    return '<svg class="pop-ic" viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round">' +
      '<rect x="10" y="12" width="28" height="24" rx="3"/><path d="M10 19h28M16 26h9M16 31h16" stroke-linecap="round"/></svg>';
  }

  // 当前设备属于哪一端：装到主屏幕算 app，手机/平板浏览器算 phone，其余算 pc
  function popPlat() {
    var app = false;
    try { app = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; } catch (e) { }
    if (app) return 'app';
    var ua = navigator.userAgent || '';
    return /Android|iPhone|iPod|iPad|Mobile|HarmonyOS|Mobile Safari/i.test(ua) ? 'phone' : 'pc';
  }

  // 后台配置成列表；只有旧版 4 套（config.pops.ads）时自动兼容成 4 条
  function popList() {
    var p = (CFG && CFG.pops) || {};
    if (p.list && p.list.length) return p.list;
    var out = [], ads = p.ads || {};
    Object.keys(ads).forEach(function (k) {
      var c = ads[k] || {};
      out.push({
        id: 'p_' + k, name: (POP_ADS[k] ? POP_ADS[k].t1 : k), style: k,
        on: c.on !== false, plat: ['phone', 'pc', 'app'],
        trigger: c.trigger || 'home_delay', delay: c.delay || 3,
        page: c.page || 'home', scroll: c.scroll || 60, freq: c.freq || 'week'
      });
    });
    return out;
  }
  function popItem(id) {
    var xs = popList();
    for (var i = 0; i < xs.length; i++) if (xs[i] && xs[i].id === id) return xs[i];
    return null;
  }
  function popMerge(c) {
    var base = POP_ADS[(c && c.style) || 'generic'] || POP_ADS.generic || {}, o = {}, p;
    for (p in base) o[p] = base[p];
    ['tag', 't1', 't2', 's', 'cta', 'note', 'mark'].forEach(function (f) { if (c && c[f]) o[f] = c[f]; });
    o.txt = (c && c.txt) || null;   // v634 文字层配置（底图擦字后由 HTML 画回）
    o.imgRaw = (c && c.imgRaw) || '';
    o.img = (c && c.img) || '';
    o.url = (c && c.url) || '';
    o.go = (c && c.go) || o.go;
    o.ip = (c && c.ip) || null;   // v635 人物贴层：{src, r, b, h, op}
    return o;
  }

  /* 整图卡上"真实按钮"：把烤在图里的按钮单独切出来，按同一坐标叠回去，
     这样按钮就是独立的 HTML 元素，可以自己发光、走光、按压 */
  /* v631：全部 24 张整图卡的胶囊都接上了光效。bbox 来源：
     5 张（hit/stat_blue/stat_red/new/pick）逐 1% RGB 扫描精调；
     19 张先用"最长高饱和段"粗定位、再对偏位的（miss_blue/ma_orange/dan_yellow/pick_yellow）
     用橙色通道、对 hot_white/line_red 用边界 RGB 复核，最后在浏览器里逐张比框验收。
     叠加层只覆盖胶囊这一小块，仍是同源取样（与原图逐像素重合、无第二层按钮），
     呼吸/扫光/外发光都只作用在这块区域，卡面完全不动。 */
  var PIC_BTN = {
    pop_hit:         { src: 'assets/pops/pop_hit.webp',               l: 16.2, t: 76.2, w: 66.6, h: 13.4 },
    pop_stat_blue:   { src: 'assets/pops/pop_stat_blue.webp',         l: 7.2, t: 77.7, w: 86.6, h: 16.1 },
    pop_stat_red:    { src: 'assets/pops/pop_stat_red.webp',          l: 7.7, t: 81.2, w: 85.1, h: 12.6 },
    pop_new:         { src: 'assets/pops/pop_new.webp',               l: 19.2, t: 82.2, w: 62.1, h: 15.6 },
    pop_pick:        { src: 'assets/pops/pop_pick.webp',              l: 6.2, t: 77.2, w: 87.6, h: 17.1 },
    pop_hot_flame:   { src: 'assets/pops/pop_hot_flame.webp',         l: 12.1, t: 83.9, w: 77.8, h: 11.4 },
    pop_hot_blue:    { src: 'assets/pops/pop_hot_blue.webp',          l: 12.1, t: 79.7, w: 75.7, h: 12.8 },
    pop_hot_white:   { src: 'assets/pops/pop_hot_white.webp',         l: 10.5, t: 78.8, w: 79.3, h: 13.4 },
    pop_hot_prize:   { src: 'assets/pops/pop_hot_prize.webp',         l: 19.4, t: 78.6, w: 60.8, h: 14.6 },
    pop_miss_star:   { src: 'assets/pops/pop_miss_star.webp',         l: 14.9, t: 83.2, w: 70.7, h: 12.2 },
    pop_miss_white:  { src: 'assets/pops/pop_miss_white.webp',        l: 11.6, t: 79.7, w: 76.6, h: 12.8 },
    pop_miss_blue:   { src: 'assets/pops/pop_miss_blue.webp',         l: 13.0, t: 82.5, w: 75.5, h: 10.8 },
    pop_ma_screen:   { src: 'assets/pops/pop_ma_screen.webp',         l: 11.8, t: 78.7, w: 77.0, h: 14.8 },
    pop_ma_glow:     { src: 'assets/pops/pop_ma_glow.webp',           l: 20.9, t: 77.4, w: 57.9, h: 15.0 },
    pop_ma_orange:   { src: 'assets/pops/pop_ma_orange.webp',         l: 5.5, t: 80.5, w: 89.0, h: 14.7 },
    pop_dan_yellow:  { src: 'assets/pops/pop_dan_yellow.webp',        l: 17.4, t: 81.2, w: 69.0, h: 12.8 },
    pop_dan_navy:    { src: 'assets/pops/pop_dan_navy.webp',          l: 11.8, t: 85.4, w: 76.3, h: 10.5 },
    pop_dist_green:  { src: 'assets/pops/pop_dist_green.webp',        l: 13.9, t: 83.6, w: 72.3, h: 12.3 },
    pop_board:       { src: 'assets/pops/pop_board.webp',             l: 15.5, t: 81.5, w: 69.8, h: 14.4 },
    pop_line_red:    { src: 'assets/pops/pop_line_red.webp',          l: 10.4, t: 81.8, w: 79.3, h: 13.4 },
    pop_pick_red:    { src: 'assets/pops/pop_pick_red.webp',          l: 6.8, t: 81.0, w: 84.9, h: 15.3 },
    pop_pick_yellow: { src: 'assets/pops/pop_pick_yellow.webp',       l: 16.3, t: 70.5, w: 68.2, h: 22.5 },
    pop_pick_purple: { src: 'assets/pops/pop_pick_purple.webp',       l: 16.0, t: 80.9, w: 67.9, h: 12.8 },
    pop_pick_gold:   { src: 'assets/pops/pop_pick_gold.webp',         l: 16.4, t: 81.1, w: 67.3, h: 12.5 }
  };
  /* v633 整图卡文字层：底图把字擦干净，文字用 HTML 画回来
     —— 位置/字号/颜色/描边都在 config 里，后台可改；数字类可绑 live 字段自动跟着开奖更新 */
  function picEsc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function picVal(pt) {
    var f = pt.f || '', live = LIVE || {}, v;
    if (f) v = (live[f] != null ? live[f] : (pt.dft != null ? pt.dft : ''));
    else v = (pt.t || '');
    return (pt.pre || '') + v + (pt.post || '');
  }
  function popPicTxt(a) {
    var L = a && a.txt, h = '', i, j, t, ps, an, st;
    if (!L || !L.length) return '';
    for (i = 0; i < L.length; i++) {
      t = L[i] || {};
      ps = (t.parts && t.parts.length) ? t.parts : [{ t: t.v || '' }];
      an = t.a === 'l' ? '0,-50%' : (t.a === 'r' ? '-100%,-50%' : '-50%,-50%');
      st = 'left:' + (t.x != null ? t.x : 50) + '%;top:' + (t.y != null ? t.y : 50) +
           '%;font-size:' + (t.fs || 5) + 'cqw;' +
           'transform:translate(' + an + ')' + (t.rt ? ' rotate(' + t.rt + 'deg)' : '') +
           (t.sk ? ' skewX(' + t.sk + 'deg)' : '') +
           (t.sx ? ' scaleX(' + t.sx + ')' : '') + ';' +
           (t.wt ? 'font-weight:' + t.wt + ';' : '') +
           (t.lh ? 'line-height:' + t.lh + ';' : '') +
           (t.ls ? 'letter-spacing:' + t.ls + 'cqw;' : '') +
           (t.sh ? 'text-shadow:' + t.sh + ';' : '') +
           (t.st ? '-webkit-text-stroke:' + String(t.st).replace('|', 'cqw ') + ';' : '');
      h += '<div class="pic-t" style="' + st + '">';
      for (j = 0; j < ps.length; j++) {
        var p = ps[j] || {}, v = picVal(p);
        if (v === '') continue;
        var ps2 = (p.c ? 'color:' + p.c + ';' : '') +
          (p.fs ? 'font-size:' + p.fs + 'cqw;' : '') +
          (p.st ? '-webkit-text-stroke:' + String(p.st).replace('|', 'cqw ') + ';' : '');
        h += '<span' + (ps2 ? ' style="' + ps2 + '"' : '') + '>' + picEsc(v) + '</span>';
      }
      h += '</div>';
    }
    return '<div class="pic-txts">' + h + '</div>';
  }
  function popPicBtn(src) {
    var n = String(src || '').split('/').pop().replace(/\.[a-z0-9]+$/i, '').replace(/_blank$/, ''),
        b = PIC_BTN[n];
    if (!b) return '';
    var ix = (b.l / b.w * 100).toFixed(3), iy = (b.t / b.h * 100).toFixed(3),
        iw = (10000 / b.w).toFixed(3), ih = (10000 / b.h).toFixed(3);
    return '<span class="pic-cta" style="left:' + b.l + '%;top:' + b.t + '%;width:' + b.w + '%;height:' + b.h + '%">' +
      '<img class="pic-cta-img" src="' + imgSrc(b.src) + '" alt="" style="left:-' + ix + '%;top:-' + iy +
      '%;width:' + iw + '%;height:' + ih + '%"></span>';
  }

  /* 弹窗曝光/点击埋点：进后台的「投放统计」，id 前缀 pop: 与老广告位区分开 */
  var POP_PREVIEW = /[?&]pop=/.test(location.search);
  var POP_CUR = '', POP_CLICKED = false;
  function popStat(id, ev) {
    if (POP_PREVIEW || !id) return;
    try {
      var body = JSON.stringify({ id: 'pop:' + id, ev: ev });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/ads/stat', new Blob([body], { type: 'application/json' }));
      } else {
        fetch('/api/ads/stat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                                 body: body, keepalive: true }).catch(function () { });
      }
    } catch (e) { }
  }

  /* 弹窗打开期间：下一层完全不可滚动、不可用手势拖动（双保险） */
  var POP_LOCK_Y = 0, POP_SCROLL_BLOCKED = false;
  function popBlockScroll(e) {
    var t = e.target, allow = false;
    while (t && t !== document.body && t.nodeType === 1) {
      if (t.classList && t.classList.contains('pop-scroll')) { allow = true; break; }
      t = t.parentNode;
    }
    if (!allow && e.cancelable) e.preventDefault();
  }
  function popBlockKeys(e) {
    var c = e.keyCode;
    if ((c >= 32 && c <= 40) || c === 44 || c === 45 || c === 46) {
      if (e.cancelable) e.preventDefault();
    }
  }
  function popLock() {
    if (POP_SCROLL_BLOCKED) return;
    POP_LOCK_Y = window.scrollY || document.documentElement.scrollTop || 0;
    document.body.style.top = (-POP_LOCK_Y) + 'px';
    document.body.classList.add('pop-lock');
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    window.addEventListener('touchmove', popBlockScroll, { passive: false, capture: true });
    window.addEventListener('wheel', popBlockScroll, { passive: false, capture: true });
    window.addEventListener('keydown', popBlockKeys, true);
    POP_SCROLL_BLOCKED = true;
  }
  function popUnlock() {
    if (!POP_SCROLL_BLOCKED) return;
    document.body.classList.remove('pop-lock');
    document.body.style.top = '';
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
    window.removeEventListener('touchmove', popBlockScroll, { capture: true });
    window.removeEventListener('wheel', popBlockScroll, { capture: true });
    window.removeEventListener('keydown', popBlockKeys, true);
    POP_SCROLL_BLOCKED = false;
    if (POP_LOCK_Y) window.scrollTo(0, POP_LOCK_Y);
    POP_LOCK_Y = 0;
  }

  window.POP_SHOW = function (id) {
    var c = popItem(id) || { id: id, style: id };
    var a = popMerge(c);
    POP_HIDE();
    popLock();
    POP_CUR = c.id; POP_CLICKED = false;
    var el = document.createElement('div');
    el.className = 'pops pop-' + (c.style || 'generic');
    el.id = 'popLayer';
    el.onclick = function (e) { if (e.target === el) POP_HIDE(); };
    if (c.style === 'pic' && a.img) {
      var ipHtml = '';
      if (a.ip && a.ip.src) {
        ipHtml = '<img class="pic-ip" src="' + imgSrc(a.ip.src) + '" alt="" style="' +
          'right:' + (a.ip.r == null ? 0 : a.ip.r) + '%;' +
          'bottom:' + (a.ip.b == null ? 0 : a.ip.b) + '%;' +
          'height:' + (a.ip.h == null ? 40 : a.ip.h) + '%;' +
          (a.ip.op == null ? '' : 'opacity:' + a.ip.op + ';') + '">';
      }
      el.innerHTML =
        '<div class="popc popc-pic">' +
        '<button class="pic-card" onclick="POP_CTA(\'' + c.id + '\',event)">' +
        '<img src="' + imgSrc(a.img) + '" alt="' + (a.t1 || '推广') + '">' +
        popPicTxt(a) + popPicBtn(a.img) + ipHtml + '</button>' +
        '<button class="pop-x" onclick="POP_HIDE(event)">×</button></div>';
      document.body.appendChild(el);
      popStat(c.id, 'imp');
      requestAnimationFrame(function () { el.classList.add('on'); });
      return;
    }
    el.innerHTML =
      '<div class="popc">' +
      '<span class="pop-mark">' + (a.mark || '›') + '</span>' +
      '<div class="pop-top"><em class="pop-tag">' + (a.tag || '推广') + '</em>' +
      '<span class="pop-brand">小彩主 · 数据资讯</span></div>' +
      (a.img ? '<div class="pop-adimg-w"><img class="pop-adimg" src="' + imgSrc(a.img) + '" alt=""></div>'
             : '<div class="pop-art">' + popArt(c.style) + '</div>') +
      '<div class="pop-tx"><b>' + a.t1 + '</b><b class="alt">' + a.t2 + '</b>' +
      '<i>' + a.s + '</i></div>' +
      '<button class="pop-cta" onclick="POP_CTA(\'' + c.id + '\',event)">' + (a.cta || '了解详情') + ' <s>›</s></button>' +
      '<div class="pop-note">' + (a.note || '') + '</div>' +
      '<button class="pop-x" onclick="POP_HIDE(event)">×</button>' +
      '</div>';
    document.body.appendChild(el);
    popStat(c.id, 'imp');
    requestAnimationFrame(function () { el.classList.add('on'); });
  };
  window.POP_HIDE = function (e) {
    if (e && e.stopPropagation) e.stopPropagation();
    var el = document.getElementById('popLayer');
    if (!el) { popUnlock(); return; }
    if (POP_CUR && !POP_CLICKED) popStat(POP_CUR, 'close');   // 点 × / 点遮罩 / 被下一条顶掉都算关闭
    POP_CUR = '';
    el.classList.remove('on');
    popUnlock();
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 180);
  };
  window.POP_CTA = function (id, e) {
    if (e && e.stopPropagation) e.stopPropagation();
    var c = popItem(id) || { style: id };
    var a = popMerge(c);
    POP_CLICKED = true;
    POP_HIDE();
    popStat(id, 'click');
    if (a.url) { try { window.open(a.url, '_blank'); return; } catch (err) { } }
    if (a.go) GO(a.go);
    // 点过之后把 ?pop= 从地址栏去掉，免得刷新又弹一次
    try {
      if (/[?&]pop=/.test(location.search)) {
        var q = location.search.replace(/[?&]pop=[^&]*/g, '').replace(/^&/, '?');
        history.replaceState(null, '', location.pathname + (q || '') + location.hash);
      }
    } catch (err) { }
  };

  var POP_BOOTED = false, POP_LAST_TAB = '';
  var POP_PAGES_OK = ['home', 'draw', 'rec', 'tools', 'mine', 'news', 'tips'];

  function popGet(id) {
    try { return localStorage.getItem('ssq_pop_' + id) || ''; } catch (e) { return ''; }
  }
  function popSet(id) {
    try { localStorage.setItem('ssq_pop_' + id, String(Date.now())); } catch (e) { }
  }
  function popSession(id) {
    try { return !!sessionStorage.getItem('ssq_pops_' + id); } catch (e) { return false; }
  }
  function popSessionSet(id) {
    try { sessionStorage.setItem('ssq_pops_' + id, '1'); } catch (e) { }
  }
  function popVip() {
    try { return (typeof vipActive === 'function') && vipActive(); } catch (e) { return false; }
  }

  // 频率：session 本次打开一次 / day 每天一次 / week 七天一次 / month 三十天一次 / always 每次都弹
  function popFreqOk(id, c) {
    if (popSession(id)) return false;
    var f = c.freq || 'week', last = parseInt(popGet(id) || '0', 10) || 0;
    if (f === 'day') return Date.now() - last >= 864e5;
    if (f === 'week') return Date.now() - last >= 7 * 864e5;
    if (f === 'month') return Date.now() - last >= 30 * 864e5;
    return true;
  }

  // 同一频道多条弹窗时的展示策略（config.pops.pick.mode）
  // queue 都弹（撞车就补弹一次）/ order 只弹排序最靠前那条 / random 随机一条 / rotate 按顺序轮流
  var POP_PICKED = {};
  function popPickMode() {
    var p = (CFG && CFG.pops && CFG.pops.pick) || {};
    return p.mode || 'queue';
  }
  function popPageOf(c) { return (c && c.trigger === 'page') ? (c.page || 'home') : 'home'; }
  function popPickFor(page) {
    if (POP_PICKED[page] !== undefined) return POP_PICKED[page];
    var cands = popList().filter(function (c) {
      if (!nfOn('sys')) return false;
      if (!c || c.on === false || c.trigger === 'off') return false;
      var pl = c.plat || ['phone', 'pc', 'app'];
      if (pl.indexOf(popPlat()) < 0) return false;
      if (popPageOf(c) !== page) return false;
      return popFreqOk(c.id, c);
    });
    var id = '';
    if (cands.length) {
      var m = popPickMode();
      if (m === 'random') {
        id = cands[Math.floor(Math.random() * cands.length)].id;
      } else if (m === 'rotate') {
        var rk = 'ssq_pop_rot_' + page, n = 0;
        try { n = parseInt(localStorage.getItem(rk) || '0', 10) || 0; } catch (e) { }
        id = cands[n % cands.length].id;
        try { localStorage.setItem(rk, String(n + 1)); } catch (e) { }
      } else {
        id = cands[0].id;
      }
    }
    POP_PICKED[page] = id;
    return id;
  }

  window.POP_TRY = function (id, noRetry) {
    var c = popItem(id);
    if (!c || c.on === false || c.trigger === 'off') return false;
    var pl = c.plat || ['phone', 'pc', 'app'];
    if (pl.indexOf(popPlat()) < 0) return false;
    var md = popPickMode();
    if (md !== 'queue' && popPickFor(popPageOf(c)) !== id) return false;
    if (document.getElementById('popLayer')) { if (!noRetry) popRetryLater(id); return false; }
    if ((CFG.pops.vipSkip !== false) && popVip()) return false;
    if (!popFreqOk(id, c)) return false;
    popSet(id); popSessionSet(id); POP_SHOW(id);
    return true;
  };

  // 开屏期间不弹（否则弹窗曝光记在开屏后面，用户没看见）；开屏关掉后再按 delay 计时
  function popByHomeDelay() {
    var t0 = Date.now();
    function go() {
      popList().forEach(function (c) {
        if (!c || c.on === false || c.trigger !== 'home_delay') return;
        var sec = Math.max(1, parseInt(c.delay || 3, 10));
        var id = c.id;
        setTimeout(function () { if (state.tab === 'home') POP_TRY(id); }, sec * 1000);
      });
    }
    function waitSplash() {
      var sp = document.getElementById('splash');
      if (sp && Date.now() - t0 < 25000) { setTimeout(waitSplash, 300); return; }
      go();
    }
    waitSplash();
  }
  // 同一次会话里多条弹窗撞车时，被挡住的那条补一次机会（只补 1 次），避免白白丢曝光
  function popRetryLater(id, n) {
    n = n || 0;
    if (n >= 1) return;
    setTimeout(function () {
      if (document.getElementById('popLayer')) { popRetryLater(id, n + 1); return; }
      POP_TRY(id, true);
    }, 6000);
  }

  function popOnScroll() {
    if (state.tab !== 'home') return;
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    if (max <= 0) return;
    var pct = (window.scrollY || doc.scrollTop || 0) / max * 100;
    popList().forEach(function (c) {
      if (!c || c.on === false || c.trigger !== 'scroll') return;
      if (pct >= Math.min(95, Math.max(10, parseInt(c.scroll || 60, 10)))) POP_TRY(c.id);
    });
  }

  function popOnTab() {
    popList().forEach(function (c) {
      if (!c || c.on === false || c.trigger !== 'page') return;
      if ((c.page || 'home') === state.tab) POP_TRY(c.id);
    });
  }

  // 每次 render 都会走：首次接管时挂监听，之后只比对 tab 变化
  function popEngine() {
    if (!POP_BOOTED) {
      if (!(CFG && CFG.pops)) return;
      POP_BOOTED = true;
      POP_LAST_TAB = state.tab;
      window.addEventListener('scroll', popOnScroll, { passive: true });
      popByHomeDelay();
      return;
    }
    if (POP_LAST_TAB !== state.tab) {
      POP_LAST_TAB = state.tab;
      popOnTab();
    }
  }
  // 预览用：index.html?pop=<条目id>（也兼容 ?pop=member 这类模板名），只弹一次、不计频率
  (function () {
    var m = (location.search.match(/[?&]pop=([\w-]+)/) || [])[1];
    if (!m) return;
    var once = function () {
      var n = 0, t = setInterval(function () {
        n++;
        if (popList().length || n > 24) { clearInterval(t); POP_SHOW(m); }
      }, 150);
    };
    if (document.readyState === 'complete' || document.readyState === 'interactive') once();
    else window.addEventListener('load', once);
  })();

  // 深链：index.html?go=member / ?go=simpick / ?go=draw:2026137
  // 用途：电脑版弹窗、分享出去的短链可以直接落到某个模块或工具，而不是只能回首页
  (function () {
    var g = (location.search.match(/[?&]go=([\w:.\-]+)/) || [])[1];
    if (!g) return;
    var run = function () { try { window.GO(decodeURIComponent(g)); } catch (e) { } };
    var n = 0, t = setInterval(function () {
      n++;
      if (document.querySelector('.tabbar') || n > 20) { clearInterval(t); run(); }
    }, 150);
  })();

  function startTicker() {
    if (tvTimer) { clearInterval(tvTimer); tvTimer = null; }
    var list = document.getElementById('tvList');
    if (!list) return;
    // v1051：页面栈复用后，同一棵 #tvList 会被反复喂进这个函数。它结尾要补一条克隆
    // 来做无缝滚动，补之前必须先把上次补的那条摘掉，否则每回来一次就多一条。
    // （以前每次 render 都是整页重建，#tvList 永远是新的，所以这个累积一直没暴露。）
    var _dup = list.querySelectorAll('.tv-dup');
    for (var _di = 0; _di < _dup.length; _di++) {
      if (_dup[_di].parentNode) _dup[_di].parentNode.removeChild(_dup[_di]);
    }
    if (list.children.length < 2) return;
    var n = list.children.length, i = 0;
    var hgt = Math.round(list.children[0].getBoundingClientRect().height) || 17;
    var _cp = list.children[0].cloneNode(true);
    _cp.className += ' tv-dup';
    list.appendChild(_cp);
    tvTimer = setInterval(function () {
      i++;
      list.style.transition = 'transform .42s cubic-bezier(.25,.8,.25,1)';
      list.style.transform = 'translateY(' + (-i * hgt) + 'px)';
      if (i >= n) {
        setTimeout(function () {
          list.style.transition = 'none';
          list.style.transform = 'translateY(0)';
          i = 0;
        }, 470);
      }
    }, 2600);
  }

  function liveCards() {
    var h = '';
    D.all.slice(-3).reverse().forEach(function (d, i) {
      var reds = d[2], sum = reds.reduce(function (a, b) { return a + b; }, 0), span = reds[5] - reds[0];
      var md = d[1].slice(5).replace('-', '/');
      var pr = POOL[d[0]] && POOL[d[0]].pool;
      h += '<div class="lcard' + (i === 0 ? ' latest' : '') + '" onclick="OPEN_DRAW(\'' + d[0] + '\')">' +
        '<div class="lh"><b>双色球</b><span class="lissue">' + d[0] + '期</span>' +
        '<span class="ldate">' + md + ' ' + weekOf(d[1]) + '</span>' +
        '<button class="lgo lvb" onclick="event.stopPropagation();LIVE.open(\'' + d[0] + '\',\'' + d[1] + '\')">' +
        '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>回放</button></div>' +
        '<span class="lhr"></span>' +
        '<div class="lballs">' + reds.map(function (n) { return ball(n, false, 'sm'); }).join('') +
        '<span class="sep"></span>' + ball(d[3], true, 'sm') + '</div>' +
        '<div class="lmeta">' + (pr
          ? '奖池 <b>' + money(pr) + '</b><span class="lvbar"></span>每周二、四、日 21:15 开奖'
          : '和值 <b>' + sum + '</b><span class="lvbar"></span>跨度 <b>' + span + '</b>' +
            '<span class="lvbar"></span>周二·四·日 21:15 开奖') +
        '</div>' +
        '<span class="chev">›</span>' +
        '</div>';
    });
    return h;
  }

  function stripCard(d, latest) {
    var reds = d[2], sum = reds.reduce(function (a, b) { return a + b; }, 0);
    var span = reds[5] - reds[0];
    return '<div class="scard' + (latest ? ' latest' : '') + '">' +
      '<div class="sh"><b>双色球 ' + d[0] + '</b><span>' + (latest ? '<i class="dotr"></i>最新' : d[1].slice(5)) + '</span></div>' +
      '<div class="sb">' + reds.map(function (n) { return ball(n, false, 'xs'); }).join('') +
      ball(d[3], true, 'xs') + '</div>' +
      '<div class="sm">和值 <b>' + sum + '</b> ｜ 跨度 <b>' + span + '</b> ｜ AC <b>' + acOf(reds) + '</b></div>' +
      '</div>';
  }

  // ------------------------------------------------ 我的
  // ------------------------------------------------ 开奖页
  // 单期卡片（参考第三方开奖列表：期号+回放 / 号码 / 一等奖·奖池）
  function drawCard(d) {
    var code = d[0], det = detailOf(code), g1 = null;
    ((det && det.grades) || []).forEach(function (g) { if (g.t === 1) g1 = g; });
    var pool = (det && det.pool) || (POOL[code] && POOL[code].pool);
    var dt = d[1] || '', md = dt.slice(5).replace('-', '/');
    var week = weekOf(dt) || '';
    var h = '<div class="dcard" onclick="OPEN_DRAW(\'' + code + '\')">' +
      '<div class="dc-hd"><span class="dc-t">双色球 <b>' + code + '</b> 期</span>' +
      '<span class="dc-d">' + md + ' ' + week + '</span>' +
      '<button class="dd-rp" onclick="event.stopPropagation();LIVE.open(\'' + code + '\',\'' + dt + '\')">' +
      replSvg() + '视频回放</button></div>' +
      '<div class="dc-balls">' + d[2].map(function (n) { return ball(n, false, ''); }).join('') +
      '<span class="sep"></span>' + ball(d[3], true, '') +
      '<span class="dc-arr">›</span></div>';
    if (g1) {
      h += '<div class="dc-prize">一等奖：<b>' + comma(g1.n) + '</b> 注<b>' + money(g1.m) + '</b></div>';
    }
    if (pool) {
      h += '<div class="dc-pool">奖池：<b>' + money(pool) + '</b><i>每周二、四、日开奖</i></div>';
    }
    h += '</div>';
    return h;
  }
  window.DC_TOP = function () {
    var el = document.getElementById('dcTop');
    if (el) el.scrollIntoView({ block: 'start' });
  };

  function viewDraw() {
    var m = D.meta, last = D.all[D.all.length - 1];
    var reds = last[2], sum = reds.reduce(function (a, b) { return a + b; }, 0), span = reds[5] - reds[0];
    var h = '';
    // 2026-11-29 去掉顶部这行「最新开奖 …期 · 21:15 开奖」：下面那张卡已经写全了期号与日期
    // 倒计时置顶
    h += '<div class="cd" id="cdBox" style="margin-top:2px"></div>';
    h += '<div class="hero" style="margin-top:0">' +
      '<div class="hero-top"><div><div class="hero-issue">' + last[0] + '<span>期 · ' + last[1] + '</span></div></div>' +
      '<button class="dd-rp hero-rp" onclick="event.stopPropagation();LIVE.open(\'' + last[0] + '\',\'' + last[1] + '\')">' +
      replSvg() + '视频回放</button></div>' +
      '<div class="hero-balls">' + reds.map(function (n) { return ball(n, false, ''); }).join('') +
      '<span class="sep"></span>' + ball(last[3], true, '') + '</div>' +
      '<div class="hero-meta"><span>和值 <b>' + sum + '</b></span><span>跨度 <b>' + span + '</b></span>' +
      '<span>AC 值 <b>' + acOf(reds) + '</b></span>' +
      (POOL[last[0]] && POOL[last[0]].pool ? '<span>奖池 <b>' + money(POOL[last[0]].pool) + '</b></span>' : '') +
      (POOL[last[0]] && POOL[last[0]].sales ? '<span>销量 <b>' + money(POOL[last[0]].sales) + '</b></span>' : '') +
      '</div>' +
      // 快捷入口并进最新一期卡片（卡片内底部分隔行）
      '<div class="chips hero-chips">' +
      '<button class="pill pill-hot" onclick="OPEN_DRAW(\'' + last[0] + '\')">本期详情</button>' +
      '<button class="pill" onclick="GO(\'trend\')">走势图</button>' +
      '<button class="pill" onclick="GO(\'miss\')">遗漏分布</button>' +
      '<button class="pill" onclick="GO(\'shape\')">形态分布</button>' +
      '<button class="pill" onclick="GO(\'rec\')">本期 10 注</button></div>' +
      '</div>';
    h += adMid('drawTop');
    h += '<div class="sec-title sec-mid" id="dcTop">近期开奖</div>' +
      '<div class="dc-wrap">';
    // 最新一期已经在上面的大卡里展示过，这里从倒数第二期开始，避免重复
    D.all.slice(-20, -1).reverse().forEach(function (d) {
      h += drawCard(d);
    });
    h += '</div>';
    h += '<div class="disclaim">开奖数据来自本地库（' + m.total + ' 期）。每周二 / 四 / 日 21:15 开奖，以官方公告为准。</div>';
    return h;
  }

  // ------------------------------------------------ 开奖详情（结合两版官方详情截图）
  var DD_GRADES = [
    { t: 1, n: '一等奖', c: '中6+1' },
    { t: 2, n: '二等奖', c: '中6+0' },
    { t: 3, n: '三等奖', c: '中5+1' },
    { t: 4, n: '四等奖', c: '中5+0 / 4+1' },
    { t: 5, n: '五等奖', c: '中4+0 / 3+1' },
    { t: 6, n: '六等奖', c: '中2+1 / 1+1 / 0+1' }
  ];

  function detailOf(code) {
    return (DETAIL.items && DETAIL.items[code]) || null;
  }

  function replSvg() {
    return '<span class="dd-rp-ic">↺</span>';
  }

  function viewDrawDetail(code) {
    // 从底部导航进来时，返回条指向「近 20 期」列表；从列表/首页点进来时退回上一页
    var backBar = state.ddNav
      ? '<button class="backbtn" onclick="GO(\'drawlist\')">&lt; 近 20 期</button>'
      : '<button class="backbtn" data-bk="开奖" onclick="BACK()">&lt; ' + backName('开奖') + '</button>';
    var d = null, i;
    for (i = D.all.length - 1; i >= 0; i--) if (D.all[i][0] === code) { d = D.all[i]; break; }
    var det = detailOf(code);
    if (!d && !det) {
      return '<div class="backbar">' + backBar + '<span>开奖详情</span></div>' +
        '<div class="card" style="padding:14px;font-size:calc(12px * var(--fss))">没有找到第 ' + code + ' 期的数据。</div>';
    }
    var reds = d ? d[2] : String(det.red || '').split(',').map(Number);
    var blue = d ? d[3] : parseInt(det.blue, 10);
    var dstr = d ? d[1] : String(det.date || '').slice(0, 10);
    var week = weekOf(dstr) || ('周' + ((det && det.week) || ''));
    var sum = reds.reduce(function (a, b) { return a + b; }, 0), span = reds[5] - reds[0];
    var pool = (det && det.pool) || (POOL[code] && POOL[code].pool);
    var sales = (det && det.sales) || (POOL[code] && POOL[code].sales);
    var add2 = det && det.add2;

    var h = '<div class="backbar">' + backBar + '<span>开奖详情</span></div>';

    // ① 头部：期号 / 日期 / 回放 / 号码 / 奖池·销量 / 快捷按钮
    h += '<div class="dd-hero">' +
      '<div class="dd-hd"><span class="dd-iss">第 ' + code + ' 期</span>' +
      '<span class="dd-tag">双色球</span>' +
      '<span class="dd-date">' + dstr + ' ' + week + '</span>' +
      '<button class="dd-rp" onclick="LIVE.open(\'' + code + '\',\'' + dstr + '\')">' + replSvg() + '视频回放</button></div>' +
      '<div class="dd-balls">' + reds.map(function (n) { return ball(n, false, 'lg'); }).join('') +
      '<span class="sep"></span>' + ball(blue, true, 'lg') + '</div>' +
      '<div class="dd-stats">和值 <b>' + sum + '</b><span class="lvbar"></span>跨度 <b>' + span + '</b>' +
      '<span class="lvbar"></span>AC <b>' + acOf(reds) + '</b><span class="lvbar"></span>每周二、四、日 21:15 开奖</div>' +
      '<div class="dd-dash"></div>' +
      '<div class="dd-2col">' +
      '<div><span>奖池滚存</span><b>' + (pool ? money(pool) : '—') + '</b>' +
      (pool ? '<i>' + comma(pool) + ' 元</i>' : '') + '</div>' +
      '<div><span>本期销量</span><b>' + (sales ? money(sales) : '—') + '</b>' +
      (sales ? '<i>' + comma(sales) + ' 元</i>' : '') + '</div></div>' +
      (add2 ? '<div class="dd-extra">下期二等奖特别派奖金额 <b>' + comma(add2) + ' 元</b></div>' : '') +
      '<div class="dd-btns">' +
      '<button class="dd-b" onclick="GO(\'ticket\')">拍票查奖</button>' +
      '<button class="dd-b" onclick="GO(\'trend\')">走势图</button>' +
      '<button class="dd-b" onclick="GO(\'drawlist\')">往期开奖</button>' +
      '<button class="dd-b" onclick="GO(\'prob\')">AI 预测</button>' +
      '</div></div>';

    // ② 预测命中快讯
    var quick = '';
    if (D.review && D.review.period === code) {
      quick = '本期 ' + D.review.n + ' 注命中：最好 ' + D.review.bestRed + ' 红 · 平均 ' + D.review.avgRed.toFixed(2) + ' 红';
    } else {
      quick = '该期预测命中未存档，仅展示官方开奖与奖金明细';
    }
    h += '<div class="dd-quick"><span class="dd-quick-lab">预测快讯</span><span class="dd-quick-tx">' + quick + '</span></div>';
    h += '<div class="dd-note">- 开奖数据仅供参考，请以官方数据为准 -</div>';

    // ③ 奖金明细 / 中奖新闻
    var gmap = {};
    ((det && det.grades) || []).forEach(function (g) { gmap[g.t] = g; });
    var rows = DD_GRADES.map(function (G) {
      var g = gmap[G.t];
      return { n: G.n, c: G.c, cnt: g ? g.n : null, m: g ? g.m : null, spec: false };
    });
    if (det && det.z2add) rows.splice(2, 0, { n: '二等奖特别奖', c: '中6+0', cnt: det.z2add, m: det.m2add, spec: true });

    h += '<div class="dd-card">' +
      '<div class="dd-tabs">' +
      '<button class="' + (state.ddTab === 'prize' ? 'on' : '') + '" onclick="DD_TAB(\'prize\')">奖金明细</button>' +
      '<button class="' + (state.ddTab === 'news' ? 'on' : '') + '" onclick="DD_TAB(\'news\')">中奖新闻</button>' +
      '</div>';

    if (state.ddTab === 'prize') {
      var show = state.ddMore ? rows : rows.slice(0, 3);
      if (!det) {
        h += '<div style="padding:12px 0;font-size:calc(11px * var(--fss));color:var(--dim);line-height:1.7">' +
          '这一期奖金明细官方还没发布，通常开奖后几小时内补齐，稍后再看。</div>';
      } else {
        h += '<table class="dd-tbl"><thead><tr><th>奖项</th><th>中奖条件</th><th>注数</th><th>每注金额</th></tr></thead><tbody>';
        show.forEach(function (r) {
          h += '<tr' + (r.spec ? ' class="spec"' : '') + '><td>' + r.n + '</td><td>' + r.c + '</td>' +
            '<td>' + (r.cnt === null || r.cnt === undefined ? '—' : comma(r.cnt)) + '</td>' +
            '<td class="dd-m">' + (r.m === null || r.m === undefined ? '—' : comma(r.m)) + '</td></tr>';
        });
        h += '</tbody></table>';
        if (!state.ddMore && rows.length > 3) {
          h += '<button class="dd-more" onclick="DD_MORE()">展开更多 <i>⌄</i></button>';
        }
        if (det && det.content) {
          h += '<div class="dd-first"><b>🏆 一等奖中奖明细：</b>' +
            '<p>' + det.content + '</p></div>';
        }
      }
    } else {
      var first = gmap[1];
      // 本期相关的开奖公告/中奖报道（按标题里的期号匹配），有就列出来，没有回退到一等奖明细卡
      var rel = (NEWS.items || []).filter(function (x) {
        return x.cat === 'win' && String(x.t || '').indexOf(code) >= 0;
      }).slice(0, 4);
      if (rel.length) {
        h += '<div class="dd-news">' + rel.map(function (x, i) {
          return '<div class="dd-new-it' + (i ? '' : ' first') + '" onclick="NXP_OPEN(\'' + x.url + '\', \'开奖详情\')">' +
            '<b>' + x.t + '</b><div class="dd-new-mt"><em>' + (x.chip || '中奖') + '</em><i>' + (x.s || '') + '</i>' +
            '<i>' + String(x.date || '').slice(5) + '</i></div></div>';
        }).join('') + '</div>';
      } else {
        h += '<div class="dd-first">' +
          '<b>🏆 一等奖中奖明细</b>' +
          '<p>' + (det && det.content ? det.content : '官方暂未公布本期一等奖中奖地区') + '</p>' +
          (first ? '<p class="dd-first-sub">一等奖 ' + comma(first.n) + ' 注，单注 ' + comma(first.m) + ' 元；本期销量 ' + (sales ? money(sales) : '—') + '，奖池滚存 ' + (pool ? money(pool) : '—') + '。</p>' : '') +
          '</div>';
      }
      h += '<div class="dd-src">数据来自中国福彩网官方开奖接口（奖金明细、销量、奖池、派奖）。</div>';
    }
    h += '</div>';

    // ④ 奖金卡下方的次选广告位（drawBottom，默认关闭，后台打开即生效）
    h += adBanner('drawBottom');

    // ⑤ 助选工具
    h += '<div class="dd-asst"><div class="dd-asst-hd"><b>助选工具</b>' +
      '<button class="dd-asst-more" onclick="GO(\'tools\')">详解模式</button></div>' +
      '<div class="dd-asst-grid">' +
      '<button onclick="GO(\'diag\')">' + IC.search + '<span>号码诊断</span></button>' +
      '<button onclick="GO(\'follow\')">' + IC.follow + '<span>历史跟随</span></button>' +
      '<button onclick="GO(\'shrink\')">' + IC.funnel + '<span>缩水过滤</span></button>' +
      '<button onclick="GO(\'distsel\')">' + IC.grid + '<span>选号分布</span></button>' +
      '</div>' +
      '<button class="dd-asst-all" onclick="GO(\'tools\')">查看更多工具 <i>›</i></button></div>';

    h += '<div class="disclaim">第 ' + code + ' 期 · 每周二 / 四 / 日 21:15 开奖。奖金明细来自中国福彩网官方接口，以官方公告为准。</div>';
    return h;
  }

  // ------------------------------------------------ 图表工具页
  // v1171：返回胶囊上的页名跟「真实来路」走。BACK() 是退回上一页，写死「图表工具」会骗人
  //         —— 从首页点图标进来时，写「图表工具」但实际退回首页。
  var TOOL_LABEL = {
    ticket: '拍票查奖', trend: '走势图', quick: '快速查奖', pts: '我的积分', ptsd: '积分明细',
    nick: '修改昵称', kf: '专属客服', coupon: '免单券包', dan: '绕胆图', star: '彩迷推荐',
    agree: '协议与条款', member: '会员', live: '开奖直播', simpick: '模拟选号', calc: '奖金计算',
    news: '情报资讯', halo: '幻圆九转连环图', msq: '四阶完美幻方图', tips: '经验技巧',
    diag: '号码诊断', shrink: '缩水过滤', follow: '历史跟随', distsel: '选号分布',
    wheel: '旋转矩阵', tklist: '互动记录', chart: '图表', digit: '数字选号', shake: '模拟摇奖'
  };
  function backName(def) {
    var p = (NAV && NAV.length) ? NAV[NAV.length - 1] : null;
    if (!p) return def;
    if (p.tab === 'home') return '首页';
    if (p.tab === 'draw') return p.detail ? '开奖详情' : '开奖';
    if (p.tab === 'rec') return '推荐';
    if (p.tab === 'mine') return '我的';
    if (p.tab === 'tools') {
      if (p.comm) return '社区互动';
      if (!p.tool) return p.toolTab === 'tool' ? '工具箱' : '走势图';
      if (p.shakeList) return '选号单';
      // v1404：图表面板只会从目录进来，不可能从另一张图退回；来路若停在一张图上
      // （返回动画还没落定就点了下一张），按目录写，别把上一张图的标题贴在返回键上
      if (p.tool === 'chart' || p.tool === 'trend') return '走势图';
      return TOOL_LABEL[p.tool] || def;
    }
    return def;
  }
  // v1171：页面栈复用旧 DOM 时返回文字会过期，每帧渲染后按真实来路刷一遍
  function syncBackLabels() {
    var v = document.getElementById('view');
    if (!v) return;
    var bs = v.querySelectorAll('.backbtn[data-bk], .skc-back[data-bk]');
    for (var i = 0; i < bs.length; i++) {
      var b = bs[i], d = b.getAttribute('data-bk') || '';
      if (!d) continue;
      var t = '< ' + backName(d);
      if (b.textContent.replace(/\s+/g, ' ').trim() !== t.replace(/\s+/g, ' ').trim()) b.textContent = t;
    }
  }
  function backBar(title, from, right) {
    // v982：from 传 false 时不出返回按钮，只留标题（会员页用；左滑与底部页签仍可离开）
    var btn = (from === false) ? '' :
      '<button class="backbtn" data-bk="' + (from || '首页') + '" onclick="BACK()">&lt; ' + backName(from || '首页') + '</button>';
    return '<div class="backbar' + (from === false ? ' nobtn' : '') + '">' + btn + '<span>' + title + '</span>' + (right || '') + '</div>';
  }

  var CHARTS = {
    wx: '五行走势',
    sum: '和值走势',
    span: '跨度走势',
    '012': '三路组合',
    cons: '连号走势',
    tail: '尾数分布',
    head: '红球头尾',
    sumtail: '和尾走势',
    bluetail: '蓝球尾数',
    redfreq: '红球号码',
    hot: '冷热热点',
    // v1403：走势图目录对齐
    big: '大小走势',
    odd: '奇偶走势',
    prime: '红球质合',
    road: '红 012 路',
    zone: '区间走势',
    ac: 'AC 值走势',
    repeat: '重号走势',
    week: '开奖日走势',
    bmiss: '蓝球遗漏',
    summiss: '和值遗漏',
    dxmiss: '大小比遗漏',
    jomiss: '奇偶比遗漏',
    kdmiss: '跨度遗漏',
    zhmiss: '质合比遗漏'
  };

  // 逐期聚合：fn 返回一个 key 或 key 数组
  function aggDraw(fn) {
    var o = {};
    D.all.forEach(function (d) {
      var ks = fn(d);
      if (!Array.isArray(ks)) ks = [ks];
      for (var i = 0; i < ks.length; i++) {
        var k = String(ks[i]);
        o[k] = (o[k] || 0) + 1;
      }
    });
    return o;
  }

  function bars(o, opt) {
    opt = opt || {};
    var keys = Object.keys(o);
    if (opt.min) keys = keys.filter(function (k) { return o[k] >= opt.min; });
    keys.sort(opt.cmp || (opt.alpha ? function (a, b) { return a.localeCompare(b); } : function (a, b) { return parseFloat(a) - parseFloat(b); }));
    var max = 0;
    keys.forEach(function (k) { if (o[k] > max) max = o[k]; });
    var total = keys.reduce(function (s, k) { return s + o[k]; }, 0);
    var h = '';
    keys.forEach(function (k) {
      var w = max ? o[k] / max * 100 : 0;
      h += '<div class="bar-row"><span class="bar-l"' + (opt.lw ? ' style="width:' + opt.lw + 'px"' : '') + '>' + (opt.label ? opt.label(k) : k + (opt.suffix || '')) + '</span>' +
        '<div class="bar-track"><div class="bar-fill' + (opt.gray ? ' gray' : '') + '" style="width:' + Math.max(2, w).toFixed(1) + '%"></div></div>' +
        '<span class="bar-v">' + pct(o[k] / total) + '</span></div>';
    });
    return h;
  }

  function chartBody(k) {
    var st = D.stats, total = st.total;
    var h = '';

    if (k === 'hot') {
      var hN = Math.min(10, D.all.length), hW = D.all.slice(-hN);
      var hRf = {}, hBf = {};
      hW.forEach(function (d) {
        d[2].forEach(function (n) { hRf[n] = (hRf[n] || 0) + 1; });
        hBf[d[3]] = (hBf[d[3]] || 0) + 1;
      });
      var hMx = 0, hMn = 999;
      for (var hi = 1; hi <= 33; hi++) { var hv = hRf[hi] || 0; if (hv > hMx) hMx = hv; if (hv < hMn) hMn = hv; }
      h += '<div class="hint" style="margin-bottom:8px">近 ' + hN + ' 期红球出现次数，颜色越深出现越多（每期 6 个号，理论均值 ' +
        (hN * 6 / 33).toFixed(1) + ' 次）</div>';
      h += '<div class="heat" style="grid-template-columns:repeat(6,1fr)">';
      for (var hj = 1; hj <= 33; hj++) {
        var hc = hRf[hj] || 0;
        var ha = hMx > hMn ? 0.05 + (hc - hMn) / (hMx - hMn) * 0.5 : 0.2;
        h += '<div class="hc" style="background:rgba(229,72,77,' + ha.toFixed(3) + ');border-color:rgba(229,72,77,' + (ha * .85).toFixed(3) + ')' + (ha > .33 ? ';color:#fff' : '') + '">' +
          '<b>' + pad(hj) + '</b><s>' + hc + ' 次</s></div>';
      }
      h += '</div><div class="legend"><span>热号只是近 ' + hN + ' 期出现多，不代表下一期更可能出</span><span>最多 ' +
        hMx + ' 次 · 最少 ' + (hMn === 999 ? 0 : hMn) + ' 次</span></div>';

      var hSeen = {}, hLast = D.all.length - 1;
      D.all.forEach(function (d, di) { d[2].forEach(function (n) { hSeen[n] = di; }); });
      var hOm = [];
      for (var hq = 1; hq <= 33; hq++) hOm.push({ n: hq, m: (hSeen[hq] === undefined) ? D.all.length : (hLast - hSeen[hq]) });
      hOm.sort(function (x, y) { return y.m - x.m || x.n - y.n; });
      var hTop = hOm[0].m || 1;
      h += '<div class="hint" style="margin:14px 0 8px">当前遗漏最久（红球，期数越大越久没出）</div>';
      hOm.slice(0, 8).forEach(function (o) {
        var hp = Math.max(3, o.m / hTop * 100);
        h += '<div class="bar-row"><span class="bar-l" style="width:34px">' + pad(o.n) + '</span>' +
          '<div class="bar-track"><div class="bar-fill gray" style="width:' + hp.toFixed(1) + '%"></div></div>' +
          '<span class="bar-v">' + o.m + ' 期</span></div>';
      });

      h += '<div class="hint" style="margin:14px 0 8px">近 ' + hN + ' 期蓝球（16 个号）</div>';
      var hBmx = 0;
      for (var hb = 1; hb <= 16; hb++) if ((hBf[hb] || 0) > hBmx) hBmx = hBf[hb];
      h += '<div class="heat" style="grid-template-columns:repeat(8,1fr)">';
      for (var hk = 1; hk <= 16; hk++) {
        var hbc = hBf[hk] || 0;
        var hba = hBmx ? 0.05 + hbc / hBmx * 0.45 : 0.1;
        h += '<div class="hc" style="background:rgba(59,110,240,' + hba.toFixed(3) + ');border-color:rgba(59,110,240,' + (hba * .85).toFixed(3) + ')' + (hba > .3 ? ';color:#fff' : '') + '">' +
          '<b>' + pad(hk) + '</b><s>' + hbc + ' 次</s></div>';
      }
      h += '</div>';
      return h;
    }

    if (k === 'redfreq') {
      var rf = aggDraw(function (d) { return d[2]; });
      var mx = 0, mn = 1e9;
      for (var i = 1; i <= 33; i++) { var v = rf[i] || 0; if (v > mx) mx = v; if (v < mn) mn = v; }
      h += '<div class="heat" style="grid-template-columns:repeat(6,1fr)">';
      for (var j = 1; j <= 33; j++) {
        var c = rf[j] || 0;
        var a = mx > mn ? 0.06 + (c - mn) / (mx - mn) * 0.46 : 0.2;
        h += '<div class="hc" style="background:rgba(229,72,77,' + a.toFixed(3) + ');border-color:rgba(229,72,77,' + (a * .85).toFixed(3) + ')' + (a > .3 ? ';color:#fff' : '') + '">' +
          '<b>' + pad(j) + '</b><s>' + c + ' 次</s></div>';
      }
      h += '</div><div class="legend"><span>颜色越深 = 全部历史里出现越多</span><span>最多 ' + mx + ' 次 · 最少 ' + mn + ' 次</span></div>';
      return h;
    }

    if (k === 'head') {
      var head = aggDraw(function (d) { return d[2][0]; });
      var tail = aggDraw(function (d) { return d[2][5]; });
      var hk = Object.keys(head).map(Number).sort(function (a, b) { return a - b; });
      var tk = Object.keys(tail).map(Number).sort(function (a, b) { return a - b; });
      var maxH = Math.max.apply(null, hk.map(function (x) { return head[x]; }));
      var maxT = Math.max.apply(null, tk.map(function (x) { return tail[x]; }));
      var sumH = hk.reduce(function (s, x) { return s + head[x]; }, 0);
      var sumT = tk.reduce(function (s, x) { return s + tail[x]; }, 0);
      var topH = hk.reduce(function (best, x) { return head[x] > head[best] ? x : best; }, hk[0]);
      var topT = tk.reduce(function (best, x) { return tail[x] > tail[best] ? x : best; }, tk[0]);
      h += '<div class="card-h" style="margin-top:2px"><h3>龙头 · 最小号</h3><span class="sub">最常开 ' + pad(topH) + '</span></div>';
      hk.forEach(function (x) {
        h += '<div class="bar-row"><span class="bar-l">' + pad(x) + '</span>' +
          '<div class="bar-track"><div class="bar-fill" style="width:' + Math.max(2, head[x] / maxH * 100).toFixed(1) + '%"></div></div>' +
          '<span class="bar-v">' + pct(head[x] / sumH) + '</span></div>';
      });
      h += '<div class="card-h" style="margin-top:18px"><h3>凤尾 · 最大号</h3><span class="sub">最常开 ' + pad(topT) + '</span></div>';
          tk.forEach(function (x) {
        h += '<div class="bar-row"><span class="bar-l">' + pad(x) + '</span>' +
          '<div class="bar-track"><div class="bar-fill blue" style="width:' + Math.max(2, tail[x] / maxT * 100).toFixed(1) + '%"></div></div>' +
          '<span class="bar-v">' + pct(tail[x] / sumT) + '</span></div>';
      });
      return h;
    }

    var o, opt;
    if (k === 'sum') {
      o = st.sumHist;
      opt = { lw: 54, min: 8, label: function (x) { return x + '–' + (+x + 9); } };
    }
    else if (k === 'span') {
      o = st.spanHist;
      opt = { lw: 54, gray: true, min: 5, label: function (x) { return x + '–' + (+x + 4); } };
    }
    else if (k === '012') {
      o = aggDraw(function (d) { var c = [0, 0, 0]; for (var i = 0; i < 6; i++) c[d[2][i] % 3]++; return c[0] + '-' + c[1] + '-' + c[2]; });
      opt = {
        lw: 52,
        cmp: function (a, b) {
          var pa = a.split('-'), pb = b.split('-');
          for (var i = 0; i < 3; i++) {
            var d = (+pb[i]) - (+pa[i]);
            if (d) return d;
          }
          return 0;
        }
      };
    }
    else if (k === 'cons') { o = aggDraw(function (d) { var p = 0; for (var i = 1; i < 6; i++) if (d[2][i] - d[2][i - 1] === 1) p++; return p; }); opt = { lw: 40 }; }
    else if (k === 'tail') { o = aggDraw(function (d) { return d[2].map(function (n) { return n % 10; }); }); opt = { lw: 40, suffix: ' 尾' }; }
    else if (k === 'sumtail') { o = aggDraw(function (d) { return d[2].reduce(function (a, b) { return a + b; }, 0) % 10; }); opt = { lw: 40 }; }
    else if (k === 'bluetail') { o = aggDraw(function (d) { return d[3] % 10; }); opt = { lw: 40 }; }
    else { return '<div class="hint">暂无该图表</div>'; }

    return bars(o, opt);
  }

  var CHART_DESC = {
    sum: '左边是开奖号码和和值，右边三块：和值区间分布（12 档）、和值形态（奇 / 偶 / 振幅）、和尾分布（0–9）。格内数字是遗漏期数。',
    span: '左边是开奖号码和跨度，中间把跨度 05–32 逐值排开（格内是遗漏期数），右边是跨度形态（奇 / 偶、大 / 小、质 / 合）与振幅。',
    ac: '左边是开奖号码、和值、跨度、连号、区间比、奇偶比和 AC 值，中间是 AC 值 0–10 的遗漏分布，右边是 AC 值的奇偶 / 大小 / 质合 / 012 路。',
    zone: '左边是开奖号码，中间把 6 个红球按三个区间拆开列出来，后面是一区 / 二区 / 三区各开出几个的遗漏分布（0–6），右边是三区比和奇偶比。格内数字是遗漏期数。',
    '012': '6 个红球按除以 3 的余数分三路，标签是 3 路个数组合（如 4-1-1）。',
    wx: '左边是开奖号码，右边按六个位置（红一–红六）各分金 / 木 / 水 / 火 / 土五列：命中的位置显示五行字牌，未命中显示遗漏期数，每个位置内把逐期命中的格子连成一条线。',
    cons: '每期相邻连号的对数，0 表示没有连号。',
    miss: '行是 33 个红球，一行看完这个号的循环周期、实出次数与理论次数、出现概率、平均 / 最大 / 历史最大遗漏、上期与本期遗漏、欲出机率、投资价值、回补机率、连出概率、最大连出次数与遗漏、当前连出遗漏与机率。',
    bmiss: '行是 16 个蓝球，同一套指标：循环周期 16、实出与理论次数、出现概率、各项遗漏、欲出机率 / 投资价值 / 回补机率与连出三项。',
    summiss: '行是和值 11 档（21–60 一直到 151–183），理论概率按每档号码组合数占比算，其余指标与红蓝球同口径。',
    dxmiss: '行是 7 种大小比（6:0 到 0:6，大 = 17–33、小 = 01–16），沿用蓝球遗漏那 17 列指标：循环周期、实出与理论次数、出现概率、各项遗漏、欲出机率 / 投资价值 / 回补机率与连出三项。',
    jomiss: '行是 7 种奇偶比（6:0 到 0:6，奇 = 17 个、偶 = 16 个），指标口径与蓝球遗漏一致。',
    kdmiss: '行是跨度 05–32 共 28 档（跨度 = 最大号 − 最小号），理论概率按组合数精算，指标口径与蓝球遗漏一致。',
    zhmiss: '行是 7 种质合比（6:0 到 0:6，质 = 01 02 03 05 07 11 13 17 19 23 29 31 共 12 个，合 21 个），指标口径与蓝球遗漏一致。',
    tail: '左边是开奖号码，中间把 33 个红球按个位尾数 0–9 分成十组排开（命中显示号码，未命中显示遗漏期数），右侧是本期尾数个数（2–6）及其分布。',
    sumtail: '左边是开奖号码、和值、和尾，中间是和尾分布（0–9）与和尾形态（奇 / 偶、大 / 小、质 / 合、0-1-2 路），右边是和尾振幅与和尾振幅走势（0–9）。格内数字是遗漏期数。',
    bluetail: '左边是开奖号码，中间是蓝球尾数 0–9 的遗漏分布（命中显示尾数球），右边是尾数属性分布：奇偶 / 大小 / 质合 / 012 路。',
    head: '左边是开奖号码，右边把 33 个红球按头号 01–11、中间号 12–22、尾号 23–33 三段排开，命中的号显示实心球，其余格是遗漏期数，六球连线看走向。',
    hot: '近 10 期红球与蓝球的出现次数，外加当前遗漏最久的号。',
    road: '左边是开奖号码，中间把 33 个红球按 0 / 1 / 2 路（除以 3 的余数）排开，格子里的数字是遗漏期数；右边是当期 012 路比、奇偶比、和值、跨度、AC 值。',
    prime: '左边是开奖号码，中间把红球分成质数区（01 02 03 05 07 11 / 13 17 19 23 29 31）和合数区（04–18 / 20–33）四段排开，格子里的数字是遗漏期数。'
  };

  // 图表结论预览：一句免费、一句会员；全部是历史统计回看，不做预测
  function _ckAvg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
  function _ckRange(a) { var lo = Math.min.apply(null, a), hi = Math.max.apply(null, a); return [lo, hi]; }
  function _ckShare(a, lo, hi) { return a.length ? Math.round(a.filter(function (x) { return x >= lo && x <= hi; }).length / a.length * 100) : 0; }
  function _ckTop(map, cnt) {
    return Object.keys(map).map(Number).sort(function (a, b) { return (map[b] || 0) - (map[a] || 0) || a - b; }).slice(0, cnt || 1);
  }
  function _ckMap(arr, fn) {
    var m = {};
    arr.forEach(function (x) { var k = fn(x); m[k] = (m[k] || 0) + 1; });
    return m;
  }
  function _ckSums(arr) {
    return arr.map(function (x) { return x[2][0] + x[2][1] + x[2][2] + x[2][3] + x[2][4] + x[2][5]; });
  }
  // v1403：分类走势的一句话结论（各类号数占比）
  function catInsightLine(k, arr, tag) {
    var sp = CAT_SPEC[k];
    if (!sp || !arr || !arr.length) return '';
    var n = sp.cols.length, c = [];
    for (var i = 0; i < n; i++) c.push(0);
    arr.forEach(function (x) {
      x[2].forEach(function (num) {
        for (var j = 0; j < n; j++) if (sp.cols[j].f(num)) c[j]++;
      });
    });
    var tot = arr.length * 6;
    return tag + sp.cols.map(function (col, i2) { return col.t + ' ' + Math.round(c[i2] / tot * 100) + '%'; }).join('、') + '。';
  }

  function chartInsight(k) {
    var A = (D && D.all) || [], N = Math.min(20, A.length), M = Math.min(100, A.length);
    if (N < 5) return null;
    var w = A.slice(-N), w2 = A.slice(-M);
    var s20 = _ckSums(w), s100 = _ckSums(w2), r20 = _ckRange(s20), r100 = _ckRange(s100);
    var a1 = Math.round(_ckAvg(s20)), a2 = Math.round(_ckAvg(s100));
    var sp20 = w.map(function (x) { return x[2][5] - x[2][0]; });
    var sp100 = w2.map(function (x) { return x[2][5] - x[2][0]; });
    function tailMap(arr) { return _ckMap(arr, function (x) { return x[2][5] % 10; }); }
    function headMap(arr) { return _ckMap(arr, function (x) { return Math.floor(x[2][0] / 10); }); }
    function blueTail(arr) { return _ckMap(arr, function (x) { return x[3] % 10; }); }
    function redFreq(arr) {
      var m = {};
      arr.forEach(function (x) { x[2].forEach(function (n) { m[n] = (m[n] || 0) + 1; }); });
      return m;
    }
    var t20 = tailMap(w), t100 = tailMap(w2);
    var h20 = headMap(w), h100 = headMap(w2);
    var bt20 = blueTail(w), bt100 = blueTail(w2);
    var rf20 = redFreq(w), rf100 = redFreq(w2);
    var f20 = _ckTop(rf20, 1)[0], f100 = _ckTop(rf100, 1)[0];
    var lowRf = Object.keys(rf20).map(Number).sort(function (a, b) { return rf20[a] - rf20[b] || a - b; })[0];
    var lowRf2 = Object.keys(rf100).map(Number).sort(function (a, b) { return rf100[a] - rf100[b] || a - b; })[0];
    var tTop = _ckTop(t20, 1)[0];
    var tailKeys = Object.keys(t20).map(Number);
    var tMin = tailKeys.sort(function (a, b) { return t20[a] - t20[b] || a - b; })[0];
    var btTop = _ckTop(bt20, 1)[0];
    function consRate(arr) {
      var c = 0;
      arr.forEach(function (x) {
        var reds = x[2];
        for (var i = 1; i < reds.length; i++) if (reds[i] - reds[i - 1] === 1) { c++; return; }
      });
      return Math.round(c / arr.length * 100);
    }
    function zoneAvg(arr) {
      var z = [0, 0, 0];
      arr.forEach(function (x) { x[2].forEach(function (n) { z[n <= 11 ? 0 : (n <= 22 ? 1 : 2)]++; }); });
      z.forEach(function (v, i) { z[i] = v / arr.length; });
      return z;
    }
    var z20 = zoneAvg(w), z100 = zoneAvg(w2);
    // 当前遗漏（红球）：只看最近 M 期，够用且不拖慢渲染
    var lastSeen = {}, missNum = 1, missNow = 0, maxMiss = 0, W2 = A.slice(-M);
    for (var i = 0; i < W2.length; i++) {
      W2[i][2].forEach(function (nn) { lastSeen[nn] = i; });
      for (var n = 1; n <= 33; n++) {
        var k2 = (lastSeen[n] === undefined) ? (i + 1) : (i - lastSeen[n]);
        if (k2 > maxMiss) maxMiss = k2;
      }
    }
    var lastIdx = W2.length - 1;
    for (var n3 = 1; n3 <= 33; n3++) {
      var mk = (lastSeen[n3] === undefined) ? W2.length : (lastIdx - lastSeen[n3]);
      if (mk > missNow) { missNow = mk; missNum = n3; }
    }
    var out;
    switch (k) {
      case 'sum':
        out = ['近 20 期和值在 ' + r20[0] + '–' + r20[1] + ' 之间，均值 ' + a1 + '，落在 90–120 中段的有 ' + _ckShare(s20, 90, 120) + '% 的期数。',
          '把窗口拉到 ' + M + ' 期，和值均值 ' + a2 + '、区间 ' + r100[0] + '–' + r100[1] + '，90–120 占 ' + _ckShare(s100, 90, 120) + '%。长期分布比短期更集中，短期的极端值不代表趋势。'];
        break;
      case 'span':
        out = ['近 20 期跨度 ' + _ckRange(sp20)[0] + '–' + _ckRange(sp20)[1] + '，均值 ' + Math.round(_ckAvg(sp20)) + '；跨度 ≥25 的占 ' + _ckShare(sp20, 25, 33) + '%。',
          M + ' 期里跨度均值 ' + Math.round(_ckAvg(sp100)) + '，≥25 的占 ' + _ckShare(sp100, 25, 33) + '%。跨度大小由号码分散程度决定，和遗漏没有因果关系。'];
        break;
      case '012':
        var m012_20 = [0, 0, 0], m012_100 = [0, 0, 0], tot20 = 0, tot100 = 0;
        w.forEach(function (x) { x[2].forEach(function (n) { m012_20[n % 3]++; tot20++; }); });
        w2.forEach(function (x) { x[2].forEach(function (n) { m012_100[n % 3]++; tot100++; }); });
        out = ['近 20 期三路占比：0 路 ' + Math.round(m012_20[0] / tot20 * 100) + '%、1 路 ' + Math.round(m012_20[1] / tot20 * 100) + '%、2 路 ' + Math.round(m012_20[2] / tot20 * 100) + '%。',
          M + ' 期里三路各占 ' + Math.round(m012_100[0] / tot100 * 100) + '% / ' + Math.round(m012_100[1] / tot100 * 100) + '% / ' + Math.round(m012_100[2] / tot100 * 100) + '%，短期偏多的一路会被时间拉回均值。'];
        break;
      case 'tail':
        var t100Top = _ckTop(t100, 1)[0];
        var t100Low = Object.keys(t100).map(Number).sort(function (a, b) { return t100[a] - t100[b] || a - b; })[0];
        out = ['近 20 期尾数 ' + tTop + ' 出现最多（' + t20[tTop] + ' 次），尾数 ' + tMin + ' 最少（' + (t20[tMin] || 0) + ' 次）。',
          '拉到 ' + M + ' 期，最热尾数 ' + t100Top + '（' + t100[t100Top] + ' 次）、最冷尾数 ' + t100Low + '（' + (t100[t100Low] || 0) + ' 次），冷热差距会随时间收窄。'];
        break;
      case 'wx':
        var wxc = [0, 0, 0, 0, 0], wxs = 0, wxi = 0, wq;
        w.slice(0, 20).forEach(function (d) { d[2].forEach(function (n) { wxc[wxIdx(n)]++; wxs++; }); });
        for (wq = 1; wq < 5; wq++) if (wxc[wq] > wxc[wxi]) wxi = wq;
        out = ['近 20 期 ' + wxs + ' 个红球里 ' + WX_TXT[wxi] + ' 号最多（' + wxc[wxi] + ' 个，占 ' +
          Math.round(wxc[wxi] / (wxs || 1) * 100) + '%）。',
          '五行号码池大小不一样：金 5 个、木 6 个、水 5 个、火 6 个、土 11 个，土号天然占三成三，' +
          M + ' 期里各行的占比只跟池子大小有关，不代表某个五行该补。'];
        break;
      case 'head':
        var segAvg = function (arr, lo, hi) {
          if (!arr.length) return '0';
          var s = 0;
          arr.forEach(function (d) {
            var c = 0;
            d[2].forEach(function (n) { if (n >= lo && n <= hi) c++; });
            s += c;
          });
          return (s / arr.length).toFixed(1);
        };
        out = ['近 20 期每期平均：头号 1–11 段 ' + segAvg(w.slice(0, 20), 1, 11) + ' 个、中间 12–22 段 ' +
          segAvg(w.slice(0, 20), 12, 22) + ' 个、尾号 23–33 段 ' + segAvg(w.slice(0, 20), 23, 33) + ' 个。',
          M + ' 期里三段平均 ' + segAvg(w, 1, 11) + ' / ' + segAvg(w, 12, 22) + ' / ' + segAvg(w, 23, 33) +
          '；号码落在哪一段只取决于大小，跟走势无关。'];
        break;
      case 'sumtail':
        var st20 = _ckMap(s20, function (x) { return x % 10; }), st100 = _ckMap(s100, function (x) { return x % 10; });
        out = ['近 20 期和值尾数 ' + _ckTop(st20, 1)[0] + ' 出现最多（' + st20[_ckTop(st20, 1)[0]] + ' 期）。',
          M + ' 期里和值尾数分布最密的是 ' + _ckTop(st100, 1)[0] + '（' + st100[_ckTop(st100, 1)[0]] + ' 期），10 个尾数长期接近均分。'];
        break;
      case 'bluetail':
        out = ['近 20 期蓝球尾数 ' + btTop + ' 出现最多（' + bt20[btTop] + ' 次）。',
          M + ' 期里蓝球尾数最热 ' + _ckTop(bt100, 1)[0] + '（' + bt100[_ckTop(bt100, 1)[0]] + ' 次）；蓝球只有 16 个号，尾数会重复，不代表某个尾数更该出。'];
        break;
      case 'redfreq':
        out = ['近 20 期 ' + f20 + ' 出现 ' + rf20[f20] + ' 次最多，' + lowRf + ' 只出现 ' + (rf20[lowRf] || 0) + ' 次。',
          M + ' 期里最热是 ' + f100 + '（' + rf100[f100] + ' 次），最冷是 ' + lowRf2 + '（' + (rf100[lowRf2] || 0) + ' 次）；号码冷热没有延续性，别把短期高频当规律。'];
        break;
      case 'cons':
        out = ['近 20 期有 ' + consRate(w) + '% 的期数出现过连号（相邻两号差 1）。',
          M + ' 期里连号出现率 ' + consRate(w2) + '%，约 ' + (100 - consRate(w2)) + '% 的期数没有连号；连号是随机组合的自然现象，不是信号。'];
        break;
      case 'hot':
        var hI10 = {}, hI5 = {};
        A.slice(-10).forEach(function (x) { x[2].forEach(function (n) { hI10[n] = (hI10[n] || 0) + 1; }); });
        A.slice(-5).forEach(function (x) { x[2].forEach(function (n) { hI5[n] = (hI5[n] || 0) + 1; }); });
        out = ['近 10 期最热的红球是 ' + _ckTop(hI10, 3).map(function (n) { return pad(n); }).join(' / ') + '；当前遗漏最久的是 ' +
          missNum + '（已 ' + missNow + ' 期未出）。',
          '近 5 期高频号是 ' + _ckTop(hI5, 3).map(function (n) { return pad(n); }).join(' / ') +
          '。冷热只是历史记录，每个号下一期概率都是 6/33，热号不会更热、冷号也不会“该出了”。'];
        break;
      case 'miss':
        out = ['当前遗漏最久的是 ' + missNum + '，已经 ' + missNow + ' 期没出。',
          '近 ' + M + ' 期里最长遗漏达到 ' + maxMiss + ' 期。遗漏长只说明过去没出，不等于“该出了”，每一期概率都一样。'];
        break;
      case 'trend':
        out = ['近 20 期平均每期一区 ' + z20[0].toFixed(1) + ' 个、二区 ' + z20[1].toFixed(1) + ' 个、三区 ' + z20[2].toFixed(1) + ' 个。',
          M + ' 期里三区均值 ' + z100[0].toFixed(1) + ' / ' + z100[1].toFixed(1) + ' / ' + z100[2].toFixed(1) + ' 个，三区各 11 个号，长期接近 2:2:2。'];
        break;
      case 'btrend':
        var big20 = w.filter(function (x) { return x[3] >= 9; }).length;
        var big100 = w2.filter(function (x) { return x[3] >= 9; }).length;
        out = ['近 20 期蓝球大号（9–16）' + big20 + ' 期、小号（1–8）' + (N - big20) + ' 期。',
          M + ' 期里大号占 ' + Math.round(big100 / M * 100) + '%、小号占 ' + Math.round((M - big100) / M * 100) + '%，长期接近各半。'];
        break;
      case 'big': case 'odd': case 'prime': case 'road': case 'zone':
        out = [catInsightLine(k, w, '近 20 期'), catInsightLine(k, w2, '近 ' + M + ' 期') +
          '号码在各类之间的比例长期接近自然分配，短期偏多不代表下一期会接着偏。'];
        break;
      case 'repeat':
        var rpN = 0, rpSum = 0;
        w.forEach(function (x, xi) { var pi = A.length - N + xi; if (pi > 0) { var same = repMap()[x[0]] || []; rpSum += same.length; if (same.length) rpN++; } });
        out = ['近 20 期里有 ' + rpN + ' 期出现重号（与上一期相同的号），平均每期 ' + (rpSum / N).toFixed(2) + ' 个。',
          '全部 ' + A.length + ' 期里，重号个数长期接近每期 1 个左右；没重号也不是“该补”，每期都是独立随机。'];
        break;
      case 'ac':
        var acArr = A.slice(-M).map(function (x) { return dAC(x); });
        var acAvg = acArr.reduce(function (x, y) { return x + y; }, 0) / acArr.length;
        out = ['近 20 期 AC 值平均 ' + (w.map(function (x) { return dAC(x); }).reduce(function (x, y) { return x + y; }, 0) / N).toFixed(1) +
          '，最近 ' + M + ' 期平均 ' + acAvg.toFixed(1) + '。',
          'AC 值反映 6 个号的分散程度，6–9 最常见；AC 高只说明差值多，不说明更容易中奖。'];
        break;
      case 'week':
        var wkW = (state.weekWd === 0 || state.weekWd === 4) ? state.weekWd : 2;
        var wdRows = trendRows().filter(function (x) { return wdOf(x) === wkW; });
        out = [WD_T[wkW] + '开奖的期次在近 ' + state.trendN + ' 期里有 ' + wdRows.length + ' 期，和值均值 ' +
          (wdRows.length ? Math.round(wdRows.map(dSum).reduce(function (x, y) { return x + y; }, 0) / wdRows.length) : 0) + '。',
          '双色球固定在周二、周四、周日开奖，抽号过程与开奖日是星期几无关；按开奖日切片只是换一个观察窗口。'];
        break;
      case 'bmiss':
        var bs2 = D.stats.bmiss, bTop = 0, bTopV = -1;
        for (var bi = 0; bi < 16; bi++) if ((bs2.cur[bi] || 0) > bTopV) { bTopV = bs2.cur[bi] || 0; bTop = bi + 1; }
        out = ['蓝球当前遗漏最久的是 ' + pad(bTop) + '，已 ' + bTopV + ' 期没出。',
          '16 个蓝球等概率，单个号平均 16 期出一次；遗漏超过 16 期很常见，最长遗漏不代表“快出了”。'];
        break;
      case 'summiss':
        var bMax = -1, bLo = 0, bHi = 0;
        for (var bi2 = 0; bi2 < SUMBAN.length; bi2++) {
          var bn2 = SUMBAN[bi2], lastI = -1;
          for (var zi = A.length - 1; zi >= 0; zi--) {
            var vv = dSum(A[zi]);
            if (vv >= bn2[0] && vv <= bn2[1]) { lastI = zi; break; }
          }
          var gapB = (lastI < 0) ? A.length : (A.length - 1 - lastI);
          if (gapB > bMax) { bMax = gapB; bLo = bn2[0]; bHi = bn2[1]; }
        }
        out = ['和值 ' + bLo + '–' + bHi + ' 这一档已经 ' + bMax + ' 期没出。',
          '和值在 21–183 之间，90–120 中段出现频率最高；某一档久未出现只是历史记录，下一期不受影响。'];
        break;
      case 'dxmiss': case 'jomiss': case 'kdmiss': case 'zhmiss':
        var MK4 = { dxmiss: 'dxb', jomiss: 'job', kdmiss: 'kdyl', zhmiss: 'zhb' }[k];
        var df4 = missDefs(MK4), mcur4 = [], zi4, xi4, g4, mxi = 0;
        for (xi4 = 0; xi4 < df4.defs.length; xi4++) {
          g4 = 0;
          for (zi4 = A.length - 1; zi4 >= 0; zi4--) { if (df4.defs[xi4].hit(A[zi4])) break; g4++; }
          mcur4.push(g4);
          if (g4 > mcur4[mxi]) mxi = xi4;
        }
        out = [df4.first + ' ' + df4.defs[mxi].t + ' 已经 ' + mcur4[mxi] + ' 期没出。',
          '这张表把 ' + df4.first + ' 的每一档按同一套遗漏指标摊开，理论概率由组合数算出；某一档久未出现只是历史记录，下一期不受影响。'];
        break;
      default:
        out = null;
    }
    return out;
  }

  function chartView(k) {
    var t = chartTitle(k);
    // v1403：新增的分类/数值走势表走新引擎；老图表前面补一段逐期数值，让它更像「走势」而不只是分布
    var body = NEW_CHART[k] ? newChartBody(k) : (seriesTable(k) + chartBody(k));
    var h = '<div class="card"><div class="card-h"><h3>' + t + '</h3><span class="sub">n=' + D.meta.total + '</span></div>' +
      (CHART_DESC[k] ? '<div class="hint" style="margin-bottom:10px">' + CHART_DESC[k] + '</div>' : '') +
      body + '</div>';
    // 结论预览：第 1 条免费，第 2 条会员
    var ins = null;
    try { ins = chartInsight(k); } catch (e) { ins = null; }
    if (ins) {
      var isVip = vipActive(), gi = (window.GROW_INFO ? window.GROW_INFO() : null), lvOk = gi && Number(gi.lvl) >= 3;
      h += '<div class="icard"><div class="icard-h"><b>这张图说明什么</b><span>历史统计 · 不做预测</span></div>' +
        '<div class="irow"><i>1</i><p>' + ins[0] + '</p></div>';
      if (isVip || lvOk) {
        h += '<div class="irow"><i>2</i><p>' + ins[1] + '</p></div>';
      } else {
        h += '<div class="irow ilock"><i>2</i><div class="imask"><p>' + ins[1] + '</p></div>' +
          '<button class="ibtn" onclick="EV(\'band_click\',\'insight\');MINE_MEMBER()">第 2 条要会员 ›</button></div>';
      }
      h += '<div class="icard-f">结论来自历史数据统计，与下一期开奖无关。</div></div>';
    }
    h += '<div class="disclaim">全部为历史开奖的统计回看，与下一期开奖无关，也不构成任何投注建议。</div>';
    return h;
  }

  /* ================= v1403：走势图目录对齐 —— 分类走势 / 数值走势 / 遗漏细分 ================= */
  // 走势图的横表用 flex 行拼：手机窄屏下不会被表格列宽撑出横向滚动
  function ctHead(lh, cols) {
    return '<div class="ct-h"><span class="ct-lh">' + lh + '</span>' +
      cols.map(function (t) { return '<i>' + t + '</i>'; }).join('') + '</div>';
  }
  function ctRow(lh, cells, alt) {
    return '<div class="ct-r' + (alt ? ' alt' : '') + '"><span class="ct-lh">' + lh + '</span>' + cells + '</div>';
  }
  function ctCell(v, cls) { return '<b class="' + (cls || '') + '">' + v + '</b>'; }

  var PRIME33 = { 2: 1, 3: 1, 5: 1, 7: 1, 11: 1, 13: 1, 17: 1, 19: 1, 23: 1, 29: 1, 31: 1 };
  var CAT_SPEC = {
    big: {
      hint: '1–16 为小、17–33 为大；格子里是当期落在该区间的红球个数',
      cols: [{ t: '小', f: function (n) { return n <= 16; } }, { t: '大', f: function (n) { return n >= 17; } }]
    },
    odd: {
      hint: '奇 / 偶：格子里是当期奇数、偶数红球的个数',
      cols: [{ t: '奇', f: function (n) { return n % 2 === 1; } }, { t: '偶', f: function (n) { return n % 2 === 0; } }]
    },
    prime: {
      hint: '质数 2/3/5/7/11/13/17/19/23/29/31，其余（含 1）按合数计',
      cols: [{ t: '质', f: function (n) { return !!PRIME33[n]; } }, { t: '合', f: function (n) { return !PRIME33[n]; } }]
    },
    road: {
      hint: '按除以 3 的余数分 0 路 / 1 路 / 2 路，格子里是当期每路的号数',
      cols: [
        { t: '0 路', f: function (n) { return n % 3 === 0; } },
        { t: '1 路', f: function (n) { return n % 3 === 1; } },
        { t: '2 路', f: function (n) { return n % 3 === 2; } }
      ]
    },
    zone: {
      hint: '一区 1–11、二区 12–22、三区 23–33；格子里是当期每区的号数',
      cols: [
        { t: '一区', f: function (n) { return n <= 11; } },
        { t: '二区', f: function (n) { return n >= 12 && n <= 22; } },
        { t: '三区', f: function (n) { return n >= 23; } }
      ]
    }
  };
  var NEW_CHART = { big: 1, odd: 1, prime: 1, road: 1, zone: 1, ac: 1, span: 1, tail: 1, miss: 1, repeat: 1, week: 1, bmiss: 1, summiss: 1, sum: 1, sumtail: 1, head: 1, bluetail: 1, wx: 1, dxmiss: 1, jomiss: 1, kdmiss: 1, zhmiss: 1 };

  function dSum(d) { var s = 0; for (var i = 0; i < d[2].length; i++) s += d[2][i]; return s; }
  function dSpan(d) { return Math.max.apply(null, d[2]) - Math.min.apply(null, d[2]); }
  function dAC(d) {
    var dif = {}, r = d[2].slice().sort(function (a, b) { return a - b; });
    for (var i = 0; i < r.length; i++) for (var j = i + 1; j < r.length; j++) dif[r[j] - r[i]] = 1;
    return Math.max(0, Object.keys(dif).length - (r.length - 1));
  }
  function dCons(d) { var c = 0; for (var i = 1; i < d[2].length; i++) if (d[2][i] - d[2][i - 1] === 1) c++; return c; }

  var REP_MAP = null;
  function repMap() {
    if (REP_MAP) return REP_MAP;
    REP_MAP = {};
    for (var i = 1; i < D.all.length; i++) {
      var a = D.all[i - 1][2], b = D.all[i][2], same = [];
      for (var j = 0; j < b.length; j++) if (a.indexOf(b[j]) >= 0) same.push(b[j]);
      REP_MAP[D.all[i][0]] = same;
    }
    return REP_MAP;
  }

  var SERIES = {
    sum: function (d) { return dSum(d); },
    span: function (d) { return dSpan(d); },
    sumtail: function (d) { return dSum(d) % 10; },
    ac: function (d) { return dAC(d); },
    cons: function (d) { return dCons(d); },
    repeat: function (d) { var same = repMap()[d[0]]; return same ? same.length : 0; }
  };
  var SERIES_T = { sum: '和值', span: '跨度', sumtail: '和值尾', ac: 'AC 值', cons: '连号对数', repeat: '重号个数' };
  var SPK = '▁▂▃▄▅▆▇█';
  function sparkRow(vals) {
    if (!vals || !vals.length) return '';
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), d = hi - lo || 1;
    return vals.map(function (v) {
      var i = Math.round((v - lo) / d * (SPK.length - 1));
      return '<i>' + SPK.charAt(i) + '</i>';
    }).join('');
  }

  // 逐期数值表：老图表（和值 / 跨度 / 和尾 / 连号 / 重号 / AC）前面补一段「走势」，后面照旧给分布
  function seriesTable(k) {
    var f = SERIES[k];
    if (!f) return '';
    var allRows = trendRows().slice(-40), total = allRows.length;
    if (total < 3) return '';
    var vals = allRows.map(f);
    var h = '<div class="hint" style="margin-bottom:6px">逐期' + SERIES_T[k] + '（最近 ' + total + ' 期）</div>' +
      '<div class="gridwrap">' + ctHead('期号', [SERIES_T[k], '近 10 均']);
    allRows.slice().reverse().forEach(function (d, ri) {
      var i = total - 1 - ri, v = vals[i];
      var seg = vals.slice(Math.max(0, i - 9), i + 1);
      var avg = seg.reduce(function (x, y) { return x + y; }, 0) / seg.length;
      h += ctRow(d[0], ctCell(v, 'v') + ctCell(Math.round(avg * 10) / 10, 'v dim2'), ri % 2 === 1);
    });
    h += '</div>';
    var last = vals.slice(-20);
    h += '<div class="spark-h"><span>近 ' + last.length + ' 期走势</span><em>' +
      Math.min.apply(null, last) + ' – ' + Math.max.apply(null, last) + '</em></div>' +
      '<div class="spark">' + sparkRow(last) + '</div>';
    return h;
  }

  // 分类走势表：每行一期，每列一个分类，格子是当期该分类的个数，末行给当前遗漏
  function catTrend(k) {
    var sp = CAT_SPEC[k];
    if (!sp) return '';
    var rows = trendRows(), cols = sp.cols, n = cols.length, total = rows.length;
    if (!total) return '';
    var cnt = rows.map(function (d) {
      var a = [];
      for (var i = 0; i < n; i++) a.push(0);
      for (var j = 0; j < d[2].length; j++) for (var i2 = 0; i2 < n; i2++) if (cols[i2].f(d[2][j])) a[i2]++;
      return a;
    });
    var miss = [], agg = [];
    for (var ci = 0; ci < n; ci++) {
      var lastHit = -1, sumv = 0;
      for (var r = total - 1; r >= 0; r--) { if (cnt[r][ci] > 0) { lastHit = r; break; } }
      miss.push(total - 1 - lastHit);
      for (var r2 = 0; r2 < total; r2++) sumv += cnt[r2][ci];
      agg.push(sumv);
    }
    var h = '<div class="hint" style="margin-bottom:8px">' + sp.hint + '（近 ' + total + ' 期）</div>' +
      '<div class="gridwrap">' + ctHead('期号', cols.map(function (c) { return c.t; }));
    rows.slice().reverse().forEach(function (d, ri) {
      var line = cnt[total - 1 - ri], cells = '';
      for (var q = 0; q < n; q++) cells += ctCell(line[q] || '·', line[q] ? 'on' : 'off');
      h += ctRow(d[0], cells, ri % 2 === 1);
    });
    var missCells = '';
    for (var m = 0; m < n; m++) missCells += ctCell(miss[m], 'miss' + (miss[m] >= 6 ? ' deep' : ''));
    h += ctRow('当前遗漏', missCells, false) + '</div>';
    var o = {};
    cols.forEach(function (c, i) { o[c.t] = agg[i]; });
    h += '<div class="sec-title" style="margin:14px 0 8px">近 ' + total + ' 期各分类号数占比</div>' + bars(o, { alpha: true });
    h += '<div class="legend"><span>每期 6 个红球，按分类统计个数</span><span>红球长期按号码个数比例分配</span></div>';
    return h;
  }

  // 重号走势：与上一期红球重复的号码
  function repeatBody() {
    var map = repMap(), rows = trendRows().slice(-60);
    var dist = {}, i;
    for (i = 0; i <= 6; i++) dist[i] = 0;
    D.all.forEach(function (d) { var same = map[d[0]] || []; dist[same.length] = (dist[same.length] || 0) + 1; });
    var noRep = 0;
    for (i = D.all.length - 1; i >= 1; i--) { if ((map[D.all[i][0]] || []).length > 0) break; noRep++; }
    var h = '<div class="hint" style="margin-bottom:8px">与上一期红球重复的号码（近 ' + rows.length + ' 期）</div>' +
      '<div class="gridwrap">' + ctHead('期号', ['个数', '重号']);
    rows.slice().reverse().forEach(function (d, ri) {
      var same = map[d[0]] || [];
      h += ctRow(d[0], ctCell(same.length, 'v') +
        ctCell(same.length ? same.map(function (n) { return pad(n); }).join(' ') : '—', 'v num'), ri % 2 === 1);
    });
    h += '</div>';
    h += '<div class="sec-title" style="margin:14px 0 8px">重号个数分布（全部 ' + D.all.length + ' 期）</div>' +
      bars(dist, { label: function (k) { return k + ' 个'; } });
    h += '<div class="legend"><span>当前已连续 ' + noRep + ' 期没有重号</span><span>号码是否重出只是历史记录</span></div>';
    return h;
  }

  function acBody() {
    var ac = (D.stats && D.stats.acHist) || {};
    return seriesTable('ac') +
      '<div class="sec-title" style="margin:14px 0 8px">AC 值分布</div>' + bars(ac, {}) +
      '<div class="legend"><span>AC = 6 个号两两差值种类数 − 5</span><span>6–9 为历史高频区</span></div>';
  }

  // 开奖日走势：按开奖日期筛出周二 / 周四 / 周日，再套红球走势表
  var WD_T = { 0: '周日', 2: '周二', 4: '周四' };
  function wdOf(d) {
    var p = String(d[1] || '').split('-');
    if (p.length < 3) return -1;
    return new Date(+p[0], +p[1] - 1, +p[2]).getDay();
  }
  function weekBody() {
    var w = state.weekWd;
    if (w !== 0 && w !== 2 && w !== 4) w = 2;
    var rows = trendRows().filter(function (d) { return wdOf(d) === w; });
    var h = '<div class="trend-tools">' + [2, 4, 0].map(function (x) {
      return '<button class="pill' + (w === x ? ' on' : '') + '" onclick="WK(' + x + ')">' + WD_T[x] + '走势</button>';
    }).join('') + '</div>';
    h += '<div class="trend-tools tp-row" style="margin-bottom:8px"><span class="tt-lab">期数</span>' +
      [30, 50, 100].map(function (x) {
        return '<button class="pill' + (state.trendN === x ? ' on' : '') + '" onclick="WKN(' + x + ')">近 ' + x + ' 期</button>';
      }).join('') + '</div>';
    h += '<div class="hint" style="margin:2px 0 8px">基本走势按开奖日筛出' + WD_T[w] + '：近 ' + state.trendN + ' 期里共 ' + rows.length + ' 期 · 格内遗漏仍按全量历史上的上一次开出算</div>';
    h += rows.length ? trendBase({ wd: w }) : '<div class="hint">这个开奖日在所选窗口里没有期次，换个开奖日看看。</div>';
    return h;
  }
  window.WK = function (x) { state.weekWd = x; render(); };
  window.WKN = function (n) {
    var cap = state.trendMax || 100;
    if (n > cap) {
      try { toast('这个期次档位要会员，先看下权益'); } catch (e) { }
      try { MINE_MEMBER(); } catch (e) { }
      return;
    }
    state.trendN = n; state.trendShow = Math.min(n, 200); render();
  };
  window.WKM = function (n) {
    var cap = state.trendMax || 100;
    if (n > cap) {
      try { toast('这个期次档位要会员，先看下权益'); } catch (e) { }
      try { MINE_MEMBER(); } catch (e) { }
      return;
    }
    state.missN = n; render();
  };

  function blueMissBody() {
    var bs = (D.stats && D.stats.bmiss) || { cur: [], avg: [], max: [], cnt: [] };
    var mx = Math.max.apply(null, bs.cur);
    var h = '<div class="card-h"><h3>蓝球当前遗漏</h3><span class="sub">最深 ' + mx + ' 期</span></div><div class="heat" style="grid-template-columns:repeat(4,1fr)">';
    for (var j = 0; j < 16; j++) {
      var c = bs.cur[j] || 0, a = mx ? Math.min(.6, .04 + c / mx * .52) : .1;
      h += '<div class="hc" style="background:rgba(47,111,237,' + a.toFixed(3) + ');border-color:rgba(47,111,237,' + (a * .8).toFixed(3) + ')' + (a > .26 ? ';color:#fff' : '') + '">' +
        '<b>' + pad(j + 1) + '</b><s>遗漏 ' + c + '</s></div>';
    }
    h += '</div>';
    h += '<div class="sec-title" style="margin:16px 0 8px">蓝球遗漏明细</div>' +
      '<div class="gridwrap">' + ctHead('号码', ['当前', '平均', '最大', '次数']);
    for (var k = 0; k < 16; k++) {
      h += ctRow(pad(k + 1),
        ctCell(bs.cur[k] || 0, 'v' + ((bs.cur[k] || 0) > 12 ? ' hot' : '')) +
        ctCell(bs.avg[k] || 0, 'v dim2') + ctCell(bs.max[k] || 0, 'v dim2') + ctCell(bs.cnt[k] || 0, 'v dim2'),
        k % 2 === 1);
    }
    h += '</div><div class="legend"><span>色越深 = 当前遗漏越长</span><span>遗漏长不等于“该出了”</span></div>';
    return h;
  }

  function sumMissBody() {
    // 与「和值走势」同口径：按 10 一档，某档的遗漏 = 距离该档内任一和值开出过了多少期
    var hist = (D.stats && D.stats.sumHist) || {};
    var seen = {}, cnt = 0, i;
    for (i = D.all.length - 1; i >= 0; i--) {
      var b = Math.floor(dSum(D.all[i]) / 10) * 10;
      if (seen[b] === undefined) seen[b] = cnt;
      cnt++;
    }
    var keys = Object.keys(hist).map(Number).filter(function (k) { return hist[k] >= 8; }).sort(function (a, b2) { return a - b2; });
    var mx = 0;
    keys.forEach(function (k) { var m = seen[k] === undefined ? D.all.length : seen[k]; if (m > mx) mx = m; });
    var h = '<div class="hint" style="margin-bottom:8px">按 10 一档，看每一档距离上次开出过了多少期（共 ' + keys.length + ' 档）</div>';
    keys.forEach(function (k) {
      var m = seen[k] === undefined ? D.all.length : seen[k], w = mx ? m / mx * 100 : 0;
      h += '<div class="bar-row"><span class="bar-l" style="width:60px;min-width:60px;white-space:nowrap">' + k + '–' + (k + 9) + '</span>' +
        '<div class="bar-track"><div class="bar-fill' + (m === 0 ? ' blue' : (m >= 60 ? '' : ' gray')) + '" style="width:' + Math.max(2, w).toFixed(1) + '%"></div></div>' +
        '<span class="bar-v">' + (m ? m + ' 期' : '刚出') + '</span></div>';
    });
    h += '<div class="legend"><span>红色 = 遗漏 ≥ 60 期</span><span>蓝色 = 最新一期就落在这档</span><span>和值 21–183，中段最常见</span></div>';
    return h;
  }

  function newChartBody(k) {
    if (k === 'sum') return sumTrend();
    if (k === 'sumtail') return tailTrend();
    if (k === 'road') return roadTrend();
    if (k === 'prime') return primeTrend();
    if (k === 'ac') return acTrend();
    if (k === 'span') return spanTrend();
    if (k === 'zone') return zoneTrend();
    if (k === 'tail') return wtTrend();
    if (k === 'miss') return missGrid('red');
    if (k === 'bmiss') return missGrid('blue');
    if (k === 'summiss') return missGrid('sum');
    if (k === 'dxmiss') return missGrid('dxb');
    if (k === 'jomiss') return missGrid('job');
    if (k === 'kdmiss') return missGrid('kdyl');
    if (k === 'zhmiss') return missGrid('zhb');
    if (k === 'head') return headTrend();
    if (k === 'bluetail') return bwtTrend();
    if (k === 'wx') return wxTrend();
    if (CAT_SPEC[k]) return catTrend(k);
    if (k === 'repeat') return repeatBody();
    if (k === 'ac') return acBody();
    if (k === 'week') return weekBody();


    return '';
  }

  function tCell(label, act, data) {
    return '<button class="tcell" onclick="' + act + '">' + label + '</button>';
  }

  var DIGIT_KIND = {
    birthday: { t: '生日号', ph: '例：19900312', tip: '把生日里的数字串当输入（年月日或月日都行）' },
    anniv: { t: '纪念日号', ph: '例：0512 或 20190618', tip: '纪念日、结婚日、见面的那天都行' },
    phone: { t: '手机号', ph: '例：13800001234', tip: '用手机号后 8–11 位数字' }
  };

  // 同一串数字 → 固定一注（哈希做种子，纯玩法）
  function hashNote(str) {
    var digits = String(str).replace(/\D/g, '');
    if (digits.length < 3) return null;
    var s = 0;
    for (var i = 0; i < digits.length; i++) s = (s * 131 + (+digits.charAt(i)) + 7) % 2147483647;
    var x = s || 1;
    function rnd() {
      x = (x ^ (x << 13)) % 2147483647;
      x = (x ^ (x >> 17)) % 2147483647;
      x = (x * 5) % 2147483647;
      return Math.abs(x) / 2147483647;
    }
    var reds = [];
    while (reds.length < 6) {
      var n = 1 + Math.floor(rnd() * 33);
      if (reds.indexOf(n) < 0) reds.push(n);
    }
    reds.sort(function (a, b) { return a - b; });
    var blue = 1 + Math.floor(rnd() * 16);
    return { reds: reds, blue: blue, digits: digits };
  }

  function viewDigit(kind) {
    var k = DIGIT_KIND[kind] || DIGIT_KIND.birthday;
    var h = '<div class="card"><div class="card-h"><h3>' + k.t + '</h3><span class="sub">同一串数字 → 同一注</span></div>' +
      '<div class="hint" style="margin-bottom:9px">' + k.tip + '。纯属玩法，不做预测。</div>' +
      '<input id="dInput" class="dinput" inputmode="numeric" value="' + String(state.digit || '').replace(/"/g, '') + '" placeholder="' + k.ph + '">' +
      '<div class="btnrow"><button class="btn primary" onclick="GEN()">生成一注</button></div>';
    if (state.digitNote) {
      h += '<div class="digitres">' +
        '<div class="balls">' + state.digitNote.reds.map(function (n) { return ball(n, false, ''); }).join('') +
        '<span class="sep"></span>' + ball(state.digitNote.blue, true, '') + '</div>' +
        '<div class="hint" style="margin-top:8px">同一串数字 ' + state.digitNote.digits + ' 的固定结果</div>' +
        '<div class="btnrow" style="margin-top:10px"><button class="btn" onclick="USE()">拿去诊断 ›</button></div></div>';
    } else {
      h += '<div class="hint">输入数字后点「生成一注」。</div>';
    }
    h += '</div>';
    h += '<div class="disclaim">同一串数字永远对应同一注，方便反复对照；换个数字就是另一注。开奖是独立随机事件，这类组合不改变任何概率。</div>';
    return h;
  }

  window.GEN = function () {
    var el = document.getElementById('dInput');
    var raw = el ? el.value : '';
    state.digit = raw;
    var n = hashNote(raw);
    state.digitNote = n;
    render();
    if (!n) toast('至少输入 3 位数字');
  };
  window.USE = function () {
    if (!state.digitNote) return;
    state.pickR = state.digitNote.reds.slice();
    state.pickB = [state.digitNote.blue];
    state.tool = 'diag';
    render();
    toast('已填入诊断');
  };

  window.CH = function (k) {
    if (chartOff(k)) { toast('这个图表暂时关闭了'); return; }
    if (chartVip(k) && !vipActive()) {
      toast('这是会员功能，先看下会员权益');
      state.tab = 'tools'; state.tool = 'member'; render(); window.scrollTo({ top: 0 });
      return;
    }
    state.tab = 'tools'; state.tool = 'chart'; state.chart = k;
    render(); window.scrollTo({ top: 0 });
  };
  window.TT = function (k) {
    state.toolTab = k; state.tool = ''; render();
  };
  window.ACT = function (k) {
    if (k === 'birthday' || k === 'anniv' || k === 'phone') {
      state.tab = 'tools'; state.tool = 'digit'; state.digitKind = k;
      state.digit = ''; state.digitNote = null;
      render(); window.scrollTo({ top: 0 });
      return;
    }
    if (k === 'random') {
      var pool = [];
      while (pool.length < 6) { var r = Math.floor(Math.random() * 33) + 1; if (pool.indexOf(r) < 0) pool.push(r); }
      state.pickR = pool.sort(function (a, b) { return a - b; });
      state.pickB = [Math.floor(Math.random() * 16) + 1];
      state.tab = 'tools'; state.tool = 'diag'; render();
      toast('已机选一注，可直接诊断');
      return;
    }
    GO(k);
  };

  // ------------------------------------------------ 拍票查奖（本机核对，只算中奖情况，不含兑奖）
  var TK_KEY = 'ssq_ticket_v1';
  // v1171：iOS 壳里拍照与识别都交给原生（系统相机 + Vision），网页这套 Tesseract 只做兜底。
  // 探测到 xczocr 桥就改走它；网页版/安卓/浏览器里没有这条桥，行为不变。
  function nativeOcr() {
    try {
      return (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.xczocr) || null;
    } catch (e) { return null; }
  }
  // v1172：壳里的「数据服务地址」可以在 App 内改（电脑换 IP 后不用重装）
  function nativeSrv() {
    try {
      return (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.xczserver) || null;
    } catch (e) { return null; }
  }
  function srvAddr() {
    var b = String(window.__XCZ_BASE || '');
    return b ? b.replace(/^http:\/\//, '') : '';
  }
  window.XCZ_SERVER = function () {
    var h = nativeSrv();
    if (!h) { toast('网页版不用改地址，服务就在当前这个地址上'); return; }
    try { h.postMessage({ act: 'open' }); } catch (e) { }
  };
  var TK_RECS = null;
  var TK_LV = ['', '一等奖', '二等奖', '三等奖', '四等奖', '五等奖', '六等奖'];
  var TK_STD = { 3: 3000, 4: 200, 5: 10, 6: 5 };

  function tkRecords() {
    if (TK_RECS) return TK_RECS;
    try { TK_RECS = JSON.parse(localStorage.getItem(TK_KEY) || '[]') || []; } catch (e) { TK_RECS = []; }
    return TK_RECS;
  }
  function tkPersist() {
    try { localStorage.setItem(TK_KEY, JSON.stringify(tkRecords())); return true; }
    catch (e) { toast('本机存储满了，删掉几条旧记录再存'); return false; }
  }
  function tkPickDraw(code) {
    for (var i = D.all.length - 1; i >= 0; i--) if (D.all[i][0] === code) return D.all[i];
    return null;
  }
  function tkIssueCode() { return state.tkIssue || D.meta.last; }
  // 一行期数选择（放在号码卡内部，紧贴号码上方）
  function tkIssueBar() {
    var code = tkIssueCode();
    var recent = D.all.slice(-30).reverse();
    var inList = recent.some(function (d) { return d[0] === code; });
    var h = '<div class="tk-issuebar"><span>请选择期数</span>' +
      '<select onchange="TK_ISSUE(this.value)">';
    // 票上是还没开出的期：单列一项，否则下拉框会显示成上一期，看着像换错了期
    if (!inList) h += '<option value="' + code + '" selected>' + code + '（暂未开出）</option>';
    recent.forEach(function (d) {
      h += '<option value="' + d[0] + '"' + (d[0] === code ? ' selected' : '') + '>' +
        d[0] + '（' + d[1].slice(5).replace('-', '/') + '）</option>';
    });
    h += '</select></div>';
    return h;
  }

  // 双色球固定奖级判定：6+1 / 6+0 / 5+1 / 5+0·4+1 / 4+0·3+1 / 蓝球
  function tkPrize(r, b) {
    if (r === 6 && b) return 1;
    if (r === 6) return 2;
    if (r === 5 && b) return 3;
    if (r === 5 || (r === 4 && b)) return 4;
    if (r === 4 || (r === 3 && b)) return 5;
    if (b && r <= 2) return 6;
    return 0;
  }
  function tkMoneyText(code, lv) {
    var det = detailOf(code);
    if (det && det.grades) {
      for (var i = 0; i < det.grades.length; i++) {
        if (det.grades[i].t === lv) return comma(det.grades[i].m) + ' 元';
      }
    }
    return TK_STD[lv] ? comma(TK_STD[lv]) + ' 元' : '浮动';
  }
  function tkMoneyNum(code, lv) {
    var det = detailOf(code);
    if (det && det.grades) {
      for (var i = 0; i < det.grades.length; i++) if (det.grades[i].t === lv) return det.grades[i].m;
    }
    return TK_STD[lv] || 0;
  }

  // 蓝球兼容单值/数组（复式）
  function tkBs(w) {
    if (Array.isArray(w.b)) return w.b.slice().sort(function (a, b) { return a - b; });
    return [w.b];
  }
  // 组合数 C(n,k)
  function tkComb(n, k) {
    if (k > n) return 0;
    var r = 1;
    for (var i = 1; i <= k; i++) r = r * (n - k + i) / i;
    return Math.round(r);
  }
  function tkBetCount(w) {
    var dan = tkDan(w), need = 6 - dan.length;
    if (need <= 0) return tkBs(w).length;          // 6 个胆＝一注单式
    return tkComb(w.r.length, need) * tkBs(w).length;
  }
  function tkIsMulti(w) {
    var dan = tkDan(w);
    return tkBetCount(w) > 1 || w.r.length + dan.length > 6 || tkBs(w).length > 1 || dan.length > 0;
  }
  // 红胆：每注都必含那几个红球，所以注数是 C(拖, 6-胆)，不能当复式乘
  function tkDan(w) { return (w && Array.isArray(w.d)) ? w.d : []; }
  // 展开成一注注（红 6 + 蓝 1）：先钉死胆，再从拖里补够 6 个
  function tkExpand(w, cb) {
    var dan = tkDan(w), need = 6 - dan.length, reds = w.r, blues = tkBs(w);
    if (need <= 0) { blues.forEach(function (bl) { cb(dan.slice(0, 6), bl); }); return; }
    var outs = [];
    (function walk(start, picked) {
      if (picked.length === need) { outs.push(picked.slice()); return; }
      for (var i = start; i < reds.length; i++) {
        picked.push(reds[i]); walk(i + 1, picked); picked.pop();
      }
    })(0, []);
    outs.forEach(function (cr) {
      var full = dan.concat(cr);
      blues.forEach(function (bl) { cb(full, bl); });
    });
  }

  // 号码后面的倍数小标：票上写几倍就是几倍，1 倍也显示（不再靠文字里夹「×2 倍」）
  function tkMultTag(r) {
    var m = (r && r.m) ? r.m : 1;
    return '<i class="tk-mbadge' + (m > 1 ? ' on' : '') + '">' + m + ' 倍</i>';
  }

  // 一注/一复式的奖级小字
  function tkWayLabel(r) {
    if (!r || !r.combos) return '<i class="tk-lvt">—</i>';
    if (tkIsMulti(r.w)) {
      var dan = tkDan(r.w);
      var what = dan.length
        ? ('胆拖 ' + dan.length + '+' + r.w.r.length)
        : ('复式 ' + r.w.r.length + '+' + r.blues.length);
      var txt = what + ' · ' + r.combos + ' 注';
      txt += r.win ? (' · 中 ' + r.win + ' 注 ' + comma(r.money) + ' 元') : ' · 未中奖';
      return '<i class="tk-lvt' + (r.win ? ' win' : '') + '">' + txt + '</i>';
    }
    if (r.win) return '<i class="tk-lvt win">' + TK_LV[r.best] + ' · ' + comma(r.money) + ' 元</i>';
    return '<i class="tk-lvt">未中奖</i>';
  }

  function tkRows() {
    var code = tkIssueCode(), draw = tkPickDraw(code);
    var rows = [], total = 0, win = 0, bets = 0, maxM = 1, lvN = {};
    state.tkWays.forEach(function (w, i) {
      var blues = tkBs(w), combos = tkBetCount(w), mult = w.m || 1;
      if (mult > maxM) maxM = mult;
      bets += combos * mult;
      if (!draw) { rows.push({ i: i, w: w, blues: blues, combos: combos, m: mult, win: 0, money: 0, best: 0 }); return; }
      var wWin = 0, money = 0, best = 0, maxHitR = 0, hitB = false;
      var hitSet = [];
      var allReds = tkDan(w).concat(w.r);
      allReds.forEach(function (n) { if (draw[2].indexOf(n) >= 0) hitSet.push(n); });
      blues.forEach(function (bl) { if (bl === draw[3]) hitB = true; });
      maxHitR = Math.min(hitSet.length, 6);
      tkExpand(w, function (cr, bl) {
        var hitR = cr.filter(function (n) { return draw[2].indexOf(n) >= 0; }).length;
        var lv = tkPrize(hitR, bl === draw[3]);
        if (lv) {
          wWin += mult;                                  // 倍投：中几注就按几倍计
          lvN[lv] = (lvN[lv] || 0) + mult;               // 各奖级各中多少注（倍投按倍算）
          money += tkMoneyNum(code, lv) * mult;          // 单注奖金 × 倍数
          if (!best || lv < best) best = lv;
        }
      });
      win += wWin; total += money;
      rows.push({ i: i, w: w, blues: blues, combos: combos, m: mult, win: wWin, money: money, best: best, hitSet: hitSet, hitB: hitB, maxHitR: maxHitR });
    });
    return { code: code, draw: draw, rows: rows, total: total, win: win, n: bets, ways: state.tkWays.length, maxM: maxM, lvN: lvN,
      float: rows.some(function (r) { return r.best === 1 || r.best === 2; }) };
  }

  function tkCompress(file, max, q, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var w = img.width, h = img.height;
        if (w > max || h > max) { var s = Math.min(max / w, max / h); w = Math.round(w * s); h = Math.round(h * s); }
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        cb(cv.toDataURL('image/jpeg', q));
      };
      img.onerror = function () { toast('这张图读不出来，换一张试试'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  window.TK_PICK = function () {
    // v1171：壳里直接从系统相册选，选完由原生识别回填
    var h = nativeOcr();
    if (h) { try { h.postMessage({ act: 'scan', mode: 'library' }); } catch (e) { } return; }
    var f = $('#tkFileLib');
    if (f) f.click();
  };
  window.TK_PHOTO = function (input) {
    var f = input.files && input.files[0];
    if (!f) return;
    state.tkOcr = null; state.tkOcrLines = []; state.tkOcrRaw = []; state.tkWinPop = 0;
    state.tkNative = 0;   // 网页选的图，壳里没有原图，重识别走 Tesseract
    // 显示用：1000px 轻压缩；识别用：1600px 高质量（小字才认得出）
    tkCamStop();
    tkCompress(f, 1600, 0.88, function (hi) { state.tkPhotoHi = hi; });
    tkCompress(f, 1000, 0.62, function (url) { state.tkPhoto = url; render(); toast('票面已存到本机'); tkAutoOcr(); });
    input.value = '';
  };
  window.TK_PHOTOCLR = function () {
    state.tkPhoto = ''; state.tkPhotoHi = ''; state.tkOcr = null;
    state.tkOcrLines = []; state.tkOcrRaw = []; state.tkAuto = 0; state.tkWinPop = 0;
    state.tkNative = 0;
    render();
    state.tkCamOff = 0; setTimeout(tkCamAuto, 220);
  };
  // v1179：识别失败后「重拍一张」——清掉这张图直接回取景（壳里会自动重新起画面）
  window.TK_RESHOOT = function () {
    window.TK_PHOTOCLR();
    setTimeout(function () { if (nativeCam() && !state.tkPhoto) tkNCamBoot(0); }, 260);
  };

  /* ---------- 票面数字识别（Tesseract.js，脚本/核心/语言包都放在 assets/tess，离线可用） ---------- */
  var TK_TESS = null, TK_WK = null;
  var TK_TESS_DIR = 'assets/tess/';

  function tkTessLoad() {
    if (TK_TESS) return TK_TESS;
    TK_TESS = new Promise(function (res, rej) {
      if (window.Tesseract) { res(); return; }
      var s = document.createElement('script');
      s.src = TK_TESS_DIR + 'tesseract.min.js';
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('本地识别组件没加载成功，检查 assets/tess 目录')); };
      document.head.appendChild(s);
    });
    return TK_TESS;
  }

  // 灰度 → 自动对比拉伸 → Otsu 二值化，输出黑白票面（宽度上限 1600）
  function tkOcrBase() {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onerror = function () { rej(new Error('这张票面读不出来，换一张或手动录入')); };
      img.onload = function () {
        var w = img.width, h = img.height;
        // 小图放大（小字才认得出）、大图压到 1600 上限
        var longSide = Math.max(w, h), shortSide = Math.min(w, h), sc = 1;
        if (longSide > 1600) sc = 1600 / longSide;
        else if (shortSide < 900) sc = Math.min(2.2, 900 / shortSide);
        w = Math.round(w * sc); h = Math.round(h * sc);
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var g = cv.getContext('2d');
        g.drawImage(img, 0, 0, w, h);
        var d = g.getImageData(0, 0, w, h), px = d.data, n = w * h;
        var gray = new Uint8Array(n), hist = new Array(256).fill(0), i, j;
        for (i = 0, j = 0; i < px.length; i += 4, j++) {
          var v = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) | 0;
          gray[j] = v; hist[v]++;
        }
        // Otsu 找阈值
        var sum = 0, t;
        for (t = 0; t < 256; t++) sum += t * hist[t];
        var wB = 0, sumB = 0, best = -1, th = 140;
        for (t = 0; t < 256; t++) {
          wB += hist[t]; if (!wB) continue;
          var wF = n - wB; if (!wF) break;
          sumB += t * hist[t];
          var mB = sumB / wB, mF = (sum - sumB) / wF, bt = wB * wF * (mB - mF) * (mB - mF);
          if (bt > best) { best = bt; th = t; }
        }
        var bcv = document.createElement('canvas'); bcv.width = w; bcv.height = h;
        var bg = bcv.getContext('2d'), bd = bg.createImageData(w, h), bp = bd.data;
        var gcv = document.createElement('canvas'); gcv.width = w; gcv.height = h;
        var gg = gcv.getContext('2d'), gd = gg.createImageData(w, h), gp = gd.data;
        for (var k = 0; k < n; k++) {
          var b = gray[k] > th ? 255 : 0, gv = gray[k];
          bp[k * 4] = bp[k * 4 + 1] = bp[k * 4 + 2] = b; bp[k * 4 + 3] = 255;
          gp[k * 4] = gp[k * 4 + 1] = gp[k * 4 + 2] = gv; gp[k * 4 + 3] = 255;
        }
        bg.putImageData(bd, 0, 0); gg.putImageData(gd, 0, 0);
        res({ bin: bcv, gray: gcv, w: w, h: h });
      };
      img.src = state.tkPhotoHi || state.tkPhoto;
    });
  }

  // 估计倾斜角（度）：把图按不同角度旋转，行剖面越“分明”说明越正
  function tkOcrSkew(bin) {
    var small = document.createElement('canvas');
    var sc = Math.min(1, 600 / bin.width);
    small.width = Math.round(bin.width * sc);
    small.height = Math.round(bin.height * sc);
    var g = small.getContext('2d');
    var best = 0, bestScore = -1;
    for (var a = -6; a <= 6; a += 1) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#fff'; g.fillRect(0, 0, small.width, small.height);
      var rad = a * Math.PI / 180;
      g.translate(small.width / 2, small.height / 2);
      g.rotate(-rad);
      g.translate(-small.width / 2, -small.height / 2);
      g.drawImage(bin, 0, 0, small.width, small.height);
      g.setTransform(1, 0, 0, 1, 0, 0);
      var d = g.getImageData(0, 0, small.width, small.height).data;
      var rows = new Float64Array(small.height), y;
      for (y = 0; y < small.height; y++) {
        var c = 0;
        for (var x = 0; x < small.width; x++) if (d[(y * small.width + x) * 4] < 128) c++;
        rows[y] = c;
      }
      var mean = 0;
      for (y = 0; y < small.height; y++) mean += rows[y];
      mean /= small.height;
      var sq = 0;
      for (y = 0; y < small.height; y++) { var dv = rows[y] - mean; sq += dv * dv; }
      if (sq > bestScore) { bestScore = sq; best = a; }
    }
    return best;
  }

  function tkOcrRotate(src, deg) {
    if (!deg) return src;
    var cv = document.createElement('canvas');
    cv.width = src.width; cv.height = src.height;
    var g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    g.translate(cv.width / 2, cv.height / 2);
    g.rotate(-deg * Math.PI / 180);
    g.translate(-cv.width / 2, -cv.height / 2);
    g.drawImage(src, 0, 0);
    return cv;
  }

  // 按行切图：横向投影找文字行，返回 [[y0,y1], …]
  function tkOcrBands(bin) {
    var w = bin.width, h = bin.height;
    var d = bin.getContext('2d').getImageData(0, 0, w, h).data;
    var inkRow = new Int32Array(h), y, x;
    for (y = 0; y < h; y++) {
      var c = 0;
      for (x = 0; x < w; x++) if (d[(y * w + x) * 4] < 128) c++;
      inkRow[y] = c;
    }
    var minInk = Math.max(3, Math.round(w * 0.006));
    var gapMax = Math.max(2, Math.round(h * 0.004));
    var bands = [], start = -1, gap = 0;
    for (y = 0; y < h; y++) {
      if (inkRow[y] >= minInk) { if (start < 0) start = y; gap = 0; }
      else if (start >= 0) { gap++; if (gap > gapMax) { bands.push([start, y - gap]); start = -1; gap = 0; } }
    }
    if (start >= 0) bands.push([start, h - 1]);
    // 过滤条码 / 大片深色块：太矮的不要，太密或太高的（二维码、条形码）也不要
    return bands.filter(function (b) {
      var hh = b[1] - b[0], inkSum = 0;
      for (var yy = b[0]; yy <= b[1]; yy++) inkSum += inkRow[yy];
      var ratio = inkSum / ((hh + 1) * w);
      return hh >= 7 && hh <= h * 0.16 && ratio < 0.30;
    }).slice(0, 12);
  }

  // 裁一条行、两侧留白，矮行放大 2 倍
  function tkOcrCrop(bin, y0, y1) {
    var pad = Math.round((y1 - y0) * 0.3) + 4;
    var y = Math.max(0, y0 - pad), hh = Math.min(bin.height, y1 + pad) - y;
    var sc = hh < 52 ? 2 : 1;
    var cv = document.createElement('canvas');
    cv.width = bin.width * sc; cv.height = hh * sc;
    var g = cv.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.drawImage(bin, 0, y, bin.width, hh, 0, 0, cv.width, cv.height);
    return cv;
  }

  // 红球严格升序 + 全部 1-33 + 不重复；票面就是这么印的，用这条挡住读错一位的「假注」
  function tkAsc(a) {
    if (!a || !a.length) return false;
    var seen = [];
    for (var i = 0; i < a.length; i++) {
      var n = a[i];
      if (!(n >= 1 && n <= 33) || seen.indexOf(n) >= 0) return false;
      if (i && n <= a[i - 1]) return false;
      seen.push(n);
    }
    return true;
  }
  function tkNoteOK(reds, blue) {
    return !!reds && reds.length === 6 && blue >= 1 && blue <= 16 && tkAsc(reds);
  }
  // 一串数字切成 need 个数（每段 1-2 位、必须升序）——号码挤成一片时靠它还原
  function tkOcrSplitN(sg, need) {
    if (!need || sg.length < need || sg.length > need * 2) return null;
    var pick = null;
    (function walk(pos, acc) {
      if (pick) return;
      if (acc.length === need) { if (pos === sg.length) pick = acc.slice(); return; }
      var rest = sg.length - pos, left = need - acc.length;
      if (rest < left || rest > left * 2) return;
      for (var len = 1; len <= 2; len++) {
        if (pos + len > sg.length) continue;
        var n = +sg.substr(pos, len);
        if (n < 1 || n > 33) continue;
        if (acc.length && n <= acc[acc.length - 1]) continue;
        acc.push(n);
        walk(pos + len, acc);
        acc.pop();
        if (pick) return;
      }
    })(0, []);
    return pick;
  }
  // 连字符左边那一段 → 6 个红球。行首的圈序号（①被读成 1）会在取「末尾 6 个」时自然被挤掉
  function tkOcrReds6(seg) {
    var toks = String(seg).match(/\d+/g) || [];
    var flat = [];
    toks.forEach(function (t) {
      if (t.length <= 2) { flat.push(+t); return; }
      if (t.length % 2 === 0) {
        for (var i = 0; i < t.length; i += 2) flat.push(+t.substr(i, 2));
      }
    });
    if (flat.length >= 6) {
      var tail = flat.slice(flat.length - 6);
      if (tkAsc(tail)) return tail;
    }
    // 号码连成一片：先剥掉行首那 0-2 位圈序号，再按 6 个数还原
    var str = String(seg).replace(/\D/g, '');
    if (str) {
      for (var cut = 0; cut <= 2; cut++) {
        var got = tkOcrSplitN(str.slice(cut), 6);
        if (got) return got;
      }
    }
    return null;
  }
  // 一行文本 → 数字数组（只给「残缺行」提示用）
  function tkOcrNums(line) {
    var nums = [];
    (String(line).match(/\d+/g) || []).forEach(function (sg) {
      if (sg.length <= 2) { nums.push(+sg); return; }
      if (sg.length % 2 === 0) {
        for (var i = 0; i < sg.length; i += 2) nums.push(+sg.substr(i, 2));
        return;
      }
      nums.push(+sg);
    });
    return nums;
  }
  // 数字流里找 6 红 + 1 蓝的窗口（只认红球升序的那个）
  function tkOcrGroup(nums) {
    for (var i = 0; i + 6 < nums.length; i++) {
      var reds = nums.slice(i, i + 6);
      if (tkNoteOK(reds, nums[i + 6])) return { r: reds, b: nums[i + 6] };
    }
    return null;
  }
  // 一行 → 一注。票面原格式「①06 10 14 19 22 29-12 [1倍]」：
  // 连字符右边固定是蓝球，左边固定 6 个红球，所以先定蓝球、红球取末尾 6 个。
  function tkOcrLine(line) {
    var s = String(line);
    var dash = -1;
    ['-', '—', '–', '~', '·', '+', '*', '★'].forEach(function (ch) {
      var p = s.lastIndexOf(ch);
      if (p > dash) dash = p;
    });
    if (dash > 0) {
      var rb = String(s.slice(dash + 1)).match(/\d{1,2}/);
      var blue = rb ? +rb[0] : 0;
      if (blue >= 1 && blue <= 16) {
        var reds = tkOcrReds6(s.slice(0, dash));
        if (reds) return { r: reds, b: blue };
      }
    }
    var nums = tkOcrNums(s);
    if (!nums.length) return null;
    return tkOcrGroup(nums);
  }
  // 一行 → 0～N 注。相机斜拍时 Vision 常把相邻两注并成一行，
  // 所以先按连字符切成段、每段各自认（红球取该段末尾 6 个，上一注的蓝球会被自然挤掉）。
  function tkOcrLines(line) {
    var s = String(line), out = [], marks = [];
    ['-', '—', '–', '~', '·', '+', '*', '★'].forEach(function (ch) {
      var p = -1;
      while ((p = s.indexOf(ch, p + 1)) >= 0) marks.push(p);
    });
    marks.sort(function (a, b) { return a - b; });
    if (marks.length > 1) {
      var from = 0;
      for (var i = 0; i < marks.length; i++) {
        var seg = s.slice(from, marks[i]);
        var rb = String(s.slice(marks[i] + 1)).match(/\d{1,2}/);
        var blue = rb ? +rb[0] : 0;
        from = marks[i] + 1;
        if (blue < 1 || blue > 16) continue;
        var reds = tkOcrReds6(seg);
        if (reds) out.push({ r: reds, b: blue, m: tkMult(s) });
      }
      if (out.length) return out;
    }
    var one = tkOcrLine(s);
    if (one) one.m = tkMult(s);
    return one ? [one] : [];
  }
  // 行尾那个「[1倍] / 2 倍 / ×3 / (50)」是投注倍数，不是号码：单独拎出来，别让它混进红蓝球
  function tkMult(line) {
    var s = String(line), best = 0, m;
    var re = /(\d{1,2})\s*倍|×\s*(\d{1,2})/g;
    while ((m = re.exec(s)) !== null) {
      var n = +(m[1] || m[2]);
      if (n >= 1 && n <= 99) best = n;
    }
    if (!best) {
      // 福建/山东等票面：行尾圆括号写倍数，A. 01 02 10 22 24 25-03 (6)
      var br = s.match(/[（(]\s*(\d{1,2})\s*[)）]\s*$/);
      if (br) { var b2 = +br[1]; if (b2 >= 1 && b2 <= 99) best = b2; }
    }
    return best || 1;
  }
  // 多段识别结果 → 完整注 + 残缺行；逐行结果优先，整张结果只做兜底（避免混行拼出错注）
  function tkOcrMerge(items) {
    var bandOk = [], wholeOk = [], bandPart = [], wholePart = [];
    items.forEach(function (it) {
      var isBand = it.src === 'band';
      String(it.t || '').split(/\n/).forEach(function (line) {
        var hits = tkOcrLines(line);
        if (hits.length) {
          var bucket = isBand ? bandOk : wholeOk;
          hits.forEach(function (gp) {
            var s = gp.r.map(pad).join(' ') + ' ' + pad(gp.b);
            var mm = gp.m || 1;
            if (mm > 1) s += ' ×' + mm;          // 倍数跟着这一注走，交给导入时拆
            if (bucket.indexOf(s) < 0) bucket.push(s);
          });
          return;
        }
        var nums = tkOcrNums(line);
        if (!nums.length) return;
        // 残缺行：只留全部数字都落在 1-33 的（挡住把日期/噪声当号码）
        var bad = nums.some(function (n) { return n < 1 || n > 33; });
        if (bad || nums.length < 5) return;
        var raw = nums.map(pad).join(' ');
        var pb = isBand ? bandPart : wholePart;
        if (pb.indexOf(raw) < 0) pb.push(raw);
      });
    });
    var useBand = bandOk.length > 0;
    return { ok: useBand ? bandOk : wholeOk, partial: useBand ? bandPart : wholePart };
  }
  // 整页票面常见的栏目标签：红胆 / 红拖 / 红单 / 红复 / 红球 / 蓝单 / 蓝复 / 蓝球 / 倍数
  // 复式、胆拖这些票的关键信息横跨多行（红复 9 个会折到下一行），只能按整页读
  function tkOcrTagOf(line) {
    var s = String(line);
    if (/玩\s*法/.test(s)) return 'x';
    if (/红/.test(s)) {
      if (/胆/.test(s)) return 'd';
      // 有些省份不写「红单/红复」，只写「红球:」（全复式票）
      if (/拖|复|单|球/.test(s)) return 'r';
    }
    // 蓝拖也是蓝球：辽宁这种「红胆 + 红拖 + 蓝拖」的胆拖票，蓝球写的是「蓝拖:」
    if (/蓝/.test(s) && /复|单|球|拖/.test(s)) return 'b';
    if (/倍\s*数/.test(s)) return 'm';
    return '';
  }
  // 一行里的号码（先把「倍数:1」行尾「(2)」「[1倍]」「×2」摘掉，免得那个数被当成蓝球）
  function tkOcrTagNums(line) {
    var s = String(line)
      .replace(/倍\s*数\s*[:：]?\s*\d{1,2}/g, ' ')
      .replace(/[[【]\s*\d{1,2}\s*倍\s*[\]】]/g, ' ')
      .replace(/[[【]\s*\d{1,2}\s*[\]】]/g, ' ')
      .replace(/×\s*\d{1,2}/g, ' ')
      .replace(/\d{1,2}\s*倍/g, ' ')
      .replace(/[（(]\s*\d{1,2}\s*[)）]/g, ' ');
    var out = [];
    (s.match(/\d+/g) || []).forEach(function (g) {
      if (g.length <= 2) { out.push(+g); return; }
      if (g.length % 2 === 0) { for (var i = 0; i < g.length; i += 2) out.push(+g.substr(i, 2)); }
    });
    return out;
  }
  // 这些字一出现，说明不是号码续行（是期号/金额/地址/机号……）
  var TK_OCR_STOP = /[期元号址机额售票奖池流水站时日]/;
  function tkOcrSheet(items) {
    var lines = [];
    (items || []).forEach(function (it) {
      var t = (typeof it === 'string') ? it : String((it && it.t) || '');
      t.split(/\n/).forEach(function (ln) { if (ln && ln.trim()) lines.push(ln); });
    });
    var dan = [], red = [], blue = [], mult = 1, tags = 0, lastTag = '';
    function put(arr, ns, max) {
      ns.forEach(function (n) { if (n >= 1 && n <= max && arr.indexOf(n) < 0) arr.push(n); });
    }
    lines.forEach(function (ln) {
      var tag = tkOcrTagOf(ln);
      if (tag === 'x') { lastTag = ''; return; }
      if (tag === 'm') {
        var mm = String(ln).match(/倍\s*数\s*[:：]?\s*(\d{1,2})/);
        if (mm) { var v = +mm[1]; if (v >= 1 && v <= 99) mult = v; }
        lastTag = '';
        return;
      }
      if (tag) {
        tags++;
        var ns = tkOcrTagNums(ln);
        if (tag === 'd') put(dan, ns, 33);
        else if (tag === 'r') put(red, ns, 33);
        else put(blue, ns, 16);
        // 有的票把倍数直接写在号码那一行（蓝球:06 08 [1倍]），这里一并收
        if (/倍|×|[（(]\s*\d{1,2}\s*[)）]\s*$/.test(ln)) mult = tkMult(ln);
        lastTag = tag;
        return;
      }
      // 无标签的续行：接在最近的红/蓝栏目后面（红复号码多会折行，蓝复 16 个也会折）
      if (lastTag && !TK_OCR_STOP.test(ln)) {
        var n2 = tkOcrTagNums(ln);
        if (n2.length && n2.every(function (n) {
          return lastTag === 'b' ? (n >= 1 && n <= 16) : (n >= 1 && n <= 33);
        })) {
          if (lastTag === 'd') put(dan, n2, 33);
          else if (lastTag === 'r') put(red, n2, 33);
          else put(blue, n2, 16);
          return;
        }
      }
      lastTag = '';
    });
    if (!tags || (!red.length && !dan.length) || !blue.length) return null;
    if (dan.length > 5) return null;                    // 胆最多 5 个
    var need = 6 - dan.length;
    if (red.length < need || red.length > 20) return null;
    dan.sort(function (a, b) { return a - b; });
    red.sort(function (a, b) { return a - b; });
    blue.sort(function (a, b) { return a - b; });
    var w = { r: red, b: blue.length > 1 ? blue : blue[0], m: mult };
    if (dan.length) w.d = dan;
    return [w];
  }
  // 有些省份不写「红单/红复」栏目，直接把号码写成一串：06+08+13+14+26+27-08+10
  // 红蓝用 - 或 * 分开，同色多球用 + 连着写，号码多了还会折到下一行，倍数单独一行写 [1倍]
  function tkOcrBareNumLine(s, minN) {
    var t = String(s)
      .replace(/[[【]\s*\d{1,2}\s*倍\s*[\]】]/g, ' ')
      .replace(/[①-⑩]/g, ' ');
    if (!/^\s*[0-9+\-*·—–\s]+\s*$/.test(t)) return false;
    return (t.match(/\d/g) || []).length >= (minN || 6);
  }
  function tkOcrBare(items) {
    // 整页那段和逐行那段内容重着，只取逐行的那份，否则同一注会算两遍
    var bands = (items || []).filter(function (it) { return it && it.src !== 'whole'; });
    var src = bands.length ? bands : (items || []);
    var lines = [];
    src.forEach(function (it) {
      var t = (typeof it === 'string') ? it : String((it && it.t) || '');
      t.split(/\n/).forEach(function (ln) { if (ln && ln.trim()) lines.push(ln); });
    });
    var groups = [], cur = null;
    lines.forEach(function (ln) {
      // 号码一行写不完会折到下一行，前一行以 + / * / - 收尾就是「还没写完」
      var cont = cur !== null && /[+\-*·—–]$/.test(String(cur.t).replace(/\s+$/g, '')) && tkOcrBareNumLine(ln, 2);
      if (tkOcrBareNumLine(ln, 6) || cont) {
        if (cur === null) { cur = { t: ln, m: tkMult(ln) }; }
        else {
          cur.t += ' ' + ln;
          var mm = tkMult(ln);
          if (mm > 1) cur.m = mm;
        }
        return;
      }
      // 只写倍数的行（[1倍] / 倍数:2）并到当前这一串号码上
      if (cur !== null && /倍/.test(ln) && /^\s*[0-9\[\]【】倍:：\s]+\s*$/.test(ln)) { cur.m = tkMult(ln); return; }
      if (cur !== null) { groups.push(cur); cur = null; }
    });
    if (cur !== null) groups.push(cur);
    var out = [];
    groups.forEach(function (g) {
      var s = String(g.t);
      var cut = s.indexOf('*');
      if (cut < 0) cut = s.lastIndexOf('-');
      if (cut < 0) return;                        // 没有红蓝分界的，交给逐行单式那条路
      var red = tkOcrTagNums(s.slice(0, cut));
      var blue = tkOcrTagNums(s.slice(cut + 1));
      if (red.length < 6 || red.length > 20) return;
      if (blue.length < 1 || blue.length > 16) return;
      if (!red.every(function (n) { return n >= 1 && n <= 33; })) return;
      if (!blue.every(function (n) { return n >= 1 && n <= 16; })) return;
      if (!tkAsc(red)) return;                    // 红球票面一定升序，不升序说明切错了
      red.sort(function (a, b) { return a - b; });
      var ub = [];
      blue.forEach(function (n) { if (ub.indexOf(n) < 0) ub.push(n); });
      ub.sort(function (a, b) { return a - b; });
      out.push({ r: red, b: ub.length > 1 ? ub : ub[0], m: g.m || 1 });
    });
    return out.length ? out : null;
  }

  // 一次识别结果 → 结构化注：复式/胆拖先按栏目标签整页读，读不到再退回逐行单式
  function tkOcrWays(items) {
    var sheet = tkOcrSheet(items);
    if (sheet && sheet.length) return sheet;
    // 不写栏目、只把号码串成一行/折行的票（河南、四川的复式票都这样）
    var bare = tkOcrBare(items);
    if (bare && bare.length) return bare;
    // 逐行读时只认「行级」结果：整页拼接里同一注会出现两遍，而票面本来就可能有重复注（同一注买 5 张）
    var bands = (items || []).filter(function (it) { return !it || it.src !== 'whole'; });
    var src = bands.length ? bands : (items || []);
    var lines = [];
    src.forEach(function (it) {
      var t = (typeof it === 'string') ? it : String((it && it.t) || '');
      t.split(/\n/).forEach(function (ln) { if (ln && ln.trim()) lines.push(ln); });
    });
    // 有的单式票把倍数写在顶上一行（广东票「倍数:001」），行内读不到就整页兜底
    var pageM = 1;
    (items || []).forEach(function (it) {
      var t = (typeof it === 'string') ? it : String((it && it.t) || '');
      var mm = t.match(/倍\s*数\s*[:：]?\s*(\d{1,2})/g);
      if (!mm) return;
      var v = +(mm[mm.length - 1].replace(/[^0-9]/g, ''));
      if (v >= 1 && v <= 99) pageM = v;
    });
    var out = [];
    lines.forEach(function (ln) {
      tkOcrLines(ln).forEach(function (g) { out.push({ r: g.r.slice(), b: g.b, m: g.m > 1 ? g.m : pageM }); });
    });
    return out;
  }

  var tkOcrMaskIv = null;
  function tkOcrMask(on) {
    var ex = document.getElementById('tkOcrMask');
    if (!on) {
      if (tkOcrMaskIv) { clearInterval(tkOcrMaskIv); tkOcrMaskIv = null; }
      if (ex) ex.remove();
      return;
    }
    if (ex) return;
    var m = document.createElement('div');
    m.id = 'tkOcrMask';
    m.className = 'tk-omask';
    m.innerHTML = '<div class="tk-obox"><span class="tk-os"></span>' +
      '<b>正在识别，请稍后…</b><small>票面号码只在这台设备上算</small><i>0 s</i></div>';
    document.body.appendChild(m);
    var t0 = Date.now(), sec = m.querySelector('i');
    tkOcrMaskIv = setInterval(function () {
      if (!document.getElementById('tkOcrMask')) { clearInterval(tkOcrMaskIv); tkOcrMaskIv = null; return; }
      sec.textContent = Math.round((Date.now() - t0) / 1000) + ' s';
    }, 500);
  }
  function tkOcrSet(o) {
    state.tkOcr = o;
    tkOcrMask(!!o && o.st === 'run');
    render();
  }

  // 识别结果填进粘贴框：完整的在前，残缺的行在后（等用户补齐）
  function tkPasteSeed() {
    var a = (state.tkOcrLines || []).slice(), b = (state.tkOcrRaw || []).slice();
    return a.concat(b).join('\n');
  }

  function tkOcrWorker() {
    return tkTessLoad().then(function () {
      if (TK_WK) return TK_WK;
      return Tesseract.createWorker('eng', 1, {
        workerPath: TK_TESS_DIR + 'worker.min.js',   // 都从本地取，不再联网下载
        corePath: TK_TESS_DIR,
        langPath: TK_TESS_DIR,
        gzip: true,
        workerBlobURL: false,
        cacheMethod: 'none'
      }).then(function (w) {
        TK_WK = w;
        return w.setParameters({ tessedit_char_whitelist: '0123456789 ' }).then(function () { return w; });
      });
    });
  }

  // 整张识别一遍，顺便拿到每一行的框（Tesseract blocks 结果），按框逐行放大重认更准
  function tkOcrDetect(src) {
    return tkOcrWorker().then(function (w) {
      return w.setParameters({ tessedit_char_whitelist: '0123456789 ', tessedit_pageseg_mode: '6' }).then(function () {
        return w.recognize(src, {}, { text: true, blocks: true });
      }).then(function (out) {
        var d = (out && out.data) || {}, lines = [];
        (d.blocks || []).forEach(function (b) {
          (b.paragraphs || []).forEach(function (p) {
            (p.lines || []).forEach(function (l) {
              if (l.bbox && l.text && (l.text.match(/\d/g) || []).length >= 4) lines.push(l);
            });
          });
        });
        return { text: d.text || '', lines: lines };
      });
    });
  }

  // 按框裁一条行（左右留白、矮行放大到 ~76px 高）
  function tkOcrCropBox(src, b) {
    var padY = Math.max(3, Math.round((b.y1 - b.y0) * 0.22));
    var y = Math.max(0, b.y0 - padY), y2 = Math.min(src.height, b.y1 + padY);
    var x = Math.max(0, b.x0 - 6), x2 = Math.min(src.width, b.x1 + 6);
    var hh = y2 - y, ww = x2 - x;
    if (hh < 8 || ww < 20) return null;
    var sc = Math.max(1, Math.min(3, Math.round(76 / hh)));
    var cv = document.createElement('canvas');
    cv.width = Math.round(ww * sc); cv.height = Math.round(hh * sc);
    var g = cv.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.drawImage(src, x, y, ww, hh, 0, 0, cv.width, cv.height);
    return cv;
  }

  function tkOcrLineTexts(src, boxes) {
    var texts = [], seq = Promise.resolve();
    boxes.slice(0, 14).forEach(function (b) {
      seq = seq.then(function () {
        var cv = tkOcrCropBox(src, b);
        if (!cv) return null;
        return tkOcrWorker().then(function (w) {
          return w.setParameters({ tessedit_char_whitelist: '0123456789 ', tessedit_pageseg_mode: '7' }).then(function () {
            return w.recognize(cv);
          }).then(function (r) {
            if (r && r.data && r.data.text) {
              texts.push({ t: r.data.text, src: 'band' });
              if (window.__TK_DEBUG) console.log('[ocr-line]', r.data.text.replace(/\n/g, ' '));
            }
          }).catch(function () { /* 单行失败不中断 */ });
        });
      });
    });
    return seq.then(function () { return texts; });
  }

  window.TK_OCR = function () {
    if (!state.tkPhoto) return toast('先拍一张或选一张票面');
    if (state.tkOcr && state.tkOcr.st === 'run') return;
    // v1171：这张图是原生拍的，原图还在壳里 —— 直接让它重认一遍（比 Tesseract 快得多）
    if (state.tkNative) {
      var h = nativeOcr();
      if (h) {
        tkOcrSet({ st: 'run', msg: '正在识别，请稍后…' });
        try { h.postMessage({ act: 'redo' }); } catch (e) { tkOcrSet({ st: 'err', msg: '识别请求没发出去，点「再识别一次」重试' }); }
        return;
      }
    }
    tkOcrSet({ st: 'run', msg: '正在识别，请稍后…' });
    var allItems = null;
    tkOcrBase().then(function (s) {
      var sk = tkOcrSkew(s.bin);
      var bin = tkOcrRotate(s.bin, sk), gray = tkOcrRotate(s.gray, sk);
      if (window.__TK_DEBUG) console.log('[ocr-skew]', sk);
      return tkOcrDetect(bin).then(function (det) {
        var boxes = det.lines.map(function (l) { return l.bbox; });
        if (!boxes.length) {
          boxes = tkOcrBands(bin).map(function (b) { return { x0: 2, y0: b[0], x1: bin.width - 2, y1: b[1] }; });
        }
        if (window.__TK_DEBUG) console.log('[ocr-boxes]', boxes.length);
        return tkOcrLineTexts(gray, boxes).then(function (lines) {
          allItems = [{ t: det.text, src: 'whole' }].concat(lines);
          var m = tkOcrMerge(allItems);
          if (m.ok.length || m.partial.length) return m;
          // 灰度逐行也不成，用二值图逐行再试一遍
          tkOcrSet({ st: 'run', msg: '正在识别，请稍后…' });
          return tkOcrLineTexts(bin, boxes).then(function (l2) {
            allItems = [{ t: det.text, src: 'whole' }].concat(l2);
            return tkOcrMerge(allItems);
          });
        });
      });
    }).then(function (res) {
      state.tkOcrLines = res.ok;
      state.tkOcrRaw = res.partial;
      if (window.__TK_DEBUG) console.log('[ocr]', JSON.stringify(res));
      var ways = allItems ? tkOcrWays(allItems) : [];
      if (ways.length) {
        var nb = ways.reduce(function (a, w) { return a + tkBetCount(w) * (w.m || 1); }, 0);
        var isSheet = ways.some(function (w) { return w.d || (w.r && w.r.length > 6) || Array.isArray(w.b); });
        tkOcrSet({ st: 'done', n: nb, msg: (isSheet ? '认出 1 张' + (ways[0].d ? '胆拖' : '复式') + '票 · 共 ' : '认出 ') + nb + ' 注，已自动核对（点「继续录入」可修正）' });
        tkAutoImport(ways);
        return;
      }
      var msgTxt = res.ok.length
        ? ('认出 ' + res.ok.length + ' 注' + (res.partial.length ? '，另有 ' + res.partial.length + ' 行只读到部分数字（已填在下方，补齐再导入）' : '，已自动核对（点「继续录入」可修正）'))
        : (res.partial.length ? ('只读到 ' + res.partial.length + ' 行不完整的号码，已填在下方，补齐再导入') : '没读出号码，改用下方手动录入或粘贴');
      tkOcrSet({ st: (res.ok.length || res.partial.length) ? 'done' : 'fail', n: res.ok.length, msg: msgTxt });
      if (res.ok.length) tkAutoImport(res.ok);   // 认全了就自动入票并出结果
    }).catch(function (e) {
      tkOcrSet({ st: 'err', msg: (e && e.message) ? e.message : '识别出错了，点「再识别一次」重试' });
    });
  };


  // v1171：壳识别完把结果递回来 —— {lines:[{t:'09 11 22 27 30 33 05'}], photo:'data:image/jpeg;base64,…', err:''}
  window.XCZ_OCR_RESULT = function (j) {
    j = j || {};
    var err = String(j.err || '');
    if (err && err !== 'cancel') toast(err);
    if (err === 'cancel') return;
    if (!j.photo && !(j.lines && j.lines.length)) return;

    if (j.photo) {
      state.tkPhoto = j.photo;
      state.tkPhotoHi = j.photo;
      state.tkNative = 1;
      state.tkWinPop = 0;
    }
    // 原生给的是「一行一条」的真实文本行；整页读一遍，复式/胆拖才认得出来
    var items = (j.lines || []).map(function (x) { return { t: (x && x.t) || '', src: 'band' }; });
    if (items.length) items.push({ t: items.map(function (x) { return x.t; }).join('\n'), src: 'whole' });
    var m = tkOcrMerge(items);
    var ways = tkOcrWays(items);            // 复式/胆拖/倍数 → 结构化注
    state.tkOcrLines = m.ok;
    state.tkOcrRaw = m.partial;
    // 票上印着期号就直接切到那一期，省得人再去挑
    var issueHint = '';
    if (j.issue) {
      var code = String(j.issue);
      var hit = (D.all || []).filter(function (d) { return String(d && d[0]) === code; })[0];
      // 不管本地有没有这期数据都要切过去：没切的话会拿上一期去核对，给出错的「没中奖」
      if (/^20\d{5}$/.test(code)) {
        state.tkIssue = code;
        if (hit) issueHint = '第 ' + code + ' 期';
        else issueHint = '票上是第 ' + code + ' 期，暂未开出';
      } else if (hit) { state.tkIssue = code; issueHint = '第 ' + code + ' 期'; }
    }
    render();

    if (ways.length) {
      var nb = ways.reduce(function (a, w) { return a + tkBetCount(w) * (w.m || 1); }, 0);
      var isSheet = ways.some(function (w) { return w.d || (w.r && w.r.length > 6) || Array.isArray(w.b); });
      tkOcrSet({ st: 'done', n: nb, msg: (isSheet ? '认出 1 张' + (ways[0].d ? '胆拖' : '复式') + '票 · 共 ' : '认出 ') + nb + ' 注，已自动核对（点「继续录入」可修正）' });
      if (issueHint) toast(issueHint);
      tkAutoImport(ways);         // 认全了直接入票并出结果
    } else if (m.ok.length) {
      tkOcrSet({ st: 'done', n: m.ok.length, msg: '认出 ' + m.ok.length + ' 注' +
        (m.partial.length ? '，另有 ' + m.partial.length + ' 行只读到部分数字（已填在下方，补齐再导入）' : '，已自动核对（点「继续录入」可修正）') });
      if (issueHint) toast(issueHint);
      tkAutoImport(m.ok);          // 认全了直接入票并出结果
    } else if (m.partial.length) {
      tkOcrSet({ st: 'done', n: 0, msg: '只读到 ' + m.partial.length + ' 行不完整的号码，已填在下方，补齐再导入' });
      if (issueHint) toast(issueHint);
    } else {
      tkOcrSet({ st: 'fail', msg: '没读出号码，改用下方手动录入或粘贴' });
    }
  };

  // 手工录入可能开在弹窗里：弹窗开着就只重绘弹窗，别整页重来把滚动位置跳走
  function tkAfterPick() {
    if (state.tkManPop && document.getElementById('tkManMask')) { tkManRefresh(); return; }
    render();
  }
  window.TKR = function (n) {
    // 标胆模式：点红球＝标成「胆」（每注必含），再点一下取消
    if (state.tkDanOn) {
      var di = state.tkD.indexOf(n);
      if (di >= 0) { state.tkD.splice(di, 1); }
      else if (state.tkD.length >= 5) return toast('胆球最多 5 个');
      else {
        var ri0 = state.tkR.indexOf(n);
        if (ri0 >= 0) state.tkR.splice(ri0, 1);
        if (state.tkR.length + state.tkD.length >= 12) return toast('胆加拖最多 12 个红球');
        state.tkD.push(n);
      }
      state.tkD.sort(function (a, b) { return a - b; });
      return tkAfterPick();
    }
    var i = state.tkR.indexOf(n);
    if (i >= 0) state.tkR.splice(i, 1);
    else if (state.tkR.length + state.tkD.length >= 12) return toast('复式最多选 12 个红球');
    else state.tkR.push(n);
    tkAfterPick();
  };
  window.TKB = function (n) {
    var i = state.tkB.indexOf(n);
    if (i >= 0) state.tkB.splice(i, 1);
    else state.tkB.push(n);
    tkAfterPick();
  };
  window.TK_DAN = function () { state.tkDanOn = state.tkDanOn ? 0 : 1; tkAfterPick(); };
  window.TK_CLR = function () { state.tkR = []; state.tkB = []; state.tkD = []; state.tkDanOn = 0; state.tkPasteTxt = ''; tkAfterPick(); };
  window.TK_MULT = function (n) { state.tkMultPick = Math.max(1, Math.min(99, +n || 1)); tkAfterPick(); };
  window.TK_PASTE_TX = function (el) { state.tkPasteTxt = el ? el.value : ''; };
  window.TK_ADD = function () {
    var D = state.tkD.length, need = 6 - D;
    if (D > 5) return toast('胆球最多 5 个');
    if (!D && state.tkR.length < 6) return toast('红球至少选 6 个（多选就是复式）');
    if (D && state.tkR.length < need) return toast('胆 ' + D + ' 个，拖球至少要 ' + need + ' 个');
    if (!state.tkB.length) return toast('蓝球至少选 1 个');
    var w = {
      r: state.tkR.slice().sort(function (a, b) { return a - b; }),
      b: state.tkB.slice().sort(function (a, b) { return a - b; }),
      m: state.tkMultPick || 1
    };
    if (D) w.d = state.tkD.slice().sort(function (a, b) { return a - b; });
    state.tkWays.push(w);
    state.tkR = []; state.tkB = []; state.tkD = []; state.tkDanOn = 0; state.tkPasteTxt = '';
    state.tkManPop = 0;
    tkManClose();
    render();
  };
  window.TK_DEL = function (i) { state.tkWays.splice(i, 1); render(); };
  window.TK_ISSUE = function (code) { state.tkIssue = code; render(); };
  window.TK_CHECK = function () {
    if (!state.tkWays.length) return toast('先把票上的注加进来');
    if (!tkPickDraw(tkIssueCode())) {
      state.tkShow = 'result'; state.tkWinPop = 0; render();
      return toast('当前期暂未开出，您可以设置提醒哦');
    }
    state.tkShow = 'result';
    state.tkWinPop = 1;       // 核对结果统一用弹窗
    render();
    tkWinPop();
  };
  // 未开奖的票：把提醒设给这张票的期号（提醒本身只认「待开奖期」）
  window.TK_ALERT_OPEN = function (code) {
    var m = D && D.meta;
    if (!m) return;
    if (String(code) !== String(m.next)) {
      return toast('第 ' + code + ' 期不在待开奖名单里，现在只能设第 ' + m.next + ' 期的提醒');
    }
    TOGGLE_REMIND();
  };
  // 继续录入：回到录入态并直接打开手工录入弹窗
  window.TK_EDIT = function () {
    state.tkShow = 'pick'; state.tkWinPop = 0; render(); TK_MANOPEN();
  };
  window.TK_PASTE = function () {
    var box = $('#tkPaste');
    if (!box || !box.value.trim()) return toast('先把号码粘进来');
    var lines = box.value.split(/\n|;/);
    // 整段贴的是复式/胆拖票面（带 红胆/红拖/红复/蓝复/倍数 这类标签）→ 整页读
    var sheet = tkOcrSheet(lines);
    if (sheet && sheet.length) {
      var w0 = sheet[0];
      var o = { r: w0.r.slice(), b: Array.isArray(w0.b) ? w0.b.slice() : w0.b, m: w0.m || 1 };
      if (w0.d && w0.d.length) o.d = w0.d.slice();
      state.tkWays.push(o);
      box.value = '';
      state.tkPasteTxt = '';
      tkAfterPick();
      return toast('已导入 1 组（' + (tkBetCount(o) * (o.m || 1)) + ' 注）');
    }
    var added = 0, bad = 0;
    lines.forEach(function (ln) {
      var nums = (ln.match(/\d{1,2}/g) || []).map(Number);
      if (!nums.length) return;
      var reds = nums.slice(0, 6).filter(function (n) { return n >= 1 && n <= 33; });
      var blue = nums.length >= 7 ? nums[6] : 0;
      var uniq = [];
      reds.forEach(function (n) { if (uniq.indexOf(n) < 0) uniq.push(n); });
      if (uniq.length !== 6 || !(blue >= 1 && blue <= 16)) { bad++; return; }
      state.tkWays.push({ r: uniq.sort(function (a, b) { return a - b; }), b: blue, m: tkMult(ln) });
      added++;
    });
    box.value = '';
    state.tkPasteTxt = '';
    tkAfterPick();
    toast(added ? ('已导入 ' + added + ' 注' + (bad ? '，' + bad + ' 行格式不对' : '')) : '没认出一注，格式：09 11 22 27 30 33 05');
  };
  window.TK_SAVE = function () {
    if (!state.tkWays.length) return toast('先把票上的注加进来');
    var res = tkRows();
    var rec = {
      id: Date.now(), code: res.code, ways: state.tkWays,
      lv: res.win, total: res.total, n: res.n,
      time: new Date().toISOString().slice(5, 16).replace('T', ' ')
    };
    var put = function (thumb) {
      if (thumb) rec.thumb = thumb;
      tkRecords().unshift(rec);
      if (tkRecords().length > 12) tkRecords().length = 12;
      if (tkPersist()) { render(); toast('已存到本机票夹'); }
    };
    if (state.tkPhoto) tkCompress(dataURLtoBlob(state.tkPhoto), 260, 0.5, function (u) { put(u); });
    else put('');
  };
  function dataURLtoBlob(url) {
    var parts = url.split(','), bstr = atob(parts[1]), mime = parts[0].match(/:(.*?);/)[1];
    var u8 = new Uint8Array(bstr.length);
    for (var i = 0; i < bstr.length; i++) u8[i] = bstr.charCodeAt(i);
    return new Blob([u8], { type: mime });
  }
  window.TK_DELREC = function (id) {
    TK_RECS = tkRecords().filter(function (r) { return r.id !== id; });
    tkPersist(); render();
  };

  /* ================= 开奖直播（官网按期录像） ================= */
  /* 官方直播流：tv-wangsu.cwl.gov.cn，HLS + SM3 签名的 wsSecret（与官网 kkzb 页同一套算法） */
  var LV_KEY = 'kR3N4#qwoRTM', LV_PATH = '/channels/fckj/kjzb/playlist.m3u8';
  var lvHls = null, lvTimer = null;

  function lvLiveUrl() {
    var t = String(Math.floor((Date.now() + 5 * 3600 * 1000) / 1000)).slice(0, 10);
    var hash = (typeof sm3 === 'function') ? sm3(LV_KEY + LV_PATH + t) : '';
    return 'https://tv-wangsu.cwl.gov.cn' + LV_PATH + '?wsSecret=' + hash + '&wsTime=' + t;
  }

  // 直播时段：开奖日（周二 / 四 / 日）21:14–21:40
  function lvWin() {
    var now = new Date(), day = now.getDay();
    var sec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    var on = (day === 0 || day === 2 || day === 4) && sec >= 21 * 3600 + 14 * 60 && sec <= 21 * 3600 + 40 * 60;
    var d = new Date(now.getTime());
    d.setHours(21, 14, 0, 0);
    if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
    while ([0, 2, 4].indexOf(d.getDay()) < 0) d.setDate(d.getDate() + 1);
    var left = Math.max(0, d.getTime() - now.getTime());
    var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    return {
      on: on, left: left, next: d,
      text: p2(Math.floor(left / 3600000)) + ':' + p2(Math.floor(left / 60000 % 60)) + ':' + p2(Math.floor(left / 1000 % 60))
    };
  }

  function lvStop() {
    if (lvTimer) { clearInterval(lvTimer); lvTimer = null; }
    if (lvHls) { try { lvHls.destroy(); } catch (e) { } lvHls = null; }
    var v = document.getElementById('lvLive');
    if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) { } }
  }

  /* ---------- 开奖提醒：本机定时 + 服务端 Web Push（关掉页面也能收） ---------- */
  var AL_KEY = 'ssq_alert', alTimer = null, alPush = null; // alPush: 'ok' | 'none' | 'off'
  // v1170：壳（iOS）里提醒交给本地通知，开关状态以壳为准（__XCZ_AL 由壳在文档开始前注入）
  function nativeAl() {
    try {
      return (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.xczalert) || null;
    } catch (e) { return null; }
  }
  function alOn() {
    if (typeof window.__XCZ_AL === 'number') return window.__XCZ_AL === 1;
    try { return localStorage.getItem(AL_KEY) === '1'; } catch (e) { return false; }
  }
  function alSet(v) {
    window.__XCZ_AL = v ? 1 : 0;
    var h = nativeAl();
    if (h) { try { h.postMessage({ act: 'set', on: !!v }); } catch (e) { } return; }
    try { if (v) localStorage.setItem(AL_KEY, '1'); else localStorage.removeItem(AL_KEY); } catch (e) { }
  }
  // 壳处理完权限后回写真实结果：1 开 / 0 关 / 2 权限被拒
  window.XCZ_AL_RESULT = function (n) {
    window.__XCZ_AL = n === 1 ? 1 : 0;
    toast(n === 1 ? '已开启：开奖日 21:09 系统通知'
      : n === 2 ? '没打开通知权限，请到「设置 → 通知 → 小彩主」里允许'
        : '已关闭开奖提醒');
    try { window.RENDER && window.RENDER(); } catch (e) { }
  };
  function alNext() {
    var d = new Date();
    d.setHours(21, 9, 0, 0);              // 开奖 21:15，提前 5 分钟（21:10）提醒
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    while ([0, 2, 4].indexOf(d.getDay()) < 0) d.setDate(d.getDate() + 1);
    return d;
  }
  function alertSchedule() {
    if (alTimer) { clearTimeout(alTimer); alTimer = null; }
    if (!alOn()) return;
    if (nativeAl()) return;   // v1170：壳里由系统本地通知负责，页面不再重复弹
    var wait = Math.max(3000, alNext().getTime() - Date.now());
    alTimer = setTimeout(function () {
      if (window.Notification && Notification.permission === 'granted') return; // 有推送就交给服务端
      var issue = D && D.meta ? D.meta.next : '';
      toast((issue ? '第 ' + issue + ' 期' : '今晚') + ' 21:15 开奖，直播 21:14 开始');
      alertSchedule();
    }, wait);
  }

  function pushReady() {
    return 'serviceWorker' in navigator && 'PushManager' in window && window.isSecureContext;
  }
  function b64u(s) {
    s = (s + '==='.slice(0, (4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
    var raw = atob(s);
    var a = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) a[i] = raw.charCodeAt(i);
    return a;
  }
  // 订阅 / 退订服务端推送
  function pushToggle(on, done) {
    if (!pushReady()) { done('none'); return; }
    var settled = false, wait = setTimeout(function () {
      if (settled) return; settled = true;
      done('slow');            // 订阅服务没响应（如国内网络到不了 FCM）
    }, 8000);
    var finish = function (st) { if (settled) return; settled = true; clearTimeout(wait); done(st); };
    navigator.serviceWorker.ready.then(function (reg) {
      if (!on) {
        return reg.pushManager.getSubscription().then(function (sub) {
          if (!sub) return 'none';
          var body = JSON.stringify({ endpoint: sub.endpoint });
          return sub.unsubscribe().then(function () {
            return fetch('api/unsub', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body })
              .catch(function () { });
          }).then(function () { return 'off'; });
        });
      }
      return fetch('api/config', { cache: 'no-store' }).then(function (r) { return r.json(); })
        .then(function (cfg) {
          return reg.pushManager.getSubscription().then(function (exist) {
            return exist || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(cfg.vapid) });
          });
        })
        .then(function (sub) {
          return fetch('api/sub', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sub)
          });
        })
        .then(function (r) { return r.ok ? 'ok' : 'none'; });
    }).then(finish, function (e) { finish('none'); });
  }

  window.TK_ALERT = function () {
    var on = !alOn();
    alSet(on);
    // v1170：壳里交给本地通知（权限框和结果都由壳回写，见 XCZ_AL_RESULT）
    if (nativeAl()) return;
    if (!on) {
      pushToggle(false, function () { alPush = 'off'; render(); });
      alertSchedule(); render(); toast('已关闭开奖提醒');
      return;
    }
    var afterPerm = function (perm) {
      alertSchedule();
      if (perm !== 'granted' || !pushReady()) { alPush = 'none'; render(); toast('已开启：只在本页提醒（通知未授权）'); return; }
      pushToggle(true, function (st) {
        alPush = st;
        render();
        toast(st === 'ok' ? '已开启：关掉页面也能收到推送'
          : st === 'slow' ? '推送服务没响应（国内网络常连不上 FCM），先按本页提醒走'
            : '已开启：只在本页提醒（推送订阅失败）');
      });
    };
    if (window.Notification && Notification.permission === 'default') {
      render();
      Notification.requestPermission().then(afterPerm, function () { afterPerm('denied'); });
      return;
    }
    afterPerm(window.Notification ? Notification.permission : 'denied');
  };
  window.TK_ALERT_TEST = function () {
    var h = nativeAl();
    if (h) {
      try { h.postMessage({ act: 'test' }); toast('5 秒后会弹一条测试通知'); } catch (e) { }
      return;
    }
    window.TK_PUSH_TEST();
  };
  window.TK_PUSH_TEST = function () {
    toast('正在发测试推送…');
    fetch('api/test', { method: 'POST' }).then(function (r) { return r.json(); }).then(function (d) {
      toast(d && d.ok ? '测试推送已发（' + d.sent + ' 台设备）' : '没发出去，检查服务或通知权限');
    }).catch(function () { toast('推送服务没启动，先运行 push_server.py'); });
  };
  // 进页面时对齐一次订阅状态（避免本地开关开着但服务端没订阅）
  function pushSync() {
    if (!alOn() || !pushReady()) return;
    if (window.Notification && Notification.permission !== 'granted') { alPush = 'none'; return; }
    pushToggle(true, function (st) { alPush = st; });
  }

  function lvLiveCard() {
    var s = lvWin();
    var h = '<div class="card lv-live-card"><div class="card-h"><h3>开奖直播</h3>' +
      '<span class="sub" id="lvLiveSub">' + (s.on ? '直播中 · 现场摇奖' : '距离直播 <b id="lvCount">' + s.text + '</b>') + '</span></div>';
    h += '<div class="lv-livebox" id="lvLiveBox">' + (s.on
      ? '<video id="lvLive" class="lv-livevid" playsinline controls muted autoplay></video>'
      : '<div class="lv-liveph"><img src="assets/ssq_mark.png" alt=""><b>每周二 / 四 / 日 21:15 现场摇奖</b>' +
      '<span>21:14 开播，现在不是直播时段，可以先看下面的往期录像</span></div>') + '</div>';
    h += '<div class="tk-act">' +
      '<button class="btn primary" onclick="LIVE.watch()">' + (s.on ? '▶ 播放直播' : '▶ 试一试直播流') + '</button>' +
      '<button class="btn" onclick="window.open(\'https://www.cwl.gov.cn/ygkj/kjzb/\',\'_blank\')">官网直播页</button></div>' +
      '<div class="lv-alert"><div class="lv-alert-t"><b>开奖提醒</b><span>' +
      (alOn()
        ? (nativeAl() ? '已开启：开奖日 21:09 系统通知'
          : (alPush === 'ok' ? '已接推送：关掉页面也能收到'
            : (pushReady() ? '开奖前 5 分钟在本页提醒（推送未订阅）' : '开奖前 5 分钟在本页提醒（此处不支持推送）')))
        : (nativeAl() ? '开奖日 21:09 系统通知提醒' : '开奖前 5 分钟提醒一次')) +
      '</span></div><button class="sw' + (alOn() ? ' on' : '') + '" onclick="TK_ALERT()" aria-label="开奖提醒"><i></i></button></div>' +
      ((alPush === 'ok' || nativeAl()) ? '<div class="lv-alert-more"><button onclick="TK_ALERT_TEST()">' +
        (nativeAl() ? '发一条测试通知' : '发一条测试推送') + '</button></div>' : '') +
      '<div class="lv-note2">' + (nativeAl()
        ? '由手机系统在每周二 / 四 / 日 21:09 发本地通知，App 没开也能收到；不需要联网推送服务。开奖时间：21:15。'
        : '推送由本机 `push_server.py` 在开奖日 21:10 发出，走系统通知；网页版另留一层页面内提醒兜底。开奖时间：每周二 / 四 / 日 21:15。') + '</div></div>';
    return h;
  }

  // 进页面：直播时段自动连流，非直播时段跑倒计时，到点自动切换
  function lvLiveAuto() {
    var s = lvWin();
    // v905：直播时段的自动连流，改用挂在 window 上的播放器（IIFE 里的 LIVE 是 live.json 数据，没有 watch 方法）
    if (s.on) { if (window.LIVE && window.LIVE.watch) window.LIVE.watch(); return; }
    if (lvTimer) { clearInterval(lvTimer); lvTimer = null; }
    lvTimer = setInterval(function () {
      var el = document.getElementById('lvCount');
      if (!el) { clearInterval(lvTimer); lvTimer = null; return; }
      var cur = lvWin();
      if (cur.on) { render(); return; }
      el.textContent = cur.text;
    }, 1000);
  }

  function viewLiveList() {
    var h = lvLiveCard();

    h += '<div class="card lv-hist"><div class="card-h"><h3>往期录像</h3><span class="sub">最近 8 期</span></div>';
    D.all.slice(-8).reverse().forEach(function (d, i) {
      h += '<div class="lv-row"><div class="lv-row-hd">' +
        '<span class="lv-iss">' + d[0] + '</span>' +
        (i === 0 ? '<i class="lv-new">最新</i>' : '') +
        '<span class="lv-date">' + d[1].slice(5).replace('-', '/') + '<em>' + weekOf(d[1]) + '</em></span>' +
        '<button class="lv-go" onclick="LIVE.open(\'' + d[0] + '\',\'' + d[1] + '\')">' +
        '<svg viewBox="0 0 24 24" width="9" height="9" aria-hidden="true"><path d="M8 5l12 7-12 7z" fill="currentColor"/></svg>回放</button>' +
        '</div>' +
        '<div class="lv-nums">' + d[2].map(function (n) { return ball(n, false, 'xs'); }).join('') +
        ball(d[3], true, 'xs') + '</div></div>';
    });
    h += '</div>';
    h += '<div class="disclaim">录像来源：中国福利彩票官方网站（video.cwl.gov.cn）。页面只提供按期回放入口，不转码、不缓存。</div>';
    return h;
  }

  /* ================= 模拟选号（本地随机，不是预测） ================= */
  var SIM_NUMS = [1, 5, 10, 20];
  var SIM_MODES = [{ k: 'even', t: '均匀' }, { k: 'hot', t: '偏热' }, { k: 'cold', t: '偏冷' }];

  function redFreq(nD) {
    var from = Math.max(0, D.all.length - nD), cnt = new Array(34).fill(0);
    D.all.slice(from).forEach(function (d) { d[2].forEach(function (n) { cnt[n]++; }); });
    return cnt;
  }
  function simOne(mode, cnt, total) {
    var pool = [], i;
    for (i = 1; i <= 33; i++) pool.push(i);
    var wt = function (n) {
      if (mode === 'even' || !total) return 1;
      var f = cnt[n] / total;
      return mode === 'hot' ? (0.3 + f * 2.4) : (0.3 + (1 - f) * 2.4);
    };
    var reds = [];
    while (reds.length < 6) {
      var ws = pool.map(wt), sum = 0, k = 0;
      for (i = 0; i < ws.length; i++) sum += ws[i];
      var r = Math.random() * sum;
      for (i = 0; i < ws.length; i++) { r -= ws[i]; if (r <= 0) { k = i; break; } }
      reds.push(pool[k]); pool.splice(k, 1);
    }
    return { r: reds.sort(function (a, b) { return a - b; }), b: Math.floor(Math.random() * 16) + 1 };
  }
  window.SIM_N = function (n) { state.simN = n; render(); };
  window.SIM_MODE = function (k) { state.simMode = k; render(); };
  window.SIM_GO = function () {
    var cnt = redFreq(30), total = 30 * 6;
    state.simRes = [];
    for (var i = 0; i < state.simN; i++) state.simRes.push(simOne(state.simMode, cnt, total));
    render();
  };
  window.SIM_CP = function () {
    if (!state.simRes.length) return toast('先机选一批号码');
    var txt = state.simRes.map(function (w) { return w.r.map(pad).join(' ') + ' ' + pad(w.b); }).join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast('已复制 ' + state.simRes.length + ' 注'); }, function () { toast('复制失败，手动截图吧'); });
    else toast('这台设备不支持一键复制');
  };

  function viewSimPick() {
    var h = '<div class="card"><div class="card-h"><h3>模拟选号</h3><span class="sub">只生成号码，不投注</span></div>';
    h += '<div class="sim-row"><span class="sim-lab">注数</span><div class="chips">';
    SIM_NUMS.forEach(function (n) {
      h += '<button class="chip' + (state.simN === n ? ' on' : '') + '" onclick="SIM_N(' + n + ')">' + n + ' 注</button>';
    });
    h += '</div></div>';
    h += '<div class="sim-row"><span class="sim-lab">偏向</span><div class="chips">';
    SIM_MODES.forEach(function (m) {
      h += '<button class="chip' + (state.simMode === m.k ? ' on' : '') + '" onclick="SIM_MODE(\'' + m.k + '\')">' + m.t + '</button>';
    });
    h += '</div></div>';
    h += '<div class="tk-act"><button class="btn primary" onclick="SIM_GO()">机选 ' + state.simN + ' 注</button>' +
      '<button class="btn" onclick="SIM_CP()">复制号码</button></div>';
    h += '<div class="tk-tip">「偏热 / 偏冷」只是按最近 30 期出现次数加权，让号码看起来更\"跟手\"，<b>不是预测</b>，也不改变中奖概率。</div>';
    h += '</div>';

    h += '<div class="card"><div class="card-h"><h3>本次结果</h3><span class="sub">只作号码参考，不参与兑奖</span></div>';
    if (!state.simRes.length) {
      h += '<div class="tk-empty">点上面「机选 N 注」生成一批号码</div>';
    } else {
      state.simRes.forEach(function (w, i) {
        h += '<div class="sim-line"><span class="sim-no">' + (i + 1) + '</span>' +
          w.r.map(function (n) { return ball(n, false, 'xs'); }).join('') + ball(w.b, true, 'xs') + '</div>';
      });
    }
    h += '</div>';
    return h;
  }

  /* ================= 模拟摇奖：摇奖器（二级页）+ 选号单（三级页） ================= */
  var SK_KEY = 'ssq_sk_notes', SK_PLAN_KEY = 'ssq_sk_plans', SK_CNT_KEY = 'ssq_sk_cnt', SK_HIST_KEY = 'ssq_sk_hist', SK_CACHE = null;
  var skTimer = null, skCdTimer = null, skStepTimer = null, skEndTimer = null;

  // 顶部彩种横条：只做双色球，其余仅做陈列
  var SK_TYPES = [
    { t: '快乐8', c1: '#ffb3e0', c2: '#c05ce0' },
    { t: '七乐彩', c1: '#a8ddff', c2: '#3f7ce8' },
    { t: '7星彩', c1: '#ffe08a', c2: '#e8933b' },
    { t: '双色球', c1: '#ffd9f2', c2: '#a24ae2', on: 1 },
    { t: '大乐透', c1: '#a8ecc8', c2: '#2f9f74' },
    { t: '福彩3D', c1: '#d8b8ff', c2: '#7d4bd4' },
    { t: '排列5', c1: '#b3ccff', c2: '#4763d8' }
  ];
  // 球腹里浮着的球，位置只算一次，避免每次重绘乱跳
  var SK_PINS = (function () {
    var a = [], i;
    for (i = 0; i < 15; i++) {
      a.push({
        x: (10 + Math.random() * 74).toFixed(1),
        y: (43 + Math.random() * 43).toFixed(1),
        s: 9 + Math.round(Math.random() * 4),
        du: (1.1 + Math.random() * 1.3).toFixed(2),
        dx: Math.round(Math.random() * 20 - 10),
        dy: Math.round(Math.random() * 18 - 9)
      });
    }
    return a;
  })();

  function skNotes() {
    if (SK_CACHE) return SK_CACHE;
    try { SK_CACHE = JSON.parse(localStorage.getItem(SK_KEY) || '[]') || []; } catch (e) { SK_CACHE = []; }
    if (!Array.isArray(SK_CACHE)) SK_CACHE = [];
    return SK_CACHE;
  }
  function skPersist() {
    try { localStorage.setItem(SK_KEY, JSON.stringify(skNotes())); return true; }
    catch (e) { toast('本机存储满了，删几注再存'); return false; }
  }
  function skRedTxt(r) { return r.map(pad).join(', '); }
  function skTarget() {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((D && D.meta && D.meta.nextDate) || '');
    if (!m) return 0;
    return new Date(+m[1], +m[2] - 1, +m[3], 21, 15, 0).getTime();
  }
  function skCdText() {
    var tgt = skTarget();
    if (!tgt) return '待公布';
    var t = tgt - Date.now();
    if (t <= 0) return '正在开奖';
    var d = Math.floor(t / 864e5), h = Math.floor(t % 864e5 / 36e5),
      mi = Math.floor(t % 36e5 / 6e4), s = Math.floor(t % 6e4 / 1000);
    return (d ? d + '天' : '') + pad(h) + '时' + pad(mi) + '分' + pad(s) + '秒';
  }
  function skBallsHtml(res) {
    var h = '<div class="sk-row">', i;
    for (i = 0; i < 3; i++) h += '<span class="sk-rb" style="animation-delay:' + (i * 0.08).toFixed(2) + 's">' + pad(res.r[i]) + '</span>';
    h += '</div><div class="sk-row">';
    for (i = 3; i < 6; i++) h += '<span class="sk-rb" style="animation-delay:' + (i * 0.08).toFixed(2) + 's">' + pad(res.r[i]) + '</span>';
    h += '</div><div class="sk-row"><span class="sk-rb b" style="animation-delay:.48s">' + pad(res.b) + '</span></div>';
    return h;
  }

  window.__SKREFILL = function () {
    var list = document.querySelectorAll('.skc-ball'), i;
    for (i = 0; i < list.length; i++) {
      (function (el, ix) {
        var d = 14 * (13 - ix) + 16;
        el.style.transition = 'none';
        el.style.transform = 'translateY(-30px)';
        el.style.opacity = '.5';
        setTimeout(function () {
          el.style.transition = 'transform .40s cubic-bezier(.3,1.1,.45,1), opacity .30s ease';
          el.style.transform = '';
          el.style.opacity = '';
          setTimeout(function () { el.style.transition = ''; }, 470);
        }, d);
      })(list[i], i);
    }
  };
  /* v454 摇完：只更新文案与按钮，机台上的球保持在落底后的位置，不重建 DOM */
  window.__SK_LAND = function () {
    var board = document.querySelector('.skc-board');
    if (!board) { render(); return; }
    board.classList.remove('run'); board.classList.add('done');
    var bs = document.querySelector('.skc-bstate'); if (bs) bs.textContent = '已出号';
    var stage = board.querySelector('.skc-stage'); if (stage) stage.classList.remove('run');
    var res = state.skRes, notes = skNotes();
    var saved = !!res && notes.some(function (n) { return skSame(res, n); });
    var st = document.getElementById('skcSt');
    if (st) st.textContent = saved ? '已在这张选号单里 · 可再摇一组' : '摇好了 · 可存入选号单，也可以再摇一组';
    var bw = document.querySelector('.skc-barwrap'); if (bw && bw.parentNode) { bw.outerHTML = skcBarHtml(); }
    var mt = document.querySelector('.skc-meta'); if (mt && mt.parentNode) { mt.outerHTML = skcMetaHtml(); }
    var hs = document.querySelector('.skc-hist'); if (hs && hs.parentNode) { hs.outerHTML = skcHistHtml(); }
  };
  function skKillRaf() {
    if (window.__SKSTART) { clearTimeout(window.__SKSTART); window.__SKSTART = null; }
    if (window.__SKPRAF) { try { cancelAnimationFrame(window.__SKPRAF); } catch (e) { } }
    window.__SKPRAF = null;
    window.__SK_DRAIN = null;
  }
  /* v445 回收：先停风让球靠重力落底，再逐球错峰滑回原位 */
  window.skPhysStop = function (soft) {
    if (!soft) {
      if (window.__SKREPO) { clearTimeout(window.__SKREPO); window.__SKREPO = null; }
      skKillRaf();
      Array.prototype.forEach.call(document.querySelectorAll('.skc-ball'), function (el) {
        el.style.transition = ''; el.style.transform = '';
      });
      return;
    }
    if (window.__SK_DRAIN) { try { window.__SK_DRAIN(); } catch (e) { } }
    if (window.__SKREPO) clearTimeout(window.__SKREPO);
    window.__SKREPO = setTimeout(function () {
      window.__SKREPO = null;
      skKillRaf();
    }, 1900);
  };

  window.SK_TIP = function () { toast('这个工具只做双色球，其他彩种暂不做'); };
  window.SK_GO = function () {
    if (state.skRun) return;
    var res = simOne('even');
    state.skRun = true; state.skRes = res;
    skBumpCnt();
    if (skStepTimer) { clearTimeout(skStepTimer); skStepTimer = null; }
    if (skEndTimer) { clearTimeout(skEndTimer); skEndTimer = null; }
    render();

    var page = document.querySelector('.skc-page');
    var chute = document.querySelector('.skc-chute');
    var slots = document.querySelectorAll('.skc-slot');
    var balls = document.querySelectorAll('.skc-ball');
    if (!page || !chute || slots.length < 7) { state.skRun = false; render(); return; }
    var pr = page.getBoundingClientRect();
    var cr = chute.getBoundingClientRect();
    var sx = cr.left - pr.left + cr.width / 2;
    var sy = cr.top - pr.top + cr.height - 3;

    /* v429 物理翻滚：绝对坐标物理 + 相对 base 的位移渲染 */
    if (window.skPhysStop) window.skPhysStop();
    var drumEl = document.querySelector('.skc-drum');
    var PX = [];
    if (drumEl) {
      var dW = drumEl.offsetWidth, dH = drumEl.offsetHeight;
      var prx = dW / 2 - 18, pry = dH / 2 - 18;
      Array.prototype.forEach.call(balls, function (el) {
        var cs = getComputedStyle(el);
        var lx = parseFloat(cs.left) || 0, lb = parseFloat(cs.bottom) || 0;
        var bx = lx + 14 - dW / 2, by = dH / 2 - (lb + 14);
        PX.push({
          el: el, bx: bx, by: by,
          x: bx, y: by,
          vx: (Math.random() * 2 - 1) * 90,
          vy: (Math.random() * 2 - 1) * 60 - 40,
          rot: Math.random() * 360,
          wt: Math.random() * 0.5,
          nextWind: 0.3 + Math.random() * 0.6,
          gone: false
        });
      });
      var windOff = false;
      var plast = performance.now();
      var pstep = function (now) {
        var dt = Math.min(.034, (now - plast) / 1000);
        plast = now;
        var i, j, p, a, b;
        for (i = 0; i < PX.length; i++) {
          p = PX[i];
          if (p.gone) { p.el.style.transform = ''; continue; }
          if (windOff) {
            p.vx *= .97; p.vy *= .97;
            p.vy += 460 * dt;
          } else {
            p.wt += dt;
            if (p.wt > p.nextWind) {
              p.wt = 0;
              p.nextWind = 0.55 + Math.random() * 0.8;
              p.vy -= 112 + Math.random() * 132;
              p.vx += (Math.random() * 2 - 1) * 80;
            }
            p.vy += 352 * dt;
            p.vx += -p.y * 0.5 * dt + (Math.random() * 2 - 1) * 95 * dt;
            p.vy += p.x * 0.5 * dt;
            p.vx *= .992; p.vy *= .992;
          }
          var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
          if (sp > 232) { p.vx *= 232 / sp; p.vy *= 232 / sp; }
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.rot += sp * 2.6 * dt;
          var ex = p.x / prx, ey = p.y / pry;
          var ee = ex * ex + ey * ey;
          if (ee > 1) {
            var ef = Math.sqrt(ee);
            p.x /= ef; p.y /= ef;
            var gx = p.x / (prx * prx), gy = p.y / (pry * pry);
            var gl = Math.sqrt(gx * gx + gy * gy) || 1;
            gx /= gl; gy /= gl;
            var vn = p.vx * gx + p.vy * gy;
            if (vn > 0) { p.vx -= 1.9 * vn * gx; p.vy -= 1.9 * vn * gy; }
          }
          p.el.style.transform = 'translate(' + (p.x - p.bx).toFixed(1) + 'px,' + (p.y - p.by).toFixed(1) + 'px) rotate(' + p.rot.toFixed(0) + 'deg)';
        }
        for (i = 0; i < PX.length; i++) {
          a = PX[i];
          if (a.gone) continue;
          for (j = i + 1; j < PX.length; j++) {
            b = PX[j];
            if (b.gone) continue;
            var dx = b.x - a.x, dy = b.y - a.y;
            var dd = Math.sqrt(dx * dx + dy * dy) || .01;
            if (dd < 26) {
              var ox = dx / dd * (26 - dd) / 2, oy = dy / dd * (26 - dd) / 2;
              a.x -= ox; a.y -= oy; b.x += ox; b.y += oy;
              var tn = (b.vx - a.vx) * dx / dd + (b.vy - a.vy) * dy / dd;
              if (tn < 0) {
                a.vx += .55 * tn * dx / dd; a.vy += .55 * tn * dy / dd;
                b.vx -= .55 * tn * dx / dd; b.vy -= .55 * tn * dy / dd;
              }
            }
          }
        }
        window.__SKPRAF = requestAnimationFrame(pstep);
      };
      window.__SK_DRAIN = function () { windOff = true; };
      if (window.__SKSTART) { clearTimeout(window.__SKSTART); window.__SKSTART = null; }
      window.__SKSTART = setTimeout(function () {
        window.__SKSTART = null;
        window.__SKPRAF = requestAnimationFrame(pstep);
      }, 320);
    }

    var n = 0;
    function step() {
      if (n >= 7) {
        state.skRun = false;
        skStepTimer = null;
        skHistPush(res);
        if (window.skPhysStop) window.skPhysStop(true);
        if (skEndTimer) { clearTimeout(skEndTimer); skEndTimer = null; }
        skEndTimer = setTimeout(function () {
          skEndTimer = null;
          if (window.__SK_LAND) { try { window.__SK_LAND(); } catch (e) { render(); } } else { render(); }
          try { if (navigator.vibrate) navigator.vibrate(18); } catch (e) { }
        }, 1850);
        return;
      }
      var k = n;
      var slot = slots[k];
      var sr = slot.getBoundingClientRect();
      var ex = sr.left - pr.left + sr.width / 2;
      var ey = sr.top - pr.top + sr.height / 2;
      var dx = ex - sx, dy = ey - sy;

      var fly = document.createElement('i');
      fly.className = 'skc-fly' + (k === 6 ? ' b' : '');
      fly.style.left = (sx - 12) + 'px';
      fly.style.top = (sy - 12) + 'px';
      page.appendChild(fly);
      var offBall = balls[balls.length - 1 - k];
      if (offBall) {
        offBall.classList.add('off');
        for (var gi = 0; gi < PX.length; gi++) { if (PX[gi].el === offBall) PX[gi].gone = true; }
      }

      try {
        fly.animate([
          { transform: 'translate(0px,0px) scale(.84)', offset: 0, easing: 'cubic-bezier(.4,0,.9,.6)' },
          { transform: 'translate(' + dx * .42 + 'px,' + (dy * .42 - 34) + 'px) scale(.98)', offset: .36, easing: 'cubic-bezier(.2,.6,.5,1)' },
          { transform: 'translate(' + dx + 'px,' + (dy + 10) + 'px) scale(1.03)', offset: .82, easing: 'cubic-bezier(.1,.8,.3,1)' },
          { transform: 'translate(' + dx + 'px,' + (dy - 5) + 'px) scale(1)', offset: .92, easing: 'cubic-bezier(.3,0,.7,1)' },
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1)', offset: 1 }
        ], { duration: 400, fill: 'forwards' });
      } catch (e) { }


      setTimeout(function () {
        slot.classList.add('on');
        if (fly.parentNode) fly.parentNode.removeChild(fly);
        var st = document.getElementById('skcSt');
        if (st) {
          var t = k + 1;
          st.textContent = t < 6 ? ('第 ' + t + ' 个红球落槽 · 继续') :
            (t === 6 ? '红球齐了 · 最后摇蓝球' : '7 个球全部落槽');
        }
      }, 400);

      n++;
      skStepTimer = setTimeout(step, 430);
    }
    skStepTimer = setTimeout(step, 1150);   /* v425 先翻滚一会儿再出球 */
  };

  window.SK_USE = function (ix) {
    var a = skHist().slice().reverse(), x = a[ix];
    if (!x) return;
    state.skRes = { r: x.r.slice(), b: x.b };
    state.skRun = false;
    render();
    window.scrollTo(0, 0);
    toast('已载入这次摇出，可存入选号单');
  };

  window.SK_CLR = function () {
    if (skTimer) { clearTimeout(skTimer); skTimer = null; }
    if (skStepTimer) { clearTimeout(skStepTimer); skStepTimer = null; }
    if (skEndTimer) { clearTimeout(skEndTimer); skEndTimer = null; }
    if (window.skPhysStop) window.skPhysStop();
    if (!state.skRes && !state.skRun) return toast('现在还没有摇出号码');
    state.skRun = false; state.skRes = null; render();
    toast('已清空，可以再摇一次');
  };
  window.SK_SAVE = function () {
    if (!state.skRes) return toast('先点「开始摇奖」摇一组号码');
    var notes = skNotes();
    var dup = notes.some(function (n) { return skRedTxt(n.r) === skRedTxt(state.skRes.r) && n.b === state.skRes.b; });
    if (dup) return toast('这组号码已经在选号单里了');
    notes.push({ r: state.skRes.r.slice(), b: state.skRes.b, t: Date.now() });
    if (!skPersist()) return;
    render();
    toast('已存进选号单（' + notes.length + ' 注）');
  };
  window.SK_OPEN_LIST = function () { state.shakeList = true; render(); window.scrollTo(0, 0); };
  window.SK_CLOSE_LIST = function () { state.shakeList = false; render(); window.scrollTo(0, 0); };
  window.SK_ADD = function (n) {
    var notes = skNotes(), i, w;
    for (i = 0; i < n; i++) { w = simOne('even'); notes.push({ r: w.r, b: w.b, t: Date.now() }); }
    if (!skPersist()) return;
    render();
    toast('已机选 ' + n + ' 注');
  };
  window.SK_DEL = function (i) {
    var notes = skNotes();
    if (!notes[i]) return;
    notes.splice(i, 1);
    if (!skPersist()) return;
    render();
    toast('删掉 1 注');
  };
  window.SK_CLRALL = function () {
    if (!skNotes().length) return toast('选号单是空的');
    if (!window.confirm('把选号单里的号码全部清掉？')) return;
    skNotes().splice(0);
    if (!skPersist()) return;
    state.skRes = null;
    render();
    toast('选号单已清空');
  };
  window.SK_MULT = function (d) {
    var m = (state.skMult || 1) + d;
    if (m < 1) m = 1;
    if (m > 99) m = 99;
    state.skMult = m; render();
  };
  window.SK_EDIT = function (i) {
    var n = skNotes()[i];
    if (!n) return;
    state.skRes = { r: n.r.slice(), b: n.b };
    state.shakeList = false; state.skRun = false;
    render(); window.scrollTo(0, 0);
    toast('已载入这注，可以重摇或再存');
  };
  window.SK_SAVE_ALL = function () {
    var notes = skNotes(), m = state.skMult || 1;
    if (!notes.length) return toast('选号单是空的，先机选或摇号');
    var plans = [];
    try { plans = JSON.parse(localStorage.getItem(SK_PLAN_KEY) || '[]') || []; } catch (e) { plans = []; }
    if (!Array.isArray(plans)) plans = [];
    plans.push({ t: Date.now(), mult: m, notes: notes.map(function (n) { return { r: n.r.slice(), b: n.b }; }) });
    try { localStorage.setItem(SK_PLAN_KEY, JSON.stringify(plans.slice(-20))); }
    catch (e) { return toast('本机存储满了，删掉旧方案再存'); }
    render();
    toast('模拟方案已存本机（' + notes.length + ' 注 · ' + m + ' 倍）');
  };

  function skCnt() {
    try { return +(localStorage.getItem(SK_CNT_KEY) || 0) || 0; } catch (e) { return 0; }
  }
  function skBumpCnt() {
    try { localStorage.setItem(SK_CNT_KEY, String(skCnt() + 1)); } catch (e) { }
  }
  function skHist() {
    try {
      var a = JSON.parse(localStorage.getItem(SK_HIST_KEY) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function skHistPush(res) {
    var a = skHist();
    a.push({ t: Date.now(), r: res.r.slice(), b: res.b });
    try { localStorage.setItem(SK_HIST_KEY, JSON.stringify(a.slice(-30))); } catch (e) { }
  }
  function skSame(a, b) {
    return !!(a && b) && skRedTxt(a.r) === skRedTxt(b.r) && a.b === b.b;
  }
  function skClock(ts) {
    var d = new Date(ts), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    return p2(d.getHours()) + ':' + p2(d.getMinutes());
  }

  function skcLbl() {
    var res = state.skRes, saved = !!res && skNotes().some(function (n) { return skSame(res, n); });
    if (state.skRun) return { l: '摇奖中…', a: '', c: ' dis' };
    if (res && !saved) return { l: '存入选号单', a: 'SK_SAVE()', c: '' };
    if (res && saved) return { l: '再摇一组', a: 'SK_GO()', c: '' };
    return { l: '开始摇奖', a: 'SK_GO()', c: '' };
  }
  function skcBarHtml() {
    var res = state.skRes, notes = skNotes();
    var saved = !!res && notes.some(function (n) { return skSame(res, n); });
    var v = skcLbl();
    return '<div class="skc-barwrap">' +
      '<button class="skc-mini" onclick="SK_CLR()"><i>' + IC.trash + '</i><span>清空</span></button>' +
      '<button class="skc-mini" onclick="SK_OPEN_LIST()">' +
      (notes.length ? '<em class="skc-badge">' + notes.length + '</em>' : '') +
      '<i>' + IC.doc + '</i><span>选号单</span></button>' +
      ((res && !state.skRun && !saved) ? '<button class="skc-mini" onclick="SK_GO()">' +
        '<i class="skc-again-ic">↻</i><span>再摇</span></button>' : '') +
      '<button class="skc-go' + v.c + '"' + (v.a ? ' onclick="' + v.a + '"' : '') + '>' + v.l + '</button></div>';
  }
  function skcMetaHtml() {
    var notes = skNotes();
    return '<div class="skc-meta"><span>选号单 <b>' + notes.length + '</b> 注</span><i></i>' +
      '<span>模拟金额 <b>' + notes.length * 2 + '</b> 元</span><i></i>' +
      '<span>本机摇 <b>' + skCnt() + '</b> 次</span></div>';
  }
  var skHistMore = false;
  window.SK_HMORE = function () {
    skHistMore = !skHistMore;
    var hs = document.querySelector('.skc-hist');
    if (hs && hs.parentNode) { hs.outerHTML = skcHistHtml(); }
  };
  function skcHistHtml() {
    var notes = skNotes(), hist = skHist().slice().reverse(), i, j;
    var lim = skHistMore ? hist.length : Math.min(3, hist.length);
    var h = '<div class="skc-hist"><div class="skc-rh"><b>最近摇出</b><span>' +
      (hist.length ? '本机 ' + skCnt() + ' 次记录' : '摇完就会出现') + '</span></div><div class="skc-hlist">';
    if (hist.length) {
      for (i = 0; i < lim; i++) {
        var rr = hist[i], on = notes.some(function (n) { return skSame(rr, n); });
        h += '<div class="skc-hrow" onclick="SK_USE(' + i + ')">' +
          '<span class="skc-ht">' + skClock(rr.t) + '</span><div class="skc-hb">';
        for (j = 0; j < 6; j++) h += '<span class="skc-hp">' + pad(rr.r[j]) + '</span>';
        h += '<span class="skc-hp b">' + pad(rr.b) + '</span></div>' +
          '<span class="skc-hs' + (on ? ' on' : '') + '">' + (on ? '已存' : '未存') + '</span></div>';
      }
    } else {
      h += '<div class="skc-empty">还没摇过 · 点下面「开始摇奖」</div>';
    }
    h += '</div>';
    if (hist.length > 3) {
      h += '<div class="skc-hmw"><div class="skc-hmore" onclick="SK_HMORE()"><span>' +
        (skHistMore ? '收起 · 只看最新 3 条' : '展开全部 ' + hist.length + ' 条') +
        '</span><i class="skc-hm-ic' + (skHistMore ? ' up' : '') + '"></i></div></div>';
    }
    h += '</div>';
    return h;
  }

  // v467 随机重力堆叠：球从上方落下，遇阻向两侧滑开，落定后再随机滚一段，堆形不规则
  function skStackPts(n) {
    var W = 224, H = 190, GAP = 26, R = 14, pts = [];
    function cx(p) { return p[0] + R; }
    function cy(p) { return p[1] + R; }
    function ok(x, y, skip) {
      var ax = x + R, ay = y + R;
      // 与运动物理同一套椭圆边界：半轴 = 池宽/2-18、池高/2-18，再留 6% 余量
      var exd = (ax - W / 2) / (W / 2 - 18), eyd = (ay - H / 2) / (H / 2 - 18);
      if (exd * exd + eyd * eyd > 0.90) return false;
      for (var j = 0; j < pts.length; j++) {
        if (skip === j) continue;
        var dx = ax - cx(pts[j]), dy = ay - cy(pts[j]);
        if (dx * dx + dy * dy < GAP * GAP) return false;
      }
      return true;
    }
    // 整体偏一侧，让堆不完全居中
    var bias = (Math.random() * 2 - 1) * 26;
    for (var i = 0; i < n; i++) {
      var x = W / 2 - R, y = 140, okStart = false, st2 = 0;
      while (!okStart && st2++ < 40) {
        x = W / 2 - R + bias + (Math.random() * 2 - 1) * 70;
        y = 140;
        okStart = ok(x, y);
      }
      var guard = 0;
      while (guard++ < 300) {
        var cand = [[0, -2], [-3, -2], [3, -2], [-7, -1], [7, -1], [-11, -1], [11, -1]];
        var moved = false;
        for (var c = 0; c < cand.length; c++) {
          if (ok(x + cand[c][0], y + cand[c][1])) { x += cand[c][0]; y += cand[c][1]; moved = true; break; }
        }
        if (!moved) break;
        if (y <= 4) break;
      }
      // 落定后沿球面滚一小段（随机方向、随机距离），破坏整齐晶格
      var roll = Math.round((Math.random() * 2 - 1) * 15);
      var st = roll > 0 ? 2 : -2;
      for (var q = 0; q < Math.abs(roll) / 2; q++) {
        if (ok(x + st, y - 1)) { x += st; y -= 1; } else if (ok(x + st, y)) { x += st; } else break;
      }
      // 兜底：任何情况下只记录落在椭圆内的位置
      if (!ok(x, y)) {
        var save = null;
        for (var up2 = 0; up2 <= 150 && !save; up2 += 2) {
          for (var s2 = 0; s2 <= 76 && !save; s2 += 4) {
            if (ok(W / 2 - R + s2, y + up2)) save = [W / 2 - R + s2, y + up2];
            else if (ok(W / 2 - R - s2, y + up2)) save = [W / 2 - R - s2, y + up2];
          }
        }
        x = save ? save[0] : W / 2 - R;
        y = save ? save[1] : 20;
      }
      pts.push([Math.round(x), Math.round(y)]);
      // 垂直抖一下，避免同一层齐平
      var jy = Math.round((Math.random() * 2 - 1) * 2.5);
      var last = pts.length - 1;
      if (jy && ok(pts[last][0], pts[last][1] + jy, last)) pts[last][1] += jy;
    }
    return pts;
  }

  function viewShake() {
    var res = state.skRes, notes = skNotes(), i;
    var plans = [];
    try { plans = JSON.parse(localStorage.getItem(SK_PLAN_KEY) || '[]') || []; } catch (e) { plans = []; }
    if (!Array.isArray(plans)) plans = [];
    var money = notes.length * 2;
    var saved = !!res && notes.some(function (n) { return skSame(res, n); });

    var lbl, act, cls = '';
    if (state.skRun) { lbl = '摇奖中…'; act = ''; cls = ' dis'; }
    else if (res && !saved) { lbl = '存入选号单'; act = 'SK_SAVE()'; }
    else if (res && saved) { lbl = '再摇一组'; act = 'SK_GO()'; }
    else { lbl = '开始摇奖'; act = 'SK_GO()'; }

    var h = '<div class="skc-page">';

    // ① 顶栏
    var bstate = state.skRun ? '摇奖中' : (res ? '已出号' : '待摇');
    var bcls = state.skRun ? ' run' : (res ? ' done' : '');
    h += '<div class="skc-head"><button class="skc-back" data-bk="首页" onclick="BACK()" aria-label="返回">&lt; ' + backName('首页') + '</button>' +
      '<b class="skc-title">模拟摇奖</b><span class="skc-tag">第 ' + D.meta.next + ' 期</span></div>';
    h += '<div class="skc-sub"><i class="skc-dot"></i><b>双色球 · 6+1</b>' +
      '<span class="skc-bstate">' + bstate + '</span><span class="skc-bmeta">模拟模式</span></div>';

    // ② 机台卡片：抬头 / 机台 / 出号窗口
    h += '<div class="skc-board' + bcls + '">' +
      '<div class="skc-stage' + (state.skRun ? ' run' : '') + '">' +
      '<i class="skc-halo"></i><i class="skc-gantry"></i>' +
      '<i class="skc-bar l"></i><i class="skc-bar r"></i>' +
      '<div class="skc-drum"><i class="skc-rim"></i><i class="skc-ring"></i>';
    var spts = skStackPts(19);
    for (i = 0; i < 19; i++) h += '<i class="skc-ball b' + i + '" style="left:' + spts[i][0] +
      'px;bottom:' + spts[i][1] + 'px"></i>';
    h += '<i class="skc-pool"></i><i class="skc-spec"></i><i class="skc-gloss"></i></div>' +
      '<i class="skc-hole"></i>' +
      '<i class="skc-chute"></i>' +
      '<div class="skc-plinth"></div>' +
      '<span class="skc-cap">模拟摇奖 · 非投注</span></div>';

    // ③ 出号窗口
    h += '<div class="skc-window"><div class="skc-wlab">本期摇出</div><div class="skc-slots">';
    for (i = 0; i < 6; i++) {
      h += '<span class="skc-slot' + (res && !state.skRun ? ' on' : '') + '" data-i="' + i + '">' +
        (res ? pad(res.r[i]) : '') + '</span>';
    }
    h += '<span class="skc-slot blue' + (res && !state.skRun ? ' on' : '') + '" data-i="6">' +
      (res ? pad(res.b) : '') + '</span></div>';

    h += '<div class="skc-status" id="skcSt">' +
      (state.skRun ? '出球中 · 号码逐个落槽…' :
        (res ? (saved ? '已在这张选号单里 · 可再摇一组' : '摇好了 · 可存入选号单，也可以再摇一组') : '点「开始摇奖」，出一组 6 红 1 蓝')) +
      '</div></div></div>';

    h += skcBarHtml() + skcMetaHtml() + skcHistHtml();

    // ⑥ 说明
    h += '<div class="skc-notes">' +
      '<div><i></i><span>号码由浏览器随机数生成，每次独立，不受历史影响。</span></div>' +
      '<div><i></i><span>记录与选号单只存这台设备，换设备不同步。</span></div>' +
      '<div><i></i><span>模拟结果不对应任何投注与兑奖。</span></div></div>';

    h += '</div>';
    return h;
  }

  function viewShakeList() {
    var notes = skNotes(), m = state.skMult || 1, money = notes.length * 2 * m;
    var h = '<div class="sk-page sk-light">';
    h += '<div class="sk-head"><button class="sk-back" onclick="SK_CLOSE_LIST()" aria-label="返回">&lt;</button>' +
      '<b>双色球选号单</b><span class="sk-tag light">模拟</span></div>';
    h += '<div class="sk-cd">第 <b>' + D.meta.next + '</b> 期　距下期开奖还有：<span id="skCd">' + skCdText() + '</span></div>';
    h += '<div class="sk-pills">' +
      '<button class="sk-pill" onclick="SK_ADD(1)">+ 机选1注</button>' +
      '<button class="sk-pill" onclick="SK_ADD(5)">+ 机选5注</button>' +
      '<button class="sk-pill" onclick="SK_CLOSE_LIST()">+ 继续选号</button></div>';
    h += '<div class="sk-paper"><i class="sk-clip"></i>' +
      '<div class="sk-wm"><span>模拟选号</span><span>模拟选号</span><span>模拟选号</span></div>';
    if (!notes.length) {
      h += '<div class="sk-empty">选号单还是空的<br>回摇奖器摇一组，或点上面「+ 机选1注」</div>';
    } else {
      notes.forEach(function (n, i) {
        h += '<div class="sk-note">' +
          '<button class="sk-del" onclick="SK_DEL(' + i + ')" aria-label="删掉这注">×</button>' +
          '<div class="sk-tx">' +
          '<div class="sk-line1"><span class="sk-lab r">红球</span><span class="sk-nums">' + skRedTxt(n.r) + '</span></div>' +
          '<div class="sk-line2"><span class="sk-lab b">蓝球</span><span class="sk-nums b">' + pad(n.b) + '</span></div>' +
          '<div class="sk-nsub">备注：模拟-单式 1 注 2 元</div></div>' +
          '<button class="sk-chev" onclick="SK_EDIT(' + i + ')" aria-label="载入这注">›</button></div>';
      });
      h += '<button class="sk-clr" onclick="SK_CLRALL()">' + IC.trash + '<span>清除全部</span></button>';
    }
    h += '</div>';
    h += '<div class="sk-note2">选号单只存在这台设备上，是模拟号码，不对应任何投注或兑奖。</div>';
    h += '<div class="sk-foot"><div class="sk-sum">' +
      '<div class="sk-mult"><span>倍数</span><div class="sk-step">' +
      '<button onclick="SK_MULT(-1)" aria-label="减">−</button><em>' + m + '</em>' +
      '<button onclick="SK_MULT(1)" aria-label="加">+</button></div><span>倍</span></div>' +
      '<div class="sk-money">模拟金额 <b>' + money + '</b> 元 <small>· ' + notes.length + ' 注 ' + m + ' 倍</small></div>' +
      '</div></div>';
    h += '</div>';
    return h;
  }

  /* ================= 奖金计算（按官方奖金算单式中奖） ================= */
  window.CALC_ISSUE = function (c) { state.calcIssue = c; state.calcRes = null; render(); };
  window.CALC_TEXT = function (el) { state.calcText = el.value; };
  window.CALC_GO = function () {
    var box = $('#calcBox');
    if (box) state.calcText = box.value;
    var code = state.calcIssue || D.meta.last, draw = tkPickDraw(code);
    if (!draw) return toast('这期还没开奖');
    var lines = (state.calcText || '').split(/\n|;/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!lines.length) return toast('先把号码填进来，每行一注');
    var rows = [], total = 0, win = 0, bad = 0, nbets = 0, maxM = 1;
    lines.forEach(function (ln) {
      var nums = (ln.match(/\d{1,2}/g) || []).map(Number);
      var reds = nums.slice(0, 6), blue = nums.length >= 7 ? nums[6] : 0;
      var uq = [];
      reds.forEach(function (n) { if (n >= 1 && n <= 33 && uq.indexOf(n) < 0) uq.push(n); });
      if (uq.length !== 6 || !(blue >= 1 && blue <= 16)) { bad++; return; }
      var hitR = uq.filter(function (n) { return draw[2].indexOf(n) >= 0; }).length;
      var hitB = blue === draw[3];
      var lv = tkPrize(hitR, hitB);
      var mult = tkMult(ln);
      var money = lv ? tkMoneyNum(code, lv) * mult : 0;
      if (lv) { win += mult; total += money; }
      nbets += mult;
      if (mult > maxM) maxM = mult;
      rows.push({ r: uq.sort(function (a, b) { return a - b; }), b: blue, m: mult, hitR: hitR, hitB: hitB, lv: lv, money: money });
    });
    state.calcRes = { code: code, draw: draw, rows: rows, total: total, win: win, bad: bad, nbets: nbets, maxM: maxM };
    render();
  };
  window.CALC_CLR = function () { state.calcText = ''; state.calcRes = null; render(); };
  function viewCalc() {
    var code = state.calcIssue || D.meta.last, res = state.calcRes;
    var h = '<div class="card"><div class="card-h"><h3>奖金计算</h3><span class="sub">只算单式，按官方奖金</span></div>';
    h += '<div class="sim-row"><span class="sim-lab">期号</span><div class="chips">';
    D.all.slice(-8).reverse().forEach(function (d) {
      h += '<button class="chip' + (d[0] === code ? ' on' : '') + '" onclick="CALC_ISSUE(\'' + d[0] + '\')">' + d[0].slice(2) + '</button>';
    });
    h += '</div></div>';
    h += '<textarea id="calcBox" class="calc-box" rows="4" placeholder="每行一注，例如：09 11 22 27 30 33 05 2倍（倍数可省略）">' +
      (state.calcText || '') + '</textarea>';
    h += '<div class="tk-act"><button class="btn primary" onclick="CALC_GO()">算奖金</button>' +
      '<button class="btn" onclick="CALC_CLR()">清空</button></div>';
    h += '<div class="tk-tip">只支持单式（6 红 + 1 蓝）逐行填写；行尾写「2倍」或「×2」就按倍数算奖金。一 / 二等奖金额取该期官方公告单注金额，没抓到显示「浮动」。</div>';
    h += '</div>';

    if (res) {
      h += '<div class="card"><div class="card-h"><h3>第 ' + res.code + ' 期计算结果</h3>' +
        '<button class="tk-mini" onclick="CALC_GO()">重算</button></div>';
      h += '<div class="tk-draw"><span>开奖号码</span><div class="balls">' +
        res.draw[2].map(function (n) { return ball(n, false, 'sm'); }).join('') + ball(res.draw[3], true, 'sm') + '</div></div>';
      res.rows.forEach(function (r, i) {
        h += '<div class="tk-resrow' + (r.lv ? ' win' : '') + '"><span class="tk-no">第 ' + (i + 1) + ' 注</span>' +
          '<div class="tk-nums">' + r.r.map(function (n) { return ball(n, false, 'xs'); }).join('') + ball(r.b, true, 'xs') + '</div>' +
          '<span class="tk-hit">' + r.hitR + ' 红' + (r.hitB ? ' + 蓝' : '') + '</span>' +
          '<span class="tk-lv">' + (r.lv ? (TK_LV[r.lv] + (r.m > 1 ? ' ×' + r.m + ' 倍' : '') + ' · ' + (r.money ? comma(r.money) + ' 元' : '浮动')) : '未中奖') + '</span></div>';
      });
      h += '<div class="tk-sum"><b>' + (res.nbets || res.rows.length) + ' 注 · 中 ' + res.win + ' 注' +
        (res.maxM > 1 ? ' · ' + res.maxM + ' 倍' : '') + '</b>' +
        '<span>合计 ' + (res.total ? comma(res.total) + ' 元' : '0 元') + '</span></div>';
      if (res.bad) h += '<div class="tk-tip">有 ' + res.bad + ' 行格式不对（要 6 个红球 1-33 + 1 个蓝球 1-16），已跳过。</div>';
      h += '<div class="tk-tip">计算结果只作参考，实际兑奖以彩票机构公告为准。</div></div>';
    }
    return h;
  }

  /* ================= 经验技巧（信息型内容，不荐号） ================= */
  var TIPS = [
    { t: '一等奖概率有多低', s: '单注一等奖概率约 1/17,721,088：红球 33 选 6 有 1,107,568 种组合，再乘蓝球 16 种。换句话说，比"一年里被雷劈中两次"还低。任何方法都无法改变这个分母。' },
    { t: '复式、胆拖为什么贵', s: '复式的注数 = 红球组合数 C(选几个,6) × 蓝球个数。红球选 8 个、蓝球 2 个就是 C(8,6)=28 × 2 = 56 注，成本随之翻倍；它提高的是覆盖组合数，不是单注命中率。' },
    { t: '冷热号能不能用来选号', s: '每期摇奖相互独立，历史频次只描述过去。看走势、看遗漏是让自己有参与感的工具；把它当预测会高估把握。选号方式（机选 / 自选 / 生日）中奖概率完全一样。' },
    { t: '预算和心态', s: '建议先定每月的固定金额（比如一顿饭钱），按注数而不是按情绪买；连续不中属于正常现象，加倍追号只会放大损失。中奖是极小概率事件，不是收入来源。' },
    { t: '票据要留好', s: '纸质彩票是唯一兑奖凭证，别折、别污损条码和二维码；拍照存档只能用于自己核对（本应用「拍票查奖」就是干这个的），不能代替原件兑奖。' }
  ];
  window.TIPS_OPEN = function (i) { state.tipsOpen = (state.tipsOpen === i ? -1 : i); render(); };

  // 技巧分类：封面 + 关键词归类
  var TIPC = [
    { k: 'sum', t: '和值', cv: 'assets/news/tipc_sum.jpg', kw: ['和值', '平均数'] },
    { k: 'zone', t: '区间', cv: 'assets/news/tipc_zone.jpg', kw: ['三区', '区间', '断区', '区域'] },
    { k: 'oe', t: '奇偶', cv: 'assets/news/tipc_oe.jpg', kw: ['奇偶', '大小比'] },
    { k: 'blue', t: '蓝球', cv: 'assets/news/tipc_blue.jpg', kw: ['蓝球', '后区'] },
    { k: 'miss', t: '遗漏', cv: 'assets/news/tipc_miss.jpg', kw: ['遗漏', '跟随', '边码', '冷号'] },
    { k: 'dragon', t: '定胆', cv: 'assets/news/tipc_dragon.jpg', kw: ['定胆', '龙头', '凤尾', '胆'] }
  ];
  function tipKind(x) {
    var tt = x.t || '';
    for (var a = 0; a < TIPC.length; a++) {
      for (var b = 0; b < TIPC[a].kw.length; b++) if (tt.indexOf(TIPC[a].kw[b]) >= 0) return TIPC[a].k;
    }
    return '';
  }
  // v1132：思路类固定 3 张封面轮换（按标题稳定散列，翻页/切分类不会乱跳）
  var TIP_CV_IDEA = ['assets/news/tipc_idea.jpg', 'assets/news/tipc_idea2.jpg', 'assets/news/tipc_idea3.jpg'];
  function tipIdeaCv(x) {
    var s = String(x.title || x.t || ''), h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return TIP_CV_IDEA[h % TIP_CV_IDEA.length];
  }
  function tipCover(x, idx) {
    if (x.img) return x.img;
    var k = tipKind(x);
    for (var a = 0; a < TIPC.length; a++) if (TIPC[a].k === k) return TIPC[a].cv;
    // v1138：列表里按序号 0/1/2 轮换，相邻不重样；没有序号时（站内页等）才回落到标题散列
    if (typeof idx === 'number' && idx >= 0) return TIP_CV_IDEA[idx % TIP_CV_IDEA.length];
    return tipIdeaCv(x);
  }
  var tipVarCnt = {};
  function tipVar(x) {
    var k = tipKind(x) || 'misc';
    var n = (tipVarCnt[k] = (tipVarCnt[k] || 0) + 1);
    return n > 1 ? ' v' + ((n - 2) % 2 + 1) : '';
  }
  function tipTxt(x) {
    var b = String(x.body || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (b.length > 88) b = b.slice(0, 88) + '…';
    return b || x.s || '';
  }
  function tipKindName(k) {
    for (var a = 0; a < TIPC.length; a++) if (TIPC[a].k === k) return TIPC[a].t;
    return '思路';
  }
  window.TIPS_CAT = function (k) { state.tipsCat = k; state.tipsLimit = 13; render(); };
  window.TIPS_KNOW = function () { state.tipsKnow = !state.tipsKnow; render(); };
  window.TIPS_MORE = function () { state.tipsLimit = (state.tipsLimit || 13) + 13; render(); };

  function viewTips() {
    // 方法技巧：站内整理，正文已转录到本地，点开在站内读完
    var arts = (NEWS.items || []).filter(function (x) { return x.cat === 'tip'; })
      .sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    var cat = state.tipsCat || 'all';
    var list = cat === 'all' ? arts : arts.filter(function (x) { return tipKind(x) === cat; });
    var top = list[0], rest = list.slice(1);
    tipVarCnt = {};

    // v1111 做薄：整页只剩「一行小字说明 + 一行筛选 + 一个列表 + 一行常识入口」。
    // 原来那四层框架（说明卡 / 分类按钮排 / 通栏头条 / 结尾常识卡）压在一起太碎。
    var h = '<div class="tips-lead">站内整理的双色球选号思路，点开在站内读完 · 不构成投注建议</div>';

    // 筛选：一行文字，不做按钮块
    h += '<div class="tips-filters"><button class="' + (cat === 'all' ? 'on' : '') + '" onclick="TIPS_CAT(\'all\')">全部<i>' + arts.length + '</i></button>';
    TIPC.forEach(function (c) {
      var n = arts.filter(function (x) { return tipKind(x) === c.k; }).length;
      if (!n) return;
      h += '<button class="' + (cat === c.k ? 'on' : '') + '" onclick="TIPS_CAT(\'' + c.k + '\')">' + c.t + '<i>' + n + '</i></button>';
    });
    h += '</div>';

    if (!arts.length) {
      h += '<div class="tips-empty">方法库还没同步上，刷新一下或等下次自动更新。</div>';
    } else if (!list.length) {
      h += '<div class="tips-empty">这个分类下暂时没有内容，换个分类看看。</div>';
    } else {
      // 头条不再是独立大卡，改当列表第一张（跨两列），层级从四层压到两层
      // v1112：首屏只给 13 条（1 条跨列 + 12 条双列，刚好排满），其余折在「显示更多」后面
      // v1114：方法库不再截 20 篇，全量 88 篇按「显示更多」每次再放 13 条
      var MAXN = state.tipsLimit || 13;
      var shown = list.slice(0, MAXN);
      var more = list.length - shown.length;
      h += '<div class="tip-grid">';
      shown.forEach(function (x, i) {
        var lead = i === 0;
        h += '<div class="tip-cell' + (lead ? ' lead' : '') + '" onclick="NXP_OPEN(\'' + x.url + '\', \'经验技巧\')">' +
          '<div class="tip-cell-w"><img src="' + tipCover(x, i) + '?v=509" alt="" loading="lazy"></div>' +
          '<div class="tip-cell-b"><em>' + tipKindName(tipKind(x)) + '</em>' +
          '<b>' + (x.t || '') + '</b><i>' + String(x.date || '').slice(5) + '</i></div></div>';
      });
      h += '</div>';
      if (more > 0) {
        h += '<button class="tips-more-btn" onclick="TIPS_MORE()">显示更多 · 还有 ' + more + ' 篇</button>';
      }
    }

    // 购彩常识：默认只留一行入口，点开就地展开
    var knowOpen = !!state.tipsKnow;
    h += '<div class="tips-more" onclick="TIPS_KNOW()"><span>购彩常识 · ' + TIPS.length + ' 条</span><i>' + (knowOpen ? '收起' : '展开') + ' ›</i></div>';
    if (knowOpen) {
      h += '<div class="card tip-know" style="margin-top:8px">';
      TIPS.forEach(function (x, i) {
        var open = state.tipsOpen === i;
        h += '<div class="tip-k' + (open ? ' open' : '') + '" onclick="TIPS_OPEN(' + i + ')">' +
          '<span class="tip-k-n">' + (i + 1) + '</span>' +
          '<div class="tip-k-tx"><b>' + x.t + '</b>' + (open ? '<p>' + x.s + '</p>' : '') + '</div>' +
          '<span class="tip-k-ar">' + (open ? '−' : '+') + '</span></div>';
      });
      h += '</div>';
    }

    h += '<div class="disclaim">理性购彩，量力而行；未成年人不得购买彩票。</div>';
    return h;
  }

  // 取景框四个绿角
  function tkCorners() {
    return '<div class="tk-frame"><i></i><i></i><i></i><i></i></div>';
  }
  /* ---------- 页面内取景：能开就自动开（localhost / https 才有摄像头权限） ---------- */
  var tkStream = null;

  function tkCamOn() {
    var v = document.getElementById('tkVideo');
    return !!tkStream || !!(v && v.srcObject);
  }

  function tkCamStop() {
    if (tkStream) { tkStream.getTracks().forEach(function (t) { t.stop(); }); tkStream = null; }
    var box = document.getElementById('tkScan');
    if (box) box.classList.remove('live');
  }

  // 自动取景：只有浏览器已经授权过（或本站记过「已允许」）才静默开，避免每次进页面弹权限框
  var TK_CAM_KEY = 'ssq_cam_ok';
  function tkCamFlag() { try { return localStorage.getItem(TK_CAM_KEY) === '1'; } catch (e) { return false; } }
  function tkCamFlagSet(v) { try { if (v) localStorage.setItem(TK_CAM_KEY, '1'); else localStorage.removeItem(TK_CAM_KEY); } catch (e) { } }
  function tkCamTip(t) { var e = document.querySelector('.tk-scan-tip'); if (e) e.textContent = t; }
  function tkCamDeny() {
    state.tkCamOff = true; tkCamFlagSet(false); tkCamStop();
    tkCamTip('浏览器禁用了摄像头权限，点「相册」选一张拍好的票面');
  }

  function tkCamAuto() {
    var fallback = function (st) {
      state.tkCamOff = true;
      tkCamTip(st === 'denied'
        ? '浏览器禁用了摄像头权限，点「相册」选一张拍好的票面'
        : '首次使用要允许一次摄像头：点下面红色圆按钮，之后自动取景（也可以点「相册」选图）');
    };
    // ① 本站记过「已允许」→ 直接开流，不再问
    if (tkCamFlag()) { tkCamStart(); return; }
    // ② 能查权限：只有 granted 才静默开，绝不弹框
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'camera' }).then(function (s) {
        if (s.state === 'granted') { tkCamStart(); }
        else { fallback(s.state); }
        // ③ 权限中途被撤销 / 重新允许 → 立刻响应
        s.onchange = function () {
          if (s.state === 'denied') tkCamDeny();
          else if (s.state === 'granted') { state.tkCamOff = false; tkCamStart(); }
        };
      }).catch(function () { fallback('prompt'); });
      return;
    }
    fallback('prompt');
  }

  function tkCamStart() {
    if (state.tkCamOff || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.isSecureContext) {
      // 拿不到网页摄像头（手机走局域网 http 就是这种）→ 只提示，不弹系统相机
      tkCamTip(!window.isSecureContext ? '当前是 http 局域网页面，浏览器不给用摄像头，点「相册」选一张拍好的票面'
        : '这台浏览器不给网页用摄像头，点「相册」选一张拍好的票面');
      return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1440 } }, audio: false })
      .then(function (st) {
        tkStream = st;
        state.tkCamOff = false; tkCamFlagSet(true);
        var v = document.getElementById('tkVideo'), box = document.getElementById('tkScan');
        if (!v || !box) { tkCamStop(); return; }
        v.srcObject = st;
        var p = v.play();
        if (p && p.catch) p.catch(function () { });
        box.classList.add('live');
      })
      .catch(function () { state.tkCamOff = true; tkCamFlagSet(false); tkCamTip('没拿到摄像头权限，点「相册」选一张拍好的票面'); });
    // 权限框挂着没点 / 设备没摄像头：过几秒给个能点得动的提示
    setTimeout(function () {
      if (!tkStream) tkCamTip('没拿到摄像头权限，点「相册」选一张拍好的票面');
    }, 3200);
  }

  // 从实时画面抓一帧：高清版给 OCR，缩到 1000px 给页面显示
  function tkCamShot() {
    var v = document.getElementById('tkVideo');
    if (!v || !v.videoWidth) return false;
    var cv = document.createElement('canvas');
    cv.width = v.videoWidth; cv.height = v.videoHeight;
    cv.getContext('2d').drawImage(v, 0, 0, cv.width, cv.height);
    state.tkPhotoHi = cv.toDataURL('image/jpeg', 0.9);
    var s = Math.min(1, 1000 / Math.max(cv.width, cv.height));
    if (s < 1) {
      var dv = document.createElement('canvas');
      dv.width = Math.round(cv.width * s); dv.height = Math.round(cv.height * s);
      dv.getContext('2d').drawImage(cv, 0, 0, dv.width, dv.height);
      state.tkPhoto = dv.toDataURL('image/jpeg', 0.62);
    } else {
      state.tkPhoto = cv.toDataURL('image/jpeg', 0.62);
    }
    tkCamStop();
    render();
    tkAutoOcr();
    return true;
  }

  /* ---------- v1173：壳里把实时画面放进取景框（原生 AVCapture，不再弹全屏系统相机） ---------- */
  function nativeCam() {
    try {
      return (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.xczcam) || null;
    } catch (e) { return null; }
  }
  var tkCamLive = false;

  // 取景框的可视位置（视口坐标，扣掉底部三按钮那条的高度）
  function tkCamRectNow() {
    var el = document.getElementById('tkScan');
    if (!el) return null;
    var r = el.getBoundingClientRect();
    var bar = document.querySelector('.tk-cambar');
    var bh = bar ? bar.offsetHeight : 107;
    return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height - bh) };
  }

  function tkNCamStart() {
    var h = nativeCam();
    if (!h || state.tkPhoto) return false;
    var q = tkCamRectNow();
    if (!q || q.w < 40 || q.h < 40) return false;
    try { h.postMessage({ act: 'start', rect: q }); } catch (e) { return false; }
    tkCamLive = true;
    var box = document.getElementById('tkScan');
    if (box) box.classList.add('live');
    // 进页面时如果还有推广弹窗挂着，先把画面收起，别把弹窗盖住
    tkCamHi = false;
    tkCamOverlaySync();
    return true;
  }

  function tkNCamRect() {
    var h = nativeCam();
    if (!h || !tkCamLive) return;
    var q = tkCamRectNow();
    if (q) { try { h.postMessage({ act: 'rect', rect: q }); } catch (e) { } }
  }

  /* ---------- v1185：滑返时让原生画面跟着页面一起走 ---------- */
  // 取景画面是盖在网页上的一层，页面被手指拖走它不会跟着动，而是定在原地等换页后
  // 才被 stop 掉 —— 那几百毫秒就是「返回后拍照窗口逗留一下」。
  // 只提前 stop 不够（消息要等主线程处理才生效），改成拖动期间把画面矩形跟手抬走：
  // 视觉上整页（连画面一起）滑出去，这才是原生手势该有的样子。
  var tkPanLast = 0, tkPanBase = null;
  function tkCamPanBegin() {
    try {
      if (!tkCamLive || !nativeCam()) return;
      tkPanLast = 0;
      tkPanBase = tkCamRectNow();                // 起手这一下的原位，后面全体按它 + 位移算
    } catch (e) {
      tkPanBase = null;
    }
  }
  function tkCamPanBy(dx) {
    if (!tkCamLive || !nativeCam() || !tkPanBase) return;
    if (Math.abs(dx - tkPanLast) < 6) return;    // 6px 一档，别每帧都走一次桥
    tkPanLast = dx;
    var h = nativeCam();
    var q = { x: Math.round(tkPanBase.x + dx), y: tkPanBase.y,
              w: tkPanBase.w, h: tkPanBase.h };
    try { h.postMessage({ act: 'rect', rect: q }); } catch (e) { }
  }
  function tkCamPanRestore() {
    if (!tkCamLive) { tkPanLast = 0; tkPanBase = null; return; }
    var base = tkPanBase;
    tkPanLast = 0;
    tkPanBase = null;
    if (!base) return;
    var h = nativeCam();
    if (h) { try { h.postMessage({ act: 'rect', rect: base }); } catch (e) { } }
    setTimeout(function () { tkNCamRect(); }, 300);  // 回弹落位后再按真实位置校正一次
  }

  /* ---------- v1185b：滑返一启动就把画面收掉 ---------- */
  // 拖动期跟手那套要每 6px 才走一次桥，真机上 JS 忙着铺幽灵/快照时消息会滞后，
  // 画面仍旧能看到「定在原地」那一下。这里再加一条最轻的：起手就 hide，
  // 画面整块消失，跟着页面走的是网页那层黑框，视觉上就是普通页面滑走。
  // 同时原生侧（WebViewController）有一份同帧生效的手势兜底，两边哪条先到都行。
  var tkSwHiding = 0;
  function tkCamSwipeHide() {
    if (!tkCamLive) return;
    tkCamPanBegin();
    if (tkSwHiding) return;
    tkSwHiding = 1;
    tkCamHi = true;                            // 跟"弹窗遮罩临时收起"共用状态，回弹时照常恢复
    tkCamSay('hide');
  }
  function tkCamSwipeShow() {
    if (!tkSwHiding) return;
    tkSwHiding = 0;
    if (!tkCamLive) return;
    tkCamHi = false;
    tkCamSay('show');
    setTimeout(function () { if (tkCamLive && !tkCamHi) tkNCamRect(); }, 220);
  }

  /* ---------- v1185：取景自愈 ---------- */
  // 从图标重新打开（前后台切换回来）时，系统会把采集会话掐掉；
  // 另外页面刚挂上时取景框可能还没量出尺寸。这两种都会表现为「框里没有画面、只剩一张底图」。
  var tkBootTries = 0;
  function tkNCamBoot(tries) {
    if (tkCamLive || state.tkPhoto || !nativeCam()) return;
    if (!(state.tab === 'tools' && state.tool === 'ticket')) return;
    if (tkNCamStart()) { tkBootTries = 0; return; }
    var n = (tries === undefined ? 0 : tries) + 1;
    tkBootTries = n;
    if (n < 7) setTimeout(function () { tkNCamBoot(n); }, 220);
  }
  (function () {
    setInterval(function () {
      if (!nativeCam() || tkCamLive || state.tkPhoto) return;
      if (!(state.tab === 'tools' && state.tool === 'ticket')) return;
      if (!document.getElementById('tkScan')) return;
      tkNCamBoot(0);                                // 该有画面却没有：自己再起一次
    }, 1400);
  })();

  function tkNCamStop() {
    tkCamLive = false;
    tkCamHi = false;
    tkTorch = false;
    tkSwHiding = 0;                              // v1185b
    tkPanLast = 0; tkPanBase = null;             // v1185：跟手位移的基准一起清掉
    var h = nativeCam();
    if (h) { try { h.postMessage({ act: 'stop' }); } catch (e) { } }
    var box = document.getElementById('tkScan');
    if (box) box.classList.remove('live');
  }

  function tkNCamShoot() {
    var h = nativeCam();
    if (!h) return false;
    try { h.postMessage({ act: 'shoot' }); } catch (e) { return false; }
    return true;
  }

  /* ---------- v1179：点屏对焦 + 手电筒（只在壳里的内嵌取景有） ---------- */
  var tkTorch = false;
  function tkNCamFocus(nx, ny) {
    var h = nativeCam();
    if (!h || !tkCamLive) return;
    try {
      h.postMessage({ act: 'focus', nx: Math.round(nx * 1000) / 1000, ny: Math.round(ny * 1000) / 1000 });
    } catch (e) { }
  }
  function tkNCamTorch(on) {
    var h = nativeCam();
    if (!h || !tkCamLive) return false;
    try { h.postMessage({ act: 'torch', on: on ? 1 : 0 }); } catch (e) { return false; }
    return true;
  }
  // 原生那边点完手电会回一句：on = 最终状态，ok = 这台设备能不能用
  window.XCZ_CAM_TORCH = function (on, ok) {
    tkTorch = !!on;
    var b = document.getElementById('tkFlash');
    if (b) b.classList.toggle('on', !!on);
    if (!ok) toast('这台设备用不了手电');
  };
  // 点取景框 → 让相机在那个点对焦，画一个圈给个反馈
  // v1182：壳里这一路彻底交给原生（网页画的圈会被原生画面盖住，压根看不见；
  //        而点框边缘的按钮区又能点到网页，圈就画在奇怪的位置）。这里留一条纯网页的兜底。
  window.TK_FOCUS = function (e) {
    if (nativeCam()) return;
    if (!tkCamLive || state.tkPhoto) return;
    var el = document.getElementById('tkScan');
    if (!el) return;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
    tkNCamFocus(nx, ny);
    var ring = document.createElement('span');
    ring.className = 'tk-focus';
    ring.style.left = (e.clientX - r.left) + 'px';
    ring.style.top = (e.clientY - r.top) + 'px';
    el.appendChild(ring);
    setTimeout(function () { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 640);
  };
  window.TK_FLASH = function () {
    if (!nativeCam()) { toast('网页版没有手电筒，用灯照着票拍就行'); return; }
    if (!tkCamLive) { toast('等画面出来再点手电'); return; }
    if (!tkNCamTorch(!tkTorch)) { toast('这台设备用不了手电'); return; }
  };

  // 取景框会跟着页面滚动/回弹走，滚动时把新位置报给原生（每帧一次，跟手不错位）
  (function () {
    var pending = 0;
    function onScroll() {
      if (!tkCamLive || pending) return;
      pending = 1;
      (window.requestAnimationFrame || function (f) { setTimeout(f, 16); })(function () {
        pending = 0;
        tkNCamRect();
      });
    }
    window.addEventListener('scroll', onScroll, true);
  })();

  /* ---------- 弹窗 / 遮罩出现时先把画面收起来（原生预览会盖在网页上层，广告弹窗会被它挡） ---------- */
  var tkCamHi = false;                 // 现在是否是"临时收起"状态
  function tkCamOverlayOn() {
    // 只看"真的占着屏幕"的：手工录入的遮罩是常驻 DOM、靠 class 显隐，不能拿它当有弹窗
    var p = document.getElementById('popLayer');
    if (p && (p.offsetWidth || p.offsetHeight)) return true;
    var ms = document.querySelectorAll('.tk-mmask');
    for (var i = 0; i < ms.length; i++) {
      if (ms[i].offsetWidth || ms[i].offsetHeight) return true;
    }
    return false;
  }
  var tkCamHiTimer = 0;
  function tkCamSay(act) {
    var h = nativeCam();
    if (h) { try { h.postMessage({ act: act }); } catch (e) { } }
  }
  function tkCamOverlaySync() {
    if (!tkCamLive) { tkCamHi = false; clearTimeout(tkCamHiTimer); return; }
    if (tkSwHiding) return;                    // v1185b：滑返途中画面是主动收的，别被"遮罩消失"顺手叫回来
    if (!tkCamOverlayOn()) {
      if (tkCamHiTimer) { clearTimeout(tkCamHiTimer); tkCamHiTimer = 0; }
      if (tkCamHi) { tkCamHi = false; tkCamSay('show'); }
      return;
    }
    // 看到浮层再等 160ms 确认一次：页面上有些遮罩是"建好又立刻藏起来"，别为它闪一下画面
    if (tkCamHi || tkCamHiTimer) return;
    tkCamHiTimer = setTimeout(function () {
      tkCamHiTimer = 0;
      if (!tkCamLive || tkCamHi || !tkCamOverlayOn()) return;
      tkCamHi = true;
      tkCamSay('hide');
    }, 160);
  }
  (function () {
    if (!window.MutationObserver || !document.body) return;
    var mo = new MutationObserver(function () {
      if (!tkCamLive) return;
      setTimeout(tkCamOverlaySync, 30);
    });
    // 只看节点增删和 class 变化：够用，也不会因为滚动/动画把回调打爆
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  })();
  // 兜底：有些浮层是同一节点换 class，观察器偶尔漏一拍
  setInterval(function () { if (tkCamLive) tkCamOverlaySync(); }, 700);

  // 壳那边取景失败 / 权限被拒的回话
  window.XCZ_CAM_STATE = function (t) {
    tkCamLive = false;
    tkCamHi = false;
    var box = document.getElementById('tkScan');
    if (box) box.classList.remove('live');
    tkNCamStop();
    if (t === 'denied') {
      tkCamTip('相机权限没开：到「设置 → 小彩主 → 相机」允许后这里会直接出画面，也可以点「相册」选票面');
    } else {
      toast(t || '取景没开起来，点「相册」选一张票面');
    }
  };

  window.TK_SHOOT = function () {
    // v1173：壳里有内嵌取景 → 直接用框里的画面拍，不再弹全屏相机
    if (nativeCam()) {
      if (!tkCamLive) {
        if (!tkNCamStart()) { toast('取景框还没准备好，稍等一下再点'); return; }
        setTimeout(tkNCamShoot, 500);
        return;
      }
      tkNCamShoot();
      return;
    }
    // 老壳（只有 xczocr、没有内嵌取景）：仍旧调系统相机
    // v1171：壳里直接调系统相机 —— 网页取景在 file:// 下拿不到摄像头，而且系统相机画质更好
    var h = nativeOcr();
    if (h) {
      try { h.postMessage({ act: 'scan', mode: 'camera' }); } catch (e) { }
      return;
    }
    if (tkCamOn() && tkCamShot()) return;
    // 用户主动点才去要一次权限；自动进页面时不弹框
    state.tkCamOff = 0;
    tkCamStart();
    setTimeout(function () {
      if (tkCamOn()) return;
      var tip = document.querySelector('.tk-scan-tip');
      if (tip) tip.textContent = '这里没有实时画面，点「相册」选一张票面';
      toast('没拿到实时摄像头，点「相册」选一张');
    }, 1800);
  };

  // 有照片就自动开始识别
  function tkAutoOcr() {
    if (!state.tkPhoto) return;
    if (state.tkOcr && state.tkOcr.st === 'run') return;
    setTimeout(function () { if (state.tkPhoto) TK_OCR(); }, 260);
  }

  // 查奖结果弹窗：恭喜中奖！+ 中奖金额，详情在本弹窗里下拉展开
  function tkWinClose() {
    var e = document.getElementById('tkWinMask');
    if (e) e.remove();
  }
  window.TK_WCLOSE = tkWinClose;
  function tkWinBody() {
    var res = tkRows();
    if (!res || !res.draw || !res.n) return '';
    var best = 0;
    res.rows.forEach(function (r) { if (r.best && (!best || r.best < best)) best = r.best; });
    var win = res.win > 0, code = res.code, draw = res.draw;
    // 中了多少注、最高奖级是哪一档、那一档占几注 —— 不分开写的话「一等奖」后面跟着总注数，看着像整票都是一等奖
    var bN = best ? (res.lvN && res.lvN[best] || 0) : 0;
    var lvTx = best ? (bN >= res.win ? ' · ' + TK_LV[best] : ' · 含' + TK_LV[best] + ' ' + bN + ' 注') : '';
    var h = '<div class="tk-wbox' + (win ? ' win' : '') + '">' +
      '<button class="tk-wx" onclick="TK_WCLOSE()" aria-label="关闭">×</button>' +
      '<span class="tk-wico">' + (win ? IC.crown : IC.doc) + '</span>' +
      '<h2>' + (win ? '恭喜中奖！' : '这次没中奖') + '</h2>' +
      '<p class="tk-wamt">' + comma(res.total) + '<i>元</i></p>' +
      '<p class="tk-wsub">' + (win ? ('中 ' + res.win + ' 注' + lvTx) : '别灰心，下期接着来') +
      '<br>共 ' + res.n + ' 注' + (res.maxM > 1 ? ' · ' + res.maxM + ' 倍' : '') + ' · 第 ' + code + ' 期</p>' +
      '<p class="tk-wnote">' + (res.float ? '一 / 二等奖是浮动奖，这里只累计固定奖；' : '') +
      '本次识别结果仅供参考，请以官方认定为准！</p>' +
      '<button class="tk-wmore" onclick="TK_WMORE()">核对详情<i>' + (state.tkWDrop ? '▴' : '▾') + '</i></button>';
    if (state.tkWDrop) {
      h += '<div class="tk-wdrop">' +
        '<div class="tk-relhead">双色球 · 第 ' + code + ' 期 · 共 ' + res.n + ' 注' +
        (res.maxM > 1 ? ' · ' + res.maxM + ' 倍' : '') + '</div>' +
        '<div class="tk-sec"><span>- 开奖号码 -</span><div class="balls">' +
        draw[2].map(function (n) { return ball(n, false, 'sm'); }).join('') + ball(draw[3], true, 'sm') + '</div></div>' +
        '<div class="tk-sec tk-sec-own"><span>- 您的号码 -</span>';
      res.rows.forEach(function (r) {
        h += '<div class="tk-ownrow">' +
          '<div class="tk-nums">' + tkDan(r.w).map(function (n) {
            return ball(n, false, 'sm dn' + (draw[2].indexOf(n) >= 0 ? '' : ' ol'));
          }).join('') + r.w.r.map(function (n) {
            return ball(n, false, 'sm' + (draw[2].indexOf(n) >= 0 ? '' : ' ol'));
          }).join('') + r.blues.map(function (b) {
            return ball(b, true, 'sm' + (b === draw[3] ? '' : ' ol'));
          }).join('') + tkMultTag(r) + '</div>' + tkWayLabel(r) + '</div>';
      });
      h += '</div></div>';
    }
    h += '<div class="tk-wact3">' +
      '<button class="btn line" onclick="TK_WAGAIN()">再次拍票</button>' +
      '<button class="btn line" onclick="TK_WMANUAL()">手工录入</button>' +
      '<button class="btn line" onclick="TK_WSHARE()">分享给朋友</button>' +
      '</div></div>';
    return h;
  }
  function tkWinRefresh() {
    var m = document.getElementById('tkWinMask');
    if (!m) return;
    var sc = m.querySelector('.tk-wdrop');
    var st = sc ? sc.scrollTop : 0;
    m.innerHTML = tkWinBody();
    var sc2 = m.querySelector('.tk-wdrop');
    if (sc2) sc2.scrollTop = st;
  }
  window.TK_WMORE = function () { state.tkWDrop = !state.tkWDrop; tkWinRefresh(); };
  window.TK_WAGAIN = function () { tkWinClose(); TK_AGAIN(); };
  window.TK_WMANUAL = function () {
    tkWinClose();
    state.tkShow = 'pick';
    render();
    TK_MANOPEN();
  };
  window.TK_WSHARE = function () { tkWinClose(); SHARE(); };
  function tkWinPop() {
    tkWinClose();
    var res = tkRows();
    if (!res || !res.draw || !res.n) return;
    state.tkWDrop = 0;
    var m = document.createElement('div');
    m.id = 'tkWinMask';
    m.className = 'tk-wmask';
    m.innerHTML = tkWinBody();
    m.addEventListener('click', function (e) { if (e.target === m) tkWinClose(); });
    document.body.appendChild(m);
  }

  // 识别出完整注后自动入票、直接出结果（仍可点「继续录入」修正）
  // lines 可以是字符串（"06 10 14 19 22 29 12 ×2"），也可以是结构化的 {r, b, m, d}
  function tkAutoImport(lines) {
    (lines || []).forEach(function (ln) {
      if (ln && typeof ln === 'object') {
        if (!ln.r || !ln.r.length || !ln.b) return;
        var o = { r: ln.r.slice(), b: Array.isArray(ln.b) ? ln.b.slice() : ln.b, m: ln.m || 1 };
        if (ln.d && ln.d.length) o.d = ln.d.slice();
        state.tkWays.push(o);
        return;
      }
      var nums = (String(ln).match(/\d{1,2}/g) || []).map(Number);
      var reds = nums.slice(0, 6).filter(function (n) { return n >= 1 && n <= 33; });
      var blue = nums.length >= 7 ? nums[6] : 0, uniq = [];
      reds.forEach(function (n) { if (uniq.indexOf(n) < 0) uniq.push(n); });
      if (uniq.length === 6 && blue >= 1 && blue <= 16) {
        state.tkWays.push({ r: uniq.sort(function (a, b) { return a - b; }), b: blue, m: tkMult(ln) });
      }
    });
    if (!state.tkWays.length) { render(); return; }
    if (tkPickDraw(tkIssueCode())) {
      state.tkShow = 'result';
      state.tkWinPop = 1;          // 结果都在弹窗里，页面下方不再重复一层结果卡
      render();
      tkWinPop();
    } else {
      // 票上的期还没开出：进结果态，页面里给「当前期暂未开出 + 设置提醒」
      state.tkShow = 'result';
      state.tkWinPop = 0;
      render();
      toast('当前期暂未开出，您可以设置提醒哦');
      requestAnimationFrame(function () {
        var el = document.querySelector('.tk-nopen');
        var card = el && el.closest ? el.closest('.tk-card') : null;
        if (card) window.scrollTo({ top: card.offsetTop - 58, behavior: 'smooth' });
      });
      return;
    }
    requestAnimationFrame(function () {
      var el = document.querySelector('.tk-result');
      if (el) window.scrollTo({ top: el.offsetTop - 58, behavior: 'smooth' });
    });
  }

  window.TK_AGAIN = function () {
    state.tkPhoto = ''; state.tkPhotoHi = ''; state.tkOcr = null;
    state.tkOcrLines = []; state.tkOcrRaw = [];
    state.tkWays = []; state.tkR = []; state.tkB = []; state.tkD = []; state.tkDanOn = 0; state.tkPasteTxt = ''; state.tkShow = 'pick';
    state.tkAuto = 0; state.tkWinPop = 0;
    render();
    window.scrollTo(0, 0);
  };

  // 本票卡（录入态）：号码列表 → 请选择期数 → 开始核对 / 存进票夹
  // ===== 手工录入（弹窗版）=====
  // 红球可以「设胆」：开了标胆，点球就是胆（每注必含），再点取消，其余当拖
  function tkManualCard() {
    var R = state.tkR.length, B = state.tkB.length, D = state.tkD.length;
    var need = 6 - D;
    var rc = (need > 0 && R >= need) ? tkComb(R, need) : 0;
    var nb = rc * Math.max(B, 1);
    var h = '<div class="card-h"><h3>手工录入</h3><span class="sub">' +
      (D ? ('胆 ' + D + ' + 拖 ' + R + ' · ' + nb + ' 注')
        : (R >= 6 && B ? ('复式 ' + R + '+' + B + ' · ' + nb + ' 注') : '红 6 + 蓝 1，多选即复式')) +
      '</span></div>';
    h += '<div class="tk-paste"><textarea id="tkPaste" rows="2" oninput="TK_PASTE_TX(this)" ' +
      'placeholder="可整段粘贴：09 11 22 27 30 33 05（多注换行）">' +
      (state.tkPasteTxt || tkPasteSeed()) + '</textarea>' +
      '<button class="tk-mini" onclick="TK_PASTE()">导入</button></div>';

    h += '<div class="picker"><div class="ph"><b>红球 1-33</b><span>' +
      '<button class="tk-danbtn' + (state.tkDanOn ? ' on' : '') + '" onclick="TK_DAN()">' +
      (state.tkDanOn ? '标胆中' : '设胆') + '</button>' +
      '<i>胆 ' + D + '/5 · 拖 ' + R + '</i></span></div><div class="pgrid">';
    for (var i = 1; i <= 33; i++) {
      var inR = state.tkR.indexOf(i) >= 0, inD = state.tkD.indexOf(i) >= 0;
      h += '<button class="pt' + (inD ? ' sel dn' : (inR ? ' sel' : '')) + '" onclick="TKR(' + i + ')">' + pad(i) + '</button>';
    }
    h += '</div></div>';

    h += '<div class="picker"><div class="ph"><b>蓝球 1-16</b><span>已选 ' + B + ' / 1' +
      (B > 1 ? '（复式 ' + B + ' 倍）' : '') + '</span></div><div class="pgrid">';
    for (var j = 1; j <= 16; j++) {
      h += '<button class="pt' + (state.tkB.indexOf(j) >= 0 ? ' bsel' : '') + '" onclick="TKB(' + j + ')">' + pad(j) + '</button>';
    }
    h += '</div></div>';

    var mp = state.tkMultPick || 1;
    h += '<div class="picker"><div class="ph"><b>倍数</b><span>票上每注后面的「[1倍]」，点 − / + 自己调</span></div>' +
      '<div class="mstep">' +
      '<button class="mstep-b" onclick="TK_MULT(' + (mp - 1) + ')">−</button>' +
      '<div class="mstep-v"><b>' + mp + '</b><span>倍</span></div>' +
      '<button class="mstep-b" onclick="TK_MULT(' + (mp + 1) + ')">+</button>' +
      '</div>' +
      '<div class="mstep-t">' + (nb > 0
        ? ('这一票 ' + nb + ' 注 · 合计 ' + comma(nb * 2 * mp) + ' 元')
        : (D ? ('胆 ' + D + ' 个，再选 ' + need + ' 个拖球') : '先选够 6 个红球和 1 个蓝球')) +
      (nb > 0 ? '（1‑99 倍都能调，票面写几就调几）' : '') + '</div></div>';

    h += '<div class="tk-act">' +
      '<button class="btn" onclick="TK_CLR()">清空内容</button>' +
      '<button class="btn primary" onclick="TK_ADD()">加入本票</button></div>';
    return '<div class="tk-man">' + h + '</div>';
  }
  function tkManBody() {
    return '<div class="tk-mbox">' +
      '<button class="tk-wx" onclick="TK_MANCLOSE()" aria-label="关闭">×</button>' +
      '<div class="tk-mbody">' + tkManualCard() + '</div></div>';
  }
  function tkManRefresh() {
    var m = document.getElementById('tkManMask');
    if (!m) return;
    var sc = m.querySelector('.tk-mbody');
    var st = sc ? sc.scrollTop : 0;
    m.innerHTML = tkManBody();
    var sc2 = m.querySelector('.tk-mbody');
    if (sc2) sc2.scrollTop = st;
  }
  function tkManClose() {
    var m = document.getElementById('tkManMask');
    if (m) m.remove();
    state.tkManPop = 0;
  }
  window.TK_MANOPEN = function () {
    tkManClose();
    var m = document.createElement('div');
    m.id = 'tkManMask';
    m.className = 'tk-wmask tk-mmask';
    m.innerHTML = tkManBody();
    m.addEventListener('click', function (e) { if (e.target === m) tkManClose(); });
    document.body.appendChild(m);
    state.tkManPop = 1;
  };
  window.TK_MANCLOSE = function () { tkManClose(); };

  function tkWaysCard(code, draw) {
    if (!state.tkWays.length) return '';
    var totalBets = state.tkWays.reduce(function (a, w) { return a + tkBetCount(w) * (w.m || 1); }, 0);
    var multi = state.tkWays.some(function (w) { return (w.m || 1) > 1; });
    var h = '<div class="card tk-card"><div class="card-h"><h3>本票 ' +
      (totalBets > state.tkWays.length ? (state.tkWays.length + ' 组 · 共 ' + totalBets + ' 注') : (state.tkWays.length + ' 注')) +
      (multi ? ' · 含倍数' : '') +
      '</h3><span class="sub">' + (draw ? '按第 ' + code + ' 期核对' : '该期未开奖') + '</span></div><div class="tk-ways">';
    state.tkWays.forEach(function (w, i) {
      var bs = tkBs(w), combos = tkBetCount(w), m = w.m || 1, dan = tkDan(w);
      var note = dan.length
        ? ('胆拖 ' + dan.length + '+' + w.r.length + ' · ' + combos + ' 注')
        : (combos > 1 ? ('复式 ' + w.r.length + '+' + bs.length + ' · ' + combos + ' 注') : '');
      h += '<div class="tk-way"><span class="tk-no">' + (i + 1) + '</span>' +
        '<div class="tk-nums">' +
        dan.map(function (n) { return ball(n, false, 'xs dn'); }).join('') +
        w.r.map(function (n) { return ball(n, false, 'xs'); }).join('') +
        bs.map(function (b) { return ball(b, true, 'xs'); }).join('') +
        (note ? '<i class="tk-way-more">' + note + '</i>' : '') +
        (m > 1 ? '<i class="tk-way-more">' + m + ' 倍</i>' : '') +
        '</div>' +
        '<button class="tk-x" onclick="TK_DEL(' + i + ')">×</button></div>';
    });
    h += '</div>' + tkIssueBar() + '<div class="tk-act">' +
      '<button class="btn primary" onclick="TK_CHECK()">开始核对</button>' +
      '<button class="btn" onclick="TK_SAVE()">存进票夹</button></div></div>';
    return h;
  }

  function viewTicket() {
    var code = tkIssueCode(), draw = tkPickDraw(code);
    var h = '';

    // ① 取景 / 票面照片
    h += '<div class="card tk-card tk-cam"><div class="card-h"><h3>拍票查奖</h3>' +
      '<span class="sub">只存本机，不上传</span></div>';
    // ② 相机条：拍票页三个入口直接压在取景框底部（v1172）
    var camBar = '<div class="tk-cambar">' +
      '<div class="tk-slot"><button class="tk-album" onclick="TK_PICK(\'lib\')"><i class="tk-tool">' + IC.pic + '</i><span>相册</span></button></div>' +
      '<div class="tk-slot"><button class="tk-album tk-shutter" onclick="TK_SHOOT()" aria-label="拍照"><i class="tk-tool">' + IC.cam + '</i><span>拍照</span></button></div>' +
      '<div class="tk-slot"><button class="tk-album tk-manbtn" onclick="TK_MANOPEN()" aria-label="手工录入"><i class="tk-tool">' + IC.kbd + '</i><span>手工</span></button></div>' +
      (state.tkPhoto
        ? '<div class="tk-slot"><button class="tk-album" onclick="TK_PHOTOCLR()"><i class="tk-tool">' + IC.trash + '</i><span>删掉</span></button></div>'
        : '') +
      '</div>';
    if (state.tkPhoto) {
      h += '<div class="tk-scan"><img class="tk-scan-img" src="' + state.tkPhoto + '" alt="票面">' +
        tkCorners() + camBar + '</div>';
    } else {
      h += '<div class="tk-scan tk-scan-empty" id="tkScan" onclick="TK_FOCUS(event)">' +
        '<video id="tkVideo" class="tk-scan-video" playsinline autoplay muted></video>' +
        '<img class="tk-scan-bg" src="assets/ssq_mark.png" alt="">' +
        tkCorners() +
        '<span class="tk-scan-tip">' +
        (nativeCam() ? '把票放平，整张拍全 · 点画面可对焦' : '正在打开摄像头…放平彩票对准框内') + '</span>' + camBar + '</div>';
    }
    h += '<div class="tk-guide">将彩票放入框内拍摄，请不要遮挡[彩种]、[期号]、[投注号码]</div>' +
      '<div class="tk-guide sub">' +
      (nativeCam() ? 'ⓘ 点画面可对焦 · 快门上方是手电筒 · 只支持双色球查奖' : 'ⓘ 目前只支持双色球查奖') + '</div>';
    // 进页面自动开一次相机（失败或没有安全上下文就退回系统相机）
    // v1171：壳里不走网页取景（file:// 拿不到摄像头），等用户点红色按钮调系统相机
    // v1173：壳里有内嵌取景 → 直接把画面放进框里；权限也是在进拍票页这一步才问
    if (!state.tkPhoto && nativeCam()) {
      // v1185：取景框可能要过几帧才量得出尺寸（页面栈复用 / 冷启动），
      // 一次性 setTimeout 起不来就永远是黑的 —— 改成带重试的启动
      setTimeout(function () { tkNCamBoot(0); }, 140);
    } else if (!nativeOcr() && !state.tkPhoto && !state.tkAuto) {
      state.tkAuto = 1;
      setTimeout(function () { if (!state.tkPhoto && !tkCamOn()) { tkCamStop(); tkCamAuto(); } }, 260);
    }

    if (state.tkPhoto) {
      var oc = state.tkOcr;
      if (!(oc && oc.st === 'run')) {
        var ocFail = !!(oc && oc.st === 'fail');
        var ocErr = !!(oc && oc.st === 'err');
        h += '<div class="tk-ocr">';
        if (ocFail) {
          // v1179：没读出来时别只让人点「再识别一次」——先给一句怎么拍的提示，主按钮改成重拍
          // v1182：同一张图再识别一次基本还是同样的结果（图里就是没字），所以这里不再摆那颗按钮，
          //        只留「重拍一张」；只有识别过程本身出错（请求没发出去 / 引擎报错）才给「再识别一次」
          h += '<button class="tk-mini big" onclick="TK_RESHOOT()">重拍一张</button>';
        } else if (ocErr) {
          // v1185：一颗主按钮就够 ——「再识别一次」用的是同一张照片，点它不用重拍；
          // 真要重拍就点下面那行小字。两个并排按钮看着像同一件事，用户会问「这俩重复吗」。
          h += '<button class="tk-mini big" onclick="TK_OCR()">再识别一次</button>' +
            '<span class="tk-mini-link" onclick="TK_RESHOOT()">照片不清楚？重拍一张</span>';
        } else {
          h += '<button class="tk-mini" onclick="TK_OCR()">' +
            (oc && oc.st === 'done' ? '再识别一次' : '识别票面号码') + '</button>';
        }
        h += '<span class="tk-ocr-tx' + (ocFail ? ' bad' : '') + '">' +
          (ocFail ? '没读出号码：把票移到框内、靠近一点，光均匀一点再拍'
            : (oc ? oc.msg : (nativeOcr() ? '原生识别，只在这台设备上算' : '本地识别，只在这台设备上算'))) +
          '</span></div>';
      }
    }
    h += '<input id="tkFileLib" type="file" accept="image/*" style="display:none" onchange="TK_PHOTO(this)">';
    h += '</div>';

    // ② 请选择期数（收进下面的号码卡里，紧贴号码选择上方）

    if (state.tkShow === 'result') {
      // ③ 结果（对齐「未中奖 / 中奖」大横幅 + 开奖号码 vs 您的号码）
      var res = tkRows();
      if (!draw) {
        var meNext = !!(D && D.meta && String(code) === String(D.meta.next));
        var hasAl = meNext && remindOn();
        h += '<div class="card tk-card">' + tkIssueBar() + '<div class="card-h"><h3>第 ' + code + ' 期</h3>' +
          '<button class="tk-mini" onclick="TK_EDIT()">继续录入</button></div>' +
          '<div class="tk-empty tk-nopen"><b>当前期暂未开出</b>' +
          '<span>您可以设置提醒哦，开奖后回来看这张票的结果</span>' +
          '<button class="btn ' + (hasAl ? '' : 'primary') + '" onclick="TK_ALERT_OPEN(\'' + code + '\')">' +
          (hasAl ? '✓ 已设置提醒，点击取消' : '设置开奖提醒') + '</button></div></div>';
      } else if (!state.tkWinPop) {
        var won = res.win > 0;
        h += '<div class="card tk-card tk-result">' + tkIssueBar();
        h += '<div class="tk-banner' + (won ? ' win' : ' miss') + '">' +
          '<b>' + (won ? '中 ' + res.win + ' 注' : '未中奖') + '</b>' +
          '<small>' + (won
            ? (res.total ? '合计 ' + comma(res.total) + ' 元' : '含浮动奖级，以官方公告为准') +
              (res.float ? '（不含一 / 二等奖浮动部分）' : '')
            : '别灰心，福气正在蓄力中') + '</small></div>';
        h += '<div class="tk-relhead">双色球 · 第 ' + res.code + ' 期' +
          (res.n > 1 ? ' · 共 ' + res.n + ' 注' : '') + (res.maxM > 1 ? ' · ' + res.maxM + ' 倍' : '') + '</div>';
        h += '<div class="tk-sec"><span>- 开奖号码 -</span><div class="balls">' +
          draw[2].map(function (n) { return ball(n, false, 'sm'); }).join('') + ball(draw[3], true, 'sm') + '</div></div>';
        h += '<div class="tk-sec tk-sec-own"><span>- 您的号码 -</span>';
        res.rows.forEach(function (r) {
          h += '<div class="tk-ownrow">' +
            '<div class="tk-nums">' + tkDan(r.w).map(function (n) {
              return ball(n, false, 'sm dn' + (draw[2].indexOf(n) >= 0 ? '' : ' ol'));
            }).join('') + r.w.r.map(function (n) {
              return ball(n, false, 'sm' + (draw[2].indexOf(n) >= 0 ? '' : ' ol'));
            }).join('') + r.blues.map(function (b) {
              return ball(b, true, 'sm' + (b === draw[3] ? '' : ' ol'));
            }).join('') + tkMultTag(r) + '</div>' +
            tkWayLabel(r, code) + '</div>';
        });
        h += '</div>';
        h += '<div class="tk-resact">' +
          '<button class="btn line" onclick="TK_AGAIN()">再次拍票</button>' +
          '<button class="btn line" onclick="SHARE()">分享给朋友</button></div>';
        h += '<div class="tk-tip center">开奖结果取自中国福彩官方公告，仅供参考、不作为兑奖依据；' +
          '如有疑问以彩票机构官方数据为准。这里只做核对，不含兑奖、代购。</div>';
        h += '</div>';
      }
    } else {
      // ③ 本票卡（手工录入不再占页面，收进相机条右侧的图标 + 弹窗里）
      h += tkWaysCard(code, draw);
    }

    // ⑤ 结果态的继续录入 / 存票夹
    if (state.tkWays.length && state.tkShow === 'result') {
      h += '<div class="card tk-card"><div class="tk-act">' +
        '<button class="btn" onclick="TK_EDIT()">继续录入</button>' +
        '<button class="btn" onclick="TK_SAVE()">存进票夹</button></div></div>';
    }

    // ⑤ 票夹
    var recs = tkRecords();
    h += '<div class="card tk-card"><div class="card-h"><h3>票夹</h3><span class="sub">最近 ' + recs.length + ' 张（只在本机）</span></div>';
    if (!recs.length) {
      h += '<div class="tk-empty">还没有存过票，核对后点「存进票夹」。</div>';
    } else {
      recs.forEach(function (r) {
        h += '<div class="tk-rec">' +
          (r.thumb ? '<img class="tk-thumb" src="' + r.thumb + '" alt="">' : '<span class="tk-thumb tk-thumb-no">票</span>') +
          '<div class="tk-rec-tx"><b>第 ' + r.code + ' 期 · ' + r.n + ' 注</b>' +
          '<span>' + (r.lv ? '中 ' + r.lv + ' 注 · ' + comma(r.total) + ' 元' : '未中奖') + ' · ' + r.time + '</span></div>' +
          '<button class="tk-x" onclick="TK_DELREC(' + r.id + ')">×</button></div>';
      });
    }
    h += '<div class="tk-tip">票面照片和号码只保存在这台设备的浏览器里，不会上传；清理浏览器数据会一起清掉。</div></div>';

    return h;
  }


  // ------------------------------------------------ 社区互动（分享 · 讨论 · 关注 · 话题 · 视频 · 消息）
  var CM_KEY = 'ssq_cm_v2';

  // 服务端全站帖子（发帖会同时上报，后台才能跨设备看到与管理）
  var CM_SRV = null, CM_SRV_READY = false;
  function cmSrvLoad() {
    if (CM_SRV !== null) return;
    CM_SRV = [];
    fetch('api/posts?limit=80&uid=' + encodeURIComponent(accUid()), { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (d) {
        CM_SRV = (d && d.items) || [];
        cmSrvPush();
        if (!CM_SRV_READY) { CM_SRV_READY = true; try { render(); } catch (e) { } }
      })
      .catch(function () { CM_SRV = []; });
  }

  // 本机历史帖补传：升级前发的帖子只在浏览器里，进社区页自动补到服务端（每条只传一次）
  function cmSrvPush() {
    var st = CM.load(), todo = (st.posts || []).filter(function (p) { return !p.sp; });
    if (!todo.length) return;
    var acc = (typeof ACC_INFO === 'function' ? ACC_INFO() : null) || {};
    todo.forEach(function (p) {
      fetch('api/post/add', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cid: p.id, uid: acc.uid || accUid(), nm: acc.name || p.nm || '我',
          tt: p.tt || '', tx: p.tx || '', topic: p.topic || '', shots: p.shots || null, pay: p.pay || null
        })
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok) {
          var st2 = CM.load();
          (st2.posts || []).forEach(function (x) { if (x.id === p.id) x.sp = 1; });
          CM.save(st2);
          CM_SRV = (CM_SRV || []).concat([{
            id: d.info.id, cid: p.id, nm: acc.name || p.nm || '我', tt: p.tt, tx: p.tx,
            topic: p.topic || '', shots: p.shots, pay: p.pay, s: 0, c: 0
          }]);
          try { render(); } catch (e) { }
        }
      }).catch(function () { });
    });
  }

  window.CM_SRV_DEL = function (id) {
    // 本地隐藏服务端帖：只是本机不看，后台仍保留
    var st = CM.load(), h = st.srvHide || (st.srvHide = {});
    h[id] = 1;
    if (!CM.save(st)) return;
    render(); toast('本机已隐藏这条');
  };


  // v948 全局默认头像：没有上传头像的用户统一显示 config.site.defAva（后台「公告与开关」可改），一处设定全站生效
  function defAvaUrl() {
    var v = cfgGet('site', 'defAva', 'assets/avatar_xcz.png');
    return String(v || 'assets/avatar_xcz.png');
  }
  function cmAvaHtml(src) {
    var s = String(src == null ? '' : src).trim();
    var real = /^(?:https?:|data:image\/|\/|assets\/|\.\/)/.test(s);   // 有真头像地址就用真头像
    return '<img class="cm-av-img" src="' + (real ? s : defAvaUrl()) + '" alt="">';
  }

  // 作者库（本地演示数据；uid 用于「关注」关系）
  var CM_AUTHORS = {
    sys: { nm: '站内公告', av: '投', lv: '官方', lvc: 'blue', z: 0, f: 0 },
    a1: { nm: '张大哥', av: '张', lv: 'Lv5', z: 80, f: 1200 },
    a2: { nm: '余飞飞', av: '余', lv: 'Lv12', svip: true, z: 132, f: 3400 },
    a3: { nm: '快八玄学者', av: '玄', lv: 'Lv4', z: 46, f: 640 },
    a4: { nm: '老陈看盘', av: '陈', lv: 'Lv8', lvc: 'gold', z: 39, f: 2100 },
    a5: { nm: '小敏', av: '敏', lv: 'Lv6', z: 61, f: 980 },
    a6: { nm: '阿坤', av: '坤', lv: 'Lv3', z: 22, f: 380 }
  };

  var CM_POSTS = [
    {
      id: 'd1', uid: 'a1', tm: '11-26 21:32', topic: '连号还是断区',
      tt: '这期红球三连号带重号，下期一区还要不要补？',
      tx: '2026136 期开 09 11 22 27 30 33 + 05，红球连号一出来就有人喊断区，我倒觉得下期一区还得回补。用工具箱把 3533 期筛了一遍，连号之后一区回补的次数确实不少，各位怎么看？',
      shots: [
        { r: '09 11 22 27 30 33', b: '05' },
        { r: '03 08 14 19 26 31', b: '12' },
        { r: '05 10 16 21 28 32', b: '08' }
      ],
      s: 1, c: 38, z: 80
    },
    {
      id: 'd2', uid: 'a2', tm: '15 小时前', topic: '挑战每日十注',
      tt: '本期纯凭感觉，10 注单式，大家帮我掌掌眼',
      tx: '上期蓝球真香，这期还在慢慢摸，希望能再摸对一次，帮我看看这 10 注的分布有没有偏。',
      elite: true, s: 2, c: 56, z: 132
    },
    {
      id: 'd3', uid: 'a3', tm: '18 小时前', topic: '蓝球怎么选',
      tt: '冷号憋了 9 期没出，是该盯还是该放？',
      tx: '统计里 20 期未出的红号一共 3 个，历史上一旦扎堆超过 15 期，后面回补往往一起回来。这期我把其中 2 个放进了自己的 10 注里，剩下一个再看看。',
      shots: [
        { r: '02 07 13 20 25 32', b: '16' },
        { r: '04 09 15 23 29 33', b: '11' }
      ],
      s: 0, c: 21, z: 46
    },
    {
      id: 'd4', uid: 'a4', tm: '昨天 09:12', topic: '本期号码讨论',
      tt: '和值连着两期落在 120-130，这次要不要往低走',
      tx: '把近 100 期的和值拉成曲线，120 以上的连出很少超过 2 期。这期我倾向于 95-110 这个区间，蓝球还是小号为主。',
      shots: [{ r: '06 12 18 24 29 31', b: '03' }],
      s: 3, c: 17, z: 39
    },
    {
      id: 'd5', uid: 'a5', tm: '昨天 22:40', topic: '晒我的模拟单',
      tt: '模拟单 10 注打卡，第 8 天',
      tx: '不吹不黑，就是每天固定 10 注模拟单，中了就记一下。好玩归好玩，别上头。',
      shots: [{ r: '01 09 17 21 28 32', b: '07' }],
      s: 0, c: 12, z: 34
    },
    {
      id: 'd6', uid: 'a1', tm: '11-27 10:05', topic: '本期号码讨论', kind: 'video',
      tt: '第 2026136 期开奖全程回放，连号出现在三区',
      tx: '官方开奖录像，配上走势图看更直观。',
      vid: { code: '2026136', dt: '2026-11-26', cover: 'assets/nxp/kai.jpg', sec: '04:12', play: '8.6万' },
      s: 5, c: 9, z: 96
    },
    {
      id: 'd7', uid: 'a4', tm: '11-26 19:30', topic: '蓝球怎么选', kind: 'video',
      tt: '三分钟看懂蓝球遗漏值：怎么算、怎么用',
      tx: '把遗漏值讲清楚，比死记冷热号有用。',
      vid: { code: '2026135', dt: '2026-11-24', cover: 'assets/nxp/data.jpg', sec: '03:05', play: '3.1万' },
      s: 4, c: 6, z: 58
    },
    {
      id: 'd8', uid: 'a6', tm: '11-25 14:18', topic: '经验技巧分享',
      tt: '三天打鱼两天晒网，反而更容易瞎选',
      tx: '我的教训：看到谁中了个大的就跟着换号，最后什么都没沉淀。固定按自己的 10 注节奏走，至少能复盘。',
      s: 2, c: 4, z: 17
    }
  ];

  var CM_TOPICS = [
    { t: '挑战每日十注', n: '1.2 万人在聊', hot: 92 },
    { t: '晒我的模拟单', n: '8843 人在聊', hot: 78 },
    { t: '本期号码讨论', n: '6510 人在聊', hot: 71 },
    { t: '蓝球怎么选', n: '4127 人在聊', hot: 63 },
    { t: '连号还是断区', n: '3072 人在聊', hot: 55 },
    { t: '经验技巧分享', n: '2480 人在聊', hot: 48 }
  ];

  var CM_SEED_CMT = {
    d1: [
      { u: '彩迷老王', t: '一区确实该补，上期断得太狠', tm: '21:44' },
      { u: '小敏', t: '我下期放 3 个一区号，跟了', tm: '22:03' }
    ],
    d2: [
      { u: '阿坤', t: '10 注跨度有点大，建议收一收', tm: '09:10' }
    ],
    d6: [
      { u: '彩迷老王', t: '这期开奖节奏挺快，28 分钟就走完了', tm: '10:22' }
    ]
  };

  var CM_MSGS = [
    { k: 'zan', u: '彩迷老王', t: '赞了你的帖子', tm: '12 分钟前' },
    { k: 'cmt', u: '小敏', t: '回复你：一区确实该补，上期断得太狠', tm: '1 小时前' },
    { k: 'follow', u: '老陈看盘', t: '关注了你', tm: '3 小时前' },
    { k: 'sys', u: '社区公告', t: '社区公约已更新：友善发言，不承诺收益，不晒票据信息', tm: '昨天' }
  ];

  var CM = (function () {
    function blank() { return { posts: [], likes: {}, cmts: {}, follow: {}, joined: {}, read: {} }; }
    function load() {
      try {
        var v = JSON.parse(localStorage.getItem(CM_KEY) || 'null');
        if (!v || typeof v !== 'object') return blank();
        v.posts = v.posts || []; v.likes = v.likes || {}; v.cmts = v.cmts || {};
        v.follow = v.follow || {}; v.joined = v.joined || {}; v.read = v.read || {};
        return v;
      } catch (e) { return blank(); }
    }
    function save(v) {
      try { localStorage.setItem(CM_KEY, JSON.stringify(v)); return true; }
      catch (e) { toast('本机存储满了，删几条旧帖子再发'); return false; }
    }
    return { load: load, save: save };
  })();

  function cmAuthor(uid) {
    return CM_AUTHORS[uid] || { nm: '我', av: '我', lv: 'Lv1', z: 0, f: 0 };
  }

  function cmAll() {
    cmSrvLoad();
    var st = CM.load();
    var mine = st.posts.map(function (p) {
      return {
        id: p.id, uid: 'me', nm: '我', lv: 'Lv1', av: (p.nm || '我').slice(0, 1), tm: p.tm,
        tt: p.tt, tx: p.tx, shots: p.shots, pay: p.pay, topic: p.topic || '', s: 0, c: 0, z: 0, mine: 1, rev: (p.st === 'review'),
        ed: p.ed || 0, eat: p.eat || '',
        kind: p.shots ? 'text' : 'text'
      };
    });
    // 全站帖（服务端）：自己本机已有的同一 cid 不重复展示
    var localIds = {}, srvHide = st.srvHide || {}, localTxt = {};
    st.posts.forEach(function (p) { localIds[p.id] = 1; localTxt[(p.tt || '') + '\u0001' + (p.tx || '')] = 1; });
    var srv = (CM_SRV || []).filter(function (p) {
      if (p.cid && localIds[p.cid]) return false;
      if (srvHide[p.id]) return false;
      // 本机已有同标题同正文的那条（发帖时同步上报的副本），服务端这份不再重复展示
      return !localTxt[(p.tt || '') + '\u0001' + (p.tx || '')];
    }).map(function (p) {
      return {
        id: p.id, uid: 'srv', nm: p.nm || '彩友', lv: 'Lv1', av: String(p.nm || '彩').slice(0, 1),
        tm: p.tm || '', tt: p.tt, tx: p.tx, shots: p.shots, pay: p.pay, topic: p.topic || '',
        kind: 'text', s: p.s || 0, c: p.c || 0, z: 0, srv: 1, top: !!p.top, me: !!p.me,
        rev: (p.st === 'review'), ed: p.ed || 0, eat: p.eat || ''
      };
    });
    var pc = (CFG && CFG.posts) || {};
    var hidden = pc.hidden || [];
    var extra = (pc.extra || []).map(function (p, i) {
      var au = cmAuthor('sys');
      return {
        id: 'x' + i, uid: 'sys', nm: p.nm || au.nm, lv: au.lv, lvc: 'blue', av: au.av,
        tm: p.tm || '刚刚', tt: p.tt || '', tx: p.tx || '', topic: p.topic || '',
        s: 0, c: 0, z: 0, kind: 'text', official: 1
      };
    });
    return mine.concat(srv, extra, CM_POSTS.filter(function (p) {
      return hidden.indexOf(p.id) < 0;
    }).map(function (p) {
      var au = cmAuthor(p.uid);
      return {
        id: p.id, uid: p.uid, nm: au.nm, lv: au.lv, av: au.av, svip: au.svip, lvc: au.lvc,
        tm: p.tm, tt: p.tt, tx: p.tx, shots: p.shots, topic: p.topic, kind: p.kind || 'text',
        vid: p.vid, elite: p.elite, s: p.s || 0, c: p.c || 0, z: (au.z || 0) + (p.z || 0)
      };
    }));
  }

  function cmFollowed(uid) {
    if (!uid) return false;
    return !!CM.load().follow[uid];
  }

  function cmCmtCount(id, base) {
    var st = CM.load();
    var seed = (CM_SEED_CMT[id] || []).length, own = (st.cmts[id] || []).length;
    return (base || 0) + seed + own;
  }

  function cmBall(n, blue) {
    return '<i class="cm-b' + (blue ? ' bl' : '') + '">' + n + '</i>';
  }

  function shotCount(rn, bn) {
    if (rn < 6 || bn < 1) return 0;
    var c = 1;
    for (var i = 1; i <= 6; i++) c = c * (rn - 6 + i) / i;
    return Math.round(c) * bn;
  }

  function cmShot(it) {
    var r = it.r.split(' '), b = it.b ? it.b.split(' ') : [];
    var fs = r.length > 6 || b.length > 1;
    var h = '<div class="cm-shot"><div class="cm-shot-h">' + (fs ? '复式' : '单式') + ' · ' +
      r.length + ' 红 ' + b.length + ' 蓝' + (fs ? ' · ' + shotCount(r.length, b.length) + ' 注' : '') + '</div>';
    h += '<div class="cm-shot-b">' + r.map(function (x) { return cmBall(x, 0); }).join('') +
      b.map(function (x) { return cmBall(x, 1); }).join('') + '</div>';
    h += '<div class="cm-shot-f">模拟单 · 仅供娱乐</div></div>';
    return h;
  }

  function cmTopicTag(t) {
    if (!t) return '';
    return '<button class="cm-tag" onclick="event.stopPropagation();CM_TOPIC(\'' + t + '\')">#' + t + '</button>';
  }

  function cmPostHtml(p, st) {
    var h = '<div class="cm-post' + (p.mine ? ' cm-mine' : '') + '"' +
      ' onclick="CM_OPEN_DETAIL(\'' + p.id + '\')">';
    h += '<div class="cm-hd"><span class="cm-av' + (p.lvc === 'gold' ? ' gold' : '') + '">' + cmAvaHtml(p.avatar) + '</span>' +
      '<div class="cm-hi"><div class="cm-nm">' + p.nm +
      (p.svip ? '<em class="cm-svip">SVIP</em>' : '') +
      '<em class="cm-lv' + (p.lvc === 'gold' ? ' gold' : (p.lvc === 'blue' ? ' blue' : '')) + '">' + p.lv + '</em></div>' +
      '<div class="cm-tm">' + p.tm + (p.topic ? ' · #' + p.topic : '') + '</div></div>';
    if (p.mine) {
      h += '<button class="cm-del" onclick="event.stopPropagation();CM_DEL(\'' + p.id + '\')">删</button>';
    } else if (p.official) {
      /* 站内公告没有关注与更多 */
    } else {
      h += '<button class="cm-fw' + (cmFollowed(p.uid) ? ' on' : '') +
        '" onclick="event.stopPropagation();CM_FOLLOW(\'' + p.uid + '\')">' +
        (cmFollowed(p.uid) ? '已关注' : '关注') + '</button>' +
        '<button class="cm-more" onclick="event.stopPropagation();CM_MORE(\'' + p.id + '\')">⋯</button>';
    }
    h += '</div>';
    h += '<div class="cm-tt">' + p.tt + '</div>';
    h += '<div class="cm-tx">' + p.tx + '</div>';
    if (p.kind === 'video' && p.vid) {
      h += '<div class="cm-cover" onclick="event.stopPropagation();CM_VIDEO(\'' + p.vid.code + '\',\'' + p.vid.dt + '\')">' +
        '<img src="' + p.vid.cover + '" alt="">' +
        '<i class="cm-dur">' + p.vid.sec + '</i>' +
        '<span class="cm-play">▶</span></div>';
    }
    if (p.shots) {
      if (cmPaid(p)) h += cmPayCard(p);
      else h += '<div class="cm-imgs' + (p.shots.length > 1 ? ' multi' : '') + ' n' + p.shots.length + '">' + p.shots.map(cmShot).join('') + '</div>' +
        (p.pay ? '<div class="cm-unlock-tag">已解锁' + ((p.pay.pts > 0) ? ' · 已花 ' + p.pay.pts + ' 积分' : '') + '</div>' : '');
    }
    if (p.elite) {
      h += '<div class="cm-elite"><div class="cm-elite-h"><i class="cm-el">精华推荐</i>' +
        '<span>双色球 2026137 期</span></div>' +
        '<div class="cm-chip">上期模拟中 4+1</div>' +
        '<div class="cm-elite-f"><span class="cm-in">内含</span>' +
        '<i>10 注单式</i><i>8+2 分享</i>' +
        '<span class="cm-an">分析</span><b class="cm-dia">◆ 38</b><span class="cm-ar">›</span></div></div>';
    }
    var liked = st.likes[p.id] ? 1 : 0;
    h += '<div class="cm-ft">' + (cmTopicTag(p.topic) || '<span class="cm-tag gen">双色球</span>') +
      (p.rev ? '<span class="cm-tag" style="background:#fff7e6;color:#a86b00">审核中</span>' : '') +
      '<span class="cm-acts">' +
      '<b onclick="event.stopPropagation();CM_SHARE(\'' + p.id + '\')">' + CM_ICON.share + p.s + '</b>' +
      '<b onclick="event.stopPropagation();CM_OPEN_CMT(\'' + p.id + '\')">' + CM_ICON.cmt + cmCmtCount(p.id, p.c) + '</b>' +
      '<b class="up' + (liked ? ' on' : '') + '" onclick="event.stopPropagation();CM_ZAN(\'' + p.id + '\')">' + CM_ICON.zan +
      '<u>' + (p.z + liked) + '</u></b>' +
      '</span></div></div>';
    return h;
  }

  function cmEmpty(icon, t, s, extra) {
    return '<div class="cm-empty-card"><b>' + t + '</b><p>' + s + '</p>' + (extra || '') + '</div>';
  }

  function cmVideoCard(p, st) {
    return '<div class="cm-vcard" onclick="CM_OPEN_DETAIL(\'' + p.id + '\')">' +
      '<div class="cm-vcover" onclick="event.stopPropagation();CM_VIDEO(\'' + p.vid.code + '\',\'' + p.vid.dt + '\')">' +
      '<img src="' + p.vid.cover + '" alt=""><i class="cm-dur">' + p.vid.sec + '</i>' +
      '<span class="cm-play sm">▶</span></div>' +
      '<div class="cm-vinfo"><div class="cm-vt">' + p.tt + '</div>' +
      '<div class="cm-vm"><span class="cm-av xs">' + cmAvaHtml(p.avatar) + '</span>' + p.nm + ' · ' + p.vid.play + ' 次播放</div>' +
      '<div class="cm-vacts">' + CM_ICON.zan + '<u>' + (p.z + (st.likes[p.id] ? 1 : 0)) + '</u>' +
      CM_ICON.cmt + '<u>' + cmCmtCount(p.id, p.c) + '</u></div></div></div>';
  }

  // A/B 分组：同一台设备固定落在某一组（首次随机，之后写死），两组的曝光/点击各记各的
  function adBucket(pos) {
    try {
      var k = 'ssq_ab_' + pos, v = localStorage.getItem(k);
      if (v === null) { v = Math.random() < 0.5 ? '0' : '1'; localStorage.setItem(k, v); }
      return parseInt(v, 10) || 0;
    } catch (e) { return 0; }
  }
  // 社区互动信息流里的原生广告卡（data/ads.json: pos=cmFeed；同位置多条 = A/B 轮播）
  function cmAdRow() {
    var xs = adsAt('cmFeed');
    if (!xs.length) return '';
    var a = xs.length > 1 ? xs[adBucket('cmFeed') % xs.length] : xs[0];
    AD_STAT(a.id, 'imp');
    return '<div class="cm-ad" onclick="AD_CLICK(\'' + a.id + '\')">' +
      '<div class="cm-ad-tx"><div class="cm-ad-tt"><em class="cm-ad-chip">推广</em>' +
      '<b>' + (a.title || '') + '</b></div>' +
      '<i>' + (a.sub || '') + '</i></div>' +
      '<img class="cm-ad-th" src="' + imgSrc(a.img, 'assets/ads/news_a.jpg') + '" alt="" loading="lazy">' +
      adX(a) + '</div>';
  }

  function cmFeedHtml(list, st) {
    var ad = cmAdRow(), out = [];
    list.forEach(function (p, i) {
      out.push(cmPostHtml(p, st));
      if (ad && i === 2) out.push(ad);
    });
    if (ad && list.length < 3) out.push(ad);
    return out.join('');
  }

  function cmFeedOf(tab) {
    var st = CM.load(), all = cmAll();
    if (tab === 'focus') return all.filter(function (p) { return p.mine || cmFollowed(p.uid); });
    if (tab === 'video') return all.filter(function (p) { return p.kind === 'video'; });
    if (tab === 'rec') {
      return all.slice().sort(function (a, b) {
        return (b.z + b.c * 2 + b.s) - (a.z + a.c * 2 + a.s);
      });
    }
    return all;
  }

  function viewCommunity() {
    var st = CM.load();
    var tab = state.cmTab || 'share';
    var all = cmAll();
    var cur = state.cmTopic ? all.filter(function (p) { return p.topic === state.cmTopic; }) : null;
    var h = '';

    if (state.cmTopic) {
      var tp = null;
      CM_TOPICS.forEach(function (x) { if (x.t === state.cmTopic) tp = x; });
      h += '<div class="cm-topbar"><button class="cm-back" onclick="CM_BACK_TOPIC()">&lt;</button>' +
        '<div class="cm-tb-h"><b>#' + state.cmTopic + '</b><span>' +
        (tp ? tp.n : (cur.length + ' 条帖子')) + ' · 友善发言，不承诺收益</span></div>' +
        '<button class="cm-join' + (st.joined[state.cmTopic] ? ' on' : '') + '" onclick="CM_JOIN_TOPIC()">' +
        (st.joined[state.cmTopic] ? '已参与' : '参与') + '</button></div>';
      var prT = cmPaged(cur);
      h += '<div class="cm-feed">' + (cur.length ? cmFeedHtml(prT.rows, st)
        : cmEmpty('', '这个话题还没有帖子', '你可以发第一条，说说自己的看法。', '<button class="cm-btn" onclick="CM_OPEN_POST()">发帖</button>')) + '</div>' + cmPager(prT);
      return h;
    }

    h += '<div class="cm-seg">' +
      '<div class="cm-seg-l">' +
      ['focus:关注', 'share:分享', 'rec:推荐', 'video:视频'].map(function (x) {
        var k = x.split(':')[0], t = x.split(':')[1];
        return '<button class="cm-t' + (tab === k ? ' on' : '') + '" onclick="CM_TAB(\'' + k + '\')">' + t + '</button>';
      }).join('') +
      '</div>' +
      '<button class="cm-msg" onclick="CM_MSG()">' + CM_ICON.bell +
      (cmUnread() ? '<i class="cm-dot">' + cmUnread() + '</i>' : '') + '</button></div>';

    if (tab === 'share') {
      h += '<div class="cm-topicbar"><span class="cm-tb-l">正在热议</span>' + CM_TOPICS.slice(0, 3).map(function (x) {
        return '<button class="cm-tchip" onclick="CM_TOPIC(\'' + x.t + '\')">#' + x.t + '</button>';
      }).join('') + '</div>';
    }

    var list = cur || cmFeedOf(tab);
    var pr = cmPaged(list);

    if (tab === 'focus' && !list.length) {
      h += cmEmpty('', '还没有关注的人', '关注后，他们的新帖会出现在这里。');
      h += '<div class="cm-sug"><div class="cm-sug-h">推荐关注</div>' + Object.keys(CM_AUTHORS).slice(0, 4).map(function (uid) {
        var a = CM_AUTHORS[uid];
        return '<div class="cm-sug-i"><span class="cm-av' + (a.lvc === 'gold' ? ' gold' : '') + '">' + cmAvaHtml(a.avatar) + '</span>' +
          '<div class="cm-sug-n"><b>' + a.nm + '</b><span>' + a.lv + ' · ' + a.f + ' 粉丝</span></div>' +
          '<button class="cm-fw' + (cmFollowed(uid) ? ' on' : '') + '" onclick="CM_FOLLOW(\'' + uid + '\')">' +
          (cmFollowed(uid) ? '已关注' : '关注') + '</button></div>';
      }).join('') + '</div>';
    } else if (tab === 'video') {
      h += '<div class="cm-vlist">' + pr.rows.map(function (p) { return cmVideoCard(p, st); }).join('') + '</div>' + cmPager(pr);
    } else {
      h += '<div class="cm-feed">' + cmFeedHtml(pr.rows, st) + '</div>' + cmPager(pr);
    }

    if (tab === 'rec') {
      h += '<div class="cm-rec-t"><b>你可能感兴趣的话题</b></div>' +
        '<div class="cm-hot-g">' + CM_TOPICS.slice(1, 5).map(function (t) {
          return '<button onclick="CM_TOPIC(\'' + t.t + '\')"><i>#</i>' + t.t + '</button>';
        }).join('') + '</div>';
    }

    h += '<div class="cm-hot"><div class="cm-hot-h"><b>热门话题</b>' +
      '<button onclick="CM_TOPIC_BOARD()">更多 ›</button></div>' +
      '<div class="cm-hot-g">' + CM_TOPICS.map(function (t) {
        return '<button onclick="CM_TOPIC(\'' + t.t + '\')"><i>#</i>' + t.t + '</button>';
      }).join('') + '</div></div>';

    h += '<div class="cm-rule"><b>社区公约</b><span>友善交流，不辱骂不引战；只聊数据与玩法，不承诺收益、不荐号收费；' +
      '不晒票据二维码与个人信息；未成年人请勿参与任何彩票相关话题。</span></div>';

    return h;
  }

  function cmUnread() {
    var st = CM.load();
    return CM_MSGS.filter(function (m, i) { return !st.read['m' + i]; }).length;
  }

  var CM_ICON = {
    share: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 13.6v5.2c0 .8.6 1.4 1.4 1.4h12c.8 0 1.4-.6 1.4-1.4v-5.2"/><path d="M12 15.4V4.2"/><path d="M8.2 7.8 12 4l3.8 3.8"/></svg>',
    cmt: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 12.2c0 3.7-3.9 6.7-8.6 6.7-1 0-2-.1-2.9-.4L4.4 20l1.4-3.5c-1.2-1.2-1.9-2.7-1.9-4.3 0-3.7 3.9-6.7 8.6-6.7s8.1 3 8.1 6.7z"/></svg>',
    zan: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.4 10.6 11 3.4c1.5 0 2.4 1 2.4 2.6v3h4.6c1.2 0 2 1 1.8 2.2l-1 5.4c-.2 1-1 1.6-2 1.6H7.4"/><path d="M3.6 10.6h1.8v7.6H3.6z"/></svg>',
    bell: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.6 10.4a5.4 5.4 0 0 1 10.8 0v3.2l1.5 2.4H5.1l1.5-2.4z"/><path d="M10 19.2a2.2 2.2 0 0 0 4 0"/></svg>'
  };

  function cmNow() {
    var d = new Date();
    var mm = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
    var hh = ('0' + d.getHours()).slice(-2), mi = ('0' + d.getMinutes()).slice(-2);
    return mm + '-' + dd + ' ' + hh + ':' + mi;
  }

  function cmSheet(inner) {
    window.CM_CLOSE();
    var d = document.createElement('div');
    d.id = 'cmSheet';
    d.innerHTML = '<i class="cm-mask" onclick="CM_CLOSE()"></i>' + inner;
    document.body.appendChild(d);
  }

  window.CM_CLOSE = function () {
    var d = document.getElementById('cmSheet');
    if (d) d.remove();
  };

  // ---- 页签 / 话题 / 关注
  window.CM_TAB = function (t) {
    state.cmTab = t;
    state.cmTopic = '';
    state.cmPg = 1;
    render();
    window.scrollTo({ top: 0 });
  };

  window.CM_TOPIC = function (t) {
    state.cmTopic = t;
    state.cmPg = 1;
    render();
    window.scrollTo({ top: 0 });
  };

  window.CM_BACK_TOPIC = function () {
    state.cmTopic = '';
    state.cmPg = 1;
    render();
  };

  window.CM_JOIN_TOPIC = function () {
    var st = CM.load(), t = state.cmTopic;
    if (st.joined[t]) { delete st.joined[t]; CM.save(st); render(); return toast('已退出话题'); }
    st.joined[t] = 1; CM.save(st); render(); toast('已参与 #' + t);
  };

  window.CM_FOLLOW = function (uid) {
    var st = CM.load(), a = cmAuthor(uid);
    if (st.follow[uid]) { delete st.follow[uid]; CM.save(st); render(); return toast('已取消关注'); }
    st.follow[uid] = 1; CM.save(st); render(); toast('已关注 ' + a.nm);
  };

  window.CM_TOPIC_BOARD = function () {
    var max = CM_TOPICS[0].hot;
    cmSheet('<div class="cm-sheet"><div class="cm-sh"><b>热门话题榜</b>' +
      '<button class="cm-x" onclick="CM_CLOSE()">×</button></div>' +
      '<div class="cm-sb cm-tb-list">' + CM_TOPICS.map(function (t, i) {
        return '<div class="cm-tb-i" onclick="CM_CLOSE();CM_TOPIC(\'' + t.t + '\')">' +
          '<b class="cm-tb-r' + (i < 3 ? ' hot' : '') + '">' + (i + 1) + '</b>' +
          '<div class="cm-tb-n"><div class="cm-tb-t">#' + t.t + '</div>' +
          '<div class="cm-tb-bar"><i style="width:' + Math.round(t.hot / max * 100) + '%"></i></div></div>' +
          '<span class="cm-tb-c">' + t.n + '</span></div>';
      }).join('') + '</div></div>');
  };

  // ---- 帖子详情
  var CM_CMTS = {}, CM_CUR = '';
  function cmSrvPid(id) {
    var p = cmAll().filter(function (x) { return x.id === id; })[0];
    if (!p) return id;
    if (p.srv) return p.id;
    var m = (CM_SRV || []).filter(function (x) { return x.cid === id; })[0];
    return m ? m.id : id;
  }
  function cmCmtsLoad(id) {
    var pid = cmSrvPid(id);
    if (CM_CMTS[pid]) return;
    CM_CMTS[pid] = [];
    fetch('api/cmt/list?pid=' + encodeURIComponent(pid)).then(function (r) { return r.json(); }).then(function (d) {
      if (!(d && d.ok)) return;
      CM_CMTS[pid] = d.items || [];
      if (CM_CUR === id && document.getElementById('cmSheet')) {
        var el = document.getElementById('cmCmtIn'), draft = el ? el.value : '';
        CM_OPEN_DETAIL(id);
        var e2 = document.getElementById('cmCmtIn'); if (e2) e2.value = draft;
      }
    }).catch(function () { });
  }
  window.CM_OPEN_DETAIL = function (id) {
    CM_CUR = id;
    var st = CM.load();
    var p = cmAll().filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var seed = CM_SEED_CMT[id] || [], own = st.cmts[id] || [];
    var pid = cmSrvPid(id);
    var srvC = (CM_CMTS[pid] || []).filter(function (c) {
      return !own.some(function (o) { return o.t === c.tx; });
    }).map(function (c) { return { u: c.nm || '彩友', t: c.tx, tm: c.tm || '' }; });
    var list = seed.concat(own, srvC);
    cmCmtsLoad(id);
    var liked = st.likes[id] ? 1 : 0;
    var body = '<div class="cm-sheet cm-sheet-lg"><div class="cm-sh"><b>' + (p.mine ? '我的帖子' : '帖子详情') + '</b>' +
      '<button class="cm-x" onclick="CM_CLOSE()">×</button></div>' +
      '<div class="cm-sb cm-detail">' +
      '<div class="cm-hd"><span class="cm-av' + (p.lvc === 'gold' ? ' gold' : '') + '">' + cmAvaHtml(p.avatar) + '</span>' +
      '<div class="cm-hi"><div class="cm-nm">' + p.nm + (p.svip ? '<em class="cm-svip">SVIP</em>' : '') +
      '<em class="cm-lv' + (p.lvc === 'gold' ? ' gold' : '') + '">' + p.lv + '</em></div>' +
      '<div class="cm-tm">' + p.tm + (p.ed ? ' · 已编辑' : '') + ' · ' + (cmAuthor(p.uid).f || 0) + ' 粉丝</div></div>' +
      (p.mine ? '' : '<button class="cm-fw' + (cmFollowed(p.uid) ? ' on' : '') + '" onclick="CM_FOLLOW(\'' + p.uid + '\')">' +
        (cmFollowed(p.uid) ? '已关注' : '关注') + '</button>') + '</div>' +
      '<div class="cm-tt lg">' + p.tt + '</div><div class="cm-tx lg">' + p.tx + '</div>';
    if (p.kind === 'video' && p.vid) {
      body += '<div class="cm-cover"' + ' onclick="CM_VIDEO(\'' + p.vid.code + '\',\'' + p.vid.dt + '\')">' +
        '<img src="' + p.vid.cover + '" alt=""><i class="cm-dur">' + p.vid.sec + '</i>' +
        '<span class="cm-play">▶</span></div>';
    }
    if (p.shots) {
      if (cmPaid(p)) body += cmPayCard(p);
      else body += '<div class="cm-imgs' + (p.shots.length > 1 ? ' multi' : '') + ' n' + p.shots.length + '">' + p.shots.map(cmShot).join('') + '</div>' +
        (p.pay ? '<div class="cm-unlock-tag">已解锁' + ((p.pay.pts > 0) ? ' · 已花 ' + p.pay.pts + ' 积分' : '') + '</div>' : '');
    }
    body += '<div class="cm-dt-tags">' + (p.topic ? '<button class="cm-tag" onclick="CM_CLOSE();CM_TOPIC(\'' + p.topic + '\')">#' + p.topic + '</button>' : '') +
      '<span class="cm-note">模拟内容，仅供娱乐</span></div>';
    body += '<div class="cm-acts-row"><button class="' + (liked ? 'on' : '') + '" onclick="CM_ZAN_DT(\'' + id + '\')">' +
      CM_ICON.zan + (p.z + liked) + '</button>' +
      '<button onclick="CM_SHARE(\'' + id + '\')">' + CM_ICON.share + p.s + '</button>' +
      '<button onclick="CM_MORE(\'' + id + '\')">⋯</button>' +
      (p.mine ? '<button onclick="CM_OPEN_EDIT(\'' + id + '\')">编辑</button>' : '') +
      '<span class="cm-acts-sp"></span><span class="cm-acts-c">' + list.length + ' 条评论</span></div>';
    body += '<div class="cm-dt-cmts">' + (list.length ? list.map(function (c) {
      return '<div class="cm-cmt"><span class="cm-av sm">' + cmAvaHtml(c.avatar) + '</span>' +
        '<div class="cm-cmt-b"><div class="cm-cmt-h">' + accEsc(c.u) + '<i>' + accEsc(c.tm) + '</i></div>' +
        '<div class="cm-cmt-t">' + accEsc(c.t) + '</div></div></div>';
    }).join('') : '<div class="cm-empty">还没有评论，说第一句</div>') + '</div></div>' +
      '<div class="cm-sf cm-sf-row"><input class="cm-in-c" id="cmCmtIn" maxlength="120" placeholder="说两句…（120 字内）">' +
      '<button class="cm-pub sm" onclick="CM_SEND_CMT(\'' + id + '\')">发送</button></div></div>';
    cmSheet(body);
  };

  // ---- 更多（举报 / 不感兴趣）
  window.CM_MORE = function (id) {
    var mp = cmAll().filter(function (x) { return x.id === id; })[0];
    cmSheet('<div class="cm-sheet cm-sheet-sm"><div class="cm-sh"><b>帖子操作</b>' +
      '<button class="cm-x" onclick="CM_CLOSE()">×</button></div><div class="cm-sb">' +
      ((mp && mp.mine) ? '<button class="cm-rowbtn" onclick="CM_CLOSE();CM_OPEN_EDIT(\'' + id + '\')">编辑这条帖子</button>' : '') +
      '<button class="cm-rowbtn" onclick="CM_CLOSE();toast(\'已减少此类推荐\')">不感兴趣</button>' +
      '<button class="cm-rowbtn" onclick="CM_REPORT()">举报（违规荐号 / 晒票据 / 辱骂）</button>' +
      '<button class="cm-rowbtn" onclick="CM_CLOSE();CM_SHARE(\'' + id + '\')">复制分享链接</button>' +
      '</div></div>');
  };

  window.CM_REPORT = function () {
    CM_CLOSE();
    toast('已提交举报，我们会按社区公约处理');
  };

  // ---- 视频
  window.CM_VIDEO = function (code, dt) {
    CM_CLOSE();
    LV.open(code, dt);
  };

  // ---- 分享 / 点赞 / 删除
  window.CM_SHARE = function (id) {
    var url = location.href.replace(/#.*$/, '') + (id ? ('#post-' + id) : '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast('已复制分享链接'); }, function () { toast('复制失败'); });
    } else { toast('这台设备不支持一键复制'); }
  };

  window.CM_ZAN = function (id) {
    var st = CM.load();
    if (st.likes[id]) delete st.likes[id]; else st.likes[id] = 1;
    CM.save(st);
    render();
  };

  // 详情层点赞：不重建整层，只就地更新按钮，保住评论草稿与滚动位置
  window.CM_ZAN_DT = function (id) {
    var st = CM.load();
    var on = st.likes[id] ? 0 : 1;
    window.CM_ZAN(id);
    var p = cmAll().filter(function (x) { return x.id === id; })[0];
    var b = document.querySelector('#cmSheet .cm-acts-row button');
    if (p && b) {
      b.className = on ? 'on' : '';
      b.innerHTML = CM_ICON.zan + (p.z + on);
    }
  };

  window.CM_DEL = function (id) {
    var st = CM.load();
    st.posts = st.posts.filter(function (p) { return p.id !== id; });
    if (st.cmts[id]) delete st.cmts[id];
    CM.save(st);
    render();
    toast('已删除');
  };

  // ---- 编辑自己的帖子：标题/正文/话题/附带号码/付费都能改，评论/点赞/发布时间都不动
  var CM_EDIT_ID = '';
  window.CM_OPEN_EDIT = function (id) {
    var p = cmAll().filter(function (x) { return x.id === id; })[0];
    if (!p || !p.mine) return toast('只能改自己发的帖子');
    CM_EDIT_ID = id;
    CM_SHOT_OPTS_CACHE = null;
    CM_SHOTS = (p.shots || []).map(function (s) {
      var one = { lab: '原有', r: s.r, b: s.b };
      one.key = cmShotKey(one);
      return one;
    });
    CM_MAN_SEL = { r: [], b: [] };
    CM_TOPIC_PICK = p.topic || '';
    CM_PAY_ON = false;
    var tops = CM_TOPICS.map(function (t) {
      return '<button class="cm-tchip' + (p.topic === t.t ? ' on' : '') + '" data-t="' + t.t +
        '" onclick="CM_PICK_TOPIC(this)">#' + t.t + '</button>';
    }).join('');
    cmSheet('<div class="cm-sheet"><div class="cm-sh"><b>编辑帖子</b>' +
      '<button class="cm-x" onclick="CM_CLOSE()">×</button></div>' +
      '<div class="cm-sb"><input class="cm-in-t" id="cmPostTt" maxlength="30" placeholder="一句标题（必填，30 字内）" value="' + accEsc(p.tt) + '">' +
      '<textarea class="cm-in-x" id="cmPostTx" maxlength="800" placeholder="说点什么…（800 字内）">' + accEsc(p.tx) + '</textarea>' +
      '<div class="cm-pick-h">话题（可选）</div><div class="cm-pick">' + tops + '</div>' +
      '<div class="cm-share-row"><span>附带选号（可选，最多 ' + CM_SHOT_MAX + ' 注）</span>' +
      '<button class="cm-sw" id="cmShotOn" onclick="CM_TOGGLE_SHOT()">' +
      (CM_SHOTS.length ? '已选 ' + CM_SHOTS.length + ' 注 ›' : '选择 ›') + '</button></div>' +
      '<div class="cm-spv" id="cmShotPv"></div>' +
      '<button class="cm-manbtn" onclick="CM_MAN_OPEN()">✎ 手动填号 · 支持复式</button>' +
      '<div class="cm-share-row"><span>这些号码付费查看<em class="cm-vipflag">会员</em></span>' +
      '<button class="cm-sw" id="cmPayOn" onclick="CM_TOGGLE_PAY()">' +
      (vipActive() ? '免费公开' : '会员专享 ›') + '</button></div>' +
      '<div class="cm-viphint" id="cmPayHint" style="display:none">' +
      '<b>付费查看是会员功能</b>' +
      '<p>发帖人开通' + memCfg().title + '后才能把号码设成付费；普通账号只能免费公开。</p>' +
      '<button onclick="CM_CLOSE();MINE_MEMBER()">去查看会员</button></div>' +
      '<div class="cm-paybox" id="cmPayBox" style="display:none">' +
      '<label class="cm-pay-l">解锁价（彩钻，仅作展示，本机不收钱）</label>' +
      '<input class="cm-pay-in" id="cmPayPrice" type="number" min="1" max="200" value="38">' +
      '<label class="cm-pay-l" style="margin-top:9px">本次发帖需要多少积分（看的人付这个积分解锁，只演示）</label>' +
      '<input class="cm-pay-in" id="cmPayPts" type="number" min="0" max="500" value="20">' +
      '<span class="cm-pay-t">付费后前台只出卡面，点开确认才看到号码</span></div>' +
      '<div class="cm-splist" id="cmShotList" style="display:none"></div>' +
      '<div class="cm-man" id="cmManBox" style="display:none">' +
      '<div class="cm-man-h">手动填号<span>红球 6–20 个 · 蓝球 1–16 个</span></div>' +
      '<div class="cm-man-t">红球</div><div class="cm-mgrid" id="cmManRed"></div>' +
      '<div class="cm-man-t">蓝球</div><div class="cm-mgrid bl" id="cmManBlue"></div>' +
      '<div class="cm-mfoot"><span id="cmManSum">已选 0 红 0 蓝</span>' +
      '<button class="cm-mbtn" onclick="CM_MAN_RESET()">清空</button></div></div>' +
      '<div class="cm-rule sm">只改内容：评论、点赞、发布时间都不变，改完照旧过社区词库。' +
      (p.ed ? '这条已改过 ' + p.ed + ' 次。' : '') + '</div>' +
      '</div><div class="cm-sf"><button class="cm-pub" id="cmFootBtn" onclick="CM_FOOT()">保存修改</button></div></div>');
    cmShotPreview();
    if (p.pay && vipActive() && CM_SHOTS.length) {   // 原本是付费帖：把开关和价格恢复上
      CM_PAY_ON = true;
      var b1 = document.getElementById('cmPayOn'), b2 = document.getElementById('cmPayBox');
      var pr = document.getElementById('cmPayPrice');
      if (b1) b1.textContent = '付费查看 ›';
      if (b2) b2.style.display = 'block';
      if (pr) pr.value = p.pay.price || 38;
      var ps = document.getElementById('cmPayPts');
      if (ps) ps.value = (typeof p.pay.pts === 'number') ? p.pay.pts : 20;
    }
    setTimeout(function () { var i = document.getElementById('cmPostTt'); if (i) i.focus(); }, 120);
  };

  window.CM_SAVE_EDIT = function (id) {
    var tt = ((document.getElementById('cmPostTt') || {}).value || '').trim();
    var tx = ((document.getElementById('cmPostTx') || {}).value || '').trim();
    if (!tt) return toast('标题不能空');
    if (!tx) return toast('正文不能空');
    if (tt.length > 30) return toast('标题最多 30 字');
    if (tx.length > 800) return toast('正文最多 800 字');
    var p = cmAll().filter(function (x) { return x.id === id; })[0];
    if (!p) return toast('没找到这条帖子');
    var shots = CM_SHOTS.length ? CM_SHOTS.map(function (s) { return { r: s.r, b: s.b }; }) : null;
    var topic = CM_TOPIC_PICK || '';
    var pay = null;
    if (shots && CM_PAY_ON && vipActive()) {
      var pr = parseInt((document.getElementById('cmPayPrice') || {}).value || '38', 10);
      var ptv = parseInt((document.getElementById('cmPayPts') || {}).value || '0', 10);
      if (!(ptv >= 0)) ptv = 0;
      if (!(pr > 0)) pr = 38;
      pay = {
        price: Math.min(200, pr),
        pts: Math.min(500, ptv),
        hit: cmPayHit(shots),
        tags: cmPayTags(shots),
        period: (D && D.forecast && D.forecast.period) || ''
      };
    } else if (p.pay && !vipActive()) {
      pay = p.pay;        // 会员过期的人编辑时别把他的付费设置弄丢
    }
    var srvId = cmSrvPid(id);
    var lp0 = CM.load().posts.filter(function (x) { return x.id === id; })[0];
    var noSrvId = (!srvId || String(srvId).indexOf('u') === 0);
    var acc = (typeof ACC_INFO === 'function' ? ACC_INFO() : null) || {};
    var uid = acc.uid || (typeof accUid === 'function' ? accUid() : '');
    function saveLocal(back, msg) {
      var st = CM.load();
      var lp = st.posts.filter(function (x) { return x.id === id; })[0];
      if (lp) { lp.tt = tt; lp.tx = tx; lp.topic = topic; lp.shots = shots; lp.pay = pay; lp.ed = (lp.ed || 0) + 1; lp.eat = '刚刚'; CM.save(st); }
      var sp = (CM_SRV || []).filter(function (x) { return x.id === srvId || x.cid === id; })[0];
      if (sp) { sp.tt = tt; sp.tx = tx; sp.topic = topic; sp.shots = shots; sp.pay = pay; sp.ed = (sp.ed || 0) + 1; sp.eat = '刚刚'; }
      CM_EDIT_ID = '';
      if (back) CM_OPEN_DETAIL(id); else CM_CLOSE();
      render();
      toast(msg || '已保存修改');
    }
    // 纯本机、从没上报过：只存本机；已上报过的带上本机 id 当 cid，让服务端按 cid 找到那条副本
    if (noSrvId && !(lp0 && lp0.sp)) return saveLocal(1);
    fetch('api/post/edit', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: noSrvId ? '' : srvId, cid: id, uid: uid,
        tt: tt, tx: tx, topic: topic, shots: shots, pay: pay })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) return saveLocal(1);
      if (d && d.error && /不适合公开|限制在社区|只能改|被隐藏|太频繁|不能空|最多|没找到|不合法|号码/.test(d.error)) {
        return toast(d.error);
      }
      saveLocal(1, '已改在本机，联网后再保存');
    }).catch(function () { saveLocal(1, '已改在本机，联网后再保存'); });
  };

  // ---- 发帖
  window.CM_OPEN_POST = function () {    CM_EDIT_ID = ''; var tops = CM_TOPICS.map(function (t) {
      return '<button class="cm-tchip" data-t="' + t.t + '" onclick="CM_PICK_TOPIC(this)">#' + t.t + '</button>';
    }).join('');
    CM_SHOTS = []; CM_MAN_SEL = { r: [], b: [] }; CM_PAY_ON = false;
    CM_SHOT_OPTS_CACHE = null;
    cmSheet('<div class="cm-sheet"><div class="cm-sh"><b>发帖</b>' +
      '<button class="cm-x" onclick="CM_CLOSE()">×</button></div>' +
      '<div class="cm-sb"><input class="cm-in-t" id="cmPostTt" maxlength="30" placeholder="一句标题（必填，30 字内）">' +
      '<textarea class="cm-in-x" id="cmPostTx" maxlength="800" placeholder="说点什么…（800 字内）"></textarea>' +
      '<div class="cm-pick-h">选个话题（可选）</div><div class="cm-pick">' + tops + '</div>' +
      '<div class="cm-share-row"><span>附上选号（可选，最多 5 注）</span>' +
      '<button class="cm-sw" id="cmShotOn" onclick="CM_TOGGLE_SHOT()">选择 ›</button></div>' +
      '<div class="cm-spv" id="cmShotPv"></div>' +
      '<button class="cm-manbtn" onclick="CM_MAN_OPEN()">✎ 手动填号 · 支持复式</button>' +
      '<div class="cm-share-row"><span>这些号码付费查看<em class="cm-vipflag">会员</em></span>' +
      '<button class="cm-sw" id="cmPayOn" onclick="CM_TOGGLE_PAY()">' +
      (vipActive() ? '免费公开' : '会员专享 ›') + '</button></div>' +
      '<div class="cm-viphint" id="cmPayHint" style="display:none">' +
      '<b>付费查看是会员功能</b>' +
      '<p>发帖人开通' + memCfg().title + '后才能把号码设成付费；普通账号只能免费公开。</p>' +
      '<button onclick="CM_CLOSE();MINE_MEMBER()">去查看会员</button></div>' +
      '<div class="cm-paybox" id="cmPayBox" style="display:none">' +
      '<label class="cm-pay-l">解锁价（彩钻，仅作展示，本机不收钱）</label>' +
      '<input class="cm-pay-in" id="cmPayPrice" type="number" min="1" max="200" value="38">' +
      '<label class="cm-pay-l" style="margin-top:9px">本次发帖需要多少积分（看的人付这个积分解锁，只演示）</label>' +
      '<input class="cm-pay-in" id="cmPayPts" type="number" min="0" max="500" value="20">' +
      '<span class="cm-pay-t">付费后前台只出卡面，点开确认才看到号码</span></div>' +
      '<div class="cm-splist" id="cmShotList" style="display:none"></div>' +
      '<div class="cm-man" id="cmManBox" style="display:none">' +
      '<div class="cm-man-h">手动填号<span>红球 6–20 个 · 蓝球 1–16 个</span></div>' +
      '<div class="cm-man-t">红球</div><div class="cm-mgrid" id="cmManRed"></div>' +
      '<div class="cm-man-t">蓝球</div><div class="cm-mgrid bl" id="cmManBlue"></div>' +
      '<div class="cm-mfoot"><span id="cmManSum">已选 0 红 0 蓝</span>' +
      '<button class="cm-mbtn" onclick="CM_MAN_RESET()">清空</button></div></div>' +
      '<div class="cm-rule sm">发布即表示同意社区公约：不承诺收益、不荐号收费、不晒票据个人信息。</div>' +
      '</div><div class="cm-sf"><button class="cm-pub" id="cmFootBtn" onclick="CM_FOOT()">发布</button></div></div>');
  };

  var CM_TOPIC_PICK = '';
  window.CM_PICK_TOPIC = function (b) {
    var on = b.classList.contains('on');
    Array.prototype.forEach.call(document.querySelectorAll('.cm-pick .cm-tchip'), function (x) { x.classList.remove('on'); });
    if (!on) { b.classList.add('on'); CM_TOPIC_PICK = b.dataset.t; } else { CM_TOPIC_PICK = ''; }
  };

  // 可附带的号码：模拟摇奖刚出的一注 + 本期 10 注
  var CM_SHOTS = [], CM_SHOT_OPTS_CACHE = null, CM_MAN_SEL = { r: [], b: [] };
  var CM_SHOT_MAX = 5;
  function cmShotOpts() {
    if (CM_SHOT_OPTS_CACHE) return CM_SHOT_OPTS_CACHE;
    var out = [], t = (D && D.txt) || {};
    if (state.simRes && state.simRes.length) {
      var z = state.simRes[0];
      out.push({ lab: '刚才摇的', r: z.r.map(function (v) { return pad(v); }).join(' '), b: pad(z.b) });
    }
    (t.notesTable || []).forEach(function (o, i) {
      var bm = (t.blueMap || {})[o.seq] || {};
      out.push({
        lab: '第 ' + (i + 1) + ' 注',
        r: o.reds.map(function (v) { return pad(v); }).join(' '),
        b: pad(bm.blue ? parseInt(bm.blue, 10) : 0)
      });
    });
    CM_SHOT_OPTS_CACHE = out;
    return out;
  }

  function cmShotKey(o) { return o.lab + '|' + o.r + '|' + o.b; }

  function cmShotLabel() {
    var b = document.getElementById('cmShotOn');
    if (b) b.textContent = CM_SHOTS.length ? ('已选 ' + CM_SHOTS.length + ' 注 ›') : '选择 ›';
  }

  function cmShotPaintRows() {
    var opts = cmShotOpts();
    Array.prototype.forEach.call(document.querySelectorAll('#cmShotList .cm-srow'), function (x) {
      var o = opts[parseInt(x.dataset.k, 10)];
      var key = o ? cmShotKey(o) : '';
      x.classList.toggle('on', !!key && CM_SHOTS.some(function (s) { return s.key === key; }));
    });
  }

  function cmShotPreview() {
    var pv = document.getElementById('cmShotPv');
    if (!pv) return;
    if (!CM_SHOTS.length) {
      pv.innerHTML = '<span class="cm-spv-t">最多带 ' + CM_SHOT_MAX +
        ' 注：可以从本期 10 注里多选，也可以手动填（支持复式）</span>';
      return;
    }
    pv.innerHTML = CM_SHOTS.map(function (s, i) {
      var r = s.r.split(' '), bs = s.b.split(' ');
      return '<div class="cm-spvl"><span class="cm-spvl-n">' + (i + 1) + '</span>' +
        r.map(function (x) { return ball(parseInt(x, 10), false, 'xs'); }).join('') +
        bs.map(function (x) { return ball(parseInt(x, 10), true, 'xs'); }).join('') +
        '<span class="cm-spvl-t">' + s.lab + '</span>' +
        '<button class="cm-spvx" onclick="CM_SHOT_REMOVE(' + i + ')" aria-label="移除">×</button></div>';
    }).join('');
  }

  window.CM_SHOT_REMOVE = function (i) {
    if (!CM_SHOTS[i]) return;
    CM_SHOTS.splice(i, 1);
    cmShotPaintRows(); cmShotLabel(); cmShotPreview();
  };

  var CM_PAY_ON = false;

  window.CM_TOGGLE_PAY = function () {
    if (!CM_PAY_ON && !vipActive()) return cmPayNeedVip();
    CM_PAY_ON = !CM_PAY_ON;
    var b = document.getElementById('cmPayOn'), box = document.getElementById('cmPayBox');
    if (b) b.textContent = CM_PAY_ON ? '付费查看 ›' : (vipActive() ? '免费公开' : '会员专享 ›');
    if (box) box.style.display = CM_PAY_ON ? 'block' : 'none';
    if (CM_PAY_ON) {
      if (!CM_SHOTS.length) toast('先选好号码，再设成付费');
      setTimeout(function () { if (box) box.scrollIntoView({ block: 'nearest' }); }, 80);
    }
  };

  function cmPayNeedVip() {
    var h = document.getElementById('cmPayHint');
    if (!h) return;
    h.style.display = 'block';
    setTimeout(function () { h.scrollIntoView({ block: 'nearest' }); }, 80);
  }

  function cmUnlockList() {
    try { return JSON.parse(localStorage.getItem('ssq_unlocked') || '[]') || []; } catch (e) { return []; }
  }
  function cmUnlocked(id) { return cmUnlockList().indexOf(id) >= 0; }
  // v940：带 pay 的帖子（要扣积分的）默认不列号码；v943 起改回「积分解锁」，本机付过、作者本人、帖子免费都直接看
  function cmPaid(p) { return !!(p && p.pay && p.shots); }

  function cmPayUnlocked(p) {
    if (!p || !p.pay) return true;
    if (p.mine || p.me || (p.uid && p.uid === accUid())) return true;
    if (!(Number(p.pay.pts) > 0)) return true;
    return cmUnlocked(p.id);
  }

  function cmPayBlock(p) {
    var n = (p.shots || []).length;
    if (cmPayUnlocked(p)) {
      return '<div class="cm-imgs' + (n > 1 ? ' multi' : '') + ' n' + n + '">' + p.shots.map(cmShot).join('') + '</div>' +
        (p.pay ? '<div class="cm-unlock-tag">已解锁' +
          (Number(p.pay.pts) > 0 ? ' · 已付 ' + p.pay.pts + ' 积分' : ' · 免费帖') + '</div>' : '');
    }
    var need = Number(p.pay.pts) || 0, have = ptsNum();
    var dots = '';
    for (var i = 0; i < 6; i++) dots += '<u></u>';
    dots += '<u class="b"></u>';
    return '<div class="cm-elite cm-paycard cm-lock">' +
      '<div class="cm-elite-h"><i class="cm-el">' + (need > 0 ? need + ' 积分解锁' : '免费解锁') + '</i>' +
      '<span>含 ' + n + ' 注号码</span></div>' +
      '<div class="cm-lock-t">' + (need > 0
        ? '这条帖子设了 ' + need + ' 积分门槛。积分是站内做任务攒的，付给平台不付给作者，解锁后这 ' + n + ' 注号码一直在。'
        : '这条帖子不设积分，点开就能看全 ' + n + ' 注号码。') + '</div>' +
      '<div class="cm-lock-dots">' + dots + '</div>' +
      '<div class="cm-elite-f"><span class="cm-in">我的积分</span><i>' + have + ' 分</i>' +
      '<span class="cm-an cm-unlock-btn" onclick="event.stopPropagation();CM_UNLOCK(\'' + p.id + '\')">' +
      (need > 0 ? (have >= need ? '解锁看号码' : '积分不够 · 去攒') : '直接查看') + '</span></div></div>' +
      '<div class="cm-dl-line"><i onclick="event.stopPropagation();CM_DL()">下载 App 装到手机上 ›</i></div>';
  }

  // 兼容旧调用名
  function cmPayCard(p) { return cmPayBlock(p); }

  // ---------- v940 社区列表分页：每页 10 条 ----------
  var CM_PG_SIZE = 10;
  function cmPaged(list) {
    var pn = Math.max(1, Math.ceil(list.length / CM_PG_SIZE));
    var pg = Math.min(Math.max(1, Number(state.cmPg) || 1), pn);
    state.cmPg = pg;
    var i0 = (pg - 1) * CM_PG_SIZE;
    return { rows: list.slice(i0, i0 + CM_PG_SIZE), pg: pg, pn: pn, total: list.length };
  }
  function cmPager(o) {
    if (o.total <= CM_PG_SIZE) return '';
    var no = o.pg <= 1, nx = o.pg >= o.pn;
    return '<div class="cm-pgn">' +
      '<button class="cm-pgb' + (no ? ' dis' : '') + '"' + (no ? ' disabled' : '') + ' onclick="CM_PG_GO(' + (o.pg - 1) + ')">上一页</button>' +
      '<span>第 ' + o.pg + ' / ' + o.pn + ' 页 · 每页 ' + CM_PG_SIZE + ' 条 · 共 ' + o.total + ' 条</span>' +
      '<button class="cm-pgb' + (nx ? ' dis' : '') + '"' + (nx ? ' disabled' : '') + ' onclick="CM_PG_GO(' + (o.pg + 1) + ')">下一页</button></div>';
  }
  window.CM_PG_GO = function (n) {
    state.cmPg = Math.max(1, Number(n) || 1);
    render();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
  };

  // ---------- v940 安装到手机弹层；v949 改用 App：直接给安卓安装包 ----------
  var APK_FALLBACK = { name: '小彩主-1.7.apk', kb: 297, ver: '1.7' };
  window.CM_DL = function () {
    var now = '';
    try { now = location.protocol + '//' + location.host; } catch (e) { now = ''; }
    // 手机从局域网地址打开时，不靠接口也能直接给出安装包按钮；接口回来后再补真实包信息
    var isLocal = /\/\/(127\.0\.0\.1|localhost)(:|\/|$)/i.test(now);
    var done = false;
    var pendingTimer = setTimeout(function () {
      if (done) return;
      if (!isLocal && now) CM_DL_SHEET({ server: now + '/index.html', root: now, apk: APK_FALLBACK });
      else CM_DL_SHEET({ server: now ? now + '/index.html' : '', root: now, apk: null, pending: true });
    }, 150);
    var fill = function (d, fail) {
      if (done) return;
      done = true;
      var ips = (d && d.ips) || [];
      var port = (d && d.port) || 8899;
      var origin = now || (ips[0] ? ('http://' + ips[0] + ':' + port) : '');
      // 从 127.0.0.1 打开时换成局域网地址，手机才连得上
      if (/\/\/(127\.0\.0\.1|localhost)(:|\/|$)/i.test(origin)) {
        origin = ips[0] ? ('http://' + ips[0] + ':' + port) : origin;
      }
      CM_DL_SHEET({
        server: origin ? origin + '/index.html' : '',
        root: origin,
        apk: (d && d.apk) || (fail ? APK_FALLBACK : null)
      });
    };
    var timer = setTimeout(function () { fill(null, true); }, 2500);   // 接口不返回也别让按钮一直空着
    fetch('api/net?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (d) { clearTimeout(timer); fill(d, false); })
      .catch(function () { clearTimeout(timer); fill(null, true); });
  };

  window.CM_DL_SHEET = function (o) {
    o = o || {};
    var ua = navigator.userAgent || '';
    var mob = /Android|iPhone|iPad|iPod|HarmonyOS|Mobile/i.test(ua) || (window.innerWidth || 0) <= 560;
    var ios = /iPhone|iPad|iPod/i.test(ua);
    var inApp = /;\s*wv\)/i.test(ua);          // 安卓 WebView（也就是本站 App 里）
    var apk = o.apk || null;
    var size = apk ? (apk.kb + ' KB') : '约 181 KB';
    // href 要给中文文件名编码；二维码里放原文，扫码后不用二次解码
    var apkHref = (apk && o.root) ? (o.root + '/' + encodeURIComponent(apk.name)) : '';
    var qrText = (apk && o.root) ? (o.root + '/' + apk.name) : (o.server || '');
    var getBtn = apkHref
      ? '<a class="cm-dl-get" href="' + apkHref + '" download><b>下载小彩主 App</b><i>安卓安装包 · ' + size + ' · v' + ((apk || {}).ver || '1.0') + '</i></a>'
      : (o.pending
        ? '<p class="cm-paynote">正在读取安装包信息…</p>'
        : '<p class="cm-paynote">这台机器上还没放安装包，先把地址在手机浏览器打开，或联系站务。</p>');
    // v957 用公网地址（隧道/域名）打开时，手机不在同一网络也能下载，第一步文案要跟着变
    var pub = false;
    try {
      var hn = location.hostname || '';
      pub = /^https?:$/.test(location.protocol) && !/^(127\.0\.0\.1|localhost|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(hn);
    } catch (e) { }
    var steps = mob
      ? '<div class="cm-dl-step" style="text-align:left"><em>1</em><div>点上面按钮下载安装包，下完在通知栏点一下开始安装</div></div>' +
        '<div class="cm-dl-step" style="text-align:left"><em>2</em><div>系统提示「未知来源应用」时，允许这一次（本站不走应用商店，属正常）</div></div>' +
        '<div class="cm-dl-step" style="text-align:left"><em>3</em><div>桌面出现「小彩主」图标，第一次打开填下面这个服务器地址，之后点开就直接进</div></div>'
      : '<div class="cm-dl-step" style="text-align:left"><em>1</em><div>' +
        (pub ? '手机用 4G/5G 或任意 Wi-Fi 都能下载安装，不用连这台电脑的网络'
          : '手机和这台电脑连同一个 Wi-Fi') + '</div></div>' +
        '<div class="cm-dl-step" style="text-align:left"><em>2</em><div>手机相机扫上面二维码，直接下载安装包（或把下面地址发到手机打开）</div></div>' +
        '<div class="cm-dl-step" style="text-align:left"><em>3</em><div>装好后第一次打开填服务器地址，之后桌面图标点开即用</div></div>';
    var iphone = (mob && ios)
      ? '<p class="cm-paynote" style="text-align:left">iPhone 装不了安卓安装包：用 Safari 打开上面的地址，点「分享 → 添加到主屏幕」，一样能全屏用。</p>'
      : '';
    cmSheet('<div class="cm-sheet cm-sheet-sm"><div class="cm-sh"><b>' + (inApp ? '已经在 App 里' : '装到手机上') + '</b>' +
      '<button class="cm-x" onclick="CM_CLOSE()">×</button></div>' +
      '<div class="cm-sb cm-dl-body">' +
      (mob ? '' : '<img class="cm-qr" id="cmQrImg" src="api/qr?t=' + encodeURIComponent(qrText) + '" alt="下载二维码">' +
        '<p class="cm-dl-cap">手机扫码下载安装包</p>') +
      (inApp ? '<p class="cm-paynote" style="text-align:left">你现在就是从装好的 App 里打开的，不用再装。</p>' : getBtn) +
      (mob ? '<div class="cm-dl-url"><code id="cmDlUrl">' + (apkHref || o.server || '') + '</code>' +
        '<button class="cm-rowbtn sm" onclick="CM_DL_COPY(\'cmDlUrl\')">复制安装包地址</button></div>' : '') +
      steps +
      '<div class="cm-dl-url"><code id="cmSrvUrl">' + (o.server || '') + '</code>' +
      '<button class="cm-rowbtn sm" onclick="CM_DL_COPY(\'cmSrvUrl\')">复制服务器地址</button></div>' +
      iphone +
      '<p class="cm-paynote" style="text-align:left">装的只是打开本站的壳，号码看不看得到只看积分，跟装不装没关系；装不上也能用浏览器打开，功能一样。</p>' +
      '<button class="cm-rowbtn" onclick="CM_CLOSE()">我知道了</button></div></div>');
  };

  window.CM_DL_COPY = function (id) {
    var t = '';
    try { t = (document.getElementById(id || 'cmDlUrl') || {}).innerText || ''; } catch (e) { }
    try {
      if (t && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t); toast('已复制'); return;
      }
    } catch (e) { }
    toast('长按地址手动复制');
  };

  window.CM_UNLOCK = function (id) {
    var p = cmAll().filter(function (x) { return x.id === id; })[0];
    if (!p || !p.pay) return;
    var need = Number(p.pay.pts) > 0 ? Number(p.pay.pts) : 0;
    var have = ptsNum();
    var n = (p.shots || []).length;
    var mine = !!p.mine || (p.uid && p.uid === accUid());
    var tip, btn, act;
    if (mine) {
      tip = '这是你自己发的帖子，不用花积分，直接看这 ' + n + ' 注号码。';
      btn = '看自己发的号码（免费）'; act = 'CM_DO_UNLOCK(\'' + id + '\')';
    } else if (!need) {
      tip = '这条帖子不设积分，确认后直接看到这 ' + n + ' 注号码。';
      btn = '解锁看号码（免费）'; act = 'CM_DO_UNLOCK(\'' + id + '\')';
    } else if (have >= need) {
      tip = '这条帖子定价 ' + need + ' 积分，确认后从你的积分里扣 ' + need + ' 分（你现在 ' + have + ' 分）。' +
        '扣掉的积分不退，解锁后这 ' + n + ' 注号码一直在，不会重复扣。';
      btn = '用 ' + need + ' 积分解锁'; act = 'CM_DO_UNLOCK(\'' + id + '\')';
    } else {
      tip = '这条帖子要 ' + need + ' 积分解锁，你现在只有 ' + have + ' 分，还差 ' + (need - have) + ' 分。' +
        '积分是做站内任务攒的，不用花钱，也不会让你充值。';
      btn = '去我的积分看看'; act = 'CM_CLOSE();GO(\'pts\')';
    }
    cmSheet('<div class="cm-sheet cm-sheet-sm"><div class="cm-sh"><b>解锁号码</b>' +
      '<button class="cm-x" onclick="CM_CLOSE()">×</button></div><div class="cm-sb">' +
      '<p class="cm-paynote">' + tip + '</p>' +
      '<button class="cm-rowbtn" onclick="' + act + '">' + btn + '</button>' +
      '<button class="cm-rowbtn" onclick="CM_CLOSE()">先不看</button>' +
      '</div></div>');
  };

  window.CM_DO_UNLOCK = function (id) {
    var p = cmAll().filter(function (x) { return x.id === id; })[0];
    var need = (p && p.pay && Number(p.pay.pts) > 0) ? Number(p.pay.pts) : 0;
    var uid = '';
    try { uid = accUid() || ''; } catch (e) { }
    function done(free, cost, once) {
      var list = cmUnlockList();
      if (list.indexOf(id) < 0) { list.push(id); try { localStorage.setItem('ssq_unlocked', JSON.stringify(list)); } catch (e) { } }
      CM_CLOSE(); render();
      if (free) toast('已解锁 · 这条不用积分');
      else if (cost > 0) toast('已用 ' + cost + ' 积分解锁，号码已展开');
      else if (once) toast('已解锁 · 这条之前扣过积分，不再重复扣');
      else toast('已解锁 · 号码已展开');
    }
    if (!need) { done(true, 0); return; }
    if (!uid) { toast('先回首页打开一次，让账号落库再来解锁'); return; }
    fetch('api/pts/unlock', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: uid, pid: id }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) {
          var m = (d && d.error) || '解锁失败';
          toast(m);
          if (m.indexOf('积分不够') >= 0) { CM_CLOSE(); setTimeout(function () { GO('pts'); }, 500); }
          else if (m.indexOf('落库') >= 0) { CM_CLOSE(); }
          return;
        }
        if (typeof d.pts === 'number') { try { localStorage.setItem('ssq_pts', String(d.pts)); } catch (e) { } }
        done(!(d.cost > 0) && !d.once && !d.self, Number(d.cost) || 0, !!d.once);
      })
      .catch(function () { toast('解锁失败：服务没响应'); });
  };

  function cmPayHit(shots) {
    var rv = (D && D.review) || null;
    if (!rv || !rv.red) return '—';
    var best = 0, blue = 0;
    shots.forEach(function (x) {
      var r = x.r.split(' ').map(Number), bs = x.b.split(' ').map(Number);
      var hit = r.filter(function (n) { return rv.red.indexOf(n) >= 0; }).length;
      if (hit > best) best = hit;
      if (bs.indexOf(rv.blue) >= 0) blue = 1;
    });
    return best + '+' + blue;
  }

  function cmPayTags(shots) {
    var fs = shots.filter(function (x) { return x.r.split(' ').length > 6 || x.b.split(' ').length > 1; })[0];
    var out = [shots.length + ' 注号码'];
    if (fs) out.push('复式 ' + fs.r.split(' ').length + '+' + fs.b.split(' ').length);
    else out.push('单式');
    return out;
  }

  window.CM_TOGGLE_SHOT = function () {
    var box = document.getElementById('cmShotList'), b = document.getElementById('cmShotOn');
    if (!box) return;
    var man = document.getElementById('cmManBox');
    if (man && man.style.display === 'block') {   // 手动面板开着就先收它
      man.style.display = 'none';
      if (b) cmShotLabel();
      return;
    }
    var open = box.style.display === 'none';
    if (open && !box.dataset.filled) {
      var opts = cmShotOpts();
      box.innerHTML = opts.length ? opts.map(function (o, k) {
        return '<button class="cm-srow" data-k="' + k + '" onclick="CM_PICK_SHOT(' + k + ')">' +
          '<span class="cm-srow-l">' + o.lab + '</span>' +
          o.r.split(' ').map(function (x) { return ball(parseInt(x, 10), false, 'xs'); }).join('') +
          ball(parseInt(o.b, 10), true, 'xs') +
          '<span class="cm-sc">✓</span></button>';
      }).join('') : '<div class="cm-spv-t" style="padding:10px">本期还没有可选号码</div>';

      box.dataset.filled = '1';
      box.dataset.cur = '';
    }
    box.style.display = open ? 'block' : 'none';
    if (b) b.textContent = open ? '收起' : (CM_SHOTS.length ? ('已选 ' + CM_SHOTS.length + ' 注 ›') : '选择 ›');
    cmShotPreview();
  };

  window.CM_PICK_SHOT = function (k) {
    var opts = cmShotOpts(), o = opts[k];
    if (!o) return;
    var key = cmShotKey(o), at = -1;
    CM_SHOTS.forEach(function (s, i) { if (s.key === key) at = i; });
    if (at >= 0) CM_SHOTS.splice(at, 1);
    else {
      if (CM_SHOTS.length >= CM_SHOT_MAX) return toast('最多带 ' + CM_SHOT_MAX + ' 注');
      CM_SHOTS.push({ key: key, lab: o.lab, r: o.r, b: o.b });
    }
    cmShotPaintRows(); cmShotLabel(); cmShotPreview();   // 列表保持展开，方便继续点
  };

  function cmManGrid() {
    var red = document.getElementById('cmManRed'), blue = document.getElementById('cmManBlue');
    if (!red || red.dataset.filled) return;
    var h = '', i;
    for (i = 1; i <= 33; i++) h += '<button class="cm-mnum" data-n="' + i + '" onclick="CM_MAN_TOGGLE(' + i + ',0)">' + pad(i) + '</button>';
    red.innerHTML = h;
    h = '';
    for (i = 1; i <= 16; i++) h += '<button class="cm-mnum" data-n="' + i + '" onclick="CM_MAN_TOGGLE(' + i + ',1)">' + pad(i) + '</button>';
    blue.innerHTML = h;
    red.dataset.filled = '1';
  }

  function cmManPaint() {
    var sel = CM_MAN_SEL;
    Array.prototype.forEach.call(document.querySelectorAll('#cmManRed .cm-mnum'), function (x) {
      x.classList.toggle('on', sel.r.indexOf(parseInt(x.dataset.n, 10)) >= 0);
    });
    Array.prototype.forEach.call(document.querySelectorAll('#cmManBlue .cm-mnum'), function (x) {
      x.classList.toggle('on', sel.b.indexOf(parseInt(x.dataset.n, 10)) >= 0);
    });
    var sum = document.getElementById('cmManSum');
    if (sum) sum.textContent = '已选 ' + sel.r.length + ' 红 ' + sel.b.length + ' 蓝' +
      (shotCount(sel.r.length, sel.b.length) ? ' · ' + shotCount(sel.r.length, sel.b.length) + ' 注' : '');
  }

  window.CM_MAN_OPEN = function () {
    var list = document.getElementById('cmShotList'), man = document.getElementById('cmManBox'),
      b = document.getElementById('cmShotOn');
    if (!man) return;
    var sh = document.querySelector('.cm-sheet'), fb = document.getElementById('cmFootBtn');
    if (sh) sh.classList.add('man');
    if (fb) fb.textContent = '用这注号码';
    cmManGrid();
    if (list) list.style.display = 'none';
    man.style.display = 'block';
    if (b) b.textContent = '收起';
    cmManPaint();
  };

  window.CM_MAN_TOGGLE = function (n, blue) {
    var sel = CM_MAN_SEL, arr = blue ? sel.b : sel.r, lim = blue ? 16 : 20, min = blue ? 1 : 6;
    var at = arr.indexOf(n);
    if (at >= 0) arr.splice(at, 1);
    else {
      if (arr.length >= lim) return toast(blue ? '蓝球最多 16 个' : '红球最多 20 个');
      arr.push(n); arr.sort(function (a, b) { return a - b; });
    }
    cmManPaint();
  };

  window.CM_MAN_RESET = function () {
    CM_MAN_SEL = { r: [], b: [] };
    cmManPaint();
  };

  window.CM_MAN_OK = function () {
    var sel = CM_MAN_SEL;
    if (sel.r.length < 6) return toast('红球至少 6 个');
    if (!sel.b.length) return toast('蓝球至少 1 个');
    var r = sel.r.map(function (x) { return pad(x); }).join(' ');
    var bs = sel.b.map(function (x) { return pad(x); }).join(' ');
    var one = { lab: '手动 · ' + sel.r.length + ' 红 ' + sel.b.length + ' 蓝', r: r, b: bs };
    one.key = cmShotKey(one);
    if (CM_SHOTS.some(function (s) { return s.key === one.key; })) return toast('这注已经加过了');
    if (CM_SHOTS.length >= CM_SHOT_MAX) return toast('最多带 ' + CM_SHOT_MAX + ' 注');
    CM_SHOTS.push(one);
    CM_MAN_SEL = { r: [], b: [] };                 // 清空格子，方便接着填下一注
    var man = document.getElementById('cmManBox');
    var sh = document.querySelector('.cm-sheet'), fb = document.getElementById('cmFootBtn');
    if (sh) sh.classList.remove('man');
    if (fb) fb.textContent = (CM_EDIT_ID ? '保存修改' : '发布');
    if (man) man.style.display = 'none';
    cmManPaint(); cmShotPaintRows(); cmShotLabel(); cmShotPreview();
  };

  window.CM_FOOT = function () {
    var sh = document.querySelector('.cm-sheet');
    if (sh && sh.classList.contains('man')) return CM_MAN_OK();
    if (CM_EDIT_ID) return CM_SAVE_EDIT(CM_EDIT_ID);
    return CM_PUBLISH();
  };

  window.CM_PUBLISH = function () {
    var tt = (document.getElementById('cmPostTt') || {}).value || '';
    var tx = (document.getElementById('cmPostTx') || {}).value || '';
    tt = tt.trim(); tx = tx.trim();
    if (!tt) return toast('先写个标题');
    if (!tx) return toast('正文还没写');
    var shots = CM_SHOTS.length ? CM_SHOTS.map(function (s) { return { r: s.r, b: s.b }; }) : null;
    var pay = null;
    if (shots && CM_PAY_ON && vipActive()) {
      var pr = parseInt((document.getElementById('cmPayPrice') || {}).value || '38', 10);
      var ptv = parseInt((document.getElementById('cmPayPts') || {}).value || '0', 10);
      if (!(ptv >= 0)) ptv = 0;
      if (!(pr > 0)) pr = 38;
      pay = {
        price: Math.min(200, pr),
        pts: Math.min(500, ptv),
        hit: cmPayHit(shots),
        tags: cmPayTags(shots),
        period: (D && D.forecast && D.forecast.period) || ''
      };
    }
    var pid = 'u' + Date.now();
    var topicNow = CM_TOPIC_PICK || '';
    // 先过服务端审核：过了才落本机；被拒就保留草稿让人改，别先存到本机自己骗自己
    var acc = (typeof ACC_INFO === 'function' ? ACC_INFO() : null) || {};
    var payload = {
      cid: pid, uid: acc.uid || accUid(), nm: acc.name || '我',
      tt: tt, tx: tx, topic: topicNow, shots: shots, pay: pay
    };
    function saveLocal(rev) {
      var st = CM.load();
      st.posts.unshift({
        id: pid, nm: '我', tt: tt, tx: tx, tm: '刚刚', shots: shots, pay: pay, topic: topicNow,
        st: (rev ? 'review' : 'show')
      });
      if (st.posts.length > 20) st.posts.length = 20;
      CM.save(st);
    }
    function clearDraft() {
      CM_SHOTS = []; CM_MAN_SEL = { r: [], b: [] };
      CM_SHOT_OPTS_CACHE = null; CM_TOPIC_PICK = '';
      CM_CLOSE();
    }
    fetch('api/post/add', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) {
        saveLocal((d.info && d.info.review) ? 1 : 0);
        CM_SRV = (CM_SRV || []).concat([{
          id: d.info.id, cid: pid, nm: payload.nm, tt: tt, tx: tx,
          topic: topicNow, shots: shots, pay: pay, s: 0, c: 0,
          st: (d.info && d.info.review) ? 'review' : 'show'
        }]);
        clearDraft(); render();
        toast((d.info && d.info.review) ? '已发布 · 等审核' : '已发布');
      } else if (d && d.error && /不适合公开|限制在社区/.test(d.error)) {
        toast(d.error);
      } else {
        saveLocal(0); clearDraft(); render();
        toast((d && d.error) || '已存本机，服务端稍后重试');
      }
    }).catch(function () {
      saveLocal(0); clearDraft(); render(); toast('已存本机，联网后再发一次');
    });
  };

  // ---- 评论
  window.CM_OPEN_CMT = function (id) {
    CM_OPEN_DETAIL(id);
    setTimeout(function () {
      var i = document.getElementById('cmCmtIn');
      if (i) i.focus();
    }, 120);
  };

  window.CM_SEND_CMT = function (id) {
    var el = document.getElementById('cmCmtIn');
    var v = el ? el.value.trim() : '';
    if (!v) return toast('还没写内容');
    if (v.length > 120) return toast('评论最多 120 字');
    var acc = (typeof ACC_INFO === 'function' ? ACC_INFO() : null) || {};
    var pid = cmSrvPid(id);
    var uid = acc.uid || (typeof accUid === 'function' ? accUid() : '');
    var nm = acc.name || '我';
    function saveLocal(soft) {
      var st = CM.load();
      st.cmts[id] = st.cmts[id] || [];
      st.cmts[id].push({ u: '我', t: v, tm: '刚刚' });
      if (st.cmts[id].length > 30) st.cmts[id].shift();
      CM.save(st);
      var sp = (CM_SRV || []).filter(function (x) { return x.id === pid; })[0];
      if (sp) sp.c = (sp.c || 0) + 1;
      var cache = CM_CMTS[pid] = CM_CMTS[pid] || [];
      cache.push({ nm: '我', tx: v, tm: '刚刚', soft: soft ? 1 : 0 });
    }
    fetch('api/cmt/add', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pid: pid, uid: uid, nm: nm, tx: v })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) {
        saveLocal(d.info && d.info.soft);
        CM_OPEN_DETAIL(id); render(); toast('已发出');
      } else if (d && d.error && /不适合公开|限制在社区|评论最多/.test(d.error)) {
        toast(d.error);
      } else {
        saveLocal(0); CM_OPEN_DETAIL(id); render(); toast('已在本机发出，联网后再试');
      }
    }).catch(function () {
      saveLocal(0); CM_OPEN_DETAIL(id); render(); toast('已在本机发出，联网后再试');
    });
  };

  // ---- 消息中心
  window.CM_MSG = function () {
    var st = CM.load();
    cmSheet('<div class="cm-sheet"><div class="cm-sh"><b>消息中心</b>' +
      '<button class="cm-x" onclick="CM_CLOSE()">×</button></div>' +
      '<div class="cm-sb">' +
      '<div class="cm-msg-h"><span>互动通知 · ' + cmUnread() + ' 条未读</span>' +
      '<button onclick="CM_READ_ALL()">全部已读</button></div>' +
      CM_MSGS.map(function (m, i) {
        var cls = m.k === 'sys' ? 'sys' : (m.k === 'zan' ? 'zan' : (m.k === 'follow' ? 'fw' : 'cmt'));
        return '<div class="cm-msg-i' + (st.read['m' + i] ? ' read' : '') + '">' +
          '<span class="cm-msg-ic ' + cls + '">' + (m.k === 'sys' ? '!' : m.u.slice(0, 1)) + '</span>' +
          '<div class="cm-msg-b"><div class="cm-msg-t"><b>' + m.u + '</b>' + m.t + '</div>' +
          '<div class="cm-msg-m">' + m.tm + '</div></div>' +
          (st.read['m' + i] ? '' : '<i class="cm-msg-dot"></i>') + '</div>';
      }).join('') +
      '<div class="cm-msg-f"><button onclick="CM_CLOSE();CM_TAB(\'focus\')">看看关注的人的动态 ›</button></div>' +
      '</div></div>');
  };

  window.CM_READ_ALL = function () {
    var st = CM.load();
    CM_MSGS.forEach(function (m, i) { st.read['m' + i] = 1; });
    CM.save(st);
    CM_CLOSE(); render(); toast('已全部标为已读');
  };

  /* ---------- 情报资讯 ---------- */
  function nwBall(n, blue) {
    return '<i class="nw-b' + (blue ? ' blue' : '') + '">' + (n < 10 ? '0' : '') + n + '</i>';
  }

  /* ---------- 资讯板块（大奖新闻式布局，内容全部由本地开奖库生成） ---------- */
  function nxpStats(n) {
    var arr = D.all.slice(-n), cnt = {};
    arr.forEach(function (x) { x[2].forEach(function (r) { cnt[r] = (cnt[r] || 0) + 1; }); });
    var ks = Object.keys(cnt).map(Number).sort(function (a, b) { return cnt[b] - cnt[a] || a - b; });
    return { top: ks.slice(0, 5), low: ks.slice().reverse().slice(0, 5), arr: arr };
  }
  function nxpMoney(v) {
    if (!v) return '—';
    if (v >= 1e8) return (v / 1e8).toFixed(2) + ' 亿';
    return (v / 1e4).toFixed(v >= 1e6 ? 0 : 1) + ' 万';
  }
  function nxpList(tab) {
    var m = D.meta, rv = D.review, fc = D.forecast;
    var last = m.lastReds, sum = last.reduce(function (a, b) { return a + b; }, 0);
    var dd = detailOf(m.last) || {};
    var g1 = (dd.grades || [])[0] || {}, g2 = (dd.grades || [])[1] || {};
    var st = nxpStats(30);
    var sums = D.all.slice(-5).map(function (x) { return x[2].reduce(function (a, b) { return a + b; }, 0); });
    var p2 = function (v) { return (v < 10 ? '0' : '') + v; };
    if (tab === 'data') return [
      { t: '近 30 期红球热号：' + st.top.map(p2).join(' '), chip: '红球', s: '彩讯要闻', img: 'data', go: 'trend' },
      { t: '近 30 期红球冷号：' + st.low.map(p2).join(' '), chip: '红球', s: '彩讯要闻', img: 'data', go: 'miss' },
      { t: '近 5 期红球和值落在 ' + Math.min.apply(null, sums) + '～' + Math.max.apply(null, sums) + ' 之间', chip: '和值', s: '彩讯要闻', img: 'data', go: 'shape' }
    ];
    if (tab === 'ke') {
      var ns = [];
      if (g1.m) ns.push({ t: '第 ' + m.last + ' 期一等奖单注 ' + nxpMoney(g1.m) + '，当期派奖 ' + nxpMoney(dd.add2), chip: '派奖', s: '福彩公告', img: 'pai', go: 'draw' });
      if (dd.pool) ns.push({ t: '奖池滚存 ' + nxpMoney(dd.pool) + '，下期一等奖派奖继续', chip: '奖池', s: '福彩公告', img: 'pai', go: 'draw' });
      if (g2.n) ns.push({ t: '二等奖 ' + g2.n + ' 注，单注 ' + nxpMoney(g2.m), chip: '奖金', s: '福彩公告', img: 'pai', go: 'draw' });
      if (!ns.length) ns.push({ t: '本期 ' + (fc ? fc.period : m.next) + ' 的 10 注模拟单已生成', chip: '模拟单', s: '数据台', img: 'pai', go: 'rec' });
      return ns;
    }
    var out = [];
    if (dd.content) {
      out.push({ t: '第 ' + m.last + ' 期中出 ' + (g1.n || '?') + ' 注一等奖（单注 ' + nxpMoney(g1.m) + '）：' + dd.content.replace(/。$/, ''), chip: '双色球', s: '福彩公告', img: 'kai', go: 'draw' });
    } else {
      out.push({ t: '第 ' + m.last + ' 期开奖：' + last.map(p2).join(' ') + ' ＋ ' + p2(m.lastBlue), chip: '双色球', s: '本地开奖库', img: 'kai', go: 'draw' });
    }
    out.push({ t: '本期 ' + (fc ? fc.period : m.next) + ' 的 10 注模拟单已生成', chip: '模拟单', s: '数据台', img: 'data', go: 'rec' });
    out.push({ t: rv ? ('上期 10 注里最好一注中 ' + rv.bestRed + ' 个红球') : '上期模拟复盘', chip: '复盘', s: '数据复盘', img: 'kai', go: 'news' });
    return out;
  }
  // 每期开奖快讯：从中奖新闻背后补齐条数，数据全部来自本地官方开奖库
  function nxpDraws(n) {
    var out = [], p2 = function (v) { return (v < 10 ? '0' : '') + v; };
    for (var i = D.all.length - 1; i >= 0 && out.length < n; i--) {
      var row = D.all[i], code = row[0], dd = detailOf(code) || {};
      var g1 = (dd.grades || [])[0] || {};
      var t;
      if (g1.n) {
        t = '第 ' + code + ' 期：一等奖 ' + g1.n + ' 注，单注 ' + nxpMoney(g1.m);
        if (dd.pool) t += '，奖池 ' + nxpMoney(dd.pool);
      } else {
        t = '第 ' + code + ' 期开奖：' + row[2].map(p2).join(' ') + ' ＋ ' + p2(row[3]);
      }
      out.push({ t: t, chip: '开奖快讯', s: '官方开奖数据',
                 img: ['kai', 'pai', 'data'][out.length % 3], go: 'draw', date: row[1] });
    }
    return out;
  }
  window.NXP_TAB = function (t) {
    if (state.newsTab === t) return;
    state.newsTab = t;
    // v1046：切页签只重建资讯这一块，不再走整页 render()。
    // 原来切一下「中奖新闻 / 新浪名家」，整页 3000px 的首页要从 innerHTML 重建一遍，
    // 连带整页重排 + 全屏重绘（真机 40ms 上下，就是「点一下卡一下」）。
    // 资讯区自己有 #nxpSec 这个稳定外壳，换掉它的 innerHTML 就够，
    // 页面其余部分的 DOM、滚动位置、已经展开的卡片全都原地不动。
    // 顺带把基准对齐也省了：外壳位置没变，视野天然不动。
    var old = document.getElementById('nxpSec');
    if (old) {
      var oldTop = old.getBoundingClientRect().top;
      old.innerHTML = viewNxp();
      if (oldTop !== null) {
        var sec = document.getElementById('nxpSec') || old;
        var d = sec.getBoundingClientRect().top - oldTop;
        if (Math.abs(d) > 0.5) window.scrollBy(0, d);
      }
      // 换了页签内容，这一页的旧快照作废，别让滑返时闪出上一个页签的列表
      try {
        var _k = navKey();
        delete SNAPS[_k];
        var _ix = SNAP_ORDER.indexOf(_k);
        if (_ix >= 0) SNAP_ORDER.splice(_ix, 1);
      } catch (e) { }
      snapSchedule();
      return;
    }
    // 兜底：找不到外壳（老结构 / 异常态）仍旧整页重绘，行为与之前一致
    var oldTop2 = old ? old.getBoundingClientRect().top : null;
    var y = window.scrollY || window.pageYOffset || 0;
    render();
    requestAnimationFrame(function () {
      var sec2 = document.getElementById('nxpSec');
      if (oldTop2 !== null && sec2) window.scrollBy(0, sec2.getBoundingClientRect().top - oldTop2);
      else window.scrollTo(0, y);
    });
  };

  // v1139：资讯列表用的深蓝封面（之前的蓝色那套，按行轮换）
  var NXP_CV_BLUE = ['assets/nxp/blue_1.jpg', 'assets/nxp/blue_2.jpg', 'assets/nxp/blue_3.jpg', 'assets/nxp/blue_4.jpg', 'assets/nxp/blue_5.jpg', 'assets/nxp/blue_6.jpg'];

  function viewNxp() {
    var tab = state.newsTab || 'kai';
    var tabs = [['kai', '中奖新闻'], ['data', '新浪名家'], ['ke', '派奖活动'], ['more', '更多资讯']];
    var off = function (c) {
      return (NEWS.items || []).filter(function (x) { return x.cat === c; });
    };
    var rows, note;
    // 资讯列表每个 tab 的出稿条数。改这一处，四个 tab 一起变，不用逐个找 20。
    var NXP_N = 10;
    if (tab === 'more') {
      rows = off('news').slice(0, NXP_N);
      note = '原文来自中国福彩网 / 中彩网，' + ((NEWS.updated || '').slice(5) || '自动') + ' 更新 · 点击看原文';
    } else if (tab === 'kai') {
      // 中奖新闻只放双色球 / 福彩口径的中奖故事：体彩、大乐透过滤掉，派奖类资讯归到「派奖活动」
      var winOk = function (x) {
        return /双色球|福彩/.test(x.t) && !/体彩|大乐透|竞彩|排列|七星彩|派奖|加奖/.test(x.t);
      };
      var win = off('win').filter(winOk).sort(function (a, b) {
        return String(b.date || '').localeCompare(String(a.date || ''));
      }).slice(0, NXP_N);
      rows = win.concat(nxpDraws(NXP_N - win.length));
      note = '稿件均为双色球 / 福彩内容，来源 中国福彩网 · 中彩网 · 新浪彩票；每期开奖快讯来自本地 ' +
        D.meta.total + ' 期官方奖库';
    } else if (tab === 'ke') {
      // 派奖活动：标题带「派奖 / 加奖」的排前面，其余按日期倒序
      var act = off('act').slice().sort(function (a, b) {
        var pa = /派奖|加奖/.test(a.t) ? 1 : 0, pb = /派奖|加奖/.test(b.t) ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return String(b.date).localeCompare(String(a.date));
      });
      rows = act.slice(0, NXP_N);
      note = '活动公告来自中国福彩网 / 中彩网 · 派奖金额来自官方开奖公告（当前至 ' + D.meta.last + ' 期）';
    } else if (tab === 'data') {
      // 名家推荐：新浪彩票「名家第 N 期推荐汇总」+ 各家预测文章（本地采集，站内阅读）
      var ex = off('exp');
      rows = ex.length ? ex.slice(0, NXP_N) : nxpList('data');
      var ps = ex.length ? (String(ex[0].t).match(/第\s*(\d+)\s*期/) || [])[1] : '';
      note = ex.length
        ? '彩种：双色球 · 期号：' + (ps ? '第 ' + ps + ' 期' : '最新') + ' · 来源：新浪彩票名家汇总与预测文章 · ' +
          ((NEWS.updated || '').slice(5) || '自动') + ' 更新 · 仅供数据参考，不构成投注建议'
        : '名家稿件暂未采到，先看本地 ' + D.meta.total + ' 期数据 · 开奖后自动更新';
    } else {
      rows = nxpList(tab);
      note = '数据源：本地 ' + D.meta.total + ' 期奖库（2003001→' + D.meta.last + '）· 开奖后自动更新';
    }
    var h = '<div class="nxp">' +
      '<div class="nxp-tabs">' + tabs.map(function (x) {
        var on = tab === x[0];
        return '<button class="nxp-tb' + (on ? ' on' : '') + '" onclick="NXP_TAB(\'' + x[0] + '\')">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="nxp-list">' + rows.map(function (it, i) {
        var act = it.url ? "NXP_OPEN('" + it.url + "')" : "GO('" + it.go + "')";
        // v1139：资讯列表缩略图统一用以前的深蓝星空封面（6 张按行轮换），不再拉文章自带的花图
        var src = NXP_CV_BLUE[i % NXP_CV_BLUE.length];
        // 原生广告条：第 3 条后、第 7 条后各插一条，不打断前三条的阅读节奏
        // （列表砍到 10 条后，原第 10 条后的位置永远到不了，顺移到第 7 条后，两条广告位不变）
        var adHead = '';
        if (i === 3) adHead = adRow('newsInline', 0);
        if (i === 7) adHead = adRow('newsInline', 1);
        return adHead + '<div class="nxp-it' + (i ? '' : ' first') + '" onclick="' + act + '">' +
          '<div class="nxp-bd"><b>' + it.t + '</b>' +
          '<div class="nxp-mt"><em class="nxp-chip">' + it.chip + '</em><i>' + it.s + '</i>' +
          (it.date ? '<em class="nxp-dt">' + String(it.date).slice(5) + '</em>' : '') + '</div></div>' +
          '<img class="nxp-th" src="' + src + '?v=509" alt="" loading="lazy"></div>';
      }).join('') + '</div>' +
      '<div class="nxp-src">' + note + '</div></div>';
    return h;
  }

  // 站内资讯阅读（覆盖层，正文已采集到本地 news.json，不外链）
  window.NXP_OPEN = function (url, backLabel) {
    var it = (NEWS.items || []).filter(function (x) { return x.url === url; })[0];
    if (!it) return toast('这条资讯没找到');
    var el = document.getElementById('nxpRead');
    if (!el) {
      el = document.createElement('div');
      el.id = 'nxpRead';
      el.className = 'nxpr';
      document.body.appendChild(el);
    }
    var esc = function (s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };
    var blocks = String(it.body || '').split(/\n+/).filter(function (s) { return s.trim(); });
    var leadUsed = false;
    var body = blocks.map(function (s) {
      s = s.trim();
      if (s.indexOf('IMG|') === 0) {
        return '<figure class="nxpr-fig"><img src="' + s.slice(4) + '?v=509" alt="" loading="lazy"></figure>';
      }
      if (s.indexOf('H|') === 0) {
        var ht = s.slice(2).trim();
        if (!ht) return '';
        leadUsed = true;                 // 有了小标题之后，不再标首段
        return '<h3 class="nxpr-h3">' + esc(ht) + '</h3>';
      }
      var cls = leadUsed ? '' : ' class="nxpr-lead"';
      leadUsed = true;
      return '<p' + cls + '>' + esc(s) + '</p>';
    }).join('');
    el.innerHTML =
      '<div class="nxpr-hd"><button class="backbtn" onclick="NXP_CLOSE()">&lt; 返回' + (backLabel || '资讯列表') + '</button>' +
      '<button class="nxpr-fav' + (favHas(it.url) ? ' on' : '') + '" onclick="FAV_TOGGLE(\'' + it.url + '\', this)">' +
      '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.6l2.7 5.5 6 .9-4.4 4.2 1 5.9-5.3-2.8-5.3 2.8 1-5.9-4.4-4.2 6-.9z"/></svg>' +
      '<span>' + (favHas(it.url) ? '已关注' : '关注') + '</span></button></div>' +
      '<div class="nxpr-bd"><h1>' + it.t + '</h1>' +
      '<div class="nxpr-mt"><em class="nxp-chip">' + it.chip + '</em><i>' + it.s + '</i><i>' + it.date + '</i></div>' +
      (body || '<p class="nxpr-empty">这篇的正文还没采到，等下次自动更新后再看。</p>') +
      adEnd('readEnd') +
      '<div class="nxpr-src">' + (it.cat === 'tip'
        ? '内容为站内整理的方法思路，整理于 ' + it.date + '；仅供阅读参考，不构成投注建议，请理性购彩。'
        : '内容采集自 ' + it.s + '，发布于 ' + it.date + '，仅作资讯展示。' +
        (it.cat === 'exp' ? ' 名家观点仅供数据参考，不构成投注建议，请理性购彩。' : '')) + '</div></div>';
    el.classList.add('on');
    el.querySelector('.nxpr-bd').scrollTop = 0;
    if (!window.NXPH) {
      try { history.pushState({ nxp: 1 }, ''); window.NXPH = true; } catch (err) { }
    }
  };
  window.NXP_CLOSE = function () {
    var el = document.getElementById('nxpRead');
    if (el) el.classList.remove('on');
    if (window.NXPH) {                 // 弹掉为阅读页压的历史，避免返回键多退一层
      window.NXPH = false;
      window.__nxpPop = true;
      try { history.back(); } catch (err) { window.__nxpPop = false; }
    }
  };

  function viewNews() {
    // 情报资讯页只保留资讯板块（四页签 + 列表），页签以上的卡片全部去掉
    var h = '';
    h += '<div id="nxpSec">' + viewNxp() + '</div>';
    h += '<div class="disclaim">数据均由本地开奖库统计生成，仅供信息参考；理性购彩，未成年人不得购买彩票。</div>';
    return h;
  }


  /* ================= 图阵：幻圆九转连环图（中衡 17）/ 四阶完美幻方图 ================= */
  // 幻圆：16 组「和为 34」的互补号码对填进 4 环 × 4 轴，任意落位都自动满足「每环 8 数和 136、每轴 8 数和 136」
  var HALO_MAGIC = [[16, 2, 3, 13], [5, 11, 10, 8], [9, 7, 6, 12], [4, 14, 15, 1]];
  var HALO_ANG = [90, 45, 0, 135];              // 天枢（竖）· 青龙（左下—右上）· 地衡（横）· 白虎（左上—右下）
  var HALO_AXIS = ['天枢', '青龙', '地衡', '白虎'];
  var HALO_RING = ['二环', '三环', '四环', '外环'];
  var HALO_RAD = [44, 84, 124, 164];
  var HALO_C = 210;

  function haloNodes() {
    var out = [];
    for (var r = 0; r < 4; r++) for (var a = 0; a < 4; a++) for (var s2 = 0; s2 < 2; s2++) {
      var p = HALO_MAGIC[r][a], n = s2 ? 34 - p : p;
      var t = (HALO_ANG[a] + (s2 ? 180 : 0)) * Math.PI / 180;
      out.push({ n: n, r: r, a: a, x: Math.round((HALO_C + HALO_RAD[r] * Math.cos(t)) * 10) / 10,
        y: Math.round((HALO_C - HALO_RAD[r] * Math.sin(t)) * 10) / 10 });
    }
    return out;
  }
  var HALO_NODES = haloNodes();

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  // 最近 n 期：红球命中次数、蓝球命中、期号
  function haloStat(n) {
    var ds = D.all.slice(-n), hit = {}, cnt = {}, blue = {};
    ds.forEach(function (d) {
      d[2].forEach(function (x) { hit[x] = 1; cnt[x] = (cnt[x] || 0) + 1; });
      blue[d[3]] = 1;
    });
    return { ds: ds, hit: hit, cnt: cnt, blue: blue };
    }

  function haloRingCount(st) {
    var r = [0, 0, 0, 0], a = [0, 0, 0, 0];
    HALO_NODES.forEach(function (o) {
      if (!st.hit[o.n]) return;
      r[o.r]++; a[o.a]++;
    });
    return { r: r, a: a };
  }

  function viewHalo() {
    var n = state.haloN || 1, st = haloStat(n), rc = haloRingCount(st);
    var h = subLine('杨辉攒九图的数阵：中心定 17，四环四轴每线 8 个号，环和与线和都等于 136');
    h += '<div class="halo-seg">' + [1, 3, 5].map(function (x) {
      return '<button class="' + (n === x ? 'on' : '') + '" onclick="HALO_N(' + x + ')">最近 ' + x + ' 期</button>';
    }).join('') + '</div>';

    h += '<div class="halo-card"><svg class="halo-svg" viewBox="0 0 420 420" role="img" aria-label="幻圆九转连环图">';
    HALO_RAD.forEach(function (rad) {
      h += '<circle cx="210" cy="210" r="' + rad + '" fill="none" stroke="#eec2c4" stroke-width="1.4"/>';
    });
    for (var i = 0; i < 8; i++) {
      var t = i * 45 * Math.PI / 180;
      h += '<line x1="' + (210 + 30 * Math.cos(t)).toFixed(1) + '" y1="' + (210 - 30 * Math.sin(t)).toFixed(1) +
        '" x2="' + (210 + 178 * Math.cos(t)).toFixed(1) + '" y2="' + (210 - 178 * Math.sin(t)).toFixed(1) +
        '" stroke="#f2d2d3" stroke-width="1" stroke-dasharray="4 5"/>';
    }
    HALO_NODES.forEach(function (o) {
      var on = st.hit[o.n], c = st.cnt[o.n] || 0, isBlue = st.blue[o.n];
      h += '<g class="halo-n' + (on ? ' on' : '') + '">';
      h += '<circle cx="' + o.x + '" cy="' + o.y + '" r="15.5" fill="' + (on ? '#e5343c' : '#fff') +
        '" stroke="' + (on ? '#c82129' : (isBlue ? '#2f6fed' : '#e4e9f2')) + '" stroke-width="' + (isBlue ? 2 : 1.2) + '"/>';
      h += '<text x="' + o.x + '" y="' + (o.y + 4.2) + '" text-anchor="middle" font-size="11.5" font-weight="600" fill="' +
        (on ? '#fff' : '#4a5568') + '">' + pad2(o.n) + '</text>';
      if (c > 1) {
        h += '<circle cx="' + (o.x + 12) + '" cy="' + (o.y - 12) + '" r="7" fill="#fff" stroke="#e5343c" stroke-width="1.2"/>' +
          '<text x="' + (o.x + 12) + '" y="' + (o.y - 9.5) + '" text-anchor="middle" font-size="8" font-weight="700" fill="#c82129">' + c + '</text>';
      }
      h += '</g>';
    });
    h += '<circle cx="210" cy="210" r="19" fill="#16203a" stroke="#fff" stroke-width="2"/>' +
      '<text x="210" y="215" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">17</text>';
    h += '</svg>';
    h += '<div class="halo-legend"><span><i class="hl-r"></i>红球命中</span><span><i class="hl-b"></i>蓝球</span>' +
      '<span><i class="hl-n"></i>未出</span><span class="halo-tip">由内到外：二环 → 外环；小数字＝叠期内出了几次</span></div>';
    h += '</div>';

    h += '<div class="halo-chips"><span class="hc-h">环</span>' + rc.r.map(function (v, i) {
      return '<span class="hc' + (v >= 4 ? ' hot' : '') + '">' + HALO_RING[i] + ' ' + v + '/8</span>';
    }).join('') + '</div>';
    h += '<div class="halo-chips"><span class="hc-h">线</span>' + rc.a.map(function (v, i) {
      return '<span class="hc' + (v >= 4 ? ' hot' : '') + '">' + HALO_AXIS[i] + ' ' + v + '/8</span>';
    }).join('') + '</div>';

    var hitN = Object.keys(st.hit).length;
    h += '<div class="halo-cov">33 个位置里落了 <b>' + hitN + '</b> 个（' + Math.round(hitN / 33 * 100) + '%）' +
      '<span>同一号码叠期内重复出现，格子上会标次数</span></div>';
    var maxv = Math.max.apply(null, rc.r.concat(rc.a));
    h += '<div class="halo-note">' + (maxv >= 4
      ? '有环或线上落进了 ' + maxv + ' 个红球：分布偏集中，同一环/同一线同时再压多个号的意义不大，可以留意空白区。'
      : '环与线的落点最多 ' + maxv + ' 个，分布还算散；空白区是这张图里唯一能看的东西，别当成预测。') + '</div>';

    h += '<div class="halo-ds">' + st.ds.slice().reverse().map(function (d) {
      return '<div class="halo-drow"><b>' + d[0] + '</b><span>' + d[2].map(pad2).join(' ') +
        '</span><em>+ ' + pad2(d[3]) + '</em></div>';
    }).join('') + '</div>';
    h += '<div class="hint" style="padding:6px 2px 0;line-height:1.8">每环每线的和为 136 是数阵自身的性质（1–33 去掉 17 后两两配对，任意落位都成立），跟下一期出什么没有关系；这张图只用来摆放最近几期的号码，看分布是否挤在一处。</div>';
    return h;
  }

  window.HALO_N = function (n) { state.haloN = n; render(); };

  function msqSquare() {
    var q = [], r, c;
    for (r = 0; r < 4; r++) for (c = 0; c < 4; c++) q.push(HALO_MAGIC[r][c]);
    return q;
  }

  function msqGrid(base, st, label) {
    var h = '<div class="msq-blk"><div class="msq-lab">' + label + '</div><div class="msq-grid">';
    for (var r = 0; r < 4; r++) {
      var rowSum = 0;
      for (var c = 0; c < 4; c++) {
        var n = HALO_MAGIC[r][c] + base, on = st.hit[n], cnt = st.cnt[n] || 0, isBlue = st.blue[n];
        rowSum += n;
        h += '<div class="msq-cell' + (on ? ' on' : '') + (isBlue ? ' bl' : '') + '">' +
          '<b>' + pad2(n) + '</b>' + (cnt > 1 ? '<i>' + cnt + '</i>' : '') + '</div>';
      }
      h += '<div class="msq-sum">' + rowSum + '</div>';
    }
    for (var c2 = 0; c2 < 4; c2++) {
      var colSum = 0;
      for (var r2 = 0; r2 < 4; r2++) colSum += HALO_MAGIC[r2][c2] + base;
      h += '<div class="msq-sum">' + colSum + '</div>';
    }
    h += '<div class="msq-sum corner">和</div>';
    h += '</div></div>';
    return h;
  }

  function viewMagicSq() {
    var n = state.msqN || 1, st = haloStat(n);
    var h = subLine('两个四阶幻方上下对置，中心 17 不动；每行、每列、两条对角线和四个 2×2 子阵的和都相等');
    h += '<div class="halo-seg">' + [1, 3, 5].map(function (x) {
      return '<button class="' + (n === x ? 'on' : '') + '" onclick="MSQ_N(' + x + ')">最近 ' + x + ' 期</button>';
    }).join('') + '</div>';

    h += '<div class="halo-card msq-card">';
    h += msqGrid(0, st, '1 – 16 区 · 幻和 34');
    h += '<div class="msq-mid"><span>中衡 · 17</span></div>';
    h += msqGrid(17, st, '18 – 33 区 · 幻和 102');
    h += '<div class="halo-legend"><span><i class="hl-r"></i>红球命中</span><span><i class="hl-b"></i>蓝球</span>' +
      '<span><i class="hl-n"></i>未出</span><span class="halo-tip">小数字＝叠加期内出现次数</span></div>';
    h += '</div>';

    h += '<div class="halo-chips"><span class="hc-h">性质</span>' +
      '<span class="hc">行和 34 / 102</span><span class="hc">列和 34 / 102</span><span class="hc">对角 34 / 102</span><span class="hc">2×2 子阵同幻和</span></div>';

    var hitN = Object.keys(st.hit).length;
    h += '<div class="halo-note">最近 ' + n + ' 期一共落进 ' + hitN + ' 个红球；' +
      '按图看，命中的格子如果集中在同一行或同一 2×2 子阵，说明这几期号码在这 16 个格子里是成片出的。' +
      '幻方只负责摆位置，不预测。' + '</div>';

    h += '<div class="halo-ds">' + st.ds.slice().reverse().map(function (d) {
      return '<div class="halo-drow"><b>' + d[0] + '</b><span>' + d[2].map(pad2).join(' ') + '</span><em>+ ' + pad2(d[3]) + '</em></div>';
    }).join('') + '</div>';
    h += '<div class="hint" style="padding:6px 2px 0;line-height:1.8">幻方是把 1–16、18–33 各放进一个 4×4 方阵，按杨辉《续古摘奇算法》里的四阶构造法排列；它保证每行每列每条对角线都一样，但这只是排列方式的性质。</div>';
    return h;
  }

  window.MSQ_N = function (n) { state.msqN = n; render(); };


  /* ================= 图表工具页：图标 + 卡片版式 ================= */
  var TGI = {
    trend: '<path d="M3 17.5l4.4-5.6L12 15l5-7.6"/><circle cx="20.4" cy="6.6" r="1.5"/><path d="M3 20.5h17"/>',
    bball: '<circle cx="12" cy="12" r="7.2"/><path d="M12 4.8v14.4M4.8 12h14.4"/><circle cx="12" cy="12" r="2.3"/>',
    miss: '<circle cx="12" cy="12" r="7.6" stroke-dasharray="3.2 2.8"/><path d="M12 8.2v4.2l3 1.8"/>',
    sum: '<path d="M17.5 5.5H7.2l5.3 6.5-5.3 6.5h10.3"/>',
    span: '<path d="M4 12h16"/><path d="M7.4 8.4L3.8 12l3.6 3.6"/><path d="M16.6 8.4L20.2 12l-3.6 3.6"/>',
    mod3: '<circle cx="12" cy="12" r="7.8"/><path d="M12 4.2v7.8l6.7 3.9"/><path d="M12 12l-6.7 3.9"/>',
    freq: '<path d="M4.5 19V13M9.5 19V8M14.5 19V11M19.5 19V5.5"/><path d="M3 21h18"/>',
    tail: '<path d="M9.2 4l-2 16M17.2 4l-2 16M4.8 9h14.6M4.4 15h14.6"/>',
    chain: '<rect x="2.8" y="9.2" width="10" height="5.6" rx="2.8"/><rect x="11.2" y="9.2" width="10" height="5.6" rx="2.8"/>',
    edge: '<path d="M8.2 5H5.2v14h3M15.8 5h3v14h-3"/><path d="M10 12h4"/>',
    sumtail: '<path d="M15 5.5H5.6l4.6 6.5-4.6 6.5H15"/><path d="M16.6 16.6h3.2"/>',
    btail: '<circle cx="9.8" cy="10.8" r="5.4"/><path d="M15.6 15.2l1.6 4.6M19.4 14.6l1.2 5"/>',
    halo: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.6"/><circle cx="12" cy="12" r="9.6"/>',
    grid4: '<rect x="4.6" y="4.6" width="14.8" height="14.8" rx="2.4"/><path d="M9.7 4.6v14.8M14.3 4.6v14.8M4.6 9.7h14.8M4.6 14.3h14.8"/>',
    search: '<circle cx="10.6" cy="10.6" r="5.6"/><path d="M15 15l4.6 4.6"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.8v4.6l3 1.9"/>',
    pin: '<path d="M12 3.4a5 5 0 015 5c0 3.6-5 9.4-5 9.4S7 12 7 8.4A5 5 0 0112 3.4z"/><circle cx="12" cy="8.3" r="2"/>',
    starb: '<path d="M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.6-5.1-2.7-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',
    bolt: '<path d="M13.6 3.4L6 13.2h4.3L9.8 20.6 17.6 10.6h-4.4z"/>',
    dice: '<rect x="4.5" y="4.5" width="15" height="15" rx="3.2"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="12" cy="12" r="1.2"/>',
    camera: '<path d="M4 8.6h3l1.4-2.1h7.2l1.4 2.1H20v9.8H4z"/><circle cx="12" cy="13" r="3.1"/>',
    calc: '<rect x="5" y="3.6" width="14" height="16.8" rx="2.6"/><path d="M8 8.2h8"/><circle cx="8.6" cy="12.2" r="1"/><circle cx="12" cy="12.2" r="1"/><circle cx="15.4" cy="12.2" r="1"/><circle cx="8.6" cy="16" r="1"/><circle cx="12" cy="16" r="1"/><circle cx="15.4" cy="16" r="1"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r="1.4"/><circle cx="5" cy="12" r="1.4"/><circle cx="5" cy="18" r="1.4"/>',
    spark: '<path d="M11 3.6l1.8 4.7 4.8 1.7-4.8 1.8L11 16.5l-1.8-4.7-4.8-1.8 4.8-1.7z"/><path d="M18 15.6l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z"/>',
    funnel: '<path d="M3.8 5h16.4l-6.4 7.2v6.4l-3.6-2v-4.4z"/>',
    git: '<circle cx="6.2" cy="7" r="2"/><circle cx="6.2" cy="17.4" r="2"/><circle cx="18" cy="11.6" r="2"/><path d="M6.2 9v6.4M8.2 7h4.6a3.2 3.2 0 013.2 3.2v.2"/>',
    dist: '<rect x="4" y="4" width="6.2" height="6.2" rx="1.6"/><rect x="13.8" y="4" width="6.2" height="6.2" rx="1.6"/><rect x="4" y="13.8" width="6.2" height="6.2" rx="1.6"/><rect x="13.8" y="13.8" width="6.2" height="6.2" rx="1.6"/><circle cx="16.9" cy="7.1" r="1.1"/><circle cx="7.1" cy="16.9" r="1.1"/>',
    cube: '<path d="M12 3l8 4.6v8.8L12 21l-8-4.6V7.6z"/><path d="M4 7.6l8 4.6 8-4.6M12 12.2V21"/>',
    cake: '<path d="M5.6 12.4h12.8v6.8H5.6z"/><path d="M5.6 12.4c1.6-1.5 3.2-1.5 4.8 0s3.2 1.5 4.8 0 3.2-1.5 3.2 0"/><path d="M12 9.4V6.6"/><path d="M12 3.6c.9.9.9 1.8 0 2.7-.9-.9-.9-1.8 0-2.7z"/>',
    cal: '<rect x="4" y="5.6" width="16" height="15" rx="2.6"/><path d="M4 10.2h16M8 3.6v4M16 3.6v4"/>',
    phone: '<rect x="7" y="3" width="10" height="18" rx="2.6"/><path d="M10.4 5.8h3.2"/>'
  };
  function tgIcon(k) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      (TGI[k] || TGI.grid4) + '</svg>';
  }
  function tgItem(t, act, ic, tone, meta, wide) {
    var tier = tierTagOfAct(act);
    return '<button class="tg-item' + (wide ? ' wide' : '') + '" onclick="' + act + '">' +
      '<span class="tg-ic ' + (tone || '') + '">' + tgIcon(ic) +
      (tier ? '<em class="tg-tier' + (tier === 'SVIP' ? ' svip' : '') + '">' + tier + '</em>' : '') +
      '</span>' +
      '<span class="tg-tx"><b>' + t + '</b>' + (meta ? '<i>' + meta + '</i>' : '') + '</span>' +
      '<span class="tg-go">›</span></button>';
  }
  function tgCard(title, tip, body) {
    return '<div class="tg-card"><div class="tg-h"><b>' + title + '</b><span>' + (tip || '') + '</span></div>' +
      '<div class="tg-grid">' + body + '</div></div>';
  }

  // ===== 荐票频道 v1390 =====
  // 多来源各出一组：每个来源按它公开的规则，在本站历史数据上复算一组，
  // 只做口径对照展示，不调用那些仓库的在线服务，也不构成投注建议。
  var CHN_W = 30;
  var CHN_MEM = null;

  function chnCalc() {
    var last = D.all[D.all.length - 1], code = String(last[0]);
    if (CHN_MEM && CHN_MEM.code === code) return CHN_MEM;
    var win = D.all.slice(-CHN_W);
    var fR = [], fB = [], i, k;
    for (i = 1; i <= 33; i++) fR[i] = 0;
    for (i = 1; i <= 16; i++) fB[i] = 0;
    win.forEach(function (d) {
      d[2].forEach(function (n) { fR[n]++; });
      fB[d[3]]++;
    });
    // 当前遗漏：全历史回看到最近一次出现
    var oR = [], oB = [], seenR = {}, seenB = {}, gotR = 0, gotB = 0;
    for (i = 1; i <= 33; i++) oR[i] = D.all.length;
    for (i = 1; i <= 16; i++) oB[i] = D.all.length;
    for (k = D.all.length - 1; k >= 0; k--) {
      var step = D.all.length - 1 - k, dr = D.all[k];
      dr[2].forEach(function (n) {
        if (!seenR[n]) { seenR[n] = 1; oR[n] = step; gotR++; }
      });
      if (!seenB[dr[3]]) { seenB[dr[3]] = 1; oB[dr[3]] = step; gotB++; }
      if (gotR >= 33 && gotB >= 16) break;
    }
    var sums = win.map(function (x) { return x[2].reduce(function (a, b) { return a + b; }, 0); });
    var avgSum = sums.reduce(function (a, b) { return a + b; }, 0) / sums.length;
    var odds = win.map(function (x) { return x[2].filter(function (n) { return n % 2 === 1; }).length; });
    var avgOdd = Math.round(odds.reduce(function (a, b) { return a + b; }, 0) / odds.length);
    var sumOR = 0, sumOB = 0;
    for (i = 1; i <= 33; i++) sumOR += oR[i];
    for (i = 1; i <= 16; i++) sumOB += oB[i];
    // 一阶马尔可夫：红红转移、蓝蓝转移
    var mkR = {}, mkB = {};
    for (k = 1; k < D.all.length; k++) {
      var pv = D.all[k - 1][2], cu = D.all[k][2], pb = D.all[k - 1][3], cb = D.all[k][3];
      pv.forEach(function (a) {
        mkR[a] = mkR[a] || {};
        cu.forEach(function (b) { mkR[a][b] = (mkR[a][b] || 0) + 1; });
      });
      mkB[pb] = mkB[pb] || {};
      mkB[pb][cb] = (mkB[pb][cb] || 0) + 1;
    }
    CHN_MEM = {
      code: code, win: win, last: last, fR: fR, fB: fB, oR: oR, oB: oB,
      avgSum: avgSum, avgOdd: avgOdd, avgOmitR: sumOR / 33, avgOmitB: sumOB / 16,
      mkR: mkR, mkB: mkB, picks: null
    };
    return CHN_MEM;
  }

  function chnP(n) { return (n < 10 ? '0' : '') + n; }
  function chnTxt(p) { return p.reds.map(chnP).join(' ') + ' + ' + chnP(p.blue); }

  // 结构均衡取号：三区各不超过 2 个、奇偶按目标配比；取不满就放宽一次再补
  function chnBalanced(rank, oddTarget) {
    var pick = [], z = [0, 0, 0], odd = 0, even = 0;
    function zi(n) { return n <= 11 ? 0 : (n <= 22 ? 1 : 2); }
    function ok(n, relax) {
      if (!relax && z[zi(n)] >= 2) return false;
      if (!relax && n % 2 === 1 && odd >= oddTarget) return false;
      if (!relax && n % 2 === 0 && even >= 6 - oddTarget) return false;
      return true;
    }
    for (var pass = 0; pass < 2 && pick.length < 6; pass++) {
      for (var i = 0; i < rank.length && pick.length < 6; i++) {
        var n = rank[i];
        if (pick.indexOf(n) >= 0) continue;
        if (!ok(n, pass === 1)) continue;
        pick.push(n); z[zi(n)]++; if (n % 2 === 1) odd++; else even++;
      }
    }
    return pick.sort(function (a, b) { return a - b; });
  }

  function chnBuild() {
    var c = chnCalc();
    if (c.picks) return c.picks;
    var nums = [], i;
    for (i = 1; i <= 33; i++) nums.push(i);
    var picks = [];

    // 1 热号追随
    var hotRank = nums.slice().sort(function (a, b) { return c.fR[b] - c.fR[a] || a - b; });
    var hot = hotRank.slice(0, 6).sort(function (a, b) { return a - b; });
    var bHot = 1;
    for (i = 2; i <= 16; i++) if (c.fB[i] > c.fB[bHot]) bHot = i;
    picks.push({
      name: '热号追随', tag: '冷热表 Skill', reds: hot, blue: bHot,
      why: '近 ' + CHN_W + ' 期出现次数最多的 6 个红球，蓝球取同期出现最多的号码。频次口径与那份 Skill 的冷热表一致。'
    });

    // 2 冷号逆向
    var coldRank = nums.slice().sort(function (a, b) { return c.fR[a] - c.fR[b] || c.oR[b] - c.oR[a] || a - b; });
    var cold = coldRank.slice(0, 6).sort(function (a, b) { return a - b; });
    var bCold = 1;
    for (i = 2; i <= 16; i++) if (c.oB[i] > c.oB[bCold]) bCold = i;
    picks.push({
      name: '冷号逆向', tag: '冷热表 Skill', reds: cold, blue: bCold,
      why: '取近 ' + CHN_W + ' 期出现最少、且遗漏最长的 6 个红球，蓝球取遗漏最久的一个。'
    });

    // 3 蓝球七维（ssq-fusion 口径：遗漏 / 频次 / 均值回归 加权）
    var red3 = chnBalanced(hotRank, c.avgOdd);
    var best = 1, bestV = -1e9;
    for (i = 1; i <= 16; i++) {
      var s1 = c.oB[i] / Math.max(1, c.avgOmitB);
      var s2 = c.fB[i] / Math.max(1, CHN_W / 16);
      var s3 = -Math.abs(c.oB[i] - c.avgOmitB) / Math.max(1, c.avgOmitB);
      var v = s1 * 0.4 + s2 * 0.3 + s3 * 0.3;
      if (v > bestV) { bestV = v; best = i; }
    }
    picks.push({
      name: '蓝球七维', tag: '双色球融合引擎', reds: red3, blue: best,
      why: '红球按奇偶 ' + c.avgOdd + ':' + (6 - c.avgOdd) + '、三区各不超过 2 个的配比取；蓝球按遗漏、频次、均值回归三维加权打分取最高。'
    });

    // 4 一阶马尔可夫
    var sc = {};
    nums.forEach(function (n) { sc[n] = 0; });
    c.last[2].forEach(function (a) {
      var row = c.mkR[a] || {};
      for (var m in row) if (row.hasOwnProperty(m)) sc[+m] = (sc[+m] || 0) + row[m];
    });
    var mkRank = nums.slice().sort(function (a, b) { return sc[b] - sc[a] || a - b; });
    var mkReds = mkRank.slice(0, 6).sort(function (a, b) { return a - b; });
    var brow = c.mkB[c.last[3]] || {}, bMk = c.last[3], bMkV = -1;
    for (var bb in brow) if (brow.hasOwnProperty(bb) && brow[bb] > bMkV) { bMkV = brow[bb]; bMk = +bb; }
    picks.push({
      name: '一阶马尔可夫', tag: '开奖数据包', reds: mkReds, blue: bMk,
      why: '统计全历史「上一期出 a、下一期出 b」的转移次数，以上一期 6 个红球为起点累加，取转移最多的 6 个；蓝球用蓝球转移矩阵同理。'
    });

    // 5 结构均衡
    var mean = CHN_W * 6 / 33;
    var red5 = chnBalanced(nums.slice().sort(function (a, b) {
      return Math.abs(c.fR[a] - mean) - Math.abs(c.fR[b] - mean) || a - b;
    }), 3);
    var b5 = 1, b5v = 1e9;
    for (i = 1; i <= 16; i++) {
      var dv = Math.abs(c.oB[i] - c.avgOmitB) + Math.abs(c.fB[i] - CHN_W / 16) * 3;
      if (dv < b5v) { b5v = dv; b5 = i; }
    }
    picks.push({
      name: '结构均衡', tag: '开奖数据包', reds: red5, blue: b5,
      why: '红球频次贴着理论均值取（三态偏离最小），奇偶 3:3、三区各不超过 2 个；蓝球取遗漏与频次都不极端的那一个。'
    });

    // 撞号就顺移末位，避免两组一模一样的票
    for (i = 1; i < picks.length; i++) {
      for (var j = 0; j < i; j++) {
        if (chnTxt(picks[i]) !== chnTxt(picks[j])) continue;
        var head = picks[i].reds.slice(0, 5), t = picks[i].reds[5];
        do { t = t >= 33 ? 1 : t + 1; } while (head.indexOf(t) >= 0);
        picks[i].reds = head.concat([t]).sort(function (a, b) { return a - b; });
        picks[i].why += '（与上一组撞号，末位已顺移）';
      }
    }
    c.picks = picks;
    return picks;
  }

  window.CHN_COPY = function (i) {
    var p = chnBuild()[i];
    if (!p) return;
    var t = chnTxt(p);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t);
      else {
        var ta = document.createElement('textarea');
        ta.value = t; document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta);
      }
    } catch (e) { }
    try { toast('已复制：' + t); } catch (e2) { }
  };

  function viewChannel() {
    var picks = chnBuild(), c = chnCalc(), last = c.last;
    var h = '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>荐票频道</h3><span class="sub">' + picks.length + ' 个来源 · 各 1 注</span></div>' +
      '<div class="hint">数据截止 <b>' + last[0] + ' 期（' + last[1] + '）</b>，统计窗口近 ' + CHN_W +
      ' 期。每组按该来源公开的规则在本站历史数据上复算，不是调用它们的在线服务；点卡片可复制号码。</div>' +
      '<div class="hint" style="margin-top:6px">来源项目：Konata9/chinese-lottery-predict · longgeyyds/ssq-fusion · ai-caipiao/ai-caipiao</div></div>';

    picks.forEach(function (p, i) {
      h += '<div class="card" style="padding:14px" onclick="CHN_COPY(' + i + ')">' +
        '<div class="card-h"><h3>' + p.name + '</h3><span class="sub">' + p.tag + '</span></div>' +
        '<div class="dc-balls" style="padding:2px 0 8px">' +
        p.reds.map(function (n) { return ball(n, false, ''); }).join('') +
        '<span class="sep"></span>' + ball(p.blue, true, '') + '</div>' +
        '<div class="hint">' + p.why + '</div></div>';
    });

    h += '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>风险提示</h3><span class="sub">必读</span></div>' +
      '<div class="hint">双色球每期独立开奖，历史冷热与转移概率都不改变单注 1/17721088 的头奖概率。' +
      '本频道只做统计口径的横向对照，不构成投注建议，也不代表任何来源的官方输出。</div></div>';
    return h;
  }

  function viewTools() {
    if (state.tool === 'trend') {
      var nm = { base: '基本走势', red: '红球走势', blue: '蓝球走势', cons: '连号走势', rep: '重号走势', big: '大小走势', odd: '奇偶走势', miss: '红球遗漏', shape: '形态分布' };
      return backBar(nm[state.trendMode] || '走势图') + viewTrend();
    }
    if (state.tool === 'diag') return backBar('号码诊断') + viewDiag();
    if (state.tool === 'shrink') return backBar('缩水过滤') + viewShrink();
    if (state.tool === 'follow') return backBar('历史跟随') + viewFollow();
    if (state.tool === 'distsel') return backBar('选号分布') + viewSelDist();
    if (state.tool === 'wheel') return backBar('旋转矩阵') + viewWheel();
    if (state.tool === 'quick') return backBar('快速查奖', '工具箱') + viewQuick();
    if (state.tool === 'coupon') return backBar('免单券包', '我的') + viewCoupon();
    if (state.tool === 'pts') return backBar('我的积分', '我的') + viewPts();
    if (state.tool === 'ptsd') return backBar('积分明细', '我的积分') + viewPtsDetail();
    if (state.tool === 'nick') return backBar('修改昵称', '我的') + viewNick();
    if (state.tool === 'kf') return backBar('专属客服', '我的') + viewKf();
    if (state.tool === 'tklist') return backBar('互动记录', '我的') + viewTkList();
    if (state.tool === 'dan') return backBar('绕胆图', '工具箱') + viewDan();
    if (state.tool === 'star') return backBar('彩迷推荐', '工具箱') + viewStar();
    if (state.tool === 'agree') return backBar('协议与条款', '我的') + viewAgree();
    if (state.tool === 'member') return backBar(memCfg().title, '工具箱', memBarTip()) + viewMember();
    if (state.tool === 'ticket') return backBar('拍票查奖') + viewTicket();
    if (state.tool === 'live') return backBar('开奖直播') + viewLiveList();
    if (state.tool === 'simpick') return backBar('模拟选号') + viewSimPick();
    if (state.tool === 'shake') return state.shakeList ? viewShakeList() : viewShake();
    if (state.tool === 'calc') return backBar('奖金计算', '工具箱') + viewCalc();
    if (state.tool === 'halo') return backBar('幻圆九转连环图', '走势图') + viewHalo();
    if (state.tool === 'msq') return backBar('四阶完美幻方图', '走势图') + viewMagicSq();
    if (state.tool === 'channel') return backBar('荐票频道', '首页') + viewChannel();
    if (state.tool === 'tips') return backBar('经验技巧', state.tipsFrom === 'home' ? '首页' : '工具箱') + viewTips();
    // 情报资讯页的返回直接回首页（不再绕回工具箱）
    if (state.tool === 'news') return '<div class="backbar"><button class="backbtn" onclick="GO(\'home\')">&lt; 首页</button><span>情报资讯</span></div>' + viewNews();
    if (state.tool === 'chart') return backBar(chartTitle(state.chart), '走势图') + chartView(state.chart);
    if (state.tool === 'digit') {
      var dk = DIGIT_KIND[state.digitKind] || DIGIT_KIND.birthday;
      return backBar(dk.t, '工具箱') + viewDigit(state.digitKind);
    }

    var tab = state.toolTab || 'chart';
    // 560：左侧补「‹ 首页」返回胶囊，与二级页顶栏同款
    // v1400：图表与工具拆成两个入口 —— 走势图只放图表，工具箱只放工具，页内不再切页签
    var pgT = tab === 'tool' ? '工具箱' : '走势图';
    var pgS = tab === 'tool' ? '本机计算 · 全部可用' : '双色球 · ' + D.meta.total + ' 期';
    var h = '<div class="pghead"><button class="backbtn" data-bk="首页" onclick="BACK()">&lt; ' + backName('首页') + '</button><b>' + pgT + '</b><span>' + pgS + '</span></div>';

    if (tab === 'chart') {
      // 非会员的免费图表每日额度提示（会员 / Lv3 起不显示）
      var gi0 = (window.GROW_INFO ? window.GROW_INFO() : null);
      if (gi0 && !vipActive() && Number(gi0.lvl) < 3) {
        var cap0 = Number(gi0.chartCap != null && Number(gi0.chartCap) > 0 ? gi0.chartCap : (gi0.unlock || 2));
        var drawHit0 = !!gi0.drawHit;
        var gch = null;
        try { gch = JSON.parse(localStorage.getItem('ssq_gw_chart') || 'null'); } catch (e) { }
        var used0 = (gch && gch.day === dayKey() && Number(gch.cap) === cap0) ? Number(gch.used || 0) : 0;
        var left0 = Math.max(0, cap0 - used0);
        try { window.EV && window.EV('chart_view'); } catch (e) { }
        if (left0 <= 1) {
          // P0 额度预告：剩 1 张就先说清楚，不等用户被拦住才弹 toast
          try { window.EV && window.EV('chart_low', left0 > 0 ? 'last1' : 'zero'); } catch (e) { }
          h += '<div class="gwlow"><span class="gwlow-t"><b>今天只剩 ' + left0 + ' 张免费图表</b>' +
            '<i>' + (left0 > 0 ? '这张看完今天的免费额度就满了 · 明天 0 点重置' : '今天的免费额度已用完 · 明天 0 点重置') +
            (drawHit0 ? ' · 今天是开奖日，额度已 ×2' : '') +
            ' · 会员专属 ' + chartNums().vip + ' 张也开</i></span>' +
            '<button class="gwlow-b" onclick="EV(\'band_click\',\'charlow\');MINE_MEMBER()">开通会员 ›</button></div>';
        } else {
          h += '<div class="hint" style="margin:8px 0 2px;line-height:1.8">今日免费图表 ' + used0 + ' / ' +
            cap0 + ' 张' + (drawHit0 ? '（今天开奖日，平日额度 ×2）' : '（' + growCapTx() + '，同一张当天不重复计数）') +
            '。升到 Lv3 老手免费区全开，会员专属 ' + chartNums().vip + ' 张也开。</div>';
        }
      }
      // v1403：走势图目录对齐用户给的参考清单（21 项，同义的并成一条）
      var cgroups = [
        ['走势', '基本 / 红球 / 蓝球 / 连号 / 重号 / 开奖日 / 大小 / 奇偶', ['trend', 'red', 'blue', 'cons', 'repeat', 'week', 'big', 'odd']],
        ['红球形态', '质合 · 012 路 · 五行', ['prime', 'road', 'wx']],
        ['数值走势', '和值 / 和尾 / 跨度 / AC / 区间', ['sum', 'sumtail', 'span', 'ac', 'zone']],
        ['分布与遗漏', '尾数 / 红蓝球 / 和值 / 比值 / 跨度', ['tail', 'miss', 'bmiss', 'summiss', 'dxmiss', 'jomiss', 'kdmiss', 'zhmiss']],
        ['号码与边界', '频次 / 头尾 / 尾数 / 冷热', ['redfreq', 'head', 'bluetail', 'hot']]
      ];
      var cmeta = {
        trend: ["ACT('trend')", 'trend', 'tone-b', '红球 + 蓝球综合'],
        red: ["GO('red')", 'freq', 'tone-r', '33 个号遗漏 + 分析'],
        blue: ["GO('blue')", 'bball', 'tone-b', '16 个号遗漏 + 分析'],
        cons: ["GO('cons')", 'chain', 'tone-r', '连号成员 / 孤号 + 类型与组数'],
        repeat: ["GO('rep')", 'chain', 'tone-r', '与上一期重复的号码'],
        week: ["CH('week')", 'cal', 'tone-v', '按开奖日：周二 / 周四 / 周日'],
        big: ["GO('big')", 'span', 'tone-r', '小 1–16 / 大 17–33'],
        odd: ["GO('odd')", 'dice', 'tone-r', '按位奇偶 + 奇偶比'],
        prime: ["CH('prime')", 'cube', 'tone-r', '质数 / 合数个数'],
        road: ["CH('road')", 'mod3', 'tone-r', '除 3 余数三路'],
        sum: ["CH('sum')", 'sum', 'tone-g', '6 个红球之和'],
        sumtail: ["CH('sumtail')", 'sumtail', 'tone-g', '和值个位'],
        span: ["CH('span')", 'span', 'tone-g', '最大号减最小号'],
        ac: ["CH('ac')", 'spark', 'tone-g', '两两差值种类数'],
        zone: ["CH('zone')", 'grid4', 'tone-g', '一区 / 二区 / 三区'],
        '012': ["CH('012')", 'mod3', 'tone-g', '三路个数组合'],
        wx: ["CH('wx')", 'cube', 'tone-v', '六个位置 × 金木水火土'],
        tail: ["CH('tail')", 'tail', 'tone-r', '0–9 尾数聚合'],
        miss: ["CH('miss')", 'miss', 'tone-r', '33 个红球遗漏与概率'],
        bmiss: ["CH('bmiss')", 'bball', 'tone-r', '16 个蓝球遗漏与概率'],
        summiss: ["CH('summiss')", 'clock', 'tone-r', '和值 11 档遗漏与概率'],
        dxmiss: ["CH('dxmiss')", 'dist', 'tone-r', '7 种大小比遗漏与概率'],
        jomiss: ["CH('jomiss')", 'dice', 'tone-r', '7 种奇偶比遗漏与概率'],
        kdmiss: ["CH('kdmiss')", 'span', 'tone-r', '跨度 05–32 遗漏与概率'],
        zhmiss: ["CH('zhmiss')", 'cube', 'tone-r', '7 种质合比遗漏与概率'],
        redfreq: ["CH('redfreq')", 'freq', 'tone-v', '33 个号的频次'],
        head: ["CH('head')", 'edge', 'tone-r', '头号 / 中间号 / 尾号三段'],
        bluetail: ["CH('bluetail')", 'btail', 'tone-b', '蓝球尾数 0–9 + 属性'],
        hot: ["CH('hot')", 'clock', 'tone-v', '近 10 期冷热']
      };
      cgroups.forEach(function (g) {
        var keep = g[2].filter(function (k) { return !chartOff(k); });
        if (!keep.length) return;
        h += tgCard(g[0], g[1], keep.map(function (k, i) {
          var m = cmeta[k] || [], vip = chartVip(k);
          return tgItem(chartTitle(k) + (vip ? ' · 会员' : ''), m[0] || '', m[1] || '', m[2] || '', m[3] || '',
            (i === keep.length - 1 && keep.length % 2 === 1) ? 1 : 0);
        }).join(''));
      });
      h += tgCard('图阵', '把号码摆进数阵',
        tgItem('幻圆九转', "GO('halo')", 'halo', 'tone-r', '四环四轴数阵') +
        tgItem('四阶幻方', "GO('msq')", 'grid4', 'tone-r', '1–16 / 18–33 双阵'));
    } else {
      h += tgCard('选号与分析', '本机计算',
        tgItem('号码诊断', "ACT('diag')", 'search', 'tone-b', '一组号对 3533 期') +
        tgItem('遗漏选号', "ACT('miss')", 'clock', 'tone-b', '按遗漏挑号') +
        tgItem('机选一注', "ACT('random')", 'dice', 'tone-b', '随机一注，可直接拿去诊断', 1));
      h += tgCard('常用', '查奖与算奖',
        tgItem('拍票查奖', "ACT('ticket')", 'camera', 'tone-t', '拍照，本地比对') +
        tgItem('快速查奖', "ACT('quick')", 'bolt', 'tone-t', '填一注秒对开奖') +
        tgItem('奖金计算', "ACT('calc')", 'calc', 'tone-t', '按奖级算金额') +
        tgItem('历史开奖', "ACT('draw')", 'list', 'tone-t', '3533 期全量') +
        tgItem('AI 预测', "ACT('prob')", 'spark', 'tone-t', '每期 10 注参考'));
      h += tgCard('助选', '缩小范围',
        tgItem('缩水过滤', "ACT('shrink')", 'funnel', 'tone-v', '池内缩到 10 注') +
        tgItem('历史跟随', "ACT('follow')", 'git', 'tone-v', '同形态后续走势') +
        tgItem('选号分布', "ACT('distsel')", 'dist', 'tone-v', '区间 奇偶 大小') +
        tgItem('旋转矩阵', "ACT('wheel')", 'cube', 'tone-v', '4 号保底覆盖') +
        tgItem('绕胆图', "ACT('dan')", 'pin', 'tone-v', '胆码必含 · 配 10 注', 1));
      h += tgCard('推荐号码', '本期参考',
        tgItem('彩迷推荐', "ACT('star')", 'starb', 'tone-g', '5 套思路 · 近 20 期回看', 1));
      h += tgCard('趣味组合', '数字映射成号',
        tgItem('生日号', "ACT('birthday')", 'cake', 'tone-r', '日期映射一注') +
        tgItem('纪念日号', "ACT('anniv')", 'cal', 'tone-r', '纪念日映射一注') +
        tgItem('手机号', "ACT('phone')", 'phone', 'tone-r', '11 位数字拆成一组号', 1));
      h += '<div class="hint" style="padding:2px 4px 6px;margin-top:10px">机选一注只是随机出号，趣味组合是把生日 / 纪念日 / 手机号这类数字映射成固定一注；都只用于对照诊断，不涉及投注。</div>';
    }
    return h;
  }

  // ------------------------------------------------ 我的（个人中心）
  function minePlans() {
    try {
      var p = JSON.parse(localStorage.getItem(SK_PLAN_KEY) || '[]') || [];
      return Array.isArray(p) ? p : [];
    } catch (e) { return []; }
  }

  function mineGridItem(act, t, img, tag) {
    return '<button class="mg" onclick="' + act + '">' +
      '<span class="mgi"><img src="' + img + '" alt=""></span>' +
      '<span>' + t + '</span>' + (tag ? '<span class="mgtag">' + tag + '</span>' : '') + '</button>';
  }

  function mineRow(ic, cls, t, sub, act, tag) {
    return '<button class="mrow" onclick="' + act + '">' +
      '<span class="mrg ' + cls + '">' + ic + '</span>' +
      '<span class="mr-tx"><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' +
      (tag ? '<span class="mr-tag">' + tag + '</span>' : '') +
      '<span class="mr-ar">›</span></button>';
  }

  // ——— 签到 / 关注 / 消息：三个纯本机功能 ———
  var CK_KEY = 'ssq_checkin_v1', FAV_KEY = 'ssq_fav_v1', MSG_READ_KEY = 'ssq_msg_read';

  function dstr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayStr() { return dstr(new Date()); }
  function wkOf(s) {
    var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!p) return '';
    return '周' + '日一二三四五六'[new Date(+p[1], +p[2] - 1, +p[3]).getDay()];
  }
  function mmdd(s) { var a = String(s || '').split('-'); return a.length === 3 ? (+a[1] + '/' + +a[2]) : String(s || ''); }

  function ckState() {
    try {
      var o = JSON.parse(localStorage.getItem(CK_KEY) || 'null');
      if (o && typeof o.streak === 'number') return o;
    } catch (e) { }
    return { last: '', streak: 0, total: 0 };
  }
  function ckDone() { return ckState().last === todayStr(); }

  window.CHECKIN = function () {    var o = ckState(), t = todayStr();
    if (o.last === t) { toast('今天已经签过了 · 连续 ' + o.streak + ' 天'); return; }
    var y = new Date(); y.setDate(y.getDate() - 1);
    o.streak = (o.last === dstr(y) ? (o.streak || 0) + 1 : 1);
    o.total = (o.total || 0) + 1;
    o.last = t;
    try { localStorage.setItem(CK_KEY, JSON.stringify(o)); } catch (e) { }
    render();
    toast('签到成功 · 已连续 ' + o.streak + ' 天，成长 +1');
    // 同步给服务端：签到 +1 分（计入每日上限，同一天只发一次），顺带把连续签到存到账号里
    var uid = '';
    try { uid = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (uid) {
      fetch('api/grow/checkin', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ uid: uid })
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.ok) return;
        if (d.v > 0) { try { window.USER_REPORT && window.USER_REPORT(); } catch (e) { } }
        else if (d.capped) toast('今天的成长分已经拿满 25 分，签到分明天计入');
      }).catch(function () { });
    }
  };

  // 会员到期提醒横条：关掉后同一节点不再出现（服务端也按节点只发一次）
  window.MINE_TIPX = function (k) {
    try { localStorage.setItem('ssq_viptip', String(k || '')); } catch (e) { }
    render();
  };

  function favList() {
    try {
      var a = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }
  function favHas(url) {
    var a = favList();
    for (var i = 0; i < a.length; i++) if (a[i].url === url) return true;
    return false;
  }
  window.FAV_TOGGLE = function (url, btn) {
    var it = (NEWS.items || []).filter(function (x) { return x.url === url; })[0];
    if (!it) return toast('这条资讯没找到');
    var a = favList(), ix = -1, i;
    for (i = 0; i < a.length; i++) if (a[i].url === url) ix = i;
    if (ix >= 0) {
      a.splice(ix, 1);
      toast('已取消关注');
    } else {
      a.unshift({ url: it.url, t: it.t, chip: it.chip, s: it.s, date: it.date, ts: Date.now() });
      if (a.length > 80) a.length = 80;
      toast('已加入我的关注');
    }
    try { localStorage.setItem(FAV_KEY, JSON.stringify(a)); } catch (e) { }
    if (btn) {
      btn.classList.toggle('on', ix < 0);
      var sp = btn.querySelector('span');
      if (sp) sp.textContent = ix < 0 ? '已关注' : '关注';
    }
  };

  function msgUnread() {
    if (!nfOn('cmt')) return 0;
    try { return localStorage.getItem(MSG_READ_KEY) ? 0 : 1; } catch (e) { return 1; }
  }
  function msgList() {
    var m = D.meta, l = [], nw = NEWS || {}, cn = (nw.items || []).length;
    l.push({
      k: 'draw', cls: 'g1', t: '第 ' + m.next + ' 期开奖提醒',
      s: mmdd(m.nextDate) + '（' + wkOf(m.nextDate) + '）21:15 开奖，开奖后下拉即可更新数据',
      tm: '今晚', act: "GO('draw')", tag: '开奖'
    });
    l.push({
      k: 'news', cls: 'g2', t: '情报资讯已更新 ' + (cn || 50) + ' 篇',
      s: '中奖新闻 · 开奖公告 · 行业动态，全部站内直读不外跳',
      tm: '今天 ' + ((String(nw.updated || '').split(' ')[1]) || '18:14'), act: "GO('news')", tag: '资讯'
    });
    l.push({
      k: 'fav', cls: 'g4', t: favList().length ? '我的关注有 ' + favList().length + ' 篇' : '正文里点「关注」就能收藏',
      s: favList().length ? '点开右滑返回，收藏只存在本机' : '收藏的资讯会集中在这里，随时回看',
      tm: '长期', act: 'MINE_FAV()', tag: '关注'
    });
    l.push({
      k: 'ck', cls: 'g3', t: ckDone() ? '今天已签到 · 连续 ' + ckState().streak + ' 天' : '今天还没签到',
      s: ckDone() ? '累计签到 ' + ckState().total + ' 天' : '每天点一下签到，连续天数会一直累加',
      tm: '今日', act: 'CHECKIN()', tag: '签到'
    });
    l.push({
      k: 'vip', cls: 'g1', t: vipActive() ? memCfg().title + ' · 生效中' : memCfg().title + ' · ' + MEMBER_TIERS.vip.length + ' 项权益',
      s: vipActive() ? '全站已免广告，有效期至 ' + (localStorage.getItem(VIP_KEY) || '') : '全站免广告 · 全部图表 · 五个辅助工具',
      tm: '权益', act: 'MINE_MEMBER()', tag: '会员'
    });
    return l;
  }

  function viewMineMsg() {
    var l = msgList(), h = backBar('消息中心', '我的');
    h += '<div class="mmsg-note">这些都是应用内提醒，不含营销推送，也不会拿你的号码做任何事。</div>';
    h += '<div class="mlist">';
    l.forEach(function (x) {
      h += '<button class="mrow" onclick="' + x.act + '">' +
        '<span class="mrg ' + x.cls + '">' + msgIcon(x.k) + '</span>' +
        '<span class="mr-tx"><b>' + x.t + '</b><small>' + x.s + '</small></span>' +
        '<span class="mmsg-tm">' + x.tm + '</span>' +
        '<span class="mr-ar">›</span></button>';
    });
    h += '</div>';
    h += '<div class="mine-foot">读过的提醒会保持在这里，不清理历史。</div>';
    return h;
  }

  function msgIcon(k) {
    if (k === 'draw') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="5.2"/><path d="M8.6 14.4 7.2 21l4.8-2.3 4.8 2.3-1.4-6.4"/></svg>';
    if (k === 'news') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.4 5.6h11.2v13.4H6.4a2 2 0 0 1-2-2z"/><path d="M15.6 8.6h3a1 1 0 0 1 1 1v7.4a2 2 0 0 1-2 2"/><path d="M7 9.4h5.6M7 12.4h5.6M7 15.4h3.6"/></svg>';
    if (k === 'fav') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4.4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z"/></svg>';
    if (k === 'ck') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5.4" width="16" height="14.6" rx="2.6"/><path d="M7.8 3.4v3.4M16.2 3.4v3.4M4 10.4h16"/><path d="M9.6 14.4l1.9 1.9 3.4-3.6"/></svg>';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11.6 3.3a.5.5 0 0 1 .9 0l2.9 5.5a1 1 0 0 0 1.5.3l3.9-3.6a.5.5 0 0 1 .8.5l-2.7 9.9a1 1 0 0 1-1 .7H5.9a1 1 0 0 1-1-.7L2.2 6a.5.5 0 0 1 .8-.5l3.9 3.6a1 1 0 0 0 1.5-.3z"/></svg>';
  }

  function viewMineFav() {
    var a = favList(), h = backBar('我的关注', '我的');
    if (!a.length) {
      h += '<div class="card" style="padding:20px 16px;text-align:center">' +
        '<div class="mfav-empty">' +
        '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.6l2.7 5.5 6 .9-4.4 4.2 1 5.9-5.3-2.8-5.3 2.8 1-5.9-4.4-4.2 6-.9z"/></svg></div>' +
        '<b style="display:block;font-size:calc(13px * var(--fss));margin:10px 0 4px">还没有关注的资讯</b>' +
        '<div class="hint" style="line-height:1.8">在情报资讯的正文右上角点「关注」，收藏后就会出现在这里。</div>' +
        '<button class="btn primary" style="margin-top:12px;padding:8px 16px" onclick="GO(\'news\')">去情报资讯逛逛</button>' +
        '</div>';
      return h;
    }
    h += '<div class="mmsg-note">已关注 ' + a.length + ' 篇 · 只存本机，清缓存会丢。</div>';
    h += '<div class="mlist">';
    a.forEach(function (x) {
      h += '<button class="mrow" onclick="NXP_OPEN(\'' + x.url + '\')">' +
        '<span class="mrg g4">' + msgIcon('fav') + '</span>' +
        '<span class="mr-tx"><b>' + x.t + '</b><small>' + x.chip + ' · ' + x.s + ' · ' + x.date + '</small></span>' +
        '<span class="mr-ar">›</span></button>';
    });
    h += '</div>';
    h += '<div class="mine-foot">长按不需要，想取消就在正文里再点一次「关注」。</div>';
    return h;
  }

  var MI = {
    set: '<svg viewBox="0 0 24 24"><path d="M12 3.4l6.6 3.2v5c0 4-2.7 6.9-6.6 8.6-3.9-1.7-6.6-4.6-6.6-8.6V6.6z"/><circle cx="12" cy="11" r="2.3"/></svg>',
    msg: '<svg viewBox="0 0 24 24"><path d="M4.4 6.6h15.2v8.8a1.8 1.8 0 0 1-1.8 1.8H9.6l-3.8 2.8v-2.8h-.2A1.8 1.8 0 0 1 4.4 15.4z"/><path d="M8.4 10h7.2M8.4 12.8h4.6"/></svg>',
    svc: '<svg viewBox="0 0 24 24"><path d="M4.8 13.6v-1.8a7.2 7.2 0 0 1 14.4 0v1.8"/><path d="M4.8 13.6a1.9 1.9 0 0 1 1.9-1.9h.6a1 1 0 0 1 1 1v3.6a1 1 0 0 1-1 1h-.6a1.9 1.9 0 0 1-1.9-1.9z"/><path d="M19.2 13.6a1.9 1.9 0 0 0-1.9-1.9h-.6a1 1 0 0 0-1 1v3.6a1 1 0 0 0 1 1h.6"/><path d="M15.6 19.2h2.4"/></svg>',
    crown: '<svg viewBox="0 0 24 24"><path d="M11.6 3.6a.5.5 0 0 1 .9 0l2.7 5.2a1 1 0 0 0 1.5.3l3.7-3.4a.5.5 0 0 1 .8.5l-2.6 9.4a1 1 0 0 1-.96.7H5.77a1 1 0 0 1-.96-.7L2.2 6.2a.5.5 0 0 1 .8-.5l3.7 3.4a1 1 0 0 0 1.5-.3z"/><path d="M5.4 20.6h13.2"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 3.8l2.7 5.5 6 .9-4.4 4.2 1 5.9-5.3-2.8-5.3 2.8 1-5.9-4.4-4.2 6-.9z"/></svg>',
    ck: '<svg viewBox="0 0 24 24"><rect x="3.8" y="5.2" width="16.4" height="15" rx="2.6"/><path d="M7.8 3.2v3.4M16.2 3.2v3.4M3.8 10.2h16.4"/><path d="M9.4 14.6l1.9 1.9 3.4-3.8"/></svg>',
    share: '<svg viewBox="0 0 24 24"><path d="M12 15.4V3.8"/><path d="M8.2 7.6 12 3.8l3.8 3.8"/><path d="M5.4 12v6.6a1.7 1.7 0 0 0 1.7 1.7h9.8a1.7 1.7 0 0 0 1.7-1.7V12"/></svg>',
    help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6"/><path d="M9.6 9.4a2.4 2.4 0 1 1 3.6 2.1c-.85.5-1.2.95-1.2 1.9"/><path d="M12 17.2h.01"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4.4 19.6h15.2"/><path d="M7.6 19.6V11M12 19.6V6.4M16.4 19.6v-5.6"/></svg>',
    calc: '<svg viewBox="0 0 24 24"><rect x="4.8" y="3.4" width="14.4" height="17.2" rx="2.4"/><path d="M7.8 7.4h8.4"/><path d="M8.2 11.6h.01M12 11.6h.01M15.8 11.6h.01M8.2 15.4h.01M12 15.4h.01M15.8 15.4h.01"/></svg>',
    play: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6"/><path d="M10.4 8.6l5.4 3.4-5.4 3.4z"/></svg>',
    scan: '<svg viewBox="0 0 24 24"><path d="M4.4 9V5.6A1.2 1.2 0 0 1 5.6 4.4H9"/><path d="M15 4.4h3.4A1.2 1.2 0 0 1 19.6 5.6V9"/><path d="M19.6 15v3.4a1.2 1.2 0 0 1-1.2 1.2H15"/><path d="M9 19.6H5.6a1.2 1.2 0 0 1-1.2-1.2V15"/><path d="M3.8 12h16.4"/></svg>',
    ref: '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 0 1-13.7 5.6"/><path d="M4 12a8 8 0 0 1 13.7-5.6"/><path d="M17.4 3.2v3.4h-3.4M6.6 20.8v-3.4h3.4"/></svg>',
    dice: '<svg viewBox="0 0 24 24"><rect x="3.8" y="3.8" width="16.4" height="16.4" rx="3"/><path d="M8.2 8.2h.01M15.8 8.2h.01M12 12h.01M8.2 15.8h.01M15.8 15.8h.01"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M10.2 3.6l1.7 4.4 4.4 1.7-4.4 1.7-1.7 4.4-1.7-4.4L3.8 9.7l4.4-1.7z"/><path d="M17.6 13.6l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z"/></svg>'
  };

  // 默认头像：弹窗 IP 形象「小彩主」（assets/avatar_xcz.png，320×320 圆形透明图）
  var AVA_ICON = '<img class="mava-img" src="assets/avatar_xcz.png?v=735" alt="">';
  function avaIconHtml() { return '<img class="mava-img" src="' + defAvaUrl() + '" alt="">'; }

  // 我的页并列段：mc 会员卡 / gold 到期金条 / growth 成长 / pts 积分 / coupon 券包 /
  // tk 互动记录 / acc 账号条 / stats 三栏数据 / wide 两张宽卡 / ad 广告位 / ico 5×2 宫格
  var MINE_SEG_DEF = ['mc', 'gold', 'coupon', 'tk', 'acc', 'stats', 'wide', 'ad', 'ico'];
  function mineOff() {
    var o = (CFG && CFG.mine && Array.isArray(CFG.mine.off)) ? CFG.mine.off : [];
    return o.map(function (x) { return String(x); });
  }
  function mineOrder() {
    var off = mineOff(), d = MINE_SEG_DEF, a = (CFG && CFG.mine && Array.isArray(CFG.mine.order)) ? CFG.mine.order : null;
    var out = [], has = {};
    if (a && a.length) {
      a.forEach(function (k) {
        k = String(k);
        if (d.indexOf(k) >= 0 && !has[k] && off.indexOf(k) < 0) { out.push(k); has[k] = 1; }
      });
    }
    d.forEach(function (k) { if (!has[k] && off.indexOf(k) < 0) out.push(k); });
    return out;
  }

  function viewMine() {
    if (state.tool === 'setting') return viewMineSetting();
    if (state.tool === 'set') return viewMineSet();
    if (state.tool === 'me') return viewMineMe();
    if (window.ACC_SYNC) ACC_SYNC();
    if (state.tool === 'member') return backBar(memCfg().title, '工具箱', memBarTip()) + viewMember();
    if (state.tool === 'msg') return viewMineMsg();
    if (state.tool === 'fav') return viewMineFav();
    var m = D.meta, vip = vipActive(), until = '', plans = minePlans().length;
    try { until = localStorage.getItem(VIP_KEY) || ''; } catch (e) { }
    var notes = skNotes().length, ticks = tkRecords().length, favs = favList().length;
    kfMine(paintKfEntry);
    var signed = ckDone(), streak = ckState().streak;

    var h = '<div class="mine">';

    // ① 顶部胶囊：消息 / 签到（客服）；设置入口放到「帮助与说明」里
    h += '<div class="mtop">' +
      '<div class="mtop-r">' +
      '<button class="mpill" onclick="MINE_MSG()">' + MI.msg + '<span>消息</span>' +
      (msgUnread() ? '<i></i>' : '') + '</button>' +
      '<button class="mpill mck' + (signed ? ' on' : '') + '" onclick="CHECKIN()">' +
      (signed ? '<svg viewBox="0 0 24 24"><path d="M5 12.4l4.3 4.3 9.5-9.6"/></svg>' : MI.ck) +
      '<span>' + (signed ? '已签到' : '签到') + '</span>' + (signed ? '' : '<i></i>') + '</button>' +
      ((CFG && CFG.service && CFG.service.on === false) ? '' :
        '<button class="msvc" onclick="MINE_SERVICE()" aria-label="联系客服">' + MI.svc + '</button>') +
      '<button class="msvc" onclick="MINE_SET()" aria-label="设置">' + SET_GEAR + '</button>' +
      '</div></div>';

    // ② 本机用户卡（成长等级 / 分数 / 进度 / 今日额度都并在这里，不再单独占一张卡）
    var acc = (window.ACC_INFO ? window.ACC_INFO() : null);
    var gi = (window.GROW_INFO ? window.GROW_INFO() : null) || {};
    var tier = Number(gi.vip || 0) || (vip ? 1 : 0);
    var gl = Number(gi.lvl || 0);
    var gCur = Number(gi.cur || 0), gNext = gi.next ? Number(gi.next) : 0;
    var gTop = !gNext, gPct = gTop ? 100 : Math.max(0, Math.min(100, (Number(gi.gw || 0) - gCur) / Math.max(1, gNext - gCur) * 100));
    var gDisc = Number(gi.disc || 0);
    var nkTx = accEsc(myNick() || '本机用户');
    h += '<div class="mprof' + (gl ? ' grow' : '') + (tier ? ' mgold-bg' : '') + '"' + ' onclick="MINE_ME()"' + '>' +
      '<div class="mava-col"><span class="mava' + (tier === 2 ? ' svip' : tier === 1 ? ' vip' : '') + '">' + avaIconHtml() +
      (tier ? '<i class="mvcrown ' + (tier === 2 ? 'svip' : 'vip') + '" title="' + (tier === 2 ? 'SVIP 会员' : 'VIP 会员') + '">' + MI.crown + '</i>' : '') +
      (acc && gl ? '<i class="gchip g' + gl + ' mva-tag" title="Lv' + gl + ' ' + accEsc(gi.lvlName || '') + '">Lv' + gl + '</i>' : '') +
      '</span>' +
      '<i class="mtype ' + (acc ? 'reg' : 'guest') + '">' + (acc ? '注册用户' : '未登录') + '</i>' +
      (!acc && gl ? '<em class="gchip g' + gl + ' mava-lv' + (tier ? ' crown' : '') + '">Lv' + gl + ' ' + accEsc(gi.lvlName || '') + '</em>' : '') +
      '</div>' +
      '<div class="mprof-tx"><div class="mprof-nm"><b' + (tier ? ' class="mgold' + (tier === 2 ? ' sv' : '') + '" data-tx="' + nkTx + '"' : '') + '>' + nkTx + '</b>' +
        '<button class="mprof-acc' + (tier ? ' mgold-b' : '') + '" onclick="event.stopPropagation();ACC_OPEN()">' + (acc ? '切换账号' : '注册 / 登录') + '</button>' +
        (gl ? '<em class="mprof-go">' + (gTop ? '已到最高级 ›' : '差 ' + (gi.left || 0) + ' 分 ›') + '</em>' : '') +
      '</div>' +
      (acc ? '<small' + (tier ? ' class="mgold-s"' : '') + '>账号已登录 · 换设备登录可恢复会员与记录</small>' : '') +
      (gl ? '<div class="mprof-bar"><i style="width:' + gPct.toFixed(1) + '%"></i></div>' +
        '<div class="mprof-f">今日 ' + (gi.today || 0) + ' / ' + (gi.cap || 25) + ' 分' +
        '<u>·</u>连续 ' + (gi.streak || 0) + ' 天' +
        '<u>·</u>' + (gl >= 3 ? '免费图表全开' : '每日解锁 ' + (gi.unlock || 0) + ' 次') +
        (gDisc ? '<u>·</u>卡密 ' + (100 - gDisc) + ' 折' : '') + '</div>' : '') +
      '</div></div>';

    // ③ 会员卡（强调位：紧跟头像；未开通给权益摘要，已开通给有效期）
    var G = {};          // 我的页各段 HTML，最后按后台配置顺序拼接
    var mcf = memCfg(), mvp = mcf.plan.vip;
    var vLeft = (gi.vipLeft !== undefined && gi.vipLeft !== null) ? Number(gi.vipLeft) : null;
    if (tier) {
      G.mc = '<div class="mclub on' + (tier === 2 ? ' svip' : '') + '" onclick="EV(\'band_click\');MINE_MEMBER()">' +
        '<i class="mclub-ln" aria-hidden="true"></i>' +
        '<div class="mclub-h"><i class="mclub-cr">' + MI.crown + '</i>' +
        '<b>' + (tier === 2 ? 'SVIP' : 'VIP') + ' 会员</b>' +
        '<em class="mclub-tag">生效中</em></div>' +
        '<div class="mclub-sub">' + (until ? '有效期至 ' + String(until).replace(/-/g, '.') : '会员权益已生效') +
        (vLeft !== null ? '<u>·</u>' + (vLeft <= 0 ? '今天到期' : '还剩 ' + vLeft + ' 天') : '') + '</div>' +
        '<div class="mclub-ft"><span class="mclub-ftx">续费叠加，已解锁图表不断档</span>' +
        '<span class="mclub-go lite">' + mcf.btnVip + ' ›</span></div></div>';
    } else {
      var mUnit = mvp.unit === '一个月' ? '月' : (mvp.unit === '一年' ? '年' : mvp.unit);
      var mOrig = Number(mvp.orig || 0);
      G.mc = '<div class="mclub tk" onclick="EV(\'band_click\');MINE_MEMBER()">' +
        '<div class="mclub-pk"><span class="pk-pr"><s>¥</s>' + mvp.price + '</span>' +
        '<em class="pk-unit">/ ' + mUnit + ' 起</em>' +
        (mOrig > Number(mvp.price) ? '<em class="pk-orig">原价 ¥' + mOrig + '</em>' : '') +
        '</div>' +
        '<div class="mclub-bd">' +
        '<div class="mclub-h"><i class="mclub-cr">' + MI.crown + '</i>' +
        '<b>' + mcf.title + '</b><em class="mclub-tag off">' + MEMBER_TIERS.vip.length + ' 项权益</em></div>' +
        '<div class="mclub-chips"><i>全部图表</i><i>免广告</i><i>成长 ×1.5</i></div>' +
        '<span class="mclub-go">' + mcf.btn + ' ›</span></div></div>';
    }
    var _cpN = couponCount();
    G.coupon = '<div class="cpon-entry" onclick="GO(\'coupon\')">' +
      '<i class="cpon-ic">券</i><div class="cpon-tx"><b>免单券包</b>' +
      '<s>SVIP ' + cpnS() + '</s></div>' +
      '<em class="cpon-n">' + (_cpN ? _cpN + ' 张可用' : '去看看') + ' ›</em></div>';
    G.tk = '<div class="pts-entry tkentry" onclick="GO(\'tklist\')">' +
      '<i class="pts-ic tkic">记</i><div class="pts-tx"><b>互动记录<i class="tkdot" id="kfEntDot" style="display:none"></i></b>' +
      '<s>提交问题 · 看处理进度与客服回复</s></div>' +
      '<em class="pts-n" id="kfEntN">去看看 ›</em></div>';
    G.acc = '<div class="macc" onclick="ACC_OPEN()">' +
      (acc ? '<span>账号 · ' + accEsc(acc.name) + '</span><i>管理 ›</i>'
           : '<span>登录 / 注册账号</span><i>换设备可带走会员 ›</i>') +
      '</div>';

    // ③ 会员金条（通栏）
    var tipKey = '', tipTxt = '';
    if (gi.tipStage !== undefined && gi.tipStage !== null && gi.tipLeft !== undefined && gi.tipLeft !== null) {
      tipKey = String(gi.tipUntil || '') + '|' + gi.tipStage;
      var tl = Number(gi.tipLeft);
      tipTxt = tl <= 0 ? '会员今天到期，续费后已解锁的图表不受影响'
        : tl >= 4 ? ('会员还剩 ' + tl + ' 天（至 ' + mmdd(gi.tipUntil) + '），续费接着享全部图表')
          : ('只剩 ' + tl + ' 天到期，别让图表断档');
    }
    var tipOff = '';
    try { tipOff = localStorage.getItem('ssq_viptip') || ''; } catch (e) { }
    if (tipKey && tipOff !== tipKey && nfOn('vip')) {
      G.gold = '<div class="mtip"><i class="mtip-ic">' + MI.crown + '</i><span class="mtip-tx">' + tipTxt + '</span>' +
        '<button class="mtip-x" onclick="MINE_TIPX(\'' + tipKey + '\')" aria-label="关闭">✕</button></div>';
    }


    // ④ 三栏数据：积分 / 拍票 / 模拟注单（都能点进详情）
    G.stats = '<div class="mcard3">' +
      '<button class="ma" onclick="GO(\'pts\')"><i>' + ptsNum() + '</i><s>我的积分</s></button>' +
      '<button class="ma" onclick="GO(\'ticket\')"><i>' + ticks + '</i><s>拍票记录</s></button>' +
      '<button class="ma" onclick="GO(\'shake\')"><i>' + notes + '</i><s>模拟注单</s></button>' +
      '</div>';

    // ⑤ 两张宽卡：互动记录 / AI 方案
    G.wide = '<div class="mwide">' +
      '<button class="mwd" onclick="GO(\'tklist\')">' +
      '<span class="mwd-ic p3 tkt">记</span>' +
      '<span class="mwd-tx"><b>互动记录</b><small id="kfEntN">留言提问 · 看进度与回复</small></span></button>' +
      '<button class="mwd" onclick="GO(\'prob\')">' +
      '<span class="mwd-ic p2">' + MI.spark + '</span>' +
      '<span class="mwd-tx"><b>AI 推荐方案' + (aiTier() >= 1 ? '' : '<i class="mwd-vp">会员</i>') + '</b><small>' + plans + ' 个方案 · 每期 10 注</small></span></button>' +
      '</div>';

    // ⑥ 广告位（我的页两张宽卡下方）
    G.ad = adMine('mineBanner');

    // ⑦ 5 × 2 图标宫格（细线图标）
    var ICONS = [
      ['MINE_FAV()', '我的关注', MI.star, favs ? 'dot' : ''],
      ['CHECKIN()', '签到', MI.ck, signed ? '' : 'dot'],
      ['SHARE()', '分享应用', MI.share, ''],
      ['MINE_MSG()', '消息中心', MI.msg, msgUnread() ? 'dot' : ''],
      ['THEME_PICK()', '切换主题', MI.ref, ''],
      ['GO(\'charts\')', '走势图', MI.chart, ''],
      ['GO(\'toolbox\')', '工具箱', MI.calc, ''],
      ['GO(\'live\')', '开奖直播', MI.play, ''],
      ['GO(\'ticket\')', '拍票查奖', MI.scan, ''],
      ['MINE_MEMBER()', '会员中心', MI.crown, vip ? '' : 'dot']
    ];
    G.ico = '<div class="mico">';
    ICONS.forEach(function (x) {
      G.ico += '<button class="mib" onclick="' + x[0] + '">' + x[2] + '<span>' + x[1] + '</span>' +
        (x[3] === 'dot' ? '<i class="dot"></i>' : '') + '</button>';
    });
    G.ico += '</div>';

    // 段落按后台配置顺序拼接（config.mine.order / off），没列到的自动补在末尾，不会丢内容
    mineOrder().forEach(function (k) { h += (G[k] || ''); });

    // ⑧ 情报横幅
    h += '<div class="mbanner" onclick="GO(\'news\')">' +
      '<i class="mb-b1"></i><i class="mb-b2"></i>' +
      '<div class="mb-tx"><b>中奖新闻 · 开奖公告全在站内</b><small>不用跳外链，正文已清干净</small></div>' +
      '<span class="mb-go">去看看 ›</span></div>';

    h += '<div class="mine-foot">小彩主 · 福彩双色球数据资讯站<br>纯本地运行 · 数据不出本机 · 理性购彩，量力而行</div>';
    h += '</div>';
    return h;
  }


  /* ---------------- v916：设置页 + 个人中心 + 通知开关 ---------------- */
  /* v1179：大字模式 —— 记在本机，整页 zoom 放大，WKWebView 支持 */
  var BIGF_KEY = 'ssq_bigfont';
  function bigFontOn() { try { return localStorage.getItem(BIGF_KEY) === '1'; } catch (e) { return false; } }
  function bigFontApply() {
    try { document.documentElement.classList.toggle('bigfont', bigFontOn()); } catch (e) { }
  }
  window.BIG_FONT = function () {
    var on = !bigFontOn();
    try { localStorage.setItem(BIGF_KEY, on ? '1' : '0'); } catch (e) { }
    bigFontApply();
    render();
    toast(on ? '大字模式已打开 · 整页放大一点' : '已回到标准字号');
  };
  var SET_GEAR = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h8"/><circle cx="14.6" cy="7" r="2.4"/><path d="M19.4 7H21"/><path d="M3 17h2.2"/><circle cx="8.2" cy="17" r="2.4"/><path d="M10.6 17h10.4"/></svg>';

  var NF_KEY = 'ssq_nf';
  var NF_DEF = { cmt: true, sys: true, vip: true };
  function nfGet() {
    var o = {};
    try { o = JSON.parse(localStorage.getItem(NF_KEY) || '{}') || {}; } catch (e) { }
    var out = {};
    for (var k in NF_DEF) out[k] = (typeof o[k] === 'boolean') ? o[k] : NF_DEF[k];
    return out;
  }
  function nfOn(k) { return nfGet()[k] !== false; }
  function nfApply(nv) {
    if (!nv || typeof nv !== 'object') return;
    var o = nfGet(), ch = 0;
    ['cmt', 'sys', 'vip'].forEach(function (k) {
      if (typeof nv[k] === 'boolean' && o[k] !== nv[k]) { o[k] = nv[k]; ch++; }
    });
    if (ch) { try { localStorage.setItem(NF_KEY, JSON.stringify(o)); } catch (e) { } }
  }
  function nfPush() {
    var acc = window.ACC_INFO ? window.ACC_INFO() : null;
    if (!acc || !acc.token) return;
    var o = nfGet();
    fetch('api/acc/notify', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: acc.token, notify: { draw: alOn(), cmt: o.cmt, sys: o.sys, vip: o.vip } })
    }).catch(function () { });
  }
  window.NF_TOGGLE = function (k) {
    var o = nfGet(); o[k] = !o[k];
    try { localStorage.setItem(NF_KEY, JSON.stringify(o)); } catch (e) { }
    nfPush();
    render();
    toast(o[k] ? '已开启' : '已关闭');
  };

  var ACC_SYNC_AT = 0;
  window.ACC_SYNC = function (force) {
    var acc = window.ACC_INFO ? window.ACC_INFO() : null;
    if (!acc || !acc.token) return;
    var now = Date.now();
    if (!force && ACC_SYNC_AT && now - ACC_SYNC_AT < 30000) return;
    ACC_SYNC_AT = now;
    fetch('api/acc/me?token=' + encodeURIComponent(acc.token), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) return;
        if (d.nick) { try { localStorage.setItem('ssq_nick', d.nick); } catch (e) { } }
        if (d.notify) nfApply(d.notify);
        accSave({ name: acc.name, uid: acc.uid, token: acc.token, at: acc.at || Date.now(),
                  phone: d.phone || acc.phone || '', ctime: d.ctime || acc.ctime || '',
                  nickAt: d.nickAt || acc.nickAt || '', nickMonth: d.nickMonth || acc.nickMonth || '' });
        if (state.tab === 'mine' && typeof render === 'function') render();
      }).catch(function () { });
  };

  window.MINE_SET = function () { state.tab = 'mine'; state.tool = 'set'; render(); window.scrollTo({ top: 0 }); };
  window.MINE_ME = function () { state.tab = 'mine'; state.tool = 'me'; MYPOST = { at: 0, data: null, busy: false }; render(); window.scrollTo({ top: 0 }); };
  window.MINE_NICK = function () { state.tab = 'tools'; state.tool = 'nick'; state.nickIn = ''; render(); window.scrollTo({ top: 0 }); };
  window.SET_DATA = function () { state.tab = 'mine'; state.tool = 'setting'; render(); window.scrollTo({ top: 0 }); };
  window.SET_CLEAN = function () {
    if (!confirm('清掉本机的消息已读、公告弹窗记录和浏览记录？账号、会员、注单、发帖都不会动。')) return;
    try {
      localStorage.removeItem(MSG_READ_KEY);
      var rm = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('ssq_pop_') === 0) rm.push(k);
      }
      rm.forEach(function (k) { localStorage.removeItem(k); });
      sessionStorage.clear();
    } catch (e) { }
    toast('本机缓存已清理');
    render();
  };

  function setRow(t, sub, right) {
    return '<div class="srow"><div class="srow-l"><b>' + t + '</b>' +
      (sub ? '<s>' + sub + '</s>' : '') + '</div>' + (right || '') + '</div>';
  }
  function mePhone(acc) {
    var ph = (acc && acc.phone) ? String(acc.phone).replace(/[\s-]/g, '') : '';
    return ph.length === 11 ? (ph.slice(0, 3) + '****' + ph.slice(-4)) : '';
  }
  function meRegDays(acc) {
    if (!acc) return 0;
    var base = 0;
    if (acc.ctime) {
      base = new Date(String(acc.ctime).replace(/-/g, '/') + (String(acc.ctime).length <= 10 ? ' 00:00' : '')).getTime();
    } else if (acc.at) {
      base = Number(acc.at) || 0;
    }
    if (!base) return 0;
    return Math.max(1, Math.floor((Date.now() - base) / 864e5) + 1);
  }

  function viewMineSet() {
    var acc = window.ACC_INFO ? window.ACC_INFO() : null;
    var h = backBar('设置', '我的') + '<div class="mset-wrap">';
    var ph = mePhone(acc);

    h += '<div class="card"><div class="card-h"><h3>账号与安全</h3>' +
      '<span class="sub">' + (acc ? '已登录' : '未登录') + '</span></div>';
    if (acc) {
      h += setRow('昵称', '发帖和评论显示的名字 · VIP 每月 1 次', '<span class="srow-v">' + accEsc(myNick() || acc.name) + '</span>' +
        '<button class="btn sm gray" onclick="MINE_NICK()">修改</button>');
      h += setRow('手机号', ph ? '用于验证码登录和找回账号' : '还没绑，绑了才能用验证码登录找回',
        '<span class="srow-v">' + (ph || '未绑定') + '</span>' +
        '<button class="btn sm gray" onclick="ACC_BIND_OPEN()">' + (ph ? '更换' : '绑定') + '</button>' +
        (ph ? '<button class="btn sm gray" style="color:#c0392b;border-color:#f3d6d2;background:#fff" onclick="ACC_UNBIND_OPEN()">解绑</button>' : ''));
      h += setRow('登录用户名', '和昵称是两套，登录时用这个', '<span class="srow-v">' + accEsc(acc.name) + '</span>');
      h += setRow('合并另一个账号', '以前用手机号或别的名字注册过，可以并成一个',
        '<button class="btn sm gray" onclick="ACC_MERGE_OPEN()">去合并</button>');
      h += setRow('退出登录', '会员、积分、发帖都留在账号里，不会丢',
        '<button class="btn sm gray" onclick="ACC_OUT()">退出</button>');
    } else {
      h += setRow('登录 / 注册', '登录后昵称、会员、通知开关跟着账号走',
        '<button class="btn sm" onclick="ACC_OPEN()">去登录</button>');
    }
    h += '</div>';

    var alT = alOn()
      ? (alPush === 'ok' ? '已接系统推送，关掉页面也能收到'
        : (pushReady() ? '开奖前 5 分钟在本页提醒（推送未订阅）' : '开奖前 5 分钟在本页提醒'))
      : '不提醒';
    var nf = nfGet(), rm = remindOn();
    h += '<div class="card"><div class="card-h"><h3>通知与提醒</h3><span class="sub">本机 + 账号</span></div>';
    h += setRow('开奖提醒', alT, '<button class="sw' + (alOn() ? ' on' : '') + '" onclick="TK_ALERT()" aria-label="开奖提醒"><i></i></button>');
    var lead = remindLeadMin();
    h += setRow(rm ? ('开奖前 ' + lead + ' 分钟页面提示') : '开奖前页面提示',
      rm ? '页面开着时到点弹一次，不依赖推送' : '已关闭，开启后可选 10 / 30 / 60 分钟',
      '<button class="sw' + (rm ? ' on' : '') + '" onclick="TOGGLE_REMIND()" aria-label="页面提醒"><i></i></button>');
    if (rm) {
      h += '<div class="srow-lead"><s>提前多久提示</s><div class="lead-pick">' +
        [10, 30, 60].map(function (v) {
          return '<button class="lead-i' + (v === lead ? ' on' : '') + '" onclick="REMIND_LEAD(' + v + ')">' +
            v + ' 分钟</button>';
        }).join('') + '</div></div>';
    }
    h += setRow('互动消息红点', nf.cmt ? '评论、点赞、回复在「消息」上出红点' : '不出红点，消息仍留在消息中心',
      '<button class="sw' + (nf.cmt ? ' on' : '') + '" onclick="NF_TOGGLE(\'cmt\')" aria-label="互动消息"><i></i></button>');
    h += setRow('活动与公告弹窗', nf.sys ? '进首页时按后台设的频率弹一次' : '不弹窗，公告照样能在资讯里看到',
      '<button class="sw' + (nf.sys ? ' on' : '') + '" onclick="NF_TOGGLE(\'sys\')" aria-label="公告弹窗"><i></i></button>');
    h += setRow('会员到期提示', nf.vip ? '到期前 7 天在「我的」页提示一次' : '不提示，到期前自己留意',
      '<button class="sw' + (nf.vip ? ' on' : '') + '" onclick="NF_TOGGLE(\'vip\')" aria-label="会员到期"><i></i></button>');
    h += '<div class="hint" style="margin-top:8px">开奖提醒要先允许浏览器通知；手机装到桌面后关掉 App 由本机推送服务发，电脑网页版只在本页生效。' +
      (acc ? '中间三个开关会跟着账号同步到别的设备。' : '登录后这三个开关可以跟账号同步。') + '</div></div>';

    h += '<div class="card"><div class="card-h"><h3>通用</h3></div>';
    // v1179：大字模式 —— 整页按比例放大，不逐个改字号（那样行高和间距会错位）
    h += setRow('大字模式', bigFontOn() ? '整页放大 12%，号码和正文都更清楚' : '已关闭，按系统标准字号显示',
      '<button class="sw' + (bigFontOn() ? ' on' : '') + '" onclick="BIG_FONT()" aria-label="大字模式"><i></i></button>');
    h += setRow('切换主题', '普通 / VIP / 擂台皮肤', '<button class="btn sm gray" onclick="THEME_PICK()">去切换</button>');
    h += setRow('数据与说明', '开奖数据期数、更新方法、装到手机', '<button class="btn sm gray" onclick="SET_DATA()">查看</button>');
    h += setRow('清理本机缓存', '只清浏览和弹窗记录，不动账号、会员、注单、发帖', '<button class="btn sm gray" onclick="SET_CLEAN()">清理</button>');
    // v1172：壳里能改数据地址 —— 电脑换 IP / 换网段后，只改这一行就行，不用重装
    if (nativeSrv()) {
      h += setRow('数据服务地址', srvAddr() ? ('当前 ' + srvAddr()) : '还没设置，点右边填电脑上的地址',
        '<button class="btn sm gray" onclick="XCZ_SERVER()">修改</button>');
    }
    h += setRow('关于', '数据 ' + esc2(D.meta.total) + ' 期 · 截至 ' + esc2(D.meta.lastDate), '<span class="srow-v">' + appVer() + '</span>');
    h += '</div>';
    h += '<div class="mine-foot">设置只作用于这台设备；登录后的昵称、手机号和通知偏好会跟着账号走。</div></div>';
    return h;
  }
  function esc2(v) { return accEsc(v); }
  function appVer() {
    try {
      var l = [].filter.call(document.querySelectorAll('script[src]'), function (x) { return /app\.js/.test(x.src); });
      var m = l.length && l[0].src.match(/[?&]v=(\d+)/);
      return m ? 'v' + m[1] : '';
    } catch (e) { return ''; }
  }

  /* ---------- 个人中心 ---------- */
  var MYPOST = { at: 0, data: null, busy: false };
  function myPostsLoad() {
    if (MYPOST.busy) return;
    var acc = window.ACC_INFO ? window.ACC_INFO() : null;
    var uid = acc ? acc.uid : accUid();
    MYPOST.busy = true;
    fetch('api/my/posts?uid=' + encodeURIComponent(uid), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        MYPOST = { at: Date.now(), busy: false,
          data: (d && d.ok) ? d : { items: [], total: 0, likes: 0, cmts: 0, hidden: 0 } };
        if (state.tab === 'mine' && state.tool === 'me') render();
      }).catch(function () { MYPOST.busy = false; });
  }
  function myPostsAll() {
    var st = CM.load(), out = [], srv = (MYPOST.data && MYPOST.data.items) || [];
    srv.forEach(function (p) {
      out.push({ id: p.id, cid: p.cid || '', tt: p.tt, tx: p.tx, tm: p.tm, at: p.at || '',
        st: p.st || '', top: !!p.top, s: p.s || 0, c: p.c || 0, srv: 1,
        shots: (p.shots || []).length });
    });
    (st.posts || []).forEach(function (p) {
      if (p.sp) return;                    // 已上报的，上面服务端那份已是同一条
      out.push({ id: p.id, cid: p.id, tt: p.tt, tx: p.tx, tm: p.tm, at: '',
        st: '', top: false, s: 0, c: 0, only: 1, shots: (p.shots || []).length });
    });
    return out;
  }
  window.MYPOST_REFRESH = function () { MYPOST = { at: 0, data: null, busy: false }; render(); };
  window.MYPOST_DEL = function (id, cid, only) {
    if (!confirm('删掉这条帖子？删了不能恢复。')) return;
    var st = CM.load();
    st.posts = (st.posts || []).filter(function (p) { return p.id !== id && p.id !== cid; });
    CM.save(st);
    if (!only) {
      var acc = window.ACC_INFO ? window.ACC_INFO() : null;
      var uid = acc ? acc.uid : accUid();
      fetch('api/post/del', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: uid, id: id })
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (!d || !d.ok) toast((d && d.error) || '服务器没删掉，再试一次');
      }).catch(function () { toast('网络不通，服务器那份还没删'); });
    }
    MYPOST = { at: 0, data: null, busy: false };
    toast('已删除');
    render();
  };

  function viewMineMe() {
    var acc = window.ACC_INFO ? window.ACC_INFO() : null;
    var gi = (window.GROW_INFO && window.GROW_INFO()) || {};
    var lvl = Number(gi.lvl || 0), vipN = Number(gi.vip || 0) || (vipActive() ? 1 : 0);
    var nm = myNick() || '本机用户';
    var uid = acc ? acc.uid : accUid();
    var days = meRegDays(acc), ph = mePhone(acc);
    if (!MYPOST.data) myPostsLoad();
    var all = myPostsAll();
    var likes = (MYPOST.data && MYPOST.data.likes) || 0, cmts = (MYPOST.data && MYPOST.data.cmts) || 0;
    var h = backBar('个人中心', '我的') + '<div class="mset-wrap">';
    h += '<div class="card me-card"><div class="me-ava">' + cmAvaHtml(acc && acc.avatar) + '</div>' +
      '<div class="me-main"><div class="me-nm"><b>' + accEsc(nm) + '</b>' +
      (lvl ? '<span class="tag">Lv' + lvl + '</span>' : '') +
      (vipN ? '<span class="tag" style="background:#fdf5e6;color:#b26a00">' + (vipN === 2 ? 'SVIP' : 'VIP') + '</span>' : '') +
      '</div>' +
      '<div class="me-sub">' + (acc ? '账号 ' + accEsc(acc.name) : '本机身份 · 未登录') + '</div>' +
      '<div class="me-sub">ID ' + accEsc(String(uid).slice(0, 14)) + (days ? ' · 第 ' + days + ' 天' : '') + (ph ? ' · ' + ph : '') + '</div>' +
      '</div></div>';
    h += '<div class="card me-nums">' +
      '<div><i>' + all.length + '</i><s>发帖</s></div>' +
      '<div><i>' + likes + '</i><s>获赞</s></div>' +
      '<div><i>' + cmts + '</i><s>评论</s></div>' +
      '<div><i>' + favList().length + '</i><s>关注</s></div>' +
      '</div>';

    h += '<div class="card"><div class="card-h"><h3>我的帖子（' + all.length + '）</h3>' +
      '<span class="sub">' + (MYPOST.data ? ('隐藏 ' + (MYPOST.data.hidden || 0) + ' 条') : '读取中…') + '</span>' +
      '<span style="flex:1"></span><button class="btn sm gray" onclick="MYPOST_REFRESH()">刷新</button></div>';
    if (!all.length) {
      h += '<div class="hint" style="line-height:1.9">还没有帖子。去 <b>社区互动</b> 发一条，这里就能看到，还能删。<br>' +
        (acc ? '换设备用同一账号登录，发过的帖子也会回到这里。' : '登录后帖子会跟着账号走，换设备也能找回。') + '</div>';
    } else {
      all.forEach(function (p) {
        var tag = [];
        if (p.top) tag.push('置顶');
        if (p.shots) tag.push(p.shots + ' 注');
        if (p.st === 'hide') tag.push('已被隐藏');
        if (p.st === 'review') tag.push('审核中');
        if (p.only) tag.push('仅本机');
        h += '<div class="prow"><div class="prow-tx"><b>' + accEsc(p.tt) + '</b>' +
          '<s>' + accEsc(String(p.at || p.tm || '').slice(0, 16)) + ' · ' + (p.s || 0) + ' 赞 · ' + (p.c || 0) + ' 评论' +
          (tag.length ? ' · ' + tag.join(' · ') : '') + '</s></div>' +
          '<button class="prow-del" onclick="MYPOST_DEL(\'' + p.id + '\',\'' + (p.cid || '') + '\',' + (p.only ? 1 : 0) + ')">删除</button></div>';
      });
    }
    h += '</div>';

    h += '<div class="card"><div class="card-h"><h3>快捷入口</h3></div>' +
      setRow('我的关注', '收藏的资讯和文章', '<button class="btn sm gray" onclick="MINE_FAV()">查看</button>') +
      setRow('消息中心', '开奖、资讯、签到提醒', '<button class="btn sm gray" onclick="MINE_MSG()">查看</button>') +
      setRow('会员中心', '权益、兑换、有效期', '<button class="btn sm gray" onclick="MINE_MEMBER()">查看</button>') +
      setRow('设置', '账号安全、通知与通用', '<button class="btn sm gray" onclick="MINE_SET()">打开</button>') +
      '</div>';
    h += '<div class="mine-foot">资料只影响站内显示。删帖子会同步到服务端，别人也看不到了。</div></div>';
    return h;
  }

    function viewMineSetting() {
    var m = D.meta;
    var h = '';
    h += backBar('设置与数据', '我的');

    h += '<div class="card"><div class="card-h"><h3>数据状态</h3>' +
      '<button class="chip" style="padding:2px 9px;font-size:calc(10px * var(--fss))" onclick="REFRESH(this)">⟳ 刷新数据</button></div>' +
      '<div class="stats" style="margin-bottom:10px">' +
      '<div class="stat"><i>' + m.total + '</i><s>历史期数</s></div>' +
      '<div class="stat"><i class="red">' + m.last + '</i><s>最新一期</s></div>' +
      '<div class="stat"><i>' + m.next + '</i><s>下一期</s></div>' +
      '</div>' +
      '<div class="chips"><span class="chip">数据截至 ' + m.lastDate + '</span><span class="chip">导出于 ' + m.updated + '</span>' +
      '<span class="chip blue">' + (D.all.length ? D.all[0][0] : '') + ' 起</span></div></div>';

    h += '<div class="card"><div class="card-h"><h3>本机记录</h3></div>' +
      '<div class="kv"><span>模拟选号单</span><i>' + skNotes().length + ' 注</i></div>' +
      '<div class="kv"><span>拍票记录</span><i>' + tkRecords().length + ' 条</i></div>' +
      '<div class="hint" style="margin-top:8px">这些记录只存在这台设备的浏览器里，清缓存或换设备会丢，重要号码建议自己另存一份。</div></div>';

    h += '<div class="card"><div class="card-h"><h3>每期怎么更新</h3></div>' +
      '<div class="steps">' +
      '<div class="step"><em>1</em><div>开奖后（周二/四/日 21:15 之后），先在 <b>E:\\lottery_sim</b> 跑你原有的 <b>开奖后一键.ps1</b></div></div>' +
      '<div class="step"><em>2</em><div>回到本目录双击 <b>更新数据.cmd</b>，重新导出 app_data.json</div></div>' +
      '<div class="step"><em>3</em><div>页面下拉刷新即可</div></div>' +
      '</div></div>';

    h += '<div class="card"><div class="card-h"><h3>装到手机</h3></div>' +
      '<div class="steps">' +
      '<div class="step"><em>1</em><div>电脑和手机连同一个 Wi-Fi</div></div>' +
      '<div class="step"><em>2</em><div>双击 <b>手机访问.cmd</b>，窗口里会打印手机地址（形如 http://192.168.x.x:8899）</div></div>' +
      '<div class="step"><em>3</em><div>手机浏览器输入该地址；iOS 用 Safari「分享 → 添加到主屏幕」，安卓用 Chrome「⋮ → 安装应用」</div></div>' +
      '</div></div>';

    if (D.txt.awardNote && D.txt.awardNote.length) {
      h += '<div class="card"><div class="card-h"><h3>当期奖级口径</h3></div>';
      D.txt.awardNote.forEach(function (l) {
        var p = l.split('：');
        h += '<div class="kv"><span>' + p[0] + '</span><i>' + (p.slice(1).join('：') || '') + '</i></div>';
      });
      h += '</div>';
    }

    if (D.txt.blueUsage) {
      h += '<div class="card"><div class="card-h"><h3>注↔蓝球配对规则</h3></div>' +
        '<div class="hint">' + D.txt.blueUsage + '</div>' +
        (D.txt.blueCover ? '<div class="hint" style="margin-top:8px">' + D.txt.blueCover + '</div>' : '') + '</div>';
    }

    h += '<div class="card"><div class="card-h"><h3>边界</h3></div>' +
      '<div class="hint" style="line-height:1.9">' +
      '· 不做投注、代购、合买、充值、兑奖——网络售彩属违规，应用商店也不给上架。<br>' +
      '· 不做真人专家荐号：「AI 推荐」是本地规则引擎算出的红球概率与 10 注记录，是模型打分不是中奖率。<br>' +
      '· 不承诺中奖：所有统计都是历史回看，与下一期无关。<br>' +
      '· 奖池、开奖直播、附近站点这类需要官方数据或地图服务，本版没有做。' +
      '</div></div>';

    h += '<div class="disclaim">小彩主 · 福彩双色球数据资讯 ｜ 纯本地运行，数据不出本机 ｜ 理性购彩，量力而行</div>';
    return h;
  }

  /* ---------------- 账号登录 / 注册（v611） ---------------- */
  var ACC_KEY = 'ssq_acc', ACC_MODE = 'login';
  function accEsc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  window.ACC_INFO = function () {
    try {
      var v = JSON.parse(localStorage.getItem(ACC_KEY) || 'null');
      if (v && v.name && v.uid) return v;
    } catch (e) { }
    return null;
  };
  function accSave(o) {
    try {
      var old = JSON.parse(localStorage.getItem(ACC_KEY) || 'null') || {};
      if (o && old && old.uid && o.uid === old.uid) {
        if (!o.nickAt && old.nickAt) o.nickAt = old.nickAt;
        if (!o.nickMonth && old.nickMonth) o.nickMonth = old.nickMonth;
      }
      localStorage.setItem(ACC_KEY, JSON.stringify(o));
    } catch (e) { }
  }
  function accUid() {
    var v = '';
    try { v = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!v || !/^[A-Za-z0-9_-]{6,40}$/.test(v)) {
      v = 'u' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
      try { localStorage.setItem('ssq_uid', v); } catch (e) { }
    }
    // v911：额外记一份「这台设备自己的身份」，退出账号时回到它，而不是每次换新号
    try {
      if (!localStorage.getItem('ssq_home') || !/^[A-Za-z0-9_-]{6,40}$/.test(localStorage.getItem('ssq_home') || '')) {
        localStorage.setItem('ssq_home', v);
      }
    } catch (e) { }
    return v;
  }
  function accMsg(t) {
    window.ACC_MSG = t;
    var m = document.getElementById('accMsg');
    if (m) m.textContent = t;
  }
  function accSheet(mode) {
    if (mode === true) mode = 'login';
    var m = (mode === 'reg' || mode === 'sms') ? mode : 'login';
    ACC_MODE = m;
    var tabs = '<div class="acc-tabs acc-tabs3">' +
      [['login', '密码登录'], ['sms', '验证码登录'], ['reg', '注册']].map(function (it) {
        return '<button class="' + (m === it[0] ? 'on' : '') + '" onclick="ACC_SWITCH(\'' + it[0] + '\')">' + it[1] + '</button>';
      }).join('') + '</div>';
    var body = '';
    if (m === 'sms') {
      body = '<input class="cm-in-t" id="accPhone" type="tel" maxlength="11" placeholder="手机号（11 位）" autocomplete="tel" style="margin-top:14px">' +
        '<div class="acc-sms-row">' +
        '<input class="cm-in-t" id="accCode" type="tel" maxlength="6" placeholder="6 位验证码" autocomplete="one-time-code">' +
        '<button class="btn acc-sms-btn" id="accSmsBtn" onclick="ACC_SMS_SEND()">获取验证码</button>' +
        '</div>';
    } else if (m === 'reg') {
      body = '<input class="cm-in-t" id="accName" maxlength="20" placeholder="用户名（2~20 位）" autocomplete="username" style="margin-top:14px">' +
        '<input class="cm-in-t" id="accPw" type="password" maxlength="32" placeholder="密码（6~32 位）" autocomplete="current-password" style="margin-top:10px">' +
        '<input class="cm-in-t" id="accPhone" type="tel" maxlength="11" placeholder="手机号（选填，方便找回）" autocomplete="tel" style="margin-top:10px">';
    } else {
      body = '<input class="cm-in-t" id="accName" maxlength="20" placeholder="用户名（2~20 位）" autocomplete="username" style="margin-top:14px">' +
        '<input class="cm-in-t" id="accPw" type="password" maxlength="32" placeholder="密码（6~32 位）" autocomplete="current-password" style="margin-top:10px">';
    }
    var tip = window.ACC_MSG || (m === 'sms'
      ? '没注册过的手机号会自动开一个账号，会员和记录跟着手机号走。换手机用同一个号登录即可恢复。'
      : (m === 'reg' ? '注册后这台设备的会员与记录跟着账号走，换手机登录同一账号即可恢复。'
        : '登录后自动切换到账号绑定的身份。'));
    var btnTx = m === 'sms' ? '验证码登录' : (m === 'reg' ? '注册并登录' : '登录');
    var h = '<div class="cm-sheet cm-sheet-sm"><div class="cm-sh"><b>' +
      (m === 'reg' ? '注册账号' : (m === 'sms' ? '验证码登录' : '账号登录')) + '</b>' +
      '<button class="cm-x" onclick="CM_CLOSE()">×</button></div>' +
      '<div class="cm-sb" style="padding:14px 16px 22px">' + tabs + body +
      '<div class="hint" id="accMsg" style="margin-top:10px;line-height:1.7;min-height:16px">' +
      accEsc(tip) + '</div>' +
      '<button class="btn primary" style="width:100%;margin-top:12px;height:44px" onclick="' +
      (m === 'sms' ? 'ACC_SMS_DO()' : 'ACC_DO()') + '">' + btnTx + '</button>' +
      (m === 'sms' ? '<div class="hint" style="margin-top:9px;font-size:calc(11px * var(--fss));line-height:1.7;opacity:.82">验证码 5 分钟内有效；收不到可改用密码登录，或联系客服。</div>' : '') +
      '</div></div>';
    cmSheet(h);
    setTimeout(function () {
      var f = document.getElementById(m === 'sms' ? 'accPhone' : 'accName');
      if (f) f.focus();
    }, 280);
  }
  window.ACC_SWITCH = function (m) {
    ACC_MODE = (m === 'reg' || m === 'sms') ? m : 'login';
    accSheet(ACC_MODE);
  };
  window.ACC_OPEN = function () {
    var acc = window.ACC_INFO();
    window.ACC_MSG = '';
    var accTx = acc ? accEsc(acc.name) : '';
    var accSv = (Number(((window.GROW_INFO ? GROW_INFO() : null) || {}).vip || 0) === 2);
    if (acc) {
      var h = '<div class="cm-sheet cm-sheet-sm"><div class="cm-sh"><b>账号</b>' +
        '<button class="cm-x" onclick="CM_CLOSE()">×</button></div>' +
        '<div class="cm-sb" style="padding:14px 16px 22px">' +
        '<div class="acc-who"><b' + (vipActive() ? ' class="mgold' + (accSv ? ' sv' : '') + '" data-tx="' + accTx + '"' : '') + '>' + accTx + '</b><small>账号已登录 · 设备 ' +
        accEsc(String(acc.uid).slice(0, 10)) + '</small></div>' +
        '<div class="acc-bind"><b>手机号</b>' +
        (acc.phone ? '<small>' + accEsc(accMask(acc.phone)) + ' · 已验证</small>' : '<small>未绑定</small>') +
        '<button onclick="ACC_BIND_OPEN()">' + (acc.phone ? '更换' : '绑定') + '</button></div>' +
        '<div class="hint" style="line-height:1.8;margin-top:12px">' + (acc.phone
          ? '绑定后可以用这个手机号收验证码登录，也是换设备找回账号的唯一凭据。'
          : '绑定手机号后，换手机用验证码就能登录，忘记密码也不用找客服。') + '</div>' +
        '<div class="hint" style="line-height:1.8;margin-top:8px">换新手机时，在这台设备登录同一账号，会员、等级成长、注单记录和社区身份都会跟过来；没注册时攒的成长值也会并进账号。</div>' +
        '<button class="acc-unbind" style="font-size:calc(12px * var(--fss));margin-top:8px" onclick="ACC_MERGE_OPEN()">合并另一个账号</button>' +
        '<button class="btn" style="width:100%;margin-top:10px;height:44px" onclick="ACC_OUT()">退出账号</button>' +
        '</div></div>';
      cmSheet(h);
      return;
    }
    // v906：默认落在「验证码登录」，手机号 + 验证码最省事；密码登录与注册仍在同抽屉内切换
    ACC_MODE = 'sms';
    accSheet('sms');
  };
  function accMask(p) {
    var s = String(p || '');
    return s.length === 11 ? s.slice(0, 3) + '****' + s.slice(7) : s;
  }
  window.ACC_BIND_OPEN = function () {
    var acc = window.ACC_INFO();
    if (!acc) { window.ACC_OPEN(); return; }
    window.ACC_MSG = '';
    var h = '<div class="cm-sheet cm-sheet-sm"><div class="cm-sh"><b>' + (acc.phone ? '更换手机号' : '绑定手机号') + '</b>' +
      '<button class="cm-x" onclick="ACC_OPEN()">×</button></div>' +
      '<div class="cm-sb" style="padding:14px 16px 22px">' +
      '<div class="hint" style="line-height:1.7">' + (acc.phone ? '当前 ' + accEsc(accMask(acc.phone)) + '，验证新号后替换。' : '验证通过后，这个号就挂到账号「' + accEsc(acc.name) + '」上。') + '</div>' +
      '<input class="cm-in-t" id="accPhone" type="tel" maxlength="11" placeholder="手机号（11 位）" autocomplete="tel" style="margin-top:12px">' +
      '<div class="acc-sms-row">' +
      '<input class="cm-in-t" id="accCode" type="tel" maxlength="6" placeholder="6 位验证码" autocomplete="one-time-code">' +
      '<button class="btn acc-sms-btn" id="accSmsBtn" onclick="ACC_SMS_SEND()">获取验证码</button>' +
      '</div>' +
      '<div class="hint" id="accMsg" style="margin-top:10px;line-height:1.7;min-height:16px">' +
      accEsc(window.ACC_MSG || '短信验证码 5 分钟内有效。') + '</div>' +
      '<button class="btn primary" style="width:100%;margin-top:12px;height:44px" onclick="ACC_BIND_DO()">确认绑定</button>' +
      '<div class="hint" style="margin-top:9px;font-size:calc(11px * var(--fss));line-height:1.7;opacity:.82">一个手机号只能挂一个账号；这个号已被别的账号占用时会提示。</div>' +
      (acc.phone ? '<button class="acc-unbind" onclick="ACC_UNBIND_OPEN()">解绑手机号</button>' : '') +
      '</div></div>';
    cmSheet(h);
    setTimeout(function () { var f = document.getElementById('accPhone'); if (f) f.focus(); }, 280);
  };
  window.ACC_BIND_DO = function () {
    var acc = window.ACC_INFO();
    if (!acc || !acc.token) { toast('先重新登录一下'); window.ACC_OPEN(); return; }
    var ph = ((document.getElementById('accPhone') || {}).value || '').replace(/[\s-]/g, '');
    var cd = ((document.getElementById('accCode') || {}).value || '').replace(/\D/g, '');
    if (!/^1[3-9]\d{9}$/.test(ph)) { toast('手机号填 11 位'); return; }
    if (cd.length !== 6) { toast('验证码是 6 位数字'); return; }
    accMsg('正在绑定…');
    fetch('api/acc/sms/bind', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: acc.token, phone: ph, code: cd })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) {
        var m = (d && d.error) || '绑定失败，稍后再试';
        accMsg(m); toast(m); return;
      }
      var info = d.info || {};
      accSave({ name: acc.name, uid: acc.uid, token: acc.token, at: acc.at || Date.now(), phone: info.phone || ph });
      try { if (typeof CM_CLOSE === 'function') CM_CLOSE(); } catch (e) { }
      toast('手机号已绑定：' + accMask(info.phone || ph) + '，下次可用验证码登录');
      if (typeof render === 'function') render();
    }).catch(function () { accMsg('网络不通，稍后再试'); toast('网络不通，稍后再试'); });
  };
  window.ACC_UNBIND_OPEN = function () {
    var acc = window.ACC_INFO();
    if (!acc) { window.ACC_OPEN(); return; }
    var h = '<div class="cm-sheet cm-sheet-sm"><div class="cm-sh"><b>解绑手机号</b>' +
      '<button class="cm-x" onclick="ACC_BIND_OPEN()">×</button></div>' +
      '<div class="cm-sb" style="padding:14px 16px 22px">' +
      '<div class="hint" style="line-height:1.75">解绑后这个号不再能收验证码登录，账号只剩用户名 + 密码一条路。短信登录创建的账号不能解绑，只能更换。</div>' +
      '<input class="cm-in-t" id="accUnPw" type="password" maxlength="32" placeholder="账号密码（6~32 位）" autocomplete="current-password" style="margin-top:12px">' +
      '<div class="hint" id="accMsg" style="margin-top:10px;line-height:1.7;min-height:16px">' + accEsc(window.ACC_MSG || '填写当前账号密码，验证通过才解绑。') + '</div>' +
      '<button class="btn primary" style="width:100%;margin-top:12px;height:44px" onclick="ACC_UNBIND_DO()">确认解绑</button>' +
      '</div></div>';
    cmSheet(h);
    setTimeout(function () { var f = document.getElementById('accUnPw'); if (f) f.focus(); }, 280);
  };
  window.ACC_UNBIND_DO = function () {
    var acc = window.ACC_INFO();
    if (!acc || !acc.token) { toast('先重新登录一下'); window.ACC_OPEN(); return; }
    var pw = (document.getElementById('accUnPw') || {}).value || '';
    if (pw.length < 6) { toast('密码至少 6 位'); return; }
    accMsg('正在解绑…');
    fetch('api/acc/sms/unbind', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: acc.token, pw: pw })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) {
        var m = (d && d.error) || '解绑失败，稍后再试';
        accMsg(m); toast(m); return;
      }
      accSave({ name: acc.name, uid: acc.uid, token: acc.token, at: acc.at || Date.now(), phone: '' });
      try { if (typeof CM_CLOSE === 'function') CM_CLOSE(); } catch (e) { }
      toast('手机号已解绑');
      if (typeof render === 'function') render();
    }).catch(function () { accMsg('网络不通，稍后再试'); toast('网络不通，稍后再试'); });
  };
  function accApply(info) {
    if (!info || !info.name || !info.uid) return;
    var mg = info.merge || null;
    try {
      var home = localStorage.getItem('ssq_home') || '';
      // 本机身份并进账号后就被清零了，退出账号时要换一个干净的本机身份
      if (mg && mg.from && home && mg.from === home) localStorage.setItem('ssq_home_used', '1');
    } catch (e) { }
    accSave({ name: info.name, uid: info.uid, token: info.token || '', at: Date.now(), phone: info.phone || '' });
    try { localStorage.setItem('ssq_uid', info.uid); } catch (e) { }
    // 身份换了，旧设备的成长/积分快照作废；本机那部分已并进账号，让服务端马上回填
    try {
      localStorage.removeItem('ssq_grow');
      localStorage.removeItem('ssq_pts');
      localStorage.removeItem('ssq_pts_today');
    } catch (e) { }
    setTimeout(function () {
      try { window.USER_REPORT && window.USER_REPORT(); } catch (e) { }
      try { window.ACC_SYNC && window.ACC_SYNC(true); } catch (e) { }
    }, 260);
    if (info.until) {
      try {
        var cur = localStorage.getItem('tbVipUntil') || '';
        if (!cur || info.until > cur) localStorage.setItem('tbVipUntil', info.until);
      } catch (e) { }
    }
    try { if (typeof CM_CLOSE === 'function') CM_CLOSE(); } catch (e) { }
    toast('已登录：' + info.name + (info.vip ? '（会员至 ' + info.until + '）' : '') +
      (mg && mg.gw ? '，本机 ' + mg.gw + ' 成长值已并入' : ''));
    if (typeof render === 'function') render();
  }
  window.ACC_DO = function () {
    var n = ((document.getElementById('accName') || {}).value || '').trim();
    var p = (document.getElementById('accPw') || {}).value || '';
    var isReg = ACC_MODE === 'reg';
    var ph = isReg ? (((document.getElementById('accPhone') || {}).value || '').replace(/[\s-]/g, '')) : '';
    if (!n) { toast('先填用户名'); return; }
    if (p.length < 6) { toast('密码至少 6 位'); return; }
    if (ph && !/^1[3-9]\d{9}$/.test(ph)) { toast('手机号填 11 位，不填也可以'); return; }
    accMsg('正在提交…');
    var payload = isReg ? { name: n, pw: p, uid: accUid(), phone: ph } : { name: n, pw: p, localUid: accUid() };
    fetch(isReg ? 'api/acc/register' : 'api/acc/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) {
        var m = (d && d.error) || '失败了，稍后再试';
        accMsg(m); toast(m); return;
      }
      accApply(d.info);
    }).catch(function () { accMsg('网络不通，稍后再试'); toast('网络不通，稍后再试'); });
  };
  /* ===== v905 手机号验证码 ===== */
  var ACC_CD = 0, ACC_CD_T = null;
  function accCdRun(sec) {
    var b = document.getElementById('accSmsBtn');
    if (ACC_CD_T) { clearInterval(ACC_CD_T); ACC_CD_T = null; }
    ACC_CD = sec;
    function tick() {
      b = document.getElementById('accSmsBtn');
      if (!b) { if (ACC_CD_T) clearInterval(ACC_CD_T); ACC_CD_T = null; return; }
      if (ACC_CD <= 0) {
        b.disabled = false;
        b.textContent = '获取验证码';
        if (ACC_CD_T) clearInterval(ACC_CD_T);
        ACC_CD_T = null;
        return;
      }
      b.disabled = true;
      b.textContent = ACC_CD + 's 后重发';
      ACC_CD--;
    }
    tick();
    ACC_CD_T = setInterval(tick, 1000);
  }
  window.ACC_SMS_SEND = function () {
    var ph = ((document.getElementById('accPhone') || {}).value || '').replace(/[\s-]/g, '');
    if (!/^1[3-9]\d{9}$/.test(ph)) { accMsg('手机号填 11 位，1 开头'); toast('手机号填 11 位'); return; }
    var b = document.getElementById('accSmsBtn');
    if (b && b.disabled) return;
    if (b) { b.disabled = true; b.textContent = '发送中…'; }
    accMsg('正在发送验证码…');
    fetch('api/acc/sms/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: ph })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) {
        if (b) { b.disabled = false; b.textContent = '获取验证码'; }
        var m = (d && d.error) || '发送失败，稍后再试';
        accMsg(m, true); toast(m); return;
      }
      accCdRun((d.info && d.info.gap) || 60);
      if (d.info && d.info.code) {
        var c = document.getElementById('accCode');
        if (c) c.value = d.info.code;
        accMsg('联调模式：验证码已自动填入（上线前关掉 config.sms.dev）');
      } else {
        accMsg('验证码已发送，5 分钟内有效');
      }
    }).catch(function () {
      if (b) { b.disabled = false; b.textContent = '获取验证码'; }
      accMsg('网络不通，稍后再试'); toast('网络不通，稍后再试');
    });
  };
  window.ACC_SMS_DO = function () {
    var ph = ((document.getElementById('accPhone') || {}).value || '').replace(/[\s-]/g, '');
    var cd = ((document.getElementById('accCode') || {}).value || '').replace(/\D/g, '');
    if (!/^1[3-9]\d{9}$/.test(ph)) { toast('手机号填 11 位'); return; }
    if (cd.length !== 6) { toast('验证码是 6 位数字'); return; }
    accMsg('正在校验…');
    fetch('api/acc/sms/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: ph, code: cd, uid: accUid() })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) {
        var m = (d && d.error) || '登录失败，稍后再试';
        accMsg(m); toast(m); return;
      }
      accApply(d.info);
    }).catch(function () { accMsg('网络不通，稍后再试'); toast('网络不通，稍后再试'); });
  };
  /* ---------------- v912 账号合并：另一个账号并进当前账号 ---------------- */
  window.ACC_MTAB = 'pw';
  window.ACC_MERGE_OPEN = function () {
    var acc = window.ACC_INFO();
    if (!acc) { window.ACC_OPEN(); return; }
    window.ACC_MSG = '';
    var h = '<div class="cm-sheet cm-sheet-sm"><div class="cm-sh"><b>合并另一个账号</b>' +
      '<button class="cm-x" onclick="ACC_OPEN()">×</button></div>' +
      '<div class="cm-sb" style="padding:14px 16px 22px">' +
      '<div class="hint" style="line-height:1.75">把另一个账号并进当前账号「' + accEsc(acc.name) + '」。成长值、积分、签到、券包、会员到期日都归到当前账号；当前账号没绑手机号时一并接管对方的号。<b>并入的账号随即注销，之后不能再拿它登录</b>。</div>' +
      '<div class="acc-tabs" style="margin-top:12px">' +
      '<button class="on" id="amTabPw" onclick="ACC_MERGE_TAB(\'pw\')">用户名 + 密码</button>' +
      '<button id="amTabSms" onclick="ACC_MERGE_TAB(\'sms\')">手机号 + 验证码</button>' +
      '</div>' +
      '<div id="accMergeBody"></div>' +
      '<div class="hint" id="accMsg" style="margin-top:10px;line-height:1.7;min-height:16px">' +
      accEsc(window.ACC_MSG || '填要并入的那个账号的凭据，验证通过才合并。') + '</div>' +
      '<button class="btn primary" style="width:100%;margin-top:12px;height:44px" onclick="ACC_MERGE_DO()">确认合并</button>' +
      '</div></div>';
    cmSheet(h);
    window.ACC_MERGE_TAB('pw');
  };
  window.ACC_MERGE_TAB = function (m) {
    window.ACC_MTAB = (m === 'sms') ? 'sms' : 'pw';
    var p = document.getElementById('amTabPw'), s2 = document.getElementById('amTabSms');
    if (p) p.className = (window.ACC_MTAB === 'pw' ? 'on' : '');
    if (s2) s2.className = (window.ACC_MTAB === 'sms' ? 'on' : '');
    var b = document.getElementById('accMergeBody');
    if (!b) return;
    b.innerHTML = (window.ACC_MTAB === 'sms')
      ? ('<input class="cm-in-t" id="amPhone" type="tel" maxlength="11" placeholder="那个账号绑定的手机号" style="margin-top:12px">' +
        '<div class="acc-sms-row">' +
        '<input class="cm-in-t" id="amCode" type="tel" maxlength="6" placeholder="6 位验证码" autocomplete="one-time-code">' +
        '<button class="btn acc-sms-btn" id="amSmsBtn" onclick="ACC_MERGE_SEND()">获取验证码</button></div>')
      : ('<input class="cm-in-t" id="amName" maxlength="20" placeholder="那个账号的用户名" style="margin-top:12px">' +
        '<input class="cm-in-t" id="amPw" type="password" maxlength="32" placeholder="那个账号的密码" autocomplete="off" style="margin-top:10px">');
  };
  window.ACC_MERGE_SEND = function () {
    var ph = ((document.getElementById('amPhone') || {}).value || '').replace(/[\s-]/g, '');
    if (!/^1[3-9]\d{9}$/.test(ph)) { accMsg('手机号填 11 位，1 开头'); toast('手机号填 11 位'); return; }
    var b = document.getElementById('amSmsBtn');
    if (b && b.disabled) return;
    if (b) { b.disabled = true; b.textContent = '发送中…'; }
    accMsg('正在发送验证码…');
    fetch('api/acc/sms/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone: ph })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) {
        if (b) { b.disabled = false; b.textContent = '获取验证码'; }
        var m = (d && d.error) || '发送失败，稍后再试';
        accMsg(m); toast(m); return;
      }
      var left = (d.info && d.info.gap) || 60;
      if (b) b.textContent = left + 's';
      var tk = setInterval(function () {
        left--;
        if (left <= 0) {
          clearInterval(tk);
          if (b) { b.disabled = false; b.textContent = '获取验证码'; }
        } else if (b) { b.textContent = left + 's'; }
      }, 1000);
      if (d.info && d.info.code) {
        var c = document.getElementById('amCode');
        if (c) c.value = d.info.code;
        accMsg('联调模式：验证码已自动填入（上线前关掉 config.sms.dev）');
      } else {
        accMsg('验证码已发送，5 分钟内有效');
      }
    }).catch(function () {
      if (b) { b.disabled = false; b.textContent = '获取验证码'; }
      accMsg('网络不通，稍后再试');
    });
  };
  window.ACC_MERGE_DO = function () {
    var acc = window.ACC_INFO();
    if (!acc || !acc.token) { toast('先重新登录一下'); window.ACC_OPEN(); return; }
    var way = window.ACC_MTAB || 'pw';
    var payload = { token: acc.token };
    if (way === 'sms') {
      var ph = ((document.getElementById('amPhone') || {}).value || '').replace(/[\s-]/g, '');
      var cd = ((document.getElementById('amCode') || {}).value || '').trim();
      if (!/^1[3-9]\d{9}$/.test(ph)) { toast('手机号填 11 位'); return; }
      if (!/^\d{6}$/.test(cd)) { toast('验证码是 6 位数字'); return; }
      payload.phone = ph;
      payload.code = cd;
    } else {
      var n = ((document.getElementById('amName') || {}).value || '').trim();
      var p = (document.getElementById('amPw') || {}).value || '';
      if (!n) { toast('填那个账号的用户名'); return; }
      if (p.length < 6) { toast('密码至少 6 位'); return; }
      payload.name = n;
      payload.pw = p;
    }
    if (!confirm('合并不可撤销：另一个账号会注销，它的等级、积分、会员和手机号归到当前账号。确定合并？')) return;
    accMsg('正在合并…');
    fetch('api/acc/merge', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) {
        var m = (d && d.error) || '合并失败，稍后再试';
        accMsg(m); toast(m); return;
      }
      var info = d.info || {};
      accSave({ name: info.name || acc.name, uid: info.uid || acc.uid, token: info.token || acc.token,
                at: acc.at || Date.now(), phone: info.phone || '' });
      try {
        localStorage.removeItem('ssq_grow');
        localStorage.removeItem('ssq_pts');
        localStorage.removeItem('ssq_pts_today');
      } catch (e) { }
      try { if (typeof CM_CLOSE === 'function') CM_CLOSE(); } catch (e) { }
      var mg2 = info.merge || {};
      var tip = '已合并「' + (info.mergedName || '') + '」';
      if (mg2.gw) tip += '，成长值 +' + mg2.gw;
      if (mg2.vip) tip += '，会员至 ' + mg2.vip;
      if (info.phoneMoved) tip += '，手机号已转过来';
      toast(tip);
      setTimeout(function () { try { window.USER_REPORT && window.USER_REPORT(); } catch (e) { } }, 260);
      if (typeof render === 'function') render();
    }).catch(function () { accMsg('网络不通，稍后再试'); toast('网络不通，稍后再试'); });
  };
  window.ACC_OUT = function () {
    if (!confirm('退出账号？退出后这台设备恢复成本机用户，会员和记录仍留在原账号下。')) return;
    try {
      var accPrev = '';
      try { var a0 = JSON.parse(localStorage.getItem(ACC_KEY) || 'null'); accPrev = (a0 && a0.uid) || ''; } catch (e) { }
      localStorage.removeItem(ACC_KEY);
      // v823：退出账号同时清成长快照 / 券包 / 积分，避免新身份顶着上个账号的会员模板
      localStorage.removeItem('ssq_grow');
      localStorage.removeItem('ssq_coupons');
      localStorage.removeItem('ssq_pts');
      localStorage.removeItem('tbVipUntil');
      // v911：退回这台设备自己的本机身份；它若已并进账号、或者本身就是刚退出的账号，就换一个干净的新身份
      var hh = localStorage.getItem('ssq_home') || '';
      var used = localStorage.getItem('ssq_home_used') || '';
      if (!/^[A-Za-z0-9_-]{6,40}$/.test(hh) || used || (accPrev && accPrev === hh)) {
        hh = 'u' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
        localStorage.setItem('ssq_home', hh);
        localStorage.removeItem('ssq_home_used');
      }
      localStorage.setItem('ssq_uid', hh);
    } catch (e) { }
    try { if (typeof CM_CLOSE === 'function') CM_CLOSE(); } catch (e) { }
    toast('已退出账号');
    try { window.USER_REPORT && window.USER_REPORT(); } catch (e) { }
    if (typeof render === 'function') render();
  };

  
/* ---------------- 主题皮肤切换（v842） ----------------
   普通 / VIP / SVIP 三套皮肤。档位不够只给预览（弹窗样机），
   够档位才写 localStorage，render 里按 themeSkin() 套类。
---------------------------------------------------- */
var THM_KEY = 'ssq_theme';
var THM_DEF = [
  { k: 'normal', n: '普通', s: '默认浅色 · 白卡', need: 0 },
  { k: 'vip', n: 'VIP 棕金', s: '奶白卡 · 棕金底', need: 1 },
  { k: 'kt', n: '暗金浮雕', s: '暖棕黑 · 浮雕金', need: 2 }
];
function thmPref() {
  try {
    var v = localStorage.getItem(THM_KEY) || 'auto';
    return /^(auto|normal|vip|kt)$/.test(v) ? v : 'auto';
  } catch (e) { return 'auto'; }
}
function thmTier() {
  // v978：只要是会员就能切（本机卡密 / 后台授予同样认，不要求登录账号）
  var t = Number(((window.GROW_INFO ? GROW_INFO() : null) || {}).vip || 0) || (vipActive() ? 1 : 0);
  if (t > 0 && !vipActive()) t = 0;
  return t;
}
function thmNeed(k) {
  for (var i = 0; i < THM_DEF.length; i++) if (THM_DEF[i].k === k) return THM_DEF[i].need;
  return 0;
}
function thmName(k) {
  for (var i = 0; i < THM_DEF.length; i++) if (THM_DEF[i].k === k) return THM_DEF[i].n;
  return '';
}
function themeSkin() {
  // v1210：预览口径 —— 地址栏带 ?skin=kt|vip|normal 时强制按该皮肤渲染，
  // 供后台预览与验收截图使用，不读本地偏好、也不改用户设置。
  try {
    var pm = /[?&]skin=(kt|vip|normal|ob)(&|$)/.exec(location.search);
    if (pm && pm[1] === 'normal') return 'normal';
    if (pm && pm[1] === 'vip') return 'vip';
    if (pm && pm[1] === 'kt') return 'kt';
    if (pm && pm[1] === 'ob') return 'ob';
  } catch (eP) { }
  var t = thmTier(), p = thmPref();
  if (p === 'normal') return 'normal';
  if (p === 'vip') return t >= 1 ? 'vip' : 'normal';
  if (p === 'ob') return t >= 2 ? 'ob' : (t >= 1 ? 'vip' : 'normal');
  if (p === 'kt') return t >= 2 ? 'kt' : (t >= 1 ? 'vip' : 'normal');
  return t >= 2 ? 'kt' : (t >= 1 ? 'vip' : 'normal');
}
var THM = { k: 'normal' };

window.THEME_PICK = function () {
  THM.k = themeSkin();
  window.THEME_DRAW();
  // v844：打开时不再弹 toast，提示放在弹层副标题与锁定说明里，避免压住文案
};
window.THEME_OPEN = function (k) { THM.k = k; window.THEME_DRAW(); };
window.THEME_CLOSE = function () {
  var d = document.getElementById('thmOv');
  if (d) d.remove();
};
window.THEME_APPLY = function () {
  var k = THM.k;
  // v978：写盘前校验档位，级别不够不落库（会员即可切，不要求登录）
  if (thmTier() < thmNeed(k)) {
    try { toast((thmNeed(k) >= 2 ? 'SVIP' : 'VIP') + ' 皮肤需要开通会员'); } catch (e) { }
    return;
  }
  try { localStorage.setItem(THM_KEY, k); } catch (e) { }
  window.THEME_CLOSE();
  render();
  try { toast('已切换为「' + thmName(k) + '」主题'); } catch (e) { }
};
window.THEME_UP = function () { window.THEME_CLOSE(); window.MINE_MEMBER(); };
window.THEME_SET = function () { window.THEME_CLOSE(); window.SET_DOC(); };

function thmHead(t) {
  if (t >= 2) return '当前 SVIP · 三套主题都可预览、可切换';
  if (t >= 1) return '当前 VIP · 可切换普通与 VIP，SVIP 仅预览';
  return '普通用户 · 三套都能预览，开通会员后才能切换';
}

window.THEME_DRAW = function () {
  window.THEME_CLOSE();
  var t = thmTier(), k = THM.k, cur = themeSkin();
  var need = thmNeed(k), canUse = t >= need;

  var opts = '';
  THM_DEF.forEach(function (o) {
    var st, cls = '';
    if (o.k === cur) { st = '使用中'; cls = ' on'; }
    else if (t >= o.need) { st = '可切换'; cls = ' can'; }
    else { st = o.need >= 2 ? 'SVIP 专享' : 'VIP 专享'; cls = ' lock'; }
    if (o.k === k) cls += ' sel';
    opts += '<button class="thm-opt t-' + o.k + cls + '" onclick="THEME_OPEN(\'' + o.k + '\')">' +
      '<span class="thm-sw"><i></i><i></i><i></i></span>' +
      '<b>' + o.n + '</b><small>' + st + '</small></button>';
  });

  var cap = '';
  THM_DEF.forEach(function (o) { if (o.k === k) cap = o.s; });

  var pv = '<div class="thm-pv t-' + k + '">' +
    '<div class="thm-phone">' +
    '<span class="thm-notch"></span>' +
    '<span class="thm-srow"></span>' +
    '<div class="thm-scard-lg"><span></span><span></span><em></em></div>' +
    '<div class="thm-scard"><span></span><span></span></div>' +
    '<div class="thm-scard"><span></span></div>' +
    '<div class="thm-tb"><i class="on"></i><i></i><i></i><i></i><i></i></div>' +
    '</div><div class="thm-cap">' + cap + '</div></div>';

  var btn = '', note = '';
  if (k === cur) {
    btn = '<button class="thm-ok off" disabled>当前正在使用</button>';
  } else if (canUse) {
    btn = '<button class="thm-ok" onclick="THEME_APPLY()">使用这套主题</button>';
  } else {
    btn = '<button class="thm-ok lock" onclick="THEME_UP()">升级会员解锁</button>';
    note = '<div class="thm-note">' + (need >= 2 ? 'SVIP 皮肤需要 SVIP 会员' : 'VIP 皮肤需要 VIP 会员') +
      ' · 现在可以先看效果</div>';
  }

  var d = document.createElement('div');
  d.id = 'thmOv';
  d.innerHTML = '<i class="thm-mask" onclick="THEME_CLOSE()"></i>' +
    '<div class="thm-sheet">' +
    '<span class="thm-grip"></span>' +
    '<div class="thm-hd"><b>切换主题</b>' +
    '<button onclick="THEME_CLOSE()" aria-label="关闭">✕</button></div>' +
    '<div class="thm-sub">' + thmHead(t) + '</div>' +
    '<div class="thm-opts">' + opts + '</div>' +
    pv + note +
    '<div class="thm-ft">' + btn +
    '<button class="thm-set" onclick="THEME_SET()">设置与数据 ›</button></div>' +
    '</div>';
  document.body.appendChild(d);
};

window.SET_DOC = function () {
    state.fromMine = true;
    state.tab = 'mine'; state.tool = 'setting';
    render(); window.scrollTo(0, 0);
  };

  window.MINE_MEMBER = function () {
    state.fromMine = true;
    state.tab = 'mine'; state.tool = 'member';
    render(); window.scrollTo(0, 0);
  };

  window.MINE_MSG = function () {
    state.fromMine = true;
    try { localStorage.setItem(MSG_READ_KEY, '1'); } catch (e) { }
    state.tab = 'mine'; state.tool = 'msg';
    render(); window.scrollTo(0, 0);
  };

  // ---- 联系客服（内容来自后台 config.service）
  function svcEsc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  window.SVC_COPY = function (v, e) {
    if (e && e.stopPropagation) e.stopPropagation();
    var done = function () { toast('已复制客服微信'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(v).then(done, function () { toast('复制失败，长按号码手动复制'); });
    } else {
      toast('这台设备不支持一键复制');
    }
  };
  window.MINE_SERVICE = function () {
    var s = (CFG && CFG.service) || {};
    if (s.on === false) return toast('后台还没开启客服入口');
    var name = s.title || '小彩主 · 客服';
    var wx = String(s.wechat || '').trim();
    var tel = String(s.phone || '').trim();
    var hours = String(s.hours || '').trim() || '每天 9:00 – 21:00';
    var qr = String(s.qr || '').trim();
    var tips = String(s.tips || '').trim() ||
      '选号、走势图、工具箱、拍票核对、会员权益都可以问；不荐号、不代购、不兑奖、不收费。';

    var h = '';
    h += '<div class="svc-hd"><span class="svc-ava">' + MI.svc + '</span>' +
      '<div class="svc-tx"><b>' + svcEsc(name) + '</b><i>点下面任一方式联系，人工回复</i></div>' +
      '<em class="svc-on">在线</em></div>';
    h += '<div class="svc-list">';
    if (wx) {
      h += '<div class="svc-r"><span class="svc-l">客服微信</span>' +
        '<span class="svc-v">' + svcEsc(wx) + '</span>' +
        '<button class="svc-b" onclick="SVC_COPY(\'' + svcEsc(wx) + '\',event)">复制</button></div>';
    }
    if (tel) {
      h += '<div class="svc-r"><span class="svc-l">客服电话</span>' +
        '<a class="svc-v link" href="tel:' + svcEsc(tel).replace(/[^0-9+\-]/g, '') + '">' + svcEsc(tel) + '</a>' +
        '<span class="svc-b off">点击拨打</span></div>';
    }
    h += '<div class="svc-r"><span class="svc-l">在线时间</span>' +
      '<span class="svc-v">' + svcEsc(hours) + '</span></div>';
    h += '</div>';

    h += '<div class="svc-qr' + (qr ? '' : ' empty') + '">' +
      (qr ? '<img src="' + svcEsc(qr) + '?v=509" alt="客服二维码">' : '<i class="svc-qr-x">＋</i>') +
      '<span>' + (qr ? '微信扫码添加客服' : '二维码待后台配置') + '</span></div>';

    h += '<div class="svc-tip">' + svcEsc(tips) + '</div>';
    h += '<div class="svc-note">本机模式：客服只做使用答疑，不涉及投注、代购与兑奖。</div>';

    cmSheet('<div class="cm-sheet svc-sheet"><div class="cm-sh"><b>联系客服</b>' +
      '<button class="cm-x" onclick="CM_CLOSE()">×</button></div>' +
      '<div class="cm-sb">' + h + '</div></div>');
  };

  window.MINE_FAV = function () {
    state.fromMine = true;
    state.tab = 'mine'; state.tool = 'fav';
    render(); window.scrollTo(0, 0);
  };

  function countHit(noteReds, drawReds) {
    var c = 0;
    for (var i = 0; i < 6; i++) if (drawReds.indexOf(noteReds[i]) >= 0) c++;
    return c;
  }

  function acOf(reds) {
    var s = [];
    for (var i = 0; i < 6; i++) for (var j = i + 1; j < 6; j++) s.push(Math.abs(reds[i] - reds[j]));
    var uniq = {};
    s.forEach(function (x) { uniq[x] = 1; });
    return Object.keys(uniq).length - 5;
  }

  function shapeBars() {
    var st = D.stats;
    var total = st.total;
    var oddTop = Object.keys(st.oddPat).sort(function (a, b) { return st.oddPat[b] - st.oddPat[a]; }).slice(0, 4);
    var zoneTop = Object.keys(st.zonePat).sort(function (a, b) { return st.zonePat[b] - st.zonePat[a]; }).slice(0, 4);
    var seqTop = Object.keys(st.seqHist).sort(function (a, b) { return st.seqHist[b] - st.seqHist[a]; }).slice(0, 3);
    var h = '';
    h += '<div class="card-h"><h3>奇偶比</h3><span class="sub">全 ' + total + ' 期</span></div>';
    oddTop.forEach(function (k) {
      h += barRow(k, st.oddPat[k], total, false);
    });
    h += '<div class="sec-title" style="margin:14px 0 8px">三区比（1-11 / 12-22 / 23-33）</div>';
    zoneTop.forEach(function (k) {
      h += barRow(k, st.zonePat[k], total, false);
    });
    h += '<div class="sec-title" style="margin:14px 0 8px">其他指标</div>';
    h += '<div class="chips">' +
      '<span class="chip">重号均值 ' + st.heavyAvg + '</span>' +
      '<span class="chip">邻号均值 ' + st.adjAvg + '</span>' +
      seqTop.map(function (k) { return '<span class="chip">连号 ' + k + ' 组 · ' + pct(st.seqHist[k] / total) + '</span>'; }).join('') +
      '</div>';
    return h;
  }

  function barRow(label, v, total, blue) {
    var p = v / total;
    return '<div class="bar-row"><span class="bar-l">' + label + '</span>' +
      '<div class="bar-track"><div class="bar-fill' + (blue ? ' blue' : '') + '" style="width:' + Math.max(2, p * 100) + '%"></div></div>' +
      '<span class="bar-v' + (p > .5 ? ' hi' : '') + '">' + pct(p) + '</span></div>';
  }

  // ------------------------------------------------ 本期页
  // 主推卡 + 两张分析卡（原首页内容，现只在「推荐」页展示）
  function analysisCards() {
    var f = D.forecast, t = D.txt || {}, h = '';
    var top = (t.notesTable || []).slice().sort(function (a, b) { return b.score - a.score; })[0];
    if (top) {
      var bm = (t.blueMap || {})[top.seq] || {};
      h += '<div class="promo">' +
        '<div class="promo-tag">本期主推 · 分数最高一注</div>' +
        '<h3>第 ' + (f ? f.period : '') + ' 期 · 10 注</h3>' +
        '<div class="pballs">' + top.reds.map(function (n) { return ball(n, false, 'sm'); }).join('') +
        '<span class="bl"></span>' + ball(bm.blue ? parseInt(bm.blue, 10) : 0, true, 'sm') + '</div>' +
        '<div class="hint" style="margin-top:9px">分数 ' + top.score.toFixed(4) + ' · 和值 ' + top.sum +
        ' · 跨度 ' + top.span + ' · AC ' + top.ac + '</div>' +
        '<span class="go" onclick="GO(\'rec\')">查看全部 10 注 ›</span></div>';
    }

    h += '<div class="duo">';
    h += '<div class="card"><div class="card-h"><h3>AI 预测 · 前 5</h3></div>';
    var tv = (t.top10 || []).map(function (o) { return o.score; });
    var tmax = tv.length ? Math.max.apply(null, tv) : 1, tmin = tv.length ? Math.min.apply(null, tv) : 0;
    (t.top10 || []).slice(0, 5).forEach(function (o) {
      var w = tmax === tmin ? 1 : (o.score - tmin) / (tmax - tmin);
      h += '<div class="mbar"><span class="mn">' + pad(o.num) + '</span>' +
        '<span class="mt"><i style="width:' + (30 + w * 70).toFixed(0) + '%"></i></span>' +
        '<span class="mv">' + (o.score * 100).toFixed(2) + '</span></div>';
    });
    h += '<div class="hint" style="margin-top:6px">均匀基线 18.18%</div></div>';

    h += '<div class="card"><div class="card-h"><h3>历史形态</h3></div>';
    var st = D.stats, total = st.total;
    var oddTop = Object.keys(st.oddPat).sort(function (a, b) { return st.oddPat[b] - st.oddPat[a]; }).slice(0, 3);
    oddTop.forEach(function (k) {
      h += '<div class="mbar"><span class="mn">' + k + '</span>' +
        '<span class="mt"><i style="width:' + (st.oddPat[k] / total * 100 * 2.2).toFixed(0) + '%"></i></span>' +
        '<span class="mv">' + pct(st.oddPat[k] / total) + '</span></div>';
    });
    h += '<div class="hint" style="margin-top:6px">重号均值 ' + st.heavyAvg + ' · 邻号 ' + st.adjAvg + '</div></div>';
    h += '</div>';
    return h;
  }

  function viewNotes() {
    var f = D.forecast, t = D.txt;
    if (!f) return '<div class="loading">暂无本期数据</div>';
    var notes = (t.notesTable && t.notesTable.length) ? t.notesTable : null;
    var map = t.blueMap || {};

    var html = '';
    // 2026-11-29 去掉顶部这行「第 … 期 · … 开奖 · 固定 10 注」：下面这张卡里期号、注数已经写明
    html += '<div class="hero" style="padding:14px;margin-top:2px">' +
      '<div class="hero-top" style="margin-bottom:10px"><div>' +
      '<div class="hero-issue" style="font-size:22px">第 ' + f.period + ' 期<span>10 注</span></div>' +
      '<div class="hint" style="margin-top:4px">基于 ' + f.basedOn + ' 期 · 生成于 ' + (f.ts || '').slice(5, 16) + '</div>' +
      '</div><span class="hero-tag" style="background:rgba(47,111,237,.14);color:#2359c8;border-color:rgba(47,111,237,.3)">候选</span></div>' +
      '<div class="chips">' + (f.blueCandidates || []).map(function (b) {
        return '<span class="chip blue">蓝 ' + b + '</span>';
      }).join('') + '</div></div>';

    // 10 注
    html += '<div class="sec-title">本期 10 注 · 注↔蓝球配对</div>';
    var rows = notes || (f.notes || []).map(function (n, i) {
      return { seq: i + 1, reds: n, score: (f.noteScores || [])[i] || 0, sum: n.reduce(function (a, b) { return a + b; }, 0), span: n[5] - n[0], ac: acOf(n), abcd: '' };
    });
    // 后台人工改过号时没有模型分：这一列直接不显示，避免出现一排 0.0000
    var hasScore = !!(f.noteScores && f.noteScores.length === rows.length);
    var scores = rows.map(function (r) { return r.score; });
    var maxS = Math.max.apply(null, scores), minS = Math.min.apply(null, scores);
    rows.forEach(function (r) {
      var bm = map[r.seq] || {};
      var w = maxS === minS ? 1 : (r.score - minS) / (maxS - minS);
      html += '<div class="note">' +
        (hasScore && bm.note ? '<span class="badge' + (bm.note.indexOf('优先') < 0 ? ' alt' : '') + '">' + bm.note + '</span>' : '') +
        '<div class="idx">' + pad(r.seq) + '</div>' +
        '<div class="bwrap">' +
        r.reds.map(function (n) { return ball(n, false, 'sm'); }).join('') +
        '<span class="bl"></span>' +
        ball(bm.blue ? parseInt(bm.blue, 10) : 0, true, 'sm') +
        '</div>' +
        (hasScore ? '<div style="flex:0 0 34px;text-align:right">' +
          '<div style="height:3px;border-radius:2px;background:rgba(17,24,39,.07);overflow:hidden">' +
          '<div style="height:100%;width:' + (18 + w * 82) + '%;background:linear-gradient(90deg,rgba(229,72,77,.5),rgba(229,72,77,.9))"></div></div>' +
          '<div class="mono" style="font-size:calc(10px * var(--fss));color:var(--dim2);margin-top:3px">' + r.score.toFixed(4) + '</div>' +
          '</div>' : '') +
        '</div>';
    });
    if (t.blueCover) html += '<div class="hint" style="margin-top:4px">' + t.blueCover + '</div>';

    // 10 注列表下方的次选广告位（recBottom，默认关闭，后台打开即生效）
    html += adBanner('recBottom');

    // 主推 + 分析两卡（从首页移到推荐页）
    html += '<div class="sec-title">主推与分析</div>';
    html += analysisCards();

    // 概率榜
    html += '<div class="sec-title">AI 预测 · 红球概率</div><div class="card">';
    var tv = (t.top10 || []).map(function (o) { return o.score; });
    var tmax = Math.max.apply(null, tv), tmin = Math.min.apply(null, tv);
    var aiT = aiTier();
    (t.top10 || []).forEach(function (o, i) {
      if (aiT < 1 && i >= 5) return;
      var w = tmax === tmin ? 1 : (o.score - tmin) / (tmax - tmin);
      html += '<div class="bar-row"><span class="bar-l">' + pad(o.num) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + (38 + w * 62).toFixed(1) + '%"></div></div>' +
        '<span class="bar-v' + (i < 3 ? ' hi' : '') + '">' + (o.score * 100).toFixed(2) + '%</span></div>';
    });
    html += '<div class="legend"><span><i style="background:var(--red)"></i>模型边际概率（含 V3 乘子）</span><span>均匀基线 18.18%</span></div>' +
      '<div class="hint" style="margin-top:6px">由本地规则引擎逐期计算，非真人荐号；概率是模型打分，不等于中奖率。</div>' +
      (aiT < 1 ? '<div class="ai-lock"><b>后 5 个号与逐注模型分已锁定</b>' +
        '<span>会员可看全部 10 个号概率，以及 10 注逐注分数与注↔蓝球配对说明。</span>' +
        '<button onclick="GO(\'member\')">开通看全部</button></div>' : '') + '</div>';

    // V3 审计
    if (f.v3 && aiT < 1) {
      html += '<div class="card"><div class="card-h"><h3>V3 尾路审计</h3><span class="sub">会员权益</span></div>' +
        '<div class="ai-lock"><b>上期三路 A/B/C、触发路、必含路、冷区杀号</b>' +
        '<span>这套审计过程只对会员开放，开通后和 10 注一起对照看。</span>' +
        '<button onclick="GO(\'member\')">开通查看</button></div></div>';
    } else if (f.v3) {
      html += '<div class="card"><div class="card-h"><h3>V3 尾路审计</h3><span class="sub">' + (f.basedOn || '') + ' 期 → ' + f.period + '</span></div>' +
        '<div class="chips">' +
        '<span class="chip">上期三路 A/B/C = ' + (f.v3.abc || '-') + '</span>' +
        ((f.v3.trig || []).map(function (x) { return '<span class="chip gold">触发 ' + x + '</span>'; }).join('')) +
        ((f.v3.must || []).map(function (x) { return '<span class="chip on">必含 ' + x + ' 路</span>'; }).join('')) +
        ((f.v3.cold || []).length ? '<span class="chip">冷区杀 ' + f.v3.cold.join(' ') + '</span>' : '<span class="chip">冷区杀号 无</span>') +
        '</div>' +
        (t.shape ? '<div class="hint" style="margin-top:9px">10 注三路形态：' + t.shape + '</div>' : '') +
        (t.postFilter ? '<div class="hint">硬过滤：' + t.postFilter + '</div>' : '') +
        '</div>';
    }

    // 综合优先推荐
    if (t.combined && t.combined.length) {
      html += '<div class="card"><div class="card-h"><h3>综合优先推荐</h3><span class="sub">组对 ×3 加权</span></div>' +
        '<table class="tbl"><thead><tr><th>号</th><th>综合率</th><th>组对</th><th>同路斜位</th><th>跨路斜位</th></tr></thead><tbody>';
      t.combined.slice(0, aiT < 1 ? 3 : 8).forEach(function (o, i) {
        html += '<tr><td><span class="ball xs" style="display:inline-grid;vertical-align:middle;width:22px;height:22px;font-size:calc(10px * var(--fss))">' + pad(o.num) + '</span>' +
          ' <span style="color:var(--dim);font-size:calc(10px * var(--fss));margin-left:4px">#' + (i + 1) + '</span></td>' +
          '<td class="hi">' + o.rate + '</td><td>' + o.pair + '</td><td>' + o.same + '</td><td>' + o.cross + '</td></tr>';
      });
      html += '</tbody></table>' +
        (aiT < 1 ? '<div class="ai-lock"><b>后 5 条综合推荐已锁定</b><span>会员看完整 8 条与三套加权明细。</span>' +
          '<button onclick="GO(\'member\')">开通查看</button></div>' : '') +
        '<div class="hint" style="margin-top:8px">三套推荐合并排序，样本 N=1283。仅作历史共现统计，不构成投注建议。</div></div>';
    }

    // 奖级口径
    if (t.awardNote && t.awardNote.length) {
      html += '<div class="card"><div class="card-h"><h3>当期奖级口径</h3></div>';
      t.awardNote.forEach(function (l) {
        var p = l.split('：');
        html += '<div style="display:flex;gap:8px;font-size:calc(11px * var(--fss));padding:5px 0;border-bottom:1px solid rgba(17,24,39,.045)">' +
          '<span style="color:var(--dim);flex:0 0 76px">' + p[0] + '</span>' +
          '<span style="color:var(--txt);flex:1">' + (p.slice(1).join('：') || '') + '</span></div>';
      });
      html += '</div>';
    }

    if (t.cold) html += '<div class="hint" style="padding:0 4px 10px">' + t.cold + '</div>';
    html += '<div class="disclaim">号码由本地规则引擎生成，仅作数据研究记录；彩票为随机游戏，任何规律都不能提升单注中奖概率，请理性看待。</div>';
    return html;
  }

  // ------------------------------------------------ 走势页
  function viewTrend() {
    var tpGi = (window.GROW_INFO ? window.GROW_INFO() : null) || {};
    var tpTier = Number(tpGi.vip || 0) || (vipActive() ? 1 : 0);
    var tpMax = tpTier >= 2 ? 1000 : (tpTier === 1 ? 500 : 100);
    state.trendMax = tpMax;
    if (state.trendN > tpMax) state.trendN = tpMax;
    // v1472：顶部那排走势切换 pill 去掉，各走势改从目录卡片进入
    var h = '';

    // v1444：300/500/1000 收进「更多期数」下拉，面板右上角标会员
    var tpSel = [300, 500, 1000].indexOf(state.trendN) >= 0;
    h += '<div class="trend-tools tp-row" style="margin-bottom:8px;flex-wrap:wrap"><span class="tt-lab">期数</span>' +
      [30, 50, 100].map(function (n) {
        return '<button class="pill' + (state.trendN === n ? ' on' : '') +
          '" data-n="' + n + '">近 ' + n + ' 期</button>';
      }).join('') +
      '<div class="tpdropw">' +
      '<button class="pill tpdrop-b' + (tpSel ? ' on' : '') + '" onclick="TB_TP_TOGGLE(event)">' +
      (tpSel ? '近 ' + state.trendN + ' 期' : '更多期数') +
      '<svg class="tpdrop-i" viewBox="0 0 24 24"><path d="M8 11l4 4 4-4"/></svg></button>' +
      '<div class="tpdrop" id="tpDrop">' +
      '<div class="tpdrop-h"><span>更多期数</span><i class="tpdrop-lk">会员</i></div>' +
      [300, 500, 1000].map(function (n) {
        return '<button class="tpdrop-o' + (state.trendN === n ? ' on' : '') +
          '" data-n="' + n + '">近 ' + n + ' 期</button>';
      }).join('') +
      '</div></div></div>';
    if (tpSel && state.trendN > tpMax) { /* 会员档位由点击时的拦截逻辑处理 */ }

    if (state.trendMode === 'base') {
      h += trendBase();
    } else if (state.trendMode === 'blue') {
      h += trendBlue();
    } else if (state.trendMode === 'red') {
      h += trendRed();
    } else if (state.trendMode === 'odd') {
      h += trendOdd();
    } else if (state.trendMode === 'big') {
      h += trendBig();
    } else if (state.trendMode === 'cons') {
      h += trendSeq('cons');
    } else if (state.trendMode === 'rep') {
      h += trendSeq('rep');
    } else if (state.trendMode === 'blue') {    } else if (state.trendMode === 'miss') {
      h += missView();
    } else {
      h += '<div class="card">' + distView() + '</div>';
    }
    return h;
  }

  // ---------------------------------------------- v1453：蓝球走势（照参考页版式）
  // 一张横滑宽表：一/二/三/四区（01-04…13-16 各号遗漏 + 命中画球连线）
  //             大小 / 奇偶 / 012路 / 冷热 / 四区走势 / 振幅 / 尾数 / 尾数走势（00-09）
  var TBZ_CW = 26;    // 号列、尾数走势列
  var TBZ_AW = 28;    // 大小、奇偶、四区走势列
  var TBZ_RW = 26;    // 012 路列
  var TBZ_ZW = 30;    // 冷热列
  var TBZ_AMW = 36;   // 振幅
  var TBZ_EW = 34;    // 尾数
  function tbBlueZone(b) { return b <= 4 ? 0 : (b <= 8 ? 1 : (b <= 12 ? 2 : 3)); }
  function tbBlueData() {
    var all = D.all, N = all.length, i, k, b;
    var n = Math.min(state.trendN, state.trendShow || TREND_WIN);
    var start = Math.max(0, N - n);
    var lastK = [], lastZ = [], lastW = [], lastR = [];
    for (k = 0; k <= 16; k++) lastK[k] = -1;
    for (k = 0; k < 4; k++) lastZ[k] = -1;
    for (k = 0; k < 10; k++) lastW[k] = -1;
    for (k = 0; k < 3; k++) lastR[k] = -1;
    var out = [];
    for (i = 0; i < N; i++) {
      b = all[i][3];
      var z = tbBlueZone(b), w = b % 10, r = b % 3;
      if (i >= start) {
        var mo = [], zo = [], wo = [], ro = [];
        for (k = 1; k <= 16; k++) mo[k] = i - lastK[k] - 1;
        for (k = 0; k < 4; k++) zo[k] = i - lastZ[k] - 1;
        for (k = 0; k < 10; k++) wo[k] = i - lastW[k] - 1;
        for (k = 0; k < 3; k++) ro[k] = i - lastR[k] - 1;
        out.push({
          d: all[i], b: b, z: z, w: w, r: r,
          mo: mo, zo: zo, wo: wo, ro: ro,
          amp: i > 0 ? Math.abs(b - all[i - 1][3]) : '',
          hot: (i - lastK[b] - 1) <= 8
        });
      }
      lastK[b] = i; lastZ[z] = i; lastW[w] = i; lastR[r] = i;
    }
    return out;
  }
  function trendBlue() {
    var rows = tbBlueData(), n = rows.length, i, k;
    var W = 16 * TBZ_CW + 4 * TBZ_AW + 3 * TBZ_RW + 2 * TBZ_ZW + 4 * TBZ_AW + TBZ_AMW + TBZ_EW + 10 * TBZ_CW;
    var FW = TB_LW + TB_WW;
    var cg = new Array(17).join('<col style="width:' + TBZ_CW + 'px">') +
      new Array(5).join('<col style="width:' + TBZ_AW + 'px">') +
      new Array(4).join('<col style="width:' + TBZ_RW + 'px">') +
      new Array(3).join('<col style="width:' + TBZ_ZW + 'px">') +
      new Array(5).join('<col style="width:' + TBZ_AW + 'px">') +
      '<col style="width:' + TBZ_AMW + 'px"><col style="width:' + TBZ_EW + 'px">' +
      new Array(11).join('<col style="width:' + TBZ_CW + 'px">');

    var htop = '<div class="gtbs"><div class="gtbi" style="width:' + W + 'px">' +
      '<table class="gtb gtbz" style="width:' + W + 'px"><colgroup>' + cg + '</colgroup><thead>' +
      '<tr class="gh">' +
      '<th class="g-h zline" colspan="4">一区</th><th class="g-h zline" colspan="4">二区</th>' +
      '<th class="g-h zline" colspan="4">三区</th><th class="g-h zline" colspan="4">四区</th>' +
      '<th class="g-h zline" colspan="2">大小</th><th class="g-h zline" colspan="2">奇偶</th>' +
      '<th class="g-h zline" colspan="3">012路</th><th class="g-h zline" colspan="2">冷热</th>' +
      '<th class="g-h zline" colspan="4">四区走势</th>' +
      '<th class="g-h" rowspan="2">振幅</th><th class="g-h zline" rowspan="2">尾数</th>' +
      '<th class="g-h" colspan="10">尾数走势</th></tr>' +
      '<tr class="gh2">';
    for (k = 1; k <= 16; k++) htop += '<th class="th-n' + (k % 4 === 0 ? ' zline' : '') + '">' + pad(k) + '</th>';
    htop += '<th class="th-p">大</th><th class="th-p zline">小</th>' +
      '<th class="th-p">奇</th><th class="th-p zline">偶</th>' +
      '<th class="th-p">0</th><th class="th-p">1</th><th class="th-p zline">2</th>' +
      '<th class="th-p">冷</th><th class="th-p zline">热</th>' +
      '<th class="th-p">一区</th><th class="th-p">二区</th><th class="th-p">三区</th><th class="th-p zline">四区</th>';
    for (k = 0; k < 10; k++) htop += '<th class="th-n">' + ('0' + k).slice(-2) + '</th>';
    htop += '</tr></thead><tbody>';

    var h = '', hf = '';
    for (i = n - 1; i >= 0; i--) {
      var o = rows[i], dd = o.d, b = o.b;
      var altc = ((n - 1 - i) % 2 ? ' class="alt"' : '');
      var wdn = wdOf(dd); if (wdn === 0) wdn = 7;
      hf += '<tr' + altc + ' data-ti="' + i + '"><td class="lh" data-td="' + i + '"><span class="iss">' + dd[0] + '</span></td>' +
        '<td class="lw"><span class="iss">' + wdn + '</span></td></tr>';
      h += '<tr' + altc + ' data-ti="' + i + '">';
      for (k = 1; k <= 16; k++) {
        var zc = ' zline';
        var cls = 'c bn' + (k % 4 === 0 ? zc : '');
        h += (b === k)
          ? '<td class="' + cls + '"><b class="ball blue">' + pad(k) + '</b></td>'
          : '<td class="' + cls + '"><i class="om ob">' + o.mo[k] + '</i></td>';
      }
      var big = b >= 9, odd = (b % 2 === 1);
      h += '<td class="tpt sg' + (big ? ' on big' : '') + '">' + (big ? '大' : '') + '</td>' +
        '<td class="tpt sg zline' + (big ? '' : ' on small') + '">' + (big ? '' : '小') + '</td>';
      h += '<td class="tpt sg' + (odd ? ' on odd' : '') + '">' + (odd ? '奇' : '') + '</td>' +
        '<td class="tpt sg zline' + (odd ? '' : ' on even') + '">' + (odd ? '' : '偶') + '</td>';
      for (k = 0; k < 3; k++) {
        h += '<td class="tpt rl' + (k === 2 ? ' zline' : '') + (o.r === k ? ' on' : '') + '">' + o.ro[k] + '</td>';
      }
      h += '<td class="tpt clz' + (o.hot ? '' : ' on') + '">' + (o.hot ? '' : '冷') + '</td>' +
        '<td class="tpt hhz zline' + (o.hot ? ' on' : '') + '">' + (o.hot ? '热' : '') + '</td>';
      for (k = 0; k < 4; k++) {
        var qc = 'c bq' + (k === 3 ? ' zline' : '');
        h += (o.z === k)
          ? '<td class="' + qc + '"><b class="ball blue">' + pad(b) + '</b></td>'
          : '<td class="' + qc + '"><i class="om ob">' + o.zo[k] + '</i></td>';
      }
      h += '<td class="tpt amp">' + (o.amp === '' ? '' : o.amp) + '</td>' +
        '<td class="tpt ew zline">' + o.w + '</td>';
      for (k = 0; k < 10; k++) {
        var wc = 'c bw';
        h += (o.w === k)
          ? '<td class="' + wc + '"><b class="ball blue">' + ('0' + k).slice(-2) + '</b></td>'
          : '<td class="' + wc + '"><i class="om ob">' + o.wo[k] + '</i></td>';
      }
      h += '</tr>';
    }

    // v1459：底部改成红球页那套 —— 统计四行内嵌主表 / 选号行与主表同列宽 / 6 钮工具条
    var sv = tbBSelData(), sumB = tbZSumRows(rows);
    var hfix = '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2" style="width:' + FW + 'px"><colgroup>' +
      '<col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px"></colgroup><thead>' +
      '<tr class="gh"><th class="h0" style="width:' + TB_LW + 'px;height:44px">期号</th>' +
      '<th class="h1" style="width:' + TB_WW + 'px;height:44px">星期</th></tr></thead>' +
      '<tbody>' + hf + sumB.l + '</tbody></table>' +
      (sv.fold ? '' : tbZSelLabels(FW, sv)) + '</div>';

    var out = '<div class="gtbsw">' + hfix + htop + h + sumB.h + '</tbody></table>' +
      (sv.fold ? '' : tbZSelGrid(W, sv)) + '</div></div></div>';
    out += tbZSelBar(sv);
    out += '<div class="legend">' +
      '<span><i style="background:var(--blue)"></i>蓝球开出</span>' +
      '<span>格内数字 = 连续未开出期数</span>' +
      '<span>蓝线 = 相邻两期同组连线</span>' +
      '<span>冷热按开出前遗漏 ≤ 8 期记热</span></div>';
    out += tbDockLine();
    out += trendMoreBar(n);
    return out;
  }

  // ---------------------------------------------- v1455：蓝球页底部（选号块 + 工具条 + 统计四行）
  function tbBlueStatsB(rows) {
    var n = rows.length, k, i, b, cnt = [], maxM = [], maxR = [], curM = [], curR = [];
    var ALL = (D && D.all && D.all.length) ? D.all : null;
    for (k = 1; k <= 16; k++) { cnt[k] = 0; maxM[k] = 0; maxR[k] = 0; curM[k] = 0; curR[k] = 0; }
    for (i = 0; i < n; i++) {
      b = rows[i].b;
      for (k = 1; k <= 16; k++) {
        if (k === b) {
          cnt[k]++;
          curR[k]++; if (curR[k] > maxR[k]) maxR[k] = curR[k];
          if (curM[k] > maxM[k]) maxM[k] = curM[k];
          curM[k] = 0;
        } else {
          curM[k]++; if (curM[k] > maxM[k]) maxM[k] = curM[k];
          curR[k] = 0;
        }
      }
    }
    var avg = [];
    if (ALL) {
      var bKeys = [], bk2;
      for (bk2 = 1; bk2 <= 16; bk2++) bKeys.push(bk2);
      var bHMx = tbHistMissMany(ALL, bKeys, function (d) { return [d[3]]; });
      for (k = 1; k <= 16; k++) { avg[k] = bHMx[k].avg; maxM[k] = bHMx[k].max; }
    } else {
      for (k = 1; k <= 16; k++) avg[k] = cnt[k] ? Math.round((n - cnt[k]) / cnt[k]) : n;
    }
    return { n: n, cnt: cnt, avg: avg, maxM: maxM, maxR: maxR };
  }
  function tbBSelData() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem('ssq_tpselb') || 'null'); } catch (e) { }
    if (!v || !v.rows || !v.rows.length) v = { act: 0, fold: 0, rows: [{ b: [] }, { b: [] }, { b: [] }] };
    v.rows.forEach(function (x) { if (!x.b) x.b = []; });
    if (v.act == null || v.act >= v.rows.length) v.act = 0;
    return v;
  }
  function tbBSelSave(v) { try { localStorage.setItem('ssq_tpselb', JSON.stringify(v)); } catch (e) { } }
  function tbBSelBlock() {
    var v = tbBSelData(), k, ri, row, h = '<div class="bsel" id="bsel">';
    v.rows.forEach(function (row0, ri0) {
      h += '<div class="bsr' + (ri0 === v.act ? ' act' : '') + '" data-bsr="' + ri0 + '">' +
        '<div class="bsr-l"><i class="bsr-o"></i><span>选号</span></div><div class="bsr-c">';
      for (k = 1; k <= 16; k++) {
        h += '<div class="bsr-cell' + (row0.b.indexOf(k) >= 0 ? ' on' : '') + '" data-bsn="' + k + '"><i>' + pad(k) + '</i></div>';
      }
      h += '</div></div>';
    });
    return h + '</div>';
  }
  function tbBSelBar() {
    var v = tbBSelData();
    return '<div class="bsbar">' +
      '<button onclick="TBBS_ADD()">添加预选</button>' +
      '<button onclick="TBBS_DEL()">删除</button>' +
      '<button onclick="TBBS_UP()">上移</button>' +
      '<button onclick="TBBS_DOWN()">下移</button>' +
      '<button onclick="TBBS_CLR()">清空</button>' +
      '<button onclick="TBBS_FOLD()">' + (v.fold ? '展开' : '收起') + '</button>' +
      '</div>';
  }
  function tbBlueSum(rows) {
    var st = tbBlueStatsB(rows), k, q, h;
    var cg = '<colgroup><col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px">';
    for (k = 1; k <= 16; k++) cg += '<col>';
    cg += '</colgroup>';
    h = '<div class="bsumwrap"><table class="gtb gtb6">' + cg + '<thead>' +
      '<tr class="gh"><th class="gt6k" rowspan="2">-</th><th class="gt6w" rowspan="2">星期</th>' +
      '<th class="g-h zline" colspan="4">一区</th><th class="g-h zline" colspan="4">二区</th>' +
      '<th class="g-h zline" colspan="4">三区</th><th class="g-h" colspan="4">四区</th></tr>' +
      '<tr class="gh2">';
    for (k = 1; k <= 16; k++) h += '<th class="th-n' + (k % 4 === 0 ? ' zline' : '') + '">' + pad(k) + '</th>';
    h += '</tr></thead><tbody>';
    var lbl = ['出现次数', '平均遗漏', '最大遗漏', '最大连出'],
      vv = [st.cnt, st.avg, st.maxM, st.maxR], cc = ['k1', 'k2', 'k3', 'k4'];
    for (q = 0; q < 4; q++) {
      h += '<tr class="gt6r ' + cc[q] + '"><td class="gt6k">' + lbl[q] + '</td><td class="gt6w">-</td>';
      for (k = 1; k <= 16; k++) h += '<td class="c sum6' + (k % 4 === 0 ? ' zline' : '') + '">' + vv[q][k] + '</td>';
      h += '</tr>';
    }
    return h + '</tbody></table></div>';
  }
  function tbBlueBottom(rows) {
    var v = tbBSelData();
    return '<div class="bbot' + (v.fold ? ' fold' : '') + '">' + tbBSelBlock() + tbBSelBar() + tbBlueSum(rows) + '</div>';
  }
  window.TBBS_ADD = function () {
    var v = tbBSelData();
    if (v.rows.length >= TBPS_MAX) { toast('最多 ' + TBPS_MAX + ' 行预选'); return; }
    v.rows.push({ b: [] }); v.act = v.rows.length - 1; tbBSelSave(v); tbBRe();
  };
  window.TBBS_DEL = function () {
    var v = tbBSelData();
    if (v.rows.length <= 1) { toast('至少留 1 行预选'); return; }
    v.rows.splice(v.act, 1);
    if (v.act >= v.rows.length) v.act = v.rows.length - 1;
    tbBSelSave(v); tbBRe();
  };
  window.TBBS_UP = function () {
    var v = tbBSelData();
    if (v.act <= 0) { toast('已经在最上面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act - 1; v.rows.splice(v.act, 0, t); tbBSelSave(v); tbBRe();
  };
  window.TBBS_DOWN = function () {
    var v = tbBSelData();
    if (v.act >= v.rows.length - 1) { toast('已经在最下面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act + 1; v.rows.splice(v.act, 0, t); tbBSelSave(v); tbBRe();
  };
  window.TBBS_CLR = function () {
    var v = tbBSelData();
    v.rows[v.act].b = []; tbBSelSave(v); tbBRe();
    toast('已清空当前选号行');
  };
  window.TBBS_FOLD = function () {
    var v = tbBSelData();
    v.fold = v.fold ? 0 : 1; tbBSelSave(v); tbBRe();
  };
  function tbBRe() {
    var gs = document.querySelector('#view .gtbs');
    var sl = gs ? gs.scrollLeft : 0, sy = window.scrollY || 0;
    render();
    var g2 = document.querySelector('#view .gtbs');
    if (g2) g2.scrollLeft = sl;
    try { window.scrollTo(0, sy); } catch (e) { }
  }

  // ---------------------------------------------- v1459：蓝球页底部（与红球页版式对齐）
  // 统计四行内嵌主表末尾，16 个号列照主表 26px，其余 25 列用一个 colspan 铺平
  var TBZ_REST = 25;
  function tbZSumRows(rows) {
    var st = tbBlueStatsB(rows), h = '', hl = '';
    var defs = [['出现次数', st.cnt], ['平均遗漏', st.avg], ['最大遗漏', st.maxM], ['最大连出', st.maxR]];
    defs.forEach(function (d, si) {
      h += '<tr class="sumr' + (si % 2 ? ' alt' : '') + '">';
      for (var k = 1; k <= 16; k++) h += '<td class="c sum' + (k % 4 === 0 ? ' zline' : '') + '">' + d[1][k] + '</td>';
      h += '<td class="st sum" colspan="' + TBZ_REST + '"></td></tr>';
      hl += '<tr class="suml"><td class="summ" colspan="2">' + d[0] + '</td></tr>';
    });
    return { h: h, l: hl };
  }
  function tbZSelGrid(W, v) {
    v = v || tbBSelData();
    var out = '<table class="gtb gtb8 gtbb" style="width:' + W + 'px"><colgroup>' +
      new Array(17).join('<col style="width:' + TBZ_CW + 'px">') +
      new Array(5).join('<col style="width:' + TBZ_AW + 'px">') +
      new Array(4).join('<col style="width:' + TBZ_RW + 'px">') +
      new Array(3).join('<col style="width:' + TBZ_ZW + 'px">') +
      new Array(5).join('<col style="width:' + TBZ_AW + 'px">') +
      '<col style="width:' + TBZ_AMW + 'px"><col style="width:' + TBZ_EW + 'px">' +
      new Array(11).join('<col style="width:' + TBZ_CW + 'px">') +
      '</colgroup><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="rpr' + (ri === v.act ? ' act' : '') + '" data-bsr="' + ri + '">';
      for (var k = 1; k <= 16; k++) {
        out += '<td class="rpc' + (k % 4 === 0 ? ' zline' : '') + (row.b.indexOf(k) >= 0 ? ' on' : '') +
          '" data-bsn="' + k + '"><i>' + pad(k) + '</i></td>';
      }
      out += '<td class="rpsp" colspan="' + TBZ_REST + '"></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function tbZSelLabels(FW, v) {
    v = v || tbBSelData();
    var out = '<table class="gtb gtb2 gtb9 gtbb" style="width:' + FW + 'px"><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="rpr' + (ri === v.act ? ' act' : '') + '" data-bsr="' + ri + '">' +
        '<td class="rplb" colspan="2"><i class="rpo"></i><span>选号</span></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function tbZSelBar(v) {
    v = v || tbBSelData();
    return '<div class="bsbar rsbar">' +
      '<button onclick="TBBS_ADD()">添加预选</button>' +
      '<button onclick="TBBS_DEL()">删除</button>' +
      '<button onclick="TBBS_UP()">上移</button>' +
      '<button onclick="TBBS_DOWN()">下移</button>' +
      '<button onclick="TBBS_CLR()">清空</button>' +
      '<button onclick="TBBS_FOLD()">' + (v.fold ? '展开' : '收起') + '</button>' +
      '</div>';
  }

  // v1453：蓝球走势的三组折线（号列 / 四区走势 / 尾数走势）
  function tbBlueLines() {
    var tb = document.querySelector('#view .gtbs .gtb');
    if (!tb || !tb.parentNode) return;
    var rows = tb.querySelectorAll('tbody tr');
    if (rows.length < 2) return;
    // v1456：只在蓝球走势表里接管折线层。基本走势/红球走势没有 td.bn，
    //        若在这里无条件删 svg，会把 tbDrawLines 刚画好的蓝球折线一起删掉。
    if (!rows[0].querySelector('td.bn') && !rows[1].querySelector('td.bn')) return;
    var wrap = tb.parentNode;
    var old = wrap.querySelector('svg.gtbl');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = wrap.getBoundingClientRect();
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'gtbl');
    svg.setAttribute('width', box.width);
    svg.setAttribute('height', box.height);
    svg.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:4';
    ['bn', 'bq', 'bw'].forEach(function (cls) {
      var pts = [], i, bl, rc;
      for (i = 0; i < rows.length; i++) {
        bl = rows[i].querySelector('td.' + cls + ' .ball.blue');
        if (!bl) { pts.push(null); continue; }
        rc = bl.getBoundingClientRect();
        pts.push({ x: rc.left - box.left + rc.width / 2, y: rc.top - box.top + rc.height / 2 });
      }
      for (i = 0; i < pts.length - 1; i++) {
        if (!pts[i] || !pts[i + 1]) continue;
        var ln = document.createElementNS(NS, 'line');
        ln.setAttribute('x1', pts[i].x.toFixed(1));
        ln.setAttribute('y1', pts[i].y.toFixed(1));
        ln.setAttribute('x2', pts[i + 1].x.toFixed(1));
        ln.setAttribute('y2', pts[i + 1].y.toFixed(1));
        svg.appendChild(ln);
      }
    });
    wrap.appendChild(svg);
  }

  // ---------------------------------------------- v1473：和值页底部（四行统计 + 选号行 + 六钮）
  function smStatCol(c) { return (c >= 3 && c <= 16) || (c >= 19 && c <= 28); }
  function smHitCols(d) {
    var s = dSum(d), o = [];
    o.push(3 + sumBinIdx(s));
    o.push(s % 2 ? 15 : 16);
    o.push(19 + (s % 10));
    return o;
  }
  function smSumRows(rows, n, ALL) {
    var C = 29, cnt = [], maxM = [], maxR = [], curM = [], curR = [], avg = [], c, i, k;
    for (c = 0; c < C; c++) { cnt[c] = 0; maxM[c] = 0; maxR[c] = 0; curM[c] = 0; curR[c] = 0; }
    for (i = n - 1; i >= 0; i--) {
      var hs = smHitCols(rows[i]), hid = {};
      for (k = 0; k < hs.length; k++) hid[hs[k]] = 1;
      for (c = 0; c < C; c++) {
        if (!smStatCol(c)) continue;
        if (hid[c]) {
          cnt[c]++; curR[c]++; if (curR[c] > maxR[c]) maxR[c] = curR[c];
          if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curM[c] = 0;
        } else {
          curM[c]++; if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curR[c] = 0;
        }
      }
    }
    if (ALL && ALL.length) {
      var keys = [], hm;
      for (c = 0; c < C; c++) if (smStatCol(c)) keys.push(c);
      hm = tbHistMissMany(ALL, keys, smHitCols);
      for (c = 0; c < C; c++) if (smStatCol(c)) { avg[c] = hm[c].avg; maxM[c] = hm[c].max; }
    } else {
      for (c = 0; c < C; c++) if (smStatCol(c)) avg[c] = cnt[c] ? Math.floor((n - cnt[c]) / cnt[c] + 0.5) : n;
    }
    var defs = [['出现次数', cnt], ['平均遗漏', avg], ['最大遗漏', maxM], ['最大连出', maxR]];
    var h = '', hl = '';
    defs.forEach(function (d, si) {
      h += '<tr class="sumr' + (si % 2 ? ' alt' : '') + '">';
      for (var c2 = 0; c2 < 29; c2++) {
        if (!smStatCol(c2)) { h += '<td class="c sum stx"></td>'; continue; }
        var zl = (c2 === 3 || c2 === 15 || c2 === 19) ? ' zline' : '';
        h += '<td class="c sum sag' + zl + '">' + d[1][c2] + '</td>';
      }
      h += '</tr>';
      hl += '<tr class="suml"><td class="summ" colspan="2">' + d[0] + '</td></tr>';
    });
    return { h: h, l: hl };
  }
  // 选号：三行，可点区间 12 档 / 奇偶 2 项 / 和尾 10 档
  function smSelData() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem('ssq_tpselsum') || 'null'); } catch (e) { }
    if (!v || !v.rows || !v.rows.length) v = { act: 0, fold: 0, rows: [{ c: [] }, { c: [] }, { c: [] }] };
    v.rows.forEach(function (x) { if (!x.c) x.c = []; });
    if (v.act == null || v.act >= v.rows.length) v.act = 0;
    return v;
  }
  function smSelSave(v) { try { localStorage.setItem('ssq_tpselsum', JSON.stringify(v)); } catch (e) { } }
  function smSelName(c) {
    if (c >= 3 && c <= 14) return SUMMB[c - 3][0] + '-' + SUMMB[c - 3][1];
    if (c === 15) return '奇';
    if (c === 16) return '偶';
    if (c >= 19 && c <= 28) return String(c - 19);
    return '';
  }
  function smSelGrid(W, v) {
    v = v || smSelData();
    var out = '<table class="gtb gtbsms" style="width:' + W + 'px"><colgroup>' +
      '<col style="width:' + SMXW + 'px"><col style="width:' + SMXB + 'px">' +
      '<col style="width:' + SMVW + 'px">' +
      new Array(13).join('<col style="width:' + SMBW + 'px">') +
      '<col style="width:' + SMPW + 'px"><col style="width:' + SMPW + 'px">' +
      '<col style="width:' + SMAW + 'px"><col style="width:' + SMTW + 'px">' +
      new Array(11).join('<col style="width:' + SMDW + 'px">') + '</colgroup><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="smsr' + (ri === v.act ? ' act' : '') + '" data-smsr="' + ri + '">';
      out += '<td class="smsb" colspan="3"></td>';
      for (var c = 3; c < 29; c++) {
        if (!smStatCol(c)) { out += '<td class="smsb"></td>'; continue; }
        var zl = (c === 3 || c === 15 || c === 19) ? ' smz' : '';
        out += '<td class="smsc' + zl + (row.c.indexOf(c) >= 0 ? ' on' : '') + '" data-smc="' + c + '"><i>' +
          smSelName(c) + '</i></td>';
      }
      out += '</tr>';
    });
    return out + '</tbody></table>';
  }
  function smSelLabels(FW, v) {
    v = v || smSelData();
    var out = '<table class="gtb gtb2 gtbsml" style="width:' + FW + 'px"><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="smsl' + (ri === v.act ? ' act' : '') + '" data-smsr="' + ri + '">' +
        '<td class="smlb" colspan="2"><i class="smlp"></i><span>选号</span></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function smSelBar(v) {
    v = v || smSelData();
    return '<div class="bsbar rsbar">' +
      '<button onclick="TBSM_ADD()">添加预选</button>' +
      '<button onclick="TBSM_DEL()">删除</button>' +
      '<button onclick="TBSM_UP()">上移</button>' +
      '<button onclick="TBSM_DOWN()">下移</button>' +
      '<button onclick="TBSM_CLR()">清空</button>' +
      '<button onclick="TBSM_FOLD()">' + (v.fold ? '展开' : '收起') + '</button>' +
      '</div>';
  }
  function smRe() {
    var gs = document.querySelector('#view .gtbs');
    var sl = gs ? gs.scrollLeft : 0, sy = window.scrollY || 0;
    render();
    var g2 = document.querySelector('#view .gtbs');
    if (g2) g2.scrollLeft = sl;
    try { window.scrollTo(0, sy); } catch (e) { }
  }
  window.TBSM_ADD = function () {
    var v = smSelData();
    if (v.rows.length >= 5) { toast('最多 5 行预选'); return; }
    v.rows.push({ c: [] }); v.act = v.rows.length - 1; smSelSave(v); smRe();
  };
  window.TBSM_DEL = function () {
    var v = smSelData();
    if (v.rows.length <= 1) { toast('至少留 1 行预选'); return; }
    v.rows.splice(v.act, 1);
    if (v.act >= v.rows.length) v.act = v.rows.length - 1;
    smSelSave(v); smRe();
  };
  window.TBSM_UP = function () {
    var v = smSelData();
    if (v.act <= 0) { toast('已经在最上面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act - 1; v.rows.splice(v.act, 0, t); smSelSave(v); smRe();
  };
  window.TBSM_DOWN = function () {
    var v = smSelData();
    if (v.act >= v.rows.length - 1) { toast('已经在最下面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act + 1; v.rows.splice(v.act, 0, t); smSelSave(v); smRe();
  };
  window.TBSM_CLR = function () {
    var v = smSelData();
    v.rows[v.act].c = []; smSelSave(v); smRe();
    toast('已清空当前选号行');
  };
  window.TBSM_FOLD = function () {
    var v = smSelData();
    v.fold = v.fold ? 0 : 1; smSelSave(v); smRe();
  };
  // v1473：和值页选号格点选 / 切行
  (function () {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var cell = t.closest('#view .gtbsms td[data-smc]');
      if (cell) {
        var row = cell.closest('tr[data-smsr]'), c = +cell.getAttribute('data-smc');
        var v = smSelData();
        if (row) {
          var r2 = +row.getAttribute('data-smsr');
          if (r2 === v.act) {
            var arr = v.rows[v.act].c, k = arr.indexOf(c);
            if (k >= 0) arr.splice(k, 1); else arr.push(c);
            smSelSave(v); smRe(); return;
          }
          v.act = r2; smSelSave(v); smRe(); return;
        }
        return;
      }
      var lab = t.closest('#view .gtbsml tr[data-smsr]');
      if (lab) {
        var v3 = smSelData();
        v3.act = +lab.getAttribute('data-smsr');
        smSelSave(v3); smRe();
      }
    });
  })();
  // v1472：和值走势折线（区间命中格 / 尾分布命中格）
  function tbSumLines() {
    var tb = document.querySelector('#view .gtbs .gtb.gtbsum');
    if (!tb || !tb.parentNode) return;
    var wrap = tb.parentNode;
    var old = wrap.querySelector('svg.gtls');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var rows = tb.querySelectorAll('tbody tr');
    if (rows.length < 2) return;
    var box = wrap.getBoundingClientRect();
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'gtls');
    svg.setAttribute('width', box.width);
    svg.setAttribute('height', box.height);
    svg.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:4';
    [['sbin', '#e5484d'], ['stw', '#d8a24a']].forEach(function (cfg) {
      var pts = [], i, el, rc;
      for (i = 0; i < rows.length; i++) {
        el = rows[i].querySelector('td.' + cfg[0] + ' b');
        if (!el) { pts.push(null); continue; }
        rc = el.getBoundingClientRect();
        pts.push({ x: rc.left - box.left + rc.width / 2, y: rc.top - box.top + rc.height / 2 });
      }
      for (i = 0; i < pts.length - 1; i++) {
        if (!pts[i] || !pts[i + 1]) continue;
        var ln = document.createElementNS(NS, 'line');
        ln.setAttribute('x1', pts[i].x.toFixed(1));
        ln.setAttribute('y1', pts[i].y.toFixed(1));
        ln.setAttribute('x2', pts[i + 1].x.toFixed(1));
        ln.setAttribute('y2', pts[i + 1].y.toFixed(1));
        ln.style.stroke = cfg[1];
        ln.style.strokeWidth = '1.3';
        ln.style.strokeLinecap = 'round';
        svg.appendChild(ln);
      }
    });
    wrap.appendChild(svg);
  }

  function pill(key, label) {
    return '<button class="pill' + (state.trendMode === key ? ' on' : '') + '" data-mode="' + key + '">' + label + '</button>';
  }

  // v1444：「更多期数」下拉（300 / 500 / 1000）
  window.TB_TP_TOGGLE = function (e) {
    if (e && e.stopPropagation) e.stopPropagation();
    var d = document.getElementById('tpDrop');
    if (!d) return;
    var on = !d.classList.contains('on');
    d.classList.toggle('on', on);
    if (on && !window.__tpOut) {
      window.__tpOut = 1;
      document.addEventListener('click', function () {
        var x = document.getElementById('tpDrop');
        if (x && x.classList.contains('on')) x.classList.remove('on');
      });
    }
  };

  var TREND_WIN = 200;   // 单次渲染上限
  function trendRows() {
    var showN = Math.min(state.trendN, state.trendShow || TREND_WIN);
    return D.all.slice(-showN);
  }
  function trendMoreBar(showN) {
    if (!state.trendN || state.trendN <= TREND_WIN) return '';
    if (showN >= state.trendN) {
      return '<div style="display:flex;align-items:center;gap:10px;justify-content:center;padding:12px 0 4px;font-size:calc(12px * var(--fss));color:#8a93a6">' +
        '已展开全部 ' + showN + ' 期' +
        '<button class="btn gray" style="height:28px;font-size:calc(12px * var(--fss));padding:0 14px;flex:0 0 auto;width:auto" onclick="TREND_WIN_LESS()">收起到 200 期</button></div>';
    }
    return '<div style="display:flex;align-items:center;gap:10px;justify-content:center;padding:12px 0 4px;font-size:calc(12px * var(--fss));color:#8a93a6">' +
      '已显示最近 ' + showN + ' 期 / 共 ' + state.trendN + ' 期' +
      '<button class="btn gray" style="height:28px;font-size:calc(12px * var(--fss));padding:0 14px;flex:0 0 auto;width:auto" onclick="TREND_WIN_MORE()">再看 ' + TREND_WIN + ' 期</button></div>';
  }
  window.TREND_WIN_MORE = function () {
    var y = window.scrollY || 0;
    state.trendShow = Math.min(state.trendN, (state.trendShow || TREND_WIN) + TREND_WIN);
    render();
    try { window.scrollTo(0, y); } catch (e) { }
  };
  window.TREND_WIN_LESS = function () {
    var y = window.scrollY || 0;
    state.trendShow = TREND_WIN;
    render();
    try { window.scrollTo(0, y); } catch (e) { }
  };

  function gridRed(rows, noBar) {
    rows = rows || trendRows();
    var nums = D.stats.freq.map(function (_, i) { return i + 1; });
    var h = '<div class="gridwrap"><table class="g33"><thead><tr><th class="lh">期号</th>';
    nums.forEach(function (n) {
      h += '<th data-hl="' + n + '" style="' + (state.hl === n ? 'color:#ffd166' : '') + '">' + pad(n) + '</th>';
    });
    h += '</tr></thead><tbody>';
    rows.slice().reverse().forEach(function (d, ri) {
      h += '<tr' + (ri % 2 ? ' class="alt"' : '') + '><td class="lh">' + d[0] + '</td>';
      nums.forEach(function (n) {
        var on = d[2].indexOf(n) >= 0;
        var cls = 'd' + (on ? ' on' : ' dim') + (state.hl === n ? ' hl' : '');
        h += '<td class="cell"><span class="' + cls + '">' + (on ? pad(n) : '·') + '</span></td>';
      });
      h += '</tr>';
    });
    h += '</tbody></table></div>';
    if (!noBar) h += trendMoreBar(rows.length);
    return h;
  }

  // ---------------------------------------------- v1456：红球走势（33 号遗漏 + 红球分析 7 列）
  function tbAC(rs) {
    var ds = {}, n = rs.length, i, j, c = 0, kk;
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) ds[Math.abs(rs[j] - rs[i])] = 1;
    for (kk in ds) c++;
    return c - (n - 1);
  }
  var TR_CW = 20, TR_SP = 44, TR_AC = 36, TR_ZR = 56, TR_ZO = 48, TR_ZH = 48, TR_RE = 36, TR_LN = 34, TR_GP = 16;
  function trendRed() {
    var rows = trendRows(), n = rows.length, i, k;
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    var off = ALL.length - n; if (off < 0) { ALL = rows; off = 0; }
    var cnt = []; for (i = 0; i <= 33; i++) cnt[i] = 0;
    var cellv = [], mhit = [];
    for (i = 0; i < ALL.length; i++) {
      var d0 = ALL[i], rs0 = d0[2], put = (i >= off), vr = {}, mh = {};
      for (k = 1; k <= 33; k++) {
        if (rs0.indexOf(k) >= 0) { if (put) { vr[k] = -1; mh[k] = cnt[k]; } cnt[k] = 0; }
        else { cnt[k]++; if (put) vr[k] = cnt[k]; }
      }
      if (put) { cellv[i - off] = vr; mhit[i - off] = mh; }
    }
    var W = 33 * TR_CW + TR_SP + TR_AC + TR_ZR + TR_ZO + TR_ZH + TR_RE + TR_LN + TR_GP;
    var FW = TB_LW + TB_WW;
    var cg = new Array(34).join('<col style="width:' + TR_CW + 'px">') +
      '<col style="width:' + TR_SP + 'px"><col style="width:' + TR_AC + 'px">' +
      '<col style="width:' + TR_ZR + 'px"><col style="width:' + TR_ZO + 'px">' +
      '<col style="width:' + TR_ZH + 'px"><col style="width:' + TR_RE + 'px">' +
      '<col style="width:' + TR_LN + 'px"><col style="width:' + TR_GP + 'px">';
    var htop = '<div class="gtbs"><div class="gtbi" style="width:' + W + 'px">' +
      '<table class="gtb gtb7" style="width:' + W + 'px"><colgroup>' + cg + '</colgroup><thead>' +
      '<tr class="gh">' +
      '<th class="g-h zline" colspan="11">一区</th><th class="g-h zline" colspan="11">二区</th>' +
      '<th class="g-h zline" colspan="11">三区</th><th class="g-h st zline" colspan="7">红球分析</th>' +
      '<th class="tbsp" rowspan="2"></th></tr>' +
      '<tr class="gh2">';
    for (k = 1; k <= 33; k++) htop += '<th' + (k % 11 === 0 ? ' class="zline"' : '') + '>' + pad(k) + '</th>';
    htop += '<th class="th-p">跨度</th><th class="th-p">AC值</th><th class="th-p">区间比</th>' +
      '<th class="th-p">奇偶比</th><th class="th-p">冷热比</th><th class="th-p">重号</th><th class="th-p">连号</th>';
    htop += '</tr></thead><tbody>';
    var h = '', hf = '';
    for (i = n - 1; i >= 0; i--) {
      var dd = rows[i], vr = cellv[i] || {}, mh = mhit[i] || {};
      var altc = ((n - 1 - i) % 2 ? ' class="alt"' : '');
      var wdn = wdOf(dd); if (wdn === 0) wdn = 7;
      hf += '<tr' + altc + ' data-ti="' + i + '"><td class="lh" data-td="' + i + '"><span class="iss">' + dd[0] + '</span></td>' +
        '<td class="lw"><span class="iss">' + wdn + '</span></td></tr>';
      h += '<tr' + altc + ' data-ti="' + i + '">';
      for (k = 1; k <= 33; k++) {
        var zl = (k % 11 === 0) ? ' zline' : '';
        h += vr[k] === -1
          ? '<td class="c' + zl + '"><b class="ball">' + pad(k) + '</b></td>'
          : '<td class="c' + zl + '"><i class="om">' + (vr[k] == null ? '' : vr[k]) + '</i></td>';
      }
      var z1 = 0, z2 = 0, z3 = 0, odd = 0, cool = 0;
      dd[2].forEach(function (x) {
        var z = tbZone(x); if (z === 0) z1++; else if (z === 1) z2++; else z3++;
        if (x % 2) odd++;
        if (mh[x] != null && mh[x] >= 5) cool++;
      });
      var prev = (i > 0 && rows[i - 1]) ? rows[i - 1][2]
        : ((off + i - 1 >= 0 && ALL[off + i - 1]) ? ALL[off + i - 1][2] : null);
      var rep = 0;
      if (prev) dd[2].forEach(function (x) { if (prev.indexOf(x) >= 0) rep++; });
      var sos = dd[2].slice().sort(function (a, b) { return a - b; });
      var lnMax = 0, run = 1, qi;
      for (qi = 1; qi < sos.length; qi++) {
        if (sos[qi] === sos[qi - 1] + 1) { run++; if (run >= 2 && run > lnMax) lnMax = run; }
        else run = 1;
      }
      h += '<td class="st zline">' + dSpan(dd) + '</td>' +
        '<td class="st">' + tbAC(dd[2]) + '</td>' +
        '<td class="st' + (z1 === 2 && z2 === 2 && z3 === 2 ? ' rz' : '') + '">' + z1 + ':' + z2 + ':' + z3 + '</td>' +
        '<td class="st' + (odd === 3 ? ' oz' : '') + '">' + odd + ':' + (6 - odd) + '</td>' +
        '<td class="st">' + cool + ':' + (6 - cool) + '</td>' +
        '<td class="st">' + rep + '</td>' +
        '<td class="st">' + lnMax + '</td><td class="tbsp"></td></tr>';
    }
    var sv = trSelData(), sumR = trSumRows(rows);
    var hfix = '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2" style="width:' + FW + 'px"><colgroup>' +
      '<col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px"></colgroup><thead>' +
      '<tr class="gh"><th class="h0" style="width:' + TB_LW + 'px;height:44px">期号</th>' +
      '<th class="h1" style="width:' + TB_WW + 'px;height:44px">星期</th></tr></thead>' +
      '<tbody>' + hf + sumR.l + '</tbody></table>' +
      (sv.fold ? '' : trSelLabels(FW, sv)) + '</div>';
    var out = '<div class="gtbsw">' + hfix + htop + h + sumR.h + '</tbody></table>' +
      (sv.fold ? '' : trSelGrid(W, sv)) + '</div></div></div>';
    out += trSelBar(sv);
    out += '<div class="legend"><span><i style="background:var(--red)"></i>红球开出</span>' +
      '<span>格内数字 = 连续未开出期数</span>' +
      '<span>区间比 2:2:2 · 奇偶比 3:3 标底色</span></div>';
    out += tbDockLine();
    out += trendMoreBar(n);
    return out;
  }

  // ---------------------------------------------- v1462：奇偶走势（照参考页「双色球-奇偶走势」）
  // 口径：红球由小到大排第 1–6 位，该位是奇就在「奇」列亮紫牌、是偶就在「偶」列亮橙牌，
  //       另一列写「这个奇偶在该位连续多少期没出现」；奇偶比 = 6 红里奇数个数（0:6…6:0）；
  //       蓝球两列同理。命中的奇偶比格用折线连起来。
  var TO_CW = 34, TO_RW = 44, TO_BW = 34;
  var TO_XW = 104, TO_XB = 26;   // v1463：开奖号码（6 红）/ 蓝球 单格
  var TO_RATIO = ['0:6', '1:5', '2:4', '3:3', '4:2', '5:1', '6:0'];
  var TO_POS = ['第一位', '第二位', '第三位', '第四位', '第五位', '第六位'];
  // ---------------------------------------------- v1465：大小走势（照参考页「双色球-大小走势」）
  // 红球小 01–16 / 大 17–33；蓝球小 01–08 / 大 09–16；
  // 比例列照参考页只留 2:4 / 3:3 / 4:2 / 5:1 / 6:0（0:6、1:5 历史极少，参考页也没列）
  var TBG_RATIO = ['2:4', '3:3', '4:2', '5:1', '6:0'];
  function toCfg(kind) {
    if (kind === 'big') {
      return {
        kind: 'big', ratio: TBG_RATIO, rn: TBG_RATIO.length,
        aL: '大', bL: '小', hd: '大小比', sn: 'ssq_tpselg',
        pf: function (v) { return v >= 17 ? 1 : 0; },
        bf: function (b) { return b >= 9 ? 1 : 0; },
        ri: function (aN) { return aN >= 2 ? aN - 2 : -1; }
      };
    }
    return {
      kind: 'odd', ratio: TO_RATIO, rn: TO_RATIO.length,
      aL: '奇', bL: '偶', hd: '奇偶比', sn: 'ssq_tpselo',
      pf: function (v) { return v % 2; },
      bf: function (b) { return b % 2; },
      ri: function (aN) { return aN; }
    };
  }
  // ---------------------------------------------- v1463：奇偶页底部（统计四行 + 选号行 + 工具条）
  // 排版沿用「红球走势」下面那套：四行统计跟着主表列走、标签在左侧固定栏，
  // 下面是 3 行预选「选号」（按位奇/偶、奇偶比、蓝球奇/偶可点）+ 同一排工具按钮。
  function toSumRows(od, n, ALL, kind) {
    var cfg = toCfg(kind), R0 = 12, R1 = 12 + cfg.rn, C = R1 + 2, c = 0, i = 0;
    var cnt = [], maxM = [], maxR = [], curM = [], curR = [], avg = [];
    for (c = 0; c < C; c++) { cnt[c] = 0; maxM[c] = 0; maxR[c] = 0; curM[c] = 0; curR[c] = 0; }
    for (i = 0; i < n; i++) {
      var o = od[i]; if (!o) continue;
      for (c = 0; c < C; c++) {
        var hit;
        if (c < R0) hit = (o.per[c >> 1].a === ((c % 2 === 0) ? 1 : 0));
        else if (c < R1) hit = (cfg.ri(o.aN) === (c - R0));
        else hit = (o.bpar === (c === R1 ? 1 : 0));
        if (hit) {
          cnt[c]++; curR[c]++; if (curR[c] > maxR[c]) maxR[c] = curR[c];
          if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curM[c] = 0;
        } else {
          curM[c]++; if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curR[c] = 0;
        }
      }
    }
    // v1464：平均遗漏 / 最大遗漏改走全量历史
    if (ALL && ALL.length) {
      var oKeys = [], oc;
      for (oc = 0; oc < C; oc++) oKeys.push(oc);
      var oHM = tbHistMissMany(ALL, oKeys, function (d) {
        var rs = d[2].slice().sort(function (a, b) { return a - b; });
        var o = [], pa = [], on = 0, pp;
        for (pp = 0; pp < 6; pp++) { pa[pp] = cfg.pf(rs[pp]); if (pa[pp]) on++; }
        for (pp = 0; pp < 6; pp++) o.push(pa[pp] ? (pp * 2) : (pp * 2 + 1));
        var ridx = cfg.ri(on);
        if (ridx >= 0) o.push(R0 + ridx);
        o.push(cfg.bf(d[3]) ? R1 : (R1 + 1));
        return o;
      });
      for (c = 0; c < C; c++) { avg[c] = oHM[c].avg; maxM[c] = oHM[c].max; }
    } else {
      for (c = 0; c < C; c++) avg[c] = cnt[c] ? Math.floor((n - cnt[c]) / cnt[c] + 0.5) : n;
    }
    var defs = [['出现次数', cnt], ['平均遗漏', avg], ['最大遗漏', maxM], ['最大连出', maxR]];
    var h = '', hl = '';
    defs.forEach(function (d, si) {
      h += '<tr class="sumr' + (si % 2 ? ' alt' : '') + '"><td class="c sum" colspan="2">-</td>';
      for (var c2 = 0; c2 < C; c2++) {
        var zl = (c2 === 0 || c2 === R0 || c2 === R1) ? ' zline' : '';
        h += '<td class="c sum' + zl + '">' + d[1][c2] + '</td>';
      }
      h += '</tr>';
      hl += '<tr class="suml"><td class="summ" colspan="2">' + d[0] + '</td></tr>';
    });
    return { h: h, l: hl };
  }
  function toSelData(kind) {
    var cfg = toCfg(kind), v = null;
    try { v = JSON.parse(localStorage.getItem(cfg.sn) || 'null'); } catch (e) { }
    if (!v || !v.rows || !v.rows.length) v = { act: 0, fold: 0, rows: [{ c: [] }, { c: [] }] };
    v.rows.forEach(function (x) { if (!x.c) x.c = []; });
    if (v.act == null || v.act >= v.rows.length) v.act = 0;
    return v;
  }
  function toSelSave(v, kind) { try { localStorage.setItem(toCfg(kind).sn, JSON.stringify(v)); } catch (e) { } }
  function toSelName(c, kind) {
    var cfg = toCfg(kind), R0 = 12, R1 = 12 + cfg.rn;
    if (c < R0) return (c % 2 === 0) ? cfg.aL : cfg.bL;
    if (c < R1) return cfg.ratio[c - R0];
    return (c === R1) ? cfg.aL : cfg.bL;
  }
  function toSelGrid(W, v, kind) {
    var cfg = toCfg(kind), R0 = 12, R1 = 12 + cfg.rn, C = R1 + 2;
    v = v || toSelData(kind);
    var out = '<table class="gtb gtb8 gto8" data-kk="' + cfg.kind + '" style="width:' + W + 'px"><colgroup>' +
      '<col style="width:' + TO_XW + 'px"><col style="width:' + TO_XB + 'px">' +
      new Array(13).join('<col style="width:' + TO_CW + 'px">') +
      new Array(cfg.rn + 1).join('<col style="width:' + TO_RW + 'px">') +
      new Array(3).join('<col style="width:' + TO_BW + 'px">') + '</colgroup><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="rpr' + (ri === v.act ? ' act' : '') + '" data-osr="' + ri + '">' +
        '<td class="rpsp" colspan="2"></td>';
      for (var c = 0; c < C; c++) {
        var zl = (c === 0 || c === R0 || c === R1) ? ' zline' : '';
        out += '<td class="toc' + zl + (row.c.indexOf(c) >= 0 ? ' on' : '') +
          '" data-osn="' + c + '"><i>' + toSelName(c, kind) + '</i></td>';
      }
      out += '</tr>';
    });
    return out + '</tbody></table>';
  }
  function toSelLabels(FW, v) {
    v = v || toSelData();
    var out = '<table class="gtb gtb2 gtb9 gto9" style="width:' + FW + 'px"><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="rpr' + (ri === v.act ? ' act' : '') + '" data-osr="' + ri + '">' +
        '<td class="rplb" colspan="2"><i class="rpo"></i><span>选号</span></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function toSelBar(v) {
    v = v || toSelData();
    return '<div class="bsbar rsbar">' +
      '<button onclick="TBOS_ADD()">添加预选</button>' +
      '<button onclick="TBOS_DEL()">删除</button>' +
      '<button onclick="TBOS_UP()">上移</button>' +
      '<button onclick="TBOS_DOWN()">下移</button>' +
      '<button onclick="TBOS_CLR()">清空</button>' +
      '<button onclick="TBOS_FOLD()">' + (v.fold ? '展开' : '收起') + '</button>' +
      '</div>';
  }
  function tbORe() {
    var gs = document.querySelector('#view .gtbs');
    var sl = gs ? gs.scrollLeft : 0, sy = window.scrollY || 0;
    render();
    var g2 = document.querySelector('#view .gtbs');
    if (g2) g2.scrollLeft = sl;
    try { window.scrollTo(0, sy); } catch (e) { }
  }
  function tselKind() {
    var g = document.querySelector('#view table.gto8');
    return (g && g.getAttribute('data-kk')) || 'odd';
  }
  window.TBOS_ADD = function () {
    var kd = tselKind(), v = toSelData(kd);
    if (v.rows.length >= TBPS_MAX) { toast('最多 ' + TBPS_MAX + ' 行预选'); return; }
    v.rows.push({ c: [] }); v.act = v.rows.length - 1; toSelSave(v, kd); tbORe();
  };
  window.TBOS_DEL = function () {
    var kd = tselKind(), v = toSelData(kd);
    if (v.rows.length <= 1) { toast('至少留 1 行预选'); return; }
    v.rows.splice(v.act, 1);
    if (v.act >= v.rows.length) v.act = v.rows.length - 1;
    toSelSave(v, kd); tbORe();
  };
  window.TBOS_UP = function () {
    var kd = tselKind(), v = toSelData(kd);
    if (v.act <= 0) { toast('已经在最上面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act - 1; v.rows.splice(v.act, 0, t); toSelSave(v, kd); tbORe();
  };
  window.TBOS_DOWN = function () {
    var kd = tselKind(), v = toSelData(kd);
    if (v.act >= v.rows.length - 1) { toast('已经在最下面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act + 1; v.rows.splice(v.act, 0, t); toSelSave(v, kd); tbORe();
  };
  window.TBOS_CLR = function () {
    var kd = tselKind(), v = toSelData(kd);
    v.rows[v.act].c = []; toSelSave(v, kd); tbORe();
    toast('已清空当前选号行');
  };
  window.TBOS_FOLD = function () {
    var kd = tselKind(), v = toSelData(kd);
    v.fold = v.fold ? 0 : 1; toSelSave(v, kd); tbORe();
  };
  // 选号格点选（一次绑定）
  (function () {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var g8 = document.querySelector('#view table.gto8');
      if (!g8) return;
      var kd = g8.getAttribute('data-kk') || 'odd';
      var cell = t.closest('[data-osn]');
      if (cell) {
        var rw = cell.closest('[data-osr]');
        var ri = rw ? +rw.getAttribute('data-osr') : 0;
        var v = toSelData(kd), cn = +cell.getAttribute('data-osn');
        if (!v.rows[ri]) return;
        var at = v.rows[ri].c.indexOf(cn);
        if (at >= 0) v.rows[ri].c.splice(at, 1); else v.rows[ri].c.push(cn);
        v.act = ri; toSelSave(v, kd);
        cell.classList.toggle('on', at < 0);
        [].forEach.call(document.querySelectorAll('#view .gto8 .rpr, #view .gto9 .rpr'), function (el) {
          el.classList.toggle('act', +el.getAttribute('data-osr') === ri);
        });
        ev.stopPropagation();
        return;
      }
      var row = t.closest('[data-osr]');
      if (row) {
        var ri2 = +row.getAttribute('data-osr'), v2 = toSelData(kd);
        v2.act = ri2; toSelSave(v2, kd);
        [].forEach.call(document.querySelectorAll('#view .gto8 .rpr, #view .gto9 .rpr'), function (el) {
          el.classList.toggle('act', +el.getAttribute('data-osr') === ri2);
        });
        ev.stopPropagation();
      }
    });
  })();

  function trendOdd() { return trendPair('odd'); }
  function trendBig() { return trendPair('big'); }
  // ---------------------------------------------- v1466：连号走势（照参考页「双色球连号走势图」）
  // v1469：同一张表复用成「重号走势」（kind = 'rep'）——与上一期重复的号亮红球、没重号的亮灰球；
  //        类型列改成「重号数量」，二级分类改成 1重号…6重号，组数分布整块去掉。
  // 连号口径：一期 6 个红球里能连成 ≥2 个相邻号的号码亮红球，孤立的号亮灰球；
  // 连号类型 = 最长连续段长度（0连号 / 2连号 … 6连号），连号组数 = 连续段个数（0–3）。
  var TS_KW = 20, TS_TW = 50, TS_DW = 34, TS_GW = 30;
  var TS_TYPE = ['0连号', '2连号', '3连号', '4连号', '5连号', '6连号'];
  var TR_TYPE = ['1重号', '2重号', '3重号', '4重号', '5重号', '6重号'];
  function tsInfo(rs) {
    var s = rs.slice().sort(function (a, b) { return a - b; }), i, seg = [], cur = 1, q = {}, maxLen = 0;
    for (i = 1; i < s.length; i++) {
      if (s[i] === s[i - 1] + 1) cur++;
      else { if (cur >= 2) seg.push({ e: i - 1, n: cur }); cur = 1; }
    }
    if (cur >= 2) seg.push({ e: s.length - 1, n: cur });
    seg.forEach(function (g) {
      if (g.n > maxLen) maxLen = g.n;
      for (var j = g.e - g.n + 1; j <= g.e; j++) q[s[j]] = 1;
    });
    return { q: q, maxLen: maxLen, grp: seg.length };
  }
  // 重号：本期 6 个号里，与上一期出过的号重复的算重号；cnt = 重号个数（0–6）
  function trInfo(rs, prev) {
    var q = {}, cnt = 0, j;
    if (prev && prev.length) {
      for (j = 0; j < rs.length; j++) if (prev.indexOf(rs[j]) >= 0) { q[rs[j]] = 1; cnt++; }
    }
    return { q: q, cnt: cnt };
  }
  function tsKindNow() { return (state.trendMode === 'rep') ? 'rep' : 'cons'; }
  function tseqInfo(rep, rs, prev) { return rep ? trInfo(rs, prev) : tsInfo(rs); }
  function tseqTi(rep, inf) {
    if (rep) return inf.cnt >= 1 ? inf.cnt - 1 : -1;   // 0 重号：六列都不亮，只留遗漏数
    return inf.maxLen >= 2 ? inf.maxLen - 1 : 0;
  }
  function tseqLab(rep, inf) { return rep ? String(inf.cnt) : TS_TYPE[tseqTi(0, inf)]; }
  function trendSeq(kind) {
    var rep = (kind === 'rep'), NT = 6, NG = rep ? 0 : 4, TYPE = rep ? TR_TYPE : TS_TYPE;
    var rows = trendRows(), n = rows.length, i, k, c2;
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    var off = ALL.length - n; if (off < 0) { ALL = rows; off = 0; }
    var cnt = []; for (i = 0; i <= 33; i++) cnt[i] = 0;
    var cellv = [], cellq = [], tcell = [], gcell = [], tlab = [];
    var tcur = [0, 0, 0, 0, 0, 0], gcur = [0, 0, 0, 0];
    for (i = 0; i < ALL.length; i++) {
      var d0 = ALL[i], rs0 = d0[2], put = (i >= off), vr = {}, vq = {};
      var info = tseqInfo(rep, rs0, i > 0 ? ALL[i - 1][2] : null);
      for (k = 1; k <= 33; k++) {
        if (rs0.indexOf(k) >= 0) {
          if (put) { vr[k] = -1; vq[k] = info.q[k] ? 1 : 0; }
          cnt[k] = 0;
        } else { cnt[k]++; if (put) vr[k] = cnt[k]; }
      }
      var ti = tseqTi(rep, info), gi = 0, tv = [], gv = [];
      for (c2 = 0; c2 < NT; c2++) { if (c2 === ti) tcur[c2] = 0; else tcur[c2]++; tv.push(tcur[c2]); }
      if (!rep) {
        gi = info.grp > 3 ? 3 : info.grp;
        for (c2 = 0; c2 < 4; c2++) { if (c2 === gi) gcur[c2] = 0; else gcur[c2]++; gv.push(gcur[c2]); }
      }
      if (put) {
        cellv[i - off] = vr; cellq[i - off] = vq;
        tcell[i - off] = { v: tv, hit: ti };
        tlab[i - off] = tseqLab(rep, info);
        if (!rep) gcell[i - off] = { v: gv, hit: gi };
      }
    }
    var W = 33 * TS_KW + TS_TW + NT * TS_DW + NG * TS_GW;
    var FW = TB_LW + TB_WW;
    var cg = new Array(34).join('<col style="width:' + TS_KW + 'px">') +
      '<col style="width:' + TS_TW + 'px">' +
      new Array(NT + 1).join('<col style="width:' + TS_DW + 'px">') +
      (NG ? new Array(NG + 1).join('<col style="width:' + TS_GW + 'px">') : '');
    var htop = '<div class="gtbs"><div class="gtbi" style="width:' + W + 'px">' +
      '<table class="gtb gtb7 gtbq" style="width:' + W + 'px"><colgroup>' + cg + '</colgroup><thead>' +
      '<tr class="gh">' +
      '<th class="g-h zline" colspan="11">一区</th><th class="g-h zline" colspan="11">二区</th>' +
      '<th class="g-h zline" colspan="11">三区</th>' +
      '<th class="g-h zline" colspan="7">' + (rep ? '重号数量分布' : '连号类型分布') + '</th>' +
      (NG ? '<th class="g-h g-hb" colspan="4">连号组数分布</th>' : '') +
      '<th class="tbsp" rowspan="2"></th></tr>' +
      '<tr class="gh2">';
    for (k = 1; k <= 33; k++) htop += '<th' + (k % 11 === 0 ? ' class="zline"' : '') + '>' + pad(k) + '</th>';
    htop += '<th class="th-p zline">' + (rep ? '重号数' : '类型') + '</th>';
    for (c2 = 0; c2 < NT; c2++) htop += '<th>' + TYPE[c2] + '</th>';
    for (c2 = 0; c2 < NG; c2++) htop += '<th class="hb' + (c2 === 0 ? ' zl2' : '') + '">' + c2 + '</th>';
    htop += '</tr></thead><tbody>';
    var h = '', hf = '';
    for (i = n - 1; i >= 0; i--) {
      var dd = rows[i], vr = cellv[i] || {}, vq = cellq[i] || {};
      var tc = tcell[i] || { v: [0, 0, 0, 0, 0, 0], hit: -1 };
      var gc = gcell[i] || { v: [0, 0, 0, 0], hit: 0 };
      var altc = ((n - 1 - i) % 2 ? ' class="alt"' : '');
      var wdn = wdOf(dd); if (wdn === 0) wdn = 7;
      hf += '<tr' + altc + ' data-ti="' + i + '"><td class="lh" data-td="' + i + '"><span class="iss">' + dd[0] + '</span></td>' +
        '<td class="lw"><span class="iss">' + wdn + '</span></td></tr>';
      h += '<tr' + altc + ' data-ti="' + i + '">';
      for (k = 1; k <= 33; k++) {
        var zl = (k % 11 === 0) ? ' zline' : '';
        if (vr[k] === -1) {
          h += '<td class="c' + zl + '"><b class="ball' + (vq[k] ? '' : ' sqg') + '">' + pad(k) + '</b></td>';
        } else {
          h += '<td class="c' + zl + '"><i class="om">' + (vr[k] == null ? '' : vr[k]) + '</i></td>';
        }
      }
      h += '<td class="sqty zline"><b class="sqk">' + (tlab[i] || '') + '</b></td>';
      for (c2 = 0; c2 < NT; c2++) {
        h += '<td class="sqd">' + (c2 === tc.hit
          ? '<b class="sqk">' + TYPE[c2] + '</b>'
          : '<i class="om">' + tc.v[c2] + '</i>') + '</td>';
      }
      for (c2 = 0; c2 < NG; c2++) {
        h += '<td class="sqg' + (c2 === 0 ? ' zl2' : '') + '">' + (c2 === gc.hit
          ? '<b class="sqc">' + c2 + '</b>'
          : '<i class="om ob">' + gc.v[c2] + '</i>') + '</td>';
      }
      h += '<td class="tbsp"></td></tr>';
    }
    var sv = tsSelData(kind), sumR = tsSumRows(rows, kind);
    var hfix = '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2" style="width:' + FW + 'px"><colgroup>' +
      '<col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px"></colgroup><thead>' +
      '<tr class="gh"><th class="h0" style="width:' + TB_LW + 'px;height:44px">期号</th>' +
      '<th class="h1" style="width:' + TB_WW + 'px;height:44px">星期</th></tr></thead>' +
      '<tbody>' + hf + sumR.l + '</tbody></table>' +
      (sv.fold ? '' : tsSelLabels(FW, sv)) + '</div>';
    var out = '<div class="gtbsw">' + hfix + htop + h + sumR.h + '</tbody></table>' +
      (sv.fold ? '' : tsSelGrid(W, sv, kind)) + '</div></div></div>';
    out += tsSelBar(sv);
    out += '<div class="legend">' +
      (rep
        ? '<span><i style="background:#e5484d"></i>重号（与上一期重复）</span>' +
          '<span><i style="background:#e3e7ee;box-shadow:inset 0 0 0 1px #d5dbe6"></i>非重号（上一期没出）</span>'
        : '<span><i style="background:#e5484d"></i>连号成员（红球）</span>' +
          '<span><i style="background:#e3e7ee;box-shadow:inset 0 0 0 1px #d5dbe6"></i>孤号（左右都不相邻）</span>') +
      '<span>格内数字 = 连续未开出期数</span></div>';
    out += tbDockLine();
    out += trendMoreBar(n);
    return out;
  }
  // ---------------------------------------------- v1467：连号页底部（统计四行 + 选号两行 + 工具条）
  // v1469：重号页共用（kind = 'rep' 时统计 39 列 + 重号数列留「-」，选号存独立的 key）
  // 统计四行覆盖 33 个号 + 6 列分布（类型列留「-」）；连号页另加 4 列组数分布，
  // 口径同其他页：出现次数 / 最大连出按当前窗口，平均遗漏 / 最大遗漏跑全量历史。
  function tseqStats(rows, kind) {
    var rep = (kind === 'rep'), NT = 6, CN = rep ? 39 : 43;
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    var n = rows.length, off = ALL.length - n; if (off < 0) { ALL = rows; off = 0; }
    var i, c, rs, inf, ti, grp;
    var cnt = [], maxM = [], maxR = [], curM = [], curR = [], avg = [];
    for (c = 0; c < CN; c++) { cnt[c] = 0; maxM[c] = 0; maxR[c] = 0; curM[c] = 0; curR[c] = 0; }
    for (i = off; i < ALL.length; i++) {
      rs = ALL[i][2]; inf = tseqInfo(rep, rs, i > 0 ? ALL[i - 1][2] : null);
      ti = tseqTi(rep, inf);
      grp = rep ? 0 : (inf.grp > 3 ? 3 : inf.grp);
      for (c = 0; c < CN; c++) {
        var hit;
        if (c < 33) hit = rs.indexOf(c + 1) >= 0;
        else if (c < 39) hit = (c - 33) === ti;
        else hit = (c - 39) === grp;
        if (hit) {
          cnt[c]++; curR[c]++; if (curR[c] > maxR[c]) maxR[c] = curR[c];
          if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curM[c] = 0;
        } else {
          curM[c]++; if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curR[c] = 0;
        }
      }
    }
    var keys = [], q;
    for (q = 0; q < CN; q++) keys.push(q);
    var hm = tbHistMissMany(ALL, keys, function (d, ix) {
      var o = [], r = d[2], j;
      var inf2 = tseqInfo(rep, r, ix > 0 ? ALL[ix - 1][2] : null);
      for (j = 1; j <= 33; j++) if (r.indexOf(j) >= 0) o.push(j - 1);
      var t2 = tseqTi(rep, inf2);
      if (t2 >= 0) o.push(33 + t2);
      if (!rep) o.push(39 + (inf2.grp > 3 ? 3 : inf2.grp));
      return o;
    });
    for (c = 0; c < CN; c++) { avg[c] = hm[c].avg; maxM[c] = hm[c].max; }
    return { cnt: cnt, avg: avg, maxM: maxM, maxR: maxR };
  }
  function tsSumRows(rows, kind) {
    var rep = (kind === 'rep'), CN = rep ? 39 : 43;
    var st = tseqStats(rows, kind), h = '', hl = '', c;
    var defs = [['出现次数', st.cnt], ['平均遗漏', st.avg], ['最大遗漏', st.maxM], ['最大连出', st.maxR]];
    defs.forEach(function (d, si) {
      h += '<tr class="sumr' + (si % 2 ? ' alt' : '') + '">';
      for (c = 0; c < 33; c++) h += '<td class="c sum' + ((c + 1) % 11 === 0 ? ' zline' : '') + '">' + d[1][c] + '</td>';
      h += '<td class="c sum zline">-</td>';
      for (c = 33; c < 39; c++) h += '<td class="c sum">' + d[1][c] + '</td>';
      for (c = 39; c < CN; c++) h += '<td class="c sum' + (c === 39 ? ' zl2' : '') + '">' + d[1][c] + '</td>';
      h += '</tr>';
      hl += '<tr class="suml"><td class="summ" colspan="2">' + d[0] + '</td></tr>';
    });
    return { h: h, l: hl };
  }
  function tsSelData(kind) {
    var key = (kind === 'rep') ? 'ssq_tpselw' : 'ssq_tpselq', v = null;
    try { v = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { }
    if (!v || !v.rows || !v.rows.length) v = { act: 0, fold: 0, rows: [{ q: [] }, { q: [] }] };
    v.rows.forEach(function (x) { if (!x.q) x.q = []; });
    if (v.act == null || v.act >= v.rows.length) v.act = 0;
    return v;
  }
  function tsSelSave(v, kind) {
    try { localStorage.setItem((kind === 'rep') ? 'ssq_tpselw' : 'ssq_tpselq', JSON.stringify(v)); } catch (e) { }
  }
  function tsSelGrid(W, v, kind) {
    var rep = (kind === 'rep'), NT = 6, NG = rep ? 0 : 4;
    v = v || tsSelData(kind);
    var out = '<table class="gtb gtb8" style="width:' + W + 'px"><colgroup>' +
      new Array(34).join('<col style="width:' + TS_KW + 'px">') +
      '<col style="width:' + TS_TW + 'px">' +
      new Array(NT + 1).join('<col style="width:' + TS_DW + 'px">') +
      (NG ? new Array(NG + 1).join('<col style="width:' + TS_GW + 'px">') : '') + '</colgroup><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="rpr' + (ri === v.act ? ' act' : '') + '" data-sqr="' + ri + '">';
      for (var k = 1; k <= 33; k++) {
        out += '<td class="rpc' + (k % 11 === 0 ? ' zline' : '') + (row.q.indexOf(k) >= 0 ? ' on' : '') +
          '" data-sqn="' + k + '"><i>' + pad(k) + '</i></td>';
      }
      out += '<td class="rpsp" colspan="' + (1 + NT + NG) + '"></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function tsSelLabels(FW, v) {
    v = v || tsSelData('cons');
    var out = '<table class="gtb gtb2 gtb9" style="width:' + FW + 'px"><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="rpr' + (ri === v.act ? ' act' : '') + '" data-sqr="' + ri + '">' +
        '<td class="rplb" colspan="2"><i class="rpo"></i><span>选号</span></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function tsSelBar(v) {
    v = v || tsSelData('cons');
    return '<div class="bsbar rsbar">' +
      '<button onclick="TBSQ_ADD()">添加预选</button>' +
      '<button onclick="TBSQ_DEL()">删除</button>' +
      '<button onclick="TBSQ_UP()">上移</button>' +
      '<button onclick="TBSQ_DOWN()">下移</button>' +
      '<button onclick="TBSQ_CLR()">清空</button>' +
      '<button onclick="TBSQ_FOLD()">' + (v.fold ? '展开' : '收起') + '</button></div>';
  }
  function tbSqRe() {
    var gs = document.querySelector('#view .gtbs');
    var sl = gs ? gs.scrollLeft : 0, sy = window.scrollY || 0;
    render();
    var g2 = document.querySelector('#view .gtbs');
    if (g2) g2.scrollLeft = sl;
    try { window.scrollTo(0, sy); } catch (e) { }
  }
  window.TBSQ_ADD = function () {
    var kd = tsKindNow(), v = tsSelData(kd);
    if (v.rows.length >= TBPS_MAX) { toast('最多 ' + TBPS_MAX + ' 行预选'); return; }
    v.rows.push({ q: [] }); v.act = v.rows.length - 1; tsSelSave(v, kd); tbSqRe();
  };
  window.TBSQ_DEL = function () {
    var kd = tsKindNow(), v = tsSelData(kd);
    if (v.rows.length <= 1) { toast('至少留 1 行预选'); return; }
    v.rows.splice(v.act, 1);
    if (v.act >= v.rows.length) v.act = v.rows.length - 1;
    tsSelSave(v, kd); tbSqRe();
  };
  window.TBSQ_UP = function () {
    var kd = tsKindNow(), v = tsSelData(kd);
    if (v.act <= 0) { toast('已经在最上面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act - 1; v.rows.splice(v.act, 0, t); tsSelSave(v, kd); tbSqRe();
  };
  window.TBSQ_DOWN = function () {
    var kd = tsKindNow(), v = tsSelData(kd);
    if (v.act >= v.rows.length - 1) { toast('已经在最下面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act + 1; v.rows.splice(v.act, 0, t); tsSelSave(v, kd); tbSqRe();
  };
  window.TBSQ_CLR = function () {
    var kd = tsKindNow(), v = tsSelData(kd);
    v.rows[v.act].q = []; tsSelSave(v, kd); tbSqRe();
    toast('已清空当前选号行');
  };
  window.TBSQ_FOLD = function () {
    var kd = tsKindNow(), v = tsSelData(kd);
    v.fold = v.fold ? 0 : 1; tsSelSave(v, kd); tbSqRe();
  };
  function trendPair(kind) {
    var cfg = toCfg(kind);
    var rows = trendRows(), n = rows.length, i, k, p;
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    var off = ALL.length - n; if (off < 0) { ALL = rows; off = 0; }
    var RN = cfg.rn;
    var lastO = [], lastR = [], lastB = [-1, -1];
    for (p = 0; p < 6; p++) lastO[p] = [-1, -1];
    for (k = 0; k < RN; k++) lastR[k] = -1;
    var od = [];
    for (i = 0; i < ALL.length; i++) {
      var d = ALL[i], rs = d[2].slice().sort(function (a, b) { return a - b; }), put = (i >= off);
      var per = [], mR = [], aN = 0;
      for (p = 0; p < 6; p++) {
        var av = cfg.pf(rs[p]);
        per[p] = { a: av, num: rs[p], mOdd: i - lastO[p][1] - 1, mEven: i - lastO[p][0] - 1 };
        if (av) aN++;
      }
      for (k = 0; k < RN; k++) mR[k] = i - lastR[k] - 1;
      var bpar = cfg.bf(d[3]);
      var bm = { mOdd: i - lastB[1] - 1, mEven: i - lastB[0] - 1 };
      if (put) od[i - off] = { d: d, per: per, mR: mR, aN: aN, bl: d[3], bpar: bpar, bm: bm };
      for (p = 0; p < 6; p++) lastO[p][per[p].a] = i;
      var hr = cfg.ri(aN); if (hr >= 0) lastR[hr] = i;
      lastB[bpar] = i;
    }
    var W = TO_XW + TO_XB + 12 * TO_CW + RN * TO_RW + 2 * TO_BW;
    var FW = TB_LW + TB_WW;
    var htop = '<div class="gtbs"><div class="gtbi" style="width:' + W + 'px">' +
      '<table class="gtb gtbo" style="width:' + W + 'px"><colgroup>' +
      '<col style="width:' + TO_XW + 'px"><col style="width:' + TO_XB + 'px">' +
      new Array(13).join('<col style="width:' + TO_CW + 'px">') +
      new Array(RN + 1).join('<col style="width:' + TO_RW + 'px">') +
      new Array(3).join('<col style="width:' + TO_BW + 'px">') + '</colgroup><thead>' +
      '<tr class="gh">' +
      '<th class="g-h" colspan="2">开奖号码</th>';
    for (p = 0; p < 6; p++) htop += '<th class="g-h" colspan="2">' + TO_POS[p] + '</th>';
    htop += '<th class="g-h zline" colspan="' + RN + '">' + cfg.hd + '</th><th class="g-h zline" colspan="2">蓝球</th></tr>' +
      '<tr class="gh2">' +
      '<th class="ogx">红球</th><th class="ogb">蓝球</th>';
    for (p = 0; p < 6; p++) htop += '<th class="oqh">' + cfg.aL + '</th><th class="oeh">' + cfg.bL + '</th>';
    for (k = 0; k < RN; k++) htop += '<th class="orh' + (k === 0 ? ' zline' : '') + '">' + cfg.ratio[k] + '</th>';
    htop += '<th class="oqh zline">' + cfg.aL + '</th><th class="oeh">' + cfg.bL + '</th></tr></thead><tbody>';
    var h = '', hf = '';
    for (i = n - 1; i >= 0; i--) {
      var o = od[i]; if (!o) continue;
      var altc = ((n - 1 - i) % 2 ? ' class="alt"' : '');
      var wdn = wdOf(o.d); if (wdn === 0) wdn = 7;
      hf += '<tr' + altc + ' data-ti="' + i + '"><td class="lh" data-td="' + i + '"><span class="iss">' + o.d[0] + '</span></td>' +
        '<td class="lw"><span class="iss">' + wdn + '</span></td></tr>';
      h += '<tr' + altc + ' data-ti="' + i + '"><td class="c ogx">';
      for (p = 0; p < 6; p++) h += '<b class="xb">' + pad(o.per[p].num) + '</b>';
      h += '</td><td class="c ogb"><b class="xbb">' + pad(o.bl) + '</b></td>';
      for (p = 0; p < 6; p++) {
        var q = o.per[p];
        if (q.a) h += '<td class="c oql"><b class="ooq">' + cfg.aL + '</b></td><td class="c"><i class="om oo">' + q.mEven + '</i></td>';
        else h += '<td class="c"><i class="om oo">' + q.mOdd + '</i></td><td class="c oel"><b class="ooe">' + cfg.bL + '</b></td>';
      }
      var hitR = cfg.ri(o.aN);
      for (k = 0; k < RN; k++) {
        var zlk = (k === 0) ? ' zline' : '';
        h += (k === hitR)
          ? '<td class="c ok' + zlk + '"><b class="oor">' + cfg.ratio[k] + '</b></td>'
          : '<td class="c' + zlk + '"><i class="om oo">' + o.mR[k] + '</i></td>';
      }
      if (o.bpar) h += '<td class="c oql zline"><b class="ooq">' + cfg.aL + '</b></td><td class="c"><i class="om oo">' + o.bm.mEven + '</i></td>';
      else h += '<td class="c zline"><i class="om oo">' + o.bm.mOdd + '</i></td><td class="c oel"><b class="ooe">' + cfg.bL + '</b></td>';
      h += '</tr>';
    }
    var sv = toSelData(kind), sumR = toSumRows(od, n, ALL, kind);
    var hfix = '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2" style="width:' + FW + 'px"><colgroup>' +
      '<col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px"></colgroup><thead>' +
      '<tr class="gh"><th class="h0" style="width:' + TB_LW + 'px;height:44px">期号</th>' +
      '<th class="h1" style="width:' + TB_WW + 'px;height:44px">星期</th></tr></thead>' +
      '<tbody>' + hf + sumR.l + '</tbody></table>' +
      (sv.fold ? '' : toSelLabels(FW, sv)) + '</div>';
    var out = '<div class="gtbsw">' + hfix + htop + h + sumR.h + '</tbody></table>' +
      (sv.fold ? '' : toSelGrid(W, sv, kind)) + '</div></div></div>';
    out += toSelBar(sv);
    var aTx = (kind === 'big') ? '大号' : '奇数', bTx = (kind === 'big') ? '小号' : '偶数';
    out += '<div class="legend">' +
      '<span><i class="lgoq"></i>该位开出' + aTx + '</span>' +
      '<span><i class="lgoe"></i>该位开出' + bTx + '</span>' +
      '<span>格内数字 = 连续未出现期数</span>' +
      '<span>' + cfg.hd + ' = 6 个红球里' + aTx + '的个数</span></div>';
    out += tbDockLine();
    out += trendMoreBar(n);
    return out;
  }
  // 奇偶比命中格连线（跨期只连相邻且都命中的点，跟蓝球连线同一套画法）
  function tbOddLines() {
    var tb = document.querySelector('#view .gtbs table.gtbo');
    if (!tb || !tb.parentNode) return;
    var wrap = tb.parentNode;
    var old = wrap.querySelector('svg.gotl');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var rows = tb.querySelectorAll('tbody tr[data-ti]');
    if (rows.length < 2) return;
    var box = wrap.getBoundingClientRect(), pts = [], i, b, rc;
    for (i = 0; i < rows.length; i++) {
      b = rows[i].querySelector('td.ok b.oor');
      if (!b) { pts.push(null); continue; }
      rc = b.getBoundingClientRect();
      pts.push({ x: rc.left - box.left + rc.width / 2, y: rc.top - box.top + rc.height / 2 });
    }
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'gotl');
    svg.setAttribute('width', box.width);
    svg.setAttribute('height', box.height);
    svg.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:4';
    for (i = 0; i < pts.length - 1; i++) {
      if (!pts[i] || !pts[i + 1]) continue;
      var ln = document.createElementNS(NS, 'line');
      ln.setAttribute('x1', pts[i].x.toFixed(1));
      ln.setAttribute('y1', pts[i].y.toFixed(1));
      ln.setAttribute('x2', pts[i + 1].x.toFixed(1));
      ln.setAttribute('y2', pts[i + 1].y.toFixed(1));
      svg.appendChild(ln);
    }
    wrap.appendChild(svg);
  }

  // ---------------------------------------------- v1457：红球页底部（统计四行 + 选号行 + 工具条）
  // v1464：走势图底部四行的「平均遗漏 / 最大遗漏」统一走全量历史
  //       （出现次数、最大连出仍按当前窗口算，跟参考页的口径一致）
  function tbHistMiss(ALL, hitOf) {
    var N = ALL ? ALL.length : 0, i, cnt = 0, run = 0, mx = 0;
    for (i = 0; i < N; i++) {
      if (hitOf(ALL[i], i)) { cnt++; if (run > mx) mx = run; run = 0; }
      else run++;
    }
    if (run > mx) mx = run;
    return { cnt: cnt, avg: cnt ? Math.round((N - cnt) / cnt) : N, max: mx };
  }
  function tbHistMissMany(ALL, keys, hitKeys) {
    var N = ALL ? ALL.length : 0, i, j, k, h, hs = [];
    var cnt = {}, run = {}, mx = {}, out = {};
    for (j = 0; j < keys.length; j++) { cnt[keys[j]] = 0; run[keys[j]] = 0; mx[keys[j]] = 0; }
    for (i = 0; i < N; i++) {
      h = hitKeys(ALL[i], i);
      for (j = 0; j < h.length; j++) hs[h[j]] = 1;
      for (j = 0; j < keys.length; j++) {
        k = keys[j];
        if (hs[k]) { cnt[k]++; if (run[k] > mx[k]) mx[k] = run[k]; run[k] = 0; }
        else { run[k]++; if (run[k] > mx[k]) mx[k] = run[k]; }
      }
      for (j = 0; j < h.length; j++) hs[h[j]] = 0;
    }
    for (j = 0; j < keys.length; j++) {
      k = keys[j];
      out[k] = cnt[k] ? { cnt: cnt[k], avg: Math.round((N - cnt[k]) / cnt[k]), max: mx[k] } : { cnt: 0, avg: '—', max: '—' };
    }
    return out;
  }
  function tbHitList(ALL, keyOf) {
    var out = [], i;
    for (i = 0; i < ALL.length; i++) out.push(keyOf(ALL[i]));
    return out;
  }
  function tbHitOfList(list, key) {
    return function (d, i) { return list[i] === key; };
  }
  function tbRedStats(rows) {
    var n = rows.length, k, i, rs, cnt = [], maxM = [], maxR = [], curM = [], curR = [], avg = [];
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    for (k = 1; k <= 33; k++) { cnt[k] = 0; maxM[k] = 0; maxR[k] = 0; curM[k] = 0; curR[k] = 0; }
    for (i = 0; i < n; i++) {
      rs = rows[i][2];
      for (k = 1; k <= 33; k++) {
        if (rs.indexOf(k) >= 0) {
          cnt[k]++; curR[k]++; if (curR[k] > maxR[k]) maxR[k] = curR[k];
          if (curM[k] > maxM[k]) maxM[k] = curM[k];
          curM[k] = 0;
        } else {
          curM[k]++; if (curM[k] > maxM[k]) maxM[k] = curM[k];
          curR[k] = 0;
        }
      }
    }
    var rKeys = [], rk;
    for (rk = 1; rk <= 33; rk++) rKeys.push(rk);
    var rHM = tbHistMissMany(ALL, rKeys, function (d) { return d[2]; });
    for (k = 1; k <= 33; k++) { avg[k] = rHM[k].avg; maxM[k] = rHM[k].max; }
    return { n: n, cnt: cnt, avg: avg, maxM: maxM, maxR: maxR };
  }
  function trSumRows(rows) {
    var st = tbRedStats(rows), h = '', hl = '';
    var defs = [['出现次数', st.cnt], ['平均遗漏', st.avg], ['最大遗漏', st.maxM], ['最大连出', st.maxR]];
    defs.forEach(function (d, si) {
      h += '<tr class="sumr' + (si % 2 ? ' alt' : '') + '">';
      for (var k = 1; k <= 33; k++) h += '<td class="c sum' + (k % 11 === 0 ? ' zline' : '') + '">' + d[1][k] + '</td>';
      h += '<td class="st sum" colspan="8"></td></tr>';
      hl += '<tr class="suml"><td class="summ" colspan="2">' + d[0] + '</td></tr>';
    });
    return { h: h, l: hl };
  }
  function trSelData() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem('ssq_tpselr') || 'null'); } catch (e) { }
    if (!v || !v.rows || !v.rows.length) v = { act: 0, fold: 0, rows: [{ r: [] }, { r: [] }] };
    v.rows.forEach(function (x) { if (!x.r) x.r = []; });
    if (v.act == null || v.act >= v.rows.length) v.act = 0;
    return v;
  }
  function trSelSave(v) { try { localStorage.setItem('ssq_tpselr', JSON.stringify(v)); } catch (e) { } }
  function trSelGrid(W, v) {
    v = v || trSelData();
    var out = '<table class="gtb gtb8" style="width:' + W + 'px"><colgroup>' +
      new Array(34).join('<col style="width:' + TR_CW + 'px">') +
      '<col style="width:' + TR_SP + 'px"><col style="width:' + TR_AC + 'px">' +
      '<col style="width:' + TR_ZR + 'px"><col style="width:' + TR_ZO + 'px">' +
      '<col style="width:' + TR_ZH + 'px"><col style="width:' + TR_RE + 'px">' +
      '<col style="width:' + TR_LN + 'px"><col style="width:' + TR_GP + 'px">' + '</colgroup><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="rpr' + (ri === v.act ? ' act' : '') + '" data-rsr="' + ri + '">';
      for (var k = 1; k <= 33; k++) {
        out += '<td class="rpc' + (k % 11 === 0 ? ' zline' : '') + (row.r.indexOf(k) >= 0 ? ' on' : '') +
          '" data-rsn="' + k + '"><i>' + pad(k) + '</i></td>';
      }
      out += '<td class="rpsp" colspan="8"></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function trSelLabels(FW, v) {
    v = v || trSelData();
    var out = '<table class="gtb gtb2 gtb9" style="width:' + FW + 'px"><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="rpr' + (ri === v.act ? ' act' : '') + '" data-rsr="' + ri + '">' +
        '<td class="rplb" colspan="2"><i class="rpo"></i><span>选号</span></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function trSelBar(v) {
    v = v || trSelData();
    return '<div class="bsbar rsbar">' +
      '<button onclick="TBRS_ADD()">添加预选</button>' +
      '<button onclick="TBRS_DEL()">删除</button>' +
      '<button onclick="TBRS_UP()">上移</button>' +
      '<button onclick="TBRS_DOWN()">下移</button>' +
      '<button onclick="TBRS_CLR()">清空</button>' +
      '<button onclick="TBRS_FOLD()">' + (v.fold ? '展开' : '收起') + '</button>' +
      '</div>';
  }
  window.TBRS_ADD = function () {
    var v = trSelData();
    if (v.rows.length >= TBPS_MAX) { toast('最多 ' + TBPS_MAX + ' 行预选'); return; }
    v.rows.push({ r: [] }); v.act = v.rows.length - 1; trSelSave(v); tbRRe();
  };
  window.TBRS_DEL = function () {
    var v = trSelData();
    if (v.rows.length <= 1) { toast('至少留 1 行预选'); return; }
    v.rows.splice(v.act, 1);
    if (v.act >= v.rows.length) v.act = v.rows.length - 1;
    trSelSave(v); tbRRe();
  };
  window.TBRS_UP = function () {
    var v = trSelData();
    if (v.act <= 0) { toast('已经在最上面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act - 1; v.rows.splice(v.act, 0, t); trSelSave(v); tbRRe();
  };
  window.TBRS_DOWN = function () {
    var v = trSelData();
    if (v.act >= v.rows.length - 1) { toast('已经在最下面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act + 1; v.rows.splice(v.act, 0, t); trSelSave(v); tbRRe();
  };
  window.TBRS_CLR = function () {
    var v = trSelData();
    v.rows[v.act].r = []; trSelSave(v); tbRRe();
    toast('已清空当前选号行');
  };
  window.TBRS_FOLD = function () {
    var v = trSelData();
    v.fold = v.fold ? 0 : 1; trSelSave(v); tbRRe();
  };
  function tbRRe() {
    var gs = document.querySelector('#view .gtbs');
    var sl = gs ? gs.scrollLeft : 0, sy = window.scrollY || 0;
    render();
    var g2 = document.querySelector('#view .gtbs');
    if (g2) g2.scrollLeft = sl;
    try { window.scrollTo(0, sy); } catch (e) { }
  }

  function gridBlue(rows, noBar) {
    rows = rows || trendRows();
    var h = '<div class="gridwrap"><table class="g33"><thead><tr><th class="lh">期号</th>';
    for (var n = 1; n <= 16; n++) h += '<th data-hl="' + n + '">' + pad(n) + '</th>';
    h += '</tr></thead><tbody>';
    rows.slice().reverse().forEach(function (d, ri) {
      h += '<tr' + (ri % 2 ? ' class="alt"' : '') + '><td class="lh">' + d[0] + '</td>';
      for (var k = 1; k <= 16; k++) {
        var on = d[3] === k;
        h += '<td class="cell"><span class="d' + (on ? ' on blue' : ' dim') + '">' + (on ? pad(k) : '·') + '</span></td>';
      }
      h += '</tr>';
    });
    h += '</tbody></table></div>';
    h += trendMoreBar(rows.length);
    return h;
  }

  // ---------- v1406：基本走势整表 ----------
  // 参考主流走势图的做法：一期一行 → 期号 | 星期 | 一区/二区/三区 01-33 | 蓝球 01-16 |
  // 和值 / 跨度 / 区间比 / 奇偶比。开出的号画球，没开出的格子写「距上次开出的期数」，
  // 蓝球把相邻两期连成折线。表宽约 1240px，手机上横着滑。
  var TB_CW = 20, TB_RH = 28, TB_LW = 64, TB_WW = 32, TB_SW = 42;
  function tbZone(n) { return n <= 11 ? 0 : (n <= 22 ? 1 : 2); }
  // ---------------------------------------------- v1472：和值走势（区间分布 / 和值形态 / 和尾分布）
  var SUMMB = [[21, 60], [61, 70], [71, 80], [81, 90], [91, 100], [101, 110],
    [111, 120], [121, 130], [131, 140], [141, 150], [151, 160], [161, 183]];
  var SMXW = 104, SMXB = 26, SMVW = 44, SMBW = 54, SMPW = 32, SMAW = 34, SMTW = 34, SMDW = 30;
  function sumBinIdx(s) {
    for (var b = 0; b < SUMMB.length; b++) if (s >= SUMMB[b][0] && s <= SUMMB[b][1]) return b;
    return SUMMB.length - 1;
  }
  function sumTrend() {
    var rows = trendRows(), n = rows.length, i, k;
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    var off = ALL.length - n; if (off < 0) { ALL = rows; off = 0; }
    var lastB = [], lastP = [-1, -1], lastW = [], mv = {};
    for (i = 0; i < SUMMB.length; i++) lastB[i] = -1;
    for (i = 0; i < 10; i++) lastW[i] = -1;
    for (i = 0; i < ALL.length; i++) {
      var dd = ALL[i], s = dSum(dd), p = s % 2, tail = s % 10;
      if (i >= off) {
        var o = { s: s, tail: tail, amp: i > 0 ? Math.abs(s - dSum(ALL[i - 1])) : 0, bin: [], pw: [0, 0], w: [] };
        for (k = 0; k < SUMMB.length; k++) o.bin[k] = (s >= SUMMB[k][0] && s <= SUMMB[k][1]) ? -1 : (i - lastB[k]);
        o.pw[0] = (p === 1) ? -1 : (i - lastP[0]);
        o.pw[1] = (p === 0) ? -1 : (i - lastP[1]);
        for (k = 0; k < 10; k++) o.w[k] = (tail === k) ? -1 : (i - lastW[k]);
        mv[i] = o;
      }
      lastB[sumBinIdx(s)] = i; lastP[p] = i; lastW[tail] = i;
    }
    var FW = TB_LW + TB_WW;
    var W = SMXW + SMXB + SMVW + SUMMB.length * SMBW + 3 * SMPW + SMTW + 10 * SMDW;
    var cg = '<col style="width:' + SMXW + 'px"><col style="width:' + SMXB + 'px">' +
      '<col style="width:' + SMVW + 'px">' +
      new Array(SUMMB.length + 1).join('<col style="width:' + SMBW + 'px">') +
      '<col style="width:' + SMPW + 'px"><col style="width:' + SMPW + 'px"><col style="width:' + SMAW + 'px">' +
      '<col style="width:' + SMTW + 'px">' +
      new Array(11).join('<col style="width:' + SMDW + 'px">');
    var htop = '<div class="gtbs"><div class="gtbi" style="width:' + W + 'px">' +
      '<table class="gtb gtbsum" style="width:' + W + 'px"><colgroup>' + cg + '</colgroup><thead>' +
      '<tr class="gh">' +
      '<th class="g-h" colspan="2">开奖号码</th>' +
      '<th class="g-h st" rowspan="2">和值</th>' +
      '<th class="g-h zline" colspan="' + SUMMB.length + '">红球和值区间分布</th>' +
      '<th class="g-h zline" colspan="3">和值形态</th>' +
      '<th class="g-h st" rowspan="2">和尾</th>' +
      '<th class="g-h" colspan="10">和尾分布</th></tr>' +
      '<tr class="gh2"><th class="ogx">红球</th><th class="ogb">蓝球</th>';
    for (k = 0; k < SUMMB.length; k++) {
      htop += '<th' + (k === 0 ? ' class="zline"' : '') + '>' + SUMMB[k][0] + '-' + SUMMB[k][1] + '</th>';
    }
    htop += '<th class="zline">奇</th><th>偶</th><th>振幅</th>';
    for (k = 0; k < 10; k++) htop += '<th' + (k === 0 ? ' class="zline"' : '') + '>' + k + '</th>';
    htop += '</tr></thead><tbody>';
    var h = '', hf = '';
    for (i = n - 1; i >= 0; i--) {
      var ai = off + i, ov = mv[ai], row = rows[i];
      var altc = ((n - 1 - i) % 2 ? ' class="alt"' : '');
      var wdn = wdOf(row); if (wdn === 0) wdn = 7;
      hf += '<tr' + altc + ' data-ti="' + i + '"><td class="lh" data-td="' + i + '"><span class="iss">' + row[0] + '</span></td>' +
        '<td class="lw"><span class="iss">' + wdn + '</span></td></tr>';
      h += '<tr' + altc + ' data-ti="' + i + '">';
      var reds = row[2].slice().sort(function (a, b2) { return a - b2; });
      h += '<td class="c ogx">';
      for (k = 0; k < 6; k++) h += '<b class="xb">' + pad(reds[k]) + '</b>';
      h += '</td><td class="c ogb"><b class="xbb">' + pad(row[3]) + '</b></td>';
      h += '<td class="smc sv">' + ov.s + '</td>';
      for (k = 0; k < SUMMB.length; k++) {
        h += ov.bin[k] === -1
          ? '<td class="smc sbin"><b class="sk">' + ov.s + '</b></td>'
          : '<td class="smc sbin"><i class="om">' + ov.bin[k] + '</i></td>';
      }
      h += ov.pw[0] === -1
        ? '<td class="smc sp"><b class="skp">奇</b></td>'
        : '<td class="smc sp"><i class="om">' + ov.pw[0] + '</i></td>';
      h += ov.pw[1] === -1
        ? '<td class="smc sp"><b class="skp skb">偶</b></td>'
        : '<td class="smc sp"><i class="om">' + ov.pw[1] + '</i></td>';
      h += '<td class="smc sam">' + ov.amp + '</td>';
      h += '<td class="smc stl">' + ov.tail + '</td>';
      for (k = 0; k < 10; k++) {
        h += ov.w[k] === -1
          ? '<td class="smc stw"><b class="skw">' + ov.tail + '</b></td>'
          : '<td class="smc stw"><i class="om ow">' + ov.w[k] + '</i></td>';
      }
      h += '</tr>';
    }
    var sm = smSumRows(rows, n, ALL), sv = smSelData();
    var hfix = '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2" style="width:' + FW + 'px"><colgroup>' +
      '<col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px"></colgroup><thead>' +
      '<tr class="gh"><th class="h0" style="width:' + TB_LW + 'px;height:44px">期号</th>' +
      '<th class="h1" style="width:' + TB_WW + 'px;height:44px">星期</th></tr></thead>' +
      '<tbody>' + hf + sm.l + '</tbody></table>' +
      (sv.fold ? '' : smSelLabels(FW, sv)) + '</div>';
    // v1489：期数统一成「N期 ▾」下拉，与宽表其余页一致；档位仍是 30 / 50 / 100
    var tnCur = state.trendN || 30;
    var out = '<div class="trend-tools tp-row" style="margin-bottom:8px"><span class="tt-lab">期数</span>' +
      '<div class="tpdropw tpd-l">' +
      '<button class="pill tpdrop-b on" onclick="TB_TP_TOGGLE(event)">' + tnCur + '期' +
      '<svg class="tpdrop-i" viewBox="0 0 24 24"><path d="M8 11l4 4 4-4"/></svg></button>' +
      '<div class="tpdrop" id="tpDrop">' +
      [30, 50, 100].map(function (n) {
        return '<button class="tpdrop-o' + (tnCur === n ? ' on' : '') + '" onclick="WKN(' + n + ')">' + n + ' 期</button>';
      }).join('') +
      '</div></div></div>';
    out += '<div class="gtbsw">' + hfix + htop + h + sm.h + '</tbody></table>' +
      (sv.fold ? '' : smSelGrid(W, sv)) + '</div></div></div>';
    out += smSelBar(sv);
    out += '<div class="legend"><span><i style="background:#e5484d"></i>本期和值落在这个区间</span>' +
      '<span><i style="background:#4fb3c2"></i>奇 / 偶</span>' +
      '<span><i style="background:#d8a24a"></i>和值尾</span>' +
      '<span>格内数字 = 遗漏期数</span></div>';
    return out;
  }

  // ---------------------------------------------- v1477：和尾走势页（和尾分布 / 和尾形态 / 振幅 / 振幅走势）
  // 参考版式：期号 | 星期 | 开奖号码（红球一格里连排 + 蓝球格） | 和值 | 和尾 |
  //          和尾分布 0-9 | 和尾形态（奇偶 大小 质合 012路） | 振幅 | 和尾振幅走势 0-9
  var STVW = 34, STPW = 32, STAW = 34, STWW = 30;
  var ISS_IDX = null, ISS_N = 0;
  function issIdx(iss) {
    if (!ISS_IDX || ISS_N !== D.all.length) {
      ISS_IDX = {}; for (var q = 0; q < D.all.length; q++) ISS_IDX[D.all[q][0]] = q;
      ISS_N = D.all.length;
    }
    var v = ISS_IDX[iss]; return (v == null) ? -1 : v;
  }
  function tailBig(t) { return t >= 5 ? 0 : 1; }                                      // 0 大 / 1 小
  function tailPri(t) { return (t === 2 || t === 3 || t === 5 || t === 7) ? 0 : 1; }   // 0 质 / 1 合
  function tailAmpOf(d) {
    var ai = issIdx(d[0]);
    if (ai <= 0) return 0;
    return Math.abs((dSum(d) % 10) - (dSum(D.all[ai - 1]) % 10));
  }
  function stStatCol(c) { return (c >= 4 && c <= 13) || (c >= 14 && c <= 22) || (c >= 24 && c <= 33); }
  function stHitCols(d) {
    var s = dSum(d), t = s % 10, ap = tailAmpOf(d), o = [];
    o.push(4 + t);
    o.push(t % 2 ? 14 : 15);
    o.push(16 + tailBig(t));
    o.push(18 + tailPri(t));
    o.push(20 + (t % 3));
    o.push(24 + ap);
    return o;
  }
  function stSumRows(rows, n, ALL) {
    var C = 34, cnt = [], maxM = [], maxR = [], curM = [], curR = [], avg = [], c, i, k;
    for (c = 0; c < C; c++) { cnt[c] = 0; maxM[c] = 0; maxR[c] = 0; curM[c] = 0; curR[c] = 0; }
    for (i = n - 1; i >= 0; i--) {
      var hs = stHitCols(rows[i]), hid = {};
      for (k = 0; k < hs.length; k++) hid[hs[k]] = 1;
      for (c = 0; c < C; c++) {
        if (!stStatCol(c)) continue;
        if (hid[c]) {
          cnt[c]++; curR[c]++; if (curR[c] > maxR[c]) maxR[c] = curR[c];
          if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curM[c] = 0;
        } else {
          curM[c]++; if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curR[c] = 0;
        }
      }
    }
    if (ALL && ALL.length) {
      var keys = [], hm;
      for (c = 0; c < C; c++) if (stStatCol(c)) keys.push(c);
      hm = tbHistMissMany(ALL, keys, stHitCols);
      for (c = 0; c < C; c++) if (stStatCol(c)) { avg[c] = hm[c].avg; maxM[c] = hm[c].max; }
    } else {
      for (c = 0; c < C; c++) if (stStatCol(c)) avg[c] = cnt[c] ? Math.floor((n - cnt[c]) / cnt[c] + 0.5) : n;
    }
    var defs = [['出现次数', cnt], ['平均遗漏', avg], ['最大遗漏', maxM], ['最大连出', maxR]];
    var h = '', hl = '';
    defs.forEach(function (d, si) {
      h += '<tr class="sumr' + (si % 2 ? ' alt' : '') + '">';
      for (var c2 = 0; c2 < C; c2++) {
        if (!stStatCol(c2)) { h += '<td class="c sum stx"></td>'; continue; }
        var zl = (c2 === 4 || c2 === 14 || c2 === 24) ? ' zline' : '';
        h += '<td class="c sum sag' + zl + '">' + d[1][c2] + '</td>';
      }
      h += '</tr>';
      hl += '<tr class="suml"><td class="summ" colspan="2">' + d[0] + '</td></tr>';
    });
    return { h: h, l: hl };
  }
  function stSelData() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem('ssq_tpseltail') || 'null'); } catch (e) { }
    if (!v || !v.rows || !v.rows.length) v = { act: 0, fold: 0, rows: [{ c: [] }, { c: [] }, { c: [] }] };
    v.rows.forEach(function (x) { if (!x.c) x.c = []; });
    if (v.act == null || v.act >= v.rows.length) v.act = 0;
    return v;
  }
  function stSelSave(v) { try { localStorage.setItem('ssq_tpseltail', JSON.stringify(v)); } catch (e) { } }
  function stSelName(c) {
    if (c >= 4 && c <= 13) return String(c - 4);
    if (c === 14) return '奇';
    if (c === 15) return '偶';
    if (c === 16) return '大';
    if (c === 17) return '小';
    if (c === 18) return '质';
    if (c === 19) return '合';
    if (c >= 20 && c <= 22) return String(c - 20);
    if (c >= 24 && c <= 33) return String(c - 24);
    return '';
  }
  function stSelGrid(W, v) {
    v = v || stSelData();
    var out = '<table class="gtb gtbstls" style="width:' + W + 'px"><colgroup>' +
      '<col style="width:' + SMXW + 'px"><col style="width:' + SMXB + 'px">' +
      '<col style="width:' + SMVW + 'px"><col style="width:' + STVW + 'px">' +
      new Array(11).join('<col style="width:' + STWW + 'px">') +
      new Array(7).join('<col style="width:' + STPW + 'px">') +
      new Array(4).join('<col style="width:' + STPW + 'px">') +
      '<col style="width:' + STAW + 'px">' +
      new Array(11).join('<col style="width:' + STWW + 'px">') + '</colgroup><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="stsr' + (ri === v.act ? ' act' : '') + '" data-sttr="' + ri + '">';
      out += '<td class="stsb" colspan="4"></td>';
      for (var c = 4; c < 34; c++) {
        if (!stStatCol(c)) { out += '<td class="stsb"></td>'; continue; }
        var zl = (c === 4 || c === 14 || c === 24) ? ' stz' : '';
        out += '<td class="stsc' + zl + (row.c.indexOf(c) >= 0 ? ' on' : '') + '" data-stc="' + c + '"><i>' +
          stSelName(c) + '</i></td>';
      }
      out += '</tr>';
    });
    return out + '</tbody></table>';
  }
  function stSelLabels(FW, v) {
    v = v || stSelData();
    var out = '<table class="gtb gtb2 gtbstll" style="width:' + FW + 'px"><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="stsl' + (ri === v.act ? ' act' : '') + '" data-sttr="' + ri + '">' +
        '<td class="stlb" colspan="2"><i class="stlp"></i><span>选号</span></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function stSelBar(v) {
    v = v || stSelData();
    return '<div class="bsbar rsbar">' +
      '<button onclick="TBST_ADD()">添加预选</button>' +
      '<button onclick="TBST_DEL()">删除</button>' +
      '<button onclick="TBST_UP()">上移</button>' +
      '<button onclick="TBST_DOWN()">下移</button>' +
      '<button onclick="TBST_CLR()">清空</button>' +
      '<button onclick="TBST_FOLD()">' + (v.fold ? '展开' : '收起') + '</button>' +
      '</div>';
  }
  function stRe() {
    var gs = document.querySelector('#view .gtbs');
    var sl = gs ? gs.scrollLeft : 0, sy = window.scrollY || 0;
    render();
    var g2 = document.querySelector('#view .gtbs');
    if (g2) g2.scrollLeft = sl;
    try { window.scrollTo(0, sy); } catch (e) { }
  }
  window.TBST_ADD = function () {
    var v = stSelData();
    if (v.rows.length >= 5) { toast('最多 5 行预选'); return; }
    v.rows.push({ c: [] }); v.act = v.rows.length - 1; stSelSave(v); stRe();
  };
  window.TBST_DEL = function () {
    var v = stSelData();
    if (v.rows.length <= 1) { toast('至少留 1 行预选'); return; }
    v.rows.splice(v.act, 1);
    if (v.act >= v.rows.length) v.act = v.rows.length - 1;
    stSelSave(v); stRe();
  };
  window.TBST_UP = function () {
    var v = stSelData();
    if (v.act <= 0) { toast('已经在最上面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act - 1; v.rows.splice(v.act, 0, t); stSelSave(v); stRe();
  };
  window.TBST_DOWN = function () {
    var v = stSelData();
    if (v.act >= v.rows.length - 1) { toast('已经在最下面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act + 1; v.rows.splice(v.act, 0, t); stSelSave(v); stRe();
  };
  window.TBST_CLR = function () {
    var v = stSelData();
    v.rows[v.act].c = []; stSelSave(v); stRe();
    toast('已清空当前选号行');
  };
  window.TBST_FOLD = function () {
    var v = stSelData();
    v.fold = v.fold ? 0 : 1; stSelSave(v); stRe();
  };
  (function () {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var cell = t.closest('#view .gtbstls td[data-stc]');
      if (cell) {
        var row = cell.closest('tr[data-sttr]'), c = +cell.getAttribute('data-stc');
        var v = stSelData();
        if (row) {
          var r2 = +row.getAttribute('data-sttr');
          if (r2 === v.act) {
            var arr = v.rows[v.act].c, k = arr.indexOf(c);
            if (k >= 0) arr.splice(k, 1); else arr.push(c);
            stSelSave(v); stRe(); return;
          }
          v.act = r2; stSelSave(v); stRe(); return;
        }
        return;
      }
      var lab = t.closest('#view .gtbstll tr[data-sttr]');
      if (lab) {
        var v3 = stSelData();
        v3.act = +lab.getAttribute('data-sttr');
        stSelSave(v3); stRe();
      }
    });
  })();
  function tailTrend() {
    var rows = trendRows(), n = rows.length, i, k;
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    var off = ALL.length - n; if (off < 0) { ALL = rows; off = 0; }
    var lW = [], lP = [-1, -1], lBS = [-1, -1], lZC = [-1, -1], lRD = [-1, -1, -1], lAP = [], mv = {};
    for (i = 0; i < 10; i++) { lW[i] = -1; lAP[i] = -1; }
    var prev = -1;
    for (i = 0; i < ALL.length; i++) {
      var dd = ALL[i], s = dSum(dd), t = s % 10, ap = (i ? Math.abs(t - prev) : 0);
      if (i >= off) {
        var o = { s: s, t: t, ap: ap, w: [], pw: [0, 0], bs: [0, 0], zc: [0, 0], rd: [0, 0, 0], aw: [] };
        for (k = 0; k < 10; k++) o.w[k] = (t === k) ? -1 : (i - lW[k]);
        o.pw[0] = (t % 2 === 1) ? -1 : (i - lP[0]);
        o.pw[1] = (t % 2 === 0) ? -1 : (i - lP[1]);
        var bg = tailBig(t), pm = tailPri(t), rd = t % 3;
        o.bs[bg] = -1; o.bs[1 - bg] = i - lBS[1 - bg];
        o.zc[pm] = -1; o.zc[1 - pm] = i - lZC[1 - pm];
        for (k = 0; k < 3; k++) o.rd[k] = (rd === k) ? -1 : (i - lRD[k]);
        for (k = 0; k < 10; k++) o.aw[k] = (ap === k) ? -1 : (i - lAP[k]);
        mv[i] = o;
      }
      lW[t] = i; lP[t % 2] = i; lBS[tailBig(t)] = i; lZC[tailPri(t)] = i; lRD[t % 3] = i; lAP[ap] = i;
      prev = t;
    }
    var FW = TB_LW + TB_WW;
    var W = SMXW + SMXB + SMVW + STVW + 10 * STWW + 6 * STPW + 3 * STPW + STAW + 10 * STWW;
    var cg = '<col style="width:' + SMXW + 'px"><col style="width:' + SMXB + 'px">' +
      '<col style="width:' + SMVW + 'px"><col style="width:' + STVW + 'px">' +
      new Array(11).join('<col style="width:' + STWW + 'px">') +
      new Array(7).join('<col style="width:' + STPW + 'px">') +
      new Array(4).join('<col style="width:' + STPW + 'px">') +
      '<col style="width:' + STAW + 'px">' +
      new Array(11).join('<col style="width:' + STWW + 'px">');
    var htop = '<div class="gtbs"><div class="gtbi" style="width:' + W + 'px">' +
      '<table class="gtb gtbtail" style="width:' + W + 'px"><colgroup>' + cg + '</colgroup><thead>' +
      '<tr class="gh">' +
      '<th class="g-h" colspan="2">开奖号码</th>' +
      '<th class="g-h st" rowspan="2">和值</th>' +
      '<th class="g-h st" rowspan="2">和尾</th>' +
      '<th class="g-h zline" colspan="10">和尾分布</th>' +
      '<th class="g-h zline" colspan="9">和尾形态</th>' +
      '<th class="g-h st zline" rowspan="2">振幅</th>' +
      '<th class="g-h zline" colspan="10">和尾振幅走势</th></tr>' +
      '<tr class="gh2"><th class="ogx">红球</th><th class="ogb">蓝球</th>';
    for (k = 0; k < 10; k++) htop += '<th' + (k === 0 ? ' class="zline"' : '') + '>' + k + '</th>';
    htop += '<th class="zline">奇</th><th>偶</th><th>大</th><th>小</th><th>质</th><th>合</th><th>0</th><th>1</th><th>2</th>';
    for (k = 0; k < 10; k++) htop += '<th' + (k === 0 ? ' class="zline"' : '') + '>' + k + '</th>';
    htop += '</tr></thead><tbody>';
    var h = '', hf = '';
    for (i = n - 1; i >= 0; i--) {
      var ai = off + i, ov = mv[ai], row = rows[i];
      var altc = ((n - 1 - i) % 2 ? ' class="alt"' : '');
      var wdn = wdOf(row); if (wdn === 0) wdn = 7;
      hf += '<tr' + altc + ' data-ti="' + i + '"><td class="lh" data-td="' + i + '"><span class="iss">' + row[0] + '</span></td>' +
        '<td class="lw"><span class="iss">' + wdn + '</span></td></tr>';
      h += '<tr' + altc + ' data-ti="' + i + '">';
      var reds = row[2].slice().sort(function (a, b2) { return a - b2; });
      h += '<td class="c ogx">';
      for (k = 0; k < 6; k++) h += '<b class="xb">' + pad(reds[k]) + '</b>';
      h += '</td><td class="c ogb"><b class="xbb">' + pad(row[3]) + '</b></td>';
      h += '<td class="smc sv">' + ov.s + '</td><td class="smc sv stl">' + ov.t + '</td>';
      for (k = 0; k < 10; k++) {
        h += ov.w[k] === -1
          ? '<td class="smc stw' + (k === 0 ? ' zline' : '') + '"><b class="sk">' + ov.t + '</b></td>'
          : '<td class="smc stw' + (k === 0 ? ' zline' : '') + '"><i class="om ow">' + ov.w[k] + '</i></td>';
      }
      h += ov.pw[0] === -1 ? '<td class="smc sp zline"><b class="skp">奇</b></td>' : '<td class="smc sp zline"><i class="om ow">' + ov.pw[0] + '</i></td>';
      h += ov.pw[1] === -1 ? '<td class="smc sp"><b class="skp">偶</b></td>' : '<td class="smc sp"><i class="om ow">' + ov.pw[1] + '</i></td>';
      h += ov.bs[0] === -1 ? '<td class="smc sp"><b class="skw">大</b></td>' : '<td class="smc sp"><i class="om ow">' + ov.bs[0] + '</i></td>';
      h += ov.bs[1] === -1 ? '<td class="smc sp"><b class="skw">小</b></td>' : '<td class="smc sp"><i class="om ow">' + ov.bs[1] + '</i></td>';
      h += ov.zc[0] === -1 ? '<td class="smc sp"><b class="skp">质</b></td>' : '<td class="smc sp"><i class="om ow">' + ov.zc[0] + '</i></td>';
      h += ov.zc[1] === -1 ? '<td class="smc sp"><b class="skp">合</b></td>' : '<td class="smc sp"><i class="om ow">' + ov.zc[1] + '</i></td>';
      for (k = 0; k < 3; k++) {
        h += ov.rd[k] === -1 ? '<td class="smc sp"><b class="skw">' + k + '</b></td>' : '<td class="smc sp"><i class="om ow">' + ov.rd[k] + '</i></td>';
      }
      h += '<td class="smc sam zline">' + ov.ap + '</td>';
      for (k = 0; k < 10; k++) {
        h += ov.aw[k] === -1
          ? '<td class="smc saw' + (k === 0 ? ' zline' : '') + '"><b class="skp">' + ov.ap + '</b></td>'
          : '<td class="smc saw' + (k === 0 ? ' zline' : '') + '"><i class="om ow">' + ov.aw[k] + '</i></td>';
      }
      h += '</tr>';
    }
    var sm = stSumRows(rows, n, ALL), sv = stSelData();
    var hfix = '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2" style="width:' + FW + 'px"><colgroup>' +
      '<col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px"></colgroup><thead>' +
      '<tr class="gh"><th class="h0" style="width:' + TB_LW + 'px;height:44px">期号</th>' +
      '<th class="h1" style="width:' + TB_WW + 'px;height:44px">星期</th></tr></thead>' +
      '<tbody>' + hf + sm.l + '</tbody></table>' +
      (sv.fold ? '' : stSelLabels(FW, sv)) + '</div>';
    // v1489：期数统一成「N期 ▾」下拉，与宽表其余页一致；档位仍是 30 / 50 / 100
    var tnCur = state.trendN || 30;
    var out = '<div class="trend-tools tp-row" style="margin-bottom:8px"><span class="tt-lab">期数</span>' +
      '<div class="tpdropw tpd-l">' +
      '<button class="pill tpdrop-b on" onclick="TB_TP_TOGGLE(event)">' + tnCur + '期' +
      '<svg class="tpdrop-i" viewBox="0 0 24 24"><path d="M8 11l4 4 4-4"/></svg></button>' +
      '<div class="tpdrop" id="tpDrop">' +
      [30, 50, 100].map(function (n) {
        return '<button class="tpdrop-o' + (tnCur === n ? ' on' : '') + '" onclick="WKN(' + n + ')">' + n + ' 期</button>';
      }).join('') +
      '</div></div></div>';
    out += '<div class="gtbsw">' + hfix + htop + h + sm.h + '</tbody></table>' +
      (sv.fold ? '' : stSelGrid(W, sv)) + '</div></div></div>';
    out += stSelBar(sv);
    out += '<div class="legend"><span><i style="background:#e5484d"></i>本期和尾命中</span>' +
      '<span><i style="background:#4fb3c2"></i>奇/偶 · 质/合</span>' +
      '<span><i style="background:#d8a24a"></i>大/小 · 0-1-2 路</span>' +
      '<span>格内数字 = 遗漏</span></div>';
    return out;
  }
  // v1477：和尾走势折线（尾分布命中格 / 振幅走势命中格）
  function tbTailLines() {
    var tb = document.querySelector('#view .gtbs .gtb.gtbtail');
    if (!tb || !tb.parentNode) return;
    var wrap = tb.parentNode;
    var old = wrap.querySelector('svg.gtlt');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var rows = tb.querySelectorAll('tbody tr');
    if (rows.length < 2) return;
    var box = wrap.getBoundingClientRect();
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'gtls gtlt');
    svg.setAttribute('width', box.width);
    svg.setAttribute('height', box.height);
    svg.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:4';
    [['stw', '#e5484d'], ['saw', '#4fb3c2']].forEach(function (cfg) {
      var pts = [], i, el, rc;
      for (i = 0; i < rows.length; i++) {
        el = rows[i].querySelector('td.' + cfg[0] + ' b');
        if (!el) { pts.push(null); continue; }
        rc = el.getBoundingClientRect();
        pts.push({ x: rc.left - box.left + rc.width / 2, y: rc.top - box.top + rc.height / 2 });
      }
      for (i = 0; i < pts.length - 1; i++) {
        if (!pts[i] || !pts[i + 1]) continue;
        var ln = document.createElementNS(NS, 'line');
        ln.setAttribute('x1', pts[i].x.toFixed(1));
        ln.setAttribute('y1', pts[i].y.toFixed(1));
        ln.setAttribute('x2', pts[i + 1].x.toFixed(1));
        ln.setAttribute('y2', pts[i + 1].y.toFixed(1));
        ln.style.stroke = cfg[1];
        ln.style.strokeWidth = '1.3';
        ln.style.strokeLinecap = 'round';
        svg.appendChild(ln);
      }
    });
    wrap.appendChild(svg);
  }

  // ---------------------------------------------- v1478：红球 012 路走势页（参照大宽表）
  // 版式：期号 | 星期 | 开奖号码（红球一格连排 + 蓝球格） | 0 路 11 | 1 路 11 | 2 路 11 |
  //       红球分析（012 路比 / 奇偶比 / 和值 / 跨度 / AC）
  var RD_ROADS = [
    [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33],
    [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31],
    [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32]
  ];
  var RD_XW = 104, RD_XB = 26, RD_NW = 32;
  var RD_RW = 58, RD_OW = 46, RD_SW = 44, RD_KW = 36, RD_AW = 34;
  var RD_C = 40;
  function rdColOf(n) {
    var r = n % 3, i = (n - r) / 3;
    if (r === 0) return 2 + (i - 1);
    if (r === 1) return 13 + i;
    return 24 + i;
  }
  function rdNoOfCol(c) {
    if (c >= 2 && c <= 12) return pad(3 * (c - 1));
    if (c >= 13 && c <= 23) return pad(3 * (c - 13) + 1);
    if (c >= 24 && c <= 34) return pad(3 * (c - 24) + 2);
    return '';
  }
  function rdStatCol(c) { return c >= 2 && c <= 34; }
  function rdHitCols(d) {
    var o = [], i;
    for (i = 0; i < d[2].length; i++) o.push(rdColOf(d[2][i]));
    return o;
  }
  function rdIsZ(c) { return c === 2 || c === 13 || c === 24 || c >= 35; }
  function rdSumRows(rows, n, ALL) {
    var cnt = [], maxM = [], maxR = [], curM = [], curR = [], avg = [], c, i, k;
    for (c = 0; c < RD_C; c++) { cnt[c] = 0; maxM[c] = 0; maxR[c] = 0; curM[c] = 0; curR[c] = 0; }
    for (i = n - 1; i >= 0; i--) {
      var hs = rdHitCols(rows[i]), hid = {};
      for (k = 0; k < hs.length; k++) hid[hs[k]] = 1;
      for (c = 0; c < RD_C; c++) {
        if (!rdStatCol(c)) continue;
        if (hid[c]) {
          cnt[c]++; curR[c]++; if (curR[c] > maxR[c]) maxR[c] = curR[c];
          if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curM[c] = 0;
        } else {
          curM[c]++; if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curR[c] = 0;
        }
      }
    }
    if (ALL && ALL.length) {
      var keys = [], hm;
      for (c = 0; c < RD_C; c++) if (rdStatCol(c)) keys.push(c);
      hm = tbHistMissMany(ALL, keys, rdHitCols);
      for (c = 0; c < RD_C; c++) if (rdStatCol(c)) { avg[c] = hm[c].avg; maxM[c] = hm[c].max; }
    } else {
      for (c = 0; c < RD_C; c++) if (rdStatCol(c)) avg[c] = cnt[c] ? Math.floor((n - cnt[c]) / cnt[c] + 0.5) : n;
    }
    var defs = [['出现次数', cnt], ['平均遗漏', avg], ['最大遗漏', maxM], ['最大连出', maxR]];
    var h = '', hl = '';
    defs.forEach(function (d, si) {
      h += '<tr class="sumr' + (si % 2 ? ' alt' : '') + '">';
      for (var c2 = 0; c2 < RD_C; c2++) {
        if (!rdStatCol(c2)) { h += '<td class="grc grx"></td>'; continue; }
        h += '<td class="grc grv' + (rdIsZ(c2) ? ' grz' : '') + '">' + d[1][c2] + '</td>';
      }
      h += '</tr>';
      hl += '<tr class="suml"><td class="summ" colspan="2">' + d[0] + '</td></tr>';
    });
    return { h: h, l: hl };
  }
  function rdSelData() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem('ssq_tpselroad') || 'null'); } catch (e) { }
    if (!v || !v.rows || !v.rows.length) v = { act: 0, fold: 0, rows: [{ c: [] }, { c: [] }, { c: [] }] };
    v.rows.forEach(function (x) { if (!x.c) x.c = []; });
    if (v.act == null || v.act >= v.rows.length) v.act = 0;
    return v;
  }
  function rdSelSave(v) { try { localStorage.setItem('ssq_tpselroad', JSON.stringify(v)); } catch (e) { } }
  function rdCols() {
    var cg = '<col style="width:' + RD_XW + 'px"><col style="width:' + RD_XB + 'px">' +
      new Array(34).join('<col style="width:' + RD_NW + 'px">') +
      '<col style="width:' + RD_RW + 'px"><col style="width:' + RD_OW + 'px">' +
      '<col style="width:' + RD_SW + 'px"><col style="width:' + RD_KW + 'px"><col style="width:' + RD_AW + 'px">';
    return cg;
  }
  function rdSelGrid(W, v) {
    v = v || rdSelData();
    var out = '<table class="gtb gtbror" style="width:' + W + 'px"><colgroup>' + rdCols() + '</colgroup><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="grsr' + (ri === v.act ? ' act' : '') + '" data-grtr="' + ri + '">';
      out += '<td class="grsb" colspan="2"></td>';
      for (var c = 2; c < 35; c++) {
        out += '<td class="grsc' + (rdIsZ(c) ? ' grz' : '') + (row.c.indexOf(c) >= 0 ? ' on' : '') +
          '" data-grc="' + c + '"><i>' + rdNoOfCol(c) + '</i></td>';
      }
      out += '<td class="grsb" colspan="5"></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function rdSelLabels(FW, v) {
    v = v || rdSelData();
    var out = '<table class="gtb gtb2 gtbrol" style="width:' + FW + 'px"><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="grsl' + (ri === v.act ? ' act' : '') + '" data-grtr="' + ri + '">' +
        '<td class="grlb" colspan="2"><i class="grlp"></i><span>选号</span></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function rdSelBar(v) {
    v = v || rdSelData();
    return '<div class="bsbar rsbar">' +
      '<button onclick="TBRD_ADD()">添加预选</button>' +
      '<button onclick="TBRD_DEL()">删除</button>' +
      '<button onclick="TBRD_UP()">上移</button>' +
      '<button onclick="TBRD_DOWN()">下移</button>' +
      '<button onclick="TBRD_CLR()">清空</button>' +
      '<button onclick="TBRD_FOLD()">' + (v.fold ? '展开' : '收起') + '</button>' +
      '</div>';
  }
  function rdRe() {
    var gs = document.querySelector('#view .gtbs');
    var sl = gs ? gs.scrollLeft : 0, sy = window.scrollY || 0;
    render();
    var g2 = document.querySelector('#view .gtbs');
    if (g2) g2.scrollLeft = sl;
    try { window.scrollTo(0, sy); } catch (e) { }
  }
  window.TBRD_ADD = function () {
    var v = rdSelData();
    if (v.rows.length >= 5) { toast('最多 5 行预选'); return; }
    v.rows.push({ c: [] }); v.act = v.rows.length - 1; rdSelSave(v); rdRe();
  };
  window.TBRD_DEL = function () {
    var v = rdSelData();
    if (v.rows.length <= 1) { toast('至少留 1 行预选'); return; }
    v.rows.splice(v.act, 1);
    if (v.act >= v.rows.length) v.act = v.rows.length - 1;
    rdSelSave(v); rdRe();
  };
  window.TBRD_UP = function () {
    var v = rdSelData();
    if (v.act <= 0) { toast('已经在最上面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act - 1; v.rows.splice(v.act, 0, t); rdSelSave(v); rdRe();
  };
  window.TBRD_DOWN = function () {
    var v = rdSelData();
    if (v.act >= v.rows.length - 1) { toast('已经在最下面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act + 1; v.rows.splice(v.act, 0, t); rdSelSave(v); rdRe();
  };
  window.TBRD_CLR = function () {
    var v = rdSelData();
    v.rows[v.act].c = []; rdSelSave(v); rdRe();
    toast('已清空当前选号行');
  };
  window.TBRD_FOLD = function () {
    var v = rdSelData();
    v.fold = v.fold ? 0 : 1; rdSelSave(v); rdRe();
  };
  (function () {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var cell = t.closest('#view .gtbror td[data-grc]');
      if (cell) {
        var row = cell.closest('tr[data-grtr]'), c = +cell.getAttribute('data-grc');
        var v = rdSelData();
        if (row) {
          var r2 = +row.getAttribute('data-grtr');
          if (r2 === v.act) {
            var arr = v.rows[v.act].c, k = arr.indexOf(c);
            if (k >= 0) arr.splice(k, 1); else arr.push(c);
            rdSelSave(v); rdRe(); return;
          }
          v.act = r2; rdSelSave(v); rdRe(); return;
        }
        return;
      }
      var lab = t.closest('#view .gtbrol tr[data-grtr]');
      if (lab) {
        var v3 = rdSelData();
        v3.act = +lab.getAttribute('data-grtr');
        rdSelSave(v3); rdRe();
      }
    });
  })();
  function roadTrend() {
    var rows = trendRows(), n = rows.length, i, k, j;
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    var off = ALL.length - n; if (off < 0) { ALL = rows; off = 0; }
    var lastNo = [], mv = {};
    for (i = 0; i <= 33; i++) lastNo[i] = -1;
    for (i = 0; i < ALL.length; i++) {
      var dd = ALL[i];
      if (i >= off) {
        var o = { miss: [], hit: {}, c0: 0, c1: 0, c2: 0, od: 0, ev: 0, sum: dSum(dd), span: dSpan(dd), ac: dAC(dd) };
        for (k = 1; k <= 33; k++) o.miss[k] = (lastNo[k] < 0) ? (i + 1) : (i - lastNo[k]);
        for (k = 0; k < dd[2].length; k++) {
          var nn = dd[2][k];
          o.hit[nn] = 1;
          if (nn % 3 === 0) o.c0++; else if (nn % 3 === 1) o.c1++; else o.c2++;
          if (nn % 2) o.od++; else o.ev++;
        }
        mv[i] = o;
      }
      for (k = 0; k < dd[2].length; k++) lastNo[dd[2][k]] = i;
    }
    var FW = TB_LW + TB_WW;
    var W = RD_XW + RD_XB + 33 * RD_NW + RD_RW + RD_OW + RD_SW + RD_KW + RD_AW;
    var htop = '<div class="gtbs"><div class="gtbi" style="width:' + W + 'px">' +
      '<table class="gtb gtbroad" style="width:' + W + 'px"><colgroup>' + rdCols() + '</colgroup><thead>' +
      '<tr class="gh">' +
      '<th class="g-h" colspan="2">开奖号码</th>' +
      '<th class="g-h zline" colspan="33">红球号码分布</th>' +
      '<th class="g-h zline" colspan="5" rowspan="2">红球分析</th></tr>' +
      '<tr class="gh2"><th class="ogx">红球</th><th class="ogb">蓝球</th>' +
      '<th class="zline" colspan="11">0 路</th><th class="zline" colspan="11">1 路</th><th class="zline" colspan="11">2 路</th></tr>' +
      '<tr class="gh3"><th class="ogx ghx"></th><th class="ogb ghb"></th>';
    for (k = 0; k < 3; k++) for (j = 0; j < 11; j++) {
      htop += '<th' + (j === 0 ? ' class="zline"' : '') + '>' + pad(RD_ROADS[k][j]) + '</th>';
    }
    htop += '<th class="zline gzs">012 路比</th><th class="gzs">奇偶比</th><th class="gzs">和值</th><th class="gzs">跨度</th><th class="gzs">AC</th></tr></thead><tbody>';
    var h = '', hf = '';
    for (i = n - 1; i >= 0; i--) {
      var ai = off + i, ov = mv[ai], row = rows[i];
      var altc = ((n - 1 - i) % 2 ? ' class="alt"' : '');
      var wdn = wdOf(row); if (wdn === 0) wdn = 7;
      hf += '<tr' + altc + ' data-ti="' + i + '"><td class="lh" data-td="' + i + '"><span class="iss">' + row[0] + '</span></td>' +
        '<td class="lw"><span class="iss">' + wdn + '</span></td></tr>';
      h += '<tr' + altc + ' data-ti="' + i + '">';
      var reds = row[2].slice().sort(function (a, b2) { return a - b2; });
      h += '<td class="c ogx">';
      for (k = 0; k < 6; k++) h += '<b class="xb">' + pad(reds[k]) + '</b>';
      h += '</td><td class="c ogb"><b class="xbb">' + pad(row[3]) + '</b></td>';
      for (k = 0; k < 3; k++) for (j = 0; j < 11; j++) {
        var num = RD_ROADS[k][j], zl = (j === 0 ? ' grz' : '');
        h += ov.hit[num]
          ? '<td class="grc' + zl + '"><b class="grk">' + pad(num) + '</b></td>'
          : '<td class="grc' + zl + '"><i class="om">' + ov.miss[num] + '</i></td>';
      }
      var rb = ov.c0 + ':' + ov.c1 + ':' + ov.c2;
      var rbC = (ov.c0 === 2 && ov.c1 === 2 && ov.c2 === 2) ? 'grb'
        : ((ov.c0 === 0 || ov.c1 === 0 || ov.c2 === 0 || ov.c0 >= 5 || ov.c1 >= 5 || ov.c2 >= 5) ? 'gry' : '');
      h += '<td class="grc gzs grz">' + (rbC ? '<b class="' + rbC + '">' + rb + '</b>' : rb) + '</td>';
      var ob = ov.od + ':' + ov.ev;
      h += '<td class="grc gzs">' + (ov.od === 3 ? '<b class="gry">' + ob + '</b>' : ob) + '</td>';
      h += '<td class="grc gzs">' + ov.sum + '</td><td class="grc gzs">' + ov.span + '</td><td class="grc gzs">' + ov.ac + '</td></tr>';
    }
    var sm = rdSumRows(rows, n, ALL), sv = rdSelData();
    var hfix = '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2" style="width:' + FW + 'px"><colgroup>' +
      '<col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px"></colgroup><thead>' +
      '<tr class="gh"><th class="h0" style="width:' + TB_LW + 'px;height:72px">期号</th>' +
      '<th class="h1" style="width:' + TB_WW + 'px;height:72px">星期</th></tr></thead>' +
      '<tbody>' + hf + sm.l + '</tbody></table>' +
      (sv.fold ? '' : rdSelLabels(FW, sv)) + '</div>';
    // v1489：期数统一成「N期 ▾」下拉，与宽表其余页一致；档位仍是 30 / 50 / 100
    var tnCur = state.trendN || 30;
    var out = '<div class="trend-tools tp-row" style="margin-bottom:8px"><span class="tt-lab">期数</span>' +
      '<div class="tpdropw tpd-l">' +
      '<button class="pill tpdrop-b on" onclick="TB_TP_TOGGLE(event)">' + tnCur + '期' +
      '<svg class="tpdrop-i" viewBox="0 0 24 24"><path d="M8 11l4 4 4-4"/></svg></button>' +
      '<div class="tpdrop" id="tpDrop">' +
      [30, 50, 100].map(function (n) {
        return '<button class="tpdrop-o' + (tnCur === n ? ' on' : '') + '" onclick="WKN(' + n + ')">' + n + ' 期</button>';
      }).join('') +
      '</div></div></div>';
    out += '<div class="gtbsw">' + hfix + htop + h + sm.h + '</tbody></table>' +
      (sv.fold ? '' : rdSelGrid(W, sv)) + '</div></div></div>';
    out += rdSelBar(sv);
    out += '<div class="legend"><span><i style="background:#e5484d"></i>本期开出的号</span>' +
      '<span><i style="background:#d8a24a"></i>三路失衡</span>' +
      '<span><i style="background:#4fb3c2"></i>2:2:2 均衡</span>' +
      '<span>格内数字 = 遗漏期数</span></div>';
    return out;
  }

  // ---------------------------------------------- v1479：红球质合走势页（参照大宽表）
  // 版式：期号 | 星期 | 开奖号码（红球一格连排 + 蓝球格） | 质数区（左 6 / 右 6） | 合数区（左 10 / 右 11）
  var PR_P = [1, 2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31];
  var PR_C = [4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 22, 24, 25, 26, 27, 28, 30, 32, 33];
  var PR_SEQ = PR_P.concat(PR_C);
  var PR_XW = 104, PR_XB = 26, PR_NW = 32, PR_COLS = 35;
  var PR_GRP = [0, 6, 12, 22, 33];   // 四组起点（组内下标）
  function prColOf(n) { return 2 + PR_SEQ.indexOf(n); }
  function prNoOfCol(c) {
    var i = c - 2;
    return (i >= 0 && i < 33) ? pad(PR_SEQ[i]) : '';
  }
  function prIsZ(c) {
    var i = c - 2;
    return i === 0 || i === 6 || i === 12 || i === 22 || i === 33;
  }
  function prStatCol(c) { return c >= 2 && c <= 34; }
  function prHitCols(d) {
    var o = [], i;
    for (i = 0; i < d[2].length; i++) o.push(prColOf(d[2][i]));
    return o;
  }
  function prSumRows(rows, n, ALL) {
    var cnt = [], maxM = [], maxR = [], curM = [], curR = [], avg = [], c, i, k;
    for (c = 0; c < PR_COLS; c++) { cnt[c] = 0; maxM[c] = 0; maxR[c] = 0; curM[c] = 0; curR[c] = 0; }
    for (i = n - 1; i >= 0; i--) {
      var hs = prHitCols(rows[i]), hid = {};
      for (k = 0; k < hs.length; k++) hid[hs[k]] = 1;
      for (c = 0; c < PR_COLS; c++) {
        if (!prStatCol(c)) continue;
        if (hid[c]) {
          cnt[c]++; curR[c]++; if (curR[c] > maxR[c]) maxR[c] = curR[c];
          if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curM[c] = 0;
        } else {
          curM[c]++; if (curM[c] > maxM[c]) maxM[c] = curM[c];
          curR[c] = 0;
        }
      }
    }
    if (ALL && ALL.length) {
      var keys = [], hm;
      for (c = 0; c < PR_COLS; c++) if (prStatCol(c)) keys.push(c);
      hm = tbHistMissMany(ALL, keys, prHitCols);
      for (c = 0; c < PR_COLS; c++) if (prStatCol(c)) { avg[c] = hm[c].avg; maxM[c] = hm[c].max; }
    } else {
      for (c = 0; c < PR_COLS; c++) if (prStatCol(c)) avg[c] = cnt[c] ? Math.floor((n - cnt[c]) / cnt[c] + 0.5) : n;
    }
    var defs = [['出现次数', cnt], ['平均遗漏', avg], ['最大遗漏', maxM], ['最大连出', maxR]];
    var h = '', hl = '';
    defs.forEach(function (d, si) {
      h += '<tr class="sumr' + (si % 2 ? ' alt' : '') + '">';
      for (var c2 = 0; c2 < PR_COLS; c2++) {
        if (!prStatCol(c2)) { h += '<td class="grc grx"></td>'; continue; }
        h += '<td class="grc grv' + (prIsZ(c2) ? ' grz' : '') + '">' + d[1][c2] + '</td>';
      }
      h += '</tr>';
      hl += '<tr class="suml"><td class="summ" colspan="2">' + d[0] + '</td></tr>';
    });
    return { h: h, l: hl };
  }
  function prSelData() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem('ssq_tpselprime') || 'null'); } catch (e) { }
    if (!v || !v.rows || !v.rows.length) v = { act: 0, fold: 0, rows: [{ c: [] }, { c: [] }, { c: [] }] };
    v.rows.forEach(function (x) { if (!x.c) x.c = []; });
    if (v.act == null || v.act >= v.rows.length) v.act = 0;
    return v;
  }
  function prSelSave(v) { try { localStorage.setItem('ssq_tpselprime', JSON.stringify(v)); } catch (e) { } }
  function prCols() {
    return '<col style="width:' + PR_XW + 'px"><col style="width:' + PR_XB + 'px">' +
      new Array(34).join('<col style="width:' + PR_NW + 'px">');
  }
  function prSelGrid(W, v) {
    v = v || prSelData();
    var out = '<table class="gtb gtbror gtbpro" style="width:' + W + 'px"><colgroup>' + prCols() + '</colgroup><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="grsr' + (ri === v.act ? ' act' : '') + '" data-ptr="' + ri + '">';
      out += '<td class="grsb" colspan="2"></td>';
      for (var c = 2; c <= 34; c++) {
        out += '<td class="grsc gpsc' + (prIsZ(c) ? ' grz' : '') + (row.c.indexOf(c) >= 0 ? ' on' : '') +
          '" data-pc="' + c + '"><i>' + prNoOfCol(c) + '</i></td>';
      }
      out += '</tr>';
    });
    return out + '</tbody></table>';
  }
  function prSelLabels(FW, v) {
    v = v || prSelData();
    var out = '<table class="gtb gtb2 gtbrol" style="width:' + FW + 'px"><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="grsl' + (ri === v.act ? ' act' : '') + '" data-ptr="' + ri + '">' +
        '<td class="grlb" colspan="2"><i class="grlp"></i><span>选号</span></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function prSelBar(v) {
    v = v || prSelData();
    return '<div class="bsbar rsbar">' +
      '<button onclick="TBP_ADD()">添加预选</button>' +
      '<button onclick="TBP_DEL()">删除</button>' +
      '<button onclick="TBP_UP()">上移</button>' +
      '<button onclick="TBP_DOWN()">下移</button>' +
      '<button onclick="TBP_CLR()">清空</button>' +
      '<button onclick="TBP_FOLD()">' + (v.fold ? '展开' : '收起') + '</button>' +
      '</div>';
  }
  function prRe() {
    var gs = document.querySelector('#view .gtbs');
    var sl = gs ? gs.scrollLeft : 0, sy = window.scrollY || 0;
    render();
    var g2 = document.querySelector('#view .gtbs');
    if (g2) g2.scrollLeft = sl;
    try { window.scrollTo(0, sy); } catch (e) { }
  }
  window.TBP_ADD = function () {
    var v = prSelData();
    if (v.rows.length >= 5) { toast('最多 5 行预选'); return; }
    v.rows.push({ c: [] }); v.act = v.rows.length - 1; prSelSave(v); prRe();
  };
  window.TBP_DEL = function () {
    var v = prSelData();
    if (v.rows.length <= 1) { toast('至少留 1 行预选'); return; }
    v.rows.splice(v.act, 1);
    if (v.act >= v.rows.length) v.act = v.rows.length - 1;
    prSelSave(v); prRe();
  };
  window.TBP_UP = function () {
    var v = prSelData();
    if (v.act <= 0) { toast('已经在最上面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act - 1; v.rows.splice(v.act, 0, t); prSelSave(v); prRe();
  };
  window.TBP_DOWN = function () {
    var v = prSelData();
    if (v.act >= v.rows.length - 1) { toast('已经在最下面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act + 1; v.rows.splice(v.act, 0, t); prSelSave(v); prRe();
  };
  window.TBP_CLR = function () {
    var v = prSelData();
    v.rows[v.act].c = []; prSelSave(v); prRe();
    toast('已清空当前选号行');
  };
  window.TBP_FOLD = function () {
    var v = prSelData();
    v.fold = v.fold ? 0 : 1; prSelSave(v); prRe();
  };
  (function () {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var cell = t.closest('#view .gtbpro td[data-pc]');
      if (cell) {
        var row = cell.closest('tr[data-ptr]'), c = +cell.getAttribute('data-pc');
        var v = prSelData();
        if (row) {
          var r2 = +row.getAttribute('data-ptr');
          if (r2 === v.act) {
            var arr = v.rows[v.act].c, k = arr.indexOf(c);
            if (k >= 0) arr.splice(k, 1); else arr.push(c);
            prSelSave(v); prRe(); return;
          }
          v.act = r2; prSelSave(v); prRe(); return;
        }
        return;
      }
      var lab2 = t.closest('#view .gtbrol tr[data-ptr]');
      if (lab2) {
        var v3 = prSelData();
        v3.act = +lab2.getAttribute('data-ptr');
        prSelSave(v3); prRe();
      }
    });
  })();
  function primeTrend() {
    var rows = trendRows(), n = rows.length, i, k, j;
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    var off = ALL.length - n; if (off < 0) { ALL = rows; off = 0; }
    var lastNo = [], mv = {};
    for (i = 0; i <= 33; i++) lastNo[i] = -1;
    for (i = 0; i < ALL.length; i++) {
      var dd = ALL[i];
      if (i >= off) {
        var o = { miss: [], hit: {} };
        for (k = 1; k <= 33; k++) o.miss[k] = (lastNo[k] < 0) ? (i + 1) : (i - lastNo[k]);
        for (k = 0; k < dd[2].length; k++) o.hit[dd[2][k]] = 1;
        mv[i] = o;
      }
      for (k = 0; k < dd[2].length; k++) lastNo[dd[2][k]] = i;
    }
    var FW = TB_LW + TB_WW;
    var W = PR_XW + PR_XB + 33 * PR_NW;
    var htop = '<div class="gtbs"><div class="gtbi" style="width:' + W + 'px">' +
      '<table class="gtb gtbroad gtbprime" style="width:' + W + 'px"><colgroup>' + prCols() + '</colgroup><thead>' +
      '<tr class="gh">' +
      '<th class="g-h" colspan="2">开奖号码</th>' +
      '<th class="g-h zline pzq" colspan="12">质数区</th>' +
      '<th class="g-h zline hzq" colspan="21">合数区</th></tr>' +
      '<tr class="gh2"><th class="ogx">红球</th><th class="ogb">蓝球</th>' +
      '<th class="zline pzq2" colspan="6">质数左区</th><th class="pzq2" colspan="6">质数右区</th>' +
      '<th class="zline hzq2" colspan="10">合数左区</th><th class="hzq2" colspan="11">合数右区</th></tr>' +
      '<tr class="gh3"><th class="ogx ghx"></th><th class="ogb ghb"></th>';
    for (i = 0; i < 33; i++) {
      htop += '<th' + (prIsZ(i + 2) ? ' class="zline"' : '') + '>' + pad(PR_SEQ[i]) + '</th>';
    }
    htop += '</tr></thead><tbody>';
    var h = '', hf = '';
    for (i = n - 1; i >= 0; i--) {
      var ai = off + i, ov = mv[ai], row = rows[i];
      var altc = ((n - 1 - i) % 2 ? ' class="alt"' : '');
      var wdn = wdOf(row); if (wdn === 0) wdn = 7;
      hf += '<tr' + altc + ' data-ti="' + i + '"><td class="lh" data-td="' + i + '"><span class="iss">' + row[0] + '</span></td>' +
        '<td class="lw"><span class="iss">' + wdn + '</span></td></tr>';
      h += '<tr' + altc + ' data-ti="' + i + '">';
      var reds = row[2].slice().sort(function (a, b2) { return a - b2; });
      h += '<td class="c ogx">';
      for (k = 0; k < 6; k++) h += '<b class="xb">' + pad(reds[k]) + '</b>';
      h += '</td><td class="c ogb"><b class="xbb">' + pad(row[3]) + '</b></td>';
      for (j = 0; j < 33; j++) {
        var num = PR_SEQ[j], zl = (prIsZ(j + 2) ? ' grz' : '');
        h += ov.hit[num]
          ? '<td class="grc' + zl + '"><b class="grk">' + pad(num) + '</b></td>'
          : '<td class="grc' + zl + '"><i class="om">' + ov.miss[num] + '</i></td>';
      }
      h += '</tr>';
    }
    var sm = prSumRows(rows, n, ALL), sv = prSelData();
    var hfix = '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2" style="width:' + FW + 'px"><colgroup>' +
      '<col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px"></colgroup><thead>' +
      '<tr class="gh"><th class="h0" style="width:' + TB_LW + 'px;height:72px">期号</th>' +
      '<th class="h1" style="width:' + TB_WW + 'px;height:72px">星期</th></tr></thead>' +
      '<tbody>' + hf + sm.l + '</tbody></table>' +
      (sv.fold ? '' : prSelLabels(FW, sv)) + '</div>';
    // v1489：期数统一成「N期 ▾」下拉，与宽表其余页一致；档位仍是 30 / 50 / 100
    var tnCur = state.trendN || 30;
    var out = '<div class="trend-tools tp-row" style="margin-bottom:8px"><span class="tt-lab">期数</span>' +
      '<div class="tpdropw tpd-l">' +
      '<button class="pill tpdrop-b on" onclick="TB_TP_TOGGLE(event)">' + tnCur + '期' +
      '<svg class="tpdrop-i" viewBox="0 0 24 24"><path d="M8 11l4 4 4-4"/></svg></button>' +
      '<div class="tpdrop" id="tpDrop">' +
      [30, 50, 100].map(function (n) {
        return '<button class="tpdrop-o' + (tnCur === n ? ' on' : '') + '" onclick="WKN(' + n + ')">' + n + ' 期</button>';
      }).join('') +
      '</div></div></div>';
    out += '<div class="gtbsw">' + hfix + htop + h + sm.h + '</tbody></table>' +
      (sv.fold ? '' : prSelGrid(W, sv)) + '</div></div></div>';
    out += prSelBar(sv);
    out += '<div class="legend"><span><i style="background:#e5484d"></i>本期开出的号</span>' +
      '<span><i style="background:#f0d9a8"></i>质数区 · 12 个</span>' +
      '<span><i style="background:#cfe1f7"></i>合数区 · 21 个</span>' +
      '<span>格内数字 = 遗漏期数</span></div>';
    return out;
  }

  // ---------------------------------------------- v1480：数值分布大宽表引擎（AC值 / 跨度走势共用）
  var NVP = { key: '' };
  function dZone(d) {
    var a = 0, b = 0, c = 0, i, n;
    for (i = 0; i < d[2].length; i++) { n = d[2][i]; if (n <= 11) a++; else if (n <= 22) b++; else c++; }
    return a + ':' + b + ':' + c;
  }
  function dConn(d) {
    var r = d[2].slice().sort(function (x, y) { return x - y; }), g = 0, i;
    for (i = 1; i < r.length; i++) {
      if (r[i] - r[i - 1] === 1 && (i < 2 || r[i - 1] - r[i - 2] !== 1)) g++;
    }
    return g;
  }
  function dParity(d) {
    var o = 0, i;
    for (i = 0; i < d[2].length; i++) if (d[2][i] % 2) o++;
    return o + ':' + (6 - o);
  }
  function isPrimeN(v) {
    if (v < 2) return false;
    for (var i = 2; i * i <= v; i++) if (v % i === 0) return false;
    return true;
  }
  function nvData(key) {
    var K = 'ssq_tpsel' + key, v = null;
    try { v = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { }
    if (!v || !v.rows || !v.rows.length) v = { act: 0, fold: 0, rows: [{ c: [] }, { c: [] }, { c: [] }] };
    v.rows.forEach(function (x) { if (!x.c) x.c = []; });
    if (v.act == null || v.act >= v.rows.length) v.act = 0;
    return v;
  }
  function nvSave(key, v) { try { localStorage.setItem('ssq_tpsel' + key, JSON.stringify(v)); } catch (e) { } }
  function nvModel(cfg) {
    var m = [{ kind: 'ogx', w: 104 }, { kind: 'ogb', w: 26 }];
    (cfg.nums || []).forEach(function (g, gi) {
      g.items.forEach(function (n) { m.push({ kind: 'num', gi: gi, n: n, w: g.w, g: g, nk: (g.tail ? 'w' : 'n') + n, pad: g.tail ? String(n) : pad(n) }); });
    });
    (cfg.left || []).forEach(function (c) { m.push({ kind: 'left', w: c.w, c: c }); });
    cfg.dist.seq.forEach(function (v, i) { m.push({ kind: 'dist', i: i, w: cfg.dist.w, nk: 'd' + i, pad: cfg.dist.pad(v) }); });
    (cfg.groups || []).forEach(function (g, gi) {
      g.items.forEach(function (it, ii) {
        m.push({ kind: 'grp', gi: gi, ii: ii, w: g.w, g: g, it: it, pad: it.t,
          nk: g.stat ? ('g' + gi + '_' + it.k) : '' });
      });
    });
    (cfg.plain || []).forEach(function (c) { m.push({ kind: 'plain', w: c.w, c: c }); });
    return m;
  }
  function nvSelGrid(cfg, model, W, v) {
    var out = '<table class="gtb gtbror gtbnv" style="width:' + W + 'px"><colgroup>';
    model.forEach(function (m) { out += '<col style="width:' + m.w + 'px">'; });
    out += '</colgroup><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="grsr' + (ri === v.act ? ' act' : '') + '" data-ntr="' + ri + '">';
      model.forEach(function (m) {
        if (!m.nk) { out += '<td class="grsb"></td>'; return; }
        out += '<td class="grsc' + (row.c.indexOf(m.nk) >= 0 ? ' on' : '') + '" data-nk="' + m.nk + '"><i>' + m.pad + '</i></td>';
      });
      out += '</tr>';
    });
    return out + '</tbody></table>';
  }
  function nvSelLabels(FW, v) {
    var out = '<table class="gtb gtb2 gtbrol" style="width:' + FW + 'px"><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="grsl' + (ri === v.act ? ' act' : '') + '" data-ntr="' + ri + '">' +
        '<td class="grlb" colspan="2"><i class="grlp"></i><span>选号</span></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function nvSelBar(v) {
    return '<div class="bsbar rsbar">' +
      '<button onclick="TBN_ADD()">添加预选</button>' +
      '<button onclick="TBN_DEL()">删除</button>' +
      '<button onclick="TBN_UP()">上移</button>' +
      '<button onclick="TBN_DOWN()">下移</button>' +
      '<button onclick="TBN_CLR()">清空</button>' +
      '<button onclick="TBN_FOLD()">' + (v.fold ? '展开' : '收起') + '</button>' +
      '</div>';
  }
  function nvRe() {
    var key = NVP.key;
    var gs = document.querySelector('#view .gtbs');
    var sl = gs ? gs.scrollLeft : 0, sy = window.scrollY || 0;
    render();
    var g2 = document.querySelector('#view .gtbs');
    if (g2) g2.scrollLeft = sl;
    try { window.scrollTo(0, sy); } catch (e) { }
    NVP.key = key;
  }
  window.TBN_ADD = function () {
    var v = nvData(NVP.key);
    if (v.rows.length >= 5) { toast('最多 5 行预选'); return; }
    v.rows.push({ c: [] }); v.act = v.rows.length - 1; nvSave(NVP.key, v); nvRe();
  };
  window.TBN_DEL = function () {
    var v = nvData(NVP.key);
    if (v.rows.length <= 1) { toast('至少留 1 行预选'); return; }
    v.rows.splice(v.act, 1);
    if (v.act >= v.rows.length) v.act = v.rows.length - 1;
    nvSave(NVP.key, v); nvRe();
  };
  window.TBN_UP = function () {
    var v = nvData(NVP.key);
    if (v.act <= 0) { toast('已经在最上面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act - 1; v.rows.splice(v.act, 0, t); nvSave(NVP.key, v); nvRe();
  };
  window.TBN_DOWN = function () {
    var v = nvData(NVP.key);
    if (v.act >= v.rows.length - 1) { toast('已经在最下面'); return; }
    var t = v.rows.splice(v.act, 1)[0];
    v.act = v.act + 1; v.rows.splice(v.act, 0, t); nvSave(NVP.key, v); nvRe();
  };
  window.TBN_CLR = function () {
    var v = nvData(NVP.key);
    v.rows[v.act].c = []; nvSave(NVP.key, v); nvRe();
    toast('已清空当前选号行');
  };
  window.TBN_FOLD = function () {
    var v = nvData(NVP.key);
    v.fold = v.fold ? 0 : 1; nvSave(NVP.key, v); nvRe();
  };
  (function () {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var cell = t.closest('#view .gtbnv td[data-nk]');
      if (cell) {
        var row = cell.closest('tr[data-ntr]'), c = String(cell.getAttribute('data-nk'));
        var v = nvData(NVP.key);
        if (row) {
          var r2 = +row.getAttribute('data-ntr');
          if (r2 === v.act) {
            var arr = v.rows[v.act].c, k = arr.indexOf(c);
            if (k >= 0) arr.splice(k, 1); else arr.push(c);
            nvSave(NVP.key, v); nvRe(); return;
          }
          v.act = r2; nvSave(NVP.key, v); nvRe(); return;
        }
        return;
      }
      var lab = t.closest('#view .gtbrol tr[data-ntr]');
      if (lab) {
        var v3 = nvData(NVP.key);
        v3.act = +lab.getAttribute('data-ntr');
        nvSave(NVP.key, v3); nvRe();
      }
    });
  })();
  function nvCells(cfg, model) {
    var out = [];
    model.forEach(function (m, idx) {
      if (m.kind === 'dist') {
        out.push({ idx: idx, hit: function (d, v) { return cfg.dist.seq.indexOf(v) === m.i; } });
      } else if (m.kind === 'grp' && m.g.stat) {
        out.push({ idx: idx, hit: function (d, v) { return m.g.keyOf(d, v) === m.it.k; } });
      } else if (m.kind === 'num') {
        var tl = !!(m.g && m.g.tail);
        out.push({
          idx: idx, hit: function (d) {
            var q;
            if (tl) {
              for (q = 0; q < d[2].length; q++) if (d[2][q] % 10 === m.n) return true;
              return false;
            }
            return d[2].indexOf(m.n) >= 0;
          }
        });
      }
    });
    return out;
  }
  function nvSumRows(cfg, model, rows, n, ALL) {
    var cells = nvCells(cfg, model), L = cells.length, i, j;
    var cnt = [], maxM = [], maxR = [], curM = [], curR = [], avg = [], keys = [];
    for (j = 0; j < L; j++) { cnt[j] = 0; maxM[j] = 0; maxR[j] = 0; curM[j] = 0; curR[j] = 0; keys.push(cells[j].idx); }
    for (i = n - 1; i >= 0; i--) {
      var d = rows[i], v = cfg.valOf ? cfg.valOf(d) : null;
      for (j = 0; j < L; j++) {
        if (cells[j].hit(d, v)) {
          cnt[j]++; curR[j]++; if (curR[j] > maxR[j]) maxR[j] = curR[j];
          if (curM[j] > maxM[j]) maxM[j] = curM[j];
          curM[j] = 0;
        } else {
          curM[j]++; if (curM[j] > maxM[j]) maxM[j] = curM[j];
          curR[j] = 0;
        }
      }
    }
    if (ALL && ALL.length) {
      var ks = [], hm;
      for (j = 1; j <= L; j++) ks.push(j);
      hm = tbHistMissMany(ALL, ks, function (d) {
        var vv = cfg.valOf ? cfg.valOf(d) : null, o = [], q;
        for (q = 0; q < L; q++) if (cells[q].hit(d, vv)) o.push(q + 1);
        return o;
      });
      for (j = 0; j < L; j++) { avg[j] = hm[j + 1].avg; maxM[j] = hm[j + 1].max; }
    } else {
      for (j = 0; j < L; j++) avg[j] = cnt[j] ? Math.floor((n - cnt[j]) / cnt[j] + 0.5) : n;
    }
    return { cnt: cnt, avg: avg, maxM: maxM, maxR: maxR, keys: keys };
  }
  function nvPage(cfg) {
    NVP.key = cfg.key;
    var model = nvModel(cfg), C = model.length;
    var rows = trendRows(), n = rows.length, i, j;
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    var off = ALL.length - n; if (off < 0) { ALL = rows; off = 0; }
    var seq = cfg.dist.seq, dc = seq.length;
    var lastD = [], lastG = [], lastN = {}, lastT = [];
    for (j = 1; j <= 33; j++) lastN[j] = -1;
    for (j = 0; j <= 9; j++) lastT[j] = -1;
    for (j = 0; j < dc; j++) lastD[j] = -1;
    (cfg.groups || []).forEach(function (g) {
      var o = {}; g.items.forEach(function (it) { o[it.k] = -1; }); lastG.push(o);
    });
    var mv = {};
    for (i = 0; i < ALL.length; i++) {
      var dd = ALL[i], v = cfg.valOf ? cfg.valOf(dd) : null, di = seq.indexOf(v);
      if (i >= off) {
        var rec = { di: di, dmiss: [], gmiss: [], gk: [], nmiss: [], tmiss: [] };
        for (j = 0; j < dc; j++) rec.dmiss[j] = (lastD[j] < 0) ? '—' : (i - lastD[j]);
        for (j = 0; j <= 9; j++) rec.tmiss[j] = (lastT[j] < 0) ? (i + 1) : (i - lastT[j]);
        (cfg.nums || []).forEach(function (g) {
          var o = {};
          g.items.forEach(function (n2) { o[n2] = (lastN[n2] < 0) ? (i + 1) : (i - lastN[n2]); });
          rec.nmiss.push(o);
        });
        (cfg.groups || []).forEach(function (g, gj) {
          var k = g.keyOf(dd, v), o = {};
          g.items.forEach(function (it) { o[it.k] = (lastG[gj][it.k] < 0) ? (i + 1) : (i - lastG[gj][it.k]); });
          rec.gmiss.push(o); rec.gk.push(k);
        });
        mv[i] = rec;
      }
      if (di >= 0) lastD[di] = i;
      for (j = 0; j < dd[2].length; j++) { lastN[dd[2][j]] = i; lastT[dd[2][j] % 10] = i; }
      (cfg.groups || []).forEach(function (g, gj) {
        var k = g.keyOf(dd, v);
        if (lastG[gj][k] !== undefined) lastG[gj][k] = i;
      });
    }
    var cg = '', W = 0;
    model.forEach(function (m) { cg += '<col style="width:' + m.w + 'px">'; W += m.w; });
    var h = '', hf = '';
    for (i = n - 1; i >= 0; i--) {
      var ai = off + i, row = rows[i], rec = mv[ai];
      var altc = ((n - 1 - i) % 2 ? ' class="alt"' : '');
      var wdn = wdOf(row); if (wdn === 0) wdn = 7;
      hf += '<tr' + altc + ' data-ti="' + i + '"><td class="lh" data-td="' + i + '"><span class="iss">' + row[0] + '</span></td>' +
        '<td class="lw"><span class="iss">' + wdn + '</span></td></tr>';
      h += '<tr' + altc + ' data-ti="' + i + '">';
      var reds = row[2].slice().sort(function (a, b) { return a - b; });
      h += '<td class="c ogx">';
      for (j = 0; j < 6; j++) h += '<b class="xb">' + pad(reds[j]) + '</b>';
      h += '</td><td class="c ogb"><b class="xbb">' + pad(row[3]) + '</b></td>';
      (cfg.nums || []).forEach(function (g, gj) {
        g.items.forEach(function (n2) {
          if (g.tail) {
            var tq = 0, q3;
            for (q3 = 0; q3 < row[2].length; q3++) if (row[2][q3] % 10 === n2) tq++;
            h += tq
              ? '<td class="grc" data-nk="w' + n2 + '"><b class="grkb wtb">' + n2 + (tq > 1 ? '<sup>' + tq + '</sup>' : '') + '</b></td>'
              : '<td class="grc" data-nk="w' + n2 + '"><i class="om">' + rec.tmiss[n2] + '</i></td>';
            return;
          }
          var nc = 'grc' + (g.cls ? ' ' + g.cls : ''), rx2 = reds.indexOf(n2);
          var nl = (g.ln && rx2 >= 0) ? ' data-ln="p' + rx2 + '"' : '';
          h += (row[2].indexOf(n2) >= 0)
            ? '<td class="' + nc + '"' + nl + ' data-nk="n' + n2 + '"><b class="grk">' + pad(n2) + '</b></td>'
            : '<td class="' + nc + '" data-nk="n' + n2 + '"><i class="om">' + rec.nmiss[gj][n2] + '</i></td>';
        });
      });
      (cfg.left || []).forEach(function (c) {
        h += '<td class="grc gzs' + (c.z ? ' grz' : '') + '">' + c.html(row, ai, ALL) + '</td>';
      });
      for (j = 0; j < dc; j++) {
        h += (rec.di === j)
          ? '<td class="grc" data-nk="d' + j + '" data-ln="' + (cfg.dist.ln || 'x') + '"><b class="' + (cfg.dist.ball || 'grk') + '">' + cfg.dist.pad(seq[j]) + '</b></td>'
          : '<td class="grc" data-nk="d' + j + '"><i class="om">' + rec.dmiss[j] + '</i></td>';
      }
      (cfg.groups || []).forEach(function (g, gj) {
        var k = rec.gk[gj];
        g.items.forEach(function (it) {
          var nk = (g.stat ? (' data-nk="g' + gj + '_' + it.k + '"') : '');
          var nlk = (g.items.length >= 5) ? (' data-ln="' + (g.lnk || ('g' + gj)) + '"') : '';
          h += (k === it.k)
            ? '<td class="grc"' + nk + nlk + '><b class="' + (g.ball ? 'grk' : (it.tone || 'gry')) + '">' + it.t + '</b></td>'
            : '<td class="grc"' + nk + '><i class="om">' + rec.gmiss[gj][it.k] + '</i></td>';
        });
      });
      (cfg.plain || []).forEach(function (c) { h += '<td class="grc gzs">' + c.html(row, ai, ALL) + '</td>'; });
      h += '</tr>';
    }
    var sm = nvSumRows(cfg, model, rows, n, ALL), CPOS = [];
    sm.keys.forEach(function (k, i) { CPOS[k] = i; });
    function sumRow(arr, si) {
      var s = '';
      model.forEach(function (m, idx) {
        s += (CPOS[idx] !== undefined)
          ? '<td class="grc grv">' + arr[CPOS[idx]] + '</td>'
          : '<td class="grc grx"></td>';
      });
      return '<tr class="sumr' + (si % 2 ? ' alt' : '') + '">' + s + '</tr>';
    }
    var hsum = sumRow(sm.cnt, 0) + sumRow(sm.avg, 1) + sumRow(sm.maxM, 2) + sumRow(sm.maxR, 3);
    var hl = '<tr class="suml"><td class="summ" colspan="2">出现次数</td></tr>' +
      '<tr class="suml"><td class="summ" colspan="2">平均遗漏</td></tr>' +
      '<tr class="suml"><td class="summ" colspan="2">最大遗漏</td></tr>' +
      '<tr class="suml"><td class="summ" colspan="2">最大连出</td></tr>';
    var FW = TB_LW + TB_WW, sv = nvData(cfg.key), HH = cfg.headH || 44;
    var hfix = '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2" style="width:' + FW + 'px"><colgroup>' +
      '<col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px"></colgroup><thead>' +
      '<tr class="gh"><th class="h0" style="width:' + TB_LW + 'px;height:' + HH + 'px">期号</th>' +
      '<th class="h1" style="width:' + TB_WW + 'px;height:' + HH + 'px">星期</th></tr></thead>' +
      '<tbody>' + hf + hl + '</tbody></table>' +
      (sv.fold ? '' : nvSelLabels(FW, sv)) + '</div>';
    // v1487：期数改成「N期 ▾」下拉，和参照页一致；档位仍是 30 / 50 / 100
    var curN = state.trendN || 30;
    var out = '<div class="trend-tools tp-row" style="margin-bottom:8px"><span class="tt-lab">期数</span>' +
      '<div class="tpdropw tpd-l">' +
      '<button class="pill tpdrop-b on" onclick="TB_TP_TOGGLE(event)">' + curN + '期' +
      '<svg class="tpdrop-i" viewBox="0 0 24 24"><path d="M8 11l4 4 4-4"/></svg></button>' +
      '<div class="tpdrop" id="tpDrop">' +
      [30, 50, 100].map(function (n) {
        return '<button class="tpdrop-o' + (curN === n ? ' on' : '') + '" onclick="WKN(' + n + ')">' + n + ' 期</button>';
      }).join('') +
      '</div></div></div>';
    out += '<div class="gtbsw">' + hfix +
      '<div class="gtbs"><div class="gtbi" style="width:' + W + 'px">' +
      '<table class="gtb gtbroad gtbnvt" style="width:' + W + 'px"><colgroup>' + cg + '</colgroup><thead>' +
      '<tr class="gh">' + cfg.head1 + '</tr><tr class="gh2">' + cfg.head2 + '</tr></thead><tbody>' +
      h + hsum + '</tbody></table>' +
      (sv.fold ? '' : nvSelGrid(cfg, model, W, sv)) + '</div></div></div>';
    out += nvSelBar(sv);
    out += '<div class="legend">' + cfg.legend + '</div>';
    return out;
  }
  function acTrend() {
    var heads = '', i;
    for (i = 0; i <= 10; i++) heads += '<th' + (i === 0 ? ' class="zline"' : '') + '>' + i + '</th>';
    return nvPage({
      key: 'ac',
      valOf: function (d) { return dAC(d); },
      dist: { seq: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], w: 34, pad: function (v) { return String(v); } },
      left: [
        { w: 44, html: function (d) { return dSum(d); } },
        { w: 40, z: 1, html: function (d) { return dSpan(d); } },
        { w: 36, html: function (d) { return dConn(d); } },
        { w: 58, html: function (d) { return dZone(d); } },
        { w: 46, html: function (d) { return dParity(d); } },
        { w: 40, z: 1, html: function (d) { return dAC(d); } }
      ],
      groups: [
        { w: 30, stat: 1, items: [{ t: '奇', k: 1, tone: 'gry' }, { t: '偶', k: 0, tone: 'grb' }], keyOf: function (d, v) { return v % 2; } },
        { w: 30, stat: 1, items: [{ t: '大', k: 1, tone: 'gry' }, { t: '小', k: 0, tone: 'grb' }], keyOf: function (d, v) { return v >= 6 ? 1 : 0; } },
        { w: 30, stat: 1, items: [{ t: '质', k: 1, tone: 'gry' }, { t: '合', k: 0, tone: 'grb' }], keyOf: function (d, v) { return isPrimeN(v) ? 1 : 0; } },
        { w: 30, stat: 1, items: [{ t: '0', k: 0, tone: 'gry' }, { t: '1', k: 1, tone: 'gry' }, { t: '2', k: 2, tone: 'gry' }], keyOf: function (d, v) { return v % 3; } }
      ],
      head1: '<th class="g-h" colspan="2">开奖号码</th>' +
        '<th class="g-h zline" colspan="5">红球分析</th>' +
        '<th class="g-h zline" rowspan="2">AC值</th>' +
        '<th class="g-h zline" colspan="11">AC值走势</th>' +
        '<th class="g-h zline" colspan="9">AC值分析</th>',
      head2: '<th class="ogx">红球</th><th class="ogb">蓝球</th>' +
        '<th class="zline">和值</th><th>跨度</th><th>连号</th><th>区间比</th><th>奇偶比</th>' +
        heads +
        '<th class="zline">奇</th><th>偶</th><th>大</th><th>小</th><th>质</th><th>合</th>' +
        '<th class="zline">0</th><th>1</th><th>2</th>',
      legend: '<span><i style="background:#e5484d"></i>本期 AC 值</span>' +
        '<span>AC 值范围 0–10</span><span>格内数字 = 遗漏期数</span>'
    });
  }
  function spanTrend() {
    var seq = [], heads = '', i;
    for (i = 5; i <= 32; i++) { seq.push(i); heads += '<th' + (i === 5 ? ' class="zline"' : '') + '>' + pad(i) + '</th>'; }
    return nvPage({
      key: 'span',
      valOf: function (d) { return dSpan(d); },
      dist: { seq: seq, w: 34, pad: function (v) { return pad(v); } },
      left: [{ w: 40, z: 1, html: function (d) { return dSpan(d); } }],
      groups: [
        { w: 30, stat: 1, items: [{ t: '奇', k: 1, tone: 'gry' }, { t: '偶', k: 0, tone: 'grb' }], keyOf: function (d, v) { return v % 2; } },
        { w: 30, stat: 1, items: [{ t: '大', k: 1, tone: 'gry' }, { t: '小', k: 0, tone: 'grb' }], keyOf: function (d, v) { return v >= 19 ? 1 : 0; } },
        { w: 30, stat: 1, items: [{ t: '质', k: 1, tone: 'gry' }, { t: '合', k: 0, tone: 'grb' }], keyOf: function (d, v) { return isPrimeN(v) ? 1 : 0; } }
      ],
      plain: [{
        w: 34, html: function (d, ai, ALL) { return ai > 0 ? Math.abs(dSpan(d) - dSpan(ALL[ai - 1])) : '—'; }
      }],
      head1: '<th class="g-h" colspan="2">开奖号码</th>' +
        '<th class="g-h zline" rowspan="2">跨度</th>' +
        '<th class="g-h zline" colspan="28">跨度走势分布</th>' +
        '<th class="g-h zline" colspan="7">跨度形态</th>',
      head2: '<th class="ogx">红球</th><th class="ogb">蓝球</th>' + heads +
        '<th class="zline">奇</th><th>偶</th><th>大</th><th>小</th><th>质</th><th>合</th><th class="zline">振幅</th>',
      legend: '<span><i style="background:#e5484d"></i>本期跨度</span>' +
        '<span>跨度 = 最大号 − 最小号，5–32</span><span>格内数字 = 遗漏期数</span>'
    });
  }

  function headTrend() {
    var h2 = '', i;
    var SEG = [[1, 11, 'rhd'], [12, 22, 'rmd'], [23, 33, 'rtt']];
    SEG.forEach(function (s, si) {
      for (i = s[0]; i <= s[1]; i++) h2 += '<th' + (si && i === s[0] ? ' class="zline"' : '') + '>' + pad(i) + '</th>';
    });
    var nums = SEG.map(function (s) {
      var it = [], k;
      for (k = s[0]; k <= s[1]; k++) it.push(k);
      return { w: 34, cls: s[2], ln: 1, items: it };
    });
    return nvPage({
      key: 'head',
      nums: nums,
      dist: { seq: [], w: 0, pad: function (v) { return ''; } },
      head1: '<th class="g-h" colspan="2">开奖号码</th>' +
        '<th class="g-h zline" colspan="11">红球头号 01–11</th>' +
        '<th class="g-h" colspan="11">中间号 12–22</th>' +
        '<th class="g-h zline" colspan="11">红球尾号 23–33</th>',
      head2: '<th class="ogx">红球</th><th class="ogb">蓝球</th>' + h2,
      legend: '<span><i style="background:#e5484d"></i>本期开出的红球</span>' +
        '<span>头号 01–11 / 中间 12–22 / 尾号 23–33，橙底一段是中间号</span>' +
        '<span>格内数字 = 遗漏期数</span>'
    });
  }
  function bwtTrend() {
    var seq = [], h2 = '', i;
    for (i = 0; i <= 9; i++) { seq.push(i); h2 += '<th' + (i === 0 ? ' class="zline"' : '') + '>' + i + '</th>'; }
    return nvPage({
      key: 'bluetail',
      valOf: function (d) { return d[3] % 10; },
      dist: { seq: seq, w: 34, pad: function (v) { return String(v); }, ball: 'grkb', ln: 'bb' },
      groups: [
        { w: 30, stat: 1, items: [{ t: '奇', k: 1, tone: 'grbp' }, { t: '偶', k: 0, tone: 'grbp' }], keyOf: function (d, v) { return v % 2; } },
        { w: 30, stat: 1, items: [{ t: '大', k: 1, tone: 'grbp' }, { t: '小', k: 0, tone: 'grbp' }], keyOf: function (d, v) { return v >= 5 ? 1 : 0; } },
        { w: 30, stat: 1, items: [{ t: '质', k: 1, tone: 'grbp' }, { t: '合', k: 0, tone: 'grbp' }], keyOf: function (d, v) { return isPrimeN(v) ? 1 : 0; } },
        { w: 32, stat: 1, items: [{ t: '0路', k: 0, tone: 'grbp' }, { t: '1路', k: 1, tone: 'grbp' }, { t: '2路', k: 2, tone: 'grbp' }], keyOf: function (d, v) { return v % 3; } }
      ],
      head1: '<th class="g-h" colspan="2">开奖号码</th>' +
        '<th class="g-h zline" colspan="10">蓝球尾数分布</th>' +
        '<th class="g-h zline bwg" colspan="9">蓝球尾数属性分布</th>',
      head2: '<th class="ogx">红球</th><th class="ogb">蓝球</th>' + h2 +
        '<th class="zline">奇</th><th>偶</th><th class="zline">大</th><th>小</th>' +
        '<th class="zline">质</th><th>合</th><th class="zline">0路</th><th>1路</th><th>2路</th>',
      legend: '<span><i style="background:#2f6fed"></i>本期蓝球尾数</span>' +
        '<span>尾数 0–9；属性段看奇偶 / 大小（尾数 ≥5 为大）/ 质合 / 012 路</span>' +
        '<span>格内数字 = 遗漏期数</span>'
    });
  }
  var WX_SET = [[9, 10, 21, 22, 33], [3, 4, 15, 16, 27, 28], [1, 12, 13, 24, 25], [6, 7, 18, 19, 30, 31], [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32]];
  var WX_TXT = ['金', '木', '水', '火', '土'], WX_KY = ['j', 'm', 's', 'h', 't'];
  function wxIdx(n) {
    for (var q = 0; q < 5; q++) if (WX_SET[q].indexOf(n) >= 0) return q;
    return 4;
  }
  function wxPos(d, gi) {
    var r = d[2], s6 = (r[0] <= r[5]) ? r : r.slice().sort(function (a, b) { return a - b; });
    return s6[gi];
  }
  function wxTrend() {
    var POS = ['红一', '红二', '红三', '红四', '红五', '红六'];
    var h1 = '', h2 = '', groups = [];
    POS.forEach(function (pz, gi) {
      h1 += '<th class="g-h' + (gi ? '' : ' zline') + '" colspan="5">' + pz + '</th>';
      WX_TXT.forEach(function (t, ti) { h2 += '<th' + (ti ? '' : ' class="zline"') + '>' + t + '</th>'; });
      groups.push({
        w: 34, stat: 1,
        items: WX_TXT.map(function (t, ti) { return { t: t, k: WX_KY[ti], tone: 'wxq wxq-' + WX_KY[ti] }; }),
        keyOf: function (d) { return WX_KY[wxIdx(wxPos(d, gi))]; }
      });
    });
    return nvPage({
      key: 'wx',
      dist: { seq: [], w: 0, pad: function (v) { return ''; } },
      groups: groups,
      head1: '<th class="g-h" colspan="2">开奖号码</th>' + h1,
      head2: '<th class="ogx">红球</th><th class="ogb">蓝球</th>' + h2,
      legend: '<span><i style="background:#e5484d"></i>本期开出的红球</span>' +
        '<span><i style="background:#a97a17"></i>金 09 10 21 22 33</span>' +
        '<span><i style="background:#2f8f5b"></i>木 03 04 15 16 27 28</span>' +
        '<span><i style="background:#2f6fed"></i>水 01 12 13 24 25</span>' +
        '<span><i style="background:#dd2229"></i>火 06 07 18 19 30 31</span>' +
        '<span><i style="background:#8a6134"></i>土 02 05 08 11 14 17 20 23 26 29 32</span>' +
        '<span>红一–红六 = 每期红球升序第 1–6 位；每个位置一条连线；格内数字 = 遗漏期数</span>'
    });
  }
  function wtTrend() {
    function tailCnt(d) {
      var s = {}, c = 0, i, t;
      for (i = 0; i < d[2].length; i++) s[d[2][i] % 10] = 1;
      for (t = 0; t <= 9; t++) if (s[t]) c++;
      return c;
    }
    var nums = [], tails = [], t, n, q;
    for (t = 0; t <= 9; t++) tails.push(t);
    nums.push({ w: 26, items: tails, tail: 1 });
    var h1 = '<th class="g-h zline" colspan="10">尾数分布</th>';
    var h2 = '<th class="zline">0</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th><th>8</th><th>9</th>';
    for (t = 0; t <= 9; t++) {
      var items = [];
      for (n = 1; n <= 33; n++) if (n % 10 === t) items.push(n);
      nums.push({ w: 34, items: items });
      h1 += '<th class="g-h zline" colspan="' + items.length + '">尾数' + t + '</th>';
      for (q = 0; q < items.length; q++) h2 += '<th class="' + (q === 0 ? 'zline' : '') + '">' + pad(items[q]) + '</th>';
    }
    h2 += '<th class="zline">2</th><th>3</th><th>4</th><th>5</th><th>6</th>';
    return nvPage({
      key: 'tail',
      valOf: tailCnt,
      dist: { seq: [2, 3, 4, 5, 6], w: 34, pad: function (v) { return String(v); } },
      nums: nums,
      left: [
        { w: 44, html: function (dd, ai) { return '<i class="sn">' + (ai + 1) + '</i>'; } },
        { w: 34, z: 1, html: function (d) { return tailCnt(d); } }
      ],
      head1: '<th class="g-h" colspan="2">开奖号码</th>' + h1 +
        '<th class="g-h zline" rowspan="2">序号</th>' +
        '<th class="g-h zline" rowspan="2">尾数个数</th>' +
        '<th class="g-h zline" colspan="5">尾数个数分布</th>',
      head2: '<th class="ogx">红球</th><th class="ogb">蓝球</th>' + h2,
      legend: '<span><i style="background:#2f6fed"></i>尾数命中（右上角小字 = 本期该尾出现几个）</span>' +
        '<span>尾数 0–9 之后按组排号码，格内数字 = 遗漏期数</span>' +
        '<span>尾数个数 = 本期 6 个红球的尾数种类数（2–6）</span>'
    });
  }
  function zoneTrend() {
    function cntZone(d, lo, hi) {
      var c = 0, i, n;
      for (i = 0; i < d[2].length; i++) { n = d[2][i]; if (n >= lo && n <= hi) c++; }
      return c;
    }
    function numsOf(d, lo, hi) {
      var r = d[2].slice().sort(function (a, b) { return a - b; }), o = [], i;
      for (i = 0; i < r.length; i++) if (r[i] >= lo && r[i] <= hi) o.push(pad(r[i]));
      return o.join(' ');
    }
    function items7() {
      var a = [], k;
      for (k = 0; k <= 6; k++) a.push({ t: String(k), k: k });
      return a;
    }
    return nvPage({
      key: 'zone',
      dist: { seq: [], w: 0, pad: function (v) { return String(v); } },
      left: [
        { w: 114, z: 1, html: function (d) { return numsOf(d, 1, 11); } },
        { w: 114, z: 1, html: function (d) { return numsOf(d, 12, 22); } },
        { w: 114, z: 1, html: function (d) { return numsOf(d, 23, 33); } }
      ],
      groups: [
        { w: 34, stat: 1, ball: 1, items: items7(), keyOf: function (d) { return cntZone(d, 1, 11); } },
        { w: 34, stat: 1, ball: 1, items: items7(), keyOf: function (d) { return cntZone(d, 12, 22); } },
        { w: 34, stat: 1, ball: 1, items: items7(), keyOf: function (d) { return cntZone(d, 23, 33); } }
      ],
      plain: [
        { w: 58, html: function (d) { return cntZone(d, 1, 11) + ':' + cntZone(d, 12, 22) + ':' + cntZone(d, 23, 33); } },
        { w: 46, html: function (d) { return dParity(d); } }
      ],
      head1: '<th class="g-h" colspan="2">开奖号码</th>' +
        '<th class="g-h zline" colspan="3">红球号码（小大顺序）</th>' +
        '<th class="g-h zline" colspan="7">一区个数</th>' +
        '<th class="g-h zline" colspan="7">二区个数</th>' +
        '<th class="g-h zline" colspan="7">三区个数</th>' +
        '<th class="g-h zline" colspan="1" rowspan="2">三区比</th>' +
        '<th class="g-h zline" colspan="1" rowspan="2">奇偶比</th>',
      head2: '<th class="ogx">红球</th><th class="ogb">蓝球</th>' +
        '<th class="zline">一区 01–11</th><th class="zline">二区 12–22</th><th class="zline">三区 23–33</th>' +
        '<th class="zline">0</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th>' +
        '<th class="zline">0</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th>' +
        '<th class="zline">0</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th>',
      legend: '<span><i style="background:#e5484d"></i>当期该区开出个数</span>' +
        '<span>一区 01–11 · 二区 12–22 · 三区 23–33</span><span>格内数字 = 遗漏期数</span>'
    });
  }

  // v1481：遗漏三页共用 —— 红球 / 蓝球 / 和值档，一行一个「样本」，列是同一套指标
  var SUMBAN = [[21, 60], [61, 70], [71, 80], [81, 90], [91, 100], [101, 110], [111, 120], [121, 130], [131, 140], [141, 150], [151, 183]];
  var SUMCOMB = null;
  function sumComb6() {
    if (SUMCOMB) return SUMCOMB;
    var dp = [], n, k, s, prev, cur, key;
    dp[0] = { 0: 1 };
    for (n = 1; n <= 33; n++) {
      for (k = Math.min(n, 6); k >= 1; k--) {
        cur = dp[k] || (dp[k] = {});
        prev = dp[k - 1] || {};
        for (key in prev) {
          s = (+key) + n;
          cur[s] = (cur[s] || 0) + prev[key];
        }
      }
    }
    var total = 0, out = dp[6] || {}, q;
    for (q in out) total += out[q];
    SUMCOMB = { m: out, total: total };
    return SUMCOMB;
  }
  // v1495：遗漏页的样本定义（红球 / 蓝球 / 和值档 / 大小比 / 奇偶比 / 跨度 / 质合比）
  function cmbN(n, k) {
    if (k < 0 || k > n) return 0;
    var r = 1, i;
    for (i = 1; i <= k; i++) r = r * (n - k + i) / i;
    return Math.round(r);
  }
  function zhPrime(n) { return n === 1 || isPrimeN(n); }
  function missDefs(kind) {
    var defs = [], q, C6 = 1107568;   // C(33,6)
    var RATIO = {
      dxb: {
        first: '大小比', n1: 17, n2: 16,
        hitN: function (d) { var c = 0, i; for (i = 0; i < 6; i++) if (d[2][i] >= 17) c++; return c; },
        unit: '大小比（大 17–33 共 17 个，小 01–16 共 16 个；理论概率按组合数占比，循环周期 = 1/p）'
      },
      job: {
        first: '奇偶比', n1: 17, n2: 16,
        hitN: function (d) { var c = 0, i; for (i = 0; i < 6; i++) if (d[2][i] % 2) c++; return c; },
        unit: '奇偶比（奇 17 个，偶 16 个；理论概率按组合数占比）'
      },
      zhb: {
        first: '质合比', n1: 12, n2: 21,
        hitN: function (d) { var c = 0, i; for (i = 0; i < 6; i++) if (zhPrime(d[2][i])) c++; return c; },
        unit: '质合比（质 12 个：01 02 03 05 07 11 13 17 19 23 29 31，合 21 个；理论概率按组合数占比）'
      }
    };
    if (kind === 'blue') {
      for (q = 1; q <= 16; q++) defs.push({ t: pad(q), p: 1 / 16, hit: (function (nn) { return function (d) { return d[3] === nn; }; })(q) });
      return { defs: defs, first: '蓝球', unit: '蓝球（16 个号，每号理论概率 1/16）' };
    }
    if (kind === 'sum') {
      var sc = sumComb6();
      SUMBAN.forEach(function (bn) {
        var c = 0, s2;
        for (s2 = bn[0]; s2 <= bn[1]; s2++) c += (sc.m[s2] || 0);
        defs.push({
          t: bn[0] + '-' + bn[1], p: c / sc.total,
          hit: (function (lo, hi) { return function (d) { var v = dSum(d); return v >= lo && v <= hi; }; })(bn[0], bn[1])
        });
      });
      return { defs: defs, first: '和值', unit: '和值 11 档（21–60 到 151–183，理论概率按各档号码组合数占比）' };
    }
    if (kind === 'kdyl') {
      for (q = 5; q <= 32; q++) dSpanDef(defs, q, C6);
      return { defs: defs, first: '跨度', unit: '跨度 05–32（跨度 = 最大号 − 最小号，理论概率按组合数占比；05 / 06 历史上没开出过）' };
    }
    if (RATIO[kind]) {
      var rg = RATIO[kind], k, p;
      for (k = 6; k >= 0; k--) {
        p = cmbN(rg.n1, k) * cmbN(rg.n2, 6 - k) / C6;
        defs.push({ t: k + ':' + (6 - k), p: p, hit: (function (kk, fn) { return function (d) { return fn(d) === kk; }; })(k, rg.hitN) });
      }
      return { defs: defs, first: rg.first, unit: rg.unit };
    }
    for (q = 1; q <= 33; q++) defs.push({ t: pad(q), p: 6 / 33, hit: (function (nn) { return function (d) { return d[2].indexOf(nn) >= 0; }; })(q) });
    return { defs: defs, first: '红球', unit: '红球（33 个号，每号理论概率 6/33）' };
  }
  // 跨度 s：最小号 a 可取 1..33-s，中间 4 个号从 s-1 个号里选
  function dSpanDef(defs, s, C6) {
    var cnt = (33 - s) * cmbN(s - 1, 4);
    defs.push({ t: String(s), p: cnt / C6, hit: (function (ss) { return function (d) { return dSpan(d) === ss; }; })(s) });
  }
  function missGrid(kind) {
    var ALL = (D && D.all && D.all.length) ? D.all : [];
    var nAll = ALL.length, i, j, q;
    var winN = state.missN ? Math.min(state.missN, nAll) : nAll;
    var from = nAll - winN;
    var MD = missDefs(kind);
    var defs = MD.defs, first = MD.first, unit = MD.unit;
    var L = defs.length, st = [];
    for (q = 0; q < L; q++) {
      st.push({ cntA: 0, cntW: 0, pairA: 0, pairW: 0, miss: 0, prevMiss: 0, maxMissA: 0, maxMissW: 0,
        run: 0, prevRun: 0, maxRun: 0, runW: 0, maxRunW: 0, prevHit: 0, prevHitW: 0,
        lastRunEnd: -1, gapCur: 0, gapMax: 0 });
    }
    for (i = 0; i < nAll; i++) {
      var d = ALL[i];
      for (j = 0; j < L; j++) {
        var s2 = st[j], hh = defs[j].hit(d);
        if (hh) {
          s2.cntA++;
          if (s2.prevHit) s2.pairA++;
          if (i >= from) s2.cntW++;
          s2.run = s2.prevHit ? (s2.prevRun + 1) : 1;
          if (s2.run > s2.maxRun) s2.maxRun = s2.run;
          s2.miss = 0;
          s2.gapCur = 0;
        } else {
          if (s2.prevHit && s2.prevRun >= 2) s2.lastRunEnd = i - 1;
          s2.run = 0;
          s2.miss++;
          if (s2.miss > s2.maxMissA) s2.maxMissA = s2.miss;
          if (i >= from && s2.miss > s2.maxMissW) s2.maxMissW = s2.miss;
          s2.gapCur = (s2.lastRunEnd >= 0) ? (i - s2.lastRunEnd) : (i + 1);
          if (s2.gapCur > s2.gapMax) s2.gapMax = s2.gapCur;
        }
        if (i >= from) {
          if (hh) {
            if (s2.prevHitW) { s2.pairW++; s2.runW++; } else { s2.runW = 1; }
            if (s2.runW > s2.maxRunW) s2.maxRunW = s2.runW;
          } else {
            s2.runW = 0;
          }
          s2.prevHitW = hh ? 1 : 0;
        }
        if (i === nAll - 2) s2.prevMiss = s2.miss;
        s2.prevHit = hh ? 1 : 0;
        s2.prevRun = s2.run;
      }
    }
    function f2(x) {
      var v = Math.floor(x * 100 + 0.5) / 100;
      if (v === 0) v = 0;
      return v.toFixed(2);
    }
    function cyc(p) {
      var c = Math.round((1 / p) * 100) / 100, fr = c - Math.floor(c);
      if (fr === 0) return String(c);
      if (fr === 0.5) return c.toFixed(1);
      return c.toFixed(2);
    }
    var fw = (kind === 'sum') ? 104 : 88;
    var DEF = [
      [first, fw], ['循环周期', fw], ['实出次数<br>理论次数', 132], ['出现概率', 96],
      ['平均遗漏', 78], ['最大遗漏', 78], ['历史最大<br>遗漏', 92], ['上期遗漏', 78],
      ['本期遗漏', 78], ['欲出机率', 84], ['投资价值', 84], ['回补机率', 84],
      ['连出概率', 84], ['最大连出<br>次数', 92], ['最大连出<br>遗漏', 96], ['当前连出<br>遗漏', 96], ['当前连出<br>机率', 96]
    ];
    var W = 0, FW = DEF[0][1], cg2 = '', hd2 = '';
    DEF.forEach(function (c, ci) {
      W += c[1];
      if (ci) { cg2 += '<col style="width:' + c[1] + 'px">'; hd2 += '<th>' + c[0] + '</th>'; }
    });
    var bodyL = '', bodyR = '';
    for (q = 0; q < L; q++) {
      var st2 = st[q], pp0 = defs[q].p, avgA = st2.cntA ? (nAll - st2.cntA) / st2.cntA : 0;
      var pp = nAll ? (st2.cntA / nAll) : 0, con = st2.cntA ? (st2.pairA / st2.cntA) : 0;
      var ppW = winN ? (st2.cntW / winN) : 0, conW = st2.cntW ? (st2.pairW / st2.cntW) : 0;
      // 一次都没开出过的档（跨度 05/06 这类）：遗漏类指标没有观测值，记 —
      var emp = st2.cntA ? '' : '—';
      var alt = (q % 2) ? ' class="alt"' : '';
      bodyL += '<tr' + alt + '><td class="mn">' + defs[q].t + '</td></tr>';
      bodyR += '<tr' + alt + '>' +
        '<td>' + cyc(pp0) + '</td>' +
        '<td class="mi">' + st2.cntW + ' <i>|</i> ' + Math.floor(winN * pp0 + 0.5) + '</td>' +
        '<td class="mr">' + (ppW * 100).toFixed(2) + '%</td>' +
        '<td>' + (emp || f2(avgA)) + '</td>' +
        '<td>' + (emp || st2.maxMissA) + '</td>' +
        '<td>' + (emp || st2.maxMissA) + '</td>' +
        '<td>' + (emp || st2.prevMiss) + '</td>' +
        '<td class="mr">' + st2.miss + '</td>' +
        '<td class="mr">' + f2(avgA ? st2.miss / avgA : 0) + '</td>' +
        '<td class="mr">' + f2(st2.miss * ppW) + '</td>' +
        '<td class="mr">' + (emp || f2(st2.miss - avgA)) + '</td>' +
        '<td>' + f2(conW) + '</td>' +
        '<td>' + st2.maxRunW + '</td>' +
        '<td>' + (emp || st2.gapMax) + '</td>' +
        '<td>' + (emp || st2.gapCur) + '</td>' +
        '<td class="mr">' + f2(con * (avgA ? st2.gapCur / avgA : 0)) + '</td>' +
        '</tr>';
    }
    var cur = state.missN || 0;
    var h = '<div class="trend-tools tp-row" style="margin-bottom:8px"><span class="tt-lab">期数</span>' +
      [0, 50, 80, 120, 300, 500].map(function (x) {
        return '<button class="pill' + (cur === x ? ' on' : '') + '" onclick="WKM(' + x + ')">' + (x ? x + '期' : '全部') + '</button>';
      }).join('') + '</div>';
    var RW = W - FW;
    h += '<div class="gtbsw misbsw">' +
      '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2 gtbml gtbmis" style="width:' + FW + 'px"><colgroup><col style="width:' + FW + 'px"></colgroup>' +
      '<thead><tr class="gh"><th class="h0">' + first + '</th></tr></thead><tbody>' + bodyL + '</tbody></table>' +
      '</div>' +
      '<div class="gtbs"><div class="gtbi" style="width:' + RW + 'px">' +
      '<table class="gtb gtbmis" style="width:' + RW + 'px"><colgroup>' + cg2 + '</colgroup>' +
      '<thead><tr class="gh">' + hd2 + '</tr></thead><tbody>' + bodyR + '</tbody></table>' +
      '</div></div></div>';
    h += '<div class="legend">' +
      '<span>' + unit + '</span>' +
      '<span>实出次数 / 理论次数 / 出现概率 / 连出概率 / 最大连出次数 / 投资价值 = ' + ((winN >= nAll) ? ('全部 ' + nAll + ' 期') : ('当前窗口 ' + winN + ' 期')) + '（点上面期数切换）</span>' +
      '<span>平均遗漏 / 最大遗漏 / 历史最大遗漏 = 全量 ' + nAll + ' 期；上期 / 本期遗漏 = 距上次开出多少期，跟着最新数据走</span>' +
      '<span>回补机率 = 本期遗漏 − 平均遗漏（负数说明比平均出得勤）</span>' +
      '<span>实出 0 次的档（如跨度 05 / 06）还没出现过，平均遗漏 / 最大遗漏 / 上期遗漏 / 连出遗漏都记 —，本期遗漏照实记至今多少期</span>' +
      '<span>不作预测，只做历史回看</span></div>';
    return h;
  }

  // v1480：宽表里各分布列的命中折线 —— 一次性按真实 DOM 位置画进 SVG，跟表格同层随滚动平移
  function nvLines() {
    var tb = document.querySelector('#view table.gtbnvt');
    if (!tb || !tb.parentNode) return;
    var wrap = tb.parentNode;
    var old = wrap.querySelector('svg.gtln');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var rows = tb.querySelectorAll('tbody tr[data-ti]');
    if (rows.length < 2) return;
    var box = wrap.getBoundingClientRect();
    if (!box.width) return;
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'gtln');
    svg.setAttribute('width', Math.round(box.width));
    svg.setAttribute('height', Math.round(box.height));
    svg.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:4';
    var order = [], gmap = {}, i, j, tds, g;
    for (i = 0; i < rows.length; i++) {
      tds = rows[i].querySelectorAll('td[data-ln]');
      for (j = 0; j < tds.length; j++) {
        g = tds[j].getAttribute('data-ln');
        if (!gmap[g]) { gmap[g] = { row: [] }; order.push(g); }
        if (!gmap[g].row[i]) gmap[g].row[i] = [];
        gmap[g].row[i].push(tds[j]);
      }
    }
    if (!order.length) return;
    function lnSeg(ax, ay, bx2, by2, col) {
      var ln = document.createElementNS(NS, 'line');
      ln.setAttribute('x1', ax.toFixed(1));
      ln.setAttribute('y1', ay.toFixed(1));
      ln.setAttribute('x2', bx2.toFixed(1));
      ln.setAttribute('y2', by2.toFixed(1));
      ln.style.stroke = col;
      ln.style.strokeWidth = '1.2';
      ln.style.opacity = '0.9';
      ln.style.strokeLinecap = 'round';
      svg.appendChild(ln);
    }
    order.forEach(function (gk) {
      var rw = gmap[gk].row, arr = [], q, k, rc, cell, n = 0, multi = false, segs = [];
      for (q = 0; q < rw.length; q++) {
        if (!rw[q]) { arr.push(null); continue; }
        cell = rw[q].length > 1
          ? rw[q].slice().sort(function (a, b) { return a.getBoundingClientRect().left - b.getBoundingClientRect().left; })
          : rw[q];
        if (cell.length > 1) multi = true;
        var seg = [];
        for (k = 0; k < cell.length; k++) {
          rc = cell[k].getBoundingClientRect();
          var pp = { x: rc.left - box.left + rc.width / 2, y: rc.top - box.top + rc.height / 2 };
          arr.push(pp); seg.push(pp); n++;
        }
        if (seg.length > 1) segs.push(seg);
      }
      if (n < 2) return;
      var col = (gk === 'bb') ? '#2f6fed' : ((gk === 'x' || gk.charAt(0) === 'p') ? '#e5484d' : '#d8a24a');
      if (multi) {
        segs.forEach(function (sg) {
          for (var t = 0; t < sg.length - 1; t++) lnSeg(sg[t].x, sg[t].y, sg[t + 1].x, sg[t + 1].y, col);
        });
        return;
      }
      for (q = 0; q < arr.length - 1; q++) {
        if (!arr[q] || !arr[q + 1]) continue;
        lnSeg(arr[q].x, arr[q].y, arr[q + 1].x, arr[q + 1].y, col);
      }
    });
    if (!svg.childNodes.length) return;
    wrap.appendChild(svg);
  }

  function trendBase(opt) {
    opt = opt || {};
    var rows = trendRows();               // 旧 → 新（仅展示窗口）
    var n = rows.length, i, k, r;
    // v1410：遗漏与空心都要「往前多看几期」才准 —— 窗口第一行的遗漏不能从 0 起算，
    //        连开 3 期的判定也可能跨过窗口边界，所以统计跑全量历史，只回填窗口内的值。
    var ALL = (D && D.all && D.all.length) ? D.all : rows;
    var off = ALL.length - n; if (off < 0) { ALL = rows; off = 0; }
    // v1471：开奖日走势复用本表 —— 只取出该开奖日的期次，遗漏/空心/形态仍按全量历史算
    var absIdx = [], selMap = {}, wdMode = (opt.wd != null);
    for (i = 0; i < n; i++) { absIdx[i] = off + i; selMap[off + i] = 1; }
    if (wdMode) {
      var fR = [], fA = [];
      for (i = 0; i < n; i++) if (wdOf(rows[i]) === opt.wd) { fR.push(rows[i]); fA.push(off + i); }
      rows = fR; absIdx = fA; n = rows.length;
      selMap = {};
      for (i = 0; i < absIdx.length; i++) selMap[absIdx[i]] = 1;
    }
    var cnt = [], bc = [];
    for (i = 0; i <= 33; i++) cnt[i] = 0;
    for (i = 0; i <= 16; i++) bc[i] = 0;
    var cellv = [], bcellv = [];
    for (i = 0; i < ALL.length; i++) {
      var d = ALL[i], rs = d[2], bl = d[3], vr = [], vb = [], put = !!selMap[i];
      for (k = 1; k <= 33; k++) {
        if (rs.indexOf(k) >= 0) { cnt[k] = 0; if (put) vr[k] = -1; }     // -1 = 本期开出
        else { cnt[k]++; if (put) vr[k] = cnt[k]; }
      }
      for (k = 1; k <= 16; k++) {
        if (bl === k) { bc[k] = 0; if (put) vb[k] = -1; }
        else { bc[k]++; if (put) vb[k] = bc[k]; }
      }
      if (put) { cellv[i] = vr; bcellv[i] = vb; }
    }
    // v1410：空心球口径 —— ①同一号码连续开 3 期及以上；②当期红球出现 3 连号（含 4 连、5 连）
    var hollow = [];
    for (i = 0; i < n; i++) hollow[absIdx[i]] = {};
    for (k = 1; k <= 33; k++) {
      var runS = -1;
      for (i = 0; i <= ALL.length; i++) {
        var hit = (i < ALL.length && ALL[i][2].indexOf(k) >= 0);
        if (hit && runS < 0) runS = i;
        if (!hit && runS >= 0) {
          if (i - runS >= 3) {
            for (var h1 = Math.max(runS, 0); h1 < i; h1++) { if (selMap[h1]) { if (!hollow[h1]) hollow[h1] = {}; hollow[h1][k] = 1; } }
          }
          runS = -1;
        }
      }
    }
    for (i = 0; i < n; i++) {
      var rs2 = rows[i][2].slice().sort(function (a, b) { return a - b; });
      var s3 = 0;
      for (var q = 1; q <= rs2.length; q++) {
        if (q === rs2.length || rs2[q] !== rs2[q - 1] + 1) {
          if (q - s3 >= 3) { for (var h2 = s3; h2 < q; h2++) hollow[absIdx[i]][rs2[h2]] = 1; }
          s3 = q;
        }
      }
    }
    // v1413：形态标记 —— 重号 / 连号 / 边号 / 孤号 / 斜3连+ / 斜4连+
    var shape = [];
    for (i = 0; i < n; i++) shape[absIdx[i]] = {};
    var rowAt = function (abs) { return (abs >= 0 && abs < ALL.length) ? ALL[abs][2] : null; };
    for (i = 0; i < n; i++) {
      var ai = absIdx[i], cur = rowAt(ai) || rows[i][2];
      var prevR = rowAt(ai - 1), r1 = rowAt(ai - 1), r2 = rowAt(ai - 2), r3 = rowAt(ai - 3);
      var sos = cur.slice().sort(function (a, b) { return a - b; });
      var ln = {};
      for (var q2 = 1; q2 < sos.length; q2++) {
        if (sos[q2] === sos[q2 - 1] + 1) { ln[sos[q2]] = 1; ln[sos[q2 - 1]] = 1; }
      }
      for (k = 0; k < sos.length; k++) {
        var num = sos[k], f = {};
        if (prevR && prevR.indexOf(num) >= 0) f.rep = 1;
        if (ln[num]) f.lian = 1;
        if (prevR) {
          for (var p2 = 0; p2 < prevR.length; p2++) {
            if (Math.abs(prevR[p2] - num) === 1) { f.bian = 1; break; }
          }
        }
        if (!f.rep && !f.lian && !f.bian) f.gu = 1;
        for (var ds = -1; ds <= 1; ds += 2) {
          if (r1 && r2 && r1.indexOf(num - ds) >= 0 && r2.indexOf(num - 2 * ds) >= 0) {
            f.x3 = 1;
            if (r3 && r3.indexOf(num - 3 * ds) >= 0) f.x4 = 1;
          }
        }
        shape[ai][num] = f;
      }
    }
    // v1446：底部统计四行（出现总次数 / 平均遗漏 / 最大遗漏 / 最大连出），按当前窗口算
    var sCnt = [], sMM = [], sRun = [], bCnt = [], bMM = [], bRun = [];
    for (k = 1; k <= 33; k++) { sCnt[k] = 0; sMM[k] = 0; sRun[k] = 0; }
    for (k = 1; k <= 16; k++) { bCnt[k] = 0; bMM[k] = 0; bRun[k] = 0; }
    for (k = 1; k <= 33; k++) {
      var msR = 0, rnR = 0;
      for (i = 0; i < n; i++) {
        if (rows[i][2].indexOf(k) >= 0) {
          sCnt[k]++; rnR++; if (rnR > sRun[k]) sRun[k] = rnR;
          if (msR > sMM[k]) sMM[k] = msR; msR = 0;
        } else { msR++; rnR = 0; }
      }
      if (msR > sMM[k]) sMM[k] = msR;
    }
    for (k = 1; k <= 16; k++) {
      var msB = 0, rnB = 0;
      for (i = 0; i < n; i++) {
        if (rows[i][3] === k) {
          bCnt[k]++; rnB++; if (rnB > bRun[k]) bRun[k] = rnB;
          if (msB > bMM[k]) bMM[k] = msB; msB = 0;
        } else { msB++; rnB = 0; }
      }
      if (msB > bMM[k]) bMM[k] = msB;
    }
    // v1464：平均遗漏 / 最大遗漏改走全量历史（原 (n-c)/(c+1) 窗口算法作废）
    var ALLB = (D && D.all && D.all.length) ? D.all : rows;
    var hKeys = [], bKeys = [], hk, bk;
    for (hk = 1; hk <= 33; hk++) hKeys.push(hk);
    for (bk = 1; bk <= 16; bk++) bKeys.push(bk);
    var sHMx = tbHistMissMany(ALLB, hKeys, function (d) { return d[2]; });
    var bHMx = tbHistMissMany(ALLB, bKeys, function (d) { return [d[3]]; });
    var sHM = sHMx, bHM = bHMx;
    var sumDef = [
      ['出现总次数', function (k2) { return sCnt[k2]; }, function (k2) { return bCnt[k2]; }],
      ['平均遗漏值', function (k2) { return sHM[k2].avg; }, function (k2) { return bHM[k2].avg; }],
      ['最大遗漏值', function (k2) { return sHM[k2].max; }, function (k2) { return bHM[k2].max; }],
      ['最大连出数', function (k2) { return sRun[k2]; }, function (k2) { return bRun[k2]; }]
    ];
    var hsum = '', hsumL = '';
    sumDef.forEach(function (sd, si) {
      hsum += '<tr class="sumr' + (si % 2 ? ' alt' : '') + '">';
      for (var kr = 1; kr <= 33; kr++) hsum += '<td class="c sum' + (kr % 11 === 0 ? ' zline' : '') + '">' + sd[1](kr) + '</td>';
      for (var kb = 1; kb <= 16; kb++) hsum += '<td class="c bb sum' + (kb === 16 ? ' zline' : '') + '">' + sd[2](kb) + '</td>';
      hsum += '<td class="st sum" colspan="4"></td></tr>';
      hsumL += '<tr class="suml"><td class="summ" colspan="2">' + sd[0] + '</td></tr>';
    });

    // v1440：期号/星期 从主表里彻底拆出去，成为左侧独立固定栏（flex 并排），
    //        横滑只滚右侧号码区 —— 固定栏不参与滚动，iOS 上不会再抖。
    var W = 33 * TB_CW + 16 * TB_CW + 4 * TB_SW;
    var FW = TB_LW + TB_WW;
    var htop = '<div class="gtbs"><div class="gtbi" style="width:' + W + 'px">' +
      '<table class="gtb" style="width:' + W + 'px"><colgroup>' +
      new Array(33 + 1).join('<col style="width:' + TB_CW + 'px">') +
      new Array(16 + 1).join('<col style="width:' + TB_CW + 'px">') +
      new Array(4 + 1).join('<col style="width:' + TB_SW + 'px">') +
      '</colgroup><thead>' +
      '<tr class="gh">' +
      '<th class="g-h zline" colspan="11">一区</th><th class="g-h zline" colspan="11">二区</th>' +
      '<th class="g-h zline" colspan="11">三区</th><th class="g-hb zline" colspan="16">蓝球</th>' +
      '<th class="g-h st" rowspan="2">和值</th><th class="g-h st" rowspan="2">跨度</th>' +
      '<th class="g-h st" rowspan="2">区间比</th><th class="g-h st" rowspan="2">奇偶比</th></tr>' +
      '<tr class="gh2">';
    for (k = 1; k <= 33; k++) htop += '<th' + (k % 11 === 0 ? ' class="zline"' : '') + '>' + pad(k) + '</th>';
    for (k = 1; k <= 16; k++) htop += '<th class="hb' + (k === 16 ? ' zline' : '') + '">' + pad(k) + '</th>';
    htop += '</tr></thead><tbody>';
    var h = '';
    var hf = '';
    for (i = n - 1; i >= 0; i--) {
      var dd = rows[i], aii = absIdx[i], vr = cellv[aii], vb = bcellv[aii];
      var altc = ((n - 1 - i) % 2 ? ' class="alt"' : '');
      var wdn = wdOf(dd); if (wdn === 0) wdn = 7;
      hf += '<tr' + altc + ' data-ti="' + i + '"><td class="lh" data-td="' + i + '"><span class="iss">' + dd[0] + '</span></td>' +
        '<td class="lw"><span class="iss">' + wdn + '</span></td></tr>';
      h += '<tr' + altc + ' data-ti="' + i + '">';
      for (k = 1; k <= 33; k++) {
        var zl = (k % 11 === 0) ? ' zline' : '';
        if (vr[k] === -1) {
          var sf = shape[aii][k] || {}, cx = '';
          if (sf.rep) cx += ' srep'; if (sf.lian) cx += ' slian'; if (sf.bian) cx += ' sbian';
          if (sf.gu) cx += ' sgu'; if (sf.x3) cx += ' sx3'; if (sf.x4) cx += ' sx4';
          h += '<td class="c' + zl + cx + '"><b class="ball' + ((hollow[aii] && hollow[aii][k]) ? ' holl' : '') + '">' + pad(k) + '</b></td>';
        } else {
          h += '<td class="c' + zl + '"><i class="om">' + vr[k] + '</i></td>';
        }
      }
      for (k = 1; k <= 16; k++) {
        var zlb = (k === 16) ? ' zline' : '';
        h += vb[k] === -1
          ? '<td class="c bb' + zlb + '"><b class="ball blue">' + pad(k) + '</b></td>'
          : '<td class="c bb' + zlb + '"><i class="om ob">' + vb[k] + '</i></td>';
      }
      var z1 = 0, z2 = 0, z3 = 0, odd = 0;
      dd[2].forEach(function (x) {
        var z = tbZone(x); if (z === 0) z1++; else if (z === 1) z2++; else z3++;
        if (x % 2) odd++;
      });
      h += '<td class="st">' + dSum(dd) + '</td><td class="st">' + dSpan(dd) + '</td>' +
        '<td class="st">' + z1 + ':' + z2 + ':' + z3 + '</td>' +
        '<td class="st">' + odd + ':' + (6 - odd) + '</td></tr>';
    }
    var hfix = '<div class="gtfix" style="width:' + FW + 'px">' +
      '<table class="gtb gtb2" style="width:' + FW + 'px"><colgroup>' +
      '<col style="width:' + TB_LW + 'px"><col style="width:' + TB_WW + 'px"></colgroup><thead>' +
      '<tr class="gh"><th class="h0" style="width:' + TB_LW + 'px;height:44px">期号</th>' +
      '<th class="h1" style="width:' + TB_WW + 'px;height:44px">星期</th></tr></thead>' +
      '<tbody>' + hf + hsumL + '</tbody></table>' + tbselLabels(FW) + '</div>';
    h = '<div class="gtbsw">' + hfix + htop + h + hsum + '</tbody></table>' +
      tbselGrid(W) + '</div></div></div>';
    h += tpSelBar() + tbAstBox();
    h += '<div class="legend"><span><i style="background:var(--red)"></i>红球开出</span>' +
      '<span><i style="background:var(--blue)"></i>蓝球开出</span>' +
      '<span>格内数字 = 遗漏期数</span>' +
      (/[?&]vd=1/.test(location.search)
        ? '<span class="dbgv" style="color:#a99;font-size:10px">css ' + tbDbgV('style.css') +
          ' / app ' + tbDbgV('app.js') + '</span>' +
          '<div id="gtDbg" style="position:fixed;left:4px;bottom:150px;z-index:9999;'
          + 'background:rgba(0,0,0,.82);color:#5f5;font:10px/1.35 monospace;padding:5px 7px;'
          + 'border-radius:6px;white-space:pre;-webkit-user-select:none"></div>'
        : '') + '</div>';
    h += '<div class="tb-dock" id="tbDock" data-tab="' + tbDockTab() + '">' +
      '<div class="dock-h">' +
      '<div class="dock-tabs"><b class="dock-tab" data-tabc="shape">形态</b><b class="dock-tab" data-tabc="line">画线</b></div>' +
      '<b class="dock-t" data-dock="toggle">收起</b></div>' +
      '<div class="dock-b dock-pane" data-pane="shape">' + tbShapeBar() + '</div>' +
      '<div class="dock-b dock-pane" data-pane="line">' + tbBar() + '</div>' +
      '</div>' +
      '<div class="dock-gap"></div>';
    if (!wdMode) h += trendMoreBar(n);
    return h;
  }

  // ---------------------------------------------- v1446：预选行 + 助选工具
  var TBPS_MAX = 5;
  function tbselData() {
    var v = null;
    try { v = JSON.parse(localStorage.getItem('ssq_tpsel') || 'null'); } catch (e) { }
    if (!v || !v.rows || !v.rows.length) {
      v = { act: 0, rows: [{ r: [], b: [] }, { r: [], b: [] }, { r: [], b: [] }] };
    }
    v.rows.forEach(function (x) { if (!x.r) x.r = []; if (!x.b) x.b = []; });
    if (v.act == null || v.act >= v.rows.length) v.act = 0;
    return v;
  }
  function tbselSave(v) { try { localStorage.setItem('ssq_tpsel', JSON.stringify(v)); } catch (e) { } }
  function tbselGrid(W) {
    var v = tbselData(), out = '<table class="gtb gtb3" style="width:' + W + 'px"><colgroup>' +
      new Array(34).join('<col style="width:' + TB_CW + 'px">') +
      new Array(17).join('<col style="width:' + TB_CW + 'px">') +
      new Array(5).join('<col style="width:' + TB_SW + 'px">') + '</colgroup><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="tpr' + (ri === v.act ? ' act' : '') + '" data-tpr="' + ri + '">';
      for (var k = 1; k <= 33; k++) {
        out += '<td class="tpc' + (k % 11 === 0 ? ' zline' : '') + (row.r.indexOf(k) >= 0 ? ' on' : '') +
          '" data-tpk="r" data-tpn="' + k + '"><i>' + pad(k) + '</i></td>';
      }
      for (var j = 1; j <= 16; j++) {
        out += '<td class="tpc bb2' + (j === 16 ? ' zline' : '') + (row.b.indexOf(j) >= 0 ? ' on' : '') +
          '" data-tpk="b" data-tpn="' + j + '"><i>' + pad(j) + '</i></td>';
      }
      out += '<td class="tpsp" colspan="4"></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function tbselLabels(FW) {
    var v = tbselData(), out = '<table class="gtb gtb2 gtb4" style="width:' + FW + 'px"><tbody>';
    v.rows.forEach(function (row, ri) {
      out += '<tr class="tpr' + (ri === v.act ? ' act' : '') + '" data-tpr="' + ri + '">' +
        '<td class="tplb" colspan="2"><span>预选行' + (ri + 1) + '</span><i class="tprd"></i></td></tr>';
    });
    return out + '</tbody></table>';
  }
  function tpSelBar() {
    return '<div class="tpbar">' +
      '<button onclick="TBPS_ADD()">添加预选行</button>' +
      '<button onclick="TBPS_DEL()">删除</button>' +
      '<button onclick="TBPS_CP()">复制</button>' +
      '</div>';
  }
  function tbAstBox() {
    return '<div class="astbox">' +
      '<div class="astbox-h"><b>助选工具</b>' +
      '<button class="astbox-more" onclick="GO(\'toolbox\')">使用更多工具<i>›</i></button></div>' +
      '<div class="astbox-g">' +
      '<button class="astbtn" onclick="ACT(\'diag\')">' + IC.search + '<span>号码诊断</span></button>' +
      '<button class="astbtn" onclick="ACT(\'follow\')">' + IC.follow + '<span>历史跟随</span></button>' +
      '<button class="astbtn" onclick="ACT(\'shrink\')">' + IC.funnel + '<span>缩水过滤</span></button>' +
      '<button class="astbtn" onclick="ACT(\'distsel\')">' + IC.grid + '<span>选号分布</span></button>' +
      '</div></div>';
  }
  function tbRe() {
    var gs = document.querySelector('#view .gtbs');
    var sl = gs ? gs.scrollLeft : 0, sy = window.scrollY || 0;
    render();
    var g2 = document.querySelector('#view .gtbs');
    if (g2) g2.scrollLeft = sl;
    try { window.scrollTo(0, sy); } catch (e) { }
  }
  window.TBPS_ADD = function () {
    var v = tbselData();
    if (v.rows.length >= TBPS_MAX) { toast('最多 ' + TBPS_MAX + ' 行预选'); return; }
    v.rows.push({ r: [], b: [] }); v.act = v.rows.length - 1; tbselSave(v); tbRe();
  };
  window.TBPS_DEL = function () {
    var v = tbselData();
    if (v.rows.length <= 1) { toast('至少留 1 行预选'); return; }
    v.rows.splice(v.act, 1);
    if (v.act >= v.rows.length) v.act = v.rows.length - 1;
    tbselSave(v); tbRe();
  };
  window.TBPS_CP = function () {
    var v = tbselData();
    if (v.rows.length >= TBPS_MAX) { toast('最多 ' + TBPS_MAX + ' 行预选'); return; }
    v.rows.splice(v.act + 1, 0, { r: v.rows[v.act].r.slice(), b: v.rows[v.act].b.slice() });
    v.act = v.act + 1; tbselSave(v); tbRe();
  };
  window.TB_RULE = function () {
    try { localStorage.setItem('ssq_tbdock', 'shape'); } catch (e) { }
    window.TB_DOCK_TAB('shape');
    toast('已切到形态底舱：重号 / 连号 / 边号 / 孤号 / 斜连都在表里标出来');
  };
  // 预选行点选（一次绑定，避免整页重绘）
  (function () {
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var sqCell = t.closest('[data-sqn]');
      if (sqCell) {
        var sRow = sqCell.closest('[data-sqr]');
        var sri = sRow ? +sRow.getAttribute('data-sqr') : 0;
        var sdk = tsKindNow(), sv2 = tsSelData(sdk), snum = +sqCell.getAttribute('data-sqn');
        if (!sv2.rows[sri]) return;
        var sat = sv2.rows[sri].q.indexOf(snum);
        if (sat >= 0) sv2.rows[sri].q.splice(sat, 1); else sv2.rows[sri].q.push(snum);
        sv2.act = sri; tsSelSave(sv2, sdk);
        sqCell.classList.toggle('on', sat < 0);
        [].forEach.call(document.querySelectorAll('#view .rpr'), function (el) {
          el.classList.toggle('act', +el.getAttribute('data-sqr') === sri);
        });
        ev.stopPropagation();
        return;
      }
      var sqRow = t.closest('[data-sqr]');
      if (sqRow) {
        var sri2 = +sqRow.getAttribute('data-sqr'), sdk3 = tsKindNow(), sv3 = tsSelData(sdk3);
        sv3.act = sri2; tsSelSave(sv3, sdk3);
        [].forEach.call(document.querySelectorAll('#view .rpr'), function (el) {
          el.classList.toggle('act', +el.getAttribute('data-sqr') === sri2);
        });
        ev.stopPropagation();
        return;
      }
      var rsCell = t.closest('[data-rsn]');
      if (rsCell) {
        var rRow = rsCell.closest('[data-rsr]');
        var rri = rRow ? +rRow.getAttribute('data-rsr') : 0;
        var rv = trSelData(), rnum = +rsCell.getAttribute('data-rsn');
        if (!rv.rows[rri]) return;
        var rat = rv.rows[rri].r.indexOf(rnum);
        if (rat >= 0) rv.rows[rri].r.splice(rat, 1); else rv.rows[rri].r.push(rnum);
        rv.act = rri; trSelSave(rv);
        rsCell.classList.toggle('on', rat < 0);
        [].forEach.call(document.querySelectorAll('#view .rpr'), function (el) {
          el.classList.toggle('act', +el.getAttribute('data-rsr') === rri);
        });
        ev.stopPropagation();
        return;
      }
      var rsRow = t.closest('[data-rsr]');
      if (rsRow) {
        var rri2 = +rsRow.getAttribute('data-rsr'), rv2 = trSelData();
        rv2.act = rri2; trSelSave(rv2);
        [].forEach.call(document.querySelectorAll('#view .rpr'), function (el) {
          el.classList.toggle('act', +el.getAttribute('data-rsr') === rri2);
        });
        ev.stopPropagation();
        return;
      }
      var bsCell = t.closest('[data-bsn]');
      if (bsCell) {
        var bri = bsCell.closest('[data-bsr]');
        var ri0 = bri ? +bri.getAttribute('data-bsr') : 0;
        var v0 = tbBSelData(), num0 = +bsCell.getAttribute('data-bsn');
        if (!v0.rows[ri0]) return;
        var at0 = v0.rows[ri0].b.indexOf(num0);
        if (at0 >= 0) v0.rows[ri0].b.splice(at0, 1); else v0.rows[ri0].b.push(num0);
        v0.act = ri0; tbBSelSave(v0);
        bsCell.classList.toggle('on', at0 < 0);
        [].forEach.call(document.querySelectorAll('.bsr, #view .gtbb tr.rpr'), function (el) {
          el.classList.toggle('act', +el.getAttribute('data-bsr') === ri0);
        });
        ev.stopPropagation();
        return;
      }
      var bsRow = t.closest('[data-bsr]');
      if (bsRow) {
        var ri1 = +bsRow.getAttribute('data-bsr'), v1 = tbBSelData();
        v1.act = ri1; tbBSelSave(v1);
        [].forEach.call(document.querySelectorAll('.bsr, #view .gtbb tr.rpr'), function (el) {
          el.classList.toggle('act', +el.getAttribute('data-bsr') === ri1);
        });
        ev.stopPropagation();
        return;
      }
      var td0 = t.closest('[data-td]');
      if (td0) {
        var ti0 = td0.getAttribute('data-td');
        var on0 = !td0.classList.contains('on');
        [].forEach.call(document.querySelectorAll('#view .gtb tr[data-ti]'), function (el) {
          el.classList.toggle('hl', on0 && el.getAttribute('data-ti') === ti0);
        });
        [].forEach.call(document.querySelectorAll('#view .gtb td.lh'), function (el) {
          el.classList.toggle('on', on0 && el.getAttribute('data-td') === ti0);
        });
        ev.stopPropagation();
        return;
      }
      var cell = t.closest('[data-tpk]');
      if (cell) {
        var tr = cell.closest('[data-tpr]');
        var ri = tr ? +tr.getAttribute('data-tpr') : 0;
        var v = tbselData();
        var kind = cell.getAttribute('data-tpk'), num = +cell.getAttribute('data-tpn');
        var arr = (kind === 'r' ? v.rows[ri].r : v.rows[ri].b);
        var at = arr.indexOf(num);
        if (at >= 0) arr.splice(at, 1); else arr.push(num);
        v.act = ri; tbselSave(v);
        cell.classList.toggle('on', at < 0);
        [].forEach.call(document.querySelectorAll('#view [data-tpr]'), function (el) {
          el.classList.toggle('act', +el.getAttribute('data-tpr') === ri);
        });
        ev.stopPropagation();
        return;
      }
      var lb = t.closest('.tplb');
      if (lb) {
        var tr2 = lb.closest('[data-tpr]');
        if (!tr2) return;
        var v2 = tbselData();
        v2.act = +tr2.getAttribute('data-tpr'); tbselSave(v2);
        [].forEach.call(document.querySelectorAll('#view [data-tpr]'), function (el) {
          el.classList.toggle('act', +el.getAttribute('data-tpr') === v2.act);
        });
      }
    }, false);
  })();

  // v1415：形态/画线浮动底舱 + 表头贴顶所需的版面变量
  function tbDbgV(name) {
    var el = document.querySelector(name === 'style.css'
      ? 'link[href*="style.css"]' : 'script[src*="app.js"]');
    var m = el && (el.getAttribute('href') || el.getAttribute('src') || '').match(/v=(\d+)/);
    return m ? m[1] : '?';
  }
  function tbDockTab() {
    var v = 'shape';
    try { v = localStorage.getItem('ssq_tbdock') || 'shape'; } catch (e) { }
    if (v === '1') v = 'mini';
    if (v === '0') v = 'shape';
    if (v !== 'shape' && v !== 'line' && v !== 'mini') v = 'shape';
    return v;
  }
  function tbDockLast() {
    try { return localStorage.getItem('ssq_tbdock_last') === 'line' ? 'line' : 'shape'; } catch (e) { return 'shape'; }
  }
  function tbDockSync() {
    var d = document.querySelector('#view .tb-dock');
    if (!d) return;
    var tab = tbDockTab();
    // v1461：红球/蓝球页只有画线面板，没有形态 —— 存的还是 shape 时按 line 处理
    if (tab === 'shape' && !d.querySelector('.dock-pane[data-pane="shape"]')) tab = 'line';
    var mini = (tab === 'mini');
    d.setAttribute('data-tab', tab);
    d.classList.toggle('mini', mini);
    var t = d.querySelector('.dock-t'); if (t) t.textContent = mini ? '展开' : '收起';
    var ts = d.querySelectorAll('.dock-tab');
    for (var i = 0; i < ts.length; i++) ts[i].classList.toggle('on', !mini && ts[i].getAttribute('data-tabc') === tab);
    try {
      var bb = document.querySelector('#view .backbar') || document.querySelector('.backbar');
      if (bb) {
        var bh = Math.round(bb.getBoundingClientRect().height);
        if (bh > 0) document.documentElement.style.setProperty('--gt-top', bh + 'px');
      }
      var tb = document.querySelector('.tabbar');
      if (tb) {
        var th = Math.round(tb.getBoundingClientRect().height);
        if (th > 0) document.documentElement.style.setProperty('--dock-bot', (th + 8) + 'px');
      }
      var dg = document.querySelector('#view .dock-gap');
      if (dg) dg.style.height = (mini ? 44 : (Math.round(d.getBoundingClientRect().height) + 16)) + 'px';
    } catch (e) { }
  }
  window.TB_DOCK_TOGGLE = function () {
    var cur = tbDockTab();
    try { localStorage.setItem('ssq_tbdock', cur === 'mini' ? tbDockLast() : 'mini'); } catch (e) { }
    tbDockSync();
  };
  window.TB_DOCK_TAB = function (name) {
    if (name !== 'shape' && name !== 'line') return;
    // v1461：这一页没有形态面板时，shape 一律按 line 走
    if (name === 'shape' && !document.querySelector('#view .dock-pane[data-pane="shape"]')) name = 'line';
    try {
      localStorage.setItem('ssq_tbdock', name);
      localStorage.setItem('ssq_tbdock_last', name);
    } catch (e) { }
    if (name === 'shape') tbDropTool();
    tbDockSync();
  };
  function tbDropTool() {
    var on = document.querySelector('#view .tbdbar .tbd-b.on');
    if (on) { on.click(); return; }
    if (window.TBD && TBD.tool) {
      TBD.tool = '';
      var cv = document.querySelector('#view canvas.tbc');
      if (cv) { cv.style.pointerEvents = 'none'; cv.style.zIndex = '7'; }
      document.body.classList.remove('tbdraw');
    }
  }

  // v1417：表头贴顶 —— 独立浮层复制表头，横向滚动时同步冻结期号/星期
  function tbHeadSync() {
    try { tbColSync(); } catch (e) { }
    var box = document.getElementById('gtFloat');
    var gw = document.querySelector('#view .gtbs');
    if (!box || !gw) return;
    var bb0 = document.querySelector('#view .backbar') || document.querySelector('.backbar');
    var top = bb0 ? Math.round(bb0.getBoundingClientRect().height)
      : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gt-top')) || 0);
    var r = gw.getBoundingClientRect();
    var fx = document.querySelector('#view .gtfix');
    var fw = fx ? Math.round(fx.getBoundingClientRect().width) : 96;
    var hh = box.__hh || 44;
    var show = (r.top < top && r.bottom > top + hh);
    box.classList.toggle('on', show);
    box.style.top = top + 'px';
    if (!show) return;
    box.style.left = Math.round(r.left - fw) + 'px';
    box.style.width = Math.round(r.width + fw) + 'px';
    var sl = gw.scrollLeft;
    var t2 = box.querySelector('.fl-r table');
    if (t2) t2.style.transform = 'translateX(' + (-sl) + 'px)';
  }
  // v1428：iOS Safari 下 border-collapse 表格的 sticky 单元格不生效，改用固定覆盖列兜底
  // v1436：覆盖列改为「锚定真实表头单元格」——位置取 th.h0 的实测左沿/底沿，
  //        宽高也取实测值，避免 iOS 把列宽算成别的数时对不上。
  // v1437：iOS 上 sticky 对 td 失效，改为把滚动量写进 CSS 变量 --gtsl，
  //        由 td.lh / td.lw / th.h0 / th.h1 各自 translateX 抵消，等价于冻结列。
  function tbColSync() {
    var gw = document.querySelector('#view .gtbs');
    if (!gw) return;
    var sl = gw.scrollLeft || 0;
    if (gw.__gtsl !== sl) {
      gw.__gtsl = sl;
      gw.style.setProperty('--gtsl', sl + 'px');
    }
    var d = document.getElementById('gtDbg');
    if (!d) return;
    var tb = gw.querySelector('table.gtb');
    if (!tb) return;
    var h0 = tb.querySelector('thead th.h0'), h1 = tb.querySelector('thead th.h1');
    var row = tb.querySelectorAll('tbody tr')[1];
    var lh = row ? row.querySelector('td.lh') : null;
    var lw = row ? row.querySelector('td.lw') : null;
    var g = gw.getBoundingClientRect();
    d.textContent = [
      'sl=' + Math.round(sl) + ' gtsl=' + gw.style.getPropertyValue('--gtsl'),
      'gw ' + Math.round(g.width) + '/' + gw.scrollWidth + ' x' + Math.round(g.left),
      'tbW=' + Math.round(tb.getBoundingClientRect().width) + ' rw=' + document.documentElement.clientWidth,
      'h0=' + (h0 ? Math.round(h0.getBoundingClientRect().width) + '@' + Math.round(h0.getBoundingClientRect().left) : '?') +
        ' h1=' + (h1 ? Math.round(h1.getBoundingClientRect().width) + '@' + Math.round(h1.getBoundingClientRect().left) : '?'),
      'lh=' + (lh ? Math.round(lh.getBoundingClientRect().width) + '@' + Math.round(lh.getBoundingClientRect().left) : '?') +
        ' lw=' + (lw ? Math.round(lw.getBoundingClientRect().width) + '@' + Math.round(lw.getBoundingClientRect().left) : '?'),
      'fix=' + (function () {
        var fx0 = document.querySelector('#view .gtfix');
        return fx0 ? Math.round(fx0.getBoundingClientRect().width) + '@' + Math.round(fx0.getBoundingClientRect().left) : '?';
      })(),
      'fs=' + (lh ? getComputedStyle(lh).fontSize : '?') + ' fss=' + getComputedStyle(document.documentElement).getPropertyValue('--fss')
    ].join('\n');
  }
  function tbHeadMake() {
    var old = document.getElementById('gtFloat');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var wrap = document.querySelector('#view .gtbs .gtbi');
    var tb = wrap && wrap.querySelector('table.gtb');
    if (!tb) return;
    var box = document.createElement('div');
    box.id = 'gtFloat'; box.className = 'gt-float' + (tb.classList.contains('gtbmis') ? ' misf' : '');
    var hd = tb.querySelector('thead');
    var fx = document.querySelector('#view .gtfix');
    var ftb = fx && fx.querySelector('table.gtb2');
    var fl = document.createElement('div');
    fl.className = 'fl-l';
    if (ftb) {
      var fw = Math.round(ftb.getBoundingClientRect().width);
      var f2 = document.createElement('table');
      f2.className = 'gtb gtb2';
      f2.style.width = fw + 'px'; f2.style.tableLayout = 'fixed';
      var cg0 = ftb.querySelector('colgroup');
      if (cg0) f2.appendChild(cg0.cloneNode(true));
      var ft2 = document.createElement('thead');
      var fh = ftb.querySelector('thead');
      ft2.innerHTML = fh ? fh.innerHTML : '';
      f2.appendChild(ft2);
      fl.style.width = fw + 'px';
      fl.appendChild(f2);
    }
    var fr = document.createElement('div');
    fr.className = 'fl-r';
    var t2 = document.createElement('table');
    t2.className = 'gtb';
    t2.style.width = (tb.style.width || (tb.getBoundingClientRect().width + 'px'));
    t2.style.tableLayout = 'fixed';
    var cg = tb.querySelector('colgroup');
    if (cg) t2.appendChild(cg.cloneNode(true));
    var th2 = document.createElement('thead');
    th2.innerHTML = hd ? hd.innerHTML : '';
    t2.appendChild(th2);
    fr.appendChild(t2);
    box.appendChild(fl); box.appendChild(fr);
    document.body.appendChild(box);
    try { box.__hh = Math.round(hd.getBoundingClientRect().height); box.style.height = box.__hh + 'px'; } catch (e) { }
    if (!window.__gtScrollB) {
      window.__gtScrollB = 1;
      window.addEventListener('scroll', function () { tbHeadSync(); }, { passive: true });
    }
    var gw = document.querySelector('#view .gtbs');
    if (gw && !gw.__gtScrollB2) { gw.__gtScrollB2 = 1; gw.addEventListener('scroll', function () { tbHeadSync(); }, { passive: true }); }
    tbHeadSync();
  }

  // v1413：形态高亮条（可多选叠加）
  var SH_KEYS = ['rep', 'lian', 'bian', 'gu', 'x3', 'x4'];
  var SH_LABELS = { rep: '重号', lian: '连号', bian: '边号', gu: '孤号', x3: '斜3连+', x4: '斜4连+' };
  function shStore(v) {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem('ssq_tbshape') || '{}') || {};
      localStorage.setItem('ssq_tbshape', JSON.stringify(v));
    } catch (e) { }
    return {};
  }
  function tbShapeIco(k) {
    if (k === 'rep') return '<svg viewBox="0 0 24 24"><circle cx="12" cy="7.6" r="3.2"/><circle cx="12" cy="16.4" r="3.2"/></svg>';
    if (k === 'lian') return '<svg viewBox="0 0 24 24"><circle cx="7.6" cy="12" r="3.3"/><circle cx="16.4" cy="12" r="3.3"/></svg>';
    if (k === 'bian') return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.6"/><path d="M5.4 8.6v6.8"/><path d="M18.6 8.6v6.8"/></svg>';
    if (k === 'gu') return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2.6"/><path d="M5.6 5.6l2.6 2.6"/><path d="M18.4 5.6l-2.6 2.6"/><path d="M5.6 18.4l2.6-2.6"/><path d="M18.4 18.4l-2.6-2.6"/></svg>';
    if (k === 'x3') return '<svg viewBox="0 0 24 24"><circle cx="6.8" cy="17.2" r="2.5"/><circle cx="12" cy="12" r="2.5"/><circle cx="17.2" cy="6.8" r="2.5"/></svg>';
    if (k === 'x4') return '<svg viewBox="0 0 24 24"><circle cx="5.6" cy="18.4" r="2.1"/><circle cx="9.9" cy="14.1" r="2.1"/><circle cx="14.1" cy="9.9" r="2.1"/><circle cx="18.4" cy="5.6" r="2.1"/></svg>';
    return '';
  }
  function tbShapeBar() {
    if (!state.tbShape) state.tbShape = shStore();
    var b = '<div class="shpbar">';
    for (var i = 0; i < SH_KEYS.length; i++) {
      var k = SH_KEYS[i];
      b += '<b class="shp-b' + (state.tbShape[k] ? ' on' : '') + '" data-sh="' + k + '" title="' + SH_LABELS[k] + '" aria-label="' + SH_LABELS[k] + '">' +
        tbShapeIco(k) + SH_LABELS[k] + '</b>';
    }
    return b + '</div>';
  }
  // v1460：形态开关的点击绑定（之前只定义了 tbShapeBar，没绑事件，点了完全没反应）
  function tbShapeBind(bar) {
    if (!bar || bar.__shBound) return;
    bar.__shBound = 1;
    bar.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-sh]') : null;
      if (!t) return;
      e.stopPropagation();
      var k = t.getAttribute('data-sh');
      window.TB_SHAPE(k);
      if (state.tbShape[k]) {
        var cnt = document.querySelectorAll('#view .gtb td.s' + k).length;
        if (!cnt) toast('这 ' + trendRows().length + ' 期里没有「' + SH_LABELS[k] + '」，可以多开几期再看');
      }
    });
  }
  function tbShapeSync() {
    if (!state.tbShape) state.tbShape = shStore();
    var bar = document.querySelector('#view .shpbar');
    if (!bar) return;
    var bs = bar.querySelectorAll('[data-sh]');
    for (var i = 0; i < bs.length; i++) {
      var k = bs[i].getAttribute('data-sh');
      bs[i].className = 'shp-b' + (state.tbShape[k] ? ' on' : '');
    }
    for (var j = 0; j < SH_KEYS.length; j++) {
      var sk = SH_KEYS[j];
      if (state.tbShape[sk]) document.body.classList.add('sh-' + sk);
      else document.body.classList.remove('sh-' + sk);
    }
  }
  window.TB_SHAPE = function (key) {
    if (!state.tbShape) state.tbShape = shStore();
    state.tbShape[key] = state.tbShape[key] ? 0 : 1;
    shStore(state.tbShape);
    tbShapeSync();
  };

  // v1412：基本走势「画线」标注 —— 笔 / 箭头 / 矩形 / 圆 / 文字 / 橡皮 / 撤销 / 重做 / 清空 / 换色
  var TBD = { tool: '', color: '#e5484d', items: [], redo: [], ink: null, cv: null, ctx: null };
  window.TBD = TBD;   // 诊断用：外部脚本要看当前工具状态
  var TB_COLORS = ['#e5484d', '#2f6fed', '#17a06a', '#e6a100', '#8a4cf0'];

  function tbBarIco(k) {
    if (k === 'pen') return '<svg viewBox="0 0 24 24"><path d="M4.2 19.8l1.2-4.4L15.6 5.2a2.7 2.7 0 0 1 3.8 3.8L9.2 19.2 4.2 19.8z"/><path d="M13.8 7l3.4 3.4"/></svg>';
    if (k === 'arrow') return '<svg viewBox="0 0 24 24"><path d="M5 19L18.6 5.4"/><path d="M11.6 5.4h7v7"/></svg>';
    if (k === 'rect') return '<svg viewBox="0 0 24 24"><rect x="4.2" y="6.6" width="15.6" height="10.8" rx="2"/></svg>';
    if (k === 'circle') return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7.4"/></svg>';
    if (k === 'text') return '<svg viewBox="0 0 24 24"><path d="M5.2 6.6h13.6"/><path d="M12 6.6v12.6"/><path d="M9.2 19.2h5.6"/></svg>';
    if (k === 'eraser') return '<svg viewBox="0 0 24 24"><g transform="rotate(-30 12 11)"><rect x="4.4" y="8.5" width="15.2" height="6.2" rx="1.6"/><path d="M11.4 8.5v6.2"/></g><path d="M7.4 20.2h9.2"/></svg>';
    if (k === 'undo') return '<svg viewBox="0 0 24 24"><path d="M9 6.6L5 10.6l4 4"/><path d="M5 10.6h9.6a3.6 3.6 0 0 1 0 7.2H9.4"/></svg>';
    if (k === 'redo') return '<svg viewBox="0 0 24 24"><path d="M15 6.6l4 4-4 4"/><path d="M19 10.6H9.4a3.6 3.6 0 0 0 0 7.2H15"/></svg>';
    if (k === 'clear') return '<svg viewBox="0 0 24 24"><path d="M4.8 7h14.4"/><path d="M9.4 7V4.6h5.2V7"/><path d="M7.2 7l.9 12.6h7.8L16.8 7"/><path d="M10.4 10.4v6"/><path d="M13.6 10.4v6"/></svg>';
    return '';
  }
  function tbBar() {
    var list = [
      ['pen', '笔'], ['arrow', '箭头'], ['rect', '矩形'], ['circle', '圆'], ['text', '文字'],
      ['eraser', '橡皮'], ['undo', '撤销'], ['redo', '重做'], ['clear', '清空']
    ];
    var b = '<div class="tbdbar">';
    for (var i = 0; i < list.length; i++) {
      b += '<b class="tbd-b" data-tb="' + list[i][0] + '" title="' + list[i][1] + '" aria-label="' + list[i][1] + '">' + tbBarIco(list[i][0]) + '</b>';
    }
    b += '<b class="tbd-b tbd-c" data-tb="color" title="换色" aria-label="换色"><s class="tbd-dot" style="background:' + TBD.color + '"></s></b>';
    return b + '</div>';
  }

  // v1461：红球/蓝球走势页的底舱 —— 只保留「画线」，不带形态
  function tbDockLine() {
    var mini = (tbDockTab() === 'mini');
    return '<div class="tb-dock" id="tbDock" data-tab="' + (mini ? 'mini' : 'line') + '">' +
      '<div class="dock-h">' +
      '<div class="dock-tabs"><b class="dock-tab on" data-tabc="line">画线</b></div>' +
      '<b class="dock-t" data-dock="toggle">' + (mini ? '展开' : '收起') + '</b></div>' +
      '<div class="dock-b dock-pane" data-pane="line">' + tbBar() + '</div>' +
      '</div>' +
      '<div class="dock-gap"></div>';
  }

  function tbBarSync() {
    var bar = document.querySelector('#view .tbdbar'); if (!bar) return;
    var bs = bar.querySelectorAll('[data-tb]');
    for (var i = 0; i < bs.length; i++) {
      var k = bs[i].getAttribute('data-tb');
      if (k === 'undo' || k === 'redo' || k === 'clear' || k === 'color') continue;
      if (k === TBD.tool) bs[i].className = 'tbd-b on'; else bs[i].className = 'tbd-b';
    }
    var dot = bar.querySelector('.tbd-dot'); if (dot) dot.style.background = TBD.color;
    // v1461：换页后 TBD.cv 可能还指着上一页的旧画布，统一取当前页这块
    var cvNow = document.querySelector('#view canvas.tbc');
    if (cvNow) TBD.cv = cvNow;
    if (TBD.cv) { TBD.cv.style.pointerEvents = TBD.tool ? 'auto' : 'none'; TBD.cv.style.zIndex = TBD.tool ? 10 : 7; }
    if (TBD.tool) document.body.classList.add('tbdraw'); else document.body.classList.remove('tbdraw');
  }

  function tbBarBind(bar) {
    if (bar.__tbBound) return;
    bar.__tbBound = 1;
    bar.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-tb]') : null;
      if (!t) return;
      var k = t.getAttribute('data-tb');
      if (k === 'undo') { if (TBD.items.length) { TBD.redo.push(TBD.items.pop()); tbPaint(); tbSaveMarks(); } }
      else if (k === 'redo') { if (TBD.redo.length) { TBD.items.push(TBD.redo.pop()); tbPaint(); tbSaveMarks(); } }
      else if (k === 'clear') { if (TBD.items.length) { TBD.items = []; TBD.redo = []; tbPaint(); tbSaveMarks(); } }
      else if (k === 'color') {
        var ci = TB_COLORS.indexOf(TBD.color); TBD.color = TB_COLORS[(ci + 1) % TB_COLORS.length];
        tbBarSync(); tbSaveMarks();
      } else {
        TBD.tool = (TBD.tool === k) ? '' : k;
        if (TBD.cv) TBD.cv.style.pointerEvents = TBD.tool ? 'auto' : 'none';
        tbBarSync();
      }
      e.preventDefault();
    }, { passive: false });
  }

  function tbNewItem(t, p) {
    if (t === 'pen') return { t: 'pen', c: TBD.color, p: [[p.x, p.y]] };
    if (t === 'text') return { t: 'text', c: TBD.color, x: p.x, y: p.y, s: '' };
    return { t: t, c: TBD.color, x1: p.x, y1: p.y, x2: p.x, y2: p.y };
  }

  function tbPaint() {
    var ctx = TBD.ctx; if (!ctx) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.clearRect(0, 0, (TBD.cv.width / dpr) + 2, (TBD.cv.height / dpr) + 2);
    var list = TBD.items.concat(TBD.ink ? [TBD.ink] : []);
    for (var i = 0; i < list.length; i++) tbPaintOne(ctx, list[i]);
  }

  function tbPaintOne(ctx, it) {
    ctx.save();
    ctx.strokeStyle = it.c; ctx.lineWidth = 2; ctx.fillStyle = it.c;
    if (it.t === 'pen') {
      var ps = it.p || [];
      if (ps.length === 1) { ctx.beginPath(); ctx.arc(ps[0][0], ps[0][1], 1.4, 0, 6.283); ctx.fill(); }
      else {
        ctx.beginPath(); ctx.moveTo(ps[0][0], ps[0][1]);
        for (var i = 1; i < ps.length; i++) ctx.lineTo(ps[i][0], ps[i][1]);
        ctx.stroke();
      }
    } else if (it.t === 'arrow') {
      ctx.beginPath(); ctx.moveTo(it.x1, it.y1); ctx.lineTo(it.x2, it.y2); ctx.stroke();
      var a = Math.atan2(it.y2 - it.y1, it.x2 - it.x1), L = 9;
      ctx.beginPath();
      ctx.moveTo(it.x2, it.y2); ctx.lineTo(it.x2 - L * Math.cos(a - .42), it.y2 - L * Math.sin(a - .42));
      ctx.moveTo(it.x2, it.y2); ctx.lineTo(it.x2 - L * Math.cos(a + .42), it.y2 - L * Math.sin(a + .42));
      ctx.stroke();
    } else if (it.t === 'rect') {
      ctx.strokeRect(Math.min(it.x1, it.x2), Math.min(it.y1, it.y2), Math.abs(it.x2 - it.x1), Math.abs(it.y2 - it.y1));
    } else if (it.t === 'circle') {
      var cx = (it.x1 + it.x2) / 2, cy = (it.y1 + it.y2) / 2;
      var rx = Math.abs(it.x2 - it.x1) / 2, ry = Math.abs(it.y2 - it.y1) / 2;
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(rx, .5), Math.max(ry, .5), 0, 0, 6.283); ctx.stroke();
    } else if (it.t === 'text') {
      ctx.font = '600 12px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(it.s || '', it.x + 2, it.y + 8);
    }
    ctx.restore();
  }

  function tbBBox(it) {
    if (it.t === 'pen') {
      var ps = it.p || [], x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (var i = 0; i < ps.length; i++) {
        if (ps[i][0] < x0) x0 = ps[i][0]; if (ps[i][0] > x1) x1 = ps[i][0];
        if (ps[i][1] < y0) y0 = ps[i][1]; if (ps[i][1] > y1) y1 = ps[i][1];
      }
      return [x0, y0, x1, y1];
    }
    if (it.t === 'text') return [it.x, it.y - 2, it.x + Math.max(30, (it.s || '').length * 12), it.y + 18];
    return [Math.min(it.x1, it.x2), Math.min(it.y1, it.y2), Math.max(it.x1, it.x2), Math.max(it.y1, it.y2)];
  }

  function tbEraseAt(p) {
    var R = 12, ch = 0;
    for (var i = TBD.items.length - 1; i >= 0; i--) {
      var b = tbBBox(TBD.items[i]);
      if (p.x >= b[0] - R && p.x <= b[2] + R && p.y >= b[1] - R && p.y <= b[3] + R) {
        TBD.items.splice(i, 1); ch++;
      }
    }
    if (ch) { TBD.redo = []; tbPaint(); tbSaveMarks(); }
  }

  function tbTextAt(p, cv) {
    var wrap = cv.parentNode;
    var inp = document.createElement('input');
    inp.type = 'text'; inp.maxLength = 24; inp.className = 'tbd-inp';
    inp.style.left = Math.round(p.x) + 'px';
    inp.style.top = Math.round(p.y) + 'px';
    inp.style.borderColor = TBD.color;
    inp.setAttribute('placeholder', '输入文字');
    wrap.appendChild(inp);
    setTimeout(function () { try { inp.focus(); } catch (e) { } }, 30);
    var done = function () {
      if (!inp.parentNode) return;
      var v = (inp.value || '').replace(/\s+/g, ' ').trim();
      inp.parentNode.removeChild(inp);
      if (v) {
        TBD.items.push({ t: 'text', c: TBD.color, x: p.x, y: p.y, s: v.slice(0, 16) });
        TBD.redo = []; tbPaint(); tbSaveMarks();
      }
    };
    inp.addEventListener('blur', done);
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); done(); }
      if (e.key === 'Escape') { inp.value = ''; done(); }
      e.stopPropagation();
    });
    inp.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
  }

  function tbPointer(cv) {
    var drawing = false;
    var pt = function (e) {
      var r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    cv.addEventListener('pointerdown', function (e) {
      if (!TBD.tool) return;
      var p = pt(e);
      if (TBD.tool === 'eraser') { drawing = true; tbEraseAt(p); e.preventDefault(); return; }
      if (TBD.tool === 'text') { tbTextAt(p, cv); e.preventDefault(); return; }
      try { cv.setPointerCapture(e.pointerId); } catch (e1) { }
      drawing = true;
      TBD.ink = tbNewItem(TBD.tool, p);
      tbPaint();
      e.preventDefault();
    }, { passive: false });
    cv.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      var p = pt(e);
      if (TBD.tool === 'eraser') { tbEraseAt(p); e.preventDefault(); return; }
      var it = TBD.ink; if (!it) return;
      if (it.t === 'pen') it.p.push([p.x, p.y]);
      else { it.x2 = p.x; it.y2 = p.y; }
      tbPaint();
      e.preventDefault();
    }, { passive: false });
    var end = function () {
      if (!drawing) return;
      drawing = false;
      if (TBD.ink) { TBD.items.push(TBD.ink); TBD.ink = null; TBD.redo = []; tbPaint(); tbSaveMarks(); }
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', end);
  }

  // v1413：标注按「期数档 + 显示行数」落盘，重进页面仍在
  function tbKeyNow() {
    var n = document.querySelectorAll('#view .gtbs .gtb tbody tr').length || 0;
    var m = state.trendMode || 'base';
    var k = 'ssq_tbm_' + m + '_' + (state.trendN || 30) + '_' + n;
    // v1456：画线标注按走势模式隔离（基本走势/红球/蓝球 表宽不同，共用坐标会错位）；
    //        基本走势沿用旧键内容做一次性拷贝，旧键保留不删。
    if (m === 'base') {
      try {
        if (!localStorage.getItem(k)) {
          var ok = 'ssq_tbm_' + (state.trendN || 30) + '_' + n;
          var ov = localStorage.getItem(ok);
          if (ov) localStorage.setItem(k, ov);
        }
      } catch (e) { }
    }
    return k;
  }
  function tbSaveMarks() {
    if (!TBD.key) return;
    try { localStorage.setItem(TBD.key, JSON.stringify({ c: TBD.color, it: TBD.items })); } catch (e) { }
  }
  function tbLoadMarks() {
    TBD.items = []; TBD.redo = []; TBD.ink = null;
    var raw = null;
    try { raw = localStorage.getItem(TBD.key); } catch (e) { }
    if (raw) {
      try {
        var o = JSON.parse(raw);
        if (o && o.c) TBD.color = o.c;
        if (o && o.it && o.it.length) TBD.items = o.it;
      } catch (e) { }
    }
    tbPaint();
  }

  function tbDrawMount() {
    var wrap = document.querySelector('#view .gtbs .gtbi');
    if (!wrap) return;
    var tb = wrap.querySelector('table.gtb');
    if (!tb) return;
    var bar = document.querySelector('#view .tbdbar');
    if (bar) { tbBarBind(bar); tbBarSync(); }
    var shbar = document.querySelector('#view .shpbar');
    if (shbar) tbShapeBind(shbar);
    tbShapeSync();
    tbDockSync();
    tbHeadMake();
    tbColSync();
    if (!window.__gtcolRz) { window.__gtcolRz = 1; window.addEventListener('resize', tbColSync); }
    var dockT = document.querySelector('#view .dock-t');
    if (dockT && !dockT.__bound) { dockT.__bound = 1; dockT.addEventListener('click', function () { window.TB_DOCK_TOGGLE(); }); }
    var dockH = document.querySelector('#view .dock-h');
    if (dockH && !dockH.__bound) {
      dockH.__bound = 1;
      dockH.addEventListener('click', function (e) {
        if (e.target && e.target.closest && (e.target.closest('.dock-t') || e.target.closest('.dock-tab'))) return;
        window.TB_DOCK_TOGGLE();
      });
    }
    var tabs = document.querySelectorAll('#view .dock-tab');
    for (var ti = 0; ti < tabs.length; ti++) {
      if (tabs[ti].__bound) continue;
      tabs[ti].__bound = 1;
      tabs[ti].addEventListener('click', function (e) {
        e.stopPropagation();
        var nm = this.getAttribute('data-tabc');
        if (tbDockTab() === nm) { window.TB_DOCK_TOGGLE(); return; }
        window.TB_DOCK_TAB(nm);
      });
    }
    var mkey = tbKeyNow();
    if (mkey !== TBD.key) { TBD.key = mkey; tbLoadMarks(); }
    var old = wrap.querySelector('canvas.tbc');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var w = Math.round(wrap.clientWidth) || 1244;
    var h = Math.round(tb.getBoundingClientRect().height);
    if (!w || !h) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var cv = document.createElement('canvas');
    cv.className = 'tbc';
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    cv.style.touchAction = 'none';
    cv.style.pointerEvents = TBD.tool ? 'auto' : 'none';
    cv.style.zIndex = TBD.tool ? 10 : 7;
    wrap.appendChild(cv);
    TBD.cv = cv; TBD.ctx = cv.getContext('2d');
    TBD.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tbPaint();
    tbPointer(cv);
    try { tbOddLines(); } catch (eOL) { }
  }

  // v1408：蓝球相邻两期连线（按真实 DOM 位置画，避免估算出错）
  function tbDrawLines() {
    var tb = document.querySelector('#view .gtbs .gtb');
    if (!tb || !tb.parentNode) return;
    var wrap = tb.parentNode;
    var old = wrap.querySelector('svg.gtbl');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var rows = tb.querySelectorAll('tbody tr');
    if (rows.length < 2) return;
    var box = wrap.getBoundingClientRect();
    var pts = [], i, bl, rc;
    for (i = 0; i < rows.length; i++) {
      bl = rows[i].querySelector('td.bb .ball.blue');
      if (!bl) { pts.push(null); continue; }
      rc = bl.getBoundingClientRect();
      pts.push({ x: rc.left - box.left + rc.width / 2, y: rc.top - box.top + rc.height / 2 });
    }
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'gtbl');
    svg.setAttribute('width', box.width);
    svg.setAttribute('height', box.height);
    svg.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:4';
    for (i = 0; i < pts.length - 1; i++) {
      if (!pts[i] || !pts[i + 1]) continue;
      var ln = document.createElementNS(NS, 'line');
      ln.setAttribute('x1', pts[i].x.toFixed(1));
      ln.setAttribute('y1', pts[i].y.toFixed(1));
      ln.setAttribute('x2', pts[i + 1].x.toFixed(1));
      ln.setAttribute('y2', pts[i + 1].y.toFixed(1));
      svg.appendChild(ln);
    }
    wrap.appendChild(svg);
    try { tbBlueLines(); } catch (eBL) { }
    try { tbSumLines(); } catch (eSL) { }
    try { tbTailLines(); } catch (eTL) { }
    try { nvLines(); } catch (eNL) { }
  }
  try { window.TB_LINES = tbDrawLines; } catch (eEX) { }

  function missView() {
    var ms = D.stats.miss, bs = D.stats.bmiss;
    var maxCur = Math.max.apply(null, ms.cur);
    var h = '<div class="card"><div class="card-h"><h3>红球当前遗漏</h3><span class="sub">最深 ' + maxCur + ' 期</span></div>' +
      '<div class="heat">';
    for (var i = 0; i < 33; i++) {
      var c = ms.cur[i];
      var a = maxCur ? Math.min(.6, .04 + c / maxCur * .52) : .1;
      h += '<div class="hc" style="background:rgba(229,72,77,' + a.toFixed(3) + ');border-color:rgba(229,72,77,' + (a * .8).toFixed(3) + ')' + (a > .26 ? ';color:#fff' : '') + '">' +
        '<b>' + pad(i + 1) + '</b><s>遗漏 ' + c + '</s></div>';
    }
    h += '</div><div class="legend"><span>色越深 = 当前遗漏越长</span><span>平均遗漏 ' +
      (ms.avg.reduce(function (x, y) { return x + y; }, 0) / 33).toFixed(1) + ' 期</span></div></div>';

    h += '<div class="card"><div class="card-h"><h3>蓝球当前遗漏</h3></div><div class="heat" style="grid-template-columns:repeat(8,1fr)">';
    var maxB = Math.max.apply(null, bs.cur);
    for (var j = 0; j < 16; j++) {
      var cb = bs.cur[j];
      var ab = maxB ? Math.min(.6, .04 + cb / maxB * .52) : .1;
      h += '<div class="hc" style="background:rgba(47,111,237,' + ab.toFixed(3) + ');border-color:rgba(47,111,237,' + (ab * .8).toFixed(3) + ')' + (ab > .26 ? ';color:#fff' : '') + '">' +
        '<b>' + pad(j + 1) + '</b><s>遗漏 ' + cb + '</s></div>';
    }
    h += '</div></div>';

    h += '<div class="card"><div class="card-h"><h3>遗漏明细</h3><span class="sub">当前 / 平均 / 最大</span></div>' +
      '<table class="tbl"><thead><tr><th>号码</th><th>当前</th><th>平均</th><th>最大</th><th>出号次数</th></tr></thead><tbody>';
    for (var k = 0; k < 33; k++) {
      h += '<tr><td><b>' + pad(k + 1) + '</b></td><td class="' + (ms.cur[k] > 20 ? 'hi' : '') + '">' + ms.cur[k] + '</td>' +
        '<td>' + ms.avg[k] + '</td><td>' + ms.max[k] + '</td><td>' + ms.cnt[k] + '</td></tr>';
    }
    h += '</tbody></table></div>';
    return h;
  }

  function distView() {
    var st = D.stats, total = st.total;
    var h = '<div class="card-h"><h3>和值分布</h3><span class="sub">每 10 分区</span></div>';
    var sums = Object.keys(st.sumHist).map(Number).sort(function (a, b) { return a - b; });
    var maxV = Math.max.apply(null, sums.map(function (k) { return st.sumHist[k]; }));
    sums.forEach(function (k) {
      if (st.sumHist[k] < 8) return;
      h += '<div class="bar-row"><span class="bar-l">' + k + '</span>' +
        '<div class="bar-track"><div class="bar-fill' + (k === 100 || k === 90 || k === 110 ? ' blue' : ' gray') + '" style="width:' + (st.sumHist[k] / maxV * 100) + '%"></div></div>' +
        '<span class="bar-v">' + pct(st.sumHist[k] / total) + '</span></div>';
    });
    h += '<div class="sec-title" style="margin:16px 0 8px">跨度分布</div>';
    var sp = Object.keys(st.spanHist).map(Number).sort(function (a, b) { return a - b; });
    var mx = Math.max.apply(null, sp.map(function (k) { return st.spanHist[k]; }));
    sp.forEach(function (k) {
      h += '<div class="bar-row"><span class="bar-l">' + k + '-' + (k + 4) + '</span>' +
        '<div class="bar-track"><div class="bar-fill gray" style="width:' + (st.spanHist[k] / mx * 100) + '%"></div></div>' +
        '<span class="bar-v">' + pct(st.spanHist[k] / total) + '</span></div>';
    });
    h += '<div class="sec-title" style="margin:16px 0 8px">AC 值分布</div>';
    var ac = Object.keys(st.acHist).map(Number).sort(function (a, b) { return a - b; });
    var mxa = Math.max.apply(null, ac.map(function (k) { return st.acHist[k]; }));
    ac.forEach(function (k) {
      h += '<div class="bar-row"><span class="bar-l">' + k + '</span>' +
        '<div class="bar-track"><div class="bar-fill' + (k >= 6 && k <= 9 ? '' : ' gray') + '" style="width:' + (st.acHist[k] / mxa * 100) + '%"></div></div>' +
        '<span class="bar-v">' + pct(st.acHist[k] / total) + '</span></div>';
    });
    h += '<div class="legend"><span>AC 6-9 为历史高频区（红色）</span></div>';
    return h;
  }

  // ------------------------------------------------ 诊断页
  function viewDiag() {
    var R = state.pickR.length, B = state.pickB.length;
    var notes = R >= 6 ? C(R, 6) * B : 0;
    var money = notes * 2;

    var h = '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>号码诊断</h3><span class="sub">对 ' + D.meta.total + ' 期历史逐期比对</span></div>' +
      '<div class="diag-sum"><div>' +
      '<div class="n">' + comma(notes) + ' <small>注</small></div>' +
      '<div class="hint">红 ' + R + ' 个 / 蓝 ' + B + ' 个' + (notes ? ' · 面值 ' + comma(money) + ' 元' : '') + '</div>' +
      '</div>' +
      '<div style="text-align:right"><div class="n" style="font-size:calc(13px * var(--fss));color:var(--dim)">C(' + R + ',6)×' + B + '</div>' +
      '<div class="hint">组合注数</div></div></div>';

    h += '<div class="picker"><div class="ph"><b>红球 1-33</b><span>已选 ' + R + ' 个</span></div><div class="pgrid">';
    for (var i = 1; i <= 33; i++) {
      h += '<button class="pt' + (state.pickR.indexOf(i) >= 0 ? ' sel' : '') + '" data-r="' + i + '">' + pad(i) + '</button>';
    }
    h += '</div></div>';

    h += '<div class="picker"><div class="ph"><b>蓝球 1-16</b><span>已选 ' + B + ' 个</span></div><div class="pgrid">';
    for (var j = 1; j <= 16; j++) {
      h += '<button class="pt' + (state.pickB.indexOf(j) >= 0 ? ' bsel' : '') + '" data-b="' + j + '">' + pad(j) + '</button>';
    }
    h += '</div></div>';

    h += '<div class="diag-act">' +
      '<button class="btn" id="btnRandom">机选一注</button>' +
      '<button class="btn" id="btnToday">填本期前 3 注</button>' +
      '<button class="btn" id="btnClear">清空</button>' +
      '</div>';

    if (R < 6) {
      h += '<div class="card" style="text-align:center;color:var(--dim);padding:28px 14px">' +
        '<div style="font-size:26px;opacity:.35;margin-bottom:8px">◎</div>' +
        '至少选 6 个红球，才能开始比对历史</div></div>';
      return h;
    }

    var res = histCheck(state.pickR, state.pickB);
    h += '<div class="sec-title">历史成色</div>';
    h += '<div class="stats" style="margin-bottom:12px">' +
      '<div class="stat"><i class="red">' + comma(res.hitNotes) + '</i><s>历史中奖注数</s></div>' +
      '<div class="stat"><i>' + comma(res.money) + '</i><s>固定奖合计(元)</s></div>' +
      '<div class="stat"><i>' + (res.lastHit ? res.lastHit.issue : '—') + '</i><s>最近中奖期</s></div>' +
      '</div>';

    h += '<div class="card"><div class="card-h"><h3>各奖级命中</h3><span class="sub">' + D.meta.total + ' 期</span></div>' +
      '<table class="tbl"><thead><tr><th>奖级</th><th>单注</th><th>命中注数</th><th>最近期</th></tr></thead><tbody>';
    var lvName = ['', '一等奖', '二等奖', '三等奖', '四等奖', '五等奖', '六等奖'];
    var lvMoney = ['', '浮动', '浮动', '3000 元', '200 元', '10 元', '5 元'];
    for (var L = 1; L <= 6; L++) {
      h += '<tr><td>' + lvName[L] + '</td><td>' + lvMoney[L] + '</td>' +
        '<td class="' + (res.levels[L] > 0 ? 'hi' : '') + '">' + comma(res.levels[L]) + '</td>' +
        '<td>' + (res.lastByLevel[L] ? res.lastByLevel[L] : '—') + '</td></tr>';
    }
    h += '</tbody></table>';
    h += '<div class="hint" style="margin-top:9px">这一组号在 ' + D.meta.total + ' 期里共组成 ' + comma(notes) + ' 注/期 × ' + D.meta.total + ' 期，其中中奖 ' + comma(res.hitNotes) + ' 注。浮动奖级只给注数，不估算金额。</div></div>';

    // 遗漏
    h += '<div class="card"><div class="card-h"><h3>所选号码遗漏</h3><span class="sub">当前 / 平均 / 最大</span></div>' +
      '<table class="tbl"><thead><tr><th>号码</th><th>当前遗漏</th><th>平均</th><th>最大</th></tr></thead><tbody>';
    state.pickR.slice().sort(function (a, b) { return a - b; }).forEach(function (n) {
      var ms = D.stats.miss;
      h += '<tr><td><b>' + pad(n) + '</b></td><td class="' + (ms.cur[n - 1] > 20 ? 'hi' : '') + '">' + ms.cur[n - 1] + '</td>' +
        '<td>' + ms.avg[n - 1] + '</td><td>' + ms.max[n - 1] + '</td></tr>';
    });
    state.pickB.slice().sort(function (a, b) { return a - b; }).forEach(function (n) {
      var bs = D.stats.bmiss;
      h += '<tr><td><b style="color:#2359c8">' + pad(n) + '</b></td><td class="' + (bs.cur[n - 1] > 12 ? 'hi' : '') + '">' + bs.cur[n - 1] + '</td>' +
        '<td>' + bs.avg[n - 1] + '</td><td>' + bs.max[n - 1] + '</td></tr>';
    });
    h += '</tbody></table></div>';

    h += '<div class="disclaim">历史命中只说明这组号在过去的成色，与下一期是否中奖无关。每注 2 元、返奖率约 50%，长期期望必为负，请把它当作娱乐消费而非投资。</div>';
    return h;
  }

  var hitCacheKey = '', hitCacheVal = null;
  var FIXED = [0, 0, 0, 3000, 200, 10, 5];
  function histCheck(Rarr, Barr) {
    var key = Rarr.join(',') + '|' + Barr.join(',');
    if (hitCacheKey === key && hitCacheVal) return hitCacheVal;

    var Rset = {}, Bset = {};
    Rarr.forEach(function (x) { Rset[x] = 1; });
    Barr.forEach(function (x) { Bset[x] = 1; });
    var R = Rarr.length, B = Barr.length;
    var levels = [0, 0, 0, 0, 0, 0, 0];
    var lastByLevel = ['', '', '', '', '', '', ''];
    var hitNotes = 0, money = 0, lastHit = null;

    function levelOf(j, bm) {
      if (j === 6) return bm ? 1 : 2;
      if (j === 5) return bm ? 3 : 4;
      if (j === 4) return bm ? 4 : 5;
      if (j === 3) return bm ? 5 : 0;
      return bm ? 6 : 0;
    }

    D.all.forEach(function (d) {
      var k = 0;
      for (var i = 0; i < 6; i++) if (Rset[d[2][i]]) k++;
      var bm = Bset[d[3]] ? 1 : 0;
      var matchMult = bm ? 1 : 0;
      var missMult = B - matchMult;
      var cnt = [];
      for (var j = 0; j <= 6; j++) cnt[j] = C(k, j) * C(R - k, 6 - j);
      var anyThis = 0, perLevels = {};
      for (var j2 = 0; j2 <= 6; j2++) {
        var cj = cnt[j2];
        if (!cj) continue;
        var lm = levelOf(j2, 1), lo = levelOf(j2, 0);
        var nm = cj * matchMult, no = cj * missMult;
        if (nm && lm) { levels[lm] += nm; anyThis += nm; perLevels[lm] = (perLevels[lm] || 0) + nm; }
        if (no && lo) { levels[lo] += no; anyThis += no; perLevels[lo] = (perLevels[lo] || 0) + no; }
        money += (lm >= 3 ? nm * FIXED[lm] : 0) + (lo >= 3 ? no * FIXED[lo] : 0);
      }
      if (anyThis) {
        hitNotes += anyThis;
        for (var L in perLevels) lastByLevel[+L] = d[0];
        var best = 9;
        for (var L2 in perLevels) best = Math.min(best, +L2);
        lastHit = { issue: d[0], level: best };
      }
    });

    var val = { levels: levels, hitNotes: hitNotes, money: money, lastHit: lastHit, lastByLevel: lastByLevel };
    hitCacheKey = key; hitCacheVal = val;
    return val;
  }

  // ------------------------------------------------ 开奖提醒
  var REMIND_KEY = 'ssq_draw_remind';
  var REMIND_LEAD_KEY = 'ssq_remind_lead';
  var REMIND_LEADS = [10, 30, 60];
  function remindGet() {
    try { return JSON.parse(localStorage.getItem(REMIND_KEY) || 'null'); } catch (e) { return null; }
  }
  function remindOn() {
    var r = remindGet();
    return !!(r && D.meta && r.period === D.meta.next);
  }
  function remindLeadMin() {
    var v = 0;
    try { v = parseInt(localStorage.getItem(REMIND_LEAD_KEY) || '', 10); } catch (e) { v = 0; }
    return REMIND_LEADS.indexOf(v) >= 0 ? v : 30;
  }
  function remindLeadMs() { return remindLeadMin() * 60000; }
  function checkRemind() {
    var r = remindGet();
    if (!r) return;
    if (Date.now() < r.at) return;
    localStorage.removeItem(REMIND_KEY);
    var body = '双色球第 ' + r.period + ' 期今晚 21:15 开奖，进站看开奖结果。';
    try {
      if (window.Notification && Notification.permission === 'granted') {
        new Notification('开奖提醒', { body: body, tag: 'ssq-' + r.period });
      }
    } catch (e) { }
    toast(body);
    render();
  }
  window.TOGGLE_REMIND = function () {
    var m = D.meta;
    if (remindOn()) {
      localStorage.removeItem(REMIND_KEY);
      var h0 = nativeAl();
      if (h0) { try { h0.postMessage({ act: 'onceoff' }); } catch (e) { } }
      toast('已取消开奖提醒');
      render();
      return;
    }
    var at = new Date(m.nextDate + 'T21:15:00').getTime() - remindLeadMs();
    var d = new Date(at);
    localStorage.setItem(REMIND_KEY, JSON.stringify({ period: m.next, at: at, date: m.nextDate }));
    var hhmm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    var hn = nativeAl();
    if (hn) {
      // v1170：壳里按这个准确时间排一条系统通知，App 没开也能收到
      try { hn.postMessage({ act: 'once', at: at, issue: String(m.next), min: remindLeadMin() }); } catch (e) { }
      toast('已设置：第 ' + m.next + ' 期开奖前 ' + remindLeadMin() + ' 分钟系统通知（' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hhmm + '）');
      render();
      return;
    }
    try {
      if (window.Notification && Notification.permission === 'default') Notification.requestPermission();
    } catch (e) { }
    toast('已设置：第 ' + m.next + ' 期开奖前 ' + remindLeadMin() + ' 分钟提醒（' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hhmm + '）');
    render();
  };
  window.REMIND_LEAD = function (m) {
    m = parseInt(m, 10);
    if (REMIND_LEADS.indexOf(m) < 0) return;
    try { localStorage.setItem(REMIND_LEAD_KEY, String(m)); } catch (e) { }
    if (remindOn() && D.meta) {
      var at = new Date(D.meta.nextDate + 'T21:15:00').getTime() - m * 60000;
      try { localStorage.setItem(REMIND_KEY, JSON.stringify({ period: D.meta.next, at: at, date: D.meta.nextDate })); } catch (e) { }
      var hn2 = nativeAl();
      if (hn2) { try { hn2.postMessage({ act: 'once', at: at, issue: String(D.meta.next), min: m }); } catch (e) { } }
      toast('已改为开奖前 ' + m + ' 分钟提示');
    } else {
      toast('提示时间已设为开奖前 ' + m + ' 分钟');
    }
    render();
  };

  // ------------------------------------------------ 倒计时
  function startCountdown() {
    if (cdTimer) clearInterval(cdTimer);
    var box = $('#cdBox');
    if (!box) return;
    var m = D.meta;
    var target = new Date(m.nextDate + 'T21:15:00');
    var tick = function () {
      var now = new Date();
      var diff = target - now;
      if (diff <= 0) {
        box.className = 'cd';
        box.innerHTML = '<div class="cd-l"><b>第 ' + m.next + ' 期</b>开奖时间已到，等待官方数据入库</b></div>' +
          '<div class="cd-r done">待更新</div>';
        return;
      }
      var dd = Math.floor(diff / 86400000);
      var hh = Math.floor(diff / 3600000) % 24;
      var mm = Math.floor(diff / 60000) % 60;
      var ss = Math.floor(diff / 1000) % 60;
      var sameDay = new Date().toDateString() === target.toDateString();
      var units = dd > 0
        ? [[dd, '天'], [pad(hh), '时'], [pad(mm), '分'], [pad(ss), '秒']]
        : [[pad(hh), '时'], [pad(mm), '分'], [pad(ss), '秒']];
      box.className = 'cd cd-mid';
      var remOn = remindOn();
      box.innerHTML =
        '<div class="cdm-hd"><b>距第 <em class="cd-num">' + m.next + '</em> 期开奖剩余：</b>' +
        '<div class="cdm-sub"><span>' + (sameDay ? '今晚 21:15 开奖' : (target.getMonth() + 1) + '月' + target.getDate() + '日 21:15 开奖') + '</span>' +
        '<button class="cd-remind' + (remOn ? ' on' : '') + '" onclick="TOGGLE_REMIND()">' +
        (remOn ? '✓ 已设置提醒' : '设置提醒') + '</button></div></div>' +
        '<div class="cdm-row">' + units.map(function (u, k) {
          return '<div class="flip-col">' +
            '<div class="flip-u' + (k === units.length - 1 ? ' flip-sec' : '') + '"><b>' + u[0] + '</b></div>' +
            '<s>' + u[1] + '</s></div>';
        }).join('') + '</div>';
      checkRemind();
    };
    tick();
    cdTimer = setInterval(tick, 1000);
  }

  // ------------------------------------------------ 路由
  // ============================================ 助选工具：缩水过滤（16 项条件 + 自选号码 + 结果解析）

  var SH_PRIME = { 2: 1, 3: 1, 5: 1, 7: 1, 11: 1, 13: 1, 17: 1, 19: 1, 23: 1, 29: 1, 31: 1 };
  var SH_LEVEL = ['', '一等奖', '二等奖', '三等奖', '四等奖', '五等奖', '六等奖'];
  var shCache = { sig: '', res: null };
  var shDrawCache = null;
  var shPcTab = (function () {
    var t = new Int8Array(65536);
    for (var i = 0; i < 65536; i++) t[i] = (i & 1) + t[i >> 1];
    return t;
  })();

  function shComb(n, k) {
    if (k < 0 || k > n) return 0;
    var v = 1;
    for (var i = 0; i < k; i++) v = v * (n - i) / (i + 1);
    return Math.round(v);
  }
  function shSum(r) { var s = 0; for (var i = 0; i < r.length; i++) s += r[i]; return s; }
  function shOddN(r) { var c = 0; for (var i = 0; i < r.length; i++) if (r[i] % 2) c++; return c; }
  function shBigN(r) { var c = 0; for (var i = 0; i < r.length; i++) if (r[i] > 16) c++; return c; }
  function shPrimeN(r) { var c = 0; for (var i = 0; i < r.length; i++) if (SH_PRIME[r[i]]) c++; return c; }
  function shSeqN(r) { var c = 0; for (var i = 0; i < r.length - 1; i++) if (r[i + 1] - r[i] === 1) c++; return c; }
  function shAc(r) {
    var dif = {}, n = 0, i, j, d;
    for (i = 0; i < r.length; i++) for (j = i + 1; j < r.length; j++) {
      d = r[j] - r[i];
      if (!dif[d]) { dif[d] = 1; n++; }
    }
    return Math.max(0, n - (r.length - 1));
  }
  function shRunN(r, odd) {
    var best = 0, cur = 0;
    for (var i = 0; i < r.length; i++) {
      if ((r[i] % 2) === (odd ? 1 : 0)) { cur++; if (cur > best) best = cur; } else cur = 0;
    }
    return best;
  }
  function shR012(r) {
    var a = 0, b = 0, c = 0;
    for (var i = 0; i < r.length; i++) { var m = r[i] % 3; if (m === 0) a++; else if (m === 1) b++; else c++; }
    return a + ':' + b + ':' + c;
  }
  function shZone(r) {
    var a = 0, b = 0, c = 0;
    for (var i = 0; i < r.length; i++) { var n = r[i]; if (n <= 11) a++; else if (n <= 22) b++; else c++; }
    return a + ':' + b + ':' + c;
  }
  function shTails(r) { var m = {}, c = 0; for (var i = 0; i < r.length; i++) { var t = r[i] % 10; if (!m[t]) { m[t] = 1; c++; } } return c; }

  function shRangeOpts(a, b, step) {
    var o = [], s, e;
    for (s = a; s <= b; s += step) { e = Math.min(s + step - 1, b); o.push(s + '~' + e); }
    return o;
  }
  function shEqOpts(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(String(i)); return o; }
  function shRatio2(n) { var o = []; for (var a = 0; a <= n; a++) o.push(a + ':' + (n - a)); return o; }
  function shRatio3(n) {
    var o = [];
    for (var a = 0; a <= n; a++) for (var b = 0; b <= n - a; b++) o.push(a + ':' + b + ':' + (n - a - b));
    return o;
  }

  var SH_C = [
    { k: 'sum', t: '和值', d: '和值为所选红球的和，可选范围 21-183', mode: 'range', opts: shRangeOpts(21, 183, 5), get: shSum },
    { k: 'tail', t: '和尾', d: '和值的尾号，可选范围 0-9', mode: 'eq', opts: shEqOpts(0, 9), get: function (r) { return shSum(r) % 10; } },
    { k: 'max', t: '最大号码', d: '选号号码中最大的号码，可选范围 6-33', mode: 'eq', opts: shEqOpts(6, 33), get: function (r) { return r[r.length - 1]; } },
    { k: 'min', t: '最小号码', d: '选号号码中最小的号码，可选范围 1-28', mode: 'eq', opts: shEqOpts(1, 28), get: function (r) { return r[0]; } },
    { k: 'seq', t: '连号个数', d: '相邻两个号码差 1 算一组连号', mode: 'eq', opts: shEqOpts(0, 5), get: shSeqN },
    { k: 'prime', t: '质号个数', d: '质数号码（2 3 5 7 11 13 17 19 23 29 31）的个数', mode: 'eq', opts: shEqOpts(0, 6), get: shPrimeN },
    { k: 'ac', t: 'AC值', d: 'AC 值 = 两两差值种类数 − 5', mode: 'eq', opts: shEqOpts(0, 10), get: shAc },
    { k: 'oddrun', t: '奇号连续', d: '按号码顺序，连续出现奇数的最长个数', mode: 'eq', opts: shEqOpts(0, 6), get: function (r) { return shRunN(r, 1); } },
    { k: 'evenrun', t: '偶号连续', d: '按号码顺序，连续出现偶数的最长个数', mode: 'eq', opts: shEqOpts(0, 6), get: function (r) { return shRunN(r, 0); } },
    { k: 'r012', t: '012路比', d: '选号中单个号码除 3 的余数即为 012 的值', mode: 'eq', opts: shRatio3(6), get: shR012 },
    { k: 'big', t: '大小比', d: '大于 16 的算大号，大小个数之比', mode: 'eq', opts: shRatio2(6), get: function (r) { var b = shBigN(r); return b + ':' + (6 - b); } },
    { k: 'odd', t: '奇偶比', d: '奇数与偶数个数之比', mode: 'eq', opts: shRatio2(6), get: function (r) { var o = shOddN(r); return o + ':' + (6 - o); } },
    { k: 'zone', t: '三区比', d: '一区 01-11 / 二区 12-22 / 三区 23-33 的个数比', mode: 'eq', opts: shRatio3(6), get: shZone },
    { k: 'primecomp', t: '质合比', d: '质数与合数个数之比', mode: 'eq', opts: shRatio2(6), get: function (r) { var p = shPrimeN(r); return p + ':' + (6 - p); } },
    { k: 'tails', t: '不同尾数个数', d: '个位数字不同的个数', mode: 'eq', opts: shEqOpts(1, 6), get: shTails },
    { k: 'span', t: '跨度', d: '选号中最大号与最小号的差', mode: 'eq', opts: shEqOpts(5, 32), get: function (r) { return r[r.length - 1] - r[0]; } }
  ];

  function shCond(k) { for (var i = 0; i < SH_C.length; i++) if (SH_C[i].k === k) return SH_C[i]; return null; }

  function shInitPool() {
    var last = D.all[D.all.length - 1], r = last[2].slice();
    (D.txt.top10 || []).forEach(function (o) {
      if (r.length < 12 && r.indexOf(o.num) < 0) r.push(o.num);
    });
    state.shrinkR = r.sort(function (a, b) { return a - b; });
    state.shrinkB = [last[3]];
    state.shrinkDan = [];
    state.shrinkSel = {};
    state.shrinkTolLo = '';
    state.shrinkTolHi = '';
  }

  function shTolRange() {
    var lo = state.shrinkTolLo, hi = state.shrinkTolHi;
    var a = (lo === '' || lo == null) ? 0 : +lo;
    var b = (hi === '' || hi == null) ? 0 : +hi;
    if (state.shrinkTolLo === '' && state.shrinkTolHi === '') return [0, 0];
    if (state.shrinkTolLo === '' && b) return [0, b];
    if (a && state.shrinkTolHi === '') return [a, 6];
    return [Math.min(a, b), Math.max(a, b)];
  }

  function shRedCount() {
    var R = state.shrinkR.length, Dn = (state.shrinkDan || []).length;
    return shComb(R - Dn, 6 - Dn);
  }
  function shTicketCount() { return shRedCount() * ((state.shrinkB || []).length); }

  function shRedCombos() {
    var R = state.shrinkR, dan = state.shrinkDan || [];
    if (dan.length) {
      var need = 6 - dan.length;
      var drag = R.filter(function (n) { return dan.indexOf(n) < 0; });
      return kCombs(drag, need).map(function (c) { return dan.concat(c).sort(function (a, b) { return a - b; }); });
    }
    return kCombs(R, 6);
  }

  function shCalc() {
    if (!D || !state.shrinkR || state.shrinkR.length < 6 || !(state.shrinkB || []).length) return null;
    var sig;
    try { sig = JSON.stringify([state.shrinkR, state.shrinkDan, state.shrinkB, state.shrinkSel, state.shrinkTolLo, state.shrinkTolHi]); } catch (e) { sig = ''; }
    if (shCache.sig === sig && shCache.res) return shCache.res;

    var reds = shRedCombos(), B = state.shrinkB, sel = state.shrinkSel || {}, tol = shTolRange();
    var keep = [], i, j, q, c, s, m, hit, seg;
    for (i = 0; i < reds.length; i++) {
      var r = reds[i], fails = 0;
      for (j = 0; j < SH_C.length; j++) {
        c = SH_C[j]; s = sel[c.k];
        if (!s || !s.length) continue;
        m = c.get(r); hit = false;
        for (q = 0; q < s.length; q++) {
          if (c.mode === 'range') { seg = s[q].split('~'); if (m >= +seg[0] && m <= +seg[1]) { hit = true; break; } }
          else if (String(m) === s[q]) { hit = true; break; }
        }
        if (!hit) fails++;
      }
      if (fails >= tol[0] && fails <= tol[1]) keep.push(r);
    }
    var list = [], cap = 300;
    for (i = 0; i < keep.length && list.length < cap; i++) {
      for (j = 0; j < B.length && list.length < cap; j++) list.push([keep[i], B[j]]);
    }
    var res = {
      reds: keep, blue: B, total: reds.length * B.length, keptN: keep.length * B.length,
      redAll: reds.length, list: list, prize: null
    };
    shCache = { sig: sig, res: res };
    return res;
  }

  function shMaskOf(r) {
    var lo = 0, hi = 0, v;
    for (var i = 0; i < r.length; i++) { v = r[i]; if (v <= 16) lo |= 1 << (v - 1); else hi |= 1 << (v - 17); }
    return [lo, hi];
  }
  function shLevel(rh, bh) {
    if (rh === 6) return bh ? 1 : 2;
    if (rh === 5) return bh ? 3 : 4;
    if (rh === 4) return bh ? 4 : 5;
    if (rh === 3) return bh ? 5 : 0;
    if (rh === 2 && bh) return 6;
    if (rh === 1 && bh) return 6;
    if (rh === 0 && bh) return 6;
    return 0;
  }
  function shDrawIndex() {
    if (shDrawCache) return shDrawCache;
    var o = [];
    for (var i = 0; i < D.all.length; i++) {
      var d = D.all[i], m = shMaskOf(d[2]);
      o.push({ i: d[0], lo: m[0], hi: m[1], b: d[3], nums: d[2].map(pad).join(' ') + ' + ' + pad(d[3]) });
    }
    shDrawCache = o;
    return o;
  }

  // 历史中奖概况：过滤后的注（最多取 800 注）逐期对历史开奖
  function shPrize(res) {
    if (res.prize) return res.prize;
    var list = res.list, LIM = 800, i, j, t, d, dw, tk;
    var cand = [];
    for (i = 0; i < res.reds.length && cand.length < LIM; i++) {
      for (j = 0; j < res.blue.length && cand.length < LIM; j++) cand.push([res.reds[i], res.blue[j]]);
    }
    var idx = shDrawIndex(), cnt = [0, 0, 0, 0, 0, 0, 0], last = [null, null, null, null, null, null, null];
    var total = 0;
    for (t = 0; t < cand.length; t++) {
      tk = cand[t];
      var mk = shMaskOf(tk[0]);
      for (d = idx.length - 1; d >= 0; d--) {
        dw = idx[d];
        var hits = shPcTab[mk[0] & dw.lo] + shPcTab[mk[1] & dw.hi];
        var lv = shLevel(hits, tk[1] === dw.b ? 1 : 0);
        if (lv) {
          cnt[lv]++; total++;
          if (!last[lv] || dw.i > last[lv].i) last[lv] = dw;
        }
      }
    }
    res.prize = { cnt: cnt, last: last, total: total, n: cand.length, capped: res.keptN > cand.length, draws: idx.length };
    return res.prize;
  }

  // 遗漏统计（近 win 期）
  function shMissRows(kind, win) {
    var pool = kind === 'blue' ? state.shrinkB : state.shrinkR;
    var all = D.all, rows = [], start = Math.max(0, all.length - win);
    for (var p = 0; p < pool.length; p++) {
      var n = pool[p], gaps = [], g = 0;
      for (var k = start; k < all.length; k++) {
        var hit = kind === 'blue' ? (all[k][3] === n) : (all[k][2].indexOf(n) >= 0);
        if (hit) { gaps.push(0); g = 0; } else { g++; gaps.push(g); }
      }
      var cur = gaps.length ? gaps[gaps.length - 1] : 0;
      var prev = gaps.length > 1 ? gaps[gaps.length - 2] : 0;
      var hits = 0, mx = 0;
      for (var z = 0; z < gaps.length; z++) { if (gaps[z] === 0) hits++; if (gaps[z] > mx) mx = gaps[z]; }
      var avg = hits ? (gaps.length - hits) / hits : win;
      rows.push({ n: n, cur: cur, prev: prev, avg: avg, max: mx, gaps: gaps.slice(-20) });
    }
    rows.sort(function (a, b) { return b.cur - a.cur; });
    return rows.slice(0, 6);
  }

  function shSpark(gaps) {
    var h = '<span class="sh-spk">', mx = 1;
    for (var i = 0; i < gaps.length; i++) if (gaps[i] > mx) mx = gaps[i];
    for (var j = 0; j < gaps.length; j++) {
      if (!gaps[j]) h += '<i class="hit"></i>';
      else h += '<i style="height:' + (3 + Math.round(gaps[j] / mx * 9)) + 'px"></i>';
    }
    return h + '</span>';
  }

  // ===== 条件底部面板 =====
  function shSheetOpen(k) {
    var c = shCond(k);
    if (!c) return;
    SHS_CLOSE();
    state.shrinkSheet = k;
    state.shrinkTmp = ((state.shrinkSel || {})[k] || []).slice();
    var m = document.createElement('div');
    m.id = 'shSheetMask';
    m.className = 'sh-mask sh-mask-sheet';
    m.innerHTML = '<div class="sh-sheet sh-condsheet">' +
      '<div class="sh-sh-h"><b>' + c.t + '</b><div class="sh-sh-btns">' +
      '<button class="sh-inv" onclick="SHS_INV()">反选</button>' +
      '<button class="sh-x" onclick="SHS_CLOSE()">×</button></div></div>' +
      '<div class="sh-sh-d">' + c.d + '</div>' +
      '<div class="sh-optgrid" id="shOptGrid">' +
      c.opts.map(function (v) {
        return '<button class="sh-opt' + (state.shrinkTmp.indexOf(v) >= 0 ? ' on' : '') + '" data-v="' + v + '" onclick="SHS_TGL(this)">' + v + '</button>';
      }).join('') +
      '</div>' +
      '<div class="sh-sh-f"><button onclick="SHS_CLR()">清空</button><i></i><button class="ok" onclick="SHS_OK()">确定</button></div>' +
      '</div>';
    m.addEventListener('click', function (e) { if (e.target === m) SHS_CLOSE(); });
    document.body.appendChild(m);
  }
  window.SHS_OPEN = function (k) { shSheetOpen(k); };
  window.SHS_CLOSE = function () {
    var m = document.getElementById('shSheetMask');
    if (m) m.remove();
    state.shrinkSheet = '';
    state.shrinkTmp = null;
  };
  window.SHS_TGL = function (el) {
    var v = el.getAttribute('data-v'), t = state.shrinkTmp || [], i = t.indexOf(v);
    if (i >= 0) { t.splice(i, 1); el.classList.remove('on'); }
    else { t.push(v); el.classList.add('on'); }
    state.shrinkTmp = t;
  };
  window.SHS_CLR = function () {
    state.shrinkTmp = [];
    var g = document.getElementById('shOptGrid');
    if (g) g.querySelectorAll('.sh-opt').forEach(function (b) { b.classList.remove('on'); });
  };
  window.SHS_INV = function () {
    var c = shCond(state.shrinkSheet);
    if (!c) return;
    var t = state.shrinkTmp || [];
    var nt = c.opts.filter(function (v) { return t.indexOf(v) < 0; });
    state.shrinkTmp = nt;
    var g = document.getElementById('shOptGrid');
    if (g) g.querySelectorAll('.sh-opt').forEach(function (b) {
      b.classList.toggle('on', nt.indexOf(b.getAttribute('data-v')) >= 0);
    });
  };
  window.SHS_OK = function () {
    var k = state.shrinkSheet;
    if (!k) return;
    state.shrinkSel = state.shrinkSel || {};
    state.shrinkSel[k] = (state.shrinkTmp || []).slice();
    SHS_CLOSE();
    render();
  };

  // 原来的三个快捷号码池：保留下来，放进自选弹窗当一键填充
  function shPoolList(kind) {
    var arr;
    if (kind === 'miss') {
      var cur = D.stats.miss.cur, list = [];
      for (var i = 0; i < 33; i++) list.push({ n: i + 1, v: cur[i] });
      list.sort(function (a, b) { return b.v - a.v; });
      arr = list.slice(0, 12).map(function (o) { return o.n; });
    } else if (kind === 'hot') {
      var f = D.stats.freq, list2 = [];
      for (var j = 0; j < 33; j++) list2.push({ n: j + 1, v: f[j] });
      list2.sort(function (a, b) { return b.v - a.v; });
      arr = list2.slice(0, 12).map(function (o) { return o.n; });
    } else {
      arr = D.all[D.all.length - 1][2].slice();
      (D.txt.top10 || []).forEach(function (o) {
        if (arr.length < 12 && arr.indexOf(o.num) < 0) arr.push(o.num);
      });
    }
    return arr.sort(function (a, b) { return a - b; });
  }
  window.SHN_QUICK = function (k) {
    state.shrinkR = shPoolList(k);
    state.shrinkDan = [];
    state.shrinkDanOn = 0;
    if (!(state.shrinkB || []).length) state.shrinkB = [D.all[D.all.length - 1][3]];
    shNumSync();
  };

  // ===== 自选号码弹窗 =====
  function shNumHTML() {
    var R = state.shrinkR || [], B = state.shrinkB || [], Dn = state.shrinkDan || [];
    var h = '<div class="sh-sheet sh-numsheet">' +
      '<div class="sh-sh-h"><b>自选号码</b><button class="sh-x" onclick="SHN_CLOSE()">×</button></div>' +
      '<div class="sh-quick"><button onclick="SHN_QUICK(\'last\')">上期 6 红 + AI 前 6</button>' +
      '<button onclick="SHN_QUICK(\'hot\')">历史最热 12</button>' +
      '<button onclick="SHN_QUICK(\'miss\')">遗漏最久 12</button></div>' +
      '<div class="sh-num-sec"><div class="sh-numh"><b class="red">红球区</b><span>请至少选择 6 个号码</span>' +
      '<button class="sh-danb' + (state.shrinkDanOn ? ' on' : '') + '" onclick="SHN_DAN()">' + (state.shrinkDanOn ? '标胆中' : '设胆') + '</button>' +
      '<div class="sh-mini2"><button onclick="SHN_INV(\'r\')">反选</button><button onclick="SHN_ALL(\'r\')">全选</button></div></div>' +
      '<div class="sh-ngrid" id="shGridR">';
    for (var i = 1; i <= 33; i++) h += '<button class="pt" data-n="' + i + '" onclick="SHN_TOG(\'r\',this)">' + pad(i) + '</button>';
    h += '</div></div>';
    h += '<div class="sh-num-sec"><div class="sh-numh"><b class="blue">蓝球区</b><span>请至少选择 1 个号码</span>' +
      '<div class="sh-mini2"><button onclick="SHN_INV(\'b\')">反选</button><button onclick="SHN_ALL(\'b\')">全选</button></div></div>' +
      '<div class="sh-ngrid" id="shGridB">';
    for (var j = 1; j <= 16; j++) h += '<button class="pt" data-n="' + j + '" onclick="SHN_TOG(\'b\',this)">' + pad(j) + '</button>';
    h += '</div></div>';
    h += '<div class="sh-num-f"><button class="sh-clr" onclick="SHN_CLR()">清空</button>' +
      '<div class="sh-num-sum" id="shNumSum"></div>' +
      '<button class="sh-num-ok" onclick="SHN_OK()">添加过滤</button></div>' +
      '</div>';
    return h;
  }
  function shNumSync() {
    var m = document.getElementById('shNumMask');
    if (!m) return;
    var R = state.shrinkR || [], B = state.shrinkB || [], Dn = state.shrinkDan || [];
    m.querySelectorAll('#shGridR .pt').forEach(function (b) {
      var n = +b.getAttribute('data-n'), inR = R.indexOf(n) >= 0, inD = Dn.indexOf(n) >= 0;
      b.className = 'pt' + (inD ? ' sel dn' : (inR ? ' sel' : ''));
    });
    m.querySelectorAll('#shGridB .pt').forEach(function (b) {
      var n = +b.getAttribute('data-n');
      b.className = 'pt' + (B.indexOf(n) >= 0 ? ' bsel' : '');
    });
    var nb = shTicketCount();
    var sum = document.getElementById('shNumSum');
    if (sum) sum.innerHTML = '已选 <b>' + nb + '</b> 注 共 <b>' + comma(nb * 2) + '</b> 元' +
      '<s>红 ' + R.length + (Dn.length ? '（胆 ' + Dn.length + '）' : '') + ' × 蓝 ' + B.length + '</s>';
    var danb = m.querySelector('.sh-danb');
    if (danb) { danb.className = 'sh-danb' + (state.shrinkDanOn ? ' on' : ''); danb.textContent = state.shrinkDanOn ? '标胆中' : '设胆'; }
  }
  window.SHN_OPEN = function () {
    SHN_CLOSE();
    if (!state.shrinkR || !state.shrinkR.length) shInitPool();
    var m = document.createElement('div');
    m.id = 'shNumMask';
    m.className = 'sh-mask sh-mask-num';
    m.innerHTML = shNumHTML();
    m.addEventListener('click', function (e) { if (e.target === m) SHN_CLOSE(); });
    document.body.appendChild(m);
    shNumSync();
  };
  window.SHN_CLOSE = function () {
    var m = document.getElementById('shNumMask');
    if (m) m.remove();
    state.shrinkDanOn = 0;
  };
  window.SHN_TOG = function (k, el) {
    var n = +el.getAttribute('data-n');
    if (k === 'r') {
      var dan = state.shrinkDan || [];
      if (state.shrinkDanOn) {
        var di = dan.indexOf(n);
        if (di >= 0) dan.splice(di, 1);
        else if (dan.length >= 5) { toast('胆码最多 5 个'); return; }
        else if (state.shrinkR.indexOf(n) < 0) { dan.push(n); state.shrinkR.push(n); }
        else dan.push(n);
        state.shrinkDan = dan.sort(function (a, b) { return a - b; });
        state.shrinkR = state.shrinkR.slice().sort(function (a, b) { return a - b; });
      } else {
        var ri = state.shrinkR.indexOf(n);
        if (ri >= 0) { state.shrinkR.splice(ri, 1); var x = state.shrinkDan.indexOf(n); if (x >= 0) state.shrinkDan.splice(x, 1); }
        else if (state.shrinkR.length >= 22) { toast('红球最多选 22 个，多了算不动'); return; }
        else state.shrinkR.push(n);
        state.shrinkR = state.shrinkR.sort(function (a, b) { return a - b; });
      }
    } else {
      var bi = state.shrinkB.indexOf(n);
      if (bi >= 0) state.shrinkB.splice(bi, 1);
      else if (state.shrinkB.length >= 4) { toast('蓝球最多选 4 个'); return; }
      else state.shrinkB.push(n);
      state.shrinkB = state.shrinkB.sort(function (a, b) { return a - b; });
    }
    shNumSync();
  };
  window.SHN_DAN = function () { state.shrinkDanOn = state.shrinkDanOn ? 0 : 1; shNumSync(); };
  window.SHN_ALL = function (k) {
    if (k === 'r') { state.shrinkR = []; for (var i = 1; i <= 22; i++) state.shrinkR.push(i); }
    else { state.shrinkB = []; for (var j = 1; j <= 4; j++) state.shrinkB.push(j); }
    shNumSync();
  };
  window.SHN_INV = function (k) {
    if (k === 'r') {
      var nr = [];
      for (var i = 1; i <= 33; i++) if (state.shrinkR.indexOf(i) < 0 && nr.length < 22) nr.push(i);
      state.shrinkR = nr; state.shrinkDan = [];
    } else {
      var nb = [];
      for (var j = 1; j <= 16; j++) if (state.shrinkB.indexOf(j) < 0 && nb.length < 4) nb.push(j);
      state.shrinkB = nb;
    }
    shNumSync();
  };
  window.SHN_CLR = function () { state.shrinkR = []; state.shrinkB = []; state.shrinkDan = []; shNumSync(); };
  window.SHN_OK = function () {
    var R = state.shrinkR.length, Dn = state.shrinkDan.length, B = state.shrinkB.length;
    if (R - Dn < 6 - Dn || R < 6) { toast('红球至少选 6 个'); return; }
    if (!B) { toast('蓝球至少选 1 个'); return; }
    if (shTicketCount() > 200000) { toast('注数太多，红球控制在 22 个以内'); return; }
    state.shrinkDanOn = 0;
    SHN_CLOSE();
    render();
  };

  window.SH_TOL = function (k, v) { if (k === 'lo') state.shrinkTolLo = v; else state.shrinkTolHi = v; render(); };
  window.SH_GO = function () {
    shCache = { sig: '', res: null };
    render();
    try {
      var el = document.getElementById('shRes');
      if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } catch (e) { }
  };
  window.SH_EXP = function () {
    state.shrinkExpanded = !state.shrinkExpanded;
    render();
    if (state.shrinkExpanded) {
      try {
        var el = document.getElementById('shRes');
        if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } catch (e) { }
    }
  };
  window.SH_MK = function (k) { state.shrinkMissKind = k; render(); };
  window.SH_MW = function (w) { state.shrinkMissWin = +w; render(); };
  window.SH_PRESET = function () {
    var g = null;
    try { g = JSON.parse(localStorage.getItem('ssq_sh_grp') || 'null'); } catch (e) { }
    if (g && g.sel && Object.keys(g.sel).length) {
      state.shrinkSel = g.sel;
      state.shrinkTolLo = g.tolLo;
      state.shrinkTolHi = g.tolHi;
      render();
      toast('已套用存下的常用条件组');
      return;
    }
    var sum = shRangeOpts(90, 119, 5);
    state.shrinkSel = {
      sum: sum,
      odd: ['3:3', '4:2', '2:4'],
      big: ['3:3', '4:2', '2:4'],
      seq: ['1']
    };
    state.shrinkTolLo = 0; state.shrinkTolHi = 0;
    render();
    toast('已套用常用条件');
  };
  window.SH_SAVEGRP = function () {
    var g = { sel: state.shrinkSel, tolLo: state.shrinkTolLo, tolHi: state.shrinkTolHi, t: Date.now() };
    try { localStorage.setItem('ssq_sh_grp', JSON.stringify(g)); } catch (e) { }
    toast('已存为常用条件组');
  };
  window.SH_COPY = function () {
    var res = shCache.res;
    if (!res) return;
    var lines = [], i, j, n = 0;
    for (i = 0; i < res.reds.length && n < 500; i++) for (j = 0; j < res.blue.length && n < 500; j++) {
      n++;
      lines.push('第' + n + '组 ' + res.reds[i].map(pad).join(' ') + ' + ' + pad(res.blue[j]));
    }
    var txt = lines.join('\n');
    var done = function () { toast('已复制 ' + n + ' 组号码'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done, function () { shCopyOld(txt, done); }); }
      else shCopyOld(txt, done);
    } catch (e) { shCopyOld(txt, done); }
  };
  window.SH_CPG = function (i) {
    var res = shCache.res, t = res && res.list[i];
    if (!t) return;
    var txt = '第' + (i + 1) + '组 ' + t[0].map(pad).join(' ') + ' + ' + pad(t[1]);
    var done = function () { toast('已复制第' + (i + 1) + '组'); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done, function () { shCopyOld(txt, done); }); }
      else shCopyOld(txt, done);
    } catch (e) { shCopyOld(txt, done); }
  };
  function shCopyOld(txt, done) {
    var ta = document.createElement('textarea');
    ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { }
    ta.remove(); done && done();
  }
  window.SH_SAVE = function () {
    var res = shCache.res;
    if (!res || !res.keptN) { toast('还没有可保存的号码'); return; }
    var list = [], cap = 5000, i, j;
    for (i = 0; i < res.reds.length && list.length < cap; i++) {
      for (j = 0; j < res.blue.length && list.length < cap; j++) list.push({ r: res.reds[i], b: res.blue[j] });
    }
    var obj = { t: Date.now(), issue: D.meta.next, n: res.keptN, list: list };
    try {
      var old = JSON.parse(localStorage.getItem('ssq_shrink_saved') || '[]') || [];
      old.unshift(obj);
      localStorage.setItem('ssq_shrink_saved', JSON.stringify(old.slice(0, 10)));
    } catch (e) { }
    toast('已保存 ' + comma(list.length) + ' 注（本机）' +
      (res.keptN > list.length ? '，共 ' + comma(res.keptN) + ' 注，先存前 5000' : ''));
  };
  function shKillPops() {
    var a = document.getElementById('shNumMask'); if (a) a.remove();
    var b = document.getElementById('shSheetMask'); if (b) b.remove();
  }

  // ===== 页面 =====
  function viewShrink() {
    if (!state.shrinkR || !state.shrinkR.length) shInitPool();
    if (!state.shrinkSel) state.shrinkSel = {};
    var R = state.shrinkR, B = state.shrinkB || [], dan = state.shrinkDan || [];
    var total = shTicketCount(), over = total > 200000;

    var h = '<div class="card"><div class="card-h"><h3>已选号码</h3>' +
      '<button class="sh-mini" onclick="SHN_OPEN()">修改号码 ›</button></div>' +
      '<div class="pool">' +
      R.filter(function (n) { return dan.indexOf(n) < 0; }).map(function (n) { return ball(n, false, 'sm'); }).join('') +
      dan.map(function (n) { return ball(n, false, 'sm dn'); }).join('') +
      B.map(function (n) { return ball(n, true, 'sm'); }).join('') +
      '</div>' +
      '<div class="sh-pooltip">红 ' + R.length + ' 个' + (dan.length ? '（胆 ' + dan.length + '）' : '') + ' × 蓝 ' + B.length +
      ' 个 · 全组合 ' + comma(total) + ' 注 · ' + comma(total * 2) + ' 元</div></div>';

    h += '<div class="card"><div class="card-h"><h3>过滤条件</h3>' +
      '<button class="sh-mini" onclick="SH_PRESET()">使用常用条件</button></div><div class="sh-condgrid">';
    SH_C.forEach(function (c) {
      var sel = state.shrinkSel[c.k] || [];
      h += '<button class="sh-conbtn' + (sel.length ? ' on' : '') + '" onclick="SHS_OPEN(\'' + c.k + '\')">' + c.t +
        (sel.length ? '<i class="sh-badge">' + sel.length + '</i>' : '') + '</button>';
    });
    h += '</div><button class="sh-addcomm" onclick="SH_SAVEGRP()">+ 添加为常用条件组</button></div>';

    h += '<div class="card"><div class="card-h"><h3>容错个数</h3><span class="sub">允许多条条件不满足</span></div>' +
      '<div class="sh-tol"><select onchange="SH_TOL(\'lo\',this.value)">' + shTolOpts(state.shrinkTolLo) + '</select>' +
      '<span>≤ 容错个数 ≤</span><select onchange="SH_TOL(\'hi\',this.value)">' + shTolOpts(state.shrinkTolHi) + '</select></div>' +
      '<div class="sh-pooltip">填 0 表示条条都要满足；放宽后按「错几条还能留」来算</div></div>';

    h += '<button class="sh-go" onclick="SH_GO()">立即过滤</button>';

    if (over) {
      h += '<div class="card" style="text-align:center;color:var(--dim);padding:22px 14px">号码池太大（' + comma(total) +
        ' 注），先把红球减到 22 个以内再算，免得手机卡住</div>';
      return h;
    }

    var res = shCalc();
    if (!res) {
      h += '<div class="card" style="text-align:center;color:var(--dim);padding:22px 14px">先选够 6 个红球、1 个蓝球</div>';
      return h;
    }

    h += '<div class="stats" style="margin:10px 0"><div class="stat"><i class="red">' + comma(res.keptN) + '</i><s>过滤后保留注数</s></div>' +
      '<div class="stat"><i>' + pct(res.total ? res.keptN / res.total : 0, 1) + '</i><s>占全组合</s></div>' +
      '<div class="stat"><i>' + comma(res.total - res.keptN) + '</i><s>被滤掉</s></div></div>';

    if (!res.keptN) {
      h += '<div class="card" style="text-align:center;color:var(--dim);padding:26px 14px">条件太严，一条都不剩——放宽一项或加容错再试</div>';
      return h;
    }

    var cut = res.total - res.keptN;
    h += '<div id="shRes"><div class="sh-res-banner"><i class="sh-ok">✓</i><span>本次服务过滤前 <b>' + comma(res.total) +
      '</b> 注，过滤后 <b>' + comma(res.keptN) + '</b> 注，过滤 <b>' + comma(cut) + '</b> 注，为您节约 <b>' + comma(cut * 2) + ' 元</b>。</span></div>';

    // 分组票据卡
    var showN = state.shrinkExpanded ? Math.min(res.list.length, 200) : Math.min(3, res.list.length);
    h += '<div class="sh-ticket"><div class="sh-tk-top"></div>';
    for (var i = 0; i < showN; i++) {
      var t = res.list[i];
      h += '<div class="sh-grow"><span class="sh-gno">第' + (i + 1) + '组</span>' +
        '<div class="sh-gballs">' + t[0].map(function (n) { return ball(n, false, 'xs'); }).join('') + ball(t[1], true, 'xs') + '</div>' +
        '<button class="sh-dots" onclick="SH_CPG(' + i + ')">···</button></div>';
    }
    if (res.keptN > showN) {
      h += '<button class="sh-more" onclick="SH_EXP()">' + (state.shrinkExpanded ? '收起号码 ⌃' : '查看剩余 ' + comma(res.keptN - 3) + ' 组号码 ⌄') + '</button>';
    }
    if (state.shrinkExpanded && res.keptN > 200) {
      h += '<div class="sh-pooltip" style="text-align:center;padding:8px 0 2px">列表里最多展开 200 组，一共 ' + comma(res.keptN) + ' 组</div>';
    }
    h += '<div class="sh-tk-btm"></div></div>';

    // 号码解析 / 历史中奖概况
    var pz = shPrize(res);
    h += '<div class="sh-parse-h"><b>号码解析</b><button onclick="SH_COPY()">复制全部</button></div>';
    h += '<div class="card sh-pycard"><div class="sh-h3">历史中奖概况</div>' +
      '<div class="sh-pysub">此号码在最近的 <b class="or">' + pz.draws + '</b> 次开奖中，共中过 <b class="or">' + comma(pz.total) + '</b> 次' +
      (pz.capped ? '（按前 ' + pz.n + ' 注统计）' : '') + '</div>' +
      '<table class="sh-tbl sh-tblp"><colgroup><col style="width:22%"><col style="width:15%"><col style="width:20%"><col style="width:43%"></colgroup>' +
      '<thead><tr><th>奖级</th><th>次数</th><th>最近开奖</th><th>当期开奖号码</th></tr></thead><tbody>';
    for (var lv = 1; lv <= 6; lv++) {
      var lastd = pz.last[lv];
      h += '<tr><td>' + SH_LEVEL[lv] + '</td><td class="num">' + comma(pz.cnt[lv]) + '</td>' +
        '<td class="num">' + (lastd ? lastd.i : '-') + '</td>' +
        '<td class="sh-nums">' + (lastd ? lastd.nums : '-') + '</td></tr>';
    }
    h += '</tbody></table></div>';

    // 遗漏统计
    var mk = state.shrinkMissKind === 'blue' ? 'blue' : 'red';
    var win = state.shrinkMissWin || 100;
    var rows = shMissRows(mk, win);
    h += '<div class="card sh-pycard"><div class="sh-mshead"><div class="sh-h3">遗漏统计</div>' +
      '<select class="sh-msel" onchange="SH_MW(this.value)">' +
      [100, 200, 300, 500].map(function (w) { return '<option value="' + w + '"' + (w === win ? ' selected' : '') + '>' + w + '期</option>'; }).join('') +
      '</select><div class="sh-mtabs"><button class="' + (mk === 'red' ? 'on' : '') + '" onclick="SH_MK(\'red\')">红球</button>' +
      '<button class="' + (mk === 'blue' ? 'on' : '') + '" onclick="SH_MK(\'blue\')">蓝球</button></div></div>' +
      '<table class="sh-tbl sh-tbl2"><thead><tr><th>指标号码</th><th>当前遗漏</th><th>上期遗漏</th><th>平均遗漏</th><th>最大遗漏</th><th>遗漏走势</th></tr></thead><tbody>';
    rows.forEach(function (o) {
      h += '<tr><td>' + ball(o.n, mk === 'blue', 'xs') + '</td><td class="num">' + o.cur + '</td><td class="num">' + o.prev + '</td>' +
        '<td class="num">' + o.avg.toFixed(2) + '</td><td class="num">' + o.max + '</td><td>' + shSpark(o.gaps) + '</td></tr>';
    });
    h += '</tbody></table></div>';

    h += '<button class="sh-save" onclick="SH_SAVE()">一键保存</button>';
    h += '<div class="hint" style="padding:10px 4px 0">缩水只是按形态把注数压下来，被滤掉的并非不会开，留下的也不是更可能中。每注仍是 1772 万分之一的头奖概率。</div>';
    h += '</div>';
    return h;
  }

  function shTolOpts(v) {
    var h = '<option value=""' + (v === '' || v == null ? ' selected' : '') + '>不限</option>';
    for (var i = 0; i <= 6; i++) h += '<option value="' + i + '"' + (String(v) === String(i) ? ' selected' : '') + '>' + i + '</option>';
    return h;
  }

  function kCombs(a, k) {
    var res = [];
    (function rec(start, cur) {
      if (cur.length === k) { res.push(cur.slice()); return; }
      for (var i = start; i <= a.length - (k - cur.length); i++) { cur.push(a[i]); rec(i + 1, cur); cur.pop(); }
    })(0, []);
    return res;
  }

  // ============================================ 助选工具：历史跟随
  function viewFollow() {
    var idx = state.followIdx;
    if (idx < 0 || idx >= D.all.length) idx = Math.max(0, D.all.length - 2);
    var d = D.all[idx], reds = d[2];

    var h = '<div class="card"><div class="card-h"><h3>选一期看跟随</h3><span class="sub">近 ' + D.meta.total + ' 期可查</span></div>' +
      '<div class="chips">';
    D.all.slice(-6).reverse().forEach(function (x, k) {
      var gi = D.all.length - 1 - k;
      h += '<button class="chip' + (gi === idx ? ' on' : '') + '" onclick="FOLLOW(' + gi + ')">' + x[0] + '</button>';
    });
    h += '</div></div>';

    h += '<div class="card"><div class="card-h"><h3>' + d[0] + ' 期</h3><span class="sub">' + d[1] + ' ' + weekOf(d[1]) + '</span></div>' +
      '<div class="pool">' + reds.map(function (n) { return ball(n, false, 'sm'); }).join('') +
      '<span class="bl" style="display:inline-block;width:1px;height:20px;background:var(--line2);margin:0 3px;vertical-align:middle"></span>' +
      ball(d[3], true, 'sm') + '</div></div>';

    // 之后 5 期
    var rep = 0;
    h += '<div class="sec-title">后续 5 期 · 重复号已标红圈</div>';
    if (!D.all[idx + 1]) {
      h += '<div class="card" style="text-align:center;color:var(--dim);padding:22px 14px">这是最新一期，后面还没开奖——换一期看跟随</div>';
    } else {
      h += '<div class="card" style="padding:10px 12px">';
      for (var k = 1; k <= 5; k++) {
        var nx = D.all[idx + k];
        if (!nx) break;
        var hits = nx[2].filter(function (n) { return reds.indexOf(n) >= 0; });
        if (k === 1) rep = hits.length;
        h += '<div class="rrow"' + (k === 5 || !D.all[idx + k + 1] ? ' style="border-bottom:0"' : '') + '>' +
          '<span class="mono ri">' + nx[0] + '</span>' +
          '<div class="rb">' + nx[2].map(function (n) {
            return '<span class="' + (reds.indexOf(n) >= 0 ? 'ring' : '') + '">' + ball(n, false, 'xs') + '</span>';
          }).join('') + ball(nx[3], true, 'xs') + '</div>' +
          '<span class="mono" style="font-size:calc(10px * var(--fss));color:var(--dim2);flex:0 0 30px;text-align:right">' + hits.length + '/' + nx[2].length + '</span></div>';
      }
      h += '</div>';
    }

    // 重号统计
    var p2 = D.all[idx + 1], p3 = D.all[idx + 2];
    var in2 = 0, in3 = 0;
    if (p2) reds.forEach(function (n) { if (p2[2].indexOf(n) >= 0) in2++; });
    if (p3) reds.forEach(function (n) { if (p3[2].indexOf(n) >= 0 || (p2 && p2[2].indexOf(n) >= 0)) in3++; });
    h += '<div class="stats" style="margin-bottom:10px">' +
      '<div class="stat"><i class="red">' + rep + '</i><s>下期重号</s></div>' +
      '<div class="stat"><i>' + in2 + '</i><s>两期内重现</s></div>' +
      '<div class="stat"><i>' + in3 + '</i><s>三期内重现</s></div>' +
      '</div>';

    // 每个球的跟随率
    var tot = 0, nxt = 0;
    D.all.forEach(function (x, i) {
      var y = D.all[i + 1];
      if (!y) return;
      reds.forEach(function (n) {
        if (x[2].indexOf(n) >= 0) {
          tot++;
          if (y[2].indexOf(n) >= 0) nxt++;
        }
      });
    });
    h += '<div class="card"><div class="card-h"><h3>这 6 个号的跟随率</h3><span class="sub">出现后下一期再现</span></div>';
    reds.forEach(function (n) {
      var t = 0, y = 0;
      D.all.forEach(function (x, i) {
        var z = D.all[i + 1];
        if (!z) return;
        if (x[2].indexOf(n) >= 0) { t++; if (z[2].indexOf(n) >= 0) y++; }
      });
      h += '<div class="bar-row"><span class="bar-l">' + pad(n) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + Math.max(2, (t ? y / t : 0) * 100) + '%"></div></div>' +
        '<span class="bar-v' + ((t ? y / t : 0) > .22 ? ' hi' : '') + '">' + (t ? pct(y / t) : '—') + '</span></div>';
    });
    h += '<div class="legend"><span>全体红球平均 18.2%</span><span>' + reds.map(function (n) { return pad(n); }).join(' ') + '</span></div>' +
      '<div class="hint" style="margin-top:7px">共 ' + comma(tot) + ' 次出现、' + comma(nxt) + ' 次下期再现。跟随率高低只是历史惯性，下一期没有记忆。</div></div>';
    return h;
  }

  // ============================================ 助选工具：选号分布
  function heatGrid(nums, freqs, cols) {
    var mx = Math.max.apply(null, freqs), mn = Math.min.apply(null, freqs);
    var h = '<div class="wgrid" style="grid-template-columns:repeat(' + cols + ',1fr)">';
    nums.forEach(function (n, i) {
      var r = mx === mn ? .5 : (freqs[i] - mn) / (mx - mn);
      var a = .05 + r * .5;
      h += '<div class="wcell" style="background:rgba(229,72,77,' + a.toFixed(2) + ');color:' + (r > .62 ? '#fff' : 'var(--txt)') + '">' +
        pad(n) + '<i>' + freqs[i] + '</i></div>';
    });
    return h + '</div>';
  }

  function viewSelDist() {
    var st = D.stats, total = st.total;
    var zoneTop = Object.keys(st.zonePat).sort(function (a, b) { return st.zonePat[b] - st.zonePat[a]; }).slice(0, 8);

    var h = '<div class="card"><div class="card-h"><h3>三区比分布</h3><span class="sub">1-11 / 12-22 / 23-33</span></div>';
    zoneTop.forEach(function (k) { h += barRow(k, st.zonePat[k], total, false); });
    h += '<div class="hint" style="margin-top:8px">全 ' + total + ' 期，只列前 8 种形态。</div></div>';

    var rn = [], rf = [];
    for (var i = 0; i < 33; i++) { rn.push(i + 1); rf.push(st.freq[i]); }
    h += '<div class="card"><div class="card-h"><h3>红球单号频次</h3><span class="sub">全 ' + total + ' 期</span></div>' +
      heatGrid(rn, rf, 11) +
      '<div class="hint" style="margin-top:9px">每期 6 个红球，理论上每号应出现 ' + (total * 6 / 33).toFixed(0) + ' 次左右，颜色越深偏离均值越多。</div></card>';

    var bn = [], bf = [];
    for (var j = 0; j < 16; j++) { bn.push(j + 1); bf.push(st.bfreq[j]); }
    var small = 0, big = 0;
    for (var k = 1; k <= 16; k++) { if (k <= 8) small += st.bfreq[k - 1]; else big += st.bfreq[k - 1]; }
    h += '<div class="card"><div class="card-h"><h3>蓝球分布</h3><span class="sub">1-8 / 9-16</span></div>' +
      heatGrid(bn, bf, 8) +
      '<div class="chips" style="margin-top:10px">' +
      '<span class="chip blue">小号 1-8 ' + pct(small / total) + '</span>' +
      '<span class="chip blue">大号 9-16 ' + pct(big / total) + '</span>' +
      '<span class="chip">理论各 50%</span></div></div>';
    return h;
  }

  // ============================================ 助选工具：旋转矩阵
  function wheelPool(n) {
    var cnt = {};
    ((D.txt.notesTable) || []).forEach(function (r) {
      (r.reds || []).forEach(function (x) { cnt[x] = (cnt[x] || 0) + 1; });
    });
    var keys = Object.keys(cnt).map(Number);
    for (var i = 1; i <= 33; i++) if (keys.indexOf(i) < 0) keys.push(i);
    keys.sort(function (a, b) { return (cnt[b] || 0) - (cnt[a] || 0) || a - b; });
    return keys.slice(0, n).sort(function (a, b) { return a - b; });
  }

  function wheelSolve(pool) {
    var combos = kCombs(pool, 6);
    var targets = kCombs(pool, 4);
    var tMap = {};
    targets.forEach(function (t, i) { tMap[t.join(',')] = i; });
    var cand = combos.map(function (c) {
      var ids = [];
      kCombs(c, 4).forEach(function (t) {
        var id = tMap[t.join(',')];
        if (id !== undefined) ids.push(id);
      });
      return { c: c, ids: ids, used: 0 };
    });
    var covered = new Array(targets.length);
    var left = targets.length, out = [];
    while (left > 0) {
      var bi = -1, bg = 0;
      for (var i = 0; i < cand.length; i++) {
        if (cand[i].used) continue;
        var g = 0;
        for (var j = 0; j < cand[i].ids.length; j++) if (!covered[cand[i].ids[j]]) g++;
        if (g > bg) { bg = g; bi = i; }
      }
      if (bi < 0) break;
      cand[bi].used = 1;
      out.push(cand[bi].c);
      for (var q = 0; q < cand[bi].ids.length; q++) {
        var id2 = cand[bi].ids[q];
        if (!covered[id2]) { covered[id2] = 1; left--; }
      }
    }
    return { pool: pool, notes: out, targets: targets.length, all: left === 0, combos: combos.length };
  }

  function viewWheel() {
    if (!state.wheelRes) state.wheelRes = wheelSolve(wheelPool(state.wheelN));
    var r = state.wheelRes;

    var h = '<div class="card"><div class="card-h"><h3>号码池</h3><span class="sub">按本期 10 注里出现次数排</span></div>' +
      '<div class="pool">' + r.pool.map(function (n) { return ball(n, false, 'xs'); }).join('') + '</div>' +
      '<div class="chips" style="margin-top:10px">' +
      [8, 10, 12].map(function (n) {
        return '<button class="chip' + (state.wheelN === n ? ' on' : '') + '" onclick="WPOOL(' + n + ')">池 ' + n + ' 个</button>';
      }).join('') + '</div>' +
      '<div class="hint" style="margin-top:9px">池 ' + r.pool.length + ' 个号的全部 6 号组合是 C(' + r.pool.length + ',6)= ' + comma(r.combos) +
      ' 注，矩阵把注数压到能保底线的最小集合。</div></div>';

    h += '<div class="stats" style="margin-bottom:10px">' +
      '<div class="stat"><i class="red">' + r.notes.length + '</i><s>矩阵注数</s></div>' +
      '<div class="stat"><i>' + comma(r.targets) + '</i><s>需覆盖四元组</s></div>' +
      '<div class="stat"><i>' + (r.all ? '全中' : '未全') + '</i><s>覆盖校验</s></div>' +
      '</div>';

    h += '<div class="card"><div class="card-h"><h3>保证什么</h3></div>' +
      '<div class="hint" style="line-height:1.85">开奖的 6 个红球里，只要有 <b>任意 4 个</b>落在上面 ' + r.pool.length +
      ' 个号里，这 ' + r.notes.length + ' 注中就<b>一定有 1 注把这 4 个全含住</b>（也就是至少中 4 红）。<br>' +
      '校验方式：把池里所有 C(' + r.pool.length + ',4)= ' + r.targets + ' 个四元组逐个比对，' +
      (r.all ? '全部被覆盖，无一遗漏。' : '存在未覆盖项，矩阵不完整。') + '</div></div>';

    h += '<div class="sec-title">矩阵 ' + r.notes.length + ' 注</div><div class="card" style="padding:8px 10px;max-height:360px;overflow:auto">';
    r.notes.forEach(function (c, i) {
      h += '<div class="note"><div class="idx">' + pad(i + 1) + '</div>' +
        '<div class="bwrap">' + c.map(function (n) { return ball(n, false, 'xs'); }).join('') + '</div>' +
        '<div class="mono" style="font-size:calc(10px * var(--fss));color:var(--dim2);flex:0 0 56px;text-align:right">和 ' + c.reduce(function (a, b) { return a + b; }, 0) + '</div></div>';
    });
    h += '</div>';
    h += '<div class="hint" style="padding:0 4px">矩阵只解决"注数太多"这个问题，不提高中奖概率：注数少了，覆盖的面也窄了。池里没进 4 个号时，这套矩阵一注都中不到 4 红。</div>';
    return h;
  }

  // ============================================ 数字彩会员（权益说明，无付费）
  // 近 N 期模拟战绩：每期固定 5 注（热号 / 冷号 / 上期重号 / 三区均衡 / 遗漏热号），逐期回看
  function formBacktest(n) {
    var A = (D && D.all) || [];
    if (A.length < 12) return null;
    n = Math.max(5, Math.min(n || 20, A.length - 10));
    var res = { n: 0, bets: 0, hit: 0, lv: 0, rHit: 0, avgR: 0, rate: 0 };
    var all33 = [], all16 = [], b;
    for (b = 1; b <= 33; b++) all33.push(b);
    for (b = 1; b <= 16; b++) all16.push(b);
    for (var i = A.length - n; i < A.length; i++) {
      var win = A[i], prev = A.slice(i - 10, i), rf = {}, bf = {};
      prev.forEach(function (x) {
        x[2].forEach(function (r) { rf[r] = (rf[r] || 0) + 1; });
        bf[x[3]] = (bf[x[3]] || 0) + 1;
      });
      var pw = A[i - 1] || win;
      var hot = all33.slice().sort(function (a, b2) { return (rf[b2] || 0) - (rf[a] || 0) || a - b2; }).slice(0, 6);
      var cold = all33.slice().sort(function (a, b2) { return (rf[a] || 0) - (rf[b2] || 0) || a - b2; }).slice(0, 6);
      var zone = [];
      [[1, 11], [12, 22], [23, 33]].forEach(function (rg) {
        var zs = [];
        for (var z = rg[0]; z <= rg[1]; z++) zs.push(z);
        zone = zone.concat(zs.sort(function (a, b2) { return (rf[b2] || 0) - (rf[a] || 0) || a - b2; }).slice(0, 2));
      });
      var missrow = all33.filter(function (x) { return pw[2].indexOf(x) < 0; })
        .sort(function (a, b2) { return (rf[b2] || 0) - (rf[a] || 0) || a - b2; }).slice(0, 6);
      var bhot = all16.slice().sort(function (a, b2) { return (bf[b2] || 0) - (bf[a] || 0) || a - b2; });
      var bcold = all16.slice().sort(function (a, b2) { return (bf[a] || 0) - (bf[b2] || 0) || a - b2; });
      var nb = all16.filter(function (x) { return x !== pw[3]; })
        .sort(function (a, b2) { return (bf[b2] || 0) - (bf[a] || 0) || a - b2; })[0];
      var bets = [[hot, bhot[0]], [cold, bcold[0]], [pw[2], pw[3]], [zone, bcold[7]], [missrow, nb]];
      bets.forEach(function (bt) {
        var r = 0;
        bt[0].forEach(function (x) { if (win[2].indexOf(x) >= 0) r++; });
        var lv = tkPrize(r, win[3] === bt[1]);
        res.bets++; res.rHit += r;
        if (lv > 0) { res.hit++; if (!res.lv || lv < res.lv) res.lv = lv; }
      });
      res.n++;
    }
    res.avgR = res.rHit / res.bets;
    res.rate = res.bets ? (res.hit / res.bets * 100) : 0;
    return res;
  }

  // ------------------------------------------------ 昵称 / 专属客服（v700）
  function myNick() {
    var v = '';
    try { v = localStorage.getItem('ssq_nick') || ''; } catch (e) { }
    return v || ((window.ACC_INFO && window.ACC_INFO()) ? (window.ACC_INFO() || {}).name || '' : '');
  }
  function nickQuota(tier) {
    // 返回 {used, month, at, left}：VIP 每月 1 次，SVIP 不限
    var acc = (window.ACC_INFO ? (window.ACC_INFO() || {}) : {});
    var now = new Date();
    var ym = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2);
    var used = tier === 1 && String(acc.nickMonth || '') === ym;
    return { used: used, ym: ym, at: String(acc.nickAt || ''), left: tier === 1 ? (used ? 0 : 1) : -1 };
  }
  function viewNick() {
    var cur = myNick(), tier = Number(((window.GROW_INFO && window.GROW_INFO()) || {}).vip || 0) || (vipActive() ? 1 : 0);
    var q = nickQuota(tier);
    var quota = tier >= 2 ? 'SVIP 不限次' : (tier === 1 ? ('VIP 每月 1 次 · ' + (q.used ? '本月已用完' : '本月还可改 1 次')) : 'VIP 每月 1 次');
    var h = '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>修改昵称</h3><span class="sub">' + quota + '</span></div>' +
      '<div class="hint" style="line-height:1.85">昵称只影响站内显示，跟账号、会员、记录都不绑定。2–12 个字，不能放手机号和「官方」「客服」这类容易让人误认身份的词。</div>' +
      '<div class="nk-row"><span>当前</span><b>' + (cur ? accEsc(cur) : '未设置') + '</b></div>' +
      '<input id="nkIn" class="nk-in" maxlength="12" placeholder="输入新昵称" value="' + accEsc(state.nickIn || '') + '">' +
      '<div class="diag-act" style="margin-top:10px">' +
      '<button class="btn primary" onclick="NICK_SET()">保存昵称</button>' +
      '</div>' +
      '<div class="hint" style="margin-top:8px">' + (tier >= 2 ? 'SVIP 可随时修改，改完立即生效。'
        : (tier === 1
          ? (q.used ? 'VIP 每月只能改 1 次，本月已经用过了' + (q.at ? '（上次 ' + accEsc(q.at) + '）' : '') + '，下个月 1 日起可以再改；想随时改可以升 SVIP。'
            : 'VIP 每月 1 次，本月还能改 1 次，改完这个月就要等下个月了。')
          : '修改昵称是会员权益，VIP 每月 1 次、SVIP 不限次。')) + '</div>' +
      '</div>';
    return h;
  }
  window.NICK_SET = function () {
    var el = document.getElementById('nkIn');
    var nv = (el ? el.value : (state.nickIn || '')).trim();
    state.nickIn = nv;
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u) { toast('先打开一次前台，让账号落库'); return; }
    if (nv.length < 2) { toast('昵称至少 2 个字'); return; }
    fetch('api/nick/set', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: u, nick: nv })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) { toast((d && d.error) || '修改失败'); return; }
      try { localStorage.setItem('ssq_nick', d.nick); } catch (e) { }
      if (d.tier === 1) {
        try {
          var ac = window.ACC_INFO ? window.ACC_INFO() : null;
          if (ac) {
            var nw = new Date(), p2 = function (n) { return ('0' + n).slice(-2); };
            ac.nickMonth = nw.getFullYear() + '-' + p2(nw.getMonth() + 1);
            ac.nickAt = nw.getFullYear() + '-' + p2(nw.getMonth() + 1) + '-' + p2(nw.getDate()) +
              ' ' + p2(nw.getHours()) + ':' + p2(nw.getMinutes());
            accSave(ac);
          }
        } catch (e) { }
      }
      try { window.EV && window.EV('nick_set'); } catch (e) { }
      toast('昵称已改为「' + d.nick + '」');
      state.tab = 'mine'; state.tool = ''; render(); window.scrollTo({ top: 0 });
    }).catch(function () { toast('网络不通，稍后再试'); });
  };

  var KF_CATS = ['会员与订单', '卡密与兑换', '图表与工具', '数据与开奖', '其他问题'];
  var KF_FAQ = [
    ['会员开通后没到账', '卡密兑换成功但权益没变？先下拉刷新一次；仍不到账把卡密后 6 位发给我们，查到账时间。'],
    ['卡密显示已使用', '一张卡密只能兑换一次，换设备再兑换会提示已使用。会员跟着账号走，不用重新兑。'],
    ['图表额度每天几次', '免费区按成长等级：Lv1 每天 3 张、Lv2 5 张、Lv3 起不限；会员图表全开不限次。开奖日额度翻倍。'],
    ['积分能提现吗', '不能。积分只能兑会员天数，不是现金，也不能转让或折现。']
  ];
  // 常见问题：读 config.help.faq（后台「帮助问答」页），缺项回落上面 4 条默认
  function kfFaq() {
    var l = (CFG && CFG.help && Array.isArray(CFG.help.faq)) ? CFG.help.faq : null;
    if (!l || !l.length) return KF_FAQ;
    var out = [];
    l.forEach(function (x) {
      if (!x || x.on === false) return;
      var q = String(x.q == null ? '' : x.q).trim().slice(0, 30);
      var t = String(x.a == null ? '' : x.a).trim().slice(0, 120);
      if (q) out.push([q, t]);
    });
    return out.length ? out : KF_FAQ;
  }
  var TK_STC = { '待处理': 'w', '处理中': 'd', '已回复': 'r', '已关闭': 's' };
  var TK_STT = { '待处理': '排队处理中', '处理中': '客服正在处理', '已回复': '客服已回复', '已关闭': '记录已关闭' };
  var KF_M = { at: 0, rows: null, busy: false };
  function kfMine(cb) {
    var now = Date.now();
    if (KF_M.at && now - KF_M.at < 20000) { if (cb) cb(); return; }
    if (KF_M.busy) return;
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u) { KF_M = { at: now, rows: [], busy: false }; if (cb) cb(); return; }
    KF_M.busy = true;
    fetch('api/kf/mine?uid=' + encodeURIComponent(u)).then(function (r) { return r.json(); }).then(function (d) {
      KF_M = { at: Date.now(), rows: (d && d.ok) ? (d.rows || []) : [], busy: false };
      if (cb) cb();
    }).catch(function () { KF_M.busy = false; if (cb) cb(); });
  }
  function paintKfEntry() {
    var rows = KF_M.rows || [];
    var wait = 0;
    rows.forEach(function (r) { if (r.state === '待处理' || r.state === '处理中') wait++; });
    var n = document.getElementById('kfEntN');
    if (n) {
      // 双卡副标题：有记录才换成状态，否则保留说明文案
      n.textContent = wait ? ('待处理 ' + wait + ' 条 ›')
        : (rows.length ? (rows.length + ' 条 · 已处理 ›') : '留言提问 · 看进度与回复');
      n.style.color = wait ? '#e5484d' : '';
    }
    var d = document.getElementById('kfEntDot');
    if (d) d.style.display = wait ? 'inline-block' : 'none';
  }
  window.TK_OPEN = function () { state.tab = 'tools'; state.tool = 'tklist'; state.tkRows = null; KF_M.at = 0; render(); window.scrollTo({ top: 0 }); };
  window.TK_RELOAD = function () { state.tkRows = null; render(); };
  function TK_LOAD() {
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u) { state.tkRows = { ok: true, rows: [] }; render(); return; }
    fetch('api/kf/mine?uid=' + encodeURIComponent(u)).then(function (r) { return r.json(); }).then(function (d) {
      state.tkRows = (d && d.ok) ? d : { ok: false, rows: [] };
      if (state.tool === 'tklist') render();
    }).catch(function () {
      state.tkRows = { ok: false, rows: [] };
      if (state.tool === 'tklist') render();
    });
  }
  function viewTkList() {
    var d = state.tkRows;
    if (d === null) {
      setTimeout(function () { if (state.tool === 'tklist' && state.tkRows === null) TK_LOAD(); }, 0);
      return '<div class="card" style="padding:26px 16px;text-align:center"><div class="tkc-nil">正在读取你的记录…</div></div>';
    }
    if (!d.ok) {
      return '<div class="card" style="padding:20px 16px;text-align:center"><div class="tkc-nil">网络不通，读不到记录</div>' +
        '<div class="diag-act" style="margin-top:12px"><button class="btn" onclick="TK_RELOAD()">重试</button></div></div>';
    }
    var rows = d.rows || [];
    if (!rows.length) {
      return '<div class="card" style="padding:26px 16px;text-align:center">' +
        '<div class="tkc-nil">还没有互动记录</div>' +
        '<div class="hint" style="margin-top:6px">会员与订单、卡密、图表、数据问题都能留言，工作日 24 小时内回复。</div>' +
        '<div class="diag-act" style="margin-top:12px"><button class="btn primary" onclick="GO(\'kf\')">去留言</button></div></div>';
    }
    var wait = 0;
    rows.forEach(function (r) { if (r.state === '待处理' || r.state === '处理中') wait++; });
    var h = '<div class="card tkc-bar">' +
      '<div class="tkc-i"><b>' + rows.length + '</b><s>共提交</s></div>' +
      '<div class="tkc-i"><b>' + wait + '</b><s>处理中</s></div>' +
      '<div class="tkc-i"><b>' + (rows.length - wait) + '</b><s>已有结果</s></div>' +
      '<button class="btn tkc-ref" onclick="TK_RELOAD()">刷新</button></div>';
    rows.forEach(function (r) {
      var st = r.state || '待处理';
      var cls = TK_STC[st] || 's';
      h += '<div class="card tkc-row" style="padding:14px">' +
        '<div class="tkc-head"><b>' + accEsc(r.cat || '问题') + '</b><i class="tkc-bdg ' + cls + '">' + accEsc(st) + '</i></div>' +
        '<div class="tkc-txt">' + accEsc(r.text || '') + '</div>' +
        '<div class="tkc-meta">' + accEsc(r.at || '') + ' · 编号 ' + accEsc(String(r.no || '').slice(-6)) + '</div>';
      if (r.reply) {
        h += '<div class="tkc-rep"><s>客服回复' + (r.replyAt ? ' · ' + accEsc(r.replyAt) : '') + '</s><p>' + accEsc(r.reply) + '</p></div>';
      } else {
        h += '<div class="tkc-wait">' + (TK_STT[st] || '处理中') + '</div>';
      }
      h += '</div>';
    });
    h += '<div class="hint" style="padding:2px 4px 8px">只显示本机账号的互动记录，最多最近 20 条。有新回复点「刷新」即可。</div>';
    return h;
  }
  function viewKf() {
    var tier = Number(((window.GROW_INFO && window.GROW_INFO()) || {}).vip || 0) || (vipActive() ? 1 : 0);
    var h = '<div class="card kf-tkin" style="padding:14px;cursor:pointer" onclick="TK_OPEN()">' +
      '<div class="kf-tkin-h"><b>互动记录</b><i>›</i></div>' +
      '<s>看处理进度、客服回复与历史记录</s></div>' +
      '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>专属客服</h3><span class="sub">' + (tier >= 2 ? 'SVIP 优先' : '会员可用') + '</span></div>' +
      '<div class="kf-top"><i>人</i><div><b>' + (tier >= 2 ? 'SVIP 专属通道' : '会员客服通道') + '</b>' +
      '<s>' + (tier >= 2 ? '提交后 30 分钟内优先处理' : '工作日 24 小时内回复') + '</s></div></div>' +
      '<div class="hint" style="line-height:1.85;margin-top:8px">留言会带着你的账号、等级、会员到期日一起送过来，不用再重复说明。每天最多提交 3 条。</div>' +
      '</div>';
    h += '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>提交留言</h3><span class="sub">工作日回复</span></div>' +
      '<div class="kf-cats">' + KF_CATS.map(function (c) {
        return '<button class="kf-cat' + (state.kfCat === c ? ' on' : '') + '" onclick="KF_CAT(\'' + c + '\')">' + c + '</button>';
      }).join('') + '</div>' +
      '<textarea id="kfMsg" class="kf-ta" maxlength="300" placeholder="说清楚遇到什么、在哪个页面、什么时候">' +
      accEsc(state.kfMsg || '') + '</textarea>' +
      '<div class="diag-act" style="margin-top:10px">' +
      '<button class="btn primary" onclick="KF_SEND()">提交留言</button>' +
      '</div>';
    if (state.kfNo) {
      h += '<div class="kf-no">已提交 · 编号 <b>' + accEsc(state.kfNo) + '</b><s>客服回复可在「互动记录」查看</s>' +
        '<div style="margin-top:8px"><button class="btn" onclick="TK_OPEN()">查看互动记录 ›</button></div></div>';
    }
    h += '<div class="hint" style="margin-top:8px">不要在这里发卡密全文、手机号、身份证号。</div>' +
      '</div>';
    h += '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>常见问题</h3><span class="sub">先看这里更快</span></div>' +
      '<div class="kf-faq">' + kfFaq().map(function (q) {
        return '<div class="kf-q"><b>' + accEsc(q[0]) + '</b><p>' + accEsc(q[1]) + '</p></div>';
      }).join('') + '</div></div>';
    return h;
  }
  window.KF_CAT = function (c) { state.kfCat = c; render(); };
  window.KF_SEND = function () {
    var el = document.getElementById('kfMsg');
    var mv = (el ? el.value : (state.kfMsg || '')).trim();
    state.kfMsg = mv;
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u) { toast('先打开一次前台，让账号落库'); return; }
    if (mv.length < 5) { toast('把问题写详细点（至少 5 个字）'); return; }
    fetch('api/kf/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: u, cat: state.kfCat, text: mv })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) { toast((d && d.error) || '提交失败'); return; }
      state.kfNo = d.no; state.kfMsg = ''; state.tkRows = null;
      try { window.EV && window.EV('kf_ticket'); } catch (e) { }
      toast('已提交，' + d.wait);
      render();
    }).catch(function () { toast('网络不通，稍后再试'); });
  };

  // ------------------------------------------------ 积分（v699）
  var PTS_SKU_DEF = [
    { k: 'd3', cost: 300, days: 3, t: '3 天会员' },
    { k: 'd10', cost: 900, days: 10, t: '10 天会员' },
    { k: 'd30', cost: 2400, days: 30, t: '30 天会员' }
  ];
  var PTS_ACT_DEF = { star_view: '看彩迷推荐', star_fav: '收藏一套方案', star_share: '分享一套方案', dan_gen: '生成绕胆图' };
  function ptsConf() {
    var p = (typeof CFG !== 'undefined' && CFG && CFG.pts && typeof CFG.pts === 'object') ? CFG.pts : {};
    return p || {};
  }
  function ptsSku() {
    var p = ptsConf(), out = [];
    if (p.skus && p.skus.length) {
      p.skus.slice(0, 3).forEach(function (row) {
        var b = null;
        PTS_SKU_DEF.forEach(function (x) { if (x.k === row.k) b = x; });
        if (!b) return;
        out.push({ k: b.k, cost: Number(row.cost) > 0 ? Number(row.cost) : b.cost,
                  days: Number(row.days) > 0 ? Number(row.days) : b.days, t: row.t || b.t });
      });
    }
    if (!out.length) out = PTS_SKU_DEF.slice();
    return out.map(function (x) {
      return { k: x.k, cost: x.cost, days: x.days, t: x.t, s: '¥' + (x.cost / 100) + ' 等值' };
    });
  }
  function ptsCap() {
    var v = Number(ptsConf().cap);
    return v > 0 ? v : 200;
  }
  function ptsMaxDay() {
    var r = ptsConf().rules || {}, sum = 0;
    Object.keys(r).forEach(function (k) {
      var g = Number(r[k] && r[k].g || 0), n = Number(r[k] && r[k].n || 0);
      if (g > 0 && n > 0) sum += g * n;
    });
    if (!sum) sum = 39;
    return Math.min(sum, ptsCap());
  }
  function ptsActName(a) {
    var r = ptsConf().rules || {};
    if (r[a] && r[a].t) return r[a].t;
    if (PTS_ACT_DEF[a]) return PTS_ACT_DEF[a];
    if (String(a).indexOf('post_unlock') === 0) return '解锁帖子号码';
    return String(a).indexOf('redeem_') === 0 ? '兑换会员天数' : a;
  }
  function ptsNum() {
    var v = 0;
    try { v = Number(localStorage.getItem('ssq_pts') || 0) || 0; } catch (e) { }
    return v;
  }
  function ptsToday() {
    var v = 0;
    try { v = Number(localStorage.getItem('ssq_pts_today') || 0) || 0; } catch (e) { }
    return v;
  }
  function ptsAdd(act) {
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u) return;
    fetch('api/pts/add', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: u, act: act }), keepalive: true
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) return;
      try {
        localStorage.setItem('ssq_pts', String(d.pts));
        localStorage.setItem('ssq_pts_today', String(ptsToday() + Number(d.gain || 0)));
      } catch (e) { }
    }).catch(function () { });
  }
  function ptsDailyOnce(flag) {
    var k = 'ssq_p1_' + flag, day = dayKey(), ok = false;
    try { ok = (localStorage.getItem(k) || '') !== day; } catch (e) { ok = true; }
    if (!ok) return false;
    try { localStorage.setItem(k, day); } catch (e) { }
    return true;
  }
  function viewPts() {
    var n = ptsNum(), td = ptsToday();
    var h = '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>我的积分</h3><span class="sub">只换会员，不提现</span></div>' +
      '<div class="pts-hero"><b>' + n + '</b><s>可用积分</s>' +
      '<em>今日已获 ' + td + ' / ' + ptsCap() + '</em></div>' +
      '<div class="pts-rule">积分来自看推荐、收藏方案、生成绕胆图这类使用动作，按次计分，跟中不中奖、买了多少钱没有任何关系。每类动作有每日次数上限，当前全部动作一天最多可得 ' + ptsMaxDay() + ' 分，' + ptsCap() + ' 分是每日总分硬上限。</div>' +
      '</div>';

    h += '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>兑换会员天数</h3><span class="sub">' +
      ((ptsSku()[0] || {}).cost || 300) + ' 分 = ' + ((ptsSku()[0] || {}).days || 3) + ' 天</span></div>' +
      '<div class="pts-sk">';
    ptsSku().forEach(function (s) {
      var ok = n >= s.cost;
      h += '<div class="pksk' + (ok ? '' : ' off') + '"><b>' + s.t + '</b><s>' + s.cost + ' 分 · ' + s.s + '</s>' +
        '<button class="pksb" onclick="PTS_REDEEM(\'' + s.k + '\')"' + (ok ? '' : ' disabled') + '>' +
        (ok ? '兑换' : '还差 ' + (s.cost - n)) + '</button></div>';
    });
    h += '</div>' +
      '<div class="pts-rule">兑换后直接加到会员有效期上，立即生效。会员费现金抵扣要等支付通道上线，现在只能换天数。</div>' +
      '</div>';

    h += '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>积分明细</h3><span class="sub">' +
      ((state.ptsStat && state.ptsStat.n) || 0) + ' 条记录</span></div>';
    var lg = state.ptsLog;
    if (!lg) {
      ptsMe();
      h += '<div class="pts-rule">正在读取…</div>';
    } else if (!lg.length) {
      h += '<div class="pts-rule">还没有记录。去彩迷推荐页看一眼、收藏一套方案，就会有积分。</div>';
    } else {
      h += '<div class="pts-lg">';
      lg.slice(-3).reverse().forEach(function (x) {
        h += ptsRow(x);
      });
      h += '</div>' +
        '<button class="pts-all" onclick="GO(\'ptsd\')">查看全部明细' +
        (lg.length > 3 ? '（共 ' + lg.length + ' 条）' : '') + ' ›</button>';
    }
    h += '</div>';
    h += '<div class="disclaim">积分不是现金，不能提现、不能转让、不能折现，也不构成任何财产权益；平台调整规则会提前 7 天在站内公告。</div>';
    return h;
  }
  function ptsRow(x) {
    var g = Number(x.g || 0);
    return '<div class="pts-r"><div><b>' + ptsActName(x.a) + '</b><s>' + (x.t || '') + '</s></div>' +
      '<em class="' + (g < 0 ? 'dn' : 'up') + '">' + (g > 0 ? '+' : '') + g + '</em></div>';
  }

  // v949 积分明细独立二级页：分档筛选 + 逐日分组 + 累计合计 + 加载更多
  var PTS_F = [
    { k: 'all', t: '全部' }, { k: 'in', t: '获得' }, { k: 'out', t: '消耗' },
    { k: 'unlock', t: '解锁号码' }, { k: 'redeem', t: '兑换会员' }
  ];
  function ptsMatch(x, f) {
    var g = Number(x.g || 0), a = String(x.a || '');
    if (f === 'in') return g > 0;
    if (f === 'out') return g < 0;
    if (f === 'unlock') return a.indexOf('post_unlock') === 0;
    if (f === 'redeem') return a.indexOf('redeem_') === 0;
    return true;
  }
  function viewPtsDetail() {
    var n = ptsNum();
    var st = state.ptsStat || { in: 0, out: 0, n: 0, more: false };
    var max = (CFG.pts && CFG.pts.logMax) || 200;
    var h = '<div class="card" style="padding:14px">' +
      '<div class="pts-hero"><b>' + n + '</b><s>可用积分</s>' +
      '<em>今日已获 ' + ptsToday() + ' / ' + ptsCap() + '</em></div>' +
      '<div class="pts-sum">' +
      '<div><b class="up">+' + st.in + '</b><s>累计获得</s></div><i></i>' +
      '<div><b class="dn">-' + st.out + '</b><s>累计消耗</s></div><i></i>' +
      '<div><b>' + st.n + '</b><s>明细条数</s></div></div></div>';

    var lg = state.ptsLog;
    if (!lg) {
      ptsMe();
      return h + '<div class="card" style="padding:14px"><div class="pts-rule">正在读取…</div></div>';
    }

    // 当前档位的记录（服务端是「旧→新」，这里翻成「新→旧」）
    var rows = lg.filter(function (x) { return ptsMatch(x, state.ptsF); }).slice().reverse();
    var sumIn = 0, sumOut = 0;
    rows.forEach(function (x) {
      var g = Number(x.g || 0);
      if (g > 0) sumIn += g; else sumOut -= g;
    });
    var showN = Math.max(6, Math.min(rows.length, Number(state.ptsN) || 24));

    h += '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>明细</h3><span class="sub">' +
      (state.ptsF === 'all' ? '全部记录' : '已筛选') + '</span></div>' +
      '<div class="pts-f">' + PTS_F.map(function (f) {
        var cnt = lg.filter(function (x) { return ptsMatch(x, f.k); }).length;
        return '<button class="pts-fb' + (state.ptsF === f.k ? ' on' : '') +
          '" onclick="PTS_F_SET(\'' + f.k + '\')">' + f.t + '<i>' + cnt + '</i></button>';
      }).join('') + '</div>' +
      '<div class="pts-fsum">这一档 ' + rows.length + ' 条 · 获得 <b class="up">+' + sumIn +
      '</b> · 消耗 <b class="dn">-' + sumOut + '</b></div>';

    if (!rows.length) {
      h += '<div class="pts-rule">这个分类下还没有记录，换个分类看看。</div></div>';
    } else {
      var lastDay = '';
      h += '<div class="pts-lg">';
      rows.slice(0, showN).forEach(function (x) {
        var d = String(x.t || '').slice(0, 10);
        if (d && d !== lastDay) {
          lastDay = d;
          h += '<div class="pts-day">' + d + '</div>';
        }
        h += ptsRow(x);
      });
      h += '</div>';
      if (rows.length > showN) {
        h += '<button class="pts-more" onclick="PTS_MORE()">展开更多（还有 ' +
          (rows.length - showN) + ' 条）</button>';
      } else if (st.more) {
        h += '<p class="pts-rule">已显示到最早的一条。站内最多保留最近 ' + max + ' 条明细。</p>';
      }
      h += '</div>';
    }
    h += '<div class="disclaim">积分不是现金，不能提现、不能转让、不能折现，也不构成任何财产权益；平台调整规则会提前 7 天在站内公告。</div>';
    return h;
  }
  window.PTS_F_SET = function (k) {
    state.ptsF = k; state.ptsN = 24; render();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
  };
  window.PTS_MORE = function () {
    state.ptsN = (Number(state.ptsN) || 24) + 24; render();
  };

  function ptsMe() {
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u) { state.ptsLog = []; return; }
    fetch('api/pts/me', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: u })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) { state.ptsLog = []; return; }
      state.ptsLog = d.log || [];
      state.ptsStat = d.stat || null;
      try {
        if (d.skus && d.skus.length) {
          CFG.pts = CFG.pts || {};
          CFG.pts.skus = d.skus;
          if (d.cap) CFG.pts.cap = d.cap;
          if (d.rules) CFG.pts.rules = d.rules;
          if (d.logMax) CFG.pts.logMax = d.logMax;
        }
      } catch (e) { }
      if (!d.anon && !d.newdev) {
        try {
          localStorage.setItem('ssq_pts', String(d.pts || 0));
          localStorage.setItem('ssq_pts_today', String(d.today || 0));
        } catch (e) { }
      }
      if (state.tool === 'pts' || state.tool === 'ptsd') render();
    }).catch(function () { state.ptsLog = []; });
  }
  window.PTS_REDEEM = function (k) {
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u) { toast('先打开一次前台，让账号落库'); return; }
    fetch('api/pts/redeem', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: u, sku: k })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) { toast((d && d.error) || '兑换失败'); return; }
      try {
        localStorage.setItem('ssq_pts', String(d.pts));
        localStorage.setItem('tbVipUntil', d.until);
      } catch (e) { }
      state.ptsLog = null;
      try { window.EV && window.EV('pts_redeem', k); } catch (e) { }
      toast('已兑换 ' + d.days + ' 天，会员有效期至 ' + d.until);
      render();
    }).catch(function () { toast('网络不通，稍后再试'); });
  };

  // ------------------------------------------------ 快速查奖（v697）
  var QK_KEY = 'ssq_qk_v1';
  // 每日额度读后台配置（0 = 不限次）；缺项回落 免费 3 / VIP 20 / SVIP 不限
  function qkConf() {
    var c = (CFG && CFG.quick && typeof CFG.quick === 'object') ? CFG.quick : {};
    var n = function (v, d) {
      v = Number(v);
      if (!isFinite(v)) v = d;
      return Math.max(0, Math.min(99, Math.round(v)));
    };
    return { free: n(c.free, 3), vip: n(c.vip, 20), svip: n(c.svip, 0) };
  }
  function qkTier() {
    var gi = (window.GROW_INFO ? window.GROW_INFO() : null) || {};
    return Number(gi.vip || 0) || (vipActive() ? 1 : 0);
  }
  function qkCap() {
    var c = qkConf(), tp = qkTier();
    return tp >= 2 ? c.svip : (tp >= 1 ? c.vip : c.free);
  }
  // 会员页/详情里的文案也按同一份配置算，改额度不用再手改文案
  function qkShortTx() {
    var c = qkConf();
    return c.svip ? ('快速查奖每日 ' + c.svip + ' 次') : '快速查奖不限次';
  }
  function qkRightTx() {
    var c = qkConf();
    return '选一期开奖，填 6 红 1 蓝立刻算出这一注的奖级与固定奖；SVIP ' +
      (c.svip ? ('每日 ' + c.svip + ' 次') : '不限次') +
      '，VIP 每日 ' + c.vip + ' 次，非会员每日 ' + c.free + ' 次。';
  }
  function qkUsed() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(QK_KEY) || 'null'); } catch (e) { }
    if (!o || o.d !== dayKey()) return 0;
    return Number(o.n || 0) || 0;
  }
  function qkAdd() {
    try { localStorage.setItem(QK_KEY, JSON.stringify({ d: dayKey(), n: qkUsed() + 1 })); } catch (e) { }
  }
  function qkWin(code) {
    var A = (D && D.all) || [], i;
    for (i = A.length - 1; i >= 0; i--) if (A[i][0] === code) return A[i];
    return null;
  }
  function viewQuick() {
    var cap = qkCap(), used = qkUsed();
    var list = ((D && D.all) || []).slice(-30).reverse();
    var code = state.qkIssue || (list[0] ? list[0][0] : '');
    var res = state.qkRes;
    var capTx = cap
      ? ('今日已查 ' + used + ' / ' + cap + ' 次' + (qkTier() >= 1 ? '（VIP 每日 ' + cap + ' 次）' : '（非会员每日 ' + cap + ' 次）'))
      : 'SVIP 不限次';
    var h = '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>快速查奖</h3><span class="sub">填一注 · 秒对开奖</span></div>' +
      '<div class="hint" style="line-height:1.85">选一期开奖，把 6 个红球和 1 个蓝球填进来，立刻算出这一注中了几等奖、拿多少固定奖。只比对，不兑奖。</div>' +
      '<div class="tk-issuebar" style="margin-top:12px"><span>开奖期</span>' +
      '<select onchange="QK_ISSUE(this.value)">' +
      list.map(function (d) {
        return '<option value="' + d[0] + '"' + (d[0] === code ? ' selected' : '') + '>' +
          d[0] + '（' + d[1].slice(5).replace('-', '/') + '）</option>';
      }).join('') + '</select></div>' +
      '<input id="qkIn" type="text" inputmode="numeric" autocomplete="off" spellcheck="false" ' +
      'value="' + agEsc(state.qkIn || '') + '" placeholder="02 09 10 21 16 26 05" ' +
      'style="width:100%;height:46px;margin-top:10px;text-align:center;letter-spacing:2px;' +
      'font-family:ui-monospace,Menlo,Consolas,monospace">' +
      '<div class="hint" style="margin-top:6px">6 个红球 + 1 个蓝球，用空格或逗号分开；只填 6 个红球查不了奖级。</div>' +
      '<div class="diag-act" style="margin-top:10px">' +
      '<button class="btn primary" onclick="QK_CHECK()">查这一注</button>' +
      '<button class="btn" onclick="QK_CLR()">清空</button></div>' +
      '<div class="hint" style="margin-top:8px">' + capTx + '</div>' +
      '</div>';

    if (res) {
      var lvTx = ['', '一等奖', '二等奖', '三等奖', '四等奖', '五等奖', '六等奖'][res.lv] || '未中奖';
      var money = res.lv === 1 || res.lv === 2 ? '浮动奖' : (res.lv ? TK_STD[res.lv] + ' 元' : '0 元');
      h += '<div class="card" style="padding:14px">' +
        '<div class="card-h"><h3>' + res.code + ' · 查奖结果</h3><span class="sub">' +
        (res.lv ? '中奖' : '未中奖') + '</span></div>' +
        '<div class="bwrap" style="margin-bottom:10px">' +
        res.r.map(function (n) { return ball(n, false, res.hitSet[n] ? 'xs on' : 'xs'); }).join('') +
        ball(res.b, true, 'xs') + '</div>' +
        '<div class="stats">' +
        '<div class="stat"><i class="red">' + res.hit + '</i><s>红球命中</s></div>' +
        '<div class="stat"><i>' + (res.blue ? '中' : '未中') + '</i><s>蓝球</s></div>' +
        '<div class="stat"><i>' + (res.lv ? '★★★★'.slice(0, 7 - res.lv) : '—') + '</i><s>' + lvTx + '</s></div>' +
        '</div>' +
        '<div class="payline" style="margin-top:10px"><div><b>' + money + '</b><s>' +
        (res.lv >= 3 ? '固定奖，按单注计' : (res.lv ? '一二等奖为浮动奖，以官方公告为准' : '这一注没有中奖')) +
        '</s></div></div>' +
        '<div class="hint" style="margin-top:8px">开奖号：' + res.wr.map(function (x) { return pad2(x); }).join(' ') +
        ' + ' + pad2(res.wb) + '</div>' +
        '</div>';
    }
    h += '<div class="disclaim">查奖结果只做参考，最终以中国福利彩票官方开奖公告与实体票兑奖为准。</div>';
    return h;
  }
  window.QK_ISSUE = function (v) {
    var y = window.scrollY || 0;
    state.qkIssue = v; state.qkRes = null; render();
    try { window.scrollTo(0, y); } catch (e) { }
  };
  window.QK_CLR = function () {
    state.qkIn = ''; state.qkRes = null; render();
  };
  window.QK_CHECK = function () {
    var el = document.getElementById('qkIn');
    var raw = el ? el.value : (state.qkIn || '');
    state.qkIn = raw;
    var nums = String(raw).match(/\d{1,2}/g) || [];
    if (nums.length < 7) { toast('要填 6 个红球 + 1 个蓝球'); return; }
    var r = [], seen = {}, i, v;
    for (i = 0; i < 6; i++) {
      v = Number(nums[i]);
      if (!(v >= 1 && v <= 33)) { toast('红球要在 01–33 之间'); return; }
      if (seen[v]) { toast('红球不能重复'); return; }
      seen[v] = 1; r.push(v);
    }
    var b = Number(nums[6]);
    if (!(b >= 1 && b <= 16)) { toast('蓝球要在 01–16 之间'); return; }
    var cap = qkCap(), used = qkUsed();
    if (cap && used >= cap) {
      try { window.EV && window.EV('gate_block', 'quick'); } catch (e) { }
      toast('今天的快速查奖用完了（' + cap + ' 次）' + (qkTier() >= 1 ? '，SVIP 不限次' : '，开通会员可查更多'));
      state.tab = 'tools'; state.tool = 'member'; render(); window.scrollTo({ top: 0 });
      return;
    }
    var code = state.qkIssue || (((D.all || []).slice(-1)[0] || [])[0] || '');
    var win = qkWin(code);
    if (!win) { toast('没找到这一期的开奖记录'); return; }
    var hitSet = {}, hit = 0;
    r.forEach(function (x) { if (win[2].indexOf(x) >= 0) { hit++; hitSet[x] = 1; } });
    var blue = win[3] === b;
    var lv = tkPrize(hit, blue);
    qkAdd();
    try { window.EV && window.EV('quick_check', lv ? 'lv' + lv : 'none'); } catch (e) { }
    state.qkRes = { code: code, r: r, b: b, hit: hit, hitSet: hitSet, blue: blue, lv: lv, wr: win[2], wb: win[3] };
    render();
    try { window.scrollTo({ top: 120 }); } catch (e) { }
  };

  // ------------------------------------------------ 免单券包（v697）
  function couponList() {
    try {
      var o = JSON.parse(localStorage.getItem('ssq_coupons') || '[]');
      return (o && o.length) ? o : [];
    } catch (e) { return []; }
    return [];
  }
  function couponFresh(c) {
    if (!c || c.used) return false;
    return !c.exp || String(c.exp) >= dayKey();
  }
  function couponCount() {
    var n = 0;
    couponList().forEach(function (c) { if (couponFresh(c)) n++; });
    return n;
  }
  // 免单券规则读后台配置（缺项回落：每月 1 张 · 3 天 · 有效期 30 天）
  function cpnConf() {
    var c = (CFG && CFG.coupon && typeof CFG.coupon === 'object') ? CFG.coupon : {};
    var n = function (v, d) { v = Number(v); return (isFinite(v) && v > 0) ? v : d; };
    return { on: c.on !== false, per: n(c.per, 1), days: n(c.days, 3), exp: n(c.exp, 30) };
  }
  function cpnPer() { return cpnConf().per; }
  function cpnDays() { return cpnConf().days; }
  function cpnExp() { return cpnConf().exp; }
  function cpnS() { return '每月 ' + cpnPer() + ' 张 · ' + cpnDays() + ' 天会员'; }
  function viewCoupon() {
    var cs = couponList().slice().reverse();
    var n = couponCount();
    var h = '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>免单券包</h3><span class="sub">SVIP 每月 ' + cpnPer() + ' 张</span></div>' +
      '<div class="hint" style="line-height:1.85">每个月自动到账 ' + cpnPer() + ' 张「' + cpnDays() + ' 天会员免单券」，有效期 ' + cpnExp() + ' 天。点「立即使用」直接把 ' + cpnDays() + ' 天加到会员有效期上，不用付款、不能提现、不能转让。</div>' +
      '<div class="stats" style="margin-top:10px">' +
      '<div class="stat"><i class="red">' + n + '</i><s>可用张数</s></div>' +
      '<div class="stat"><i>' + cs.length + '</i><s>累计收到</s></div>' +
      '<div class="stat"><i>' + (cs.filter(function (c) { return c.used; }).length) + '</i><s>已使用</s></div>' +
      '</div></div>';
    if (!cs.length) {
      h += '<div class="card" style="text-align:center;color:var(--dim);padding:28px 14px">' +
        '<div style="font-size:26px;opacity:.35;margin-bottom:8px">🎟</div>' +
        '还没有券。SVIP 会员每月会自动到账 ' + cpnPer() + ' 张，开通后下个月月初就能看到。</div>';
      return h;
    }
    h += '<div class="card" style="padding:10px 12px">';
    cs.forEach(function (c) {
      var ok = couponFresh(c);
      var st = c.used ? '已使用' : (ok ? '可立即使用' : '已过期');
      h += '<div class="cpn' + (ok ? '' : ' off') + '">' +
        '<div class="cpn-l"><b>¥</b><i>免单</i><s>' + (c.days || cpnDays()) + ' 天会员</s></div>' +
        '<div class="cpn-m"><span>' + st + '</span><em>有效期至 ' + (c.exp || '—') + '</em></div>' +
        (ok ? '<button class="cpn-b" onclick="COUPON_USE(\'' + c.id + '\')">立即使用</button>'
            : '<span class="cpn-tag">' + st + '</span>') +
        '</div>';
    });
    h += '</div>';
    h += '<div class="disclaim">券只能用于延长本账号会员天数，不可提现、不可转让、不可折现。</div>';
    return h;
  }
  window.COUPON_USE = function (id) {
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u) { toast('先打开一次前台，让账号落库'); return; }
    fetch('api/coupon/use', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: u, id: id })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) { toast((d && d.error) || '使用失败'); return; }
      try { localStorage.setItem('tbVipUntil', d.until); } catch (e) { }
      if (d.coupons) { try { localStorage.setItem('ssq_coupons', JSON.stringify(d.coupons)); } catch (e) { } }
      try { window.EV && window.EV('coupon_use'); } catch (e) { }
      try { send(); } catch (e) { }
      toast('已加 ' + (d.days || cpnDays()) + ' 天，会员有效期至 ' + d.until);
      render();
    }).catch(function () { toast('网络不通，稍后再试'); });
  };

  // ------------------------------------------------ 会员协议（v694）
  function agEsc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function agBody(txt) {
    var rows = String(txt || '').split('\n'), i, s, h = '';
    for (i = 0; i < rows.length; i++) {
      s = rows[i].replace(/\s+$/g, '');
      if (!s) continue;
      if (/^[一二三四五六七八九十]+、/.test(s)) h += '<p class="ag-h">' + agEsc(s) + '</p>';
      else h += '<p>' + agEsc(s) + '</p>';
    }
    return h || '<p class="ag-h">协议内容暂未配置</p><p>请联系客服获取完整条款。</p>';
  }
  function agPartyHtml(pt) {
    pt = pt || {};
    var rows = [];
    if (pt.name) rows.push(['运营主体', pt.name]);
    if (pt.contact) rows.push(['联系方式', pt.contact]);
    if (pt.court) rows.push(['争议管辖', pt.court]);
    if (!rows.length) return '';
    var h = '<div style="margin-top:14px;padding:12px 14px;border-radius:12px;background:#f7f8fb;' +
      'border:1px solid #eceef4;font-size:calc(12px * var(--fss));line-height:1.95;color:#5a6373">' +
      '<div style="font-weight:700;color:#232a36;margin-bottom:5px">服务提供方信息</div>';
    for (var i = 0; i < rows.length; i++) {
      h += '<div style="display:flex;gap:10px"><span style="flex:0 0 64px;color:#98a0ad">' + rows[i][0] +
        '</span><b style="flex:1;font-weight:600;color:#3a4250">' + agEsc(rows[i][1]) + '</b></div>';
    }
    return h + '</div>';
  }
  function viewAgree() {
    var ag = memCfg().agreements || {};
    var doc = state.agreeDoc === 'renew' ? 'renew' : 'service';
    var txt = doc === 'renew' ? ag.renew : ag.service;
    var pt = ag.party || {};
    if (txt && (pt.name || pt.contact || pt.court)) {
      txt = String(txt).replace('运营主体与联系方式以开通页展示为准。',
        '运营主体：' + (pt.name || '—') + '；联系方式：' + (pt.contact || '—') +
        (pt.court ? '；争议由 ' + pt.court + ' 管辖' : '') + '。');
    }
    var dT = new Date(), todayDot = dT.getFullYear() + '.' + ('0' + (dT.getMonth() + 1)).slice(-2) + '.' + ('0' + dT.getDate()).slice(-2);
    var h = '<div class="card" style="padding:16px">' +
      '<div class="card-h"><h3>' + (doc === 'renew' ? '自动续费协议' : '会员服务协议') + '</h3>' +
      '<span class="sub">' + (ag.updated ? '更新 ' + ag.updated + ' · 今日 ' + todayDot : '更新 · 开通当日 ' + todayDot) + '</span></div>' +
      '<div class="chips" style="margin:2px 0 12px">' +
      '<button class="chip' + (doc === 'service' ? ' on' : '') + '" onclick="AG_OPEN(\'service\')">会员服务协议</button>' +
      '<button class="chip' + (doc === 'renew' ? ' on' : '') + '" onclick="AG_OPEN(\'renew\')">自动续费协议</button></div>' +
      '<div class="ag-body">' + agBody(txt) + '</div>' +
      (doc === 'service' ? agPartyHtml(pt) : '') +
      '</div>';
    return h;
  }
  window.AG_OPEN = function (doc) {
    state.tab = 'tools'; state.tool = 'agree';
    state.agreeDoc = doc === 'renew' ? 'renew' : 'service';
    render(); try { window.scrollTo({ top: 0 }); } catch (e) { }
  };
  window.AG_TOG = function (k) {
    var y = window.scrollY || 0;
    if (k === 'svc') state.agSvc = !state.agSvc; else state.agRen = !state.agRen;
    render();
    try { window.scrollTo(0, y); } catch (e) { }
  };
  // 同意留证：随 uid 落库，后台可查
  function agReport(doc) {
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u) return;
    try {
      var ag = memCfg().agreements || {};
      var d0 = new Date(), verNow = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2) + '-' + ('0' + d0.getDate()).slice(-2);
      fetch('api/agree', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: u, doc: doc, ver: ag.updated || ('开通当日 ' + verNow) })
      });
    } catch (e) { }
  }

  // ------------------------------------------------ 绕胆图（SVIP 权益）
  function danCtx() {
    var A = (D && D.all) || [];
    var recent = A.slice(-10);
    var rf = {}, bf = {}, i, j;
    recent.forEach(function (x) {
      x[2].forEach(function (r) { rf[r] = (rf[r] || 0) + 1; });
      bf[x[3]] = (bf[x[3]] || 0) + 1;
    });
    var all33 = [], b16 = [];
    for (i = 1; i <= 33; i++) all33.push(i);
    for (j = 1; j <= 16; j++) b16.push(j);
    return { rf: rf, bf: bf, all33: all33, b16: b16, pw: A[A.length - 1] || null };
  }
  function danOrders(ct) {
    var rf = ct.rf;
    var hot = ct.all33.slice().sort(function (a, b) { return (rf[b] || 0) - (rf[a] || 0) || a - b; });
    var cold = ct.all33.slice().sort(function (a, b) { return (rf[a] || 0) - (rf[b] || 0) || a - b; });
    var last = (ct.pw && ct.pw[2]) || [];
    var miss = ct.all33.filter(function (x) { return last.indexOf(x) < 0; })
      .sort(function (a, b) { return (rf[a] || 0) - (rf[b] || 0) || a - b; });
    return [hot, cold, miss];
  }
  // 每注 = 胆码 + 按顺序补位，凑满 10 注且不重复
  function danNotes(d, n, ct) {
    var k = d.length, need = 6 - k;
    if (k < 1 || need < 1) return [];
    var ords = danOrders(ct);
    var blues = ct.b16.slice().sort(function (a, b) { return (ct.bf[b] || 0) - (ct.bf[a] || 0) || a - b; });
    var res = [], seen = {}, guard = 0, i, ord, rest, off, pick, v, key;
    i = 0;
    while (res.length < n && i < n * 4) {
      ord = ords[i % 3];
      rest = ord.filter(function (x) { return d.indexOf(x) < 0; });
      if (!rest.length) break;
      off = (i * need) % rest.length;
      pick = []; guard = 0;
      while (pick.length < need && guard < rest.length * 2) {
        v = rest[(off + guard) % rest.length];
        if (pick.indexOf(v) < 0) pick.push(v);
        guard++;
      }
      key = pick.slice().sort(function (a, b) { return a - b; }).join('-');
      i++;
      if (!pick.length || seen[key]) continue;
      seen[key] = 1;
      res.push({ r: d.concat(pick).sort(function (a, b) { return a - b; }), b: blues[res.length % 16] });
    }
    return res;
  }
  // 近 N 期：每期拿「当期之前 10 期最热的 kk 个号」当胆，跑 10 注，看最接近的一注命中几个红球
  function danBacktest(n, kk) {
    var A = (D && D.all) || [];
    if (A.length < 12) return null;
    n = Math.max(5, Math.min(n || 10, A.length - 11));
    var total = 0, hit4 = 0, sumBest = 0, maxBest = 0, i, j;
    for (i = A.length - n; i < A.length; i++) {
      var pre = A.slice(Math.max(0, i - 10), i), rf = {};
      pre.forEach(function (x) { x[2].forEach(function (r) { rf[r] = (rf[r] || 0) + 1; }); });
      var all33 = [];
      for (j = 1; j <= 33; j++) all33.push(j);
      var d = all33.slice().sort(function (a, b) { return (rf[b] || 0) - (rf[a] || 0) || a - b; }).slice(0, kk);
      var ns = danNotes(d, 10, { rf: rf, bf: {}, all33: all33, b16: [1], pw: A[i - 1] || null });
      var win = A[i], best = 0;
      ns.forEach(function (x) {
        var r = 0;
        x.r.forEach(function (v) { if (win[2].indexOf(v) >= 0) r++; });
        total++;
        if (r >= 4) hit4++;
        if (r > best) best = r;
      });
      sumBest += best;
      if (best > maxBest) maxBest = best;
    }
    return { n: n, total: total, hit4: hit4, avg: sumBest / n, max: maxBest };
  }
  function viewDan() {
    var ct = danCtx();
    var d = (state.danD || []).slice(0, 5);
    var notes = d.length ? danNotes(d, 10, ct) : [];
    var bt = danBacktest(10, 2);
    var h = '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>绕胆图</h3><span class="sub">胆码必含 · 其余自动配齐</span></div>' +
      '<div class="hint" style="line-height:1.85">先锁 1–5 个「胆」——每一注都必须含这几个号；剩下的位置按热号、冷号、久未出三种思路轮流补，一次凑满 10 注且互不重复。</div>' +
      '<div class="picker" style="margin-top:10px"><div class="ph"><b>选胆（1–5 个）</b><span>已选 ' + d.length + ' / 5</span></div><div class="pgrid">';
    for (var i = 1; i <= 33; i++) {
      h += '<button class="pt' + (d.indexOf(i) >= 0 ? ' sel' : '') + '" onclick="DAN_TOG(' + i + ')">' + pad(i) + '</button>';
    }
    h += '</div></div>';
    h += '<div class="diag-act">' +
      '<button class="btn" onclick="DAN_HOT()">按热号选 2 个胆</button>' +
      '<button class="btn" onclick="DAN_CLR()">清空</button></div>';
    if (bt) {
      h += '<div class="stats" style="margin-top:10px">' +
        '<div class="stat"><i>' + (d.length ? notes.length : 0) + '</i><s>本屏注数</s></div>' +
        '<div class="stat"><i class="red">' + bt.max + '</i><s>近 ' + bt.n + ' 期最高命中（红）</s></div>' +
        '<div class="stat"><i>' + bt.avg.toFixed(1) + '</i><s>平均最接近命中</s></div>' +
        '</div>';
      h += '<div class="hint" style="margin:6px 2px 0">回看口径：每期都用「当期之前 10 期最热的 2 个号」当胆、同样配 10 注，逐期比开奖号码。</div>';
    }
    h += '</div>';

    if (!d.length) {
      h += '<div class="card" style="text-align:center;color:var(--dim);padding:30px 14px">' +
        '<div style="font-size:26px;opacity:.35;margin-bottom:8px">◎</div>先点上面的号选 1–5 个胆，下面就会出 10 注</div>';
      return h;
    }

    h += '<div class="sec-title">这 10 注 · 每注都含 ' + d.map(function (x) { return pad(x); }).join(' / ') + '</div>';
    h += '<div class="card" style="padding:8px 10px">';
    notes.forEach(function (x, ix) {
      h += '<div class="note"><div class="idx">' + pad(ix + 1) + '</div>' +
        '<div class="bwrap">' + x.r.map(function (n) { return ball(n, false, 'xs'); }).join('') +
        ball(x.b, true, 'xs') + '</div>' +
        '<div class="mono" style="font-size:calc(10px * var(--fss));color:var(--dim2);flex:0 0 52px;text-align:right">和 ' +
        x.r.reduce(function (a, b2) { return a + b2; }, 0) + '</div></div>';
    });
    h += '</div>';
    h += '<div class="hint" style="padding:0 4px">胆码锁得越多，注数越集中、覆盖的面也越窄；胆码没中时，这一屏基本全空。绕胆图只改变「怎么分配 10 注」，不提高中奖概率。</div>';
    return h;
  }
  window.DAN_TOG = function (n) {
    var y = window.scrollY || 0;
    state.danD = state.danD || [];
    var i = state.danD.indexOf(n);
    if (i >= 0) state.danD.splice(i, 1);
    else {
      if (state.danD.length >= 5) { toast('最多选 5 个胆'); return; }
      state.danD.push(n);
    }
    state.danD.sort(function (a, b) { return a - b; });
    render();
    try { window.scrollTo(0, y); } catch (e) { }
  };
  window.DAN_CLR = function () {
    var y = window.scrollY || 0;
    state.danD = []; render();
    try { window.scrollTo(0, y); } catch (e) { }
  };
  window.DAN_HOT = function () {
    var ct = danCtx();
    state.danD = ct.all33.slice().sort(function (a, b) { return (ct.rf[b] || 0) - (ct.rf[a] || 0) || a - b; }).slice(0, 2);
    render();
    toast('已选近 10 期最热的 2 个号作胆');
  };

  // ------------------------------------------------ 彩迷推荐（SVIP 权益）
  function starSets() {
    var A = (D && D.all) || [];
    var recent = A.slice(-10), rf = {}, bf = {}, i, j;
    recent.forEach(function (x) {
      x[2].forEach(function (r) { rf[r] = (rf[r] || 0) + 1; });
      bf[x[3]] = (bf[x[3]] || 0) + 1;
    });
    var all33 = [], b16 = [];
    for (i = 1; i <= 33; i++) all33.push(i);
    for (j = 1; j <= 16; j++) b16.push(j);
    var hot = all33.slice().sort(function (a, b) { return (rf[b] || 0) - (rf[a] || 0) || a - b; });
    var cold = all33.slice().sort(function (a, b) { return (rf[a] || 0) - (rf[b] || 0) || a - b; });
    var bhot = b16.slice().sort(function (a, b) { return (bf[b] || 0) - (bf[a] || 0) || a - b; });
    var bcold = b16.slice().sort(function (a, b) { return (bf[a] || 0) - (bf[b] || 0) || a - b; });
    var pw = A[A.length - 1] || null;
    var zone = [];
    [[1, 11], [12, 22], [23, 33]].forEach(function (rg) {
      var zs = [];
      for (var z = rg[0]; z <= rg[1]; z++) zs.push(z);
      zone = zone.concat(zs.sort(function (a, b) { return (rf[b] || 0) - (rf[a] || 0) || a - b; }).slice(1, 3));
    });
    var gap = {}, gi;
    for (gi = A.length - 1; gi >= 0; gi--) {
      A[gi][2].forEach(function (r) { if (gap[r] === undefined) gap[r] = A.length - 1 - gi; });
    }
    // 上期邻号：上期 6 个红球各自的 ±1，去掉上期原号，不够 6 个用遗漏最久的补
    var adj = [], adjSeen = {};
    if (pw) {
      pw[2].forEach(function (x) {
        [x - 1, x + 1].forEach(function (v) {
          if (v >= 1 && v <= 33 && pw[2].indexOf(v) < 0 && !adjSeen[v]) { adjSeen[v] = 1; adj.push(v); }
        });
      });
    }
    if (adj.length < 6) {
      all33.slice().sort(function (a, b) { return (gap[b] || 0) - (gap[a] || 0) || a - b; }).forEach(function (v) {
        if (adj.length < 6 && adj.indexOf(v) < 0) adj.push(v);
      });
    }
    var miss6 = adj.sort(function (a, b) { return a - b; }).slice(0, 6);
    var nb = pw ? b16.filter(function (x) { return x !== pw[3]; })
      .sort(function (a, b) { return (bf[b] || 0) - (bf[a] || 0) || a - b; })[0] : bhot[0];
    return [
      { n: '热号延续', why: '近 10 期出现最多的 6 个，追当前热度', r: hot.slice(0, 6), b: bhot[0] },
      { n: '冷号回补', why: '近 10 期最冷的 6 个，等一轮回补', r: cold.slice(0, 6), b: bcold[0] },
      { n: '上期重号', why: '直接沿用上期 6 红 1 蓝，看连开', r: pw ? pw[2].slice() : hot.slice(0, 6), b: pw ? pw[3] : bhot[0] },
      { n: '三区均衡', why: '每区各取 2 个次热号，避开扎堆', r: zone.slice(0, 6), b: bcold[7] || bcold[0] },
      { n: '上期邻号', why: '上期 6 个红球的 ±1 邻号，避开原号', r: miss6, b: nb }
    ];
  }
  function viewStar() {
    var sets = starSets();
    if (ptsDailyOnce('star_view')) ptsAdd('star_view');
    var bt = null;
    try { bt = formBacktest(20); } catch (e) { bt = null; }
    var h = '<div class="card" style="padding:14px">' +
      '<div class="card-h"><h3>彩迷推荐</h3><span class="sub">本期 5 套 · 每期重算</span></div>' +
      '<div class="hint" style="line-height:1.85">5 套思路各出一注，覆盖追热、回补、连开、均衡、邻号五种打法。号码全部由最近 10 期开出记录算出，不是人拍的。</div>';
    if (bt) {
      h += '<div class="stats" style="margin-top:10px">' +
        '<div class="stat"><i>' + bt.bets + '</i><s>近 20 期总注数</s></div>' +
        '<div class="stat"><i class="red">' + bt.hit + '</i><s>中奖注数</s></div>' +
        '<div class="stat"><i>' + bt.rate.toFixed(1) + '%</i><s>中奖率</s></div>' +
        '</div>' +
        '<div class="hint" style="margin:8px 2px 0">回看口径：5 套 × 近 20 期，共 ' + bt.bets +
        ' 注逐期比对，平均每注命中 ' + bt.avgR.toFixed(2) + ' 个红球。</div>';
    }
    h += '</div>';

    h += '<div class="card" style="padding:4px 12px 8px">';
    sets.forEach(function (s, i) {
      h += '<div class="star-it"><div class="star-nm">' + s.n + '</div>' +
        '<div class="star-bs">' + s.r.map(function (n) { return ball(n, false, 'xs'); }).join('') +
        ball(s.b, true, 'xs') + '</div>' +
        '<button class="star-go" onclick="STAR_DIAG(' + i + ')">诊断</button>' +
        '<button class="star-fv' + (starFaved(i) ? ' on' : '') + '" onclick="STAR_FAV(' + i + ')">' +
        (starFaved(i) ? '已收藏' : '收藏 +2') + '</button></div>' +
        '<div class="star-why">' + s.why + '</div>';
    });
    h += '</div>';
    h += '<div class="hint" style="padding:0 4px">上期：' + (D.all && D.all.length ? D.all[D.all.length - 1][2].map(function (x) { return pad(x); }).join(' ') + ' + ' + pad(D.all[D.all.length - 1][3]) : '—') + '</div>';
    h += '<div class="disclaim">推荐只是历史统计的呈现，不构成投注建议，也不承诺任何收益。每一注的中奖概率与任何一注随机号码完全相同。</div>';
    return h;
  }
  function starKey(i) {
    var A = (D.all || []), last = A.length ? A[A.length - 1][0] : '';
    return last + '#' + i;
  }
  function starFaved(i) {
    var o = null;
    try { o = JSON.parse(localStorage.getItem('ssq_starfav') || 'null'); } catch (e) { }
    if (!o || o.d !== dayKey()) return false;
    return (o.k || []).indexOf(starKey(i)) >= 0;
  }
  window.STAR_FAV = function (i) {
    if (starFaved(i)) { toast('这套今天已经收藏过了'); return; }
    var f = 0;
    try { f = Number(localStorage.getItem('ssq_pts_fav') || 0) || 0; } catch (e) { }
    if (f >= 5) { toast('今天收藏计分已满 5 次'); return; }
    var o = null;
    try { o = JSON.parse(localStorage.getItem('ssq_starfav') || 'null'); } catch (e) { }
    if (!o || o.d !== dayKey()) o = { d: dayKey(), k: [] };
    o.k.push(starKey(i));
    try {
      localStorage.setItem('ssq_starfav', JSON.stringify(o));
      localStorage.setItem('ssq_pts_fav', String(f + 1));
    } catch (e) { }
    ptsAdd('star_fav');
    try { window.EV && window.EV('star_fav'); } catch (e) { }
    toast('已收藏，积分 +2');
    render();
  };
  window.STAR_DIAG = function (i) {
    var s = starSets()[i];
    if (!s) return;
    state.pickR = s.r.slice();
    state.pickB = [s.b];
    state.tab = 'tools'; state.tool = 'diag';
    render(); window.scrollTo({ top: 0 });
  };

  /* -------- 会员页：分档宫格 + 权益详情（v681） -------- */
  // 两档差异只用真实差别：工具全开给两档，SVIP 另含身份与成长加成
  var MEMBER_TIERS = {
    vip: ['charts', 'aip', 'hot', 'diag', 'shrink', 'follow', 'dist', 'wheel', 'mult', 'noad'],
    svip: ['charts', 'aip', 'hot', 'diag', 'shrink', 'follow', 'dist', 'wheel', 'mult', 'noad', 'dan', 'star', 'coupon', 'quick', 'kf', 'nick', 'honor', 'growup']
  };
  var MEMBER_CAT = {
    charts: { t: '全部图表', s: '13 张图全开', d: '走势、和值、跨度、012、频次、尾数、连号全部解锁，含 4 张会员图（遗漏、号码、连号、冷热）。', ic: 'chart', pv: 'bar' },
    aip: { t: 'AI 推荐方案', s: '完整概率与审计', d: '本期 10 注逐注模型分、红球概率榜 10 个号全开，另含 V3 三路审计与组对加权推荐；非会员看前 5 个号概率和前 3 条综合推荐。', ic: 'aip', pv: 'ai' },
    diag: { t: '号码诊断', s: '一注号比全部历史', d: '任意一组号与历史每期逐期比对，算清各奖级命中与红球命中个数。', ic: 'target', pv: 'balls' },
    shrink: { t: '缩水过滤', s: '四道条件压注数', d: '号码池全组合后用和值、奇偶、大小、连号四道条件压缩，注数大幅下降。', ic: 'filter', pv: 'stat' },
    follow: { t: '历史跟随', s: '看后续 5 期重号', d: '任选一期看之后 5 期的重号情况，附每个号的跟随率。', ic: 'follow', pv: 'balls' },
    dist: { t: '选号分布', s: '三区比与单号频次', d: '三区比、红球单号频次、蓝球大小分布在同一个页面看全。', ic: 'pie', pv: 'zone' },
    wheel: { t: '旋转矩阵', s: '4 号必被一注全含', d: '池内任意 4 个号必被至少一注包含，注数压到最小覆盖集。', ic: 'grid', pv: 'stat' },
    noad: { t: '全站免广告', s: '横版位与原生条全关', d: '首页横版、资讯原生条、文章文末卡全部不再出现。', ic: 'noad', pv: 'adoff' },
    honor: { t: '尊享身份', s: '黑金皇冠与徽章', d: 'SVIP 黑金头像框 + 皇冠，个人页与后台都显示，和 VIP 的金冠区分。', ic: 'crown', pv: 'crown' },
    hot: { t: '冷热热点', s: '近 10 期热号与最长遗漏', d: '近 10 期红球、蓝球的出现次数热力图，加上当前遗漏最久的号，冷热一屏看清。', ic: 'fire', pv: 'hot' },
    mult: { t: '超多期次', s: '走势图到 500 期', sv: '到 500 期', ss: '到 1000 期',
      d: '走势图期次档位：VIP 到 500 期，SVIP 到 1000 期，长周期看号的冷热轮转。',
      dv: '走势图期次可看 500 期，长周期的冷热轮转、断档与回补都能看清；1000 期在 SVIP 档。',
      ds: '走势图期次直接到 1000 期，跨十年的冷热轮转、断档与回补都在同一屏。',
      ic: 'layers', pv: 'pages' },
    growup: { t: '成长 ×1.5', s: '升级比 VIP 快', sv: '×1.2', ss: '×1.5',
      d: '会员行为成长加成：VIP ×1.2、SVIP ×1.5，同样操作涨得更快。',
      dv: '会员行为成长加成 ×1.2，同样的操作比非会员涨得快；×1.5 在 SVIP 档。',
      ds: '会员行为成长加成 ×1.5，同样操作升级最快，等级折扣也来得更早。',
      ic: 'up', pv: 'up' },
    dan: { t: '绕胆图', s: '胆码必含，配齐 10 注', d: '锁定 1–5 个必出胆码，其余位置按热号、冷号、久未出三种思路轮流补，一次出 10 注不重复，附同策略近 10 期回看。', ic: 'pin', pv: 'dan' },
    coupon: { t: '每月免单券', s: cpnS(), d: '每个月自动到账 ' + cpnPer() + ' 张「' + cpnDays() + ' 天会员免单券」，有效期 ' + cpnExp() + ' 天，点一下直接加天数，不用付款。', ic: 'ticket', pv: 'coupon' },
    kf: { t: '专属客服', s: '优先处理', sv: '工作日优先', ss: '30 分钟内优先',
      d: '留言会带上账号、等级和会员到期日，SVIP 30 分钟内优先处理，回复可在「互动记录」查看。',
      dv: '留言会带上账号、等级和会员到期日，工作日优先处理，回复可在「互动记录」查看。',
      ds: '留言会带上账号、等级和会员到期日，SVIP 30 分钟内优先处理，回复可在「互动记录」查看。',
      ic: 'kf', pv: 'kf' },
    nick: { t: '修改昵称', s: 'SVIP 不限次', sv: '每月 1 次', ss: '随时改',
      d: '昵称只影响站内显示，2–12 个字，SVIP 随时改，VIP 每月 1 次。',
      dv: '昵称只影响站内显示，2–12 个字；VIP 每月可改 1 次。',
      ds: '昵称只影响站内显示，2–12 个字；SVIP 随时改，不限次数。',
      ic: 'pen', pv: 'nick' },
    quick: { t: '快速查奖', s: '秒查一注', d: '选一期开奖，填 6 红 1 蓝立刻算出这一注的奖级与固定奖。', ic: 'bolt2', pv: 'quick' },
    star: { t: '彩迷推荐', s: '本期 5 套参考', d: '热号延续、冷号回补、上期重号、三区均衡、上期邻号五套方案，每套标思路，并给近 20 期合计中奖率。', ic: 'star', pv: 'star' }
  };
  var MICON = {
    chart: '<path d="M4 18V9M9 18V5M14 18v-6M19 18V3"/>',
    target: '<circle cx="11" cy="11" r="7"/><circle cx="11" cy="11" r="2.4"/><path d="M16 5l3 3"/>',
    filter: '<path d="M3 4h16l-6 7v6l-4 2v-8z"/>',
    follow: '<path d="M4 6h7M4 12h7M4 18h7"/><path d="M14 9l3 3-3 3"/>',
    pie: '<circle cx="11" cy="11" r="7"/><path d="M11 4v7h7"/>',
    grid: '<path d="M11 4.5L17.5 8v6L11 17.5 4.5 14v-6z"/>',
    noad: '<rect x="3" y="4" width="16" height="14" rx="2"/><path d="M3.5 17L18 4.5"/>',
    crown: '<path d="M4 16l2-9 5 5 2-2 2 2 5-5 2 9z"/>',
    up: '<path d="M5 17l4-6 3 3 5-8"/><path d="M14 6h4v4"/>',
    fire: '<path d="M11 18.6c2.6 0 4.5-1.8 4.5-4.3 0-2.3-1.5-3.6-2.2-4.9-.4-1.2-.6-2.3-.3-3.7-1.9 1.4-3.5 3.4-3.7 5.9"/><path d="M11 15.2c1 0 1.8-.8 1.8-1.8 0-1-.7-1.6-1-2.2-.3.6-1 1.2-1 2.2 0 1 .8 1.8 1.8 1.8z"/>',
    layers: '<path d="M11 4.6l6.4 3.4-6.4 3.4-6.4-3.4z"/><path d="M4.6 11.2l6.4 3.4 6.4-3.4"/><path d="M4.6 14.9l6.4 3.4 6.4-3.4"/>',
    pin: '<path d="M11 3.4a4.6 4.6 0 014.6 4.6c0 3.3-4.6 8.6-4.6 8.6S6.4 11.3 6.4 8A4.6 4.6 0 0111 3.4z"/><circle cx="11" cy="8" r="1.9"/>',
    star: '<path d="M11 3.6l2.3 4.8 5.3.8-3.8 3.7.9 5.2-4.7-2.5-4.7 2.5.9-5.2L3.4 9.2l5.3-.8z"/>',
    ticket: '<path d="M3.4 8.2h15.2v2.2a1.6 1.6 0 000 3.2v2.2H3.4v-2.2a1.6 1.6 0 000-3.2z"/><path d="M9 8.2v7.6"/><path d="M13 11.4h2.6M13 13.6h2.6"/>',
    kf: '<path d="M4 13v-1.4a6 6 0 0112 0V13"/><rect x="2.8" y="12.2" width="3.4" height="5" rx="1.7"/><rect x="13.8" y="12.2" width="3.4" height="5" rx="1.7"/><path d="M15.4 17.2c0 1.4-1.4 2.2-3.4 2.2"/>',
    pen: '<path d="M4 16.4V19h2.6l8.2-8.2-2.6-2.6z"/><path d="M12.6 5.6l2.6 2.6"/>',
    bolt2: '<path d="M12.4 3.4L6.2 12.4h3.9L9.4 19 15.8 9.8h-4z"/>',
    aip: '<rect x="3.4" y="6.2" width="15.2" height="9.6" rx="2"/><path d="M6.6 10.6h2.2M13.2 10.6h2.2"/><circle cx="6.2" cy="13.6" r=".8"/><circle cx="15.8" cy="13.6" r=".8"/><path d="M8.8 3.8v2.2M13.2 3.8v2.2M8.8 16.2v2.2M13.2 16.2v2.2"/>'
  };
  function mIc(k) {
    return '<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.5" ' +
      'stroke-linejoin="round" stroke-linecap="round">' + (MICON[k] || '') + '</svg>';
  }
  function mPrev(kind) {
    if (kind === 'bar') return '<div class="pv pv-bar"><i style="height:36%"></i><i style="height:58%"></i><i style="height:86%"></i><i style="height:50%"></i><i style="height:70%"></i></div>';
    if (kind === 'balls') return '<div class="pv pv-balls"><i>03</i><i>08</i><i>14</i><i>21</i><i>27</i><i>32</i><i class="b">09</i></div>';
    if (kind === 'stat') return '<div class="pv pv-stat"><span>注数 1024 → 96</span><span>红球命中 3.8 个</span><span>4 号覆盖 100%</span></div>';
    if (kind === 'adoff') return '<div class="pv pv-ad"><b>AD</b><s></s></div>';
    if (kind === 'crown') return '<div class="pv pv-crown">' + mIc('crown') + '</div>';
    if (kind === 'up') return '<div class="pv pv-up"><b>×1.5</b><i><s style="width:72%"></s></i><em>VIP ×1.2</em></div>';
    if (kind === 'hot') return '<div class="pv pv-hot">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (i) {
      var a = (0.08 + (i % 3) * 0.15).toFixed(2);
      return '<i style="background:rgba(229,72,77,' + a + ')"></i>';
    }).join('') + '</div>';
    if (kind === 'pages') return '<div class="pv pv-pages"><b>1000</b><b>500</b><b>300</b><i>期</i></div>';
    if (kind === 'dan') return '<div class="pv pv-dan"><i class="d">08</i><i class="d">21</i><i>04</i><i>13</i><i>26</i><i>30</i></div>';
    if (kind === 'star') return '<div class="pv pv-star"><b>热号延续</b><b>冷号回补</b><b>上期邻号</b></div>';
    if (kind === 'coupon') return '<div class="pv pv-coupon"><b>¥</b><i>免单券</i><s>' + cpnDays() + ' 天</s></div>';
    if (kind === 'quick') return '<div class="pv pv-quick"><s>02 09 10 21 16 26</s><b>05</b><em>三等奖</em></div>';
    if (kind === 'kf') return '<div class="pv pv-kf"><b>客服</b><i>K202612020001</i><s>待回复</s></div>';
    if (kind === 'nick') return '<div class="pv pv-nick"><s>我的昵称</s><b>彩迷小七</b></div>';
    if (kind === 'ai') return '<div class="pv pv-ai"><b>AI</b><i><s style="width:74%"></s><s style="width:52%"></s></i><em>10 号概率</em></div>';
    if (kind === 'zone') return '<div class="pv pv-zone"><i class="z1"></i><i class="z2"></i><i class="z3"></i></div>';
    return '';
  }
  // 宫格角标：按当前会员等级判断，已享 / 升级享 / 未解锁
  function mNeedTier(k) {
    return (MEMBER_TIERS.svip.indexOf(k) >= 0 && MEMBER_TIERS.vip.indexOf(k) < 0) ? 2 : 1;
  }
  function mBadge(k, tier) {
    var need = mNeedTier(k);
    if ((tier || 0) >= need) return '<em class="mgb on">已享</em>';
    if ((tier || 0) > 0) return '<em class="mgb up">升级享</em>';
    return '<em class="mgb">未解锁</em>';
  }
  function memberGrid(pk, mc, tier) {
    var items = MEMBER_TIERS[pk] || MEMBER_TIERS.vip;
    var h = '<div class="mgcard ' + (pk === 'svip' ? 'svip' : 'vip') + '">' +
      '<div class="mgc-h"><b>' + (pk === 'svip' ? 'SVIP 尊享 ' : 'VIP ') + items.length + ' 项权益</b>' +
      '<button class="mgc-cmpb" onclick="MINE_MEMBER_CMP()">' + (state.memCmp ? '收起明细 ‹' : '会员对比 ›') + '</button></div>' +
      '<div class="mgc-g">';
    items.forEach(function (k) {
      var c = MEMBER_CAT[k];
      h += '<div class="mgx" onclick="MINE_MEMBER_JUMP(\'' + k + '\')"><i>' + mIc(c.ic) + mBadge(k, tier) +
        '</i><span>' + c.t + '</span></div>';
    });
    h += '</div>';
    h += '<div class="mgc-note">' + (pk === 'svip'
      ? '在 VIP 全部权益之上，另加绕胆图、彩迷推荐、每月免单券、' + qkShortTx() + '、专属客服、修改昵称、黑金身份与成长 ×1.5。'
      : '含全部 13 张图与 10 项权益（新增 AI 推荐方案完整版）；黑金身份与成长 ×1.5 在 SVIP 档。') + '</div>';
    if (state.memCmp) {
      var sv = MEMBER_TIERS.svip;
      h += '<div class="mgc-cmpt">' +
        '<div class="cmpt-r cmpt-hd"><span>权益</span><span class="ch-vip">VIP</span><span class="ch-svip">SVIP</span></div>';
      sv.forEach(function (k) {
        var inVip = MEMBER_TIERS.vip.indexOf(k) >= 0;
        h += '<div class="cmpt-r"><span>' + MEMBER_CAT[k].t + '</span>' +
          '<span class="' + (inVip ? 'cy' : 'cn') + '">' + (inVip ? '✓' : '—') + '</span>' +
          '<span class="cy">✓</span></div>';
      });
      function uShort(u) {
        u = String(u || '');
        return u === '一个月' ? '月' : (u === '一年' ? '年' : u);
      }
      h += '<div class="cmpt-r cmpt-fd"><span>价格</span><span>¥' + mc.plan.vip.price + '<i>/' + uShort(mc.plan.vip.unit) + '</i></span>' +
        '<span>¥' + mc.plan.svip.price + '<i>/' + uShort(mc.plan.svip.unit) + '</i></span></div>' +
        '<div class="cmpt-note">5 个会员工具两档相同；绕胆图、彩迷推荐、每月免单券、' + qkShortTx() + '、专属客服与改昵称不限次只在 SVIP。</div>' +
        '</div>';
    }
    h += '</div>';
    return h;
  }
  // 权益文案分档：后台可给每条单独写 VIP / SVIP 说明（dv / ds），留空回落通用 d
  function mTierTx(k, c, pk, cfg) {
    if (k === 'quick') return qkRightTx();
    var o = (cfg && cfg[c.t]) || null;
    if (o) {
      var v = (pk === 'svip') ? (o.ds || o.d || o.dv) : (o.dv || o.d || o.ds);
      if (v) return v;
    }
    return (pk === 'svip') ? (c.ds || c.d) : (c.dv || c.d);
  }
  function memberDetail(pk, cfg) {
    var items = MEMBER_TIERS[pk] || MEMBER_TIERS.vip;
    var h = '<div class="mdet"><div class="mdet-h">权益详情</div>';
    items.forEach(function (k) {
      var c = MEMBER_CAT[k];
      var sTx = (pk === 'svip' ? (c.ss || c.s) : (c.sv || c.s));
      h += '<div class="mdet-i" data-k="' + k + '"><div class="mdet-l"><b>' + c.t + ' · ' + sTx + '</b><p>' +
        mTierTx(k, c, pk, cfg) + '</p></div>' +
        '<div class="mdet-r">' + mPrev(c.pv) + '</div></div>';
      var goTx = { kf: '去留言', nick: '去修改', coupon: '打开券包', quick: '去查一注', dan: '去选胆', star: '看 5 套方案', aip: '看完整方案' }[k];
      var goTo = { aip: 'prob' }[k] || k;
      if (goTx) {
        h += '<div class="mdet-x"><button class="mdet-b" onclick="GO(\'' + goTo + '\')">' + goTx + ' ›</button></div>';
      }
    });
    return h + '</div>';
  }
  window.MINE_MEMBER_CMP = function () {
    var y = window.scrollY || window.pageYOffset || 0;
    state.memCmp = !state.memCmp;
    render();
    // render 会重建 DOM，把滚动位置还回去，避免一点就跳回顶部
    try { window.scrollTo(0, y); } catch (e) { }
  };
  // 点宫格 → 滚到对应权益详情（定位用 data-k，不依赖下标）
  window.MINE_MEMBER_JUMP = function (k) {
    var e = document.querySelector('.mdet-i[data-k="' + k + '"]');
    if (!e) return;
    try { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) { e.scrollIntoView(); }
    e.classList.add('hit');
    setTimeout(function () { e.classList.remove('hit'); }, 1800);
  };

  function memBarTip() {
    try {
      var u = localStorage.getItem(VIP_KEY) || '';
      if (!u || !vipActive()) return '';
      return '<em class="bb-r">有效期至 ' + u + '</em>';
    } catch (e) { return ''; }
  }

  function viewMember() {
  try { window.USER_REPORT && window.USER_REPORT(); } catch (e) { }
  try { window.EV && window.EV('member_view'); } catch (e) { }
    var mc = memCfg();
    // 后台「权益文案」按标题对齐到权益详情：{d 通用, dv VIP 档, ds SVIP 档}
    // 「快速查奖」那条按额度自动生成，不收后台手填文本
    var MCFG = {};
    (mc.rights || []).forEach(function (r) {
      if (!r || !r.t) return;
      if (/快速查奖/.test(r.t)) return;
      MCFG[r.t] = { d: r.d || '', dv: r.dv || '', ds: r.ds || '' };
    });
    var vip = vipActive();
    var pk = vipPlanSel(), pl = mc.plan[pk];
    var until = '';
    try { until = localStorage.getItem(VIP_KEY) || ''; } catch (e) { }
    var h = '';
    // v981：顶部「近 20 期模拟战绩」卡片按用户要求移除
    // 档位切换（顶部，控制宫格与价签）
    h += '<div class="plan-tabs mptop">' +
      ['vip', 'svip'].map(function (k) {
        var p = mc.plan[k], hot = (k === 'svip');
        return '<button class="plan-tab mpt' + (pk === k ? ' on' : '') + '" onclick="VIP_PLAN(\'' + k + '\')">' +
          (hot ? '<i class="mpt-tag">最划算</i>' : '') +
          '<b class="mpt-nm">' + p.name + '</b>' +
          '<span class="mpt-pr"><s>¥</s><b>' + p.price + '</b><em>/ ' + p.unit + '</em></span>' +
          '<span class="mpt-sub">' + (p.orig ? '<s>¥' + p.orig + '</s>' : '') + '<i>立省 ' + p.save + ' 元</i></span>' +
          '<i class="mpt-ck">✓</i>' +
          '</button>';
      }).join('') + '</div>';

    // 用户条：已按需求移除（v900 去会员中心中间那张含用户名的卡片）
    var acc = (window.ACC_INFO ? window.ACC_INFO() : null);
    var gi2 = (window.GROW_INFO ? window.GROW_INFO() : null) || {};
    var tier = Number(gi2.vip || 0) || (vip ? 1 : 0);
    // 权益宫格（随档位切换）+ 权益详情
    h += memberGrid(pk, mc, tier);
    h += memberDetail(pk, MCFG);

    // 开通卡（当前档位的价签与开通按钮；档位切换在页面顶部）
    h += '<div class="card" style="padding:16px">' +
      '<div class="card-h"><h3>' + pl.name + '</h3><span class="sub">' + pl.unit + ' · ¥' + pl.price + '</span></div>' +
      (function () {
        // 成长等级卡密折扣：Lv4 95 折 / Lv5 9 折 / Lv6 85 折，按当前档位现价折算
        var gi = (window.GROW_INFO ? window.GROW_INFO() : null);
        var dc = gi ? Number(gi.disc || 0) : 0;
        var p0 = Number(pl.price || 0);
        function mny(v) { v = Math.round(Number(v) * 100) / 100; return (v % 1 ? v.toFixed(2).replace(/0$/, '') : String(v)); }
        if (!(dc > 0)) {
          return '<div class="payline" style="margin-top:12px"><div><span class="paycur">¥</span><b>' + pl.price + '</b>' +
            '<s>' + pl.unit + ' · 立省 ' + pl.save + ' 元</s></div>' +
            '<span class="chip ' + (vip || pl.status === 'live' ? 'on' : '') + '">' + (vip ? '会员生效中' : (pl.status === 'live' ? '已上线' : '未上线')) + '</span></div>';
        }
        var pay0 = mny(p0 * (100 - dc) / 100);
        return '<div class="payline" style="margin-top:12px"><div><span class="paycur">¥</span><b>' + pay0 + '</b>' +
          '<s>原价 ' + mny(p0) + ' · Lv' + gi.lvl + ' ' + gi.lvlName + ' 享 ' + (100 - dc) + ' 折，省 ' + mny(p0 - p0 * (100 - dc) / 100) + ' 元</s></div>' +
          '<span class="chip on">Lv' + gi.lvl + ' 折扣</span></div>' +
          '<div class="hint" style="line-height:1.75;margin-top:8px;font-size:calc(10px * var(--fss))">等级折扣按当前档位现价计算；在线支付上线后按这个价下单，卡密兑换本身不涉及金额。</div>';
      }()) +
      '<div class="hint" style="line-height:1.85;margin-top:10px">' +
      (pl.status === 'live'
        ? '开通后解锁全部权益，支付跳转已配置。'
        : '在线支付还没上线：点击不会扣款，也不会有任何下单动作。有卡密直接在下方「卡密兑换」开通；会员工具已按会员身份校验，其他功能不受影响。') +
      '</div>' +
      '<div class="agbox">' +
      '<div class="agck' + (state.agSvc ? ' on' : '') + '" onclick="AG_TOG(\'svc\')"><i></i><span>我已阅读并同意<em onclick="event.stopPropagation();AG_OPEN(\'service\')">《会员服务协议》</em>（含“不构成投注建议、不保证中奖”）</span></div>' +
      (mc.autoRenew
        ? '<div class="agck' + (state.agRen ? ' on' : '') + '" onclick="AG_TOG(\'ren\')"><i></i><span>同意<em onclick="event.stopPropagation();AG_OPEN(\'renew\')">《自动续费协议》</em>，到期按 ¥' + pl.price + ' / ' + pl.unit + ' 自动扣款，可随时取消</span></div>'
        : '<div class="agtip">本档为一次性付费，开通后不自动扣款。自动续费档上线后，会单独要求勾选<em onclick="AG_OPEN(\'renew\')">《自动续费协议》</em>。</div>') +
      '</div>' +
      '<button class="btn primary mopen-b" style="width:100%;margin-top:10px" onclick="' + (vip ? 'VIP_FOCUS_CARD()' : 'PAY()') + '">' + (vip ? '用卡密续期' : mc.btn) + '</button>' +
      (vip || pl.status === 'live' ? '' : '<button class="btn demo" style="width:100%;margin-top:8px" onclick="VIP_DEMO_ON(' + pl.days + ')">本机演示开通（不扣费）</button>' +
        '<div class="hint" style="margin-top:6px;text-align:center;font-size:calc(10px * var(--fss));line-height:1.7">' +
        '演示用：只在本机写入 ' + pl.days + ' 天会员有效期，用来试付费发帖等会员功能；不跳支付、不扣任何费用。</div>') +
      '<div class="hint" style="margin-top:8px;text-align:center;font-size:calc(10px * var(--fss))">支付接口：' + (pl.payUrl || '待配置 payUrl') + '</div>' +
      '</div>';

    // 卡密兑换（v610）
    h += '<div class="card" style="padding:16px">' +
      '<div class="card-h"><h3>卡密兑换</h3><span class="sub">不用注册 · 立即生效</span></div>' +
      '<div class="hint" style="line-height:1.8;margin-bottom:10px">拿到卡密填在下面，点兑换就开通；已经是会员的会在原到期日上继续累加。</div>' +
      '<div style="display:flex;gap:8px;align-items:center">' +
        '<input id="vipCardIn" type="text" maxlength="24" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" ' +
          'style="flex:1;height:44px;text-transform:uppercase;letter-spacing:1.5px;font-family:ui-monospace,Menlo,Consolas,monospace">' +
        '<button class="btn primary" style="flex:0 0 96px;height:44px" onclick="REDEEM_CARD()">兑换</button>' +
      '</div>' +
      '<div class="hint" id="vipCardMsg" style="margin-top:8px;line-height:1.7;min-height:14px">' + (window.VIP_CARD_MSG || '') + '</div>' +
      '</div>';

    h += '<div class="card" style="border-style:dashed"><div class="hint" style="line-height:1.85">' +
      '接支付前要注意：购彩类应用的付费会员容易被认定为「变相荐号收费」，上架商店前先确认资质与当地规则；' +
      '本应用只做数据与历史统计，不含投注、代购、兑奖。' +
      '</div></div>';
    h += '<div class="disclaim">' + (pl.note || mc.note || '会员定价与权益为占位配置，支付未上线前不构成任何购买要约。') + '</div>';
    // 吸底开通条
    h += '<div class="mpay">' +
      '<div class="mpay-l"><b>¥' + pl.price + '</b><em>/ ' + pl.unit + '</em>' +
      (pl.orig ? '<s>¥' + pl.orig + '</s>' : '') +
      '<i>立省 ' + pl.save + ' 元</i></div>' +
      '<button class="mpay-b" onclick="' + (vip ? 'VIP_FOCUS_CARD()' : 'PAY()') + '">' +
      (vip ? '续期 / 换卡密' : (mc.btn || '立即开通')) + '<span>›</span></button></div>';
    return '<div class="memp">' + h + '</div>';
  }

  // 演示开通改为服务端落库：本地写日期会被心跳纠正，必须由服务端授权
  window.VIP_PLAN = function (k) {
    if (k !== 'vip' && k !== 'svip') return;
    try { localStorage.setItem('tbVipPlan', k); } catch (e) { }
    var y = window.scrollY || window.pageYOffset || 0;
    render();
    try { window.scrollTo(0, y); } catch (e) { }
  };
  window.VIP_DEMO_ON = function (days) {
    // 这里和心跳/会员页不在同一个闭包，只能碰 window 上的公开函数与 localStorage
    var dn = Math.round(Number(days) || 0);
    if (!(dn >= 7 && dn <= 730)) dn = 365;
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u || !/^[A-Za-z0-9_-]{6,40}$/.test(u)) {
      u = 'u' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
      try { localStorage.setItem('ssq_uid', u); } catch (e) { }
    }
    var tk = '';
    try { var _ac = window.ACC_INFO ? window.ACC_INFO() : null; if (_ac && _ac.token) tk = _ac.token; } catch (e) { }
    fetch('api/vip/demo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: u, token: tk, days: dn }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) { toast((d && d.error) || '开通失败，稍后再试'); return; }
        try { localStorage.setItem('tbVipUntil', d.until); } catch (e) { }
        try { window.RENDER && window.RENDER(); } catch (e) { }
        try { window.USER_REPORT && window.USER_REPORT(); } catch (e) { }
        toast('本机会员已开通 · 有效期至 ' + d.until + '（演示，不涉及支付）');
      })
      .catch(function () { toast('网络不通，稍后再试'); });
  };

  window.REDEEM_CARD = function () {
    var el = document.getElementById('vipCardIn');
    var msg = document.getElementById('vipCardMsg');
    var code = ((el && el.value) || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!state.agSvc) {
      toast('先勾选同意《会员服务协议》');
      try { window.EV && window.EV('gate_block', 'agree'); } catch (e) { }
      var _ab2 = document.querySelector('.agbox');
      if (_ab2) { try { _ab2.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { } }
      return;
    }
    if (!code) { toast('先填卡密'); if (el) el.focus(); return; }
    if (!/^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/.test(code)) {
      window.VIP_CARD_MSG = '卡密是 4 段 4 位，中间用横线';
      if (msg) msg.textContent = window.VIP_CARD_MSG;
      toast(window.VIP_CARD_MSG); if (el) el.focus(); return;
    }
    var u = '';
    try { u = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!u || !/^[A-Za-z0-9_-]{6,40}$/.test(u)) {
      u = 'u' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
      try { localStorage.setItem('ssq_uid', u); } catch (e) { }
    }
    window.VIP_CARD_MSG = '正在核销…';
    try { window.EV && window.EV('redeem_start'); } catch (e) { }
    if (msg) msg.textContent = window.VIP_CARD_MSG;
    fetch('api/redeem', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid: u, code: code }) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) {
          var m = (d && d.error) || '兑换失败，稍后再试';
          window.VIP_CARD_MSG = m;
          if (msg) msg.textContent = m;
          toast(m);
          return;
        }
        try { localStorage.setItem('tbVipUntil', d.until); } catch (e) { }
        agReport('service');
        try { window.EV && window.EV('redeem_ok'); } catch (e) { }
        try { send(); } catch (e) { }
        var ok = '兑换成功，会员有效期至 ' + d.until;
        window.VIP_CARD_MSG = ok;
        if (msg) msg.textContent = ok;
        try { window.PNOTE && window.PNOTE('ok', '会员已生效', '有效期至 ' + d.until, '看我的', 'mine'); } catch (e) { }
        toast(ok);
        setTimeout(function () { render(); }, 500);
      })
      .catch(function () {
        window.VIP_CARD_MSG = '网络不通，稍后再试';
        if (msg) msg.textContent = window.VIP_CARD_MSG;
        toast(window.VIP_CARD_MSG);
      });
  };
  window.VIP_FOCUS_CARD = function () {
    var el = document.getElementById('vipCardIn');
    if (!el) { toast('往下滑到「卡密兑换」'); return; }
    el.scrollIntoView({ block: 'center' });
    setTimeout(function () { try { el.focus(); } catch (e) { } }, 280);
  };
  window.PAY = function () {
    var pl = vipPlan();
    if (!state.agSvc) {
      toast('先勾选同意《会员服务协议》');
      var _ab = document.querySelector('.agbox');
      if (_ab) { try { _ab.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { } }
      return;
    }
    if (memCfg().autoRenew && !state.agRen) { toast('自动续费要单独勾选《自动续费协议》'); return; }
    agReport('service');
    if (!pl.payUrl) { toast('在线支付还没上线，有卡密可在下方「卡密兑换」直接开通'); return; }
    window.open(pl.payUrl, '_blank');
  };

  window.FOLLOW = function (i) { state.followIdx = i; render(); };
  window.WPOOL = function (n) { state.wheelN = n; state.wheelRes = null; render(); };

  // 下拉刷新（移动端手势）
  function initPull() {
    if (window.__pullBound) return;
    window.__pullBound = 1;
    var box = document.createElement('div');
    box.className = 'pull';
    box.innerHTML = '<div class="pull-chip"><i class="pull-ic">↻</i><span class="pull-tx">下拉刷新</span></div>';
    document.body.appendChild(box);
    var tx = box.querySelector('.pull-tx');
    var sy = 0, sx = 0, dy = 0, drag = false, busy = false, TH = 56, MAX = 74;
    // v1055：下拉刷新只在首页生效。
    // 它原本挂在 window 上、不认页面：开奖页、走势图、工具页、我的页往下拉，
    // 都会把胶囊拽出来，松手还真会重拉一遍数据 —— 二级页里手指从屏幕最上方起手
    // 最容易误触，用户想滚内容却被拽出一个「下拉刷新」。
    // 首页下拉才是合理的（拉最新一期、拉新资讯），别的页面没这个语义，直接不认。
    // 用 navKey 全等判「纯首页」：首页上的弹层/社区层/二级详情都不算；
    // 资讯阅读层 #nxpRead 是 fixed 覆盖层、navKey 不变，但它的 .nxpr-bd 自己要滚动，
    // 也必须排除，否则读文章时从顶部下拉会把刷新胶囊拽出来。
    function pullHere() {
      if (navKey() !== 'home|||0|') return false;
      var rd = document.getElementById('nxpRead');
      if (rd && rd.classList.contains('on')) return false;
      return true;
    }
    function topY() { return window.scrollY || document.documentElement.scrollTop || 0; }
    function place(d) {
      var v = Math.min(d, 58);
      box.style.transform = 'translateY(' + (v - 52) + 'px)';
      box.style.opacity = d > 5 ? Math.min(1, (d - 5) / 32) : 0;
      var vw = document.getElementById('view');
      // v1055：归零时清空而不是写 translateY(0px)。
      // 只要 #view 上挂了 transform，整页就会被托成一张常驻合成层（v1039 踩过这个坑：
      // 层里每秒都在变，反而每页都一卡一卡）。原来每次下拉松手都会留下 translateY(0px)。
      if (vw) vw.style.transform = v > 0.5 ? 'translateY(' + Math.round(v * 0.8) + 'px)' : '';
    }
    window.addEventListener('touchstart', function (e) {
      if (busy || e.touches.length > 1) { drag = false; return; }
      if (!pullHere()) { drag = false; place(0); return; }
      if (topY() > 1) { drag = false; return; }
      sy = e.touches[0].clientY; sx = e.touches[0].clientX; dy = 0; drag = true;
    }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (!drag) return;
      if (navKey() !== 'home|||0|') { drag = false; place(0); return; }   // 拖动中切页就收手
      var t = e.touches[0], d = t.clientY - sy, ax = Math.abs(t.clientX - sx);
      if (d <= 0 || topY() > 1) { drag = false; place(0); return; }
      if (ax > d * 1.2) { drag = false; place(0); return; }   // 横向手势交给开奖横滑
      dy = Math.min(MAX, d * 0.6);
      place(dy);
      tx.textContent = dy >= TH ? '松手刷新' : '下拉刷新';
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    function end() {
      if (!drag) return;
      drag = false;
      if (dy >= TH) {
        busy = true; box.classList.add('busy'); place(58); tx.textContent = '正在刷新…';
        setTimeout(function () {
          refreshData().then(function (ok) {
            busy = false; box.classList.remove('busy'); place(0);
            tx.textContent = ok ? '刷新完成' : '没刷上，再试';
          });
        }, 420);
      } else { place(0); }
      dy = 0;
    }
    window.addEventListener('touchend', end, { passive: true });
    window.addEventListener('touchcancel', end, { passive: true });
  }

  // v1145：下拉回弹遮罩（样式在 style.css 的 body::after）。
  // 顶部往下拽时整页会让下去一格，露出 body::before 的浅蓝渐变，像一条渐变蓝条。
  // 手指在顶部起手往下走就给 <html> 打 ptr-down，白色遮罩淡入；松手/回滚立刻撤掉。
  // 只挂 passive 监听、每次手势最多改一次 class，不做逐帧计算，不吃滚动帧。
  (function () {
    var h = document.documentElement, on = false, ok = false, sy = 0, sx = 0, tm = 0;
    function show() { if (tm) { clearTimeout(tm); tm = 0; } if (!on) { on = true; h.classList.add('ptr-down'); } }
    function hide() { if (on) { on = false; h.classList.remove('ptr-down'); } ok = false; }
    // 松手后不立刻收：iOS 的原生刷新转圈那 1 秒里页面还停在下方，那条蓝条会一直露着
    function endSoon() { ok = false; if (tm) clearTimeout(tm); tm = setTimeout(hide, 1150); }
    window.addEventListener('touchstart', function (e) {
      if (tm) { clearTimeout(tm); tm = 0; }
      if (e.touches.length > 1 || (window.scrollY || 0) > 1) { ok = false; return; }
      sy = e.touches[0].clientY; sx = e.touches[0].clientX; ok = true;
    }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (!ok) return;
      var t = e.touches[0], d = t.clientY - sy;
      if (d > 4 && Math.abs(t.clientX - sx) < d * 1.2) show();
      else if (d <= 0) hide();
    }, { passive: true });
    window.addEventListener('touchend', endSoon, { passive: true });
    window.addEventListener('touchcancel', endSoon, { passive: true });
    window.addEventListener('scroll', function () { if ((window.scrollY || 0) > 1) hide(); }, { passive: true });
  })();

  // ---------- 页面来源栈：左滑/返回键回到「从哪个页面点进来的」那一页 ----------
  var NAV = [], POPPING = false, LASTKEY = '', LASTSNAP = null;
  // v970：同步记录我们压进浏览器的那些 key，滑动返回要提前知道「上一页是谁」
  var HISTSTACK = [];

  function routeSnap() {
    return {
      tab: state.tab, tool: state.tool, detail: state.detail, ddNav: !!state.ddNav,
      trendMode: state.trendMode, chart: state.chart, digitKind: state.digitKind,
      ddTab: state.ddTab, ddMore: state.ddMore, hl: state.hl,
      shakeList: state.shakeList, comm: state.comm,
      sy: window.scrollY || window.pageYOffset || 0
    };
  }
  function routeKey(s) {
    s = s || routeSnap();
    return [s.tab, s.tool, s.detail, s.chart, s.digitKind, s.trendMode, s.shakeList ? 'l' : ''].join('|');
  }
  function restoreSnap(s) {
    state.tab = s.tab; state.tool = s.tool; state.detail = s.detail; state.ddNav = !!s.ddNav;
    state.trendMode = s.trendMode; state.chart = s.chart; state.digitKind = s.digitKind;
    state.ddTab = s.ddTab; state.ddMore = s.ddMore; state.hl = s.hl;
    state.shakeList = !!s.shakeList;
    state.comm = !!s.comm;
  }
  function trackRoute() {
    var snap = routeSnap(), key = routeKey(snap);
    if (key === LASTKEY) return;
    if (!POPPING && LASTSNAP) {
      NAV.push(LASTSNAP);
      if (NAV.length > 24) NAV.shift();
    }
    LASTKEY = key; LASTSNAP = snap;
  }

  window.BACK = function () {
    // 当前这层是我们 push 出来的，直接让浏览器退一格（popstate 负责恢复状态）
    try {
      if (history.state && history.state.n) { history.back(); return true; }
    } catch (e) {}
    var prev = NAV.pop();
    POPPING = true;
    if (prev) {
      restoreSnap(prev);
      LASTKEY = routeKey(prev); LASTSNAP = prev;
      render();
      POPPING = false;
      var sy = prev.sy || 0;
      requestAnimationFrame(function () { window.scrollTo(0, sy); });
      return true;
    }
    // 没有来路（直接刷新落在二级页）时，退回各自的上一级
    if (state.detail) { state.detail = ''; state.ddTab = 'prize'; state.ddMore = false; render(); POPPING = false; return true; }
    if (state.tool) { state.tool = ''; render(); POPPING = false; return true; }
    POPPING = false;
    return false;
  };

  // ---------- 浏览器/系统返回键：一级页切换、二级页进出的每一跳都压一条历史 ----------
  // 独立 App（套壳 / PWA 独立窗口）里安卓返回键就是 history.back()，所以这里压全了它才退得回来
  var HISTKEY = '';
  function navKey(noSub) {
    // v1401：走势图 / 工具箱 共用 tab=tools、tool 都为空，光靠前五段两页是同一个 key，
    // 页面栈会把上一页的 DOM 直接搬过来 —— 点「走势图」却看到「工具箱」就是这么来的。
    // 把 toolTab 并进 key，两页各存一份。
    // v1404：图表面板里的每张图共用 tools|chart 这段 key，页面栈会把上一张图的 DOM
    // 原样搬过来 —— 点十张图看到的都是同一张。把当前图（及走势图的页签）也拼进 key。
    // v1405：页签只进页面栈的 key（每档各自缓存一份 DOM），不进历史 —— 红球/蓝球来回切
    // 若也各压一条历史，返回要按好几次才回得到目录。syncHist() 传 true 走无页签版本。
    var sub = '';
    if (!noSub && state.tool === 'chart') sub = 'c:' + (state.chart || '');
    else if (!noSub && state.tool === 'trend') sub = 't:' + (state.trendMode || '');
    return [state.tab || '', state.tool || '', state.detail || '',
            state.comm ? '1' : '0', state.cmTopic || '',
            state.tool ? '' : (state.toolTab || ''), sub].join('|');
  }
  function navRestore(k) {
    var p = String(k).split('|');
    state.tab = p[0] || 'home';
    state.tool = p[1] || '';
    state.fromMine = (state.tab === 'mine');
    state.detail = p[2] || '';
    state.comm = p[3] === '1';
    state.cmTopic = p[4] || '';
    // 只有拆页后的工具容器带第 6 段；老的历史条目没有这一段，退回图表页
    if (state.tab === 'tools' && !state.tool) state.toolTab = (p[5] === 'tool') ? 'tool' : 'chart';
    var sub = p[6] || '';
    if (state.tool === 'chart' && sub.indexOf('c:') === 0) state.chart = sub.slice(2);
    if (state.tool === 'trend' && sub.indexOf('t:') === 0) state.trendMode = sub.slice(2);
  }
  // ---------- v971：上一页快照 ----------
  // 滑返时要把「上一页」原样铺出来，主流做法是真页跟随而不是占位骨架。
  // 每次渲染稳定 220ms 后，把当前页整块 DOM + 滚动位置存一份；栈里最多留 6 页。
  var SNAPS = {}, SNAP_ORDER = [], snapTimer = null, PENDING_SY = null, PENDING_KEY = '';
  // v996：滚动位置只由我们自己管。浏览器/WebView 的自动滚动恢复会在 popstate 之后
  // 再插一手，和 render() 里的恢复打架，表现就是「返回首页后位置不对、像又滚了一段」。
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) { }
  var SNAP_VARS = ['--bg', '--card', '--card2', '--txt', '--dim', '--dim2', '--line', '--gold'];
  // v998：快照只存 #view 的 innerHTML，.view 自己那段上留白（网页 12px / 封装壳
  // 「安全区 + 16px」）就丢了 —— 滑返时那份「上一页真页」比真页高一截，落位换成
  // 真页的瞬间整页往下掉一段，看着就是「返回首页时首页整体下移、像往下走了一段」。
  // 这里把真页内容的文档坐标起点量出来，铺快照时补回去，做到 1:1。
  function snapPadOf(v) {
    try {
      var cs = getComputedStyle(v), rt = v.getBoundingClientRect();
      var pt = rt.top + (window.scrollY || 0) + (parseFloat(cs.paddingTop) || 0);
      if (!(pt > 0)) pt = 0;
      // v1006：左右内边距同样要补。快照只存 #view 的 innerHTML，.view 自己的
      // padding:2px 10px 不在里面，快照内容按整宽 393 铺开，真页内容只有 373 ——
      // 松手落位切回真页时每张卡片左右各缩 10px，就是用户说的「左右缩」。
      return {
        pt: Math.round(pt), pb: Math.round(parseFloat(cs.paddingBottom) || 0),
        pl: Math.round(parseFloat(cs.paddingLeft) || 0),
        pr: Math.round(parseFloat(cs.paddingRight) || 0)
      };
    } catch (e) { return { pt: 0, pb: 0, pl: 0, pr: 0 }; }
  }
  function snapSchedule() {
    if (snapTimer) clearTimeout(snapTimer);
    snapTimer = setTimeout(function () {
      snapTimer = null;
      try {
        var v = document.getElementById('view');
        if (!v) return;
        var k = navKey();
        var im = v.querySelectorAll('input,textarea');
        for (var i = 0; i < im.length; i++) {
          try {
            if (im[i].type === 'checkbox' || im[i].type === 'radio') {
              if (im[i].checked) im[i].setAttribute('checked', 'checked');
              else im[i].removeAttribute('checked');
            } else im[i].setAttribute('value', im[i].value);
          } catch (e2) { }
        }
        var cs = getComputedStyle(document.documentElement), vars = [];
        for (var j = 0; j < SNAP_VARS.length; j++) {
          vars.push([SNAP_VARS[j], cs.getPropertyValue(SNAP_VARS[j]).trim()]);
        }
        // v998：快照只存 #view 的 innerHTML，.view 自己那段上留白就丢了
        // （网页 12px / 封装壳「安全区 + 16px」）。滑返时左侧那份「上一页真页」
        // 于是比真页高出这一截，落位换成真页的瞬间整页往下掉一段 —— 用户看到的
        // 「返回首页时首页会整体下移、像往下走了一段」就是它。
        // 这里把真页内容在文档里的起点量出来，铺快照时补回去，做到 1:1。
        var padV = snapPadOf(v);
        // v1030：连 .view 自己的背景一起存。快照只装 innerHTML 会丢掉 .view 那层
        // 顶部渐变，拖动中露出的是底层 --bgimg，比真页暗 11~18 个色阶，落位一晃就亮。
        var bgV = null;
        try {
          var vcs = getComputedStyle(v);
          if (vcs.backgroundImage && vcs.backgroundImage !== 'none') {
            bgV = {
              i: vcs.backgroundImage, c: vcs.backgroundColor, s: vcs.backgroundSize,
              r: vcs.backgroundRepeat, p: vcs.backgroundPosition,
              o: vcs.backgroundOrigin, k: vcs.backgroundClip
            };
          }
        } catch (e3) { }
        SNAPS[k] = {
          html: v.innerHTML, sy: window.scrollY || 0, vars: vars, t: Date.now(),
          pt: padV.pt, pb: padV.pb, pl: padV.pl, pr: padV.pr, bg: bgV
        };
        if (SNAP_ORDER.indexOf(k) < 0) SNAP_ORDER.push(k);
        while (SNAP_ORDER.length > 6) { delete SNAPS[SNAP_ORDER.shift()]; }
      } catch (e) { }
    }, 220);
  }

  // v996：快照里的滚动位置必须跟着滚动实时更新。原来只在「渲染完 220ms」记一次，
  // 用户在页面里滚过之后就不更新了 —— 返回时套用的还是那个过期值，
  // 表现就是「左滑回首页，首页像又往下走（或往上跳）了一段」。
  // v998：那段上留白同理 —— 顶栏收起（no-top↔has-top）、横竖屏都会改变量，
  // 只记一次就会在落位时跳，所以跟 sy 一起刷新。
  (function watchScrollForSnap() {
    var pend = 0;
    function refresh() {
      try {
        var s = SNAPS[navKey()];
        if (!s) return;
        s.sy = Math.round(window.scrollY || window.pageYOffset || 0);
        var v = document.getElementById('view');
        if (v) { var p = snapPadOf(v); s.pt = p.pt; s.pb = p.pb; s.pl = p.pl; s.pr = p.pr; }
      } catch (e) { }
    }
    window.addEventListener('scroll', function () {
      if (pend) return;
      pend = 1;
      setTimeout(function () { pend = 0; refresh(); }, 80);
    }, { passive: true });
    window.addEventListener('resize', function () {
      clearTimeout(watchScrollForSnap.t);
      watchScrollForSnap.t = setTimeout(refresh, 220);
    });
    window.addEventListener('orientationchange', function () {
      clearTimeout(watchScrollForSnap.t);
      watchScrollForSnap.t = setTimeout(refresh, 320);
    });
  })();

  function syncHist() {
    // v1405：走势图页签不占历史（见 navKey(noSub) 注释）
    var k = navKey(state.tool === 'trend');
    if (k === HISTKEY) return;
    var firstInit = (HISTKEY === '');
    HISTKEY = k;
    try {
      // 第一条用 replaceState：进站时的这一层不额外占一条，按返回就直接交给系统
      if (firstInit) { history.replaceState({ ssq: k }, ''); HISTSTACK = [k]; }
      else { history.pushState({ ssq: k, n: 1 }, ''); HISTSTACK.push(k); if (HISTSTACK.length > 24) HISTSTACK.shift(); }
    } catch (e) { /* 某些壳里不允许改历史，忽略 */ }
  }
  window.addEventListener('popstate', function (e) {
    // v984：记一笔「系统/原生手势已经退过一层」，滑返提交时据此避免再退一次
    try { window.__popAt = Date.now(); } catch (e0) {}
    var rd = document.getElementById('nxpRead');
    if (rd && rd.classList.contains('on')) {
      rd.classList.remove('on');
      // v1171：阅读层自己压过一条历史时（NXPH=true），这一退退掉的就是它自己那条，
      // 脚下的条目本来就是列表页 —— 再 push 一条同 key 的会留下「重复项」：
      // 之后滑返回先退到重复项上，渲染的还是同一页，看起来就是「滑一下没动」，
      // 要多滑一两次才真的退回上一级（经验技巧 / 情报资讯 / 中奖新闻都会中）。
      // 只有阅读层没占历史（NXPH=false）时，刚才退掉的才是列表页那条，得补回来。
      if (window.NXPH) {
        window.NXPH = false;
      } else {
        try { if (HISTKEY) history.pushState({ ssq: HISTKEY, n: 1 }, ''); } catch (er) {}
      }
      return;
    }
    if (window.__nxpPop) {
      window.__nxpPop = false;
      // v1028：这条分支是我们自己 history.back() 退掉阅读层那条，退完 state 本来就是列表页 —— 
      // 再 push 一次就会留下一条重复项，下一次返回退到重复项上，render() 重渲染同一页，
      // 表现就是「滑了没反应」（要点两三次）。只有 state 真的丢了才补。
      var _ps = (e && e.state) || history.state || {};
      if (!_ps.ssq) { try { if (HISTKEY) history.pushState({ ssq: HISTKEY, n: 1 }, ''); } catch (er) {} }
      return;
    }
    var st = (e && e.state) || history.state || {};
    var k = st.ssq;
    if (!k) return;                       // 系统层的上一条，交给浏览器/壳自己处理
    POPPING = true;
    HISTKEY = k;
    // v1032：不再无条件 pop 一格。多轮「点页签 + 滑返」混着用之后，栈里会留下
    // 已经失效的条目，栈顶和真实 state 对不上 —— peek() 于是把「上一页」算成
    // 一个早已离开的页签，滑一下不是回首页而是横跳到别的页签，看起来就是
    // 「滑了没回去，要再滑」。这里直接把栈截到 k 真正所在的位置。
    var _hi = HISTSTACK.lastIndexOf(k);
    if (_hi >= 0) HISTSTACK.length = _hi + 1;
    else HISTSTACK = [k];
    navRestore(k);
    render();
    POPPING = false;
    // v985：新页已经渲染完，滑返的幽灵层可以开始滑走了
    try { window.__popDone = Date.now(); } catch (e1) {}
  });

  // ---------- 横向滑动返回（v970：跟手位移 + 上一页目标预览 + 提交/回弹两段式） ----------
  // 目标页：先问浏览器历史（我们压进去的那条），再问内部来源栈 NAV，最后按二级页归位；
  // 每次起手都把「要回哪一页」算出来贴在预览层上，用户拖到一半就知道会回到哪。
  function swToolName(k) {
    for (var i = 0; i < TILES.length; i++) if (TILES[i].go === k) return TILES[i].t;
    var m = { tools: '走势图', charts: '走势图', toolbox: '工具箱', member: '会员专区', community: '社区互动', my: '我的', mine: '我的' };
    return m[k] || '上一页';
  }
  function swTabName(t) {
    var m = { home: '首页', draw: '开奖', rec: '推荐', tools: '走势图', mine: '我的' };
    return m[t] || '上一页';
  }
  function swPageName(tab, tool, detail, comm, cmTopic) {
    if (cmTopic) return '社区互动';
    if (detail) return '开奖详情';
    if (tool) return swToolName(tool);
    if (comm) return '社区互动';
    // 图表 / 工具拆页后，同一个容器按 toolTab 起名
    if (tab === 'tools') return state.toolTab === 'tool' ? '工具箱' : '走势图';
    return swTabName(tab);
  }

  // v987：判断这一层是不是「自带左缘回退手势的 iOS 浏览器 / iOS 壳」。
  // v1149：iOS 壳（WKWebView + allowsBackForwardNavigationGestures）也算进去 —— 之前壳里
  // 认不出来（SW_SYS=0），系统手势退一层、我们再退一层，就成了「一次滑两级」。现在边缘
  // 这 24px 一律让给系统（系统那套有原生跟手动画、不闪），屏幕中间仍走自己的滑返。
  // 安卓壳没有系统手势，不受影响。
  var SW_SYS = (function () {
    try {
      var ua = navigator.userAgent || '';
      if (/[?&]app=1(&|$)/.test(location.search || '')) return 0;   // 声明过「壳里没有系统手势」
      if (!/iPhone|iPad|iPod/.test(ua)) return 0;
      var safariTok = /Safari\//.test(ua), inShell = false;
      try { inShell = (window.__XCZ_SW == 1); } catch (e1) { }   // 1.15 起壳里会打这个标记：系统左缘手势是开着的
      try { if (!inShell) inShell = (navigator.standalone === true); } catch (e2) { }
      try { if (!inShell && matchMedia) inShell = matchMedia('(display-mode: standalone)').matches; } catch (e3) { }
      return (safariTok || inShell) ? 24 : 0;
    } catch (e) { return 0; }
  })();
  function initSwipe() {
    if (window.__swipeBound) return;
    window.__swipeBound = 1;
    var SCR = '.live-strip,.gridwrap,.gtbs,.gtfix,.trend-tools,.asst-list,.strip,.tk-shot,.tbl-wrap';
    var BLK = '.skc-machine,.skc-drum,.skc-hole,.calc-pad,textarea,select,input';
    var RM = false;
    try { RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
    var W = 375, on = false, axis = '', simple = false;
    var x0 = 0, y0 = 0, dx = 0, lx = 0, lt = 0, vx = 0, phase = 'idle', keepTap = 0, phaseT = 0;
    var sy0 = 0;                      // v1021：按下时的滚动位置，判定成横滑后要把误滚的那一截还回去
    var tgt = null, pl = null, snapEl = null;
    var hsHold = null;                // v1016：起手点所在的横向滚动区（有就不抢它右滑）
    var edgeN = 36;                   // v1019：本次起手的热区宽度（一级页签贴边，二级页全屏）
    var swRoot = 0;                   // v1025：本次手势起手在一级页签层
    var _snapT = 0, _mvMax = 0;       // v1028：预建快照的延时器 / 本次手势最大横向位移
    // v1047：拖动期改成「幽灵承载」—— 跟着手指走的是一张 fixed 的整页克隆，
    // #view 自己全程不写 transform。
    // 为什么值得换：原来拖动时给 #view 加 translate3d，它按整页高度（首页近 3000px）
    // 变成一个巨型合成层；松手落位把 transform 清掉，这一层要重新光栅化回主层，
    // 真机固定 43~57ms，就是日志里一直挂在「卡在:settle」的那几帧。
    // 层常驻（v1039）能省掉它，但整页每秒都在变，滚到哪都要重光栅，反而全局卡，已回滚。
    // 换成 ghost：被平移的是一张 100% 视口大小、被 .sw-ghost-outer 裁住的克隆层，
    // #view 从头到尾没成过层 —— 落位时没有层可拆，那 45ms 直接不存在。
    // 想退回旧行为：把下面这个开关改成 false，其余照旧。
    var SW_GHOST_DRAG = true;
    var SW_WARM_GHOST = true;   // v1073：闲时预建幽灵（改成 false 就退回拖动第一帧现建）
    var dragGh = null, dragGhOuter = null;   // 拖动期正在用的幽灵板 / 它的裁剪外层
    var warmGh = null, warmGhKey = '', warmSy = 0, warmT = 0;   // v1073：闲时预建的幽灵
    // v1075：闲时预建的「上一页快照」。同一个病根：begin() 里 buildSnap 当场克隆整页、
    // 挂进预览板，那笔首绘落在拖动第一两帧上（真机日志「卡在:拖 序列@83:62」）。
    var warmSnapEl = null, warmSnapBox = null, warmSnapKey = '', warmSnapSy = 0, warmSnapT = 0;
    // v1048：落位时拆掉一棵整页克隆（首页 300 节点、开奖页 493 节点）不是免费的 ——
    // DOM 掉一颗子树，样式和布局都要跟着重算一遍，真机这一下就是 30~40ms。
    // 幽灵此刻已经滑出屏幕，晚 400ms 再删用户完全看不出；下一次拖动开始前会先清干净。
    var _ghostDead = null, _ghostKillT = 0;

    /* v1080：动效重做 —— 「真身搬运 + 预换页」。
       前面十几版都在同一件事上打补丁：拖动开始时克隆一棵整页 DOM 当幽灵。
       克隆本身不贵（本机基准：299 节点克隆+挂载+强制布局共 9ms），贵的是
       这棵新树在真机上要完整走一遍「样式 → 布局 → 生成绘制指令 → 光栅化」。
       那是 30~50ms，而且必须落在手指移动的头一两帧上 —— 冷启动的代价躲不掉。
       真正的系统级做法（iOS 的 UINavigationController）从不克隆：它把两个
       view 都留在窗口里，出栈时只是把两个已有纹理平移。我们没有「两个 view」，
       但页面栈（PAGEDOM）里本来就存着上一页的**真身节点**。
       所以这里换个顺序：拖动一开始就把当前页真身整棵搬进页面栈、把目标页真身
       搬进 #view，然后让当前页真身挂到固定层上滑走。全程零克隆、零解析，
       搬的每一块内容都已经在屏幕上画过一次。
       代价：滑到一半取消时要原样搬回去（一次对称的移动，画面不动，看不出）。 */
    var SW_LIVE = true;
    // v1077：不变量 —— 预换页成功时 #view 里放的是上一页，被幽灵盖着；取消时把
    // 手里这棵当前页真身（liveFrag）原样搬回去。幽灵层本身一律由 dragGhostUp() 提供。
    var liveOn = false, liveFrag = null, liveBox = null;
    // ===== v1090 滑返用「原生截图」当载体 =====
    // 拖动第一帧那 40~50ms，一路量下来最后落在「把一整屏内容画出来」这件事上：
    // JS 只花 0~8ms，contain / content-visibility / opacity 预热全试过，一帧不掉。
    // 换个思路 —— 这一屏用户本来就看得见，只是需要它整体右移。那就别让浏览器再画：
    // iOS 壳里加了一个截图桥（WKSnapshotConfiguration），闲时把当前视口拍成一张 JPEG
    // 回传给网页；手指按下时只把这张图平移，DOM 一像素不参与合成。
    // 这是微信/支付宝 WebView 里交互式返回的真实做法：动的是一张图，不是一个页面。
    var SW_SHOT_ON = true;
    var liveShot = false;
    var _shot = { key: '', b64: '', t: 0 };
    var _shotReqT = 0;
    function swShotBridge() {      try {
        return (window.webkit && window.webkit.messageHandlers &&
          window.webkit.messageHandlers.swshot) || null;
      } catch (e) { return null; }
    }
    // v1093：截图 key 里那个滚动位置**按 4px 取整**。
    // 原来用 Math.round(scrollY) 精确到 1 像素：滚动停下时手指的回弹、惯性收尾会让
    // scrollY 在 0~3px 之间晃，请求时记的是 812、按下时读到 810，key 就不相等 ——
    // 图明明在手上却判成「没命中」，于是退回那条又要搬节点又要补偿的老路。
    // 取整 4px 之后这点抖动抹平，图上最多偏 3px，肉眼看不出来。
    function qSy() {
      return (Math.round((window.scrollY || 0) / 4)) * 4;
    }
    window.__swShotSet = function (key, b64) {
      try {
        _shot = { key: String(key || ''), b64: String(b64 || ''), t: Date.now() };
        _shotGot = 1;
        if (!_shotGotLog) { _shotGotLog = 1; swLog('  截图桥 已回图 ' + Math.round(_shot.b64.length / 1024) + 'KB'); }
        shotPreLoad();
      } catch (e) { }
    };
    // v1098：图一到就先解码、先画一次，别把账挂在手指按下那一帧。
    // 探针实测：截图路径第一次跑通后，拖动段冒出一帧 250ms —— 那是 393×852 的图
    // 首次解码 + 首次上屏。opacity:.01 的层浏览器照样会画（v1087 已实锤），
    // 挂一个几乎看不见的层把它预热掉，后面用同一张 src 的 Image 就能吃到解码缓存。
    var _shotPreEl = null;
    function shotPreLoad() {
      try {
        if (!_shot.b64) return;
        var h = (window.innerHeight || 852);
        var el = new Image();
        el.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:' + h +
          'px;opacity:.01;pointer-events:none;z-index:1;object-fit:fill';
        el.src = 'data:image/jpeg;base64,' + _shot.b64;
        (document.body || document.documentElement).appendChild(el);
        if (_shotPreEl && _shotPreEl.parentNode) {
          try { _shotPreEl.parentNode.removeChild(_shotPreEl); } catch (e2) { }
        }
        _shotPreEl = el;
      } catch (e) { }
    }
    var _shotGot = 0, _shotGotLog = 0, _shotNoBridge = 0;
    // v1095 诊断口子：让自检脚本能算出「此刻这张图的正确 key」，
    // 从而在没有 iOS 壳的 headless 里把截图那条路整条走一遍。
    window.__swKey = function () { return navKey() + '@' + qSy(); };
    // 闲时让壳拍一张。key 里带滚动位置：这张图是「那一屏」的拷贝，滚过就对不上了。
    function shotWarmSoon() {
      if (!SW_SHOT_ON) return;
      var br = swShotBridge();
      if (!br) {
        // v1095：桥不存在时不再静默。真机上一直没出现「截图载体 命中」，
        // 到底是壳没注册 handler、还是注册了但没回图、还是回了图对不上 key，
        // 光看外部行为分不出来。这里把三种情况各打一行，一次就能定位。
        if (!_shotNoBridge) { _shotNoBridge = 1; swLog('  截图桥 不可用（壳未注册 swshot）'); }
        return;
      }
      // v1093：700 → 120ms。原来是「700ms 内只请求一次」，而壳里自己还有一道 0.55s 节流，
      // 两道叠起来等于滚动停下后近 1 秒才有一张新图；用户滚两下就划，永远在等图。
      // 现在网页侧几乎不拦（滚动一停就递），真正的频率交给壳去控。
      if (Date.now() - _shotReqT < 120) return;
      _shotReqT = Date.now();
      try {
        br.postMessage({ cmd: 'warm', key: navKey() + '@' + qSy() });
      } catch (e) { }
    }
    function shotTake(key) {
      if (!SW_SHOT_ON || !_shot.b64) return null;
      if (_shot.key !== key) return null;
      // v1093：5000 → 8000ms。整页内容在几百毫秒里不会变，图龄放宽只是多给几次命中机会。
      if (Date.now() - _shot.t > 8000) return null;
      return _shot;
    }
    // 起手时试一次：命中就整条路都改成「平移一张图」，什么都不重建。
    function shotUp() {
      if (!SW_SHOT_ON || liveOn) return false;
      var v = vwEl(); if (!v) return false;
      var curKey = navKey(), syRaw = Math.round(window.scrollY || 0), sy = qSy();
      var s = shotTake(curKey + '@' + sy);
      if (!s) {
        // v1095：没命中也说清是哪种没命中
        if (!_shot.b64) swLog('  截图 未命中：壳还没回图');
        else if (_shot.key !== (curKey + '@' + sy)) {
          swLog('  截图 未命中：key 不符 (来' + String(_shot.key).slice(-14) +
            ' / 用' + (curKey + '@' + sy).slice(-14) + ')');
        } else swLog('  截图 未命中：图太旧');
        return false;
      }
      var outer = null, wrap = null, vc = null;
      // 有预热好的幽灵就只借它的壳（把里面的克隆倒掉），没有就现建一个最轻的
      if (SW_WARM_GHOST !== false && warmGh && warmGh.parentNode) {
        try {
          wrap = warmGh; outer = wrap.parentNode; vc = wrap.firstChild;
          warmGh = null; warmGhKey = ''; warmSy = 0;
          outer.style.opacity = '';
          while (vc.firstChild) vc.removeChild(vc.firstChild);
        } catch (e0) { wrap = null; outer = null; vc = null; }
      }
      if (!wrap) {
        try {
          outer = document.createElement('div');
          outer.className = 'sw-ghost-outer'; outer.style.opacity = '1';
          wrap = document.createElement('div');
          wrap.className = 'sw-ghost';
          vc = document.createElement('div');
          vc.className = 'sw-snap-in';
          vc.style.height = (window.innerHeight || 852) + 'px';
          wrap.appendChild(vc); outer.appendChild(wrap);
        } catch (e1) { return false; }
      }
      var _du = 'data:image/jpeg;base64,' + s.b64;
      // v1100：试过把 __swShotSet 里那张预热图「整个元素搬过来复用」，想省掉光栅化 ——
      // 实测更糟：换父节点 + 清 cssText 之后这一层得重排重画，拖动段冒出一帧 618ms，
      // 比新建元素还贵一倍。元素复用这条路不通，就停在「预解码预热 + 新建 Image」。
      // 新建 Image 用同一个 dataURL，解码吃缓存，只剩一次光栅化。
      var img = new Image();
      img.src = _du;
      // v1093：再补一刀 —— 高度直接写像素。`height:100%` 要能解析，前提是父级有确定高度；
      // 借预热壳的时候 vc 是 `.sw-snap-in`（只写了 width:100%，高度 auto），
      // 100% 落到 auto 上会退回按图片自身比例算，于是图矮了一截、底部露出一条真实页面。
      // 这里把 vc 和图各钉一次像素高，谁借谁建都不会错。
      var _vh = (window.innerHeight || 852);
      try { vc.style.height = _vh + 'px'; } catch (eV) { }
      img.style.cssText = 'display:block;width:100%;height:' + _vh +
        'px;object-fit:fill;pointer-events:none';
      img.src = 'data:image/jpeg;base64,' + s.b64;
      try { vc.appendChild(img); } catch (e2) { }
      if (!outer.parentNode) { try { document.body.appendChild(outer); } catch (e3) { return false; } }
      // 顶栏/底栏交给截图，否则同一块内容会被画两遍（真机上就是头顶和底部各叠一层）
      try { document.documentElement.classList.add('sw-shot'); } catch (e5) { }
      // 真身整块藏起来（不搬、不出文档）：拖动期露出的当前页由这张图顶着，
      // #view 一个节点都不动，也就没有「搬走→塌高→整文档重排」那一笔。
      // v1105：回滚 v1101。那一版为了省落位那 250ms 把 #view 改成不隐藏，想让被盖住的
      // 真页一直留在层缓存里 —— 真机实测根本没省（`卡在:撤幽灵` 仍是 241~259ms），
      // 反倒让拖动期多画一份，画面还更容易出残留。这里回到 v1090 的老规矩：
      // 拖动期 #view 藏起来，落位那笔「补画一屏」该付就付，不再动它。
      try { v.style.visibility = 'hidden'; } catch (e4) { }
      liveGhWrap = wrap; liveGhOuter = outer; liveVc = vc;
      // v1096：这里原来写的是 fpCur —— 那是 liveUp() 里的**局部变量**，在 shotUp 里根本不存在。
      // 于是 shotUp 每一轮都在这一行抛 ReferenceError，被 paint() 里一个空的 catch 咽掉，
      // 表现就是「日志里永远看不到截图命中、永远退回预换页」，而外面完全看不出报错。
      // 当前页的指纹本来就在页面栈的当前记录上，从这里取。
      livePrevKey = curKey; livePrevSy = syRaw;
      livePrevFp = '';
      try { if (_pgCur && _pgCur.fp) livePrevFp = _pgCur.fp; } catch (eF) { }
      // v1093：落位后要滚回的是「上一页原来的位置」，不是死 0。
      // 原来写死 0，等于每次滑返都把上一页拽回顶部 —— 用户明明停在中间，回去一看跳到最上面。
      try { var _pe = peek(); livePeSy = (_pe && _pe.sy) || 0; } catch (eP) { livePeSy = 0; }
      liveShot = true; liveOn = true;
      swLog('  截图载体 命中 ' + Math.round((Date.now() - s.t)) + 'ms前 ' +
        Math.round(s.b64.length / 1024) + 'KB');
      return true;
    }
    // v1079：预换页换成「真身搬迁 + 复用预热载具」。
    // 上一版（v1077）把当前页整棵塞进 DocumentFragment 攥着，结果手指还在屏幕上、
    // touchstart 的 target 已经被移出文档 —— Chromium 直接冻结整条手势序列：
    // 本机实测 7 个 touchmove 只到 1 个，touchend 一个都不派发，end() 根本没跑。
    // 现在真身始终留在文档里：挂进预热好的 .sw-ghost 载具（换父节点，不脱离文档），
    // 手势照常走；也不新建层、不克隆，成本压到只挪节点。
    var liveGhWrap = null, liveGhOuter = null, liveVc = null;
    // v1084：当前页真身搬出 #view 之后的落点。必须是「在文档里、但完全不参与布局绘制」的地方：
    // 放 DocumentFragment 会让手势当场冻结（v1077 实锤），放可见载具又会整页重排（v1079 实测每帧 34~50ms）。
    // display:none 的子树既不排版也不绘制，同时节点仍属于文档，touchstart 的 target 不会失效。
    var liveHold = null;
    var liveViewH = 0;   // v1088：拖动期钉住 #view 时记下的原高度，落位要撤
    function liveHoldBox() {
      if (liveHold && liveHold.parentNode) return liveHold;
      liveHold = document.createElement('div');
      liveHold.id = 'swLiveHold';
      liveHold.style.cssText = 'display:none';
      (document.querySelector('.app') || document.body).appendChild(liveHold);
      return liveHold;
    }
    var livePageWrap = null, livePeSy = 0;
    var livePrevKey = '', livePrevSy = 0, livePrevFp = '';
    var liveFail = false;   // 本次手势里真身搬运失败过，别再每帧重试

    /* v1052：落位后「静止状态下闪一下」的收尾。
       幽灵和快照各是一个 position:fixed 的整屏层，它们从文档里消失的那一帧，
       浏览器必须把底下的整页重新画一遍 —— 真机上就是落位后约 0.4 秒那一下 50ms+
       （日志里「卡在:settle」），也就是用户说的「返回之后又晃一下」。
       这一下躲不掉（底层之前被遮挡剔除了，现在必须补画），但可以换个时机发生：
       不放在画面静止时单独闪，而是等用户下一次碰屏幕 —— 那时画面本来就在变，
       这一下重绘混在正常交互里，没人看得出来。3 秒兜底，防止用户一直不碰屏幕。 */
    var _pendingKill = [], _killGuardT = 0;
    function flushKill() {
      clearTimeout(_killGuardT);
      var list = _pendingKill;
      _pendingKill = [];
      var nodes = [];
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].parentNode) nodes.push(list[i]);
      if (!nodes.length) return;
      // v1052：两棵整页树（首页 301 + 开奖页 493 节点）一次性摘掉，会在同一帧里
      // 触发样式重算 + 布局 + 重绘，还是一个大帧。这里摊成几拍：每帧摘一棵、每棵分 3 次摘完，
      // 单帧成本压到 32ms 以下（保留帧率门槛），用户完全看不出。
      var idx = 0;
      (function step() {
        var n = nodes[idx++];
        if (!n) return;
        var kids = Array.prototype.slice.call(n.childNodes);
        var j = 0, per = Math.ceil(kids.length / 3) || 1;
        (function beat() {
          var c = 0;
          while (j < kids.length && c < per) {
            try { n.removeChild(kids[j]); } catch (e) { }
            j++; c++;
          }
          if (j < kids.length) {
            requestAnimationFrame(beat);
          } else {
            try { if (n.parentNode) n.parentNode.removeChild(n); } catch (e) { }
            if (idx < nodes.length) requestAnimationFrame(step);
          }
        })();
      })();
    }
    function pushKill(node) {
      if (!node) return;
      _pendingKill.push(node);
      if (_pendingKill.length > 6) _pendingKill.shift();
      clearTimeout(_killGuardT);
      _killGuardT = setTimeout(flushKill, 3000);
    }
    window.__killQ = function () { return _pendingKill.length; };
    var EDGE = 36;                    // 左缘起手带（26→32→36：指腹按下去有 30px 宽，26 经常够不着）

    function vwEl() { return document.getElementById('view'); }
    function plateEl() {
      if (pl && pl.parentNode) return pl;
      pl = document.getElementById('swBack');
      if (!pl) {
        pl = document.createElement('div');
        pl.id = 'swBack';
        pl.className = 'sw-back';
        pl.innerHTML = '<div class="sw-back-in">' +
          '<div class="sw-back-pill"><i class="sw-back-ic"></i><b id="swBackT">上一页</b></div>' +
          '<div class="sw-back-hint">松手返回上一页</div>' +
          '<div class="sw-back-sk"><i></i><i></i><i></i><i></i></div>' +
          '</div>';
        (document.querySelector('.app') || document.body).appendChild(pl);
      }
      return pl;
    }
    // 用快照拼一张「上一页真页」：宽度一屏，内部抵消原来的滚动位置
    function buildSnap(k) {
      if (_snapDead) {                       // v1050：上一轮落位遗留的快照，先清掉再建新的
        clearTimeout(_snapKillT);
        if (_snapDead.parentNode) _snapDead.parentNode.removeChild(_snapDead);
        _snapDead = null;
      }
      var s = SNAPS[k];
      if (!s || !s.html) return null;
      var w = document.createElement('div');
      w.className = 'sw-snap';
      w.style.width = W + 'px';
      // v1085：快照这层以前是「整页高」，一页 3000px —— 拖动第一帧要光栅化一整张
      // 3000×393 的位图，真机上量到 34~67ms，正好落在手指刚开始动的那一下。
      // 实际它只会被露出来一屏（外层 .sw-back 就是 inset:0 + overflow:hidden），
      // 所以这里直接把高度裁到一屏，inner 的 -sy 平移把「当前那一屏」摆进这个窗口，
      // 栅格化面积从 3000px 掉到 852px，画出来的东西一个像素都没少。
      try {
        w.style.height = (window.innerHeight || 852) + 'px';
        w.style.overflow = 'hidden';
      } catch (e0s) { }
      try {
        if (s.vars) for (var i = 0; i < s.vars.length; i++) {
          if (s.vars[i][1]) w.style.setProperty(s.vars[i][0], s.vars[i][1]);
        }
      } catch (e) { }
      var inner = document.createElement('div');
      // v1008：不再给快照挂 .view 这层壳。挂上之后，拖动时 body 处于 no-top+sub-top，
      // `body.sub-top .view{padding-top:0!important}` 会连 inline 的上留白一起按掉，
      // 而落位切回真页时那段留白又回来 —— 用户看到的就是「整个首页往上弹」。
      // 改成纯 .sw-snap-in，四个方向的内边距按快照时刻 #view 的实测值写 inline，
      // 快照自洽，不再受 body 状态切换与那些 !important 规则影响。
      inner.className = 'sw-snap-in';
      // v1052：能拿到页面栈里那一页的真身，就用它的克隆当快照，不再用 innerHTML 重造。
      // 这条路只保留了「字符串意义上」的页面：运行时加的 class、内联样式、动态插入的
      // 节点全丢，滚动位置也是另记的一份 —— 落位换回真页时必然对不齐。
      // v998 补上留白、v1008 去掉 .view 壳、v1030 抄背景色，修的都是同一件事的不同碎片。
      // 直接用真身的克隆，快照和真页就是同一棵树的两次快照，对齐问题从根上消失。
      var _pe2 = (PAGE_CACHE_ON && PAGEDOM[k]) ? PAGEDOM[k] : null;
      var _useReal = !!(_pe2 && _pe2.frag && _pe2.frag.firstChild && (Date.now() - _pe2.t) < PAGE_MS);
      if (_useReal) {
        inner.appendChild(_pe2.frag.cloneNode(true));
        // cloneNode 不带走表单的当前值，按原树逐个补一遍
        try {
          var _si = _pe2.frag.querySelectorAll('input,textarea');
          var _di = inner.querySelectorAll('input,textarea');
          for (var _ii = 0; _ii < _si.length && _ii < _di.length; _ii++) {
            if (_si[_ii].type === 'checkbox' || _si[_ii].type === 'radio') _di[_ii].checked = _si[_ii].checked;
            else _di[_ii].value = _si[_ii].value;
          }
        } catch (e6) { }
      } else {
        inner.innerHTML = s.html;
      }
      // v1030：快照只装了 #view.innerHTML，丢掉了 .view 自己那层顶部渐变
      // （@media 520 下是 linear-gradient(180deg,#f0f5fe 0,#f3f7ff 120px,transparent 210px)）。
      // 于是拖动中露出的其实是底层的 .app/--bgimg，比真页顶部暗 11~18 个色阶；
      // 一松手切回真页立刻跳亮 —— 用户看到的就是「首页顶部背景闪一下色调」。
      // 这里把快照时刻 .view 的整层背景抄到快照内层上，快照与真页顶部同色。
      if (s.bg) {
        inner.style.backgroundImage = s.bg.i;
        inner.style.backgroundColor = s.bg.c;
        inner.style.backgroundSize = s.bg.s;
        inner.style.backgroundRepeat = s.bg.r;
        inner.style.backgroundPosition = s.bg.p;
        inner.style.backgroundOrigin = s.bg.o;
        inner.style.backgroundClip = s.bg.k;
        // 快照会被 translate3d 平移，fixed 会跟着元素跑、位置全错，一律按 scroll 处理
        inner.style.backgroundAttachment = 'scroll';
      }
      // v998/v1006：补回 .view 那层留白，让预览与真页同一坐标（不补就是落位时整页跳动）
      if (s.pt) inner.style.paddingTop = s.pt + 'px';
      if (s.pb) inner.style.paddingBottom = s.pb + 'px';
      if (s.pl) inner.style.paddingLeft = s.pl + 'px';
      if (s.pr) inner.style.paddingRight = s.pr + 'px';
      // v1052：滚动位置优先用真身记的那个（node 摘下来之前量的，准），副本路径才回头看 s.sy
      inner.style.transform = 'translate3d(0,' + (-(_useReal ? (_pe2.sy || 0) : (s.sy || 0))) + 'px,0)';
      w.appendChild(inner);
      return w;
    }
    function dropSnap() {
      if (snapEl && snapEl.parentNode) snapEl.parentNode.removeChild(snapEl);
      snapEl = null;
      if (pl) pl.classList.remove('sw-real');
    }
    // v1050：落位时撤快照也要拆一棵整页子树（首页 300 节点、开奖页 493 节点），
    // 和幽灵是同一笔开销。
    // v1052：上一版是延到 400ms 再删 —— 只是把这一下从落位帧挪到了「落位后 0.4 秒」，
    // 而那正好是用户刚松手、画面最静的时候，反而更刺眼（用户说的「返回之后又晃一下」）。
    // 现在排进 flushKill，等用户下一次碰屏幕时跟正常交互一起消化。
    var _snapDead = null, _snapKillT = 0;
    function dropSnapSoon() {
      var s = snapEl;
      snapEl = null;
      if (pl) pl.classList.remove('sw-real');
      if (!s) return;
      _snapDead = null;
      clearTimeout(_snapKillT);
      pushKill(s);
    }
    function blocked(tg) {
      return !!(tg && tg.closest && (tg.closest(SCR) || tg.closest(BLK)));
    }
    function ovKind() {
      if (document.getElementById('cmSheet')) return 'sheet';
      var lk = ['popLayer', 'thmOv', 'tkWinMask', 'tkOcrMask'];
      for (var i = 0; i < lk.length; i++) if (document.getElementById(lk[i])) return 'lock';
      return '';
    }
    function readerOn() {
      var el = document.getElementById('nxpRead');
      return !!(el && el.classList.contains('on'));
    }
    // 这次滑动会回到哪一页（与 BACK() 的判断同源）
    function peek() {
      if (ovKind() === 'lock') return { ok: 0 };
      if (ovKind() === 'sheet') return { ok: 1, kind: 'cm', label: '关闭本条' };
      if (readerOn()) return { ok: 1, kind: 'nxp', label: '资讯列表' };
      // 当前这一页是不是「一级页签」：只有页签互切才要求贴左缘起手；
      // 二级页（工具/详情/社区）回上一级任何时候都能滑，否则手感太挑地方
      function bottomPage(tab, tool, detail, comm) {   // 是不是「底栏五个页签」那一层
        if (tool || detail) return false;
        if (tab === 'tools') return !!comm;
        return tab === 'home' || tab === 'draw' || tab === 'rec' || tab === 'mine';
      }
      // 当前这一页是不是「一级页签」：v1025 起一级页签也全屏可滑。
      // 原来只有最左 36px 算返回，而首页/推荐/开奖这几页大都没有横向列表，
      // 用户从中间滑就完全没反应（「推荐页左滑返回还是不行」就是这么来的）。
      // 横向列表那一侧交给 hsHold 让位 + blocked() 双重保护，不会误抢。
      var curTab = bottomPage(state.tab, state.tool, state.detail, state.comm) && !state.cmTopic;
      // v1032：首页是最底层，左滑不该再有动作。
      // 原来这里会按历史退到「上一个页签」（点过推荐再点回首页，上一页就是推荐），
      // 用户滑回去又被打回推荐页，看着就是「滑了没回去，得再滑两三次」。
      if (curTab && state.tab === 'home') return { ok: 0 };
      var hb = false;
      try { hb = !!(history.state && history.state.n); } catch (e) { }
      var prev = HISTSTACK.length > 1 ? HISTSTACK[HISTSTACK.length - 2] : '';
      if (hb && prev) {
        var q = String(prev).split('|');
        return {
          ok: 1, kind: 'back', key: prev,
          label: swPageName(q[0], q[1], q[2], q[3] === '1', q[4]),
          edgeOnly: 0, root: curTab ? 1 : 0
        };
      }
      // 没有我们压进去的历史（直接刷新落在二级页）：逐级往上，回到本档根页
      var up = '', upKey = '';
      if (state.detail) {
        up = '开奖';
        upKey = [state.tab, state.tool, '', state.comm ? '1' : '0', state.cmTopic].join('|');
      } else if (state.tool) {
        up = swPageName(state.tab, '', '', '', '');
        upKey = [state.tab, '', '', state.comm ? '1' : '0', state.cmTopic].join('|');
      } else if (state.cmTopic) {
        up = '社区互动';
        upKey = [state.tab, state.tool, '', '1', ''].join('|');
      }
      if (up) return { ok: 1, kind: 'up', key: upKey, label: up, edgeOnly: 0 };
      return { ok: 0 };
    }
    // 底栏 / 顶部压盖是 fixed 的，不跟着走就会浮在上一页预览上面，像两张皮
    // v1010：底栏不再参与横向平移。它一跟着 dx 走，松手就要收回来，那一段位移
    // 在底部一条静止的深色上最扎眼 —— 用户感知就是「蹦」。现在底栏全程钉在原位，
    // 「旧页那条」由幽灵页里的克隆负责滑走，两条各自干活，谁都不用回位。
    // v1053：顶盖（.topcap，盖状态栏那 68px）也不再跟手。
    // 它就是「返回首页后顶部那块背景刷一下」的真凶：它是 fixed 纯色条，
    // 跟着 dx 横移出屏幕、松手再弹回 0 —— 一进一出就是一次闪现。
    // 原生 App 的转场里，状态栏和导航栏是窗口层，从不跟着页面平移，动的只有页面内容。
    // 当初让它跟手是怕它浮在上一页预览上像两张皮；但预览板里的 .topcap 早就 display:none
    // （style.css 7267），预览顶部本来空的，真顶盖钉住不动正好盖上去，比跟手更对齐。
    function follow(x, dur, ease) {
      // 顶盖全程钉在 top:0，不参与任何横向位移 —— 落位时它不需要回弹，也就不会闪。
    }
    function unfollow() {
      var els = document.querySelectorAll('.tabbar,.topcap,#nxpRead');
      for (var i = 0; i < els.length; i++) { els[i].style.transition = ''; els[i].style.transform = ''; }
      // v1054：投影只属于拖动期，任何一条收尾路径都要摘掉，否则会常驻在阅读层左边
      var rdU = document.getElementById('nxpRead');
      if (rdU) rdU.classList.remove('sw-rd-drag');
    }
    // v1080：把「当前页真身」搬进页面栈、「上一页真身」搬进 #view，再把当前页真身
    // 挂到一个固定裁剪层上当幽灵。全程只有节点搬迁，没有克隆、没有 HTML 解析。
    function liveUp() {
      if (!SW_LIVE || liveOn) return true;
      var _why = '';
      if (!tgt || !tgt.key) _why = '无目标';
      else if (tgt.kind === 'nxp' || tgt.kind === 'cm') _why = 'kind=' + tgt.kind;
      if (!_why) {
        var _v0 = vwEl();
        if (!_v0 || !_v0.firstChild) _why = '#view空';
        else {
          var _ck = _pgCur.dom || navKey();
          if (!_ck || _ck === tgt.key) _why = '同页:' + _ck;
          else {
            var _pe0 = PAGEDOM[tgt.key];
            if (!_pe0 || !_pe0.frag || !_pe0.frag.firstChild) _why = '无缓存:' + tgt.key + ' 栈=' + PAGE_ORDER.join(',');
            else if ((Date.now() - _pe0.t) >= PAGE_MS) _why = '过期:' + tgt.key;
          }
        }
      }
      if (_why) {
        var _vw = vwEl();
        swLog('  预换页 跳过 ' + _why + ' cur=' + (_pgCur.dom || '-') + ' nav=' + navKey() +
          ' vn=' + (_vw ? _vw.childNodes.length : -1) + ' 栈=' + PAGE_ORDER.join(','));
        return null;
      }
      if (!tgt || !tgt.key || tgt.kind === 'nxp' || tgt.kind === 'cm') return null;
      var v = vwEl();
      if (!v || !v.firstChild) return null;
      var curKey = _pgCur.dom || navKey();
      if (!curKey || curKey === tgt.key) return null;
      var pe = PAGEDOM[tgt.key];
      if (!pe || !pe.frag || !pe.frag.firstChild) return null;
      if ((Date.now() - pe.t) >= PAGE_MS) return null;
      var _t0 = (window.performance && performance.now) ? performance.now() : 0;
      var sy = window.scrollY || window.pageYOffset || 0;
      var fpCur = _pgCur.fp;

      // ① 领载具。优先用寓时预建好的那块 .sw-ghost（它是为这一页、这个滚动位置克隆的，
      // 结构和光栅都已经在，只需把里面那堆克隆倒掉换成真身）。
      // 不用预热层时现建一个空载具，结构完全一致。
      var outer = null, wrap = null, vc = null;
      var _useWarm = false;
      try {
        _useWarm = !!(SW_WARM_GHOST !== false && warmGh && warmGh.parentNode &&
          warmGhKey === curKey && Math.abs(sy - (warmSy || 0)) < 4);
      } catch (e1) { _useWarm = false; }
      if (_useWarm) {
        wrap = warmGh; outer = wrap.parentNode;
        warmGh = null; warmGhKey = ''; clearTimeout(warmT);
        try { outer.style.opacity = ''; } catch (e2) { }
        vc = wrap.firstChild;
        // v1084：**不再倒掉预热层里的克隆**。那坨克隆就是这一页在闲时已经画好的样子，
        // v1079 每次把它倒掉、再把真身搬进来 —— 等于把闲时付掉的绘制账重新付一遍，
        // 真机每一帧 34~50ms 就是这么来的。现在直接用它跟手，拖动期一个像素都不用重画。
        // contain / height / overflow / transform 也都在 warmBuild 里设好了，这里一个字都不写。
        // 克隆里带着一条底栏，而真底栏在拖动期是不动的（follow 已是空函数），留着会重影。
        // v1084：底栏克隆一定挂在 wrap 的最后一个孩子上（warmBuild 就是这么拼的），
        // 直接看 lastElementChild —— 用 querySelector('.tabbar') 会在整棵 3000px 子树上扫一遍，
        // 真机量到 5ms，全花在这。
        try {
          var _tbC = wrap.lastElementChild;
          if (_tbC && _tbC !== vc && _tbC.className &&
            String(_tbC.className).indexOf('tabbar') >= 0 && _tbC.parentNode) {
            _tbC.parentNode.removeChild(_tbC);
          }
        } catch (e2c) { }
      } else {
        outer = document.createElement('div');
        outer.className = 'sw-ghost-outer';
        outer.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:12;' +
          'overflow:hidden;pointer-events:none;contain:strict';
        wrap = document.createElement('div');
        wrap.className = 'sw-ghost';
        wrap.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;' +
          'pointer-events:none;overflow:hidden;will-change:transform;contain:strict;' +
          'background:var(--bg,#f2f4f8);transform:translate3d(0,0,0)';
        vc = document.createElement('div');
        vc.className = 'sw-live-body';
        vc.style.cssText = 'position:relative;width:100%;margin:0;padding:0;contain:content';
        // 没领到预热：现克隆一份（贵，但只有预热没赶上时才走这里）
        try {
          var _cli = v.cloneNode(true);
          _cli.removeAttribute('id');
          _cli.style.margin = '0';
          vc.appendChild(_cli);
        } catch (e2d) { }
        wrap.appendChild(vc);
        outer.appendChild(wrap);
        (document.querySelector('.app') || document.body).appendChild(outer);
      }
      if (!vc) return null;
      wrap.__outer = outer;
      // v1084：领到的预热载具在闲时已经把这些全设好了（height/overflow/transform/contain），
      // 这里只给「现建 + 现克隆」那条兜底补一次 —— 重复写相同的 style 也会让浏览器
      // 把 3000px 子树重排一遍，真机量到 6ms，正好压在起手那一帧上。
      if (!_useWarm) {
        try {
          vc.style.height = (window.innerHeight || 852) + 'px';
          vc.style.overflow = 'hidden';
          vc.style.transform = 'translate3d(0,' + (-sy) + 'px,0)';
        } catch (e3) { }
      }
      // 克隆要以手指按下时那一屏为准：-#view 的滚动位置已经在上面抵掉了

      // ② 当前页真身整棵搬出 #view，落到 display:none 的持有盒里。
      // v1084：不再搬进载具。载具里现在是「闲时已经画好的克隆」，真身进去就是让它重排重画；
      // 持有盒是 display:none，子树既不排版也不绘制，换父节点几乎不花钱；
      // 节点仍在文档里，touchstart 的 target 不失效，手势不会冻结（v1077 的教训）。
      var _tb = (window.performance && performance.now) ? performance.now() : 0;
      var _hold = liveHoldBox();
      // v1088：真身搬走以后 #view 会变成空盒子，flex:1 会把它的高度从 1000~3000px
      // 塌到一屏 —— 文档总高跟着变，浏览器要为此重排整个文档、滚动位置也可能被 clamp
      // （那个 clamp 又会触发 scroll 监听去重记快照）。真机 lay 6~13ms 多半是这一笔。
      // 所以先把 #view 钉在原高度：量出来，写死 height + flex 不伸缩。
      // v1089：这里原来写的是 `getBoundingClientRect().height + sy`，加错了。
      // #view 是纵向撑开的容器，它的 rect 高度本来就是「整页内容高」，跟滚动位置无关；
      // 再叠一个 sy，滚到 990px 时钉出来的就是 3000+990=3990 —— 真机日志里
      // `#view h=2804 / h=2736` 这些错乱高度、以及落位后内容只露一半，都是它。
      // 只取 rect 高度：写下去和原值一模一样，本身不产生重排，只是把空盒钉住。
      try {
        liveViewH = Math.round(v.getBoundingClientRect().height);
        if (liveViewH > 0) {
          v.style.height = liveViewH + 'px';
          v.style.flex = '0 0 auto';
        }
      } catch (eH) { }
      while (v.firstChild) _hold.appendChild(v.firstChild);
      if (PAGEDOM[curKey]) {
        delete PAGEDOM[curKey];
        var _ci = PAGE_ORDER.indexOf(curKey);
        if (_ci >= 0) PAGE_ORDER.splice(_ci, 1);
      }
      _pgCur = { dom: '', fp: '' };
      var _tc = (window.performance && performance.now) ? performance.now() : 0;

      // ③ 目标页真身搬进 #view。外面包一层用来做纵向补偿：拖动期 #view 的 scrollY
      // 还停在当前页的位置（拖动中途绝不能 scrollTo，会把手势断掉），
      // 差多少先用 translate 补掉，落位那一帧再「scrollTo + 撤 transform」一次性对齐。
      var _pi = PAGE_ORDER.indexOf(tgt.key);
      if (_pi >= 0) PAGE_ORDER.splice(_pi, 1);
      delete PAGEDOM[tgt.key];
      livePeSy = pe.sy || 0;
      var dy0 = sy - livePeSy;
      var pw = document.createElement('div');
      pw.className = 'sw-live-page';
      // v1085：拖动期连**布局**都不让它做。
      // `visibility:hidden` 只跳过绘制，布局照做 —— 目标页一整棵 3000px 塞进 #view，
      // 这笔布局在真机上是 40~60ms，正好砸在手指刚开始动的那一帧（日志 `@98:67:拖`）。
      // `content-visibility:hidden` 让这棵子树整个退出布局，只留一个占位高度；
      // 抬手 60ms 后（幽灵已滑走大半）再放出来，那一次布局的代价摊进滑走动画里。
      pw.style.cssText = 'position:relative;width:100%;content-visibility:hidden;' +
        'contain-intrinsic-size:auto ' + (window.innerHeight || 852) + 'px;' +
        (Math.abs(dy0) > 1 ? 'transform:translate3d(0,' + dy0 + 'px,0);will-change:transform' : '');
      while (pe.frag.firstChild) pw.appendChild(pe.frag.firstChild);
      // v1088：**拖动期不把目标页挂进 #view**。
      // content-visibility:hidden 只让它不排版，但 appendChild 本身仍要让 #view 的
      // 祖先链重算一遍（flex 重排、topcap 等），真机量到 lay 6~13ms —— 就压在
      // 手指刚开始动的那一帧上。目标页在拖动期本来也不显示（露的是快照），
      // 所以把它挂载整个挪到抬手之后（ghost 已滑走大半时才付这一次布局）。
      var _td = (window.performance && performance.now) ? performance.now() : 0;
      livePageWrap = pw;
      _pgCur = { dom: tgt.key, fp: pe.fp };

      liveGhWrap = wrap; liveGhOuter = outer; liveVc = vc;
      livePrevKey = curKey; livePrevSy = sy; livePrevFp = fpCur;
      liveOn = true;
      // 拖动期 #view 仍旧藏着，左手那半屏交给预热好的快照去露。
      // 原因：真身刚从 #view 搬进载具，它要重新布局+重画一次；如果这时 #view 也可见，
      // 等于同一屏内容画两份，本机量到拖动段 92~144ms 的长帧（v1075 同条件只要 33ms）。
      // 藏着以后露出的是 snapEl（已经光栅化过一次的克隆），成本回到老水平；
      // 落位时再按 v1050 的老办法提前 60ms 放开 #view，让首绘摊进滑走那 180ms。
      v.style.visibility = 'hidden';
      var _tePrev = (window.performance && performance.now) ? performance.now() : 0;
      // v1085【临时诊断】：`visibility:hidden` 只跳过绘制，**布局照做**。目标页一整棵
      // 3000px 刚被塞进 #view，它的布局成本不会写在「页1」那 1ms 里，而是在这一帧的帧末
      // 一次性结账 —— 真机拖动段那个 `@98:67:拖` 的单帧 67ms，最可能就是这一笔。
      // 这里主动逼一次布局并计时，把它从"猜"变成"量"。
      var _tlay = 0;
      try {
        var _tl0 = (window.performance && performance.now) ? performance.now() : 0;
        void v.offsetHeight;
        _tlay = (window.performance && performance.now) ? (performance.now() - _tl0) : 0;
      } catch (eL) { }
      var _te = (window.performance && performance.now) ? performance.now() : 0;
      // v1082【临时诊断】：把这一段的每一笔都摊开。真机上「预换页 Nms」只是个总数，
      // 到底是领载具、倒克隆、搬真身、搬目标页、还是 hidden 贵，一直没量过。
      var _pf = function (v2) { return (Math.round(v2 * 10) / 10); };
      swLog('  预换页 ' + curKey + ' ⇄ ' + tgt.key + ' ' +
        Math.round(_te - _t0) + 'ms' +
        (_useWarm ? ' 载具=预热' : ' 载具=新建') +
        ' 领' + _pf(_tb - _t0) + ' 搬' + _pf(_tc - _tb) +
        ' 页' + _pf(_td - _tc) + ' hid' + _pf(_tePrev - _td) + ' lay' + _pf(_tlay));
      return true;
    }
    // 没滑够：把两页原样换回去。此刻幽灵正压在最上面，#view 还是 hidden，
    // 所以这次对调用户一帧都看不见。
    function liveBack() {
      if (!liveOn) return;
      var v = vwEl();
      // v1090：截图载体这条路上什么都没搬（#view 里一直是当前页原样），
      // 所以这里只要把 #view 放开、滚回原位、撤掉那张图就够了。
      // 千万不能往下走 —— 下面会把 #view 的内容整棵摘进页面栈再从持有盒搬回，
      // 持有盒是空的，一走就白屏。
      if (liveShot) {
        try {
          if (v) v.style.visibility = '';
          window.scrollTo(0, livePrevSy);
        } catch (eS) { }
        liveDrop();
        return;
      }
      try {
        if (v) {
          // #view 里现在是上一页 —— 连同补偿层一起还原成 frag 存回页面栈
          var fragNext = document.createDocumentFragment();
          if (livePageWrap) {
            liveReveal(true);
            while (livePageWrap.firstChild) fragNext.appendChild(livePageWrap.firstChild);
            livePageWrap.style.transform = '';
            if (livePageWrap.parentNode) livePageWrap.parentNode.removeChild(livePageWrap);
          }
          while (v.firstChild) fragNext.appendChild(v.firstChild);
          if (_pgCur.dom) pagePut(_pgCur.dom, fragNext, livePeSy, _pgCur.fp);
          _pgCur = { dom: '', fp: '' };
          // 当前页真身从持有盒里搬回 #view
          if (liveHold) while (liveHold.firstChild) v.appendChild(liveHold.firstChild);
          _pgCur = { dom: livePrevKey, fp: livePrevFp };
          try { window.scrollTo(0, livePrevSy); } catch (e) { }
          liveUnpin();
          v.style.visibility = '';
        }
      } catch (e2) { }
      liveDrop();
    }
    // v1079：真身跟着载具一起滑走 —— 它不再需要了（用户已经离开了这一页）。
    // 但页面栈里要留一份，下次滑返回还能秒命中，不用重建整页。
    function liveDrop(keepCur, defer) {
      if (!liveOn) {
        liveGhWrap = liveGhOuter = liveVc = livePageWrap = null;
        try { document.documentElement.classList.remove('sw-shot'); } catch (e7) { }
        return;
      }
      // v1104：先把图藏起来，再去撤 sw-shot。
      // 顺序反了就是「双排底栏」：sw-shot 一撤，真底栏立刻回来，可截图里本来就拍进了
      // 一条底栏、那张图这会儿还在屏幕上 —— 上下各一条，用户截图拍到的就是这个。
      // 藏图这一步会触发「底下补画一屏」（就是 `卡在:撤幽灵` 那 250ms，本来也要付），
      // 补完再把真底栏放回来，两条不会同时出现在屏幕上。
      if (liveShot && liveGhOuter) {
        try { liveGhOuter.style.visibility = 'hidden'; } catch (eH0) { }
      }
      // v1109：defer —— 只记账，不当场揭示 #view、不摘 sw-shot、不拆载具。
      // 这三件事任意一件提前做，都会让「补画一屏」砸回落位动画里（v1101 就这么白改过）。
      var _deferShot = !!(defer && liveShot && keepCur);
      liveOn = false;
      liveShot = false;
      if (!_deferShot) {
        try { document.documentElement.classList.remove('sw-shot'); } catch (e6) { }
      }
      var v = vwEl();
      if (v && !_deferShot) v.style.visibility = '';
      liveUnpin();
      // v1079：把目标页外面那层补偿容器拆掉，内容原地放回 #view。
      // 不拆的话它会一直留在这里，下一次 pagePut 存进去的是一层 wrapper，
      // 下一次预换页又包一层 —— 连着滑十几轮，DOM 嵌套一层层叠上去（实测会崩渲染进程）。
      if (livePageWrap) {
        try {
          liveReveal(true);
          // 保险：万一 60ms 那次对齐没跑到，这里先补一次，免得拆掉容器后内容纵向错位
          if (livePageWrap.style.transform) liveLandPos();
          var _pp = livePageWrap.parentNode;
          if (_pp) {
            if (keepCur) {
              // v1089：滑走了就别再把这层内容插回去。抬手后 doAct() 已经把新页
              // 重建进 #view 了，这时候把 wrapper 的内容 insertBefore 过去，
              // 等于同一屏装两套页面 —— 真机日志里 `#view h=2804 / h=2736`
              // 和「页面只露出一半、另一半是上一页」，就是这里叠出来的。
              try { _pp.removeChild(livePageWrap); } catch (eR) { }
            } else {
              while (livePageWrap.firstChild) _pp.insertBefore(livePageWrap.firstChild, livePageWrap);
              _pp.removeChild(livePageWrap);
            }
          } else {
            // v1088：拖动期没挂（挂载已推迟到抬手后）。这条分支是「没滑够、原地弹回」，
            // 抬手后 60ms 那次挂载也可能还没跑到 —— 内容还在 wrapper 里，直接倒回 #view，
            // 否则这页就随引用一起丢了。
            livePageWrap.style.transform = '';
            if (v) while (livePageWrap.firstChild) v.appendChild(livePageWrap.firstChild);
          }
        } catch (eW) { }
        livePageWrap = null;
      }
      // 把真身从持有盒里摘出来存栈（持有盒随即空掉，下一次直接复用）
      if (keepCur && liveHold && livePrevKey) {
        try {
          var fr = document.createDocumentFragment();
          while (liveHold.firstChild) fr.appendChild(liveHold.firstChild);
          // v1090：截图载体这条路上持有盒本来就是空的（#view 一个节点都没搬），
          // 这时候再 pagePut 一个空 frag，会把页面栈里那份真身覆盖成空白 ——
          // 下一次滑返回就只剩骨架。有内容才存。
          if (fr.firstChild) pagePut(livePrevKey, fr, livePrevSy, livePrevFp);
        } catch (e0) { }
      }
      if (liveGhOuter) {
        try {
          // defer：这张图还得在屏上顶到 shotReveal 为止，既不进清理队列也不当帧拆
          if (_deferShot) {
            _shotOuter = liveGhOuter;
          } else if (keepCur) { pushKill(liveGhOuter); try { liveGhOuter.__killQueued = 1; } catch (eQ) { } }
          else if (liveGhOuter.parentNode) liveGhOuter.parentNode.removeChild(liveGhOuter);
        } catch (e1) { }
      }
      liveGhWrap = null; liveGhOuter = null; liveVc = null;
      livePageWrap = null;
      livePrevKey = ''; livePrevSy = 0; livePrevFp = '';
      if (_deferShot) {
        _shotRevealAt = Date.now() + 300;
        clearTimeout(_shotRevT);
        _shotRevT = setTimeout(shotReveal, 300);
      }
    }
    // v1109：把「揭示 #view」单独拎出来，延到落位动画走完、画面静止之后。
    // 补画整屏那一笔（真机 230~260ms）跑不掉，但放在静止画面上：用户看到的是
    // 一张和刚才一模一样的画面，而不是被截断的动画。
    var _shotOuter = null, _shotRevealAt = 0, _shotRevT = 0;
    function shotReveal() {
      if (!_shotRevealAt) return;
      _shotRevealAt = 0;
      clearTimeout(_shotRevT);
      var v = vwEl();
      if (v) v.style.visibility = '';
      try { document.documentElement.classList.remove('sw-shot'); } catch (e0) { }
      if (pl) {
        try { pl.style.transition = 'none'; pl.style.opacity = '0'; pl.classList.remove('on'); pl.classList.remove('sw-real'); } catch (e1) { }
      }
      if (snapEl && snapEl.parentNode) { try { snapEl.parentNode.removeChild(snapEl); } catch (e2) { } snapEl = null; }
      if (_shotOuter && _shotOuter.parentNode) { try { _shotOuter.parentNode.removeChild(_shotOuter); } catch (e3) { } }
      _shotOuter = null;
      try { swLog('  截图交棒 → ' + swCurName()); } catch (e4) { }
    }
    // v1079：抬手后把 #view 的纵向位置一次对齐。手势已经结束，这时候 scrollTo 是安全的，
    // 撤销 translate 补偿和滚动同一任务里落地，屏上看到的内容位置不变。
    function liveLandPos() {
      try {
        if (livePageWrap) livePageWrap.style.transform = '';
        window.scrollTo(0, livePeSy || 0);
      } catch (e0) { }
    }
    // v1088：把目标页挂进 #view（拖动期挂的是「没挂」，抬手后才挂）。
    function liveMountTarget() {
      // v1089：这里不再把目标页 append 进 #view。
      // 抬手后 doAct() 会在 #view 里重建出新页，这时候再挂一层目标页就是两套内容叠着
      // （v1088 真机日志里 `#view h=2804`、页面下方露出另一页，就是这里）。
      // 目标页的内容在拖动期只用于「弹回时还原」，滑走时由 doAct 重建，不需要挂进来。
      if (!livePageWrap) return;
      // 新页已经在 #view 里重建好了，把拖动期钉的高度撤掉，让它按自己的内容撑开
      liveUnpin();
      liveReveal();
    }
    // v1088：拖动期钉住 #view 高度，落位/弹回都要撤掉，否则页面永远停在那一个高度上
    function liveUnpin() {
      try {
        var v = vwEl();
        if (v) { v.style.height = ''; v.style.flex = ''; }
      } catch (eU) { }
      liveViewH = 0;
    }
    // v1085：把 target 页从「不参与布局」放出来。
    // soft=true 只清属性（弹回/存栈路径，马上就要拆容器，不需要为它排一次版）。
    function liveReveal(soft) {
      if (!livePageWrap) return;
      try {
        if (livePageWrap.style.contentVisibility !== 'hidden') return;
        livePageWrap.style.contentVisibility = '';
        if (!soft) void livePageWrap.offsetHeight;
      } catch (eR) { }
    }

    function paint() {
      var v = vwEl();
      if (!v) return;
      // v1023：文章阅读层是 fixed 覆盖层（z-index 70），整块盖着 #view。
      // 以前拖动的是它底下那个看不见的列表页 —— 手划出去完全没反馈，
      // 松手时覆盖层又直接 display:none 瞬间消失，画面就「哗」地动一下
      // （用户报的「返回后画面会滚动」）。这里让它自己跟手，底下那层一动不动。
      var rd = document.getElementById('nxpRead');
      var rdOn = !!(rd && rd.classList.contains('on'));
      if (rdOn) {
        if (!dx) { rd.style.transform = ''; rd.classList.remove('sw-rd-drag'); return; }
        rd.style.transition = 'none';
        rd.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,0,0)';
        // v1054：拖动期给阅读层挂一条左边缘投影。它整块压在列表页上面，
        // 没有投影时看着就是「一张白纸整体平移」，有投影才像「一叠卡片被掀开一层」。
        // 类只加在拖动期、只改一次，静态画面不参与，也不会每帧重绘。
        rd.classList.add('sw-rd-drag');
        v.style.transform = '';
        swDiagDrag();
        return;
      }
      if (!pl) return;
      if (!dx) {
        v.style.transform = ''; pl.style.opacity = '0'; pl.style.transform = '';
        if (dragGh) dragGh.style.transform = 'translate3d(0,0,0)';
        if (liveGhWrap) liveGhWrap.style.transform = 'translate3d(0,0,0)';
        if (snapEl) snapEl.style.transform = 'translate3d(' + (-(W / 3)) + 'px,0,0)';
        return;
      }
      var p = Math.min(Math.abs(dx) / W, 1);
      // v1047：真正跟着手指走的是幽灵板，不是 #view。
      // #view 一旦带上 translate3d，就会按整页高度成一个巨型合成层，
      // 落位清 transform 时要把整页重新光栅化一遍（43~57ms）。
      // 这里改成只给 ghost 写位移 —— 它是全屏固定层，外面还有 overflow:hidden 裁着，
      // 光栅范围只有一屏，#view 自始至终没成层，落位没有层可拆。
      // 顺序很重要：**先建幽灵、再预换页**。dragGhostUp() 是克隆 #view 的内容，
      // 而预换页最后会把 #view 藏起来（visibility:hidden 会被 cloneNode 一起带走），
      // 反过来做就会克隆出一块隐形幽灵 —— 手指一滑，什么都看不见。
      // v1079：顺序反过来 —— 先试「预换页 + 真身搬进预热载具」。
      // 成了就用载具跟手（不再克隆整页，也不新建层），没成才退回 v1075 的克隆幽灵。
      // 注意两条老约束还成立：① dragGhostUp() 会顺手把 #view 藏起来，
      // 所以绝不能先藏 #view 再克隆，否则克隆出来的是隐形幽灵；
      // ② 真身不能离开文档，否则手势当场断掉（见 liveUp 顶部注释）。
      var carrier = null;
      if (SW_LIVE && !liveOn && !liveFail) {
        try {
          // v1090：先试试「原生截图」—— 命中就只平移一张图，这条最便宜
          try { shotUp(); } catch (eS) {
            // v1095：这条 catch 以前是空的，等于把 shotUp 内部抛的任何错都咽掉了。
            // 探针里明明已经加上了 sw-shot 标记、却仍然走了预换页 —— 只能是这里吞了一次异常。
            swLog('  截图 shotUp 抛错 ' + (eS && eS.message ? eS.message : eS));
          }
          if (!liveOn) {
            carrier = liveUp() ? liveGhWrap : null;
            if (!carrier) liveFail = true;
          }
        } catch (e0) {
          try { liveDrop(); } catch (e1) { }
          liveFail = true; carrier = null;
        }
      }
      if (liveOn) carrier = liveGhWrap;
      if (!liveOn && !carrier) carrier = SW_GHOST_DRAG ? dragGhostUp() : null;
      // 快照照旧挂着：拖动期要露出的那半屏由它提供（预热过、已光栅化，最便宜）
      if (snapEl && !snapEl.parentNode) {
        pl.classList.add('sw-real');
        snapEl.style.transform = 'translate3d(' + (-(W / 3)) + 'px,0,0)';
        pl.appendChild(snapEl);
      }
      if (carrier) {
        carrier.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,0,0)';
        v.style.transform = '';
      } else {
        v.style.transform = 'translate3d(' + dx.toFixed(1) + 'px,0,0)';   // 兜底：克隆失败就走老路
      }
      follow(dx);
      pl.style.transform = '';
      if (snapEl) {                            // 真页预览
        pl.style.opacity = '1';
        // v1067：这里原来是 1:1 平移（dx - W），也就是「上一页跟着手指一起右移」。
        // 结果手指拉出 120px 时，左边露出来的不是上一页的左边缘，而是上一页的
        // 右边缘那 120px —— 首页看到的是奖池数字、卡片右半截、图标网格最右边那一列，
        // 像是页面被横向裁错了。用户报的「拉到一半页面不对」就是它。
        // iOS 的交互式返回不是这样：下面那一页几乎不动，只做 1/3 屏的视差
        // （view 停在 -W/3，随进度滑回 0），当前页滑走时逐步把它的左边缘「剥」出来。
        // 改成同一套：起点 -W/3，p=1 时归 0，落位接真页（真页也在 0）严丝合缝。
        var _pvx = -(W / 3) * (1 - p);
        snapEl.style.transform = 'translate3d(' + _pvx.toFixed(1) + 'px,0,0)';
        swDiagDrag();                          // v1003 临时：拖动中也采一次
        return;
      }
      pl.style.opacity = (0.55 + 0.45 * p).toFixed(3);
      swDiagDrag();
    }
    // v1094：起手自愈。
    // 上一轮如果没收干净（页面被藏起来、载具/快照层还盖在屏上、phase 停在 anim），
    // 用户看到的就是「画面不动了、点哪儿都没反应」——真机上这张图就是底部多出一层
    // 半透明的旧底栏，压在真实底栏上方。这里在手势真正开始前先做一次体检：
    // 每一轮都从干净状态起跑，坏掉的上一轮不给它留到下一轮。
    var SW_HEALED = 0;
    function swHeal() {
      try {
        // v1109：截图交棒要是卡住了（定时器丢了/抛错），屏上会一直盖着图、#view 又藏着，
        // 表现就是「画面不动、点哪儿都没反应」。这里当场补做一次。
        if (_shotRevealAt) { try { shotReveal(); } catch (eS0) { } }
        // ① 整屏覆盖层：除了「预热好、正要借出去」的那一个，其它全部拆掉
        var outs = document.querySelectorAll('.sw-ghost-outer');
        for (var i = 0; i < outs.length; i++) {
          var o = outs[i];
          if (warmGh && o === warmGh.parentNode) continue;
          // v1103：已经进了延迟清理队列的载具，别在这里当帧拆。
          // 自检是 900ms 后跑的，那时正好是用户刚松手、画面最静的一刻 ——
          // 在这里拆一块全屏层，等于把「补画整屏」又一次砸在静画面上
          // （真机日志里每轮滑返后面都跟着 `⚠ 自检：发现残留，已清理` 和一次 40~100ms 的帧）。
          // 它已经被 overflow:hidden 裁在屏幕外，留着不碍事，交给 flushKill 分帧拆。
          if (o.__killQueued) continue;
          try { if (o.parentNode) o.parentNode.removeChild(o); } catch (e1) { }
        }
        var snaps = document.querySelectorAll('.sw-snap');
        for (var j = 0; j < snaps.length; j++) {
          var s2 = snaps[j];
          if (warmSnapEl && s2 === warmSnapEl) continue;
          try { if (s2.parentNode) s2.parentNode.removeChild(s2); } catch (e2) { }
        }
        // ② 状态类。sw-shot 留着 = 顶栏底栏永远不显示；sw-commit 留着 = 底栏停在透明态
        var de = document.documentElement;
        de.classList.remove('sw-shot');
        de.classList.remove('sw-commit');
        de.classList.remove('sw-drag');
        // ③ 真页别留着藏着的
        var v = vwEl();
        if (v) { v.style.visibility = ''; }
        // ④ 真身若还卡在持有盒里（上一轮没搬回），倒回去，否则这页是空的
        try {
          var hb = document.getElementById('swLiveHold');
          if (hb && hb.firstChild && v) { while (hb.firstChild) v.appendChild(hb.firstChild); }
        } catch (e4) { }
        // ⑤ 记账清零：这一轮重新开始
        if (liveOn) { liveOn = false; liveShot = false; }
        liveGhWrap = null; liveGhOuter = null; liveVc = null; livePageWrap = null;
        livePrevKey = ''; livePrevSy = 0; livePrevFp = '';
        // 拆过 DOM 的引用必须一起断，否则下一轮会拿着「已经不在文档里的节点」当活的用：
        // 例如 snapEl 被拆掉但变量还指着它，begin() 见它不是 null 就不重建，预览板直接空白。
        if (dragGh && !dragGh.parentNode) dragGh = null;
        if (dragGhOuter && !dragGhOuter.parentNode) dragGhOuter = null;
        if (snapEl && !snapEl.parentNode) snapEl = null;
        SW_HEALED = 1;
      } catch (e) { }
    }
    function begin() {
      swHeal();                                  // v1094：先清上一轮的残局，再从干净状态起跑
      // v1185：滑返一开始就记下取景画面此刻的位置，之后每帧按位移把它一起抬走。
      // v1185b：同时把画面整块收掉（原生侧还有一份同帧生效的手势兜底）。
      if (typeof tkCamLive !== 'undefined' && tkCamLive) { tkCamSwipeHide(); }
      document.documentElement.classList.add('sw-drag');
      liveFail = false;
      // v1062：从定轴这一刻就开始量帧，并把阶段标成「拖」。
      // 以前只有抬手才起算，拖动期那几十毫秒的掉帧从来没被记进去过，
      // 于是日志永远只报「卡在:settle」（上一轮残留的标签），指错了地方。
      swFrameStart(); _fTag = '拖';
      // v1023：阅读层在，就不铺「上一页预览」那套（快照 + 预览板）——
      // 跟手的是覆盖层本身，底下的页面全程不动。
      var rdB = document.getElementById('nxpRead');
      if (rdB && rdB.classList.contains('on')) return;
      // v1005 临时：滑返前的正常宽度当基线，松手后一比对就知道是不是容器被改窄
      if (!_viewW0) {
        var vEl0 = document.getElementById('view'), apEl0 = document.querySelector('.app');
        _viewW0 = vEl0 ? Math.round(vEl0.offsetWidth) : 0;
        _appW0 = apEl0 ? Math.round(apEl0.offsetWidth) : 0;
      }
      var p = plateEl();
      p.style.transition = 'none';
      p.classList.add('on');
      var t = document.getElementById('swBackT');
      if (t) t.textContent = (tgt && tgt.label) || '上一页';
      // 有上一页快照就铺真页（主流手感），没有才退回胶囊 + 骨架占位
      // v1016：按下时已经建好了就直接用，别再拆了重建一遍（重建=又卡一帧）
      if (!snapEl && tgt && tgt.key) {
        var _wt = (window.performance && performance.now) ? performance.now() : 0;
        snapEl = warmSnapTake(tgt.key, tgt.sy);
        if (!snapEl) {
          snapEl = buildSnap(tgt.key);
          if (snapEl) swLog('  快照 新建 ' + Math.round(performance.now() - _wt) + 'ms');
        }
      }
      // v1080：快照在 begin 时就挂进预览板（以前 live 路径要等 paint 第一帧才挂，
      // 而"挂载 + 首次光栅化"正好落在手指刚动的那一帧，就是用户说的"卡一下"）。
      // 预热过的那张本来就挂在板上，这里只是把它显示出来。
      if (snapEl) {
        p.classList.add('sw-real');
        snapEl.style.transform = 'translate3d(' + (-(W / 3)) + 'px,0,0)';
        if (!snapEl.parentNode) p.appendChild(snapEl);
      }
    }
    // v1003【临时诊断】滑返时若视口被撑宽 / 页面被缩放，弹一条自检条，用真机数据定位
    // 「左右缩」。判据不能写「文档宽 > 视口宽」——撑宽时这两个值会一起变大，永远判不出来；
    // 真正的基准是 screen.width（设备逻辑宽，不随内容变）和 visualViewport.scale。
    var _swDiagLast = 0, _swDiagVer = 0, _viewW0 = 0, _appW0 = 0;
    // v1036：这条 v1003 的临时自检条默认关掉。它的判据要读 offsetWidth /
    // getBoundingClientRect / scrollWidth，等于每次调用都强制一次全文档布局 ——
    // 而 swDiagSoon('land') 在落位那一帧连挂 6 个定时器（0/80/200/450/900/1600ms），
    // 真机日志里「卡在:落位 40~52ms」主要就是它。要看自检条时把这里改回 true。
    var SWDIAG_ON = false;
    function swDiag(tag) {
      if (!SWDIAG_ON) return;
      try {
        var iw = window.innerWidth, sw = document.documentElement.scrollWidth,
          bsw = document.body.scrollWidth,
          scr = Math.round(screen.width || 0),
          vv = window.visualViewport, sc = vv ? vv.scale : 1,
          vvw = vv ? Math.round(vv.width) : 0,
          dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100;
        var vEl = document.getElementById('view'), apEl = document.querySelector('.app');
        var viewW = vEl ? Math.round(vEl.offsetWidth) : 0;
        var appW = apEl ? Math.round(apEl.offsetWidth) : 0;
        var vr = vEl ? vEl.getBoundingClientRect() : null;
        var viewVis = vr ? Math.round(vr.width) : 0, viewL = vr ? Math.round(vr.left) : 0;
        var bad = (sc < 0.985) || (sc > 1.015) ||
          (scr > 0 && iw > scr + 2) || (sw > iw + 2) ||
          (_appW0 && appW !== _appW0) || (_viewW0 && viewW !== _viewW0) ||
          (viewW && viewVis && viewVis < viewW - 1);
        if (!bad) return;
        if (Date.now() - _swDiagLast < 400) return;
        _swDiagLast = Date.now();
        var el = document.getElementById('swDiag');
        if (!el) {
          el = document.createElement('div');
          el.id = 'swDiag';
          el.style.cssText = 'position:fixed;left:10px;right:10px;top:64px;z-index:2147483000;' +
            'background:rgba(18,18,20,.92);color:#8fe6ff;font:11px/1.5 Menlo,monospace;' +
            'padding:7px 9px;border-radius:9px;pointer-events:none;white-space:pre-wrap';
          document.body.appendChild(el);
        }
        if (!_swDiagVer) {
          try {
            var s = document.querySelector('script[src*="app.js"]');
            _swDiagVer = (s ? (s.getAttribute('src').split('v=')[1] || '') : '') || '?';
          } catch (e0) { _swDiagVer = '?'; }
        }
        el.textContent = '滑返自检 ' + tag + '   v' + _swDiagVer + '\n' +
          '屏幕 ' + scr + '   dpr ' + dpr + '\n' +
          '视口宽 ' + iw + '   文档宽 ' + sw + '   body宽 ' + bsw + '\n' +
          '缩放 ' + (Math.round(sc * 1000) / 1000) + '   可视宽 ' + vvw + '\n' +
          'app宽 ' + appW + '(基准' + _appW0 + ')   内容宽 ' + viewW + '(基准' + _viewW0 + ')' +
          '   可视 ' + viewVis + '   左 ' + viewL + '\n' +
          'html: ' + document.documentElement.className;
        el.style.display = 'block';
        clearTimeout(el.__t);
        el.__t = setTimeout(function () { el.style.display = 'none'; }, 9000);
      } catch (e) { }
    }
    var _swDragT = 0;
    function swDiagDrag() {                     // 拖动中也要抓，用户第一轮说的是「拖动中就缩」
      var t = Date.now();
      if (t - _swDragT < 260) return;
      _swDragT = t;
      swDiag('drag');
    }
    function swDiagSoon(tag) {
      var ts = [0, 80, 200, 450, 900, 1600];
      for (var i = 0; i < ts.length; i++) (function (t) {
        setTimeout(function () { swDiag(tag + '+' + t); }, t);
      })(ts[i]);
    }
    // ===== v1033【临时诊断】手势流水 =====
    // 三种开法，任一成立就记录：
    //   ① 地址带 ?swdbg=1  ② localStorage.ssq_swdbg='1'  ③ 下面的 SWDBG_ON 默认开
    // 现在处于「临时打开」状态（做体验调优用，面板平时缩成右下角一个小条，
    // 点它才展开）。调完把 SWDBG_ON 改成 false 即可彻底消失，其它代码不用动。
    var SWDBG_ON = false;   // v1140：滑返日志默认关掉（需要时 ?swdbg=1 或 localStorage.ssq_swdbg=1 临时打开）
    var SWDBG = SWDBG_ON ||
      /[?&]swdbg=1/.test(location.search) ||
      (function () { try { return localStorage.getItem('ssq_swdbg') === '1'; } catch (e) { return false; } })();
    var _swLog = [], _swDbgEl = null, _swDbgBody = null, _swDbgBar = 0, _swDbgBtns = [];
    function swPad(n, w) {
      var s = String(n); while (s.length < w) s = '0' + s; return s;
    }
    function swLog(msg) {
      if (!SWDBG) return;
      var t = new Date();
      var ts = swPad(t.getMinutes(), 2) + ':' + swPad(t.getSeconds(), 2) + '.' + swPad(t.getMilliseconds(), 3);
      _swLog.push(ts + ' ' + msg);
      if (_swLog.length > 80) _swLog.shift();
      if (!_swDbgEl || !_swDbgEl.parentNode) { _swDbgEl = null; _swDbgBody = null; swDbgBuild(); }
      if (_swDbgBody) {
        _swDbgBody.textContent = _swLog.join('\n');
        _swDbgBody.scrollTop = _swDbgBody.scrollHeight;
      }
    }
    window.__swLog = swLog;                   // 给 render() 记耗时用（关闭日志时 swLog 自己 return）
    // v1034：真机上光看「doAct 0ms」说明不了卡不卡 —— JS 很快，掉的是合成帧。
    // 这里在滑返全程用 rAF 量帧间隔，落位后打一行「最大帧 / 卡在哪一段」，
    // 把「有点卡一下」变成能对比的数字。
    var _fRun = 0, _fLast = 0, _fMax = 0, _fBig = 0, _fTag = '-', _fAt = '-', _vDropT = 0, _glassT = 0;
    function swFrameStart() {
      if (!SWDBG || _fRun) return;
      _fRun = 1; _fMax = 0; _fBig = 0; _fTag = '抬手'; _fAt = '-';
      _fLast = (window.performance && performance.now) ? performance.now() : 0;
      var t0 = _fLast;
      // v1070：只报「最大多少、卡在哪段」已经不够用了 —— 那个标签是阶段名，
      // 一轮里会横跨拖动、滑走、落位，报出来永远是最后设置的那个，指不准。
      // 这里给每个 >32ms 的帧记一条「起点后第几毫秒:多少ms:当时阶段」，
      // 一串下来就能直接看出顿挫发生在手势的第几毫秒、压在哪一步上。
      var seq = [];
      (function loop(t) {
        if (!_fRun) return;
        var g = t - _fLast; _fLast = t;
        if (g > _fMax) { _fMax = g; _fAt = _fTag; }
        if (g > 32) { _fBig++; if (seq.length < 8) seq.push(Math.round(t - t0) + ':' + Math.round(g) + ':' + _fTag); }
        if (t - t0 < 1600) { requestAnimationFrame(loop); return; }
        _fRun = 0;
        swLog('  帧 最大' + Math.round(_fMax) + 'ms >32ms ' + _fBig + '次 卡在:' + _fAt +
          (seq.length ? ' 序列@' + seq.join(' ') : ''));
      })(_fLast);
    }
    function swDbgBuild() {      try {
        var w = document.createElement('div');
        w.id = 'swDbg';
        w.style.cssText = 'position:fixed;left:6px;right:6px;top:56px;z-index:2147483002;' +
          'background:rgba(12,14,18,.94);border:1px solid rgba(120,200,255,.35);border-radius:10px;' +
          'box-shadow:0 8px 24px rgba(0,0,0,.35);font:11px/1.45 Menlo,Consolas,monospace;color:#9fe8ff;overflow:hidden';
        var bar = document.createElement('div');
        bar.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 8px;' +
          'background:rgba(255,255,255,.06);border-bottom:1px solid rgba(120,200,255,.18)';
        var tt = document.createElement('b');
        tt.textContent = '滑返日志';
        tt.style.cssText = 'font-size:calc(11px * var(--fss));color:#cfefff;flex:1;font-weight:600';
        function mk(txt, fn) {
          var b = document.createElement('span');
          b.textContent = txt;
          b.style.cssText = 'padding:2px 8px;border-radius:6px;background:rgba(120,200,255,.16);' +
            'color:#dff4ff;font-size:calc(11px * var(--fss))';
          b.addEventListener('click', fn);
          _swDbgBtns.push(b);
          return b;
        }
        bar.appendChild(tt);
        bar.appendChild(mk('复制', function () {
          var txt = _swLog.join('\n'), done = 0;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt); done = 1; }
          } catch (e1) { }
          if (!done) {
            try {
              var ta = document.createElement('textarea');
              ta.value = txt;
              ta.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0';
              document.body.appendChild(ta); ta.focus(); ta.select();
              done = document.execCommand('copy') ? 1 : 0;
              document.body.removeChild(ta);
            } catch (e2) { }
          }
          tt.textContent = done ? '已复制' : '长按选择文字';
          setTimeout(function () { tt.textContent = '滑返日志'; }, 1500);
        }));
        bar.appendChild(mk('清空', function () { _swLog = []; if (_swDbgBody) _swDbgBody.textContent = ''; }));
        bar.appendChild(mk('展开', function () { swDbgToggle(!!_swDbgBar); }));
        bar.addEventListener('click', function (e2) {
          // 收起状态下点这一条的任意位置都能展开（真机上不用瞄准小按钮）
          if (_swDbgBar && !(e2.target && e2.target.tagName === 'SPAN')) swDbgToggle(1);
        });
        var bd = document.createElement('div');
        bd.style.cssText = 'max-height:34vh;overflow:auto;padding:6px 8px;white-space:pre-wrap;word-break:break-all;' +
          '-webkit-overflow-scrolling:touch;-webkit-user-select:text;user-select:text';
        w.appendChild(bar); w.appendChild(bd);
        document.body.appendChild(w);
        _swDbgEl = w; _swDbgBody = bd;
        swDbgToggle(0);                       // 默认收起成右下角一个小条
      } catch (e) { }
    }
    // 收起 = 右下角小胶囊（几乎不挡东西）；展开 = 顶部一块可滚动的日志面板
    function swDbgToggle(open) {
      var w = _swDbgEl, bd = _swDbgBody;
      if (!w || !bd) return;
      _swDbgBar = open ? 0 : 1;
      bd.style.display = open ? 'block' : 'none';
      // 收起时把按钮藏掉，只留「滑返日志」四个字，尽量别挡内容
      for (var i = 0; i < _swDbgBtns.length; i++) _swDbgBtns[i].style.display = open ? '' : 'none';
      if (open) {
        w.style.left = '6px'; w.style.right = '6px'; w.style.top = '56px';
        w.style.bottom = 'auto'; w.style.borderRadius = '10px';
      } else {
        w.style.left = 'auto'; w.style.right = '8px'; w.style.top = 'auto';
        w.style.bottom = '150px'; w.style.borderRadius = '999px';
      }
    }
    function swCurName() {
      try { return String(HISTKEY || '?'); } catch (e) { return '?'; }
    }
    function settle() {
      document.documentElement.classList.remove('sw-drag');
      // v1047：走到这里说明这一轮已经结束。拖动期的幽灵如果还在（弹回、
      // 或者手势被中途否掉），在这里统一撤掉并把 #view 的 visibility 还回来。
      // 落位路径上 close() 已经撤过一次，这里是兜底，重复调用无副作用。
      // v1077：顺序有讲究 —— 先做预换页还原（此刻 #view 还藏着、幽灵还盖着，
      // 这次对调一帧都看不见），再撤幽灵（撤的时候才会放开 #view 的 visibility）。
      if (liveOn) liveBack();
      if (dragGh || dragGhOuter) dropDragGhost();
      var v = vwEl();
      if (v) {
        v.style.transition = 'none';
        // v1043：撤回 v1039 的「合成层常驻」。
        // 教训：让 #view 一直带着 translate3d(0,0,0)，等于把它变成一个整页大小
        // （首页近 3000px）的常驻合成层；这层里每秒都在变（倒计时秒数、快讯轮播），
        // 于是每一次变化都要重新光栅化整层，滚动也跟着重绘 —— 表现就是「每个页面
        // 都一卡一卡」。当时我判断「滚动只是平移、不会重绘」，这个判断是错的。
        // 这里恢复清空：位移归零就拆层，那 40~50ms 只在落位这一下付一次，
        // 换来的是平时滚动、点按、切页都不再背着这个巨大图层。
        clearTimeout(_vDropT);
        v.style.transform = '';
      }
      // v1109：截图交棒还没到点时，这一屏由上一页快照顶着，这时候撤它就是把画面挖空
      if (_shotRevealAt) {
        if (pl) pl.style.transform = '';
      } else {
        if (pl) {
          pl.style.transition = 'none';
          pl.style.opacity = '0';
          pl.style.transform = '';
          pl.classList.remove('on');
        }
        dropSnap();
      }
      dx = 0; axis = ''; phase = 'idle';
      unfollow();
      _fTag = 'settle';
      swLog('  落位 → ' + swCurName());
      swDiag('settle');                      // v1003 临时：落位后的终态
      // v1037：底栏 blur(18px) 不跟着落位一起回来。它原来挂在 sw-land 上，160ms 撤
      // sw-land 时恢复，浏览器要重新对底栏后面一整条做背景采样+模糊 —— 这是「卡在:落位」
      // 那 40~130ms 的另一半。画面此刻已静止，且底栏是 95% 白，有没有模糊肉眼分不出，
      // 挪到 0.9s 后（用户真去滑的话 sw-drag 照样关着它，不会中途被打开）。
      clearTimeout(_glassT);
      _glassT = setTimeout(function () {
        if (phase === 'idle') document.documentElement.classList.remove('sw-noglass');
      }, 900);
      // v1074：这条观察器原来就在 settle() 里当场挂上，等于在落位那一帧
      // 现建 ResizeObserver 并 observe 四个节点，第一次观察必然触发一次同步布局。
      // 真机日志里落位后连着的两帧 46ms、41ms 就落在这儿。它是诊断用的，
      // 晚 600ms 挂一点都不影响结论 —— 它要看的是「落位后 1.8s 里有没有谁改过高」。
      // v1081：600 → 1400ms。它是纯诊断，晚挂不影响结论，
      // 而落位后 0.6~1.2s 正是用户还在看画面的窗口。
      setTimeout(landWatch, 1400);
      // v1073：画面静下来 700ms 后把下一次要用的幽灵先建好
      try { if (window.__warmSoon) window.__warmSoon(); } catch (e0) { }
      // v1094：落位后 900ms 自检一次。
      // begin() 的自愈只在「下一次手指按下」时才生效 —— 用户中途不划，就会一直看着
      // 那层残留的旧底栏、或者点了没反应，以为 App 卡死了。这里主动兜一次：
      // 发现状态类还挂着、或者屏上还躺着一个不是预热用的覆盖层，就地清干净。
      setTimeout(function () {
        try {
          if (phase !== 'idle') return;
          var de = document.documentElement;
          var dirty = de.classList.contains('sw-shot') || de.classList.contains('sw-commit');
          if (!dirty) {
            var outs = document.querySelectorAll('.sw-ghost-outer');
            for (var i = 0; i < outs.length; i++) {
              if (warmGh && outs[i] === warmGh.parentNode) continue;
              if (outs[i].__killQueued) continue;   // v1103：排队待拆的，不算残留
              dirty = true; break;
            }
          }
          if (dirty) { swLog('  ⚠ 自检：发现残留，已清理'); swHeal(); }
        } catch (e9) { }
      }, 900);
    }

    // v1056：落位后 1.8s 的「布局变化哨兵」（临时诊断，只读不改）。
    // 用户报「返回首页后首页会向下弹一下」。headless 用 screencast 抓落位后 3.5s
    // 逐帧做纵向相位搜索，dy 全程 0（残差 0.03~0.07，画面完全静止），说明这个
    // 抖动只在真机上出现（WebView 的合成/滚动锚定），不在布局层面复现。
    // 所以这里不再猜：落位后挂一个 ResizeObserver 盯着会撑高度的几个节点
    // （#view 本身、横滑卡组 .live-strip、资讯快讯 #tvList），谁的高度在后 1.8s 里
    // 变过一次，就把「什么时候、谁、变成多高」写进手势日志。
    // 只 observe，不读几何 —— 不会触发强制布局，也就不会自己制造卡顿。
    var _landWRO = null, _landWT = 0;
    function landWatch() {
      if (!SWDBG_ON) return;
      // v1057：布局之外再盯"视口位置"。滚动锚定和合成位移都不会触发 ResizeObserver，
      // 只有逐帧读 scrollY / visualViewport 才能抓到"画面自己动了一下"。
      window.__landWSeq = (window.__landWSeq || 0) + 1;
      var mySeq = window.__landWSeq;
      try { if (_landWRO) _landWRO.disconnect(); } catch (e) { }
      clearTimeout(_landWT);
      var v = vwEl(); if (!v) return;
      var t0 = Date.now();
      if (window.ResizeObserver) {
        _landWRO = new ResizeObserver(function (ents) {
          for (var i = 0; i < ents.length; i++) {
            var t = ents[i].target;
            swLog('  ⌁ 布局 ' + (Date.now() - t0) + 'ms ' +
              (t.id ? '#' + t.id : (t.className ? '.' + String(t.className).split(/\s+/)[0] : '?')) +
              ' h=' + Math.round(ents[i].contentRect.height));
          }
        });
        try {
          _landWRO.observe(v);
          var ls = v.querySelector('.live-strip'); if (ls) _landWRO.observe(ls);
          var tv = v.querySelector('#tvList'); if (tv) _landWRO.observe(tv);
          var lv = v.querySelector('.live'); if (lv) _landWRO.observe(lv);
        } catch (e) { }
      }
      var sy0 = window.scrollY || window.pageYOffset || 0;
      var vv0 = window.visualViewport ? (window.visualViewport.offsetTop || 0) : 0;
      (function tick() {
        if (window.__landWSeq !== mySeq) return;
        var sy = window.scrollY || window.pageYOffset || 0;
        var vv = window.visualViewport ? (window.visualViewport.offsetTop || 0) : 0;
        if (sy !== sy0) { swLog('  ⌁ 视口 scrollY ' + (Date.now() - t0) + 'ms ' + sy0 + ' → ' + sy); sy0 = sy; }
        if (vv !== vv0) { swLog('  ⌁ 视口 vvTop ' + (Date.now() - t0) + 'ms ' + vv0 + ' → ' + vv); vv0 = vv; }
        if (Date.now() - t0 < 1800) requestAnimationFrame(tick);
      })();
      _landWT = setTimeout(function () {
        try { if (_landWRO) _landWRO.disconnect(); } catch (e) { }
      }, 1800);
    }
    // v1047：拖动期的幽灵板。和 ghostUp() 是同一套克隆，但有两处不同：
    //   ① 不克隆底栏 —— 拖动期真实底栏就钉在原位（v1010 起它从不跟着平移），
    //     再盖一条克隆上去会重叠出两条；ghost 的 z-index 12 也低于底栏的 30，
    //     露出来的本来就是真底栏，视觉正确。
    //   ② 不加 sw-commit —— 那是落位阶段的类，拖动期挂了会让 settle 的清理对不上。
    // 克隆完成后立刻把 #view 设 visibility:hidden：布局还在、滚动位置还在，
    // 只是不画。这样下面露出一层空档由 ghost 完全盖住，不会闪。
    function dragGhostUp() {
      if (_ghostDead) {                     // 上一次落位遗留的幽灵，先清掉再建新的
        clearTimeout(_ghostKillT);
        if (_ghostDead.parentNode) _ghostDead.parentNode.removeChild(_ghostDead);
        _ghostDead = null;
      }
      // v1065：这里原来会 flushKill() —— 把上一次落位残留的整页克隆（301 / 493 节点）
      // 分几拍摘掉。设计本意是「趁用户碰屏幕时清，混在变化里看不见」，
      // 但用户碰屏幕的第一刻正是拖动开始：分帧 removeChild 触发的样式重算 + 布局
      // 全部压进这 100~150ms 的拖动窗口里，真机「卡在:拖 最大50ms >32ms 3次」就是它。
      // 挪到 render() 里清：那时本来就在重建 DOM，多删一棵混在一起，且绝不在拖动期。
      if (dragGh && dragGhOuter && dragGhOuter.parentNode) return dragGh;
      // v1073：先领闲时预建好的那份。真机三份日志指向同一件事：每次滑动固定掉一帧
      // 47~57ms，落在起点后 66~83ms —— 正好是把 257 节点克隆挂进 DOM 的那一刻
      // （日志里的「布局19ms」只量了 offsetHeight 那一次强制同步，挂载本身触发的
      // 样式重算没算进去）。这一帧没法靠压缩克隆体消掉，只能换个时间付：页面静止时
      // 就建好、藏着；手指一动只是把 visibility 打开，代价接近 0。
      if (warmGh && warmGh.parentNode && warmGhKey === navKey()) {
        try {
          var _wv = vwEl();
          var _wsy = window.scrollY || window.pageYOffset || 0;
          var _wvc = warmGh.firstChild;
          // 预热之后用户又滚动过，克隆里的内容就和新的滚动位置对不上了，宁可重画
          if (_wv && _wvc && Math.abs(_wsy - warmSy) < 4) {
            _wvc.style.transform = 'translate3d(0,' + (-_wsy) + 'px,0)';
            // 藏起来的是最外层那个 fixed 容器。这里用 opacity:0 而不是 visibility:hidden，
            // 是这一轮的关键：visibility:hidden 的元素浏览器压根不光栅化，等到手指一动
            // 把它放开，整层 852×393、257 个节点要在那一帧第一次画出来 —— 真机日志里
            // 「复用预热」明明 0ms，下一帧仍然 52~54ms，多的就是这笔首绘。opacity:0
            // 的层照样参与光栅化，只是不显示，等于把这笔账也提前在闲时付掉了。
            warmGh.parentNode.style.opacity = '';
            _wv.style.visibility = 'hidden';
            dragGh = warmGh; dragGhOuter = warmGh.parentNode;
            warmGh = null; warmGhKey = '';
            swLog('  幽灵 复用预热 节点' + _wv.querySelectorAll('*').length);
            return dragGh;
          }
        } catch (e11) { }
        warmDrop();
      }
      // v1070【临时诊断】量一下「建幽灵」这一步自己花多少：
      // 克隆 → 挂进 DOM（强制读一次 offsetHeight，把布局算完）→ 藏 #view。
      // 真机日志里长帧一律标「拖」，而拖动期里除了这个没有别的整页级操作，
      // 先把它拆开量一次，确认 40~70ms 是不是都在这儿。测完这几行要删。
      var _gt = (window.performance && performance.now) ? performance.now() : Date.now();
      var v = vwEl();
      if (!v) return null;
      var sy = window.scrollY || window.pageYOffset || 0;
      var outer = document.createElement('div');
      outer.className = 'sw-ghost-outer';
      // v1071：重画幽灵这一层。
      // 它以前是一棵没有边界的整页副本 —— 挂进 DOM 时，浏览器要按它那 1800~3000px
      // 去算样式和布局，这笔账直接压进手指移动的第一帧（真机测得拖动这 177ms 里
      // 掉了一帧 71ms）。它本来就是全屏固定、只有一屏可见的东西，不需要参与外部布局：
      // contain:strict 把它整棵树关在自己的盒子里算，外面不受影响、外面也不牵动它。
      outer.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:12;' +
        'overflow:hidden;pointer-events:none;contain:strict';
      var wrap = document.createElement('div');
      wrap.className = 'sw-ghost';
      wrap.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;' +
        'pointer-events:none;overflow:hidden;will-change:transform;background:var(--bg,#f2f4f8);' +
        'transform:translate3d(0,0,0)';
      var vc = v.cloneNode(true);
      vc.removeAttribute('id');
      vc.style.margin = '0';
      vc.style.width = '100%';
      // v1064：只留「当前这一屏」的高度，超出部分裁掉。
      // 幽灵本来就是全屏 fixed 盖在视口上，下面两千多像素从来没人看得见，
      // 可浏览器一直在把整个 3000px 克隆层当成一张大纹理来光栅化 ——
      // 拖动期那 45~68ms/帧 的大头就在这儿（首页 493 节点、近 3000px 高）。
      // 高度压到一屏之后，要画的面积少七成，位移时的合成也轻。
      try {
        vc.style.height = (window.innerHeight || 852) + 'px';
        vc.style.overflow = 'hidden';
      } catch (e9) { }
      vc.style.transform = 'translate3d(0,' + (-sy) + 'px,0)';
      // v1071：幽灵只露 852 这一屏，屏幕以下的卡片对画面毫无贡献，却要为它们
      // 算布局、铺绘制指令。content-visibility:auto 让视口外的那些块直接跳过，
      // 挂载和首帧的成本只跟「看得见的那一屏」有关。
      // 这里用它是安全的：幽灵是固定 852 高 + overflow:hidden，
      // 块被估成 360px 也不会改变任何看得见的东西（不像 #view 那样影响滚动总高）。
      try {
        var _gkids = vc.children;
        for (var _gk = 0; _gk < _gkids.length; _gk++) {
          _gkids[_gk].style.contentVisibility = 'auto';
          _gkids[_gk].style.containIntrinsicSize = 'auto 360px';
        }
      } catch (e10) { }
      wrap.appendChild(vc);
      var si = v.querySelectorAll('input,textarea'), di = vc.querySelectorAll('input,textarea');
      for (var i = 0; i < si.length && i < di.length; i++) {
        try { di[i].value = si[i].value; } catch (e) { }
      }
      outer.appendChild(wrap);
      wrap.__outer = outer;
      (document.querySelector('.app') || document.body).appendChild(outer);
      var _gtA = (window.performance && performance.now) ? performance.now() : Date.now();
      try { void outer.offsetHeight; } catch (e8) { }
      var _gtB = (window.performance && performance.now) ? performance.now() : Date.now();
      v.style.visibility = 'hidden';        // 与 ghost 同一帧完成，不会闪
      var _gtC = (window.performance && performance.now) ? performance.now() : Date.now();
      swLog('  幽灵 克隆' + Math.round(_gtA - _gt) + ' 布局' + Math.round(_gtB - _gtA) +
        ' 隐藏' + Math.round(_gtC - _gtB) + 'ms 节点' + v.querySelectorAll('*').length);
      dragGh = wrap; dragGhOuter = outer;
      // v1063：v1061 这里曾在下一帧就把 #view 放开可见，指望拖动期把整页画完。
      // 真机日志否掉了这个做法：拖动期 100~150ms 里出现「最大68ms >32ms 5次」，
      // 也就是每一帧都在掉 —— #view 一放出来，它就和幽灵一起参与合成，
      // 而它近 3000px 高、里面轮播还在动，等于每帧多画一整页。
      // 现在退回「拖动期只画幽灵」，放开时机改到滑走动画后段（见 commit 里的 120ms）。
      return wrap;
    }
    function dropDragGhost() {
      // v1048：这里原来同步 removeChild 整棵克隆树。真机「落位」那段 39~59ms 里，
      // 掉这颗子树（开奖页 493 节点）要连带重算样式与布局，占了不小一块。
      // 现在只把 #view 的 visibility 放回来（这一步必须在当帧做完，否则真页不显示），
      // DOM 留到 400ms 后空闲时再删 —— 幽灵那会儿早滑出屏幕了。
      var o = dragGhOuter;
      dragGh = null; dragGhOuter = null;
      var v = vwEl();
      if (v) v.style.visibility = '';
      if (!o) return;
      _ghostDead = o;
      clearTimeout(_ghostKillT);
      // v1052：不在落位后 400ms 自己动手拆 —— 那一下正好是画面最静的时候，闪得最明显。
      // 交给 flushKill：等用户下一次碰屏幕（手指在动、画面在变）再一起清，3 秒兜底。
      pushKill(o);
      _ghostDead = null;
    }
    // v1073：闲时预建幽灵 —— 把「克隆整页 + 挂进 DOM」这笔账从手指移动的第一帧
    // 挪到画面静止的时候。做法和 dragGhostUp 完全一致，只是建好后 visibility:hidden
    // 藏着，不参与绘制也不参与合成；手指一动只改一个 visibility。
    // 只在 settle 之后 700ms 触发：那时动画收完、页面不再变，多花这 20ms 没人看得见。
    // 失效条件写死两条：路由变了（换页了，克隆内容不对）、或者用户滚动过
    // （克隆停在旧位置，裁剪出来的那一屏是错的）—— 命中就直接丢掉重画。
    function warmDrop() {
      clearTimeout(warmT);
      if (warmGh && warmGh.parentNode) {
        var _wo = warmGh.parentNode;
        try { if (_wo.parentNode) _wo.parentNode.removeChild(_wo); } catch (e) { }
      }
      warmGh = null; warmGhKey = '';
    }
    function warmBuild() {
      if (!SW_GHOST_DRAG || SW_WARM_GHOST === false) return;
      if (phase !== 'idle' || (dragGh || dragGhOuter)) return;
      var v = vwEl();
      if (!v || v.style.visibility === 'hidden') return;
      var k = navKey();
      if (warmGh && warmGh.parentNode && warmGhKey === k) return;
      warmDrop();
      var sy = window.scrollY || window.pageYOffset || 0;
      var outer = document.createElement('div');
      outer.className = 'sw-ghost-outer';
      // v1087：**这就是「预热了却没生效」的最后一环**。
      // 以前这里是 opacity:0 —— 浏览器对完全透明的合成层会直接跳过绘制（不是布局，是光栅化），
      // 所以闲时那次 `void outer.offsetHeight` 只排了版，一个像素都没画。
      // 等到手指按下、把 opacity 改回 1 的那一帧，3000px 的整页才第一次光栅化，
      // 真机 40~60ms 全砸在这一帧 —— 这跟「预热」两个字完全是反的。
      // 改成 0.01：肉眼在 3000px 内容上分辨不出（而且它盖的是同一页的克隆、颜色一致），
      // 但浏览器必须把它画出来。闲时付掉真正的光栅化，按下时只剩改 transform。
      outer.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:12;' +
        'overflow:hidden;pointer-events:none;contain:strict;opacity:.01';
      var wrap = document.createElement('div');
      wrap.className = 'sw-ghost';
      wrap.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;' +
        'pointer-events:none;overflow:hidden;will-change:transform;contain:strict;' +
        'background:var(--bg,#f2f4f8);transform:translate3d(0,0,0)';
      var vc = v.cloneNode(true);
      vc.removeAttribute('id');
      vc.style.margin = '0';
      vc.style.width = '100%';
      vc.style.contain = 'content';     // v1084：隔离属性在闲时就补上，领用时便不用再写（写=重排）
      try {
        vc.style.height = (window.innerHeight || 852) + 'px';
        vc.style.overflow = 'hidden';
      } catch (e12) { }
      vc.style.transform = 'translate3d(0,' + (-sy) + 'px,0)';
      try {
        var _gk = vc.children;
        for (var _gi = 0; _gi < _gk.length; _gi++) {
          _gk[_gi].style.contentVisibility = 'auto';
          _gk[_gi].style.containIntrinsicSize = 'auto 360px';
        }
      } catch (e13) { }
      wrap.appendChild(vc);
      outer.appendChild(wrap);
      wrap.__outer = outer;
      (document.querySelector('.app') || document.body).appendChild(outer);
      warmGh = wrap; warmGhKey = k; warmSy = sy;
      try { void outer.offsetHeight; } catch (e14) { }   // 布局在闲时算完，别留给拖动
      // v1073：把上一轮落位留下的垃圾（滑出屏幕的旧幽灵、盖在 #view 上的快照）
      // 也在闲时拆掉。原来这些全压到下一次 touchstart 的 flushKill 里 ——
      // 手指刚按下去、正要动的那一帧，浏览器在拆 493 个节点的子树，
      // 这跟「预建幽灵」是同一笔账，只是记账时间不同。现在两头都挪到静止时。
      setTimeout(function () {
        try { if (phase === 'idle' && _pendingKill.length) flushKill(); } catch (e15) { }
      }, 500);
    }
    // render() 是外层闭包，够不到这里的 warmT/warmBuild，给一个口子让它排期
    window.__warmSoon = function () {
      // v1090：截图这条独立于幽灵预热，先把拍摄排上（壳里节流，重复调用无成本）
      try { shotWarmSoon(); } catch (e5) { }
      if (SW_WARM_GHOST === false) return;
      clearTimeout(warmT);
      // v1075：700 → 200ms。真机日志里用户连着滑，从「落位」到下一次「按下」
      // 只有 500~600ms，700ms 的排期永远差一点，所以十一轮滑下来一次「复用预热」
      // 都没出现，全在现建（日志里清一色「幽灵 克隆N 布局NN」）。幽灵 200ms、
      // 快照 400ms 错开，两笔各 ~20ms 的活不挤在同一帧。
      // v1081：真机 v1080 日志把这三笔账的落点量清楚了 ——
      //   落位后 84ms / 323ms / 659ms 各一帧 56 / 42 / 72ms，
      //   前两笔正是「载具预热(200ms)」「快照预热(400ms)」，
      //   第三笔是 landWatch(600ms) 挂观察器。
      // 用户说的「划的时候卡一下」，现在只剩松手后这 0.7 秒里的三下。
      // 处理：载具留 420ms（它是滑动第一帧的关键资产，miss 了才真会卡，不能拖太晚），
      // 快照挪到 1250ms（实测「快照 新建」只要 2ms，预热已经不是必需品，
      // 但既然闲着就建着，只是别在用户还在看画面的时候建），
      // landWatch 已在上面挪到 1400ms。
      warmT = setTimeout(warmBuild, 420);
      // v1091：快照预热这一条撤掉。v1082 实测「快照 新建 1~2ms」，
      // 闲时再克隆一整页去预热，等于白花一帧 40ms（真机日志里 settle 那几帧就是它）。
      // begin() 里 warmSnapTake 拿不到就直接 buildSnap，成本本来就只有 1~2ms。
      clearTimeout(warmSnapT);
    };
    function warmSnapDrop() {
      clearTimeout(warmSnapT);
      if (warmSnapEl && warmSnapEl.parentNode) {
        try { warmSnapEl.parentNode.removeChild(warmSnapEl); } catch (e) { }
      }
      if (warmSnapBox && warmSnapBox.parentNode && warmSnapBox !== pl) {
        try { warmSnapBox.parentNode.removeChild(warmSnapBox); } catch (e2) { }
      }
      warmSnapBox = null; warmSnapEl = null; warmSnapKey = '';
    }
    // 闲时把「上一层」那张快照建好 —— 内容和 begin() 里 buildSnap() 要的一模一样，
    // 只是提前付掉克隆与挂载的账。判定它与目标页是否仍然对得上，靠两条：
    // 目标 key 没变、并且这期间没滚动过（快照是「那一屏」的拷贝）。
    // v1080：以前建好塞进一个 opacity:0 的临时盒子里，手指按下时再把它搬到预览板上 ——
    // 「搬家 + 换祖先层」会让 WebKit 把整页快照重新光栅化一遍，那一帧正好是拖动第一帧。
    // 现在直接挂进预览板本身（.sw-back.on 可见、opacity 仍是默认 0），
    // 拖动第一帧只改 opacity 与 transform，不再有挂载/搬迁的账。
    function warmSnapBuild() {
      if (!SW_GHOST_DRAG || SW_WARM_GHOST === false) return;
      if (phase !== 'idle' || dragGh || dragGhOuter || snapEl || liveOn) return;
      // v1086：原来这里用 peek()（「上一页」）当 key —— 方向是反的，
      // 也是真机十几轮「快照 复用预热」一次都没出现的原因。
      // peek() 在首页闲时返回的是「首页下面那一页」，也就是刚才进来的那个工具页；
      // 可下一次用户是从**另一个**工具页滑回首页，要的快照是「首页」本身，key 永远对不上。
      // 改成固定预热「首页」这一张（九成的滑返都是工具页 → 首页）；
      // 停在二级页上时不重建，把首页这张留着等下一次。
      var k = 'home|||0|';
      if (navKey() !== k) return;
      if (warmSnapEl && warmSnapEl.parentNode && warmSnapKey === k) return;
      warmSnapDrop();
      var v = vwEl();
      if (!v || v.style.visibility === 'hidden') return;
      var sy = window.scrollY || window.pageYOffset || 0;
      // v1086：直接用 #view 的克隆造快照，不经过 SNAPS 的 innerHTML 字符串 ——
      // 那条路会丢掉运行时加的 class、内联样式和动态节点（v1052 踩过）。
      // 克隆就是同一棵树，跟真页逐像素一致，成本 2ms 且是闲时付。
      var w = document.createElement('div');
      w.className = 'sw-snap';
      w.style.width = W + 'px';
      try {
        w.style.height = (window.innerHeight || 852) + 'px';
        w.style.overflow = 'hidden';
      } catch (e0) { }
      var inner = document.createElement('div');
      inner.className = 'sw-snap-in';
      var c = v.cloneNode(true);
      try { c.removeAttribute('id'); } catch (e1) { }
      inner.appendChild(c);
      inner.style.transform = 'translate3d(0,' + (-sy) + 'px,0)';
      w.appendChild(inner);
      // v1082：回到独立临时盒子，不再往预览板上常驻。
      // v1087：盒子和载具一样不能用 opacity:0 —— 完全透明 = 浏览器不绘制 =
      // 预热只排了版、没光栅化，按下去还得现画。改成 .01，肉眼分辨不出，但真画了。
      var box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:10;' +
        'overflow:hidden;pointer-events:none;opacity:.01;contain:strict';
      box.appendChild(w);
      (document.querySelector('.app') || document.body).appendChild(box);
      warmSnapEl = w; warmSnapBox = box; warmSnapKey = k;
      warmSnapSy = sy;
      try { void box.offsetHeight; } catch (e3) { }
    }
    function warmSnapTake(k, sy) {
      if (!warmSnapEl || !warmSnapEl.parentNode || warmSnapKey !== k) { warmSnapDrop(); return null; }
      // v1086：比的是「目标页离开时的滚动位置」tgt.sy，不是当前屏的 scrollY ——
      // 这张快照装的是另一页（首页），拿当前页的滚动位置去比必然错。
      if (Math.abs((sy || 0) - warmSnapSy) >= 4) { warmSnapDrop(); return null; }
      var s = warmSnapEl;
      // v1082：从临时盒子里摘出来（盒子一并拆掉），交给 begin() 挂到预览板上
      try { if (s.parentNode) s.parentNode.removeChild(s); } catch (e) { }
      if (warmSnapBox && warmSnapBox.parentNode) {
        try { warmSnapBox.parentNode.removeChild(warmSnapBox); } catch (e4) { }
      }
      warmSnapBox = null; warmSnapEl = null; warmSnapKey = '';
      swLog('  快照 复用预热');
      return s;
    }
    // 把当前页整块克隆成一张固定层，位置与拖动中的页面完全一致（含底栏、含滚动位置）
    function ghostUp() {
      var _gt0 = (window.performance && performance.now) ? performance.now() : 0;
      var v = vwEl();
      if (!v) return null;
      var sy = window.scrollY || window.pageYOffset || 0;
      // v1002：幽灵页要整块滑出屏幕右侧（最多一屏宽）。它本身是 fixed，有些 WebView
      // 会把 fixed 元素的越界也计入文档宽度，视口被撑大后整页按比例缩小 ——
      // 松手那一下的「缩」就是它（拖动阶段 #view 已被 .app 裁住，所以不缩）。
      // 外面再套一层固定不动的裁剪容器，位移只在容器内部发生，文档宽度不再变。
      var outer = document.createElement('div');
      outer.className = 'sw-ghost-outer';
      outer.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:12;' +
        'overflow:hidden;pointer-events:none;contain:strict';
      // v1071：这里紧跟着的三行 wrap 定义刚才被我误删过，已补回 —— 没有它整页会白屏
      var wrap = document.createElement('div');
      wrap.className = 'sw-ghost';
      wrap.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;' +
        'pointer-events:none;overflow:hidden;will-change:transform;background:var(--bg,#f2f4f8);' +
        'transform:translate3d(' + dx.toFixed(1) + 'px,0,0)';
      var vc = v.cloneNode(true);
      vc.removeAttribute('id');
      vc.style.margin = '0';
      vc.style.width = '100%';
      // v1071：同 dragGhostUp，只保留一屏高度，屏幕以下不参与
      try {
        vc.style.height = (window.innerHeight || 852) + 'px';
        vc.style.overflow = 'hidden';
      } catch (e9) { }
      vc.style.transform = 'translate3d(0,' + (-sy) + 'px,0)';
      try {
        var _gkids2 = vc.children;
        for (var _gk2 = 0; _gk2 < _gkids2.length; _gk2++) {
          _gkids2[_gk2].style.contentVisibility = 'auto';
          _gkids2[_gk2].style.containIntrinsicSize = 'auto 360px';
        }
      } catch (e10) { }
      wrap.appendChild(vc);
      var si = v.querySelectorAll('input,textarea'), di = vc.querySelectorAll('input,textarea');
      for (var i = 0; i < si.length && i < di.length; i++) {
        try { di[i].value = si[i].value; } catch (e) { }
      }
      var tb = document.querySelector('.tabbar');
      if (tb) {
        var tc = tb.cloneNode(true);
        tc.style.transform = 'none';
        wrap.appendChild(tc);
      }
      outer.appendChild(wrap);
      wrap.__outer = outer;
      document.documentElement.classList.add('sw-commit');
      (document.querySelector('.app') || document.body).appendChild(outer);
      swLog('  ghost 克隆 ' + Math.round(performance.now() - _gt0) + 'ms 节点' +
        vc.querySelectorAll('*').length);
      return wrap;
    }
    // v1080：预换页已经把目标页摆进 #view 了——抬手只需要把幽灵滑出去、把历史退掉。
    // 这里没有新页首绘、没有整页 render，动画窗口里本来就没有第二件活要干。
    function commit() {                       // 越过阈值：滑走 → 换页 → 落位
      swFrameStart();
      // v1023：阅读层自己滑出。它是 fixed 覆盖层，#view 被整块盖住，
      // 沿用幽灵页那套只会克隆出一个用户看不见的列表页 —— 松手时画面凭空一跳。
      var _rd = document.getElementById('nxpRead');
      if (_rd && _rd.classList.contains('on')) {
        phase = 'anim'; phaseT = Date.now();
        keepTap = Date.now() + 420;
        // v1054：滑走时长跟着抬手速度走，而不是固定 .26s。
        // 原来不管快慢都是 26 毫秒一格，快扫时动画比手指慢半拍、慢推时又显得急，
        // 两端都会「一顿」。现在按「剩余距离 ÷ 松手速度」算，快划就走得快、慢推就走得稳，
        // 手感是连续的；掐在 150~300ms 之间，避免极端速度下过短或拖沓。
        var _rdLeft = Math.max(40, W - Math.abs(dx));
        var _rdV = Math.max(Math.abs(vx) || 0, 0.6);
        var _rdDur = Math.round(Math.min(300, Math.max(150, _rdLeft / _rdV * 0.92)));
        dx = 0; axis = '';
        document.documentElement.classList.remove('sw-drag');
        _rd.classList.remove('sw-rd-drag');
        _rd.style.transition = 'transform ' + _rdDur + 'ms cubic-bezier(.22,.61,.36,1)';
        _rd.style.transform = 'translate3d(' + W + 'px,0,0)';
        var _rdEnd = 0;
        var _rdDone = function () {
          if (_rdEnd) return; _rdEnd = 1;
          _rd.style.transition = ''; _rd.style.transform = '';
          _rd.classList.remove('sw-rd-drag');
          _rd.classList.remove('on');
          // 阅读层压了一条历史，退掉它（走 __nxpPop 分支，不会再 render 列表）
          if (window.NXPH) {
            window.NXPH = false; window.__nxpPop = true;
            try { history.back(); } catch (e) { window.__nxpPop = false; }
          }
          var vv = vwEl(); if (vv) vv.style.transform = '';
          var pp = plateEl();
          if (pp) { pp.style.opacity = '0'; pp.classList.remove('on'); pp.classList.remove('sw-real'); }
          var de = document.documentElement;
          de.classList.remove('sw-commit'); de.classList.remove('sw-land');
          phase = 'idle';
          unfollow();
          swDiag('nxp-out');
        };
        _rd.addEventListener('transitionend', function (e3) { if (e3.target === _rd) _rdDone(); });
        setTimeout(_rdDone, 300);
        return;
      }
      var v = vwEl(), p = plateEl(), dir = dx < 0 ? -1 : 1;
      phase = 'anim'; phaseT = Date.now();
      keepTap = Date.now() + 420;
      // v984：iOS 原生左滑返回（WKWebView / Safari 的边缘手势）会先自己退一层，
      // 我们再 doAct 就等于退两层。500ms 内已经 pop 过就不再退。
      var popAt = window.__popAt || 0, swT = window.__swT || 0;
      var nativeDone = popAt > swT && (Date.now() - popAt) < 900;
      // v1027：这里原来带着 phase='anim' 直接 return，phase 就永久卡住，
      // 之后每一次按下都在 touchstart 里被挡掉，要等 1.4s 自愈才恢复 —— 「偶尔滑不动」。
      if (!v) { phase = 'idle'; dx = 0; axis = ''; if (!nativeDone) doAct(); return; }

      // 真页交接：先把当前页克隆成一张「幽灵页」盖在最上面，再把它滑走，
      // 底下的 #view 已经换成新页了 —— 松手瞬间看到的就是真实目标页，不是骨架
      try { if (tgt && tgt.key && SNAPS[tgt.key]) { PENDING_SY = SNAPS[tgt.key].sy || 0; PENDING_KEY = tgt.key; } } catch (e) { }
      var gh = null;
      // v1079：预换页已经把真身挂在载具上了 —— 它就是这一轮的幽灵，直接接着用。
      if (liveOn && liveGhWrap) {
        gh = liveGhWrap;
        document.documentElement.classList.add('sw-commit');
      }
      // v1047：拖动期已经建好的幽灵直接接着用，不再重建一次（重建=又克隆一遍整页）
      else if (dragGh && dragGhOuter && dragGhOuter.parentNode) {
        gh = dragGh;
        document.documentElement.classList.add('sw-commit');
      } else {
        try { gh = ghostUp(); } catch (e) { gh = null; }
      }
      if (!gh) {                              // 兜底：老路子（骨架页顶一下再换）
        setTimeout(function () {
          if (!nativeDone) doAct();
          var v2 = vwEl();
          if (v2) { v2.style.transition = 'none'; v2.style.transform = ''; }
          follow(0);
          document.documentElement.classList.remove('sw-drag');
          dx = 0; axis = '';
          if (p) { p.style.transition = 'opacity .16s ease'; p.style.opacity = '0'; }
          setTimeout(settle, 175);
        }, 242);
        return;
      }
      v.style.transition = 'none';
      // v1047：拖动期 #view 根本没带位移（位移在幽灵身上），这里清空即可。
      // 写成 translate3d(0,0,0) 反而会重新托一个层出来 —— 正是要避免的那件事。
      v.style.transform = '';
      // v1009：底栏不再瞬移归位。松手那一刻它还停在 dx，硬清成 0 的话，左边已经露出的
      // 那截底部会突然「长出来」一条新底栏；给它一段和幽灵滑走同向的短过渡，
      // 整条底栏是连续滑到位的，不再有第二个「出现」的动作。
      follow(0, 160, 'cubic-bezier(.22,.61,.36,1)');
      document.documentElement.classList.remove('sw-drag');
      dx = 0; axis = '';
      void gh.offsetWidth;                    // 先把起点落到样式里，不然浏览器直接跳到终点
      var isBack = !!(tgt && tgt.kind === 'back');
      if (isBack) { try { window.__popDone = 0; } catch (e2) {} }
      // v1048：换页（含整页 render，日志里 5~32ms）不再压在抬手那一帧上 ——
      // 真机日志「帧 最大47ms >32ms 2次 卡在:抬手」就是它。抬手帧只负责让幽灵动起来，
      // 新页晚一个任务在幽灵底下渲染，反正被盖着看不见。go 最早也在 70ms 后，
      // 顺序不会反，下面等 padding 的那段也不依赖 doAct 的返回值。
      if (!nativeDone) {
        // v1061：原来是 setTimeout(...,0) —— 抬手那一刻同一任务里就开始整页换 DOM，
        // 动画的第一帧被这 5~38ms 整块吃掉，起手就顿一下。
        // 改成等一帧：先让幽灵真的动起来（用户看到手势有响应），
        // 换页的重活落到第 2 帧，那时幽灵已经移开一小段，掉一帧看不出来。
        requestAnimationFrame(function () {
          var _a2 = (window.performance && performance.now) ? performance.now() : 0;
          // v1077：预换页已经把上一页摆进 #view 了 —— 通知 render 别再掏空重建（省 5~32ms）
          // v1106：必须排除截图载体那条路。
          // `liveOn` 有两个来源：① liveUp 把目标页真身摆进了 #view；② shotUp 只铺了一张图，
          // #view 一个节点都没动。原来这里只判 liveOn，截图路径也被当成「已经摆好了」，
          // render() 于是只清 transform/visibility、不挂目标页 —— 状态切到 home，画面还停在原页。
          // 用户报的「左滑返回还是原来的页面」就是这一条。
          if (liveOn && !liveShot) {
            try {
              window.__swViewReady = (tgt && tgt.key) || '';
              window.__swReadyAt = Date.now();
            } catch (e8) { }
          }
          doAct();                              // 新页就位（被幽灵盖住，看不见）；原生已退过就不重复退
          swLog('  换页 doAct ' + Math.round(performance.now() - _a2) + 'ms → ' + swCurName());
          // v1063：放开 #view 的时机从「抬手后 16ms」推到「动画 2/3 处」。
          // 真机逐帧：抬手后连续 1~7 帧完全静止、紧接着一帧补 130~210px —— 
          // 那是整页首绘把 transition 的中间帧吃掉了。180ms 动画跑到 120ms 时，
          // 幽灵已经移出九成、左边缘早就露出新页，这时候花这 40~60ms 代价最小。
          setTimeout(function () {
            try {
              // v1079：预换页路径下 #view 里已经是目标页，先把纵向位置对齐（手势已结束，
              // 这时 scrollTo 不会打断任何东西），再放开可见，省得放开时看到错位的一屏。
              // v1085：先把目标页从 content-visibility:hidden 放出来（拖动期它不参与布局），
              // 这一步会付一次布局 —— 放在这里是因为幽灵已经滑走九成，掉一帧最不显眼。
              if (liveOn) { liveMountTarget(); liveLandPos(); }
              var _pv = vwEl(); if (_pv) _pv.style.visibility = '';
            } catch (e7) { }
          }, liveOn ? 60 : 120);
        });
      }
      // v1008：落位那一瞬间 body 还停在 sub-top，`#view` 的上留白被强制成 0，
      // 而快照已经按首页实测的那段留白就位 —— 真页一露出来整页就往上弹一截。
      // 这里先把真页的上留白锁成快照那一段，等 body 状态切过去再撤；
      // 两边数值一致，撤的时候看不出来。
      try {
        var _pt = (tgt && tgt.key && SNAPS[tgt.key]) ? (SNAPS[tgt.key].pt || 0) : 0;
        if (_pt) {
          var _v = document.getElementById('view');
          if (_v) {
            // v1034：值已经一样就别写。写一次 padding-top = 整页重排（首页近 3000px 高），
            // 620ms 后再撤又是一次 —— 落位后那一下「卡」有一半是这两次重排。
            var _curPt = 0;
            try { _curPt = parseFloat(getComputedStyle(_v).paddingTop) || 0; } catch (e6) { }
            if (Math.abs(_curPt - _pt) > 0.5) {
              _v.style.setProperty('padding-top', _pt + 'px', 'important');
              setTimeout(function () { try { _v.style.removeProperty('padding-top'); } catch (e4) { } }, 620);
            }
          }
        }
      } catch (e5) { }
      // popstate 是异步的，等新页真的渲染完再让幽灵滑走，否则左边会闪出旧页
      var go = function () {
        if (go.done) return; go.done = 1;
        _fTag = '滑走';
        // v1040：240→180ms。真机日志里剩下的 38/39/57ms 长帧都落在这段滑走动画里，
        // 它每帧都在平移一整层 1:1 克隆（首页 493 节点）。缩短这段就少了约 1/4 的
        // 逐帧光栅化。用户测后仍能感到「轻微一下」，同意压短。
        gh.style.transition = 'transform .18s cubic-bezier(.22,.61,.36,1)';
        gh.style.transform = 'translate3d(' + (dir * W) + 'px,0,0)';
        if (snapEl) {
          snapEl.style.transition = 'transform .18s cubic-bezier(.22,.61,.36,1)';
          snapEl.style.transform = 'translate3d(0,0,0)';
        }
        // v992：松手这一下不许再撤快照了。快照此刻停在 dx-W，一撤上一页就从
        // 「被推着走」瞬间跳到 0，那一步位移肉眼就是「闪一下」。让它按原方向继续
        // 滑到 0；到 0 时底下已经是同一张 1:1 的真实页，再撤就看不出来了。
        // 收尾不写死时间，等快照自己 transitionend，再留 340ms 兜底。
        // v993：滑走 260→220ms、落位淡入 200→100ms、抬升 10→4px，松手到齐总共约 320ms。
        var closed = 0;
        var close = function () {
          if (closed) return; closed = 1;
          // v1035：原来「撤幽灵层 + 撤快照 + 撤底栏 sw-commit」全挤在一帧里做完，
          // 真机量到 46~48ms 的掉帧（日志里「卡在:落位」）。这里拆成两帧：
          // 这一帧只把盖在上面的两层拿走，下一帧再动真页和底栏。
          _fTag = '撤幽灵';
          // v1077：换页成功 —— 把「预换页」的记账清掉。DOM 不用动，#view 里已经是上一页。
          // 不清的话，settle() 里的兜底还原会把它又换回去。
          // v1109：截图载体这条路，落位时先不揭示 #view。
          // 那一下揭示 = 新页第一次整屏光栅化，真机实测 230~260ms，原来正好啃在 180ms
          // 落位动画的中段，动画被截断，手感就是「跟卡了一下」。交给 shotReveal 在动画
          // 静止之后再揭示，中间这段由拖动期那张上一页快照原地顶着（位置已对齐到 0）。
          if (liveOn) liveDrop(true, !!liveShot);
          // v1047：幽灵若是拖动期那份，撤它的时候要把 #view 的 visibility 一起放开。
          // 此刻幽灵已经滑出屏幕、底下已经是新页，两者切换看不出来。
          if (dragGh) {
            dropDragGhost();
          } else {
            var _go = (gh && gh.__outer) || gh;   // v1002：实际挂在 DOM 上的是外层裁剪容器
            // v1109：截图交棒期间不拆 —— 它已经被 visibility:hidden、又停在屏幕外，
            // 拆它只是多一次重绘；等 shotReveal 一起收。
            if (_go && _go.parentNode && !_shotRevealAt) _go.parentNode.removeChild(_go);
          }
          // v1109：交棒期间不能清快照层 —— dropSnapSoon 会先摘 sw-real，快照立刻看不见，
          // 而 #view 还藏着，屏上就剩一片底色
          if (!_shotRevealAt) dropSnapSoon();    // 滑到位之后才撤这一层（v1050：延迟到 400ms 再拆 DOM）
          // v1109：交棒期间这一层就是当前唯一画面，摘 sw-real / 压 opacity 都等于把屏挖空
          if (!_shotRevealAt) {
            try {
              p.style.transition = 'none';
              p.classList.remove('sw-real');
              p.style.opacity = '0';
              p.classList.remove('on');
            } catch (e3) {}
          }
          var _landDone = 0;
          var _land = function () {
            if (_landDone) return; _landDone = 1;
            _fTag = '落位';
            // v991：底栏落位不再硬切。先挂 sw-land 让 opacity/transform 有过渡可跑，
            // 再撤 sw-commit（这时才从 0 淡回 1、从下方 10px 抬回原位），最后收尾。
            var de = document.documentElement;
            de.classList.add('sw-land');
            de.classList.add('sw-noglass');     // v1037：毛玻璃交给 settle 延时 0.9s 再恢复
            swDiagSoon('land');                // v1003 临时：抓松手后的视口/缩放（v1036 起默认不跑）
            // v1036：这里原来有一句 void de.offsetWidth 强制同步布局（整页 3000px 重算一遍，
            // 真机 40ms+）。它当初是为了「把起点落进样式里」，但 sw-land 的规则全是
            // !important，本来就压过 sw-commit 的值，撤 sw-commit 不会改变 computed —— 多余。
            de.classList.remove('sw-commit');
            // v1072：原来这里把「撤 sw-land」和 settle() 绑在同一个 160ms 定时器上，
            // 等于落位这件事被硬生生推后 160ms——真机抬手到落位 415ms 里，180ms 是动画，
            // 160ms 全是这段白等，剩下才是零碎。底栏那点透明度过渡根本不需要 settle 陪着等：
            // 先把状态收干净（画面立刻算落定），底栏自己的过渡继续跑完再撤类，两件事解绑。
            setTimeout(function () { settle(); }, 40);
            setTimeout(function () { de.classList.remove('sw-land'); }, 300);
          };
          requestAnimationFrame(_land);
          setTimeout(_land, 90);               // 兜底：rAF 被节流时底栏不能卡在隐藏态
        };
        if (snapEl) snapEl.addEventListener('transitionend', close);
        setTimeout(close, 260);              // v1040：兜底跟滑走一起收到 260（原 340）
      };
      if (isBack && !nativeDone) {
        // v985：等 popstate 真正把上一页渲染出来再滑走，否则会先露出底下那块毛玻璃
        var t0 = Date.now();
        (function waitPop() {
          if (go.done) return;
          // v1020：这里原来等 popstate 最多 450ms 才让幽灵滑走。但 doAct() 在松手那一刻
          // 就同步把新页 render 好了（幽灵盖在上面，看不见），这段等待对画面毫无作用，
          // 只是让「松手→开始动」凭空多出几百毫秒 —— 真机上就是发黏、不跟手。
          // 现在最多等一个 60ms 的确认窗口，等不到直接走。
          if (!window.__popDone && Date.now() - t0 < 60) { requestAnimationFrame(waitPop); return; }
          // v1034：新页刚渲染完，先让它合成一帧再开始滑幽灵。不插这两帧的话，
          // 「幽灵开始动」和「底下的新页第一次上屏」撞在同一帧，量出来就是一帧 80~100ms
          // 的掉帧 —— 摇奖页最明显（幽灵 493 个节点）。这一帧用户看的是幽灵，看不出来。
          requestAnimationFrame(function () { requestAnimationFrame(go); });
          setTimeout(go, 120);                 // 兜底
        })();
        setTimeout(go, 90);                    // 兜底：万一 rAF 被节流
      } else {
        requestAnimationFrame(function () { requestAnimationFrame(go); });
        setTimeout(go, 70);                    // 兜底：某些壳里 rAF 会被节流
      }
    }
    function doAct() {                        // 动作必须和预览上写的目标页一致
      try {
        if (tgt && tgt.kind === 'cm') { CM_CLOSE(); return; }
        if (tgt && tgt.kind === 'nxp') { NXP_CLOSE(); return; }
        if (tgt && tgt.kind === 'up') {       // 没有历史可退：逐级上翻，不碰 NAV 那条老栈
          if (state.detail) { state.detail = ''; state.ddTab = 'prize'; state.ddMore = false; state.ddNav = false; }
          else if (state.tool) { state.tool = ''; state.chart = ''; }
          else if (state.cmTopic) { state.cmTopic = ''; state.comm = true; }
          render();
          try { window.scrollTo(0, 0); } catch (e2) { }
          return;
        }
        BACK();
      } catch (e) { }
    }
    function cancel() {                       // 没到阈值：回弹
      // v1023：阅读层没滑够就回弹，底下那层同样一动不动
      var rdC = document.getElementById('nxpRead');
      if (rdC && rdC.classList.contains('on')) {
        phase = 'anim'; phaseT = Date.now();
        rdC.classList.remove('sw-rd-drag');
        // v1054：回弹改成「两段」。原来 .32,.72,0,1 是纯减速：手指松开那一下画面
        // 立刻掉头往右回，然后越回越慢，末段几乎不动 —— 看着像被钉在 0 上，硬。
        // 试过单条 cubic-bezier(.22,1.12,.36,1) 想过冲，但 transition 的两端固定为
        // (0,0) 和 (1,1)，中间控制点 y 再怎么调，最大也就 1.003 左右，55px 只溢出
        // 零点几像素，等于没有。真正的过冲只能靠两段：先按手势余势冲过一点（负向），
        // 再收回来。冲过头按位移量给，2~5px，手感有惯性又不夸张。
        var _ov = Math.min(5, Math.max(2, Math.round(Math.abs(dx) * 0.06)));
        rdC.style.transition = 'transform .11s cubic-bezier(.25,.65,.45,1)';
        rdC.style.transform = 'translate3d(-' + _ov + 'px,0,0)';
        setTimeout(function () {
          if (phase !== 'anim') return;              // 期间又被按下，别再改一次
          rdC.style.transition = 'transform .2s cubic-bezier(.25,.9,.35,1)';
          rdC.style.transform = '';
          setTimeout(function () {
            rdC.style.transition = ''; rdC.style.transform = '';
            document.documentElement.classList.remove('sw-drag');
            phase = 'idle';
          }, 215);
        }, 115);
        return;
      }
      var v = vwEl(), p = plateEl();
      phase = 'anim'; phaseT = Date.now();
      if (dragGh) {
        // v1047：回弹的是幽灵，真页本来就没动过，不用再写 transform
        dragGh.style.transition = 'transform .26s cubic-bezier(.32,.72,0,1)';
        dragGh.style.transform = 'translate3d(0,0,0)';
        if (v) { v.style.transition = 'none'; v.style.transform = ''; }
      } else if (v) {
        v.style.transition = 'transform .26s cubic-bezier(.32,.72,0,1)';
        v.style.transform = 'translate3d(0,0,0)';
      }
      follow(0, 260, 'cubic-bezier(.32,.72,0,1)');
      tkCamSwipeShow();                        // v1185b：没滑够就把画面还回来
      tkCamPanRestore();                       // v1185：回弹就把画面位置也拉回原位
      if (snapEl) {
        snapEl.style.transition = 'transform .26s cubic-bezier(.32,.72,0,1)';
        snapEl.style.transform = 'translate3d(' + (-(W / 3)) + 'px,0,0)';
      }
      if (p) {
        p.style.transition = 'opacity .2s linear';
        p.style.transform = '';
        p.style.opacity = '0';
      }
      setTimeout(settle, 268);
    }

    window.addEventListener('touchstart', function (e) {
      window.__swT = Date.now();                 // v984：本轮手势起点，用来判断这轮里有没有被原生手势抢走
      // v1052：上一次落位留在队列里的幽灵/快照，趁手指刚按下去、画面本来就在变的时候清掉。
      // 放在这里而不是定时器里，就是为了避开「静止状态下单独闪一下」。
      if (_pendingKill.length) flushKill();
      swLog('DOWN ' + swCurName() + ' x=' + Math.round(e.touches[0].clientX) +
        ' y=' + Math.round(e.touches[0].clientY));
      // v1018：动画卡住时自愈。commit() 里有提前 return 的分支（比如 #view 没取到），
      // 那种情况下 phase 会永远停在 anim，之后每一次按下都在下一行被挡掉 ——
      // 表现就是「怎么滑都不动」。超过 900ms 还没收尾就强制复位
      // （v1027：1400 收到 900 —— 正常路径最长 685ms，900 留了余量，
      //  而卡住时用户不必再干等一秒半）。
      if (phase === 'anim' && phaseT && Date.now() - phaseT > 900) {
        phase = 'idle';
        try {
          var _de0 = document.documentElement;
          _de0.classList.remove('sw-drag'); _de0.classList.remove('sw-commit'); _de0.classList.remove('sw-land');
          _de0.classList.remove('sw-noglass');   // v1037：自愈时把毛玻璃一并还回来，别留下一条死白底
          unfollow(); dropSnap();
          if (dragGh || dragGhOuter) dropDragGhost();   // v1047：卡住时把幽灵和 #view 的可见性一并复位
        } catch (e9) { }
      }
      if (phase === 'anim' || e.touches.length > 1) {
        swLog('  ✗ 被挡：上一轮还没收尾 phase=' + phase + ' 已过' + (Date.now() - (phaseT || 0)) + 'ms');
        return;
      }
      if (document.body.classList.contains('sp-out')) { swLog('  ✗ 被挡：sp-out'); return; }
      // v1022：手贴在最左 12px 时，不管压到什么元素（球卡条、走势图、拍票图…）一律算返回。
      // 之前 blocked() 会把落在这类横向容器上的整轮手势直接否掉 —— 明明是想返回，
      // 却像「怎么滑都不动」。真边缘本来就是返回专用区，列表不会指望在那一格横滑。
      var _stx = e.touches[0].clientX;
      if (_stx <= 12) {
        if (e.target && e.target.closest && e.target.closest(BLK)) { swLog('  ✗ 被挡：最左 12px 落在控件上'); return; }
      } else {
        // v1027：落在横向容器上不再整轮否掉 —— 那是「在走势图/表格上怎么滑都不返回」的根源。
        // 真正的控件（输入框、转盘…）仍然一律不接管；横向容器交给下面的让位逻辑：
        // 容器还有得滚就让给它，滚到最左了才接过来当返回。
        if (e.target && e.target.closest && e.target.closest(BLK)) { swLog('  ✗ 被挡：落在输入/转盘等控件上'); return; }
      }
      tgt = peek();
      if (!tgt.ok) { swLog('  ✗ 被挡：这一页没有可返回的上一页'); return; }
      // v1019：peek() 一直在算 edgeOnly（当前在一级页签层 → 贴左缘；二级页 → 随时可滑），
      // 但这里从来没读过它，结果二级页也被要求贴着最左边才能起手 —— 从屏幕中间滑毫无反应，
      // 就是要滑两三次的元凶。现在接上：二级页整屏都能起手。
      edgeN = tgt.edgeOnly ? EDGE : (window.innerWidth || 375);
      swRoot = tgt.root ? 1 : 0;              // v1025：一级页签层（横向列表一律优先让给列表）
      // v987：iOS 自带浏览器有系统级「左缘回退」手势，我们既拦不住也抢不过——
      // 系统退一层、我们再退一层，就成了「回退两页」。这一小段交给系统自己退；
      // 壳里没有这个系统手势（1.7 关掉了），照旧走我们自己的滑返动画。
      var stx = e.touches[0].clientX;
      if (SW_SYS && tgt.kind === 'back' && stx <= SW_SYS) { swLog('  ✗ 让给系统手势区'); return; }
      W = window.innerWidth || 375;
      x0 = stx; y0 = e.touches[0].clientY;
      sy0 = window.pageYOffset || document.documentElement.scrollTop || 0;
      lx = x0; lt = performance.now(); vx = 0; dx = 0;
      axis = ''; on = true;
      // v1016：记下起手点是否落在横向滚动区里（首页球卡条、走势图这些负边距会顶到屏幕边）。
      // 用类名就近判断，不做 getComputedStyle 遍历 —— 按下这一下不能再花时间。
      hsHold = (e.target && e.target.closest)
        ? (e.target.closest('.live-strip,.strip,.gridwrap,.tip-cats,.asst-list,.sk-rail,.trend-tools')
          || e.target.closest(SCR))
        : null;
      // v1023：阅读页原来算 simple「横滑 64px 直接关」，覆盖层在一帧里 display:none
      // 消失 —— 渲染上就是画面凭空跳一下（用户报「返回后画面会滚动」）。
      // 现在它跟普通页一样跟手位移、按比例决定走留，滑出有完整动画。
      simple = RM || tgt.kind === 'cm';
      swLog('  ✓ 起手 ok 目标=' + tgt.kind + ' ' + (tgt.key || '') +
        ' 横滚容器=' + (hsHold ? (hsHold.className.split(' ')[0] + '(' + Math.round(hsHold.scrollLeft) + ')') : '无'));
      // v1016：手指刚按下的这几十毫秒里，先把「上一页快照」搭好。
      // 原来是在第一次 touchmove 的 begin() 里才 innerHTML 解析整页，
      // 那一帧要解析几千个节点、插入 DOM、再做一次布局，掉 1~3 帧 ——
      // 手感就是「手指已经划出去了，画面还愣在原地」。挪到按下瞬间，用户感知不到。
      // v1028：改成「确认真的在拖才建」。v1025 把一级页签也放开成全屏可滑之后，
      // 这行的 edgeN 恒等于整屏宽，变成每次按下都解析一遍整页 innerHTML ——
      // 实测首页 375 节点 / 15ms，手机上还要乘两三倍，点一个图标就被白吃掉一帧。
      // 现在延后 55ms，且位移先过 8px 才建；点按（含 2~5px 抖）直接跳过，
      // 真滑动在 begin() 之前照样备好快照，首帧不掉。
      _mvMax = 0;
      if (_snapT) { clearTimeout(_snapT); _snapT = 0; }
      if (!simple && tgt.key && stx <= 200) {
        _snapT = setTimeout(function () {
          _snapT = 0;
          if (!on || simple || !tgt || !tgt.key || snapEl) return;
          if (_mvMax < 8) return;                 // 不是在拖，别为一次点按解析整页
          try { dropSnap(); snapEl = buildSnap(tgt.key); } catch (e2) { }
        }, 55);
      }
    }, { passive: true });

    window.addEventListener('touchmove', function (e) {
      if (!on) return;
      var t = e.touches[0], mx = t.clientX - x0, my = t.clientY - y0;
      if (simple) {                           // 弹层/阅读页：小幅横滑即关，不做位移动画
        if (Math.abs(mx) > 64 && Math.abs(my) < 74) { on = false; doAct(); }
        else if (Math.abs(my) > 90) on = false;
        return;
      }
      if (!axis) {                            // 先定轴，竖向优先给滚动
        if (mx > _mvMax) _mvMax = mx;         // v1028：给预建快照的延时器看位移够不够
        var amx = Math.abs(mx), amy = Math.abs(my);
        if (amx < 5 && amy < 5) return;
        if (x0 > edgeN) { swLog('  ✗ 起手超出可滑区 x=' + Math.round(x0) + ' > ' + Math.round(edgeN)); on = false; return; }             // 一级页签只认左缘；二级页 edgeN 是一整屏
        var nearEdge = x0 <= EDGE + 6;
        // v1021：竖向放手要非常明确才做。原来 1.5 倍 / 10px 就把整轮判死，
        // 而拇指从左缘往外划本来就是一条弧（竖分量常压过横分量），
        // 结果就是「有时候被识别成上下滑动」—— 页面还跟着滚了一截。
        if (amy > amx * 1.9 && amy > 22) { swLog('  ↓ 判成竖向滚动（横' + Math.round(amx) + ' 竖' + Math.round(amy) + '）'); on = false; return; }
        // 边缘带：这块地方本来就是返回专用区，横向稍微有点意思就接管
        // v1023：阅读页没有横向列表，横向意思到一半就接管，不用等到「明显占优」
        // v1024：起手门槛整体抬一档（4→8 / 10→12）。原来 4px 就接管，
        // 拇指点卡片时那点自然抖动也被判成左滑 —— 于是 touchmove 里
        // preventDefault 把这次点击整个吃掉，用户看到的就是「点一次没反应，
        // 得点两三次」（首页大卡片最容易中招：经验技巧 / 图表工具 / 情报资讯）。
        if (tgt && tgt.kind === 'nxp') {
          if (amx < 8 || amx < amy * 0.7) return;
        } else if (nearEdge) {
          if (amx < 8 || amx < amy * 0.5) return;           // 还没起来，再等一帧
        } else {
          if (amx < 12 || amx < amy * 0.85) return;         // 全屏起手要横向真占优，才抢
        }
        // v1018：横向列表让位收一条 —— 最左 12px 永远归返回，否则起手压在球卡条边上就永远滑不动
        // v1027：回到「容器还有得滚才让位」这条（v1025 我给一级页签加了无条件让位，
        // 结果在球卡条上一滑就再也不返回，成了新的「偶尔失效」）。
        // iOS 的语义也是这样：列表滚到最左，继续右拖才开始返回手势。
        // v1187：走势图 / 宽表这一类是「必须能双向横滚」的，一屏只放得下一半号码
        //（33 个红球在 393 宽里只看得见 16 个）。原来按上面那条让位规则：
        // 往左滑（要看后面的号）被滑返接管、preventDefault 把容器滚动掐死；
        // 往右滑又因为 scrollLeft 还是 0 被判成返回，直接退出了图表页。
        // 这里单独拎出来：起手落在图里就直接交给浏览器滚，只有最左 12px 仍归返回。
        var hardScroll = hsHold && hsHold.classList &&
          (hsHold.classList.contains('gridwrap') || hsHold.classList.contains('tbl-wrap') || hsHold.classList.contains('gtbs') || hsHold.classList.contains('gtfix'));
        if (hardScroll && x0 > 12) {
          swLog('  ✗ 让位：走势图/宽表，横向交给容器滚（' + (hsHold.className.split(' ')[0] || '?') +
            ' 左' + Math.round(hsHold.scrollLeft) + 'px）');
          on = false; hsHold = null; return;
        }
        if (hsHold && mx > 0 && x0 > 12 && hsHold.scrollLeft > 2) {
          swLog('  ✗ 让位：横向列表还能滚（' + (hsHold.className.split(' ')[0] || '?') +
            ' 左' + Math.round(hsHold.scrollLeft) + 'px）');
          on = false; hsHold = null; return;
        }
        // v1021：判成横向前，浏览器可能已经按竖滑先滚了一小段（touchstart 是 passive 的）。
        // 那一下必须先还回去，否则接管时页面已经偏了几十像素，看着就是「滑一下跳一下」。
        try {
          var _sy = window.pageYOffset || document.documentElement.scrollTop || 0;
          if (Math.abs(_sy - sy0) > 1) window.scrollTo(0, sy0);
        } catch (e8) { }
        axis = 'x';
        swLog('  ↔ 定轴 X 横向' + Math.round(amx) + ' 纵向' + Math.round(amy));
        begin();
      }
      var now2 = performance.now(), dt = now2 - lt;
      if (dt > 8) { vx = (t.clientX - lx) / dt; lt = now2; lx = t.clientX; }
      dx = mx;
      if (dx < 0) dx = Math.max(dx, -W * 0.45);          // 反向轻推，别滑出屏幕
      if (dx > W) dx = W + (dx - W) * 0.18;              // 超一屏橡皮筋
      paint();
      tkCamPanBy(dx);                        // v1185：原生取景跟着页面一起滑，别定在原地
      // v1024：横向位移还不到 10px 时不要 preventDefault —— 那是点按不是滑动。
      // 一 preventDefault，浏览器就不给这次抬手合成 click，卡片就「点不开」。
      if (e.cancelable && Math.abs(dx) > 14) e.preventDefault();
    }, { passive: false });

    // v1024：把这次被当成滑动的点按还原成一次点击。
    // 只在横向总位移 < 14px 时走（那本来就不可能是想滑走），
    // 按下的坐标做一次 hit-test，往里找最近的 onclick/按钮，补一次 click。
    function replayTap(px, py) {
      try {
        // 关键：此刻 #view 可能还停在 translate3d(dx) 上，直接 hit-test 会偏出去，
        // 落到右边相邻的卡片或空位。先把位移抹掉再量。
        var vv0 = vwEl();
        // v1047：拖动期如果已经建了幽灵，#view 就是 visibility:hidden 的，
        // 直接 hit-test 会穿过去落到 .app 上 —— 卡片又变成「点一下没反应」。
        // 先把幽灵撤掉、把真页放回来。撤完 #view 本身没有 transform
        //（位移一直都在幽灵身上），下面那段「抹位移 + 强制布局」会自动整段跳过。
        if (dragGh || dragGhOuter) dropDragGhost();
        // v1041：只有真的还带着位移才需要抹。v1039 之后 #view 平时常驻
        // translate3d(0,0,0)（位移为 0），抹它是白白拆掉合成层 + 整页重绘
        // （首页近 3000px，真机 30~47ms），紧接着那句 offsetWidth 还要再强制
        // 一次同步布局 —— 两笔都在「点一下首页」这一下付掉。
        // 这就是 v1040 日志里那些落在 DOWN home 之后、挂着「卡在:抬手」标签的长帧。
        var _tr0 = (vv0 && vv0.style.transform) || '';
        var _moved = !!_tr0 && _tr0 !== 'translate3d(0,0,0)';
        if (vv0 && _moved) { vv0.style.transition = 'none'; vv0.style.transform = ''; }
        var rd0 = document.getElementById('nxpRead');
        if (rd0 && rd0.style.transform) { rd0.style.transition = 'none'; rd0.style.transform = ''; }
        if (_moved) void document.body.offsetWidth;   // 只有真抹了位移，才需要让新布局落地
        var el = document.elementFromPoint(px, py);
        for (var k = 0; el && k < 8; k++) {
          if (el.tagName === 'BUTTON' || el.tagName === 'A' ||
            (el.getAttribute && el.getAttribute('onclick'))) break;
          el = el.parentElement;
        }
        if (el && el.click) el.click();
      } catch (e) { }
    }

    function end() {
      if (_snapT) { clearTimeout(_snapT); _snapT = 0; }   // v1028：这轮没滑，别留下白建快照的定时器
      // 预建好了但最后判成竖滑/点按：它还没挂进 DOM，直接扔掉，
      // 否则下次滑返回会拿这张过期的上一页当预览
      if (axis !== 'x' && snapEl && !snapEl.parentNode) dropSnap();
      // v1047：同上，幽灵也不会在这一轮留下（正常路径 commit/cancel/settle 已经清过）
      if (axis !== 'x' && (dragGh || dragGhOuter)) dropDragGhost();
      if (!on) return;
      on = false;
      if (simple || axis !== 'x' || !dx) {
        swLog('  · 结束：没成横向拖动（' + (simple ? '简易页' : ('轴=' + (axis || '未定')) ) + '）');
        if (axis === 'x' || simple) settle(); return;
      }
      // v1026：分母改成「从起手点还能往左走多远」。原来固定除以整屏宽，
      // 从右侧三分之一起手时手指最多只能挪 90px，永远到不了 0.42 屏 —— 怎么滑都不返回。
      // 下限 140 兜底，免得贴右缘起手轻轻一碰就翻页。
      // v1032：判据从「按起手点算比例」改成「按手指实际移动距离」。
      // 原来 avail = max(140, W - x0)：同一个 70px，屏幕中间起手要 83px 才算够、
      // 右缘起手 50px 就翻页 —— 同一台手机换个握法手感就变，用户会觉得
      // 「有的页面要滑两三次才回」。距离是与起手点无关的物理量，用它最稳。
      var adx = Math.abs(dx);
      var sameDir = (dx < 0 ? vx < 0 : vx > 0);
      var flick = Math.abs(vx) > 0.5 && sameDir;
      // 64px 起认（约一指宽的推拉）；文章阅读层是覆盖层，滑走更轻，44px 起认。
      // 52px 以上只要手在动（0.26px/ms）也认，照顾快速轻扫。
      // v1054：阅读层不再用 44px —— 那是屏幕宽度的 11%，手指随便蹭一下就把文章退掉了，
      // 想「先划一下看看」根本留不住。系统级交互式返回的门槛是「拖过约 1/4 屏，或者快速轻扫」，
      // 这里按 90px（约 23%）对齐；快扫通道仍在，轻快一划照样走，只是不再认「蹭」。
      var _isNxp = !!(tgt && tgt.kind === 'nxp');
      var minDist = _isNxp ? 90 : 64;
      var _pass = adx >= minDist
        || (adx >= (_isNxp ? 64 : 52) && Math.abs(vx) >= 0.26 && sameDir)
        || (adx > 24 && flick);
      swLog('  → 抬手 位移' + Math.round(adx) + 'px 速度' + (Math.round(Math.abs(vx) * 100) / 100) +
        ' 门槛' + minDist + ' → ' + (_pass ? '返回' : '弹回'));
      if (_pass) { commit(); return; }
      cancel();
    }
    window.addEventListener('touchend', end, { passive: true });
    window.addEventListener('touchcancel', end, { passive: true });

    // v1024：点按兜底（这次「图标点两三次才打开」的根因）。
    // touch-action:pan-y 下，手指落在卡片上带 15px 以上的横向抖动时，浏览器会
    // 判成「这是一次滑动」而干脆不合成 click；而首页这一级页签层只认最左 36px
    // 起手，普通位置的横移我们这边又不接管 —— 两边都不动，点一下就没反应。
    // 这里在抬手后看「到底有没有收到 click」，没收到就按原坐标补一次。
    var _lastClickAt = 0, _tapStart = null, _tapAt = 0;
    window.addEventListener('click', function () { _lastClickAt = Date.now(); }, true);
    window.addEventListener('touchstart', function (e) {
      var t = e.touches[0];
      if (!t || e.touches.length > 1) { _tapStart = null; return; }
      _tapStart = { x: t.clientX, y: t.clientY }; _tapAt = Date.now();
    }, { passive: true });
    window.addEventListener('touchend', function (e) {
      var s = _tapStart; _tapStart = null;
      if (!s) return;
      if (Date.now() - _tapAt > 400) return;                        // 长按不算点按
      var t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      if (Math.abs(t.clientX - s.x) > 20 || Math.abs(t.clientY - s.y) > 20) return;   // 真在滑
      var at = Date.now();
      setTimeout(function () {
        if (_lastClickAt >= at) return;                             // 浏览器已经给了 click
        if (Date.now() < keepTap) return;                           // 刚滑返过，别在新页上误触
        replayTap(s.x, s.y);
      }, 90);
    }, { passive: true });

    // 提交后吞掉这一下 click，免得新页面被误触
    window.addEventListener('click', function (e) {
      if (Date.now() < keepTap) { e.stopPropagation(); e.preventDefault(); }
    }, true);
    // 真机/仿真自查用：看一眼这次滑动会回哪、历史和栈对不对得上
    window.SWDBG = function () {
      return { peek: peek(), hist: HISTSTACK.slice(-6), cur: HISTKEY, st: history.state, nav: NAV.length };
    };
  }

  // v1034：滑返会克隆一份底栏（幽灵页 /.sw-snap 快照），这两份都挂在文档里且排在
  // 真底栏前面，document.querySelector('.tabbar') 会先命中克隆 —— 高亮被写到马上要
  // 删掉的副本上，真底栏停在上一页（从「开奖」滑回首页，底栏还亮「开奖」）。
  // 统一走这个函数，只认真页那一份。
  function realTabbar() {
    var all = document.querySelectorAll('.tabbar');
    for (var i = 0; i < all.length; i++) {
      var t = all[i];
      if (!t.closest('.sw-ghost-outer') && !t.closest('.sw-snap')) return t;
    }
    return null;
  }

  /* ================= v1051：页面栈（返回不再重建 DOM） =================
     这一套是照业界标准做法抄的，不是什么新发明：
       · iOS 的 UINavigationController 出栈（含边缘侧滑 interactivePopGestureRecognizer）
         是「揭示下面那个 viewController 的 view」，那个 view 一直留在栈里，从没被销毁重建过；
       · Vue 官方 <KeepAlive> 干的是同一件事 —— 缓存组件实例，下次直接从缓存里复活，
         文档里点名的罪魁祸首就是「组件的销毁和重建」；
       · 手写 SPA 的实践指南也把「每次 innerHTML 全量替换」列为反模式，代价写得很清楚：
         丢焦点、丢滚动位置、丢事件监听、频繁做会 layout thrashing。

     我们原来的 render() 就是那个反模式：每次换页都拼字符串 → 解析 HTML → 新建 300~500 个
     节点 → 重新布局。返回一次重造一次，所以不管前面把落位挪到哪一帧、把裁剪去掉多少，
     真机上始终钉在 55ms 上下 —— 因为「重造」这件事本身还在。

     这里改成：离开时把 #view 的子节点整棵摘下来（detach，节点不销毁、事件监听不丢），
     回来时原样挂回去。节点树没变，浏览器就不用重新解析、不用重新建节点。
     能这么做还有一个前提，我核对过：bind() 里全部是 onclick = / onscroll = 这种「赋值」，
     没有一处 addEventListener，重复执行是幂等的、不会双触发；页面里也没有 <canvas>
     （canvas 一旦被 detach 内容会被清空）。 */
  var PAGE_CACHE_ON = true;      // 出问题可以把它改 false，立刻退回每次重建
  var PAGE_MS = 90000;           // 超过 90 秒认为数据/广告可能过期，宁可重画
  var PAGE_MAX = 5;              // 最多留 5 页（五个一级页签各一份），超出丢最旧的
  var PAGEDOM = {};              // key -> {frag, sy, t, fp}
  var PAGE_ORDER = [];
  var _pgCur = { dom: '', fp: '' };   // #view 里现在装的到底是哪一页

  // 只挑会影响整页外观的少量状态做指纹；不一致就不复用，老老实实重画
  function pageFp() {
    var last = '';
    try { last = (D && D.meta && D.meta.last) ? String(D.meta.last) : ''; } catch (e) { }
    var skin = '';
    try { skin = themeSkin(); } catch (e) { }
    var vip = 0;
    try { vip = vipActive() ? 1 : 0; } catch (e) { }
    return [last, skin, vip, String(D && D.txt ? (D.txt.notesTable || []).length : 0)].join('#');
  }
  function pageDetach() {
    var v = $('#view');
    if (!v || !_pgCur.dom || !v.firstChild) return;
    // 必须在摘节点之前读滚动位置：这棵 3000px 的树一摘走，#view 高度立刻变 0，
    // 浏览器顺手把 scrollY 归零，摘完再读永远是 0 —— 上一版日志里每条
    //「页面栈命中 home|||0| · 0px」就是这么来的。
    var _sy = window.scrollY || 0;
    var frag = document.createDocumentFragment();
    while (v.firstChild) frag.appendChild(v.firstChild);   // 摘下来，不销毁
    pagePut(_pgCur.dom, frag, _sy, _pgCur.fp);
    _pgCur = { dom: '', fp: '' };
  }
  function pagePut(k, frag, sy, fp) {
    PAGEDOM[k] = { frag: frag, sy: sy, t: Date.now(), fp: fp };
    var i = PAGE_ORDER.indexOf(k);
    if (i >= 0) PAGE_ORDER.splice(i, 1);
    PAGE_ORDER.push(k);
    while (PAGE_ORDER.length > PAGE_MAX) {
      var old = PAGE_ORDER.shift();
      if (old !== k) delete PAGEDOM[old];
    }
  }
  function pageCacheClear() {
    PAGEDOM = {}; PAGE_ORDER = []; _pgCur = { dom: '', fp: '' };
  }
  window.PAGE_CACHE = {
    clear: pageCacheClear,
    dump: function () { return PAGE_ORDER.slice(); },
    info: function () {
      var o = {};
      for (var k in PAGEDOM) {
        if (PAGEDOM.hasOwnProperty(k)) {
          o[k] = {
            sy: PAGEDOM[k].sy, t: PAGEDOM[k].t,
            n: PAGEDOM[k].frag ? PAGEDOM[k].frag.childNodes.length : 0
          };
        }
      }
      return { cur: { dom: _pgCur.dom }, pages: o };
    }
  };

  function render() {
    if (!D) return;
    // v1173：内嵌取景只属于「拍票页 + 还没照片」这一种状态；离开这一页或拍到了照片就立刻关相机
    if (typeof tkCamLive !== 'undefined' && tkCamLive) {
      if (!(state.tab === 'tools' && state.tool === 'ticket' && !state.tkPhoto)) tkNCamStop();
    }
    var _rd0 = (window.performance && performance.now) ? performance.now() : 0;
    trackRoute();
    popEngine();
    // 摇奖器 / 选号单是满屏场景页，先把 App 顶栏和底栏收起来
    document.documentElement.classList.toggle('sk-fs', state.tool === 'shake');
    // v764：会员态下「我的」主页整页铺淡金底（二级页保持原底色）
    var tierNow = Number(((window.GROW_INFO ? GROW_INFO() : null) || {}).vip || 0) || (vipActive() ? 1 : 0);
    // v823：本地到期日缺失或已过期（撤销 / 到期 / 退出账号）立即落回普通模板，不等心跳
    if (tierNow > 0 && !vipActive()) tierNow = 0;
    var isVipNow = tierNow > 0;
    // v842：皮肤由「主题偏好 + 档位」共同决定，可在我的页切回普通主题
    var skinNow = themeSkin();
    // v764：会员态「我的」主页整页铺深棕金波纹
    document.documentElement.classList.toggle('mgold-page', state.tab === 'mine' && !state.tool && skinNow !== 'normal' && skinNow !== 'ob');
    // v803：会员态其余一级页铺炭黑金底，底栏同步炭黑金
    document.documentElement.classList.toggle('mgold-kt', !(state.tab === 'mine' && !state.tool) && (skinNow === 'kt' || skinNow === 'ob'));  // v870 二级页/工具页也按档位配色（v1224 ob 复用其配色骨架）
    // v1224：曜石金极简（ob）—— 所有一级页与二级页都铺纯黑底
    document.documentElement.classList.toggle('mblack-ob', skinNow === 'ob');
// v1241：曜石金——用内联 important 硬铺纯黑（作者样式里更早的同级 important 规则压不住）
window.__obPaint = function () {
  if (themeSkin() !== 'ob') return;
  ['.app', '.view', '.tabbar'].forEach(function (sel) {
    var el = document.querySelector(sel);
    if (!el) return;
    el.style.setProperty('background', 'linear-gradient(180deg,rgba(6,5,4,.62) 0%,rgba(2,2,3,.72) 44%,rgba(5,5,7,.66) 100%),url(assets/gi/tex/obsidian.png?v=1244) 0 0/512px 512px repeat', 'important');
    el.style.setProperty('background-image', 'none', 'important');
  });
};
document.documentElement.classList.toggle('mblack-ob', skinNow === 'ob');
if (skinNow === 'ob') {
  try { __obPaint(); setTimeout(__obPaint, 80); setTimeout(__obPaint, 320); } catch (eP) { }
  if (!window.__obTimer) window.__obTimer = setInterval(function () { try { __obPaint(); } catch (eP) { } }, 400);
}
    // v818：VIP（1 档）「我的」页用浅色奶白杏金皮肤；SVIP（2 档）保留黑金
    document.documentElement.classList.toggle('mgold-vipskin', skinNow === 'vip');  // v870 二级页/工具页也按档位配色
    // v866：底部导航按级别统一——级别标记常驻，二级页/工具页也适用
    document.documentElement.setAttribute('data-tier', skinNow);
    if (state.tool !== 'ticket') { tkOcrMask(false); tkWinClose(); }
    if (state.tool !== 'shrink') { try { shKillPops(); } catch (eK) { } }
    if (state.tool !== 'ticket' || state.tkPhoto) tkCamStop();
    if (state.tool !== 'live') lvStop();
    if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
    if (tvTimer) { clearInterval(tvTimer); tvTimer = null; }
    if (skTimer) { clearTimeout(skTimer); skTimer = null; }
    if (skStepTimer) { clearTimeout(skStepTimer); skStepTimer = null; }
    if (skCdTimer) { clearInterval(skCdTimer); skCdTimer = null; }
    // v1051：先看这一页能不能从页面栈里原样拿回来
    var _pgKey = navKey(), _pgFp = pageFp(), _pgHit = null;
    // v1080：预换页已经把这一页的真身摆进 #view 了。这里只负责把顶栏/底栏/body 状态
    // 刷成新页该有的样子，页面内容一个字都不重建 —— 否则前面那次搬迁全白做。
    var _ready = false;
    try {
      if (window.__swViewReady && window.__swViewReady === _pgKey &&
        (Date.now() - (window.__swReadyAt || 0)) < 600) _ready = true;
    } catch (eR) { }
    window.__swViewReady = ''; window.__swReadyAt = 0;
    if (PAGE_CACHE_ON && !_ready && _pgKey !== _pgCur.dom) {
      var _pe = PAGEDOM[_pgKey];
      if (_pe && _pe.fp === _pgFp && (Date.now() - _pe.t) < PAGE_MS) {
        _pgHit = _pe;
        delete PAGEDOM[_pgKey];
        var _pi = PAGE_ORDER.indexOf(_pgKey);
        if (_pi >= 0) PAGE_ORDER.splice(_pi, 1);
      }
      pageDetach();          // 把「现在这一页」整棵摘下来存着，给下一次返回用
      // v1060：页面栈命中时，这里必须立刻把滚动偏移显式写到「新页该在的位置」。
      // pageDetach() 把 #view 掏空之后文档瞬间变短（只剩视口高），iOS 的 WKWebView
      // 不会因此把 contentOffset 归零，而是先记着；等新页把高度撑回来，它又把那个旧偏移
      // 还原出来 —— 于是首页第一帧画在上一页的滚动位置上，随后 _fix() 再拉回顶部，
      // 肉眼看到的就是「返回首页后内容往下跳一下」。
      // 原生 push/pop 也是这个规矩：先把 contentOffset 设成目标视图该在的值，再揭示视图。
      if (_pgHit) {
        try {
          var _preSy = (PENDING_SY === null || PENDING_SY === undefined) ? (_pgHit.sy || 0) : PENDING_SY;
          window.scrollTo(0, _preSy);
        } catch (e0) { }
      }
    }
    var html = '';
    if (!_pgHit && !_ready) {
      if (state.tab === 'home') html = viewHome();
      if (state.tab === 'draw') html = state.detail ? viewDrawDetail(state.detail) : viewDraw();
      if (state.tab === 'rec') html = viewNotes();
      if (state.tab === 'tools') html = (state.comm && !state.tool) ? viewCommunity() : viewTools();
      if (state.tab === 'mine') html = viewMine();
    }
    // 2026-11-29 按用户要求：封装 App 形态下一级页不再显示「首页/开奖/推荐…」这条轻量页头，
    // 页面直接从内容开始；顶部留白仍由 html.app-shell body.no-top .view 的安全区规则负责
    // v1051：命中页面栈就原样挂回去，没有再生成字符串、没有 innerHTML 解析
    if (_ready) {
      var _pvR = $('#view');
      if (_pvR) { _pvR.style.transform = ''; _pvR.style.visibility = ''; }
      try { window.__swLog && window.__swLog('  预换页命中 ' + _pgKey); } catch (e6) { }
    } else if (_pgHit) {
      var _pv1 = $('#view');
      // 复用前把这一层可能残留的位移/隐藏状态清掉：下拉刷新会写 translateY，
      // 幽灵承载会写 visibility，两者都不该跟着这棵树一起被挂回来
      _pv1.style.transform = '';
      _pv1.style.visibility = '';
      while (_pgHit.frag.firstChild) _pv1.appendChild(_pgHit.frag.firstChild);
      try { window.__swLog && window.__swLog('  页面栈命中 ' + _pgKey + ' · ' + Math.round(_pgHit.sy || 0) + 'px'); } catch (e5) { }
    } else {
      $('#view').innerHTML = html;
    }
    // v1171：页面栈复用会把返回胶囊的文字留在旧来路上，挂完 DOM 按真实来路对一遍
    //        预换页的 DOM 有时在 render 返回后才挂上去，所以几帧内再补几刀
    syncBackLabels();
    var __gf = document.getElementById('gtFloat');
    if (!document.querySelector('#view .gtbs .gtb') && __gf && __gf.parentNode) __gf.parentNode.removeChild(__gf);
    try { tbDrawLines(); } catch (eTL) { }
    try { tbDrawMount(); } catch (eTM) { }
    if (window.requestAnimationFrame) requestAnimationFrame(function () { try { tbDrawLines(); } catch (eTL) { } try { tbDrawMount(); } catch (eTM) { } });
    if (window.requestAnimationFrame) requestAnimationFrame(syncBackLabels);
    setTimeout(syncBackLabels, 60);
    setTimeout(syncBackLabels, 180);
    setTimeout(syncBackLabels, 420);
    // v1173：内嵌取景框跟着页面走 —— 还在拍票页就按新位置对齐，离开就立刻关掉（别把相机留在背后空转）
    if (typeof tkCamLive !== 'undefined' && tkCamLive) {
      var __c1 = function () {
        if (!tkCamLive) return;
        var has = document.getElementById('tkScan');
        if (has && tkCamRectNow()) tkNCamRect(); else tkNCamStop();
      };
      if (window.requestAnimationFrame) requestAnimationFrame(__c1);
      setTimeout(__c1, 80);
    }
    paintNav();     // 底栏名字按后台配置刷一遍（静态 HTML 里的旧文案不残留）
    // 底部导航上方的浮动广告条（每次渲染重挂一次，配置关掉就不显示）
    floatAdMount();
    // v543：把当前 tab 挂在 #view 上，横屏样式据此只对推荐页做两列
    $('#view').dataset.tab = state.tab;
    // 顶栏：默认不用（页面自己起头，避免和页面标题叠成两层）；
    // 后台「头部标题」开关打开时，只在一级页显示品牌栏，二级页/工具页仍旧隐藏
    var br = (CFG && CFG.brand) || {};
    // 封装 App（PWA 独立窗口 / 安卓套壳）不用品牌顶栏：后台「头部标题」开关只管手机版网页
    // index.html 头部的判定脚本已经给 <html> 加了 app-shell，这里只读结果，避免两处判定打架
    var APP_SHELL = document.documentElement.classList.contains('app-shell');
    // 社区互动的一级页（列表态）也走品牌顶栏，副标题和首页同一套开关；
    // 话题详情页有自己的一条 cm-topbar（返回 + 话题名），那里仍旧隐藏品牌栏
    var commList = (state.tab === 'tools' && state.comm && !state.tool && !state.cmTopic);
    // 553：二级页（工具页 / 详情页）把顶栏贴到屏幕顶，状态栏区域交给顶栏底色覆盖，
    // 这样二级页和一级页品牌栏是同一条视觉栏，而不是留一条透明空带
    document.body.classList.toggle('sub-top', !!(state.tool || state.detail));
    // 558：工具页（图表工具首屏）的页头也走品牌栏同款顶栏，去掉顶部空带
    var toolHome = !!(state.tab === 'tools' && !state.comm && !state.tool && !state.detail && !state.cmTopic);
    document.body.classList.toggle('tool-home', toolHome);
    // 569：经验技巧（tips）、情报资讯（news）、图表工具（toolHome）这三页，品牌栏开时上方也显示品牌栏
    var brandSubPage = (state.tool === 'tips' || state.tool === 'news' || toolHome);
    var showTop = !!br.on && (brandSubPage || (!state.tool && !state.detail
      && (state.tab !== 'tools' || commList)));
    var topEl = document.querySelector('.topbar');
    if (topEl) topEl.classList.toggle('hide', !showTop);
    document.body.classList.toggle('no-top', !showTop);
    document.body.classList.toggle('has-top', showTop);
    if (br.title) {
      var bt = document.querySelector('.brand-text b');
      if (bt) bt.textContent = br.title;
      // v585：网页名称（浏览器标签 / 安装名）跟随后台头部主标题
      try {
        if (document.title !== br.title) document.title = br.title;
        var at = document.querySelector('meta[name="apple-mobile-web-app-title"]');
        if (at) at.setAttribute('content', br.title.split(/[-·|]/)[0].trim() || br.title);
        var on2 = document.querySelector('meta[property="og:title"]');
        if (on2) on2.setAttribute('content', br.title);
      } catch (e) { }
    }
    // 590：手机端是单页应用、不参与收录，canonical 跟着当前频道指向电脑版对应页，
    // 让收录主体始终落在 /pc/ 的静态页上，避免两套 URL 抢同一批词
    try {
      var CANON = {
        home: 'pc/index.html', draw: 'pc/kaijiang.html',
        tools: 'pc/zoushi.html', rec: 'pc/index.html', mine: 'pc/index.html'
      };
      var rel = (state.tool === 'tips') ? 'pc/jiqiao.html'
        : (state.tool === 'news') ? 'pc/zixun.html'
          : (state.tool ? 'pc/zoushi.html' : CANON[state.tab]);
      var cl = document.querySelector('link[rel="canonical"]');
      if (cl && rel) {
        cl.setAttribute('href', rel);
        var ou = document.querySelector('meta[property="og:url"]');
        if (ou) ou.setAttribute('content', new URL(rel, location.href).href);
      }
    } catch (e) { }
    var subOn = (br.subOn === undefined) ? true : !!br.subOn;
    var subEl = $('#brandSub');
    if (subEl) {
      subEl.style.display = subOn ? '' : 'none';
      if (subOn) {
        var md = String(D.meta.lastDate || '').split('-');
        var subTxt;
        if (br.sub) {
          subTxt = br.sub;                       // 后台填了自定义副标题，全站统一用它
        } else if (commList) {
          // 社区页原来单独占一行的那句，并进副标题（首行信息量不变，页面少一行）
          subTxt = '站内社区 · 共 ' + cmAll().length + ' 条 · 只存本机';
        } else {
          subTxt = '当前最新一期：' +
            (md.length === 3 ? (+md[1] + '月' + +md[2] + '日 · ') : '') + '第' + D.meta.last + '期';
        }
        subEl.textContent = subTxt;
      }
    }
    // 「图表工具」页与「社区互动」共用一个 tab 位：只有真正进社区时底栏才亮社区，
    // 图表工具是从首页点进来的二级页，底栏保持首页高亮，避免误以为跳到了社区互动。
    var inComm = (state.tab === 'tools' && state.comm && !state.tool);
    var tabIx = 0;
    // v1014：这里必须只数真页底栏里的 tab。全局 .tab 会把幽灵页里那份克隆的 5 个一起数进来，
    // 索引直接越界（真底栏只有 5 个，算出 5），那条高亮横线被推到屏幕外再拉回来 ——
    // 就是「返回后底部蹦一下」。
    (realTabbar() || document).querySelectorAll('.tab').forEach(function (x, i) {
      var on;
      if (state.tab === 'tools') {
        // v728 从「我的」点进来的二级页亮「我的」，其余工具页仍亮首页，社区互动照旧
        var _hl = (state.fromMine && MINE_SUB[state.tool]) ? 'mine' : (inComm ? 'tools' : 'home');
        on = (x.dataset.tab === _hl);
      }
      else on = (x.dataset.tab === state.tab);
      if (on) tabIx = i;
      x.classList.toggle('active', on);
    });
    var tb = realTabbar();
    if (tb) tb.style.setProperty('--i', tabIx);
    var fab = document.getElementById('cmFab');
    if (fab) fab.classList.toggle('on', state.tab === 'tools' && !!state.comm && !state.tool);
    if (state.tab === 'home' || state.tab === 'draw') startCountdown();
    bind();
    startTicker();
    initPull();
    initSwipe();
    syncHist();
    snapSchedule();
    _pgCur = { dom: _pgKey, fp: _pgFp };   // v1051：#view 从此刻起装的是这一页
    if (_rd0) {
      try { window.__swLog && window.__swLog('  render ' + Math.round(performance.now() - _rd0) + 'ms'); } catch (e0) { }
    }
    // v1051：命中页面栈时，这棵树的滚动位置是它自己的，没有外部指定就用它
    // v1073：进页面顺手把「下一次滑返要用的幽灵」排上（700ms 后建），
    // 让 App 启动后的第一次滑动也能复用，而不是只能从第二次开始享受。
    try { if (window.__warmSoon) window.__warmSoon(); } catch (e0) { }
    if (PENDING_SY === null && _pgHit && _pgHit.sy) { PENDING_SY = _pgHit.sy; PENDING_KEY = _pgKey; }
    if (PENDING_SY !== null) {                 // 滑返回来时，恢复上一页原来的滚动位置
      var _psy = PENDING_SY, _pkey = PENDING_KEY;
      PENDING_SY = null; PENDING_KEY = '';
      // v996：只有真的落在目标那一页才恢复，不然会把上一页的滚动值套到别的页上
      // （表现就是「返回首页后像又往下滚了一段」）。另外补两次校正：
      // 刚重建完 DOM 时图片还没撑开高度，scrollTo 会被 clamp，晚一点再对齐一次。
      var _same = function () {
        if (!_pkey) return true;
        var a = String(_pkey).split('|'), b = navKey().split('|');
        return a[0] === b[0] && (a[1] || '') === (b[1] || '') && (a[2] || '') === (b[2] || '');
      };
      try { window.__swdbg = { pkey: _pkey, now: navKey(), sy: _psy, same: _same() }; } catch (e) { }
      if (_same()) {
        var _fix = function () { try { window.scrollTo(0, _psy); } catch (e) { } };
        _fix();
        requestAnimationFrame(function () { requestAnimationFrame(_fix); });
        setTimeout(function () {
          if (Math.abs((window.scrollY || 0) - _psy) > 2) _fix();
        }, 260);
      }
    }
    if (state.tool === 'live') lvLiveAuto();
    if (state.tool === 'shake' && state.shakeList) {
      skCdTimer = setInterval(function () {
        var el = document.getElementById('skCd');
        if (!el) { clearInterval(skCdTimer); skCdTimer = null; return; }
        el.textContent = skCdText();
      }, 1000);
    }
  }

  function bind() {
    var v = $('#view');
    var ls = $('#liveStrip'), ld = $('#liveDots');
    if (ls && ld) {
      ls.onscroll = function () {
        var f = ls.firstElementChild;
        var cw = f ? f.getBoundingClientRect().width + 9 : 1;
        var idx = Math.max(0, Math.min(2, Math.round(ls.scrollLeft / cw)));
        ld.querySelectorAll('i').forEach(function (el, k) { el.classList.toggle('on', k === idx); });
      };
    }
    v.querySelectorAll('[data-r]').forEach(function (b) {
      b.onclick = function () {
        var n = +b.dataset.r;
        var i = state.pickR.indexOf(n);
        if (i >= 0) state.pickR.splice(i, 1); else state.pickR.push(n);
        render();
      };
    });
    v.querySelectorAll('[data-b]').forEach(function (b) {
      b.onclick = function () {
        var n = +b.dataset.b;
        var i = state.pickB.indexOf(n);
        if (i >= 0) state.pickB.splice(i, 1); else state.pickB.push(n);
        render();
      };
    });
    var br = $('#btnRandom');
    if (br) br.onclick = function () {      var pool = [];
      while (pool.length < 6) {
        var r = Math.floor(Math.random() * 33) + 1;
        if (pool.indexOf(r) < 0) pool.push(r);
      }
      state.pickR = pool.sort(function (a, b) { return a - b; });
      state.pickB = [Math.floor(Math.random() * 16) + 1];
      render();
    };
    var bt = $('#btnToday');
    if (bt) bt.onclick = function () {
      var notes = (D.txt.notesTable || []).slice(0, 3).map(function (x) { return x.reds; });
      var union = [];
      notes.forEach(function (n) { n.forEach(function (x) { if (union.indexOf(x) < 0) union.push(x); }); });
      state.pickR = union.sort(function (a, b) { return a - b; });
      state.pickB = [];
      render();
      toast('已填入本期前 3 注共 ' + union.length + ' 个红球');
    };
    var bc = $('#btnClear');
    if (bc) bc.onclick = function () { state.pickR = []; state.pickB = []; render(); };

    v.querySelectorAll('[data-mode]').forEach(function (b) {
      b.onclick = function () { state.trendMode = b.dataset.mode; state.hl = 0; render(); };
    });
    v.querySelectorAll('[data-n]').forEach(function (b) {
      b.onclick = function () {
        var n = +b.dataset.n;
        if (n > (state.trendMax || 100)) {
          try { toast('这个期次档位要会员，先看下权益'); } catch (e) { }
          try { window.EV && window.EV('band_click', 'trendn'); } catch (e) { }
          MINE_MEMBER(); return;
        }
        state.trendN = n; state.trendShow = Math.min(n, 200); render();
      };
    });
    v.querySelectorAll('[data-hl]').forEach(function (b) {
      b.onclick = function () {
        var n = +b.dataset.hl;
        state.hl = state.hl === n ? 0 : n;
        render();
      };
    });
  }

  // 软刷新：只重拉数据后按当前路由重画，不整页 reload，详情页/工具页不会被弹回首页
  // v1143：给 App 壳（iOS 的原生下拉）调用的软刷新：只重拉数据、按当前路由重画，不整页 reload
  window.XCZ_REFRESH = function () { return refreshData(); };

  function refreshData() {
    return load().then(function () {
      render();
      toast('已刷新 · ' + D.meta.last);
      return true;
    }).catch(function () { return false; });
  }

  /* ================= 分享（右上角按钮 + 链接推导） ================= */
  // 从 127.0.0.1 / localhost 打开时，换成手机能访问的局域网地址，分享出去的链接才打得开
  var SHARE_LAN = '192.168.0.238:8899';
  // v1172：壳里优先用「当前的数据服务地址」，电脑换 IP 后分享出去的链接不会还是旧地址
  function shareHost() {
    try {
      var b = String(window.__XCZ_BASE || '');
      if (b) return new URL(b).host;
    } catch (e) { }
    return SHARE_LAN;
  }

  function shareURL() {
    var host = location.host;
    if (!host || /^(127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1\])(:|$)/.test(host)) host = shareHost();
    var path = location.pathname.replace(/index\.html$/, '');
    return location.protocol + '//' + host + path;
  }

  function shareFallback(url) {
    var mask = document.createElement('div');
    mask.className = 'sh-mask';
    mask.innerHTML = '<div class="sh-box"><b>分享给朋友</b>' +
      '<small>把这个链接发出去，同一个 Wi-Fi 或同一个站点都能直接打开</small>' +
      '<input class="sh-link" readonly value="' + url + '">' +
      '<div class="sh-act"><button class="btn" data-copy>复制链接</button>' +
      '<button class="btn primary" data-close>关闭</button></div></div>';
    document.body.appendChild(mask);
    var inp = mask.querySelector('.sh-link'), close = function () { if (mask.parentNode) mask.remove(); };
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    mask.querySelector('[data-close]').onclick = close;
    mask.querySelector('[data-copy]').onclick = function () {
      var ok = function () { toast('链接已复制'); };
      inp.select();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(ok, function () { try { document.execCommand('copy'); ok(); } catch (e) { toast('复制失败，手动长按选中'); } });
      } else {
        try { document.execCommand('copy'); ok(); } catch (e) { toast('复制失败，手动长按选中'); }
      }
    };
    inp.onfocus = function () { this.select(); };
  }

  window.SHARE = function () {
    var url = shareURL();
    var payload = { title: '小彩主 · 福彩双色球数据资讯', text: '双色球开奖数据 / 拍票查奖 / 模拟选号，免费打开就能用', url: url };
    if (navigator.share) {
      navigator.share(payload).catch(function (e) {
        if (e && e.name === 'AbortError') return;   // 用户取消，不打扰
        shareFallback(url);
      });
      return;
    }
    shareFallback(url);
  };

  window.REFRESH = function (btn) {
    if (btn) btn.classList.add('spin');
    refreshData().then(function () { if (btn) btn.classList.remove('spin'); });
  };

  $('#shareBtn').onclick = function () {
    var b = this;
    b.classList.add('tap');
    setTimeout(function () { b.classList.remove('tap'); }, 260);
    SHARE();
  };

  // v1014：同样只给真页底栏里的 tab 绑点击，别把幽灵页里的克隆也绑上（索引会错位）
  (document.querySelector('.tabbar') || document).querySelectorAll('.tab').forEach(function (t, ti) {
    t.onclick = function () {
      document.querySelectorAll('.tab').forEach(function (x) { x.classList.remove('active'); });
      t.classList.add('active');
      var tb = document.querySelector('.tabbar');
      if (tb) tb.style.setProperty('--i', ti);
      state.tab = t.dataset.tab;
      state.tool = '';
      state.comm = (state.tab === 'tools');
      state.fromMine = (state.tab === 'mine');   // v728 底栏点「我的」后，进二级页仍亮「我的」
      if (state.tab === 'draw') {
        // 底部「开奖」落到近 20 期列表；当期详情点「本期详情」进入
        state.detail = ''; state.ddNav = false; state.ddTab = 'prize'; state.ddMore = false;
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
      render();
    };
  });

  // ============ 官方开奖视频：按期回放（源：中国福利彩票官网）============
  var LV = (function () {
    var MODAL = null;

    function parts(dateStr) {
      var p = (dateStr || '').split('-');
      return { y: p[0] || '', m: p[1] || '', d: p[2] || '', raw: (p[0] || '') + (p[1] || '') + (p[2] || '') };
    }

    // 官网每期录像按开奖日期归档：/vol1/YYYY/MM/DD/ssq/ssqYYYYMMDD.mp4
    function videoUrl(dateStr) {
      var k = parts(dateStr);
      if (!k.raw) { return ''; }
      return 'https://video.cwl.gov.cn/vod_storage/vol1/' + k.y + '/' + k.m + '/' + k.d + '/ssq/ssq' + k.raw + '.mp4';
    }

    function tip(msg) {
      var el = document.getElementById('lvTip');
      if (el) { el.textContent = msg; el.style.opacity = msg ? '1' : '0'; }
    }

    function stop() {
      var v = document.getElementById('lvVideo');
      if (v) { try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} }
    }

    function close() {
      stop();
      if (MODAL) { MODAL.remove(); MODAL = null; }
    }

    function open(issue, dateStr) {
      close();
      var src = videoUrl(dateStr);
      MODAL = document.createElement('div');
      MODAL.className = 'lv-mask';
      MODAL.innerHTML =
        '<div class="lv-box">' +
        '<div class="lv-hd"><b>' + (issue ? '第 ' + issue + ' 期 · 开奖回放' : '开奖回放') + '</b>' +
        '<button class="lv-close" aria-label="关闭">✕</button></div>' +
        '<div class="lv-video"><video id="lvVideo" playsinline controls preload="metadata" src="' + src + '"></video>' +
        '<div class="lv-tip" id="lvTip">正在加载该期开奖视频…</div></div>' +
        '<div class="lv-ft"><span>视频为中国福利彩票官网发布的该期开奖录像' + (dateStr ? '（' + dateStr + '）' : '') +
        '，文件较大（数百 MB），会边下边播</span>' +
        '<button class="lv-link" onclick="window.open(\'https://www.cwl.gov.cn/ygkj/wqkjsp/\',\'_blank\')">官网往期视频 ›</button>' +
        '</div></div>';
      document.body.appendChild(MODAL);
      MODAL.querySelector('.lv-close').onclick = close;
      MODAL.onclick = function (e) { if (e.target === MODAL) { close(); } };

      var v = document.getElementById('lvVideo');
      if (!src) { tip('这一期没有可用的视频地址'); return; }
      v.addEventListener('loadedmetadata', function () { tip(''); }, { once: true });
      v.addEventListener('canplay', function () { tip(''); }, { once: true });
      v.addEventListener('error', function () {
        tip('该期视频还没上线，或官网地址有调整；可点「官网往期视频」查看');
      }, { once: true });
      var p = v.play();
      if (p && p.catch) { p.catch(function () {}); }
    }

    // 官方直播流（HLS）：iOS/Safari 原生播，其他浏览器走本地 hls.js，按需加载
    function watch() {
      var box = document.getElementById('lvLiveBox');
      if (!box) return;
      var v = document.getElementById('lvLive');
      if (!v) {
        box.innerHTML = '<video id="lvLive" class="lv-livevid" playsinline controls muted autoplay></video>';
        v = document.getElementById('lvLive');
      }
      var url = lvLiveUrl();
      function nativePlay() {
        v.src = url;
        var p = v.play(); if (p && p.catch) { p.catch(function () { }); }
      }
      function attach() {
        if (!window.Hls || !window.Hls.isSupported()) { nativePlay(); return; }
        if (lvHls) { try { lvHls.destroy(); } catch (e) { } }
        lvHls = new window.Hls({ lowLatencyMode: true, liveSyncDurationCount: 3 });
        lvHls.loadSource(url);
        lvHls.attachMedia(v);
        lvHls.on(window.Hls.Events.MANIFEST_PARSED, function () {
          var p = v.play(); if (p && p.catch) { p.catch(function () { }); }
        });
        lvHls.on(window.Hls.Events.ERROR, function (e, data) {
          if (data && data.fatal) toast('直播流连不上，可能还没开播；可点「官网直播页」直接看');
        });
      }
      // iOS / Safari 原生就能放 m3u8；其他浏览器（Chrome 报 maybe 但实际放不了）走 hls.js
      var iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (iOS && v.canPlayType('application/vnd.apple.mpegurl')) { nativePlay(); return; }
      if (window.Hls) { attach(); return; }
      var sc = document.createElement('script');
      sc.src = 'assets/hls.min.js';
      sc.onload = attach;
      sc.onerror = function () { toast('播放器没加载出来，点「官网直播页」直接看'); };
      document.head.appendChild(sc);
    }

    return { open: open, close: close, watch: watch };
  })();
  window.LIVE = LV;

  /* v994：SW 不再静默抢接管，新版本装好先"待命"，页面底部出一条提示，用户点了才换。
     以前是 install 就 skipWaiting + clients.claim，等于在用户眼皮底下把 CSS/JS 换掉，
     新样式配旧脚本那种半新半旧的状态查都没法查。 */
  var UPD = (function () {
    var bar = null, reg = null, reloading = false;
    function el() {
      if (bar) return bar;
      bar = document.createElement('div');
      bar.className = 'verbar';
      bar.innerHTML = '<span>有新版本</span><button class="vbtn" type="button">刷新</button>' +
        '<button class="vx" type="button" aria-label="关闭">\u2715</button>';
      bar.querySelector('.vbtn').addEventListener('click', apply);
      bar.querySelector('.vx').addEventListener('click', hide);
      (document.body || document.documentElement).appendChild(bar);
      return bar;
    }
    function hide() {
      try { sessionStorage.setItem('ssqVerX', '1'); } catch (e) { }
      if (bar) bar.classList.remove('on');
    }
    function show() {
      var x = ''; try { x = sessionStorage.getItem('ssqVerX') || ''; } catch (e) { }
      if (x) return;                             // 本屏已经点过 ✕ 就别再冒出来
      var b = el(); if (!b.classList.contains('on')) b.classList.add('on');
    }
    function apply() {
      if (!reg || !reg.waiting) { location.reload(); return; }
      reloading = true;
      try { reg.waiting.postMessage('SKIP_WAITING'); } catch (e) { }
      setTimeout(function () { if (reloading) location.reload(); }, 1200);
    }
    function watch(r) {
      reg = r;
      if (r.waiting && navigator.serviceWorker.controller) show();
      r.addEventListener('updatefound', function () {
        var w = r.installing;
        if (!w) return;
        w.addEventListener('statechange', function () {
          if (w.state === 'installed' && navigator.serviceWorker.controller) show();
        });
      });
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (reloading) location.reload();
      });
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden && reg && reg.update) { try { reg.update(); } catch (e) { } }
      });
    }
    return { watch: watch, show: show };
  })();
  window.SSQ_UPD = UPD;

  // v1150：壳内走 file:// 加载，Service Worker 在非安全来源下不可注册，跳过
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        UPD.watch(reg);
      }).catch(function () {});
    });
  }

  load().then(function () {
    BOOT_DONE = true;
    bigFontApply();   // v1179：大字模式在首屏渲染前先生效，避免先小后大闪一下
    render();
    if (PENDING_GO) { var _pg = PENDING_GO; PENDING_GO = null; GO(_pg); }
    alertSchedule(); pushSync();
  });

  // 数据自动更新：每 5 分钟静默比对期号，服务端数据变新了就重画（回到前台时也查一次）
  (function autoSync() {
    var busy = false;
    // 自己的脚本版本（index.html 里的 app.js?v=NNN）
    var SELF_VER = (function () {
      var s = document.querySelector('script[src*="app.js"]');
      var m = s && s.src.match(/app\.js\?v=(\d+)/);
      return m ? m[1] : '';
    })();
    function checkVer() {
      // v1150：壳内页面在包里，远端 index.html 的版本号变动无从比对（重载也还是包里那版），直接跳过
      if (window.__XCZ_BASE) return;
      // 服务端发了新版脚本 → 直接重载，避免老代码继续跑（比如点资讯还跳外链）
      fetch('index.html?t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.text(); })
        .then(function (t) {
          var m = t.match(/app\.js\?v=(\d+)/);
          if (m && SELF_VER && m[1] !== SELF_VER) location.reload();
        })
        .catch(function () { });
    }
    function tick() {
      if (busy || document.hidden || !D) return;
      busy = true;
      Promise.all([
        fetch('data/app_data.json', { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
        fetch('data/news.json', { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      ]).then(function (res) {
        var d = res[0], n = res[1];
        var drawNew = d && d.meta && d.meta.last !== D.meta.last;
        var newsNew = n && n.updated && n.updated !== (NEWS.updated || '');
        if (!drawNew && !newsNew) return;
        return load().then(function () {
          render();
          toast(drawNew ? ('数据已更新至 ' + D.meta.last + ' 期') : '资讯已更新');
        });
      }).catch(function () { })
        .then(function () { busy = false; });
    }
    setInterval(function () { tick(); checkVer(); }, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { checkVer(); tick(); }
    });
  })();
})();


/* ---------------- 用户心跳（v528）：给后台「用户列表」用 ---------------- */
(function () {
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function uid() {
    var k = 'ssq_uid', v = '';
    try { v = localStorage.getItem(k) || ''; } catch (e) { }
    if (!v || !/^[A-Za-z0-9_-]{6,40}$/.test(v)) {
      v = 'u' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
      try { localStorage.setItem(k, v); } catch (e) { }
    }
    return v;
  }
  function body() {
    var vip = false, until = '', plans = 0, unlocks = 0;
    try {
      until = localStorage.getItem('tbVipUntil') || '';
      vip = !!until && today() <= until;
    } catch (e) { }
    try { plans = (JSON.parse(localStorage.getItem('ssq_sk_plans') || '[]') || []).length; } catch (e) { }
    try { unlocks = (JSON.parse(localStorage.getItem('ssq_unlocked') || '[]') || []).length; } catch (e) { }
    var ver = '528';
    try {
      var sc = document.querySelector('script[src*="app.js"]');
      var m = sc && sc.src.match(/v=(\d+)/);
      if (m) ver = m[1];
    } catch (e) { }
    var tk = '';
    try { var _ac = window.ACC_INFO ? window.ACC_INFO() : null; if (_ac && _ac.token) tk = _ac.token; } catch (e) { }
    return { uid: uid(), vip: vip, vipUntil: until, plans: plans, unlocks: unlocks, ver: ver, token: tk, ref: srcTag() };
  }
  // 首访来源：优先 utm / src 参数，其次站点来源域名，最后记"直接打开"
  function srcTag() {
    var s = '';
    try {
      var q = new URLSearchParams(location.search || '');
      s = (q.get('utm_source') || q.get('src') || q.get('from') || '').trim();
      if (!s) {
        var r = document.referrer || '';
        if (r) {
          try { s = new URL(r).hostname; } catch (e) { s = r.slice(0, 40); }
        }
      }
      if (!s) s = '直接打开';
    } catch (e) { s = ''; }
    return String(s).slice(0, 40);
  }
  // 会员到期日以服务端为准：服务端给了就照服务端的写，服务端没有就清掉本地
  // （原先"只采纳更晚的"，手改 localStorage 就能白嫖会员，现在每次心跳都会被纠正回来）
  function syncGrant(g) {
    g = String(g || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(g)) g = '';
    var local = '';
    try { local = localStorage.getItem('tbVipUntil') || ''; } catch (e) { return false; }
    if (local === g) return false;
    try {
      if (g) localStorage.setItem('tbVipUntil', g);
      else localStorage.removeItem('tbVipUntil');
    } catch (e) { return false; }
    try { window.RENDER && window.RENDER(); } catch (e) { }
    return true;
  }
  // 成长快照：服务端每次心跳都会回，存本地供「我的」页渲染（等级只升不降，所以直接覆盖）
  function syncGrow(g) {
    if (!g || typeof g != 'object') return false;
    var old = '';
    try { old = localStorage.getItem('ssq_grow') || ''; } catch (e) { }
    var js = JSON.stringify(g);
    if (old === js) return false;
    // 升级判定：老数据里已有等级，新等级更高，才提示；第一次拿到数据不提示，避免老用户一进来就弹
    var prevLv = 0, hadOld = false;
    if (old) {
      try {
        var po = JSON.parse(old);
        if (po && Number(po.lvl) > 0) { prevLv = Number(po.lvl); hadOld = true; }
      } catch (e) { }
    }
    try { localStorage.setItem('ssq_grow', js); } catch (e) { }
    try { window.RENDER && window.RENDER(); } catch (e) { }
    try {
      var nowLv = Number(g.lvl || 0);
      if (hadOld && nowLv > prevLv && nowLv >= 2 && window.PNOTE) {
        var seen = 0;
        try { seen = Number(localStorage.getItem('ssq_lvl_seen') || 0); } catch (e) { }
        if (nowLv > seen) {
          try { localStorage.setItem('ssq_lvl_seen', String(nowLv)); } catch (e) { }
          var capTxt = Number(g.charts) >= 99 ? '免费图表全开' : ('免费图表 ' + (g.charts || 0) + ' 张');
          window.PNOTE('up', '升级到 ' + (g.lvlName || ('Lv' + nowLv)),
            '每日解锁 ' + (g.unlock || 0) + ' 次 · ' + capTxt, '看进度', 'mine');
        }
      }
    } catch (e) { }
    return true;
  }
  window.GROW_INFO = function () {
    try { return JSON.parse(localStorage.getItem('ssq_grow') || 'null'); } catch (e) { return null; }
  };
  function send() {
    try {
      var raw = JSON.stringify(body());
      fetch('api/user/touch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: raw, keepalive: true })
        .then(function (r) { return r.json(); })
        .then(function (d) {
        if (d && d.ok) {
          syncGrant(d.grant); syncGrow(d.grow);
          if (d.coupons) { try { localStorage.setItem('ssq_coupons', JSON.stringify(d.coupons)); } catch (e) { } }
          if (d.pts && d.pts.pts !== undefined) {
            try { localStorage.setItem('ssq_pts', String(d.pts.pts || 0)); } catch (e) { }
          }
          if (d.pts && d.pts.nick) { try { localStorage.setItem('ssq_nick', d.pts.nick); } catch (e) { } }
        }
      })
        .catch(function () {
          try { if (navigator.sendBeacon) navigator.sendBeacon('api/user/touch', new Blob([raw], { type: 'application/json' })); } catch (e) { }
        });
    } catch (e) { }
  }
  window.USER_REPORT = send;
  // v829：会员状态长轮询——撤卡 / 到期 / 后台续期秒级生效（心跳 90 秒太慢）
  var _mw = { run: false, bad: 0 };
  function memWatch() {
    if (_mw.run) return;
    _mw.run = true;
    (function loop() {
      var uid = '', g = '';
      try {
        uid = localStorage.getItem('ssq_uid') || '';
        g = localStorage.getItem('tbVipUntil') || '';
      } catch (e) { }
      if (!uid) { _mw.run = false; return; }
      fetch('api/member/watch?uid=' + encodeURIComponent(uid) + '&g=' + encodeURIComponent(g), { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d || !d.ok) throw 0;
          _mw.bad = 0;
          if (d.grant !== undefined) {
            var ch = syncGrant(d.grant);
            if (d.grow) syncGrow(d.grow);
            if (ch && !d.grow) { try { window.RENDER && window.RENDER(); } catch (e) { } }
          }
          setTimeout(loop, 400);
        })
        .catch(function () {
          _mw.bad++;
          setTimeout(loop, Math.min(30000, 1500 * _mw.bad));
        });
    })();
  }
  window.MEM_WATCH = memWatch;
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { try { memWatch(); } catch (e) { } }
  });
  // 营销埋点（P0）：只记动作名，一天一 uid 各事件累加次数，服务端落 data/events.json 算漏斗
  window.EV = function (name, tag) {
    var uid = '';
    try { uid = localStorage.getItem('ssq_uid') || ''; } catch (e) { }
    if (!uid || !name) return;
    try {
      fetch('api/ev', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid: uid, ev: name, tag: tag || '' }), keepalive: true
      }).catch(function () { });
    } catch (e) { }
  };
  // 心跳同时承担会员校验：90 秒一次 + 回到前台立刻补一次，后台撤卡最多一分半就失效
  var KEY = 'ssq_touch_at', last = 0, TICK = 90000;
  try { last = +sessionStorage.getItem(KEY) || 0; } catch (e) { }
  function tick() {
    if (Date.now() - last < TICK) return;
    try { sessionStorage.setItem(KEY, String(Date.now())); } catch (e) { }
    send();
  }
  // v823：每次打开都校验一次会员状态（撤卡 / 到期后重开页面立刻掉档）
  setTimeout(function () { try { send(); } catch (e) { } tick(); }, 1200);
  setTimeout(function () { try { memWatch(); } catch (e) { } }, 1500);
  // v703 底栏防跟随：提到 body 直下 + 滚动期关毛玻璃
  (function () {
    var tb = null, timer = null;
    function lift() {
      tb = document.querySelector('.tabbar');
      if (tb && tb.parentNode && tb.parentNode.classList && tb.parentNode.classList.contains('app')) {
        document.body.appendChild(tb);
      }
    }
    function onScroll() {
      if (!tb) lift();
      if (!tb) return;
      if (tb.className.indexOf('is-scroll') < 0) tb.classList.add('is-scroll');
      clearTimeout(timer);
      timer = setTimeout(function () { tb.classList.remove('is-scroll'); }, 150);
    }
    lift();
    try { document.addEventListener('scroll', onScroll, true); } catch (e) { }
    try { window.addEventListener('scroll', onScroll, { passive: true }); } catch (e) { }
  })();

  setTimeout(function () { window.EV && window.EV('open'); }, 1800);
  setInterval(tick, TICK);
  try {
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  } catch (e) { }
})();
/* ===== v896 会员升级 · 模板样式提醒 ===== */
(function () {
  var HINT_KEY = 'ssq_thm_hint_tier';
  var THEME_KEY = 'ssq_theme';

  function curTier() {
    var h = document.documentElement;
    var dt = h.getAttribute('data-tier') || '';
    var cls = h.className || '';
    if (dt === 'kt' || /mgold-kt/.test(cls)) return 2;
    if (dt === 'vip' || /mgold-vipskin/.test(cls)) return 1;
    return 0;
  }
  function pref() { try { return localStorage.getItem(THEME_KEY) || 'auto'; } catch (e) { return 'auto'; } }
  function seenTier() { try { return Number(localStorage.getItem(HINT_KEY) || 0) || 0; } catch (e) { return 0; } }
  function mark(n) { try { localStorage.setItem(HINT_KEY, String(n)); } catch (e) { } }
  function shut() {
    var el = document.getElementById('thmHint');
    if (!el) return;
    el.classList.remove('on');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 240);
  }
  window.THMH_KEEP = function () { try { localStorage.setItem(THEME_KEY, 'auto'); } catch (e) { } shut(); };
  window.THMH_NORMAL = function () {
    try { localStorage.setItem(THEME_KEY, 'normal'); } catch (e) { }
    shut();
    try { window.RENDER && window.RENDER(); } catch (e) { }
    try { toast('已换回普通模板，可在「切换主题」换回来'); } catch (e) { }
  };
  window.THMH_ALL = function () { shut(); try { window.THEME_PICK(); } catch (e) { } };

  function barTop() {
    var h = window.innerHeight, minTop = h - 74;
    try {
      var els = document.querySelectorAll('.tabbar,.mpay,.pnote,#pushNote,.svcbar,.svc-fix');
      for (var i = 0; i < els.length; i++) {
        var el = els[i], st = getComputedStyle(el);
        if (st.position !== 'fixed' && st.position !== 'sticky') continue;
        if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) continue;
        var r = el.getBoundingClientRect();
        if (r.height <= 0 || r.width <= 0) continue;
        if (r.top < h * 0.45) continue;
        if (r.top < minTop) minTop = r.top;
      }
    } catch (e) { }
    return minTop;
  }
  function placeHint(el) {
    try {
      var h = window.innerHeight;
      var gap = 24;
      var off = Math.round(Math.max(96, h - barTop() + gap));
      var hh = el.offsetHeight || 183;
      if (off + hh > h - 56) off = Math.max(12, Math.round(h - 56 - hh));
      el.style.bottom = 'calc(' + off + 'px + env(safe-area-inset-bottom))';
    } catch (e) { }
  }
  function schedulePlace(el) {
    if (!el) return;
    placeHint(el);
    var n = 0;
    var tick = setInterval(function () {
      n++;
      if (!document.getElementById('thmHint')) { clearInterval(tick); return; }
      try { placeHint(el); } catch (e) { }
      if (n >= 14) clearInterval(tick);
    }, 400);
  }
  var _moT = 0;
  function watchDom() {
    if (window.__thmHintMO || !window.MutationObserver) return;
    var mo = new MutationObserver(function () {
      if (_moT) return;
      _moT = setTimeout(function () {
        _moT = 0;
        var el = document.getElementById('thmHint');
        if (el) { try { placeHint(el); } catch (e) { } }
      }, 300);
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    window.__thmHintMO = mo;
  }

  function paint(el, t) {
    var name = t >= 2 ? '暗金浮雕' : 'VIP 棕金';
    el.setAttribute('data-t', String(t));
    el.innerHTML =
      '<div class="th-top"><span class="th-badge">' + (t >= 2 ? 'SVIP' : 'VIP') + '</span>' +
      '<b>会员样式已开启</b>' +
      '<button class="th-x" onclick="THMH_KEEP()" aria-label="关闭">&#10005;</button></div>' +
      '<p>已自动套用「' + name + '」模板。想保持现在这套，还是先换回普通样式？三套模板随时都能换。</p>' +
      '<div class="th-row">' +
      '<button class="th-keep" onclick="THMH_NORMAL()">换回普通</button>' +
      '<button class="th-go" onclick="THMH_KEEP()">就用这套</button>' +
      '</div>' +
      '<button class="th-all" onclick="THMH_ALL()">查看三套模板 &#8250;</button>';
  }

  function maybeThemeHint() {
    try {
      var h = document.documentElement;
      if (h.classList.contains('sk-fs')) return;                   // 摇奖全屏页不打断
      var t = curTier();
      if (t <= 0) return;
      var el = document.getElementById('thmHint');
      if (el) {                                                    // 已弹出：档位再升就就地改写
        var cur = Number(el.getAttribute('data-t') || 0);
        if (t > cur) { paint(el, t); mark(t); }
        placeHint(el);
        return;
      }
      if (t <= seenTier()) return;
      if (pref() !== 'auto') { mark(t); return; }                  // 用户已选过主题，尊重选择
      mark(t);
      el = document.createElement('div');
      el.id = 'thmHint';
      paint(el, t);
      document.body.appendChild(el);
      watchDom();
      var _on = function () { schedulePlace(el); el.classList.add('on'); };
      if (window.requestAnimationFrame) requestAnimationFrame(_on);
      else setTimeout(_on, 20);
    } catch (e) { }
  }
  window.THMH_TRY = maybeThemeHint;
  window.THMH_PLACE = function () {
    var el = document.getElementById('thmHint'); if (el) placeHint(el);
  };
  window.addEventListener('resize', function () {
    var el = document.getElementById('thmHint'); if (el) placeHint(el);
  });
  window.addEventListener('orientationchange', function () {
    setTimeout(function () { var el = document.getElementById('thmHint'); if (el) placeHint(el); }, 260);
  });

  var _R = window.RENDER;
  if (typeof _R === 'function' && !_R.__thmHint) {
    var wrapped = function () {
      _R.apply(this, arguments);
      try { maybeThemeHint(); } catch (e) { }
      try { var _e = document.getElementById('thmHint'); if (_e) schedulePlace(_e); } catch (e) { }
    };
    wrapped.__thmHint = 1;
    window.RENDER = wrapped;
  }
  setTimeout(maybeThemeHint, 900);
  setTimeout(maybeThemeHint, 2600);
}());


/* ===== v902 弹出层键盘避让 ===== */
(function () {
  var FORCE = 0;

  function vport() { return window.visualViewport || null; }

  function coveredPx() {
    if (FORCE > 0) return FORCE;
    var v = vport();
    if (!v) return 0;
    var covered = Math.round(window.innerHeight - (v.offsetTop + v.height));
    return covered > 40 ? covered : 0;
  }

  function editFocused() {
    var a = document.activeElement;
    if (!a || !a.tagName) return false;
    var t = a.tagName.toLowerCase();
    return t === 'input' || t === 'textarea' || a.isContentEditable === true;
  }

  function sheetEl() {
    var d = document.getElementById('cmSheet');
    return d ? d.querySelector('.cm-sheet') : null;
  }

  function apply() {
    var s = sheetEl();
    if (!s) return;
    var kb = editFocused() ? coveredPx() : 0;
    if (kb > 0) {
      var room = Math.max(180, window.innerHeight - kb - 10);
      s.style.transform = 'translateY(-' + kb + 'px)';
      s.style.maxHeight = room + 'px';
      s.style.bottom = '0';
      var a = document.activeElement;
      setTimeout(function () {
        try { if (a && a.scrollIntoView) a.scrollIntoView({ block: 'center' }); } catch (e) { }
      }, 80);
    } else {
      s.style.transform = '';
      s.style.maxHeight = '';
    }
  }

  window.KB_LIFT_TEST = function (px) {     // 本机验收用：模拟键盘高度
    FORCE = Number(px) || 0;
    apply();
    return coveredPx();
  };

  function bind() {
    document.addEventListener('focusin', function () { setTimeout(apply, 60); setTimeout(apply, 320); }, true);
    document.addEventListener('focusout', function () { setTimeout(apply, 120); }, true);
    var v = vport();
    if (v) {
      v.addEventListener('resize', apply);
      v.addEventListener('scroll', apply);
    }
    window.addEventListener('resize', apply);
    window.addEventListener('orientationchange', function () { setTimeout(apply, 260); });
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () {
        if (document.getElementById('cmSheet')) setTimeout(apply, 40);
      });
      mo.observe(document.body, { childList: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
}());



/* ===== v959b 顶栏滚动态：滚起来才给一层底，静止时保持全透明 ===== */
(function () {
  var tid = null;
  function sync() {
    var on = (window.pageYOffset || document.documentElement.scrollTop || 0) > 3;
    var a = document.querySelectorAll('.backbar,.pghead,.skc-head');
    for (var i = 0; i < a.length; i++) {
      if (on) { if (a[i].className.indexOf('is-stuck') < 0) a[i].className += ' is-stuck'; }
      else if (a[i].className.indexOf('is-stuck') > -1) {
        a[i].className = a[i].className.replace(/\s*is-stuck/g, '');
      }
    }
  }
  function onScroll() { clearTimeout(tid); tid = setTimeout(sync, 60); }
  try { document.addEventListener('scroll', onScroll, true); } catch (e) { }
  try { window.addEventListener('scroll', onScroll, { passive: true }); } catch (e) { }
  setTimeout(sync, 400); setTimeout(sync, 1600);
}());



// v1147：给 <html> 打 in-app 标记。
// App 壳里的下拉是壳自己的滚动视图在回弹，手指事件不一定派发给网页（浏览器里会派发，
// 所以 style.css 只靠 ptr-down 手势补的白遮罩在浏览器生效、在 App 里可能打不上）。
// 这里判定「我在壳里」，样式层看到 in-app 就常驻一块顶部白遮罩兜底，不再依赖手势。
(function () {
  function inApp() {
    if (window.__XCZ_APP__) return true;             // iOS 壳在文档开始前注入
    try {
      if (window.navigator.standalone) return true;
      var m = window.matchMedia && window.matchMedia('(display-mode: standalone)');
      if (m && m.matches) return true;
    } catch (e) { }
    var ua = navigator.userAgent || '';
    return /;\s*wv\)/.test(ua) || /XiaoCaiZhu/i.test(ua);   // 安卓 WebView 壳
  }
  try { if (inApp()) document.documentElement.classList.add('in-app'); } catch (e) { }
})();

// v1137 右下角「下载 App」浮标：网页版 / 手机浏览器可见，装好的 App（standalone / WebView）内隐藏
// 文案、开关、自定义链接读后台 config.site（后台「公告与开关 → 下载浮标」），链接留空自动取工程根下最新 apk
(function () {
  var ID = 'apkBadge';
  function isApp() {
    if (window.__XCZ_APP__) return true;            // v1142：iOS / 安卓壳在文档开始前注入的标记
    try {
      if (window.navigator.standalone) return true;
      var m = window.matchMedia && window.matchMedia('(display-mode: standalone)');
      if (m && m.matches) return true;
      if (m && window.matchMedia('(display-mode: fullscreen)') && window.matchMedia('(display-mode: fullscreen)').matches) return true;
    } catch (e) { }
    var ua = (navigator.userAgent || '');
    if (/;\s*wv\)/.test(ua) || /XiaoCaiZhu/i.test(ua)) return true;   // 安卓 WebView 壳
    return false;
  }
  function paint(site) {
    site = site || {};
    if (site.apkOn === false) return;
    if (isApp()) return;
    var txt = String(site.apkTxt || '下载 App').trim().slice(0, 8) || '下载 App';
    var a = document.getElementById(ID);
    if (!a) {
      a = document.createElement('a');
      a.id = ID;
      a.className = 'apk-badge';
      a.setAttribute('aria-label', txt);
      a.innerHTML = '<i><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v10"/><path d="M7.5 10 12 14.5 16.5 10"/><path d="M5 19h14"/></svg></i><b></b>';
      (document.body || document.documentElement).appendChild(a);
    }
    var b = a.querySelector('b');
    if (b) b.textContent = txt;
    var url = String(site.apkUrl || '').trim();
    if (url) { a.href = url; a.setAttribute('download', ''); return; }
    fetch('api/app', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok && d.name) a.href = '/' + encodeURIComponent(d.name);
        else a.href = '/' + encodeURIComponent('小彩主-1.6.apk');   // 接口不在时的兜底
      })
      .catch(function () { a.href = '/' + encodeURIComponent('小彩主-1.6.apk'); });
  }
  function boot() {
    var s = null;
    try { if (typeof CFG !== 'undefined' && CFG && CFG.site) s = CFG.site; } catch (e) { }
    if (s) { paint(s); return; }
    fetch('data/config.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (x) { paint((x && x.site) || {}); })
      .catch(function () { paint({}); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}());
















