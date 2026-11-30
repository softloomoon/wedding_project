/* 결혼 D-day와 맞춤 준비 일정 (/info/dday/)
   - 결혼식 날짜는 이 기기(localStorage 'wp-wedding-date')에만 저장해요. 체크리스트 페이지도 같은 날짜를 읽어요.
   - 할 일 목록은 체크리스트 페이지(/info/checklist/)에서 그대로 읽어 와서, 체크 상태도 같이 써요('wp-checklist-v2'). */
(function () {
  var DKEY = "wp-wedding-date", CKEY = "wp-checklist-v2";
  /* 체크리스트의 시기 구분: 결혼식 몇 개월 전부터 몇 개월 전까지 */
  var STAGES = [
    { g: "g1", from: -12, to: -10 }, { g: "g2", from: -10, to: -8 }, { g: "g3", from: -8, to: -6 }, { g: "g4", from: -6, to: -4 },
    { g: "g5", from: -4, to: -2 }, { g: "g6", from: -2, to: -1 }, { g: "g7", from: -1, to: 0 }, { g: "g8", from: 0, to: 2 }
  ];
  var $ = function (id) { return document.getElementById(id); };
  var input = $("dd-date"), W = ["일", "월", "화", "수", "목", "금", "토"];
  var get = function (k, d) { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  var set = function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };
  var parse = function (s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  var addMonths = function (d, n) { var x = new Date(d.getFullYear(), d.getMonth() + n, d.getDate()); if (x.getDate() !== d.getDate()) x.setDate(0); return x; };
  var fmt = function (d) { return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate() + "(" + W[d.getDay()] + ")"; };
  var fmtM = function (d) { return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate(); };
  var today = function () { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  var DAY = 86400000;
  var checks = function () { try { return JSON.parse(get(CKEY, "{}")) || {}; } catch (e) { return {}; } };

  var groups = null; /* 체크리스트에서 읽어 온 {g1: {title, items:[{id, text, small}]}} */
  function loadGroups() {
    if (groups) return Promise.resolve(groups);
    return fetch("/info/checklist/").then(function (r) { return r.text(); }).then(function (h) {
      var doc = new DOMParser().parseFromString(h, "text/html"); groups = {};
      doc.querySelectorAll(".cl-group").forEach(function (sec) {
        var g = sec.getAttribute("data-group"), items = [];
        sec.querySelectorAll(".cl input[type=checkbox]").forEach(function (b) {
          var t = b.parentNode.querySelector(".t"), sm = t && t.querySelector("small");
          var text = t ? t.childNodes[0].textContent.trim() : "";
          items.push({ id: b.getAttribute("data-id"), text: text, small: sm ? sm.textContent.trim() : "" });
        });
        var h2 = sec.querySelector("h2"), when = sec.querySelector(".step-when");
        groups[g] = { title: h2 ? h2.textContent.trim() : "", when: when ? when.textContent.trim() : "", items: items };
      });
      return groups;
    }).catch(function () { groups = {}; return groups; });
  }

  function render() {
    var d = parse(input.value);
    $("dd-clear").hidden = !d;
    $("dd-empty").hidden = !!d; $("dd-count").hidden = !d; $("dd-plan").hidden = !d; $("dd-now").hidden = true;
    if (!d) return;
    var t = today(), diff = Math.round((d - t) / DAY);
    $("dd-big").textContent = diff > 0 ? "D-" + diff : diff === 0 ? "D-DAY" : "D+" + (-diff);
    $("dd-sub").textContent = diff > 0 ? fmt(d) + " 결혼식까지 " + Math.floor(diff / 7) + "주 " + (diff % 7) + "일 남았어요" : diff === 0 ? "오늘 결혼식이에요. 진심으로 축하해요! 💐" : fmt(d) + " 결혼식 " + (-diff) + "일째예요. 결혼을 축하해요!";
    loadGroups().then(function (G) {
      var c = checks(), html = "", now = null;
      STAGES.forEach(function (s, i) {
        var start = addMonths(d, s.from), end = s.to === 0 ? d : new Date(addMonths(d, s.to) - DAY);
        if (s.g === "g8") { start = new Date(+d + DAY); end = addMonths(d, s.to); }
        var gi = G[s.g] || { title: "", when: "", items: [] }, done = gi.items.filter(function (x) { return c[x.id]; }).length;
        var state = t > end ? "past" : t >= start ? "now" : "next";
        if (i === 0 && t < start) state = "early";
        if (state === "now" && !now) now = { s: s, gi: gi, start: start, end: end };
        html += '<li class="dd-step is-' + state + '"><div class="dd-step-when"><b>' + (gi.when || "") + '</b><span>' + fmtM(start) + " ~ " + fmtM(end) + '</span></div><div class="dd-step-body"><span class="dd-step-title"></span>' +
          '<span class="dd-step-meta">' + (gi.items.length ? (done === gi.items.length ? "✓ 모두 완료" : done + " / " + gi.items.length + " 완료") : "") + (state === "now" ? " · 지금 이 시기예요" : state === "past" && done < gi.items.length ? " · 놓친 일이 있는지 확인해 보세요" : "") + "</span></div></li>";
      });
      $("dd-steps").innerHTML = html;
      $("dd-steps").querySelectorAll(".dd-step-title").forEach(function (el, i) { el.textContent = (G[STAGES[i].g] || {}).title || ""; });
      if (!now && t < addMonths(d, -12)) now = { s: STAGES[0], gi: G.g1 || { title: "", items: [] }, start: addMonths(d, -12), end: new Date(addMonths(d, -10) - DAY), early: true };
      if (now && now.gi.items.length) {
        $("dd-now").hidden = false;
        $("dd-now-title").textContent = (now.early ? "미리 시작하면 좋은 일: " : "지금 할 일: ") + now.gi.title;
        $("dd-now-when").textContent = (now.gi.when ? now.gi.when + " · " : "") + fmtM(now.start) + " ~ " + fmtM(now.end);
        var ul = $("dd-now-list"); ul.innerHTML = "";
        now.gi.items.forEach(function (x) {
          var li = document.createElement("li");
          li.innerHTML = '<label><input type="checkbox"><span class="t"></span></label>';
          var cb = li.querySelector("input"), sp = li.querySelector(".t");
          sp.textContent = x.text; if (x.small) { var sm = document.createElement("small"); sm.textContent = x.small; sp.appendChild(sm); }
          cb.checked = !!c[x.id];
          cb.addEventListener("change", function () { var o = checks(); if (cb.checked) o[x.id] = 1; else delete o[x.id]; set(CKEY, JSON.stringify(o)); render(); });
          ul.appendChild(li);
        });
      }
    });
  }
  input.value = get(DKEY, "");
  input.addEventListener("change", function () { set(DKEY, parse(input.value) ? input.value : null); render(); });
  $("dd-clear").addEventListener("click", function () { input.value = ""; set(DKEY, null); render(); });
  render();
})();
