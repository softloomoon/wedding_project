/* 결혼 사주 · 커플 궁합 공통 화면 조각 (입력칸, 사주표, 오행 막대, 사진 저장) */
(function (G) {
  var S = G.WPSaju, T = G.WPSajuText;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var NOW_Y = new Date().getFullYear();
  /* 다국어: 한국어 원문을 열쇠로 번역해요 (i18n.js 가 없으면 원문 그대로) */
  var I = G.WPI18N, t = I ? I.t : function (k, v) { return v ? String(k).replace(/\{(\w+)\}/g, function (m, x) { return v[x] != null ? v[x] : m; }) : k; };
  var CJK = I && /^(ja|zh)/.test(I.lang);
  var AMPM = !!(I && I.lang !== "ko"), HH = "", MM = "";
  for (var hi = 1; hi <= 12; hi++) HH += "<option" + (hi === 12 ? " selected" : "") + ">" + hi + "</option>";
  for (var mi = 0; mi < 60; mi++) MM += "<option>" + (mi < 10 ? "0" : "") + mi + "</option>";
  var STEM_L = function (i) { return S.STEM_L ? S.STEM_L[i] : S.STEM[i]; }, BR_L = function (i) { return S.BR_L ? S.BR_L[i] : S.BR[i]; };

  /* 한 사람 입력칸. root 안에 그려요. 반환: { read() } */
  function form(root, o) {
    o = o || {};
    var id = o.id || "p", yOpts = "", mOpts = "", dOpts = "";
    /* 생년월일은 빈 칸에서 직접 고르게 해요 (미리 채워 두면 내 생일인 줄 알고 그대로 누르기 쉬워요) */
    var ph = function (ko, k) { return '<option value="" selected>' + (AMPM ? t(k) : ko) + "</option>"; };
    yOpts = ph("년", "태어난 해"); mOpts = ph("월", "태어난 달"); dOpts = ph("일", "태어난 날");
    for (var y = NOW_Y - 18; y >= 1930; y--) yOpts += '<option value="' + y + '">' + t("{y}년", { y: y }) + "</option>";
    for (var m = 1; m <= 12; m++) mOpts += '<option value="' + m + '">' + t("{m}월", { m: m, mn: "JanFebMarAprMayJunJulAugSepOctNovDec".substr(m * 3 - 3, 3) }) + "</option>";
    for (var d = 1; d <= 31; d++) dOpts += '<option value="' + d + '">' + t("{d}일", { d: d }) + "</option>";
    root.innerHTML =
      (o.title ? "<h2>" + esc(t(o.title)) + "</h2>" : "") +
      '<div class="f-row"><label class="f-label" for="' + id + '-name">' + t("이름") + " <small>" + t("(선택, 결과에만 보여요)") + '</small></label><input type="text" id="' + id + '-name" maxlength="10" placeholder="' + esc(t(o.namePh || "예: 지은")) + '" autocomplete="off"></div>' +
      '<div class="f-row"><span class="f-label">' + t("성별") + '</span><div class="seg" data-k="g" role="group" aria-label="' + t("성별") + '"><button type="button" data-v="f"' + (o.defG === "m" ? "" : ' class="on"') + ">" + t("여성") + '</button><button type="button" data-v="m"' + (o.defG === "m" ? ' class="on"' : "") + ">" + t("남성") + "</button></div></div>" +
      '<div class="f-row"><span class="f-label">' + t("생년월일") + '</span><div class="seg" data-k="cal" role="group" aria-label="' + t("양력 음력") + '"><button type="button" data-v="s" class="on">' + t("양력") + '</button><button type="button" data-v="l">' + t("음력") + "</button></div>" +
      '<div class="dates"><select id="' + id + '-y" aria-label="' + t("태어난 해") + '">' + yOpts + '</select><select id="' + id + '-m" aria-label="' + t("태어난 달") + '">' + mOpts + '</select><select id="' + id + '-d" aria-label="' + t("태어난 날") + '">' + dOpts + "</select></div>" +
      '<label class="chk" id="' + id + '-leapw" hidden><input type="checkbox" id="' + id + '-leap"> ' + t("윤달이에요") + "</label></div>" +
      '<div class="f-row"><label class="f-label" for="' + id + (AMPM ? "-ap" : "-t") + '">' + t("태어난 시각") + '</label><div class="time-row">' + (AMPM ? '<input type="hidden" id="' + id + '-t" value="12:00"><span class="ampm"><select id="' + id + '-ap" aria-label="AM/PM"><option>AM</option><option selected>PM</option></select><select id="' + id + '-hh" aria-label="Hour">' + HH + '</select><select id="' + id + '-mm" aria-label="Minute">' + MM + "</select></span>" : '<input type="time" id="' + id + '-t" value="12:00" disabled>') + '<label class="chk"><input type="checkbox" id="' + id + '-nt" checked> ' + t("시간을 몰라요") + "</label></div>" +
      '<p class="f-hint">' + t("시간을 모르면 시주(태어난 시의 기둥)를 빼고 봐요.") + "</p></div>" +
      '<p class="f-err" id="' + id + '-err" role="alert" hidden></p>';
    var $ = function (s) { return root.querySelector("#" + id + "-" + s); };
    var st = { g: o.defG || "f", cal: "s" };
    root.querySelectorAll(".seg").forEach(function (seg) {
      seg.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b) return;
        st[seg.dataset.k] = b.dataset.v;
        seg.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x === b); });
        if (seg.dataset.k === "cal") $("leapw").hidden = st.cal !== "l";
      });
    });
    /* 외국어판: 브라우저 시간 칸이 '오전/오후'로 나와서 AM/PM 고르기로 바꿔요. 값은 숨은 칸(HH:MM)에 넣어요 */
    function apSync() { if (!AMPM) return; var h = +$("hh").value % 12 + ($("ap").value === "PM" ? 12 : 0); $("t").value = (h < 10 ? "0" : "") + h + ":" + $("mm").value; }
    function apFill() { if (!AMPM) return; var v = ($("t").value || "12:00").split(":"), h = +v[0]; $("ap").value = h >= 12 ? "PM" : "AM"; $("hh").value = String(h % 12 || 12); $("mm").value = (v[1] || "00").slice(0, 2); }
    function apDis(on) { if (AMPM) ["ap", "hh", "mm"].forEach(function (k) { $(k).disabled = on; }); }
    if (AMPM) ["ap", "hh", "mm"].forEach(function (k) { $(k).addEventListener("change", apSync); });
    $("nt").addEventListener("change", function () { $("t").disabled = this.checked; apDis(this.checked); });
    apDis(true);
    /* 생년월일을 다 골랐는지 (버튼 안내에 써요) */
    function ready() { return !!($("y").value && $("m").value && $("d").value); }
    function changed() { root.dispatchEvent(new Event("wp-form-change")); }
    ["y", "m", "d"].forEach(function (k) { $(k).addEventListener("change", function () { if (ready()) $("err").hidden = true; changed(); }); });
    function read() {
      var y = +$("y").value, m = +$("m").value, d = +$("d").value, err = $("err"), solar;
      err.hidden = true;
      if (!ready()) {
        err.textContent = t("생년월일을 골라 주세요."); err.hidden = false;
        var miss = ["y", "m", "d"].filter(function (k) { return !$(k).value; })[0];
        try { $(miss).focus({ preventScroll: true }); err.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {}
        return null;
      }
      if (st.cal === "l") {
        var leap = $("leap").checked;
        if (leap && S.leapMonthOf(y) !== m) { err.textContent = t("{y}년 음력에는 윤{m}월이 없어요.", { y: y, m: m }) + (S.leapMonthOf(y) ? " " + t("(이 해의 윤달은 {l}월이에요)", { l: S.leapMonthOf(y) }) : ""); err.hidden = false; return null; }
        solar = S.lunarToSolar(y, m, d, leap);
        if (!solar) { err.textContent = t(leap ? "{y}년 음력 윤{m}월은 {n}일까지 있어요." : "{y}년 음력 {m}월은 {n}일까지 있어요.", { y: y, m: m, n: S.lunarMonthLen(y, m, leap) }); err.hidden = false; return null; }
      } else {
        var dt = new Date(Date.UTC(y, m - 1, d));
        if (dt.getUTCMonth() !== m - 1) { err.textContent = t("{m}월에는 {d}일이 없어요.", { m: m, d: d }); err.hidden = false; return null; }
        solar = { y: y, m: m, d: d };
      }
      var noT = $("nt").checked, tv = ($("t").value || "").split(":");
      var inp = { y: solar.y, m: solar.m, d: solar.d };
      if (!noT && tv.length === 2) { inp.hh = +tv[0]; inp.mm = +tv[1]; }
      var p = S.pillars(inp);
      return { name: ($("name").value || "").trim(), g: st.g, solar: solar, lunar: st.cal === "l" ? { y: y, m: m, d: d, leap: $("leap").checked } : null, p: p, c: S.counts(p) };
    }
    /* 입력값 그대로 꺼내고 채우기 (다른 사주 테스트로 넘어갈 때 다시 입력하지 않게) */
    function raw() { return { name: $("name").value, g: st.g, cal: st.cal, y: $("y").value, m: $("m").value, d: $("d").value, leap: $("leap").checked, t: $("t").value, nt: $("nt").checked }; }
    function fill(r) {
      if (!r) return false;
      $("name").value = r.name || ""; $("y").value = r.y; $("m").value = r.m; $("d").value = r.d; $("leap").checked = !!r.leap; $("t").value = r.t || "12:00"; $("nt").checked = !!r.nt; $("t").disabled = !!r.nt; apFill(); apDis(!!r.nt);
      root.querySelectorAll(".seg").forEach(function (seg) {
        var v = seg.dataset.k === "g" ? r.g : r.cal; if (!v) return; st[seg.dataset.k] = v;
        seg.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x.dataset.v === v); });
      });
      $("leapw").hidden = st.cal !== "l";
      changed();
      return true;
    }
    return { read: read, raw: raw, fill: fill, ready: ready, root: root };
  }

  function glyph(stemOrBr, isStem) {
    var el = isStem ? S.STEM_EL[stemOrBr] : S.BR_EL[stemOrBr], E = T.ELEM[el];
    var h = isStem ? S.STEM_H[stemOrBr] : S.BR_H[stemOrBr], k = isStem ? S.STEM[stemOrBr] : S.BR[stemOrBr];
    k = isStem ? STEM_L(stemOrBr) : BR_L(stemOrBr);
    var sub = isStem ? k + " · " + E.name : k + " · " + S.ANIMAL[stemOrBr];
    return '<div class="g" style="background:' + E.bg + ";color:" + E.color + '"><b>' + h + "</b><span>" + sub + "</span></div>";
  }
  /* 사주표: 시주 일주 월주 연주 순서 */
  function table(p) {
    var cols = [[t("시주"), p.hour], [t("일주"), p.day, true], [t("월주"), p.month], [t("연주"), p.year]];
    return '<div class="pt">' + cols.map(function (c) {
      if (!c[1]) return '<div class="col"><span class="h">' + c[0] + '</span><div class="empty">' + t("시간<br>모름") + '</div><div class="empty">—</div></div>';
      return '<div class="col' + (c[2] ? " me" : "") + '"><span class="h">' + c[0] + "</span>" + glyph(c[1][0], true) + glyph(c[1][1], false) + "</div>";
    }).join("") + '</div><ul class="pt-legend">' + T.ELEM.map(function (E) { return '<li><i style="background:' + E.color + '"></i>' + E.name + "</li>"; }).join("") + '</ul><p class="pt-cap">' + t("빨간 테두리가 나를 뜻하는 글자(일간)예요. 일간 아래 글자는 배우자 자리(일지)예요.") + "</p>";
  }
  /* 게이지 한 칸: 숫자는 색 막대 가운데에 써요. mirror 는 오른쪽에서 왼쪽으로 차요 */
  function gauge(v, max, E, mirror) {
    return '<span class="tr2' + (mirror ? " mirror" : "") + '">' + (v ? '<i style="width:' + (v / max * 100) + "%;background:" + E.color + '"><em>' + v + "</em></i>" : '<em class="none">0</em>') + "</span>";
  }
  /* 오행 배지·띠 얼굴 손그림 */
  var elImg = function (i, cls) { return '<img class="' + (cls || "elb") + '" src="/saju/img/el-' + i + '.webp" width="256" height="256" alt="">'; };
  var zdImg = function (br, cls) { return '<img class="' + (cls || "zimg") + '" src="/saju/img/zd-' + br + '.webp" width="256" height="256" alt="' + esc(t("{a}띠", { a: S.ANIMAL[br] })) + '">'; };
  var lab = function (E, i) { return '<span class="lab">' + elImg(i) + E.name + "</span>"; };
  function bars(c) {
    var max = Math.max.apply(null, c.concat([1]));
    return '<div class="cmp one">' + T.ELEM.map(function (E, i) { return lab(E, i) + gauge(c[i], max, E); }).join("") + "</div>";
  }
  /* 두 사람 오행 비교 막대 */
  function bars2(a, b, na, nb) {
    var max = Math.max.apply(null, a.concat(b, [1]));
    return '<div class="cmp"><span></span><b>' + esc(na) + "</b><b>" + esc(nb) + "</b>" + T.ELEM.map(function (E, i) { return lab(E, i) + gauge(a[i], max, E, true) + gauge(b[i], max, E); }).join("") + "</div>";
  }
  /* 일간 기질 카드: 그림 + 붓글씨 한자 + 기질 문구 */
  function dayCard(stem, who) {
    var D = T.DAY[stem], el = S.STEM_EL[stem], E = T.ELEM[el];
    return '<figure class="dm-card" style="background:' + E.bg + '"><img src="/saju/img/' + D.img + '.webp" width="480" height="480" alt="' + esc(t("{n} 그림", { n: D.nick })) + '">' +
      '<figcaption><span class="dm-h" style="color:' + E.color + '">' + S.STEM_H[stem] + S.EL_H[el] + "</span>" +
      "<b>" + (who ? esc(who) + " · " : "") + (I && I.lang !== "ko" ? S.STEM_H[stem] + S.EL_H[el] : S.STEM[stem] + S.EL[el]) + " · " + esc(D.nick) + '</b><span class="dm-t">' + esc(D.type) + "</span></figcaption></figure>";
  }
  /* 입춘 전(1월~2월 초)에 태어나 사주의 띠가 달력의 띠와 다를 때 안내 문구. 같으면 빈 문자열 */
  function ttiNote(P, who) {
    var y = P.solar.y, cal = ((y - 4) % 12 + 12) % 12, saju = P.p.year[1];
    if (cal === saju) return "";
    var L = S.solarToLunar(y, P.solar.m, P.solar.d), beforeSeol = L && L.y < y;
    var v = { n: who, a: S.ANIMAL[saju], c: S.ANIMAL[cal] };
    return t(who ? "{n} 님은 입춘(2월 4일 무렵) 전에 태어나 사주로는 {a}띠예요." : "입춘(2월 4일 무렵) 전에 태어나 사주로는 {a}띠예요.", v) + " " +
      t(beforeSeol ? "양력 해로 따지면 {c}띠예요." : "설날·양력 기준으로는 {c}띠예요.", v);
  }
  /* 가장 많은/부족한 오행 */
  function strongWeak(c) {
    var max = Math.max.apply(null, c), min = Math.min.apply(null, c);
    return { strong: c.map(function (v, i) { return v === max ? i : -1; }).filter(function (i) { return i > -1; }), weak: c.map(function (v, i) { return v === min ? i : -1; }).filter(function (i) { return i > -1; }), min: min, max: max };
  }
  var yearsOf = function (br, from, to) { var out = []; for (var y = from; y <= to; y++) if (((y - 4) % 12 + 12) % 12 === br) out.push(y); return out; };

  /* ── 결과 사진 ── */
  function wrapText(c, text, maxW) {
    if (CJK) {
      /* 일본어·중국어는 띄어쓰기가 없어서 글자 단위로 줄을 바꿔요 */
      var toks = String(text).match(/[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]|[^\s\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]+|\s+/g) || [], out = [], line = "";
      toks.forEach(function (w) {
        var n = line + w;
        if (c.measureText(n.trim()).width > maxW && line.trim()) {
          if (/^[、。，．！？）」』】,.!?)]$/.test(w)) { line = n; return; } /* 문장부호는 줄 머리에 두지 않아요 */
          out.push(line.trim()); line = /^\s+$/.test(w) ? "" : w;
        } else line = n;
      });
      if (line.trim()) out.push(line.trim()); return out;
    }
    var words = String(text).split(" "), lines = [], cur = "";
    words.forEach(function (w) { var t = cur ? cur + " " + w : w; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines;
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  /* d: {kicker, title, big, chips:[], sections:[{h, lines:[] }]} */
  function image(d) {
    var GF = I && I.font ? I.font.hand : '"Gaegu",cursive', FN = I && I.font ? I.font.body : '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    var sample = (d.title || "") + (d.kicker || "");
    var ld = document.fonts && document.fonts.load ? Promise.all([document.fonts.load("700 40px " + GF, sample), document.fonts.load("400 28px " + FN, sample), document.fonts.load("700 28px " + FN, sample)]).catch(function () {}) : Promise.resolve();
    var bigP = d.bigSvg ? new Promise(function (ok) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(d.bigSvg); }) : Promise.resolve(null);
    var heroP = d.hero ? new Promise(function (ok) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = d.hero.src; }) : Promise.resolve(null);
    return Promise.all([ld, heroP, bigP]).then(function (got) {
      var hero = got[1], bigIm = got[2];
      return new Promise(function (done) {
        var W = 1080, pad = 56, inner = W - pad * 2 - 96, cv = document.createElement("canvas"), c = cv.getContext("2d");
        /* 높이 먼저 재기 */
        c.font = "400 30px " + FN;
        var blocks = d.sections.map(function (s) { var ls = []; s.lines.forEach(function (l) { ls = ls.concat(wrapText(c, l, inner - 30)); }); return { h: s.h, ls: ls }; });
        var H = pad + 70 + 56 + (hero ? 330 : 0) + (bigIm ? 140 : d.big ? 120 : 0) + 90 + (d.chips && d.chips.length ? 70 : 0);
        blocks.forEach(function (b) { H += 62 + b.ls.length * 46 + 24; });
        /* 사주표: 칸 높이 150, 머리글 44, 이름 줄 50, 색 안내 50 */
        var PT = (d.pillars || []);
        PT.forEach(function (x) { H += (x.label ? 50 : 0) + 44 + 150 * 2 + 14 + 24; });
        if (PT.length) H += 60;
        H += 100 + pad;
        cv.width = W; cv.height = H;
        c.fillStyle = "#f8efe2"; c.fillRect(0, 0, W, H);
        c.save(); c.shadowColor = "rgba(58,36,48,.16)"; c.shadowBlur = 30; c.shadowOffsetY = 12; rr(c, pad, pad, W - pad * 2, H - pad * 2, 40); c.fillStyle = "#fffaf2"; c.fill(); c.restore();
        c.save(); c.setLineDash([12, 10]); c.lineWidth = 3; c.strokeStyle = "#a3265c"; rr(c, pad, pad, W - pad * 2, H - pad * 2, 40); c.stroke(); c.restore();
        var y = pad + 70, cx = W / 2, x0 = pad + 48;
        c.textAlign = "center"; c.fillStyle = "#a3265c"; c.font = "700 34px " + GF; c.fillText("✦ " + d.kicker + " ✦", cx, y); y += 56;
        if (hero) { rr(c, cx - 150, y - 10, 300, 290, 48); c.fillStyle = d.hero.bg || "#fdf3ea"; c.fill(); c.drawImage(hero, cx - 135, y - 5, 270, 270); y += 330; }
        if (bigIm) { c.drawImage(bigIm, cx - 302, y + 4, 604, 100); y += 140; }
        else if (d.big) { c.font = "700 110px " + GF; c.fillText(d.big, cx, y + 90); y += 120; }
        c.fillStyle = "#3a2430"; c.font = "700 52px " + GF; c.fillText(d.title, cx, y + 40); y += 90;
        if (d.chips && d.chips.length) {
          c.font = "700 26px " + FN; var ws = d.chips.map(function (t) { return c.measureText(t).width + 40; }), tot = ws.reduce(function (a, b) { return a + b + 12; }, -12), xx = cx - tot / 2;
          d.chips.forEach(function (t, i) { rr(c, xx, y - 6, ws[i], 46, 23); c.fillStyle = "#fdf3ea"; c.fill(); c.fillStyle = "#a3265c"; c.textAlign = "center"; c.fillText(t, xx + ws[i] / 2, y + 26); xx += ws[i] + 12; });
          y += 70;
        }
        /* 사주 여덟 글자 */
        if (PT.length) {
          var cw = (inner - 3 * 14) / 4, ch = 150;
          PT.forEach(function (x) {
            y += 10;
            if (x.label) { c.textAlign = "left"; c.fillStyle = "#a3265c"; c.font = "700 36px " + GF; c.fillText(x.label, x0, y + 30); y += 50; }
            var cols = [[t("시주"), x.p.hour], [t("일주"), x.p.day, 1], [t("월주"), x.p.month], [t("연주"), x.p.year]];
            c.textAlign = "center"; c.fillStyle = "#6e5660"; c.font = "700 24px " + FN;
            cols.forEach(function (col, i) { c.fillText(col[0], x0 + i * (cw + 14) + cw / 2, y + 26); });
            y += 44;
            [0, 1].forEach(function (row) {
              cols.forEach(function (col, i) {
                var cx0 = x0 + i * (cw + 14), cy0 = y + row * (ch + 14);
                if (!col[1]) {
                  rr(c, cx0, cy0, cw, ch, 22); c.fillStyle = "#f4ece4"; c.fill();
                  c.fillStyle = "#6e5660"; c.font = "400 24px " + FN; c.fillText(row ? "—" : t("시간 모름"), cx0 + cw / 2, cy0 + ch / 2 + 8); return;
                }
                var isStem = row === 0, v = col[1][row], el = isStem ? S.STEM_EL[v] : S.BR_EL[v], E = T.ELEM[el];
                rr(c, cx0, cy0, cw, ch, 22); c.fillStyle = E.bg; c.fill();
                if (col[2] && isStem) { c.lineWidth = 6; c.strokeStyle = "#a3265c"; rr(c, cx0 + 3, cy0 + 3, cw - 6, ch - 6, 20); c.stroke(); }
                c.fillStyle = E.color; c.font = '900 64px "Noto Serif KR","Noto Serif CJK KR","Batang","AppleMyungjo",serif';
                c.fillText(isStem ? S.STEM_H[v] : S.BR_H[v], cx0 + cw / 2, cy0 + 76);
                c.fillRect(cx0 + cw * 0.18, cy0 + 96, cw * 0.64, 2);
                c.font = "700 24px " + FN; c.fillText((isStem ? STEM_L(v) : BR_L(v)) + " · " + (isStem ? E.name : S.ANIMAL[v]), cx0 + cw / 2, cy0 + 132);
              });
            });
            y += ch * 2 + 14 + 24;
          });
          /* 색 안내 */
          c.font = "700 24px " + FN; c.textAlign = "left";
          var items = T.ELEM.map(function (E) { return { E: E, w: 26 + c.measureText(E.name).width }; }), totW = items.reduce(function (a, b) { return a + b.w + 26; }, -26), lx = cx - totW / 2;
          items.forEach(function (it) { c.fillStyle = it.E.color; c.beginPath(); c.arc(lx + 9, y + 18, 9, 0, Math.PI * 2); c.fill(); c.fillStyle = "#3a2430"; c.fillText(it.E.name, lx + 26, y + 27); lx += it.w + 26; });
          y += 60;
        }
        c.textAlign = "left";
        blocks.forEach(function (b) {
          y += 20; c.fillStyle = "#a3265c"; c.font = "700 36px " + GF; c.fillText(b.h, x0, y + 24); y += 42;
          c.fillStyle = "#3a2430"; c.font = "400 30px " + FN;
          b.ls.forEach(function (l) { c.fillText(l, x0 + 4, y + 30); y += 46; });
          y += 24;
        });
        c.textAlign = "center"; c.fillStyle = "#6e5660"; c.font = "400 24px " + FN; c.fillText(t("재미로 보는 사주예요") + " · wedding-project.com", cx, H - pad - 64);
        c.fillStyle = "#a3265c"; c.font = "700 32px " + GF; c.fillText("Wedding Project", cx, H - pad - 26);
        cv.toBlob(function (bl) { done(bl); }, "image/png");
      });
    });
  }
  function bindSave(btn, msg, wrap, make, fname) {
    btn.addEventListener("click", function () {
      msg.textContent = t("사진을 만드는 중이에요.");
      make().then(function (blob) {
        var url = URL.createObjectURL(blob);
        wrap.innerHTML = '<img src="' + url + '" alt="' + t("결과 사진") + '">';
        try { var a = document.createElement("a"); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); msg.textContent = t("사진을 저장했어요. 저장되지 않았다면 아래 사진을 길게 눌러 저장해 주세요."); }
        catch (e) { msg.textContent = t("아래 사진을 길게 눌러 저장해 주세요."); }
      }).catch(function () { msg.textContent = t("사진을 만들지 못했어요. 다시 시도해 주세요."); });
    });
  }
  /* 결과 화면을 그대로 찍어서 스토리·사진 비율(9:16)로 여러 장 나눠 저장해요.
     - 화면의 결과 칸을 복사해 보이지 않는 곳에 '페이지'로 채우고, 넘치면 다음 장으로 넘겨요 (긴 칸은 '이어서'로 나눠요)
     - 찍는 건 /saju/html-to-image.js (MIT) 가 해요. 누를 때만 불러와요 */
  var CAP_WS = [420, 450, 480, 510, 540, 570, 600], CAP_MAX = 4; /* 4장을 넘으면 폭을 넓혀 다시 나눠요 */
  function loadLib() {
    if (G.htmlToImage) return Promise.resolve(G.htmlToImage);
    return new Promise(function (ok, no) { var s = document.createElement("script"); s.src = "/saju/html-to-image.js"; s.onload = function () { ok(G.htmlToImage); }; s.onerror = no; document.head.appendChild(s); });
  }
  /* 손글씨 글꼴(Gaegu)과 한자 붓글씨(Yuji Syuku)만 화면에 쓰인 글자 범위로 골라 넣어요. 본문은 휴대폰 기본 한글 글꼴로 그려져요. */
  var fontCSS = null;
  function inRange(ranges, cps) {
    return ranges.some(function (r) { var m = r.trim().replace(/^U\+/i, "").split("-"), a = parseInt(m[0].replace(/\?/g, "0"), 16), b = m[1] ? parseInt(m[1], 16) : parseInt(m[0].replace(/\?/g, "F"), 16); return cps.some(function (c) { return c >= a && c <= b; }); });
  }
  function handFontCSS(text) {
    if (fontCSS !== null) return Promise.resolve(fontCSS);
    var links = [].filter.call(document.querySelectorAll('link[rel="stylesheet"]'), function (l) { return /fonts\.googleapis\.com/.test(l.href); });
    if (!links.length || !G.fetch) return Promise.resolve(fontCSS = "");
    var cps = []; for (var i = 0; i < text.length; i++) { var c = text.charCodeAt(i); if (cps.indexOf(c) < 0) cps.push(c); }
    return Promise.all(links.map(function (l) { return fetch(l.href).then(function (r) { return r.text(); }).catch(function () { return ""; }); })).then(function (all) {
      var css = all.join("\n");
      var faces = (css.match(/@font-face\s*{[^}]*}/g) || []).filter(function (f) {
        if (!/font-family:\s*['"]?(Gaegu|Yuji Syuku)/i.test(f)) return false;
        var ur = /unicode-range:\s*([^;}]+)/.exec(f); return !ur || inRange(ur[1].split(","), cps);
      });
      return Promise.all(faces.map(function (f) {
        var u = /url\(([^)]+)\)/.exec(f); if (!u) return "";
        return fetch(u[1].replace(/['"]/g, "")).then(function (r) { return r.blob(); }).then(function (b) {
          return new Promise(function (ok) { var fr = new FileReader(); fr.onload = function () { ok(f.replace(u[0], "url(" + fr.result + ")")); }; fr.onerror = function () { ok(""); }; fr.readAsDataURL(b); });
        }).catch(function () { return ""; });
      }));
    }).then(function (list) { return (fontCSS = list.join("\n")); }).catch(function () { return (fontCSS = ""); });
  }
  var NOSPLIT = /^(P|H[1-6]|LI|TABLE|SVG|IMG|SPAN|B|A|BUTTON|CANVAS)$/;
  function splittable(n) {
    if (NOSPLIT.test(n.tagName) || n.children.length < 2) return false;
    for (var i = 0; i < n.childNodes.length; i++) if (n.childNodes[i].nodeType === 3 && n.childNodes[i].textContent.trim()) return false;
    return true;
  }
  function paginate(blocks, kicker, W, fill) {
    var stage = document.createElement("div");
    stage.className = "cap-stage"; stage.setAttribute("aria-hidden", "true");
    document.body.appendChild(stage);
    var pages = [], body;
    /* fill: 한 장에 채울 높이 비율 (장마다 고르게 나누려고 1보다 작게 줄여 봐요) */
    var fits = function () { return body.scrollHeight <= body.clientHeight * (fill || 1) + 1; };
    function newPage() {
      var pg = document.createElement("div"); pg.className = "cap-page"; pg.style.width = W + "px"; pg.style.height = Math.round(W * 16 / 9) + "px";
      pg.innerHTML = '<div class="cap-h"><span>✦ WEDDING PROJECT · ' + esc(kicker) + ' ✦</span><b class="cap-n"></b></div><section class="box result cap-body"></section><div class="cap-f">wedding-project.com</div>';
      stage.appendChild(pg); pages.push(pg); body = pg.querySelector(".cap-body");
    }
    function place(box, node) {
      box.appendChild(node);
      if (fits()) return null;
      var tall = node.offsetHeight, cs = getComputedStyle(node);
      /* 테두리·배경이 있는 카드는 한 덩어리로 봐요 */
      var boxy = parseFloat(cs.borderTopWidth) > 0 || cs.backgroundImage !== "none" || !/^(rgba\(0, 0, 0, 0\)|transparent)$/.test(cs.backgroundColor);
      box.removeChild(node);
      /* 작은 칸(260px 미만)이나 카드는 자르지 않고 통째로 다음 장으로 */
      /* 한 칸은 한 번만 나눠요 (두 장까지만 걸치게) */
      if (!splittable(node) || boxy || tall < 260 || node.hasAttribute("data-cap-rest")) return node;
      var trial = node.cloneNode(true), shell = trial.cloneNode(false), kids = [].slice.call(trial.children), rem = null, i = 0;
      box.appendChild(shell);
      for (; i < kids.length; i++) { rem = place(shell, kids[i]); if (rem) break; }
      if (!rem) return null;
      /* 다음 장으로 안내 문구만 넘어가면 어색하니 바로 앞 칸도 같이 넘기고, 장 끝에 소제목만 남지 않게 해요 */
      var moved = [], isHead = function (el) { return el && /^H[1-6]$/.test(el.tagName); };
      var notes = kids.slice(i);
      if (rem === kids[i] && notes.every(function (k) { return k.tagName === "P"; })) {
        /* 끝에 남은 짧은 안내 문구는 같은 장 아래 여백(안쪽 여백)에 붙여요 */
        notes.forEach(function (k) { shell.appendChild(k); });
        if (body.scrollHeight <= body.clientHeight * (fill || 1) + 24) return null;
        notes.forEach(function (k) { shell.removeChild(k); });
        if (i > 0 && kids[i - 1].parentNode === shell && kids[i - 1].offsetHeight < 140 && shell.children.length > 2) moved.unshift(shell.removeChild(kids[i - 1]));
      }
      while (shell.children.length > 1 && isHead(shell.lastElementChild)) moved.unshift(shell.removeChild(shell.lastElementChild));
      var useful = [].filter.call(shell.children, function (c) { return !isHead(c); }).length;
      if (!useful) { box.removeChild(shell); return node; }
      var rest = trial.cloneNode(false), head = shell.children[0];
      rest.setAttribute("data-cap-rest", "");
      if (isHead(head) && kids[0] === head) { var h = head.cloneNode(true); h.insertAdjacentHTML("beforeend", ' <small class="cap-cont">' + esc(t("이어서")) + "</small>"); rest.appendChild(h); }
      moved.forEach(function (m) { rest.appendChild(m); });
      if (rem.setAttribute) rem.setAttribute("data-cap-rest", "");
      rest.appendChild(rem); for (var j = i + 1; j < kids.length; j++) rest.appendChild(kids[j]);
      return rest;
    }
    newPage();
    var queue = blocks.map(function (b) { var c = b.cloneNode(true); c.querySelectorAll("ins,.adsbygoogle,script,button").forEach(function (x) { x.remove(); }); return c; });
    while (queue.length) {
      var blk = queue.shift(), rem = place(body, blk);
      if (!rem) continue;
      if (!body.children.length) { body.appendChild(rem); var k = body.clientHeight / body.scrollHeight; if (k < 1) rem.style.zoom = k; continue; }
      newPage(); queue.unshift(rem);
    }
    pages.forEach(function (pg, i) { pg.querySelector(".cap-n").textContent = (i + 1) + "/" + pages.length; });
    return { stage: stage, pages: pages };
  }
  function savePages(btn, msg, wrap, o) {
    var busy = false;
    btn.addEventListener("click", function () {
      if (busy) return; busy = true;
      msg.textContent = t("사진을 만드는 중이에요."); wrap.innerHTML = "";
      var blocks = o.blocks(), text = blocks.map(function (b) { return b.textContent; }).join("") + o.kicker + "WEDDINGPROJECT0123456789/ ·✦";
      Promise.all([loadLib(), handFontCSS(text)]).then(function (got) {
        var lib = got[0], css = got[1], P, W;
        for (var wi = 0; wi < CAP_WS.length; wi++) { W = CAP_WS[wi]; P = paginate(blocks, o.kicker, W, 1); if (P.pages.length <= CAP_MAX || wi === CAP_WS.length - 1) break; P.stage.remove(); }
        /* 장수는 그대로 두고, 한 장에 채우는 높이를 줄여 가며 장마다 내용이 고르게 들어가게 해요 */
        var lo = 0.55, hi = 1, N = P.pages.length;
        for (var it = 0; it < 7; it++) { var mid = (lo + hi) / 2, Q = paginate(blocks, o.kicker, W, mid); if (Q.pages.length <= N) { P.stage.remove(); P = Q; hi = mid; } else { Q.stage.remove(); lo = mid; } }
        /* 남는 공간은 소제목(섹션) 사이에 크게, 카드 사이에 조금씩 나눠서 장을 고르게 채워요 */
        P.pages.forEach(function (pg) {
          var bd = pg.querySelector(".cap-body"), items = [];
          [].forEach.call(bd.children, function (c, i) {
            if (i > 0) items.push([c, 3]);
            if (/(^| )sec( |$)/.test(c.className)) [].forEach.call(c.children, function (cc, j) { if (j > 1) items.push([cc, 1]); });
          });
          items.forEach(function (x) { x[2] = parseFloat(getComputedStyle(x[0]).marginTop) || 0; });
          /* 달 카드·띠 카드처럼 격자로 놓인 카드 사이(세로 간격)도 같이 벌려요 */
          var grids = [].map.call(bd.querySelectorAll(".months,.zgrid,.fields,.plan,.years"), function (g) { return [g, parseFloat(getComputedStyle(g).rowGap) || 0]; });
          var apply = function (k) { items.forEach(function (x) { x[0].style.marginTop = (x[2] + Math.min(k * x[1], x[1] > 1 ? 56 : 20)) + "px"; }); grids.forEach(function (g) { g[0].style.rowGap = (g[1] + Math.min(k, 18)) + "px"; }); };
          var lo = 0, hi = 40;
          for (var it = 0; it < 8; it++) { var k = (lo + hi) / 2; apply(k); if (bd.scrollHeight <= bd.clientHeight + 1) lo = k; else hi = k; }
          apply(lo);
          bd.style.justifyContent = "center";
        });
        var opt = { pixelRatio: 1, canvasWidth: 1080, canvasHeight: 1920, width: W, height: Math.round(W * 16 / 9), backgroundColor: getComputedStyle(document.body).backgroundColor || "#f8efe2", cacheBust: false };
        if (css) opt.fontEmbedCSS = css; else opt.skipFonts = true;
        var safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
        var shots = [];
        var chain = P.pages.reduce(function (p, pg) {
          return p.then(function () { return (safari ? lib.toBlob(pg, opt) : Promise.resolve()).then(function () { return lib.toBlob(pg, opt); }); }).then(function (b) { shots.push(b); });
        }, Promise.resolve());
        return chain.then(function () { P.stage.remove(); return shots; }, function (e) { P.stage.remove(); throw e; });
      }).then(function (shots) {
        busy = false;
        var files = shots.map(function (b, i) { return new File([b], o.fname + "-" + (i + 1) + ".png", { type: "image/png" }); });
        var urls = shots.map(function (b) { return URL.createObjectURL(b); });
        wrap.innerHTML = '<div class="cap-list">' + urls.map(function (u, i) { return '<img src="' + u + '" alt="' + esc(t("결과 사진 {n}", { n: i + 1 })) + '">'; }).join("") + "</div>";
        var touch = "ontouchstart" in G || navigator.maxTouchPoints > 0;
        if (touch && navigator.canShare && navigator.canShare({ files: files })) {
          var sb = document.createElement("button"); sb.type = "button"; sb.className = "btn sm cap-share";
          sb.textContent = t("📥 사진 {n}장 한 번에 저장", { n: files.length });
          sb.addEventListener("click", function () { navigator.share({ files: files }).catch(function () {}); });
          wrap.insertBefore(sb, wrap.firstChild);
          msg.textContent = t("사진 {n}장을 만들었어요. 아래 버튼을 눌러 '이미지 저장'을 고르거나, 사진을 길게 눌러 저장해 주세요.", { n: files.length });
          return;
        }
        urls.forEach(function (u, i) { setTimeout(function () { var a = document.createElement("a"); a.href = u; a.download = files[i].name; document.body.appendChild(a); a.click(); a.remove(); }, i * 350); });
        msg.textContent = t("사진 {n}장을 저장했어요. 저장되지 않았다면 아래 사진을 길게 눌러(또는 오른쪽 클릭) 저장해 주세요.", { n: files.length });
      }).catch(function () { busy = false; msg.textContent = t("사진을 만들지 못했어요. 다시 시도해 주세요."); });
    });
  }
  /* X·Threads·LINE 공유 (각 서비스의 공식 공유 주소) */
  var SNS = [
    ["x", "X", "https://x.com/intent/tweet?text={t}&url={u}"],
    ["th", "Threads", "https://www.threads.com/intent/post?text={t}&url={u}"],
    ["line", "LINE", "https://social-plugins.line.me/lineit/share?url={u}&text={t}"]
  ];
  function bindShare(btn, msg, url, text) {
    var row = btn.parentNode, box = document.createElement("div");
    box.className = "sns"; box.setAttribute("aria-label", t("SNS로 공유"));
    SNS.forEach(function (s) {
      var a = document.createElement("a");
      a.className = "sns-" + s[0]; a.textContent = s[1]; a.target = "_blank"; a.rel = "noopener";
      a.href = s[2].replace("{t}", encodeURIComponent(text)).replace("{u}", encodeURIComponent(url));
      a.setAttribute("aria-label", t("{s}에 공유", { s: s[1] }));
      box.appendChild(a);
    });
    if (row && row.parentNode) row.parentNode.insertBefore(box, row.nextSibling);
    var note = document.createElement("p");
    note.className = "share-note"; note.textContent = t("🔒 게임 링크만 공유돼요. 내 결과는 보이지 않아요. 결과를 보여 주고 싶다면 📷 사진으로 저장해 주세요.");
    if (box.parentNode) box.parentNode.insertBefore(note, box.nextSibling);
    btn.addEventListener("click", function () {
      if (navigator.share) { navigator.share({ title: text, text: text, url: url }).catch(function () {}); return; }
      var done = function () { msg.textContent = t("링크를 복사했어요. 원하는 곳에 붙여 넣어 주세요."); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { msg.textContent = url; }); else msg.textContent = url;
    });
  }
  /* 2027 정미년(양의 해) 점수 아이콘 */
  function sheep(on) {
  /* 받은 점수: 하얀 양 + 옅은 검은 테두리 / 남은 점수: 흐린 양 */
  var O = on ? "#a0929a" : "#ddd3d3", W = on ? "#ffffff" : "#f7f2ef", F = on ? "#fffaf6" : "#f7f2ef", E = on ? "#3a2a31" : "#d9cfcf", L = on ? "#7a6a70" : "#e2d9d8", K = on ? "#f7bfcc" : "#f3e7e4";
  var wool = [[30,46,15],[46,38,16],[64,38,16],[78,48,14],[72,63,15],[54,68,16],[36,64,15],[50,52,18]];
  var top = [[54,31,9],[45,33,7],[63,33,7]];
  var circ = function (a, fill, sw) { return a.map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="' + fill + '"' + (sw ? ' stroke="' + O + '" stroke-width="' + sw + '"' : "") + "/>"; }).join(""); };
  var ear = function (x, rot, fill, sw) { return '<ellipse cx="' + x + '" cy="44" rx="11" ry="5.5" fill="' + fill + '"' + (sw ? ' stroke="' + O + '" stroke-width="' + sw + '"' : "") + ' transform="rotate(' + rot + " " + x + ' 44)"/>'; };
  return '<svg viewBox="0 0 108 100" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="36" y="72" width="8" height="20" rx="4" fill="' + L + '"/><rect x="64" y="72" width="8" height="20" rx="4" fill="' + L + '"/>' +
    circ(wool, W, 4) + circ(wool, W) +
    ear(22, -25, F, 2.6) + ear(86, 25, F, 2.6) +
    '<ellipse cx="54" cy="50" rx="17" ry="20" fill="' + F + '" stroke="' + O + '" stroke-width="2.4"/>' +
    circ(top, W, 3.4) + circ(top, W) +
    '<circle cx="47" cy="48" r="2.8" fill="' + E + '"/><circle cx="61" cy="48" r="2.8" fill="' + E + '"/>' +
    '<ellipse cx="42" cy="57" rx="3.6" ry="2.2" fill="' + K + '"/><ellipse cx="66" cy="57" rx="3.6" ry="2.2" fill="' + K + '"/>' +
    '<path d="M51.5 55.5 h5 l-2.5 2.8 z" fill="' + E + '" stroke="' + E + '" stroke-width="1.2" stroke-linejoin="round"/>' +
    '<path d="M54 58.3 v2.2 M54 60.5 q-2.6 2.6 -5 0.4 M54 60.5 q2.6 2.6 5 0.4" stroke="' + E + '" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>';
  }
  /* 양 n마리 + 흐린 양 (5-n)마리를 한 장의 SVG로 (사진 저장용) */
  function sheepRow(n) {
    var out = "";
    for (var i = 0; i < 5; i++) out += sheep(i < n).replace("<svg ", '<svg x="' + i * 124 + '" y="0" width="108" height="100" ');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="604" height="100" viewBox="0 0 604 100">' + out + "</svg>";
  }
  /* 한 줄에 들어가게 글자 크기를 줄여요 (휴대폰에서 이름·생일 줄) */
  function fitLine(el, min) {
    if (!el) return;
    el.style.whiteSpace = "nowrap"; el.style.fontSize = "";
    if (!el.clientWidth) return;
    var fs = parseFloat(getComputedStyle(el).fontSize), lo = min || 12;
    while (el.scrollWidth > el.clientWidth + 1 && fs > lo) { fs -= 0.5; el.style.fontSize = fs + "px"; }
    if (el.scrollWidth > el.clientWidth + 1) el.style.whiteSpace = "";
  }
  var MEKEY = "wp-saju-me";
  /* 생년월일을 다 고르기 전에는 버튼을 흐리게 하고 무엇이 빠졌는지 버튼에 적어요. 눌러도 빈 칸을 알려 줘요 */
  function gate(btn, forms) {
    var label = t(btn.textContent.replace(/\s+/g, " ").trim());
    function upd() {
      var ok = forms.every(function (F) { return F.ready(); });
      btn.classList.toggle("wait", !ok); btn.setAttribute("aria-disabled", ok ? "false" : "true");
      if (!btn.disabled) btn.textContent = ok ? label : t("생년월일을 골라 주세요");
    }
    forms.forEach(function (F) { F.root.addEventListener("wp-form-change", upd); });
    upd();
    return upd;
  }
  /* 결과 맨 위(점수 바로 아래)에도 저장·공유 버튼을 둬요. 휴대폰에서 긴 결과를 끝까지 내리지 않아도 되게요.
     누르면 아래쪽 원래 버튼을 대신 눌러 주고, 안내 문구도 위에 같이 보여 줘요 */
  function quick(after, saveBtn, shareBtn, msg) {
    if (!after) return;
    var box = document.createElement("div"); box.className = "actions quick";
    box.innerHTML = '<div class="row"></div><p class="save-msg" role="status"></p>';
    var row = box.firstChild, note = box.lastChild;
    [saveBtn, shareBtn].forEach(function (src, i) {
      if (!src) return;
      var b = document.createElement("button"); b.type = "button"; b.className = src.className; b.textContent = src.textContent;
      b.addEventListener("click", function () {
        src.click();
        /* 사진은 아래쪽에 만들어지니 그쪽으로 내려가요 */
        if (i === 0) setTimeout(function () { try { msg.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) {} }, 60);
      });
      row.appendChild(b);
    });
    if (row.children.length === 1) row.style.gridTemplateColumns = "1fr";
    if (msg && window.MutationObserver) new MutationObserver(function () { note.textContent = msg.textContent; }).observe(msg, { childList: true, characterData: true, subtree: true });
    after.parentNode.insertBefore(box, after.nextSibling);
  }
  function saveMe(F, key) { try { sessionStorage.setItem(key || MEKEY, JSON.stringify(F.raw())); } catch (e) {} }
  function loadMe(key) { try { return JSON.parse(sessionStorage.getItem(key || MEKEY) || "null"); } catch (e) { return null; } }
  G.WPSajuUI = { gate: gate, quick: quick, ttiNote: ttiNote, elImg: elImg, zdImg: zdImg, dayCard: dayCard, saveMe: saveMe, loadMe: loadMe, YOUKEY: "wp-saju-you", form: form, table: table, bars: bars, bars2: bars2, strongWeak: strongWeak, yearsOf: yearsOf, image: image, bindSave: bindSave, savePages: savePages, bindShare: bindShare, esc: esc, sheep: sheep, sheepRow: sheepRow, fitLine: fitLine };
})(window);
