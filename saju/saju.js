/* 사주 계산 (웨딩 프로젝트) — 모든 계산은 브라우저 안에서만 해요. 생년월일을 서버로 보내지 않아요.
   - 연주: 입춘 기준, 월주: 12절(입춘·경칩·청명…) 기준. 절기 시각은 태양 황경을 계산해서 구해요.
   - 시주: 태어난 시각을 서울(동경 127도) 기준 평균 태양시로 바꿔서 정해요. 밤 11시(태양시) 이후는 다음 날 자시로 봐요.
   - 음력: 한국 표준시 기준으로 합삭(초하루)과 중기를 계산해서 만든 음력이에요. 1930~2050년을 지원해요. */
(function (G) {
  var R = Math.PI / 180, DAY = 86400000;
  var STEM = "갑을병정무기경신임계", STEM_H = "甲乙丙丁戊己庚辛壬癸";
  var BR = "자축인묘진사오미신유술해", BR_H = "子丑寅卯辰巳午未申酉戌亥";
  var ANIMAL = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
  var EL = ["목", "화", "토", "금", "수"], EL_H = ["木", "火", "土", "金", "水"];
  var STEM_EL = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4], BR_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  /* 한국 표준시·서머타임 바뀐 시각 (UTC 밀리초, 분 단위 시차) */
  var TZ = [[-1262390400000, 540], [-681210000000, 600], [-672228000000, 540], [-654771600000, 600], [-640864800000, 540], [-623408400000, 600], [-609415200000, 540], [-588848400000, 600], [-577965600000, 540], [-498128400000, 510], [-462700800000, 570], [-451731600000, 510], [-429782400000, 570], [-418294800000, 510], [-399542400000, 570], [-387450000000, 510], [-368092800000, 570], [-356000400000, 510], [-336643200000, 570], [-324550800000, 510], [-305193600000, 570], [-293101200000, 510], [-264931200000, 540], [547578000000, 600], [560883600000, 540], [579027600000, 600], [592333200000, 540]];
  function offsetAtUtc(ms) { var o = 540; for (var i = 0; i < TZ.length; i++) { if (ms >= TZ[i][0]) o = TZ[i][1]; else break; } return o; }
  /* 시계에 적힌 한국 시각 → UTC (서머타임 포함) */
  function clockToUtc(y, m, d, hh, mm) {
    var guess = Date.UTC(y, m - 1, d, hh, mm) - 540 * 60000;
    for (var k = 0; k < 3; k++) guess = Date.UTC(y, m - 1, d, hh, mm) - offsetAtUtc(guess) * 60000;
    return guess;
  }
  /* 달력(음력 초하루 날짜)을 정할 때 쓰는 표준시: 1954~1961년은 동경 127.5도(+8:30), 그 밖에는 +9:00 */
  function calOffset(ms) { var o = offsetAtUtc(ms); return o === 510 || o === 570 ? 510 : 540; }
  var dayNo = function (ms) { return Math.floor((ms + calOffset(ms) * 60000) / DAY); };

  var jdOf = function (ms) { return ms / DAY + 2440587.5; }, msOf = function (jd) { return (jd - 2440587.5) * DAY; };
  function deltaT(y) { /* 초 */
    var t;
    if (y < 1941) { t = y - 1920; return 21.20 + 0.84493 * t - 0.0761 * t * t + 0.0020936 * t * t * t; }
    if (y < 1961) { t = y - 1950; return 29.07 + 0.407 * t - t * t / 233 + t * t * t / 2547; }
    if (y < 1986) { t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - t * t * t / 718; }
    if (y < 2005) { t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t + 0.000651814 * t * t * t * t + 0.00002373599 * Math.pow(t, 5); }
    t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  var n360 = function (x) { x %= 360; return x < 0 ? x + 360 : x; };
  /* 태양의 겉보기 황경: VSOP87 지구 황경 급수 (Meeus, Astronomical Algorithms 부록 III) + 장동·광행차 */
  var VL = [
    [[175347046,0,0],[3341656,4.6692568,6283.07585],[34894,4.6261,12566.1517],[3497,2.7441,5753.3849],[3418,2.8289,3.5231],[3136,3.6277,77713.7715],[2676,4.4181,7860.4194],[2343,6.1352,3930.2097],[1324,0.7425,11506.7698],[1273,2.0371,529.691],[1199,1.1096,1577.3435],[990,5.233,5884.927],[902,2.045,26.298],[857,3.508,398.149],[780,1.179,5223.694],[753,2.533,5507.553],[505,4.583,18849.228],[492,4.205,775.523],[357,2.92,0.067],[317,5.849,11790.629],[284,1.899,796.298],[271,0.315,10977.079],[243,0.345,5486.778],[206,4.806,2544.314],[205,1.869,5573.143],[202,2.458,6069.777],[156,0.833,213.299],[132,3.411,2942.463],[126,1.083,20.775],[115,0.645,0.98],[103,0.636,4694.003],[102,0.976,15720.839],[102,4.267,7.114],[99,6.21,2146.17],[98,0.68,155.42],[86,5.98,161000.69],[85,1.3,6275.96],[85,3.67,71430.7],[80,1.81,17260.15],[79,3.04,12036.46],[75,1.76,5088.63],[74,3.5,3154.69],[74,4.68,801.82],[70,0.83,9437.76],[62,3.98,8827.39],[61,1.82,7084.9],[57,2.78,6286.6],[56,4.39,14143.5],[56,3.47,6279.55],[52,0.19,12139.55],[52,1.33,1748.02],[51,0.28,5856.48],[49,0.49,1194.45],[41,5.37,8429.24],[41,2.4,19651.05],[39,6.17,10447.39],[37,6.04,10213.29],[37,2.57,1059.38],[36,1.71,2352.87],[36,1.78,6812.77],[33,0.59,17789.85],[30,0.44,83996.85],[30,2.74,1349.87],[25,3.16,4690.48]],
    [[628331966747,0,0],[206059,2.678235,6283.07585],[4303,2.6351,12566.1517],[425,1.59,3.523],[119,5.796,26.298],[109,2.966,1577.344],[93,2.59,18849.23],[72,1.14,529.69],[68,1.87,398.15],[67,4.41,5507.55],[59,2.89,5223.69],[56,2.17,155.42],[45,0.4,796.3],[36,0.47,775.52],[29,2.65,7.11],[21,5.34,0.98],[19,1.85,5486.78],[19,4.97,213.3],[17,2.99,6275.96],[16,0.03,2544.31],[16,1.43,2146.17],[15,1.21,10977.08],[12,2.83,1748.02],[12,3.26,5088.63],[12,5.27,1194.45],[12,2.08,4694],[11,0.77,553.57],[10,1.3,6286.6],[10,4.24,1349.87],[9,2.7,242.73],[9,5.64,951.72],[8,5.3,2352.87],[6,2.65,9437.76],[6,4.67,4690.48]],
    [[52919,0,0],[8720,1.0721,6283.0758],[309,0.867,12566.152],[27,0.05,3.52],[16,5.19,26.3],[16,3.68,155.42],[10,0.76,18849.23],[9,2.06,77713.77],[7,0.83,775.52],[5,4.66,1577.34],[4,1.03,7.11],[4,3.44,5573.14],[3,5.14,796.3],[3,6.05,5507.55],[3,1.19,242.73],[3,6.12,529.69],[3,0.31,398.15],[3,2.28,553.57],[2,4.38,5223.69],[2,3.75,0.98]],
    [[289,5.844,6283.076],[35,0,0],[17,5.49,12566.15],[3,5.2,155.42],[1,4.72,3.52],[1,5.3,18849.23],[1,5.97,242.73]],
    [[114,3.142,0],[8,4.13,6283.08],[1,3.84,12566.15]],
    [[1,3.14,0]]
  ];
  function sunLon(jde) {
    var tau = (jde - 2451545) / 365250, L = 0, tp = 1;
    for (var i = 0; i < VL.length; i++) { var s = 0; for (var j = 0; j < VL[i].length; j++) { var t = VL[i][j]; s += t[0] * Math.cos(t[1] + t[2] * tau); } L += s * tp; tp *= tau; }
    var lon = L / 1e8 / R + 180, T = tau * 10;
    var om = (125.04452 - 1934.136261 * T) * R, Ls = (280.4665 + 36000.7698 * T) * R, Lm = (218.3165 + 481267.8813 * T) * R;
    var dpsi = (-17.2 * Math.sin(om) - 1.32 * Math.sin(2 * Ls) - 0.23 * Math.sin(2 * Lm) + 0.21 * Math.sin(2 * om)) / 3600;
    return n360(lon - 0.09033 / 3600 + dpsi - 20.4898 / 3600);
  }
  /* 황경이 deg 가 되는 시각(UTC ms). approxMs 근처에서 찾아요 */
  function termAt(deg, approxMs) {
    var y = new Date(approxMs).getUTCFullYear(), dt = deltaT(y) / 86400, jd = jdOf(approxMs) + dt;
    for (var i = 0; i < 20; i++) { var d = deg - sunLon(jd); d = ((d + 540) % 360) - 180; jd += d * 365.2422 / 360; if (Math.abs(d) < 1e-7) break; }
    return msOf(jd - dt);
  }
  /* 합삭 (Meeus 49장) */
  function newMoon(k) {
    var T = k / 1236.85, T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    var jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
    var E = 1 - 0.002516 * T - 0.0000074 * T2;
    var M = (2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3) * R;
    var Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * R;
    var F = (160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * R;
    var Om = (124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3) * R, s = Math.sin;
    var c = -0.4072 * s(Mp) + 0.17241 * E * s(M) + 0.01608 * s(2 * Mp) + 0.01039 * s(2 * F) + 0.00739 * E * s(Mp - M) - 0.00514 * E * s(Mp + M)
      + 0.00208 * E * E * s(2 * M) - 0.00111 * s(Mp - 2 * F) - 0.00057 * s(Mp + 2 * F) + 0.00056 * E * s(2 * Mp + M) - 0.00042 * s(3 * Mp)
      + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * Mp - M) - 0.00017 * s(Om) - 0.00007 * s(Mp + 2 * M)
      + 0.00004 * s(2 * Mp - 2 * F) + 0.00004 * s(3 * M) + 0.00004 * s(Mp + M - 2 * F) + 0.00003 * s(2 * Mp + 2 * F) - 0.00003 * s(Mp + M + 2 * F)
      + 0.00003 * s(Mp - M + 2 * F) - 0.00002 * s(Mp - M - 2 * F) - 0.00002 * s(3 * Mp + M) + 0.00002 * s(4 * Mp);
    var A = [[299.77, 0.107408, 325], [251.88, 0.016321, 165], [251.83, 26.651886, 164], [349.42, 36.412478, 126], [84.66, 18.206239, 110], [141.74, 53.303771, 62], [207.14, 2.453732, 60], [154.84, 7.30686, 56], [34.52, 27.261239, 47], [207.19, 0.121824, 42], [291.34, 1.844379, 40], [161.72, 24.198154, 37], [239.56, 25.513099, 35], [331.55, 3.592518, 23]];
    for (var i = 0; i < A.length; i++) c += A[i][2] * 1e-6 * s((A[i][0] + A[i][1] * k - (i === 0 ? 0.009173 * T2 : 0)) * R);
    jde += c;
    var ms = msOf(jde);
    return ms - deltaT(new Date(ms).getUTCFullYear()) * 1000;
  }
  var kNear = function (ms) { return Math.round((jdOf(ms) - 2451550.09766) / 29.530588861); };

  /* ── 음력 달 목록: [{y, m, leap, start(dayNo), len}] ── */
  var MONTHS = null, SPAN = {};
  function solstice(y) { return termAt(270, Date.UTC(y, 11, 21)); }
  function buildSpan(S) { /* S년 동지 ~ S+1년 동지 사이의 달 */
    if (SPAN[S]) return SPAN[S];
    var s1 = dayNo(solstice(S)), s2 = dayNo(solstice(S + 1));
    var k = kNear(solstice(S)) - 1, list = [];
    while (dayNo(newMoon(k + 1)) <= s1) k++;
    for (; ; k++) { var d = dayNo(newMoon(k)); list.push(d); if (d > s2) break; }
    /* list[0] = 11월 시작, 마지막 원소는 s2 를 지난 첫 초하루(다음 범위의 12월이거나 11월 다음) */
    var end = 0; for (var i = 0; i < list.length; i++) if (list[i] <= s2) end = i;
    var n = end; /* 11월(list[0])부터 다음 11월(list[end])까지 달 수 */
    var hasZhong = [];
    for (i = 0; i < end; i++) {
      var a = list[i], b = list[i + 1], found = false;
      /* 이 달 사이에 든 중기(황경 30도 배수)가 있는지 */
      var ms = (a - 0.5) * DAY, l0 = sunLon(jdOf(ms) + deltaT(1970) / 86400), next = Math.ceil(l0 / 30 + 1e-9) * 30;
      var t = dayNo(termAt(next % 360, ms + ((next - l0) / 360) * 365.2422 * DAY));
      if (t >= a && t < b) found = true;
      hasZhong.push(found);
    }
    var out = [], num = 11, yr = S, leapUsed = n !== 13;
    for (i = 0; i < end; i++) {
      var leap = false;
      if (i > 0) {
        if (!leapUsed && !hasZhong[i]) { leap = true; leapUsed = true; }
        else { num++; if (num > 12) { num = 1; yr = S + 1; } }
      }
      out.push({ y: yr, m: num, leap: leap, start: list[i], len: list[i + 1] - list[i] });
    }
    return (SPAN[S] = out);
  }
  function monthsFor(lunarYear) {
    var a = buildSpan(lunarYear - 1).concat(buildSpan(lunarYear));
    return a.filter(function (x) { return x.y === lunarYear; });
  }
  /* 음력 → 양력 {y,m,d} (없으면 null) */
  function lunarToSolar(y, m, d, leap) {
    var ms = monthsFor(y).filter(function (x) { return x.m === m && !!x.leap === !!leap; })[0];
    if (!ms || d < 1 || d > ms.len) return null;
    var dt = new Date((ms.start + d - 1) * DAY);
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  }
  function leapMonthOf(y) { var l = monthsFor(y).filter(function (x) { return x.leap; })[0]; return l ? l.m : 0; }
  function lunarMonthLen(y, m, leap) { var ms = monthsFor(y).filter(function (x) { return x.m === m && !!x.leap === !!leap; })[0]; return ms ? ms.len : 0; }
  /* 양력 → 음력 */
  function solarToLunar(y, m, d) {
    var n = Math.floor(Date.UTC(y, m - 1, d) / DAY), all = buildSpan(y - 2).concat(buildSpan(y - 1), buildSpan(y));
    for (var i = all.length - 1; i >= 0; i--) if (all[i].start <= n) return { y: all[i].y, m: all[i].m, d: n - all[i].start + 1, leap: all[i].leap };
    return null;
  }

  /* ── 사주 네 기둥 ── */
  var JIE = [315, 345, 15, 45, 75, 105, 135, 165, 195, 225, 255, 285]; /* 입춘(인월)부터 */
  function pillars(o) { /* o: {y,m,d, hh?, mm?} 양력, 시계 시각 */
    var hasTime = o.hh != null && o.hh !== "";
    var hh = hasTime ? +o.hh : 12, mm = hasTime ? +(o.mm || 0) : 0;
    var utc = clockToUtc(o.y, o.m, o.d, hh, mm);
    /* 연주: 그해 입춘 전이면 전 해 */
    var ipchun = termAt(315, Date.UTC(o.y, 1, 4)), yy = utc < ipchun ? o.y - 1 : o.y;
    var yIdx = ((yy - 4) % 60 + 60) % 60;
    /* 월주: 가장 최근에 지난 절 */
    var mi = 0, best = -Infinity;
    for (var dy = -1; dy <= 0; dy++) for (var j = 0; j < 12; j++) {
      var yr = o.y + dy, approx = Date.UTC(yr, 1 + j, 5) ; var t = termAt(JIE[j], approx);
      if (t <= utc && t > best) { best = t; mi = j; }
    }
    var mBr = (mi + 2) % 12, mStem = ((yIdx % 10) % 5 * 2 + 2 + mi) % 10;
    /* 일주·시주: 서울 평균 태양시 (UTC+8:28) */
    var lmt = utc + (8 * 60 + 28) * 60000, ld = new Date(lmt), h = ld.getUTCHours() + ld.getUTCMinutes() / 60;
    var dn = Math.floor(lmt / DAY);
    if (hasTime && h >= 23) dn += 1;
    var dIdx = ((dn + 2440588 + 49) % 60 + 60) % 60;
    var out = { year: [yIdx % 10, yIdx % 12], month: [mStem, mBr], day: [dIdx % 10, dIdx % 12], hour: null, hasTime: hasTime };
    if (hasTime) { var hb = Math.floor((h + 1) / 2) % 12; out.hour = [((dIdx % 10) % 5 * 2 + hb) % 10, hb]; }
    return out;
  }
  function counts(p) {
    var c = [0, 0, 0, 0, 0];
    ["year", "month", "day", "hour"].forEach(function (k) { if (p[k]) { c[STEM_EL[p[k][0]]]++; c[BR_EL[p[k][1]]]++; } });
    return c;
  }
  /* 일간 기준 관계: 0 같음(비겁) 1 내가 낳음(식상) 2 내가 이김(재성) 3 나를 이김(관성) 4 나를 낳음(인성) */
  var rel = function (me, other) { return ((other - me) % 5 + 5) % 5 === 0 ? 0 : [0, 1, 2, 3, 4][((other - me) % 5 + 5) % 5] === 1 ? 1 : ((other - me) % 5 + 5) % 5 === 2 ? 2 : ((other - me) % 5 + 5) % 5 === 3 ? 3 : 4; };
  /* 지지 관계 */
  var HE6 = [1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2]; /* 자축 인해 묘술 진유 사신 오미 */
  var SAM = [[8, 0, 4], [2, 6, 10], [11, 3, 7], [5, 9, 1]]; /* 신자진 인오술 해묘미 사유축 */
  function brRel(a, b) {
    if (a === b) return "same";
    if (HE6[a] === b) return "yuk";
    for (var i = 0; i < 4; i++) if (SAM[i].indexOf(a) > -1 && SAM[i].indexOf(b) > -1) return "sam";
    if ((a + 6) % 12 === b) return "chung";
    return "none";
  }
  var stemHap = function (a, b) { return (a + 5) % 10 === b; }; /* 갑기 을경 병신 정임 무계 */
  var name = function (pi) { return STEM[pi[0]] + BR[pi[1]]; }, hanja = function (pi) { return STEM_H[pi[0]] + BR_H[pi[1]]; };
  G.WPSaju = {
    STEM: STEM, STEM_H: STEM_H, BR: BR, BR_H: BR_H, ANIMAL: ANIMAL, EL: EL, EL_H: EL_H, STEM_EL: STEM_EL, BR_EL: BR_EL,
    pillars: pillars, counts: counts, rel: rel, brRel: brRel, stemHap: stemHap, name: name, hanja: hanja, HE6: HE6, SAM: SAM,
    lunarToSolar: lunarToSolar, solarToLunar: solarToLunar, leapMonthOf: leapMonthOf, lunarMonthLen: lunarMonthLen,
    _termAt: termAt, _newMoon: newMoon, _months: monthsFor, _dayNo: dayNo
  };
})(typeof window !== "undefined" ? window : globalThis);
