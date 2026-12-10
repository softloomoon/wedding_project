"""스레드 예약 글 올리기 (GitHub Actions 'Threads 예약 글 올리기'에서 실행돼요).

예약 목록은 threads-queue 브랜치의 queue.json 에 있어요.
  [{"id": "2026-12-11-1", "at": "2026-12-11T12:30:00+09:00",
    "text": "본문", "reply": "첫 댓글 (선택, 링크는 여기에)", "topic": "결혼준비 (주제 태그, 선택)"}]
시간이 된 글을 올리고 posted.json 으로 옮겨요. 3번 실패하면 failed.json 으로 옮겨요.
"""
import json
import os
import random
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

API = "https://graph.threads.net/v1.0"
TOKEN = os.environ.get("THREADS_TOKEN", "")
QDIR = os.environ.get("QUEUE_DIR", "queue")


def call(method, path, params):
    params = {**params, "access_token": TOKEN}
    data = urllib.parse.urlencode(params).encode()
    url = f"{API}/{path}"
    if method == "GET":
        url += "?" + data.decode()
        data = None
    req = urllib.request.Request(url, data=data, method=method)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        raise RuntimeError(f"HTTP {e.code}: {body[:300]}")


def publish(text, reply_to=None, topic=None):
    params = {"media_type": "TEXT", "text": text}
    if topic:  # 주제 태그 (글 하나에 하나, 마침표·& 는 쓸 수 없어요)
        params["topic_tag"] = topic.replace(".", "").replace("&", "")[:50]
    if reply_to:
        params["reply_to_id"] = reply_to
    container = call("POST", "me/threads", params)["id"]
    for _ in range(10):  # 컨테이너가 준비될 때까지 기다려요
        time.sleep(6)
        st = call("GET", container, {"fields": "status,error_message"})
        if st.get("status") == "FINISHED":
            break
        if st.get("status") in ("ERROR", "EXPIRED"):
            raise RuntimeError(f"컨테이너 오류: {st}")
    media_id = call("POST", "me/threads_publish", {"creation_id": container})["id"]
    return media_id


def load(name):
    p = os.path.join(QDIR, name)
    if not os.path.exists(p):
        return []
    with open(p, encoding="utf-8") as f:
        return json.load(f) or []


def save(name, data):
    with open(os.path.join(QDIR, name), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


THANKS = [
    "와 주셔서 고마워요! 좋은 하루 보내세요 💐",
    "들러 주셔서 감사해요 😊 자주 놀러 와 주세요!",
    "따뜻한 댓글 고마워요 💌 오늘도 행복한 하루 되세요!",
    "반가워요! 댓글 남겨 주셔서 감사합니다 🙏",
    "고마워요 🤍 저도 놀러 갈게요!",
    "댓글 감사해요! 기분 좋은 하루 보내세요 ✨",
    "와 줘서 고마워요 🥰 앞으로도 자주 봬요!",
    "감사합니다! 오늘도 화이팅이에요 💪",
]
REPLY_DAYS = 14   # 올린 지 이만큼 지난 글까지 댓글을 확인해요
REPLY_MAX = 1     # 한 번 실행에 다는 답글 수
REPLY_PER_HOUR = 2  # 최근 1시간 동안 다는 답글 최대 수
REPLY_CHANCE = 0.4  # 10분마다 실행될 때 답글을 달 확률 (시간이 랜덤하게 흩어지도록)
# 자동 감사 답글: 기본으로 켜져 있어요. 끄려면 저장소 변수 THREADS_AUTO_REPLY 를 0 으로 만들어요
AUTO_REPLY = (os.environ.get("THREADS_AUTO_REPLY") or "1") != "0"


def thank_replies(posted, now):
    """내 글에 달린 댓글에 감사 답글을 달아요. 물음표(?)가 있는 댓글은 직접 답하도록 남겨 둬요."""
    log = [t for t in load("reply_log.json")
           if (now - datetime.fromisoformat(t)).total_seconds() < 3600]
    if len(log) >= REPLY_PER_HOUR or random.random() > REPLY_CHANCE:
        save("reply_log.json", log)
        return
    done = set(load("replied.json"))
    asks = load("questions.json")
    asked = {a["id"] for a in asks}
    me = call("GET", "me", {"fields": "username"}).get("username", "")
    sent = 0
    for item in reversed(posted):
        if sent >= REPLY_MAX:
            break
        if not item.get("media_id") or not item.get("posted_at"):
            continue
        if (now - datetime.fromisoformat(item["posted_at"])).days > REPLY_DAYS:
            continue
        try:
            replies = call("GET", f"{item['media_id']}/replies", {"fields": "id,text,username"}).get("data", [])
        except Exception as e:  # noqa: BLE001
            print(f"댓글 읽기 실패: {item['id']} - {e}")
            continue
        for r in replies:
            if sent >= REPLY_MAX:
                break
            rid, who, text = r.get("id"), r.get("username", ""), r.get("text", "") or ""
            if not rid or rid in done or who == me or rid == item.get("reply_id"):
                continue
            if "?" in text or "？" in text:
                if rid not in asked:
                    asks.append({"id": rid, "post": item.get("permalink", ""), "username": who, "text": text})
                    asked.add(rid)
                    print(f"질문 댓글(직접 답해 주세요): @{who} {text[:60]}")
                done.add(rid)
                continue
            try:
                time.sleep(random.randint(20, 240))
                publish(random.choice(THANKS), reply_to=rid)
                sent += 1
                log.append(datetime.now(timezone.utc).isoformat())
                print(f"감사 답글: @{who}")
            except Exception as e:  # noqa: BLE001
                print(f"답글 실패: @{who} - {e}")
            done.add(rid)
    save("replied.json", sorted(done))
    save("reply_log.json", log)
    save("questions.json", asks)


def main():
    if not TOKEN:
        print("THREADS_TOKEN 시크릿이 없어요. 저장소 Settings → Secrets → Actions 에 등록해 주세요.")
        sys.exit(1)
    try:
        print(f"연결된 스레드 계정: @{call('GET', 'me', {'fields': 'username'}).get('username')}")
    except Exception as e:  # noqa: BLE001
        print(f"스레드 연결 실패 (토큰을 확인해 주세요): {e}")
        sys.exit(1)
    queue, posted, failed = load("queue.json"), load("posted.json"), load("failed.json")
    now = datetime.now(timezone.utc)
    keep, problems = [], 0
    published = 0
    for item in sorted(queue, key=lambda x: x.get("at", "")):
        at = datetime.fromisoformat(item["at"])
        if at.tzinfo is None:
            at = at.replace(tzinfo=timezone.utc)
        if at > now or published >= 1:  # 한 번 실행에 새 글은 1개만 (밀린 글이 한꺼번에 올라가지 않게)
            keep.append(item)
            continue
        try:
            mid = item.get("media_id") or publish(item["text"], topic=item.get("topic"))
            item["media_id"] = mid
            if item.get("reply") and not item.get("reply_id"):
                time.sleep(20)
                item["reply_id"] = publish(item["reply"], reply_to=mid)
            link = call("GET", mid, {"fields": "permalink"}).get("permalink", "")
            item["permalink"], item["posted_at"] = link, now.isoformat()
            posted.append(item)
            published += 1
            print(f"올림: {item['id']} → {link}")
        except Exception as e:  # noqa: BLE001
            problems += 1
            item["tries"] = item.get("tries", 0) + 1
            item["last_error"] = str(e)
            print(f"실패 ({item['tries']}회): {item['id']} - {e}")
            (failed if item["tries"] >= 3 else keep).append(item)
    save("queue.json", keep)
    save("posted.json", posted)
    save("failed.json", failed)
    try:
        # 답글은 켜져 있을 때만, 한 시간에 최대 2개를 랜덤한 시간에 달아요
        if AUTO_REPLY:
            thank_replies(posted, now)
    except Exception as e:  # noqa: BLE001
        print(f"댓글 답글 단계 오류: {e}")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
