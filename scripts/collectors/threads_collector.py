#!/usr/bin/env python3
"""
Threads 模块化采集器 — 整合两大 GitHub 开源方案：
1. molkex/threads-private-api (https://github.com/molkex/threads-private-api)
   移动端 GraphQL 关键词检索 & 评论树采集，适合盯盘台湾/日本女性日常情绪关键词高赞单帖。
2. omkarcloud/threads-scraper (https://github.com/omkarcloud/threads-scraper)
   免官方 API Key 采集 Threads 公开帖子与回复。

零侵入设计：未安装对应库时安全跳过并在面板展示接入状态；安装并启用后自动把真实点赞/回复单帖合并入「代表帖子」。
"""

from __future__ import annotations

import os
from typing import Any


def collect_via_threads_private_api(keywords: list[str], limit: int = 3) -> tuple[list[dict[str, Any]], str]:
    try:
        # 兼容 molkex/threads-private-api 常见包导入名
        import threads_private_api as tpa  # type: ignore
    except ImportError:
        return [], "未安装 molkex/threads-private-api（按 README 安装即可启用单帖精抓）"

    posts: list[dict[str, Any]] = []
    try:
        session_id = os.environ.get("THREADS_SESSION_ID", "").strip()
        client = tpa.ThreadsClient(session_id=session_id) if session_id else tpa.ThreadsClient()
        for kw in keywords[:4]:
            res = client.search(kw, limit=limit)
            for item in (res or [])[:limit]:
                text = str(item.get("text") or item.get("caption") or "").strip().replace("\n", " ")
                url = str(item.get("url") or "").strip()
                if not text or not url:
                    continue
                posts.append(
                    {
                        "platform": "Threads (Private API)",
                        "keyword": kw,
                        "title": text[:72] + ("…" if len(text) > 72 else ""),
                        "summary": text[:160],
                        "url": url,
                        "likes": int(item.get("like_count") or item.get("likes") or 0),
                        "comments": int(item.get("reply_count") or item.get("replies") or 0),
                        "published_at": str(item.get("published_at") or "24H内")[:16],
                        "collector": "molkex/threads-private-api",
                    }
                )
        return posts, f"threads-private-api 已采集 {len(posts)} 条真实单帖"
    except Exception as exc:
        return [], f"threads-private-api 运行跳过（{exc}）"


def collect_via_omkarcloud_scraper(keywords: list[str], limit: int = 3) -> tuple[list[dict[str, Any]], str]:
    try:
        import threads_scraper  # type: ignore
    except ImportError:
        return [], "未安装 omkarcloud/threads-scraper（按 README 克隆安装即可启用）"

    posts: list[dict[str, Any]] = []
    try:
        for kw in keywords[:4]:
            rows = threads_scraper.search_posts(kw, max_results=limit)  # type: ignore
            for r in (rows or [])[:limit]:
                text = str(r.get("text") or "").strip().replace("\n", " ")
                url = str(r.get("url") or "").strip()
                if not text or not url:
                    continue
                posts.append(
                    {
                        "platform": "Threads (Scraper)",
                        "keyword": kw,
                        "title": text[:72] + ("…" if len(text) > 72 else ""),
                        "summary": text[:160],
                        "url": url,
                        "likes": int(r.get("likes") or 0),
                        "comments": int(r.get("replies") or 0),
                        "published_at": str(r.get("created_at") or "24H内")[:16],
                        "collector": "omkarcloud/threads-scraper",
                    }
                )
        return posts, f"omkarcloud/threads-scraper 已采集 {len(posts)} 条真实单帖"
    except Exception as exc:
        return [], f"omkarcloud/threads-scraper 运行跳过（{exc}）"


def run_threads_collectors(watchlist: dict[str, Any]) -> dict[str, Any]:
    region = watchlist.get("region", "TW")
    keywords = watchlist.get("threads_keywords", {}).get(region, [])
    limit = int(watchlist.get("max_posts_per_source", 3))
    cfg = watchlist.get("collectors", {})

    all_posts: list[dict[str, Any]] = []
    statuses: dict[str, str] = {}

    if cfg.get("threads_private_api_enabled") or os.environ.get("THREADS_SESSION_ID"):
        p, st = collect_via_threads_private_api(keywords, limit)
        all_posts.extend(p)
        statuses["threads_private_api"] = st
    else:
        statuses["threads_private_api"] = "已预留接口（配置 molkex/threads-private-api 启用）"

    if cfg.get("threads_scraper_enabled"):
        p, st = collect_via_omkarcloud_scraper(keywords, limit)
        all_posts.extend(p)
        statuses["threads_scraper"] = st
    else:
        statuses["threads_scraper"] = "已预留接口（配置 omkarcloud/threads-scraper 启用）"

    return {"posts": all_posts, "statuses": statuses}
