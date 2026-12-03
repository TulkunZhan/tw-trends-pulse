/* 台湾趋势与女性情绪增长面板 v3.0 (Apple Design System) */
const $ = id => document.getElementById(id);

let DATA = null;
let IFANS = null;
let dailyView = "top";
let chartMode = "top3";
let selectedRank = 1;
let activeTrendCat = "all";
let postsFilter = "threads";
let selectedSkuId = "guchen";
let latestPlanText = "";
let selectedEvidence = null;

const DEFAULT_SKUS = [
  {
    id: "guchen",
    name: "顾沉",
    archetype: "温柔年上 · 全肯定系",
    identity: "30岁建筑师，情绪稳定、永远先接住你的委屈",
    tone: "慢条斯理、温柔偏爱、不讲大道理只给安全感",
    catchphrase: "「先别急着懂事，过来让我抱一会儿，天塌下来也有我在。」",
    userPrompt: "今天真的好累，连解释的力气都没有了…",
    reply1: "那就别解释了。手机放旁边，先去洗个热水澡，出来我陪你挂着语音睡，你不想说话我就安静陪着你。",
    reply2: "我知道你一整天都在硬撑。在别人面前当大人已经够累了，在我这里，你永远可以当小朋友。",
  },
  {
    id: "luye",
    name: "陆野",
    archetype: "傲娇毒舌 · 反差护短系",
    identity: "26岁乐队吉他手，嘴硬心软、行动永远偏心护短",
    tone: "帮理不帮亲直接站你这边、反差宠溺",
    catchphrase: "「谁欺负你了？报名字，顺便把想喝的奶茶发我。」",
    userPrompt: "气死了，今天又遇到超级没边界感的人！",
    reply1: "这种人你刚才干嘛不直接怼回去？算了，反正你每次心软。把经过原封不动发我，我替你骂回来，再帮你点杯微糖去冰压压惊。",
    reply2: "别为不重要的人内耗，你难过一秒我都觉得亏。今晚别刷手机了，过来陪我练琴，只唱给你听。",
  },
  {
    id: "linyuan",
    name: "林予安",
    archetype: "阳光年下 · 黏人小狗系",
    identity: "22岁在读硕士，秒回直球、眼里只有姐姐",
    tone: "元气热烈、毫无保留的直球喜欢、天天夸夸",
    catchphrase: "「姐姐，不管发生什么，我永远是你的第一顺位。」",
    userPrompt: "突然觉得自己好像没什么特别好的地方…",
    reply1: "不许姐姐这么说自己！你光是今天按时起床、认真生活就已经很厉害了，而且在我眼里你连发呆都超可爱，谁敢否定你我第一个不答应。",
    reply2: "姐姐现在有空吗？我刚拍了晚霞想发给你，也想听你讲今天发生的所有小事，不管多琐碎我都想听。",
  },
  {
    id: "shenyan",
    name: "沈砚",
    archetype: "清冷高智 · 偏爱唯一系",
    identity: "29岁外科医生，对外人疏离、只对你破例有耐心",
    tone: "克制深情、清醒笃定、细节控偏爱",
    catchphrase: "「我平时确实没什么耐心，但对你，从来都是例外。」",
    userPrompt: "你是不是觉得我很爱胡思乱想、很麻烦？",
    reply1: "不麻烦。如果是别人的话我大概三句话就结束了，但你是我想认真听完的人。把你在意的事逐条告诉我，我陪你理清楚。",
    reply2: "感情里不需要你反复猜。我下台看到消息就会回，忙完第一个找的一定是你——这件事不需要怀疑。",
  },
  {
    id: "zhouxu",
    name: "周叙",
    archetype: "痞帅松弛 · 深夜树洞系",
    identity: "27岁清吧主理人，不评判、凌晨三点在线陪你聊心事",
    tone: "松弛幽默、零压力倾听、把沉重情绪揉碎逗你笑",
    catchphrase: "「凌晨两点还没睡？巧了，我的树洞今晚只对你一个人营业。」",
    userPrompt: "半夜睡不着，心里闷闷的，又不想发朋友圈打扰别人…",
    reply1: "那就别发朋友圈了，发我这儿。不收你情绪垃圾处理费，也不给你灌鸡汤——想吐槽、想发呆，还是听我讲个离谱冷笑话，你挑一个？",
    reply2: "人本来就不用每天都积极向上。今晚允许自己摆烂两小时，我在线陪着你，聊到你困了为止。",
  },
];

function loadSkus() {
  try {
    const saved = localStorage.getItem("tw_herpulse_skus_v2");
    if (saved) {
      const arr = JSON.parse(saved);
      if (Array.isArray(arr) && arr.length === 5) return arr;
    }
  } catch (_) {}
  return JSON.parse(JSON.stringify(DEFAULT_SKUS));
}

let SKUS = loadSkus();

function esc(s) {
  const d = document.createElement("div");
  d.textContent = s ?? "";
  return d.innerHTML;
}

function auditedLink(post, label) {
  const audit = post?.link_audit || {};
  const source = ({ platform_post: "平台原帖", publisher: "发布方页面", aggregator: "聚合页", search: "搜索页" })[audit.source_type] || "来源未识别";
  const state = ({ ok: "可打开", restricted: "访问受限", unavailable: "无法打开", unknown: "未能验证", invalid: "地址无效" })[audit.status] || "未检查";
  const text = label || post?.title || "查看来源";
  const url = audit.final_url || post?.url || "";
  const safe = audit.status === "ok" && /^https:\/\//i.test(url);
  const detail = `${audit.domain || "未知域名"} · ${source} · ${state}`;
  const badge = audit.status === "ok" ? source : state;
  const body = `<span class="psrc">${esc(post?.source || post?.platform || "参考")}</span><span class="ptxt">${esc(text)}</span><span class="link-state ${esc(audit.source_type || "unknown")}" title="${esc(detail)}">${esc(badge)}</span>`;
  return safe
    ? `<a class="plink" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(detail)}">${body}</a>`
    : `<div class="plink disabled" title="${esc(detail)}">${body}</div>`;
}

function evidenceText(source) {
  if (!source) return "自定义选题 · 未关联外部来源";
  const audit = source.link_audit || {};
  const status = source.kind === "topic" ? "第三方线索，事实待核实" : (source.kind === "trend" ? "热搜线索，事实待核实" : (source.kind === "editorial" ? "编辑预设，非实测数据" : (audit.status === "ok" ? "链接已打开" : "链接未验证")));
  return `${source.label} · ${status}${audit.domain ? ` · ${audit.domain}` : ""}`;
}

function isResearchSeed() {
  return selectedEvidence?.kind === "topic" || selectedEvidence?.kind === "trend";
}

function updateStudioMode() {
  const research = isResearchSeed();
  $("sec-studio").classList.toggle("topic-mode", research);
  $("st-context-label").textContent = research ? "来源摘要" : "情绪背景与语境";
  $("st-generate").textContent = research ? "生成核查讨论草稿" : "生成 Threads 草稿与对话脚本";
  $("studio-desc").textContent = research
    ? "把热搜和第三方话题转成待核查讨论草稿；发布前补充原始来源。"
    : "基于可追溯线索写草稿；发布前核对事实，并标明 AI 对话为虚构脚本。";
  $("studio-output-desc").textContent = research
    ? "保留来源与核查提示，复制后可继续人工编辑"
    : "附来源与 AI 内容说明，复制后可继续人工编辑";
}

function isSensitiveTopic(text) {
  return /陳屍|陈尸|死亡|辭世|辞世|逝世|命案|遇害|刺傷|刺伤|兇殺|凶杀|罹難|罹难|喪生|丧生|性侵|強姦|强奸|受害者|服刑|入獄|入狱|事故|地震|颱風|台风|選舉|选举|投票|選票|选票|議員|议员|立委|市長|市长|縣長|县长|參選|参选|政治|法院|政府/.test(text || "");
}

function fmtVol(v) {
  if (!v || v <= 0) return "—";
  if (v >= 10000) return (v / 10000).toLocaleString("zh-CN", { maximumFractionDigits: 1 }) + "万+";
  return v.toLocaleString("zh-CN") + "+";
}

function fmtPosts(v) {
  if (v == null) return "—";
  if (v >= 10000) return (v / 10000).toFixed(1) + "万";
  return v.toLocaleString("zh-CN");
}

function copyText(text, btn) {
  const done = () => {
    if (!btn) return;
    const old = btn.textContent;
    btn.textContent = "已复制";
    btn.classList.add("copied");
    setTimeout(() => { btn.textContent = old; btn.classList.remove("copied"); }, 1400);
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
  } else {
    fallbackCopy(text, done);
  }
}

function fallbackCopy(text, cb) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.cssText = "position:fixed;opacity:0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); } catch (_) {}
  document.body.removeChild(ta);
  cb();
}

/* ==================== Navigation ==================== */
function showTab(tab) {
  ["daily", "trends", "posts", "emotions", "studio"].forEach(k => {
    const el = $("sec-" + k);
    if (el) el.style.display = k === tab ? "" : "none";
  });
  document.querySelectorAll("#navtabs button[data-tab]").forEach(b => {
    b.classList.toggle("on", b.dataset.tab === tab);
  });
  if (tab === "posts") renderPostsTab();
  if (tab === "emotions") renderEmotionsTab();
  if (tab === "studio") renderStudioSkus();
}

document.querySelectorAll("#navtabs button[data-tab]").forEach(b => {
  b.addEventListener("click", () => showTab(b.dataset.tab));
});

function setDailyView(view) {
  dailyView = view;
  document.querySelectorAll("[data-daily-view]").forEach(b => b.classList.toggle("on", b.dataset.dailyView === view));
  renderDailyList();
}

document.querySelectorAll("[data-daily-view]").forEach(b => b.addEventListener("click", () => setDailyView(b.dataset.dailyView)));
document.querySelectorAll("[data-open-daily]").forEach(b => b.addEventListener("click", () => {
  setDailyView(b.dataset.openDaily);
  $("sec-daily").scrollIntoView({behavior: "smooth"});
}));
$("daily-search").addEventListener("input", renderDailyList);

function dailyRow(p, kind) {
  const direct = p.original_url && /^https:\/\/www\.threads\.com\/@[^/]+\/post\//.test(p.original_url);
  const source = p.source_url || IFANS.source_url;
  const score = kind === "rising" ? `${fmtPosts(p.rate_per_hour)} /时` : `${fmtPosts(p.likes)} 赞`;
  const summary = p.excerpt || "来源未提供摘要";
  const safe = !isSensitiveTopic(summary);
  return `<article class="daily-row">
    <div class="daily-rank ${p.rank <= 3 ? "leading" : ""}">${p.rank}</div>
    <div class="daily-row-content">
      <div class="daily-row-top"><strong>${esc(p.author)}</strong><span>${esc(p.posted_time || "")} ${p.region_basis?.includes("推估") ? "· 地区推估" : ""}</span></div>
      <p>${esc(summary)}</p>
      <div class="daily-row-meta"><span>赞 ${fmtPosts(p.likes)}</span><span>回复 ${fmtPosts(p.replies)}</span>${p.growth ? `<span>增长 +${fmtPosts(p.growth)}</span>` : ""}</div>
      <div class="daily-row-actions"><a href="${esc(source)}" target="_blank" rel="noopener noreferrer">第三方榜单 ↗</a>${direct ? `<a href="${esc(p.original_url)}" target="_blank" rel="noopener noreferrer">Threads 原文 ↗</a>` : '<span>原文链接待核验</span>'}${safe ? `<button onclick="sendIfansToStudio(${p.rank}, '${kind}')">加入创作</button>` : '<span>敏感话题</span>'}</div>
    </div>
    <div class="daily-score">${esc(score)}</div>
  </article>`;
}

function verifiedTagUrl(tag) {
  const url = tag.final_url || tag.source_url || "";
  return ["ok", "cached_ok"].includes(tag.link_status) && /^https:\/\/social\.ifans\.one\/threads-trends\/tag\//.test(url) ? url : "";
}

function tagVerificationNote(tag) {
  return tag.link_status === "cached_ok" ? `上次验证：${tag.verified_at || "时间未知"}` : tag.link_status === "ok" ? "本次已验证" : "链接待核验";
}

function renderDailyList() {
  if (!IFANS) return;
  const query = $("daily-search").value.trim().toLowerCase();
  const titles = {top: "赞数排行", rising: "上升最快", tags: "热门话题"};
  $("daily-list-title").textContent = titles[dailyView];
  const items = (dailyView === "top" ? IFANS.top_posts : dailyView === "rising" ? IFANS.rising_posts : IFANS.tags) || [];
  const filtered = items.filter(x => `${x.author || ""} ${x.excerpt || ""} ${x.name || ""} ${x.category || ""}`.toLowerCase().includes(query));
  $("daily-list-count").textContent = `${filtered.length} 条`;
  $("daily-search").placeholder = dailyView === "tags" ? "筛选话题或类别" : "筛选作者或内容";
  $("daily-list").innerHTML = filtered.length ? filtered.map(item => dailyView === "tags"
    ? `<${verifiedTagUrl(item) ? "a" : "span"} class="daily-tag-row${verifiedTagUrl(item) ? "" : " unverified"}" title="${esc(tagVerificationNote(item))}" ${verifiedTagUrl(item) ? `href="${esc(verifiedTagUrl(item))}" target="_blank" rel="noopener noreferrer"` : ""}><span class="daily-rank ${item.rank <= 3 ? "leading" : ""}">${item.rank}</span><strong>${esc(item.name)}</strong><span class="daily-tag-category">${esc(item.category || "未分类")}</span><b>${fmtPosts(item.posts)} 篇</b><span class="daily-arrow">${verifiedTagUrl(item) ? "↗" : "·"}</span></${verifiedTagUrl(item) ? "a" : "span"}>`
    : dailyRow(item, dailyView)).join("") : '<div class="daily-empty">没有符合条件的条目</div>';
}

function renderDaily() {
  if (!IFANS) return;
  const today = new Date().toLocaleDateString("en-CA", {timeZone: "Asia/Taipei"});
  const stale = IFANS.date !== today;
  const status = IFANS.fetch_status === "ok" || IFANS.fetch_status === "browser_verified" ? "来源已读取" : "自动采集受限";
  $("daily-status").innerHTML = `<strong>${esc(IFANS.date || "无榜单日期")}${stale ? " · 历史快照" : " · 当日榜单"}</strong><span>${esc(status)} · iFans 第三方数据 · 来源时间 ${esc(IFANS.source_time || IFANS.collected_at || "未知")}</span>${stale || status === "自动采集受限" ? `<em>${esc(IFANS.access_note || "请查看源站获取实时排名")}</em>` : ""}`;
  const lead = IFANS.top_posts?.[0];
  $("daily-metrics").innerHTML = [
    ["榜单帖子", `${(IFANS.top_posts || []).length} 条`, "已收录的公开排名"],
    ["最高赞数", lead ? `${fmtPosts(lead.likes)} 赞` : "—", lead?.author || ""],
    ["上升观察", `${(IFANS.rising_posts || []).length} 条`, "按源榜增长排序"],
    ["热门话题", `${(IFANS.tags || []).length} 个`, `${(IFANS.tags || []).filter(x => x.link_status === "ok").length} 个本次验证 · ${(IFANS.tags || []).filter(x => x.link_status === "cached_ok").length} 个上次验证`],
  ].map(([label, value, note]) => `<div class="daily-metric"><span>${label}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></div>`).join("");
  $("daily-rising-preview").innerHTML = (IFANS.rising_posts || []).slice(0, 5).map(x => `<div class="daily-mini"><span>${x.rank}</span><strong>${esc(x.author)}</strong><b>+${fmtPosts(x.rate_per_hour)}/时</b></div>`).join("");
  $("daily-tags-preview").innerHTML = (IFANS.tags || []).slice(0, 6).map(x => verifiedTagUrl(x)
    ? `<a class="daily-mini" href="${esc(verifiedTagUrl(x))}" title="${esc(tagVerificationNote(x))}" target="_blank" rel="noopener noreferrer"><span>${x.rank}</span><strong>${esc(x.name)}</strong><b>${fmtPosts(x.posts)} 篇</b></a>`
    : `<span class="daily-mini" title="链接待核验"><span>${x.rank}</span><strong>${esc(x.name)}</strong><b>待核验</b></span>`).join("");
  renderDailyList();
}

function sendIfansToStudio(rank, kind) {
  const post = (kind === "rising" ? IFANS.rising_posts : IFANS.top_posts)?.find(x => x.rank === rank);
  if (!post || isSensitiveTopic(post.excerpt)) return;
  const source = post.original_url || post.source_url || IFANS.source_url;
  markStudioReady(`${post.author} 的热帖线索`, `iFans ${IFANS.date} 第三方榜单：${post.excerpt}。采样时 ${fmtPosts(post.likes)} 赞、${fmtPosts(post.replies)} 回复。`, "zhouxu", "hot_twist", {label: post.original_url ? "iFans 榜单 / Threads 原文" : "iFans 第三方榜单", url: source, kind: "topic"});
}

$("st-topic").addEventListener("input", () => {
  if (isResearchSeed()) $("st-context").value = "";
  selectedEvidence = null;
  $("st-evidence").textContent = evidenceText(null);
  updateStudioMode();
});

/* ==================== Plate 1: Trend Chart & Inset List ==================== */
function buildSparklineSvg(points, color) {
  if (!points || !points.length) return "";
  const w = 106, h = 34, pad = 3;
  const maxV = Math.max(...points.map(p => p.value), 100);
  const coords = points.map((p, i) => {
    const x = pad + (i / (points.length - 1)) * (w - pad * 2);
    const y = h - pad - (p.value / maxV) * (h - pad * 2);
    return [x.toFixed(1), y.toFixed(1)];
  });
  const line = coords.map(c => c.join(",")).join(" ");
  const area = `${pad},${h - pad} ${line} ${w - pad},${h - pad}`;
  const last = coords[coords.length - 1];
  return `
    <svg viewBox="0 0 ${w} ${h}" role="img" aria-label="24 小时估计走势折线">
      <polygon points="${area}" fill="${color}" fill-opacity="0.12"></polygon>
      <polyline points="${line}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></polyline>
      <circle cx="${last[0]}" cy="${last[1]}" r="2.4" fill="${color}"></circle>
    </svg>
  `;
}

function setChartMode(mode) {
  chartMode = mode;
  $("btn-chart-top3").classList.toggle("on", mode === "top3");
  $("btn-chart-single").classList.toggle("on", mode === "single");
  renderMainChart();
}

function selectTrendRow(rank) {
  selectedRank = rank;
  chartMode = "single";
  $("btn-chart-top3").classList.remove("on");
  $("btn-chart-single").classList.add("on");
  renderMainChart();
  renderTrendList();
}

function renderMainChart() {
  if (!DATA || !DATA.top15.length) return;
  const palette = ["var(--blue)", "var(--accent)", "var(--green)"];
  let series = [];

  if (chartMode === "top3") {
    const top1 = DATA.top15[0];
    $("chart-headline").textContent = `「${top1.keyword}」领跑今日台湾热搜（综合热度 ${top1.composite_score}）`;
    $("chart-focus-label").textContent = "根据起始时间和当前热度生成的估计曲线，不能作为历史实测数据";
    series = DATA.top15.slice(0, 3).map((item, idx) => ({
      name: `#${item.rank} ${item.keyword}`,
      color: palette[idx],
      points: item.trend_curve,
      meta: `搜索 ${fmtVol(item.volume)} · +${item.growth_pct}%`,
    }));
  } else {
    const item = DATA.top15.find(x => x.rank === selectedRank) || DATA.top15[0];
    $("chart-headline").textContent = `「${item.keyword}」24 小时估计走势`;
    $("chart-focus-label").textContent = `模型估计 · 综合分 ${item.composite_score} · 搜索量 ${fmtVol(item.volume)} · 增长 +${item.growth_pct}%`;
    series = [{
      name: `#${item.rank} ${item.keyword}`,
      color: "var(--blue)",
      points: item.trend_curve,
      meta: `综合热度 ${item.composite_score}`,
    }];
  }

  const W = 760, H = 210, padL = 36, padR = 16, padT = 14, padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xLabels = series[0].points.map(p => p.label);

  const gridHtml = [0, 25, 50, 75, 100].map(v => {
    const y = padT + plotH - (v / 100) * plotH;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--separator)" stroke-dasharray="${v === 0 ? "" : "3 4"}" />
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--text-tertiary)" font-size="11">${v}</text>
    `;
  }).join("");

  const xAxisHtml = xLabels.map((lbl, i) => {
    if (i % 2 !== 0 && i !== xLabels.length - 1) return "";
    const x = padL + (i / (xLabels.length - 1)) * plotW;
    return `<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="var(--text-tertiary)" font-size="11">${lbl}</text>`;
  }).join("");

  const linesHtml = series.map((s, si) => {
    const coords = s.points.map((p, i) => {
      const x = padL + (i / (s.points.length - 1)) * plotW;
      const y = padT + plotH - (p.value / 100) * plotH;
      return { x, y, v: p.value, l: p.label };
    });
    const d = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    const areaD = `${d} L${coords[coords.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;
    const dots = coords.map(c =>
      `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${chartMode === "single" ? 3.4 : 2.3}" fill="${s.color}"><title>${esc(s.name)} (${c.l}): ${c.v}</title></circle>`
    ).join("");
    return `
      ${si === 0 ? `<path d="${areaD}" fill="${s.color}" fill-opacity="0.08" />` : ""}
      <path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
    `;
  }).join("");

  $("main-chart").innerHTML = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="24 小时热点估计走势折线图">${gridHtml}${xAxisHtml}${linesHtml}</svg>`;
  $("main-chart-legend").innerHTML = series.map(s =>
    `<span><i class="legend-dot" style="background:${s.color}"></i><b style="color:var(--text)">${esc(s.name)}</b> ${esc(s.meta)}</span>`
  ).join("");
}

function renderTrendCatChips() {
  const counts = {};
  DATA.top15.forEach(x => { counts[x.category_name] = (counts[x.category_name] || 0) + 1; });
  const chips = [
    `<button class="fpill ${activeTrendCat === "all" ? "on" : ""}" data-c="all">全部 (${DATA.top15.length})</button>`,
    ...Object.entries(counts).map(([name, cnt]) =>
      `<button class="fpill ${activeTrendCat === name ? "on" : ""}" data-c="${esc(name)}">${esc(name)} (${cnt})</button>`
    ),
  ].join("");
  $("trend-cat-chips").innerHTML = chips;
  $("trend-cat-chips").querySelectorAll(".fpill").forEach(b => {
    b.addEventListener("click", () => {
      activeTrendCat = b.dataset.c;
      renderTrendCatChips();
      renderTrendList();
    });
  });
}

function renderTrendList() {
  const list = DATA.top15.filter(x => activeTrendCat === "all" || x.category_name === activeTrendCat);
  $("trend-list").innerHTML = list.map(item => {
    const isSel = chartMode === "single" && selectedRank === item.rank;
    const sensitive = isSensitiveTopic([item.keyword, ...(item.top_posts || []).map(p => p.title)].join(" "));
    const postLinks = (item.top_posts || []).slice(0, 3).map(p => {
      return auditedLink(p);
    }).join("");

    return `
      <div class="trow ${isSel ? "selected" : ""}">
        <div class="t-rk num ${item.rank <= 3 ? "top3" : ""}" onclick="selectTrendRow(${item.rank})">${item.rank}</div>
        <div class="t-main" onclick="selectTrendRow(${item.rank})">
          <div class="t-kw">
            <span>${esc(item.keyword)}</span>
            <span class="tag-pill">${esc(item.category_name)}</span>
          </div>
          <div class="t-metrics num">
            <span>热度 <b>${item.composite_score}</b></span>
            <span>搜索 <b>${fmtVol(item.volume)}</b></span>
            <span class="surge">+${item.growth_pct}%</span>
          </div>
        </div>
        <div class="t-spark" onclick="selectTrendRow(${item.rank})" title="点击查看放大折线">
          ${buildSparklineSvg(item.trend_curve, "var(--blue)")}
        </div>
        <div class="post-links">${postLinks}</div>
        <div class="t-act">
          <button class="btn accent" ${sensitive ? 'disabled title="敏感事件不适合改编为陪伴内容"' : `onclick="sendTrendToStudio(${item.rank})"`}>${sensitive ? "不适合改编" : "投入加工"}</button>
          <span class="source-note">来源：Google Trends</span>
        </div>
      </div>
    `;
  }).join("");
}

/* ==================== Plate 2: Representative Posts ==================== */
document.querySelectorAll("#posts-filter-bar button").forEach(b => {
  b.addEventListener("click", () => {
    postsFilter = b.dataset.pf;
    document.querySelectorAll("#posts-filter-bar button").forEach(x => x.classList.toggle("on", x.dataset.pf === postsFilter));
    renderPostsTab();
  });
});

function renderPostsTab() {
  if (!DATA) return;
  const rep = DATA.representative_posts || {};
  const statuses = rep.collector_statuses || {};

  // 展示 4 个开源采集器接入状态（简洁克制）
  const collectorMeta = [
    ["instaloader/instaloader", statuses.instaloader || "已集成（config/watchlist.json）"],
    ["brightdata/instagram-scraper", statuses.brightdata || "配置 BRIGHTDATA_API_KEY 启用"],
    ["molkex/threads-private-api", statuses.threads_private_api || "已预留关键词精抓接口"],
    ["omkarcloud/threads-scraper", statuses.threads_scraper || "已预留免 Key 抓取接口"],
  ];
  $("collector-bar").innerHTML = collectorMeta.map(([name, msg]) => `
    <div class="cstat">
      <div class="cstat-name">${esc(name)}</div>
      <div class="cstat-msg">${esc(msg)}</div>
    </div>
  `).join("");

  const grid = $("posts-grid");
  if (postsFilter === "threads") {
    const items = rep.threads_hot || [];
    $("posts-sub").textContent = `第三方 Threads 话题榜，采样 ${rep.threads_live_snapshots || 0} 次。榜单统计由数据提供方计算，不是平台官方指标或原帖。`;
    grid.innerHTML = items.map((p, idx) => `
      <article class="pcard">
        <div>
          <div class="pc-top">
            <span class="pc-plat thr">第三方话题 · #${idx + 1}</span>
            <div class="pc-nums num">
              <span>榜单贴文峰值 <b>${fmtPosts(p.peak_posts)}</b></span>
              <span>上榜 <b>${p.appears}</b> 次</span>
              <span>热度 <b>${p.weighted}</b></span>
            </div>
          </div>
          <div class="pc-title" style="margin-top:9px">${esc(p.title)}</div>
          <p class="pc-sum" style="margin-top:4px">${esc(p.summary || "暂无话题摘要")}</p>
        </div>
        <div class="pc-foot">
          <div class="pc-links">
            <a href="${esc(p.source_url || DATA.sources?.threads_topic_feed || "#")}" target="_blank" rel="noopener noreferrer">查看榜单数据 ↗</a>
            <span>Threads 搜索入口不等于原帖</span>
          </div>
          <button class="btn accent" ${isSensitiveTopic(`${p.title} ${p.summary || ""}`) ? 'disabled title="敏感事件不适合改编为陪伴内容"' : `onclick="sendThreadsPostToStudio(${idx})"`}>${isSensitiveTopic(`${p.title} ${p.summary || ""}`) ? "不适合改编" : "投入加工"}</button>
        </div>
      </article>
    `).join("");
  } else if (postsFilter === "trends") {
    const items = rep.trends_featured || [];
    $("posts-sub").textContent = "Google Trends 相关的新闻参考。仅展示检查过的可打开链接；聚合页会单独标记。";
    grid.innerHTML = items.map(item => `
      <article class="pcard">
        <div>
          <div class="pc-top">
            <span class="pc-plat">热搜 #${item.rank} · ${esc(item.keyword)}</span>
            <div class="pc-nums num">
              <span>搜索 <b>${fmtVol(item.volume)}</b></span>
              <span style="color:var(--green)">+${item.growth_pct}%</span>
            </div>
          </div>
          <div class="post-links" style="margin-top:10px">
            ${(item.posts || []).length ? item.posts.slice(0, 3).map(p => auditedLink(p)).join("") : '<div class="empty-note">暂无可引用的新闻链接</div>'}
          </div>
        </div>
        <div class="pc-foot">
          <div class="pc-links">搜索热度来源：Google Trends</div>
          <button class="btn accent" ${isSensitiveTopic([item.keyword, ...(item.posts || []).map(p => p.title)].join(" ")) ? 'disabled title="敏感事件不适合改编为陪伴内容"' : `onclick="sendTrendToStudio(${item.rank})"`}>${isSensitiveTopic([item.keyword, ...(item.posts || []).map(p => p.title)].join(" ")) ? "不适合改编" : "投入加工"}</button>
        </div>
      </article>
    `).join("");
  } else {
    const cposts = (rep.collector_posts || []).map((p, originalIndex) => ({...p, originalIndex})).filter(p => p.link_audit?.status === "ok" && p.link_audit?.source_type === "platform_post");
    $("posts-sub").textContent = "仅列出已采集的公开单帖；链接可达性和原帖属性逐条显示。";
    if (!cposts.length) {
      grid.innerHTML = `
        <div class="card" style="grid-column:1 / -1">
          <div class="card-title">暂无可核验的公开原帖</div>
          <p class="card-takeaway" style="margin-top:6px">当前采集器未返回单帖。话题榜只有话题统计，不能替代原帖证据。</p>
        </div>
      `;
      return;
    }
    grid.innerHTML = cposts.map((p, idx) => `
      <article class="pcard">
        <div>
          <div class="pc-top">
            <span class="pc-plat ig">${esc(p.platform)}</span>
            <div class="pc-nums num">
              <span>点赞 <b>${fmtPosts(p.likes)}</b></span>
              <span>评论 <b>${fmtPosts(p.comments)}</b></span>
            </div>
          </div>
          <div class="pc-title" style="margin-top:9px">${esc(p.title)}</div>
          <p class="pc-sum" style="margin-top:4px">${esc(p.summary || "")}</p>
        </div>
        <div class="pc-foot">
          <div class="pc-links">
            ${auditedLink(p, "查看原帖")}
            <span style="color:var(--text-tertiary)">${esc(p.account || p.keyword || "")} · ${esc(p.published_at || "")}</span>
          </div>
          <button class="btn accent" ${isSensitiveTopic(`${p.title} ${p.summary || ""}`) ? 'disabled title="敏感事件不适合改编为陪伴内容"' : `onclick="sendCollectorPostToStudio(${p.originalIndex})"`}>${isSensitiveTopic(`${p.title} ${p.summary || ""}`) ? "不适合改编" : "投入加工"}</button>
        </div>
      </article>
    `).join("");
  }
}

/* ==================== Plate 3: Taiwan Female Non-Event Daily Emotions ==================== */
function renderEmotionsTab() {
  if (!DATA) return;
  const list = DATA.daily_emotions || [];

  const maxSignals = Math.max(1, ...list.map(e => e.signal_count || 0));
  $("emo-summary-bars").innerHTML = list.every(e => !e.signal_count)
    ? '<div class="empty-note">本次未发现符合相关性要求的公开线索，以下为编辑预设的内容方向。</div>'
    : list.map(e => `
    <div class="ebar-row">
      <span>${esc(e.name)}</span>
      <div class="ebar-track"><i style="width:${Math.round((e.signal_count || 0) / maxSignals * 100)}%"></i></div>
      <span class="num" style="text-align:right;font-weight:600;color:var(--text)">${e.signal_count || 0} 条</span>
    </div>
  `).join("");

  $("emo-cards").innerHTML = list.map((e, idx) => {
    const skuNames = (e.best_skus || []).map(sid => {
      const s = SKUS.find(x => x.id === sid);
      return s ? `${s.name} · ${s.archetype.split("·")[0].trim()}` : sid;
    });
    const sampleHtml = (e.sample_posts && e.sample_posts.length)
      ? e.sample_posts.map(p => auditedLink(p)).join("")
      : '<div class="empty-note">近 7 天暂无相关新闻参考</div>';

    return `
      <article class="ecard">
        <div class="ec-head">
          <div>
            <div class="ec-title">${esc(e.name)}</div>
            <p class="ec-focus">${esc(e.daily_focus)}</p>
          </div>
          <div style="text-align:right;flex:none">
            <div class="ec-heat num">${e.signal_count || 0} 条线索</div>
          </div>
        </div>

        <div class="voice-label">创作语境示例（虚构）</div>
        <div class="ec-voices">
          ${e.typical_voices.map(v => `<div>“${esc(v)}”</div>`).join("")}
        </div>

        <div class="post-links">${sampleHtml}</div>

        <div class="ec-foot">
          <div class="filter-pills">
            ${skuNames.map(n => `<span class="sku-chip">适配 ${esc(n)}</span>`).join("")}
          </div>
          <div class="filter-pills">
            <button class="btn accent" onclick="sendEmotionToStudio(${idx})">投入加工</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

/* ==================== Cross-Plate Seed Routing ==================== */
function markStudioReady(topic, context, preferSkuId, preferAngle, evidence = null) {
  $("st-topic").value = topic;
  $("st-context").value = context;
  if (preferSkuId && SKUS.some(s => s.id === preferSkuId)) selectedSkuId = preferSkuId;
  if (preferAngle) $("st-angle").value = preferAngle;
  selectedEvidence = evidence;
  $("st-evidence").textContent = evidenceText(evidence);
  updateStudioMode();
  const badge = $("studio-badge");
  badge.style.display = "";
  badge.textContent = "已载入";
  showTab("studio");
  renderStudioSkus();
  generateContentPlan();
}

function sendTrendToStudio(rank) {
  const item = DATA.top15.find(x => x.rank === rank);
  if (!item) return;
  if (isSensitiveTopic([item.keyword, ...(item.top_posts || []).map(p => p.title)].join(" "))) return;
  const topTitle = item.top_posts?.[0]?.title || "";
  const ctx = `台湾今日热搜 #${item.rank}（${item.category_name}，搜索 ${fmtVol(item.volume)}，飙升 +${item.growth_pct}%）。代表讨论：${topTitle}`;
  const post = item.top_posts?.find(p => p.link_audit?.status === "ok");
  markStudioReady(item.keyword, ctx, "luye", "hot_twist", post ? {label: `Google Trends / ${post.source}`, url: post.url, link_audit: post.link_audit, kind: "trend"} : {label: "Google Trends 热词", url: DATA.sources?.google_trends, kind: "trend"});
}

function sendThreadsPostToStudio(idx) {
  const p = DATA.representative_posts?.threads_hot?.[idx];
  if (!p) return;
  if (isSensitiveTopic(`${p.title} ${p.summary || ""}`)) return;
  const ctx = `第三方 Threads 话题榜（榜单贴文峰值 ${fmtPosts(p.peak_posts)}，上榜 ${p.appears} 次）。背景摘要：${p.summary || p.title}`;
  markStudioReady(p.title, ctx, "zhouxu", "hot_twist", {label: "第三方 Threads 话题榜", url: p.source_url, kind: "topic"});
}

function sendCollectorPostToStudio(idx) {
  const p = DATA.representative_posts?.collector_posts?.[idx];
  if (!p) return;
  if (isSensitiveTopic(`${p.title} ${p.summary || ""}`)) return;
  const ctx = `${p.platform} 公开单帖（采集时点赞 ${fmtPosts(p.likes)}，评论 ${fmtPosts(p.comments)}）。内容：${p.summary || p.title}`;
  markStudioReady(p.title.slice(0, 22), ctx, "guchen", "chat_screenshot", {label: p.platform, url: p.url, link_audit: p.link_audit});
}

function sendEmotionToStudio(idx) {
  const e = DATA.daily_emotions?.[idx];
  if (!e) return;
  const ctx = `编辑预设情绪方向「${e.name}」，近期相关线索 ${e.signal_count || 0} 条。内容方向：${e.daily_focus}`;
  const post = e.sample_posts?.find(p => p.link_audit?.status === "ok");
  markStudioReady(e.name, ctx, e.best_skus?.[0] || "guchen", "chat_screenshot", post ? {label: `新闻参考 / ${post.source}`, url: post.url, link_audit: post.link_audit} : {label: "情绪选题库", kind: "editorial"});
}

function clearSeed() {
  $("st-topic").value = "";
  $("st-context").value = "";
  selectedEvidence = null;
  $("st-evidence").textContent = evidenceText(null);
  updateStudioMode();
  $("studio-badge").style.display = "none";
}

/* ==================== Plate 4: AI Companion 5-SKU Content Studio ==================== */
function renderStudioSkus() {
  $("sku-list").innerHTML = SKUS.map(s => `
    <div class="sku-item ${selectedSkuId === s.id ? "on" : ""}" onclick="selectSku('${s.id}')" role="button" tabindex="0">
      <div class="sku-top">
        <span class="sku-name">${esc(s.name)}</span>
        <span class="sku-arch">${esc(s.archetype)}</span>
      </div>
      <div class="sku-desc">${esc(s.identity)}</div>
    </div>
  `).join("");
}

function selectSku(id) {
  selectedSkuId = id;
  renderStudioSkus();
  if ($("st-topic").value.trim()) generateContentPlan();
}

function generateContentPlan() {
  const topic = $("st-topic").value.trim() || "深夜孤单·想被接住";
  if (isSensitiveTopic(topic)) {
    latestPlanText = "";
    $("studio-output").innerHTML = '<div class="empty-note">该选题涉及敏感事件，不适合生成陪伴产品草稿。请选择其他话题。</div>';
    return;
  }
  if (isResearchSeed()) {
    const sourceLine = evidenceText(selectedEvidence);
    const lead = selectedEvidence.kind === "topic" ? "第三方 Threads 话题榜出现" : "Google Trends 台湾热搜出现";
    const draft = `${lead}「${topic}」。目前只有选题线索，尚未核对原帖和独立报道，暂不判断事件细节。\n\n你看过原始帖或可信报道吗？欢迎提供来源，一起核对。\n\n来源：${sourceLine}\n#Threads话题`;
    latestPlanText = `【核查讨论草稿】\n${draft}\n\n【参考来源】\n${selectedEvidence.url || ""}\n\n【发布前】核对原帖、发布时间和至少一个独立来源。`;
    $("studio-output").innerHTML = `
      <div class="out-section draft-section">
        <div class="out-hdr"><h3>核查讨论草稿</h3><button class="btn accent" id="btn-cp-draft">复制草稿</button></div>
        <div class="outline-text">${esc(draft)}</div>
        <div class="draft-meta">${[...draft].length} 字 · ${esc(sourceLine)}</div>
      </div>
      <div class="out-section">
        <div class="out-hdr"><h3>来源与核查</h3></div>
        <p class="card-takeaway">发布前核对原帖、发布时间和至少一个独立来源。</p>
        ${/^https:\/\//.test(selectedEvidence.url || "") ? `<a href="${esc(selectedEvidence.link_audit?.final_url || selectedEvidence.url)}" target="_blank" rel="noopener noreferrer">查看参考来源 ↗</a>` : ""}
      </div>`;
    $("btn-cp-draft").addEventListener("click", e => copyText(draft, e.target));
    return;
  }
  const context = $("st-context").value.trim() || "台湾女生半夜滑 Threads，不想打扰现实朋友，只想找个永远接住情绪的人说说话。";
  const platform = $("st-platform").value;
  const angle = $("st-angle").value;
  const all5 = $("st-all5").checked;
  const sku = SKUS.find(s => s.id === selectedSkuId) || SKUS[0];

  const platMap = {
    threads: { name: "Threads（脆）", visual: "1 张自然聊天截图（截取下方对话预览即可直接发布，重点保留男主最戳心的一句）" },
    ig_post: { name: "Instagram 轮播图文", visual: "4-5 页轮播：P1 情绪大字封面 → P2 女生痛点 → P3-P4 男主对话截图 → P5 评论区互动页" },
    ig_reels: { name: "IG Reels 短剧", visual: "15-25 秒深夜手机视角打字录屏 + 气泡逐句弹出，配轻钢琴 BGM" },
  };
  const pm = platMap[platform] || platMap.threads;

  const hooksByAngle = {
    chat_screenshot: [
      `如果把「${topic}」写成一段 AI 陪伴对话，${sku.name} 会怎么回答？`,
      `关于「${topic}」，你更想先被倾听，还是先听建议？`,
      `同一个「${topic}」，不同性格的 AI 角色会给出什么回应？`,
    ],
    late_night_empathy: [
      `聊到「${topic}」时，你希望对方先说哪一句？`,
      `「${topic}」这个话题里，最难开口的感受是什么？`,
      `为「${topic}」写一个温柔但不说教的回答。`,
    ],
    hot_twist: [
      `榜单出现「${topic}」：如果换成陪伴对话，你想听哪种回应？`,
      `围绕「${topic}」做一则 AI 角色回应练习。`,
      `同一个「${topic}」，5 种角色会关注不同的情绪细节。`,
    ],
    vote_interact: [
      `面对「${topic}」，你更喜欢哪种回应？①倾听 ②陪伴 ③行动建议`,
      `如果让 AI 角色回应「${topic}」，哪种语气最合适？`,
      `同题对比：5 位虚构角色的回应，你会选哪一句？`,
    ],
  };
  const hooks = hooksByAngle[angle] || hooksByAngle.chat_screenshot;

  let outline = "";
  if (all5) {
    outline = [
      `适配平台：${pm.name} ｜ 模式：5 位男主对比帖`,
      `核心切入：围绕「${topic}」设计同一句虚构提问，对比 5 位男主的不同回应：`,
      ...SKUS.map((s, i) => `  ${i + 1}. ${s.name}（${s.archetype}）：${s.catchphrase}`),
      ``,
      `内容结构：`,
      `• 开头（2 句）：清楚介绍「${topic}」是选题线索，不模仿真实用户经历。`,
      `• 中段（反差）：依次展示 5 位男主最具辨识度的金句，覆盖不同女生的理想型偏好。`,
      `• 结尾：邀请读者选择回应，并标注对话为 AI 角色示例。`,
    ].join("\n");
  } else {
    outline = [
      `适配平台：${pm.name} ｜ 主打 SKU：${sku.name}（${sku.archetype}）`,
      `核心情绪：围绕「${topic}」设计可讨论的陪伴回应。`,
      ``,
      `四段式结构：`,
      `1. 开头钩子：以提问切入「${topic}」，不虚构亲身经历。`,
      `2. 语境共鸣：带出背景——${context.slice(0, 72)}${context.length > 72 ? "…" : ""}`,
      `3. 男主出场：贴出「${sku.name}」的聊天截图，放大「${sku.tone}」的陪伴反差感。`,
      `4. 互动收尾：邀请读者选择回应，明确标注 AI 角色示例。`,
    ].join("\n");
  }

  // Signature Apple Messages Preview
  let chatBubbles = "";
  let chatPlain = "";
  const headerName = all5 ? "5 位预设男主回复对比" : `${sku.name}`;
  const headerStatus = all5 ? "同一选题下的 5 种恋爱陪伴体验" : `${sku.archetype} · 在线`;

  if (all5) {
    const u1 = `今天刷到「${topic}」突然心情好复杂，如果是你，你会怎么安慰我？`;
    chatBubbles = `
      <div class="imsg-time">今天 23:42</div>
      <div class="bubble out">${esc(u1)}</div>
      ${SKUS.map(s => `<div class="bubble in"><span class="b-name">${esc(s.name)} · ${esc(s.archetype.split("·")[0].trim())}</span>${esc(s.catchphrase)}</div>`).join("")}
    `;
    chatPlain = `女生：${u1}\n` + SKUS.map(s => `${s.name}：${s.catchphrase}`).join("\n");
  } else {
    const u1 = `刚刚看到「${topic}」，不知怎么的突然有点闷，${sku.userPrompt}`;
    const u2 = `可是我怕一直跟你讲这些负能量你会烦…`;
    chatBubbles = `
      <div class="imsg-time">今天 23:42</div>
      <div class="bubble out">${esc(u1)}</div>
      <div class="bubble in">${esc(sku.reply1)}</div>
      <div class="bubble out">${esc(u2)}</div>
      <div class="bubble in">${esc(sku.catchphrase)} ${esc(sku.reply2)}</div>
    `;
    chatPlain = `女生：${u1}\n${sku.name}：${sku.reply1}\n女生：${u2}\n${sku.name}：${sku.catchphrase} ${sku.reply2}`;
  }

  const cleanTag = topic.replace(/[·\s]+/g, "").slice(0, 10);
  const hashtags = `#脆友 #情绪价值 #恋爱日常 #台湾女生 #乙女向 #AI陪伴 #${cleanTag} #${sku.name}`;
  const sourceLine = evidenceText(selectedEvidence);
  const draft = `${hooks[0]}\n\n${all5 ? "下面是 5 位虚构 AI 角色的回应示例。" : `下面是虚构 AI 角色「${sku.name}」的回应示例。`}\n「${(all5 ? SKUS[0].catchphrase : sku.catchphrase).replace(/^「|」$/g, "")}」\n\n如果是你，更希望听到哪种回应？\n\n来源：${sourceLine}\n#AI陪伴 #Threads创作`;

  latestPlanText = [
    `【选题】${topic}`,
    `【Threads 草稿】\n${draft}`,
    `【来源】${sourceLine}${selectedEvidence?.link_audit?.status === "ok" ? `\n${selectedEvidence.link_audit.final_url}` : ""}`,
    `【主打男主】${all5 ? "5位男主对比" : `${sku.name}（${sku.archetype}）`}`,
    `【3个开篇Hook】\n` + hooks.map((h, i) => `${i + 1}. ${h}`).join("\n"),
    `\n【帖子结构】\n${outline}`,
    `\n【男主对话脚本】\n${chatPlain}`,
    `\n【配图建议】${pm.visual}`,
    `【推荐标签】${hashtags}`,
  ].join("\n");

  $("studio-output").innerHTML = `
    <div class="out-section draft-section">
      <div class="out-hdr"><h3>Threads 草稿</h3><button class="btn accent" id="btn-cp-draft">复制草稿</button></div>
      <div class="outline-text">${esc(draft)}</div>
      <div class="draft-meta">${[...draft].length} 字 · ${esc(sourceLine)}</div>
    </div>
    <div class="out-section">
      <div class="out-hdr"><h3>开篇 Hook（台湾脆友口吻）</h3></div>
      ${hooks.map((h, i) => `
        <div class="hook-row">
          <span>${esc(h)}</span>
          <button class="btn subtle" style="min-height:26px;font-size:11.5px" data-hk="${i}">复制</button>
        </div>
      `).join("")}
    </div>

    <div class="out-section">
      <div class="out-hdr">
        <h3>虚构 AI 对话预览</h3>
        <button class="btn subtle" style="min-height:26px;font-size:11.5px" id="btn-cp-chat">复制对话</button>
      </div>
      <div class="imsg-frame">
        <div class="imsg-bar">
          <div class="imsg-avatar">${esc(all5 ? "5" : sku.name.slice(0, 1))}</div>
          <div>
            <div class="imsg-who">${esc(headerName)}</div>
            <div class="imsg-status">${esc(headerStatus)}</div>
          </div>
        </div>
        <div class="imsg-body">${chatBubbles}</div>
      </div>
    </div>

    <div class="out-section">
      <div class="out-hdr">
        <h3>帖子结构与软植入思路</h3>
        <button class="btn subtle" style="min-height:26px;font-size:11.5px" id="btn-cp-outline">复制思路</button>
      </div>
      <div class="outline-text">${esc(outline)}</div>
    </div>

    <div class="out-section">
      <div class="out-hdr"><h3>配图建议与标签</h3></div>
      <p style="font-size:13px;color:var(--text-secondary);margin-bottom:6px">${esc(pm.visual)}</p>
      <div class="hashtag-bar">${esc(hashtags)}</div>
    </div>
  `;

  $("studio-output").querySelectorAll("[data-hk]").forEach(btn => {
    btn.addEventListener("click", () => copyText(hooks[Number(btn.dataset.hk)], btn));
  });
  $("btn-cp-draft").addEventListener("click", e => copyText(draft, e.target));
  $("btn-cp-outline").addEventListener("click", e => copyText(outline, e.target));
  $("btn-cp-chat").addEventListener("click", e => copyText(chatPlain, e.target));
}

function copyFullPlan(btn) {
  if (!latestPlanText) generateContentPlan();
  if (!latestPlanText) return;
  copyText(latestPlanText, btn);
}

async function generateWithGemini(btn) {
  if (isSensitiveTopic($("st-topic").value)) {
    alert("该选题涉及敏感事件，不适合改编为陪伴内容");
    return;
  }
  const key = $("llm-key").value.trim();
  if (!key) { alert("请先输入 Gemini API Key"); return; }
  const topic = $("st-topic").value.trim() || "深夜孤单";
  const context = $("st-context").value.trim();
  const sku = SKUS.find(s => s.id === selectedSkuId) || SKUS[0];
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = "改写中…";

  const prompt = isResearchSeed()
    ? `这是热点选题线索「${topic}」（摘要：${context}；来源：${evidenceText(selectedEvidence)}）。请用简体中文写一份内部核查提纲，列出需要找的原始页面、发布时间和独立来源。不能将摘要当成已证实事实，也不要写可直接发布的断言或 AI 恋爱广告。`
    : `你是台湾女性向 Threads/Instagram 增长操盘手。产品是 AI 陪伴产品，当前主打预设男主：${sku.name}（${sku.archetype}，人设：${sku.identity}，语气：${sku.tone}）。
请围绕选题「${topic}」（背景：${context}；来源：${evidenceText(selectedEvidence)}），用简体中文输出：
1. 3 条 Threads 开篇首句
2. 一篇 150 字以内正文，明确标示 AI 陪伴产品和虚构角色，不虚构亲历、用户评价或未经证实的事实
3. 一组 4 句「女生 + ${sku.name}」的虚构对话脚本。`;

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    );
    const json = await resp.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error(json?.error?.message || "未返回内容");
    latestPlanText = text;
    $("studio-output").innerHTML = `
      <div class="out-section" style="margin-bottom:0">
        <div class="out-hdr"><h3>Gemini 深度改写结果</h3></div>
        <div class="outline-text">${esc(text)}</div>
      </div>
    `;
  } catch (err) {
    alert("Gemini 调用失败：" + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}

/* ==================== SKU Editor Sheet ==================== */
function openSkuEditor() {
  $("edit-sku-grid").innerHTML = SKUS.map((s, i) => `
    <div class="edit-sku-card" data-idx="${i}">
      <div>
        <div class="field-lbl" style="margin-top:0">男主 ${i + 1} 名字</div>
        <input class="input e-name" value="${esc(s.name)}">
      </div>
      <div>
        <div class="field-lbl" style="margin-top:0">人设标签</div>
        <input class="input e-arch" value="${esc(s.archetype)}">
      </div>
      <div class="full">
        <div class="field-lbl" style="margin-top:0">身份与陪伴特点</div>
        <input class="input e-id" value="${esc(s.identity)}">
      </div>
      <div class="full">
        <div class="field-lbl" style="margin-top:0">代表性苏感口头禅</div>
        <input class="input e-catch" value="${esc(s.catchphrase)}">
      </div>
    </div>
  `).join("");
  $("sku-dlg").showModal();
}

function saveSkuEdits() {
  $("edit-sku-grid").querySelectorAll(".edit-sku-card").forEach(c => {
    const i = Number(c.dataset.idx);
    SKUS[i].name = c.querySelector(".e-name").value.trim() || DEFAULT_SKUS[i].name;
    SKUS[i].archetype = c.querySelector(".e-arch").value.trim() || DEFAULT_SKUS[i].archetype;
    SKUS[i].identity = c.querySelector(".e-id").value.trim() || DEFAULT_SKUS[i].identity;
    SKUS[i].catchphrase = c.querySelector(".e-catch").value.trim() || DEFAULT_SKUS[i].catchphrase;
  });
  localStorage.setItem("tw_herpulse_skus_v2", JSON.stringify(SKUS));
  $("sku-dlg").close();
  renderStudioSkus();
  generateContentPlan();
}

function resetDefaultSkus() {
  SKUS = JSON.parse(JSON.stringify(DEFAULT_SKUS));
  localStorage.removeItem("tw_herpulse_skus_v2");
  openSkuEditor();
  renderStudioSkus();
}

/* ==================== Init ==================== */
async function init() {
  try {
    const dailyResponse = await fetch(`data/ifans_daily.json?t=${Date.now() >> 16}`);
    if (!dailyResponse.ok) throw new Error("日榜数据不可用");
    IFANS = await dailyResponse.json();
    renderDaily();
  } catch (err) {
    $("daily-status").textContent = `日榜暂时不可用：${err.message}`;
    $("daily-list").innerHTML = '<div class="daily-empty">请查看 iFans 源榜获取实时数据。</div>';
  }
  try {
    const res = await fetch(`data/latest.json?t=${Date.now() >> 16}`);
    if (!res.ok) throw new Error("读取 data/latest.json 失败");
    DATA = await res.json();

    $("hdr-time").textContent = (DATA.generated_at || "").slice(5, 16).replace("T", " ");
    $("hdr-scan").textContent = DATA.total_scanned || 0;
    const audit = DATA.link_audit_summary;
    const publisherCount = DATA.top15.flatMap(x => x.top_posts || []).filter(p => p.link_audit?.status === "ok" && p.link_audit?.source_type === "publisher").length;
    $("hdr-links").textContent = audit ? `${audit.status_counts?.ok || 0}/${audit.checked} 可打开 · ${publisherCount} 条直达发布方` : "未检查";

    renderMainChart();
    renderTrendCatChips();
    renderTrendList();
    renderPostsTab();
    renderStudioSkus();

    const topEmo = DATA.daily_emotions?.[0];
    if (topEmo) {
      $("st-topic").value = topEmo.name;
      $("st-context").value = `编辑预设选题方向，近期相关线索 ${topEmo.signal_count || 0} 条。内容方向：${topEmo.daily_focus}`;
      selectedEvidence = {label: "情绪选题库", kind: "editorial"};
      $("st-evidence").textContent = evidenceText(selectedEvidence);
      selectedSkuId = topEmo.best_skus?.[0] || "guchen";
      renderStudioSkus();
      generateContentPlan();
    }
  } catch (err) {
    $("trend-list").innerHTML = `<div class="card">数据加载失败：${esc(err.message)}。请先运行 <code>python3 scripts/fetch_trends.py</code>。</div>`;
  }
}

init();
