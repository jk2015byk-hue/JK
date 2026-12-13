#!/usr/bin/env python3
"""ChemTech Support 빌드: inline <script>/<style>의 SHA-256 해시를 CSP에 주입하고 정합성을 검사한다."""
import base64, hashlib, re, sys, pathlib

root = pathlib.Path(__file__).resolve().parent
html_path = root / "index.html"
html = html_path.read_text(encoding="utf-8")

def digest(s: str) -> str:
    return "sha256-" + base64.b64encode(hashlib.sha256(s.encode("utf-8")).digest()).decode("ascii")

scripts = re.findall(r"<script>(.*?)</script>", html, re.S)
styles = re.findall(r"<style>(.*?)</style>", html.split("</head>")[0], re.S)
if len(scripts) != 1:
    sys.exit(f"inline <script> must be exactly 1, found {len(scripts)}")
if len(styles) != 1:
    sys.exit(f"inline <style> must be exactly 1, found {len(styles)}")

s_hash = digest(scripts[0])
c_hash = digest(styles[0])

csp_old = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]*)">', html)
if not csp_old:
    sys.exit("CSP meta not found")
csp = csp_old.group(1)

csp = re.sub(r"script-src 'sha256-[^']*'", f"script-src '{s_hash}'", csp)
csp = re.sub(r"style-src 'sha256-[^']*'", f"style-src '{c_hash}'", csp)
csp = re.sub(r"script-src 'nonce-[^']*'", f"script-src '{s_hash}'", csp)

html_new = html[:csp_old.start(1)] + csp + html[csp_old.end(1):]

# 정합성 재검증
h2 = html_new
s2 = re.findall(r"<script>(.*?)</script>", h2, re.S)[0]
c2 = re.findall(r"<style>(.*?)</style>", h2.split("</head>")[0], re.S)[0]
assert f"script-src '{digest(s2)}'" in h2, "script hash mismatch"
assert f"style-src '{digest(c2)}'" in h2, "style hash mismatch"

html_path.write_text(html_new, encoding="utf-8")
print("script:", s_hash)
print("style :", c_hash)
print("size  :", len(html_new), "bytes")
