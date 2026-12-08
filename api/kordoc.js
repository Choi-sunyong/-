// api/kordoc.js
// 한글 문서 도우미 (kordoc, MIT — github.com/chrisryugj/kordoc, api/_kordoc 에 묶음으로 둠). 업무관리 계획안·양식에서 부름.
//  - op 'parse'  : hwp·hwpx·pdf·docx·xlsx → 마크다운 + 양식 화면용 블록 (PDF 양식을 AI 없이 읽음, 참고 파일을 싸게 읽음)
//  - op 'tohwpx' : hwp → hwpx (PC 프로그램 없이 웹에서 hwp 양식 열기)
//  - op 'spots'  : 날인 자리("(인)" 등) 목록 + 앞뒤 글
//  - op 'seal'   : hwpx 의 날인 자리에 도장 그림 올리기
// 선생님 로그인 토큰이 있어야 함. 파일은 저장하지 않고 바로 돌려줌.

export const config = { maxDuration: 60, api: { bodyParser: false } };

const SUPABASE_URL = 'https://uxycuvpzsyfvsbwnrexv.supabase.co';
const MAX_BODY = 4.4 * 1024 * 1024; // Vercel 요청 한도(4.5MB) 안쪽

let kdMod = null;
const kd = async () => (kdMod ||= await import('./_kordoc/kordoc.bundle.mjs'));

async function kdTeacher(req) {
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

async function kdBody(req) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > MAX_BODY) throw Object.assign(new Error('파일이 너무 커요 (3MB까지).'), { code: 413 }); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

const kdBytes = b64 => { const b = Buffer.from(String(b64 || ''), 'base64'); return new Uint8Array(b.buffer, b.byteOffset, b.length); };
const kdAb = u8 => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);

// kordoc 블록 → 양식 화면 블록({type:'p'|'table'}, index.html pfNormBlocks 가 받는 모양)
function kdFormBlocks(blocks) {
  const out = [];
  const walk = list => (list || []).forEach(b => {
    if (b.type === 'table' && b.table) {
      const t = b.table, cover = new Set(), rows = [];
      for (let r = 0; r < t.rows; r++) {
        const row = [];
        for (let c = 0; c < t.cols; c++) {
          if (cover.has(r + ':' + c)) continue;
          const cell = t.cells?.[r]?.[c]; if (!cell) continue;
          const cs = Math.max(1, cell.colSpan || 1), rs = Math.max(1, cell.rowSpan || 1);
          for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) if (i || j) cover.add((r + i) + ':' + (c + j));
          row.push({ text: String(cell.text || '').replace(/\\\$/g, '$'), cs, rs, head: !!cell.isHeader });
        }
        rows.push(row);
      }
      out.push({ type: 'table', rows });
    } else if (b.type === 'list' && Array.isArray(b.children)) {
      walk(b.children);
    } else if (b.type !== 'image') {
      const text = String(b.text || '').replace(/\\\$/g, '$');
      const sz = b.style?.fontSize || (b.type === 'heading' ? 14 : 10);
      out.push({ type: 'p', text, size: sz, bold: b.type === 'heading' || !!b.style?.bold, align: b.style?.align || '' });
    }
  });
  walk(blocks);
  return out;
}

// 날인 자리: 마크다운에서 앵커가 나오는 순서대로 앞 글 일부
function kdSpots(md, anchor) {
  const spots = []; const lines = String(md || '').replace(/<[^>]+>/g, ' | ').split('\n');
  for (const ln of lines) {
    let i = ln.indexOf(anchor);
    while (i >= 0) {
      const before = ln.slice(0, i).replace(/\\([^\w\s])/g, '$1').replace(/[|\s]+/g, ' ').trim();
      spots.push(before.slice(-30) || '(앞 글 없음)');
      i = ln.indexOf(anchor, i + anchor.length);
    }
  }
  return spots;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'POST만 지원해요.' }); return; }
  if (!(await kdTeacher(req))) { res.status(401).json({ error: '로그인이 필요해요.' }); return; }

  let body;
  try { body = await kdBody(req); } catch (e) { res.status(e.code || 400).json({ error: e.message || '요청을 읽지 못했어요.' }); return; }

  try {
    const k = await kd();
    const op = String(body.op || '');
    const file = kdBytes(body.b64);
    if (!file.length) { res.status(400).json({ error: '파일이 없어요.' }); return; }

    if (op === 'parse') {
      const r = await k.parse(kdAb(file), { ocr: false });
      if (!r.success) { res.status(422).json({ error: r.error || '문서를 읽지 못했어요.' }); return; }
      res.status(200).json({ fileType: r.fileType, markdown: r.markdown || '', blocks: body.blocks ? kdFormBlocks(r.blocks) : undefined, imageBased: !!r.isImageBased });
      return;
    }
    if (op === 'tohwpx') {
      const r = await k.convertToHwpx(file, { engine: 'kordoc' });
      res.status(200).json({ b64: Buffer.from(r.data).toString('base64'), mode: r.mode, warnings: r.warnings || [] });
      return;
    }
    if (op === 'spots') {
      const anchor = String(body.anchor || '(인)');
      const r = await k.parse(kdAb(file), { ocr: false });
      if (!r.success) { res.status(422).json({ error: r.error || '문서를 읽지 못했어요.' }); return; }
      res.status(200).json({ anchor, spots: kdSpots(r.markdown, anchor) });
      return;
    }
    if (op === 'seal') {
      const anchor = String(body.anchor || '(인)');
      const img = kdBytes(body.image);
      if (!img.length) { res.status(400).json({ error: '도장 그림이 없어요.' }); return; }
      const ext = /^(png|jpg|jpeg|bmp|gif)$/.test(body.ext) ? body.ext : 'png';
      const occ = (Array.isArray(body.occurrences) && body.occurrences.length ? body.occurrences : [0]).map(n => Math.max(0, n | 0));
      const ops = occ.map(o => ({ anchor, occurrence: o, image: img, ext, mode: 'overlap', ...(body.sizeMm ? { sizeMm: +body.sizeMm } : {}) }));
      const r = await k.placeSealHwpx(kdAb(file), ops);
      res.status(200).json({ b64: Buffer.from(r.buffer).toString('base64'), placed: r.placed.length, entries: r.placed.map(x => x.entry) });
      return;
    }
    res.status(400).json({ error: '알 수 없는 요청이에요.' });
  } catch (e) {
    res.status(500).json({ error: String(e?.message || e).slice(0, 300) });
  }
}
