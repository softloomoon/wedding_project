/* 외국어판 '이상한 글 알려 주기'
   - 페이지 맨 아래에 "어색하거나 이해가 안 되는 글이 있나요?" 버튼을 달아요.
   - 글자를 길게 눌러(드래그해) 고르면 "이 글 알려 주기" 버튼이 떠요. 고른 글이 함께 가요.
   - 지금 보고 있는 화면을 캡처해서 같이 보낼 수 있어요 (html2canvas, 누를 때만 불러와요).
   - 보낸 내용은 운영자 메일과 관리자 페이지(외국어판 알림)로만 가고, 질문방에는 올라가지 않아요. */
(function () {
  var I = window.WPI18N; if (!I || I.lang === "ko") return;
  var TX = {
    en: { ask: "Something odd or hard to understand?", btn: "Let us know", chip: "🚩 Report this text", title: "Tell us what looks odd",
      lead: "This site is made in Korea and translated. If a sentence sounds strange or a Korean idea isn't clear, tell us — we'll fix it.",
      quote: "The text that looks odd", quotePh: "Paste or select the sentence (optional)", msg: "What's wrong? (optional)", msgPh: "e.g. I don't understand what “Wonjin” means.",
      shot: "Attach a screenshot of what I'm seeing", shooting: "Taking a screenshot…", send: "Send", cancel: "Close", sending: "Sending…",
      done: "Thank you! We'll take a look and fix it.", fail: "Couldn't send. Please try again in a moment.", empty: "Please write something or attach a screenshot.", note: "Only the site owner sees this. Please don't include personal information." },
    ja: { ask: "おかしな文章や、わかりにくいところはありましたか？", btn: "お知らせください", chip: "🚩 この文章を報告", title: "おかしなところを教えてください",
      lead: "このサイトは韓国で作られ、翻訳されています。不自然な文章や、わかりにくい韓国の文化があれば教えてください。修正します。",
      quote: "おかしいと思った文章", quotePh: "文章を選ぶか、貼り付けてください（任意）", msg: "どこが気になりましたか？（任意）", msgPh: "例：「怨嗔」の意味がわかりません。",
      shot: "いま見ている画面のスクリーンショットを添付", shooting: "スクリーンショットを撮っています…", send: "送信", cancel: "閉じる", sending: "送信中…",
      done: "ありがとうございます！確認して修正します。", fail: "送信できませんでした。少ししてからもう一度お試しください。", empty: "内容を書くか、スクリーンショットを添付してください。", note: "運営者だけが見ます。個人情報は書かないでください。" },
    "zh-Hans": { ask: "有奇怪或看不懂的内容吗？", btn: "告诉我们", chip: "🚩 反馈这段文字", title: "告诉我们哪里奇怪",
      lead: "本站由韩国人制作并翻译。如果有不通顺的句子，或看不懂的韩国文化，请告诉我们，我们会修改。",
      quote: "觉得奇怪的文字", quotePh: "选中或粘贴那句话（选填）", msg: "哪里有问题？（选填）", msgPh: "例：我不明白「怨嗔」是什么意思。",
      shot: "附上我现在看到的画面截图", shooting: "正在截图…", send: "发送", cancel: "关闭", sending: "发送中…",
      done: "谢谢你！我们会尽快查看并修改。", fail: "发送失败，请稍后再试。", empty: "请写点内容或附上截图。", note: "只有站长能看到。请不要填写个人信息。" },
    "zh-Hant": { ask: "有奇怪或看不懂的內容嗎？", btn: "告訴我們", chip: "🚩 回報這段文字", title: "告訴我們哪裡奇怪",
      lead: "本站由韓國人製作並翻譯。如果有不通順的句子，或看不懂的韓國文化，請告訴我們，我們會修改。",
      quote: "覺得奇怪的文字", quotePh: "選取或貼上那句話（選填）", msg: "哪裡有問題？（選填）", msgPh: "例：我不明白「怨嗔」是什麼意思。",
      shot: "附上我現在看到的畫面截圖", shooting: "正在截圖…", send: "送出", cancel: "關閉", sending: "送出中…",
      done: "謝謝你！我們會盡快查看並修改。", fail: "送出失敗，請稍後再試。", empty: "請寫點內容或附上截圖。", note: "只有站長能看到。請不要填寫個人資料。" }
  }[I.lang];
  if (!TX) return;

  var inFrame = false, P = null;
  try { inFrame = window.parent !== window && !!window.frameElement; P = inFrame ? window.parent : null; } catch (e) {}
  /* 홈 껍데기(index.html)에서는 테스트를 연 동안 iframe 안 버튼이 대신해요 */
  function home() { return document.getElementById("view-home"); }

  var css = "#wpfb-foot{margin:28px auto 8px;padding:16px;border:2px dashed #e7d3c4;border-radius:16px;text-align:center;max-width:520px;font-size:.95rem;color:#7a5c64}" +
    "#wpfb-foot button,#wpfb-box .go{margin-top:8px;min-height:44px;padding:6px 20px;border:0;border-radius:999px;background:#a3265c;color:#fff;font:inherit;font-weight:700;cursor:pointer}" +
    "#wpfb-chip{z-index:60;left:50%;transform:translateX(-50%);padding:10px 18px;border:0;border-radius:999px;background:#3a2430;color:#fff;font:inherit;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer}" +
    "#wpfb-bg{position:fixed;inset:0;z-index:70;background:rgba(40,20,30,.35)}" +
    "#wpfb-box{z-index:71;left:50%;transform:translateX(-50%);width:min(92vw,440px);max-height:86vh;overflow:auto;box-sizing:border-box;padding:18px;border-radius:18px;background:#fffaf2;color:#3a2430;box-shadow:0 12px 40px rgba(0,0,0,.25);text-align:left;font-size:.95rem;line-height:1.55}" +
    "#wpfb-box h2{margin:0 0 6px;font-size:1.25rem;color:#a3265c}#wpfb-box p{margin:0 0 10px}#wpfb-box label{display:block;margin:10px 0 4px;font-weight:700}" +
    "#wpfb-box textarea{width:100%;box-sizing:border-box;min-height:64px;padding:8px 10px;border:2px solid #e7d3c4;border-radius:12px;font:inherit;background:#fff}" +
    "#wpfb-box .chk{display:flex;gap:8px;align-items:center;font-weight:400}#wpfb-box img{display:block;max-width:100%;max-height:180px;margin:6px 0;border:2px solid #e7d3c4;border-radius:10px}" +
    "#wpfb-box .row{display:flex;gap:8px;justify-content:flex-end;align-items:center;margin-top:12px}#wpfb-box .row .go{margin-top:0}#wpfb-box .x{min-height:44px;padding:6px 16px;border:2px solid #e7d3c4;border-radius:999px;background:#fff;font:inherit;cursor:pointer}" +
    "#wpfb-box .msg{min-height:1.4em;color:#a3265c;font-weight:700;margin:8px 0 0}#wpfb-box .fine{font-size:.82rem;color:#9a7d83}#wpfb-box .hp{position:absolute;left:-9999px}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  /* iframe 안에서는 부모 화면에서 보이는 부분의 위치를 계산해 그 자리에 띄워요 */
  function view() {
    if (!inFrame) return { top: 0, h: window.innerHeight, fixed: true };
    try { var r = window.frameElement.getBoundingClientRect(); return { top: Math.max(0, -r.top), h: P.innerHeight, fixed: false }; } catch (e) { return { top: 0, h: window.innerHeight, fixed: true }; }
  }
  function placeAt(el, y) { var v = view(); el.style.position = v.fixed ? "fixed" : "absolute"; el.style.top = (v.fixed ? 0 : v.top) + y(v.h) + "px"; }

  /* 고른 글이 들어 있는 제목(섹션) 찾기 */
  function sectionOf(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    while (el && el !== document.body) {
      var h = el.querySelector && el.querySelector("h1,h2,h3,h4");
      if (h && h.textContent.trim()) return h.textContent.replace(/\s+/g, " ").trim().slice(0, 100);
      el = el.parentElement;
    }
    return "";
  }
  function pagePath() { try { return (inFrame ? P.location.pathname : location.pathname) + ""; } catch (e) { return location.pathname; } }

  var picked = { quote: "", section: "" };
  /* 글자를 고르면 '이 글 알려 주기' 버튼 */
  var chip = document.createElement("button"); chip.type = "button"; chip.id = "wpfb-chip"; chip.textContent = TX.chip; chip.hidden = true;
  chip.addEventListener("mousedown", function (e) { e.preventDefault(); });
  chip.addEventListener("click", function () { chip.hidden = true; open(); });
  function onSel() {
    setTimeout(function () {
      if (document.getElementById("wpfb-box")) { chip.hidden = true; return; }
      var s = window.getSelection && window.getSelection(), t = s ? String(s).trim() : "";
      if (t.length < 2 || (s.anchorNode && s.anchorNode.parentElement && s.anchorNode.parentElement.closest("#wpfb-box,#wpfb-foot"))) { chip.hidden = true; return; }
      picked = { quote: t.slice(0, 500), section: sectionOf(s.anchorNode) };
      placeAt(chip, function (h) { return h - 76; }); chip.hidden = false;
    }, 30);
  }
  document.addEventListener("mouseup", onSel); document.addEventListener("touchend", onSel); document.addEventListener("keyup", onSel);

  /* 화면 캡처: 지금 보이는 부분만 */
  var h2c = null;
  function loadH2C() {
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    if (h2c) return h2c;
    h2c = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"; s.onload = function () { ok(window.html2canvas); }; s.onerror = no; document.head.appendChild(s); });
    return h2c;
  }
  function capture() {
    var v = view(), y = v.fixed ? window.scrollY : v.top, h = Math.min(v.h, document.documentElement.scrollHeight - y);
    return loadH2C().then(function (f) {
      return f(document.body, { x: 0, y: y, width: document.documentElement.clientWidth, height: h, windowWidth: document.documentElement.clientWidth, scale: Math.min(1.5, 720 / document.documentElement.clientWidth), useCORS: true, logging: false,
        ignoreElements: function (el) { return el.id === "wpfb-chip" || el.id === "wpfb-box" || el.id === "wpfb-bg"; } });
    }).then(function (cv) {
      var q = 0.72, url = cv.toDataURL("image/jpeg", q);
      while (url.length > 560000 && q > 0.3) { q -= 0.12; url = cv.toDataURL("image/jpeg", q); }
      return url.length > 560000 ? null : url;
    }).catch(function () { return null; });
  }

  var shotP = null, opened = 0;
  function open(fromFoot) {
    if (document.getElementById("wpfb-box")) return;
    if (fromFoot) picked = { quote: "", section: "" };
    opened = Date.now(); chip.hidden = true;
    try { window.getSelection().removeAllRanges(); } catch (e) {}
    shotP = capture(); /* 상자가 뜨기 전 화면을 찍어요 */
    var bg = document.createElement("div"); bg.id = "wpfb-bg";
    var box = document.createElement("div"); box.id = "wpfb-box"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "wpfb-h");
    box.innerHTML = '<h2 id="wpfb-h"></h2><p class="lead"></p>' +
      '<label for="wpfb-q"></label><textarea id="wpfb-q" maxlength="500"></textarea>' +
      '<label for="wpfb-m"></label><textarea id="wpfb-m" maxlength="1000"></textarea>' +
      '<label class="chk"><input type="checkbox" id="wpfb-s" checked> <span></span></label><div class="pv"></div>' +
      '<input class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<p class="msg" role="status"></p><div class="row"><button type="button" class="x"></button><button type="button" class="go"></button></div><p class="fine"></p>';
    var $ = function (s) { return box.querySelector(s); };
    $("#wpfb-h").textContent = TX.title; $(".lead").textContent = TX.lead;
    $("label[for=wpfb-q]").textContent = TX.quote; $("#wpfb-q").placeholder = TX.quotePh; $("#wpfb-q").value = picked.quote;
    $("label[for=wpfb-m]").textContent = TX.msg; $("#wpfb-m").placeholder = TX.msgPh;
    $(".chk span").textContent = TX.shot; $(".x").textContent = TX.cancel; $(".go").textContent = TX.send; $(".fine").textContent = TX.note;
    var pv = $(".pv"); pv.textContent = TX.shooting;
    var shot = null;
    shotP.then(function (u) { shot = u; pv.innerHTML = ""; if (u) { var im = new Image(); im.src = u; im.alt = ""; pv.appendChild(im); } });
    $("#wpfb-s").addEventListener("change", function () { pv.hidden = !this.checked; });
    function close() { bg.remove(); box.remove(); }
    bg.addEventListener("click", close); $(".x").addEventListener("click", close);
    box.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    $(".go").addEventListener("click", function () {
      var go = this, msg = $(".msg"), q = $("#wpfb-q").value.trim(), m = $("#wpfb-m").value.trim(), useShot = $("#wpfb-s").checked;
      shotP.then(function (u) {
        var s2 = useShot ? u : null;
        if (!q && !m && !s2) { msg.textContent = TX.empty; return; }
        go.disabled = true; msg.textContent = TX.sending;
        fetch("/api/feedback", { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ lang: I.lang, page: pagePath(), section: picked.section, quote: q, message: m, shot: s2, hp: $(".hp").value, elapsed: Date.now() - opened }) })
          .then(function (r) { return r.json().catch(function () { return {}; }); })
          .then(function (d) {
            if (d && d.ok) { msg.textContent = TX.done; go.hidden = true; setTimeout(close, 1800); }
            else { msg.textContent = TX.fail; go.disabled = false; }
          }, function () { msg.textContent = TX.fail; go.disabled = false; });
      });
    });
    document.body.appendChild(bg); document.body.appendChild(box);
    placeAt(box, function (h) { return Math.max(12, h * 0.06); });
    if (!inFrame) bg.style.position = "fixed"; else { bg.style.position = "absolute"; bg.style.top = "0"; bg.style.height = document.documentElement.scrollHeight + "px"; }
    setTimeout(function () { (picked.quote ? $("#wpfb-m") : $("#wpfb-q")).focus({ preventScroll: true }); }, 50);
  }

  function mount() {
    document.body.appendChild(chip);
    var host = document.querySelector(".app") || home() || document.querySelector("main");
    if (!host || document.getElementById("wpfb-foot")) return;
    var f = document.createElement("div"); f.id = "wpfb-foot";
    f.innerHTML = "<div></div><button type=\"button\"></button>";
    f.firstChild.textContent = TX.ask; f.lastChild.textContent = "🚩 " + TX.btn;
    f.lastChild.addEventListener("click", function () { open(true); });
    host.appendChild(f);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
