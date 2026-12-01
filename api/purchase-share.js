// api/purchase-share.js
// 품의 공유 링크(purchase-share.html?k=…)를 카카오톡 등에 붙였을 때 미리보기에 그 품의 이름이 보이도록 제목만 바꿔 내려줌.
import fs from 'fs';
import path from 'path';
const SB_URL='https://uxycuvpzsyfvsbwnrexv.supabase.co',SB_KEY='sb_publishable_1aMfdIKdr6sUwI0vshYKXw_e9qVrPJj';
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function shareTitle(k){
  k=String(k||'');if(!/^[0-9a-f]{24,64}$/i.test(k))return '';
  try{const r=await fetch(SB_URL+'/rest/v1/rpc/sdt_pur_share_get',{method:'POST',headers:{apikey:SB_KEY,Authorization:'Bearer '+SB_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_token:k})});
    const j=await r.json();return esc((j&&((j.snap&&j.snap.title)||j.title))||'');}catch(e){return '';}
}
export default async function handler(req,res){
  let html='';
  try{html=fs.readFileSync(path.join(process.cwd(),'purchase-share.html'),'utf8');}
  catch(e){const r=await fetch('https://'+req.headers.host+'/purchase-share.html?raw=1');html=await r.text();}
  const t=await shareTitle(req.query.k);
  if(t)html=html.replace(/(<meta property="og:description" content=")[^"]*/,'$1'+t);
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  res.status(200).send(html);
}
