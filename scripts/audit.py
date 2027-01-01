"""Pre-push security, BOM, PII, and JS syntax audit for Asmin Lingerie App."""
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEXT_EXTS = {'.html', '.js', '.ts', '.sql', '.md', '.yml', '.yaml', '.webmanifest', '.json', '.py', '.ps1'}
SKIP_DIRS = {'.git', 'local-private', '__pycache__', 'node_modules', 'test-results', 'playwright-report', 'lighthouse-report'}

UNSAFE_SINK_PATTERNS = [
    r'\.innerHTML\b',
    r'\.outerHTML\b',
    r'\binsertAdjacentHTML\b',
    r'\bdocument\.write\b',
    r'\beval\(',
]

BRAND_REGRESSION_FILES = {
    'index.html',
    'vitrin.html',
    'sw.js',
    'manifest.webmanifest',
    os.path.join('supabase', 'functions', 'gemini-studio', 'index.ts'),
}

BRAND_REGRESSION_PATTERNS = [
    (r'#6[bB]1[dD]3[aA]', 'RETIRED_BURGUNDY_HEX'),
    (r'107\s*,\s*29\s*,\s*58', 'RETIRED_BURGUNDY_RGB'),
    (r'asmin_logo_(?:koyu|acik)', 'RETIRED_LOGO_ASSET'),
]

SECRET_PATTERNS = [
    (r'AIza[0-9A-Za-z\-_]{30,}', 'GOOGLE_API_KEY'),
    (r'sb_secret_[0-9A-Za-z\-_]+', 'SUPABASE_SECRET_KEY'),
    (r'hooks\.zapier\.com/hooks/catch/\d+/[A-Za-z0-9]+', 'ZAPIER_WEBHOOK_URL'),
    (r'1u_WjNo3xiZQZ84QEJTOXHb-yNMOXVYgiBKYtZBh_k1k', 'GOOGLE_SHEET_ID'),
    (r'Asmin-7M6VNMcL|Ortak-x9SBawHa', 'HARDCODED_PASSWORD'),
    (r'0554\s*\d{3}|Mine\s+Uay|Kurbuzol|Gurbuz\s+Ol', 'PII_LEAK'),
]


def main() -> int:
    errors = []

    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in sorted(filenames):
            ext = os.path.splitext(fn)[1].lower()
            if ext not in TEXT_EXTS and fn not in ('.gitignore', '.nojekyll'):
                continue
            path = os.path.join(dirpath, fn)
            rel = os.path.relpath(path, ROOT)
            raw = open(path, 'rb').read()
            if raw.startswith(b'\xef\xbb\xbf'):
                errors.append(f'BOM found in {rel}')
            txt = raw.decode('utf-8')

            if rel != os.path.join('scripts', 'audit.py'):
                for pat, label in SECRET_PATTERNS:
                    if re.search(pat, txt, re.I):
                        errors.append(f'SECRET/PII ({label}) in {rel}')

            if ext in ('.html', '.js', '.ts'):
                for idx, line in enumerate(txt.splitlines(), 1):
                    s = line.strip()
                    if s.startswith('//') or s.startswith('/*') or s.startswith('*'):
                        continue
                    for pat in UNSAFE_SINK_PATTERNS:
                        if re.search(pat, line):
                            errors.append(f'UNSAFE_SINK in {rel}:{idx}')

            if rel in BRAND_REGRESSION_FILES:
                for idx, line in enumerate(txt.splitlines(), 1):
                    for pat, label in BRAND_REGRESSION_PATTERNS:
                        if re.search(pat, line):
                            errors.append(f'BRAND_REGRESSION ({label}) in {rel}:{idx}')

    for fn in ('index.html', 'vitrin.html'):
        txt = open(os.path.join(ROOT, fn), 'r', encoding='utf-8').read()
        for i, sc in enumerate(re.findall(r'<script(?![^>]*src=)[^>]*>(.*?)</script>', txt, re.S)):
            with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as tf:
                tf.write(sc)
                tp = tf.name
            r = subprocess.run(['node', '--check', tp], capture_output=True, text=True)
            os.unlink(tp)
            if r.returncode != 0:
                errors.append(f'JS_SYNTAX_ERROR in {fn} script#{i}: {r.stderr[:250]}')
            else:
                print(f'JS_OK: {fn} script#{i}')

    sw_path = os.path.join(ROOT, 'sw.js')
    r = subprocess.run(['node', '--check', sw_path], capture_output=True, text=True)
    if r.returncode != 0:
        errors.append(f'JS_SYNTAX_ERROR in sw.js: {r.stderr[:250]}')
    else:
        print('JS_OK: sw.js')

    gi = subprocess.run(['git', '-C', ROOT, 'check-ignore', 'local-private/'], capture_output=True, text=True)
    if gi.returncode != 0:
        errors.append('local-private/ is NOT ignored by .gitignore')
    else:
        print('GITIGNORE_OK: local-private/')

    if errors:
        print('AUDIT_FAILED:')
        for e in errors:
            print('  -', e)
        return 1

    print('AUDIT_OK: 0 errors')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
