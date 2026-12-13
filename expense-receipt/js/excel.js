/* BizExpense Pro — Excel engine.
   원본 .xlsx(ZIP)를 브라우저 안에서만 열어 xl/worksheets/sheetN.xml 값 칸만 채우고 다시 묶는다.
   수식·서식·병합·인쇄영역은 건드리지 않으며, 파일은 어디로도 전송되지 않는다.
   템플릿은 사용자가 등록한 파일(IndexedDB에 암호화 저장)만 사용한다. */
(function () {
  'use strict';
  var BE = (window.BE = window.BE || {});
  var X = (BE.xlsx = {});

  var SHEET_BASE = {   /* 0.Report A7 = 보고서 시작일, 각 시트 데이터 첫 행 */
    '0.Report': 7,
    '1.Business': 6,
    '1a.Customer_Details': 5,
    '1b.Lunch': 5,
    '1c.Mileage': 4,
    '2.Ops_1': 5,
    '3.Ops_2': 5
  };
  var MAX_DAYS = 40;                      /* 0.Report A7..A46 */
  var OS_ROWS = { Travel: { first: 5, last: 44 }, Entertainment: { first: 4, last: 43 } };
  var REQUIRED = ['0.Report', '1.Business', '1a.Customer_Details', '1b.Lunch', '1c.Mileage', '2.Ops_1', '3.Ops_2', 'Travel', 'Entertainment'];

  function toU8(b) {
    if (!b) return b;
    if (typeof b === 'string') return b;
    try { if (b instanceof Uint8Array) return b; } catch (e) { }
    return new Uint8Array(b);
  }
  function jsZip() {
    if (window.JSZip) return window.JSZip;
    if (typeof JSZip !== 'undefined') return JSZip;
    throw new Error('JSZip not loaded');
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/\r\n/g, '\n').replace(/\r/g, '\n')
      .replace(/\n/g, '&#10;');
  }
  function colIdx(ref) {
    var m = String(ref).match(/^([A-Z]+)(\d+)$/);
    if (!m) return 0;
    var s = m[1], n = 0;
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
    return n;
  }
  function rowOf(ref) { return parseInt(String(ref).replace(/^[A-Z]+/, ''), 10); }
  function dateSerial(ymd) {
    var p = String(ymd || '').split('-');
    if (p.length !== 3) return null;
    var utc = Date.UTC(+p[0], +p[1] - 1, +p[2]);
    return Math.round((utc - Date.UTC(1899, 11, 30)) / 86400000);
  }
  function dayIndex(dateStr, startStr) {
    var a = dateSerial(dateStr), b = dateSerial(startStr);
    if (a == null || b == null) return -1;
    return a - b;
  }
  function uniqJoin(arr) {
    var seen = {}, out = [];
    arr.forEach(function (v) {
      var t = String(v == null ? '' : v).trim();
      if (!t) return;
      var k = t.toLowerCase();
      if (seen[k]) return;
      seen[k] = 1; out.push(t);
    });
    return out.join('\n');
  }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }

  /* ───────── XML 조각 ───────── */
  function cellXml(ref, spec, style) {
    var s = style ? ' s="' + style + '"' : '';
    if (!spec || spec.t === 'blank') return '<c r="' + ref + '"' + s + '/>';
    if (spec.t === 'n') {
      var v = num(spec.v);
      if (!v) return '<c r="' + ref + '"' + s + '/>';
      return '<c r="' + ref + '"' + s + '><v>' + (Math.round(v * 1e6) / 1e6) + '</v></c>';
    }
    var text = String(spec.v == null ? '' : spec.v);
    if (!text) return '<c r="' + ref + '"' + s + '/>';
    return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(text) + '</t></is></c>';
  }
  function styleOf(cellXmlStr) {
    var m = /<c\b[^>]*\bs="(\d+)"/.exec(cellXmlStr || '');
    return m ? m[1] : '';
  }
  function cellRe(ref) {
    return new RegExp('<c\\b[^>]*\\br="' + ref + '"(?:[^>]*\\/>|[^>]*>[\\s\\S]*?<\\/c>)');
  }

  /* 한 시트의 값 칸을 채운다: cells = { 'B6': {t:'n'|'s'|'blank', v:...}, ... } */
  X.patchSheet = function (xml, cells) {
    var byRow = {};
    Object.keys(cells).forEach(function (ref) {
      var r = rowOf(ref);
      (byRow[r] = byRow[r] || []).push(ref);
    });
    Object.keys(byRow).forEach(function (rn) {
      var rowNo = +rn;
      var refs = byRow[rn].sort(function (a, b) { return colIdx(a) - colIdx(b); });
      var rowRe = new RegExp('<row\\b[^>]*\\br="' + rowNo + '"[^>]*>[\\s\\S]*?<\\/row>');
      var rowMatch = rowRe.exec(xml);
      if (!rowMatch) {
        /* 행이 없으면(빈 행) 다음 행 앞에 새로 만든다 */
        var body = refs.map(function (ref) { return cellXml(ref, cells[ref], ''); }).join('');
        var newRow = '<row r="' + rowNo + '">' + body + '</row>';
        var nextRe = new RegExp('<row\\b[^>]*\\br="(\\d+)"');
        var m, insertAt = -1;
        var re2 = /<row\b[^>]*\br="(\d+)"/g;
        while ((m = re2.exec(xml))) {
          if (+m[1] > rowNo) { insertAt = m.index; break; }
        }
        if (insertAt < 0) insertAt = xml.indexOf('</sheetData>');
        if (insertAt < 0) insertAt = xml.lastIndexOf('</worksheet>');
        xml = xml.slice(0, insertAt) + newRow + xml.slice(insertAt);
        return;
      }
      var open = /^<row\b[^>]*>/.exec(rowMatch[0])[0];
      var inner = rowMatch[0].slice(open.length, rowMatch[0].length - '</row>'.length);
      var rowStyle = '';
      var firstCell = /<c\b[^>]*>/.exec(inner) || /<c\b[^>]*\/>/.exec(inner);
      if (firstCell) rowStyle = styleOf(firstCell[0]);

      refs.forEach(function (ref) {
        var re = cellRe(ref);
        var found = re.exec(inner);
        var style = found ? styleOf(found[0]) : '';
        if (!style) {
          /* 같은 열의 다른 행, 없으면 같은 행 첫 셀의 서식을 빌린다 */
          var col = String(ref).replace(/\d+$/, '');
          var colRe = new RegExp('<c\\b[^>]*\\br="' + col + '\\d+"[^>]*(?:\\/>|>)', 'g');
          var cm;
          while ((cm = colRe.exec(inner))) { style = styleOf(cm[0]); if (style) break; }
          if (!style) style = rowStyle;
        }
        var out = cellXml(ref, cells[ref], style);
        if (found) {
          inner = inner.slice(0, found.index) + out + inner.slice(found.index + found[0].length);
        } else {
          var ci = colIdx(ref), at = -1;
          var reAll = /<c\b[^>]*\br="([A-Z]+)\d+"[^>]*(?:\/>|>)/g, mm;
          while ((mm = reAll.exec(inner))) {
            if (colIdx(mm[1] + '1') > ci) { at = mm.index; break; }
          }
          if (at < 0) at = inner.length;
          inner = inner.slice(0, at) + out + inner.slice(at);
        }
      });
      xml = xml.slice(0, rowMatch.index) + open + inner + '</row>' + xml.slice(rowMatch.index + rowMatch[0].length);
    });
    return xml;
  };

  /* ───────── workbook 구조 읽기 ───────── */
  function sheetMap(zip) {
    var wb = zip.file('xl/workbook.xml');
    var rels = zip.file('xl/_rels/workbook.xml.rels');
    if (!wb || !rels) throw new Error('not a workbook');
    return Promise.all([wb.async('string'), rels.async('string')]).then(function (a) {
      var wbx = a[0], relx = a[1], rel = {}, i = 0;
      var re = /<Relationship\b[^>]*>/g, m;
      while ((m = re.exec(relx))) {
        var id = /Id="([^"]+)"/.exec(m[0]), tg = /Target="([^"]+)"/.exec(m[0]);
        if (id && tg) rel[id[1]] = tg[1].replace(/^\/?xl\//, '').replace(/^\.\.\//, '');
      }
      var out = [];
      var sre = /<sheet\b[^>]*>/g;
      while ((m = sre.exec(wbx))) {
        var nm = /name="([^"]*)"/.exec(m[0]), rid = /r:id="([^"]+)"/.exec(m[0]);
        if (!nm || !rid) continue;
        var target = rel[rid[1]] || '';
        out.push({ name: nm[1].replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<'), path: target ? ('xl/' + target) : '' });
      }
      return out;
    });
  }

  /* 셀 값(문자열) 읽기 — sharedStrings 우선 */
  function readCellText(cellXmlStr, shared) {
    var t = /<c\b[^>]*\bt="([^"]+)"/.exec(cellXmlStr);
    var type = t ? t[1] : '';
    var v = /<v>([\s\S]*?)<\/v>/.exec(cellXmlStr);
    if (type === 's' && v) return shared[+v[1]] || '';
    if (type === 'inlineStr') {
      var its = [], m2, re2 = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      while ((m2 = re2.exec(cellXmlStr))) its.push(m2[1]);
      return unesc(its.join(''));
    }
    if (v) return unesc(v[1]);
    return '';
  }
  function unesc(s) {
    return String(s).replace(/&#10;/g, '\n').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  }

  /* 1b.Lunch D4:AE4 직원 명단 + 시트 목록 */
  X.parseMeta = async function (buf) {
    var zip = await jsZip().loadAsync(toU8(buf));
    var sheets = await sheetMap(zip);
    var names = sheets.map(function (s) { return s.name; });
    var missing = REQUIRED.filter(function (n) { return names.indexOf(n) < 0; });
    var roster = [];
    var department = '';
    var shared0 = null;
    async function readShared() {
      if (shared0) return shared0;
      shared0 = [];
      var f = zip.file('xl/sharedStrings.xml');
      if (!f) return shared0;
      var ssx = await f.async('string');
      var sre = /<si>([\s\S]*?)<\/si>/g, sm;
      while ((sm = sre.exec(ssx))) {
        var parts = [], tr = /<t\b[^>]*>([\s\S]*?)<\/t>/g, tm;
        while ((tm = tr.exec(sm[1]))) parts.push(tm[1]);
        shared0.push(unesc(parts.join('')));
      }
      return shared0;
    }
    /* 0.Report C3 = Department — 파일에 적힌 부서를 기본값으로 쓴다(앱에 회사 정보를 넣지 않는다) */
    var rep = sheets.filter(function (s) { return s.name === '0.Report'; })[0];
    if (rep && rep.path && zip.file(rep.path)) {
      try {
        var rx = await zip.file(rep.path).async('string');
        var m3 = /<c\b[^>]*\br="C3"(?:[^>]*\/>|[^>]*>[\s\S]*?<\/c>)/.exec(rx);
        if (m3) department = String(readCellText(m3[0], await readShared())).trim();
      } catch (e) { }
    }
    var lb = sheets.filter(function (s) { return s.name === '1b.Lunch'; })[0];
    if (lb && lb.path && zip.file(lb.path)) {
      var shared = [];
      var ssFile = zip.file('xl/sharedStrings.xml');
      if (ssFile) {
        var ssx = await ssFile.async('string');
        var sre = /<si>([\s\S]*?)<\/si>/g, sm;
        while ((sm = sre.exec(ssx))) {
          var parts = [], tr = /<t\b[^>]*>([\s\S]*?)<\/t>/g, tm;
          while ((tm = tr.exec(sm[1]))) parts.push(tm[1]);
          shared.push(unesc(parts.join('')));
        }
      }
      var xml = await zip.file(lb.path).async('string');
      var rowM = /<row\b[^>]*\br="4"[^>]*>([\s\S]*?)<\/row>/.exec(xml);
      if (rowM) {
        var cre = /<c\b[^>]*\br="([A-Z]+)4"(?:[^>]*\/>|[^>]*>[\s\S]*?<\/c>)/g, cm;
        while ((cm = cre.exec(rowM[1]))) {
          var col = cm[1];
          if (colIdx(col + '1') < colIdx('D1')) continue;
          if (colIdx(col + '1') > colIdx('AE1')) continue;
          var txt = String(readCellText(cm[0], shared)).trim();
          if (txt && txt.indexOf('No ') !== 0) roster.push(txt);
        }
      }
    }
    return { sheets: names, roster: roster, department: department, missing: missing, sheetPaths: sheets };
  };

  /* ───────── 값 배치 계획 (순수 함수 — 테스트 가능) ───────── */
  X.plan = function (receipts, opts) {
    opts = opts || {};
    var start = opts.startDate;
    var cells = {};       /* sheet -> { ref: spec } */
    var warnings = [];
    var set = function (sheet, ref, spec) {
      (cells[sheet] = cells[sheet] || {})[ref] = spec;
    };
    if (!start) throw new Error('startDate required');
    set('0.Report', 'A7', { t: 'n', v: dateSerial(start) });
    if (opts.author) set('0.Report', 'J3', { t: 's', v: opts.author });
    if (opts.dept) set('0.Report', 'C3', { t: 's', v: opts.dept });

    var roster = opts.roster || [];
    var rosterCol = {};
    roster.forEach(function (n, i) { if (!rosterCol[n]) rosterCol[n] = i; });

    var list = (receipts || []).filter(function (r) { return r && !r.draft && r.date && r.cat; });
    var osT = [], osE = [];
    var byDate = {};
    list.forEach(function (r) {
      var c = BE.cat(r.cat);
      if (c.kind === 'os') { osT.push(r); return; }
      if (c.kind === 'osent') { osE.push(r); return; }
      (byDate[r.date] = byDate[r.date] || []).push(r);
    });

    Object.keys(byDate).sort().forEach(function (date) {
      var i = dayIndex(date, start);
      if (i < 0 || i >= MAX_DAYS) {
        warnings.push({ date: date, why: 'out-of-range' });
        return;
      }
      var rows = byDate[date];
      var biz = {};        /* col -> sum */
      var days = false;
      var custT = [], contT = [], custE = [], attE = [], topicE = [];
      var lunchAmt = 0, lunchNames = [];
      var mile = [];
      var ops = {};        /* sheet|col -> {amt, det:[]} */

      rows.forEach(function (r) {
        var c = BE.cat(r.cat);
        var amt = c.kind === 'mileage' ? BE.mileageAmount(r) : num(r.amount);
        if (c.id === 'lt-mileage') {
          mile.push(r);
          return;
        }
        if (c.kind === 'lunch') {
          lunchAmt += amt;
          (r.lunchNames || []).forEach(function (n) { if (lunchNames.indexOf(n) < 0) lunchNames.push(n); });
          return;
        }
        if (c.sheet === '1.Business') {
          if (c.g === 'local') {
            if (r.multiDay) days = true;
            custT.push(r.customer || '');
            contT.push(r.contact || '');
          }
          if (c.g === 'ent') {
            custE.push(r.customer || '');
            attE.push(r.attendees || '');
            topicE.push(r.topic || '');
          }
          biz[c.cell] = (biz[c.cell] || 0) + amt;
          if (c.share && num(r.share) > 0 && num(r.share) !== 100) {
            var prev = biz['M'] || 0;
            biz['M'] = Math.max(prev, num(r.share) / 100);
          }
          if (c.golf && r.host) biz['O'] = 1;
          return;
        }
        if (c.sheet === '2.Ops_1' || c.sheet === '3.Ops_2') {
          var k = c.sheet + '|' + c.cell;
          if (!ops[k]) ops[k] = { amt: 0, det: [] };
          ops[k].amt += amt;
          ops[k].det.push(r.memo || r.purpose || '');
        }
      });

      /* 1.Business */
      var bizRow = SHEET_BASE['1.Business'] + i;
      Object.keys(biz).forEach(function (col) {
        if (col === 'O') { if (biz[col]) set('1.Business', col + bizRow, { t: 's', v: 'Y' }); return; }
        if (col === 'M') { set('1.Business', col + bizRow, { t: 'n', v: biz[col] }); return; }
        set('1.Business', col + bizRow, { t: 'n', v: biz[col] });
      });
      if (days || Object.keys(biz).length) set('1.Business', 'B' + bizRow, { t: 's', v: days ? 'Y' : 'N' });

      /* 1a.Customer_Details */
      var aRow = SHEET_BASE['1a.Customer_Details'] + i;
      var vB = uniqJoin(custT), vC = uniqJoin(contT), vE = uniqJoin(custE), vF = uniqJoin(attE), vG = uniqJoin(topicE);
      if (vB) set('1a.Customer_Details', 'B' + aRow, { t: 's', v: vB });
      if (vC) set('1a.Customer_Details', 'C' + aRow, { t: 's', v: vC });
      if (vE) set('1a.Customer_Details', 'E' + aRow, { t: 's', v: vE });
      if (vF) set('1a.Customer_Details', 'F' + aRow, { t: 's', v: vF });
      if (vG) set('1a.Customer_Details', 'G' + aRow, { t: 's', v: vG });

      /* 1b.Lunch */
      var lRow = SHEET_BASE['1b.Lunch'] + i;
      if (lunchAmt) set('1b.Lunch', 'B' + lRow, { t: 'n', v: lunchAmt });
      lunchNames.forEach(function (n) {
        if (rosterCol[n] === undefined) { warnings.push({ date: date, why: 'staff-not-in-form', name: n }); return; }
        set('1b.Lunch', colLetter(colIdx('D1') + rosterCol[n]) + lRow, { t: 'n', v: 1 });
      });

      /* 1c.Mileage */
      if (mile.length) {
        var mRow = SHEET_BASE['1c.Mileage'] + i;
        var lines = mile.map(function (r) {
          var km = BE.kmOf(r);
          var seg = (r.mFrom || '') + '→' + (r.mTo || '');
          var range = (BE.n(r.kmStart) || '') + '→' + (BE.n(r.kmEnd) || '') + 'km';
          return (seg.replace(/→$/, '') ? seg + ' ' : '') + range + ' (' + km + 'km)';
        });
        set('1c.Mileage', 'B' + mRow, { t: 's', v: lines.join('\n') });
        if (mile.length === 1) {
          var m1 = mile[0];
          if (m1.mFrom) set('1c.Mileage', 'C' + mRow, { t: 's', v: m1.mFrom });
          if (m1.mTo) set('1c.Mileage', 'D' + mRow, { t: 's', v: m1.mTo });
          set('1c.Mileage', 'E' + mRow, { t: 'n', v: num(m1.kmStart) });
          set('1c.Mileage', 'F' + mRow, { t: 'n', v: num(m1.kmEnd) });
        } else {
          set('1c.Mileage', 'C' + mRow, { t: 's', v: uniqJoin(mile.map(function (r) { return r.mFrom; })) });
          set('1c.Mileage', 'D' + mRow, { t: 's', v: uniqJoin(mile.map(function (r) { return r.mTo; })) });
          set('1c.Mileage', 'E' + mRow, { t: 'n', v: 0 });
          set('1c.Mileage', 'F' + mRow, { t: 'n', v: mile.reduce(function (a, r) { return a + BE.kmOf(r); }, 0) });
        }
      }

      /* 2.Ops_1 / 3.Ops_2 */
      Object.keys(ops).forEach(function (k) {
        var p = k.split('|'), sh = p[0], col = p[1], o = ops[k];
        var r2 = SHEET_BASE[sh] + i;
        if (o.amt) set(sh, col + r2, { t: 'n', v: o.amt });
        var det = uniqJoin(o.det);
        var c = BE.CATS.filter(function (x) { return x.sheet === sh && x.cell === col; })[0];
        if (det && c && c.col2) set(sh, c.col2 + r2, { t: 's', v: det });
      });
    });

    /* Travel (해외출장) — 빈 행부터 순서대로 */
    osT.sort(function (a, b) { return (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1; });
    var tMax = OS_ROWS.Travel.last - OS_ROWS.Travel.first + 1;
    if (osT.length > tMax) warnings.push({ why: 'travel-overflow', n: osT.length, max: tMax });
    osT.slice(0, tMax).forEach(function (r, i) {
      var c = BE.cat(r.cat);
      var row = OS_ROWS.Travel.first + i;
      set('Travel', 'A' + row, { t: 'n', v: dateSerial(r.date) });
      set('Travel', 'B' + row, { t: 's', v: r.purpose || r.memo || '' });
      set('Travel', 'C' + row, { t: 's', v: r.cur || 'KRW' });
      set('Travel', 'D' + row, { t: 'n', v: num(r.rate) || 1 });
      set('Travel', c.cell + row, { t: 'n', v: num(r.amount) });
    });

    /* Entertainment (해외접대) */
    osE.sort(function (a, b) { return (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1; });
    var eMax = OS_ROWS.Entertainment.last - OS_ROWS.Entertainment.first + 1;
    if (osE.length > eMax) warnings.push({ why: 'ent-overflow', n: osE.length, max: eMax });
    osE.slice(0, eMax).forEach(function (r, i) {
      var row = OS_ROWS.Entertainment.first + i;
      set('Entertainment', 'A' + row, { t: 'n', v: dateSerial(r.date) });
      set('Entertainment', 'B' + row, { t: 's', v: r.purpose || r.memo || '' });
      set('Entertainment', 'C' + row, { t: 's', v: r.attendees || '' });
      set('Entertainment', 'D' + row, { t: 's', v: r.cur || 'KRW' });
      set('Entertainment', 'E' + row, { t: 'n', v: num(r.rate) || 1 });
      set('Entertainment', 'F' + row, { t: 'n', v: num(r.amount) });
    });

    return { startDate: start, cells: cells, warnings: warnings, counts: { osT: osT.length, osE: osE.length } };
  };

  function colLetter(n) {
    var s = '';
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }

  /* ───────── 원본 양식에 계획을 적용해 새 .xlsx Blob 만들기 ───────── */
  X.build = async function (templateBuf, receipts, opts) {
    var plan = X.plan(receipts, opts);
    var zip = await jsZip().loadAsync(toU8(templateBuf));
    var sheets = await sheetMap(zip);
    var byName = {};
    sheets.forEach(function (s) { byName[s.name] = s.path; });

    var names = Object.keys(plan.cells);
    for (var i = 0; i < names.length; i++) {
      var nm = names[i];
      var path = byName[nm];
      if (!path || !zip.file(path)) continue;
      var xml = await zip.file(path).async('string');
      xml = X.patchSheet(xml, plan.cells[nm]);
      zip.file(path, xml);
    }
    /* 열면 다시 계산하도록 */
    var wbFile = zip.file('xl/workbook.xml');
    if (wbFile) {
      var wbx = await wbFile.async('string');
      if (/<calcPr\b/.test(wbx)) {
        wbx = wbx.replace(/<calcPr\b([^>]*?)\/?>/, function (m0, attrs) {
          var a = attrs.replace(/\s*fullCalcOnLoad="[^"]*"/, '');
          return '<calcPr' + a + ' fullCalcOnLoad="1"/>';
        });
      } else {
        wbx = wbx.replace('</workbook>', '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>');
      }
      zip.file('xl/workbook.xml', wbx);
    }
    /* 오래된 계산 체인은 지운다(엑셀이 새로 만든다) */
    if (zip.file('xl/calcChain.xml')) zip.remove('xl/calcChain.xml');
    var relsFile = zip.file('xl/_rels/workbook.xml.rels');
    if (relsFile) {
      var rx = await relsFile.async('string');
      rx = rx.replace(/<Relationship\b[^>]*calcChain[^>]*\/>/g, '');
      zip.file('xl/_rels/workbook.xml.rels', rx);
    }
    var ctFile = zip.file('[Content_Types].xml');
    if (ctFile) {
      var ctx = await ctFile.async('string');
      ctx = ctx.replace(/<Override\b[^>]*calcChain\.xml[^>]*\/>/g, '');
      zip.file('[Content_Types].xml', ctx);
    }
    var out = await zip.generateAsync({
      type: 'uint8array',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
    return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  };

  X.planOnly = function (receipts, opts) { return X.plan(receipts, opts); };
})();
