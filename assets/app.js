/* TW Trends × HerPulse — 前端渲染與互動引擎 */
const $ = id => document.getElementById(id);

let DATA = null;
let HISTORY = null;
let activeCat = "all";
let activeEmo = "all";
let searchQuery = "";
let selectedEmoCard = "all";
let radarMode = "female";

const TR_MAP = {
  up: ["↑ 竄升", "up"],
  new: ["★ 新進榜", "new"],
  flat: ["→ 持平", "flat"],
};

function esc(s) {
  const d = document.createElement("div");
  d.textContent = s ?? "";
  return d.innerHTML;
}

function fmtVol(v) {
  if (v == null || v <= 0) return "—";
  if (v >= 10000) return (v / 10000).toLocaleString("zh-TW", { maximumFractionDigits: 1 }) + " 萬+";
  return v.toLocaleString("zh-TW") + "+";
}

function fmtTime(iso) {
  if (!iso) return "—";
  return iso.slice(0, 16).replace("T", " ");
}

function flamesStr(n) {
  return "🔥".repeat(Math.max(1, Math.min(5, n || 1)));
}

/* ---- 數字滾動與長條展開（沿用 threadscount 動畫手感） ---- */
function countUp(el, target, dec = 1, suf = "") {
  const dur = 900;
  const t0 = performance.now();
  (function step(now) {
    const p = Math.min((now - t0) / dur, 1);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = (target * e).toFixed(dec) + suf;
    if (p < 1) requestAnimationFrame(step);
  })(performance.now());
}

function runAnimations(root, delay = 120) {
  root.querySelectorAll("[data-count]").forEach((el, i) => {
    const dec = el.dataset.dec === undefined ? 1 : Number(el.dataset.dec);
    const suf = el.dataset.suffix || "";
    setTimeout(() => countUp(el, parseFloat(el.dataset.count) || 0, dec, suf), delay + 90 * i);
  });
  root.querySelectorAll("[data-w]").forEach((bar, i) => {
    setTimeout(() => { bar.style.width = bar.dataset.w + "%"; }, delay + 45 * i);
  });
}

/* ---- 頂部主頁籤切換 ---- */
function topShow(which) {
  ["overview", "emotions", "radar", "history"].forEach(k => {
    const el = $("top-" + k);
    if (el) el.style.display = k === which ? "" : "none";
  });
  document.querySelectorAll("#toptabs button[data-top]").forEach(b => {
    b.classList.toggle("on", b.dataset.top === which);
  });
  if (which === "radar") renderRadar();
  if (which === "emotions") renderEmotionsTab();
  if (which === "history") renderHistoryTab();
}

document.querySelectorAll("#toptabs button[data-top]").forEach(b => {
  b.addEventListener("click", () => topShow(b.dataset.top));
});

/* ---- 主表格排序（沿用 threadscount 排序邏輯） ---- */
function sortTable(th) {
  const tbl = th.closest("table");
  const tb = tbl.tBodies[0];
  const idx = Array.from(th.parentNode.children).indexOf(th);
  const dir = th.dataset.dir === "desc" ? "asc" : "desc";
  Array.from(th.parentNode.children).forEach(x => {
    delete x.dataset.dir;
    x.classList.remove("sorted");
  });
  th.dataset.dir = dir;
  th.classList.add("sorted");
  const rows = Array.from(tb.rows);
  rows.sort((a, b) => {
    const ca = a.cells[idx], cb = b.cells[idx];
    let r;
    if (ca.dataset.v !== undefined && cb.dataset.v !== undefined) {
      const x = parseFloat(ca.dataset.v), y = parseFloat(cb.dataset.v);
      r = (isNaN(x) ? -Infinity : x) - (isNaN(y) ? -Infinity : y);
    } else {
      const x = ca.dataset.s ?? ca.textContent, y = cb.dataset.s ?? cb.textContent;
      r = String(x).localeCompare(String(y), "zh-Hant");
    }
    return dir === "desc" ? -r : r;
  });
  rows.forEach((r, n) => {
    tb.appendChild(r);
    const c = r.cells[0];
    if (c && c.classList.contains("rank")) c.textContent = n + 1;
  });
}

document.addEventListener("click", e => {
  const th = e.target.closest("table.sortable thead th");
  if (th) sortTable(th);
});

/* ---- 一鍵複製文字 ---- */
function copyText(text, btn) {
  const done = () => {
    const old = btn.textContent;
    btn.textContent = "✓ 已複製";
    btn.classList.add("copied");
    setTimeout(() => {
      btn.textContent = old;
      btn.classList.remove("copied");
    }, 1500);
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
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); } catch (_) {}
  document.body.removeChild(ta);
  cb();
}

/* ---- 深度詳情彈窗（關聯詞 + 新聞 + 情緒 + 3 組爆文 Hook） ---- */
const dlg = $("dlg");
if (dlg) {
  dlg.addEventListener("click", e => {
    if (e.target === dlg) dlg.close();
  });
}

function openTopicModal(rank) {
  if (!DATA) return;
  const item = DATA.top15.find(x => x.rank === rank);
  if (!item) return;

  $("dlg-title").innerHTML = `#${item.rank} ${esc(item.keyword)} <span class="badge cat" style="background:${item.category_color};margin-left:6px">${item.category_emoji} ${esc(item.category_name)}</span>`;

  const emoHtml = item.emotions.map(em =>
    `<span class="emopill" style="border-color:${em.color}55;color:${em.color}">${em.emoji} ${esc(em.name)} · ${em.strength}%</span>`
  ).join("");

  const relHtml = item.related_queries.length
    ? item.related_queries.map(q =>
        `<a class="emopill" href="https://trends.google.com/trends/explore?geo=TW&q=${encodeURIComponent(q)}" target="_blank" rel="noopener">🔎 ${esc(q)}</a>`
      ).join("")
    : `<span class="faint" style="font-size:12.5px">暫無衍生關聯搜尋詞</span>`;

  const newsHtml = item.news.length
    ? `<ul class="dlg-news">${item.news.map(n =>
        `<li><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}<small>📰 ${esc(n.source || "新聞來源")}</small></a></li>`
      ).join("")}</ul>`
    : `<p class="faint" style="font-size:12.5px">目前無即時新聞條目，可直接點下方連結查看 Google Trends 或 Threads 即時討論。</p>`;

  const hooksHtml = item.hooks.map((h, i) => `
    <div class="hookrow">
      <span>${esc(h)}</span>
      <button class="copybtn" data-hook-idx="${i}">複製</button>
    </div>
  `).join("");

  $("dlg-body").innerHTML = `
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;font-size:12.5px;color:var(--dim)">
      <span>🔥 綜合評分 <b style="color:var(--gold)">${item.composite_score}</b></span>
      <span>💗 女性共鳴 <b style="color:#FF8FB7">${item.female_score}%</b></span>
      <span>📈 搜尋量 <b>${fmtVol(item.volume)}</b></span>
      <span>⚡ 飆升 <b style="color:var(--mint)">+${item.growth_pct}%</b></span>
    </div>

    <div class="dlg-sect">
      <div class="dlg-lbl">命中的女性觀眾情緒 Tag</div>
      <div class="dlg-tags">${emoHtml}</div>
    </div>

    <div class="dlg-sect">
      <div class="dlg-lbl">女性受眾切入視角建議</div>
      <div class="ic-angle">${esc(item.content_angle)}</div>
    </div>

    <div class="dlg-sect">
      <div class="dlg-lbl">可直接貼上 Threads / IG 的爆文開頭 Hook</div>
      <div class="hooklist" id="dlg-hooks">${hooksHtml}</div>
    </div>

    <div class="dlg-sect">
      <div class="dlg-lbl">關聯熱搜詞（點擊看 Google Trends）</div>
      <div class="dlg-tags">${relHtml}</div>
    </div>

    <div class="dlg-sect">
      <div class="dlg-lbl">最新台灣新聞脈絡</div>
      ${newsHtml}
    </div>

    <div class="dlg-links">
      <a href="${esc(item.trends_url)}" target="_blank" rel="noopener">📊 開啟 Google Trends 走勢</a>
      <a href="${esc(item.threads_search_url)}" target="_blank" rel="noopener">🧵 去 Threads 搜尋討論</a>
    </div>
  `;

  $("dlg-hooks").querySelectorAll(".copybtn").forEach(btn => {
    const idx = Number(btn.dataset.hookIdx);
    btn.addEventListener("click", () => copyText(item.hooks[idx], btn));
  });

  dlg.showModal();
}

/* ---- 下載熱榜分享圖 (致敬 threadscount 的 Safari 安全處理) ---- */
function shot(sel, btn) {
  const el = document.querySelector(sel);
  if (!el || !window.html2canvas) {
    alert("截圖元件尚未載入，請稍候再試。");
    return;
  }
  const label = btn ? btn.textContent : "";
  if (btn) { btn.disabled = true; btn.textContent = "產生中…"; }
  const done = () => { if (btn) { btn.disabled = false; btn.textContent = label; } };
  const fname = `tw-trends-herpulse-${DATA ? DATA.date : "today"}`;

  window.html2canvas(el, {
    backgroundColor: "#0B0E14",
    scale: 2,
    useCORS: true,
    onclone: doc => {
      doc.querySelectorAll("script,.grain,svg,.blob").forEach(n => n.remove());
      doc.querySelectorAll("[data-count]").forEach(n => {
        const dec = n.dataset.dec === undefined ? 1 : Number(n.dataset.dec);
        n.textContent = parseFloat(n.dataset.count).toFixed(dec) + (n.dataset.suffix || "");
      });
      const kv = doc.querySelector(".kv");
      if (kv) {
        kv.style.background =
          "radial-gradient(760px 420px at 80% 6%,rgba(122,61,255,.55),transparent 62%)," +
          "radial-gradient(620px 420px at 6% 94%,rgba(255,94,156,.45),transparent 60%)," +
          "radial-gradient(520px 360px at 52% 58%,rgba(61,220,151,.28),transparent 60%),#0C1017";
      }
      doc.querySelectorAll(".accent").forEach(n => {
        n.style.background = "none";
        n.style.webkitTextFillColor = "#FFD34E";
        n.style.color = "#FFD34E";
      });
    },
  }).then(cv => {
    const save = url => {
      const a = document.createElement("a");
      a.download = fname + ".png";
      a.href = url;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      done();
    };
    if (cv.toBlob) {
      cv.toBlob(b => {
        if (!b) return save(cv.toDataURL("image/png"));
        const u = URL.createObjectURL(b);
        save(u);
        setTimeout(() => URL.revokeObjectURL(u), 3000);
      }, "image/png");
    } else {
      save(cv.toDataURL("image/png"));
    }
  }).catch(err => {
    done();
    alert("產生圖片失敗：" + (err && err.message ? err.message : err));
  });
}

/* ---- 匯出 CSV ---- */
function exportCSV() {
  if (!DATA) return;
  const headers = ["排名", "關鍵詞", "主題分類", "綜合評分", "女性共鳴%", "搜尋量", "飆升%", "女性情緒Tag", "內容切入建議", "新聞摘要"];
  const rows = DATA.top15.map(x => [
    x.rank,
    x.keyword,
    x.category_name,
    x.composite_score,
    x.female_score,
    x.volume,
    x.growth_pct,
    x.emotions.map(e => e.name).join(" / "),
    x.content_angle,
    x.summary,
  ]);
  const csvCell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = "\uFEFF" + [headers, ...rows].map(r => r.map(csvCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tw-trends-top15-${DATA.date}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ---- 渲染 Tab 1: 今日 Top 15 總榜 ---- */
function renderOverview() {
  const d = DATA;
  const top15 = d.top15;
  const first = top15[0];

  $("hdr-updated").textContent = `更新：${fmtTime(d.generated_at)}`;
  $("kv-refresh").textContent = `下次自動更新 ${d.next_update_hint.slice(5, 16)}`;
  $("kv-date").textContent = `📅 ${d.date} 台灣熱搜日報 · 已掃描 ${d.source.total_scanned} 筆趨勢詞${d.source.ai_enriched ? " · ✨ AI 語意精修" : ""}`;

  // #1 Spotlight
  if (first) {
    $("spot-topic").textContent = first.keyword;
    $("spot-score").dataset.count = first.composite_score;
    $("spot-tags").innerHTML = `
      <span class="badge cat" style="background:${first.category_color}">${first.category_emoji} ${esc(first.category_name)}</span>
      <span class="badge emo">${first.emotions[0].emoji} ${esc(first.emotions[0].name)} · 女性共鳴 ${first.female_score}%</span>
      <span class="badge hot">🔥 搜尋 ${fmtVol(first.volume)} · 飆升 +${first.growth_pct}%</span>
    `;
  }

  // Marquee Ticker (複製兩份達到無縫無限循環)
  const tickerHtml = top15.map(x =>
    `<span class="ticker-item"><span class="rk">#${x.rank}</span>${x.emotions[0].emoji}<span class="nm">${esc(x.keyword)}</span></span>`
  ).join("");
  $("ticker-track").innerHTML = tickerHtml + tickerHtml;

  // KPI 迷你儀表條
  const m = d.summary_metrics;
  $("kpigrid").innerHTML = `
    <div class="kpicard">
      <div class="kl">Top 15 總搜尋熱度</div>
      <div class="kv2" style="color:var(--gold)">${fmtVol(m.total_volume)}</div>
      <div class="ks">Google Trends 台灣 24H</div>
    </div>
    <div class="kpicard">
      <div class="kl">今日最夯女性情緒</div>
      <div class="kv2" style="color:#FF8FB7">${esc(m.top_emotion)}</div>
      <div class="ks">10 大情緒雷達榜首</div>
    </div>
    <div class="kpicard">
      <div class="kl">平均女性共鳴指數</div>
      <div class="kv2" style="color:var(--violet)">${m.avg_female_score}%</div>
      <div class="ks">跨娛樂/生活/情感維度</div>
    </div>
    <div class="kpicard">
      <div class="kl">最大宗主題分類</div>
      <div class="kv2" style="color:var(--live)">${esc(m.top_category)}</div>
      <div class="ks">6 大分類動態佔比</div>
    </div>
  `;

  // Top 3 頒獎台（左2、中1、右3）
  const order = [top15[1], top15[0], top15[2]].filter(Boolean);
  const medals = { 1: ["first", "var(--gold)"], 2: ["second", "var(--silver)"], 3: ["third", "var(--bronze)"] };
  const maxScore = top15[0]?.composite_score || 100;
  $("podium").innerHTML = order.map(t => {
    const [cls, col] = medals[t.rank] || ["third", "var(--bronze)"];
    const w = Math.round((t.composite_score / maxScore) * 100);
    return `
      <div class="pcard ${cls}" onclick="openTopicModal(${t.rank})">
        <div class="halo" style="--halo:${col}"></div>
        <div class="medal" style="background:${col}">${t.rank}</div>
        <div class="flames">${flamesStr(t.flames)}</div>
        <div class="p-topic">${esc(t.keyword)}</div>
        <div class="p-cat"><span class="dot" style="background:${t.category_color}"></span>${esc(t.category_name)}</div>
        <div class="p-emo">${t.emotions.slice(0, 2).map(e =>
          `<span class="emopill" style="color:${e.color};border-color:${e.color}44">${e.emoji} ${esc(e.name)}</span>`
        ).join("")}</div>
        <div class="p-heat" style="color:${t.category_color}"><span data-count="${t.composite_score}" data-dec="1">0</span></div>
        <div class="p-mlbl">綜合評分 · 女性共鳴 ${t.female_score}%</div>
        <div class="p-sub">搜尋 ${fmtVol(t.volume)} · 飆升 +${t.growth_pct}%</div>
        <div class="p-bar"><i data-w="${w}" style="background:${t.category_color}"></i></div>
      </div>
    `;
  }).join("");

  // SVG 圓環圖（6 大主題分類）
  renderCategoryPie(d.categories, top15.length);

  // 女性情緒 Top 5 條形預覽
  const topEmos = [...d.emotion_tags].sort((a, b) => b.count - a.count || b.avg_female_score - a.avg_female_score).slice(0, 5);
  const maxCnt = Math.max(...topEmos.map(e => e.count), 1);
  $("emo-bars").innerHTML = `
    <div class="emobars-title">
      <span>💗 今日最熱女性情緒 Top 5</span>
      <a href="javascript:void(0)" onclick="topShow('emotions')" style="font-size:12px">查看全部 10 個 →</a>
    </div>
    ${topEmos.map(e => {
      const pct = Math.round((e.count / maxCnt) * 100);
      return `
        <div class="eb-row">
          <span>${e.emoji} ${esc(e.name)}</span>
          <div class="eb-bar"><i data-w="${pct}" style="background:${e.color}"></i></div>
          <span class="num" style="text-align:right;color:var(--dim)">${e.count} 則</span>
        </div>
      `;
    }).join("")}
  `;

  // 篩選 Chips
  renderFilterChips();
  renderMainTable();
  runAnimations($("top-overview"), 140);
}

function renderCategoryPie(cats, total) {
  const r = 64;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const circles = cats.map(c => {
    const seg = (c.count / total) * circ;
    const html = `<circle cx="80" cy="80" r="${r}" fill="none" stroke="${c.color}" stroke-width="28" stroke-dasharray="${seg.toFixed(2)} ${(circ - seg).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"><title>${esc(c.name)} 共 ${c.count} 則 (${c.pct}%)</title></circle>`;
    offset += seg;
    return html;
  }).join("");

  const legend = cats.map(c => `
    <div class="lg">
      <span class="dot" style="background:${c.color}"></span>
      <b>${c.emoji} ${esc(c.name)}</b>
      <span class="lgv">${c.count} 則 <span class="faint">·</span> ${c.pct}%</span>
    </div>
  `).join("");

  $("cat-pie").innerHTML = `
    <svg class="pie" viewBox="0 0 160 160" role="img" aria-label="Top 15 主題分類佔比">
      <g transform="rotate(-90 80 80)">${circles}</g>
      <text x="80" y="76" text-anchor="middle" class="pien">${total}</text>
      <text x="80" y="95" text-anchor="middle" class="piel">主題佔比</text>
    </svg>
    <div class="pielegend">${legend}</div>
  `;
}

function renderFilterChips() {
  const catHtml = [
    `<button class="chip ${activeCat === "all" ? "on" : ""}" data-cat="all">全部分類</button>`,
    ...DATA.categories.map(c =>
      `<button class="chip ${activeCat === c.id ? "on" : ""}" data-cat="${c.id}"><span class="dot" style="background:${c.color}"></span>${esc(c.name)} (${c.count})</button>`
    ),
  ].join("");
  $("cat-chips").innerHTML = catHtml;
  $("cat-chips").querySelectorAll(".chip").forEach(btn => {
    btn.addEventListener("click", () => {
      activeCat = btn.dataset.cat;
      renderFilterChips();
      renderMainTable();
    });
  });

  const emoHtml = [
    `<button class="chip emo-chip ${activeEmo === "all" ? "on" : ""}" data-emo="all">💗 全部 10 種情緒</button>`,
    ...DATA.emotion_tags.map(e =>
      `<button class="chip emo-chip ${activeEmo === e.id ? "on" : ""}" data-emo="${e.id}">${e.emoji} ${esc(e.name)} ${e.count > 0 ? `(${e.count})` : ""}</button>`
    ),
  ].join("");
  $("emo-chips").innerHTML = emoHtml;
  $("emo-chips").querySelectorAll(".chip").forEach(btn => {
    btn.addEventListener("click", () => {
      activeEmo = btn.dataset.emo;
      renderFilterChips();
      renderMainTable();
    });
  });
}

$("search-input").addEventListener("input", e => {
  searchQuery = e.target.value.trim().toLowerCase();
  renderMainTable();
});

function renderMainTable() {
  const maxScore = DATA.top15[0]?.composite_score || 100;
  const rows = DATA.top15.filter(x => {
    if (activeCat !== "all" && x.category_id !== activeCat) return false;
    if (activeEmo !== "all" && !x.emotions.some(e => e.id === activeEmo)) return false;
    if (searchQuery) {
      const hay = [x.keyword, x.summary, ...x.related_queries, ...x.emotions.map(e => e.name)].join(" ").toLowerCase();
      if (!hay.includes(searchQuery)) return false;
    }
    return true;
  });

  if (!rows.length) {
    $("main-tbody").innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--dim);padding:28px">沒有符合條件的關鍵詞，試著清除篩選條件。</td></tr>`;
    return;
  }

  $("main-tbody").innerHTML = rows.map(t => {
    const tr = TR_MAP[t.trend] || TR_MAP.flat;
    const w = Math.round((t.composite_score / maxScore) * 100);
    const emoPills = t.emotions.slice(0, 2).map(e =>
      `<span class="emopill" style="color:${e.color};border-color:${e.color}44">${e.emoji} ${esc(e.name)}</span>`
    ).join("");
    return `
      <tr>
        <td class="num rank" data-v="${t.rank}">${t.rank}</td>
        <td class="clickable" data-s="${esc(t.keyword)}" onclick="openTopicModal(${t.rank})">
          <div class="t-name">
            ${esc(t.keyword)}
            <span class="trend ${tr[1]}">${tr[0]}</span>
            ${t.related_queries.length ? `<span class="badge mini">${t.related_queries.length} 關聯詞</span>` : ""}
          </div>
          <div class="t-meta">
            <span class="dot" style="background:${t.category_color}"></span>${esc(t.category_name)}
            ${emoPills}
          </div>
          <div class="t-sum">${esc(t.summary)}</div>
          <span class="mob">女性共鳴 ${t.female_score}% · 搜尋 ${fmtVol(t.volume)} · 飆升 +${t.growth_pct}%</span>
        </td>
        <td class="num hcell" data-v="${t.composite_score}">
          <div class="hv" style="color:${t.category_color}">${t.composite_score.toFixed(1)}</div>
          <div class="bar"><i data-w="${w}" style="background:${t.category_color}"></i></div>
        </td>
        <td class="num" data-v="${t.female_score}">
          <span class="fscore">💗 ${t.female_score}%</span>
        </td>
        <td class="num" data-v="${t.volume}">${fmtVol(t.volume)}</td>
        <td class="num" data-v="${t.growth_pct}" style="color:var(--mint)">+${t.growth_pct}%</td>
      </tr>
    `;
  }).join("");

  $("main-tbody").querySelectorAll("[data-w]").forEach((b, i) => {
    setTimeout(() => { b.style.width = b.dataset.w + "%"; }, 60 + 25 * i);
  });
}

/* ---- 渲染 Tab 2: 10 大女性情緒 Tag 雷達 ---- */
function renderEmotionsTab() {
  const tags = DATA.emotion_tags;
  $("emo-grid").innerHTML = tags.map(t => {
    const isOn = selectedEmoCard === t.id;
    const sample = t.topics.length ? t.topics.slice(0, 2).map(x => x.keyword).join("、") : "今日暫無直接命中";
    return `
      <div class="ecard ${isOn ? "on" : ""}" style="--ecolor:${t.color}" onclick="toggleEmoCard('${t.id}')">
        <div>
          <div class="ec-top">
            <span class="ec-ico">${t.emoji}</span>
            <span class="ec-cnt ${t.count === 0 ? "zero" : ""}">${t.count} 則</span>
          </div>
          <div class="ec-name" style="color:${t.color}">${esc(t.name)}</div>
          <div class="ec-desc">${esc(t.desc)}</div>
        </div>
        <div>
          <div class="ec-bar"><i style="width:${t.audience_appeal}%;background:${t.color}"></i></div>
          <div class="ec-foot">🔥 ${esc(sample)}</div>
        </div>
      </div>
    `;
  }).join("");

  let filtered = [...DATA.top15].sort((a, b) => b.female_score - a.female_score);
  if (selectedEmoCard !== "all") {
    const meta = tags.find(x => x.id === selectedEmoCard);
    filtered = filtered.filter(x => x.emotions.some(e => e.id === selectedEmoCard));
    $("emo-filter-title").innerHTML = `${meta.emoji} 「${esc(meta.name)}」命中話題 (${filtered.length} 則) <button class="shotbtn" style="margin-left:auto" onclick="toggleEmoCard('all')">顯示全部 15 則</button>`;
    $("emo-filter-note").textContent = `情緒定位：${meta.desc} ｜ 推薦切角語氣：${meta.hook_style}`;
  } else {
    $("emo-filter-title").innerHTML = `💡 全部女性向選題靈感庫 <span class="mut">依女性共鳴度高到低排序</span>`;
    $("emo-filter-note").textContent = "點擊上方任一情緒卡片可精準過濾；每則皆附 3 組可直接貼上 Threads 的爆文開頭 Hook";
  }

  if (!filtered.length) {
    $("idea-list").innerHTML = `<div class="ideacard" style="text-align:center;color:var(--dim)">今日 Google Trends Top 15 暫無直接命中此情緒的話題，可改看其他高熱度情緒 Tag 或點擊「顯示全部 15 則」。</div>`;
    return;
  }

  $("idea-list").innerHTML = filtered.map(item => `
    <div class="ideacard">
      <div class="ic-head">
        <div>
          <div class="ic-title">
            <span style="color:var(--gold);font-family:var(--num)">#${item.rank}</span>
            <a href="javascript:void(0)" onclick="openTopicModal(${item.rank})" style="color:var(--text)">${esc(item.keyword)}</a>
            <span class="badge cat" style="background:${item.category_color}">${item.category_emoji} ${esc(item.category_name)}</span>
            ${item.emotions.map(e => `<span class="emopill" style="color:${e.color};border-color:${e.color}44">${e.emoji} ${esc(e.name)}</span>`).join("")}
          </div>
          <div class="t-meta" style="margin-top:5px">📰 ${esc(item.summary)}</div>
        </div>
        <div style="text-align:right">
          <div class="fscore" style="font-size:16px">💗 女性共鳴 ${item.female_score}%</div>
          <div class="faint" style="font-size:11.5px">搜尋 ${fmtVol(item.volume)} · +${item.growth_pct}%</div>
        </div>
      </div>
      <div class="ic-angle">🎯 <b>創作者切角：</b>${esc(item.content_angle)}</div>
      <div class="hooklist">
        ${item.hooks.map((h, idx) => `
          <div class="hookrow">
            <span>${esc(h)}</span>
            <button class="copybtn" onclick="copyHookByRank(${item.rank}, ${idx}, this)">複製開頭</button>
          </div>
        `).join("")}
      </div>
    </div>
  `).join("");
}

function toggleEmoCard(id) {
  selectedEmoCard = selectedEmoCard === id ? "all" : id;
  renderEmotionsTab();
}

function copyHookByRank(rank, idx, btn) {
  const item = DATA.top15.find(x => x.rank === rank);
  if (item && item.hooks[idx]) copyText(item.hooks[idx], btn);
}

/* ---- 渲染 Tab 3: 飆升與分類雷達 ---- */
document.querySelectorAll("#rtabs button").forEach(b => {
  b.addEventListener("click", () => {
    radarMode = b.dataset.r;
    document.querySelectorAll("#rtabs button").forEach(x => x.classList.toggle("on", x.dataset.r === radarMode));
    renderRadar();
  });
});

function renderRadar() {
  $("radar-upd").textContent = fmtTime(DATA.generated_at);
  $("radar-scanned").textContent = DATA.source.total_scanned;

  const list = [...DATA.top15];
  let title = "", note = "", colLbl = "", getVal, fmtVal, barColor = "var(--live)";

  if (radarMode === "female") {
    list.sort((a, b) => b.female_score - a.female_score || b.composite_score - a.composite_score);
    title = "💗 女性最感興趣 Top 3";
    note = "依「女性共鳴指數」排序——優先挑選最容易在女性受眾社群引發留言、轉發與收藏的話題";
    colLbl = "女性共鳴";
    getVal = x => x.female_score;
    fmtVal = v => v + "%";
    barColor = "#FF6B9D";
  } else if (radarMode === "surge") {
    list.sort((a, b) => b.growth_pct - a.growth_pct || b.volume - a.volume);
    title = "💥 瞬間飆升 Top 3";
    note = "依 Google Trends 成長率 (%) 排序——搶先抓出剛起飛的破圈流量話題";
    colLbl = "飆升幅度";
    getVal = x => x.growth_pct;
    fmtVal = v => "+" + v + "%";
    barColor = "#3DDC97";
  } else {
    list.sort((a, b) => b.volume - a.volume || b.composite_score - a.composite_score);
    title = "📣 總搜尋量 Top 3";
    note = "依 Google Trends 搜尋量排序——代表全台灣當下最大眾、最破圈的國民話題";
    colLbl = "搜尋量";
    getVal = x => x.volume;
    fmtVal = v => fmtVol(v);
    barColor = "#FFD34E";
  }

  $("radar-h2").textContent = title;
  $("radar-meta").textContent = note;
  $("radar-col-metric").textContent = colLbl;

  const mx = Math.max(...list.map(getVal), 1);
  $("radar-movers").innerHTML = list.slice(0, 3).map((t, i) => {
    const tr = TR_MAP[t.trend] || TR_MAP.flat;
    const val = getVal(t);
    const w = Math.round((val / mx) * 100);
    return `
      <div class="mv" onclick="openTopicModal(${t.rank})">
        <div class="mv-top">
          <span class="mv-rk" style="color:${barColor}">#${i + 1}</span>
          <span class="trend ${tr[1]}">${tr[0]}</span>
        </div>
        <div class="mv-topic">${esc(t.keyword)}</div>
        <div class="mv-cat">${t.category_emoji} ${esc(t.category_name)} · ${t.emotions[0].emoji} ${esc(t.emotions[0].name)}</div>
        <div class="mv-heat" style="color:${barColor}">${fmtVal(val)}</div>
        <div class="mv-bar"><i data-w="${w}" style="background:${barColor}"></i></div>
        <div class="mv-ago">📰 ${esc(t.summary.slice(0, 36))}${t.summary.length > 36 ? "…" : ""}</div>
      </div>
    `;
  }).join("");

  $("radar-tbody").innerHTML = list.map((t, i) => {
    const val = getVal(t);
    const w = Math.round((val / mx) * 100);
    return `
      <tr>
        <td class="num rank" data-v="${i + 1}">${i + 1}</td>
        <td class="clickable" data-s="${esc(t.keyword)}" onclick="openTopicModal(${t.rank})">
          <div class="t-name">${esc(t.keyword)}</div>
          <div class="t-meta"><span class="dot" style="background:${t.category_color}"></span>${esc(t.category_name)} · ${t.emotions[0].emoji} ${esc(t.emotions[0].name)}</div>
        </td>
        <td class="num hcell" data-v="${val}">
          <div class="hv" style="color:${barColor}">${fmtVal(val)}</div>
          <div class="bar"><i data-w="${w}" style="background:${barColor}"></i></div>
        </td>
        <td class="num" data-v="${t.composite_score}">${t.composite_score.toFixed(1)}</td>
        <td class="num" data-v="${t.volume}">${fmtVol(t.volume)}</td>
        <td class="num" data-v="${t.growth_pct}" style="color:var(--mint)">+${t.growth_pct}%</td>
      </tr>
    `;
  }).join("");

  runAnimations($("top-radar"), 90);
}

/* ---- 渲染 Tab 4: 歷史日誌 ---- */
async function renderHistoryTab() {
  const bar = $("hist-bar");
  const prev = $("hist-preview");
  if (!HISTORY || !HISTORY.archive_index || !HISTORY.archive_index.length) {
    bar.innerHTML = `<span class="mut">尚無歷史封存資料。</span>`;
    return;
  }
  bar.innerHTML = HISTORY.archive_index.map((entry, idx) =>
    `<button class="chip ${idx === 0 ? "on" : ""}" data-file="${esc(entry.file)}" data-date="${esc(entry.date)}">📅 ${esc(entry.date)}</button>`
  ).join("");

  bar.querySelectorAll(".chip").forEach(btn => {
    btn.addEventListener("click", () => {
      bar.querySelectorAll(".chip").forEach(x => x.classList.remove("on"));
      btn.classList.add("on");
      loadArchiveSnapshot(btn.dataset.file);
    });
  });

  loadArchiveSnapshot(HISTORY.archive_index[0].file);
}

async function loadArchiveSnapshot(file) {
  const prev = $("hist-preview");
  prev.innerHTML = `<p class="mut">載入封存快照中…</p>`;
  try {
    const r = await fetch(`${file}?t=${Date.now() >> 18}`);
    if (!r.ok) throw new Error(r.status);
    const snap = await r.json();
    prev.innerHTML = `
      <div class="note" style="margin-top:8px">
        <b>📅 ${esc(snap.date)} 快照摘要</b> · 更新時間 ${fmtTime(snap.generated_at)} ·
        Top #1：<b>${esc(snap.top15[0]?.keyword || "—")}</b> ·
        最熱女性情緒：<b>${esc(snap.summary_metrics?.top_emotion || "—")}</b> ·
        平均女性共鳴：<b>${snap.summary_metrics?.avg_female_score || 0}%</b>
      </div>
      <div class="tbl">
        <table>
          <thead><tr><th class="num">#</th><th>關鍵詞</th><th>主題分類</th><th>女性情緒 Tag</th><th class="num">綜合評分</th><th class="num">女性共鳴</th></tr></thead>
          <tbody>
            ${snap.top15.map(x => `
              <tr>
                <td class="num rank">${x.rank}</td>
                <td><b>${esc(x.keyword)}</b></td>
                <td><span class="dot" style="background:${x.category_color}"></span> ${esc(x.category_name)}</td>
                <td>${x.emotions.slice(0, 2).map(e => `${e.emoji} ${esc(e.name)}`).join(" · ")}</td>
                <td class="num">${x.composite_score.toFixed(1)}</td>
                <td class="num" style="color:#FF8FB7">${x.female_score}%</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  } catch (e) {
    prev.innerHTML = `<p class="mut">無法載入封存檔案（${esc(e.message)}）。</p>`;
  }
}

/* ---- 啟動載入 ---- */
async function init() {
  try {
    const bust = Date.now() >> 18;
    const [latestRes, histRes] = await Promise.all([
      fetch(`data/latest.json?t=${bust}`),
      fetch(`data/history.json?t=${bust}`).catch(() => null),
    ]);
    if (!latestRes.ok) throw new Error("無法讀取 data/latest.json");
    DATA = await latestRes.json();
    if (histRes && histRes.ok) HISTORY = await histRes.json();
    renderOverview();
  } catch (err) {
    $("kv-date").textContent = "⚠️ 資料載入失敗";
    $("spot-topic").textContent = "請先執行 scripts/fetch_trends.py 或透過本地伺服器開啟";
    console.error(err);
  }
}

init();
