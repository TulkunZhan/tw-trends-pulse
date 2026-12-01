# ✨ 台灣熱搜趨勢 × 女性情緒雷達 (`TW Trends × HerPulse`)

> 視覺與分析架構致敬 [Threads 熱門話題統計 (`tools.ccea.tw/threadscount`)](https://tools.ccea.tw/threadscount/)，串接 **[Google Trends 台灣](https://trends.google.com/trending?geo=TW&hl=zh-TW)**，每 **24 小時自動更新 Top 15 熱門關鍵詞**，完成 **6 大主題分類** 並重點打造 **10 大女性觀眾高共鳴情緒 Tag** 與創作者實戰選題工作台。

## 🚀 核心功能與優化亮點

1. **反向致敬 + 體驗升級的深色數據儀表板**
   - 保留 `threadscount` 經典深色質感 (`#0B0E14`)、層疊頁籤、流光主視覺 KV 卡、Top 15 無縫跑馬燈、Top 3 頒獎台、SVG 分類圓環圖、可排序榜單與 **一鍵下載熱榜分享圖 (PNG)**。
   - 新增即時關鍵詞搜尋、分類 / 情緒雙重篩選、**一鍵匯出 CSV**。
2. **高可靠零依賴雙源爬蟲 (`scripts/fetch_trends.py`)**
   - 直接解析 Google Trends 台灣即時趨勢完整資料集 (`180+` 筆，零外部 Python 套件依賴，純標準庫運作)，取綜合熱度 **Top 15**。
   - 整合 Google Trends Taiwan RSS 與 Google 新聞繁體台灣源，自動補齊最新新聞脈絡、關聯熱搜詞與連結。
   - 每日自動封存歷史快照至 `data/archive/YYYY-MM-DD.json`（滾動保存近 30 天），可在網頁直接回顧每日榜單。
3. **6 大主題分類 × 10 大女性觀眾情緒 Tag 雷達**
   - **6 大主題分類**：🎬 娛樂追星、🍰 美食生活、💰 理財職場、📰 社會時事、📱 科技數碼、🏅 運動休閒。
   - **10 大女性觀眾情緒 Tag**：
     | Emoji | 情緒 Tag | 核心受眾觸發點 |
     | :---: | :--- | :--- |
     | 💘 | **嗑糖心動** | 戀愛緋聞、明星夫妻、浪漫甜寵、婚訊懷孕、高顏值互動 |
     | 🔥 | **吃瓜解氣** | 翻車公審、外遇渣男八卦、反轉打臉、奧客爭議、網友炎上 |
     | ✨ | **質感儀式感** | 跨年活動、展覽市集、生活美學、季節限定、旅遊打卡 |
     | 🍰 | **療癒解饞** | 手搖聯名、排隊甜點、超商新品、話題美食、微醺舒壓 |
     | 💰 | **精打細算** | 省錢攻略、抽獎補助、福袋優惠、理財存股、荷包守護 |
     | 😤 | **職場共鳴** | 社畜厭世、通勤崩潰、低薪過勞、求學職場吐槽 |
     | 🛡️ | **安全感焦慮** | 工安意外、天災地震、治安警示、個資食安與健康提醒 |
     | 👑 | **獨立清醒** | 女性覺醒、婚姻清醒觀、拒絕內耗、大女主成長視角 |
     | 🥹 | **破防共情** | 暖心善舉、毛孩萌寵、懷舊青春回憶殺、溫柔親情瞬間 |
     | 🤩 | **追星入坑** | 演唱會搶票、韓劇台劇、偶像回歸、聯名周邊與爆款大作 |
4. **內建創作者爆文 Hook 工作台**
   - 點擊任一話題立即查看 **女性向內容切入視角** 與 **3 組不同風格的 Threads / IG 開頭 Hook**，並支援一鍵複製。
   - 可選配 AI 升級：在 GitHub Repo Settings → Secrets 加入 `GEMINI_API_KEY` 即可自動啟用 Gemini 語意精修（未設定時 100% 免費零成本運行內建繁中加權引擎）。

## ⏰ 每 24 小時全自動更新與免費託管

本專案內建 `.github/workflows/update-trends.yml`：
- **每天台灣時間早上 08:00 (`cron: '0 0 * * *'`)** 自動執行 `python3 scripts/fetch_trends.py`
- 自動提交最新 `data/latest.json`、`data/history.json` 與當日封存檔
- 自動同步部署到 **GitHub Pages**（只需在 GitHub Repo 的 **Settings → Pages → Source** 選擇 **GitHub Actions** 即可永久免費上線！）

## 💻 本機預覽

```bash
# 1. 抓取最新 Google Trends 台灣 Top 15 資料
python3 scripts/fetch_trends.py

# 2. 啟動本地靜態伺服器預覽
python3 -m http.server 8080
# 開啟瀏覽器訪問 http://localhost:8080
```
