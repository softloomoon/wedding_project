/* 결혼 예산표 → 엑셀(.xlsx) 파일 만들기
   외부 라이브러리 없이 브라우저에서 바로 만들어요. 합계 칸에는 엑셀 수식(SUM 등)이 들어가서,
   엑셀에서 금액을 고치면 합계가 다시 계산돼요. */
(function () {
  /* ── ZIP(압축 없이 저장) ── */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = []; let offset = 0;
    const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    const TIME = 0, DATE = ((2026 - 1980) << 9) | (11 << 5) | 21;
    files.forEach(([name, text]) => {
      const nm = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const head = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(TIME), u16(DATE), u32(crc), u32(data.length), u32(data.length), u16(nm.length), u16(0));
      parts.push(new Uint8Array(head), nm, data);
      central.push(new Uint8Array([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(TIME), u16(DATE), u32(crc), u32(data.length), u32(data.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset))), nm);
      offset += head.length + nm.length + data.length;
    });
    const cdSize = central.reduce((s, p) => s + p.length, 0);
    const end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(offset), u16(0)));
    return new Blob(parts.concat(central, [end]), { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  /* 스타일 번호: 0 기본, 1 굵게, 2 제목, 3 회색 작은 글씨, 4 표 머리, 5 분류 줄, 6 숫자, 7 굵은 숫자, 8 굵은 숫자(색), 9 테두리 글자 */
  /* 스타일 번호: 0 기본, 1 굵게, 2 제목, 3 회색 작은 글씨, 4 표 머리, 5 분류 줄, 6 숫자, 7 굵은 금액(만 원), 8 강조 금액(만 원), 9 테두리 글자, 10 금액(만 원),
     11 묶음 칸(굵게·가운데), 12 구분선 아래 첫 줄, 13 구분선 아래 묶음 칸, 14 들여쓰기 글자, 15 구분선 아래 들여쓰기 글자, 16 들여쓰기 표 머리
     색은 무난한 회색 계열이에요. 금액 칸은 '5,000만 원'처럼 보이지만 실제 값은 숫자라 계산에 그대로 쓸 수 있어요. */
  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0&quot;만 원&quot;;-#,##0&quot;만 원&quot;;0&quot;만 원&quot;"/></numFmts>
<fonts count="5"><font><sz val="11"/><color rgb="FF333333"/><name val="맑은 고딕"/><family val="3"/></font><font><b/><sz val="11"/><color rgb="FF333333"/><name val="맑은 고딕"/><family val="3"/></font><font><b/><sz val="16"/><color rgb="FF222222"/><name val="맑은 고딕"/><family val="3"/></font><font><sz val="9"/><color rgb="FF808080"/><name val="맑은 고딕"/><family val="3"/></font><font><b/><sz val="11"/><color rgb="FF404040"/><name val="맑은 고딕"/><family val="3"/></font></fonts>
<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF5F5F5"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7E6E6"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="3"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD9D9D9"/></left><right style="thin"><color rgb="FFD9D9D9"/></right><top style="thin"><color rgb="FFD9D9D9"/></top><bottom style="thin"><color rgb="FFD9D9D9"/></bottom><diagonal/></border><border><left style="thin"><color rgb="FFD9D9D9"/></left><right style="thin"><color rgb="FFD9D9D9"/></right><top style="medium"><color rgb="FF808080"/></top><bottom style="thin"><color rgb="FFD9D9D9"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="17">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="4" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="164" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="164" fontId="1" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="2" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="2" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" indent="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  /* 시트 하나짜리 엑셀 파일로 묶기 */
  function pack(sheet, sheetName) {
    return zip([
      ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`],
      ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(sheetName)}" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ["xl/worksheets/sheet1.xml", sheet],
      ["xl/styles.xml", STYLES],
    ]);
  }

  window.WPBudgetXlsx = function (d) {
    const rows = []; // [ [ {v, s, f}, ... ] ]
    const put = (r, cells) => { rows[r] = cells; };
    const S = (v, s) => ({ t: "s", v, s: s || 0 });
    const N = (v, s) => ({ t: "n", v, s: s == null ? 6 : s });
    const F = (f, v, s) => ({ t: "f", f, v, s: s == null ? 7 : s });
    const sum = (a) => a.reduce((x, y) => x + (y || 0), 0);

    put(1, [S("결혼 예산표", 2)]);
    put(2, [S("단위: 만 원 · 웨딩 프로젝트 wedding-project.com/info/budget/", 3)]);
    let r = 12;
    put(r, [S("항목", 4), S("계획 (만 원)", 4), S("실제 쓴 돈 (만 원)", 4), S("메모 (자유롭게 적어요)", 4)]);
    const subRows = [];
    let allB = 0, allA = 0;
    d.groups.forEach((g) => {
      r++; put(r, [S(g.name, 5), S("", 5), S("", 5), S("", 5)]);
      const first = r + 1;
      g.rows.forEach((x) => {
        r++;
        const memo = x.name.indexOf("식대") === 0 && d.mealN && d.mealP ? `보증 인원 ${d.mealN}명 × 1인 ${d.mealP}만 원` : "";
        put(r, [S(x.name, 9), x.b == null ? S("", 10) : N(x.b, 10), x.a == null ? S("", 10) : N(x.a, 10), S(memo, 9)]);
      });
      const last = r, gb = sum(g.rows.map((x) => x.b)), ga = sum(g.rows.map((x) => x.a));
      allB += gb; allA += ga;
      r++; put(r, [S(g.name + " 소계", 1), F(`SUM(B${first}:B${last})`, gb), F(`SUM(C${first}:C${last})`, ga), S("", 9)]);
      subRows.push(r);
    });
    r++; const totalRow = r;
    put(r, [S("합계", 4), F(subRows.map((x) => "B" + x).join("+"), allB, 8), F(subRows.map((x) => "C" + x).join("+"), allA, 8), S("", 9)]);

    const T = (d.saved || 0) + (d.support || 0);
    put(4, [S("두 사람이 모은 돈", 9), N(d.saved || 0, 10)]);
    put(5, [S("부모님 지원", 9), N(d.support || 0, 10)]);
    put(6, [S("총 예산 (모은 돈 + 부모님 지원)", 1), F(`B4+B5`, T, 7)]);
    put(7, [S("[계획] 계획 합계", 9), F(`B${totalRow}`, allB, 10)]);
    put(8, [S("[계획] 계획대로 쓰면 남는 돈 (총 예산 − 계획 합계)", 9), F(`B6-B7`, T - allB, 10)]);
    put(9, [S("[실제] 실제 쓴 돈 합계", 9), F(`C${totalRow}`, allA, 10)]);
    put(10, [S("[실제] 지금 남은 예산 (총 예산 − 실제 쓴 돈)", 1), F(`B6-B9`, T - allA, 8)]);

    const col = (i) => "ABCD"[i];
    let sheetRows = "";
    rows.forEach((cells, ri) => {
      if (!cells) return;
      sheetRows += `<row r="${ri}">` + cells.map((c, ci) => {
        const ref = col(ci) + ri;
        if (c.t === "n") return `<c r="${ref}" s="${c.s}"><v>${c.v}</v></c>`;
        if (c.t === "f") return `<c r="${ref}" s="${c.s}"><f>${c.f}</f><v>${Math.round(c.v * 100) / 100}</v></c>`;
        return c.v === "" ? `<c r="${ref}" s="${c.s}"/>` : `<c r="${ref}" s="${c.s}" t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>`;
      }).join("") + `</row>`;
    });
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="12" topLeftCell="A13" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols><col min="1" max="1" width="46" customWidth="1"/><col min="2" max="3" width="15" customWidth="1"/><col min="4" max="4" width="30" customWidth="1"/></cols>
<sheetData>${sheetRows}</sheetData>
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
    return pack(sheet, "결혼 예산표");
  };
  /* 표 하나를 엑셀로: 하객 명단 등에서 써요.
     d = { sheetName, title, subtitle, head: ["이름", …], widths: [14, …], rows: [[값, …]], numCols: [열 번호…], summary: [[제목, 값 또는 {f:"수식", v:값}]] }
     숫자 열은 숫자로, 나머지는 글자로 들어가요. 합계 같은 줄은 수식이라 엑셀에서 고치면 다시 계산돼요. */
  window.WPTableXlsx = function (d) {
    const cols = d.head.length, L = (i) => String.fromCharCode(65 + i);
    const cell = (ref, v, st, isNum) => {
      if (v && typeof v === "object" && v.f) return `<c r="${ref}" s="${st}"><f>${esc(v.f)}</f><v>${v.v == null ? 0 : v.v}</v></c>`;
      if (v === "" || v == null) return `<c r="${ref}" s="${st}"/>`;
      if (isNum && typeof v === "number") return `<c r="${ref}" s="${st}"><v>${v}</v></c>`;
      return `<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    };
    /* 요약 칸 수식의 {a}~{b}는 표 데이터가 들어가는 첫 행~마지막 행으로 바꿔요 */
    const ns = (d.summary || []).length, dA = 1 + (d.subtitle ? 1 : 0) + 1 + ns + (ns ? 1 : 0) + 1 + 1, /* 제목·부제·빈 줄·요약·빈 줄·표 머리 다음 줄 */ dB = dA + Math.max(d.rows.length, 1) - 1;
    const fx = (v) => (v && typeof v === "object" && v.f ? { f: v.f.replace(/\{a\}/g, dA).replace(/\{b\}/g, dB), v: v.v } : v);
    let r = 1, out = "";
    out += `<row r="${r}">${cell("A" + r, d.title, 2)}</row>`; r++;
    if (d.subtitle) { out += `<row r="${r}">${cell("A" + r, d.subtitle, 3)}</row>`; r++; }
    r++;
    (d.summary || []).forEach((x) => { out += `<row r="${r}">${cell("A" + r, x[0], 9)}${cell("B" + r, fx(x[1]), 1, true)}</row>`; r++; });
    if ((d.summary || []).length) r++;
    const headRow = r;
    out += `<row r="${r}">` + d.head.map((h, i) => cell(L(i) + r, h, (d.indentCols || []).includes(i) ? 16 : 4)).join("") + `</row>`; r++;
    /* mergeCols: 위아래로 같은 값이 이어지면 한 칸으로 합쳐요. groupCol: 이 열 값이 바뀌는 줄 위에 진한 구분선을 그어요. */
    const mc = d.mergeCols || [], merges = [], gc = d.groupCol; /* rowHeight: 표 줄 높이(pt), indentCols: 한 칸 들여 쓰는 열 (머리 칸 포함) */
    const startOf = (k, i) => k === 0 || d.rows[k - 1][i] !== d.rows[k][i] || (gc != null && d.rows[k - 1][gc] !== d.rows[k][gc]);
    d.rows.forEach((row, k) => {
      const brk = gc != null && k > 0 && d.rows[k - 1][gc] !== row[gc];
      out += `<row r="${r}"${d.rowHeight ? ` ht="${d.rowHeight}" customHeight="1"` : ""}>` + row.map((v, i) => {
        const isNum = (d.numCols || []).includes(i);
        if (mc.includes(i)) {
          const first = startOf(k, i);
          if (first) { let e = k; while (e + 1 < d.rows.length && !startOf(e + 1, i)) e++; if (e > k) merges.push(L(i) + r + ":" + L(i) + (r + e - k)); }
          return cell(L(i) + r, first ? v : "", brk ? 13 : 11);
        }
        const ind = (d.indentCols || []).includes(i);
        return cell(L(i) + r, v, isNum ? 6 : ind ? (brk ? 15 : 14) : brk ? 12 : 9, isNum);
      }).join("") + `</row>`; r++;
    });
    /* listCols: { 열 번호: ["✓"] } → 그 열 칸을 누르면 ▼ 목록에서 고를 수 있어요 (매크로 없이 엑셀·구글 시트 모두 돼요) */
    const lists = Object.keys(d.listCols || {}).filter(() => d.rows.length).map((i) => `<dataValidation type="list" allowBlank="1" showInputMessage="1" promptTitle="${esc(d.head[i])}" prompt="${esc(d.listPrompt || "")}" sqref="${L(+i)}${headRow + 1}:${L(+i)}${headRow + d.rows.length}"><formula1>"${esc(d.listCols[i].join(","))}"</formula1></dataValidation>`);
    const widths = (d.widths || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
    const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${headRow}" topLeftCell="A${headRow + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
${widths ? `<cols>${widths}</cols>` : ""}
<sheetData>${out}</sheetData>
${merges.length ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}
${lists.length ? `<dataValidations count="${lists.length}">${lists.join("")}</dataValidations>` : ""}
${d.rows.length && !merges.length ? `<autoFilter ref="A${headRow}:${L(cols - 1)}${headRow + d.rows.length}"/>` : ""}
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
</worksheet>`;
    return pack(sheet, d.sheetName || "시트1");
  };
})();
