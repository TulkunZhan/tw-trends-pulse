# 情绪增长工作台 · 台湾趋势与女性情绪增长面板 (v3.0 Apple Design)

> 遵循 [dickwu/apple-design-skill](https://github.com/dickwu/apple-design-skill)（Apple Human Interface Guidelines）重新设计，面向 **AI 陪伴产品（5 位预设男主恋爱与陪伴体验）** 的极简四板块增长工作台。每 24 小时通过 GitHub Actions 自动更新，零成本部署至 GitHub Pages。

## 设计与产品架构

- **Apple Design System（v3.0）**：自动适配系统浅色 / 深色外观（`prefers-color-scheme`），Liquid Glass 仅用于浮动导航层，内容区采用高对比度 Apple Inset Grouped 实心卡片，并内建原生 Apple Messages 聊天截图预览卡。
- **四大核心板块**：
  1. **热点趋势**：Google Trends 台湾 Top 15、24H 交互折线图（附结论标题与 Top 3 对比 / 单话题聚焦），每条关键词直接露出 2～3 条最火帖子链接。
  2. **代表帖子**：整合 Threads 台湾 24H 真实热议帖（含贴文峰值与上榜次数）、Top 15 代表讨论帖，以及 4 个开源采集器的扩展单帖视图。
  3. **情绪热度（台湾女性日常・非事件性质）**：剥离突发新闻，聚焦 10 大台湾女性常驻日常情绪（附 7 日趋势、典型脆友语境、实时样本帖与适配男主；已预留日本区切换位）。
  4. **内容加工（AI 男主 SKU 工坊）**：支持一键投入前三个板块的选题，内置 5 位可自定义预设男主（保存在本地），即时产出开篇 Hook、软植入结构与可直接截屏发图的原生聊天对话预览。

## 已集成的 4 个 GitHub 开源采集扩展

配置文件位于 [`config/watchlist.json`](config/watchlist.json)，主采集脚本 [`scripts/fetch_trends.py`](scripts/fetch_trends.py) 零依赖运行，同时模块化集成了以下 4 套开源方案（均在 [`scripts/collectors/`](scripts/collectors/) 下）：

| 开源项目 | 定位 | 启用方式 |
| :--- | :--- | :--- |
| [instaloader/instaloader](https://github.com/instaloader/instaloader) | 定向盯盘台湾/日本女性向 IG 博主公开贴文（含真实点赞/评论数） | `pip install -r requirements-collectors.txt`，在 `config/watchlist.json` 维护 `instagram_accounts` |
| [brightdata/instagram-scraper](https://github.com/brightdata/instagram-scraper) | 免登录批量采集 IG 公开贴文与 Reels | 在 GitHub Secrets 或本地环境变量配置 `BRIGHTDATA_API_KEY` |
| [molkex/threads-private-api](https://github.com/molkex/threads-private-api) | Threads 关键词精抓与实时热帖雷达 | 按仓库安装并配置 `THREADS_SESSION_ID`，开启 `threads_private_api_enabled` |
| [omkarcloud/threads-scraper](https://github.com/omkarcloud/threads-scraper) | 免官方 API Key 采集 Threads 公开贴文与回复 | 按仓库安装并在 `config/watchlist.json` 开启 `threads_scraper_enabled` |

## 本机预览与自动更新

```bash
python3 scripts/fetch_trends.py
python3 -m http.server 8891 --bind 127.0.0.1
```

`.github/workflows/update-trends.yml` 每天 08:00（+08:00）自动更新数据并同步发布到 GitHub Pages。
