/* 하객 명단 관리표 (/info/guests/) — 이 기기(localStorage 'wp-guests-v1')에만 저장해요. */
(function () {
  var KEY = "wp-guests-v1", $ = function (id) { return document.getElementById(id); };
  var REL = ["가족·친척", "친구", "회사", "지인", "기타"], ATT = ["미정", "참석", "불참"];
  var st = { rows: [], price: "", min: "" }, filter = "all";
  try { var o = JSON.parse(localStorage.getItem(KEY) || "null"); if (o && o.rows) st = o; } catch (e) {}
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  var won = function (n) { return Math.round(n).toLocaleString("ko-KR"); };
  var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  var opt = function (list, v) { return list.map(function (x) { return "<option" + (x === v ? " selected" : "") + ">" + x + "</option>"; }).join(""); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  function summary() {
    var R = st.rows, n = R.length, inv = 0, yes = 0, maybe = 0, money = 0, sides = { 신랑: 0, 신부: 0 };
    R.forEach(function (r) {
      if (r.inv) inv++; var p = Math.max(0, +r.n || 0);
      if (r.att === "참석") yes += p; else if (r.att === "미정") maybe += p;
      money += Math.max(0, +r.gift || 0); sides[r.side] = (sides[r.side] || 0) + 1;
    });
    var price = +st.price || 0, min = +st.min || 0, h = "";
    var card = function (k, v, s) { return '<div class="gs-card"><span>' + k + "</span><b>" + v + "</b>" + (s ? "<small>" + s + "</small>" : "") + "</div>"; };
    h += card("하객", n + "명", "신랑 " + sides["신랑"] + " · 신부 " + sides["신부"]);
    h += card("청첩장 전달", inv + " / " + n, n ? Math.round(inv / n * 100) + "%" : "");
    h += card("참석 확정 인원", yes + "명", maybe ? "미정 " + maybe + "명 더" : "");
    if (price) {
      var eat = Math.max(yes, min), s = min && yes < min ? "보증 " + min + "명 기준" : min ? "보증 " + min + "명보다 " + (yes - min) + "명 많아요" : "";
      h += card("예상 식대", won(eat * price) + "원", s + (maybe && yes + maybe > Math.max(yes, min) ? (s ? " · " : "") + "미정 포함 " + won(Math.max(yes + maybe, min) * price) + "원" : ""));
    }
    var gn = R.filter(function (r) { return +r.gift > 0; }).length;
    h += card("받은 축의금", won(money) + "원", gn ? gn + "명이 보냈어요" : "");
    $("gs-sum").innerHTML = h;
  }
  function render() {
    var rows = st.rows.filter(function (r) { return filter === "all" || r.side === filter; });
    $("gs-body").innerHTML = rows.map(function (r) {
      return '<tr data-id="' + r.id + '">' +
        '<td data-l="이름"><input data-k="name" value="' + esc(r.name) + '" aria-label="이름"></td>' +
        '<td data-l="쪽"><select data-k="side" aria-label="쪽">' + opt(["신랑", "신부"], r.side) + "</select></td>" +
        '<td data-l="관계"><select data-k="rel" aria-label="관계">' + opt(REL, r.rel) + "</select></td>" +
        '<td data-l="청첩장" class="c"><label class="gs-chk"><input type="checkbox" data-k="inv"' + (r.inv ? " checked" : "") + ' aria-label="청첩장 전달"><span>전달</span></label></td>' +
        '<td data-l="참석"><select data-k="att" class="att-' + (ATT.indexOf(r.att)) + '" aria-label="참석">' + opt(ATT, r.att) + "</select></td>" +
        '<td data-l="인원"><input data-k="n" type="number" min="0" inputmode="numeric" value="' + esc(r.n) + '" aria-label="인원"></td>' +
        '<td data-l="축의금"><input data-k="gift" type="number" min="0" step="10000" inputmode="numeric" value="' + esc(r.gift) + '" placeholder="0" aria-label="축의금"></td>' +
        '<td data-l="메모" class="memo"><input data-k="memo" value="' + esc(r.memo) + '" aria-label="메모"></td>' +
        '<td class="c del"><button type="button" class="gs-del" aria-label="' + esc(r.name) + ' 삭제">✕</button></td></tr>';
    }).join("");
    $("gs-empty").hidden = st.rows.length > 0;
    summary();
  }
  $("gs-body").addEventListener("input", function (e) {
    var k = e.target.getAttribute("data-k"), tr = e.target.closest("tr"); if (!k || !tr) return;
    var r = st.rows.find(function (x) { return x.id === tr.getAttribute("data-id"); }); if (!r) return;
    r[k] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    if (k === "att") e.target.className = "att-" + ATT.indexOf(r.att);
    save(); summary();
    if (k === "side" && filter !== "all") render();
  });
  $("gs-body").addEventListener("change", function (e) { if (e.target.type === "checkbox") $("gs-body").dispatchEvent(new Event("input")); });
  $("gs-body").addEventListener("click", function (e) {
    var b = e.target.closest(".gs-del"); if (!b) return;
    var id = b.closest("tr").getAttribute("data-id");
    st.rows = st.rows.filter(function (x) { return x.id !== id; }); save(); render();
  });
  function add() {
    var names = $("gs-names").value.split(/[\n,，]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    if (!names.length) { $("gs-names").focus(); return; }
    names.forEach(function (nm) { st.rows.push({ id: uid(), name: nm, side: $("gs-side").value, rel: $("gs-rel").value, inv: false, att: "미정", n: 1, gift: "", memo: "" }); });
    $("gs-names").value = ""; $("gs-names").rows = 1; save(); render();
  }
  $("gs-addbtn").addEventListener("click", add);
  $("gs-names").addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); add(); } });
  $("gs-names").addEventListener("input", function () { this.rows = Math.min(6, Math.max(1, this.value.split("\n").length)); });
  document.querySelectorAll(".gs-filter button").forEach(function (b) {
    b.addEventListener("click", function () { filter = b.getAttribute("data-f"); document.querySelectorAll(".gs-filter button").forEach(function (x) { x.classList.toggle("on", x === b); }); render(); });
  });
  ["price", "min"].forEach(function (k) { var el = $("gs-" + k); el.value = st[k] || ""; el.addEventListener("input", function () { st[k] = el.value; save(); summary(); }); });
  $("gs-reset").addEventListener("click", function () {
    if (!st.rows.length) return;
    var b = $("gs-reset");
    if (b.dataset.sure) { st.rows = []; save(); render(); b.textContent = "모두 지우기"; delete b.dataset.sure; return; }
    b.dataset.sure = 1; b.textContent = "정말 지울까요? 한 번 더 누르기";
    setTimeout(function () { if (b.dataset.sure) { delete b.dataset.sure; b.textContent = "모두 지우기"; } }, 4000);
  });
  $("gs-xlsx").addEventListener("click", function () {
    if (!window.WPTableXlsx) return;
    var R = st.rows, yes = 0, maybe = 0, money = 0, inv = 0;
    R.forEach(function (r) { var p = +r.n || 0; if (r.att === "참석") yes += p; else if (r.att === "미정") maybe += p; money += +r.gift || 0; if (r.inv) inv++; });
    var price = +st.price || 0, min = +st.min || 0, n = R.length;
    var summ = [["하객 수", n], ["청첩장 전달", inv], ["참석 확정 인원", n ? { f: 'SUMIF(E{a}:E{b},"참석",F{a}:F{b})', v: yes } : 0], ["미정 인원", maybe]];
    if (price) { summ.push(["1인 식대(원)", price]); if (min) summ.push(["보증 인원", min]); summ.push(["예상 식대(원)", Math.max(yes, min) * price]); }
    summ.push(["받은 축의금 합계(원)", n ? { f: "SUM(G{a}:G{b})", v: money } : 0]);
    var d = new Date(), stamp = d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate();
    var blob = WPTableXlsx({
      sheetName: "하객 명단", title: "하객 명단", subtitle: "웨딩 프로젝트 · " + stamp + " 기준",
      head: ["이름", "쪽", "관계", "청첩장", "참석", "인원", "축의금(원)", "메모"], widths: [14, 8, 12, 9, 9, 8, 14, 30], numCols: [5, 6],
      rows: R.map(function (r) { return [r.name, r.side, r.rel, r.inv ? "전달" : "", r.att, +r.n || 0, r.gift === "" || r.gift == null ? "" : +r.gift || 0, r.memo || ""]; }),
      summary: summ
    });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "하객명단.xlsx";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  });
  render();
})();
