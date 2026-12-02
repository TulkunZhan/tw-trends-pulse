import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from link_audit import audit_payload, is_public_https, source_type
from validate_data import validate
from fetch_trends import relevant_emotion_reference


class ProvenanceTests(unittest.TestCase):
    def test_emotion_reference_requires_two_relevant_terms_and_no_event(self):
        emotion = {"match_keywords": ["焦慮", "30歲", "外貌"]}
        self.assertFalse(relevant_emotion_reference(emotion, "30歲實況主遭刺傷"))
        self.assertFalse(relevant_emotion_reference(emotion, "30歲富豪投資新聞"))
        self.assertTrue(relevant_emotion_reference(emotion, "30歲外貌焦慮如何調整"))

    def test_source_types_are_not_inferred_from_headline(self):
        self.assertEqual(source_type("https://www.threads.net/search?q=love"), "search")
        self.assertEqual(source_type("https://www.threads.net/@author/post/123"), "platform_post")
        self.assertEqual(source_type("https://news.google.com/rss/articles/abc"), "aggregator")
        self.assertEqual(source_type("https://publisher.example/article"), "publisher")
        self.assertFalse(is_public_https("http://localhost/post"))

    @patch("link_audit.check_link")
    def test_audit_reuses_check_and_validator_rejects_simulated_history(self, check):
        check.return_value = {
            "status": "ok", "http_status": 200,
            "final_url": "https://publisher.example/post", "domain": "publisher.example",
            "source_type": "publisher", "checked_at": "2026-12-02T00:00:00+00:00",
        }
        post = {"title": "Reference", "url": "https://publisher.example/post"}
        data = {
            "schema_version": "3.0", "top15": [{"top_posts": [post]}],
            "representative_posts": {"threads_hot": [{
                "source_type": "third_party_topic", "source_url": "https://tools.ccea.tw/feed"
            }], "collector_posts": []},
            "daily_emotions": [{"sample_posts": [post]}],
        }
        audit_payload(data)
        self.assertEqual(check.call_count, 1)
        self.assertEqual(validate(data), [])
        data["daily_emotions"][0]["curve_7d"] = []
        self.assertTrue(validate(data))


if __name__ == "__main__":
    unittest.main()
