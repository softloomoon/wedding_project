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

/* 언어 버튼은 외국어판을 접으면서 뺐어요 (외국인은 브라우저 번역으로 봐요) */
