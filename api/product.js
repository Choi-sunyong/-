// api/product.js
// 학생 물품 신청: 11번가·G마켓 상품 링크 → 품명·가격(할인 전 판매가)을 읽어 줌.
// 쇼핑몰 화면은 브라우저에서 직접 못 읽어서(다른 사이트) 서버가 대신 읽음. 11번가·G마켓 주소만, 출입증(학생) 또는 선생님 로그인이 있어야 함.
const SUPABASE_URL = 'https://uxycuvpzsyfvsbwnrexv.supabase.co';

async function allowed(req, serviceKey) {
  try {
    const tk = String(req.headers['x-sdt-tok'] || '');
    if (/^[0-9a-f]{48}$/.test(tk)) {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/sdt_sessions?token=eq.${tk}&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=student_id`, { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } });
      if ((await r.json())?.[0]) return true;
    }
    const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (tok) { const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: serviceKey, Authorization: `Bearer ${tok}` } }); if (u.ok) return true; }
  } catch (e) {}
  return false;
}
const dec = s => String(s || '').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/\s+/g, ' ').trim();
const meta = (h, p) => { const m = h.match(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*content=["']([^"']*)["']`, 'i')) || h.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${p}["']`, 'i')); return m ? dec(m[1]) : ''; };
const firstNum = (h, res) => { for (const re of res) { const m = h.match(re); if (m) { const v = +String(m[1]).replace(/[^\d]/g, ''); if (v > 0 && v < 100000000) return v; } } return 0; };

// 상품 옵션(이름·추가금·품절) — 화면에 바로 그려지는 목록만 (11번가 data-dtloptnm, G마켓 data-optionValue1)
function opts(h, shop) {
  const out = [], seen = new Set();
  const at = (t, k) => { const m = t.match(new RegExp(k + '="([^"]*)"', 'i')); return m ? dec(m[1]) : ''; };
  if (shop === 'st') {
    if (/isNotOptPrd:\s*true/.test(h)) return []; // 옵션 없는 상품 (오른쪽 '상품 선택'은 같은 판매자의 다른 상품 목록이라 옵션 아님)
    for (const m of h.matchAll(/<li[^>]*data-dtloptnm="[^"]*"[^>]*>/g)) {
      const t = m[0], n = at(t, 'data-dtloptnm'); if (!n || n.includes('{{') || /data-optprdno=/i.test(t)) continue;
      out.push({ n, x: +at(t, 'data-addprc').replace(/[^\d-]/g, '') || 0, out: at(t, 'data-stckqty') === '0' });
    }
  } else {
    for (const m of h.matchAll(/<li class="list-item([^"]*)"[^>]*>\s*<a([^>]*data-optionNo[^>]*)>/gi)) {
      const t = m[2], n = [1, 2, 3].map(i => at(t, 'data-optionValue' + i)).filter(Boolean).join(' / '); if (!n) continue;
      out.push({ n, x: +at(t, 'data-optionPrice').replace(/[^\d-]/g, '') || 0, out: /soldout/.test(m[1]) });
    }
  }
  const r = out.filter(o => !seen.has(o.n) && seen.add(o.n));
  return r.length > 1 ? r.slice(0, 80) : [];
}

// 배송비 { fee, free(이 금액 이상 무료, 없으면 0) } — 못 찾으면 null
function shipOf(h, shop) {
  const n = v => +String(v || '').replace(/[^\d]/g, '') || 0;
  if (shop !== 'st') {
    const f = h.match(/deliveryFee:\s*([\d.]+)/), b = h.match(/deliveryBasisMoney:\s*([\d.]+)/);
    if (f) return { fee: Math.round(+f[1]), free: b ? Math.round(+b[1]) : 0 };
  }
  const i = h.search(/class="(?:delivery|text__branch)"/); if (i < 0) return null;
  const t = h.slice(i, i + 1500).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  if (/무료\s*배송/.test(t.slice(0, 120)) && !/배송비\s*[\d,]+원/.test(t.slice(0, 120))) return { fee: 0, free: 0 };
  const m = t.match(/배송비\s*([\d,]+)\s*원(?:\s*\(\s*([\d,]+)\s*원\s*이상\s*무료)?/);
  return m ? { fee: n(m[1]), free: n(m[2]) } : null;
}

export const config = { regions: ['icn1'] }; // 서울 — 11번가가 해외 접속을 막음

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-sdt-tok');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  const serviceKey = process.env.SUPABASE_SERVICE_KEY;
  if (!serviceKey) { res.status(500).json({ error: 'server' }); return; }
  if (!(await allowed(req, serviceKey))) { res.status(401).json({ error: 'auth' }); return; }
  // POST {url, html}: 쇼핑몰이 서버 접속을 막을 때 선생님 크롬(품의 확장)이 읽은 화면으로 같은 방식으로 뽑음
  const body = req.method === 'POST' && req.body && typeof req.body === 'object' ? req.body : null;
  const postH = body && typeof body.html === 'string' ? body.html.slice(0, 4e6) : '';
  let raw = String(req.query.url || (body && body.url) || '');
  // G마켓 앱 공유 짧은 링크(link.gmarket.co.kr/AbCd)는 상품 번호가 없어서 실제 주소로 풀어 봄
  if (/^https?:\/\/link\.gmarket\.co\.kr\/\w+/i.test(raw) && !/goods[cC]ode=\d/.test(raw)) {
    try {
      const ac0 = new AbortController(); const t0 = setTimeout(() => ac0.abort(), 6000);
      const r0 = await fetch(raw, { signal: ac0.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' } });
      clearTimeout(t0);
      let fin = String(r0.url || '');
      if (!/goods[cC]ode=\d|\/vi\/\d|\/product\/\d/.test(fin)) { const b = await r0.text(); const m0 = b.match(/goods[cC]ode=(\d{5,})/) || b.match(/item\.gmarket\.co\.kr\/(?:vi\/)?(?:Item\?goodscode=)?(\d{5,})/i); if (m0) fin = 'https://item.gmarket.co.kr/Item?goodscode=' + m0[1]; }
      if (fin) raw = fin;
    } catch (e) {}
  }
  let id = '', shop = '', url = '';
  let m;
  if (/11st\.co\.kr/i.test(raw) && (m = raw.match(/products\/(?:ma\/|pa\/)?(\d{5,})/))) { shop = 'st'; id = m[1]; url = 'https://www.11st.co.kr/products/' + id; }
  else if (/(gmarket\.co\.kr|gmkt\.kr)/i.test(raw) && ((m = raw.match(/goods[cC]ode=(\d{5,})/)) || (m = raw.match(/\/(?:vi\/)?product\/(\d{5,})/)) || (m = raw.match(/\/vi\/(\d{5,})/)))) { shop = 'gm'; id = m[1]; url = 'https://item.gmarket.co.kr/Item?goodscode=' + id; }
  if (!url) { res.status(400).json({ error: 'url' }); return; }
  try {
    const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 8000);
    const r = postH ? { status: 200, url, text: async () => postH } : await fetch(url, { signal: ac.signal, redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', 'Accept-Language': 'ko-KR,ko;q=0.9', Accept: 'text/html,application/xhtml+xml' } });
    clearTimeout(to);
    let h = await r.text();
    // 상품명 후보: 상품 정보 → og:title → <title> 순. 쇼핑몰 첫 화면·접속 확인 화면 제목(쇼핑을 바꾸는 쇼핑 등)은 건너뜀
    const generic = t => !t || /쇼핑을 바꾸는 쇼핑|잠시만 기다리|just a moment|attention required|access denied|security check|^\s*error|^\s*\d{3}\s|^\s*(G마켓|지마켓|Gmarket|11번가)\s*$/i.test(t);
    const pickName = hh => (c => shop === 'st' ? [c[2], c[1], c[0]] : c)([dec((hh.match(/"itemName"\s*:\s*"((?:[^"\\]|\\.)*)"/) || [])[1] || ''), meta(hh, 'og:title'), dec((hh.match(/<title>([^<]*)<\/title>/i) || [])[1] || '')]) // 11번가는 itemName·og:title이 분류 이름(식탁보, LED조명 등)일 때가 있어 화면 제목(<title>) 먼저.map(t => String(t || '').trim()).find(t => !generic(t)) || '';
    let name = pickName(h);
    if (!name) { // 쇼핑몰이 접속 확인 화면(Just a moment… 등)으로 막으면 // G마켓이 막으면, 카톡 미리보기처럼 링크 미리보기 봇으로 한 번 더 (상품명만)
      try { const ac2 = new AbortController(); const t2 = setTimeout(() => ac2.abort(), 6000);
        const r2 = await fetch(url, { signal: ac2.signal, redirect: 'follow', headers: { 'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'Accept-Language': 'ko-KR,ko;q=0.9' } });
        clearTimeout(t2); const h2 = await r2.text(); name = pickName(h2); if (name && h2.length > h.length) h = h2; } catch (e) {}
    }
    name = name.replace(/^\[?11번가\]?\s*[-:]?\s*/, '').replace(/\s*[-|:]\s*(11번가|G마켓|지마켓|Gmarket).*$/i, '').replace(/^G마켓\s*[-:]\s*/i, '').trim();
    // 할인 전 판매가 우선 (품의는 할인 전 금액)
    const price = shop === 'st'
      ? firstNum(h, [/"selPrc"\s*:\s*"?([\d,]+)/, /"dispPrice"\s*:\s*"?([\d,]+)/, /"finalDscPrc"\s*:\s*"?([\d,]+)/, /product:price:amount["'][^>]*content=["']([\d,.]+)/i, /content=["']([\d,.]+)["'][^>]*product:price:amount/i])
      : firstNum(h, [/"ORIGINPRICE"\s*:\s*"([\d,]+)"/, /기존가<\/span>\s*([\d,]+)/, /class="price_original"[^>]*>\s*([\d,]+)/, /"originalPrice"\s*:\s*"?([\d,]+)/, /class="price_real"[^>]*>\s*([\d,]+)/, /"(?:sellPrice|itemPrice|price)"\s*:\s*"?([\d,]+)/, /product:price:amount["'][^>]*content=["']([\d,.]+)/i, /content=["']([\d,.]+)["'][^>]*product:price:amount/i]);
    if (req.query.dbg === '1') { const sn = k => { const i = h.indexOf(k); return i < 0 ? '' : h.slice(Math.max(0, i - 200), i + 300); }; res.status(200).json({ status: r.status, len: h.length, t: sn('<title'), og: sn('og:title'), po: sn('price_original'), pr: sn('price_real'), n18: sn(String(req.query.n || '###')), nm: sn(String(req.query.k || '###')) }); return; }
    res.status(200).json({ ok: !!(name || price), name: name.slice(0, 120), price, options: opts(h, shop), ship: shipOf(h, shop), shop, status: r.status, len: h.length, final: r.url });
  } catch (e) { res.status(200).json({ ok: false, error: String(e.message || e).slice(0, 80) }); }
}
