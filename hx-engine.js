// hx-engine.js — 싯다르타 한글(HWPX) 엔진: 고친 글 넣기·자동 교정·점검
// 참고만 하고 JS로 새로 씀(코드 복사 없음): hwpx_gemini(글자 단위 고치기, 구조 검사, 요일 교정, 공문 표기),
// 한글 고수(hangeul-gosu, MIT — 문장 규칙, 표 합계, 자리표시 남음). 읽기(hwp→hwpx, PDF)와 날인은 kordoc(api/kordoc.js)이 맡음.
// 브라우저: index.html이 <script src="/hx-engine.js">로 부름 → window.HX. node 시험: globalThis에 DOMParser·JSZip을 넣고 require.
(function (root) {
  'use strict';
  const WD = '일월화수목금토';
  const kidsOf = (el, name) => [...(el?.children || el?.childNodes || [])].filter(c => c.nodeType === 1 && c.localName === name);
  const allOf = (el, name) => [...(el?.getElementsByTagNameNS ? el.getElementsByTagNameNS('*', name) : [])];

  // ---------------------------------------------------------------- 1. 글자 단위로 고치기
  // 문단(hp:p) 안의 글 조각(hp:t 속 글자 노드)을 그대로 두고, 앞뒤가 같은 부분은 건드리지 않은 채 달라진 가운데만 바꿈.
  // → 줄 중간의 굵은 글씨·색, hp:t 안의 탭(hp:tab)·줄바꿈이 남음. 바꿀 게 없으면 false.
  function textNodesOf(p) {
    const out = [];
    for (const r of kidsOf(p, 'run')) for (const t of kidsOf(r, 't')) {
      const walk = n => { for (const c of [...n.childNodes]) { if (c.nodeType === 3) out.push(c); else if (c.nodeType === 1) walk(c); } };
      walk(t);
    }
    return out;
  }
  // 바꿀 내용: 옛 글 → 새 글 최소 편집(글자 LCS). 너무 길면 앞뒤 같은 부분만 남기는 방식.
  function editOps(a, b) {
    let s = 0; const max = Math.min(a.length, b.length);
    while (s < max && a[s] === b[s]) s++;
    let e = 0;
    while (e < max - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
    const A = a.slice(s, a.length - e), B = b.slice(s, b.length - e), ops = [];
    if (!A.length || !B.length || A.length * B.length > 160000) { ops.push({ at: s, del: A.length, ins: B }); return { ops, same: s + e }; }
    const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    let i = 0, j = 0, cur = null;
    const flush = () => { if (cur) { ops.push(cur); cur = null; } };
    while (i < n || j < m) {
      if (i < n && j < m && A[i] === B[j]) { flush(); i++; j++; }
      else if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { (cur ||= { at: s + i, del: 0, ins: '' }).ins += B[j++]; }
      else { (cur ||= { at: s + i, del: 0, ins: '' }).del++; i++; }
    }
    flush();
    return { ops, same: s + e + L[0][0] };
  }
  function patchText(p, line) {
    const nodes = textNodesOf(p);
    const old = nodes.map(n => n.data).join('');
    line = String(line ?? '');
    if (old === line) return false;
    if (!nodes.length) return null; // 글자 노드가 없음 → 부르는 쪽이 새로 만듦
    const { ops, same } = editOps(old, line);
    // 거의 다 바뀐 줄은 통째로 새로 씀(조각조각 섞인 모양이 되지 않게): 첫 글자 노드에 쓰고 나머지 글은 비움
    if (same < Math.max(old.length, line.length) * 0.4) {
      nodes[0].data = line; nodes.slice(1).forEach(n => { n.data = ''; });
    } else {
      // 옛 글 위치 → (노드, 노드 안 위치). 뒤에서부터 고쳐야 앞 위치가 안 밀림
      const starts = []; let pos = 0; nodes.forEach(n => { starts.push(pos); pos += n.data.length; });
      const at = (k, forIns) => { // forIns: 앞 글자와 같은 모양을 이어받도록 경계에서는 앞 노드 끝
        for (let x = nodes.length - 1; x >= 0; x--) { const st = starts[x], en = st + nodes[x].data.length;
          if (forIns ? (k > st && k <= en) || (k === 0 && st === 0) : k >= st && k < en) return [x, k - st]; }
        return [0, 0];
      };
      for (let q = ops.length - 1; q >= 0; q--) {
        const o = ops[q];
        for (let d = o.del - 1; d >= 0; d--) { const [x, off] = at(o.at + d, false); nodes[x].data = nodes[x].data.slice(0, off) + nodes[x].data.slice(off + 1); }
        if (o.ins) { const [x, off] = at(o.at, true); nodes[x].data = nodes[x].data.slice(0, off) + o.ins + nodes[x].data.slice(off); }
      }
    }
    kidsOf(p, 'linesegarray').forEach(x => x.remove());
    return true;
  }

  // ---------------------------------------------------------------- 2. 묻지 않고 고쳐도 되는 것: 요일
  // 글 길이가 그대로라 표 칸·쪽이 밀리지 않음. 날짜 표기('2026.12.6' 등)는 칸이 좁은 양식에서 줄이 넘칠 수 있어 고치지 않고 점검에서만 알림.
  // 연도: 날짜에 있으면 그것 → 같은 글 앞쪽에 나온 연도 → 'NNNN학년도'가 하나뿐이면 학년도(3월~이듬해 2월) → 그래도 모르면 안 고침.
  const DATE_RX = /(?<![\d.])(?:((?:19|20)\d{2})(\s*[.년]\s*))?(\d{1,2})\s*[.월]\s*(\d{1,2})\s*\.?\s*일?\s*\(\s*([월화수목금토일])\s*\)/g;
  function ctxYear(text) {
    const ys = [...new Set([...String(text).matchAll(/((?:19|20)\d{2})\s*학년도/g)].map(m => +m[1]))];
    return ys.length === 1 ? { school: ys[0] } : null;
  }
  function realDay(y, m, d) {
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, m - 1, d);
    return dt.getMonth() === m - 1 ? WD[dt.getDay()] : null;
  }
  function fixWeekdays(text, ctx = {}) {
    const fixes = []; let lastY = null, lastM = null;
    const school = ctx.school ?? ctxYear(ctx.whole || text)?.school ?? null;
    const out = String(text).replace(DATE_RX, (all, y, ysep, mm, dd, w, off, str) => {
      if (y && !ysep) return all;            // 'YYYY' 뒤에 점·년이 없으면 날짜 아님
      let year = y ? +y : null;
      // 연도 없이 이어지는 날짜가 12월→1월처럼 해를 넘기면 다음 해로
      if (!year && lastY && lastM && +mm < lastM - 6) lastY++;
      lastM = +mm;
      if (year) lastY = year;
      else if (lastY) year = lastY;
      else if (ctx.year) year = ctx.year;
      else if (school) year = +mm >= 3 ? school : school + 1;
      if (!year) return all;
      const real = realDay(year, +mm, +dd);
      if (!real || real === w) return all;
      fixes.push({ from: all, to: all.replace(/\(\s*[월화수목금토일]\s*\)$/, `(${real})`) });
      return fixes[fixes.length - 1].to;
    });
    return { text: out, fixes };
  }
  function fixText(text, ctx = {}) {
    if (typeof text !== 'string' || !text) return { text, fixes: [] };
    return fixWeekdays(text, ctx);
  }
  // 채울 값 모음({id: 글}) 전체를 고침. skip: 그대로 둘 값(예: 지우기 표시)
  function fixVals(vals, opt = {}) {
    const whole = Object.values(vals || {}).filter(v => typeof v === 'string').join('\n') + '\n' + (opt.docText || '');
    const ctx = { whole, school: ctxYear(whole)?.school ?? null, year: opt.year || null };
    const out = {}, fixes = [];
    for (const [k, v] of Object.entries(vals || {})) {
      if (typeof v !== 'string' || (opt.skip && opt.skip(v))) { out[k] = v; continue; }
      const r = fixText(v, ctx); out[k] = r.text; fixes.push(...r.fixes);
    }
    return { vals: out, fixes };
  }

  // ---------------------------------------------------------------- 3. 글 점검 (공문 표기·문장·자리표시·주말 날짜)
  const RULES = [
    // [이름, 정규식, 바르게]
    ['날짜 표기', /(?<![\d.])(?:19|20)\d{2}\s*[-/]\s*\d{1,2}\s*[-/]\s*\d{1,2}(?!\d)|(?<![\d.])(?:19|20)\d{2}\.\d{1,2}\.\d{1,2}\.?(?!\d)|(?<![\d.])(?:19|20)\d{2}\.\s\d{1,2}\.\s\d{1,2}(?![\d.])/g, '2026. 12. 6.'],
    ['날짜 앞 0', /(?<![\d])(?:19|20)\d{2}\.\s0\d\.|(?<=\d\.\s)0[1-9]\.(?=\s|$|\()/g, '2026. 3. 5.'],
    ['물결표 띄어쓰기', /\d\.?\)?\s+~\s*\d|\d\.?\)?\s*~\s+\d/g, '3. 2.~3. 5.'],
    ['금액 표기', /금\s+\d{1,3}(?:,\d{3})+\s*원/g, '금1,000원'],
    ['줄표', /[—–]/g, ''],
    ['느낌표', /!/g, ''],
    ['말줄임표', /…|\.{3,}/g, ''],
    ['이모지', /\p{Extended_Pictographic}/gu, ''],
    ['번역 투', /되어지|보여지|만들어지는\s*것|에\s*있어서|을\s*필요로\s*하|를\s*필요로\s*하|하는\s*것이\s*가능하|에\s*다름\s*아니/g, ''],
    ['상투 맺음', /기대된다|기대됨|라고\s*할\s*수\s*있다|시사하는\s*바가\s*크/g, ''],
    ['대조 구문', /단순(?:한|히)\s*[^\s.]{1,12}(?:가|이|를|을)?\s*아니라|[^\s.]{1,12}(?:을|를)\s*넘어(?:서)?\s/g, ''],
    ['꾸밈말', /여정|발걸음|씨앗|촘촘한|든든한|오롯이|비로소|한층\s*더/g, ''],
    ['마크다운 찌꺼기', /\*\*[^*\n]+\*\*|^\s{0,3}#{1,6}\s|```|^\s*\|?\s*:?-{3,}:?\s*\|/gm, ''],
  ];
  const LETTER_SKIP = ['느낌표', '상투 맺음', '대조 구문', '꾸밈말'];
  const PLACEHOLDER = /○○+|◯◯+|(?<![A-Za-z])OO(?![A-Za-z])|ㅇㅇ|\bXXX?\b|\{\{[^}\n]{0,40}\}\}|<<[^>\n]{0,40}>>|\[[가-힣 ]{0,6}(?:일자|날짜|일시|장소|이름|성명|기관명|학교명|시간|금액|인원|대상|입력|작성|기입)[가-힣 ]{0,6}\]|\(예:\s*[^)]{0,30}\)/g;
  const FIXED_HOLI = { '1-1': '신정', '3-1': '삼일절', '5-5': '어린이날', '6-6': '현충일', '8-15': '광복절', '10-3': '개천절', '10-9': '한글날', '12-25': '성탄절' };
  function findAll(re, line) { re.lastIndex = 0; const hits = []; let m; while ((m = re.exec(line))) { hits.push(m[0]); if (!m[0]) re.lastIndex++; } return hits; }
  function lintText(text, opt = {}) {
    const lines = String(text || '').split('\n'), res = {};
    // 가정통신문·안내문은 쉬운 말·느낌표가 어울릴 수 있어 문장 규칙 일부를 뺌
    const letter = opt.kind ? opt.kind === 'letter' : /가정\s*통신문|학부모님|보호자님|가정에\s*평안/.test(text || '');
    const skip = [...(opt.skip || []), ...(letter ? LETTER_SKIP : [])];
    const add = (name, hit, ok) => { (res[name] ||= { name, hits: [], ok }).hits.push(hit.trim() || hit); };
    lines.forEach(l => {
      RULES.forEach(([name, re, ok]) => { if (skip.includes(name)) return; findAll(re, l).forEach(h => add(name, h, ok)); });
      if ((l.match(/을\s*통해|를\s*통해|을\s*통하여|를\s*통하여/g) || []).length > 2) add("'통해' 반복", l.slice(0, 30), '');
      l.split(/(?<=[.다함음])\s/).forEach(s => { if ((s.match(/및/g) || []).length > 3) add("'및' 4번 이상", s.slice(0, 30), ''); });
      findAll(PLACEHOLDER, l).forEach(h => add('비워 둔 자리', h, ''));
    });
    // 요일 틀림(고치기 전 확인용)과 주말·공휴일 날짜
    const wd = fixWeekdays(text, { year: opt.year });
    wd.fixes.forEach(f => add('요일 틀림', `${f.from} → ${f.to.match(/\([^)]*\)$/)[0]}`, ''));
    offDays(wd.text).forEach(h => add('주말·공휴일 날짜', h, ''));
    return Object.values(res).map(r => ({ ...r, hits: [...new Set(r.hits)] }));
  }
  // 주말·공휴일(양력 고정 공휴일만)에 걸린 날짜. 요일은 글에 적힌 것(요일을 고친 뒤의 글)으로 봄
  function offDays(text) {
    const out = [];
    String(text).replace(DATE_RX, (all, y, ysep, mm, dd, w) => {
      const hol = FIXED_HOLI[`${+mm}-${+dd}`];
      if (w === '토' || w === '일' || hol) out.push(all.trim() + (hol ? ` ${hol}` : ''));
      return all;
    });
    return [...new Set(out)];
  }

  // ---------------------------------------------------------------- 4. 파일 점검 (구조·표 칸·표 합계·칸 넘침)
  const REQUIRED = ['mimetype', 'version.xml', 'Contents/header.xml', 'Contents/content.hpf', 'META-INF/container.xml'];
  const parseXml = s => new root.DOMParser().parseFromString(s, 'application/xml');
  const xmlBroken = d => !d?.documentElement || d.getElementsByTagName('parsererror').length > 0;
  const u8of = async src => src instanceof Uint8Array ? src : typeof src === 'string' ? Uint8Array.from(atob(src), c => c.charCodeAt(0)) : new Uint8Array(await src.arrayBuffer());
  // zip 첫 항목이 압축 안 한 mimetype인지 (한글은 이게 어긋나면 못 엶)
  function firstEntryOk(u8) {
    if (u8.length < 38 || u8[0] !== 0x50 || u8[1] !== 0x4B || u8[2] !== 3 || u8[3] !== 4) return '압축 파일 머리가 아님';
    const method = u8[8] | (u8[9] << 8), nlen = u8[26] | (u8[27] << 8);
    const name = String.fromCharCode(...u8.subarray(30, 30 + nlen));
    if (name !== 'mimetype') return `첫 항목이 mimetype이 아님 (${name})`;
    if (method !== 0) return 'mimetype이 압축돼 있음';
    return '';
  }
  // 표 칸이 rowCnt×colCnt를 빈틈·겹침 없이 채우는지
  function gridErrors(tbl, label) {
    const R = +tbl.getAttribute('rowCnt') || 0, C = +tbl.getAttribute('colCnt') || 0, errs = [];
    if (!R || !C) return errs;
    const seen = new Map();
    for (const tr of kidsOf(tbl, 'tr')) for (const tc of kidsOf(tr, 'tc')) {
      const ad = kidsOf(tc, 'cellAddr')[0], sp = kidsOf(tc, 'cellSpan')[0];
      const r0 = +ad?.getAttribute('rowAddr') || 0, c0 = +ad?.getAttribute('colAddr') || 0;
      const rs = +sp?.getAttribute('rowSpan') || 1, cs = +sp?.getAttribute('colSpan') || 1;
      for (let r = r0; r < r0 + rs; r++) for (let c = c0; c < c0 + cs; c++) {
        if (r >= R || c >= C) { errs.push(`${label}: 칸이 표 밖으로 나감(${r + 1}행 ${c + 1}열)`); continue; }
        const k = r + ':' + c; if (seen.has(k)) errs.push(`${label}: 칸 겹침(${r + 1}행 ${c + 1}열)`); seen.set(k, 1);
      }
    }
    if (seen.size < R * C && !errs.length) errs.push(`${label}: 빈 칸 자리 ${R * C - seen.size}곳`);
    return errs.slice(0, 3);
  }
  const cellText = tc => kidsOf(kidsOf(tc, 'subList')[0], 'p').map(p => textNodesOf(p).map(n => n.data).join('')).join('\n').trim();
  // 표 → 칸 격자(합친 칸은 왼쪽 위에만 글)
  function tableGrid(tbl) {
    const R = +tbl.getAttribute('rowCnt') || 0, C = +tbl.getAttribute('colCnt') || 0;
    const g = Array.from({ length: R }, () => Array(C).fill(null));
    for (const tr of kidsOf(tbl, 'tr')) for (const tc of kidsOf(tr, 'tc')) {
      const ad = kidsOf(tc, 'cellAddr')[0], sp = kidsOf(tc, 'cellSpan')[0];
      const r0 = +ad?.getAttribute('rowAddr') || 0, c0 = +ad?.getAttribute('colAddr') || 0;
      const rs = +sp?.getAttribute('rowSpan') || 1, cs = +sp?.getAttribute('colSpan') || 1;
      for (let r = r0; r < Math.min(R, r0 + rs); r++) for (let c = c0; c < Math.min(C, c0 + cs); c++) g[r][c] = { text: r === r0 && c === c0 ? cellText(tc) : null, tc, main: r === r0 && c === c0 };
    }
    return g;
  }
  // 숫자 칸: '1,200' '1,200원' '35명' '12.5' (비율 % 칸은 더하지 않음)
  const num = s => { const t = String(s ?? '').replace(/\s/g, ''); const m = t.match(/^(-?\d{1,3}(?:,\d{3})+|-?\d+)(?:\.(\d+))?(원|천원|만원|명|개|회|시간|점|권|건|팀|곳|일)?$/); return m ? parseFloat(m[1].replace(/,/g, '') + (m[2] ? '.' + m[2] : '')) : null; };
  const SUM_HEAD = /^(합\s*계|총\s*계|소\s*계|계|총합|합)$/;
  // 표 합계: '계' 줄(아래로 더함)과 '계' 열(옆으로 더함)이 맞는지
  function tableSums(g, label) {
    const out = [], R = g.length, C = g[0]?.length || 0;
    const T = (r, c) => g[r]?.[c]?.main ? g[r][c].text : null;
    for (let r = 1; r < R; r++) {
      const head = T(r, 0) ?? T(r, 1); if (!head || !SUM_HEAD.test(head.replace(/\s/g, ''))) continue;
      let top = r - 1; while (top >= 0 && !(T(top, 0) && SUM_HEAD.test(T(top, 0).replace(/\s/g, '')))) top--;
      for (let c = 1; c < C; c++) {
        const want = num(T(r, c)); if (want == null) continue;
        const parts = []; let ok = true;
        for (let k = top + 1; k < r; k++) { const v = T(k, c); if (v == null || v === '' || v === '-') continue; const n = num(v); if (n == null) { if (!parts.length) continue; ok = false; break; } parts.push(n); }
        if (!ok || parts.length < 2) continue;
        const sum = Math.round(parts.reduce((a, b) => a + b, 0) * 100) / 100;
        if (Math.abs(sum - want) > 0.001) out.push(`${label} '${head}' 줄 ${c + 1}열: 적힌 ${T(r, c)} · 더하면 ${sum.toLocaleString('ko-KR')}`);
      }
    }
    for (let c = 1; c < C; c++) {
      const head = T(0, c); if (!head || !SUM_HEAD.test(head.replace(/\s/g, ''))) continue;
      for (let r = 1; r < R; r++) {
        const want = num(T(r, c)); if (want == null) continue;
        const parts = []; let ok = true;
        for (let k = 0; k < c; k++) { const v = T(r, k); if (v == null || v === '' || v === '-') continue; const hk = T(0, k) || ''; const n = num(v); if (n == null) { if (k === 0) continue; ok = false; break; } if (/^(번호|연번|순번|학년|반|번|학번)$/.test(hk.replace(/\s/g, ''))) continue; parts.push(n); }
        if (!ok || parts.length < 2) continue;
        const sum = Math.round(parts.reduce((a, b) => a + b, 0) * 100) / 100;
        if (Math.abs(sum - want) > 0.001) out.push(`${label} ${r + 1}행 '${head}' 칸: 적힌 ${T(r, c)} · 더하면 ${sum.toLocaleString('ko-KR')}`);
      }
    }
    return out;
  }
  // 파일 하나 전체 점검. src: base64 글 / Uint8Array / Blob. 돌려줌: {errors:[구조 오류], sums:[표 합계 다름], text}
  async function checkFile(src) {
    const u8 = await u8of(src), errors = [], sums = [];
    const fe = firstEntryOk(u8); if (fe) errors.push(fe);
    let zip; try { zip = await root.JSZip.loadAsync(u8); } catch (e) { return { errors: [...errors, '압축을 풀 수 없음'], sums, text: '' }; }
    REQUIRED.forEach(n => { if (!zip.file(n)) errors.push(`${n} 없음`); });
    const secs = Object.keys(zip.files).filter(n => /^Contents\/section\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
    if (!secs.length) errors.push('본문(section) 없음');
    const hx = zip.file('Contents/header.xml');
    if (hx && xmlBroken(parseXml(await hx.async('string')))) errors.push('header.xml 깨짐');
    // 목록(content.hpf)에 적힌 파일이 다 있는지, 그림이 목록에 있는 그림을 가리키는지
    const ids = new Set();
    const hpf = zip.file('Contents/content.hpf');
    if (hpf) { const d = parseXml(await hpf.async('string')); if (xmlBroken(d)) errors.push('content.hpf 깨짐'); else allOf(d, 'item').forEach(it => { ids.add(it.getAttribute('id')); const href = it.getAttribute('href'); if (href && !zip.file(href) && !zip.file('Contents/' + href)) errors.push(`목록에 있는 ${href} 파일 없음`); }); }
    let text = '', ti = 0;
    for (const s of secs) {
      const d = parseXml(await zip.file(s).async('string'));
      if (xmlBroken(d)) { errors.push(`${s} 깨짐`); continue; }
      allOf(d, 'img').forEach(im => { const r = im.getAttribute('binaryItemIDRef'); if (r && ids.size && !ids.has(r)) errors.push(`그림 ${r}이 목록에 없음`); });
      for (const tbl of allOf(d, 'tbl')) {
        ti++; const label = `표 ${ti}`;
        errors.push(...gridErrors(tbl, label));
        try { sums.push(...tableSums(tableGrid(tbl), label)); } catch (e) {}
      }
      text += allOf(d, 'p').filter(p => !allOf(p, 'tbl').length || textNodesOf(p).length).map(p => textNodesOf(p).map(n => n.data).join('')).filter(Boolean).join('\n') + '\n';
    }
    return { errors: [...new Set(errors)], sums, text };
  }

  // 점검 결과 → 한 줄씩 (싯다르타 점검 말풍선 모양: '이름 N곳: 예, 예')
  function report(lint, file) {
    const L = [], show = hits => [...new Set(hits)].slice(0, 6).join(', ') + (hits.length > 6 ? ' …' : '');
    if (file?.errors?.length) L.push(`파일 구조 ${file.errors.length}곳: ${show(file.errors)}`);
    if (file?.sums?.length) L.push(`표 합계 다름 ${file.sums.length}곳: ${show(file.sums)}`);
    (lint || []).forEach(r => L.push(`${r.name} ${r.hits.length}곳${r.ok ? ` (→ ${r.ok})` : ''}: ${show(r.hits)}`));
    return L;
  }

  root.HX = { patchText, textNodesOf, fixText, fixVals, fixWeekdays, lintText, offDays, checkFile, tableGrid, tableSums, report, num };
})(typeof window !== 'undefined' ? window : globalThis);
