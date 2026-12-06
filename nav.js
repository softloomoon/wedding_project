/* 상단 바: 휴대폰·태블릿(940px 이하)에서 아래로 내리면 숨고, 위로 올리면 다시 나와요.
   - 맨 위 근처, 메뉴·검색을 쓰는 중(포커스·언어 메뉴 열림)일 때는 항상 보여요.
   - 목차처럼 같은 페이지 안 #주소로 이동할 때도 제목이 가려지지 않게 맞춰 내려가요. */
(function () {
  var bar = document.querySelector(".site-top"); if (!bar) return;
  var mq = window.matchMedia("(max-width:940px)");
  var lastY = window.scrollY, hidden = false, lock = 0;
  function set(h) {
    if (h === hidden) return;
    hidden = h; bar.classList.toggle("is-hidden", h);
  }
  function busy() {
    return bar.contains(document.activeElement) || !!bar.querySelector(".lang-menu:not([hidden]), details[open]");
  }
  window.addEventListener("scroll", function () {
    var y = window.scrollY;
    if (!mq.matches) { set(false); lastY = y; return; }
    if (Date.now() < lock) { lastY = y; return; }
    var d = y - lastY;
    if (y < bar.offsetHeight + 20 || busy()) set(false);
    else if (d > 6) set(true);
    else if (d < -6) set(false);
    if (Math.abs(d) > 6) lastY = y;
  }, { passive: true });
  if (mq.addEventListener) mq.addEventListener("change", function () { if (!mq.matches) set(false); });
  bar.addEventListener("focusin", function () { set(false); });
  /* 같은 페이지 안 #이동: 아래로 가면 바가 숨으니 조금만 띄우고, 위로 가면 바 높이만큼 띄워요 */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || !mq.matches || e.defaultPrevented) return;
    var id = decodeURIComponent(a.getAttribute("href").slice(1)); if (!id) return;
    var el = document.getElementById(id); if (!el) return;
    e.preventDefault();
    var top = el.getBoundingClientRect().top + window.scrollY, down = top > window.scrollY;
    lock = Date.now() + 900; set(down);
    window.scrollTo({ top: Math.max(0, top - (down ? 16 : bar.offsetHeight + 16)), behavior: "smooth" });
    if (history.replaceState) history.replaceState(null, "", "#" + id);
  });
})();

/* 언어 버튼: 홈처럼 따로 만든 페이지가 아니면 여기서 붙여요.
   이 페이지의 다른 언어판(<link rel=alternate hreflang>)이 있으면 그쪽으로, 없으면 그 언어의 홈으로 가요. */
(function () {
  var inner = document.querySelector(".site-top .site-top-in");
  if (!inner || inner.querySelector(".lang-sw, .gl-sw")) return;
  var NAMES = { ko: "한국어", en: "English", ja: "日本語", "zh-Hans": "简体中文", "zh-Hant": "繁體中文" };
  var SLUG = { en: "/en/", ja: "/ja/", "zh-Hans": "/zh-hans/", "zh-Hant": "/zh-hant/", ko: "/" };
  var cur = (document.documentElement.lang || "ko").replace(/^zh-(hans|hant)$/i, function (m, x) { return "zh-" + x.charAt(0).toUpperCase() + x.slice(1).toLowerCase(); });
  if (!NAMES[cur]) cur = "ko";
  var alt = {};
  document.querySelectorAll('link[rel="alternate"][hreflang]').forEach(function (l) { try { alt[l.hreflang] = new URL(l.href).pathname; } catch (e) {} });
  var box = document.createElement("div"); box.className = "lang-sw";
  box.innerHTML = '<button type="button" class="lang-btn" aria-haspopup="true" aria-expanded="false" aria-label="Language"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18" fill="none" stroke="currentColor" stroke-width="2"/></svg><span></span></button><ul class="lang-menu" hidden></ul>';
  box.querySelector("span").textContent = NAMES[cur];
  var btn = box.querySelector("button"), menu = box.querySelector("ul");
  ["ko", "en", "ja", "zh-Hans", "zh-Hant"].forEach(function (l) {
    var li = document.createElement("li"), a = document.createElement("a");
    a.textContent = NAMES[l]; a.lang = l; a.hreflang = l; a.href = alt[l] || SLUG[l];
    if (l === cur) a.setAttribute("aria-current", "true");
    li.appendChild(a); menu.appendChild(li);
  });
  btn.addEventListener("click", function () { var o = menu.hidden; menu.hidden = !o; btn.setAttribute("aria-expanded", String(o)); });
  document.addEventListener("click", function (e) { if (!box.contains(e.target)) { menu.hidden = true; btn.setAttribute("aria-expanded", "false"); } });
  inner.appendChild(box);
})();
