#!/usr/bin/env python3
"""
Instagram 模块化采集器 — 整合两大 GitHub 开源方案：
1. instaloader/instaloader (https://github.com/instaloader/instaloader)
   适合定向盯盘台湾/日本女性向对标博主公开帖子，提取真实点赞数、评论数、文案与原帖链接。
2. brightdata/instagram-scraper (https://github.com/brightdata/instagram-scraper)
   适合无登录批量采集公开贴文/Reels（配置 BRIGHTDATA_API_KEY 环境变量自动启用）。

零侵入设计：若未安装 instaloader 或未配置 Key，自动安全跳过并返回状态，绝不影响主流程。
"""

from __future__ import annotations

import json
import os
import urllib.request
from typing import Any


def collect_via_instaloader(accounts: list[str], max_per_account: int = 3) -> tuple[list[dict[str, Any]], str]:
    try:
        import instaloader  # type: ignore
    except ImportError:
        return [], "未安装 instaloader（pip install instaloader 即可启用）"

    loader = instaloader.Instaloader(
        download_pictures=False,
        download_videos=False,
        download_video_thumbnails=False,
        download_geotags=False,
        download_comments=False,
        save_metadata=False,
        compress_json=False,
        quiet=True,
    )

    ig_user = os.environ.get("IG_USERNAME", "").strip()
    ig_session = os.environ.get("IG_SESSION_FILE", "").strip()
    if ig_user and ig_session and os.path.exists(ig_session):
        try:
            loader.load_session_from_file(ig_user, ig_session)
        except Exception:
            pass

    posts: list[dict[str, Any]] = []
    errors = 0
    for handle in accounts[:5]:
        try:
            profile = instaloader.Profile.from_username(loader.context, handle)
            count = 0
            for post in profile.get_posts():
                caption = (post.caption or "").strip().replace("\n", " ")
                posts.append(
                    {
                        "platform": "Instagram (Instaloader)",
                        "account": f"@{handle}",
                        "title": caption[:68] + ("…" if len(caption) > 68 else "") or f"@{handle} 最新贴文",
                        "summary": caption[:160],
                        "url": f"https://www.instagram.com/p/{post.shortcode}/",
                        "likes": int(post.likes or 0),
                        "comments": int(post.comments or 0),
                        "published_at": post.date_utc.strftime("%m-%d %H:%M"),
                        "collector": "instaloader/instaloader",
                    }
                )
                count += 1
                if count >= max_per_account:
                    break
        except Exception:
            errors += 1

    if posts:
        return posts, f"instaloader 已采集 {len(posts)} 条真实 IG 帖子"
    if errors:
        return [], "instaloader 触发 Instagram 限流（建议配置登录 Session 或代理）"
    return [], "instaloader 就绪（无新帖）"


def collect_via_brightdata(accounts: list[str], max_per_account: int = 3) -> tuple[list[dict[str, Any]], str]:
    api_key = os.environ.get("BRIGHTDATA_API_KEY", "").strip()
    dataset_id = os.environ.get("BRIGHTDATA_IG_DATASET_ID", "gd_lk5ns7kz21pck8jpis").strip()
    if not api_key:
        return [], "未配置 BRIGHTDATA_API_KEY（配置后自动启用免登录 IG 采集）"

    payload = json.dumps(
        [{"url": f"https://www.instagram.com/{h}/", "num_of_posts": max_per_account} for h in accounts[:5]]
    ).encode("utf-8")
    url = f"https://api.brightdata.com/datasets/v3/scrape?dataset_id={dataset_id}&format=json"

    try:
        req = urllib.request.Request(
            url,
            data=payload,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=25) as resp:
            rows = json.loads(resp.read().decode("utf-8"))
        if not isinstance(rows, list):
            return [], "brightdata 返回格式异常"

        posts: list[dict[str, Any]] = []
        for r in rows[: max_per_account * 4]:
            desc = str(r.get("description") or r.get("caption") or "").strip().replace("\n", " ")
            link = str(r.get("url") or "").strip()
            if not link:
                continue
            posts.append(
                {
                    "platform": "Instagram (BrightData)",
                    "account": f"@{r.get('user_posted', 'instagram')}",
                    "title": desc[:68] + ("…" if len(desc) > 68 else "") or "Instagram 热门贴文",
                    "summary": desc[:160],
                    "url": link,
                    "likes": int(r.get("likes") or 0),
                    "comments": int(r.get("num_comments") or 0),
                    "published_at": str(r.get("date_posted") or "24H内")[:16],
                    "collector": "brightdata/instagram-scraper",
                }
            )
        return posts, f"brightdata 已采集 {len(posts)} 条真实 IG 帖子"
    except Exception as exc:
        return [], f"brightdata 采集跳过（{exc}）"


def run_instagram_collectors(watchlist: dict[str, Any]) -> dict[str, Any]:
    region = watchlist.get("region", "TW")
    accounts = watchlist.get("instagram_accounts", {}).get(region, [])
    limit = int(watchlist.get("max_posts_per_source", 3))
    cfg = watchlist.get("collectors", {})

    all_posts: list[dict[str, Any]] = []
    statuses: dict[str, str] = {}

    if cfg.get("instaloader_enabled"):
        p, st = collect_via_instaloader(accounts, limit)
        all_posts.extend(p)
        statuses["instaloader"] = st
    else:
        statuses["instaloader"] = "未开启（可在 config/watchlist.json 开启）"

    if cfg.get("brightdata_enabled") or os.environ.get("BRIGHTDATA_API_KEY"):
        p, st = collect_via_brightdata(accounts, limit)
        all_posts.extend(p)
        statuses["brightdata"] = st
    else:
        statuses["brightdata"] = "未配置 BRIGHTDATA_API_KEY（按需启用）"

    return {"posts": all_posts, "statuses": statuses}
