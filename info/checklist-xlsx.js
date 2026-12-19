/* 체크리스트 → 엑셀(.xlsx) 받기. info/xlsx.js 의 WPTableXlsx 를 써요.
   scope 안의 .cl-group 마다 단계·시기·할 일·설명·완료(체크했으면 ✓)를 한 줄씩 넣어요. 단계와 시기 칸은 묶음마다 하나로 합치고, 단계가 바뀌면 구분선을 그어요.
   엑셀에서 '완료' 칸을 누르면 ▼ 목록이 나와요. ✓를 고르거나 지우면 위쪽 '완료한 일' 숫자가 다시 계산돼요. */
window.WPChecklistXlsx = function (scope, title, file) {
  if (!window.WPTableXlsx) return;
  var rows = [], done = 0;
  scope.querySelectorAll(".cl-group").forEach(function (g) {
    var when = (g.querySelector(".step-when") || {}).textContent || "";
    /* "D-12~10개월"처럼 큰 숫자가 앞이면 "D-10~12개월"로, 작은 숫자부터 보이게 */
    when = when.replace(/D-(\d+)~(\d+)/, function (m, x, y) { return +x > +y ? "D-" + y + "~" + x : m; });
    var stage = (g.querySelector(".cl-head h2") || {}).textContent || "";
    g.querySelectorAll(".cl li").forEach(function (li) {
      var t = li.querySelector(".t"), sm = t && t.querySelector("small"), box = li.querySelector("input");
      var name = t ? Array.prototype.filter.call(t.childNodes, function (n) { return n !== sm; }).map(function (n) { return n.textContent; }).join("").trim() : "";
      if (box && box.checked) done++;
      rows.push([stage, when, name, sm ? sm.textContent : "", box && box.checked ? "✓" : ""]);
    });
  });
  var d = new Date(), stamp = d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate();
  var blob = WPTableXlsx({
    sheetName: "체크리스트", title: title, subtitle: "웨딩 프로젝트 · " + stamp + " 기준 · 완료 칸을 누르고 ▼에서 ✓를 고르면 완료한 일이 늘어나요",
    head: ["단계", "시기", "할 일", "설명", "완료"], widths: [24, 15, 44, 40, 8], mergeCols: [0, 1], groupCol: 0, rowHeight: 22, indentCols: [2, 3], listCols: { 4: ["✓"] }, listPrompt: "▼를 눌러 ✓를 고르면 완료로 세어요. 지우면 다시 할 일이 돼요.",
    rows: rows,
    summary: [["할 일", rows.length], ["완료한 일", rows.length ? { f: 'COUNTIF(E{a}:E{b},"✓")', v: done } : 0]]
  });
  var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file;
  document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
};
