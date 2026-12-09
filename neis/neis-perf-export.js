/* 윤리문제 탐구 수행평가 → 나이스 '수행평가 파일일괄등록(전체영역)' 양식 xlsx 받기 (2026-12-08)
   1차·2차·3차 채점 화면의 '나이스 파일 받기' 버튼이 같이 씀: npxOpen(supabase클라이언트, 선생님id, 지금 반)
   점수 계산은 각 채점 화면과 같음 — 1차 grade-inquiry(giScore) · 2차 games/debate-arena(totalOf) · 3차 grade-campaign(giScore·gcPeer)
   나이스는 이름이 아니라 줄 순서로 붙이므로 반·번호 순으로 정렬해 내보냄 */
(function(){
const NPX_WS={i1:22,i2:26,i3:32};
const NPX_SUBJ='윤리문제 탐구(3)';
const NPX_COLS=[['도덕적딜레마 토론',20,'i2'],['윤리문제 탐구',20,'i1'],['윤리문제 알림 캠페인',30,'i3']];
const NPX_NAME={'김키릴':'KIM KIRILL OLEGOVICH'};   // 싯다르타 이름 ≠ 나이스 이름
const NPX_LIB='https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';

const nv=v=>v==null||v===''?null:+v;
const sum=p=>p.every(v=>v!=null)?p.reduce((a,b)=>a+b,0):null;
// 1차
const NPX_SP1={nosub:5,absent:4};
function npxS1(o){o=o||{};if(o.sp&&NPX_SP1[o.sp]!=null)return NPX_SP1[o.sp];return sum(['e1','e2','e3','e4'].map(k=>nv(o[k])));}
// 2차
const NPX_SP2={nosubmit:6,absent:5};
function npxS2(g){if(!g)return null;if(g.special&&NPX_SP2[g.special]!=null)return NPX_SP2[g.special];return sum(['e1','e2','e3'].map(k=>nv(g[k])));}
// 3차
const NPX_SP3={nosub:12,absent:11};
const NPX_PT={'탁월':4,'우수':3,'미흡':2,'부족':1,'매우 적극':4,'적극':3,'소극':2,'매우 소극':1};
function npxNorm(t){t=String(t||'').trim();if(!t)return '';const m=t.match(/(\d+)\s*모둠/)||t.match(/^(\d+)/);return m?m[1]+'모둠':t.slice(0,20);}
function npxMatch(st,text){const t=String(text||'').replace(/\s/g,'');if(!t)return false;const nm=String(st.name||'').replace(/\s/g,''),num=String(st.number||'');return (nm&&t.includes(nm))||(num.length>=3&&t.includes(num));}
function npxPeer(st,mem,F){let s=0,m=0;
  mem.forEach(o=>{if(o.id===st.id)return;const f=F[o.id]||{};
    for(let i=1;i<=5;i++){if(!npxMatch(st,f['p'+i+'n']))continue;[f['p'+i+'lv'],f['p'+i+'rl']].forEach(v=>{if(v in NPX_PT){s+=NPX_PT[v];m++;}});break;}});
  if(!m)return null;const avg=s/m*2;return avg>=6?5:avg<4?3:4;}
function npxS3(st,stu,G3,F){
  const S=G3.students||{},o=S[st.id]||{};if(o.sp&&NPX_SP3[o.sp]!=null)return NPX_SP3[o.sp];
  const grp=x=>((S[x.id]||{}).grp)||npxNorm((F[x.id]||{}).team);
  const gn=grp(st),mem=gn?stu.filter(x=>x.class_name===st.class_name&&grp(x)===gn):[];
  const g=gn?((G3.groups||{})[st.class_name+'|'+gn]||{}):{};
  const a4=nv(o.a4)!=null?nv(o.a4):npxPeer(st,mem,F);
  return sum([nv(o.a1),nv(g.a2),nv(o.a3),a4]);
}

async function npxLoad(sb,uid){
  const [r1,r2,r3,r4]=await Promise.all([
    sb.from('students').select('id,class_name,number,name').eq('class_category','교과'),
    sb.from('app_kv').select('key,value').eq('user_id',uid).in('key',['grade_ws_'+NPX_WS.i1,'grade_ws_'+NPX_WS.i3]),
    sb.from('worksheet_submissions').select('student_id,g:answers->grade').eq('worksheet_id',NPX_WS.i2),
    sb.from('worksheet_submissions').select('student_id,'+['team',...[1,2,3,4,5].flatMap(i=>['p'+i+'n','p'+i+'lv','p'+i+'rl'])].map(k=>k+':answers->fields->>'+k).join(',')).eq('worksheet_id',NPX_WS.i3)]);
  for(const r of [r1,r2,r3,r4])if(r.error)throw r.error;
  const kv={};(r2.data||[]).forEach(x=>kv[x.key]=x.value||{});
  const G1=(kv['grade_ws_'+NPX_WS.i1]||{}).students||{},G3=kv['grade_ws_'+NPX_WS.i3]||{};
  const G2={};(r3.data||[]).forEach(x=>G2[x.student_id]=x.g);
  const F={};(r4.data||[]).forEach(x=>F[x.student_id]=x);
  const stu=(r1.data||[]).filter(s=>s.name&&String(s.name).trim()&&String(s.name).trim()!=='★');
  return stu.map(s=>({s,i1:npxS1(G1[s.id]),i2:npxS2(G2[s.id]),i3:npxS3(s,stu,G3,F)}));
}

function npxLib(){if(window.JSZip)return Promise.resolve(window.JSZip);
  return new Promise((ok,no)=>{const t=document.createElement('script');t.src=NPX_LIB;t.onload=()=>ok(window.JSZip);t.onerror=()=>no(new Error('엑셀 도구를 불러오지 못했어요'));document.head.appendChild(t);});}

// 나이스에서 내려받은 양식(Apache POI로 만든 파일)과 같은 구조로 직접 씀
const NPX_X={ct:"<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default ContentType=\"application/vnd.openxmlformats-package.relationships+xml\" Extension=\"rels\"/><Default ContentType=\"application/xml\" Extension=\"xml\"/><Override ContentType=\"application/vnd.openxmlformats-officedocument.extended-properties+xml\" PartName=\"/docProps/app.xml\"/><Override ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\" PartName=\"/docProps/core.xml\"/><Override ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml\" PartName=\"/xl/sharedStrings.xml\"/><Override ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\" PartName=\"/xl/styles.xml\"/><Override ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\" PartName=\"/xl/workbook.xml\"/><Override ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\" PartName=\"/xl/worksheets/sheet1.xml\"/></Types>",rels:"<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Target=\"xl/workbook.xml\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\"/><Relationship Id=\"rId2\" Target=\"docProps/app.xml\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties\"/><Relationship Id=\"rId3\" Target=\"docProps/core.xml\" Type=\"http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties\"/></Relationships>",app:"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<Properties xmlns=\"http://schemas.openxmlformats.org/officeDocument/2006/extended-properties\"><Application>Apache POI</Application></Properties>",wb:"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><workbookPr date1904=\"false\"/><bookViews><workbookView activeTab=\"0\"/></bookViews><sheets><sheet name=\"empty0\" r:id=\"rId3\" sheetId=\"1\"/></sheets></workbook>",wbr:"<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\"><Relationship Id=\"rId1\" Target=\"sharedStrings.xml\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings\"/><Relationship Id=\"rId2\" Target=\"styles.xml\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\"/><Relationship Id=\"rId3\" Target=\"worksheets/sheet1.xml\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\"/></Relationships>",sst:"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<sst count=\"0\" uniqueCount=\"0\" xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"/>",styles:"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><numFmts count=\"0\"/><fonts count=\"1\"><font><sz val=\"11.0\"/><color indexed=\"8\"/><name val=\"Calibri\"/><family val=\"2\"/><scheme val=\"minor\"/></font></fonts><fills count=\"4\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"darkGray\"/></fill><fill><patternFill patternType=\"none\"><fgColor rgb=\"DDDDDD\"/></patternFill></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"DDDDDD\"/></patternFill></fill></fills><borders count=\"20\"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style=\"thin\"/><right/><top/><bottom/><diagonal/></border><border><left style=\"thin\"/><right style=\"thin\"/><top/><bottom/><diagonal/></border><border><left style=\"thin\"/><right style=\"thin\"/><top style=\"thin\"/><bottom/><diagonal/></border><border><left style=\"thin\"><color rgb=\"000000\"/></left><right style=\"thin\"/><top style=\"thin\"/><bottom/><diagonal/></border><border><left style=\"thin\"><color rgb=\"000000\"/></left><right style=\"thin\"><color rgb=\"000000\"/></right><top style=\"thin\"/><bottom/><diagonal/></border><border><left style=\"thin\"><color rgb=\"000000\"/></left><right style=\"thin\"><color rgb=\"000000\"/></right><top style=\"thin\"><color rgb=\"000000\"/></top><bottom/><diagonal/></border><border><left style=\"thin\"><color rgb=\"000000\"/></left><right style=\"thin\"/><top/><bottom/><diagonal/></border><border><left style=\"thin\"><color rgb=\"000000\"/></left><right style=\"thin\"><color rgb=\"000000\"/></right><top/><bottom/><diagonal/></border><border><bottom style=\"thin\"/></border><border><left style=\"thin\"/><bottom style=\"thin\"/></border><border><left style=\"thin\"/><right style=\"thin\"/><bottom style=\"thin\"/></border><border><left style=\"thin\"/><right style=\"thin\"/><bottom style=\"thin\"><color rgb=\"000000\"/></bottom></border><border><left style=\"thin\"><color rgb=\"000000\"/></left><right style=\"thin\"/><bottom style=\"thin\"><color rgb=\"000000\"/></bottom></border><border><left style=\"thin\"><color rgb=\"000000\"/></left><right style=\"thin\"><color rgb=\"000000\"/></right><bottom style=\"thin\"><color rgb=\"000000\"/></bottom></border><border><left style=\"thin\"/><right style=\"thin\"/><top style=\"thin\"/><bottom style=\"thin\"/></border><border><left style=\"thin\"/><right style=\"thin\"/><top style=\"thin\"/><bottom style=\"thin\"><color rgb=\"000000\"/></bottom></border><border><left style=\"thin\"><color rgb=\"000000\"/></left><right style=\"thin\"/><top style=\"thin\"/><bottom style=\"thin\"><color rgb=\"000000\"/></bottom></border><border><left style=\"thin\"><color rgb=\"000000\"/></left><right style=\"thin\"><color rgb=\"000000\"/></right><top style=\"thin\"/><bottom style=\"thin\"><color rgb=\"000000\"/></bottom></border><border><left style=\"thin\"><color rgb=\"000000\"/></left><right style=\"thin\"><color rgb=\"000000\"/></right><top style=\"thin\"><color rgb=\"000000\"/></top><bottom style=\"thin\"><color rgb=\"000000\"/></bottom></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs><cellXfs count=\"7\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/><xf numFmtId=\"49\" fontId=\"0\" fillId=\"3\" borderId=\"6\" xfId=\"0\" applyNumberFormat=\"true\" applyFill=\"true\" applyBorder=\"true\" applyFont=\"true\"><alignment wrapText=\"true\" horizontal=\"center\" vertical=\"center\"/></xf><xf numFmtId=\"49\" fontId=\"0\" fillId=\"3\" borderId=\"8\" xfId=\"0\" applyNumberFormat=\"true\" applyFill=\"true\" applyBorder=\"true\" applyFont=\"true\"><alignment wrapText=\"true\" horizontal=\"center\" vertical=\"center\"/></xf><xf numFmtId=\"49\" fontId=\"0\" fillId=\"3\" borderId=\"14\" xfId=\"0\" applyNumberFormat=\"true\" applyFill=\"true\" applyBorder=\"true\" applyFont=\"true\"><alignment wrapText=\"true\" horizontal=\"center\" vertical=\"center\"/></xf><xf numFmtId=\"49\" fontId=\"0\" fillId=\"3\" borderId=\"19\" xfId=\"0\" applyNumberFormat=\"true\" applyFill=\"true\" applyBorder=\"true\" applyFont=\"true\"><alignment wrapText=\"true\" horizontal=\"center\" vertical=\"center\"/></xf><xf numFmtId=\"49\" fontId=\"0\" fillId=\"0\" borderId=\"19\" xfId=\"0\" applyNumberFormat=\"true\" applyBorder=\"true\" applyFont=\"true\"><alignment wrapText=\"true\" horizontal=\"general\" vertical=\"center\"/></xf><xf numFmtId=\"49\" fontId=\"0\" fillId=\"0\" borderId=\"19\" xfId=\"0\" applyNumberFormat=\"true\" applyBorder=\"true\" applyFont=\"true\"><alignment wrapText=\"true\" horizontal=\"center\" vertical=\"center\"/></xf></cellXfs></styleSheet>",head:"<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\"><dimension ref=\"A1\"/><sheetViews><sheetView workbookViewId=\"0\" tabSelected=\"true\"/></sheetViews><sheetFormatPr defaultRowHeight=\"15.0\"/><cols><col min=\"1\" max=\"1\" width=\"7.140625\" customWidth=\"true\"/><col min=\"2\" max=\"2\" width=\"7.140625\" customWidth=\"true\"/><col min=\"3\" max=\"3\" width=\"7.140625\" customWidth=\"true\"/><col min=\"4\" max=\"4\" width=\"21.42578125\" customWidth=\"true\"/><col min=\"5\" max=\"5\" width=\"21.42578125\" customWidth=\"true\"/><col min=\"6\" max=\"6\" width=\"21.42578125\" customWidth=\"true\"/><col min=\"7\" max=\"7\" width=\"21.42578125\" customWidth=\"true\"/></cols><sheetData>",tail:"</sheetData><mergeCells count=\"4\"><mergeCell ref=\"A1:A3\"/><mergeCell ref=\"B1:B3\"/><mergeCell ref=\"C1:C3\"/><mergeCell ref=\"D1:D3\"/></mergeCells><pageMargins bottom=\"0.75\" footer=\"0.3\" header=\"0.3\" left=\"0.7\" right=\"0.7\" top=\"0.75\"/></worksheet>"};
const npxEx=v=>String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const npxT=(r,s,v)=>`<c r="${r}" s="${s}" t="inlineStr"><is><t>${npxEx(v)}</t></is></c>`;
async function npxFile(rows){
  const Z=await npxLib(),z=new Z(),L='ABCDEFG';
  let x='\n<row r="1">\n'+['과목','반','번호','성명'].map((t,i)=>npxT(L[i]+'1',1,t)).join('')+NPX_COLS.map(([t],i)=>npxT(L[4+i]+'1',4,t)).join('')+'</row>';
  [2,3].forEach(y=>{x+=`\n<row r="${y}">\n`+[0,1,2,3].map(i=>`<c r="${L[i]}${y}" s="${y}"></c>`).join('')+NPX_COLS.map(([,mx],i)=>npxT(L[4+i]+y,4,y===2?'만점('+mx+')':'점수')).join('')+'</row>';});
  rows.forEach((r,i)=>{const n=+r.s.number||0,y=4+i;
    x+=`\n<row r="${y}">\n`+[NPX_SUBJ,n?String(Math.floor(n/100)%100):'',n?String(n%100):'',NPX_NAME[r.s.name]||r.s.name].map((v,j)=>v===''?`<c r="${L[j]}${y}" s="5"></c>`:npxT(L[j]+y,5,v)).join('')
      +NPX_COLS.map(([,,k],j)=>r[k]==null?`<c r="${L[4+j]}${y}" s="6"></c>`:`<c r="${L[4+j]}${y}" s="6"><v>${r[k]}</v></c>`).join('')+'</row>';});
  const core=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/,'Z')}</dcterms:created><dc:creator>Apache POI</dc:creator></cp:coreProperties>`;
  z.file('[Content_Types].xml',NPX_X.ct);z.file('_rels/.rels',NPX_X.rels);z.file('docProps/app.xml',NPX_X.app);z.file('docProps/core.xml',core);
  z.file('xl/workbook.xml',NPX_X.wb);z.file('xl/_rels/workbook.xml.rels',NPX_X.wbr);z.file('xl/sharedStrings.xml',NPX_X.sst);z.file('xl/styles.xml',NPX_X.styles);
  z.file('xl/worksheets/sheet1.xml',NPX_X.head+x+'\n'+NPX_X.tail);
  return z.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',compression:'DEFLATE'});
}

function npxCss(){if(document.getElementById('npxCss'))return;const s=document.createElement('style');s.id='npxCss';s.textContent=`
.npx{position:fixed;inset:0;z-index:90;background:rgba(15,20,30,.22);backdrop-filter:blur(2px);-webkit-backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;font-family:inherit}
.npx .bx{width:min(320px,calc(100vw - 32px));background:rgba(255,255,255,.95);border-radius:26px;padding:26px 22px 14px;text-align:center;box-shadow:0 30px 80px rgba(15,20,30,.28),0 0 0 .5px rgba(15,20,30,.08)}
.npx h4{margin:0 0 18px;font-size:19px;font-weight:700;color:#1B2230}
.npx .cl{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.npx .cl button{border:0;border-radius:12px;background:#ECEEF2;padding:11px 0;font:inherit;font-size:14px;font-weight:600;color:#5E6675;cursor:pointer;transition:background .2s,color .2s}
.npx .cl button.on{background:#1B2230;color:#fff}
.npx .go{display:block;width:100%;margin-top:22px;padding:14px;border:0;border-radius:14px;background:#1B2230;color:#fff;font:inherit;font-size:15.5px;font-weight:700;cursor:pointer}
.npx .go:disabled{opacity:.35;cursor:default}
.npx .x{display:block;width:100%;margin-top:6px;padding:11px;border:0;background:none;font:inherit;font-size:14.5px;color:#5E6675;cursor:pointer}`;document.head.appendChild(s);}

window.npxOpen=async function(sb,uid,cur){
  npxCss();let all;
  all=await npxLoad(sb,uid);
  const cls=[...new Set(all.map(r=>r.s.class_name))].sort(),sel=new Set(cls.includes(cur)?[cur]:[]);
  const m=document.createElement('div');m.className='npx';m.onclick=e=>{if(e.target===m)m.remove();};
  m.innerHTML=`<div class="bx"><h4>나이스 파일 받기</h4><div class="cl">${cls.map(c=>`<button data-c="${c}">${c}</button>`).join('')}</div><button class="go">받기</button><button class="x">취소</button></div>`;
  const draw=()=>{m.querySelectorAll('.cl button').forEach(b=>b.classList.toggle('on',sel.has(b.dataset.c)));m.querySelector('.go').disabled=!sel.size;};
  m.querySelectorAll('.cl button').forEach(b=>b.onclick=()=>{sel.has(b.dataset.c)?sel.delete(b.dataset.c):sel.add(b.dataset.c);draw();});
  m.querySelector('.x').onclick=()=>m.remove();
  m.querySelector('.go').onclick=async()=>{const go=m.querySelector('.go'),pick=cls.filter(c=>sel.has(c));
    const fname=c=>'수행평가_파일일괄등록_윤리문제탐구_'+c+'.xlsx';
    const mk=c=>npxFile(all.filter(r=>r.s.class_name===c).sort((a,b)=>(+a.s.number||1e9)-(+b.s.number||1e9)));
    const save=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);};
    // 여러 반: 저장할 폴더를 한 번만 고르면 반별 파일이 그 폴더에 다 들어감 (폴더 고르기가 안 되는 브라우저는 zip 하나로)
    let dir=null;
    if(pick.length>1&&window.showDirectoryPicker){try{dir=await window.showDirectoryPicker({id:'npx',mode:'readwrite',startIn:'downloads'});}catch(e){if(e&&e.name==='AbortError')return;dir=null;}}
    go.disabled=true;go.textContent='만드는 중…';
    const zip=async()=>{const Z=await npxLib(),z=new Z();for(const c of pick)z.file(fname(c),await mk(c));
      save(await z.generateAsync({type:'blob',compression:'STORE'}),'수행평가_파일일괄등록_윤리문제탐구_'+pick.join(',')+'.zip');};
    try{
      if(pick.length===1)save(await mk(pick[0]),fname(pick[0]));
      else{let ok=false;
        // 폴더에 쓰다가 막히면(데스크톱 앱 등) 남김없이 zip 하나로 받음 — 여러 파일을 따로 내려받으면 첫 파일만 받아지는 환경이 있음
        if(dir){try{for(const c of pick){const w=await (await dir.getFileHandle(fname(c),{create:true})).createWritable();await w.write(await mk(c));await w.close();}ok=true;}catch(e){console.warn('[npx] 폴더 저장 실패',e);}}
        if(!ok)await zip();}
      m.remove();}catch(e){console.warn('[npx]',e);go.disabled=false;go.textContent='다시 받기';}};
  draw();document.body.appendChild(m);
};
})();
