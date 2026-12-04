/* 결혼 사주 · 커플 궁합 공통 화면 조각 (입력칸, 사주표, 오행 막대, 사진 저장) */
(function (G) {
  var S = G.WPSaju, T = G.WPSajuText;
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var NOW_Y = new Date().getFullYear();

  /* 한 사람 입력칸. root 안에 그려요. 반환: { read() } */
  function form(root, o) {
    o = o || {};
    var id = o.id || "p", yOpts = "", mOpts = "", dOpts = "";
    for (var y = NOW_Y - 18; y >= 1930; y--) yOpts += '<option value="' + y + '"' + (y === (o.defYear || 1995) ? " selected" : "") + ">" + y + "년</option>";
    for (var m = 1; m <= 12; m++) mOpts += '<option value="' + m + '">' + m + "월</option>";
    for (var d = 1; d <= 31; d++) dOpts += '<option value="' + d + '">' + d + "일</option>";
    root.innerHTML =
      (o.title ? "<h2>" + esc(o.title) + "</h2>" : "") +
      '<div class="f-row"><label class="f-label" for="' + id + '-name">이름 <small>(선택, 결과에만 보여요)</small></label><input type="text" id="' + id + '-name" maxlength="10" placeholder="' + esc(o.namePh || "예: 지은") + '" autocomplete="off"></div>' +
      '<div class="f-row"><span class="f-label">성별</span><div class="seg" data-k="g" role="group" aria-label="성별"><button type="button" data-v="f"' + (o.defG === "m" ? "" : ' class="on"') + '>여성</button><button type="button" data-v="m"' + (o.defG === "m" ? ' class="on"' : "") + ">남성</button></div></div>" +
      '<div class="f-row"><span class="f-label">생년월일</span><div class="seg" data-k="cal" role="group" aria-label="양력 음력"><button type="button" data-v="s" class="on">양력</button><button type="button" data-v="l">음력</button></div>' +
      '<div class="dates"><select id="' + id + '-y" aria-label="태어난 해">' + yOpts + '</select><select id="' + id + '-m" aria-label="태어난 달">' + mOpts + '</select><select id="' + id + '-d" aria-label="태어난 날">' + dOpts + "</select></div>" +
      '<label class="chk" id="' + id + '-leapw" hidden><input type="checkbox" id="' + id + '-leap"> 윤달이에요</label></div>' +
      '<div class="f-row"><label class="f-label" for="' + id + '-t">태어난 시각</label><div class="time-row"><input type="time" id="' + id + '-t" value="12:00"><label class="chk"><input type="checkbox" id="' + id + '-nt"> 시간을 몰라요</label></div>' +
      '<p class="f-hint">시간을 모르면 시주(태어난 시의 기둥)를 빼고 봐요.</p></div>' +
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
    $("nt").addEventListener("change", function () { $("t").disabled = this.checked; });
    function read() {
      var y = +$("y").value, m = +$("m").value, d = +$("d").value, err = $("err"), solar;
      err.hidden = true;
      if (st.cal === "l") {
        var leap = $("leap").checked;
        if (leap && S.leapMonthOf(y) !== m) { err.textContent = y + "년 음력에는 윤" + m + "월이 없어요." + (S.leapMonthOf(y) ? " (이 해의 윤달은 " + S.leapMonthOf(y) + "월이에요)" : ""); err.hidden = false; return null; }
        solar = S.lunarToSolar(y, m, d, leap);
        if (!solar) { err.textContent = y + "년 음력 " + (leap ? "윤" : "") + m + "월은 " + S.lunarMonthLen(y, m, leap) + "일까지 있어요."; err.hidden = false; return null; }
      } else {
        var dt = new Date(Date.UTC(y, m - 1, d));
        if (dt.getUTCMonth() !== m - 1) { err.textContent = m + "월에는 " + d + "일이 없어요."; err.hidden = false; return null; }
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
      $("name").value = r.name || ""; $("y").value = r.y; $("m").value = r.m; $("d").value = r.d; $("leap").checked = !!r.leap; $("t").value = r.t || "12:00"; $("nt").checked = !!r.nt; $("t").disabled = !!r.nt;
      root.querySelectorAll(".seg").forEach(function (seg) {
        var v = seg.dataset.k === "g" ? r.g : r.cal; if (!v) return; st[seg.dataset.k] = v;
        seg.querySelectorAll("button").forEach(function (x) { x.classList.toggle("on", x.dataset.v === v); });
      });
      $("leapw").hidden = st.cal !== "l";
      return true;
    }
    return { read: read, raw: raw, fill: fill };
  }

  function glyph(stemOrBr, isStem) {
    var el = isStem ? S.STEM_EL[stemOrBr] : S.BR_EL[stemOrBr], E = T.ELEM[el];
    var h = isStem ? S.STEM_H[stemOrBr] : S.BR_H[stemOrBr], k = isStem ? S.STEM[stemOrBr] : S.BR[stemOrBr];
    var sub = isStem ? k + " · " + E.name : k + " · " + S.ANIMAL[stemOrBr];
    return '<div class="g" style="background:' + E.bg + ";color:" + E.color + '"><b>' + h + "</b><span>" + sub + "</span></div>";
  }
  /* 사주표: 시주 일주 월주 연주 순서 */
  function table(p) {
    var cols = [["시주", p.hour], ["일주", p.day, true], ["월주", p.month], ["연주", p.year]];
    return '<div class="pt">' + cols.map(function (c) {
      if (!c[1]) return '<div class="col"><span class="h">' + c[0] + '</span><div class="empty">시간<br>모름</div><div class="empty">—</div></div>';
      return '<div class="col' + (c[2] ? " me" : "") + '"><span class="h">' + c[0] + "</span>" + glyph(c[1][0], true) + glyph(c[1][1], false) + "</div>";
    }).join("") + '</div><ul class="pt-legend">' + T.ELEM.map(function (E) { return '<li><i style="background:' + E.color + '"></i>' + E.name + "</li>"; }).join("") + '</ul><p class="pt-cap">빨간 테두리가 나를 뜻하는 글자(일간)예요. 일간 아래 글자는 배우자 자리(일지)예요.</p>';
  }
  /* 게이지 한 칸: 숫자는 색 막대 가운데에 써요. mirror 는 오른쪽에서 왼쪽으로 차요 */
  function gauge(v, max, E, mirror) {
    return '<span class="tr2' + (mirror ? " mirror" : "") + '">' + (v ? '<i style="width:' + (v / max * 100) + "%;background:" + E.color + '"><em>' + v + "</em></i>" : '<em class="none">0</em>') + "</span>";
  }
  /* 오행 배지·띠 얼굴 손그림 */
  var elImg = function (i, cls) { return '<img class="' + (cls || "elb") + '" src="/saju/img/el-' + i + '.webp" width="256" height="256" alt="">'; };
  var zdImg = function (br, cls) { return '<img class="' + (cls || "zimg") + '" src="/saju/img/zd-' + br + '.webp" width="256" height="256" alt="' + S.ANIMAL[br] + '띠">'; };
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
    return '<figure class="dm-card" style="background:' + E.bg + '"><img src="/saju/img/' + D.img + '.webp" width="480" height="480" alt="' + esc(D.nick) + ' 그림">' +
      '<figcaption><span class="dm-h" style="color:' + E.color + '">' + S.STEM_H[stem] + S.EL_H[el] + "</span>" +
      "<b>" + (who ? esc(who) + " · " : "") + S.STEM[stem] + S.EL[el] + " · " + esc(D.nick) + '</b><span class="dm-t">' + esc(D.type) + "</span></figcaption></figure>";
  }
  /* 입춘 전(1월~2월 초)에 태어나 사주의 띠가 달력의 띠와 다를 때 안내 문구. 같으면 빈 문자열 */
  function ttiNote(P, who) {
    var y = P.solar.y, cal = ((y - 4) % 12 + 12) % 12, saju = P.p.year[1];
    if (cal === saju) return "";
    var L = S.solarToLunar(y, P.solar.m, P.solar.d), beforeSeol = L && L.y < y;
    return (who ? who + " 님은 " : "") + "입춘(2월 4일 무렵) 전에 태어나 사주로는 " + S.ANIMAL[saju] + "띠예요. " +
      (beforeSeol ? "양력 해로 따지면 " + S.ANIMAL[cal] + "띠예요." : "설날·양력 기준으로는 " + S.ANIMAL[cal] + "띠예요.");
  }
  /* 가장 많은/부족한 오행 */
  function strongWeak(c) {
    var max = Math.max.apply(null, c), min = Math.min.apply(null, c);
    return { strong: c.map(function (v, i) { return v === max ? i : -1; }).filter(function (i) { return i > -1; }), weak: c.map(function (v, i) { return v === min ? i : -1; }).filter(function (i) { return i > -1; }), min: min, max: max };
  }
  var yearsOf = function (br, from, to) { var out = []; for (var y = from; y <= to; y++) if (((y - 4) % 12 + 12) % 12 === br) out.push(y); return out; };

  /* ── 결과 사진 ── */
  function wrapText(c, text, maxW) {
    var words = String(text).split(" "), lines = [], cur = "";
    words.forEach(function (w) { var t = cur ? cur + " " + w : w; if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines;
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  /* d: {kicker, title, big, chips:[], sections:[{h, lines:[] }]} */
  function image(d) {
    var GF = '"Gaegu",cursive', FN = '"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    var ld = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 40px "Gaegu"'), document.fonts.load('400 28px "Noto Sans KR"'), document.fonts.load('700 28px "Noto Sans KR"')]).catch(function () {}) : Promise.resolve();
    var heroP = d.hero ? new Promise(function (ok) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = function () { ok(null); }; im.src = d.hero.src; }) : Promise.resolve(null);
    return Promise.all([ld, heroP]).then(function (got) {
      var hero = got[1];
      return new Promise(function (done) {
        var W = 1080, pad = 56, inner = W - pad * 2 - 96, cv = document.createElement("canvas"), c = cv.getContext("2d");
        /* 높이 먼저 재기 */
        c.font = "400 30px " + FN;
        var blocks = d.sections.map(function (s) { var ls = []; s.lines.forEach(function (l) { ls = ls.concat(wrapText(c, l, inner - 30)); }); return { h: s.h, ls: ls }; });
        var H = pad + 70 + 56 + (hero ? 330 : 0) + (d.big ? 120 : 0) + 90 + (d.chips && d.chips.length ? 70 : 0);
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
        if (d.big) { c.font = "700 110px " + GF; c.fillText(d.big, cx, y + 90); y += 120; }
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
            var cols = [["시주", x.p.hour], ["일주", x.p.day, 1], ["월주", x.p.month], ["연주", x.p.year]];
            c.textAlign = "center"; c.fillStyle = "#9a7d83"; c.font = "700 24px " + FN;
            cols.forEach(function (col, i) { c.fillText(col[0], x0 + i * (cw + 14) + cw / 2, y + 26); });
            y += 44;
            [0, 1].forEach(function (row) {
              cols.forEach(function (col, i) {
                var cx0 = x0 + i * (cw + 14), cy0 = y + row * (ch + 14);
                if (!col[1]) {
                  rr(c, cx0, cy0, cw, ch, 22); c.fillStyle = "#f4ece4"; c.fill();
                  c.fillStyle = "#9a7d83"; c.font = "400 24px " + FN; c.fillText(row ? "—" : "시간 모름", cx0 + cw / 2, cy0 + ch / 2 + 8); return;
                }
                var isStem = row === 0, v = col[1][row], el = isStem ? S.STEM_EL[v] : S.BR_EL[v], E = T.ELEM[el];
                rr(c, cx0, cy0, cw, ch, 22); c.fillStyle = E.bg; c.fill();
                if (col[2] && isStem) { c.lineWidth = 6; c.strokeStyle = "#a3265c"; rr(c, cx0 + 3, cy0 + 3, cw - 6, ch - 6, 20); c.stroke(); }
                c.fillStyle = E.color; c.font = '900 64px "Noto Serif KR","Noto Serif CJK KR","Batang","AppleMyungjo",serif';
                c.fillText(isStem ? S.STEM_H[v] : S.BR_H[v], cx0 + cw / 2, cy0 + 76);
                c.fillRect(cx0 + cw * 0.18, cy0 + 96, cw * 0.64, 2);
                c.font = "700 24px " + FN; c.fillText((isStem ? S.STEM[v] : S.BR[v]) + " · " + (isStem ? E.name : S.ANIMAL[v]), cx0 + cw / 2, cy0 + 132);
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
        c.textAlign = "center"; c.fillStyle = "#9a7d83"; c.font = "400 24px " + FN; c.fillText("재미로 보는 사주예요 · wedding-project.com", cx, H - pad - 64);
        c.fillStyle = "#a3265c"; c.font = "700 32px " + GF; c.fillText("Wedding Project", cx, H - pad - 26);
        cv.toBlob(function (bl) { done(bl); }, "image/png");
      });
    });
  }
  function bindSave(btn, msg, wrap, make, fname) {
    btn.addEventListener("click", function () {
      msg.textContent = "사진을 만드는 중이에요.";
      make().then(function (blob) {
        var url = URL.createObjectURL(blob);
        wrap.innerHTML = '<img src="' + url + '" alt="결과 사진">';
        try { var a = document.createElement("a"); a.href = url; a.download = fname; document.body.appendChild(a); a.click(); a.remove(); msg.textContent = "사진을 저장했어요. 저장되지 않았다면 아래 사진을 길게 눌러 저장해 주세요."; }
        catch (e) { msg.textContent = "아래 사진을 길게 눌러 저장해 주세요."; }
      }).catch(function () { msg.textContent = "사진을 만들지 못했어요. 다시 시도해 주세요."; });
    });
  }
  function bindShare(btn, msg, url, text) {
    btn.addEventListener("click", function () {
      if (navigator.share) { navigator.share({ title: text, text: text, url: url }).catch(function () {}); return; }
      var done = function () { msg.textContent = "링크를 복사했어요. 원하는 곳에 붙여 넣어 주세요."; };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { msg.textContent = url; }); else msg.textContent = url;
    });
  }
  var MEKEY = "wp-saju-me";
  function saveMe(F, key) { try { sessionStorage.setItem(key || MEKEY, JSON.stringify(F.raw())); } catch (e) {} }
  function loadMe(key) { try { return JSON.parse(sessionStorage.getItem(key || MEKEY) || "null"); } catch (e) { return null; } }
  G.WPSajuUI = { ttiNote: ttiNote, elImg: elImg, zdImg: zdImg, dayCard: dayCard, saveMe: saveMe, loadMe: loadMe, YOUKEY: "wp-saju-you", form: form, table: table, bars: bars, bars2: bars2, strongWeak: strongWeak, yearsOf: yearsOf, image: image, bindSave: bindSave, bindShare: bindShare, esc: esc };
})(window);
