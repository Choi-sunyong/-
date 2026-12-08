# api/gosu.py
# 한글 고수(hangeul-gosu, MIT — github.com/yoorrard/hangeul-gosu, api/_gosu 에 묶음으로 둠)로 디자인된 한글 문서(hwpx)를 만듦.
#  - op 'build' : JSON 문서 설계서(spec) → hwpx (base64)
#  - op 'parts' : AI에게 줄 부품 목록·설계서 설명
# 선생님 로그인 토큰이 있어야 함. 파일은 저장하지 않고 바로 돌려줌.
from http.server import BaseHTTPRequestHandler
import json, os, sys, base64, tempfile, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '_gosu')
sys.path.insert(0, os.path.join(ROOT, 'engine'))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
SUPABASE_URL = 'https://uxycuvpzsyfvsbwnrexv.supabase.co'
MAX_BODY = 4 * 1024 * 1024


def teacher(tok):
    key = os.environ.get('SUPABASE_SERVICE_KEY', '')
    if not tok or not key:
        return False
    try:
        req = urllib.request.Request(SUPABASE_URL + '/auth/v1/user', headers={'apikey': key, 'Authorization': 'Bearer ' + tok})
        with urllib.request.urlopen(req, timeout=10) as r:
            return bool(json.loads(r.read().decode('utf8')).get('id'))
    except Exception:
        return False


class handler(BaseHTTPRequestHandler):
    def _send(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode('utf8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_POST(self):
        tok = (self.headers.get('Authorization') or '').replace('Bearer ', '').strip()
        if not teacher(tok):
            return self._send(401, {'error': '로그인이 필요해요.'})
        n = int(self.headers.get('Content-Length') or 0)
        if n > MAX_BODY:
            return self._send(413, {'error': '요청이 너무 커요.'})
        try:
            body = json.loads(self.rfile.read(n).decode('utf8') or '{}')
        except Exception:
            return self._send(400, {'error': '요청을 읽지 못했어요.'})
        op = body.get('op')
        try:
            if op == 'parts':
                with open(os.path.join(ROOT, 'parts.md'), encoding='utf8') as f:
                    parts = f.read()
                with open(os.path.join(ROOT, 'spec.md'), encoding='utf8') as f:
                    spec = f.read()
                with open(os.path.join(ROOT, 'report-example.json'), encoding='utf8') as f:
                    example = f.read()
                samples = {}
                for k in ('plan', 'report', 'letter', 'news', 'memo'):
                    with open(os.path.join(ROOT, 'samples', 'make_%s.py' % k), encoding='utf8') as f:
                        samples[k] = f.read()
                return self._send(200, {'parts': parts, 'spec': spec, 'example': example, 'samples': samples})
            if op == 'build':
                spec = body.get('spec')
                if isinstance(spec, str):
                    spec = json.loads(spec)
                if not isinstance(spec, dict) or not isinstance(spec.get('blocks'), list):
                    return self._send(400, {'error': '설계서(blocks)가 없어요.'})
                spec.pop('images', None)      # 서버에는 그림 폴더가 없음 → 그림 자리는 대신할 그림으로
                import build as B
                d = tempfile.mkdtemp(prefix='gosu-')
                out = os.path.join(d, 'out.hwpx')
                B.build(spec, out, base=d)
                with open(out, 'rb') as f:
                    data = f.read()
                return self._send(200, {'b64': base64.b64encode(data).decode('ascii')})
            return self._send(400, {'error': '알 수 없는 요청이에요.'})
        except Exception as e:
            return self._send(500, {'error': (type(e).__name__ + ': ' + str(e))[:600]})
