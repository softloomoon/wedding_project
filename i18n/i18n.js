/* 웨딩 프로젝트 다국어 (ko 기본 · en · ja · zh-Hans · zh-Hant)
   - 언어는 서버가 넣는 window.WP_LANG(/en/… 주소) 또는 ?lang= (테스트 iframe)으로 정해요.
   - 한국어가 아니면 이 스크립트 태그의 data-dict 에 적은 사전(/i18n/<언어>/<이름>.js)을 바로 불러와요.
   - 사전은 한국어 원문을 열쇠로 써요: t("나의 정보") → "About me". {이름} 자리는 vars 로 채워요.
   - apply(root): 화면의 글자(텍스트 노드, alt·placeholder·aria-label·title)가 사전에 있으면 통째로 바꿔요.
     문장 안에 <b> 같은 태그가 섞인 곳은 요소에 data-i18n="열쇠" 를 달고, 사전 값(HTML)으로 바꿔요. */
(function (G) {
  var SLUG = { en: "en", ja: "ja", "zh-Hans": "zh-hans", "zh-Hant": "zh-hant" };
  var NAMES = { ko: "한국어", en: "English", ja: "日本語", "zh-Hans": "简体中文", "zh-Hant": "繁體中文" };
  var norm = function (v) {
    v = String(v || "").toLowerCase();
    if (v === "en" || v === "ja") return v;
    if (v === "zh-hans" || v === "zh-cn" || v === "zh-sg") return "zh-Hans";
    if (v === "zh-hant" || v === "zh-tw" || v === "zh-hk") return "zh-Hant";
    return "ko";
  };
  var q = ""; try { q = new URLSearchParams(location.search).get("lang") || ""; } catch (e) {}
  var lang = norm(G.WP_LANG || q);
  var dict = {};
  var me = document.currentScript;
  var I = {
    lang: lang, slug: SLUG[lang] || "", names: NAMES, slugs: SLUG, dict: dict,
    /* 언어판이 있는 주소 (worker.js 의 I18N_META 와 같게 유지) */
    pages: ["/", "/saju/", "/saju/couple/", "/saju/2027/", "/saju/wedding-day/", "/about/", "/privacy/", "/terms/", "/contact/"],
    add: function (o) { for (var k in o) dict[k] = o[k]; },
    t: function (ko, vars) {
      var s = lang !== "ko" && Object.prototype.hasOwnProperty.call(dict, ko) ? dict[ko] : ko;
      if (vars) s = String(s).replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
      return s;
    },
    /* 사이트 안 주소를 지금 언어판 주소로 (언어판이 없는 곳은 한국어 주소 그대로) */
    href: function (p) {
      if (lang === "ko" || !p || p.charAt(0) !== "/" || p.charAt(1) === "/") return p;
      var path = p.split(/[?#]/)[0];
      return I.pages.indexOf(path) > -1 ? "/" + I.slug + p : p;
    },
    /* 같은 페이지의 다른 언어 주소 */
    langHref: function (to, path) {
      path = path || I.basePath();
      return to === "ko" ? path : "/" + SLUG[to] + path;
    },
    basePath: function () {
      var p = location.pathname, m = p.match(/^\/(en|ja|zh-hans|zh-hant)(\/.*)?$/);
      return m ? (m[2] || "/") : p;
    },
    apply: function (root) {
      if (lang === "ko") return;
      root = root || document.body; if (!root) return;
      var key = function (s) { return s.replace(/\s+/g, " ").trim(); };
      var els = root.querySelectorAll ? root.querySelectorAll("[data-i18n]") : [];
      for (var i = 0; i < els.length; i++) {
        var k = els[i].getAttribute("data-i18n") || key(els[i].textContent);
        if (Object.prototype.hasOwnProperty.call(dict, k)) { els[i].innerHTML = dict[k]; els[i].removeAttribute("data-i18n"); }
      }
      var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
      while ((n = w.nextNode())) list.push(n);
      list.forEach(function (tn) {
        var p = tn.parentNode; if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return;
        var raw = tn.nodeValue, k2 = key(raw); if (!k2) return;
        if (Object.prototype.hasOwnProperty.call(dict, k2)) {
          var lead = raw.match(/^\s*/)[0], tail = raw.match(/\s*$/)[0];
          tn.nodeValue = lead + dict[k2] + tail;
        }
      });
      var attrs = ["alt", "placeholder", "aria-label", "title"];
      var all = root.querySelectorAll ? root.querySelectorAll("[alt],[placeholder],[aria-label],[title]") : [];
      for (var j = 0; j < all.length; j++) attrs.forEach(function (a) {
        var v = all[j].getAttribute(a); if (v && Object.prototype.hasOwnProperty.call(dict, key(v))) all[j].setAttribute(a, dict[key(v)]);
      });
      var links = root.querySelectorAll ? root.querySelectorAll("a[href^='/']:not([hreflang])") : [];
      for (var l = 0; l < links.length; l++) {
        var h = links[l].getAttribute("href");
        if (!/^\/(en|ja|zh-hans|zh-hant)\//.test(h)) links[l].setAttribute("href", I.href(h));
      }
    }
  };
  /* 언어별 글꼴: body 는 본문, hand 는 개구체(Gaegu) 자리의 손글씨체. Gaegu 는 한글·영문만 있어서
     일본어·중국어 글자는 hand 글꼴로 넘어가게 Gaegu 뒤에 붙여요 */
  var FONTS = {
    en: null,
    ja: { body: "Noto Sans JP", hand: "Yomogi", css: "family=Noto+Sans+JP:wght@400;500;700;900&family=Yomogi" },
    "zh-Hans": { body: "Noto Sans SC", hand: "ZCOOL KuaiLe", css: "family=Noto+Sans+SC:wght@400;500;700;900&family=ZCOOL+KuaiLe" },
    "zh-Hant": { body: "Noto Sans TC", hand: "LXGW WenKai TC", css: "family=Noto+Sans+TC:wght@400;500;700;900&family=LXGW+WenKai+TC:wght@400;700" }
  };
  var F = FONTS[lang];
  I.font = {
    body: (F ? '"' + F.body + '",' : "") + '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif',
    hand: '"Gaegu",' + (F ? '"' + F.hand + '",' : "") + "cursive"
  };
  /* 우리 CSS 안의 글꼴 지정을 언어에 맞게 고쳐요 (같은 출처 스타일만) */
  function refont() {
    if (!F) return;
    for (var i = 0; i < document.styleSheets.length; i++) {
      var rules; try { rules = document.styleSheets[i].cssRules; } catch (e) { continue; }
      fix(rules);
    }
    function fix(rules) {
      for (var j = 0; j < (rules ? rules.length : 0); j++) {
        var r = rules[j]; if (r.cssRules) fix(r.cssRules);
        var st = r.style; if (!st || !st.fontFamily || st.fontFamily.indexOf(F.hand) > -1 || st.fontFamily.indexOf(F.body) > -1) continue;
        if (/Gaegu/.test(st.fontFamily)) st.fontFamily = st.fontFamily.replace(/"?Gaegu"?\s*,?/, '"Gaegu","' + F.hand + '",');
        else if (/Noto Sans KR/.test(st.fontFamily)) st.fontFamily = '"' + F.body + '",' + st.fontFamily;
      }
    }
  }
  G.WPI18N = I;
  G.t_ = I.t;
  if (lang !== "ko") {
    document.documentElement.lang = lang;
    document.documentElement.classList.add("lang-" + I.slug, "lang-intl");
    if (F) document.write('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?' + F.css + '&display=swap">');
    /* 한국어용 keep-all(띄어쓰기에서만 줄바꿈)은 일본어·중국어에선 줄이 안 바뀌어서 풀어요 */
    if (lang !== "en") document.write("<style>html.lang-intl body,html.lang-intl body *{word-break:normal!important;line-break:strict}html.lang-ja body,html.lang-ja body *{word-break:auto-phrase!important}</style>");
    document.addEventListener("DOMContentLoaded", refont);
    window.addEventListener("load", refont);
    var dicts = ((me && me.getAttribute("data-dict")) || "").split(/\s+/).filter(Boolean);
    /* 사전은 화면을 그리기 전에 있어야 해서, 이 자리에서 바로(동기) 불러와요 */
    dicts.forEach(function (d) { document.write('<script src="/i18n/' + lang + "/" + d + '.js"><\/script>'); });
    /* 어색한 번역 알려 주기 버튼 */
    document.write('<script src="/i18n/feedback.js" defer><\/script>');
    document.addEventListener("DOMContentLoaded", function () { I.apply(document.body); });
  }
})(window);
