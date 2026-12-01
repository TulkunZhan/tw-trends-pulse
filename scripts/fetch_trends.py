#!/usr/bin/env python3
"""
TW Trends × HerPulse — Google Trends 台灣 Top 15 每日抓取與女性情緒 Tag 分析引擎
- 主資料源：Google Trends Taiwan 頁面內嵌 ds:0 完整即時趨勢 (180+ 筆)
- 輔助資料源：Google Trends Taiwan RSS + Google News 台灣繁體 RSS（補齊新聞標題與連結）
- 分類引擎：6 大主題分類 + 10 大女性觀眾高共鳴情緒 Tag + 爆款內容切入 Hook
- 可選升級：若環境變數設有 GEMINI_API_KEY，自動呼叫 Gemini 進行語意精修（無 Key 亦 100% 免費運作）
"""

from __future__ import annotations

import datetime as dt
import html as html_lib
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
ARCHIVE_DIR = DATA_DIR / "archive"

TZ_TW = dt.timezone(dt.timedelta(hours=8))
USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/126.0.0.0 Safari/537.36"
)

TRENDS_PAGE_URL = "https://trends.google.com/trending?geo=TW&hl=zh-TW"
TRENDS_RSS_URL = "https://trends.google.com/trending/rss?geo=TW"
NEWS_RSS_TMPL = (
    "https://news.google.com/rss/search?q={query}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant"
)

# 6 大主題分類（沿用 threadscount 風格配色並針對生活與女性受眾優化）
CATEGORIES: dict[str, dict[str, Any]] = {
    "ent": {"id": "ent", "name": "娛樂追星", "color": "#C77DFF", "emoji": "🎬"},
    "life": {"id": "life", "name": "美食生活", "color": "#FF85A1", "emoji": "🍰"},
    "finance": {"id": "finance", "name": "理財職場", "color": "#FFB454", "emoji": "💰"},
    "social": {"id": "social", "name": "社會時事", "color": "#FF6B6B", "emoji": "📰"},
    "tech": {"id": "tech", "name": "科技數碼", "color": "#34E5FF", "emoji": "📱"},
    "sport": {"id": "sport", "name": "運動休閒", "color": "#3DDC97", "emoji": "🏅"},
}

# Google Trends 官方 Category ID 對照到 6 大主題分類
GOOGLE_CAT_MAP: dict[int, str] = {
    1: "life",     # Autos / Transport
    2: "life",     # Beauty & Fashion
    3: "finance",  # Business & Finance
    4: "ent",      # Entertainment
    5: "life",     # Food & Drink
    6: "ent",      # Games & ACG
    7: "life",     # Health
    8: "life",     # Hobbies & Leisure
    9: "finance",  # Jobs & Education
    10: "social",  # Law & Government
    11: "life",    # Other / Lifestyle
    13: "life",    # Pets & Animals
    14: "social",  # Politics
    15: "tech",    # Science
    16: "life",    # Shopping
    17: "sport",   # Sports
    18: "tech",    # Technology
    19: "life",    # Travel & Transportation
    20: "social",  # Climate / Weather
}

# 10 大女性觀眾最感興趣的情緒 Tag（Her-Emotion Taxonomy）
EMOTION_TAGS: list[dict[str, Any]] = [
    {
        "id": "romance",
        "name": "嗑糖心動",
        "emoji": "💘",
        "color": "#FF6B9D",
        "desc": "戀愛緋聞、明星夫妻、浪漫甜寵、婚訊懷孕、高顏值男神女神互動",
        "audience_appeal": 96,
        "hook_style": "「這對真的太甜／太震撼了！女孩們你們相信愛情嗎？」",
        "keywords": [
            "老公", "老婆", "結婚", "婚訊", "懷孕", "戀情", "緋聞", "約會", "交往",
            "求婚", "甜蜜", "男友", "女友", "CP", "放閃", "婚禮", "生子", "二胎",
            "情侶", "暗戀", "告白", "愛情", "浪漫", "偶像劇", "男神", "女神",
            "楊謹華", "金智媛", "池昌旭", "許光漢", "林志玲", "婚紗", "育兒",
        ],
        "cat_bonus": [4, 2],
    },
    {
        "id": "gossip",
        "name": "吃瓜解氣",
        "emoji": "🔥",
        "color": "#FF7A45",
        "desc": "翻車公審、外遇渣男八卦、大快人心反轉、奧客爭議、名嘴爆料與網友炎上",
        "audience_appeal": 98,
        "hook_style": "「這件事真的越看越氣，但最後反轉超解氣！你站哪一邊？」",
        "keywords": [
            "外遇", "婚外情", "劈腿", "出軌", "翻車", "炎上", "公審", "爭議", "道歉",
            "爆料", "眾怒", "佔位", "奧客", "渣男", "綠茶", "小三", "黑歷史", "開撕",
            "怒嗆", "傻眼", "離譜", "扯", "刪文", "澄清", "罵翻", "熱議", "風波",
            "衝突", "霸凌", "打人", "偷拍", "性騷", "提告", "翻臉", "不倫", "離婚",
            "行李架", "行李箱", "蘿莉塔", "王耀慶", "聽證會", "嫌犯", "質疑",
        ],
        "cat_bonus": [4, 10, 14],
    },
    {
        "id": "lifestyle",
        "name": "質感儀式感",
        "emoji": "✨",
        "color": "#B388FF",
        "desc": "跨年活動、展覽市集、生活美學、居家佈置、季節限定與旅遊打卡清單",
        "audience_appeal": 92,
        "hook_style": "「年底一定要排進行程！把日常過成喜歡的樣子✨」",
        "keywords": [
            "跨年", "市集", "展覽", "快閃", "打卡", "聖誕", "耶誕", "煙火", "點燈",
            "IKEA", "ikea", "誠品", "無印", "居家", "收納", "香氛", "美妝", "穿搭",
            "流行", "彩妝", "保養", "髮型", "旅行", "出國", "日本", "韓國", "住宿",
            "飯店", "溫泉", "露營", "咖啡展", "藝術", "舞台劇", "音樂節", "浪漫",
            "限定", "開幕", "百貨", "精品", "聯名", "史努比", "六福村", "火流星",
        ],
        "cat_bonus": [2, 8, 16, 19],
    },
    {
        "id": "craving",
        "name": "療癒解饞",
        "emoji": "🍰",
        "color": "#FFB86C",
        "desc": "手搖聯名、排隊甜點、超商新品、質感餐廳與下班微醺舒壓美食",
        "audience_appeal": 94,
        "hook_style": "「減肥永遠是明天的事！這個新品我直接先衝了🤤」",
        "keywords": [
            "手搖", "飲料", "奶茶", "咖啡", "甜點", "蛋糕", "甜甜圈", "冰淇淋",
            "超商", "7-11", "全家", "星巴克", "龜記", "迷客夏", "麻古", "得正",
            "壽司郎", "藏壽司", "築間", "火鍋", "燒肉", "拉麵", "漢堡", "早午餐",
            "美食", "排隊", "開幕", "新品", "買一送一", "必吃", "宵夜", "零食",
            "餐廳", "夜市", "吃到飽", "草莓", "抹茶", "芋頭", "微醺",
        ],
        "cat_bonus": [5],
    },
    {
        "id": "smart_money",
        "name": "精打細算",
        "emoji": "💰",
        "color": "#FFD34E",
        "desc": "省錢攻略、抽獎補助、福袋優惠、理財存股、ETF、退休金與荷包守護",
        "audience_appeal": 90,
        "hook_style": "「女生一定要懂的錢包守則！這波補助／理財資訊先存起來💰」",
        "keywords": [
            "補助", "补贴", "普發", "抽獎", "優惠", "折扣", "免費", "福袋", "免運",
            "好市多", "特價", "省錢", "CP值", "價格", "漲價", "通膨", "房價", "房貸",
            "理財", "存股", "ETF", "台股", "美股", "黃金", "明晟", "MSCI", "博通",
            "基金", "勞動基金", "退休", "人壽", "保險", "信用卡", "回饋", "加薪",
            "年終", "發票", "中獎", "稅", "股市", "輝達", "台積電", "投資",
        ],
        "cat_bonus": [3, 16],
    },
    {
        "id": "work_vent",
        "name": "職場共鳴",
        "emoji": "😤",
        "color": "#FF9F43",
        "desc": "社畜厭世、通勤崩潰、低薪過勞、職場人際、求學壓力與生活吐槽",
        "audience_appeal": 89,
        "hook_style": "「看到這個直接血壓飆高…上班族女孩是不是超有感？」",
        "keywords": [
            "上班", "職場", "社畜", "加班", "離職", "轉職", "薪水", "低薪", "老闆",
            "主管", "同事", "通勤", "高鐵", "捷運", "台鐵", "塞車", "違規", "停車",
            "工程師", "勞動", "勞工", "工時", "請假", "特休", "考績", "面試", "裁員",
            "學校", "大學", "交大", "台大", "老師", "學生", "考試", "期末", "報告",
            "課堂", "教授", "家長", "當機", "崩潰", "排隊", "制度",
        ],
        "cat_bonus": [9, 1, 19],
    },
    {
        "id": "safety",
        "name": "安全感焦慮",
        "emoji": "🛡️",
        "color": "#FF5E5B",
        "desc": "工安意外、天災地震颱風、治安警示、個資外洩、食安與健康養生警訊",
        "audience_appeal": 88,
        "hook_style": "「女生出門在外真的要多注意！這件事提醒了我們什麼？」",
        "keywords": [
            "意外", "倒塌", "工地", "地震", "颱風", "停班", "停電", "暴雨", "寒流",
            "墜毀", "火災", "車禍", "身亡", "罹難", "受傷", "不治", "殺人", "落軌",
            "攻擊", "治安", "詐騙", "駭客", "外洩", "個資", "病毒", "流感", "癌症",
            "健康", "食安", "過敏", "中毒", "死亡", "失蹤", "命案", "彭婉如", "骨灰",
            "警訊", "危機", "安全", "防災", "新莊", "建案",
        ],
        "cat_bonus": [7, 10, 20],
    },
    {
        "id": "empower",
        "name": "獨立清醒",
        "emoji": "👑",
        "color": "#E056FD",
        "desc": "女性覺醒、婚姻清醒觀、拒絕精神內耗、大女主成長與人生選擇權",
        "audience_appeal": 91,
        "hook_style": "「長大後才懂，真正高級的底氣從來都是自己給的👑」",
        "keywords": [
            "離婚", "結束", "婚姻", "獨立", "清醒", "女性", "女權", "性別", "大女主",
            "生育", "不婚", "單身", "自律", "成長", "翻身", "底氣", "界線", "內耗",
            "斷捨離", "自己", "勇敢", "女力", "事業", "創業", "專訪", "人生", "價值",
            "選擇", "自由", "道歉", "反省", "蛻變", "突破", "金句", "回應", "聲明",
            "立場", "主見", "白冰冰", "王耀慶", "楊謹華", "李冠儀", "羅大佑", "田曉雯",
            "彭婉如", "保障", "平權",
        ],
        "cat_bonus": [4, 9],
    },
    {
        "id": "empathy",
        "name": "破防共情",
        "emoji": "🥹",
        "color": "#54A0FF",
        "desc": "暖心善舉、毛孩萌寵、懷舊青春回憶殺、親情友情與社會溫柔瞬間",
        "audience_appeal": 87,
        "hook_style": "「滑到這則直接眼眶泛紅🥹 原來溫柔一直都在」",
        "keywords": [
            "感動", "暖心", "淚崩", "哭", "回憶", "懷舊", "童年", "青春", "致敬",
            "離世", "逝世", "悼念", "陪伴", "毛孩", "貓", "狗", "寵物", "黑熊", "動物",
            "救援", "善舉", "免費索取", "愛心", "公益", "奇蹟", "故事", "家庭", "女兒",
            "媽媽", "爸爸", "奶奶", "爺爺", "小孩", "孝子", "癌逝", "悲劇", "祝福",
            "希望", "感謝", "溫柔", "神隱少女", "皮克敏", "史努比", "潘慧如", "台灣黑熊", "流星",
        ],
        "cat_bonus": [13, 8],
    },
    {
        "id": "fandom",
        "name": "追星入坑",
        "emoji": "🤩",
        "color": "#2ED573",
        "desc": "演唱會搶票、韓劇台劇熱播、偶像回歸、二次元動漫聯名與話題大作",
        "audience_appeal": 93,
        "hook_style": "「這波卡司／聯名誰頂得住啊！姐妹們搶票鬧鐘設好了嗎🤩」",
        "keywords": [
            "演唱會", "門票", "搶票", "開唱", "小巨蛋", "大巨蛋", "卡司", "跨年卡司",
            "韓劇", "台劇", "日劇", "電影", "影集", "Netflix", "開播", "結局", "回歸",
            "新曲", "專輯", "MV", "偶像", "女團", "男團", "韓星", "追星", "粉絲",
            "聯名", "周邊", "動漫", "進擊的巨人", "皮克敏", "遊戲", "GTA", "PS5",
            "世界賽", "應援", "舞台劇", "綜藝", "節目", "藝人", "演員", "歌手",
            "黃立行", "白冰冰", "楊謹華", "池昌旭", "金智媛", "NBA", "湖人", "T1",
        ],
        "cat_bonus": [4, 6, 17],
    },
]

EMOTION_BY_ID = {e["id"]: e for e in EMOTION_TAGS}

# 6 大主題關鍵字補強（當 Google Category 落在 11「其他」或多重分類時更精準）
CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "ent": [
        "楊謹華", "白冰冰", "王耀慶", "池昌旭", "金智媛", "黃立行", "戴立綱",
        "跨年", "卡司", "演唱會", "韓劇", "台劇", "電影", "舞台劇", "節目",
        "製作人", "藝人", "明星", "婚姻", "懷孕", "皮克敏", "進擊的巨人", "遊戲",
        "GTA", "PS5", "神隱少女", "史努比", "偶像", "女團", "男團",
    ],
    "life": [
        "龜記", "IKEA", "ikea", "7-11", "福袋", "壽司郎", "築間", "飲料", "手搖",
        "甜點", "美食", "開幕", "市集", "展覽", "旅遊", "高鐵", "行李", "抽獎",
        "咖啡", "火鍋", "排隊", "聯名", "超商", "好市多", "六福村", "黑熊",
        "健康", "醫美", "穿搭", "美妝", "抽獎", "交通0違規",
    ],
    "finance": [
        "明晟", "MSCI", "博通", "勞動基金", "玉山", "人壽", "補助", "补贴",
        "普發", "退休", "台股", "美股", "黃金", "股市", "ETF", "理財", "保險",
        "價格", "房價", "通膨", "薪水", "基金", "銀行", "輝達", "台積電", "投資",
    ],
    "social": [
        "議員", "市長", "選舉", "當選", "開票", "候選人", "工地", "意外", "倒塌",
        "交大", "陽明交大", "彭婉如", "骨灰", "聽證會", "命案", "霸凌", "颱風",
        "地震", "火警", "車禍", "立法院", "京華城", "黃國昌", "林祈烽", "交通",
        "政壇", "法案", "檢調", "警方", "衝突", "落軌",
    ],
    "tech": [
        "機器人", "AI", "人工智慧", "駭客", "5G", "個資", "外洩", "Apple", "蘋果",
        "手機", "衛星", "系統", "App", "IG", "Threads", "當機", "晶片", "半導體",
        "OpenAI", "Gemini", "軟體", "資安", "電信", "特斯拉",
    ],
    "sport": [
        "對 ", "NBA", "MLB", "中職", "籃球", "棒球", "足球", "羽球", "網球",
        "湖人", "火箭", "公鹿", "馬刺", "國王", "鵜鶘", "獨行俠", "塞爾提克",
        "雷霆", "金塊", "巫師", "黃蜂", "田曉雯", "桌球", "奧運", "世界賽", "F1",
    ],
}


def http_get(url: str, timeout: int = 20, retries: int = 3) -> str:
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(
                url,
                headers={
                    "User-Agent": USER_AGENT,
                    "Accept-Language": "zh-TW,zh;q=0.9,en;q=0.8",
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                },
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read().decode("utf-8", errors="replace")
        except Exception as exc:
            last_err = exc
            if attempt < retries - 1:
                time.sleep(1.5 * (attempt + 1))

    # 最終備援：使用系統 curl（可避免部分環境 Python OpenSSL TLS EOF 問題）
    try:
        proc = subprocess.run(
            ["curl", "-sSL", "-m", str(timeout), "-A", USER_AGENT, url],
            capture_output=True,
            text=True,
            check=True,
        )
        if proc.stdout:
            return proc.stdout
    except Exception:
        pass
    raise last_err if last_err else RuntimeError(f"Failed to fetch {url}")


def parse_trends_page_ds0() -> list[dict[str, Any]]:
    """從 Google Trends Taiwan 頁面直接解析 ds:0 完整即時趨勢資料"""
    raw_html = http_get(TRENDS_PAGE_URL)
    match = re.search(
        r"AF_initDataCallback\(\{key:\s*'ds:0'.*?data:(.*?),\s*sideChannel:",
        raw_html,
        re.S,
    )
    if not match:
        raise ValueError("無法在 Google Trends 頁面找到 ds:0 資料結構")

    parsed = json.loads(match.group(1))
    raw_items = parsed[1] if isinstance(parsed, list) and len(parsed) > 1 else []
    results: list[dict[str, Any]] = []

    for idx, it in enumerate(raw_items):
        if not isinstance(it, list) or len(it) < 11:
            continue
        keyword = str(it[0]).strip()
        if not keyword:
            continue
        started_ts = it[3][0] if isinstance(it[3], list) and it[3] else None
        ended_ts = it[4][0] if isinstance(it[4], list) and it[4] else None
        volume = int(it[6]) if isinstance(it[6], (int, float)) else 0
        growth_pct = int(it[8]) if isinstance(it[8], (int, float)) else 0
        related_raw = it[9] if isinstance(it[9], list) else []
        related = []
        seen_rel = set()
        for q in related_raw:
            qs = str(q).strip()
            if qs and qs.lower() != keyword.lower() and qs not in seen_rel:
                seen_rel.add(qs)
                related.append(qs)
        google_cats = [int(c) for c in it[10]] if isinstance(it[10], list) else []

        results.append(
            {
                "raw_rank": idx + 1,
                "keyword": keyword,
                "volume": volume,
                "growth_pct": growth_pct,
                "related_queries": related[:8],
                "google_cats": google_cats,
                "started_at": (
                    dt.datetime.fromtimestamp(started_ts, tz=TZ_TW).isoformat()
                    if started_ts
                    else None
                ),
                "is_active": ended_ts is None,
                "news": [],
                "picture": None,
            }
        )
    return results


def parse_trends_rss() -> dict[str, dict[str, Any]]:
    """抓 Google Trends Taiwan RSS，用來補充新聞標題、連結與縮圖（亦作為備援源）"""
    xml_text = http_get(TRENDS_RSS_URL)
    root = ET.fromstring(xml_text)
    ns = {"ht": "https://trends.google.com/trending/rss"}
    by_kw: dict[str, dict[str, Any]] = {}

    for item in root.findall("./channel/item"):
        title = (item.findtext("title") or "").strip()
        if not title:
            continue
        traffic_str = (item.findtext("ht:approx_traffic", default="", namespaces=ns) or "").strip()
        traffic_num = int(re.sub(r"[^\d]", "", traffic_str) or "0")
        picture = (item.findtext("ht:picture", default="", namespaces=ns) or "").strip() or None
        pub_date = (item.findtext("pubDate") or "").strip()

        news_items = []
        for ni in item.findall("ht:news_item", namespaces=ns):
            ntitle = html_lib.unescape((ni.findtext("ht:news_item_title", default="", namespaces=ns) or "").strip())
            nurl = (ni.findtext("ht:news_item_url", default="", namespaces=ns) or "").strip()
            nsrc = (ni.findtext("ht:news_item_source", default="", namespaces=ns) or "").strip()
            if ntitle and nurl:
                news_items.append({"title": ntitle, "url": nurl, "source": nsrc})

        by_kw[title.lower()] = {
            "keyword": title,
            "volume": traffic_num,
            "picture": picture,
            "pub_date": pub_date,
            "news": news_items[:3],
        }
    return by_kw


def fetch_google_news_for_keyword(keyword: str, limit: int = 2) -> list[dict[str, str]]:
    """當某關鍵詞不在 Trends RSS 內時，從 Google News 台灣繁體補抓最新相關新聞標題"""
    url = NEWS_RSS_TMPL.format(query=urllib.parse.quote(keyword))
    try:
        xml_text = http_get(url, timeout=10)
        root = ET.fromstring(xml_text)
        news = []
        for item in root.findall("./channel/item")[:limit]:
            raw_title = html_lib.unescape((item.findtext("title") or "").strip())
            link = (item.findtext("link") or "").strip()
            src_el = item.find("source")
            source = (src_el.text or "").strip() if src_el is not None else ""
            # Google News 標題常帶 " - 媒體名"，拆乾淨
            if source and raw_title.endswith(f" - {source}"):
                clean_title = raw_title[: -(len(source) + 3)].strip()
            else:
                clean_title = raw_title
            if clean_title and link:
                news.append({"title": clean_title, "url": link, "source": source or "Google 新聞"})
        return news
    except Exception:
        return []


def classify_category(item: dict[str, Any], corpus: str) -> str:
    """綜合關鍵詞語意 + Google 官方分類 ID，給出最準確的 6 大主題分類"""
    scores: dict[str, float] = {k: 0.0 for k in CATEGORIES}

    # 1. Google Category ID 加權
    for idx, cid in enumerate(item.get("google_cats") or []):
        mapped = GOOGLE_CAT_MAP.get(cid)
        if mapped:
            # 11 是 Google 的「其他」，權重放輕讓語意關鍵字主導
            weight = 0.8 if cid == 11 else (3.0 if idx == 0 else 1.8)
            scores[mapped] += weight

    # 2. 關鍵字語意匹配
    corpus_l = corpus.lower()
    kw_l = item["keyword"].lower()
    for cat_id, kws in CATEGORY_KEYWORDS.items():
        for w in kws:
            wl = w.lower()
            if wl in kw_l:
                scores[cat_id] += 4.5
            elif wl in corpus_l:
                scores[cat_id] += 2.0

    best_cat = max(scores.items(), key=lambda x: x[1])[0]
    return best_cat if scores[best_cat] > 0 else "life"


def tag_female_emotions(
    item: dict[str, Any], cat_id: str, corpus: str
) -> tuple[list[dict[str, Any]], int, str, list[str]]:
    """
    核心：10 大女性觀眾情緒 Tag 評分 + 女性共鳴指數 (0-100) + 創作者切角與 3 組 Threads Hook
    """
    corpus_l = corpus.lower()
    kw_l = item["keyword"].lower()
    google_cats = set(item.get("google_cats") or [])

    tag_scores: list[tuple[str, float, list[str]]] = []

    for tag in EMOTION_TAGS:
        score = 0.0
        matched_hits: list[str] = []

        # Google 分類加分
        if google_cats.intersection(tag["cat_bonus"]):
            score += 2.2

        # 主題分類加分
        if cat_id == "ent" and tag["id"] in ("fandom", "gossip", "romance"):
            score += 1.5
        elif cat_id == "life" and tag["id"] in ("lifestyle", "craving", "smart_money"):
            score += 1.5
        elif cat_id == "finance" and tag["id"] in ("smart_money", "work_vent", "empower"):
            score += 1.8
        elif cat_id == "social" and tag["id"] in ("gossip", "safety", "work_vent"):
            score += 1.5
        elif cat_id == "tech" and tag["id"] in ("lifestyle", "safety", "work_vent"):
            score += 1.0
        elif cat_id == "sport" and tag["id"] in ("fandom", "empathy"):
            score += 1.2

        # 關鍵詞精準命中
        for w in tag["keywords"]:
            wl = w.lower()
            if wl in kw_l:
                score += 5.5
                matched_hits.append(w)
            elif wl in corpus_l:
                score += 2.8
                matched_hits.append(w)

        tag_scores.append((tag["id"], score, matched_hits[:3]))

    # 排序取前 2~3 個最相關的情緒 Tag
    tag_scores.sort(key=lambda x: (x[1], EMOTION_BY_ID[x[0]]["audience_appeal"]), reverse=True)

    selected: list[dict[str, Any]] = []
    top_score = tag_scores[0][1]
    for tid, sc, hits in tag_scores[:3]:
        if len(selected) == 0 or (sc >= 3.0 and sc >= top_score * 0.48):
            tmeta = EMOTION_BY_ID[tid]
            selected.append(
                {
                    "id": tid,
                    "name": tmeta["name"],
                    "emoji": tmeta["emoji"],
                    "color": tmeta["color"],
                    "strength": round(min(100, 48 + sc * 6.5)),
                    "matched": hits,
                }
            )

    # 計算「女性觀眾共鳴指數」(38 ~ 98)，讓娛樂/美食/生活/情感與純賽事/硬科技有明確區分度
    primary_tag = EMOTION_BY_ID[selected[0]["id"]]
    base_appeal = primary_tag["audience_appeal"]
    signal_boost = min(16.0, top_score * 1.45)
    cat_adj = {
        "ent": 7,
        "life": 8,
        "finance": -4,
        "social": -5,
        "tech": -12,
        "sport": -26,
    }.get(cat_id, 0)
    # 若為純球賽「X 對 Y」例行賽對戰，降低女性泛受眾權重；但若涉及人氣球星/奧運/女選手則維持高分
    matchup_penalty = -10 if (" 對 " in item["keyword"] and not any(k in corpus for k in ("奧運", "中華隊", "台灣隊", "金牌", "冠軍"))) else 0
    female_score = int(max(35, min(98, round(base_appeal * 0.78 + signal_boost + cat_adj + matchup_penalty))))

    # 生成女性受眾專屬「內容切入視角」與 3 句可直接複製的 Threads / IG 爆文開頭 Hook
    kw = item["keyword"]
    rel_hint = item["related_queries"][0] if item["related_queries"] else ""
    news_hint = item["news"][0]["title"] if item["news"] else ""
    p_id = selected[0]["id"]
    p_name = selected[0]["name"]

    angle_map = {
        "romance": f"從「{kw}」延伸聊現代女生的親密關係期待與感情安全感，極易引發留言區 tag 閨蜜討論。",
        "gossip": f"拆解「{kw}」爭議背後的心理與底線，用帶點犀利但不失溫度的口吻替女生說出心聲。",
        "lifestyle": f"把「{kw}」包裝成質感生活提案／週末必逛必做清單，適合做成圖文懶人包收藏。",
        "craving": f"以「下班犒賞自己」切入「{kw}」，分享點單攻略、實測評價或排隊避雷心得。",
        "smart_money": f"把「{kw}」轉成 3 點白話懶人包：跟荷包有什麼關係？女生現在該注意什麼？",
        "work_vent": f"用社畜真實日常共鳴「{kw}」，丟出二選一投票或提問，讓上班族姐妹湧入取暖。",
        "safety": f"整理「{kw}」關鍵事實與自保提醒，用「轉傳給妳在乎的人」提高分享率。",
        "empower": f"從「{kw}」提煉女性自我覺醒與拒絕內耗的金句，打造高收藏、高轉發的大女主觀點文。",
        "empathy": f"聚焦「{kw}」裡最觸動人心的細節與共同記憶，用溫柔敘事引發深層共鳴。",
        "fandom": f"盤點「{kw}」亮點與必追攻略，號召同好在留言區報到交換入坑心得。",
    }
    angle = angle_map.get(p_id, f"以「{p_name}」情緒切入「{kw}」，結合台灣女生日常視角引發互動。")

    context_phrase = f"（尤其是「{rel_hint}」）" if rel_hint else ""
    hooks = [
        f"【提問互動型】今天滑到「{kw}」{context_phrase}真的停下來看超久…女孩們老實說，如果是妳會怎麼選？👇",
        f"【情緒共鳴型】{primary_tag['emoji']} 關於「{kw}」這件事，其實最戳中女生的根本不是表面新聞，而是那種「{p_name}」的感覺…",
        f"【懶人包收藏型】30 秒看懂為什麼大家今天都在搜「{kw}」✨ 幫姐妹們整理好重點＋我的真實想法（先存起來再看）",
    ]
    if news_hint:
        short_news = news_hint[:34] + ("…" if len(news_hint) > 34 else "")
        hooks[2] = f"【時事切角型】看到「{short_news}」立刻想到一件事——女生真的要學會看懂背後的訊號💡"

    return selected, female_score, angle, hooks


def maybe_enrich_with_gemini(top_items: list[dict[str, Any]]) -> bool:
    """可選進階功能：若環境變數有 GEMINI_API_KEY，用 Gemini 精修情緒標註與爆文切角"""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        return False

    tag_list = ", ".join(f"{t['id']}({t['name']})" for t in EMOTION_TAGS)
    compact = [
        {
            "keyword": x["keyword"],
            "related": x["related_queries"][:4],
            "news": [n["title"] for n in x["news"][:2]],
            "category": x["category_name"],
        }
        for x in top_items
    ]
    prompt = (
        "你是台灣女性向社群（Threads/IG）爆款內容總編。請根據以下 15 個 Google Trends 台灣熱門關鍵詞，"
        f"從這 10 個情緒 Tag ID 中為每個詞挑出 1~2 個最精準的情緒 ID：[{tag_list}]，"
        "並回傳 JSON 陣列（長度 15，順序相同），每個物件含：\n"
        '{"keyword": "...", "emotion_ids": ["..."], "female_score": 0~100整數, '
        '"summary": "25字內事件白話摘要", "angle": "40字內女性受眾切入角度", "hook": "一句高互動Threads開頭"}\n'
        "只輸出純 JSON 陣列，不要任何 Markdown 標記。\n"
        f"資料：{json.dumps(compact, ensure_ascii=False)}"
    )
    url = (
        "https://generativelanguage.googleapis.com/v1beta/models/"
        f"gemini-2.0-flash:generateContent?key={urllib.parse.quote(api_key)}"
    )
    payload = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.4},
        }
    ).encode("utf-8")

    try:
        req = urllib.request.Request(
            url, data=payload, headers={"Content-Type": "application/json"}, method="POST"
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = json.loads(resp.read().decode("utf-8"))
        text = body["candidates"][0]["content"]["parts"][0]["text"]
        enriched = json.loads(text)
        if not isinstance(enriched, list) or len(enriched) != len(top_items):
            return False

        for item, ai in zip(top_items, enriched):
            eids = [eid for eid in (ai.get("emotion_ids") or []) if eid in EMOTION_BY_ID]
            if eids:
                item["emotions"] = [
                    {
                        "id": eid,
                        "name": EMOTION_BY_ID[eid]["name"],
                        "emoji": EMOTION_BY_ID[eid]["emoji"],
                        "color": EMOTION_BY_ID[eid]["color"],
                        "strength": 92 if i == 0 else 78,
                        "matched": ["AI 語意判讀"],
                    }
                    for i, eid in enumerate(eids[:3])
                ]
            if isinstance(ai.get("female_score"), (int, float)):
                item["female_score"] = int(max(30, min(99, ai["female_score"])))
            if ai.get("summary"):
                item["summary"] = str(ai["summary"]).strip()
            if ai.get("angle"):
                item["content_angle"] = str(ai["angle"]).strip()
            if ai.get("hook"):
                item["hooks"] = [f"【AI 爆款精選】{str(ai['hook']).strip()}"] + item["hooks"][:2]
        return True
    except Exception as exc:
        print(f"[warn] Gemini enrichment skipped: {exc}", file=sys.stderr)
        return False


def compute_composite_scores(items: list[dict[str, Any]]) -> None:
    """
    沿用 threadscount 幾何平均哲學：
    綜合評分 = sqrt(搜尋量對數分 * 飆升動能分) × 100
    同時確保活躍中話題與靠前排序獲得合理權重
    """
    max_vol = max((x["volume"] for x in items), default=1000) or 1000
    max_growth = max((x["growth_pct"] for x in items), default=100) or 100
    log_max_vol = math.log10(max(max_vol, 10) + 1)
    log_max_growth = math.log10(max(max_growth, 10) + 1)

    n = max(len(items), 1)
    for idx, x in enumerate(items):
        vol_score = math.log10(max(x["volume"], 10) + 1) / log_max_vol
        growth_score = math.log10(max(x["growth_pct"], 10) + 1) / log_max_growth
        rank_score = 1.0 - (idx / (n * 1.45))
        # 幾何平均（聲量 × 動能）融合原始排序權重
        geom = math.sqrt(max(0.05, vol_score) * max(0.05, growth_score))
        composite = (geom * 0.72 + rank_score * 0.28) * 100.0
        x["composite_score"] = round(min(99.9, max(20.0, composite)), 1)

        # 火焰等級 (1~5 團火，仿 threadscount)
        if x["composite_score"] >= 86:
            x["flames"] = 5
        elif x["composite_score"] >= 76:
            x["flames"] = 4
        elif x["composite_score"] >= 66:
            x["flames"] = 3
        elif x["composite_score"] >= 54:
            x["flames"] = 2
        else:
            x["flames"] = 1


def load_history() -> dict[str, Any]:
    hist_path = DATA_DIR / "history.json"
    if hist_path.exists():
        try:
            return json.loads(hist_path.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"dates": [], "keyword_streaks": {}, "daily_emotion_counts": {}}


def build_summary(item: dict[str, Any]) -> str:
    if item["news"]:
        return item["news"][0]["title"]
    if item["related_queries"]:
        return "關聯熱搜：" + "、".join(item["related_queries"][:4])
    return f"台灣近 24 小時熱搜話題，搜尋量達 {item['volume']:,}+（飆升 +{item['growth_pct']}%）"


def main() -> int:
    now = dt.datetime.now(TZ_TW)
    today_str = now.strftime("%Y-%m-%d")
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    ARCHIVE_DIR.mkdir(parents=True, exist_ok=True)

    print(f"[info] Fetching Google Trends Taiwan ({today_str} {now.strftime('%H:%M')} +08:00)...")

    rss_map: dict[str, dict[str, Any]] = {}
    try:
        rss_map = parse_trends_rss()
        print(f"[info] Trends RSS loaded: {len(rss_map)} items")
    except Exception as exc:
        print(f"[warn] Trends RSS failed: {exc}", file=sys.stderr)

    raw_items: list[dict[str, Any]] = []
    source_mode = "google_trends_ds0"
    try:
        raw_items = parse_trends_page_ds0()
        print(f"[info] Trends ds:0 loaded: {len(raw_items)} items")
    except Exception as exc:
        print(f"[warn] Trends ds:0 failed ({exc}), falling back to RSS", file=sys.stderr)
        source_mode = "google_trends_rss_fallback"
        for i, (_, r) in enumerate(rss_map.items()):
            raw_items.append(
                {
                    "raw_rank": i + 1,
                    "keyword": r["keyword"],
                    "volume": r["volume"] or 1000,
                    "growth_pct": 500,
                    "related_queries": [],
                    "google_cats": [],
                    "started_at": now.isoformat(),
                    "is_active": True,
                    "news": r["news"],
                    "picture": r["picture"],
                }
            )

    if not raw_items:
        print("[error] No trending items fetched from any source!", file=sys.stderr)
        return 1

    # 挑選最具代表性的 Top 15（優先活躍中，保留 Google Trends 原始熱度順序）
    active_items = [x for x in raw_items if x.get("is_active", True)]
    pool = active_items if len(active_items) >= 15 else raw_items
    top15 = pool[:15]

    # 合併 RSS 新聞與縮圖，不足者以 Google News 台灣繁體補齊脈絡
    for item in top15:
        key = item["keyword"].lower()
        rss_hit = rss_map.get(key)
        if not rss_hit:
            # 嘗試模糊匹配（例如子字串命中）
            for rk, rv in rss_map.items():
                if rk in key or key in rk:
                    rss_hit = rv
                    break
        if rss_hit:
            item["news"] = rss_hit.get("news", [])
            item["picture"] = rss_hit.get("picture")
            if rss_hit.get("volume", 0) > item["volume"]:
                item["volume"] = rss_hit["volume"]

        if not item["news"]:
            item["news"] = fetch_google_news_for_keyword(item["keyword"], limit=2)

    # 計算綜合熱度分數
    compute_composite_scores(top15)

    # 讀取歷史資料，比對昨日排名給趨勢徽章 (new / up / stay / flat)
    history = load_history()
    prev_ranks: dict[str, int] = {}
    prev_dates = [d for d in history.get("dates", []) if d != today_str]
    if prev_dates:
        last_archive = ARCHIVE_DIR / f"{prev_dates[-1]}.json"
        if last_archive.exists():
            try:
                prev_doc = json.loads(last_archive.read_text(encoding="utf-8"))
                for t in prev_doc.get("top15", []):
                    prev_ranks[t["keyword"].lower()] = t["rank"]
            except Exception:
                pass

    # 重新依綜合評分排序 Top 15，並進行 6 大主題 + 10 大女性情緒 Tag 標註
    top15.sort(key=lambda x: (x["composite_score"], x["volume"], x["growth_pct"]), reverse=True)

    enriched_items: list[dict[str, Any]] = []
    for rank, item in enumerate(top15, start=1):
        corpus = " ".join(
            [item["keyword"]]
            + item["related_queries"]
            + [n["title"] for n in item["news"]]
        )
        cat_id = classify_category(item, corpus)
        cat_meta = CATEGORIES[cat_id]
        emotions, female_score, angle, hooks = tag_female_emotions(item, cat_id, corpus)

        kw_l = item["keyword"].lower()
        if not prev_ranks:
            trend_badge = "up" if item["growth_pct"] >= 800 else ("new" if rank <= 5 else "flat")
            rank_delta = 0
        elif kw_l not in prev_ranks:
            trend_badge = "new"
            rank_delta = 0
        else:
            rank_delta = prev_ranks[kw_l] - rank
            trend_badge = "up" if rank_delta > 0 else "flat"

        streak = int(history.get("keyword_streaks", {}).get(kw_l, 0)) + (
            0 if today_str in history.get("dates", []) else 1
        )
        streak = max(1, streak)

        enriched_items.append(
            {
                "rank": rank,
                "raw_rank": item["raw_rank"],
                "keyword": item["keyword"],
                "volume": item["volume"],
                "growth_pct": item["growth_pct"],
                "composite_score": item["composite_score"],
                "flames": item["flames"],
                "trend": trend_badge,
                "rank_delta": rank_delta,
                "streak_days": streak,
                "category_id": cat_id,
                "category_name": cat_meta["name"],
                "category_color": cat_meta["color"],
                "category_emoji": cat_meta["emoji"],
                "emotions": emotions,
                "primary_emotion_id": emotions[0]["id"],
                "female_score": female_score,
                "summary": build_summary(item),
                "content_angle": angle,
                "hooks": hooks,
                "related_queries": item["related_queries"],
                "news": item["news"],
                "picture": item["picture"],
                "started_at": item["started_at"],
                "trends_url": (
                    "https://trends.google.com/trends/explore?geo=TW&q="
                    + urllib.parse.quote(item["keyword"])
                ),
                "threads_search_url": (
                    "https://www.threads.net/search?q="
                    + urllib.parse.quote(item["keyword"])
                ),
            }
        )

    ai_used = maybe_enrich_with_gemini(enriched_items)

    # 統計 6 大主題分類佔比
    cat_counts: dict[str, int] = {k: 0 for k in CATEGORIES}
    for x in enriched_items:
        cat_counts[x["category_id"]] = cat_counts.get(x["category_id"], 0) + 1

    category_stats = [
        {
            **CATEGORIES[cid],
            "count": cnt,
            "pct": round(cnt / len(enriched_items) * 100, 1),
        }
        for cid, cnt in cat_counts.items()
        if cnt > 0
    ]
    category_stats.sort(key=lambda c: c["count"], reverse=True)

    # 統計 10 大女性情緒 Tag 命中概況
    emotion_stats = []
    for em in EMOTION_TAGS:
        eid = em["id"]
        matched_topics = [
            {
                "rank": x["rank"],
                "keyword": x["keyword"],
                "female_score": x["female_score"],
                "composite_score": x["composite_score"],
                "is_primary": x["primary_emotion_id"] == eid,
            }
            for x in enriched_items
            if any(e["id"] == eid for e in x["emotions"])
        ]
        avg_heat = (
            round(sum(t["female_score"] for t in matched_topics) / len(matched_topics), 1)
            if matched_topics
            else 0
        )
        emotion_stats.append(
            {
                "id": eid,
                "name": em["name"],
                "emoji": em["emoji"],
                "color": em["color"],
                "desc": em["desc"],
                "hook_style": em["hook_style"],
                "audience_appeal": em["audience_appeal"],
                "count": len(matched_topics),
                "primary_count": sum(1 for t in matched_topics if t["is_primary"]),
                "avg_female_score": avg_heat,
                "topics": matched_topics,
            }
        )

    # 產出完整今日資料檔
    payload = {
        "schema_version": "1.0",
        "date": today_str,
        "generated_at": now.isoformat(),
        "next_update_hint": (now + dt.timedelta(hours=24)).strftime("%Y-%m-%d %H:%M +08:00"),
        "source": {
            "primary": TRENDS_PAGE_URL,
            "mode": source_mode,
            "total_scanned": len(raw_items),
            "ai_enriched": ai_used,
        },
        "summary_metrics": {
            "top_count": len(enriched_items),
            "total_volume": sum(x["volume"] for x in enriched_items),
            "avg_female_score": round(
                sum(x["female_score"] for x in enriched_items) / len(enriched_items), 1
            ),
            "top_emotion": max(emotion_stats, key=lambda e: (e["count"], e["avg_female_score"]))["name"],
            "top_category": category_stats[0]["name"] if category_stats else "美食生活",
        },
        "categories": category_stats,
        "emotion_tags": emotion_stats,
        "top15": enriched_items,
    }

    # 寫入 latest.json 與每日封存檔
    (DATA_DIR / "latest.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    (ARCHIVE_DIR / f"{today_str}.json").write_text(
        json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # 更新 history.json（保留近 30 天索引與情緒走勢）
    dates = sorted(set(history.get("dates", []) + [today_str]))[-30:]
    streaks = {x["keyword"].lower(): x["streak_days"] for x in enriched_items}
    daily_emotions = history.get("daily_emotion_counts", {})
    daily_emotions[today_str] = {e["id"]: e["count"] for e in emotion_stats}
    # 僅保留近 30 天
    daily_emotions = {d: daily_emotions[d] for d in dates if d in daily_emotions}

    history_out = {
        "updated_at": now.isoformat(),
        "dates": dates,
        "keyword_streaks": streaks,
        "daily_emotion_counts": daily_emotions,
        "archive_index": [
            {
                "date": d,
                "file": f"data/archive/{d}.json",
            }
            for d in reversed(dates)
        ],
    }
    (DATA_DIR / "history.json").write_text(
        json.dumps(history_out, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print(
        f"[ok] Saved Top 15 ({today_str}) | Top #1: {enriched_items[0]['keyword']} "
        f"| Top Emotion: {payload['summary_metrics']['top_emotion']} "
        f"| Avg Female Appeal: {payload['summary_metrics']['avg_female_score']}%"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
