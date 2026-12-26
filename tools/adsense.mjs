/* 애드센스 코드를 모든 페이지 <head>에 넣어요.
   사용법 (이 폴더 위에서):  node tools/adsense.mjs pub-1234567890123456
   이미 들어 있으면 새 ID로 바꿔요. 빼려면:  node tools/adsense.mjs --remove */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (process.argv[2] || "").trim().replace(/^ca-/, "");
const remove = arg === "--remove";
if (!remove && !/^pub-\d{10,20}$/.test(arg)) { console.error("게시자 ID를 pub-숫자 형식으로 넣어 주세요. 예: node tools/adsense.mjs pub-1234567890123456"); process.exit(1); }
const re = /\n?<!--adsense-->[\s\S]*?<!--\/adsense-->/;
const tag = remove ? "" : `\n<!--adsense--><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${arg}" crossorigin="anonymous"></script><!--/adsense-->`;
const skip = new Set(["node_modules", ".git", "tools", "apps-script", ".wrangler"]);
/* 광고를 넣지 않는 페이지: 글이 거의 없는 검색 화면과 404 화면, 그리고 테스트 안쪽 화면(?embed=1 로 테스트 주소의 iframe 안에 들어가요).
   테스트 주소 바깥 화면에 이미 광고 코드가 있어서, 안쪽 화면에도 넣으면 같은 화면에 두 번 들어가요. */
const NO_ADS = new Set(["search", "values", "test3", "balance", "mbti", "dress", "honeymoon", "gift-money-test", "saju", "saju/2027", "saju/couple", "saju/wedding-day"].map((d) => path.join(ROOT, d, "index.html")).concat(path.join(ROOT, "404.html")));
let n = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f);
    else if (e.name.endsWith(".html") && !f.includes(`${path.sep}qna${path.sep}admin.html`) && !f.includes(`${path.sep}artifact-type${path.sep}`)) {
      let s = fs.readFileSync(f, "utf8");
      if (!s.includes("</head>")) continue;
      const t = s.replace(re, "");
      const out = remove || NO_ADS.has(f) ? t : t.replace("</head>", `${tag.trimStart()}\n</head>`);
      if (out !== s) { fs.writeFileSync(f, out); n++; }
    }
  }
})(ROOT);
console.log(remove ? `애드센스 코드를 ${n}개 페이지에서 뺐어요.` : `애드센스 코드를 ${n}개 페이지에 넣었어요 (${arg}).`);
