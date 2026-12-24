/* CarouselStudio — canvas slide renderer (original vector themes, zero external images) */
(function () {
  'use strict';

  var FONT_STACK = 'CarouselKR, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
  /* Online free build: watermark always shown. The paid offline Pro edition ships its own render.js with PRO_EDITION = true. */
  var PRO_EDITION = false;

  /* ───────────── Themes (original palettes) ───────────── */
  var THEMES = [
    {
      id: 'clean-editorial', pro: false,
      name: { ko: '클린 에디토리얼', en: 'Clean Editorial' },
      bg: { type: 'solid', c1: '#F6F3EC' }, ink: '#16171B', inkSoft: '#5A5F66',
      primary: '#1F3A93', accent: '#E4572E', onPrimary: '#FFFFFF', pattern: 'editorial'
    },
    {
      id: 'warm-cream', pro: false,
      name: { ko: '웜 크림', en: 'Warm Cream' },
      bg: { type: 'gradient', c1: '#FBF1E3', c2: '#F6E1C8' }, ink: '#38271C', inkSoft: '#7B6352',
      primary: '#B4532A', accent: '#E0A106', onPrimary: '#FFFFFF', pattern: 'blob'
    },
    {
      id: 'midnight-pro', pro: false,
      name: { ko: '미드나잇 프로', en: 'Midnight Pro' },
      bg: { type: 'gradient', c1: '#0E1726', c2: '#15263F' }, ink: '#F4F7FB', inkSoft: '#A7B8CE',
      primary: '#6EA8FF', accent: '#F5C451', onPrimary: '#081120', pattern: 'grid'
    },
    {
      id: 'mint-fresh', pro: false,
      name: { ko: '민트 프레시', en: 'Mint Fresh' },
      bg: { type: 'solid', c1: '#E8F7F0' }, ink: '#0E3B2E', inkSoft: '#456E62',
      primary: '#0E9F6E', accent: '#F59E0B', onPrimary: '#FFFFFF', pattern: 'rings'
    },
    {
      id: 'bold-contrast', pro: false,
      name: { ko: '볼드 컨트라스트', en: 'Bold Contrast' },
      bg: { type: 'solid', c1: '#111111' }, ink: '#FFFFFF', inkSoft: '#BDBDBD',
      primary: '#FFD400', accent: '#FF5A5A', onPrimary: '#111111', pattern: 'stripes'
    },
    {
      id: 'soft-pastel', pro: false,
      name: { ko: '소프트 파스텔', en: 'Soft Pastel' },
      bg: { type: 'gradient', c1: '#F0EAFF', c2: '#FFE8F1' }, ink: '#2E2A4A', inkSoft: '#67618A',
      primary: '#7C5CFF', accent: '#FF6F9C', onPrimary: '#FFFFFF', pattern: 'dots'
    },
    {
      id: 'forest-journal', pro: true,
      name: { ko: '포레스트 저널', en: 'Forest Journal' },
      bg: { type: 'gradient', c1: '#12352B', c2: '#1C4638' }, ink: '#F3ECDB', inkSoft: '#B4C9BE',
      primary: '#E9C46A', accent: '#E76F51', onPrimary: '#12352B', pattern: 'rings'
    },
    {
      id: 'ocean-blue', pro: true,
      name: { ko: '오션 블루', en: 'Ocean Blue' },
      bg: { type: 'gradient', c1: '#0B3B6F', c2: '#10508F' }, ink: '#F2F7FF', inkSoft: '#B4CBE6',
      primary: '#4CC9F0', accent: '#FFD166', onPrimary: '#04223F', pattern: 'blob'
    }
  ];

  var PRESETS = {
    instagram: { ko: '인스타그램 4:5', en: 'Instagram 4:5', w: 1080, h: 1350, hint: { ko: '1080×1350 px · 피드 캐러셀', en: '1080×1350 px · feed carousel' } },
    square: { ko: '정사각형 1:1', en: 'Square 1:1', w: 1080, h: 1080, hint: { ko: '1080×1080 px · 피드·스레드', en: '1080×1080 px · feed & Threads' } },
    linkedin: { ko: '링크드인 캐러셀', en: 'LinkedIn carousel', w: 1080, h: 1350, hint: { ko: '1080×1350 px · PDF 문서 업로드용', en: '1080×1350 px · ready for PDF document post' } }
  };

  var SLIDE_TYPES = ['cover', 'point', 'quote', 'checklist', 'outro'];
  var TYPE_LABEL = {
    cover: { ko: '표지', en: 'Cover', icon: '▣' },
    point: { ko: '본문', en: 'Point', icon: '▤' },
    quote: { ko: '인용', en: 'Quote', icon: '❝' },
    checklist: { ko: '체크리스트', en: 'Checklist', icon: '✓' },
    outro: { ko: '마무리', en: 'Outro', icon: '➜' }
  };

  /* ───────────── color helpers ───────────── */
  function hexToRgb(hex) {
    if (typeof hex !== 'string') return [0, 0, 0];
    var h = hex.replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return [0, 0, 0];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgba(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  function mix(h1, h2, t) {
    var a = hexToRgb(h1), b = hexToRgb(h2);
    var r = Math.round(a[0] + (b[0] - a[0]) * t), g = Math.round(a[1] + (b[1] - a[1]) * t), bl = Math.round(a[2] + (b[2] - a[2]) * t);
    return '#' + [r, g, bl].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }
  function relLum(hex) {
    var c = hexToRgb(hex).map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    var l1 = relLum(a), l2 = relLum(b);
    if (l1 < l2) { var t = l1; l1 = l2; l2 = t; }
    return (l1 + 0.05) / (l2 + 0.05);
  }

  function getTheme(id) {
    for (var i = 0; i < THEMES.length; i++) if (THEMES[i].id === id) return THEMES[i];
    return THEMES[0];
  }

  function resolvePalette(project) {
    var theme = getTheme(project.theme);
    var colors = project.colors || {};
    var pal = {
      themeId: theme.id,
      pattern: theme.pattern,
      bg: {
        type: theme.bg.type,
        c1: theme.bg.c1,
        c2: theme.bg.c2 || theme.bg.c1
      },
      ink: theme.ink,
      inkSoft: theme.inkSoft,
      primary: theme.primary,
      accent: theme.accent,
      onPrimary: theme.onPrimary
    };
    if (colors.bg) {
      pal.bg = { type: 'solid', c1: colors.bg, c2: colors.bg };
      if (contrast(pal.ink, colors.bg) < 4.5) pal.ink = relLum(colors.bg) > 0.45 ? '#141414' : '#FAF8F4';
      pal.inkSoft = mix(pal.ink, colors.bg, 0.34);
    }
    if (colors.primary) {
      pal.primary = colors.primary;
      pal.onPrimary = relLum(colors.primary) > 0.58 ? '#101010' : '#FFFFFF';
    }
    if (colors.accent) pal.accent = colors.accent;
    if (colors.bg && !colors.primary && contrast(pal.primary, pal.bg.c1) < 2.2) {
      pal.primary = pal.ink;
      pal.onPrimary = pal.bg.c1;
    }
    pal.onAccent = relLum(pal.accent) > 0.58 ? '#101010' : '#FFFFFF';
    return pal;
  }

  /* ───────────── canvas helpers ───────────── */
  function rrect(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.min(w, h) / 2));
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function setFont(ctx, weight, size, ls) {
    ctx.font = weight + ' ' + Math.max(8, Math.round(size)) + 'px ' + FONT_STACK;
    if ('letterSpacing' in ctx) ctx.letterSpacing = (ls || 0) + 'px';
  }

  function tokenize(para) {
    var out = [];
    /* words (Latin + Hangul runs) wrap as a unit; a word longer than the line breaks by character */
    var re = /[A-Za-z0-9@#&_'\-\.%~:;,!?…\u00C0-\u024F\uAC00-\uD7A3\u3130-\u318F]+|\s+|[\s\S]/g;
    var m;
    while ((m = re.exec(para)) !== null) {
      if (/^\s+$/.test(m[0])) out.push(' ');
      else out.push(m[0]);
    }
    return out;
  }

  function wrapParagraph(ctx, para, maxWidth) {
    if (!para) return [''];
    var lines = [];
    var tokens = tokenize(para);
    var line = '';
    function pushLine() { lines.push(line.replace(/\s+$/, '')); line = ''; }
    for (var i = 0; i < tokens.length; i++) {
      var tk = tokens[i];
      if (tk === ' ') {
        if (line && !/\s$/.test(line)) line += ' ';
        continue;
      }
      var test = line + tk;
      if (ctx.measureText(test).width <= maxWidth || !line.trim()) {
        if (line.trim() === '' && ctx.measureText(tk).width > maxWidth && tk.length > 1) {
          /* single token wider than line: break by character */
          var part = '';
          for (var c = 0; c < tk.length; c++) {
            if (ctx.measureText(part + tk[c]).width > maxWidth && part) { lines.push(part); part = ''; }
            part += tk[c];
          }
          line = part;
        } else {
          line = test;
        }
      } else {
        pushLine();
        line = tk;
        if (ctx.measureText(line).width > maxWidth && tk.length > 1) {
          var part2 = '';
          for (var k = 0; k < tk.length; k++) {
            if (ctx.measureText(part2 + tk[k]).width > maxWidth && part2) { lines.push(part2); part2 = ''; }
            part2 += tk[k];
          }
          line = part2;
        }
      }
    }
    if (line.trim() !== '' || lines.length === 0) pushLine();
    return lines;
  }

  /* wraps multi-paragraph text; returns {lines:[{text, gapBefore}], height} */
  function wrapText(ctx, text, maxWidth, lineHeight) {
    var paras = String(text == null ? '' : text).split(/\n+/);
    var out = [];
    var y = 0;
    for (var p = 0; p < paras.length; p++) {
      var para = paras[p];
      if (!para.trim()) continue;
      var ls = wrapParagraph(ctx, para.trim(), maxWidth);
      for (var i = 0; i < ls.length; i++) {
        out.push({ text: ls[i], y: y });
        y += lineHeight;
      }
      y += lineHeight * 0.18;
    }
    if (out.length) y -= lineHeight * 0.18;
    return { lines: out, height: y };
  }

  function drawWrapped(ctx, wrapped, x, yTop, lineHeight, size, weight, color, align, ls) {
    setFont(ctx, weight, size, ls || 0);
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    for (var i = 0; i < wrapped.lines.length; i++) {
      var ln = wrapped.lines[i];
      ctx.fillText(ln.text, x, yTop + ln.y + lineHeight / 2);
    }
  }

  function fitText(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    var t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1);
    return t + '…';
  }

  function fitScale(measureFn, limit, min, max) {
    if (measureFn(max) <= limit) return max;
    if (measureFn(min) >= limit) return min;
    var lo = min, hi = max;
    for (var i = 0; i < 20; i++) {
      var mid = (lo + hi) / 2;
      if (measureFn(mid) <= limit) lo = mid; else hi = mid;
    }
    return lo;
  }

  /* headline wrapper that avoids a lonely 1–3 character last line by nudging the size down a little */
  function wrapHead(ctx, text, maxW, weight, size, factor, ls) {
    var cur = size;
    var w = null;
    for (var k = 0; k < 7; k++) {
      setFont(ctx, weight, cur, ls || 0);
      w = wrapText(ctx, text || ' ', maxW, cur * factor);
      if (w.lines.length <= 1) break;
      var last = w.lines[w.lines.length - 1].text;
      var lastW = ctx.measureText(last).width;
      if (lastW >= maxW * 0.17 || cur < 40) break;
      cur = cur * 0.95;
    }
    return { wrap: w, size: cur, lineH: cur * factor };
  }

  function roundRectPath(ctx, x, y, w, h, r) { rrect(ctx, x, y, w, h, r); }

  /* ───────────── background ───────────── */
  function drawBackground(ctx, pal, W, H) {
    if (pal.bg.type === 'gradient' && pal.bg.c1 !== pal.bg.c2) {
      var g = ctx.createLinearGradient(0, 0, W * 0.9, H);
      g.addColorStop(0, pal.bg.c1);
      g.addColorStop(1, pal.bg.c2);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = pal.bg.c1;
    }
    ctx.fillRect(0, 0, W, H);

    var p = pal.pattern;
    ctx.save();
    if (p === 'editorial') {
      ctx.strokeStyle = rgba(pal.primary, 0.16);
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(W + 40, H - 230, 330, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(W + 40, H - 230, 210, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = rgba(pal.accent, 0.92);
      ctx.beginPath(); ctx.arc(W - 128, 152, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba(pal.primary, 0.9);
      ctx.fillRect(0, 0, W, 10);
    } else if (p === 'blob') {
      var grad1 = ctx.createRadialGradient(W * 0.95, H * 0.10, 0, W * 0.95, H * 0.10, W * 0.52);
      grad1.addColorStop(0, rgba(pal.accent, 0.20)); grad1.addColorStop(1, rgba(pal.accent, 0));
      ctx.fillStyle = grad1; ctx.fillRect(0, 0, W, H);
      var grad2 = ctx.createRadialGradient(W * 0.02, H * 0.94, 0, W * 0.02, H * 0.94, W * 0.55);
      grad2.addColorStop(0, rgba(pal.primary, 0.18)); grad2.addColorStop(1, rgba(pal.primary, 0));
      ctx.fillStyle = grad2; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = rgba(pal.primary, 0.14); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(W - 90, H - 110, 170, 0, Math.PI * 2); ctx.stroke();
    } else if (p === 'grid') {
      ctx.fillStyle = rgba(pal.ink, 0.09);
      for (var x = 66; x < W; x += 54) {
        for (var y = 66; y < H - 40; y += 54) {
          ctx.beginPath(); ctx.arc(x, y, 2.1, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.save();
      ctx.translate(W - 150, H - 190); ctx.rotate(-0.22);
      ctx.strokeStyle = rgba(pal.primary, 0.22); ctx.lineWidth = 6;
      roundRectPath(ctx, -190, -190, 380, 380, 56); ctx.stroke();
      ctx.restore();
      var gl = ctx.createRadialGradient(W * 0.9, 0, 0, W * 0.9, 0, W * 0.6);
      gl.addColorStop(0, rgba(pal.accent, 0.16)); gl.addColorStop(1, rgba(pal.accent, 0));
      ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H);
    } else if (p === 'rings') {
      ctx.strokeStyle = rgba(pal.primary, 0.16); ctx.lineWidth = 3;
      for (var r = 150; r <= 480; r += 66) {
        ctx.beginPath(); ctx.arc(20, H - 120, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = rgba(pal.accent, 0.9);
      ctx.beginPath(); ctx.arc(W - 118, 142, 20, 0, Math.PI * 2); ctx.fill();
      var gg = ctx.createRadialGradient(W * 0.5, 0, 0, W * 0.5, 0, W * 0.7);
      gg.addColorStop(0, rgba(pal.primary, 0.08)); gg.addColorStop(1, rgba(pal.primary, 0));
      ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
    } else if (p === 'stripes') {
      ctx.save();
      ctx.translate(W + 30, -30); ctx.rotate(-0.42);
      ctx.fillStyle = rgba(pal.primary, 0.22);
      ctx.fillRect(-420, 60, 640, 86);
      ctx.fillStyle = rgba(pal.accent, 0.75);
      ctx.fillRect(-420, 176, 640, 18);
      ctx.fillStyle = rgba(pal.primary, 0.10);
      ctx.fillRect(-420, 214, 640, 44);
      ctx.restore();
      ctx.fillStyle = rgba(pal.accent, 0.85);
      ctx.beginPath(); ctx.arc(100, H - 96, 18, 0, Math.PI * 2); ctx.fill();
    } else if (p === 'dots') {
      ctx.fillStyle = rgba(pal.ink, 0.08);
      for (var x2 = 72; x2 < W; x2 += 58) {
        for (var y2 = 72; y2 < H - 40; y2 += 58) {
          ctx.beginPath(); ctx.arc(x2, y2, 2.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.fillStyle = rgba(pal.accent, 0.16);
      ctx.beginPath(); ctx.arc(W - 20, H - 20, 250, Math.PI, Math.PI * 1.5); ctx.lineTo(W - 20, H - 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = rgba(pal.primary, 0.14);
      ctx.beginPath(); ctx.arc(40, 40, 130, 0, Math.PI * 0.5); ctx.lineTo(40, 40); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  /* ───────────── shared pieces ───────────── */
  function drawKicker(ctx, text, x, y, pal, opts) {
    opts = opts || {};
    var size = opts.size || 25;
    var ls = 1.4;
    setFont(ctx, 700, size, ls);
    var label = String(text || '').trim();
    if (!label) return { w: 0, h: 0 };
    if (/^[A-Za-z0-9 ·&+._-]+$/.test(label)) label = label.toUpperCase();
    var tw = ctx.measureText(label).width;
    var padX = opts.padX || 28;
    var h = opts.h || 56;
    var w = Math.min(tw + padX * 2, opts.maxW || 9999);
    var fill = opts.tone === 'accent' ? pal.accent : pal.primary;
    var fg = opts.tone === 'accent' ? pal.onAccent : pal.onPrimary;
    ctx.fillStyle = fill;
    roundRectPath(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.fillStyle = fg;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    setFont(ctx, 700, size, ls);
    ctx.fillText(fitText(ctx, label, w - padX * 2), x + padX, y + h / 2 + 1);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    return { w: w, h: h };
  }

  function pillWidth(ctx, text, size, padX) {
    setFont(ctx, 700, size || 25, 1.4);
    var label = String(text || '').trim();
    if (/^[A-Za-z0-9 ·&+._-]+$/.test(label)) label = label.toUpperCase();
    return ctx.measureText(label).width + (padX || 28) * 2;
  }

  function drawHeader(ctx, env, pal) {
    var brand = env.project.brand || {};
    var name = String(brand.name || '').trim();
    var logo = env.logoImg;
    var x = env.M, y = 62;
    if (logo) {
      var s = 46;
      ctx.save();
      roundRectPath(ctx, x, y - 2, s, s, 12); ctx.clip();
      ctx.drawImage(logo, x, y - 2, s, s);
      ctx.restore();
      x += s + 14;
    } else if (name) {
      ctx.fillStyle = pal.primary;
      roundRectPath(ctx, x, y + 8, 20, 20, 6); ctx.fill();
      x += 32;
    }
    if (name) {
      setFont(ctx, 500, 27, 0);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(pal.ink, 0.86);
      ctx.fillText(fitText(ctx, name, env.W * 0.55), x, y + 19);
    }
    /* right side small marker: three quiet dots */
    ctx.fillStyle = rgba(pal.ink, 0.20);
    for (var d = 0; d < 3; d++) {
      ctx.beginPath(); ctx.arc(env.W - env.M - 6 - d * 16, y + 19, 4.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawFooter(ctx, slide, env, pal, idx, total) {
    var opt = env.project.options || {};
    var brand = env.project.brand || {};
    var yLine = env.H - 128;
    ctx.strokeStyle = rgba(pal.ink, 0.16);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(env.M, yLine); ctx.lineTo(env.W - env.M, yLine); ctx.stroke();

    var yText = env.H - 76;
    var rightX = env.W - env.M;
    var rightW = 0;
    var showPage = opt.pageNumbers !== false && slide.showPage !== false;
    if (showPage) {
      var pg = pad2(idx + 1) + ' / ' + pad2(total);
      setFont(ctx, 700, 26, 0);
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = pal.ink;
      ctx.fillText(pg, rightX, yText);
      rightW = ctx.measureText(pg).width;
    }
    if (!PRO_EDITION) {
      setFont(ctx, 500, 21, 0);
      var wm = 'CarouselStudio';
      var wmW = ctx.measureText(wm).width;
      var wmX = rightX - rightW - (rightW ? 26 : 0);
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(pal.ink, 0.40);
      ctx.fillText(wm, wmX, yText + 1);
      rightW = rightW ? rightW + 26 + wmW : wmW;
    }

    var handle = String(slide.footer || brand.handle || '').trim();
    var parts = [];
    if (handle) parts.push(handle);
    if (opt.originalBadge !== false) parts.push('Original Content');
    if (parts.length) {
      var left = parts.join('   ·   ');
      var avail = env.W - 2 * env.M - rightW - 28;
      setFont(ctx, 500, 24, 0);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = pal.inkSoft;
      ctx.fillText(fitText(ctx, left, Math.max(60, avail)), env.M, yText);
    }

    if (opt.aiDisclosure) {
      setFont(ctx, 400, 20, 0);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(pal.ink, 0.55);
      var note = env.lang === 'en'
        ? 'AI disclosure: parts of this content were created with AI assistance.'
        : 'AI 활용 안내: 일부 내용이 AI의 도움으로 작성되었을 수 있습니다.';
      ctx.fillText(fitText(ctx, note, env.W - 2 * env.M), env.M, yLine - 26);
    }
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function checkBadge(ctx, x, y, s, pal) {
    ctx.fillStyle = pal.primary;
    roundRectPath(ctx, x, y, s, s, s * 0.3); ctx.fill();
    ctx.strokeStyle = pal.onPrimary;
    ctx.lineWidth = Math.max(3, s * 0.115);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + s * 0.27, y + s * 0.53);
    ctx.lineTo(x + s * 0.44, y + s * 0.69);
    ctx.lineTo(x + s * 0.75, y + s * 0.34);
    ctx.stroke();
  }

  function drawBulletIcon(ctx, x, y, s, pal) {
    ctx.fillStyle = pal.accent;
    ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.27, 0, Math.PI * 2); ctx.fill();
  }

  /* ───────────── slide layouts ───────────── */
  function contentBox(env) {
    var top = env.contentTop;
    var bottom = env.contentBottom;
    return { top: top, bottom: bottom, h: bottom - top };
  }

  function drawCover(ctx, slide, env, pal) {
    var W = env.W, M = env.M;
    var box = contentBox(env);
    var kickerH = 0;
    if (slide.kicker && slide.kicker.trim()) {
      drawKicker(ctx, slide.kicker, M, box.top, pal);
      kickerH = 56 + 46;
    }
    var hintH = 96;
    var top = box.top + kickerH;
    var limit = box.bottom - hintH - top;
    var maxW = W - 2 * M;
    var title = slide.headline || '';
    var body = slide.body || '';
    var phTitle = env.lang === 'en' ? 'Your headline here' : '제목을 입력하세요';

    function headAt(sc) {
      /* measure and draw the same text (placeholder included) so the accent bar never overlaps it */
      return wrapHead(ctx, title.trim() ? title : phTitle, maxW - 6, 700, 128 * sc, 1.12, -1);
    }
    function measure(sc) {
      var hl = headAt(sc), bs = 40 * Math.max(0.72, sc);
      setFont(ctx, 400, bs, 0);
      var bw = wrapText(ctx, body || ' ', maxW, bs * 1.56);
      var total = hl.wrap.height;
      if (body) total += 46 + 14 + 40 + bw.height;
      return total;
    }
    var sc = fitScale(measure, limit, 0.45, 1);
    var hl = headAt(sc);
    var hs = hl.size, hw = hl.wrap, hLH = hl.lineH;
    var bs = 40 * Math.max(0.72, sc), bLH = bs * 1.56;
    var y = top;
    if (!title.trim()) {
      drawWrapped(ctx, hw, M, y, hLH, hs, 700, rgba(pal.ink, 0.22), 'left', -1);
    } else {
      drawWrapped(ctx, hw, M, y, hLH, hs, 700, pal.ink, 'left', -1);
    }
    y += hw.height;
    y += 46;
    ctx.fillStyle = pal.accent;
    roundRectPath(ctx, M, y, 132, 14, 7); ctx.fill();
    y += 14 + 40;
    if (body.trim()) {
      setFont(ctx, 400, bs, 0);
      var bw = wrapText(ctx, body, maxW, bLH);
      drawWrapped(ctx, bw, M, y, bLH, bs, 400, pal.inkSoft, 'left', 0);
    }
    /* swipe hint */
    var hy = box.bottom - 44;
    ctx.fillStyle = pal.primary;
    ctx.beginPath(); ctx.arc(M + 34, hy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.onPrimary; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(M + 20, hy); ctx.lineTo(M + 46, hy); ctx.moveTo(M + 36, hy - 10); ctx.lineTo(M + 46, hy); ctx.lineTo(M + 36, hy + 10); ctx.stroke();
    setFont(ctx, 500, 26, 0.5);
    ctx.fillStyle = pal.inkSoft; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(env.lang === 'en' ? 'Swipe for more' : '밀어서 더 보기', M + 88, hy + 1);
  }

  function drawPoint(ctx, slide, env, pal, idx) {
    var W = env.W, M = env.M;
    var box = contentBox(env);
    var maxW = W - 2 * M;

    /* ghost index number behind */
    ctx.save();
    setFont(ctx, 700, 236, -8);
    ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    ctx.fillStyle = rgba(pal.ink, 0.055);
    ctx.fillText(pad2(idx + 1), W - M + 16, box.top - 46);
    ctx.restore();

    var kickerH = 0;
    if (slide.kicker && slide.kicker.trim()) {
      drawKicker(ctx, slide.kicker, M, box.top, pal);
      kickerH = 56 + 44;
    }
    var top = box.top + kickerH;
    var limit = box.bottom - top;
    var title = slide.headline || '', body = slide.body || '';
    var bullets = (slide.bullets || []).filter(function (b) { return String(b).trim(); });

    function layout(sc) {
      var bs = 37 * sc, bulS = 33 * sc;
      var phTitle = env.lang === 'en' ? 'Add a headline' : '제목을 입력하세요';
      var hl = wrapHead(ctx, title.trim() ? title : phTitle, maxW, 700, 86 * sc, 1.2, -1);
      var hs = hl.size, hw = hl.wrap, hLH = hl.lineH;
      var bodyWrap = null, bodyH = 0, bulletRows = [], bulletsH = 0;
      if (body.trim()) {
        setFont(ctx, 400, bs, 0);
        bodyWrap = wrapText(ctx, body, maxW, bs * 1.62);
        bodyH = bodyWrap.height;
      }
      if (bullets.length) {
        /* v2.5: 3줄 요약 slide (no body, exactly 3 bullets) — gently shrink the bullet font so each line stays on one visual line. */
        setFont(ctx, 500, bulS, 0);
        if (!body.trim() && bullets.length === 3) {
          var avail0 = maxW - bulS * 1.12 - 22;
          var widest0 = 0;
          for (var wi = 0; wi < 3; wi++) widest0 = Math.max(widest0, ctx.measureText(bullets[wi]).width);
          if (widest0 > avail0 && widest0 <= avail0 * 1.55) bulS = bulS * (avail0 / widest0);
        }
        setFont(ctx, 500, bulS, 0);
        var iconS = bulS * 1.12;
        for (var i = 0; i < bullets.length; i++) {
          var bw = wrapText(ctx, bullets[i], maxW - iconS - 22, bulS * 1.5);
          var rowH = Math.max(iconS + 8, bw.height + 14);
          bulletRows.push({ wrap: bw, h: rowH });
          bulletsH += rowH + (i < bullets.length - 1 ? 16 : 0);
        }
      }
      var total = hw.height;
      if (body.trim()) total += 34 + 14 + 34 + bodyH;
      if (bullets.length) total += (body.trim() || title.trim() ? 38 : 0) + bulletsH;
      return { hs: hs, hLH: hLH, bs: bs, bulS: bulS, hw: hw, bodyWrap: bodyWrap, bodyH: bodyH, bulletRows: bulletRows, bulletsH: bulletsH, total: total };
    }

    var sc = fitScale(function (s) { return layout(s).total; }, limit, 0.42, 1);
    var L = layout(sc);
    var y = top + Math.max(0, (limit - L.total) * 0.28);
    if (title.trim()) {
      drawWrapped(ctx, L.hw, M, y, L.hLH, L.hs, 700, pal.ink, 'left', -1);
    } else {
      drawWrapped(ctx, L.hw, M, y, L.hLH, L.hs, 700, rgba(pal.ink, 0.22), 'left', -1);
    }
    y += L.hw.height;
    if (body.trim()) {
      y += 34;
      ctx.fillStyle = pal.primary;
      roundRectPath(ctx, M, y, 84, 12, 6); ctx.fill();
      y += 12 + 34;
      drawWrapped(ctx, L.bodyWrap, M, y, L.bs * 1.62, L.bs, 400, pal.inkSoft, 'left', 0);
      y += L.bodyH;
    }
    if (L.bulletRows.length) {
      y += 38;
      var iconS = L.bulS * 1.12;
      for (var i = 0; i < L.bulletRows.length; i++) {
        var row = L.bulletRows[i];
        drawBulletIcon(ctx, M + 2, y + 4, iconS, pal);
        drawWrapped(ctx, row.wrap, M + iconS + 24, y, L.bulS * 1.5, L.bulS, 500, pal.ink, 'left', 0);
        y += row.h + 16;
      }
    }
  }

  function drawQuote(ctx, slide, env, pal) {
    var W = env.W, M = env.M;
    var box = contentBox(env);
    var maxW = W - 2 * M - 60;
    var kickerH = 0;
    var kicker = slide.kicker && slide.kicker.trim();
    if (kicker) {
      var kw = pillWidth(ctx, kicker, 25, 28);
      drawKicker(ctx, kicker, (W - kw) / 2, box.top, pal);
      kickerH = 56 + 40;
    }
    var top = box.top + kickerH;
    var limit = box.bottom - top;
    var title = slide.headline || '', body = slide.body || '';

    function layout(sc) {
      var hs = 84 * sc, bs = 34 * sc;
      var phTitle = env.lang === 'en' ? 'Add a quote' : '인용 문구를 입력하세요';
      var hlQ = wrapHead(ctx, title.trim() ? title : phTitle, maxW, 700, hs, 1.3, -1);
      hs = hlQ.size; var hw = hlQ.wrap, hLH = hlQ.lineH;
      var bw = null, bodyH = 0;
      if (body.trim()) {
        setFont(ctx, 500, bs, 0);
        bw = wrapText(ctx, '— ' + body.trim(), Math.min(maxW, 860), bs * 1.56);
        bodyH = 46 + bw.height;
      }
      var total = 150 + hw.height + bodyH + 44;
      return { hs: hs, hLH: hLH, bs: bs, hw: hw, bw: bw, bodyH: bodyH, total: total };
    }
    var sc = fitScale(function (s) { return layout(s).total; }, limit, 0.42, 1);
    var L = layout(sc);
    var y = top + Math.max(0, (limit - L.total) / 2);

    /* big quote mark */
    setFont(ctx, 700, 190, 0);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba(pal.primary, 0.55);
    ctx.fillText('“', W / 2, y + 72);
    y += 150;

    if (title.trim()) {
      drawWrapped(ctx, L.hw, W / 2, y, L.hLH, L.hs, 700, pal.ink, 'center', -1);
    } else {
      drawWrapped(ctx, L.hw, W / 2, y, L.hLH, L.hs, 700, rgba(pal.ink, 0.22), 'center', -1);
    }
    y += L.hw.height;
    /* accent underline */
    y += 30;
    ctx.fillStyle = pal.accent;
    roundRectPath(ctx, W / 2 - 48, y, 96, 10, 5); ctx.fill();
    y += 10;
    if (body.trim()) {
      y += 46;
      drawWrapped(ctx, L.bw, W / 2, y, L.bs * 1.56, L.bs, 500, pal.inkSoft, 'center', 0);
    }
  }

  function drawChecklist(ctx, slide, env, pal) {
    var W = env.W, M = env.M;
    var box = contentBox(env);
    var maxW = W - 2 * M;
    var kickerH = 0;
    if (slide.kicker && slide.kicker.trim()) {
      drawKicker(ctx, slide.kicker, M, box.top, pal);
      kickerH = 56 + 36;
    }
    var top = box.top + kickerH;
    var limit = box.bottom - top;
    var title = slide.headline || '', body = slide.body || '';
    var items = (slide.bullets || []).map(function (s) { return String(s).trim(); }).filter(Boolean);
    if (!items.length) items = env.lang === 'en' ? ['Add checklist items in the editor'] : ['편집기에서 체크 항목을 입력하세요'];

    function layout(sc) {
      var bs = 31 * sc, its = 33 * sc;
      var hlC = wrapHead(ctx, title || ' ', maxW, 700, 78 * sc, 1.18, -1);
      var hs = hlC.size, hw = hlC.wrap, hLH = hlC.lineH;
      var bodyH = 0, bw = null;
      if (body.trim()) { setFont(ctx, 400, bs, 0); bw = wrapText(ctx, body, maxW, bs * 1.5); bodyH = 26 + bw.height; }
      var padY = 20 * sc, padX = 22 * sc, badge = 44 * sc, gap = 16 * sc;
      var textW = maxW - padX * 2 - badge - 20;
      return { hs: hs, hLH: hLH, bs: bs, its: its, hw: hw, bw: bw, bodyH: bodyH, padY: padY, padX: padX, badge: badge, gap: gap, textW: textW };
    }
    function measure(sc) {
      var L = layout(sc);
      var total = (title.trim() ? L.hw.height : L.hLH) + L.bodyH + 34;
      for (var i = 0; i < items.length; i++) {
        setFont(ctx, 500, L.its, 0);
        var w = wrapText(ctx, items[i], L.textW, L.its * 1.45);
        var rowH = Math.max(L.badge + L.padY * 2, w.height + L.padY * 2);
        total += rowH + (i < items.length - 1 ? L.gap : 0);
      }
      return total;
    }
    var sc = fitScale(measure, limit, 0.42, 1);
    var L = layout(sc);
    var totalH = measure(sc);
    var y = top + Math.max(0, (limit - totalH) * 0.12);
    if (title.trim()) {
      drawWrapped(ctx, L.hw, M, y, L.hLH, L.hs, 700, pal.ink, 'left', -1);
      y += L.hw.height;
    } else {
      drawWrapped(ctx, wrapText(ctx, env.lang === 'en' ? 'Checklist headline' : '체크리스트 제목', maxW, L.hLH), M, y, L.hLH, L.hs, 700, rgba(pal.ink, 0.22), 'left', -1);
      y += L.hLH;
    }
    if (body.trim()) {
      y += 26;
      drawWrapped(ctx, L.bw, M, y, L.bs * 1.5, L.bs, 400, pal.inkSoft, 'left', 0);
      y += L.bodyH;
    }
    y += 34;
    for (var i = 0; i < items.length; i++) {
      setFont(ctx, 500, L.its, 0);
      var w = wrapText(ctx, items[i], L.textW, L.its * 1.45);
      var rowH = Math.max(L.badge + L.padY * 2, w.height + L.padY * 2);
      ctx.fillStyle = rgba(pal.ink, 0.06);
      roundRectPath(ctx, M, y, maxW, rowH, 24); ctx.fill();
      ctx.strokeStyle = rgba(pal.ink, 0.09); ctx.lineWidth = 2;
      roundRectPath(ctx, M + 1, y + 1, maxW - 2, rowH - 2, 23); ctx.stroke();
      checkBadge(ctx, M + L.padX, y + (rowH - L.badge) / 2, L.badge, pal);
      var ty = y + (rowH - w.height) / 2;
      drawWrapped(ctx, w, M + L.padX + L.badge + 20, ty, L.its * 1.45, L.its, 500, pal.ink, 'left', 0);
      y += rowH + L.gap;
    }
  }

  function drawOutro(ctx, slide, env, pal) {
    var W = env.W, M = env.M;
    var box = contentBox(env);
    var maxW = W - 2 * M - 40;
    var kicker = slide.kicker && slide.kicker.trim();
    var title = slide.headline || '', body = slide.body || '';
    var brand = env.project.brand || {};
    var cta = String(slide.cta || '').trim() || (env.lang === 'en' ? 'Save & Follow' : '저장하고 팔로우하기');
    var handle = String(slide.footer || brand.handle || '').trim();

    function layout(sc) {
      var hs = 98 * sc, bs = 37 * sc, cs = 34 * sc;
      var hlO = wrapHead(ctx, title || ' ', maxW, 700, hs, 1.18, -1);
      hs = hlO.size; var hw = hlO.wrap, hLH = hlO.lineH;
      var bw = null, bodyH = 0;
      if (body.trim()) { setFont(ctx, 400, bs, 0); bw = wrapText(ctx, body, maxW - 60, bs * 1.55); bodyH = 36 + bw.height; }
      setFont(ctx, 700, cs, 0.5);
      var ctaLabel = cta;
      var ctaW = ctx.measureText(ctaLabel).width + 84 + 50;
      var total = (kicker ? 56 + 40 : 0) + hw.height + bodyH + 56 + 92 + (handle ? 40 + 50 : 0);
      return { hs: hs, hLH: hLH, bs: bs, cs: cs, hw: hw, bw: bw, bodyH: bodyH, cta: ctaLabel, ctaW: ctaW, total: total };
    }
    var sc = fitScale(function (s) { return layout(s).total; }, box.h, 0.42, 1);
    var L = layout(sc);
    var y = box.top + Math.max(0, (box.h - L.total) / 2);
    if (kicker) {
      var kw = pillWidth(ctx, kicker, 25, 28);
      drawKicker(ctx, kicker, (W - kw) / 2, y, pal, { tone: 'accent' });
      y += 56 + 40;
    }
    if (title.trim()) {
      drawWrapped(ctx, L.hw, W / 2, y, L.hLH, L.hs, 700, pal.ink, 'center', -1);
      y += L.hw.height;
    } else {
      drawWrapped(ctx, wrapText(ctx, env.lang === 'en' ? 'Closing headline' : '마무리 문구를 입력하세요', maxW, L.hLH), W / 2, y, L.hLH, L.hs, 700, rgba(pal.ink, 0.22), 'center', -1);
      y += L.hLH;
    }
    if (body.trim()) {
      y += 36;
      drawWrapped(ctx, L.bw, W / 2, y, L.bs * 1.55, L.bs, 400, pal.inkSoft, 'center', 0);
      y += L.bodyH;
    }
    /* CTA button */
    y += 56;
    var bh = 92, bw2 = Math.min(L.ctaW, W - 2 * M);
    var bx = (W - bw2) / 2;
    ctx.fillStyle = pal.primary;
    roundRectPath(ctx, bx, y, bw2, bh, bh / 2); ctx.fill();
    setFont(ctx, 700, L.cs, 0.5);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = pal.onPrimary;
    var arrow = '  →';
    ctx.fillText(fitText(ctx, L.cta + arrow, bw2 - 60), W / 2, y + bh / 2 + 1);
    y += bh;
    if (handle) {
      y += 40;
      setFont(ctx, 700, 34, 0.5);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = pal.primary;
      ctx.fillText(fitText(ctx, handle, maxW), W / 2, y + 22);
    }
  }

  /* ───────────── main entry ───────────── */
  function renderSlide(ctx, project, index, lang, logoImg) {
    var preset = PRESETS[project.preset] || PRESETS.instagram;
    var W = preset.w, H = preset.h;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var pal = resolvePalette(project);
    var slides = project.slides || [];
    var slide = slides[index] || slides[0] || { type: 'cover', kicker: '', headline: '', body: '', bullets: [] };
    drawBackground(ctx, pal, W, H);

    var opt = project.options || {};
    var env = {
      W: W, H: H, M: Math.round(W * 0.078), lang: lang || 'ko',
      project: project, preset: preset,
      contentTop: Math.round(H * 0.155),
      contentBottom: H - 128 - 36 - (opt.aiDisclosure ? 34 : 0),
      logoImg: logoImg || null
    };
    drawHeader(ctx, env, pal);
    var type = slide.type || 'point';
    if (type === 'cover') drawCover(ctx, slide, env, pal);
    else if (type === 'quote') drawQuote(ctx, slide, env, pal);
    else if (type === 'checklist') drawChecklist(ctx, slide, env, pal);
    else if (type === 'outro') drawOutro(ctx, slide, env, pal);
    else drawPoint(ctx, slide, env, pal, index);
    drawFooter(ctx, slide, env, pal, index, slides.length);
    ctx.restore();
  }

  function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var sample = '가나다라마바사 ABC 123';
    var jobs = ['400', '500', '700'].map(function (w) {
      try { return document.fonts.load(w + ' 40px CarouselKR', sample); } catch (e) { return Promise.resolve(); }
    });
    return Promise.all(jobs).then(function () { return document.fonts.ready; }).catch(function () { });
  }

  window.CS_RENDER = {
    THEMES: THEMES,
    PRESETS: PRESETS,
    SLIDE_TYPES: SLIDE_TYPES,
    TYPE_LABEL: TYPE_LABEL,
    getTheme: getTheme,
    resolvePalette: resolvePalette,
    renderSlide: renderSlide,
    ensureFonts: ensureFonts,
    hexToRgb: hexToRgb,
    rgba: rgba,
    relLum: relLum
  };
})();
