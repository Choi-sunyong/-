// api/spell.js
// 생기부 문장 맞춤법 검사.
//  - Vercel 환경변수 BAREUN_API_KEY(koba-...)가 있으면 바른(bareun.ai) 맞춤법 교정 API
//  - 없으면 옛 부산대 맞춤법 검사기(nara-speller.co.kr/old_speller) — 선생님 개인 업무용, 생성할 때 한 번씩만 부름
//  어느 쪽이 실패하면 503을 돌려주고, 싯다르타는 검사를 건너뜀.
// 선생님 로그인 토큰이 있어야 함. 보내는 건 생기부 문장뿐이고 저장하지 않음.

export const config = { maxDuration: 30 };

const SUPABASE_URL = 'https://uxycuvpzsyfvsbwnrexv.supabase.co';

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

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST만 지원해요.' }); return; }
  if (!(await spTeacher(req))) { res.status(401).json({ error: '로그인이 필요해요.' }); return; }
  const apiKey = process.env.BAREUN_API_KEY;
  const text = String(req.body?.text || '');
  if (!text.trim()) { res.status(200).json({ blocks: [] }); return; }
  if (text.length > 5000) { res.status(400).json({ error: '글이 너무 길어요.' }); return; }
  if (!apiKey) {
    try { res.status(200).json({ blocks: await spNara(text) }); }
    catch (e) { res.status(503).json({ error: String(e?.message || e) }); }
    return;
  }
  try {
    const r = await fetch('https://api.bareun.ai/bareun.RevisionService/CorrectError', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'api-key': apiKey },
      body: JSON.stringify({
        document: { content: text, language: 'ko_KR' },
        encodingType: 'UTF32',
        config: { disableSingleQuoteCorrection: true }
      })
    });
    const d = await r.json().catch(() => null);
    if (!r.ok) { res.status(502).json({ error: d?.message || ('바른 오류 ' + r.status) }); return; }
    const blocks = (d?.revisedBlocks || []).map(b => ({
      origin: b?.origin?.content || '',
      offset: Number(b?.origin?.beginOffset || 0),
      length: Number(b?.origin?.length || 0),
      revised: b?.revised || '',
      category: String(b?.revisions?.[0]?.category ?? 'UNKNOWN'),
      help: (d?.helps && b?.revisions?.[0]?.helpId && d.helps[b.revisions[0].helpId]?.comment) || ''
    })).filter(b => b.origin && b.revised && b.origin !== b.revised);
    res.status(200).json({ revised: d?.revised || '', blocks });
  } catch (e) {
    res.status(502).json({ error: String(e?.message || e) });
  }
}

// 옛 부산대 맞춤법 검사기: 결과 화면 HTML 안의 data = [...] 를 읽음. 띄어쓰기만 다른 교정은 SPACING(바로 고침), 나머지는 NARA(형광펜 제안)
async function spNara(text) {
  const blocks = [];
  for (let i = 0; i < text.length; i += 1400) {
    const part = text.slice(i, i + 1400);
    const r = await fetch('https://nara-speller.co.kr/old_speller/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', Referer: 'https://nara-speller.co.kr/old_speller/' },
      body: new URLSearchParams({ text1: part, chkKey: '', btnModeChange: 'on' }).toString()
    });
    if (!r.ok) throw new Error('부산대 검사기 오류 ' + r.status);
    const html = await r.text();
    const m = html.match(/data\s*=\s*(\[[\s\S]*?\]);\s*pageIdx\s*=/);
    if (!m) { if (/맞춤법과\s*문법\s*오류를\s*찾지\s*못했습니다/.test(html)) continue; throw new Error('부산대 검사기 결과를 읽지 못함'); }
    const pages = JSON.parse(m[1]);
    for (const pg of pages) for (const e of (pg.errInfo || [])) {
      const origin = String(e.orgStr || '');
      const revised = String(e.candWord || '').split('|').map(x => x.trim()).filter(Boolean)[0] || '';
      if (!origin || !revised || origin === revised) continue;
      const spacing = origin.replace(/\s+/g, '') === revised.replace(/\s+/g, '');
      blocks.push({ origin, offset: -1, length: 0, revised, category: spacing ? 'SPACING' : 'NARA', help: String(e.help || '').replace(/<[^>]+>/g, '').trim() });
    }
  }
  return blocks;
}
