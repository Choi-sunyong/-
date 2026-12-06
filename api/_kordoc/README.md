# kordoc 묶음 (api/kordoc.js 전용)

kordoc 4.25.43 (MIT, github.com/chrisryugj/kordoc) 을 파일 하나로 묶은 것.
저장소 맨 위에 package.json 을 두면 Vercel 배포가 실패해서(2026-12-06 확인) 설치 대신 묶음을 둠.

- kordoc.bundle.mjs : parse / convertToHwpx / placeSealHwpx 만 내보냄 (선택 기능 OCR·sharp 등 제외, PDF 용 hayro-pdf.wasm 은 묶음 안에 들어 있음)
- LICENSE, NOTICE, THIRD_PARTY : kordoc 라이선스

다시 만들기 (저장소 밖 임시 폴더에서):
  npm i kordoc@버전 esbuild@0.24.0 --omit=peer
  entry.mjs, build.mjs 를 복사해 node build.mjs → 나온 kordoc.bundle.mjs 를 여기로
