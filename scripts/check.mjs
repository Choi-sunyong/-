// 올리기(push) 전에 돌리는 검사: node scripts/check.mjs
// 1) 모든 html 안의 <script> 문법 오류  2) 같은 이름의 최상위 함수가 두 번 정의됐는지(나중 것이 앞의 것을 덮어써서 기능이 조용히 바뀜)
import { readFileSync, readdirSync } from "node:fs";
const files = ["index.html", "student.html", "choiseongbo.html", "rename.html", ...readdirSync("games").filter(f => f.endsWith(".html")).map(f => "games/" + f)];
let bad = 0;
for (const f of files) {
  let src; try { src = readFileSync(f, "utf8"); } catch { continue; }
  const scripts = [...src.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m => !/type=["'](module|application\/(ld\+)?json|text\/template)/i.test(m[1])).map(m => m[2]);
  scripts.forEach((code, i) => { try { new Function(code); } catch (e) { bad++; console.log(`✗ ${f} 스크립트 #${i + 1}: ${e.message}`); } });
  const names = {}; scripts.join("\n").replace(/^(?:async )?function ([A-Za-z_$][\w$]*)\s*\(/gm, (_, n) => { names[n] = (names[n] || 0) + 1; });
  const dup = Object.entries(names).filter(([k, n]) => n > 1 && !["doGet", "doPost"].includes(k))   // doGet·doPost는 화면에 보여 주는 Apps Script 예시 글.map(([k]) => k);
  if (dup.length) { bad++; console.log(`✗ ${f} 같은 이름 함수가 여러 번 정의됨: ${dup.join(", ")}`); }
}
// 2-1) 따로 둔 엔진 파일 문법 (hx-engine.js: 한글 엔진)
for (const f of ["hx-engine.js"]) { try { new Function(readFileSync(f, "utf8")); } catch (e) { if (e.code !== "ENOENT") { bad++; console.log(`✗ ${f}: ${e.message}`); } } }
// 3) 큰 파일이 한꺼번에 크게 줄었는지 (잘못된 일괄 치환으로 코드가 통째로 지워지는 사고 방지, 2026-12-06 index.html 47만 자 삭제 사고)
try {
  const { execSync } = await import("node:child_process");
  for (const f of ["index.html", "student.html"]) {
    let prev = 0; try { prev = Buffer.byteLength(execSync(`git show HEAD:${f}`, { encoding: "utf8", maxBuffer: 64 << 20 })); } catch { continue; }
    const now = Buffer.byteLength(readFileSync(f, "utf8"));
    if (prev && now < prev * 0.97 && !process.env.ALLOW_SHRINK) { bad++; console.log(`✗ ${f} 크기가 ${prev} → ${now} 바이트로 ${Math.round((1 - now / prev) * 100)}% 줄었음 — 의도한 게 맞으면 ALLOW_SHRINK=1 로 다시`); }
  }
} catch {}
console.log(bad ? `\n문제 ${bad}건 — 고친 뒤 올리세요.` : "✓ 문법·중복 함수 검사 통과");
process.exit(bad ? 1 : 0);
