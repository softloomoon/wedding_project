/* Google Analytics 4(방문 통계) 코드를 모든 페이지 <head>에 넣어요.
   사용법 (이 폴더 위에서):  node tools/ga4.mjs G-XXXXXXXXXX
   이미 들어 있으면 새 ID로 바꿔요. 빼려면:  node tools/ga4.mjs --remove
   넣지 않는 페이지: 운영자 전용 관리자 화면(qna/admin.html, 운영자 방문이 통계를 흐려요)과
   테스트 안쪽 화면(values, test3, balance, mbti, dress, honeymoon, saju 등 — 바깥 화면 iframe 안에
   들어가 보여서 넣으면 한 번 방문이 두 번 세어져요. tools/adsense.mjs의 NO_ADS와 같은 기준이에요).
   외국어판은 별도 HTML 없이 같은 페이지에서 언어를 바꾸는 방식이라 함께 측정돼요. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (process.argv[2] || "").trim();
const remove = arg === "--remove";
if (!remove && !/^G-[A-Z0-9]{6,20}$/.test(arg)) { console.error("측정 ID를 G-XXXX 형식으로 넣어 주세요. 예: node tools/ga4.mjs G-ECF3BKP30Z"); process.exit(1); }
const re = /\n?<!--ga4-->[\s\S]*?<!--\/ga4-->/;
const tag = remove ? "" : `\n<!--ga4--><script async src="https://www.googletagmanager.com/gtag/js?id=${arg}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${arg}');</script><!--/ga4-->`;
const skip = new Set(["node_modules", ".git", "tools", "apps-script", ".wrangler"]);
const NO_GA = new Set(["values", "test3", "balance", "mbti", "dress", "honeymoon", "saju", "saju/2027", "saju/couple", "saju/wedding-day"].map((d) => path.join(ROOT, d, "index.html")));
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
      const out = remove || NO_GA.has(f) ? t : t.replace("</head>", `${tag.trimStart()}\n</head>`);
      if (out !== s) { fs.writeFileSync(f, out); n++; }
    }
  }
})(ROOT);
console.log(remove ? `GA4 코드를 ${n}개 페이지에서 뺐어요.` : `GA4 코드를 ${n}개 페이지에 넣었어요 (${arg}).`);
