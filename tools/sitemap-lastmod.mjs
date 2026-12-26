// 사이트맵의 lastmod(글마다 마지막으로 고친 날짜)를 만들어 sitemap-lastmod.js 에 저장해요.
//
//   node tools/sitemap-lastmod.mjs
//
// 날짜를 정하는 순서
//   1. 글 안의 구조화 데이터에 "dateModified" 가 있으면 그 날짜를 써요. (글에 적힌 수정일과 사이트맵이 같아야 구글이 믿어요)
//   2. 없으면 git 기록을 거꾸로 보면서, 본문 글자가 실제로 바뀐 마지막 커밋 날짜를 써요.
//      메뉴·광고·분석 태그처럼 모든 페이지를 한꺼번에 고친 커밋은 본문이 그대로라 날짜에 넣지 않아요.
//
// 페이지 목록은 worker.js 의 SITE_PAGES 를 그대로 읽어요. main 에 올라오면 .github/workflows/sitemap-lastmod.yml 이 자동으로 다시 만들어요.
// 전체 git 기록이 필요해요 (git clone 그대로, 또는 actions/checkout 의 fetch-depth: 0).

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, env: { ...process.env, TZ: "Asia/Seoul" } });

const worker = readFileSync(join(root, "worker.js"), "utf8");
const m = worker.match(/const SITE_PAGES = (\[[\s\S]*?\]);/);
if (!m) throw new Error("worker.js 에서 SITE_PAGES 를 찾지 못했어요");
const pages = JSON.parse(m[1]);

/* 본문 글자만 남겨요: <main> 안쪽(없으면 <body>)에서 스크립트·스타일·주석·메뉴(nav)·광고 자리를 빼고 태그를 지워요 */
function bodyText(html) {
  let h = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<style\b[\s\S]*?<\/style>/gi, "");
  const mains = h.match(/<main\b[\s\S]*?<\/main>/gi);
  if (mains) h = mains.join("\n");
  else { const b = h.match(/<body\b[\s\S]*<\/body>/i); if (b) h = b[0]; }
  h = h.replace(/<nav\b[\s\S]*?<\/nav>/gi, "").replace(/<ins\b[\s\S]*?<\/ins>/gi, "");
  return h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function textChangedDate(file) {
  const log = git("log", "--format=%H %cd", "--date=format-local:%Y-%m-%d", "--", file).trim().split("\n").filter(Boolean).map((l) => l.split(" "));
  if (!log.length) return "";
  const show = (sha) => { try { return git("show", `${sha}:${file}`); } catch (e) { return null; } };
  let newer = log[0], newerText = bodyText(show(log[0][0]) ?? "");
  for (let i = 1; i < log.length; i++) {
    const src = show(log[i][0]);
    if (src === null) break; /* 이 커밋 전에는 파일이 없었어요 (새로 만든 커밋이 newer) */
    const t = bodyText(src);
    if (t !== newerText) break; /* newer 커밋에서 본문이 바뀌었어요 */
    newer = log[i]; newerText = t;
  }
  return newer[1];
}

const out = {};
for (const p of pages) {
  const file = (p.replace(/^\//, "") || "") + "index.html";
  if (!existsSync(join(root, file))) continue;
  const html = readFileSync(join(root, file), "utf8");
  const dm = html.match(/"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})/);
  const d = dm ? dm[1] : textChangedDate(file);
  if (d) out[p] = d;
}

const body = `/* 자동으로 만들어지는 파일이에요. 손으로 고치지 말고 node tools/sitemap-lastmod.mjs 로 다시 만들어 주세요.
   사이트맵(/sitemap.xml)의 <lastmod> 에 쓰는 글마다의 마지막 수정 날짜예요. */
export const SITEMAP_LASTMOD = {
${Object.entries(out).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join("\n")}
};
`;
const target = join(root, "sitemap-lastmod.js");
const before = existsSync(target) ? readFileSync(target, "utf8") : "";
if (before !== body) writeFileSync(target, body);
console.log(`${Object.keys(out).length}/${pages.length}개 주소의 날짜를 ${before === body ? "확인했어요 (바뀐 것 없음)" : "저장했어요"}: sitemap-lastmod.js`);
