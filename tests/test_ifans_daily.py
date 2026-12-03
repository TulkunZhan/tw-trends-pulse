"""Check that the public ranking parser preserves its date and attribution."""

import datetime as dt
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from collectors.ifans_daily import SOURCE_URL, number, parse_daily, retain_recent_verification, verify_tag


SAMPLE = """
<h1>2026/12/03（四） Threads 熱門貼文排行</h1>
<p>資料時間：2026/12/3 15:43（台灣時間）</p>
<section aria-labelledby="tt-daily-top"><ol><li><button class="tt-rank-row">
<span class="tt-user">@example</span><span class="tt-caption">公開貼文摘要</span>
<span class="tt-m-like">讚 1.2萬</span><span class="tt-m-comment">回覆 218</span>
<span class="tt-m-growth">成長 +3,400</span><i class="fa-clock"></i><span>12:10 發文</span>
</button></li></ol></section>
<section aria-labelledby="tt-daily-rising"><ol><li><button class="tt-rank-row">
<span class="tt-user">@example</span><span class="tt-caption">公開貼文摘要</span>
<span class="tt-rank-value">+1,200讚/時</span></button></li></ol></section>
<section aria-labelledby="tt-daily-tags"><ol><li><a class="tt-rank-row" href="https://social.ifans.one/threads-trends/tag/example">
<span class="tt-rank-title">#example</span><span class="tt-cat">職場</span>
<span class="tt-rank-value">42篇</span></a></li></ol></section>
"""


class IfansDailyTests(unittest.TestCase):
    def test_parse_public_ranking(self):
        data = parse_daily(SAMPLE, "2026-12-03T15:44:00+08:00")
        self.assertEqual(data["date"], "2026-12-03")
        self.assertEqual(data["source_url"], SOURCE_URL)
        self.assertEqual(data["top_posts"][0]["likes"], 12000)
        self.assertIsNone(data["top_posts"][0]["original_url"])
        self.assertEqual(data["rising_posts"][0]["rate_per_hour"], 1200)
        self.assertEqual(data["tags"][0]["category"], "职场")

    def test_missing_sections_fail(self):
        with self.assertRaises(ValueError):
            parse_daily("<h1>2026/12/03 Threads 排行</h1>", "2026-12-03T15:44:00+08:00")

    def test_wan_unit(self):
        self.assertEqual(number("赞 2.9萬"), 29000)

    def test_tag_redirect_outside_source_is_not_verified(self):
        class Response:
            status = 200

            def __enter__(self):
                return self

            def __exit__(self, *_):
                return False

            def geturl(self):
                return "https://example.org/redirected"

        with patch("collectors.ifans_daily.urllib.request.urlopen", return_value=Response()):
            result = verify_tag({"source_url": "https://social.ifans.one/threads-trends/tag/example"})
        self.assertEqual(result["link_status"], "unavailable")
        self.assertIsNone(result["final_url"])

    def test_recent_verification_survives_temporary_restriction(self):
        now = dt.datetime(2026, 12, 3, 17, tzinfo=dt.timezone(dt.timedelta(hours=8)))
        url = "https://social.ifans.one/threads-trends/tag/example"
        current = {"link_status": "restricted", "source_url": url}
        previous = {"link_status": "ok", "final_url": url, "verified_at": now.isoformat()}
        result = retain_recent_verification(current, previous, now)
        self.assertEqual(result["link_status"], "cached_ok")
        self.assertEqual(result["last_check_status"], "restricted")
        self.assertEqual(result["final_url"], url)
        previous["verified_at"] = (now - dt.timedelta(days=8)).isoformat()
        self.assertEqual(retain_recent_verification(current, previous, now)["link_status"], "restricted")


if __name__ == "__main__":
    unittest.main()
