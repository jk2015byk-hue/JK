/* CarouselStudio — client-side export: PNG, ZIP (store), PDF (JPEG embedded). No external libraries. */
(function () {
  'use strict';

  /* ───────────── CRC32 ───────────── */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  /* ───────────── ZIP (store, UTF-8 names) ───────────── */
  function buildZip(files) {
    /* files: [{name, data:Uint8Array}] */
    var enc = new TextEncoder();
    var now = new Date();
    var dosTime = ((now.getHours() & 0x1F) << 11) | ((now.getMinutes() & 0x3F) << 5) | ((now.getSeconds() >> 1) & 0x1F);
    var dosDate = (((now.getFullYear() - 1980) & 0x7F) << 9) | (((now.getMonth() + 1) & 0x0F) << 5) | (now.getDate() & 0x1F);
    var parts = [];
    var central = [];
    var offset = 0;
    var count = files.length;
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      var nameBytes = enc.encode(f.name);
      var data = f.data;
      var crc = crc32(data);
      var lh = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      parts.push(lh, data);
      var ch = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      central.push(ch);
      offset += lh.length + data.length;
    }
    var cdSize = 0;
    for (var c = 0; c < central.length; c++) cdSize += central[c].length;
    var eocd = new Uint8Array(22);
    var ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, count, true);
    ev.setUint16(10, count, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);
    var total = offset + cdSize + eocd.length;
    var out = new Uint8Array(total);
    var pos = 0;
    for (var p = 0; p < parts.length; p++) { out.set(parts[p], pos); pos += parts[p].length; }
    for (var q = 0; q < central.length; q++) { out.set(central[q], pos); pos += central[q].length; }
    out.set(eocd, pos);
    return out;
  }

  /* ───────────── PDF (one JPEG per page, original slide resolution) ───────────── */
  function asciiBytes(str) {
    var out = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 0xFF;
    return out;
  }
  function hexUtf16(str) {
    var s = 'FEFF';
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      s += ('0000' + code.toString(16).toUpperCase()).slice(-4);
    }
    return '<' + s + '>';
  }
  function pdfDate(d) {
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return "D:" + d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + p2(d.getHours()) + p2(d.getMinutes()) + p2(d.getSeconds()) + "+09'00'";
  }

  function buildPdf(pages, meta) {
    /* pages: [{jpeg:Uint8Array, w, h}] — page box uses slide pixel size (pt) */
    var chunks = [];
    var offset = 0;
    var offsets = [0];
    function push(u8) { chunks.push(u8); offset += u8.length; }
    function pushStr(s) { push(asciiBytes(s)); }
    pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    var n = pages.length;
    var objCount = 2 + n * 3 + 1;
    function beginObj(num) { offsets[num] = offset; pushStr(num + ' 0 obj\n'); }
    function endObj() { pushStr('endobj\n'); }

    /* 1 catalog */
    beginObj(1);
    pushStr('<< /Type /Catalog /Pages 2 0 R >>\n');
    endObj();

    /* 2 pages */
    var kids = [];
    for (var i = 0; i < n; i++) kids.push((3 + i * 3) + ' 0 R');
    beginObj(2);
    pushStr('<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + n + ' >>\n');
    endObj();

    for (var j = 0; j < n; j++) {
      var pg = pages[j];
      var pageNum = 3 + j * 3, contentNum = pageNum + 1, imgNum = pageNum + 2;
      beginObj(pageNum);
      pushStr('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pg.w + ' ' + pg.h + '] /Resources << /XObject << /Im0 ' + imgNum + ' 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ' + contentNum + ' 0 R >>\n');
      endObj();
      var stream = 'q ' + pg.w + ' 0 0 ' + pg.h + ' 0 0 cm /Im0 Do Q\n';
      beginObj(contentNum);
      pushStr('<< /Length ' + stream.length + ' >>\nstream\n' + stream + 'endstream\n');
      endObj();
      beginObj(imgNum);
      pushStr('<< /Type /XObject /Subtype /Image /Width ' + pg.w + ' /Height ' + pg.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.jpeg.length + ' >>\nstream\n');
      push(pg.jpeg);
      pushStr('\nendstream\n');
      endObj();
    }
    var infoNum = objCount;
    beginObj(infoNum);
    pushStr('<< /Title ' + hexUtf16(meta.title || 'CarouselStudio') + ' /Producer (CarouselStudio) /Creator (CarouselStudio web app) /CreationDate (' + pdfDate(new Date()) + ') >>\n');
    endObj();

    var xrefStart = offset;
    var xref = 'xref\n0 ' + (objCount + 1) + '\n0000000000 65535 f \n';
    for (var k = 1; k <= objCount; k++) xref += ('0000000000' + offsets[k]).slice(-10) + ' 00000 n \n';
    pushStr(xref);
    pushStr('trailer\n<< /Size ' + (objCount + 1) + ' /Root 1 0 R /Info ' + infoNum + ' 0 R >>\nstartxref\n' + xrefStart + '\n%%EOF\n');

    var out = new Uint8Array(offset);
    var pos = 0;
    for (var c = 0; c < chunks.length; c++) { out.set(chunks[c], pos); pos += chunks[c].length; }
    return out;
  }

  /* ───────────── canvas capture ───────────── */
  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) { if (b) resolve(b); else reject(new Error('Canvas export failed')); }, type, quality);
    });
  }
  function blobToU8(blob) {
    return blob.arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
  }

  function slideTypeName(project, i) {
    var t = (project.slides[i] && project.slides[i].type) || 'point';
    return t;
  }

  function makeCanvas(project, lang, logoImg) {
    var preset = (window.CS_RENDER.PRESETS[project.preset]) || window.CS_RENDER.PRESETS.instagram;
    var c = document.createElement('canvas');
    c.width = preset.w; c.height = preset.h;
    return c;
  }

  /* render one slide to PNG blob */
  function renderOne(project, index, lang, logoImg) {
    var c = makeCanvas(project, lang, logoImg);
    var ctx = c.getContext('2d');
    window.CS_RENDER.renderSlide(ctx, project, index, lang, logoImg);
    return canvasToBlob(c, 'image/png').then(function (blob) {
      return { canvas: c, blob: blob };
    });
  }

  /* all slides → [{name, data}] png files */
  function renderAllPngFiles(project, lang, logoImg, onProgress) {
    var c = makeCanvas(project, lang, logoImg);
    var ctx = c.getContext('2d');
    var files = [];
    var total = project.slides.length;
    var chain = Promise.resolve();
    project.slides.forEach(function (s, i) {
      chain = chain.then(function () {
        window.CS_RENDER.renderSlide(ctx, project, i, lang, logoImg);
        return canvasToBlob(c, 'image/png').then(blobToU8).then(function (u8) {
          var num = (i + 1 < 10 ? '0' : '') + (i + 1);
          files.push({ name: num + '-' + slideTypeName(project, i) + '.png', data: u8 });
          if (onProgress) onProgress(i + 1, total);
        });
      });
    });
    return chain.then(function () { return files; });
  }

  function renderAllPdf(project, lang, logoImg, onProgress) {
    var preset = (window.CS_RENDER.PRESETS[project.preset]) || window.CS_RENDER.PRESETS.instagram;
    var c = makeCanvas(project, lang, logoImg);
    var ctx = c.getContext('2d');
    var pages = [];
    var total = project.slides.length;
    var chain = Promise.resolve();
    project.slides.forEach(function (s, i) {
      chain = chain.then(function () {
        window.CS_RENDER.renderSlide(ctx, project, i, lang, logoImg);
        return canvasToBlob(c, 'image/jpeg', 0.93).then(blobToU8).then(function (u8) {
          pages.push({ jpeg: u8, w: preset.w, h: preset.h });
          if (onProgress) onProgress(i + 1, total);
        });
      });
    });
    return chain.then(function () {
      return buildPdf(pages, { title: project.title || 'CarouselStudio' });
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename; a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 5000);
  }

  function stamp() {
    var d = new Date();
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes());
  }

  function safeSlug(s) {
    return String(s || 'carousel').replace(/[^A-Za-z0-9\uAC00-\uD7A3]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'carousel';
  }

  window.CS_EXPORT = {
    crc32: crc32,
    buildZip: buildZip,
    buildPdf: buildPdf,
    renderOne: renderOne,
    renderAllPngFiles: renderAllPngFiles,
    renderAllPdf: renderAllPdf,
    downloadBlob: downloadBlob,
    stamp: stamp,
    safeSlug: safeSlug
  };
})();
