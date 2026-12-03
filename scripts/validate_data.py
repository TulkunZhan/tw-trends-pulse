"""Reject missing provenance or stale simulated metrics before publishing."""

from __future__ import annotations

import json
from pathlib import Path
from urllib.parse import urlsplit

from link_audit import is_public_https, iter_posts, source_type


def validate(data: dict) -> list[str]:
    errors = []
    if data.get("schema_version") != "3.0":
        errors.append("schema_version must be 3.0")
    if not data.get("top15"):
        errors.append("top15 is empty")
    if not data.get("representative_posts", {}).get("threads_hot"):
        errors.append("third-party Threads topic feed is empty")
    if not data.get("link_audit_summary"):
        errors.append("link audit summary is missing")
    for topic in data.get("representative_posts", {}).get("threads_hot", []):
        if topic.get("source_type") != "third_party_topic" or not is_public_https(topic.get("source_url", "")):
            errors.append("Threads topic has no third-party feed attribution")
    for emotion in data.get("daily_emotions", []):
        if "curve_7d" in emotion or "heat" in emotion:
            errors.append("simulated emotion history or heat must not be published")
    for post in iter_posts(data):
        url = post.get("url", "")
        audit = post.get("link_audit", {})
        if not is_public_https(url) or not audit.get("checked_at"):
            errors.append(f"link missing audit: {url[:80]}")
        if audit.get("status") == "ok":
            final_url = audit.get("final_url", "")
            if not is_public_https(final_url) or source_type(final_url) != audit.get("source_type"):
                errors.append(f"link attribution mismatch: {url[:80]}")
    return errors


def validate_ifans(data: dict) -> list[str]:
    errors = []
    if not data.get("date") or not data.get("source_time"):
        errors.append("iFans ranking has no source date or time")
    if urlsplit(data.get("source_url", "")).hostname != "social.ifans.one":
        errors.append("iFans ranking has an unexpected source host")
    if not data.get("top_posts") or not data.get("tags"):
        errors.append("iFans ranking has no posts or tags")
    for post in data.get("top_posts", []) + data.get("rising_posts", []):
        if urlsplit(post.get("source_url", data.get("source_url", ""))).hostname != "social.ifans.one":
            errors.append("iFans post has an unexpected ranking source")
        original = post.get("original_url")
        if original and (not is_public_https(original) or source_type(original) != "platform_post"):
            errors.append("iFans post has an invalid original Threads URL")
    for tag in data.get("tags", []):
        if not tag.get("source_url", "").startswith("https://social.ifans.one/threads-trends/tag/"):
            errors.append("iFans tag has an unexpected source URL")
        if tag.get("link_status") not in {"ok", "cached_ok", "restricted", "unavailable", "unknown"}:
            errors.append("iFans tag has no link verification status")
        if tag.get("link_status") in {"ok", "cached_ok"} and not (tag.get("final_url") or "").startswith("https://social.ifans.one/threads-trends/tag/"):
            errors.append("iFans verified tag redirected outside the source")
        if tag.get("link_status") == "cached_ok" and not tag.get("verified_at"):
            errors.append("iFans cached tag has no verification time")
    return errors


if __name__ == "__main__":
    path = Path(__file__).resolve().parent.parent / "data" / "latest.json"
    errors = validate(json.loads(path.read_text(encoding="utf-8")))
    errors.extend(validate_ifans(json.loads((path.parent / "ifans_daily.json").read_text(encoding="utf-8"))))
    if errors:
        raise SystemExit("\n".join(errors))
    print("Data provenance checks passed")
