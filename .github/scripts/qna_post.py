"""질문방에 글을 올리는 스크립트 (GitHub Actions 'QnA 글 올리기'에서 실행돼요).

POSTS 환경변수에 JSON 배열을 넣어요.
  질문: {"type": "question", "topic": "결혼 준비 및 비용", "title": "스드메 추가금", "body": "..."}
  운영자 답변: {"type": "answer", "id": 16, "body": "..."}
질문은 익명 질문자로, 답변은 QNA_ADMIN_KEY(관리자 비밀번호)로 '운영자' 의견으로 올라가요.
질문끼리는 사이트의 연속 등록 제한(2분) 때문에 130초씩 띄워서 올려요.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

SITE = "https://wedding-project.com"
TOPICS = ["결혼 준비 및 비용", "연인 관계 및 가치관", "예식 및 신혼생활", "기타 궁금한 점"]
QUESTION_GAP = 130


def post(path, data, headers=None):
    req = urllib.request.Request(
        SITE + path,
        data=json.dumps(data).encode("utf-8"),
        headers={"Content-Type": "application/json", "User-Agent": "wedding-project-actions", **(headers or {})},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read().decode("utf-8") or "{}")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8") or "{}")
        except Exception:
            return e.code, {}


def main():
    posts = json.loads(os.environ.get("POSTS") or "[]")
    if isinstance(posts, dict):
        posts = [posts]
    admin_key = os.environ.get("QNA_ADMIN_KEY", "")
    failed = 0
    last_question = 0.0
    for i, p in enumerate(posts, 1):
        kind = p.get("type")
        if kind == "question":
            wait = QUESTION_GAP - (time.time() - last_question)
            if last_question and wait > 0:
                time.sleep(wait)
            topic = p.get("topic") if p.get("topic") in TOPICS else TOPICS[3]
            code, res = post("/api/questions", {
                "topic": topic, "title": p.get("title", ""), "body": p.get("body", ""),
                "agree": True, "notify": False, "elapsed": 45000,
            })
            last_question = time.time()
            if res.get("ok"):
                print(f"[{i}] 질문 올림: {p.get('title')} → {SITE}/qna/?id={res.get('id')}")
            else:
                failed += 1
                print(f"[{i}] 질문 실패 ({code} {res.get('reason')}): {p.get('title')}")
        elif kind == "answer":
            if not admin_key:
                failed += 1
                print(f"[{i}] 답변 건너뜀: GitHub 시크릿 QNA_ADMIN_KEY 가 없어요")
                continue
            qid = int(p.get("id"))
            code, res = post(f"/api/questions/{qid}/comments", {"body": p.get("body", "")}, {"X-Admin-Key": admin_key})
            if res.get("ok"):
                print(f"[{i}] 운영자 답변 올림 → {SITE}/qna/?id={qid}")
            else:
                failed += 1
                print(f"[{i}] 답변 실패 ({code} {res.get('reason')}): 질문 {qid}")
        else:
            failed += 1
            print(f"[{i}] 알 수 없는 종류: {kind}")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
