/* Wedding Project Worker — 익명 질문방
   - 정적 파일(index.html, qna/, test3/ ...)은 ASSETS 로 그대로 내보냅니다.
   - /api/* 는 익명 질문방 API 입니다. 데이터는 Durable Object(SQLite) 하나에 저장합니다.

   설정 (Cloudflare 대시보드 > Workers > wedding-project > Settings > Variables and Secrets)
   - ADMIN_EMAIL        (wrangler.jsonc vars) 새 질문·의견 알림을 받을 운영자 메일
   - REVIEW_QUESTIONS   (wrangler.jsonc vars) "true" 면 새 질문은 운영자 승인 후 공개
   - ADMIN_KEY          (Secret) 관리자 페이지 비밀번호 + 메일 속 승인 링크 서명용. 없으면 검토 없이 바로 공개됩니다.
   - MAIL_WEBHOOK_URL   (Secret) 메일 발송용 Google Apps Script 웹앱 주소 (apps-script/mail-relay.gs)
   - MAIL_SECRET        (Secret) 위 Apps Script 에 넣은 SECRET 과 같은 값
   - TURNSTILE_SITE_KEY (vars, 선택) / TURNSTILE_SECRET (Secret, 선택) Cloudflare Turnstile 스팸 방지
   - BANNED_WORDS       (vars, 선택) 쉼표로 구분한 추가 금칙어

   공개 API 는 이메일 주소를 절대 돌려주지 않습니다.
*/
import { DurableObject } from "cloudflare:workers";
/* 사주 계산 (브라우저와 같은 파일). 상세 풀이 메일을 만들 때 써요. */
import "./saju/saju.js";
import "./saju/data.js";
import "./saju/y2027.js";
/* 테스트 목록 (iframe 처음 높이를 미리 잡는 데 써요) */
import "./tests-data.js";
/* 사이트맵의 글마다 마지막 수정 날짜 (tools/sitemap-lastmod.mjs 가 만들어요) */
import { SITEMAP_LASTMOD } from "./sitemap-lastmod.js";

const DAY = 24 * 60 * 60 * 1000;
const TOPICS = ["결혼 준비 및 비용", "연인 관계 및 가치관", "예식 및 신혼생활", "기타 궁금한 점"];
const LIMITS = {
  question: { min: 5, max: 1000, gapMs: 2 * 60 * 1000, perDay: 5 },
  title: { min: 5, max: 60 },
  comment: { min: 2, max: 500, gapMs: 20 * 1000, perDay: 30 },
  feedback: { max: 1000, gapMs: 10 * 1000, perDay: 20, shot: 600000 },
};
const MIN_FILL_MS = 3000; // 폼을 연 지 3초 안에 보낸 글은 자동 등록으로 봅니다
const MAX_LINKS = 1;
const REPORT_HIDE_AT = 3; // 서로 다른 방문자 3명이 신고하면 자동으로 숨깁니다

/* 금칙어 (띄어쓰기·기호를 빼고 비교). 필요하면 wrangler.jsonc 의 BANNED_WORDS 로 더 넣을 수 있어요. */
const BANNED = [
  "씨발", "시발", "ㅆㅂ", "ㅅㅂ", "병신", "븅신", "ㅂㅅ", "개새끼", "개새기", "좆", "지랄", "미친년", "미친놈", "니애미", "느금마", "엠창", "걸레년",
  "카지노", "바카라", "토토사이트", "먹튀", "대출문의", "출장안마", "출장마사지", "오픈채팅방", "텔레그램", "수익보장", "고수익", "부업문의", "비아그라",
];
/* 공개 글에 넣으면 안 되는 개인정보 */
const PRIVATE_PATTERNS = [
  [/01[016789][\s.\-]?\d{3,4}[\s.\-]?\d{4}/, "phone"],
  [/\b0\d{1,2}[\s.\-]\d{3,4}[\s.\-]\d{4}\b/, "phone"],
  [/[^\s@]+@[^\s@]+\.[a-z]{2,}/i, "email_in_body"],
  [/\d{6}[\s\-]?[1-4]\d{6}/, "rrn"],
];

/* ───────── 저장소 (Durable Object) ───────── */
export class QuestionBoard extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    const schema = [
      `CREATE TABLE IF NOT EXISTS qna_questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        created_at INTEGER NOT NULL,
        topic TEXT NOT NULL,
        title TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL,
        email TEXT,
        notify INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'pending',
        views INTEGER NOT NULL DEFAULT 0,
        comment_count INTEGER NOT NULL DEFAULT 0,
        last_activity INTEGER NOT NULL,
        is_notice INTEGER NOT NULL DEFAULT 0,
        is_admin INTEGER NOT NULL DEFAULT 0,
        manage_hash TEXT,
        report_count INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS qna_comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        body TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'public',
        likes INTEGER NOT NULL DEFAULT 0,
        report_count INTEGER NOT NULL DEFAULT 0,
        is_admin INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE INDEX IF NOT EXISTS qna_comments_q ON qna_comments(question_id, id)`,
      `CREATE TABLE IF NOT EXISTS qna_rate (key TEXT NOT NULL, kind TEXT NOT NULL, at INTEGER NOT NULL)`,
      `CREATE INDEX IF NOT EXISTS qna_rate_k ON qna_rate(key, kind, at)`,
      `CREATE TABLE IF NOT EXISTS qna_likes (comment_id INTEGER NOT NULL, key TEXT NOT NULL, PRIMARY KEY(comment_id, key))`,
      `CREATE TABLE IF NOT EXISTS qna_reports (kind TEXT NOT NULL, target_id INTEGER NOT NULL, key TEXT NOT NULL, at INTEGER NOT NULL, reason TEXT, PRIMARY KEY(kind, target_id, key))`,
      /* 결혼 가치관 맞춰보기: 두 사람의 답을 초대 코드로 이어 주는 저장소 */
      `CREATE TABLE IF NOT EXISTS values_pairs (code TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT, created_at INTEGER NOT NULL, b_at INTEGER)`,
      /* 외국어판 '이상한 글 알려 주기': 번역이 어색한 곳을 외국인 방문자가 알려 줘요 */
      `CREATE TABLE IF NOT EXISTS i18n_feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at INTEGER NOT NULL, lang TEXT NOT NULL, page TEXT NOT NULL, section TEXT, quote TEXT, message TEXT, shot TEXT, status TEXT NOT NULL DEFAULT 'new')`,
      `CREATE TABLE IF NOT EXISTS qna_views (question_id INTEGER NOT NULL, key TEXT NOT NULL, day INTEGER NOT NULL, PRIMARY KEY(question_id, key, day))`,
      /* 테스트를 끝까지 한(결과를 본) 횟수: 날짜별로 세요. 홈 슬라이드를 많이 한 순서로 보여 주는 데 써요 */
      `CREATE TABLE IF NOT EXISTS test_plays (day INTEGER NOT NULL, id TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day, id))`
    ];
    for (const q of schema) this.sql.exec(q);
    /* 제목 칸이 생기기 전에 만든 저장소에는 title 칸을 추가합니다 (이미 있으면 그냥 넘어가요) */
    try { this.sql.exec("ALTER TABLE qna_questions ADD COLUMN title TEXT NOT NULL DEFAULT ''"); } catch (e) {}
    /* 운영자 질문 표시 칸 (예전 저장소에는 추가) */
    try { this.sql.exec("ALTER TABLE qna_questions ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0"); } catch (e) {}
    try { this.sql.exec("ALTER TABLE qna_comments ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0"); } catch (e) {}
  }

  rows(q, ...b) { return this.sql.exec(q, ...b).toArray(); }
  first(q, ...b) { return this.rows(q, ...b)[0] || null; }

  /* 스팸 방지: 같은 접속자의 연속 등록 / 하루 등록 수 / 같은 글 반복 */
  checkRate(key, kind, body) {
    const now = Date.now(), lim = LIMITS[kind];
    this.sql.exec("DELETE FROM qna_rate WHERE at < ?", now - DAY);
    const last = this.first("SELECT MAX(at) AS at FROM qna_rate WHERE key = ? AND kind = ?", key, kind);
    if (last && last.at && now - last.at < lim.gapMs) return "too_fast";
    const n = this.first("SELECT COUNT(*) AS n FROM qna_rate WHERE key = ? AND kind = ?", key, kind).n;
    if (n >= lim.perDay) return "daily_limit";
    const table = kind === "question" ? "qna_questions" : "qna_comments";
    if (this.first(`SELECT id FROM ${table} WHERE body = ? AND created_at > ? LIMIT 1`, body, now - DAY)) return "duplicate";
    return null;
  }
  hit(key, kind) { this.sql.exec("INSERT INTO qna_rate (key, kind, at) VALUES (?, ?, ?)", key, kind, Date.now()); }

  /* 관리자 비밀번호 실패 제한: 같은 접속자가 15분 안에 10번 틀리면 그 뒤로는 429로 막아요.
     기존 qna_rate 표를 그대로 써서 스키마 변경이 없어요. */
  adminFailState(key) {
    const now = Date.now(), WINDOW = 15 * 60 * 1000, MAX = 10;
    this.sql.exec("DELETE FROM qna_rate WHERE kind = 'admin-fail' AND at < ?", now - WINDOW);
    const rows = this.rows("SELECT at FROM qna_rate WHERE key = ? AND kind = 'admin-fail' ORDER BY at ASC", key);
    if (rows.length < MAX) return { locked: false, fails: rows.length };
    return { locked: true, fails: rows.length, retryAfter: Math.max(1, Math.ceil((rows[0].at + WINDOW - now) / 1000)) };
  }
  adminFailHit(key) { this.hit(key, "admin-fail"); }
  adminFailClear(key) { this.sql.exec("DELETE FROM qna_rate WHERE key = ? AND kind = 'admin-fail'", key); }

  /* 초대 코드 조회 실패 제한: 같은 접속자가 1시간 안에 30번 틀리면 그 뒤 실패 응답을 429로 바꿔요.
     맞는 코드를 넣은 조회는 막지 않아요 (코드를 아는 것 자체가 열쇠라서요). */
  pairMissState(key) {
    const now = Date.now(), WINDOW = 60 * 60 * 1000, MAX = 30;
    this.sql.exec("DELETE FROM qna_rate WHERE kind = 'pair-miss' AND at < ?", now - WINDOW);
    const rows = this.rows("SELECT at FROM qna_rate WHERE key = ? AND kind = 'pair-miss' ORDER BY at ASC", key);
    if (rows.length < MAX) return { limited: false };
    return { limited: true, retryAfter: Math.max(1, Math.ceil((rows[0].at + WINDOW - now) / 1000)) };
  }
  pairMissHit(key) { this.hit(key, "pair-miss"); }

  listQuestions(sort, limit, offset) {
    const order = sort === "popular"
      ? "(last_activity > ?) DESC, comment_count DESC, views DESC, id DESC"
      : "id DESC";
    const args = sort === "popular" ? [Date.now() - 30 * DAY] : [];
    const items = this.rows(
      `SELECT id, created_at, topic, COALESCE(NULLIF(title, ''), substr(body, 1, 60)) AS title, body, views, comment_count, is_admin FROM qna_questions WHERE status = 'public' AND is_notice = 0 ORDER BY ${order} LIMIT ? OFFSET ?`,
      ...args, limit, offset
    );
    const total = this.first("SELECT COUNT(*) AS n FROM qna_questions WHERE status = 'public' AND is_notice = 0").n;
    const notices = this.rows("SELECT id, created_at, topic, COALESCE(NULLIF(title, ''), substr(body, 1, 60)) AS title, body, views, comment_count, 1 AS is_notice FROM qna_questions WHERE status = 'public' AND is_notice = 1 ORDER BY id DESC LIMIT 3");
    return { total, items, notices };
  }

  /* ───── 결혼 가치관 맞춰보기 (초대 코드) ───── */
  pairRate(key) {
    const now = Date.now();
    this.sql.exec("DELETE FROM qna_rate WHERE at < ?", now - DAY);
    const n = this.first("SELECT COUNT(*) AS n FROM qna_rate WHERE key = ? AND kind = 'pair'", key).n;
    if (n >= 60) return "daily_limit";
    this.sql.exec("INSERT INTO qna_rate (key, kind, at) VALUES (?, 'pair', ?)", key, now);
    return null;
  }
  /* 상세 풀이 메일: 하루 보내는 양 제한 (같은 접속 6통, 같은 메일 주소 3통, 전체 250통 — Brevo 무료 하루 300통 안에서)
     mailQuota 는 남은 양만 확인하고, 실제로 보내진 뒤에 mailUsed 로 셉니다. 보내기에 실패하면 횟수를 쓰지 않아요. */
  mailQuota(ipKey, toKey, max) {
    const now = Date.now(), DAY = 86400000;
    this.sql.exec("DELETE FROM qna_rate WHERE at < ?", now - DAY);
    const n = (key, kind) => this.first("SELECT COUNT(*) AS n FROM qna_rate WHERE key = ? AND kind = ?", key, kind).n;
    if (n("all", "mail-all") >= (max || 250)) return { ok: false, reason: "daily_full" };
    if (n(ipKey, "mail-ip") >= 6 || n(toKey, "mail-to") >= 3) return { ok: false, reason: "rate_limited" };
    return { ok: true };
  }
  /* 테스트 결과를 본 횟수 +1. 같은 접속자가 같은 테스트를 하루에 여러 번 해도 한 번만 세요 */
  play(key, id) {
    const now = Date.now(), day = Math.floor((now + 9 * 3600000) / DAY);
    this.sql.exec("DELETE FROM qna_rate WHERE at < ?", now - DAY);
    if (this.first("SELECT 1 AS x FROM qna_rate WHERE key = ? AND kind = ?", key, "play:" + id)) return { ok: true, dup: true };
    this.sql.exec("INSERT INTO qna_rate (key, kind, at) VALUES (?, ?, ?)", key, "play:" + id, now);
    this.sql.exec("INSERT INTO test_plays (day, id, n) VALUES (?, ?, 1) ON CONFLICT(day, id) DO UPDATE SET n = n + 1", day, id);
    this.sql.exec("DELETE FROM test_plays WHERE day < ?", day - 120);
    return { ok: true };
  }
  /* 최근 days일 동안 테스트별로 결과를 본 횟수 */
  popular(days) {
    const day = Math.floor((Date.now() + 9 * 3600000) / DAY);
    const out = {};
    for (const r of this.rows("SELECT id, SUM(n) AS n FROM test_plays WHERE day > ? GROUP BY id", day - (days || 30))) out[r.id] = r.n;
    return out;
  }
  mailUsed(ipKey, toKey) {
    const now = Date.now();
    for (const [k, kind] of [["all", "mail-all"], [ipKey, "mail-ip"], [toKey, "mail-to"]]) this.sql.exec("INSERT INTO qna_rate (key, kind, at) VALUES (?, ?, ?)", k, kind, now);
    return { ok: true };
  }
  pairCreate(a, key) {
    /* 6개월이 지난 기록은 지워요 (개인정보처리방침 3번) */
    this.sql.exec("DELETE FROM values_pairs WHERE created_at < ?", Date.now() - 183 * DAY);
    const why = this.pairRate(key);
    if (why) return { ok: false, reason: why };
    const AL = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    for (let t = 0; t < 20; t++) {
      let code = "";
      const r = crypto.getRandomValues(new Uint8Array(6));
      for (let i = 0; i < 6; i++) code += AL[r[i] % AL.length];
      if (this.first("SELECT code FROM values_pairs WHERE code = ?", code)) continue;
      this.sql.exec("INSERT INTO values_pairs (code, a, created_at) VALUES (?, ?, ?)", code, a, Date.now());
      return { ok: true, code };
    }
    return { ok: false, reason: "busy" };
  }
  pairGet(code) {
    const r = this.first("SELECT code, a, b, created_at FROM values_pairs WHERE code = ?", code);
    if (!r) return null;
    /* 조회할 때도 6개월 만료를 확인해요 (정리 전이라도 지난 코드는 읽히지 않게) */
    if (r.created_at < Date.now() - 183 * DAY) {
      this.sql.exec("DELETE FROM values_pairs WHERE code = ?", code);
      return null;
    }
    return { code: r.code, a: JSON.parse(r.a), b: r.b ? JSON.parse(r.b) : null };
  }
  pairSetB(code, b) {
    const r = this.first("SELECT b FROM values_pairs WHERE code = ?", code);
    if (!r) return { ok: false, reason: "not_found" };
    if (r.b) return { ok: false, reason: "already_done" };
    this.sql.exec("UPDATE values_pairs SET b = ?, b_at = ? WHERE code = ? AND b IS NULL", b, Date.now(), code);
    return { ok: true };
  }

  /* 사이트 검색: 공개된 질문의 제목·본문에서 찾아요 (단어마다 모두 들어 있어야 해요) */
  searchQuestions(terms, limit) {
    const where = terms.map(() => "(title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\')").join(" AND ");
    const args = [];
    terms.forEach((t) => { const v = "%" + t.replace(/[\\%_]/g, (c) => "\\" + c) + "%"; args.push(v, v); });
    return this.rows(
      `SELECT id, created_at, COALESCE(NULLIF(title, ''), substr(body, 1, 60)) AS title, body, comment_count, is_admin, is_notice FROM qna_questions WHERE status = 'public' AND ${where} ORDER BY id DESC LIMIT ?`,
      ...args, limit
    );
  }

  getQuestion(id) {
    const q = this.first("SELECT id, created_at, topic, COALESCE(NULLIF(title, ''), substr(body, 1, 60)) AS title, body, views, comment_count, is_notice, is_admin FROM qna_questions WHERE id = ? AND status = 'public'", id);
    if (!q) return null;
    const comments = this.rows("SELECT id, created_at, body, likes, is_admin FROM qna_comments WHERE question_id = ? AND status = 'public' ORDER BY id ASC", id);
    return { question: q, comments };
  }

  addQuestion({ key, topic, title, body, email, publish, manageHash }) {
    const why = this.checkRate(key, "question", body);
    if (why) return { ok: false, reason: why };
    this.hit(key, "question");
    const now = Date.now();
    const row = this.first(
      "INSERT INTO qna_questions (created_at, topic, title, body, email, notify, status, last_activity, manage_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
      now, topic, title, body, email || null, email ? 1 : 0, publish ? "public" : "pending", now, manageHash
    );
    return { ok: true, id: row.id, status: publish ? "public" : "pending" };
  }

  addComment({ key, questionId, body, admin }) {
    const q = this.first("SELECT id, COALESCE(NULLIF(title, ''), substr(body, 1, 60)) AS title, email, notify FROM qna_questions WHERE id = ? AND status = 'public'", questionId);
    if (!q) return { ok: false, reason: "not_found" };
    if (!admin) {
      const why = this.checkRate(key, "comment", body);
      if (why) return { ok: false, reason: why };
      this.hit(key, "comment");
    }
    const now = Date.now();
    const c = this.first("INSERT INTO qna_comments (question_id, created_at, body, is_admin) VALUES (?, ?, ?, ?) RETURNING id, created_at, body, likes, is_admin", questionId, now, body, admin ? 1 : 0);
    this.recount(questionId, now);
    return { ok: true, comment: c, question: { id: q.id, title: q.title, email: q.notify ? q.email : null } };
  }

  recount(questionId, touch) {
    const n = this.first("SELECT COUNT(*) AS n FROM qna_comments WHERE question_id = ? AND status = 'public'", questionId).n;
    if (touch) this.sql.exec("UPDATE qna_questions SET comment_count = ?, last_activity = ? WHERE id = ?", n, touch, questionId);
    else this.sql.exec("UPDATE qna_questions SET comment_count = ? WHERE id = ?", n, questionId);
  }

  addView(questionId, key) {
    const day = Math.floor(Date.now() / DAY);
    this.sql.exec("DELETE FROM qna_views WHERE day < ?", day - 1);
    const before = this.first("SELECT 1 AS x FROM qna_views WHERE question_id = ? AND key = ? AND day = ?", questionId, key, day);
    if (before) return { ok: true };
    this.sql.exec("INSERT INTO qna_views (question_id, key, day) VALUES (?, ?, ?)", questionId, key, day);
    this.sql.exec("UPDATE qna_questions SET views = views + 1 WHERE id = ? AND status = 'public'", questionId);
    return { ok: true };
  }

  like(commentId, key) {
    const c = this.first("SELECT id, likes FROM qna_comments WHERE id = ? AND status = 'public'", commentId);
    if (!c) return { ok: false, reason: "not_found" };
    if (this.first("SELECT 1 AS x FROM qna_likes WHERE comment_id = ? AND key = ?", commentId, key)) return { ok: true, likes: c.likes, already: true };
    this.sql.exec("INSERT INTO qna_likes (comment_id, key) VALUES (?, ?)", commentId, key);
    const likes = this.first("UPDATE qna_comments SET likes = likes + 1 WHERE id = ? RETURNING likes", commentId).likes;
    return { ok: true, likes };
  }

  report(kind, id, key, reason) {
    const table = kind === "q" ? "qna_questions" : "qna_comments";
    const t = this.first(`SELECT id, ${kind === "q" ? "title || ' / ' || body AS body" : "body"}, status, report_count FROM ${table} WHERE id = ?`, id);
    if (!t || t.status !== "public") return { ok: false, reason: "not_found" };
    if (this.first("SELECT 1 AS x FROM qna_reports WHERE kind = ? AND target_id = ? AND key = ?", kind, id, key)) return { ok: true, already: true };
    this.sql.exec("INSERT INTO qna_reports (kind, target_id, key, at, reason) VALUES (?, ?, ?, ?, ?)", kind, id, key, Date.now(), reason);
    const count = this.first(`UPDATE ${table} SET report_count = report_count + 1 WHERE id = ? RETURNING report_count`, id).report_count;
    let autoHidden = false;
    if (count >= REPORT_HIDE_AT) {
      this.sql.exec(`UPDATE ${table} SET status = 'hidden' WHERE id = ?`, id);
      if (kind === "c") this.recount(this.first("SELECT question_id FROM qna_comments WHERE id = ?", id).question_id);
      autoHidden = true;
    }
    return { ok: true, count, autoHidden, body: t.body };
  }

  /* 질문자 비밀 관리 링크 */
  manageGet(id, hash) {
    const q = this.first("SELECT id, created_at, topic, COALESCE(NULLIF(title, ''), substr(body, 1, 60)) AS title, body, status, notify, (email IS NOT NULL) AS has_email, comment_count, views, manage_hash FROM qna_questions WHERE id = ?", id);
    if (!q || !q.manage_hash || q.manage_hash !== hash || q.status === "deleted") return null;
    delete q.manage_hash;
    return q;
  }
  manageDo(id, hash, action, email) {
    const q = this.manageGet(id, hash);
    if (!q) return { ok: false, reason: "not_found" };
    if (action === "notify_off") this.sql.exec("UPDATE qna_questions SET notify = 0 WHERE id = ?", id);
    else if (action === "notify_on") {
      if (email) this.sql.exec("UPDATE qna_questions SET email = ?, notify = 1 WHERE id = ?", email, id);
      else if (q.has_email) this.sql.exec("UPDATE qna_questions SET notify = 1 WHERE id = ?", id);
      else return { ok: false, reason: "email" };
    } else if (action === "delete") {
      this.deleteQuestion(id);
      return { ok: true, deleted: true };
    } else return { ok: false, reason: "bad_request" };
    return { ok: true, question: this.manageGet(id, hash) };
  }

  deleteQuestion(id) {
    this.sql.exec("DELETE FROM qna_likes WHERE comment_id IN (SELECT id FROM qna_comments WHERE question_id = ?)", id);
    this.sql.exec("DELETE FROM qna_comments WHERE question_id = ?", id);
    this.sql.exec("DELETE FROM qna_reports WHERE kind = 'q' AND target_id = ?", id);
    this.sql.exec("DELETE FROM qna_views WHERE question_id = ?", id);
    this.sql.exec("DELETE FROM qna_questions WHERE id = ?", id);
  }
  deleteComment(id) {
    const c = this.first("SELECT question_id FROM qna_comments WHERE id = ?", id);
    if (!c) return { ok: false };
    this.sql.exec("DELETE FROM qna_likes WHERE comment_id = ?", id);
    this.sql.exec("DELETE FROM qna_reports WHERE kind = 'c' AND target_id = ?", id);
    this.sql.exec("DELETE FROM qna_comments WHERE id = ?", id);
    this.recount(c.question_id);
    return { ok: true };
  }
  addNotice(title, body) {
    const now = Date.now();
    return this.first("INSERT INTO qna_questions (created_at, topic, title, body, status, last_activity, is_notice, notify) VALUES (?, '공지', ?, ?, 'public', ?, 1, 0) RETURNING id", now, title, body, now);
  }

  /* 운영자가 직접 올리는 질문: 승인 없이 바로 공개되고 '운영자 질문'으로 표시돼요 */
  addAdminQuestion(topic, title, body) {
    const now = Date.now();
    return this.first("INSERT INTO qna_questions (created_at, topic, title, body, status, last_activity, is_admin, notify) VALUES (?, ?, ?, ?, 'public', ?, 1, 0) RETURNING id", now, topic, title, body, now);
  }

  /* 운영자 기능 */
  setStatus(kind, id, status) {
    if (!["public", "hidden", "pending"].includes(status)) return { ok: false };
    if (kind === "q") {
      const q = this.first("SELECT id, COALESCE(NULLIF(title, ''), substr(body, 1, 60)) AS title, email, notify, status FROM qna_questions WHERE id = ?", id);
      if (!q) return { ok: false, reason: "not_found" };
      this.sql.exec("UPDATE qna_questions SET status = ? WHERE id = ?", status, id);
      return { ok: true, before: q.status, question: { id: q.id, title: q.title, email: q.notify ? q.email : null } };
    }
    const c = this.first("SELECT id, question_id FROM qna_comments WHERE id = ?", id);
    if (!c || status === "pending") return { ok: false, reason: "not_found" };
    this.sql.exec("UPDATE qna_comments SET status = ? WHERE id = ?", status, id);
    this.recount(c.question_id);
    return { ok: true };
  }

  unsubscribe(id) {
    this.sql.exec("UPDATE qna_questions SET notify = 0 WHERE id = ?", id);
    return { ok: true };
  }

  adminList(status, limit, offset) {
    const items = this.rows(
      `SELECT id, created_at, topic, COALESCE(NULLIF(title, ''), substr(body, 1, 60)) AS title, body, status, views, comment_count, report_count, is_notice, is_admin, (email IS NOT NULL) AS has_email FROM qna_questions ${status === "all" ? "" : "WHERE status = ?"} ORDER BY id DESC LIMIT ? OFFSET ?`,
      ...(status === "all" ? [] : [status]), limit, offset
    );
    return { items };
  }

  /* 번역 알려 주기 저장 (스팸 방지는 질문방과 같은 방식) */
  addFeedback(key, f) {
    const now = Date.now(), lim = LIMITS.feedback;
    this.sql.exec("DELETE FROM qna_rate WHERE at < ?", now - DAY);
    const last = this.first("SELECT MAX(at) AS at FROM qna_rate WHERE key = ? AND kind = 'feedback'", key);
    if (last && last.at && now - last.at < lim.gapMs) return { ok: false, reason: "too_fast" };
    if (this.first("SELECT COUNT(*) AS n FROM qna_rate WHERE key = ? AND kind = 'feedback'", key).n >= lim.perDay) return { ok: false, reason: "daily_limit" };
    this.hit(key, "feedback");
    const r = this.first("INSERT INTO i18n_feedback (created_at, lang, page, section, quote, message, shot) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id", now, f.lang, f.page, f.section, f.quote, f.message, f.shot);
    return { ok: true, id: r.id };
  }
  adminFeedback(status, limit, offset) {
    return { items: this.rows(`SELECT id, created_at, lang, page, section, quote, message, shot, status FROM i18n_feedback ${status === "all" ? "" : "WHERE status = ?"} ORDER BY id DESC LIMIT ? OFFSET ?`, ...(status === "all" ? [] : [status]), limit, offset) };
  }
  feedbackStatus(id, status) {
    if (status === "delete") this.sql.exec("DELETE FROM i18n_feedback WHERE id = ?", id);
    else this.sql.exec("UPDATE i18n_feedback SET status = ? WHERE id = ?", status, id);
    return { ok: true };
  }

  adminComments(limit, offset) {
    return {
      items: this.rows(
        "SELECT c.id, c.question_id, c.created_at, c.body, c.status, c.likes, c.report_count, c.is_admin, COALESCE(NULLIF(q.title, ''), substr(q.body, 1, 60)) AS question FROM qna_comments c JOIN qna_questions q ON q.id = c.question_id ORDER BY c.id DESC LIMIT ? OFFSET ?",
        limit, offset
      ),
    };
  }
}

/* ───────── 도우미 ───────── */
/* 보안 헤더. CSP는 인라인 스크립트가 많아 처음에는 Report-Only로 관찰하고,
   위반이 정리되면 "content-security-policy"로 바꿔 강제 적용해요. (_headers와 함께 바꿔 주세요)
   홈이 테스트를 같은 출처 iframe으로 띄우므로 frame-ancestors는 'self'예요. */
const CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "script-src 'self' 'unsafe-inline' https://pagead2.googlesyndication.com https://challenges.cloudflare.com https://cdnjs.cloudflare.com https://static.cloudflareinsights.com https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://static.cloudflareinsights.com https://cloudflareinsights.com https://www.googletagmanager.com https://www.google-analytics.com https://region1.google-analytics.com",
  "frame-src 'self' https://challenges.cloudflare.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://www.google.com",
  "worker-src 'self' blob:",
  "media-src 'self' data: blob:",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
].join("; ");
const CSP_HEADER = "content-security-policy-report-only";
const SEC_HTML = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
  "x-frame-options": "SAMEORIGIN",
  "cross-origin-opener-policy": "same-origin-allow-popups",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  [CSP_HEADER]: CSP,
};
const SEC_API = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "content-security-policy": "default-src 'none'; sandbox",
};
const json = (data, status = 200, extraHeaders) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...SEC_API, ...(extraHeaders || {}) },
  });

const html = (title, bodyHtml, status = 200) =>
  new Response(
    `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{margin:0;background:#f8efe2;color:#3a2430;font:16px/1.65 "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all}
main{max-width:520px;margin:48px auto;padding:28px;background:#fffaf2;border:2px dashed #ecd9ce;border-radius:22px}
h1{font-size:1.4rem;margin:0 0 12px}p{margin:0 0 14px}blockquote{margin:0 0 18px;padding:12px 16px;background:#f8efe2;border-radius:12px;white-space:pre-wrap}
button,a.btn{display:inline-block;border:0;border-radius:999px;background:#a3265c;color:#fff;font:inherit;font-weight:700;padding:10px 22px;cursor:pointer;text-decoration:none}
a{color:#a3265c}</style></head><body><main>${bodyHtml}</main></body></html>`,
    /* 승인·숨기기 링크 토큰이 Referer로 새지 않게 no-referrer로 덮어요 */
    { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...SEC_HTML, "referrer-policy": "no-referrer" } }
  );

function esc(t) {
  return String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
const clip = (t, n) => (t.length > n ? t.slice(0, n) + "…" : t);
const clean = (t) => String(t || "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\n{4,}/g, "\n\n\n").trim();
const linkCount = (t) => (t.match(/https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|kr|io|xyz|top|ru|cn|info|biz)\b/gi) || []).length;
const isEmail = (t) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(t);

async function sha(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/* IP 는 저장하지 않고, 스팸 방지 비교용 해시만 하루 동안 씁니다 */
async function visitorKey(request, env) {
  const ip = request.headers.get("cf-connecting-ip") || "unknown";
  return (await sha("wp-qna|" + (env.ADMIN_KEY || "salt") + "|" + ip)).slice(0, 24);
}
async function sign(env, text) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.ADMIN_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}
function same(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
const reviewOn = (env) => String(env.REVIEW_QUESTIONS || "").toLowerCase() === "true" && !!env.ADMIN_KEY;

/* 관리자 비밀번호 검사 + 실패 제한.
   잠긴 동안에는 맞는 비밀번호도 429예요 (잠금 상태가 비밀번호 정오를 알려주지 않게). */
async function checkAdmin(request, env, board) {
  if (!env.ADMIN_KEY) return { ok: false, status: 503, reason: "admin_key_not_set" };
  const key = await visitorKey(request, env);
  const st = await board.adminFailState(key);
  if (st.locked) return { ok: false, status: 429, reason: "too_many_attempts", retryAfter: st.retryAfter };
  if (!same(request.headers.get("x-admin-key") || "", env.ADMIN_KEY)) {
    await board.adminFailHit(key);
    return { ok: false, status: 401, reason: "unauthorized" };
  }
  await board.adminFailClear(key); /* 성공하면 실패 기록 초기화 */
  return { ok: true };
}
const adminFailResponse = (r) =>
  json({ ok: false, reason: r.reason, ...(r.retryAfter ? { retryAfter: r.retryAfter } : {}) },
       r.status, r.retryAfter ? { "retry-after": String(r.retryAfter) } : undefined);

/* 피드백 page 값은 우리 사이트 안의 상대경로만 허용해요.
   '@evil.com' 같은 값을 운영자 메일 링크에 붙이면 외부 사이트로 가는 링크가 되기 때문이에요. */
function safePagePath(v, origin) {
  const s = String(v == null ? "" : v).trim().slice(0, 200);
  if (!s.startsWith("/") || s.startsWith("//")) return "/";
  if (/[\s\\<>"'`\u0000-\u001f\u007f]/.test(s)) return "/";
  let u;
  try { u = new URL(s, origin); } catch (e) { return "/"; }
  if (u.origin !== origin) return "/";
  return (u.pathname + u.search + u.hash).slice(0, 200);
}

async function sendMail(env, to, subject, body) {
  if (!env.MAIL_WEBHOOK_URL || !env.MAIL_SECRET || !to) return false;
  try {
    const res = await fetch(env.MAIL_WEBHOOK_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret: env.MAIL_SECRET, to, subject, html: body }),
    });
    return res.ok;
  } catch (e) {
    console.log("mail failed", e && e.message);
    return false;
  }
}
const mailWrap = (inner) =>
  `<div style="font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:15px;line-height:1.7;color:#3a2430;max-width:560px">${inner}<p style="color:#6e5660;font-size:13px;margin-top:24px">Wedding Project 익명 질문방</p></div>`;
const quote = (t) => `<blockquote style="margin:12px 0;padding:12px 16px;background:#f8efe2;border-radius:12px;white-space:pre-wrap">${esc(t)}</blockquote>`;

/* ---------- 2027 신년운세 상세 풀이 메일 ---------- */
/* 테스트 화면 높이를 처음부터 잡아 둬요 (tests-data.js 의 fh). 휴대폰·PC 높이는 CSS 가 골라 써요. */
function frameVars(path) {
  const t = (globalThis.WP_TESTS || []).find((x) => "/" + x.src === path);
  return t && t.fh ? ` style="--fh-m:${t.fh[0]}px;--fh-d:${t.fh[1]}px"` : "";
}
function fortuneInput(d) {
  if (!d || typeof d !== "object") return null;
  const email = String(d.email || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(email)) return null;
  if (d.agree !== true) return null; /* 개인정보 수집·이용 동의(필수) */
  const y = +d.y, m = +d.m, day = +d.d;
  if (!(y >= 1930 && y <= 2050 && m >= 1 && m <= 12 && day >= 1 && day <= 31)) return null;
  const dt = new Date(Date.UTC(y, m - 1, day));
  if (dt.getUTCMonth() !== m - 1) return null;
  const birth = { y, m, d: day };
  if (d.hh != null && d.hh !== "") {
    const hh = +d.hh, mm = +(d.mm || 0);
    if (!(hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59)) return null;
    birth.hh = hh; birth.mm = mm;
  }
  const g = d.g === "m" ? "m" : d.g === "f" ? "f" : "";
  if (!g) return null;
  const name = String(d.name || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 12);
  return { email, birth, g, name, news: d.news === true };
}
async function brevoSend(env, to, toName, subject, html, tag) {
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: env.MAIL_FROM_NAME || "웨딩 프로젝트", email: env.MAIL_FROM || "contact@wedding-project.com" },
        to: [toName ? { email: to, name: toName } : { email: to }],
        subject, htmlContent: html, tags: [tag],
      }),
    });
    if (!r.ok) console.log("brevo send failed", r.status, (await r.text()).slice(0, 300));
    return r.ok;
  } catch (e) {
    console.log("brevo send error", e && e.message);
    return false;
  }
}
/* 운세 소식 받기에 동의한 사람만 Brevo 연락처 목록(BREVO_LIST_ID)에 넣어요. 수신 거부는 Brevo가 메일마다 붙여 줘요. */
async function brevoAddContact(env, email, source) {
  try {
    await fetch("https://api.brevo.com/v3/contacts", {
      method: "POST",
      headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ email, listIds: [+env.BREVO_LIST_ID], updateEnabled: true, attributes: { SOURCE: source, OPTIN_AT: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10) } }),
    });
  } catch (e) {}
}
/* 상세 풀이 메일 색: 라벤더 그레이 (포인트는 핑크, 배경은 차분하게) */
/* 메일 맨 아래 링크 모양: "cols" 좌·중·우 3칸, "rows" 가로로 긴 3줄 */
const MAIL_CTA = "cols";
const MAIL_COLORS = { ink: "#332a35", sub: "#7d7486", accent: "#a3265c", line: "#e5e0ec", paper: "#f6f5f9", soft: "#f5f2f9", pink: "#fbf7fb", empty: "#ddd7e6" };
function fortuneMailHtml(X, v, origin) {
  const C = MAIL_COLORS;
  const utm = (path, c) => `${origin}${path}?utm_source=brevo&utm_medium=email&utm_campaign=fortune2027&utm_content=${c}`;
  const stars = (n) => `<span style="color:${C.accent};letter-spacing:1px">${"★".repeat(n)}</span><span style="color:${C.empty};letter-spacing:1px">${"★".repeat(5 - n)}</span>`;
  const h2 = (n, t) => `<h2 style="margin:30px 0 12px;font-size:19px;color:${C.ink}"><span style="display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;border-radius:50%;background:${C.accent};color:#fff;font-size:14px;margin-right:8px">${n}</span>${esc(t)}</h2>`;
  const box = (inner, hl) => `<div style="margin:0 0 10px;padding:14px 16px;border-radius:14px;border:2px solid ${hl ? C.accent : C.line};background:${hl ? C.soft : "#fff"}">${inner}</div>`;
  const btn = (href, label) => `<a href="${href}" style="display:inline-block;margin:4px 0;padding:12px 22px;border-radius:999px;background:${C.accent};color:#fff;text-decoration:none;font-weight:700">${esc(label)}</a>`;
  const nm = v.name ? esc(v.name) + " 님" : "";
  const D = X.D, E = X.counts;
  const S = globalThis.WPSaju, ELH = ["木", "火", "土", "金", "水"], ELK = globalThis.WPSaju2027.EL;
  const ELC = ["#3f8a4e", "#c23b5a", "#a86b1f", "#5b6573", "#2f6fa8"];
  const elRow = ELK.map((e, i) => `<td style="padding:10px 0 8px;text-align:center;vertical-align:top"><span style="font-size:22px;font-weight:700;color:${ELC[i]};font-family:serif">${ELH[i]}</span><br><span style="font-size:11px;color:${C.sub}">${e}</span><br><b style="font-size:17px;color:${C.ink}">${E[i]}</b></td>`).join("");
  /* 사주팔자 8글자: 시주 일주 월주 연주 순서 (오른쪽에서 왼쪽으로 읽는 전통 순서) */
  const P = X.p, cols = [["시주", P.hour], ["일주", P.day], ["월주", P.month], ["연주", P.year]];
  const cell = (ch, kr, el, me) => `<td width="25%" style="width:25%;padding:8px 2px;text-align:center;border:2px solid ${me ? C.accent : C.line};background:${me ? C.soft : "#fff"};border-radius:10px"><span style="font-size:26px;font-weight:700;line-height:1.2;color:${el == null ? C.sub : ELC[el]};font-family:serif">${ch}</span><br><span style="font-size:11px;color:${C.sub}">${kr}</span></td>`;
  const pillarTable = `<table role="presentation" width="100%" style="border-collapse:separate;border-spacing:6px;margin:0 0 6px;table-layout:fixed">
    <tr>${cols.map(([h]) => `<td width="25%" style="width:25%;text-align:center;font-size:12px;color:${C.sub}">${h}${h === "일주" ? ' <b style="color:' + C.accent + '">(나)</b>' : ""}</td>`).join("")}</tr>
    <tr>${cols.map(([h, x]) => x ? cell(S.STEM_H[x[0]], S.STEM[x[0]] + "·" + ELK[S.STEM_EL[x[0]]], S.STEM_EL[x[0]], h === "일주") : cell("?", "모름", null, false)).join("")}</tr>
    <tr>${cols.map(([h, x]) => x ? cell(S.BR_H[x[1]], S.BR[x[1]] + "·" + ELK[S.BR_EL[x[1]]], S.BR_EL[x[1]], false) : cell("?", "모름", null, false)).join("")}</tr>
  </table>
  <p style="margin:0 0 10px;font-size:12px;color:${C.sub}">위 칸은 하늘의 기운(천간), 아래 칸은 땅의 기운(지지)이에요. 분홍 테두리가 나를 뜻하는 글자(일간)예요.${P.hour ? "" : " 태어난 시간을 모르면 시주는 비워 두고 6글자로 풀어요."}</p>`;
  /* 연애·결혼에서 유의할 점과 넘어서면 좋아지는 점 */
  const care = `${box(`<p style="margin:0 0 8px;font-size:16px"><b>⚠️ 연애·결혼에서 가장 유의할 점</b></p><ol style="margin:0;padding-left:20px">${X.care.warn.map((t) => `<li style="margin:0 0 6px">${esc(t)}</li>`).join("")}${X.many ? `<li style="margin:0 0 6px">${esc(X.many)}</li>` : ""}</ol>`)}
  ${box(`<p style="margin:0 0 8px;font-size:16px"><b>🌱 이걸 넘어서면 이렇게 좋아져요</b></p><ol style="margin:0;padding-left:20px">${X.care.grow.map((t) => `<li style="margin:0 0 6px">${esc(t)}</li>`).join("")}</ol>`, true)}
  ${box(`<p style="margin:0 0 6px"><b>🧩 내 사주의 기운으로 보면</b></p><p style="margin:0">내 사주에는 <b>${X.strong}</b> 기운이 가장 많고, <b>${X.weak}</b> 기운이 가장 적어요. ${X.lackTxt ? esc(X.lackTxt) + " " : ""}부족한 <b>${X.weak}</b> 기운을 가진 사람을 만나면 ${esc(X.fillTxt)}</p>`)}`;
  const SYM = { l3: ["♥", "최고", C.accent], l2: ["◎", "좋아요", "#c25b88"], l1: ["○", "무난", C.sub], l0: ["△", "준비", C.sub], warn: ["⚠", "주의", "#c23b5a"] };
  const bestSet = new Set(X.best.map((o) => o.m));
  const months = X.months.map((o) => {
    const [sym, lab, col] = SYM[o.lv[0]], top = bestSet.has(o.m);
    const bg = top ? C.soft : o.warn ? C.pink : "#fff", bd = top ? `border-left:4px solid ${C.accent};` : "";
    return `<tr style="background:${bg}"><td style="${bd}padding:9px 8px;border-top:1px solid ${C.line};white-space:nowrap;vertical-align:top"><b>${o.m}월</b>${top ? ` <span style="display:inline-block;padding:0 6px;border-radius:999px;background:${C.accent};color:#fff;font-size:10px;font-weight:700;vertical-align:2px">BEST</span>` : ""}<br><span style="font-size:11px;color:${C.sub}">${o.range}</span></td><td style="padding:9px 6px;border-top:1px solid ${C.line};vertical-align:top;white-space:nowrap;text-align:center"><span style="font-size:20px;line-height:1;color:${col}">${sym}</span><br><span style="font-size:11px;font-weight:700;color:${col}">${lab}</span></td><td style="padding:9px 8px;border-top:1px solid ${C.line};font-size:14px;vertical-align:top">${esc(o.note)}<br><span style="font-size:12px;color:${C.accent}">${o.warn ? "쉬어 가기" : esc(o.todo)}</span></td></tr>`;
  }).join("");
  const fields = X.fields.map((f) => box(`<p style="margin:0 0 6px;font-size:16px"><b>${f.name}</b> &nbsp;${stars(f.star)}</p><p style="margin:0 0 8px">${esc(f.text)}</p><p style="margin:0 0 8px">${esc(f.more)}</p><p style="margin:0;font-size:13px;color:${C.sub}">📅 이 분야가 가장 좋은 달: <b style="color:${C.accent}">${f.bestMonth}</b><br>👉 ${esc(f.tip)}</p>`, f.lvl === 2)).join("");
  const plan = X.plan.map((x) => `<tr><td style="padding:8px;border-top:1px solid ${C.line}">${esc(x[0])}</td><td style="padding:8px;border-top:1px solid ${C.line};white-space:nowrap"><b style="color:${C.accent}">${esc(x[1])}</b></td><td style="padding:8px;border-top:1px solid ${C.line};font-size:13px;color:${C.sub}">${esc(x[2])}</td></tr>`).join("");
  /* 메일 맨 아래 웨딩 프로젝트로 돌아가는 링크 3개 */
  const LINKS = [
    ["💑", "커플 궁합", "두 사람 궁합", utm("/saju/couple/", "couple")],
    ["📅", "결혼 날짜", "좋은 날 고르기", utm("/saju/wedding-day/", "weddingday")],
    ["✅", "체크리스트", "시기별 할 일", utm("/info/checklist/", "checklist")],
  ];
  const linkHead = `<p style="margin:30px 0 10px;font-size:15px;text-align:center;color:${C.ink}"><b>웨딩 프로젝트에서 더 알아보기</b></p>`;
  const links = MAIL_CTA === "cols"
    ? linkHead + `<table role="presentation" width="100%" style="border-collapse:separate;border-spacing:6px 0;table-layout:fixed"><tr>${LINKS.map(([ic, t, d, u]) => `<td width="33%" height="128" style="width:33%;height:128px;vertical-align:middle;padding:0;border:1.5px solid ${C.line};border-radius:14px;background:#fff;text-align:center"><a href="${u}" style="display:block;padding:12px 4px;text-decoration:none;color:${C.ink}"><span style="font-size:24px;line-height:1">${ic}</span><br><b style="display:block;margin:6px 0 2px;font-size:14px;line-height:1.3;white-space:nowrap">${t}</b><span style="display:block;font-size:11px;line-height:1.35;color:${C.sub};white-space:nowrap">${d}</span><span style="display:block;margin-top:6px;font-size:12px;font-weight:700;color:${C.accent};white-space:nowrap">보러 가기 →</span></a></td>`).join("")}</tr></table>`
    : linkHead + LINKS.map(([ic, t, d, u]) => `<a href="${u}" style="display:block;margin:0 0 8px;padding:12px 14px;border:1.5px solid ${C.line};border-radius:14px;background:#fff;text-decoration:none;color:${C.ink}"><table role="presentation" width="100%" style="border-collapse:collapse"><tr><td width="36" style="width:36px;font-size:22px;line-height:1;vertical-align:middle">${ic}</td><td style="vertical-align:middle"><b style="font-size:14px">${t}</b><br><span style="font-size:12px;color:${C.sub}">${d}</span></td><td width="20" style="width:20px;text-align:right;vertical-align:middle;font-size:18px;font-weight:700;color:${C.accent}">›</td></tr></table></a>`).join("");
  const L = X.luck;
  /* 내 사주에 숨은 살과 귀인 */
  const SL = X.sal, has = SL.filter((o) => o.has);
  const chips = SL.map((o) => `<span style="display:inline-block;margin:0 4px 6px 0;padding:4px 10px;border-radius:999px;font-size:12px;white-space:nowrap;${o.has ? `background:${C.accent};color:#fff;font-weight:700` : `background:${C.paper};color:#b3acbd;text-decoration:line-through`}">${o.has ? o.icon + " " : ""}${o.n}</span>`).join("");
  const salBoxes = has.length
    ? has.map((o) => box(`<p style="margin:0 0 4px;font-size:16px"><b>${o.icon} ${o.n}</b> <span style="font-family:serif;color:${C.sub}">${o.h}</span> <span style="display:inline-block;margin-left:4px;padding:0 8px;border-radius:999px;border:1px solid ${C.line};font-size:11px;color:${C.sub};vertical-align:2px">${o.where.join("·")}에 있어요</span></p><p style="margin:0 0 6px;color:${C.accent};font-weight:700;font-size:14px">${esc(o.short)}</p><p style="margin:0 0 6px">${esc(o.txt)}</p><p style="margin:0;font-size:13px;color:${C.sub}">💕 연애·결혼에서는 ${esc(o.love)}</p>`, o.kind === "귀인")).join("")
    : box(`<p style="margin:0">눈에 띄는 살이나 귀인이 없는, <b>치우침 없이 고른 사주</b>예요. 한쪽으로 쏠리지 않아 어떤 사람과도 무난하게 어울리고, 관계를 오래 안정적으로 이어 가는 힘이 있어요.</p>`);
  /* 오행으로 고른 웨딩 스타일 */
  const W = X.wstyle;
  const swatch = W.sw.map((c) => `<span style="display:inline-block;width:26px;height:26px;margin-right:6px;border-radius:50%;background:${c};border:1px solid ${C.line};vertical-align:middle"></span>`).join("");
  const wRows = [["🎨", "웨딩 컬러", W.color], ["👗", "드레스", W.dress], ["🤵", "신랑 예복", W.suit], ["💐", "부케", W.bouquet], ["🏛️", "예식 장소", W.hall], ["💍", "액세서리", W.acc], ["✈️", "신혼여행", W.trip]]
    .map(([ic, k, val]) => `<tr><td style="padding:8px 6px;border-top:1px solid ${C.line};white-space:nowrap;vertical-align:top;font-size:13px;color:${C.sub}">${ic} ${k}</td><td style="padding:8px 6px;border-top:1px solid ${C.line};font-weight:700">${esc(val)}</td></tr>`).join("");
  const body = `
<div style="background:${C.paper};padding:24px 12px;font-family:'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif;color:${C.ink};font-size:15px;line-height:1.7;word-break:keep-all">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:22px;padding:28px 22px;border:2px solid ${C.line}">
  <p style="margin:0;color:${C.accent};font-weight:700;font-size:13px">WEDDING PROJECT · 2027 신년운세 상세 풀이</p>
  <h1 style="margin:8px 0 6px;font-size:24px;line-height:1.35">${nm ? nm + "의 " : ""}2027년,<br><span style="color:${C.accent}">${esc(X.yt[0])}</span></h1>
  <p style="margin:0;font-size:22px">${stars(X.star)}</p>
  <p style="margin:8px 0 0;color:${C.sub};font-size:13px">${v.birth.y}.${v.birth.m}.${v.birth.d} · ${D.icon} ${esc(D.nick)} 같은 사람</p>

  ${h2(1, "내 사주 한눈에")}
  ${box(`<p style="margin:0 0 6px;font-size:16px;color:${C.ink}"><b>${D.icon} ${esc(D.nick)} · ${esc(D.type)}</b></p><p style="margin:0">${esc(D.me)}</p>`)}
  ${pillarTable}
  <table role="presentation" width="100%" style="border-collapse:collapse;background:${C.soft};border-radius:12px;margin:0 0 8px"><tr>${elRow}</tr></table>
  <p style="margin:0;font-size:14px">내 사주에는 <b>${X.strong}(${ELH[X.strongI]})</b> 기운이 가장 많고, <b>${X.weak}(${ELH[X.weakI]})</b> 기운이 가장 적어요. 2027년에는 부족한 <b>${X.weak}</b> 기운을 채워 주면 흐름이 한결 부드러워져요. (아래 8번 행운 키워드, 9번 웨딩 스타일 참고)</p>

  ${h2(2, "내 사주에 숨은 살과 귀인")}
  <p style="margin:0 0 8px;font-size:13px;color:${C.sub}">'살'은 무서운 말 같지만, 사실은 그 사람만의 <b>강한 개성과 매력</b>을 뜻해요. '귀인'은 나를 돕는 좋은 별이에요.</p>
  <div style="margin:0 0 4px">${chips}</div>
  <p style="margin:0 0 10px;font-size:12px;color:${C.sub}">7가지 중 <b style="color:${C.accent}">분홍색</b>이 내 사주에 있는 것이에요.</p>
  ${salBoxes}

  ${h2(3, "연애·결혼, 이것만은 꼭")}
  ${care}

  ${h2(4, "2027년 총운")}
  ${box(`<p style="margin:0 0 6px"><b>🐑 정미년(丁未) · ${esc(X.yt[0])}</b></p><p style="margin:0">${esc(X.yt[1])}</p>`, true)}
  ${box(`<p style="margin:0 0 6px"><b>🏠 ${esc(X.pal[0])}</b></p><p style="margin:0">${esc(X.pal[1])}</p>`)}
  ${box(`<p style="margin:0 0 6px;font-size:16px"><b>💕 연애·결혼운</b> &nbsp;${stars(X.star)}</p><p style="margin:0">${esc(X.loveTxt)}${X.best.length ? " 특히 " + X.mlist(X.best, "·") + "이 좋아요." : ""}</p>${X.warn.length ? `<p style="margin:6px 0 0;font-size:13px;color:${C.sub}">⚡ ${X.mlist(X.warn, "·")}에는 서운함이나 다툼이 생기기 쉬워요. 큰 결정은 미루고 이야기를 먼저 들어 주세요.</p>` : ""}`)}

  ${h2(5, "분야별 상세 풀이")}
  ${fields}

  ${h2(6, "12달 결혼운 달력")}
  <p style="margin:0 0 8px;font-size:13px;color:${C.sub}"><span style="color:${C.accent}">♥ 최고</span> · <span style="color:#c25b88">◎ 좋아요</span> · ○ 무난 · △ 준비 · <span style="color:#c23b5a">⚠ 주의</span> &nbsp;|&nbsp; <b style="color:${C.accent}">BEST</b> = 인연이 가장 깊어지는 달${X.best.length ? " (" + X.mlist(X.best, "·") + ")" : ""}</p>
  <table role="presentation" width="100%" style="border-collapse:collapse;font-size:15px">${months}</table>
  <p style="margin:6px 0 0;font-size:12px;color:${C.sub}">사주의 달은 절기(입춘·경칩…)로 바뀌어서 달마다 시작하는 날이 5일 무렵이에요.</p>

  ${h2(7, "2027 결혼 준비 달력")}
  <table role="presentation" width="100%" style="border-collapse:collapse;font-size:15px">${plan}</table>

  ${h2(8, "2027 행운 키워드")}
  ${box(`<p style="margin:0 0 4px">부족한 <b>${L.el}</b> 기운을 채워 주는 것들이에요.</p><p style="margin:0">🎨 행운의 색: <b>${L.color}</b><br>🧭 행운의 방향: <b>${L.dir}</b><br>🔢 행운의 숫자: <b>${L.num}</b><br>💑 추천 데이트: <b>${L.place}</b><br>🎁 곁에 두면 좋은 것: <b>${L.item}</b></p>`)}

  ${h2(9, "오행으로 고른 웨딩 스타일")}
  ${box(`<p style="margin:0 0 4px;font-size:13px;color:${C.sub}">부족한 <b>${W.el}</b> 기운을 결혼식에 채워 주는 스타일이에요.</p><p style="margin:0 0 10px;font-size:17px"><b style="color:${C.accent}">${esc(W.mood)}</b></p><p style="margin:0 0 8px">${swatch}</p><table role="presentation" width="100%" style="border-collapse:collapse;font-size:14px">${wRows}</table>`, true)}

  ${h2(10, "2027년을 위한 한마디")}
  <p style="margin:0 0 18px;padding:14px 16px;border-left:4px solid ${C.accent};background:${C.pink};border-radius:0 12px 12px 0">${esc(X.adv)}</p>

  ${links}
  <p style="margin:18px 0 0;font-size:13px;text-align:center"><a href="${utm("/saju/2027/", "again")}" style="color:${C.accent}">웨딩 프로젝트에서 2027 신년운세 다시 보기</a></p>
</div>
<p style="max-width:600px;margin:14px auto 0;font-size:12px;color:${C.sub};line-height:1.6;text-align:center">이 메일은 웨딩 프로젝트(wedding-project.com)에서 직접 요청하신 상세 풀이예요. 사주는 재미로 참고하는 전통 풀이이고, 중요한 결정은 두 분의 마음과 상황을 먼저 봐 주세요.<br>메일 주소와 생년월일은 이 메일을 보내는 데만 쓰고 웨딩 프로젝트에 저장하지 않아요. 문의: <a href="${origin}/contact/" style="color:${C.sub}">${origin.replace(/^https?:\/\//, "")}/contact</a></p>
</div>`;
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0">${body}</body></html>`;
}

async function modLink(env, origin, kind, id, action) {
  return `${origin}/api/mod?k=${kind}&id=${id}&a=${action}&t=${await sign(env, `mod|${kind}|${id}|${action}`)}`;
}

async function verifyTurnstile(env, token, request) {
  if (!env.TURNSTILE_SECRET || !env.TURNSTILE_SITE_KEY) return true;
  if (!token) return false;
  try {
    const form = new FormData();
    form.append("secret", env.TURNSTILE_SECRET);
    form.append("response", token);
    form.append("remoteip", request.headers.get("cf-connecting-ip") || "");
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const d = await r.json();
    return !!d.success;
  } catch (e) {
    return false;
  }
}

/* 사람이 쓴 글인지 기본 확인 (허니팟, 작성 시간, 링크 수, Turnstile) */
async function spamCheck(env, request, data, text) {
  if (data.website) return "spam";
  if (linkCount(text) > MAX_LINKS) return "links";
  const flat = text.replace(/[\s.,!?~^*_\-+=|/\\'"`()\[\]{}<>:;]/g, "").toLowerCase();
  const extra = String(env.BANNED_WORDS || "").split(",").map((w) => w.trim().toLowerCase()).filter(Boolean);
  if (BANNED.concat(extra).some((w) => flat.includes(w))) return "banned";
  for (const [re, why] of PRIVATE_PATTERNS) if (re.test(text)) return why;
  if (!(Number(data.elapsed) >= MIN_FILL_MS)) return "too_quick";
  if (!(await verifyTurnstile(env, data.turnstile, request))) return "captcha";
  return null;
}

async function readJson(request) {
  const len = Number(request.headers.get("content-length") || 0);
  if (len > 16000) return null;
  try { return await request.json(); } catch (e) { return null; }
}

/* ───────── 테스트별 공유 미리보기 ─────────
   /values/, /test3/, /balance/, /saju/ 로 들어오면 메인 화면(index.html)을 보내되, 링크 미리보기(og 태그)는 그 테스트 것으로 바꿔요.
   메인 화면이 주소를 보고 해당 테스트를 바로 열어요. 테스트 화면 자체는 ?embed=1 을 붙여 불러와요. */
const PAGES = {
  "/values/": {
    id: "values",
    title: "결혼 가치관 맞춰보기 | 웨딩 프로젝트",
    desc: "우리, 결혼에 대해 같은 그림을 그리고 있을까? 둘이 각자 답하고 결혼 가치관을 비교해 보세요.",
    image: "/og/values.png",
  },
  "/test3/": {
    id: "majinoseon",
    title: "나의 결혼 우선순위 테스트 | 웨딩 프로젝트",
    desc: "안정, 자유, 가족, 성장 중 결혼에서 내가 가장 지키고 싶은 건 무엇일까요? 10가지 상황으로 나의 결혼 우선순위를 알아보세요.",
    image: "/og/test3.png",
  },
  "/saju/": {
    id: "saju",
    title: "결혼 사주로 보는 배우자 | 웨딩 프로젝트",
    desc: "생년월일과 태어난 시간으로 보는 결혼 사주. 나와 잘 맞는 띠와 몇 년생, 맞지 않는 띠, 부족한 기운을 채워 줄 배우자상까지 알려 드려요.",
    image: "/og/saju.png",
  },
  "/saju/2027/": {
    id: "saju-2027",
    title: "2027 신년운세 · 결혼운 · 연애운 (정미년) | 웨딩 프로젝트",
    desc: "생년월일로 보는 2027년(정미년) 신년운세. 결혼운·연애운을 중심으로 재물운, 일·직장운, 가족운, 건강운과 달마다 인연이 깊어지는 달, 조심할 달을 알려 드려요.",
    image: "/og/saju-2027.png",
  },
  "/saju/wedding-day/": {
    id: "saju-day",
    title: "우리 결혼하기 좋은 날 · 결혼 택일 | 웨딩 프로젝트",
    desc: "두 사람의 생년월일로 결혼식 날짜를 골라 드려요. 손 없는 날, 두 사람 사주와 부딪히지 않는 날, 주말·공휴일을 함께 따진 결혼 택일.",
    image: "/og/saju-day.png",
  },
  "/saju/couple/": {
    id: "saju-couple",
    title: "커플 사주 궁합 | 웨딩 프로젝트",
    desc: "두 사람의 생년월일로 보는 사주 궁합. 일간, 배우자 자리, 띠, 오행으로 잘 맞는 점과 안 맞는 점을 솔직하게 알려 드려요.",
    image: "/og/saju-couple.png",
  },
  "/mbti/": {
    id: "mbti",
    title: "MBTI 연애 궁합 순위 · 나와 잘 맞는 유형은? | 웨딩 프로젝트",
    desc: "내 MBTI를 고르면 잘 맞는 연애 상대 유형을 1위부터 16위까지 알려 드려요. 남자친구·여자친구 유형을 고르면 잘 맞는 점과 부딪히기 쉬운 점을 자세히 비교해요.",
    image: "/og/mbti.png",
  },
  "/attachment/": {
    id: "attachment",
    title: "연인 애착 유형 테스트 · 안정형·불안형·회피형·혼란형 | 웨딩 프로젝트",
    desc: "12가지 질문으로 나의 연애 애착 유형을 알아보고, 상대방 유형을 골라 우리 둘의 궁합과 서로 맞춰 갈 점을 확인해 보세요.",
    image: "/og/attachment.svg",
  },
  "/dress/": {
    id: "dress",
    title: "나에게 어울리는 웨딩드레스 테스트 · 골격별 드레스 추천 | 웨딩 프로젝트",
    desc: "10가지 질문으로 내 골격 타입(스트레이트·웨이브·내추럴)을 찾고, 어울리는 웨딩드레스 라인과 넥라인, 소재, 피하면 좋은 스타일까지 알려 드려요.",
    image: "/og/dress.png",
  },
  "/honeymoon/": {
    id: "honeymoon",
    title: "우리에게 어울리는 신혼여행지 테스트 · 휴양 vs 관광 | 웨딩 프로젝트",
    desc: "10가지 질문으로 휴양·관광·액티비티 취향과 비행시간, 휴가 일수, 예산, 떠나는 시기를 따져 몰디브, 발리, 하와이, 다낭, 괌, 유럽, 스위스, 제주 가운데 어울리는 신혼여행지를 골라 드려요.",
    image: "/og/honeymoon.png",
  },
  "/gift-money-test/": {
    id: "gift-test",
    title: "나 얼마 내야 할까? 축의금 테스트 · 관계별 금액과 봉투 문구 | 웨딩 프로젝트",
    desc: "어떤 사이인지, 결혼식에 가는지, 누구와 함께 가는지 6가지 질문에 답하면 나에게 맞는 축의금 금액과 봉투 쓰는 법, 짧은 축하 문구까지 알려 드리는 축의금 테스트예요.",
    image: "/og/gift-money-test.png",
  },
  "/saju/past-life/": {
    id: "saju-past-life",
    title: "사주 전생 테스트 · 전생의 나는 누구였을까 | 웨딩 프로젝트",
    desc: "생년월일로 보는 전생 테스트. 조선의 선비, 장터의 상인, 궁중 화원 가운데 전생의 나는 누구였는지, 지금 삶에 남은 흔적까지 알려 드려요.",
    image: "/og/past-life.svg",
  },
  "/gift-balance/": {
    id: "gift-balance",
    title: "발렌타인데이 커플 선물 밸런스 게임 · 실속 vs 로맨틱 vs 추억 | 웨딩 프로젝트",
    desc: "2월 14일 발렌타인데이, 연인에게 줄 선물 고민을 16가지 선택으로 풀어 봐요. 실속 선물형, 로맨틱 선물형, 추억 선물형 가운데 나의 선물 스타일과 어울리는 선물, 대략적인 가격대를 알려 드려요.",
    image: "/og/gift-balance.svg",
  },
  "/tarot/": {
    id: "tarot",
    title: "연애·결혼 타로 테스트 · 카드 12장 중 세 장으로 보는 우리 흐름 | 웨딩 프로젝트",
    desc: "연애·결혼 타로 테스트예요. 열두 장의 카드 가운데 세 장을 골라 지금의 마음, 다가오는 흐름, 조언을 읽어 드려요.",
    image: "/og/tarot.svg",
  },
  "/balance/": {
    id: "balance",
    title: "신혼생활 밸런스 게임 | 웨딩 프로젝트",
    desc: "정답은 없어요. 다만 둘의 답이 다를 뿐! 20문항, 2분이면 끝나는 예비부부 밸런스 게임.",
    image: "/og/balance.png",
  },
};
/* ───────── 테스트 주소의 안내 글 ─────────
   테스트 화면은 iframe 안에서 그려져서, 검색엔진이 보면 바깥 페이지가 거의 비어 있어요 (Search Console "Soft 404").
   테스트 아래에 '이 테스트는요' 한 줄만 보이게 접어 두고, 누르면 어떤 테스트인지, 결과가 어떻게 나오는지, 결과 유형을 펼쳐 보여 줘요.
   글은 HTML 안에 그대로 들어 있어서 접혀 있어도 검색엔진이 읽어요. 테스트를 시작하면 index.html 이 이 칸을 숨겨요.
   항목: h1 제목, lead 첫 문단(배열이면 여러 문단), steps 이렇게 해요, how 결과는 이렇게 정해져요, types [이름, 설명] 결과 유형,
   typesTitle 결과 유형 제목(없으면 '나올 수 있는 결과'), use 결과를 이렇게 써 보세요, faq [질문, 답], note 맨 아래 한 줄 */
const GUIDES = {
  "/values/": {
    h1: "결혼 가치관 맞춰보기",
    lead: ["결혼 시기, 자녀 계획, 신혼집, 돈 관리, 결혼식 규모처럼 결혼 전에 한 번은 꼭 맞춰 봐야 하는 질문 20개에 두 사람이 따로 답하고, 답을 나란히 놓고 비교하는 테스트예요.", "같은 질문이라도 '반반'이나 '적당히'의 기준은 사람마다 달라요. 머릿속으로만 짐작하던 부분을 답으로 꺼내 놓으면, 어디서 생각이 같고 어디서 갈리는지 바로 보여요. 맞고 틀린 답은 없고, 다른 부분을 미리 아는 것이 이 테스트의 목적이에요."],
    steps: ["내 이름이나 별명을 넣고 시작해요. 성별은 고르지 않아도 돼요.", "결혼 계획, 돈과 예산, 결혼식 준비, 결혼 후 생활, 가족·관계 순서로 질문에 답해요. 중간에 지금 사는 지역과 장거리 여부, 모은 돈과 빚을 적는 칸이 한 번씩 나와요.", "답을 마치면 6자리 코드가 나와요. 이 코드를 예비 배우자에게 보내면, 상대가 코드를 넣고 같은 질문에 답해요. 한 휴대폰으로 이어서 풀고 싶다면 코드 없이 바로 넘겨도 돼요.", "두 사람이 모두 답하면 비교 결과가 열려요. 상대가 아직 안 풀었다면 '코드로 상태 확인하기'에서 언제든 다시 볼 수 있어요."],
    how: ["객관식 19문항 가운데 두 사람이 같은 보기를 고른 문항의 비율이 일치율이에요. '아파트라면 매매와 전세 중 무엇을' 묻는 질문은 둘 다 아파트만 원한다고 답했을 때만 비교해요.", "모은 돈, 빚, 사는 지역, 장거리일 때 누가 움직일지 같은 답은 점수에 넣지 않고 표로만 보여 줘요. 숫자를 맞히는 게 아니라 서로 상황을 아는 데 쓰는 칸이라서예요.", "결과는 다섯 묶음으로 나뉘어 묶음마다 몇 문항이 같았는지 나오고, 답이 갈린 문항에는 무엇부터 이야기해 보면 좋은지 한 줄씩 붙어요."],
    typesTitle: "일치율에 따라 이런 말이 나와요",
    types: [["90% 이상", "찰떡같은 궁합, 이심전심이에요. 큰 그림이 거의 같아요."], ["70~89%", "거의 완벽한 궁합이에요. 다른 몇 문항만 이야기해 보면 돼요."], ["50~69%", "꽤 잘 맞는 사이예요. 비슷한 부분이 더 많아요."], ["30~49%", "무난한 사이예요. 같은 부분과 다른 부분이 섞여 있어요."], ["10~29%", "아직 퍼즐을 맞추는 중이에요. 하나씩 알아 가면 돼요."], ["10% 미만", "생각이 많이 달라요. 결혼 전에 알게 된 것이 다행인 경우예요."]],
    use: ["일치율 숫자보다 '다름'으로 표시된 문항부터 보세요. 특히 돈 관리와 신혼집, 양가 도움은 미루면 커지는 이야기라 먼저 꺼내 보면 좋아요.", "결과 화면을 사진으로 저장하거나 링크로 공유해 두면, 상견례나 예산을 짤 때 다시 꺼내 보기 좋아요."],
    faq: [["상대에게 내 답이 그대로 보이나요?", "네, 비교 결과에서 두 사람의 답이 나란히 보여요. 재정 칸은 대략 적어도 되고, 말하고 싶지 않은 칸은 비워 두면 0으로 계산해요."], ["답은 어디에 저장되나요?", "두 사람의 답은 코드와 함께 웨딩 프로젝트 서버에 저장되고, 6개월이 지나면 자동으로 지워져요. 코드를 아는 사람만 결과를 볼 수 있어요."], ["답이 많이 다르면 안 맞는 건가요?", "아니에요. 점수는 궁합이 아니라 대화를 시작하는 출발점이에요. 결혼 전에 다른 부분을 알게 된 것 자체가 이 테스트가 바라는 결과예요."]],
  },
  "/test3/": {
    h1: "나의 결혼 우선순위 테스트",
    lead: ["'이것만큼은 못 참겠다' 싶은 순간을 떠올려 보면, 내가 결혼에서 무엇을 가장 지키고 싶은지가 보여요. 이 테스트는 배우자에게 실망할 것 같은 순간, 받아들이기 어려운 요구, 힘든 시기에 바라는 태도처럼 결혼 생활에서 생길 수 있는 10가지 상황을 묻고, 안정·자유·가족·성장 네 가치 가운데 내가 무엇을 가장 앞에 두는지 알려 드려요."],
    steps: ["10개의 질문마다 보기 4개 가운데 나에게 가장 가까운 하나를 골라요. 고르면 바로 다음 질문으로 넘어가요.", "마음이 바뀌면 '이전 질문'으로 돌아가 답을 바꿀 수 있어요.", "마지막 질문에 답하면 동물 카드와 함께 나의 결혼 우선순위 유형, 네 가치의 비율, 결혼 전에 이야기해 볼 질문 3개가 나와요."],
    how: ["보기 4개는 늘 안정, 자유, 가족, 성장 가운데 하나씩을 뜻해요. 10문항에서 가장 많이 고른 가치가 내 유형이 돼요.", "한 문항이 10%라서, 결과 막대는 내가 그 가치를 몇 번 골랐는지를 그대로 보여 줘요. 예를 들어 안정을 7번 고르면 '경제적 안정과 신뢰 70%'로 나와요.", "가장 많이 고른 가치가 두 개 이상 같으면 '자유·가족 혼합형'처럼 두 유형이 함께 나오고, 카드도 두 장이 나란히 보여요."],
    typesTitle: "결과 유형 4가지",
    types: [["안정형 (고슴도치)", "경제적인 안정과 약속한 계획이 흔들리는 걸 가장 힘들어해요. 미리 계획하고 대비할 때 마음이 놓이는 사람이에요."], ["자유형 (고양이)", "나만의 시간과 공간, 스스로 내리는 선택을 존중받고 싶어 해요. 간섭과 통제를 가장 견디기 어려워해요."], ["가족형 (토끼)", "배우자는 물론 양가 가족, 친구와의 따뜻한 관계를 지키고 싶어 해요. 정서적으로 외로워지는 걸 가장 두려워해요."], ["성장형 (여우)", "서로의 꿈과 커리어를 응원하며 함께 나아가길 바라요. 내 노력이 가볍게 여겨질 때 가장 실망해요."]],
    use: ["두 사람이 각자 해 보고 유형을 비교해 보세요. 유형이 다르면, 서로 무엇을 양보하고 무엇을 지켜 줄지 미리 정해 두기 좋아요.", "결과 아래 질문을 누르면 그 질문 하나로 대화하는 방법을 정리한 대화 가이드로 이어져요."],
    faq: [["둘이 유형이 다르면 안 맞는 건가요?", "그렇지 않아요. 우선순위가 다르면 오히려 서로가 놓치는 부분을 챙겨 줄 수 있어요. 중요한 건 상대가 무엇을 가장 지키고 싶어 하는지 아는 거예요."], ["혼합형은 어떻게 읽나요?", "두 가치를 똑같이 중요하게 여긴다는 뜻이에요. 함께 나온 두 유형의 설명을 모두 읽어 보고, 더 마음에 닿는 쪽을 대화의 시작으로 삼아 보세요."]],
  },
  "/saju/past-life/": {
    "h1": "사주 전생 테스트",
    "lead": [
      "생년월일을 넣으면 전생의 모습이 열두 가지 가운데 하나로 나오는 재미 테스트예요. 조선의 선비, 장터의 큰 상인, 마을의 약초꾼, 궁중 화원, 국경을 지키던 장수, 주막의 주인장, 달빛 아래 시인, 바다를 건너던 뱃사람, 들녘의 농부, 대장간의 대장장이, 궁궐의 궁녀, 산사의 스님 가운데 하나예요.",
      "결과에는 전생 이야기와 함께 지금 삶에 남은 흔적, 이번 생의 조언이 함께 나와요. 결혼 사주나 커플 궁합처럼 진지한 풀이가 아니라, 친구나 연인과 서로 결과를 비교하며 웃는 용도예요."
    ],
    "steps": [
      "생년월일을 넣고 '전생 보러 가기'를 눌러요.",
      "전생의 모습과 이야기, 강점, 조언을 읽어요.",
      "연인과 각자 해 보고 전생끼리 어떤 사이였을지 상상해 보세요."
    ],
    "how": [
      "생년월일 숫자를 일정한 방식으로 섞어 열두 가지 전생 가운데 하나를 골라요. 같은 생년월일이면 늘 같은 결과가 나와요.",
      "입력한 날짜는 이 화면 안에서만 계산하고 서버로 보내거나 저장하지 않아요."
    ],
    "typesTitle": "나올 수 있는 결과",
    "types": [
      [
        "조선의 선비",
        "책과 붓을 가까이하던 사람. 지금도 생각을 정리하는 시간이 필요해요."
      ],
      [
        "장터의 큰 상인",
        "눈치 빠르고 계산이 정확한 사람. 사람 만나는 일을 좋아해요."
      ],
      [
        "마을의 약초꾼",
        "아픈 사람을 돌보던 사람. 행동으로 챙기는 다정함이 남아 있어요."
      ],
      [
        "궁중 화원",
        "그림으로 세상을 기록하던 사람. 색감과 분위기에 민감해요."
      ],
      [
        "국경을 지키던 장수",
        "앞장서서 지키던 사람. 책임감과 결단력이 강해요."
      ],
      [
        "주막의 주인장",
        "길손을 맞이하던 사람. 환대와 유머가 강해요."
      ],
      [
        "달빛 아래 시인",
        "달을 보며 시를 짓던 사람. 감수성이 풍부해요."
      ],
      [
        "바다를 건너던 뱃사람",
        "먼 바다를 오가던 사람. 새로운 경험을 두려워하지 않아요."
      ],
        [
          "들녘의 농부",
          "계절을 읽으며 땅을 일구던 사람. 인내와 성실함이 강해요."
        ],
        [
          "대장간의 대장장이",
          "불 앞에서 쇠를 두드리던 사람. 집중력과 손재주가 강해요."
        ],
        [
          "궁궐의 궁녀",
          "궁궐의 질서를 지키던 사람. 섬세하고 어른들께 신뢰를 얻어요."
        ],
        [
          "산사의 스님",
          "산사에서 마음을 닦던 사람. 차분하고 중심을 잘 잡아요."
        ]
    ],
    "faq": [
      [
        "실제 전생을 알려 주는 건가요?",
        "아니에요. 생년월일로 재미로 풀어 보는 콘텐츠예요."
      ],
      [
        "생년월일이 저장되나요?",
        "아니요. 이 기기 안에서만 계산해요."
      ]
    ],
    "note": "전생 테스트는 재미로 참고하고, 사람을 판단하는 기준으로 쓰지 마세요."
  },
  "/gift-balance/": {
    "h1": "발렌타인데이 커플 선물 밸런스 게임",
    "lead": [
      "평소 갖고 싶다던 물건, 직접 만든 초콜릿과 손편지, 둘이 같이 갈 공연 티켓 가운데 하나를 고르는 것처럼, 2월 14일 발렌타인데이 선물에 관한 16가지 선택을 묻는 밸런스 게임이에요.",
      "고른 답으로 실속 선물형, 로맨틱 선물형, 추억 선물형 가운데 나의 선물 스타일을 알려 드리고, 유형마다 어울리는 선물 여섯 가지를 대략적인 가격대와 함께 추천해 드려요. 연인과 각자 해 보고 결과를 비교하면, 서로 어떤 선물을 좋아하는지 자연스럽게 알게 돼요.",
      "예전에는 발렌타인데이에 여성이 초콜릿을 건네고 한 달 뒤 3월 14일 화이트데이에 남성이 답례하는 날로 여기기도 했지만, 요즘은 두 사람이 함께 선물을 주고받거나 데이트로 보내는 커플이 많아요. 그래서 이 게임도 누가 주는지와 상관없이, 둘 다 해 볼 수 있게 만들었어요."
    ],
    "steps": [
      "'게임 시작하기'를 누르고 문항마다 세 가지 보기 가운데 마음 가는 하나를 골라요.",
      "잘못 눌렀다면 '← 이전'으로 돌아가 다시 고를 수 있어요.",
      "16문항을 마치면 나의 선물 스타일과 결과가 나온 이유, 추천 선물, 강점, 조심할 점이 나와요.",
      "연인에게 링크를 보내 각자 해 보고 결과를 비교해 보세요."
    ],
    "how": [
      "문항마다 보기 세 개가 실속, 로맨틱, 추억을 하나씩 뜻해요. 가장 많이 고른 쪽이 내 선물 스타일이에요.",
      "결과 화면에서 유형별 점수와 그 유형으로 고른 답을 함께 보여 드려서, 왜 이 결과가 나왔는지 확인할 수 있어요.",
      "점수가 같은 유형이 있으면 두 유형을 비슷하게 가지고 있다고 알려 드려요.",
      "답은 이 화면 안에서만 계산하고 저장하지 않아요."
    ],
    "typesTitle": "나올 수 있는 결과",
    "types": [
      [
        "실속 선물형",
        "필요한 것을 정확히 챙기는 실속파예요. 맛있다고 소문난 초콜릿, 머플러·장갑, 매일 쓰는 생활용품처럼 오래 쓰는 선물을 추천해요."
      ],
      [
        "로맨틱 선물형",
        "마음을 전하는 순간과 디테일을 중요하게 여겨요. 손편지와 직접 만든 초콜릿, 장미 꽃다발, 이름이나 날짜를 새긴 소품을 추천해요."
      ],
      [
        "추억 선물형",
        "물건보다 함께한 시간을 선물해요. 공연·전시, 레스토랑 저녁, 커플 클래스, 근교 여행처럼 둘이 같이 하는 경험을 추천해요."
      ]
    ],
    "use": [
      "둘의 결과가 다르면, 상대 유형의 추천 목록에서 하나를 골라 보세요. 내가 좋아하는 선물보다 상대가 반가워할 선물을 고르는 데 도움이 돼요.",
      "예산은 선물을 고르기 전에 둘이 대략 정해 두면 부담이 줄어요. 추천 목록의 가격은 흔히 보이는 대략적인 범위라 파는 곳과 시기에 따라 달라요.",
      "추억 선물형이 나왔다면 식당이나 공연 예약을 일찍 해 두는 게 좋아요. 발렌타인데이 무렵에는 인기 있는 곳이 빨리 차기 쉬워요.",
      "결혼을 앞둔 커플이라면 신혼집에 함께 둘 물건이나 둘만의 기념 사진처럼, 결혼 뒤에도 이어지는 선물을 골라 보는 것도 좋아요."
    ],
    "faq": [
      [
        "둘이 결과가 다르면 안 맞는 건가요?",
        "아니에요. 서로 좋아하는 선물 방식이 다르다는 뜻이라, 다음 선물을 고를 때 참고하면 좋아요."
      ],
      [
        "발렌타인데이 선물은 누가 줘야 하나요?",
        "정해진 답은 없어요. 요즘은 둘이 함께 주고받거나 데이트로 보내는 커플이 많으니, 둘에게 편한 방식을 미리 이야기해 보세요."
      ],
      [
        "추천 선물의 가격은 정확한가요?",
        "아니요. 흔히 보이는 대략적인 범위예요. 같은 물건도 파는 곳, 브랜드, 시기에 따라 가격이 꽤 달라요."
      ],
      [
        "답이 저장되나요?",
        "아니요. 답은 이 화면 안에서만 계산하고, 어디에도 보내거나 저장하지 않아요."
      ]
    ],
    "note": "이 게임은 재미로 해 보는 것이라, 결과로 상대의 마음이나 관계를 판단하지는 말아 주세요."
  },
  "/tarot/": {
    "h1": "연애·결혼 타로 테스트",
    "lead": [
      "열두 장의 카드 가운데 마음이 끌리는 세 장을 고르면, 첫 번째 카드는 지금의 마음, 두 번째 카드는 다가오는 흐름, 세 번째 카드는 조언으로 읽어 드리는 타로 테스트예요.",
      "태양, 달, 별, 연인, 운명의 수레바퀴처럼 익숙한 카드의 뜻을 연애와 결혼 준비에 닿게 풀어 드려요. 진지한 점술이 아니라, 오늘의 마음을 한 번 돌아보는 재미 콘텐츠예요."
    ],
    "steps": [
      "마음이 끌리는 카드 세 장을 차례로 눌러요.",
      "지금의 마음, 다가오는 흐름, 조언 순서로 풀이를 읽어요.",
      "연인과 각자 뽑아 보고 카드가 겹치는지 비교해 보세요."
    ],
    "how": [
      "고른 순서대로 지금의 마음, 다가오는 흐름, 조언 자리에 카드가 놓여요.",
      "카드는 이 화면 안에서만 보여 주고 저장하지 않아요."
    ],
    "typesTitle": "카드 12장 한눈에 보기",
    "types": [
      [
        "태양",
        "밝은 에너지가 가득한 시기예요."
      ],
      [
        "달",
        "마음이 흔들리기 쉬운 시기예요."
      ],
      [
        "별",
        "희망이 보이는 카드예요."
      ],
      [
        "연인",
        "마음이 통하는 인연의 카드예요."
      ],
      [
        "운명의 수레바퀴",
        "흐름이 바뀌는 전환점이에요."
      ],
      ["씨앗", "새로운 시작의 카드예요."],
      ["탑", "계획이 흔들릴 수 있는 카드예요."],
      ["힘", "부드러운 힘이 통하는 시기예요."],
      ["행운", "뜻밖의 도움이 따르는 카드예요."],
      ["바다", "감정이 깊어지는 시기예요."],
      ["불꽃", "열정이 타오르는 카드예요."],
      ["꽃", "관계가 피어나는 카드예요."]
    ],
    "faq": [
      [
        "카드가 미래를 맞히나요?",
        "아니에요. 재미로 보는 타로예요. 중요한 결정은 두 사람의 마음을 먼저 보세요."
      ]
    ],
    "note": "타로는 재미로 참고하고, 중요한 결정의 기준으로 쓰지 마세요."
  },
  "/balance/": {
    h1: "신혼생활 밸런스 게임",
    lead: ["비 오는 날 우산 하나를 같이 쓸지, 크게 싸운 밤에 바로 풀지 자고 나서 이야기할지, 퇴근 후에 재잘재잘 이야기할지 조용히 쉴지. 신혼 생활에서 실제로 마주칠 만한 20가지 장면에서 둘 중 하나를 고르는 게임이에요.", "정답은 없어요. 고른 답으로 나의 신혼 스타일을 동물 캐릭터로 알려 드리고, 예비 배우자도 하면 두 사람이 몇 문항에서 같은 답을 골랐는지 보여 드려요. 20문항이라 2분이면 끝나요."],
    steps: ["'게임 시작하기'를 누르고 문항마다 왼쪽과 오른쪽 그림 가운데 하나를 눌러요. 보기 위치는 문항마다 섞여서 나와요.", "20문항을 마치면 나의 신혼 스타일 카드와 4글자 초대 코드가 나와요.", "초대 메시지를 복사해 예비 배우자에게 보내거나, '이 기기에서 배우자가 이어서 하기'를 눌러 휴대폰을 넘겨요.", "상대까지 답하면 일치율과 커플 유형, 서로 엇갈린 문항이 한 화면에 정리돼요."],
    how: ["20문항 가운데 10문항은 '함께하는 시간'(주말, 저녁 식사, 집안일, 친구 모임 같은 것)을, 나머지 10문항은 '마음을 표현하는 방식'(기념일, 칭찬, 사과, 고민 상담 같은 것)을 물어요.", "함께하는 쪽을 6번 이상 고르면 '어울림', 아니면 '여유' 쪽이에요. 표현하는 쪽을 6번 이상 고르면 '표현', 아니면 '담백' 쪽이에요. 5 대 5로 같으면 그 묶음의 첫 문항에서 고른 답을 따라가요.", "두 사람의 일치율은 20문항 가운데 같은 답을 고른 문항 수로 계산해요. 초대 코드에는 내 답이 담겨 있어서, 답을 따로 서버에 저장하지 않아요."],
    typesTitle: "나의 신혼 스타일 4가지",
    types: [["알콩달콩 이벤트형 (강아지)", "함께하는 시간도, 표현도 아낌없이 하는 스타일이에요. 매일이 연애처럼 활기차지만, 혼자만의 시간이 부족해질 수 있어요."], ["든든한 단짝형 (곰)", "말은 적어도 늘 곁에 있는 가장 친한 친구 같은 스타일이에요. 일상이 편안한 대신, 마음을 말로 전할 기회를 놓치기 쉬워요."], ["둘만의 로맨스형 (펭귄)", "각자의 시간은 지키면서 마음은 자주 전하는 스타일이에요. 거리와 다정함의 균형이 좋지만, 함께하는 활동은 줄어들 수 있어요."], ["편안한 동반자형 (판다)", "서로의 공간을 존중하는 잔잔한 스타일이에요. 간섭 없이 편안한 대신, 서로 무심하다고 느낄 때가 생길 수 있어요."]],
    use: ["일치율이 18문항 이상이면 '복사 붙여넣기 커플', 13문항 이상이면 '찰떡궁합 커플', 7문항 이상이면 '반반 커플', 그보다 적으면 '정반대 매력 커플'로 나와요.", "엇갈린 문항은 애정, 시간, 가족, 대화 가운데 어느 쪽에서 갈렸는지 함께 보여 주고, 그 주제로 나눠 볼 질문을 하나씩 추천해 드려요."],
    faq: [["일치율이 낮으면 어떡하죠?", "낮은 일치율은 서로에게 새로운 점이 많다는 뜻이에요. 엇갈린 문항을 하나씩 골라 왜 그쪽을 골랐는지 물어보면 생각보다 재미있는 이야기가 나와요."], ["혼자서도 할 수 있나요?", "네, 혼자 해서 내 신혼 스타일만 봐도 돼요. 초대 코드는 나중에 보내도 그대로 쓸 수 있어요."]],
  },
  "/mbti/": {
    h1: "MBTI 연애 궁합 순위",
    lead: ["질문에 답하는 검사가 아니라, 이미 알고 있는 내 MBTI를 누르면 16가지 유형을 연애 궁합 점수 순서로 줄 세워 보여 주는 콘텐츠예요. 1위부터 3위까지는 찰떡궁합 TOP 3로 크게 보여 주고, 가장 부딪히기 쉬운 유형도 함께 알려 드려요.", "남자친구나 여자친구의 유형을 누르면 두 사람의 궁합 점수와 연애 스타일, 사랑을 표현하는 방법, 잘 맞는 점, 부딪히기 쉬운 점, 다툴 때 풀어 가는 방법을 하나씩 비교해 드려요. 공식 MBTI® 검사와는 관련 없는 재미용 콘텐츠예요."],
    steps: ["16개 유형 가운데 내 유형을 눌러요.", "나와 잘 맞는 순서대로 16개 유형의 순위가 나와요. 유형마다 왜 잘 맞는지, 어디서 엇갈리는지 짧은 한 줄이 붙어요.", "순위에서 상대의 유형을 누르면 두 사람의 궁합을 자세히 볼 수 있어요. 결과 링크를 공유하면 받은 사람도 같은 화면을 봐요."],
    how: ["E/I, S/N, T/F, J/P 네 글자를 하나씩 맞대어 보고, 같은 글자끼리인지 다른 글자끼리인지에 따라 점수를 더해요. 네 쌍의 점수를 합쳐 45점에서 98점 사이로 바꿔 보여 드려요.", "가장 크게 보는 건 S와 N이에요. 정보를 받아들이는 방식이 같으면 대화가 잘 통한다고 보고 점수를 많이 주고, 다르면 대화 코드가 엇갈리기 쉽다고 보고 점수를 낮춰요.", "E와 I는 반대로, 서로 다른 쪽일 때 점수를 더 줘요. 한 사람이 밖으로 이끌고 다른 사람이 관계를 깊게 만드는, 서로 없는 면을 채우는 조합으로 보기 때문이에요."],
    typesTitle: "궁합 점수에 따라 이런 말이 나와요",
    types: [["88점 이상 · 천생연분", "성향이 자연스럽게 맞물리는 사이예요. 편안하면서도 서로 배울 점이 많아요."], ["76~87점 · 잘 맞는 사이", "맞는 부분이 많아서, 다른 점 몇 가지만 알아 두면 오래 편안할 수 있어요."], ["63~75점 · 맞춰 가면 좋은 사이", "잘 맞는 점과 다른 점이 반반이에요. 다른 점을 미리 알고 맞춰 가면 충분히 좋은 짝이에요."], ["62점 이하 · 노력이 필요한 사이", "생각하고 말하는 방식이 꽤 달라 오해가 생기기 쉬워요. 그만큼 서로에게 없는 면을 채워 줄 수 있어요."]],
    use: ["순위표에서 내 짝의 유형이 몇 위인지보다, 붙어 있는 한 줄 설명을 같이 읽어 보세요. '맞아, 우리 이래' 하는 부분과 '이건 아닌데' 하는 부분을 나누다 보면 서로를 더 알게 돼요.", "부딪히기 쉬운 점은 다툼이 잦은 순간과 이어 보세요. 약속을 정하는 방식, 연락하는 빈도, 쉬는 날 보내는 법처럼 실제 일로 바꿔 이야기하면 도움이 돼요.", "다툴 때 풀어 가는 방법은 화가 나지 않았을 때 미리 읽어 두면 좋아요. 다음에 부딪혔을 때 둘 다 아는 규칙이 생겨요.", "결혼을 생각하고 있다면 성격 유형보다 결혼에 대한 생각이 더 중요해요. 결혼 가치관 맞춰보기로 돈, 가족, 생활 방식에 대한 생각도 함께 비교해 보세요."],
    faq: [["점수가 낮으면 헤어져야 하나요?", "전혀 아니에요. 성격 유형 네 글자만으로 두 사람을 다 설명할 수는 없어요. 부딪히기 쉬운 점을 미리 알고 이야기를 나누는 데 써 주세요."], ["내 유형을 모르면요?", "이 페이지는 이미 알고 있는 유형을 고르는 방식이에요. 유형을 모른다면 먼저 다른 성격 검사로 알아본 뒤 이용해 주세요."], ["궁합 점수는 어떻게 바뀌나요?", "같은 두 유형이면 언제 봐도 점수가 같아요. 누구를 먼저 고르든 점수는 바뀌지 않고, 설명 문장만 내 입장에서 쓰여요."], ["결과를 상대에게 보여 줘도 되나요?", "네. 결과 링크를 보내면 받은 사람도 같은 화면을 볼 수 있어요. 점수를 비교하기보다 '이 부분 우리 같지 않아?' 하고 이야기를 꺼내는 데 써 보세요."], ["같은 유형끼리는 잘 맞나요?", "같은 유형끼리는 말하지 않아도 통하는 게 많지만, 둘 다 같은 부분에서 약해지기도 해요. 같은 유형을 눌러 보면 그 점도 함께 볼 수 있어요."]],
  },
  "/attachment/": {
    h1: "연인 애착 유형 테스트",
    lead: ["연애할 때 유독 불안해지거나, 반대로 자꾸 거리를 두고 싶어지는 건 성격 탓만이 아니라 '애착 유형' 때문일 수 있어요. 이 테스트는 심리학의 애착 이론을 바탕으로, 연락과 거리감에 대한 12가지 질문에 답하면 나의 연애 애착 유형을 안정형·불안형·회피형·혼란형 네 가지 가운데 하나로 알려 드려요.", "혼자 답해서 나의 유형을 먼저 확인한 뒤, 상대방의 유형을 골라 보면 두 사람의 조합에서 잘 맞는 점과 부딪히기 쉬운 점, 맞춰 가는 방법까지 함께 볼 수 있어요. 정식 심리 검사가 아닌, 재미로 보는 콘텐츠예요."],
    steps: ["연락이 뜸할 때, 감정을 나눌 때, 다퉜을 때의 내 모습을 묻는 12가지 질문에 '전혀 아니다'부터 '매우 그렇다'까지 골라요.", "답을 다 고르면 나의 애착 유형과 함께 나는 어떤 사람인지, 연애할 때는 어떤지, 나에게 필요한 게 무엇인지 알려 드려요.", "상대방의 유형을 알고 있다면 4가지 유형 가운데 하나를 골라요. 두 사람 조합의 잘 맞는 점, 부딪히기 쉬운 점, 맞춰 가는 방법을 볼 수 있고, 결과 링크를 공유하면 받은 사람도 같은 화면을 봐요."],
    how: ["질문은 '연락이 뜸해지면 불안해진다'처럼 불안에 가까운 문항 6개와 '힘든 일도 혼자 해결하는 게 편하다'처럼 회피에 가까운 문항 6개, 두 축으로 나뉘어요.", "각 문항은 '전혀 아니다(0점)'부터 '매우 그렇다(3점)'까지 점수를 매겨 축마다 0~18점으로 합산해요.", "불안 점수와 회피 점수가 각각 9점을 넘는지로 네 유형을 나눠요. 둘 다 낮으면 안정형, 불안만 높으면 불안형, 회피만 높으면 회피형, 둘 다 높으면 혼란형이에요."],
    typesTitle: "애착 유형 4가지",
    types: [["안정형 🌳 · 편안하게 믿고 기댈 수 있는 사람", "사랑받을 자격이 있다고 믿고, 혼자서도 잘 지내지만 가까워지는 것도 편하게 받아들여요. 감정을 있는 그대로 표현하고 상대의 감정도 쉽게 받아들이는 편이에요."], ["불안형 🌊 · 더 가까워지고 싶어서 마음을 졸이는 사람", "사랑받고 있다는 확신이 필요해서, 연락이 뜸하거나 반응이 미지근하면 쉽게 불안해져요. 사랑 표현에는 적극적이지만 혼자 있는 시간엔 생각이 꼬리를 물기 쉬워요."], ["회피형 🏔️ · 혼자일 때 가장 편안한 사람", "독립적이고 자기 할 일을 스스로 해내는 편이에요. 감정을 드러내기보다 조용히 해결하는 쪽이 익숙하고, 누군가에게 기대는 게 낯설어요."], ["혼란형 🌪️ · 다가가고 싶으면서도 동시에 두려운 사람", "가까워지고 싶은 마음과 상처받을까 두려운 마음이 동시에 있어요. 마음이 자주 오락가락해서 스스로도 설명하기 어려울 때가 많아요."]],
    use: ["나의 유형에 나온 '나에게 필요한 것'을 상대에게 직접 말해 주는 것부터 시작해 보세요. 애착 유형은 고정된 성격이 아니라, 서로 맞춰 가며 바뀔 수 있는 습관에 가까워요.", "상대방 유형까지 골랐다면 '부딪히기 쉬운 점'을 다투는 순간과 연결해 보세요. 연락 빈도, 거리를 두는 방식처럼 실제 상황으로 바꿔 이야기하면 오해가 줄어요.", "두 사람 다 해 보고 결과를 나란히 비교해 보세요. 서로 다른 유형이라도 '이래서 그랬구나' 하고 이해하는 것만으로 관계가 편해지는 경우가 많아요."],
    faq: [["내 유형이 나쁘다는 뜻인가요?", "아니에요. 네 유형 모두 저마다의 강점과 필요한 점이 있어요. 회피형이나 혼란형이라고 해서 좋은 연애를 못 하는 게 아니라, 나에게 맞는 방식을 아는 것이 더 중요해요."], ["이거 정식 심리 검사인가요?", "아니요. 심리학의 애착 이론(ECR)을 참고해 재미로 구성한 콘텐츠로, 전문적인 진단을 대신할 수 없어요. 연애가 유독 힘들게 느껴진다면 전문가와 상담하는 것도 도움이 돼요."], ["애착 유형은 평생 바뀌지 않나요?", "아니에요. 애착 유형은 자라온 환경의 영향을 받지만, 안정적인 관계를 경험하거나 스스로 알아차리고 노력하면서 바뀔 수 있다고 알려져 있어요."], ["상대방이 테스트를 안 했는데 유형을 골라도 되나요?", "네, 돼요. 다만 내가 짐작한 유형과 실제 상대의 유형이 다를 수 있으니, 가능하다면 상대방도 함께 해 보고 결과를 비교해 보는 걸 추천해요."], ["답한 내용이 저장되나요?", "아니요. 답은 이 화면 안에서만 계산하고, 어디에도 보내거나 저장하지 않아요."]],
    note: "연애 심리를 가볍게 알아보는 콘텐츠로, 전문적인 심리 진단이나 상담을 대신할 수 없어요.",
  },
  "/dress/": {
    h1: "나에게 어울리는 웨딩드레스 테스트 (골격별 드레스 추천)",
    lead: ["드레스 투어에 가면 짧은 시간에 몇 벌밖에 입어 볼 수 없어요. 이 테스트는 내 몸의 골격이 스트레이트, 웨이브, 내추럴 가운데 어디에 가까운지 먼저 찾고, 그 골격에 어울리는 드레스 라인부터 입어 볼 수 있게 도와드려요.", "손목을 감싸 보고, 거울로 쇄골을 보고, 무릎과 손을 살펴보는 9가지 질문에 답한 뒤 원하는 결혼식 분위기를 고르면, BEST 드레스 라인 두 가지와 어울리는 넥라인·소재, 피하면 좋은 드레스, 분위기에 맞춘 베일·헤어·부케·액세서리까지 알려 드려요."],
    steps: ["거울 앞에서 손목, 쇄골, 옆에서 본 상체, 손, 무릎을 직접 만지거나 보면서 답해요. 살이 찌는 곳과 잘 어울린다는 말을 들었던 옷, 어색했던 옷도 함께 물어봐요.", "마지막 질문에서 클래식(호텔), 로맨틱(꽃), 모던(미니멀), 가든(야외) 가운데 가장 끌리는 결혼식 분위기를 골라요.", "골격 타입과 비율, BEST 드레스 라인, 넥라인과 소재, 피할 드레스, 분위기 맞춤 스타일링이 차례로 나와요. 사진으로 저장해 투어 때 보여 줘도 좋아요."],
    how: ["보기마다 스트레이트, 웨이브, 내추럴 가운데 하나를 뜻해요. 골격 차이가 가장 잘 드러나는 손목, 쇄골, 상체 두께 질문은 1.5배로 세고, 나머지는 1배로 세어 비율을 내요.", "비율이 가장 높은 타입이 내 골격 타입이에요. 두 번째 타입이 34% 이상이면 그 타입 느낌도 꽤 있다고 알려 드리고, 그 타입의 드레스도 함께 입어 보라고 권해요.", "결혼식 분위기는 골격 계산에 넣지 않고, 베일, 헤어, 부케, 액세서리와 추천 드레스 한 벌을 고르는 데만 써요."],
    typesTitle: "골격 타입 3가지",
    types: [["스트레이트 · 또렷한 라인의 클래식 신부", "상체에 입체감과 탄력이 있는 타입이에요. 머메이드(트럼펫)와 장식 없는 A라인, V넥처럼 깊게 파인 넥라인, 미카도 실크처럼 매끈하고 두께감 있는 소재가 잘 어울려요."], ["웨이브 · 부드러운 곡선의 로맨틱 신부", "상체가 얇고 부드러운 곡선이 있는 타입이에요. 허리를 잡아 주는 벨라인(볼가운)과 엠파이어 라인, 하트넥, 레이스와 튤처럼 가벼운 소재가 잘 어울려요."], ["내추럴 · 자유로운 분위기의 내추럴 신부", "뼈대가 또렷하고 프레임이 큰 타입이에요. 슬립 드레스나 롱 트레인 A라인, 보트넥과 오프숄더, 자연스럽게 흐르는 소재가 잘 어울려요."]],
    faq: [["골격 타입이 두 가지 섞여 나와요.", "골격은 딱 한 가지로 나뉘기보다 섞여 있는 경우가 많아요. 두 번째로 높은 타입이 함께 나오면 그 타입의 추천 라인도 투어 목록에 넣어 보세요."], ["결과에 없는 드레스는 입으면 안 되나요?", "아니에요. 골격 타입은 먼저 입어 볼 라인을 고르는 참고일 뿐이에요. 마음에 드는 드레스가 있다면 직접 입어 보고 정하세요."], ["입력한 답이 저장되나요?", "아니요. 답은 이 화면 안에서만 계산하고, 어디에도 보내거나 저장하지 않아요."]],
  },
  "/honeymoon/": {
    h1: "우리에게 어울리는 신혼여행지 테스트 (휴양 vs 관광)",
    lead: ["신혼여행지를 고를 때 가장 많이 부딪히는 건 '어디가 좋은가'보다 '둘이 원하는 여행이 같은가'예요. 한 사람은 리조트에서 쉬고 싶고, 다른 사람은 하나라도 더 보고 싶을 수 있어요.", "이 테스트는 여행 취향을 묻는 질문과 함께 비행시간, 결혼 휴가 일수, 예산, 떠나는 시기처럼 현실적인 조건을 같이 묻고, 몰디브, 발리, 하와이, 다낭·나트랑, 괌·사이판, 유럽 도시, 스위스, 제주 가운데 두 사람에게 어울리는 곳을 골라 드려요. 결과에는 좋은 시기와 피하면 좋은 시기, 대략적인 비행시간, 입국 준비, 일정 예시가 함께 나와요."],
    steps: ["첫날 아침에 하고 싶은 일, 숙소의 중요도, 끌리는 풍경, 기대되는 식사, 여행 속도, 꼭 해 보고 싶은 것을 골라요.", "견딜 수 있는 비행시간, 결혼 휴가 일수, 마음 편한 예산, 떠날 시기를 골라요. 날짜가 정해지지 않았다면 '아직 몰라요'를 고르면 돼요.", "가장 잘 맞는 여행지와 함께 휴양·관광·액티비티 비율, 여행 정보, 일정 예시, 함께 고민해 볼 여행지 두 곳이 나와요. 두 사람이 각자 해 보고 결과를 비교해 보세요."],
    how: ["보기마다 잘 어울리는 여행지에 점수를 더해요. 예를 들어 '늦잠 자고 수영장에서 뒹굴기'는 몰디브와 괌·사이판에, '일찍 나가 유명한 곳부터 둘러보기'는 유럽 도시와 다낭에 점수를 줘요.", "비행시간은 고른 시간보다 오래 걸리는 곳을 결과에서 빼요. 5시간 안쪽을 고르면 제주, 괌·사이판, 다낭·나트랑 가운데서 골라 드려요. 휴가 일수와 예산 질문은 맞지 않는 곳의 점수를 빼요.", "떠나는 시기를 고르면 그때 날씨가 좋은 곳에 점수를 더하고, 우기나 태풍 철인 곳은 점수를 빼요. 결과 화면에도 그 시기의 날씨 한 줄이 따로 나와요.", "휴양·관광·액티비티 비율은 취향 질문 6개에서 각 쪽을 몇 번 골랐는지로 계산해요."],
    typesTitle: "나올 수 있는 여행지 8곳",
    types: [["몰디브", "아무것도 안 해도 좋은 완벽한 휴양. 리조트 하나에서 쉬고 먹고 스노클링까지 해요."], ["발리", "정글과 바다를 오가는 감성 휴양. 풀빌라와 계단식 논, 해변 카페를 함께 즐겨요."], ["하와이", "바다에서 놀고 드라이브하는 액티브 여행. 1년 내내 날씨가 고른 편이에요."], ["다낭 · 나트랑", "가깝고 알찬 가성비 여행. 짧은 휴가로도 휴양과 구경을 함께 해요."], ["괌 · 사이판", "4시간 남짓 거리의 가까운 바다. 비행과 시차 부담이 가장 적은 해외예요."], ["유럽 도시", "파리·로마·바르셀로나처럼 걷고 보고 먹는 관광 여행. 휴가가 길 때 잘 맞아요."], ["스위스 알프스", "산악 열차와 하이킹으로 대자연을 즐기는 여행이에요."], ["제주", "비행 1시간, 여권도 시차도 없는 실속 여행. 아낀 예산을 신혼집에 쓸 수 있어요."]],
    use: ["둘의 결과가 다르면 '함께 고민해 볼 여행지'에서 겹치는 곳을 찾아보세요. 앞쪽은 관광, 뒤쪽은 휴양처럼 나눠도 둘 다 만족하기 쉬워요.", "여행지를 골랐다면 예약 시기와 준비물은 신혼여행 준비 글에서, 비용은 결혼 예산표에서 이어서 확인해 보세요."],
    faq: [["결과에 나온 정보는 언제 기준인가요?", "비행시간은 인천 출발 기준 대략적인 시간이고, 입국 준비는 2026년 12월에 확인한 내용이에요. 입국 조건과 항공편은 바뀔 수 있으니 예약 전에 외교부 해외안전여행과 항공사 안내를 꼭 확인해 주세요."], ["여기 없는 여행지는 안 맞는다는 뜻인가요?", "아니에요. 많이 찾는 신혼여행지 8곳으로 취향을 비교해 보는 테스트예요. 결과의 휴양·관광·액티비티 비율을 보고 비슷한 다른 여행지를 찾아봐도 좋아요."], ["답이 저장되나요?", "아니요. 답은 이 화면 안에서만 계산하고, 어디에도 보내거나 저장하지 않아요."]],
  },
  "/gift-money-test/": {
    h1: "나 얼마 내야 할까? 축의금 테스트",
    lead: ["청첩장을 받으면 가장 먼저 드는 고민이 축의금이에요. 같은 친구라도 얼마나 가까운지, 결혼식에 직접 가는지, 배우자나 아이와 함께 가서 식사하는지에 따라 알맞은 금액이 달라져요.", "이 테스트는 결혼하는 사람과의 사이, 친분, 참석 여부, 함께 식사하는 사람 수, 예식장, 내 결혼식에 그 사람이 낸 금액까지 여섯 가지를 차례로 묻고, 나에게 맞는 축의금과 함께 봉투 쓰는 법, 계좌로 보낼 때의 송금 메모, 그대로 써도 되는 짧은 축하 문구를 알려 드려요. 금액 기준은 웨딩 프로젝트의 축의금 글에 정리한 관계별 기준표(2025~2026년 조사)와 예식장 식대 조사를 그대로 써요."],
    steps: ["결혼하는 사람과 어떤 사이인지 골라요. 친구·동창, 직장 동료·상사·후배, 사촌·친척, 은사님·거래처처럼 일로 아는 분 가운데 하나예요.", "고른 사이에 맞춰 얼마나 가까운지 골라요. 친구라면 가장 친한 친구부터 오랜만에 연락 온 사이까지, 직장이라면 따로도 만나는 동료부터 얼굴만 아는 사이까지 나와요. 친척이라면 집안에서 정해 둔 기준이 있는지 물어요.", "결혼식에 가서 식사하는지, 못 가서 계좌로 보내는지 골라요. 간다면 함께 식사하는 사람 수와 예식장(서울 밖 일반 웨딩홀, 서울 웨딩홀, 서울 강남·호텔·코스 요리)을 이어서 골라요.", "마지막으로 그 사람이 내 결혼식에 축의금을 냈는지 골라요. 아직 결혼 전이라면 '받은 적 없어요'를 고르면 돼요."],
    how: ["친분과 참석 여부로 먼저 기본 금액을 정해요. 예를 들어 같은 팀 동료나 가끔 보는 친구는 가서 식사하면 10만 원, 못 가면 5만 원이에요. 가장 친한 친구는 가면 20만~30만 원, 못 가면 10만~20만 원이에요.", "서울 예식장에 간다면 10만 원 아래로는 잡지 않아요. 서울 1인 식대 중간값이 8만 원이라서예요. 서울 강남·호텔·코스 요리라면 위쪽 금액에 5만 원을 더 얹어요.", "함께 식사하는 사람이 있으면 한 명마다 식대를 더해요. 서울 밖은 약 7만 원, 서울은 약 10만 원, 강남·호텔·코스 요리는 약 12만 원이에요.", "금액은 5만 원 단위로 올려 맞추고, 내 결혼식에 그 사람이 낸 금액이 있다면 그보다 적게 나오지 않게 해요.", "내 업무와 관련된 공무원·공직자라면 다른 답과 상관없이 청탁금지법 한도인 5만 원으로 알려 드려요."],
    typesTitle: "나올 수 있는 결과 6가지",
    types: [["예의를 갖춘 축하", "얼굴만 알거나 오랜만에 연락한 사이, 다른 팀 동료, 은사님·거래처예요. 가면 5만~10만 원, 못 가면 5만 원부터 시작해요."], ["기본에 충실한 축하", "같은 팀 동료·상사·후배, 가끔 보는 친구예요. 가서 식사하면 10만 원, 못 가면 5만 원이 기본이에요."], ["마음을 넉넉히 담는 축하", "자주 만나고 경조사를 챙기는 친한 친구, 따로도 만나는 가까운 동료예요. 가면 10만~20만 원, 못 가면 10만 원이 기본이에요."], ["아낌없이 축하하는 베프", "가장 친한 친구예요. 가면 20만~30만 원, 못 가면 10만~20만 원이 기본이에요."], ["집안 기준부터 확인", "사촌·친척이에요. 10만~30만 원으로 폭이 넓어서, 집안에서 정한 기준이 있다면 그 금액을 먼저 따라요."], ["한도를 지키는 축하", "내 업무와 관련된 공무원·공직자예요. 축의금은 5만 원까지, 화환과 함께라면 합쳐서 10만 원까지예요."]],
    use: ["결과의 '이 금액이 나온 이유'에서 어떤 답이 금액을 올렸는지 확인해 보세요. 함께 가는 사람 수나 예식장처럼 아직 모르는 답이 있다면 다시 해 보며 비교해도 좋아요.", "봉투 쓰는 법과 축하 문구는 그대로 따라 써도 돼요. 못 가는 결혼식이라면 송금 메모 예시와 메시지를 복사해 계좌로 보낼 때 써 보세요.", "관계별 기준표를 한눈에 보고 싶다면 '축의금 얼마가 적당할까?' 글을, 봉투 앞면 문구와 지폐 넣는 방향은 '축의금 봉투 쓰는 법' 글을 함께 보세요."],
    faq: [["결과 금액은 어디서 나온 기준인가요?", "웨딩 프로젝트 축의금 글의 관계별 기준표와 같아요. 전국 성인 1,500명 조사(2026년 5월)에서 65.3%가 10만 원을 낸다고 답한 것처럼 최근 조사들과 한국소비자원의 예식장 식대 조사(2026년 8월)를 바탕으로 정리한 참고 금액이에요."], ["축의금 글의 기준표와 결과가 다를 수 있나요?", "같은 기준을 쓰기 때문에 같은 조건이면 같은 금액이 나와요. 이 테스트는 질문에 하나씩 답하면서 친분, 참석 여부, 함께 가는 사람, 예식장, 받은 금액을 차례로 반영해 내 상황에 맞는 금액을 골라 주는 점이 달라요."], ["신랑·신부 둘 다 아는 사이면 어떻게 골라요?", "더 가까운 쪽을 기준으로 골라 주세요. 두 사람과 다 친하다고 두 배로 낼 필요는 없고, 더 가까운 쪽 축의대에 한 번만 내는 게 일반적이에요."], ["배우자와 둘이 가면 봉투를 두 개 내야 하나요?", "아니에요. 봉투는 하나만 내고, 신랑·신부와 아는 사람 한 명의 이름만 써요. 대신 함께 식사하는 사람의 식대만큼 금액을 더하는 경우가 많아요. 둘이 함께 가서 식사하면 서울 밖은 15만~20만 원, 서울은 20만 원 안팎이 많아요."], ["학생이라 금액이 부담돼요.", "형편에 맞게 내면 돼요. 학생·사회초년생은 5만 원도 흔하고, 무리할 필요는 없어요. 축하 인사를 정성껏 전하는 게 금액보다 오래 남아요."], ["답한 내용이 저장되나요?", "아니요. 답은 이 화면 안에서만 계산하고 어디에도 보내거나 저장하지 않아요."]],
    note: "축의금에 정답은 없어요. 관계와 지역, 집안 분위기에 따라 달라지니 결과는 참고로만 보고, 두 사람의 사이와 내 형편에 맞게 정해 주세요.",
  },
  "/saju/": {
    h1: "결혼 사주로 보는 배우자",
    lead: ["생년월일과 태어난 시간으로 사주 여덟 글자를 뽑고, 그 가운데 나를 뜻하는 글자(일간)와 배우자를 뜻하는 자리(일지)를 중심으로 연애와 결혼을 풀어 보는 테스트예요.", "결과는 일곱 칸으로 나와요. 나의 사주 여덟 글자, 연애·결혼 스타일, 배우자 자리와 인연, 나에게 부족한 기운과 그 기운을 채워 줄 사람, 잘 맞는 띠와 몇 년생, 인연이 깊어지는 해, 마지막으로 이 모두를 모은 나에게 맞는 배우자상이에요."],
    basisTitle: "이렇게 계산해요",
    basis: ["생년월일·태어난 시간으로 여덟 글자를 세워요", "해가 바뀌는 기준은 입춘이에요", "음력 생일은 양력으로 바꿔서 계산해요", "태어난 시간을 모르면 시간 글자가 빠져요", "배우자 자리는 나를 뜻하는 글자(일간) 옆 글자를 봐요", "재미로 보는 전통 풀이예요"],
    steps: ["성별과 생년월일을 넣어요. 음력 생일이면 '음력'을 누르고, 윤달이면 표시해 주세요.", "태어난 시각을 넣어요. 모르면 비워 두면 되고, 그때는 태어난 시의 기둥(시주)을 빼고 풀어요.", "결과를 보고, 만나는 사람이 있다면 이어서 커플 사주 궁합이나 2027 신년운세를 볼 수 있어요. 같은 창에서 다른 사주 테스트로 넘어가면 넣은 생년월일을 자동으로 불러와요."],
    how: ["나의 성향은 일간 열 가지(큰 나무, 풀과 덩굴, 태양, 작은 촛불, 큰 산, 논밭, 바위와 무쇠, 보석, 큰 바다, 비와 이슬) 가운데 어느 것인지로 풀어요.", "배우자를 뜻하는 기운(배우자 별)은 성별에 따라 달라요. 여성은 관의 기운, 남성은 재물의 기운을 배우자 별로 보고, 내 사주에 그 기운이 몇 개 있는지로 인연을 알아보는 눈을 풀어요.", "잘 맞는 띠는 내 띠와 끌어당기는 육합·삼합 띠, 맞춰 가야 하는 띠는 정면으로 부딪히는 충 띠와 서운함이 쌓이기 쉬운 원진 띠예요. 띠마다 나와 아홉 살 차이 안쪽의 해당 년생을 함께 보여 드려요.", "인연이 깊어지는 해는 그해의 기운이 배우자 자리와 합을 이루거나, 배우자 별이 들어오는 해로 골라요."],
    typesTitle: "결과에서 볼 수 있는 것",
    types: [["연애·결혼 스타일", "연애할 때 어떤 사람인지, 결혼 생활에서 어떤 역할을 맡기 쉬운지를 일간으로 풀어요."], ["배우자 자리", "여덟 글자 가운데 내 배우자 자리에 어떤 글자가 있는지로, 인연이 닿기 쉬운 사람의 모습을 알려 드려요."], ["부족한 기운", "나무, 불, 흙, 쇠, 물 다섯 기운 가운데 내 사주에 가장 적은 기운과, 그 기운을 가진 배우자상을 알려 드려요."]],
    faq: [["생년월일이 어딘가에 저장되나요?", "아니요. 계산은 이 기기 안에서만 하고 서버로 보내지 않아요. 다른 사주 테스트에서 다시 쓰도록 이 창을 닫기 전까지만 브라우저에 기억해 둬요."], ["띠는 언제부터 바뀌나요?", "사주에서 띠는 설날이 아니라 입춘(2월 4일 무렵)을 기준으로 바뀌어요. 1월이나 2월 초에 태어났다면 앞 해의 띠로 나올 수 있어요."], ["태어난 시간을 모르면 정확하지 않나요?", "여덟 글자 가운데 두 글자를 빼고 보는 거라, 연애 스타일과 배우자 자리, 띠 궁합은 그대로 나와요. 부족한 기운과 배우자 별의 개수는 조금 달라질 수 있어요."], ["음력 생일로 넣어도 되나요?", "네. '음력'을 누르고 음력 날짜를 넣으면 양력으로 바꿔서 계산해요. 윤달에 태어났다면 윤달 표시도 함께 해 주세요. 그 해에 없는 윤달이나 날짜를 넣으면 화면에서 바로 알려 드려요."], ["다시 해 보면 결과가 바뀌나요?", "아니요. 같은 생년월일과 태어난 시각, 성별이면 언제 다시 해도 같은 결과가 나와요. 결과는 무작위로 뽑는 게 아니라 사주 여덟 글자를 정해진 규칙으로 풀어서 나와요."], ["결혼 사주와 커플 사주 궁합은 무엇이 다른가요?", "결혼 사주는 내 사주 하나만 보고 나의 결혼 성향과 잘 맞는 배우자상을 알려 드려요. 커플 사주 궁합은 두 사람의 사주를 나란히 놓고 서로 잘 맞는 점과 부딪히는 점을 봐요. 만나는 사람이 있다면 결과 아래에서 바로 이어서 볼 수 있어요."]],
    note: "사주는 태어난 순간의 기운으로 성향을 풀어 보는 전통 풀이예요. 재미로 참고하고, 사람을 판단하는 기준으로 쓰지 마세요.",
    links: [["커플 사주 궁합 — 두 사람 점수와 잘 맞는 점·안 맞는 점", "/saju/couple/"], ["2027 신년운세 — 결혼운·연애운과 달마다 보는 흐름", "/saju/2027/"], ["우리 결혼하기 좋은 날 — 손 없는 날과 두 사람 사주로 고르는 택일", "/saju/wedding-day/"], ["결혼 준비 체크리스트 — 시기별로 할 일 정리", "/info/checklist/"]],
  },
  "/saju/couple/": {
    h1: "커플 사주 궁합",
    lead: ["두 사람의 생년월일로 각자의 사주를 뽑아 나란히 놓고, 100점 만점의 궁합 점수와 함께 어디가 잘 맞고 어디가 부딪히는지 풀어 드려요.", "좋은 말만 늘어놓지 않고 안 맞는 점도 솔직하게 알려 드리는 게 이 궁합의 특징이에요. 부딪히는 부분에는 어떻게 맞춰 가면 좋은지 한 줄씩 덧붙여요."],
    steps: ["첫 번째 사람과 두 번째 사람의 성별, 생년월일, 태어난 시각을 넣어요. 이름은 선택이고, 넣으면 결과 문장에 이름이 들어가요.", "궁합 점수와 함께 두 사람의 사주, 잘 맞는 점, 안 맞는 점이 먼저 나와요.", "이어서 성격 궁합(일간), 결혼 생활 궁합(배우자 자리), 띠 궁합, 서로 채워 주는 기운, 두 사람을 위한 한마디를 차례로 볼 수 있어요."],
    how: ["50점에서 시작해 맞는 점은 더하고 부딪히는 점은 빼요. 가장 크게 보는 건 두 사람의 일간이에요. 서로 끌어당기는 천간합이면 가장 많이 더하고, 한쪽이 다른 쪽을 살려 주는 상생, 같은 기운 순서로 더해요. 서로 누르는 관계면 점수를 빼요.", "다음으로 두 사람의 배우자 자리를 맞대어 봐요. 합이나 삼합이면 생활 리듬이 잘 맞는다고 보고, 정면으로 부딪히는 충이면 함께 살 때 생활 습관에서 자주 부딪힐 수 있다고 보고 점수를 빼요.", "띠 궁합(육합, 삼합, 충, 원진), 한 사람이 다른 사람에게 부족한 기운을 채워 주는지, 상대가 내 사주의 배우자 별을 가졌는지도 점수에 넣어요. 점수는 22점에서 98점 사이로 나와요."],
    typesTitle: "궁합 점수에 따라 이런 말이 나와요",
    types: [["85점 이상 · 아주 잘 맞는 궁합", "서로에게 힘이 되어 주는 부분이 많은 사이예요."], ["70~84점 · 잘 맞는 편인 궁합", "잘 맞는 편이지만, 맞춰 가야 할 부분도 조금 있어요."], ["55~69점 · 노력하면 잘 맞는 궁합", "잘 맞는 점과 안 맞는 점이 반반이에요."], ["40~54점 · 맞춰 가는 노력이 많이 필요한 궁합", "사주로는 부딪히는 부분이 꽤 많아서, 미리 알고 대화로 맞춰 가는 노력이 필요해요."]],
    use: ["점수보다 '안 맞는 점'을 먼저 같이 읽어 보세요. 생활 습관, 말투, 돈 쓰는 방식처럼 실제로 부딪혀 본 일과 겹치는 게 있는지 이야기하다 보면 서로의 마음을 알게 돼요.", "잘 맞는 점은 서로에게 고마웠던 순간과 이어 보세요. '그래서 네가 그때 힘이 됐구나' 하고 말로 꺼내면 결과가 대화의 시작이 돼요.", "결혼을 앞두고 있다면 결혼 생활 궁합(배우자 자리) 부분을 함께 보세요. 집안일, 쉬는 날 보내는 법, 혼자 있는 시간처럼 같이 살면서 정해야 할 것들을 미리 이야기해 볼 수 있어요.", "날짜까지 고민하고 있다면 같은 정보로 '우리 결혼하기 좋은 날'에서 두 사람에게 맞는 예식 날짜 후보를 이어서 볼 수 있어요."],
    faq: [["점수가 낮으면 맞지 않는 사이인가요?", "아니에요. 점수는 타고난 기운이 어떻게 어울리는지를 숫자로 보여 줄 뿐이에요. 안 맞는 점 아래 붙은 맞춰 가는 방법을 둘이 함께 읽어 보세요."], ["두 사람의 순서를 바꾸면 점수가 달라지나요?", "아니요. 같은 두 사람이면 누구를 먼저 넣어도 점수는 같아요. 문장에서 누가 누구를 살려 주는지만 이름에 맞춰 바뀌어요."], ["태어난 시각을 모르면요?", "시주(태어난 시간의 기운)를 빼고 연·월·일 세 기둥으로 봐요. 일간과 배우자 자리, 띠는 그대로 볼 수 있어서 궁합의 큰 줄기는 같아요."], ["띠 궁합만 보는 것과 무엇이 다른가요?", "띠 궁합은 태어난 해 하나만 맞대어 보지만, 커플 사주 궁합은 태어난 날의 기운(일간)과 배우자 자리까지 함께 봐요. 그래서 같은 띠끼리라도 두 사람마다 결과가 달라져요."], ["입력한 정보는 저장되나요?", "아니요. 두 사람의 생년월일은 이 기기 안에서만 계산하고 서버로 보내지 않아요."]],
    note: "사주로 본 기질과 실제 생각은 다를 수 있어요. 결혼에 대한 두 사람의 생각은 결혼 가치관 맞춰보기로 직접 확인해 보세요.",
    links: [["결혼 사주로 보는 배우자 — 내 사주에 맞는 배우자상", "/saju/"], ["2027 신년운세 — 결혼운·연애운과 달마다 보는 흐름", "/saju/2027/"], ["우리 결혼하기 좋은 날 — 손 없는 날과 두 사람 사주로 고르는 택일", "/saju/wedding-day/"], ["결혼 가치관 맞춰보기 — 둘이 답하고 비교하는 테스트", "/values/"]],
  },
  "/saju/2027/": {
    h1: "2027 신년운세 · 결혼운 · 연애운",
    lead: ["2027년은 붉은 양의 해, 정미년(丁未年)이에요. 생년월일을 넣으면 그해의 기운이 내 사주와 어떻게 만나는지 보고, 2027년이 나에게 어떤 해인지 한마디로 알려 드려요.", "연애·결혼운을 중심으로 재물운, 일·직장운, 가족운, 건강운을 별점으로 보여 드리고, 1월부터 12월까지 달마다 결혼운이 어떤지, 인연이 깊어지는 달과 조심할 달, 상견례나 프러포즈, 예식장 알아보기처럼 결혼 준비를 하기 좋은 달까지 한 장의 달력으로 정리해 드려요."],
    steps: ["성별과 생년월일, 태어난 시각을 넣어요. 결혼 사주에서 넣은 정보가 있으면 자동으로 불러와요.", "2027년이 나에게 어떤 해인지, 분야별 운세 별점, 달마다 보는 결혼운이 나와요.", "인연이 깊어지는 달과 조심할 달, 2027 결혼 준비 달력을 보고 한 해 계획을 세워 보세요. 화면에 없는 상세 풀이는 원하는 사람만 메일로 받아 볼 수 있어요."],
    how: ["2027년의 하늘 기운은 불(丁)이에요. 나를 뜻하는 글자(일간)와 불의 관계가 같은 기운인지, 내가 낳는 기운인지, 내가 이기는 기운인지, 나를 이기는 기운인지, 나를 낳는 기운인지에 따라 한 해의 성격이 정해져요.", "여성은 나를 이기는 기운(관)을, 남성은 내가 이기는 기운(재물)을 배우자 별로 봐요. 2027년의 기운이 이 배우자 별에 해당하면 '결혼 기운이 들어오는 해'로 나와요.", "2027년의 땅 기운인 양(未)이 내 배우자 자리와 합을 이루는지, 부딪히는지(충)도 함께 봐요. 달마다 운세는 1일이 아니라 입춘, 경칩 같은 절기를 기준으로 바뀌는 사주의 달로 계산해요."],
    typesTitle: "2027년, 이런 해로 나올 수 있어요",
    types: [["사람이 모이는 해", "새로운 사람을 만날 기회가 많은 해예요. 소개로 인연이 닿기 쉬워요."], ["매력이 빛나는 해", "마음을 표현하기 쉬운 해예요. 고백이나 프러포즈처럼 마음을 말로 꺼내기 좋아요."], ["결혼 기운이 들어오는 해", "배우자를 뜻하는 기운이 들어와서, 새 인연이 생기거나 결혼 이야기가 오가기 좋은 해예요."], ["현실 준비가 잘 풀리는 해 · 책임과 결심의 해", "예산이나 신혼집 같은 현실 준비, 또는 진지한 결심이 잘 풀리는 해예요. 성별과 사주에 따라 둘 중 하나로 나와요."], ["든든한 도움이 따르는 해", "가족과 어른의 도움이 따르는 해예요. 양가 인사나 상견례가 잘 풀리기 좋아요."]],
    faq: [["사주의 달은 1일부터 시작하나요?", "아니요. 사주의 달은 입춘, 경칩 같은 절기에 바뀌어서, 달마다 시작하는 날이 5일 무렵이에요. 그래서 2027년 1월 운세는 2026년 소한부터 시작해요."], ["입력한 생년월일은 저장되나요?", "운세 계산은 이 기기 안에서만 해요. 상세 풀이 메일을 신청할 때만 동의를 받고, 풀이를 보내는 데 필요한 정보를 메일 주소와 함께 보내요."], ["결과대로 결혼 날짜를 정해야 하나요?", "아니에요. 달마다 좋은 일은 한 해 계획을 세울 때 참고로만 봐 주세요. 실제 날짜는 '우리 결혼하기 좋은 날'에서 두 사람 사주로 따로 골라 볼 수 있어요."]],
    note: "신년운세는 한 해의 흐름을 재미로 풀어 보는 전통 풀이예요. 중요한 결정은 두 사람의 마음과 상황을 먼저 보세요.",
    links: [["결혼 사주로 보는 배우자 — 내 사주에 맞는 배우자상", "/saju/"], ["커플 사주 궁합 — 두 사람 점수와 잘 맞는 점·안 맞는 점", "/saju/couple/"], ["우리 결혼하기 좋은 날 — 손 없는 날과 두 사람 사주로 고르는 택일", "/saju/wedding-day/"], ["2027년 결혼하기 좋은 날 — 달마다 주말·손 없는 날 정리", "/info/2027-wedding-days/"]],
  },
  "/saju/wedding-day/": {
    h1: "우리 결혼하기 좋은 날 (결혼 택일)",
    lead: ["예식장을 알아보기 전에 '언제쯤, 무슨 요일에' 하고 싶은지만 정해 두면, 그 안에서 두 사람에게 좋은 날을 골라 드리는 결혼 택일이에요.", "예부터 혼례 날로 많이 고른 손 없는 날, 두 사람의 사주와 잘 어울리는 날을 함께 따져 날마다 점수를 매기고, 가장 좋은 날 10개와 달마다 좋은 날 3개, 후보에서 뺀 날과 그 이유까지 보여 드려요."],
    steps: ["두 사람의 생년월일과 태어난 시각을 넣어요. 커플 사주 궁합에서 넣은 정보가 있으면 자동으로 불러와요.", "결혼하고 싶은 해와 시작 달, 끝 달을 고르고, 토요일, 일요일, 공휴일, 평일 가운데 원하는 요일을 체크해요.", "가장 좋은 날과 추천 날짜 10개, 달마다 좋은 날, 뺀 날의 수와 이유가 나와요. 마음에 드는 날을 누르면 그날까지 남은 날(D-day)도 볼 수 있어요."],
    how: ["고른 기간과 요일에 해당하는 날을 하나씩 50점에서 시작해 점수를 매겨요. 손 없는 날(음력 끝자리가 9나 0인 날)이면 가장 크게 더해요.", "그날의 기운(일진)이 두 사람 각자의 배우자 자리와 합이면 더하고, 삼합이면 조금 더해요. 띠와 합이어도 더해요. 원진이면 점수를 조금 빼고, 음력 5·14·23일(월기일)도 큰일을 피하던 날이라 점수를 낮춰요.", "두 사람 가운데 한 사람이라도 띠나 배우자 자리와 정면으로 부딪히는(충) 날, 하객이 오기 어려운 설·추석 연휴는 아예 후보에서 빼요.", "점수가 80점 이상이면 하트 셋, 65점 이상이면 하트 둘로 표시하고, 점수가 같으면 더 빠른 날을 앞에 둬요."],
    typesTitle: "결과에서 볼 수 있는 것",
    types: [["추천 날짜 10개", "점수가 높은 순서로 날짜, 음력, 그날의 일진과 왜 좋은지, 조금 아쉬운 점을 함께 보여 드려요."], ["달마다 좋은 날", "고른 기간의 달마다 가장 좋은 날 3개를 날짜 순서로 보여 드려요. 손 없는 날에는 표시가 붙어요."], ["이런 날은 뺐어요", "고른 요일 전체 가운데 두 사람과 부딪혀서 뺀 날, 명절 연휴라 뺀 날이 며칠인지 알려 드려요."]],
    use: ["예식장 투어를 가기 전에 추천 날짜 서너 개를 적어 가세요. 원하는 날이 이미 찼을 때 바로 다른 후보를 물어볼 수 있어서 상담이 빨라져요.", "양가 부모님이 날짜를 중요하게 여기신다면, 손 없는 날인지와 두 사람 사주와 어울리는 이유를 함께 보여 드리면 이야기를 꺼내기 쉬워요.", "인기 있는 봄·가을 토요일은 빨리 차요. 원하는 달의 좋은 날이 토요일에 없다면 일요일이나 공휴일까지 체크해서 다시 보면 후보가 늘어나요.", "날짜를 정했다면 결혼 D-day와 결혼 준비 체크리스트로 그날까지 할 일을 시기별로 나눠 보세요."],
    faq: [["손 없는 날이 뭔가요?", "'손'은 날짜에 따라 방향을 옮겨 다니며 사람의 일을 방해한다고 믿었던 귀신이에요. 음력 끝자리가 9와 0인 날에는 손이 없다고 해서 예부터 이사와 혼례 날로 많이 골랐어요."], ["대체공휴일도 계산하나요?", "네. 대체공휴일은 법에 정한 규칙으로 계산해 공휴일에 넣고, 사흘 넘게 쉬는 연휴에 든 날에는 '연휴' 표시를 붙여요. 정부가 그때그때 정하는 임시공휴일은 들어 있지 않으니, 공휴일을 고를 때는 달력으로 한 번 더 확인해 주세요."], ["한 사람 생년월일만 넣어도 되나요?", "택일은 두 사람 모두와 부딪히지 않는 날을 고르는 방식이라 두 사람의 생년월일이 필요해요. 태어난 시각은 몰라도 괜찮아요."], ["추천 날짜에 꼭 맞춰야 하나요?", "택일은 전통 풀이를 바탕으로 한 참고용이에요. 예식장 일정과 가족, 하객의 사정이 더 중요할 수 있어서, 후보 몇 개를 들고 예식장과 상의해 보세요."]],
  },
};
function guideHtml(path) {
  const g = GUIDES[path];
  if (!g) return "";
  const li = (a) => a.map((t) => `<li>${esc(t)}</li>`).join("");
  const paras = (a) => [].concat(a).map((t) => `<p>${esc(t)}</p>`).join("");
  const types = g.types ? `<h2>${esc(g.typesTitle || "나올 수 있는 결과")}</h2><div class="tg-types">${g.types.map(([n, d]) => `<div class="tg-card"><b>${esc(n)}</b><p>${esc(d)}</p></div>`).join("")}</div>` : "";
  const basis = g.basis ? `<h2>${esc(g.basisTitle || "이렇게 계산해요")}</h2><div class="tg-basis"><ul>${li(g.basis)}</ul></div>` : "";
  const faq = g.faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("");
  const links = g.links ? `<h2>이어서 보면 좋은 테스트·글</h2><ul>${g.links.map(([t, u]) => `<li><a href="${u}">${esc(t)}</a></li>`).join("")}</ul>` : "";
  /* 자주 묻는 질문을 검색엔진이 알아보게 구조화 데이터로도 넣어요 (화면에 보이는 글과 같아요) */
  const faqLd = JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: g.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }).replace(/</g, "\\u003c");
  return `<section class="test-guide" data-for="${path}"><style>.test-guide{max-width:760px;margin:8px auto 0;padding:14px var(--gutter,20px) 6px;border-top:3px dashed var(--line);line-height:1.75}.test-guide summary{display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;list-style:none;padding:12px 18px;border:1.5px solid var(--line);border-radius:999px;background:var(--card-bg,#fffaf2);font-weight:700;color:var(--ink,#3a2430)}.test-guide summary::-webkit-details-marker{display:none}.test-guide summary::after{content:"펼치기 ▾";font-size:.85rem;font-weight:400;color:var(--ink-soft,#6e5660)}.test-guide details[open] summary::after{content:"접기 ▴"}.test-guide .tg-body{padding:14px 2px 0}.test-guide h1{font-family:var(--display);font-size:clamp(1.5rem,3.6vw,2rem);line-height:1.3;margin:6px 0 10px}.test-guide h2{font-size:1.15rem;margin:26px 0 8px}.test-guide h3{font-size:1rem;margin:16px 0 4px}.test-guide p,.test-guide li,.test-guide dd{color:var(--ink,#4a3a3e)}.test-guide ol,.test-guide ul{padding-left:1.3em;margin:0}.test-guide li+li{margin-top:4px}.test-guide .tg-types{display:grid;grid-template-columns:1fr 1fr;gap:10px}.test-guide .tg-card{min-width:0;border:1px solid var(--line);border-radius:16px;padding:12px;background:var(--card-bg,#fffaf2)}.test-guide .tg-card b{color:var(--accent,#a3265c)}.test-guide .tg-card p{margin:4px 0 0;font-size:.92rem;line-height:1.55}.test-guide .tg-basis{border:1px solid var(--line);border-radius:16px;padding:12px 14px;background:var(--card-bg,#fffaf2)}.test-guide .tg-note{font-size:.9rem;color:var(--ink-soft,#6e5660);margin-top:22px}</style><details open><summary>이 테스트는요</summary><div class="tg-body"><h1>${esc(g.h1)}</h1>${paras(g.lead)}${basis}<h2>이렇게 해요</h2><ol>${li(g.steps)}</ol><h2>결과는 이렇게 정해져요</h2><ul>${li(g.how)}</ul>${types}${g.use ? `<h2>결과를 이렇게 써 보세요</h2><ul>${li(g.use)}</ul>` : ""}${links}<h2>자주 묻는 질문</h2>${faq}${g.note ? `<p class="tg-note">${esc(g.note)}</p>` : ""}</div></details><script type="application/ld+json">${faqLd}</script></section>`;
}
function ogBlock(origin, path, pg) {
  return `<!--og-->
<meta name="description" content="${esc(pg.desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="웨딩 프로젝트">
<meta property="og:title" content="${esc(pg.title)}">
<meta property="og:description" content="${esc(pg.desc)}">
<meta property="og:image" content="${origin}${pg.image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${origin}${path}">
<link rel="canonical" href="${origin}${path}">
<meta name="twitter:card" content="summary_large_image">
<!--/og-->`;
}
/* ───────── 다국어 (영어 · 일본어 · 중국어 간체/번체) ─────────
   /en/…, /ja/…, /zh-hans/…, /zh-hant/… 주소는 같은 파일을 보내되, 언어를 넣고(window.WP_LANG) 제목·설명을 바꿔요.
   I18N_META 에 있는 주소만 언어판이 있어요. 없는 주소로 오면 한국어 주소로 보내요. */
const LANG_SLUGS = { en: "en", ja: "ja", "zh-hans": "zh-Hans", "zh-hant": "zh-Hant" };
const SITE_NAME = { ko: "웨딩 프로젝트", en: "Wedding Project", ja: "Wedding Project", "zh-Hans": "Wedding Project", "zh-Hant": "Wedding Project" };
const I18N_META = {
  en: {
    "/": ["Wedding Project | Fun Korean wedding tests for couples", "Korean-style wedding tests for couples: Saju (Korean Four Pillars) marriage reading, couple compatibility, a 2027 love forecast and a lucky wedding-date finder."],
    "/saju/": ["Your Saju marriage reading: what kind of spouse suits you? | Wedding Project", "Enter your birth date to read your marriage personality from Saju, the Korean Four Pillars of Destiny: your ideal spouse, best and worst zodiac matches, and lucky years for love."],
    "/saju/couple/": ["Saju couple compatibility test | Wedding Project", "Check your couple compatibility the Korean way. Based on both birth dates, Saju shows where you click and where you clash, honestly."],
    "/saju/2027/": ["2027 love & marriage forecast (Year of the Red Sheep) | Wedding Project", "Your 2027 love and marriage luck by Korean Saju: the year's theme, month-by-month forecast, and the best months to propose or meet the parents."],
    "/saju/wedding-day/": ["Find a lucky wedding date (Korean taegil) | Wedding Project", "Pick a wedding date the Korean way: 'Son-eomneun-nal' (spirit-free days), days that match both of your Saju, and weekends — all in one list."]
  },
  ja: {
    "/": ["Wedding Project｜カップルで楽しむ韓国式・結婚テスト", "韓国式の四柱推命（サジュ）で見る結婚運、カップル相性、2027年の恋愛・結婚運、結婚式の吉日選びまで。カップルで楽しめる結婚テスト。"],
    "/saju/": ["四柱推命でわかる結婚運と運命の相手｜Wedding Project", "生年月日から韓国式の四柱推命（サジュ）であなたの結婚スタイル、相性のいい干支・合わない干支、ご縁が深まる年、理想のパートナー像を占います。"],
    "/saju/couple/": ["四柱推命カップル相性診断｜Wedding Project", "ふたりの生年月日から韓国式の四柱推命で相性を診断。合うところも合わないところも正直にお伝えします。"],
    "/saju/2027/": ["2027年の結婚運・恋愛運（丁未年）｜Wedding Project", "韓国式の四柱推命で見る2027年の結婚運。一年の流れ、月ごとの運勢、プロポーズや両家顔合わせにいい月をお伝えします。"],
    "/saju/wedding-day/": ["結婚式の吉日選び（韓国式テギル）｜Wedding Project", "韓国で結婚式の日取りに選ばれる「ソン・オムヌン・ナル（悪霊のいない日）」と、ふたりの四柱推命に合う日を一緒に調べて候補日を選びます。"]
  },
  "zh-Hans": {
    "/": ["Wedding Project｜情侣一起玩的韩式结婚测试", "用韩式四柱八字（Saju）看婚姻运、情侣合婚、2027年恋爱婚姻运，还能挑选结婚吉日。情侣一起玩的结婚测试。"],
    "/saju/": ["四柱八字看婚姻运与理想另一半｜Wedding Project", "输入生日，用韩式四柱八字（Saju）看你的婚恋性格、合与不合的生肖、姻缘深厚的年份，以及适合你的另一半。"],
    "/saju/couple/": ["四柱八字情侣合婚测试｜Wedding Project", "根据两人的生日，用韩式四柱八字看合婚结果。合得来的地方和合不来的地方都会坦白告诉你。"],
    "/saju/2027/": ["2027年婚姻运·恋爱运（丁未年）｜Wedding Project", "用韩式四柱八字看2027年的婚恋运势：全年主题、每月运势，以及适合求婚、见家长的月份。"],
    "/saju/wedding-day/": ["挑选结婚吉日（韩式择日）｜Wedding Project", "按韩国传统挑选婚期：「无鬼日（손 없는 날）」、与两人八字相合的日子、周末，一次列出候选日期。"]
  },
  "zh-Hant": {
    "/": ["Wedding Project｜情侶一起玩的韓式結婚測驗", "用韓式四柱八字（Saju）看婚姻運、情侶合婚、2027年戀愛婚姻運，還能挑選結婚吉日。情侶一起玩的結婚測驗。"],
    "/saju/": ["四柱八字看婚姻運與理想另一半｜Wedding Project", "輸入生日，用韓式四柱八字（Saju）看你的婚戀性格、合與不合的生肖、姻緣深厚的年份，以及適合你的另一半。"],
    "/saju/couple/": ["四柱八字情侶合婚測驗｜Wedding Project", "根據兩人的生日，用韓式四柱八字看合婚結果。合得來的地方和合不來的地方都會坦白告訴你。"],
    "/saju/2027/": ["2027年婚姻運·戀愛運（丁未年）｜Wedding Project", "用韓式四柱八字看2027年的婚戀運勢：全年主題、每月運勢，以及適合求婚、見家長的月份。"],
    "/saju/wedding-day/": ["挑選結婚吉日（韓式擇日）｜Wedding Project", "按韓國傳統挑選婚期：「無鬼日（손 없는 날）」、與兩人八字相合的日子、週末，一次列出候選日期。"]
  }
};
/* 번역이 끝난 주소만 언어판을 열어요 (i18n/i18n.js 의 pages 와 같게) */
/* 외국어 가이드 글 (한국어판 없이 4개 언어만 있어요) */
/* 언어별로 미리 만든 페이지 (소개·개인정보처리방침·이용 규칙·문의) */
const INTL_STATIC = ["/about/", "/privacy/", "/terms/", "/contact/"];
const INTL_GUIDES = ["what-is-saju", "korean-wedding-gift-money", "son-eomneun-nal"];
/* 언어판 공유 그림: /og/<키>-<언어>.png */
const OG_KEY = { "/": "home", "/saju/": "saju", "/saju/couple/": "saju-couple", "/saju/2027/": "saju-2027", "/saju/wedding-day/": "saju-day" };
const I18N_PATHS = ["/", "/saju/", "/saju/couple/", "/saju/2027/", "/saju/wedding-day/"];
/* 예전 외국어 주소 → 한국어 주소 */
const GUIDE_TO_KO = { "what-is-saju": "/saju/", "korean-wedding-gift-money": "/info/gift-money/", "son-eomneun-nal": "/saju/wedding-day/" };
function koPathFor(rest) {
  const r = rest.endsWith("/") ? rest : rest + "/";
  const g = r.match(/^\/guide\/([^/]+)\/$/);
  if (g) return GUIDE_TO_KO[g[1]] || "/";
  if (I18N_PATHS.indexOf(r) > -1 || INTL_STATIC.indexOf(r) > -1) return r;
  return "/";
}
/* 같은 내용의 다른 언어 주소를 검색엔진에 알려요 — 외국어판을 접어서 지금은 아무것도 넣지 않아요 */
function hreflang(origin, path) {
  return "";
  if (I18N_PATHS.indexOf(path) < 0) return "";
  const l = [`<link rel="alternate" hreflang="ko" href="${origin}${path}">`];
  for (const sl in LANG_SLUGS) l.push(`<link rel="alternate" hreflang="${LANG_SLUGS[sl]}" href="${origin}/${sl}${path}">`);
  l.push(`<link rel="alternate" hreflang="x-default" href="${origin}${path}">`);
  return l.join("\n");
}
const withAlt = (page, origin, path) => page.replace("<!--/og-->", hreflang(origin, path) + "\n<!--/og-->");
/* 언어판: 언어 표시, 한국어 전용 영역 빼기, 제목·설명 바꾸기 */
function intlize(page, origin, slug, path) {
  const lang = LANG_SLUGS[slug], m = I18N_META[lang][path], url = `${origin}/${slug}${path}`;
  page = page.replace(/<!--ko-only-->[\s\S]*?<!--\/ko-only-->/g, "")
    .replace('<html lang="ko">', `<html lang="${lang}">`)
    .replace("<head>", `<head>\n<script>window.WP_LANG=${JSON.stringify(lang)}</script>`)
    .replace(/(<meta property="og:site_name" content=")[^"]*/, `$1${SITE_NAME[lang]}`)
    .replace(/(<meta property="og:image" content=")[^"]*/, `$1${origin}/og/${OG_KEY[path] || "home"}-${slug}.png`);
  page = setMeta(page, m[0], m[1], url);
  return page.replace("<!--/og-->", `<meta property="og:locale" content="${lang.replace("-", "_")}">\n<!--/og-->`);
}
async function intlPage(request, env, url, slug, rest) {
  const lang = LANG_SLUGS[slug];
  /* 외국어 가이드 글: 언어별로 미리 만든 페이지(/<언어>/guide/<글>/index.html)를 그대로 보내요 */
  if (rest.startsWith("/guide/") || INTL_STATIC.indexOf(rest) > -1) return env.ASSETS.fetch(request);
  if (I18N_PATHS.indexOf(rest) < 0 || !I18N_META[lang][rest]) return Response.redirect(url.origin + rest + url.search, 302);
  let page;
  if (rest === "/") {
    const res = await env.ASSETS.fetch(new Request(url.origin + "/"));
    if (!res.ok) return res;
    page = await res.text();
  } else {
    const r = await testPage(request, env, new URL(url.origin + rest + url.search), lang);
    if (!r || !r.ok) return r || env.ASSETS.fetch(request);
    page = await r.text();
  }
  page = withAlt(intlize(page, url.origin, slug, rest), url.origin, rest);
  return htmlRes(page);
}

async function testPage(request, env, url, lang) {
  const path = url.pathname.endsWith("/") ? url.pathname : url.pathname + "/";
  const pg = PAGES[path];
  if (!pg || url.searchParams.has("embed") || request.method !== "GET") return null;
  if (url.pathname !== path) return Response.redirect(url.origin + path + url.search, 301);
  const res = await env.ASSETS.fetch(new Request(url.origin + "/"));
  if (!res.ok) return res;
  let page = await res.text();
  const a = page.indexOf("<!--og-->"), b = page.indexOf("<!--/og-->");
  if (a > -1 && b > a) page = page.slice(0, a) + ogBlock(url.origin, path, pg) + page.slice(b + "<!--/og-->".length);
  page = page.replace(/<title>[^<]*<\/title>/, `<title>${esc(pg.title)}</title>`);
  /* 테스트 주소에서는 홈 화면 내용을 빼서 보내요 (숨긴 텍스트·중복 콘텐츠가 되지 않게). 테스트 화면을 바로 보이게 하고 테스트 틀도 미리 채워요. */
  const h1 = page.indexOf("<!--home-->"), h2 = page.indexOf("<!--/home-->");
  if (h1 > -1 && h2 > h1) page = page.slice(0, h1) + '<main id="view-home" hidden></main>' + page.slice(h2 + "<!--/home-->".length);
  page = page.replace('<body class="is-home">', '<body class="playing">')
    .replace('<main id="view-test" class="test" hidden>', '<main id="view-test" class="test">')
    .replace('<iframe class="test-frame" id="test-frame" title="테스트" scrolling="no"></iframe>', `<iframe class="test-frame" id="test-frame" title="${esc(pg.title.split(" | ")[0])}" scrolling="no"${frameVars(path)} src="${path}?embed=1${lang ? "&amp;lang=" + lang : ""}" data-preloaded="${pg.id}"></iframe>${lang ? "" : guideHtml(path)}`);
  if (!lang) page = withAlt(page, url.origin, path);
  return new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" } });
}

/* ───────── 검색엔진용 미리 그린 HTML ─────────
   메인(/)의 인기 질문과 질문방(/qna/, /qna/?id=번호)은 원래 자바스크립트로 불러와요.
   자바스크립트를 실행하지 않는 크롤러도 내용을 볼 수 있게, 서버에서 같은 내용을 HTML로 먼저 넣어 보내요. 화면에서는 자바스크립트가 다시 그려요. */
const ymd = (ts) => { const d = new Date(ts + 9 * 3600 * 1000); return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`; };
const para = (t) => esc(t).replace(/\r?\n/g, "<br>");
/* 운영자 글은 주소를 링크로 바꿔요 (화면 스크립트의 WPQna.linkText 와 같은 규칙) */
const URL_RE = /(https?:\/\/[^\s<>"']+|(?:www\.)?wedding-project\.com(?:\/[^\s<>"']*)?)/g;
function paraLinks(t) {
  t = String(t || ""); let out = "", last = 0;
  t.replace(URL_RE, (m, _g, i) => {
    const url = m.replace(/[.,!?)\]}'"…。、]+$/, ""), tail = m.slice(url.length);
    let u; try { u = new URL(/^https?:/i.test(url) ? url : "https://" + url); } catch (e) { return m; }
    if (u.protocol !== "https:" && u.protocol !== "http:") return m;
    const own = /(^|\.)wedding-project\.com$/i.test(u.hostname);
    const href = own ? u.pathname + u.search + u.hash : u.href;
    out += para(t.slice(last, i)) + `<a class="qn-link" href="${esc(href)}"${own ? "" : ' target="_blank" rel="noopener nofollow"'}>${esc(url)}</a>` + para(tail);
    last = i + m.length; return m;
  });
  return out + para(t.slice(last));
}
function ssrItem(q) {
  const ex = q.title && q.body && q.body.indexOf(q.title) !== 0 ? `<p class="qn-excerpt">${esc(clip(q.body.replace(/\s+/g, " "), 120))}</p>` : "";
  return `<li class="qn-item${q.is_notice ? " is-notice" : ""}"><a href="/qna/?id=${q.id}"><p class="qn-q">${q.is_notice ? '<span class="qn-badge">공지</span> ' : '<span class="qn-mark">Q.</span> '}${q.is_admin ? '<span class="qn-badge qn-admin">운영자 질문</span> ' : ""}<span class="qn-text">${esc(q.title || q.body)}</span></p>${ex}<p class="qn-meta">${q.is_notice || q.is_admin ? "운영자" : "익명 질문자"}<span>의견 ${q.comment_count || 0}개</span><span>조회 ${q.views || 0}</span><span>${ymd(q.created_at)}</span></p></a></li>`;
}
const between = (page, name, html) => page.replace(new RegExp(`<!--ssr:${name}-->[\\s\\S]*?<!--/ssr:${name}-->`), `<!--ssr:${name}-->${html}<!--/ssr:${name}-->`);
const htmlRes = (page, extraHeaders) => new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", ...SEC_HTML, ...(extraHeaders || {}) } });
function setMeta(page, title, desc, url) {
  return page
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${esc(url)}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${esc(url)}`);
}
/* Cloudflare Web Analytics 주소별 방문 수(2026.12.14 확인)를 10으로 나눈 값 */
const POP_SEED = { "saju-couple": 41, saju: 31, "saju-2027": 25, "saju-day": 17, values: 12, balance: 8, majinoseon: 7, mbti: 1 };
async function homePage(env, url, board) {
  const res = await env.ASSETS.fetch(new Request(url.origin + "/"));
  if (!res.ok) return res;
  let page = await res.text();
  try {
    /* 오늘의 대화 질문: 새로 고침할 때마다 서버에서 무작위로 골라 넣어요 (화면에서 다시 바꾸지 않아 밀림이 없어요) */
    const qr = await env.ASSETS.fetch(new Request(url.origin + "/talk/questions.json"));
    if (qr.ok) {
      const all = await qr.json();
      const i = Math.floor(Math.random() * all.length), x = all[i];
      if (x) {
        page = page.replace(/<!--pre:talkhead-->[\s\S]*?<!--\/pre:talkhead-->/, `<!--pre:talkhead--><a class="tk-topic" href="/talk/${esc(x.no)}/">${esc(x.icon)} ${esc(x.no)}. ${esc(x.title)}</a><!--/pre:talkhead-->`)
          .replace(/<!--pre:talkq-->[\s\S]*?<!--\/pre:talkq-->/, `<!--pre:talkq--><p class="tk-q" data-i="${i}">${esc(x.q)}</p><!--/pre:talkq-->`)
          .replace('<a class="tk-link" href="/talk/">', `<a class="tk-link" href="/talk/${esc(x.no)}/">`);
      }
    }
  } catch (e) {}
  /* 홈 슬라이드: 최근 30일 동안 많이 한 테스트부터 보여 줘요 */
  try {
    const pop = await board.popular(30);
    /* 세기 시작하기 전(2026.12.14까지) Cloudflare 방문 수로 만든 시작 점수. 실제 기록이 쌓이도록 30일에 걸쳐 0으로 줄어요 */
    const fade = Math.max(0, 1 - (Date.now() - Date.UTC(2026, 11, 14)) / (30 * 86400000));
    if (fade > 0) for (const [id, n] of Object.entries(POP_SEED)) pop[id] = (pop[id] || 0) + Math.round(n * fade);
    page = page.replace("</head>", `<script>window.WP_POP=${JSON.stringify(pop).replace(/</g, "\\u003c")};</script></head>`);
  } catch (e) {}
  try {
    const data = await board.listQuestions("popular", 3, 0);
    if (data.items.length) {
      page = between(page, "hot", data.items.map(ssrItem).join(""));
      page = page.replace('<p class="qn-empty" id="hot-empty">', '<p class="qn-empty" id="hot-empty" hidden>');
    }
  } catch (e) {}
  return htmlRes(withAlt(page, url.origin, "/"));
}
async function qnaPage(env, url, board) {
  const res = await env.ASSETS.fetch(new Request(url.origin + "/qna/"));
  if (!res.ok) return res;
  let page = await res.text();
  const id = Number(url.searchParams.get("id"));
  const noindex = (p) => p.replace("</head>", '<meta name="robots" content="noindex">\n</head>');
  /* 관리 링크 토큰이 주소에 있어 Referer로 새지 않게 해요 */
  if (url.searchParams.get("manage")) return htmlRes(noindex(page), { "referrer-policy": "no-referrer" });
  try {
    if (id) {
      const d = await board.getQuestion(id);
      /* 없거나 지워진 질문은 진짜 404로 보내요 (빈 페이지를 200으로 보내면 Search Console 이 "Soft 404" 로 잡아요) */
      if (!d) {
        page = page.replace('<main id="main" aria-live="polite"></main>', '<main id="main" aria-live="polite"><a class="back" href="./">← 질문 목록</a><article class="qn-card"><h1 class="qn-title">질문을 찾을 수 없어요</h1><p>삭제되었거나 주소가 잘못된 질문이에요.</p></article></main>');
        return new Response(noindex(page), { status: 404, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", ...SEC_HTML } });
      }
      const q = d.question;
      const comments = d.comments.map((c) => `<li class="qn-comment"><p class="qn-meta">${c.is_admin ? '<span class="qn-badge qn-admin">운영자</span>' : "익명"}<span>${ymd(c.created_at)}</span></p><p>${c.is_admin ? paraLinks(c.body) : para(c.body)}</p></li>`).join("");
      const body = `<a class="back" href="./">← 질문 목록</a><article class="qn-card q-detail"><p class="qn-meta">${esc(q.topic)}<span>${ymd(q.created_at)}</span><span>조회 ${q.views || 0}</span></p><h1 class="qn-title">${q.is_admin ? '<span class="qn-badge qn-admin">운영자 질문</span> ' : ""}${esc(q.title)}</h1><p>${q.is_admin || q.is_notice ? paraLinks(q.body) : para(q.body)}</p></article><section class="qn-card"><h2>의견 ${d.comments.length}개</h2>${comments ? `<ul class="qn-comments">${comments}</ul>` : "<p>아직 의견이 없어요. 첫 의견을 남겨 보세요.</p>"}</section><p><a href="/terms/">이용 규칙</a></p>`;
      page = page.replace('<main id="main" aria-live="polite"></main>', `<main id="main" aria-live="polite">${body}</main>`);
      page = setMeta(page, `${q.title} - 익명 질문방 | 웨딩 프로젝트`, clip(q.body.replace(/\s+/g, " "), 140), `${url.origin}/qna/?id=${q.id}`);
      if (!qnaIndexable(d)) page = noindex(page);
    } else {
      const data = await board.listQuestions("latest", 20, 0);
      const list = [...(data.notices || []), ...data.items].map(ssrItem).join("");
      /* 화면의 자바스크립트가 그리는 모양과 똑같이 맞춰야 다시 그릴 때 화면이 밀리지 않아요 (qna/index.html 의 listView) */
      const notices = (data.notices || []).map(ssrItem).join(""), items = data.items.slice(0, 10).map(ssrItem).join("");
      const body = `<header class="qn-head" style="margin:0 0 4px"><h1>💌 익명 질문방</h1><span class="qn-chip">커뮤니티</span></header><p class="qn-desc">결혼을 준비하며 생긴 고민, 궁금증, 다른 사람들의 생각이 궁금한 이야기를 나눠보세요.</p><section><ul class="qn-list" id="notices" style="margin:0">${notices}</ul><div class="tabs" role="group" aria-label="정렬"><button type="button" data-sort="latest" aria-pressed="true">최신 질문</button><button type="button" data-sort="popular" aria-pressed="false">인기 질문</button></div><div class="qn-card" style="padding-top:8px;padding-bottom:8px"><ul class="qn-list" id="list" style="margin:0">${items}</ul><p class="qn-empty" id="empty" hidden style="margin:12px 0"></p></div><button type="button" class="more" id="more"${data.total > 10 ? "" : " hidden"}>더 보기</button></section><section class="qn-card" id="ask-area" style="margin-top:28px"><div class="qn-head"><h3>✏️ 익명으로 질문하기</h3></div><p class="qn-desc">닉네임이나 회원가입 없이 궁금한 점을 남겨 보세요. 다른 방문자들이 의견을 나눠 줄 거예요. <a href="/terms/">이용 규칙</a></p><button type="button" class="qn-btn qn-wide" id="open" aria-expanded="false" aria-controls="ask">익명으로 질문하기</button><div id="ask" hidden></div></section>`;
      page = page.replace('<main id="main" aria-live="polite"></main>', `<main id="main" aria-live="polite">${body}</main>`);
    }
  } catch (e) {}
  return htmlRes(page);
}
const SITE_PAGES = ["/", "/games/", "/info/", "/info/order/", "/info/dday/", "/info/budget/", "/info/checklist/", "/info/checklist-6months/", "/info/2027-wedding-days/", "/info/ceremony/", "/info/invitation-timing/", "/info/guests/", "/info/sdm/", "/info/fair/", "/info/first-visit/", "/info/meeting/", "/info/meeting-gift/", "/info/parents-allowance/", "/info/health-check/", "/info/home/", "/info/money/", "/info/gift-money/", "/info/gift-envelope/", "/info/gift-absent/", "/info/meal-cost/", "/info/gift-thanks/", "/info/invitation/", "/info/invitation-paper/", "/info/invitation-mobile/", "/info/invitation-message/", "/info/honeymoon/", "/info/registration/", "/info/wedding-time/", "/info/wedding-hall/", "/info/snap/", "/info/studio-shooting/", "/info/yemul-yedan/", "/info/wedding-day-items/", "/info/wedding-roles/", "/info/pyebaek/", "/info/honsu/", "/info/conflict/", "/info/burnout/", "/info/parents-gift/", "/info/holiday/", "/info/thanks-message/", "/info/speech/", "/info/newlywed-support/", "/info/local-marriage-gift/", "/info/special-supply/", "/info/newlywed-loan/", "/info/contract-cancel/", "/info/year-end-tax/", "/info/small-wedding/", "/info/hall-tour-questions/", "/info/hall-extra-cost/", "/info/wedding-song/", "/talk/",
  "/talk/01/", "/talk/02/", "/talk/03/", "/talk/04/", "/talk/05/", "/talk/06/", "/talk/07/", "/talk/08/", "/talk/09/", "/talk/10/", "/talk/q/secrets/", "/talk/q/my-space/", "/talk/q/non-negotiable/", "/saju/", "/saju/couple/", "/saju/2027/", "/gift-money-test/", "/attachment/", "/qna/", "/about/", "/privacy/", "/terms/", "/contact/"];
/* 질문방 글은 의견이 이만큼 모여야 검색에 내보내요 (짧은 글이 많으면 사이트 전체가 얇게 보여요) */
const QNA_INDEX_MIN = 2;
/* 의견 수와 함께, 질문과 의견을 합친 글자 수(공백 빼고)도 이만큼 넘어야 검색에 내보내요.
   질문 한두 줄에 짧은 의견 두 개면 400자 안팎이라 얇은 페이지로 보여요. 이야기가 충분히 쌓이면 저절로 다시 들어가요. */
const QNA_INDEX_CHARS = 1500;
const qnaChars = (d) => [d.question.title, d.question.body].concat(d.comments.map((c) => c.body)).join("").replace(/\s+/g, "").length;
const qnaIndexable = (d) => d.comments.length >= QNA_INDEX_MIN && qnaChars(d) >= QNA_INDEX_CHARS;
async function sitemap(url, board) {
  let qs = [];
  try { qs = (await board.listQuestions("latest", 500, 0)).items; } catch (e) {}
  /* 의견 수로 먼저 거르고, 남은 글만 열어 글자 수까지 확인해요 (질문 페이지의 noindex 기준과 같아요) */
  const cand = qs.filter((q) => (q.comment_count || 0) >= QNA_INDEX_MIN).slice(0, 100);
  const keep = new Set();
  await Promise.all(cand.map(async (q) => { try { const d = await board.getQuestion(q.id); if (d && qnaIndexable(d)) keep.add(q.id); } catch (e) {} }));
  /* 언어판이 있는 주소는 서로를 대체 언어로 알려 줘요 (구글이 나라·언어에 맞는 주소를 보여 줘요) */
  const alts = (path) => I18N_PATHS.indexOf(path) < 0 ? "" : [`<xhtml:link rel="alternate" hreflang="ko" href="${url.origin}${path}"/>`].concat(Object.keys(LANG_SLUGS).map((sl) => `<xhtml:link rel="alternate" hreflang="${LANG_SLUGS[sl]}" href="${url.origin}/${sl}${path}"/>`), [`<xhtml:link rel="alternate" hreflang="x-default" href="${url.origin}${path}"/>`]).join("");
  const u = (loc, last, alt) => `<url><loc>${url.origin}${loc}</loc>${last ? `<lastmod>${new Date(last).toISOString().slice(0, 10)}</lastmod>` : ""}${alt || ""}</url>`;
  /* 글마다 실제로 고친 날짜를 넣어요. 질문방 목록은 새 질문이 올라온 날도 함께 봐요 */
  const newestQ = qs.reduce((a, q) => Math.max(a, new Date(q.created_at).getTime() || 0), 0);
  const lastmodOf = (p) => {
    const d = SITEMAP_LASTMOD[p] ? new Date(SITEMAP_LASTMOD[p]).getTime() : 0;
    return p === "/qna/" ? Math.max(d, newestQ) : d;
  };
  const intl = []; /* 외국어판을 접어서 비워 둬요 */
  if (false)
  for (const sl in LANG_SLUGS) for (const p of I18N_PATHS) intl.push(u(`/${sl}${p}`, 0, alts(p)));
  const galts = (g) => Object.keys(LANG_SLUGS).map((sl) => `<xhtml:link rel="alternate" hreflang="${LANG_SLUGS[sl]}" href="${url.origin}/${sl}/guide/${g}/"/>`).join("") + `<xhtml:link rel="alternate" hreflang="x-default" href="${url.origin}/en/guide/${g}/"/>`;
  if (false) for (const sl in LANG_SLUGS) for (const g of INTL_GUIDES) intl.push(u(`/${sl}/guide/${g}/`, 0, galts(g)));
  const salts = (p) => [`<xhtml:link rel="alternate" hreflang="ko" href="${url.origin}${p}"/>`].concat(Object.keys(LANG_SLUGS).map((sl) => `<xhtml:link rel="alternate" hreflang="${LANG_SLUGS[sl]}" href="${url.origin}/${sl}${p}"/>`)).join("");
  if (false) for (const sl in LANG_SLUGS) for (const p of INTL_STATIC) intl.push(u(`/${sl}${p}`, 0, salts(p)));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${SITE_PAGES.map((p) => u(p, lastmodOf(p))).join("\n")}\n${intl.join("\n")}\n${qs.filter((q) => keep.has(q.id)).map((q) => u(`/qna/?id=${q.id}`.replace("&", "&amp;"), q.created_at)).join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
}
const robots = (url) => new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${url.origin}/sitemap.xml\n`, { headers: { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" } });
/* 애드센스 승인 후: Cloudflare 변수 ADSENSE_PUB_ID 에 "pub-1234567890123456" 형식으로 넣으면 /ads.txt 가 자동으로 생겨요 */
const adsTxt = (env) => {
  const id = String(env.ADSENSE_PUB_ID || "").trim().replace(/^ca-/, "");
  if (!/^pub-\d{10,20}$/.test(id)) return new Response("ads.txt not configured\n", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" } });
  return new Response(`google.com, ${id}, DIRECT, f08c47fec0942fa0\n`, { headers: { "content-type": "text/plain; charset=utf-8", "x-content-type-options": "nosniff" } });
};

/* ───────── 대표 주소 ─────────
   www.wedding-project.com 과 예전 주소(wedding-project.softloomon.workers.dev)로 들어오면 wedding-project.com 으로 보내요 (301).
   검색엔진이 같은 내용을 여러 주소의 중복 사이트로 보지 않게 하려는 거예요.
   미리보기 주소(…-wedding-project.softloomon.workers.dev)와 POST 요청은 그대로 둬요. */
const MAIN_HOST = "wedding-project.com";
const REDIRECT_HOSTS = new Set(["www.wedding-project.com", "wedding-project.softloomon.workers.dev"]);

/* 주소 구조를 바꾸기 전 옛 주소예요. 구글이 아직 이 주소들로 노출을 주고 있어서
   (2027-01-02 분석: 최근 28일 노출 542 중 462가 아래 네 주소) 404로 두지 않고
   지금 같은 내용의 주소로 301로 보내요. 끝 슬래시가 있든 없든, index.html이 붙든 같게 봐요. */
const OLD_PATH_REDIRECTS = {
  "/tools": "/gift-money-test/",
  "/tools/gift-money-calculator": "/gift-money-test/",
  "/gift-money-calculator": "/gift-money-test/",
  "/info/gift-money-calculator": "/gift-money-test/",
  "/info/congratulatory-money": "/info/gift-money/",
  "/gift-money": "/info/gift-money/",
  "/checklist": "/info/checklist/",
  "/info/wedding-preparation-cost": "/info/budget/",
  "/info/wedding-shooting": "/info/studio-shooting/",
  "/info/aisle-wedding-hall": "/info/wedding-hall/",
  "/info/aisle": "/info/wedding-hall/",
  "/info/wedding-hall-contract": "/info/wedding-hall/",
  "/guide/listen-to-music": "/info/wedding-song/",
};

const PAIR_CODE = /^[A-Z0-9]{4,8}$/;
const pairBody = (d, k) => {
  const v = d && d[k];
  if (!v || typeof v !== "object" || !Array.isArray(v.a)) return null;
  const t = JSON.stringify(v);
  return t.length > 12000 ? null : t;
};

/* ───────── 라우팅 ───────── */
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (REDIRECT_HOSTS.has(url.hostname) && (request.method === "GET" || request.method === "HEAD")) {
      url.hostname = MAIN_HOST;
      url.protocol = "https:";
      url.port = "";
      return Response.redirect(url.toString(), 301);
    }
    const path = url.pathname;
    if (request.method === "GET" || request.method === "HEAD") {
      const oldKey = path.replace(/\/index\.html$/, "").replace(/\/$/, "") || "/";
      const oldTarget = OLD_PATH_REDIRECTS[oldKey];
      if (oldTarget) return Response.redirect(url.origin + oldTarget + url.search, 301);
    }
    const board = env.QUESTION_BOARD.get(env.QUESTION_BOARD.idFromName("main"));
    if (!path.startsWith("/api/")) {
      if (request.method === "GET") {
        if (path === "/robots.txt") return robots(url);
        if (path === "/sitemap.xml") return sitemap(url, board);
        if (path === "/ads.txt") return adsTxt(env);
        if (path === "/" || path === "/index.html") return homePage(env, url, board);
        /* 외국어판은 접었어요 (외국인은 브라우저 번역으로 봐요). 예전 외국어 주소는 같은 내용의 한국어 주소로 보내요 */
        const lm = path.match(/^\/(en|ja|zh-hans|zh-hant)(\/.*)?$/i);
        if (lm) return Response.redirect(url.origin + koPathFor(lm[2] || "/"), 301);
        if (path === "/qna") return Response.redirect(url.origin + "/qna/" + url.search, 301);
        if (path === "/qna/" || path === "/qna/index.html") return qnaPage(env, url, board);
      }
      const page = await testPage(request, env, url);
      if (page) return page;
      const res = await env.ASSETS.fetch(request);
      /* 정적 자산 응답에도 보안 헤더를 붙여요 (_headers와 같은 값, 이미 있으면 그대로 둬요) */
      const withSec = new Response(res.body, res);
      for (const [k, v] of Object.entries(SEC_HTML)) if (!withSec.headers.has(k)) withSec.headers.set(k, v);
      /* 테스트 안쪽 화면(?embed=1)은 따로 검색 결과에 나오지 않게 해요 (내용이 얇아 Search Console 이 "Soft 404" 로 잡아요).
         indexifembedded 라서 본 테스트 주소의 iframe 안에서는 그대로 읽혀요.
         구글이 바뀐 게 없는지 물어볼 때(304)에도 같이 붙여요. 테스트 안쪽 화면 파일에도 같은 robots 메타 태그가 있어요. */
      if (url.searchParams.has("embed") && res.status < 400) {
        withSec.headers.set("X-Robots-Tag", "noindex, indexifembedded");
      }
      return withSec;
    }

    const origin = url.origin;
    const method = request.method;

    /* 다른 사이트에서 글을 등록하지 못하게 같은 주소에서 온 POST 만 받습니다 (메일 속 링크 확인 페이지는 예외) */
    if (method === "POST" && !path.startsWith("/api/mod") && !path.startsWith("/api/unsub")) {
      const o = request.headers.get("origin");
      if (o && o !== origin) return json({ ok: false, reason: "forbidden" }, 403);
    }

    let m0;
    /* 외국어판 '이상한 글 알려 주기' */
    if (path === "/api/feedback" && method === "POST") {
      const len = Number(request.headers.get("content-length") || 0);
      if (len > LIMITS.feedback.shot + 8000) return json({ ok: false, reason: "too_big" }, 413);
      let d; try { d = await request.json(); } catch (e) { d = null; }
      const str = (v, n) => String(v == null ? "" : v).replace(/\u0000/g, "").trim().slice(0, n);
      const lang = ["en", "ja", "zh-Hans", "zh-Hant"].includes(d && d.lang) ? d.lang : "";
      const message = str(d && d.message, LIMITS.feedback.max), quoteTxt = str(d && d.quote, 500);
      const shot = d && typeof d.shot === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d.shot) && d.shot.length <= LIMITS.feedback.shot ? d.shot : null;
      if (!lang || !(message || quoteTxt || shot)) return json({ ok: false, reason: "bad_request" }, 400);
      if (str(d.hp, 10)) return json({ ok: true }); /* 자동 등록 함정 칸 */
      const f = { lang, page: safePagePath(d.page, origin), section: str(d.section, 120), quote: quoteTxt, message, shot };
      const r = await board.addFeedback(await visitorKey(request, env), f);
      if (!r.ok) return json(r, 429);
      if (env.ADMIN_EMAIL) {
        ctx.waitUntil(sendMail(env, env.ADMIN_EMAIL, `[웨딩 프로젝트] 외국어판 알림 #${r.id} (${lang}) ${f.page.replace(/[\r\n]+/g, " ").slice(0, 80)}`,
          mailWrap(`<p><b>외국어판(${esc(lang)})에서 어색한 글을 알려 줬어요.</b></p><p>페이지: <a href="${origin}${esc(f.page)}">${esc(f.page)}</a>${f.section ? "<br>위치: " + esc(f.section) : ""}<br>캡처: ${shot ? "있음 (관리자 페이지에서 보기)" : "없음"}</p>${f.quote ? '<p style="color:#6e5660">고른 글</p>' + quote(f.quote) : ""}${message ? '<p style="color:#6e5660">남긴 말</p>' + quote(message) : ""}<p><a href="${origin}/qna/admin.html">관리자 페이지 → 외국어판 알림</a></p>`)));
      }
      return json({ ok: true });
    }
    /* 2027 신년운세 상세 풀이를 메일로 보내요 (Brevo). 생년월일과 메일 주소는 보내는 데만 쓰고 저장하지 않아요. */
    if (path === "/api/fortune-mail" && method === "POST") {
      if (!env.BREVO_API_KEY) return json({ ok: false, reason: "not_ready" }, 503);
      const d = await readJson(request);
      const v = fortuneInput(d);
      if (!v) return json({ ok: false, reason: "bad_request" }, 400);
      if (d.hp) return json({ ok: true }); /* 자동 등록 함정 칸 */
      const ipKey = await visitorKey(request, env), toKey = (await sha("mail|" + v.email)).slice(0, 24);
      const q = await board.mailQuota(ipKey, toKey, +env.MAIL_DAILY_MAX || 250);
      if (!q.ok) return json(q, 429);
      let X;
      try { X = globalThis.WPSaju2027.compute(globalThis.WPSaju.pillars(v.birth), v.g); } catch (e) { return json({ ok: false, reason: "bad_request" }, 400); }
      const sent = await brevoSend(env, v.email, v.name, `${v.name ? v.name + " 님의 " : ""}2027 신년운세 상세 풀이가 도착했어요`, fortuneMailHtml(X, v, origin), "fortune-2027");
      if (!sent) return json({ ok: false, reason: "send_failed" }, 502);
      await board.mailUsed(ipKey, toKey);
      if (v.news && env.BREVO_LIST_ID) ctx.waitUntil(brevoAddContact(env, v.email, "2027 신년운세"));
      return json({ ok: true });
    }
    /* 테스트 결과를 봤어요 (홈 화면이 보내요) */
    if (path === "/api/play" && method === "POST") {
      let d; try { d = await request.json(); } catch (e) { d = null; }
      const id = String((d && d.id) || "").slice(0, 40);
      if (!(globalThis.WP_TESTS || []).some((t) => t.id === id)) return json({ ok: false, reason: "bad_request" }, 400);
      return json(await board.play(await visitorKey(request, env), id));
    }
    if (path === "/api/config" && method === "GET") {
      return json({ turnstileSiteKey: env.TURNSTILE_SECRET ? env.TURNSTILE_SITE_KEY || "" : "", review: reviewOn(env), topics: TOPICS, mail: !!env.BREVO_API_KEY, mailNews: !!(env.BREVO_API_KEY && env.BREVO_LIST_ID) });
    }

    /* 결혼 가치관 맞춰보기: 답 저장(코드 만들기) · 불러오기 · 상대 답 저장 */
    if (path === "/api/pairs" && method === "POST") {
      const a = pairBody(await readJson(request), "a");
      if (!a) return json({ ok: false, reason: "bad_request" }, 400);
      const r = await board.pairCreate(a, await visitorKey(request, env));
      return json(r, r.ok ? 201 : 429);
    }
    m0 = path.match(/^\/api\/pairs\/([A-Za-z0-9]{4,8})(\/b)?$/);
    if (m0) {
      const code = m0[1].toUpperCase();
      if (!PAIR_CODE.test(code)) return json({ ok: false, reason: "not_found" }, 404);
      const data = await board.pairGet(code);
      if (!data) {
        /* 없는 코드 조회만 세요. 맞는 코드 조회는 막지 않아요. */
        const key = await visitorKey(request, env);
        const st = await board.pairMissState(key);
        if (st.limited) return json({ ok: false, reason: "too_many_attempts", retryAfter: st.retryAfter }, 429, { "retry-after": String(st.retryAfter) });
        await board.pairMissHit(key);
        return json({ ok: false, reason: "not_found" }, 404);
      }
      if (method === "GET" && !m0[2]) return json({ ok: true, data });
      if (method === "POST" && m0[2]) {
        const b = pairBody(await readJson(request), "b");
        if (!b) return json({ ok: false, reason: "bad_request" }, 400);
        const r = await board.pairSetB(code, b);
        return json(r, r.ok ? 200 : 409);
      }
    }

    if (path === "/api/search" && method === "GET") {
      const terms = String(url.searchParams.get("q") || "").trim().slice(0, 60).split(/\s+/).filter((t) => t.length > 0).slice(0, 5);
      if (!terms.length) return json({ ok: true, items: [] });
      const items = (await board.searchQuestions(terms, 10)).map((q) => ({ id: q.id, title: q.title, body: clip(q.body.replace(/\s+/g, " "), 120), comment_count: q.comment_count, is_admin: q.is_admin, is_notice: q.is_notice }));
      return json({ ok: true, items });
    }

    if (path === "/api/questions" && method === "GET") {
      const limit = Math.min(30, Math.max(1, parseInt(url.searchParams.get("limit"), 10) || 10));
      const offset = Math.max(0, parseInt(url.searchParams.get("offset"), 10) || 0);
      const sort = url.searchParams.get("sort") === "popular" ? "popular" : "latest";
      const data = await board.listQuestions(sort, limit, offset);
      data.items = data.items.map((q) => ({ ...q, body: clip(q.body, 120) }));
      data.notices = (data.notices || []).map((q) => ({ ...q, body: clip(q.body, 120) }));
      return json(data);
    }

    if (path === "/api/questions" && method === "POST") {
      const d = await readJson(request);
      if (!d) return json({ ok: false, reason: "bad_request" }, 400);
      const body = clean(d.body), topic = TOPICS.includes(d.topic) ? d.topic : TOPICS[3];
      const title = clean(d.title).replace(/\s+/g, " ");
      if (title.length < LIMITS.title.min || title.length > LIMITS.title.max) return json({ ok: false, reason: "title_length" }, 400);
      const email = d.notify === true ? clean(d.email).toLowerCase() : "";
      if (d.notify === true && !email) return json({ ok: false, reason: "email" }, 400);
      if (body.length < LIMITS.question.min || body.length > LIMITS.question.max) return json({ ok: false, reason: "length" }, 400);
      if (email && !isEmail(email)) return json({ ok: false, reason: "email" }, 400);
      if (d.agree !== true) return json({ ok: false, reason: "agree" }, 400);
      const spam = await spamCheck(env, request, d, title + "\n" + body);
      if (spam) return json({ ok: false, reason: spam }, 400);
      const publish = !reviewOn(env);
      const token = [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, "0")).join("");
      const res = await board.addQuestion({ key: await visitorKey(request, env), topic, title, body, email, publish, manageHash: await sha("manage|" + token) });
      if (!res.ok) return json(res, 429);
      const manageUrl = `${origin}/qna/?manage=${res.id}-${token}`;
      if (email) {
        ctx.waitUntil(sendMail(env, email, "[웨딩 프로젝트] 질문이 접수됐어요 (관리 링크)",
          mailWrap(`<p><b>익명 질문방에 질문이 접수됐어요.</b> ${publish ? "지금 바로 공개됐어요." : "운영 정책에 맞게 확인한 뒤 공개돼요."}</p><p><b>${esc(title)}</b></p>${quote(clip(body, 200))}<p>새 의견이 달리면 이 메일로 알려 드려요.</p><p><a href="${manageUrl}" style="font-weight:700">내 질문 관리하기</a><br><span style="font-size:13px;color:#6e5660">이 링크로 알림을 끄거나 질문을 삭제할 수 있어요. 다른 사람에게 공유하지 마세요.</span></p>`)));
      }
      if (env.ADMIN_EMAIL) {
        ctx.waitUntil((async () => {
          const links = env.ADMIN_KEY
            ? (publish
                ? `<p><a href="${await modLink(env, origin, "q", res.id, "hide")}">이 질문 숨기기</a></p>`
                : `<p><a href="${await modLink(env, origin, "q", res.id, "approve")}" style="font-weight:700">✅ 승인하고 공개하기</a> &nbsp;·&nbsp; <a href="${await modLink(env, origin, "q", res.id, "hide")}">숨기기</a></p>`)
            : "";
          await sendMail(env, env.ADMIN_EMAIL, `[웨딩 프로젝트] 새 질문 #${res.id}${publish ? "" : " (승인 대기)"}: ${clip(title, 40)}`,
            mailWrap(`<p><b>새 질문이 ${publish ? "등록되어 공개됐어요" : "들어왔어요. 확인 후 승인해 주세요"}.</b></p><p>분야: ${esc(topic)}<br>질문자 알림 메일: ${email ? "입력함" : "없음"}</p><p><b>${esc(title)}</b></p>${quote(body)}${links}<p><a href="${origin}/qna/admin.html">관리자 페이지</a></p>`));
        })());
      }
      return json({ ok: true, id: res.id, status: res.status, manageUrl }, 201);
    }

    let m = path.match(/^\/api\/questions\/(\d+)$/);
    if (m && method === "GET") {
      const data = await board.getQuestion(Number(m[1]));
      return data ? json(data) : json({ ok: false, reason: "not_found" }, 404);
    }

    m = path.match(/^\/api\/questions\/(\d+)\/view$/);
    if (m && method === "POST") {
      await board.addView(Number(m[1]), await visitorKey(request, env));
      return json({ ok: true });
    }

    m = path.match(/^\/api\/questions\/(\d+)\/comments$/);
    if (m && method === "POST") {
      const d = await readJson(request);
      if (!d) return json({ ok: false, reason: "bad_request" }, 400);
      const body = clean(d.body);
      /* 운영자 의견: 관리자 비밀번호(X-Admin-Key)가 맞으면 '운영자'로 표시되고 스팸 검사·연속 등록 제한을 건너뜁니다 */
      const adminHdr = request.headers.get("x-admin-key");
      let admin = false;
      if (adminHdr) {
        /* 여기도 비밀번호 대입 경로라 관리자 API와 같은 실패 제한을 걸어요 */
        const auth = await checkAdmin(request, env, board);
        if (!auth.ok) return adminFailResponse(auth);
        admin = true;
      }
      if (body.length < LIMITS.comment.min || body.length > (admin ? 2000 : LIMITS.comment.max)) return json({ ok: false, reason: "length" }, 400);
      if (!admin) {
        const spam = await spamCheck(env, request, d, body);
        if (spam) return json({ ok: false, reason: spam }, 400);
      }
      const qid = Number(m[1]);
      const res = await board.addComment({ key: await visitorKey(request, env), questionId: qid, body, admin });
      if (!res.ok) return json({ ok: false, reason: res.reason }, res.reason === "not_found" ? 404 : 429);
      ctx.waitUntil((async () => {
        const link = `${origin}/qna/?id=${qid}`;
        if (res.question.email) {
          const unsub = env.ADMIN_KEY ? `${origin}/api/unsub?id=${qid}&t=${await sign(env, `unsub|${qid}`)}` : "";
          await sendMail(env, res.question.email, admin ? "[웨딩 프로젝트] 내 질문에 운영자 답변이 달렸어요" : "[웨딩 프로젝트] 내 질문에 새로운 의견이 달렸어요",
            mailWrap(`<p><b>남겨주신 질문에 ${admin ? "운영자 답변이" : "새로운 의견이"} 달렸어요.</b></p><p style="color:#6e5660">내 질문</p>${quote(res.question.title)}<p style="color:#6e5660">새 의견</p>${quote(body)}<p><a href="${link}" style="font-weight:700">질문방에서 보기</a></p>${unsub ? `<p style="font-size:13px"><a href="${unsub}" style="color:#6e5660">이 질문의 알림 그만 받기</a></p>` : ""}`));
        }
        if (env.ADMIN_EMAIL && !admin) {
          const hide = env.ADMIN_KEY ? `<p><a href="${await modLink(env, origin, "c", res.comment.id, "hide")}">이 의견 숨기기</a></p>` : "";
          await sendMail(env, env.ADMIN_EMAIL, `[웨딩 프로젝트] 질문 #${qid}에 새 의견`,
            mailWrap(`<p>질문 #${qid}에 새 의견이 달렸어요.</p>${quote(body)}<p><a href="${link}">질문 보기</a></p>${hide}`));
        }
      })());
      return json({ ok: true, comment: res.comment }, 201);
    }

    m = path.match(/^\/api\/comments\/(\d+)\/like$/);
    if (m && method === "POST") {
      const r = await board.like(Number(m[1]), await visitorKey(request, env));
      return json(r, r.ok ? 200 : 404);
    }

    if (path === "/api/report" && method === "POST") {
      const d = await readJson(request);
      if (!d || !["q", "c"].includes(d.kind) || !(Number(d.id) > 0)) return json({ ok: false, reason: "bad_request" }, 400);
      const reason = clip(clean(d.reason), 100);
      const r = await board.report(d.kind, Number(d.id), await visitorKey(request, env), reason);
      if (r.ok && !r.already && env.ADMIN_EMAIL && (r.count === 1 || r.autoHidden)) {
        ctx.waitUntil((async () => {
          const what = d.kind === "q" ? `질문 #${d.id}` : `의견 #${d.id}`;
          const links = env.ADMIN_KEY
            ? (r.autoHidden ? `<p><a href="${await modLink(env, origin, d.kind, d.id, "show")}">문제없으면 다시 공개하기</a></p>` : `<p><a href="${await modLink(env, origin, d.kind, d.id, "hide")}" style="font-weight:700">숨기기</a></p>`)
            : "";
          await sendMail(env, env.ADMIN_EMAIL, `[웨딩 프로젝트] ${what} 신고${r.autoHidden ? " — 자동 숨김" : ""}`,
            mailWrap(`<p>${what}이(가) 신고됐어요. (누적 ${r.count}회${r.autoHidden ? `, ${REPORT_HIDE_AT}회가 넘어 자동으로 숨겼어요` : ""})</p>${reason ? `<p>신고 사유: ${esc(reason)}</p>` : ""}${quote(clip(r.body, 300))}${links}<p><a href="${origin}/qna/admin.html">관리자 페이지</a></p>`));
        })());
      }
      return json({ ok: r.ok, already: !!r.already }, r.ok ? 200 : 404);
    }

    if (path === "/api/manage") {
      const raw = method === "GET" ? { id: url.searchParams.get("id"), token: url.searchParams.get("token") } : await readJson(request);
      const id = Number(raw && raw.id), token = String((raw && raw.token) || "");
      if (!(id > 0) || !/^[0-9a-f]{36}$/.test(token)) return json({ ok: false, reason: "not_found" }, 404);
      const hash = await sha("manage|" + token);
      if (method === "GET") {
        const q = await board.manageGet(id, hash);
        return q ? json({ ok: true, question: q }) : json({ ok: false, reason: "not_found" }, 404);
      }
      if (method === "POST") {
        const email = clean(raw.email).toLowerCase();
        if (email && !isEmail(email)) return json({ ok: false, reason: "email" }, 400);
        const r = await board.manageDo(id, hash, raw.action, email);
        return json(r, r.ok ? 200 : 400);
      }
    }

    /* 메일 속 승인·숨기기 링크: 링크를 열면 확인 화면 → 버튼(POST)을 눌러야 실행 (메일 링크 미리보기로 실수로 실행되지 않게) */
    if (path === "/api/mod") {
      const k = url.searchParams.get("k"), id = Number(url.searchParams.get("id")), a = url.searchParams.get("a"), t = url.searchParams.get("t") || "";
      const okArgs = ["q", "c"].includes(k) && id > 0 && ["approve", "hide", "show"].includes(a);
      if (!env.ADMIN_KEY || !okArgs || !same(t, await sign(env, `mod|${k}|${id}|${a}`))) return html("잘못된 링크", "<h1>링크가 올바르지 않아요</h1><p>메일에 있는 링크를 그대로 열어 주세요.</p>", 403);
      const label = { approve: "승인하고 공개", hide: "숨기기", show: "다시 공개" }[a];
      const what = k === "q" ? `질문 #${id}` : `의견 #${id}`;
      if (method === "GET") {
        return html(label, `<h1>${what} ${label}</h1><p>아래 버튼을 누르면 적용돼요.</p><form method="post"><button type="submit">${label}</button></form>`);
      }
      if (method === "POST") {
        const status = a === "hide" ? "hidden" : "public";
        const r = await board.setStatus(k, id, status);
        if (!r.ok) return html("없음", `<h1>${what}을(를) 찾지 못했어요</h1>`, 404);
        if (k === "q" && status === "public" && r.before === "pending" && r.question.email) {
          ctx.waitUntil(sendMail(env, r.question.email, "[웨딩 프로젝트] 남겨주신 질문이 공개됐어요",
            mailWrap(`<p><b>남겨주신 질문이 익명 질문방에 공개됐어요.</b></p>${quote(r.question.title)}<p><a href="${origin}/qna/?id=${id}" style="font-weight:700">질문방에서 보기</a></p><p style="font-size:13px;color:#6e5660">새 의견이 달리면 이 메일로 알려 드려요.</p>`)));
        }
        const view = k === "q" ? `${origin}/qna/?id=${id}` : `${origin}/qna/admin.html`;
        return html("완료", `<h1>${what}: ${label} 완료</h1><p><a href="${view}">확인하러 가기</a></p>`);
      }
      return html("오류", "<h1>지원하지 않는 요청이에요</h1>", 405);
    }

    if (path === "/api/unsub") {
      const id = Number(url.searchParams.get("id")), t = url.searchParams.get("t") || "";
      if (!env.ADMIN_KEY || !(id > 0) || !same(t, await sign(env, `unsub|${id}`))) return html("잘못된 링크", "<h1>링크가 올바르지 않아요</h1>", 403);
      if (method === "GET") return html("알림 그만 받기", `<h1>이 질문의 알림을 그만 받을까요?</h1><p>새 의견이 달려도 더 이상 메일을 보내지 않아요.</p><form method="post"><button type="submit">알림 그만 받기</button></form>`);
      if (method === "POST") { await board.unsubscribe(id); return html("완료", `<h1>알림을 껐어요</h1><p><a href="${origin}/qna/?id=${id}">질문 보러 가기</a></p>`); }
      return html("오류", "<h1>지원하지 않는 요청이에요</h1>", 405);
    }

    /* 관리자 API: X-Admin-Key 헤더가 ADMIN_KEY 와 같아야 합니다 */
    if (path.startsWith("/api/admin/")) {
      const auth = await checkAdmin(request, env, board);
      if (!auth.ok) return adminFailResponse(auth);
      const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit"), 10) || 50));
      const offset = Math.max(0, parseInt(url.searchParams.get("offset"), 10) || 0);
      if (path === "/api/admin/questions" && method === "GET") {
        const st = url.searchParams.get("status");
        return json(await board.adminList(["pending", "public", "hidden", "all"].includes(st) ? st : "pending", limit, offset));
      }
      if (path === "/api/admin/comments" && method === "GET") return json(await board.adminComments(limit, offset));
      if (path === "/api/admin/feedback" && method === "GET") {
        const st = url.searchParams.get("status");
        return json(await board.adminFeedback(["new", "done", "all"].includes(st) ? st : "new", limit, offset));
      }
      if (path === "/api/admin/feedback" && method === "POST") {
        const d = await readJson(request);
        if (!d || !(Number(d.id) > 0) || !["new", "done", "delete"].includes(d.status)) return json({ ok: false, reason: "bad_request" }, 400);
        return json(await board.feedbackStatus(Number(d.id), d.status));
      }
      if (path === "/api/admin/delete" && method === "POST") {
        const d = await readJson(request);
        if (!d || !["q", "c"].includes(d.kind) || !(Number(d.id) > 0)) return json({ ok: false, reason: "bad_request" }, 400);
        if (d.kind === "q") { await board.deleteQuestion(Number(d.id)); return json({ ok: true }); }
        const r = await board.deleteComment(Number(d.id));
        return json(r, r.ok ? 200 : 404);
      }
      if (path === "/api/admin/question" && method === "POST") {
        const d = await readJson(request);
        const title = clean(d && d.title).replace(/\s+/g, " "), body = clean(d && d.body);
        const topic = TOPICS.includes(d && d.topic) ? d.topic : TOPICS[3];
        if (title.length < 2 || title.length > 60 || body.length < 2 || body.length > 2000) return json({ ok: false, reason: "length" }, 400);
        const r = await board.addAdminQuestion(topic, title, body);
        return json({ ok: true, id: r.id }, 201);
      }
      if (path === "/api/admin/notice" && method === "POST") {
        const d = await readJson(request);
        const body = clean(d && d.body), title = clean(d && d.title).replace(/\s+/g, " ");
        if (title.length < 2 || title.length > 60 || body.length < 2 || body.length > 2000) return json({ ok: false, reason: "length" }, 400);
        const r = await board.addNotice(title, body);
        return json({ ok: true, id: r.id }, 201);
      }
      if (path === "/api/admin/status" && method === "POST") {
        const d = await readJson(request);
        if (!d || !["q", "c"].includes(d.kind)) return json({ ok: false, reason: "bad_request" }, 400);
        const r = await board.setStatus(d.kind, Number(d.id), d.status);
        if (r.ok && d.kind === "q" && d.status === "public" && r.before === "pending" && r.question.email) {
          ctx.waitUntil(sendMail(env, r.question.email, "[웨딩 프로젝트] 남겨주신 질문이 공개됐어요",
            mailWrap(`<p><b>남겨주신 질문이 익명 질문방에 공개됐어요.</b></p>${quote(r.question.title)}<p><a href="${origin}/qna/?id=${d.id}" style="font-weight:700">질문방에서 보기</a></p>`)));
        }
        return json({ ok: !!r.ok }, r.ok ? 200 : 404);
      }
      return json({ ok: false, reason: "not_found" }, 404);
    }

    return json({ ok: false, reason: "not_found" }, 404);
  },
};
