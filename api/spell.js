// api/spell.js
// 싯다르타 맞춤법 검사기: 엔진 여러 개를 함께 돌려 결과를 합침. 선생님 로그인 토큰이 있어야 함. 글은 저장하지 않음.
//  - nara  : 옛 부산대 맞춤법 검사기(nara-speller.co.kr/old_speller) — 띄어쓰기, 문법. 선생님 개인 업무용, 글 하나에 한 번만 부름
//  - bareun: Vercel 환경변수 BAREUN_API_KEY(koba-...)가 있을 때만 — 띄어쓰기, 표준어, 오타
//  - dict  : hunspell 한국어 사전(api/_hunspell, NOTICE 참고) — 서버 안에서 단어 오타만 봄
//  - geullint: 글린트(api/_geullint, MIT) — 서버 안에서 자주 틀리는 표기·활용(몇일, 됬, 할께 등)을 규칙으로 잡음
//  - hanlint : 한린트(api/_hanlint, MIT) — 서버 안에서 번역투, 이중 피동, 맞춤법 일부를 잡음
// 합치는 규칙(kind):
//  - auto: 띄어쓰기만 다른 교정(부산대·바른), 두 엔진 이상이 같은 답, 확실한 교정(바른의 오타·표준어, 글린트 safeFix, 한린트 맞춤법·이중 피동) → 싯다르타가 바로 고침
//  - hint: 엔진 하나만 지적했거나 답이 엇갈림 → 노란 형광펜 제안
// 따옴표 안('학습지 제목' 등)에만 있는 표현은 결과에서 뺌.

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';

export const config = { maxDuration: 30 };

const SUPABASE_URL = 'https://uxycuvpzsyfvsbwnrexv.supabase.co';
const HS_DIR = path.join(process.cwd(), 'api', '_hunspell');

async function spTeacher(req) {
  const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const key = process.env.SUPABASE_SERVICE_KEY;
  if (!tok || !key) return false;
  try {
    const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${tok}` } });
    if (!u.ok) return false;
    const j = await u.json();
    return !!j?.id;
  } catch (e) { return false; }
}

function spTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rj) => setTimeout(() => rj(new Error('시간 초과')), ms))]);
}
const spNoSpace = s => String(s || '').replace(/\s+/g, '');

// ── 부산대 ──
export async function spNara(text) {
  const out = [];
  for (let i = 0; i < text.length; i += 1400) {
    const part = text.slice(i, i + 1400);
    const r = await fetch('https://nara-speller.co.kr/old_speller/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', Referer: 'https://nara-speller.co.kr/old_speller/' },
      body: new URLSearchParams({ text1: part, chkKey: '', btnModeChange: 'on' }).toString()
    });
    if (!r.ok) throw new Error('부산대 ' + r.status);
    const html = await r.text();
    const m = html.match(/data\s*=\s*(\[[\s\S]*?\]);\s*pageIdx\s*=/);
    if (!m) { if (/맞춤법과\s*문법\s*오류를\s*찾지\s*못했습니다/.test(html)) continue; throw new Error('부산대 결과를 읽지 못함'); }
    for (const pg of JSON.parse(m[1])) for (const e of (pg.errInfo || [])) {
      const origin = String(e.orgStr || '');
      const revised = String(e.candWord || '').split('|').map(x => x.trim()).filter(Boolean)[0] || '';
      if (origin && revised && origin !== revised) out.push({ origin, revised, cat: spNoSpace(origin) === spNoSpace(revised) ? 'SPACING' : 'OTHER', help: String(e.help || '').replace(/<[^>]+>/g, '').trim() });
    }
  }
  return out;
}

// ── 바른 ──
async function spBareun(text, apiKey) {
  const r = await fetch('https://api.bareun.ai/bareun.RevisionService/CorrectError', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': apiKey },
    body: JSON.stringify({ document: { content: text, language: 'ko_KR' }, encodingType: 'UTF32', config: { disableSingleQuoteCorrection: true } })
  });
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new Error('바른 ' + (d?.message || r.status));
  const NUM = { 3: 'SPACING', 4: 'STANDARD', 5: 'TYPO' };
  return (d?.revisedBlocks || []).map(b => {
    const c = b?.revisions?.[0]?.category;
    const cat = typeof c === 'number' ? (NUM[c] || 'OTHER') : String(c || 'OTHER');
    return { origin: b?.origin?.content || '', revised: b?.revised || '', cat: ['SPACING', 'STANDARD', 'TYPO'].includes(cat) ? cat : 'OTHER',
      help: (d?.helps && b?.revisions?.[0]?.helpId && d.helps[b.revisions[0].helpId]?.comment) || '' };
  }).filter(b => b.origin && b.revised && b.origin !== b.revised);
}

// ── 사전(hunspell) ──
let spHs = null;
async function spHunspell() {
  if (spHs) return spHs;
  const hsFile = path.join(HS_DIR, 'hunspell.bundle.cjs');
  const { loadModule } = createRequire(hsFile)(hsFile); // import.meta는 쓰지 않음(Vercel이 CommonJS로 바꿔 돌리면 파일을 읽자마자 멈춤)
  const f = await loadModule();
  spHs = f.create(f.mountBuffer(fs.readFileSync(path.join(HS_DIR, 'ko.aff')), 'ko.aff'), f.mountBuffer(fs.readFileSync(path.join(HS_DIR, 'ko.dic')), 'ko.dic'));
  return spHs;
}
// 자모 단위 편집 거리: 원래 단어와 많이 다른 제안(처음 보는 고유명사, 신조어에 엉뚱한 단어를 내미는 경우)은 버리려고
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
function spJamo(w) {
  let o = '';
  for (const ch of w) { const c = ch.charCodeAt(0) - 0xAC00; if (c < 0 || c > 11171) { o += ch; continue; } o += CHO[Math.floor(c / 588)] + JUNG[Math.floor(c % 588 / 28)] + (c % 28 ? JONG[c % 28] : ''); }
  return o;
}
function spDist(a, b) {
  a = spJamo(a); b = spJamo(b);
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
  return d[b.length];
}
export async function spDict(text) {
  const hs = await spHunspell();
  const out = [], seen = new Set(), toks = text.split(/\s+/);
  // 쪼개진 낱말 잇기: "항 공사", "적 극 적으로", "탐구 하기", "활동에 서"처럼 붙여야 맞는 말이 되는 연속된 토막(2~4개)을 찾음
  const core = t => t.replace(/^[^가-힣]+|[^가-힣]+$/g, '');
  const FREE = new Set('이 그 저 한 두 세 네 몇 더 잘 못 또 꼭 늘 곧 좀 각 및 수 것 등 때 중 데 뿐 줄 듯 첫 새 온 옛 단 총 전 제 해 할 볼 갈 될 같이 함께 다시 먼저 서로 직접 모두 계속 아직 이미 바로 스스로 그런 이런 저런 아주 매우 너무 가장 모든 여러'.split(' '));
  const DEP = new Set('수 것 등 때 중 뿐 줄 듯 데 바 지 리 만큼 대로 해 돼 봐 줘 가 와'.split(' '));
  const joined = new Set();
  for (let i = 0; i < toks.length - 1; i++) {
    for (let k = Math.min(4, toks.length - i); k >= 2; k--) {
      const seg = toks.slice(i, i + k), cs = seg.map(core);
      if (cs.some(c => !c || /[^가-힣]/.test(c))) continue;
      if (seg.slice(0, -1).some(t => /[^가-힣]$/.test(t)) || seg.slice(1).some(t => /^[^가-힣]/.test(t))) continue; // 문장 부호를 사이에 두면 잇지 않음
      const adn = c => { const x = c.charCodeAt(c.length - 1) - 0xAC00; return x >= 0 && (x % 28 === 8 || x % 28 === 4); }; // 앞말이 '할, 볼, 한, 는'처럼 꾸미는 꼴이면 뒤의 '수, 것, 때'는 띄는 게 맞음
      if (FREE.has(cs[0]) || cs.some((c, x) => x > 0 && DEP.has(c) && (c.length > 1 || adn(cs[x - 1])))) continue;
      const one = cs.some(c => c.length === 1), verb = /^[하했한할함해되된될됨돼]/.test(cs[k - 1]), bad = cs.some(c => c.length > 1 && !hs.spell(c));
      if (!(one || verb || bad)) continue;
      const j = cs.join('');
      if (!hs.spell(j)) continue;
      const tail = seg[k - 1].slice(seg[k - 1].indexOf(cs[k - 1]) + cs[k - 1].length), head = seg[0].slice(0, seg[0].indexOf(cs[0]));
      out.push({ origin: seg.join(' ').slice(head.length, seg.join(' ').length - tail.length), revised: j, alts: [j], cat: 'SPACING', help: '' });
      for (let x = i; x < i + k; x++) joined.add(x);
      i += k - 1; break;
    }
  }
  for (let ti = 0; ti < toks.length; ti++) {
    if (joined.has(ti)) continue;
    const raw = toks[ti];
    const w = raw.replace(/^[^가-힣]+|[^가-힣]+$/g, '');
    if (w.length < 2 || /[^가-힣]/.test(w) || seen.has(w)) continue;
    seen.add(w);
    if (hs.spell(w)) continue;
    // "아 이디어를"처럼 앞 한 글자와 붙이면 맞는 말이 되는 경우: 띄어쓰기 잘못
    const pv = ti > 0 ? toks[ti - 1].replace(/^[^가-힣]+/, '') : '';
    if (/^[가-힣]$/.test(pv) && hs.spell(pv + w)) { out.push({ origin: pv + ' ' + w, revised: pv + w, alts: [pv + w], cat: 'SPACING', help: '' }); continue; }
    const sug = (hs.suggest(w) || []).slice(0, 5);
    // 사전에 없는 전문어, 합성어(탄화수소, 항공유, 분리배출 등)에 엉뚱한 낱말을 내미는 일이 많아서, 자모 한 개만 다른 오타와 긴 낱말 띄어쓰기만 제안
    const alts = sug.filter(x => !x.includes(' ') && spDist(w, x) <= 1);
    const sp = sug.find(x => x.includes(' ') && spNoSpace(x) === w);
    if (alts.length) out.push({ origin: w, revised: alts.slice(0, 2).join(', '), alts: sp ? [...alts, sp] : alts, cat: 'TYPO', help: '' });
    else if (sp && Array.from(w).length >= 6 && sp.split(' ').every(x => hs.spell(x))) out.push({ origin: w, revised: sp, alts: [sp], cat: 'SPACING', help: '' });
  }
  return out;
}

// 바뀐 곳을 어절 단위로 잘라 냄: a(원래 문장)와 b(고친 문장)에서 다른 부분을 앞뒤 공백까지 넓힘
function spDiff(a, b) {
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  while (i > 0 && !/\s/.test(a[i - 1])) i--;
  while (j > 0 && !/\s/.test(a[a.length - j])) j--;
  const o = a.slice(i, a.length - j).trim(), r = b.slice(i, b.length - j).trim();
  return o && o !== r ? { origin: o, revised: r } : null;
}

// ── 글린트(geullint) ──
let spGlBin = null;
function spGlPath() {
  if (spGlBin) return spGlBin;
  const src = path.join(process.cwd(), 'api', '_geullint', 'geullint');
  try { fs.accessSync(src, fs.constants.X_OK); spGlBin = src; }
  catch (e) { const dst = path.join(os.tmpdir(), 'geullint'); if (!fs.existsSync(dst)) { fs.copyFileSync(src, dst); fs.chmodSync(dst, 0o755); } spGlBin = dst; }
  return spGlBin;
}
export async function spGeullint(text) {
  const f = path.join(os.tmpdir(), `gl-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`);
  fs.writeFileSync(f, text, 'utf8');
  try {
    const raw = await new Promise((ok, no) => execFile(spGlPath(), ['--format', 'json', f], { timeout: 8000, maxBuffer: 4 << 20 }, (err, so) => { if (so) ok(so); else no(err || new Error('글린트 결과 없음')); }));
    const buf = Buffer.from(text, 'utf8'), out = [];
    for (const d of (JSON.parse(raw).diagnostics || [])) {
      const sug = (d.suggestions || [])[0];
      if (!sug || d.range?.start == null) continue;
      const st = buf.subarray(0, d.range.start).toString('utf8').length, en = buf.subarray(0, d.range.end).toString('utf8').length;
      let a = st, b = en; while (a > 0 && !/\s/.test(text[a - 1])) a--; while (b < text.length && !/\s/.test(text[b])) b++;
      const origin = text.slice(a, b).replace(/[.,!?]+$/, ''), revised = (text.slice(a, st) + sug + text.slice(en, b)).replace(/[.,!?]+$/, '');
      if (origin && origin !== revised) out.push({ origin, revised, cat: spNoSpace(origin) === spNoSpace(revised) ? 'SPACING' : 'OTHER', sure: !!d.safeFix && d.severity === 'error', help: d.message || '' });
    }
    return out;
  } finally { try { fs.unlinkSync(f); } catch (e) {} }
}

// ── 한린트(hanlint) ──
let spHl = null;
const HL_LABEL = { translationese: '번역투', doublePassive: '이중 피동', spelling: '맞춤법', nounPile: '명사 나열' };
export async function spHanlint(text) {
  spHl ||= await import(pathToFileURL(path.join(process.cwd(), 'api', '_hanlint', 'src', 'index.js')).href);
  const out = [];
  for (const f of spHl.lintText(text) || []) {
    const quote = String(f.quote || '');
    if (f.fix && quote) { const d = spDiff(quote, String(f.fix)); if (d) { out.push({ ...d, cat: spNoSpace(d.origin) === spNoSpace(d.revised) ? 'SPACING' : 'OTHER', sure: f.rule === 'spelling' || f.rule === 'doublePassive', help: String(f.why || '') }); continue; } }
    const m = String(f.why || '').match(/`([^`]{2,20})`/);
    if (m && quote.includes(m[1].replace(/^[을를이가]\s?/, ''))) out.push({ origin: m[1].replace(/^[을를이가]\s?/, ''), revised: HL_LABEL[f.rule] || '문체', cat: 'STYLE', help: String(f.why || '') });
  }
  return out;
}

// ── 합치기 ──
export function spMerge(text, results) {
  const quoted = [];
  { const re = /'[^'\n]{1,60}'|‘[^’\n]{1,60}’|"[^"\n]{1,60}"|“[^”\n]{1,60}”/g; let m; while ((m = re.exec(text))) quoted.push([m.index, m.index + m[0].length]); }
  const onlyInQuote = o => { let i = -1; while ((i = text.indexOf(o, i + 1)) > -1) { if (!quoted.some(([a, b]) => i >= a && i < b)) return false; } return true; };
  const by = new Map();
  for (const [engine, list] of Object.entries(results)) for (const c of list) {
    if (!text.includes(c.origin) || onlyInQuote(c.origin)) continue;
    if (!by.has(c.origin)) by.set(c.origin, []);
    by.get(c.origin).push({ ...c, engine });
  }
  // 사전은 제안 목록(alts) 안에 다른 엔진의 답이 있으면 그 답에 한 표를 보탬
  for (const cs of by.values()) {
    const other = cs.filter(c => c.engine !== 'dict').map(c => c.revised);
    cs.forEach(c => { if (c.engine === 'dict' && c.alts) { const hit = other.find(r => c.alts.includes(r)); if (hit) c.revised = hit; } });
  }
  // 한 엔진이 더 넓게 잡은 교정(예: "의존적임을 깨달았으며")과 좁게 잡은 교정(예: "의존적임을")이 겹치면 짧은 쪽만 남김
  const keys = [...by.keys()];
  const blocks = [];
  for (const origin of keys) {
    if (keys.some(k => k !== origin && k.length < origin.length && origin.includes(k))) continue;
    const cs = by.get(origin);
    const votes = new Map();
    cs.forEach(c => votes.set(c.revised, [...(votes.get(c.revised) || []), c]));
    const hasB = v => v[1].some(c => c.engine === 'bareun') ? 1 : 0;
    const ranked = [...votes.entries()].sort((a, b) => new Set(b[1].map(c => c.engine)).size - new Set(a[1].map(c => c.engine)).size || hasB(b) - hasB(a));
    const [revised, who] = ranked[0];
    const engines = [...new Set(who.map(c => c.engine))];
    const single = ranked.length === 1;
    const spacing = spNoSpace(origin) === spNoSpace(revised);
    if (engines.length === 1 && engines[0] === 'dict' && who.every(c => c.cat === 'TYPO')) continue; // 사전 혼자 낸 오타 제안은 엉뚱한 경우가 많아 버림(다른 엔진과 같을 때만 씀)
    const style = who.every(c => c.cat === 'STYLE');
    const auto = single && !style && (
      engines.length >= 2 ||
      (spacing && engines.some(e => e !== 'dict')) ||
      who.some(c => c.sure || (c.engine === 'bareun' && (c.cat === 'TYPO' || c.cat === 'STANDARD')))
    );
    blocks.push({ origin, revised, kind: auto ? 'auto' : 'hint', engines, help: (who.find(c => c.help) || {}).help || '' });
  }
  return blocks;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST만 지원해요.' }); return; }
  if (!(await spTeacher(req))) { res.status(401).json({ error: '로그인이 필요해요.' }); return; }
  const text = String(req.body?.text || '');
  if (!text.trim()) { res.status(200).json({ blocks: [], engines: {} }); return; }
  if (text.length > 5000) { res.status(400).json({ error: '글이 너무 길어요.' }); return; }
  const apiKey = process.env.BAREUN_API_KEY;
  // 부산대 검사기는 Vercel 서버에서 부르면 403으로 막힘(2026-12-07 확인) — 기다리는 시간만 늘어서 끔. 함수(spNara)는 남겨 둠
  const jobs = { dict: spTimeout(spDict(text), 8000), geullint: spTimeout(spGeullint(text), 9000), hanlint: spTimeout(spHanlint(text), 6000) };
  if (apiKey) jobs.bareun = spTimeout(spBareun(text, apiKey), 10000);
  const names = Object.keys(jobs);
  const settled = await Promise.allSettled(names.map(n => jobs[n]));
  const results = {}, status = {};
  settled.forEach((s, i) => { if (s.status === 'fulfilled') { results[names[i]] = s.value; status[names[i]] = 'ok'; } else status[names[i]] = String(s.reason?.message || s.reason); });
  if (!Object.keys(results).length) { res.status(503).json({ error: '맞춤법 엔진이 모두 응답하지 않음', engines: status }); return; }
  res.status(200).json({ blocks: spMerge(text, results), engines: status });
}
