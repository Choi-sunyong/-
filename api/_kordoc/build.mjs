// kordoc 을 파일 하나로 묶음 (api/_kordoc/README.md 참고). PDF 용 hayro-pdf.wasm 도 묶음 안에 넣음
import * as esbuild from 'esbuild'; import fs from 'fs'; import path from 'path';
const KD = path.dirname(fs.realpathSync('node_modules/kordoc/package.json'));
const fix = { name: 'kdfix', setup(b) {
  b.onLoad({ filter: /kordoc[\/\\]dist[\/\\].*\.js$/ }, async a => {
    let s = await fs.promises.readFile(a.path, 'utf8');
    s = s.replace(/\brequire\d+\("cfb"\)/g, 'require("cfb")'); // createRequire 로 부르는 cfb 도 묶음에 넣음
    s = s.replace('const url = new URL("./hayro-pdf.wasm", import.meta.url);', 'return (await import("kd-hayro-wasm")).default;');
    return { contents: s, loader: 'js' };
  });
  b.onResolve({ filter: /^kd-hayro-wasm$/ }, () => ({ path: 'kd-hayro-wasm', namespace: 'kdwasm' }));
  b.onLoad({ filter: /.*/, namespace: 'kdwasm' }, () => ({ contents: `export default Buffer.from(${JSON.stringify(fs.readFileSync(path.join(KD, 'dist/hayro-pdf.wasm')).toString('base64'))},'base64');`, loader: 'js' }));
} };
await esbuild.build({ entryPoints: ['entry.mjs'], bundle: true, platform: 'node', format: 'esm', target: 'node20', outfile: 'kordoc.bundle.mjs', minify: true, legalComments: 'eof',
  external: ['onnxruntime-node', 'sharp', '@hyzyla/pdfium', 'zxing-wasm', '@huggingface/tokenizers', '@rhwp/core', 'puppeteer-core', 'libheif-js'],
  banner: { js: "import{createRequire as __kdcr}from'module';const require=__kdcr(import.meta.url);" }, plugins: [fix], logLevel: 'warning' });
