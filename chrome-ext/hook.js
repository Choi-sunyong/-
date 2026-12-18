// 싯다르타가 연 연결 주소(#sdtbridge=세션.토큰)를 확장 본체에 넘겨줌
(() => { const m = /sdtbridge=([0-9a-f-]{36})\.([0-9a-f]{32,})/.exec(location.hash); if (!m) return;
  chrome.runtime.sendMessage({ t: 'pair', sess: m[1], tok: m[2] });
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} })();
