"""Check published links and describe what the destination actually represents."""

from __future__ import annotations

import concurrent.futures
import datetime as dt
import ipaddress
import json
import re
import socket
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
USER_AGENT = "Mozilla/5.0 (compatible; TWTrendsPulse/1.0; link audit)"
PLATFORM_HOSTS = {"threads.net", "threads.com", "instagram.com"}
AGGREGATOR_HOSTS = {"news.google.com", "google.com", "trends.google.com"}


def host_of(url: str) -> str:
    host = (urllib.parse.urlsplit(url).hostname or "").lower().removeprefix("www.")
    return host


def is_public_https(url: str) -> bool:
    parsed = urllib.parse.urlsplit(url)
    host = host_of(url)
    if parsed.scheme != "https" or not host or parsed.username or parsed.password:
        return False
    if host in {"localhost", "localhost.localdomain"} or host.endswith(".local"):
        return False
    try:
        return ipaddress.ip_address(host).is_global
    except ValueError:
        return True


def source_type(url: str) -> str:
    host = host_of(url)
    path = urllib.parse.urlsplit(url).path
    if host in {"threads.net", "threads.com"}:
        return "platform_post" if re.match(r"^/@[^/]+/post/[^/]+", path) else "search"
    if host == "instagram.com":
        return "platform_post" if re.match(r"^/(p|reel)/[^/]+", path) else "search"
    if host in AGGREGATOR_HOSTS:
        return "aggregator"
    return "publisher" if host else "unknown"


def check_link(url: str, timeout: int = 7) -> dict[str, Any]:
    checked_at = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    result: dict[str, Any] = {
        "status": "invalid", "http_status": None, "final_url": url,
        "domain": host_of(url), "source_type": source_type(url), "checked_at": checked_at,
    }
    if not is_public_https(url):
        return result
    for method in ("HEAD", "GET"):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT}, method=method)
            with urllib.request.urlopen(req, timeout=timeout) as response:
                final_url = response.geturl()
                status = response.status
                if not is_public_https(final_url):
                    return result
                result.update(
                    status="ok" if 200 <= status < 400 else "unavailable",
                    http_status=status, final_url=final_url,
                    domain=host_of(final_url), source_type=source_type(final_url),
                )
                return result
        except urllib.error.HTTPError as exc:
            result["http_status"] = exc.code
            if exc.code in (403, 429):
                result["status"] = "restricted"
                return result
            if method == "HEAD" and exc.code in (405, 501):
                continue
            result["status"] = "unavailable"
            return result
        except (urllib.error.URLError, TimeoutError, socket.timeout, OSError):
            if method == "GET":
                result["status"] = "unknown"
    return result


def iter_posts(payload: dict[str, Any]):
    for item in payload.get("top15", []):
        yield from item.get("top_posts", [])
    for item in payload.get("daily_emotions", []):
        yield from item.get("sample_posts", [])
    yield from payload.get("representative_posts", {}).get("collector_posts", [])


def audit_payload(payload: dict[str, Any], max_workers: int = 10) -> dict[str, Any]:
    posts = list(iter_posts(payload))
    urls = sorted({p.get("url", "") for p in posts if p.get("url")})
    with concurrent.futures.ThreadPoolExecutor(max_workers=max_workers) as pool:
        checks = dict(zip(urls, pool.map(check_link, urls)))
    for post in posts:
        post["link_audit"] = checks[post["url"]] if post.get("url") in checks else check_link("")
    counts: dict[str, int] = {}
    for audit in checks.values():
        counts[audit["status"]] = counts.get(audit["status"], 0) + 1
    payload["link_audit_summary"] = {"checked": len(urls), "status_counts": counts}
    return payload


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Audit links in a trend data file")
    parser.add_argument("path", nargs="?", default=str(ROOT / "data" / "latest.json"))
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    path = Path(args.path)
    data = audit_payload(json.loads(path.read_text(encoding="utf-8")))
    print(json.dumps(data["link_audit_summary"], ensure_ascii=False))
    if args.write:
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
