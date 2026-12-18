// 싯다르타 품의: 싯다르타 화면이 보낸 명령(열기·스크립트 실행·화면 내용 읽기)을 선생님 크롬 탭에서 실행
// 연락은 싯다르타 서버(Supabase)의 명령 표로만 — 세션 번호+비밀 토큰이 맞아야 명령을 받음
const SB = 'https://uxycuvpzsyfvsbwnrexv.supabase.co', KEY = 'sb_publishable_1aMfdIKdr6sUwI0vshYKXw_e9qVrPJj';
const OK = /^https:\/\/([\w-]+\.)*(gmarket\.co\.kr|gmkt\.kr|11st\.co\.kr)(:\d+)?(\/|$)/i;
const S = ms => new Promise(r => setTimeout(r, ms));
const rpc = (fn, body) => fetch(`${SB}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.ok ? r.json() : null);
const HOOK = "window.__sdtAlerts=window.__sdtAlerts||[];window.alert=function(m){window.__sdtAlerts.push(String(m))};window.confirm=function(m){window.__sdtAlerts.push(String(m));return true};window.print=function(){};";
let st = null, running = false, busy = false; // busy: 명령 하나를 실행하는 중 // st: {sess,tok,tabs:{key:tabId},win}
const save = () => chrome.storage.local.set({ st });
async function load() { if (!st) st = (await chrome.storage.local.get('st')).st || null; return st; }

chrome.runtime.onMessage.addListener((m, snd) => {
  if (m && m.t === 'pair') (async () => {
    await load(); const keep = st && st.sess === m.sess ? st.tabs : {};
    st = { sess: m.sess, tok: m.tok, tabs: keep, win: snd.tab ? snd.tab.windowId : null, last: Date.now() }; await save();
    if (snd.tab) chrome.tabs.remove(snd.tab.id).catch(() => {}); // 연결용으로 열린 탭은 닫음
    loop();
  })();
});
chrome.alarms.create('kick', { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(() => { loop(); selfCheck(); });
// 자동 업데이트(나이스 출결 자동입력과 같은 방식): 이 폴더의 파일이 바뀌면(Claude가 PC에 새 판을 넣으면) 스스로 다시 불러옴
// 쇼핑몰에서 하는 일(담기·견적서 스크립트)은 처음부터 싯다르타 품의 화면이 매번 최신을 보내므로 따로 받을 필요 없음
let selfSig = null;
async function selfCheck() {
  try {
    let sig = '';
    for (const f of ['manifest.json', 'sw.js', 'hook.js']) { const t = await (await fetch(chrome.runtime.getURL(f), { cache: 'no-store' })).text(); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; sig += f + ':' + h + '|'; }
    if (selfSig === null) { selfSig = sig; return; }
    if (sig !== selfSig && !busy) chrome.runtime.reload(); // 명령 사이 쉬는 틈에 새 판으로 (연결은 저장돼 있어 다시 이어짐)
  } catch (e) {}
}
selfCheck();
loop(); // 새 판으로 다시 불러와도 저장된 연결로 바로 이어서
chrome.runtime.onStartup.addListener(() => loop());

async function loop() {
  if (running) return; running = true;
  try {
    while (await load()) {
      await chrome.runtime.getPlatformInfo(); // 확장이 잠들지 않게
      const c = await rpc('pa_br_next', { p_sess: st.sess, p_tok: st.tok }).catch(() => null);
      if (c && c.dead) { await detachAll(); st = null; await chrome.storage.local.remove('st'); break; }
      if (!c) { const idle = Date.now() - (st.last || 0); if (idle > 15 * 60000) break; await S(idle > 30000 ? 2000 : 250); continue; } // 쉬는 중엔 2초마다만 // 15분 동안 명령이 없으면 쉼 (다음 연결 때 다시)
      st.last = Date.now();
      let res; busy = true; try { res = await run(c.cmd, c.args || {}); } catch (e) { res = { __err: String(e && e.message || e) }; } finally { busy = false; }
      await rpc('pa_br_done', { p_sess: st.sess, p_tok: st.tok, p_id: c.id, p_result: res === undefined ? null : res }).catch(() => {});
      await save();
    }
  } finally { running = false; }
}

const att = new Set();
async function attach(tabId) {
  if (att.has(tabId)) return;
  try { await chrome.debugger.attach({ tabId }, '1.3'); } catch (e) { if (!/already attached/i.test(String(e.message))) throw e; }
  att.add(tabId);
  await chrome.debugger.sendCommand({ tabId }, 'Page.enable');
  await chrome.debugger.sendCommand({ tabId }, 'Page.addScriptToEvaluateOnNewDocument', { source: HOOK });
  await chrome.debugger.sendCommand({ tabId }, 'Runtime.evaluate', { expression: HOOK }).catch(() => {});
}
// 크롬 디버깅 알림줄의 '취소'를 누르면 품의 실행을 멈춤 (다음 명령 하나에 '사용자 취소'를 돌려줌 → 싯다르타가 멈추고 담은 물품만 뺌)
let userCancel = false;
chrome.debugger.onDetach.addListener((s, why) => { att.delete(s.tabId); if (why === 'canceled_by_user') userCancel = true; });
chrome.debugger.onEvent.addListener((s, method) => { if (method === 'Page.javascriptDialogOpening') chrome.debugger.sendCommand({ tabId: s.tabId }, 'Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
async function detachAll() { for (const t of [...att]) await chrome.debugger.detach({ tabId: t }).catch(() => {}); att.clear(); }
chrome.tabs.onRemoved.addListener(id => { att.delete(id); if (st) for (const k in st.tabs) if (st.tabs[k] === id) delete st.tabs[k]; });
// 페이지가 새 창(견적서 등)을 열면 그 탭을 '키:popup'으로 기억
chrome.tabs.onCreated.addListener(t => { if (!st || !t.openerTabId) return; for (const k in st.tabs) if (st.tabs[k] === t.openerTabId && !k.endsWith(':popup')) { st.tabs[k + ':popup'] = t.id; save(); } });

const tabOf = async key => { const id = st.tabs[key]; if (id == null) return null; try { return await chrome.tabs.get(id); } catch (e) { delete st.tabs[key]; return null; } };
function waitDone(tabId, ms) {
  return new Promise(res => { let done = false; const fin = () => { if (done) return; done = true; chrome.tabs.onUpdated.removeListener(on); clearTimeout(to); res(); };
    const on = (id, ch) => { if (id === tabId && ch.status === 'complete') fin(); }; chrome.tabs.onUpdated.addListener(on);
    const to = setTimeout(fin, ms); chrome.tabs.get(tabId).then(t => { if (t.status === 'complete' && !t.pendingUrl) setTimeout(() => chrome.tabs.get(tabId).then(t2 => { if (t2.status === 'complete') fin(); }).catch(fin), 300); }).catch(fin); });
}
async function evalIn(tabId, expr) {
  await attach(tabId);
  const r = await chrome.debugger.sendCommand({ tabId }, 'Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text || '스크립트 오류');
  return r.result ? r.result.value : undefined;
}
async function run(cmd, a) {
  if (userCancel && cmd !== 'ver' && cmd !== 'close') { userCancel = false; throw new Error('사용자 취소'); }
  if (cmd === 'ver') return chrome.runtime.getManifest().version; // 싯다르타가 확장 판을 확인 (낡았으면 새 판 받기)
  if (cmd === 'pubkey') return (await keyPair()).pub;
  if (cmd === 'credSet') return await credSet(a);
  if (cmd === 'credGet') { const c = await credAll(); const o = {}; for (const k of ['gm', 'st']) o[k] = c[k] ? { id: c[k].id, has: !!c[k].enc } : null; return o; }
  const key = String(a.key || 'shop');
  if (cmd === 'open') {
    if (!OK.test(String(a.url || ''))) throw new Error('허용되지 않은 주소예요.');
    let t = await tabOf(key);
    if (t) await chrome.tabs.update(t.id, { url: a.url, ...(a.show ? { active: true } : {}) });
    else { t = await chrome.tabs.create({ url: a.url, active: !!a.show, ...(st.win ? { windowId: st.win } : {}) }).catch(() => chrome.tabs.create({ url: a.url, active: !!a.show })); st.tabs[key] = t.id; }
    if (a.show) chrome.windows.update(t.windowId, { focused: true }).catch(() => {});
    if (a.fast) await S(1500); else { await S(300); await waitDone(t.id, 45000); } // fast: 다 뜰 때까지 안 기다림 (읽는 쪽이 필요한 칸이 생길 때까지 기다림)
    await attach(t.id).catch(() => {});
    if (a.wait) await S(+a.wait);
    const t2 = await chrome.tabs.get(t.id); return { url: t2.url, title: t2.title };
  }
  const t = await tabOf(key);
  if (cmd === 'close') { if (t) await chrome.tabs.remove(t.id).catch(() => {}); delete st.tabs[key]; return !!t; }
  if (cmd === 'has') return !!t;
  if (!t) throw new Error('창이 닫혔어요.');
  if (cmd === 'info') return { url: t.url, title: t.title, popup: !!(await tabOf(key + ':popup')) };
  if (cmd === 'url') return t.url;
  if (cmd === 'show') { await chrome.tabs.update(t.id, { active: true }); await chrome.windows.update(t.windowId, { focused: true }).catch(() => {}); return true; }
  if (cmd === 'hide') return true;
  if (cmd === 'exec') {
    if (!OK.test(t.url || '')) throw new Error('허용되지 않은 주소예요.');
    const u = new URL(t.url); if (/^(signin|login|pay|order|checkout|settle)/i.test(u.hostname) || /(^|[\/_.=&?-])(login|signin|order|pay|checkout|settle)/i.test(u.pathname + u.search.replace(/method=getCart\w*/i, ''))) throw new Error('이 화면에서는 실행할 수 없어요.');
    return await evalIn(t.id, String(a.js || ''));
  }
  if (cmd === 'html') { // 견적서 PDF는 싯다르타 PC 프로그램이 만듦 → 지금 화면 내용(주소 기준 포함)만 넘김
    if (a.wait) await S(+a.wait);
    return await evalIn(t.id, "(()=>{const d=document.documentElement.cloneNode(true);d.querySelectorAll('script').forEach(s=>s.remove());const h=d.querySelector('head')||d;const b=document.createElement('base');b.href=location.href;h.prepend(b);return '<!DOCTYPE html>'+d.outerHTML;})()");
  }
  if (cmd === 'login') return await shopLogin(t, a.site);
  throw new Error('모르는 명령: ' + cmd);
}

// 쇼핑몰 자동 로그인: 싯다르타 품의 '계정'에 넣은 아이디·비밀번호로
// 비밀번호는 싯다르타 화면에서 이 확장만 풀 수 있는 열쇠(RSA)로 잠가서 보내고, 이 PC 크롬 확장 저장소에 잠긴 채로 둠 → 로그인할 때만 풀어서 넣음
const LOGIN = {
  gm: { url: 'https://signinssl.gmarket.co.kr/login/login', host: /(^|\.)gmarket\.co\.kr$/, id: '#typeMemberInputId', pw: '#typeMemberInputPassword', keep: null, btn: '#btn_memberLogin' },
  st: { url: 'https://login.11st.co.kr/auth/front/login.tmall', host: /(^|\.)11st\.co\.kr$/, id: '#memId', pw: '#memPwd', keep: '#lbAutoLogin', btn: '#loginButton' }
};
const ALG = { name: 'RSA-OAEP', hash: 'SHA-256' };
async function keyPair() {
  const g = (await chrome.storage.local.get('kp')).kp; if (g) return g;
  const k = await crypto.subtle.generateKey({ ...ALG, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['encrypt', 'decrypt']);
  const kp = { pub: await crypto.subtle.exportKey('jwk', k.publicKey), priv: await crypto.subtle.exportKey('jwk', k.privateKey) };
  await chrome.storage.local.set({ kp }); return kp;
}
const credAll = async () => (await chrome.storage.local.get('cred')).cred || {};
async function credSet(a) {
  const site = a.site === 'gm' ? 'gm' : a.site === 'st' ? 'st' : null; if (!site) return false;
  const c = await credAll(), id = String(a.id || '').trim();
  if (!id) delete c[site]; else c[site] = { id, enc: a.enc ? String(a.enc) : (c[site] && c[site].enc) || '' };
  await chrome.storage.local.set({ cred: c }); return true;
}
async function pwOf(site) {
  const c = (await credAll())[site]; if (!c || !c.enc) return null;
  const k = await crypto.subtle.importKey('jwk', (await keyPair()).priv, ALG, false, ['decrypt']);
  const b = Uint8Array.from(atob(c.enc), x => x.charCodeAt(0));
  return { id: c.id, pw: new TextDecoder().decode(await crypto.subtle.decrypt(ALG, k, b)) };
}
async function clickAt(tabId, sel) {
  const r = await evalIn(tabId, `(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return null;e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2};})()`);
  if (!r) return false;
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await chrome.debugger.sendCommand({ tabId }, 'Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: 1 });
  return true;
}
async function shopLogin(t, site) {
  const L = LOGIN[site]; if (!L) return { ok: false, err: 'site' };
  let c = null; try { c = await pwOf(site); } catch (e) { return { ok: false, err: 'decrypt' }; }
  if (!c) return { ok: false, err: 'no-cred' };
  await chrome.tabs.update(t.id, { url: L.url }); await S(300); await waitDone(t.id, 30000); await attach(t.id).catch(() => {});
  if (!L.host.test(new URL((await chrome.tabs.get(t.id)).url).hostname)) return { ok: false, err: 'host' };
  for (let i = 0; i < 30; i++) { if (await evalIn(t.id, `!!document.querySelector(${JSON.stringify(L.id)})`).catch(() => false)) break; await S(300); }
  await clickAt(t.id, L.id).catch(() => {});
  const js = `(async()=>{const S=ms=>new Promise(r=>setTimeout(r,ms));
    const set=(sel,v)=>{const i=document.querySelector(sel);if(!i)return false;i.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,v);for(const k of ['keydown','keypress','input','keyup','change'])i.dispatchEvent(new Event(k,{bubbles:true}));return true;};
    if(!set(${JSON.stringify(L.id)},${JSON.stringify(c.id)}))return false;await S(150);if(!set(${JSON.stringify(L.pw)},${JSON.stringify(c.pw)}))return false;
    ${L.keep ? `{const k=document.querySelector(${JSON.stringify(L.keep)});if(k&&!k.checked){const l=document.querySelector('label[for="'+k.id+'"]');(l||k).click();}}` : ''}
    return true;})()`;
  c.pw = '';
  if (!await evalIn(t.id, js).catch(() => false)) return { ok: false, err: 'form' };
  await S(300); await clickAt(t.id, L.btn);
  for (let i = 0; i < 30; i++) { await S(500); const u = (await chrome.tabs.get(t.id)).url || ''; if (!/login|signin/i.test(u)) return { ok: true, url: u }; }
  return { ok: false, err: 'stay', alerts: await evalIn(t.id, 'window.__sdtAlerts||[]').catch(() => []) };
}
