"""Collect the public iFans Taiwan Threads daily ranking without treating it as Meta data."""

from __future__ import annotations

import datetime as dt
import concurrent.futures
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "data" / "ifans_daily.json"
SOURCE_URL = "https://social.ifans.one/threads-trends/daily?open_in_browser=true"
USER_AGENT = "Mozilla/5.0 (compatible; TWTrendsPulse/1.0; public ranking reader)"
TW = dt.timezone(dt.timedelta(hours=8))
CATEGORIES = {
    "時事政治": "时事政治", "寵物": "宠物", "親子": "亲子", "職場": "职场",
    "財經投資": "财经投资", "遊戲動漫": "游戏动漫", "音樂": "音乐",
    "生活日常": "生活日常", "旅遊": "旅游", "運動": "运动", "娛樂明星": "娱乐明星",
}


def number(value: str) -> int:
    match = re.search(r"([\d,.]+)\s*([萬万億亿]?)", value.replace(",", ""))
    if not match:
        return 0
    scale = {"萬": 10000, "万": 10000, "億": 100000000, "亿": 100000000}.get(match[2], 1)
    return round(float(match[1]) * scale)


def clean(node) -> str:
    return " ".join(node.stripped_strings) if node else ""


def parse_daily(page: str, collected_at: str) -> dict:
    soup = BeautifulSoup(page, "html.parser")
    heading = clean(soup.select_one("h1"))
    date_match = re.search(r"(\d{4})/(\d{2})/(\d{2})", heading)
    if not date_match:
        raise ValueError("iFans page has no daily ranking date")
    date = "-".join(date_match.groups())
    source_time_match = re.search(r"資料時間[：:]\s*(\d{4}/\d{1,2}/\d{1,2}\s+\d{1,2}:\d{2})", soup.get_text(" ", strip=True))
    source_time = source_time_match.group(1) + "（台湾时间）" if source_time_match else date

    def rows(section_id: str) -> list[dict]:
        section = soup.select_one(f'section[aria-labelledby="{section_id}"]')
        if not section:
            raise ValueError(f"iFans page is missing {section_id}")
        output = []
        for li in section.select("ol > li"):
            row = li.select_one(".tt-rank-row")
            if not row:
                continue
            excerpt = clean(row.select_one(".tt-caption"))
            author = clean(row.select_one(".tt-user"))
            if not author or not excerpt:
                continue
            metric = lambda cls: number(clean(row.select_one(cls)))
            output.append({
                "rank": len(output) + 1,
                "author": author,
                "excerpt": excerpt[:160],
                "likes": metric(".tt-m-like"),
                "replies": metric(".tt-m-comment"),
                "reposts": metric(".tt-m-repost"),
                "views": metric(".tt-m-view"),
                "growth": metric(".tt-m-growth"),
                "rate_per_hour": number(clean(row.select_one(".tt-rank-value"))) if section_id == "tt-daily-rising" else 0,
                "posted_time": clean(row.select_one(".fa-clock").parent).replace("發文", "").strip() if row.select_one(".fa-clock") else "",
                "region_basis": row.select_one(".tt-pflag").get("title", "") if row.select_one(".tt-pflag") else "",
                "source_url": SOURCE_URL,
                "original_url": None,
            })
        return output

    tag_section = soup.select_one('section[aria-labelledby="tt-daily-tags"]')
    if not tag_section:
        raise ValueError("iFans page is missing tt-daily-tags")
    tags = []
    for li in tag_section.select("ol > li"):
        row = li.select_one("a.tt-rank-row")
        if not row:
            continue
        url = row.get("href", "")
        if not url.startswith("https://social.ifans.one/threads-trends/tag/"):
            continue
        tags.append({
            "rank": len(tags) + 1,
            "name": row.select_one(".tt-rank-title").get_text("", strip=True) if row.select_one(".tt-rank-title") else "",
            "category": CATEGORIES.get(clean(row.select_one(".tt-cat")), clean(row.select_one(".tt-cat"))),
            "posts": number(clean(row.select_one(".tt-rank-value"))),
            "likes": number(clean(row.select_one(".tt-m-like"))),
            "source_url": url,
        })

    top = rows("tt-daily-top")
    rising = rows("tt-daily-rising")
    if not top or not tags:
        raise ValueError("iFans daily ranking contains no posts or tags")
    return {
        "source": "iFans Threads 日榜（第三方）",
        "source_url": SOURCE_URL,
        "date": date,
        "source_time": source_time,
        "collected_at": collected_at,
        "last_attempt_at": collected_at,
        "fetch_status": "ok",
        "access_note": "公开页面快照；排名与互动数据由 iFans 提供，并非 Threads 官方统计。",
        "top_posts": top,
        "rising_posts": rising,
        "tags": tags,
    }


def verify_tag(tag: dict) -> dict:
    tag = tag.copy()
    tag["link_status"] = "unavailable"
    tag["http_status"] = None
    tag["final_url"] = None
    tag["verified_at"] = None
    try:
        request = urllib.request.Request(tag["source_url"], headers={"User-Agent": USER_AGENT}, method="GET")
        with urllib.request.urlopen(request, timeout=10) as response:
            final_url = response.geturl()
            tag["http_status"] = response.status
            if urllib.parse.urlsplit(final_url).hostname == "social.ifans.one" and 200 <= response.status < 400:
                tag["link_status"] = "ok"
                tag["final_url"] = final_url
                tag["verified_at"] = dt.datetime.now(TW).isoformat(timespec="seconds")
    except urllib.error.HTTPError as exc:
        tag["http_status"] = exc.code
        tag["link_status"] = "restricted" if exc.code in (403, 429) else "unavailable"
    except (urllib.error.URLError, TimeoutError, OSError):
        tag["link_status"] = "unknown"
    return tag


def retain_recent_verification(tag: dict, previous: dict, now: dt.datetime) -> dict:
    tag = tag.copy()
    if tag["link_status"] == "ok" or previous.get("link_status") not in {"ok", "cached_ok"}:
        return tag
    verified_at = previous.get("verified_at") or previous.get("collected_at")
    final_url = previous.get("final_url")
    if not verified_at or not final_url or not final_url.startswith("https://social.ifans.one/threads-trends/tag/"):
        return tag
    try:
        age = now - dt.datetime.fromisoformat(verified_at)
    except ValueError:
        return tag
    if not dt.timedelta(0) <= age <= dt.timedelta(days=7):
        return tag
    tag["last_check_status"] = tag["link_status"]
    tag["link_status"] = "cached_ok"
    tag["final_url"] = final_url
    tag["verified_at"] = verified_at
    return tag


def update(output: Path = OUTPUT) -> dict:
    now = dt.datetime.now(TW)
    attempted_at = now.isoformat(timespec="seconds")
    previous = json.loads(output.read_text(encoding="utf-8")) if output.exists() else {}
    try:
        request = urllib.request.Request(SOURCE_URL, headers={"User-Agent": USER_AGENT, "Accept-Language": "zh-TW,zh;q=0.9"})
        with urllib.request.urlopen(request, timeout=20) as response:
            page = response.read().decode("utf-8", errors="replace")
        data = parse_daily(page, attempted_at)
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            data["tags"] = list(pool.map(verify_tag, data["tags"]))
        prior_tags = {tag["source_url"]: {**tag, "collected_at": previous.get("collected_at")} for tag in previous.get("tags", [])}
        data["tags"] = [retain_recent_verification(tag, prior_tags.get(tag["source_url"], {}), now) for tag in data["tags"]]
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, ValueError) as exc:
        data = previous or {
            "source": "iFans Threads 日榜（第三方）", "source_url": SOURCE_URL,
            "date": None, "top_posts": [], "rising_posts": [], "tags": [],
        }
        data["last_attempt_at"] = attempted_at
        data["fetch_status"] = "restricted" if isinstance(exc, urllib.error.HTTPError) and exc.code in (403, 429) else "unavailable"
        data["access_note"] = f"本次采集受限（{type(exc).__name__}）；显示 {data.get('date') or '无'} 的已标注快照。"
    output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return data


if __name__ == "__main__":
    result = update()
    print(f"iFans daily: {result['fetch_status']} | date={result.get('date')} | posts={len(result['top_posts'])} | tags={len(result['tags'])}")
