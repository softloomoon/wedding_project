/* 체크리스트 → 엑셀(.xlsx) 받기. info/xlsx.js 의 WPTableXlsx 를 써요.
   scope 안의 .cl-group 마다 시기·단계·할 일·설명·완료(체크했으면 ✓)를 한 줄씩 넣어요.
   엑셀에서 '완료' 칸에 ✓를 넣거나 지우면 위쪽 '완료한 일' 숫자가 다시 계산돼요. */
window.WPChecklistXlsx = function (scope, title, file) {
  if (!window.WPTableXlsx) return;
  var rows = [], done = 0;
  scope.querySelectorAll(".cl-group").forEach(function (g) {
    var when = (g.querySelector(".step-when") || {}).textContent || "";
    var stage = (g.querySelector(".cl-head h2") || {}).textContent || "";
    g.querySelectorAll(".cl li").forEach(function (li) {
      var t = li.querySelector(".t"), sm = t && t.querySelector("small"), box = li.querySelector("input");
      var name = t ? Array.prototype.filter.call(t.childNodes, function (n) { return n !== sm; }).map(function (n) { return n.textContent; }).join("").trim() : "";
      if (box && box.checked) done++;
      rows.push([when, stage, name, sm ? sm.textContent : "", box && box.checked ? "✓" : ""]);
    });
  });
  var d = new Date(), stamp = d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate();
  var blob = WPTableXlsx({
    sheetName: "체크리스트", title: title, subtitle: "웨딩 프로젝트 · " + stamp + " 기준 · 완료 칸에 ✓를 넣어 체크해요",
    head: ["시기", "단계", "할 일", "설명", "완료"], widths: [16, 26, 44, 40, 8],
    rows: rows,
    summary: [["할 일", rows.length], ["완료한 일", rows.length ? { f: 'COUNTIF(E{a}:E{b},"✓")', v: done } : 0]]
  });
  var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file;
  document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
};
