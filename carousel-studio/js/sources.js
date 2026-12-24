/* CarouselStudio v2 — source attribution: source slide, SOURCES.txt, META.json (no secrets) */
(function () {
  'use strict';

  var CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

  function clean(v, max) {
    if (typeof v !== 'string') return '';
    return v.replace(/\u0000/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
  }

  function fmtDate(s) {
    if (!s || typeof s !== 'string') return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    return m ? (m[1] + '-' + m[2] + '-' + m[3]) : '';
  }

  function sourceLine(s, i, lang) {
    var pub = clean(s.publisher, 40) || (lang === 'en' ? 'Unknown source' : '출처 미확인');
    var d = fmtDate(s.publishedAt);
    var title = clean(s.title, 110);
    var prefix = CIRCLED[i] || ((i + 1) + '.');
    var line = prefix + ' ' + pub + (d ? ' (' + d + ')' : '') + ' — ' + title;
    return line.slice(0, 160);
  }

  function sourcesOf(project) {
    var o = project && project.origin;
    if (!o || !Array.isArray(o.sources)) return [];
    return o.sources.filter(function (s) { return s && (s.title || s.url); }).slice(0, 5);
  }

  function makeSourceSlide(project, lang) {
    var srcs = sourcesOf(project);
    if (!srcs.length) return null;
    var en = lang === 'en';
    return {
      id: 'src' + Math.random().toString(36).slice(2, 9),
      type: 'checklist',
      kicker: en ? 'SOURCES' : '출처',
      headline: en ? 'Sources' : '참고한 출처',
      body: '',
      bullets: srcs.map(function (s, i) { return sourceLine(s, i, lang); }),
      footer: '', showPage: true, cta: ''
    };
  }

  /* Insert a source checklist slide before the outro when origin.sources exists. Keeps total ≤ 10. */
  function ensureSourceSlide(project, lang) {
    if (!project || !project.origin || !Array.isArray(project.origin.sources) || !project.origin.sources.length) return project;
    if (!project.options || project.options.sourceCitation === false) return project;
    var slides = project.slides || [];
    var has = slides.some(function (s) { return s.type === 'checklist' && /^(출처|참고한 출처|Sources)$/.test(String(s.headline || '').trim()); });
    if (has) return project;
    var slide = makeSourceSlide(project, lang);
    if (!slide) return project;
    var insertAt = slides.length;
    for (var i = slides.length - 1; i >= 0; i--) {
      if (slides[i].type === 'outro') { insertAt = i; break; }
    }
    slides.splice(insertAt, 0, slide);
    while (slides.length > 10) {
      /* drop the first non-cover, non-outro, non-source point slide */
      var drop = -1;
      for (var j = 1; j < slides.length - 1; j++) {
        if (slides[j].type === 'point') { drop = j; break; }
      }
      if (drop < 0) break;
      slides.splice(drop, 1);
    }
    return project;
  }

  function sourcesTxt(project, lang) {
    var en = lang === 'en';
    var srcs = sourcesOf(project);
    var lines = [];
    lines.push(en ? 'SOURCES — CarouselStudio' : '출처 — CarouselStudio');
    lines.push(en ? 'Project: ' + (project.title || '') : '프로젝트: ' + (project.title || ''));
    var o = project.origin || {};
    if (o.topic) lines.push((en ? 'Topic: ' : '주제: ') + o.topic);
    if (o.ai && o.ai.provider) lines.push((en ? 'AI: ' : 'AI: ') + o.ai.provider + (o.ai.model ? ' / ' + o.ai.model : ''));
    if (o.ai && o.ai.generatedAt) lines.push((en ? 'Generated: ' : '생성 시각: ') + o.ai.generatedAt);
    lines.push('');
    if (!srcs.length) {
      lines.push(en ? '(No external sources recorded — content written by the user.)' : '(기록된 외부 출처 없음 — 사용자가 직접 작성)');
    } else {
      srcs.forEach(function (s, i) {
        lines.push((i + 1) + '. ' + (s.title || ''));
        lines.push('   ' + (en ? 'Publisher: ' : '매체: ') + (s.publisher || (en ? 'Unknown' : '미확인')));
        if (s.publishedAt) lines.push('   ' + (en ? 'Published: ' : '게재일: ') + fmtDate(s.publishedAt));
        if (s.url) lines.push('   URL: ' + s.url);
        if (s.accessedAt) lines.push('   ' + (en ? 'Accessed: ' : '확인일: ') + String(s.accessedAt).slice(0, 10));
        lines.push('');
      });
    }
    lines.push(en
      ? 'This carousel was written in new words from the titles and short summaries above. Article text was not copied. Verify facts before posting.'
      : '이 카드뉴스는 위 출처의 제목과 짧은 요약만 참고해 새로운 문장으로 재구성했습니다. 기사 원문 본문은 복제하지 않았습니다. 게시 전 사실을 확인해 주세요.');
    if (project.options && project.options.aiDisclosure) {
      lines.push(en ? 'AI disclosure: parts of this content were created with AI assistance.' : 'AI 활용 안내: 일부 내용이 AI의 도움으로 작성되었을 수 있습니다.');
    }
    return lines.join('\n');
  }

  /* META.json — origin info only. Never includes API keys, prompts or raw model output. */
  function metaJson(project) {
    var o = (project && project.origin) || {};
    var srcs = sourcesOf(project).map(function (s) {
      return { title: clean(s.title, 200), publisher: clean(s.publisher, 40), publishedAt: s.publishedAt || null, url: s.url || '', kind: s.kind || 'unknown' };
    });
    return JSON.stringify({
      app: 'CarouselStudio',
      schema: 2,
      title: project.title || '',
      exportedAt: new Date().toISOString(),
      options: {
        aiDisclosure: !!(project.options && project.options.aiDisclosure),
        sourceCitation: !(project.options && project.options.sourceCitation === false)
      },
      origin: {
        kind: o.kind || 'manual',
        topic: o.topic || '',
        lang: o.lang || 'ko',
        ai: o.ai ? { provider: o.ai.provider || '', model: o.ai.model || '', promptVersion: o.ai.promptVersion || '', generatedAt: o.ai.generatedAt || '' } : null,
        originality: o.originality || null,
        sources: srcs
      },
      notice: 'No API keys, prompts or tokens are included. Verify facts before posting.'
    }, null, 2);
  }

  window.CS_SOURCES = {
    sourcesOf: sourcesOf,
    makeSourceSlide: makeSourceSlide,
    ensureSourceSlide: ensureSourceSlide,
    sourcesTxt: sourcesTxt,
    metaJson: metaJson,
    sourceLine: sourceLine
  };
})();
