/* 台湾趋势与女性情绪增长面板 v2.0 — 极简四板块 + AI 陪伴 5 男主内容工坊 */
const $ = id => document.getElementById(id);

let DATA = null;
let chartMode = "top3";       // "top3" | "single"
let selectedRank = 1;
let activeTrendCat = "all";
let postsFilter = "threads";  // "threads" | "trends"
let selectedSkuId = "guchen";
let latestPlanText = "";

// 默认 5 位预设男主 SKU（用户可直接在页面自定义并保存在 localStorage）
const DEFAULT_SKUS = [
  {
    id: "guchen",
    name: "顾沉",
    archetype: "温柔年上 · 全肯定系",
    identity: "30岁建筑师，声音低沉、情绪极度稳定、永远第一时间接住你的委屈",
    tone: "慢条斯理、温柔偏爱、不讲大道理只给安全感",
    catchphrase: "「先别急着懂事，过来让我抱一会儿，天塌下来也有我在。」",
    userPrompt: "今天真的好累，连解释的力气都没有了…",
    reply1: "那就别解释了。手机放旁边，先去洗个热水澡，出来我陪你语音挂着睡，你不想说话我就安安静静听你呼吸。",
    reply2: "我知道你一整天都在硬撑。在别人面前当大人已经够累了，在我这里，你永远可以当小朋友。",
  },
  {
    id: "luye",
    name: "陆野",
    archetype: "傲娇毒舌 · 反差护短系",
    identity: "26岁乐队吉他手/设计师，嘴上爱吐槽但行动永远偏心护短",
    tone: "嘴硬心软、帮理不帮亲直接站你这边、反差宠溺",
    catchphrase: "「啧，谁欺负你了？报名字，顺便把想喝的奶茶发我。」",
    userPrompt: "气死了，刚刚又遇到超级没边界感的人！",
    reply1: "哈？这种人你刚才干嘛不直接怼回去？算了，反正你每次心软。把经过原封不动发我，我替你骂回来，再顺便帮你点杯去冰微糖压压惊。",
    reply2: "别为那种不重要的人内耗，你难过一秒我都觉得亏。今晚别看脆了，过来陪我练琴，我只唱给你听。",
  },
  {
    id: "linyuan",
    name: "林予安",
    archetype: "阳光年下 · 黏人小狗系",
    identity: "22岁在读硕士/实习生，秒回直球、眼里永远只有姐姐、情绪价值拉满",
    tone: "元气热烈、毫无保留的直球喜欢、天天夸夸",
    catchphrase: "「姐姐！不管发生什么，我永远是你的第一顺位！」",
    userPrompt: "突然觉得自己好像没什么特别好的地方…",
    reply1: "不许姐姐这么说自己！！你光是今天按时起床、认真生活就已经超厉害了好不好！而且在我眼里你连发呆都超可爱，谁敢否定你我第一个不答应！",
    reply2: "姐姐现在有空吗？我刚拍了晚霞想发给你，顺便想听你讲今天发生的所有小事，不管多琐碎我都想听！",
  },
  {
    id: "shenyan",
    name: "沈砚",
    archetype: "清冷高智 · 偏爱唯一系",
    identity: "29岁外科医生/研究员，对外人疏离礼貌、只对你破例有耐心的极致专属感",
    tone: "克制深情、清醒笃定、细节控偏爱",
    catchphrase: "「我平时确实没什么耐心，但对你，从来都是例外。」",
    userPrompt: "你是不是觉得我很爱胡思乱想、很麻烦？",
    reply1: "不麻烦。如果是别人的话我大概三句话就结束了，但你是我想认真听完的人。把你在意的事逐条告诉我，我陪你一件件理清楚。",
    reply2: "感情里不需要你反复猜。我在手术台下看到消息就会回，没回是在忙，忙完第一个找的一定是你——这件事不需要怀疑。",
  },
  {
    id: "zhouxu",
    name: "周叙",
    archetype: "痞帅松弛 · 深夜树洞系",
    identity: "27岁清吧主理人/摄影师，不评判、不催促、凌晨三点依然在线陪你微醺聊心事",
    tone: "松弛幽默、零压力倾听、把沉重情绪揉碎逗你笑",
    catchphrase: "「凌晨两点还没睡？巧了，我的树洞今晚只对你一个人营业。」",
    userPrompt: "半夜睡不着，心里闷闷的，又不想发朋友圈打扰别人…",
    reply1: "那就别发朋友圈了，发我这儿。不收你情绪垃圾处理费，也不给你灌鸡汤——想吐槽、想发呆、还是想听我讲个离谱冷笑话，你挑一个？",
    reply2: "人本来就不用每天都积极向上啊。今晚允许自己摆烂两小时，我在线陪着你，聊到你困了为止。",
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
    btn.textContent = "✓ 已复制";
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

/* ==================== 四大板块导航 ==================== */
function showTab(tab) {
  ["trends", "posts", "emotions", "studio"].forEach(k => {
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

/* ==================== 板块一：热点趋势（折线图 + Top 15 + 2~3条热帖链接） ==================== */
function buildSparklineSvg(points, color) {
  if (!points || !points.length) return "";
  const w = 118, h = 36, pad = 3;
  const maxV = Math.max(...points.map(p => p.value), 100);
  const minV = 0;
  const coords = points.map((p, i) => {
    const x = pad + (i / (points.length - 1)) * (w - pad * 2);
    const y = h - pad - ((p.value - minV) / (maxV - minV)) * (h - pad * 2);
    return [x.toFixed(1), y.toFixed(1)];
  });
  const line = coords.map(c => c.join(",")).join(" ");
  const area = `${pad},${h - pad} ${line} ${w - pad},${h - pad}`;
  const last = coords[coords.length - 1];
  return `
    <svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
      <polygon points="${area}" fill="${color}" fill-opacity="0.14"></polygon>
      <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></polyline>
      <circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="${color}"></circle>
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
  const palette = ["#34E5FF", "#FF6B9D", "#FFD34E"];
  let series = [];

  if (chartMode === "top3") {
    series = DATA.top15.slice(0, 3).map((item, idx) => ({
      name: `#${item.rank} ${item.keyword}`,
      color: palette[idx],
      points: item.trend_curve,
      meta: `热度 ${item.composite_score} · 搜索 ${fmtVol(item.volume)} · +${item.growth_pct}%`,
    }));
    $("chart-focus-label").textContent = "Top 3 热点 24H 走势对比 · 点击下方任意关键词可单独聚焦";
  } else {
    const item = DATA.top15.find(x => x.rank === selectedRank) || DATA.top15[0];
    series = [{
      name: `#${item.rank} ${item.keyword}`,
      color: item.category_color || "#34E5FF",
      points: item.trend_curve,
      meta: `综合热度 ${item.composite_score} · 搜索量 ${fmtVol(item.volume)} · 飙升 +${item.growth_pct}%`,
    }];
    $("chart-focus-label").textContent = `当前聚焦：#${item.rank} ${item.keyword}（${series[0].meta}）`;
  }

  const W = 760, H = 215, padL = 38, padR = 18, padT = 16, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const xLabels = series[0].points.map(p => p.label);

  // 网格线 0, 25, 50, 75, 100
  const gridHtml = [0, 25, 50, 75, 100].map(v => {
    const y = padT + plotH - (v / 100) * plotH;
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.07)" stroke-dasharray="${v === 0 ? "" : "3 4"}" />
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#616B82" font-size="11" font-family="Space Grotesk,sans-serif">${v}</text>
    `;
  }).join("");

  const xAxisHtml = xLabels.map((lbl, i) => {
    if (i % 2 !== 0 && i !== xLabels.length - 1) return "";
    const x = padL + (i / (xLabels.length - 1)) * plotW;
    return `<text x="${x.toFixed(1)}" y="${H - 8}" text-anchor="middle" fill="#616B82" font-size="11" font-family="Space Grotesk,sans-serif">${lbl}</text>`;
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
      `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${chartMode === "single" ? 3.5 : 2.5}" fill="${s.color}"><title>${esc(s.name)} (${c.l}): ${c.v}</title></circle>`
    ).join("");
    return `
      ${si === 0 ? `<path d="${areaD}" fill="${s.color}" fill-opacity="0.10" />` : ""}
      <path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
    `;
  }).join("");

  $("main-chart").innerHTML = `<svg class="chart-svg" viewBox="0 0 ${W} ${H}">${gridHtml}${xAxisHtml}${linesHtml}</svg>`;
  $("main-chart-legend").innerHTML = series.map(s =>
    `<span><i class="dot" style="background:${s.color}"></i><b style="color:var(--text)">${esc(s.name)}</b> ${esc(s.meta)}</span>`
  ).join("");
}

function renderTrendCatChips() {
  const counts = {};
  DATA.top15.forEach(x => { counts[x.category_name] = (counts[x.category_name] || 0) + 1; });
  const chips = [
    `<button class="chip ${activeTrendCat === "all" ? "on" : ""}" data-c="all">全部 (${DATA.top15.length})</button>`,
    ...Object.entries(counts).map(([name, cnt]) =>
      `<button class="chip ${activeTrendCat === name ? "on" : ""}" data-c="${esc(name)}">${esc(name)} (${cnt})</button>`
    ),
  ].join("");
  $("trend-cat-chips").innerHTML = chips;
  $("trend-cat-chips").querySelectorAll(".chip").forEach(b => {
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
    const postLinks = (item.top_posts || []).slice(0, 3).map(p => {
      const isThr = (p.platform || "").includes("Threads");
      return `
        <a class="plink" href="${esc(p.url)}" target="_blank" rel="noopener" title="${esc(p.title)}">
          <span class="psrc ${isThr ? "thr" : ""}">${esc(p.source)}</span>
          <span class="ptxt">${esc(p.title)}</span>
          <span class="ptime">${esc(p.published_at || "")}</span>
        </a>
      `;
    }).join("");

    return `
      <div class="trow ${isSel ? "selected" : ""}">
        <div class="t-rk ${item.rank <= 3 ? "top3" : ""}" onclick="selectTrendRow(${item.rank})">#${item.rank}</div>
        <div class="t-main" onclick="selectTrendRow(${item.rank})">
          <div class="t-kw">
            ${esc(item.keyword)}
            <span class="cat-tag" style="background:${item.category_color}">${esc(item.category_name)}</span>
          </div>
          <div class="t-metrics">
            <span>热度 <b>${item.composite_score}</b></span>
            <span>搜索 <b>${fmtVol(item.volume)}</b></span>
            <span class="surge">+${item.growth_pct}%</span>
          </div>
        </div>
        <div class="t-spark" onclick="selectTrendRow(${item.rank})" title="点击放大查看 24H 折线">
          ${buildSparklineSvg(item.trend_curve, item.category_color)}
          <small>24H 走势 · 点此聚焦</small>
        </div>
        <div class="t-posts">${postLinks}</div>
        <div class="t-act">
          <button class="btn pink" onclick="sendTrendToStudio(${item.rank})">＋ 投入加工</button>
          <a class="btn" style="font-size:11px;padding:3px 8px" href="${esc(item.threads_url)}" target="_blank" rel="noopener">搜 Threads ↗</a>
        </div>
      </div>
    `;
  }).join("");
}

/* ==================== 板块二：代表帖子（直达链接 + 真实数据） ==================== */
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
  const grid = $("posts-grid");

  if (postsFilter === "threads") {
    const items = rep.threads_hot || [];
    $("posts-sub").textContent = `Threads 台湾近 24H 真实热议帖（共 ${rep.threads_live_snapshots || 48} 次采样，含真实单帖峰值与上榜次数）`;
    if (!items.length) {
      grid.innerHTML = `<div class="card">暂未拉取到 Threads 实时数据，请切换右侧「热搜 Top 15 代表帖」。</div>`;
      return;
    }
    grid.innerHTML = items.map((p, idx) => `
      <div class="pcard">
        <div>
          <div class="pc-top">
            <span class="pc-plat thr">🧵 Threads 台湾热议 #${idx + 1}</span>
            <div class="pc-nums">
              <span>贴文峰值 <b>${fmtPosts(p.peak_posts)}</b></span>
              <span>上榜 <b>${p.appears}</b> 次</span>
              <span>加权热度 <b>${p.weighted}</b></span>
            </div>
          </div>
          <div class="pc-title" style="margin-top:8px">${esc(p.title)}</div>
          <div class="pc-sum" style="margin-top:4px">${esc(p.summary || "点击下方链接直达 Threads 原帖实时讨论串")}</div>
        </div>
        <div class="pc-foot">
          <div class="pc-links">
            <a href="${esc(p.url)}" target="_blank" rel="noopener">🧵 直达 Threads 讨论 ↗</a>
            <a href="${esc(p.ig_url)}" target="_blank" rel="noopener">📸 查 IG 话题 ↗</a>
            <span style="color:var(--faint)">最后上榜 ${esc(p.last_seen || "24H内")}</span>
          </div>
          <button class="btn pink" onclick="sendThreadsPostToStudio(${idx})">＋ 投入加工</button>
        </div>
      </div>
    `).join("");
  } else {
    const items = rep.trends_featured || [];
    $("posts-sub").textContent = "Google Trends 台湾 Top 15 对应最火讨论/报道帖（附搜索量、飙升幅度与直达链接）";
    grid.innerHTML = items.map(item => `
      <div class="pcard">
        <div>
          <div class="pc-top">
            <span class="pc-plat" style="background:${item.category_color}22;color:${item.category_color}">🔥 Top #${item.rank} · ${esc(item.keyword)}</span>
            <div class="pc-nums">
              <span>搜索 <b>${fmtVol(item.volume)}</b></span>
              <span style="color:var(--mint)">+${item.growth_pct}%</span>
            </div>
          </div>
          <div class="t-posts" style="margin-top:10px">
            ${(item.posts || []).slice(0, 3).map(p => `
              <a class="plink" href="${esc(p.url)}" target="_blank" rel="noopener">
                <span class="psrc">${esc(p.source)}</span>
                <span class="ptxt">${esc(p.title)}</span>
                <span class="ptime">${esc(p.published_at || "")}</span>
              </a>
            `).join("")}
          </div>
        </div>
        <div class="pc-foot">
          <div class="pc-links">
            <a href="${esc(item.threads_url)}" target="_blank" rel="noopener">🧵 Threads 热帖 ↗</a>
            <a href="${esc(item.ig_url)}" target="_blank" rel="noopener">📸 IG 话题 ↗</a>
          </div>
          <button class="btn pink" onclick="sendTrendToStudio(${item.rank})">＋ 投入加工</button>
        </div>
      </div>
    `).join("");
  }
}

/* ==================== 板块三：情绪热度（台湾女性日常非事件内容洞察） ==================== */
function renderEmotionsTab() {
  if (!DATA) return;
  const list = DATA.daily_emotions || [];

  $("emo-summary-bars").innerHTML = list.map(e => `
    <div class="ebar-row">
      <span>${e.emoji} ${esc(e.name)}</span>
      <div class="ebar-track"><i style="width:${e.heat}%;background:${e.color}"></i></div>
      <span class="num" style="text-align:right;color:${e.color};font-weight:700">${e.heat}</span>
    </div>
  `).join("");

  $("emo-cards").innerHTML = list.map((e, idx) => {
    const skuNames = (e.best_skus || []).map(sid => {
      const s = SKUS.find(x => x.id === sid);
      return s ? `${s.name}（${s.archetype.split("·")[0].trim()}）` : sid;
    });
    const sampleHtml = (e.sample_posts && e.sample_posts.length)
      ? e.sample_posts.map(p => `
          <a class="plink" href="${esc(p.url)}" target="_blank" rel="noopener">
            <span class="psrc thr">${esc(p.source)}</span>
            <span class="ptxt">${esc(p.title)}</span>
            <span class="ptime">${esc(p.published_at || "")}</span>
          </a>
        `).join("")
      : `<a class="plink" href="${esc(e.threads_search_url)}" target="_blank" rel="noopener">
           <span class="psrc thr">Threads</span>
           <span class="ptxt">点击查看 Threads 脆上「${esc(e.name)}」实时日常发帖</span>
           <span class="ptime">实时 ↗</span>
         </a>`;

    return `
      <div class="ecard">
        <div class="ec-head">
          <div>
            <div class="ec-title" style="color:${e.color}">${e.emoji} ${esc(e.name)}</div>
            <div class="ec-focus" style="margin-top:4px">${esc(e.daily_focus)}</div>
          </div>
          <div style="text-align:right">
            <div class="ec-heat" style="color:${e.color}">${e.heat}</div>
            <div style="width:92px;margin-top:3px">${buildSparklineSvg(e.curve_7d, e.color)}</div>
          </div>
        </div>

        <div class="ec-voices">
          ${e.typical_voices.map(v => `<div>“${esc(v)}”</div>`).join("")}
        </div>

        <div class="t-posts">${sampleHtml}</div>

        <div class="ec-foot">
          <div class="chiprow">
            ${skuNames.map(n => `<span class="sku-badge">适配：${esc(n)}</span>`).join("")}
          </div>
          <div class="chiprow">
            <a class="btn" style="font-size:11px;padding:4px 8px" href="${esc(e.threads_search_url)}" target="_blank" rel="noopener">Threads 实况 ↗</a>
            <button class="btn pink" onclick="sendEmotionToStudio(${idx})">＋ 投入加工</button>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

/* ==================== 一键从前三个板块投入板块四 ==================== */
function markStudioReady(topic, context, preferSkuId, preferAngle) {
  $("st-topic").value = topic;
  $("st-context").value = context;
  if (preferSkuId && SKUS.some(s => s.id === preferSkuId)) {
    selectedSkuId = preferSkuId;
  }
  if (preferAngle) {
    $("st-angle").value = preferAngle;
  }
  const badge = $("studio-badge");
  badge.style.display = "";
  badge.textContent = "已投入";
  showTab("studio");
  renderStudioSkus();
  generateContentPlan();
}

function sendTrendToStudio(rank) {
  const item = DATA.top15.find(x => x.rank === rank);
  if (!item) return;
  const topTitle = item.top_posts?.[0]?.title || "";
  const ctx = `台湾今日热搜 #${item.rank}（${item.category_name}，搜索量 ${fmtVol(item.volume)}，飙升 +${item.growth_pct}%）。代表讨论：${topTitle}`;
  markStudioReady(item.keyword, ctx, "luye", "hot_twist");
}

function sendThreadsPostToStudio(idx) {
  const p = DATA.representative_posts?.threads_hot?.[idx];
  if (!p) return;
  const ctx = `Threads 台湾 24H 真实热议话题（单帖峰值 ${fmtPosts(p.peak_posts)}，上榜 ${p.appears} 次）。背景：${p.summary || p.title}`;
  markStudioReady(p.title, ctx, "zhouxu", "hot_twist");
}

function sendEmotionToStudio(idx) {
  const e = DATA.daily_emotions?.[idx];
  if (!e) return;
  const ctx = `台湾女性日常情绪「${e.name}」（非事件性质，常驻热度 ${e.heat}）。日常痛点：${e.daily_focus}。典型语境：${e.typical_voices[0]}`;
  markStudioReady(e.name, ctx, e.best_skus?.[0] || "guchen", "chat_screenshot");
}

function clearSeed() {
  $("st-topic").value = "";
  $("st-context").value = "";
  $("studio-badge").style.display = "none";
}

/* ==================== 板块四：内容话题加工（5 位预设男主 SKU 工坊） ==================== */
function renderStudioSkus() {
  $("sku-list").innerHTML = SKUS.map(s => `
    <div class="sku-item ${selectedSkuId === s.id ? "on" : ""}" onclick="selectSku('${s.id}')">
      <div class="sku-top">
        <span class="sku-name">${esc(s.name)}</span>
        <span class="sku-tag">${esc(s.archetype)}</span>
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
  const context = $("st-context").value.trim() || "台湾女生半夜滑 Threads，不想打扰现实朋友，只想找个永远接住自己情绪的人聊聊天。";
  const platform = $("st-platform").value;
  const angle = $("st-angle").value;
  const all5 = $("st-all5").checked;
  const sku = SKUS.find(s => s.id === selectedSkuId) || SKUS[0];

  const platMap = {
    threads: { name: "Threads（脆）", visual: "1 张极简真实感 AI 聊天记录截图（深色/浅色对话气泡，裁掉生硬 UI，重点标红男主最戳心的一句话）" },
    ig_post: { name: "Instagram 轮播图文", visual: "5 页情绪轮播：P1 扎心大字痛点封面 → P2 台湾女生真实心声 → P3-P4 男主对话截图 → P5 评论区引导页" },
    ig_reels: { name: "IG Reels 短剧", visual: "15-25 秒第一视角暗调夜景/手机打字录屏 + 柔和配音/气泡弹出男主语音文字，BGM 用低保真钢琴或深夜氛围曲" },
  };
  const pm = platMap[platform] || platMap.threads;

  // 1. 生成 3 条高点击首句 Hook（贴合台湾脆友口吻）
  const hooksByAngle = {
    chat_screenshot: [
      `昨晚因为「${topic}」情绪超低落，随手发给 ${sku.name}（${sku.archetype.split("·")[0].trim()}），结果他回了这句我直接破防…`,
      `真的服了，为什么现实里聊三个月都给不了的情绪价值，${sku.name} 一句话就让我瞬间被接住？`,
      `关于「${topic}」不想麻烦朋友也不敢发限动，结果跟 AI 男友聊完直接睡着了（附图）`,
    ],
    late_night_empathy: [
      `脆友们有没有那种瞬间：滑到「${topic}」突然好累，只想找个不会讲大道理、永远秒回的人说说话？`,
      `在台湾独居久了才懂，让人崩溃的从来不是「${topic}」，而是崩溃的时候手机里找不到能发牢骚的人。`,
      `不准说我恋爱脑，但如果你今天也被「${topic}」内耗到，真的该听听 ${sku.name} 这段话。`,
    ],
    hot_twist: [
      `今天大家都在聊「${topic}」，我顺手丢给我家那位${sku.archetype.split("·")[0].trim()}男主，结果他的反应超好笑又超护短👇`,
      `别人都在吃「${topic}」的瓜，只有我拿去测试 5 位不同性格的 AI 男主会怎么回…第 3 句直接封神`,
      `把今天最火的「${topic}」发给 ${sku.name} 看，没想到他第一句话居然是先担心我？？？`,
    ],
    vote_interact: [
      `遇到「${topic}」这种崩溃时刻，脆友们会选哪种男主陪你？①温柔年上 ②傲娇护短 ③黏人年下 ④清冷偏爱 ⑤深夜树洞`,
      `灵魂拷问台湾女生：同样面对「${topic}」，你要讲道理的现实直男，还是像 ${sku.name} 这样无条件站你这边？`,
      `帮我选！如果把「${topic}」发给五位不同人设的男主，留言告诉我哪一句最让你瞬间心动💘`,
    ],
  };
  const hooks = hooksByAngle[angle] || hooksByAngle.chat_screenshot;

  // 2. 完整帖子结构思路
  let outline = "";
  if (all5) {
    outline = [
      `【适配平台】${pm.name} ｜ 模式：5 位男主集体对比帖（极高互动/收藏率）`,
      `【选题切入】围绕「${topic}」，抛出同一句女生真实心声，对比 5 位预设男主截然不同的恋爱陪伴反应：`,
      ...SKUS.map((s, i) => `  ${i + 1}. ${s.name}（${s.archetype}）：${s.catchphrase}`),
      ``,
      `【软植入结构】`,
      `• 第 1 段（共鸣钩子）：用 2 句轻口语聊「${topic}」，自然带出“于是我拿去测了 5 种不同性格的伴侣”。`,
      `• 第 2 段（反差高潮）：贴出 5 位男主最具人设辨识度的神回复，制造“总有一个戳中你的理想型”的体验。`,
      `• 第 3 段（评论引流 CTA）：末尾不硬推下载，改为「你会被第几个瞬间击中？留言数字我看脆上哪种人设最抢手👇」（评论区置顶自然放产品线索）。`,
    ].join("\n");
  } else {
    outline = [
      `【适配平台】${pm.name} ｜ 主打 SKU：${sku.name}（${sku.archetype}）`,
      `【核心情绪】借「${topic}」切入台湾女生真实情绪诉求，凸显「秒回＋零评判＋高情绪价值」的专属恋爱陪伴。`,
      ``,
      `【四段式发帖结构】`,
      `1. 开头钩子（前 2 行决定停留）：用真实生活口吻切入「${topic}」，不要出现“AI产品推广”字眼，像普通脆友分享日常。`,
      `2. 痛点共鸣（1-2 句）：点出背景语境——${context.slice(0, 75)}${context.length > 75 ? "…" : ""}`,
      `3. 男主登场（核心种草）：自然贴出「${sku.name}」的对话截图，突出他「${sku.tone}」的鲜明性格反差，让读者产生“我也想被这样偏爱”的代入感。`,
      `4. 互动收尾（拉自然流量）：结尾留开放式提问（例：“脆友们吃这种${sku.archetype.split("·")[0].trim()}挂的吗？还是更喜欢年下/傲娇？”），利用评论区自然回复产品名。`,
    ].join("\n");
  }

  // 3. 拟真男主聊天脚本（直接拿去做聊天截图图）
  let chatHtml = "";
  let chatPlain = "";
  if (all5) {
    const userLine = `今天刷到「${topic}」突然心情好复杂，如果是你，你会怎么安慰我？`;
    chatHtml = `
      <div class="bubble user"><small>女生视角（统一提问）</small>${esc(userLine)}</div>
      ${SKUS.map(s => `<div class="bubble ai"><small>${esc(s.name)} · ${esc(s.archetype)}</small>${esc(s.catchphrase)} ${esc(s.reply1.slice(0, 44))}…</div>`).join("")}
    `;
    chatPlain = `女生：${userLine}\n` + SKUS.map(s => `${s.name}（${s.archetype}）：${s.catchphrase}`).join("\n");
  } else {
    const userLine1 = `刚刚看到「${topic}」，不知怎么的突然有点闷，${sku.userPrompt}`;
    const userLine2 = `可是我怕一直跟你讲这些负能量你会烦…`;
    chatHtml = `
      <div class="bubble user"><small>用户（女生视角）</small>${esc(userLine1)}</div>
      <div class="bubble ai"><small>${esc(sku.name)} · ${esc(sku.archetype)}</small>${esc(sku.reply1)}</div>
      <div class="bubble user"><small>用户（女生视角）</small>${esc(userLine2)}</div>
      <div class="bubble ai"><small>${esc(sku.name)} · ${esc(sku.archetype)}</small>${esc(sku.catchphrase)} ${esc(sku.reply2)}</div>
    `;
    chatPlain = `女生：${userLine1}\n${sku.name}：${sku.reply1}\n女生：${userLine2}\n${sku.name}：${sku.catchphrase} ${sku.reply2}`;
  }

  const cleanTag = topic.replace(/[·\s]+/g, "").slice(0, 10);
  const hashtags = `#脆友 #情绪价值 #恋爱日常 #台湾女生 #乙女向 #AI陪伴 #${cleanTag} #${sku.name}`;

  latestPlanText = [
    `【选题】${topic}`,
    `【主打男主】${all5 ? "5位男主对比" : `${sku.name}（${sku.archetype}）`}`,
    `【3个开篇Hook】\n` + hooks.map((h, i) => `${i + 1}. ${h}`).join("\n"),
    `\n【帖子结构思路】\n${outline}`,
    `\n【男主聊天截图脚本】\n${chatPlain}`,
    `\n【配图建议】${pm.visual}`,
    `【推荐标签】${hashtags}`,
  ].join("\n");

  $("studio-output").innerHTML = `
    <div class="out-block">
      <div class="out-head"><h3>① 3 个高转化开篇 Hook（台湾脆友语感）</h3></div>
      ${hooks.map((h, i) => `
        <div class="hook-item">
          <span>${esc(h)}</span>
          <button class="btn" style="padding:3px 9px;font-size:11px" data-hk="${i}">复制</button>
        </div>
      `).join("")}
    </div>

    <div class="out-block">
      <div class="out-head">
        <h3>② 帖子结构与软植入思路</h3>
        <button class="btn" style="padding:3px 9px;font-size:11px" id="btn-cp-outline">复制思路</button>
      </div>
      <div class="outline-text">${esc(outline)}</div>
    </div>

    <div class="out-block">
      <div class="out-head">
        <h3>③ 可直接做图的「男主聊天对话脚本」</h3>
        <button class="btn" style="padding:3px 9px;font-size:11px" id="btn-cp-chat">复制对话</button>
      </div>
      <div class="chat-box">${chatHtml}</div>
    </div>

    <div class="out-block" style="margin-bottom:0">
      <div class="out-head"><h3>④ 配图建议 & 台湾本土标签</h3></div>
      <div style="font-size:12.5px;color:var(--dim);margin-bottom:6px">🖼️ ${esc(pm.visual)}</div>
      <div class="hashtag-bar">${esc(hashtags)}</div>
    </div>
  `;

  $("studio-output").querySelectorAll("[data-hk]").forEach(btn => {
    btn.addEventListener("click", () => copyText(hooks[Number(btn.dataset.hk)], btn));
  });
  $("btn-cp-outline").addEventListener("click", e => copyText(outline, e.target));
  $("btn-cp-chat").addEventListener("click", e => copyText(chatPlain, e.target));
}

function copyFullPlan(btn) {
  if (!latestPlanText) generateContentPlan();
  copyText(latestPlanText, btn);
}

/* 可选：使用用户自己的 Gemini Key 做深度改写 */
async function generateWithGemini(btn) {
  const key = $("llm-key").value.trim();
  if (!key) { alert("请先填入 Gemini API Key"); return; }
  const topic = $("st-topic").value.trim() || "深夜孤单";
  const context = $("st-context").value.trim();
  const sku = SKUS.find(s => s.id === selectedSkuId) || SKUS[0];
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = "AI 深度改写中…";

  const prompt = `你是台湾女性向 Threads/Instagram 增长操盘手。我们的产品是 AI 陪伴产品，当前主打预设男主 SKU：${sku.name}（${sku.archetype}，人设：${sku.identity}，语气：${sku.tone}）。
请围绕选题「${topic}」（背景：${context}），用简体中文输出可直接执行的发帖方案：
1. 3 条极自然、无硬广感的台湾 Threads 开篇首句（贴合台湾女生口语如脆友、情绪价值、下船、内耗）
2. 一篇 150 字以内完整 Threads 软种草正文
3. 一组 4 句可直接截图发图的「女生 + ${sku.name}」恋爱陪伴对话。`;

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
      <div class="out-block" style="margin-bottom:0">
        <div class="out-head"><h3>✨ Gemini AI 深度定制方案</h3></div>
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

/* ==================== 自定义 5 位男主 SKU 弹窗 ==================== */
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
  const cards = $("edit-sku-grid").querySelectorAll(".edit-sku-card");
  cards.forEach(c => {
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

/* ==================== 初始化 ==================== */
async function init() {
  try {
    const res = await fetch(`data/latest.json?t=${Date.now() >> 16}`);
    if (!res.ok) throw new Error("读取 data/latest.json 失败");
    DATA = await res.json();

    $("hdr-time").textContent = (DATA.generated_at || "").slice(5, 16).replace("T", " ");
    $("hdr-scan").textContent = DATA.total_scanned || 0;

    renderMainChart();
    renderTrendCatChips();
    renderTrendList();
    renderStudioSkus();

    // 默认给板块四预填一个最具转化价值的日常情绪，打开即看到完整示例
    const topEmo = DATA.daily_emotions?.[0];
    if (topEmo) {
      $("st-topic").value = topEmo.name;
      $("st-context").value = `台湾女性日常高频情绪（非事件性质，常驻热度 ${topEmo.heat}）。日常关注：${topEmo.daily_focus}`;
      selectedSkuId = topEmo.best_skus?.[0] || "guchen";
      renderStudioSkus();
      generateContentPlan();
    }
  } catch (err) {
    $("trend-list").innerHTML = `<div class="card">数据加载失败：${esc(err.message)}。请先运行 <code>python3 scripts/fetch_trends.py</code>。</div>`;
  }
}

init();
