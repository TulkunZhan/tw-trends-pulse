# 台湾热点与 Threads 内容工作台

静态网站，以 [iFans Threads 日榜](https://social.ifans.one/threads-trends/daily?open_in_browser=true)作为首页主要线索，按赞数、增速和话题浏览；Google Trends、第三方话题榜、情绪选题和 Threads 草稿放在次级视图。iFans 是第三方统计来源，并非 Threads/Meta 官方数据。页面保存短摘要和来源链接，不搬运原帖全文。热点生成待核查讨论草稿，编辑预设的情绪方向生成 AI 角色示例。来源原文保留原语言，网站界面文案使用简体中文。

## iFans 日榜采集

`python3 -m pip install 'beautifulsoup4>=4.13,<5'` 后运行 `python3 scripts/collectors/ifans_daily.py`。采集器解析公开日榜 HTML，保存来源日期、来源时间、榜单摘要、赞数排行、上升最快和热门话题到 `data/ifans_daily.json`。它逐条验证话题页是否可打开且最终仍在 iFans 域名，未验证的链接不提供跳转。iFans 页面标为第三方榜单，未取得 Threads 原文地址的条目明确显示“原文链接待核验”。

源站可能对部分请求返回 HTTP 403；2026-12-03 的 Python 采集已成功取得 30 条赞数排行、10 条上升排行和 20 个话题。自动任务每日尝试更新。若源站限制访问，任务保留快照日期并写入受限状态，界面不会标为实时榜单。话题页核验失败时，仅保留同一 URL 在 7 天内成功核验的记录，并显示“上次验证”时间；超期后停止跳转。

## 三轮优化

| 轮次 | 目标 | 已实现 | 验收方式 |
| --- | --- | --- | --- |
| 1. 来源与链接 | 让每条参考链接有可追溯来源 | 每次采集检查 HTTP 可达性、最终域名、平台原帖 / 搜索页 / 聚合页 / 发布方页面；无法打开的链接禁用 | `python3 scripts/validate_data.py`，页面逐条显示状态 |
| 2. Threads 创作 | 用热点线索生成可审阅草稿 | 话题榜、新闻、公开原帖分栏；热点生成核查讨论草稿，情绪方向生成标注虚构的 AI 角色示例；敏感事件不进入陪伴模板 | 从各栏投入选题，检查来源说明和草稿 |
| 3. 自动化质量门槛 | 更新失败时避免发布误导数据 | 每日采集前运行单元测试，采集后校验来源字段，通过后提交数据并部署同一工作区快照 | GitHub Actions 运行记录，`python3 -m unittest discover -s tests` |

## 来源边界

- [Google Trends 台湾](https://trends.google.com/trending?geo=TW&hl=zh-TW)：搜索热词、搜索量与增长数据。页面的 24 小时曲线由起始时间和当前指标估计，**不是** Google 提供的历史实测序列。
- [tools.ccea.tw Threads 话题榜](https://tools.ccea.tw/threadscount/data/live_24h.json)：第三方话题聚合统计。贴文峰值、上榜次数与权重来自该提供方，话题搜索入口**不是** Threads 原帖。
- Google Trends 附带新闻与 [Google News](https://news.google.com/)：新闻参考。Google News 链接可能仍停留在聚合页，页面会标记；新闻标题不能当作 Threads 用户帖或女性群体调查。
- 可选采集器产出的 Threads / Instagram 单帖，只有链接检查通过且最终地址匹配平台原帖路径，才出现在“公开原帖”栏。
- 平台可能限制自动访问。`访问受限` 或 `未能验证` 不等于内容不存在，但页面不会将其标为可核验原帖。
- 10 个情绪方向是编辑预设。显示的线索条数是新闻参考与今日热词匹配数量，不是群体情绪热度。

## 本地运行

```bash
python3 -m unittest discover -s tests
python3 scripts/fetch_trends.py
python3 scripts/validate_data.py
python3 -m http.server 8891 --bind 127.0.0.1
```

打开 `http://127.0.0.1:8891/`。`data/latest.json` 是页面数据，`data/archive/` 保留每日快照。链接检查并发执行，网络较慢时采集可能耗时几分钟。

`.github/workflows/update-trends.yml` 在推送 `main`、每天 08:00（台湾时间）自动运行，也支持手动触发。需要在 GitHub 仓库设置中启用 Pages 的 GitHub Actions 部署方式。

## 可选采集器

`config/watchlist.json` 控制 Instagram 和 Threads 扩展采集；未安装或未配置的采集器不会产生原帖。`requirements-collectors.txt` 包含可直接安装的依赖。第三方 Threads 库需要按各自项目说明安装，且接口可能变化；它们不是官方 Threads 数据源。Gemini 改写需要用户在浏览器手动输入自己的 API Key，Key 不由站点服务器保存。
