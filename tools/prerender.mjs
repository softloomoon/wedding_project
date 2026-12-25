/* 검색엔진(자바스크립트를 실행하지 않는 크롤러)도 내용을 볼 수 있도록, 자바스크립트로 그리는 목록을 HTML에 미리 써 넣어요.
   tests-data.js, info/posts.js, talk/topics.js 를 고친 뒤 이 폴더 위에서 실행:  node tools/prerender.mjs
   페이지 안의 <!--pre:이름--> … <!--/pre:이름--> 사이만 바꿔요. 화면에서는 자바스크립트가 같은 내용을 다시 그려요. */
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const win = {};
for (const f of ["tests-data.js", "info/posts.js", "talk/topics.js"]) {
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, f), "utf8"), { window: win, document: { readyState: "complete", querySelectorAll: () => [] } });
}
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const TESTS = win.WP_TESTS, POSTS = win.WP_POSTS, TALK = win.WP_TALK;

const mainCard = (t) => `<a class="card" href="/${t.src}" data-test="${t.id}" style="--tone:${t.tone}"><div class="card-art${t.fit ? " fit" : ""}"><img src="${t.img}" alt=""></div><div class="card-body"><h3 class="card-title">${esc(t.title)}</h3><p class="card-desc">${esc(t.desc)}</p><span class="pill">${t.game ? "게임 시작하기 →" : "테스트 시작하기 →"}</span></div></a>`;
const gameCard = (t) => `<a class="card" href="/${t.src}" style="--tone:${t.tone}"><div class="card-art${t.fit ? " fit" : ""}"><img src="/${t.img}" alt=""></div><div class="card-body"><h3 class="card-title">${esc(t.title)}</h3><p class="card-desc">${esc(t.desc)}</p><p class="card-about">${esc(t.about || "")}</p><span class="pill">${t.game ? "게임 시작하기 →" : "테스트 시작하기 →"}</span></div></a>`;
const infoItem = (p, cur) => `<a class="ip-item${p.id === cur ? " is-current" : ""}" href="${p.path}"${p.id === cur ? ' aria-current="page"' : ""}><span class="ip-icon" aria-hidden="true">${p.icon}</span><span class="ip-main"><span class="ip-tag">${esc(p.tag)}</span><span class="ip-title">${esc(p.title)}</span><span class="ip-desc">${esc(p.desc)}</span><span class="ip-meta">${esc(p.date + " · " + p.read)}</span></span>${p.id === cur ? '<span class="ip-go" aria-hidden="true">지금 보는 글</span>' : ""}</a>`;
const t0 = TALK[0];
/* 메인 '오늘의 대화 질문'을 서버(Worker)가 무작위로 골라 넣을 수 있게 질문 목록을 따로 저장해요 (순서는 talk/topics.js 와 같아요) */
const flat = [];
TALK.forEach((t) => t.qs.forEach((q) => flat.push({ no: t.no, icon: t.icon, title: t.title, q })));
fs.writeFileSync(path.join(ROOT, "talk/questions.json"), JSON.stringify(flat));

function fill(file, blocks) {
  const f = path.join(ROOT, file);
  let s = fs.readFileSync(f, "utf8"), changed = 0;
  for (const [name, html] of Object.entries(blocks)) {
    const re = new RegExp(`<!--pre:${name}-->[\\s\\S]*?<!--/pre:${name}-->`);
    if (!re.test(s)) continue;
    s = s.replace(re, `<!--pre:${name}-->${html}<!--/pre:${name}-->`); changed++;
  }
  if (changed) { fs.writeFileSync(f, s); console.log("prerendered", file, changed); }
}

fill("index.html", {
  tests: (win.WP_HOME_TESTS ? TESTS.filter((t) => win.WP_HOME_TESTS.includes(t.id)) : TESTS).map(mainCard).join(""),
  info3: win.WPHomePosts().map((p) => infoItem(p)).join(""),
  talkhead: `<a class="tk-topic" href="/talk/${t0.no}/">${t0.icon} ${t0.no}. ${esc(t0.title)}</a>`,
  talkq: `<p class="tk-q">${esc(t0.qs[0])}</p>`,
});
/* /games/: WP_TEST_GROUPS 순서대로 묶어서 (어느 묶음에도 없는 테스트는 '그 밖의 테스트') */
function gameGroups() {
  const GR = (win.WP_TEST_GROUPS || []).map((g) => ({ ...g, items: g.ids.map((id) => TESTS.find((t) => t.id === id)).filter(Boolean) }));
  const used = new Set(GR.flatMap((g) => g.items.map((t) => t.id)));
  const rest = TESTS.filter((t) => !used.has(t.id));
  if (rest.length) GR.push({ id: "etc", title: "그 밖의 테스트", desc: "", items: rest });
  return GR.filter((g) => g.items.length).map((g) => `<section class="g-sec" id="g-${g.id}" aria-labelledby="g-${g.id}-t"><h2 class="g-sec-title" id="g-${g.id}-t">${esc(g.title)}</h2>${g.desc ? `<p class="g-sec-sub">${esc(g.desc)}</p>` : ""}<div class="grid">${g.items.map(gameCard).join("")}</div></section>`).join("");
}
fill("games/index.html", { games: gameGroups() });
/* /info/ 목록: 준비 단계 메뉴 바와 단계별 묶음 (info/posts.js 의 WP_STAGES 순서) */
const GROUPS = win.WPStageGroups();
const stageNo = (g) => g.stage.icon;
fill("info/index.html", {
  infonav: GROUPS.map((g, i) => `<a href="#st-${g.stage.id}"><span class="ic" aria-hidden="true">${g.stage.icon}</span><span class="lb">${esc(g.stage.label)}</span><span class="cnt">${g.posts.length}개</span></a>`).join(""),
  infoall: GROUPS.map((g, i) => `<section class="ip-stage" id="st-${g.stage.id}" aria-labelledby="st-${g.stage.id}-t"><h2 class="ip-stage-title" id="st-${g.stage.id}-t"><span class="ip-stage-no">${stageNo(g, i)}</span><span class="ip-stage-name">${esc(g.stage.label)}</span><small>${esc(g.stage.desc)}</small><a class="ip-stage-top" href="#ip-nav">메뉴 ↑</a></h2><div class="ip-list">${g.posts.map((p) => infoItem(p)).join("")}</div></section>`).join(""),
});
/* 글 아래 목록은 같은 단계 글 + 다음 단계 글 6개만 (info/posts.js 의 WPMorePosts) */
for (const p of POSTS) fill(p.path.replace(/^\//, "") + "index.html", { infomore: win.WPMorePosts(p.id, 6).map((x) => infoItem(x, p.id)).join("") });

/* 사이트 검색용 목록 (/search/ 페이지가 읽어요). 글 본문은 각 페이지 HTML에서 글자만 뽑아요. */
const textOf = (file) => {
  try {
    const h = fs.readFileSync(path.join(ROOT, file), "utf8");
    const a = h.indexOf("<article"), b = h.indexOf("</article>");
    const body = a > -1 && b > a ? h.slice(a, b) : "";
    return body.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<nav class="toc"[\s\S]*?<\/nav>|<div class="share-row[\s\S]*?<\/div>|<span class="(?:sec-no|tk-n)"[^>]*>[^<]*<\/span>|<span class="post-tag">[^<]*<\/span>|<p class="post-meta">[^<]*<\/p>/g, " ")
      .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/\s+/g, " ").trim();
  } catch (e) { return ""; }
};
const index = [];
TESTS.forEach((t) => index.push({ type: "테스트·게임", title: t.title, desc: t.desc, url: "/" + t.src, text: t.about || "" }));
POSTS.forEach((p) => index.push({ type: "결혼 준비 정보", title: p.title, desc: p.desc, url: p.path, text: textOf(p.path.replace(/^\//, "") + "index.html") }));
TALK.forEach((t) => index.push({ type: "연인 대화 질문", title: t.no + ". " + t.title, desc: t.quote, url: "/talk/" + t.no + "/", text: [t.tag, t.desc, ...t.qs, t.core].join(" ") }));
(win.WP_TALK_GUIDES || []).forEach((g) => index.push({ type: "대화 가이드", title: g.q, desc: "한 질문을 깊게 이야기하는 짧은 대화 가이드", url: "/talk/q/" + g.slug + "/", text: textOf("talk/q/" + g.slug + "/index.html") }));
fs.writeFileSync(path.join(ROOT, "search-index.json"), JSON.stringify(index));
console.log("search index", index.length, "items", Math.round(JSON.stringify(index).length / 1024) + "KB");
