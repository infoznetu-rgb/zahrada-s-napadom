"""Attach the same lightweight enhancement to static and CMS article pages."""
from pathlib import Path
import re

script = '<script src="/article-motion.js?v=2" defer></script>'
sections = {"blog", "napady", "dielna-s-napadom", "recepty"}
for path in Path(".").rglob("*.html"):
    parts = path.parts[1:] if path.parts[0] == "cs" else path.parts
    detail = len(parts) >= 3 and parts[0] in sections and parts[-1] == "index.html"
    if any(part.startswith(".") or part == "admin" for part in path.parts):
        continue
    article = detail or parts == ("prispevok.html",)
    html = path.read_text(encoding="utf-8")
    site_script = '<script src="/site-motion.js?v=1" defer></script>'
    tags = site_script + (script if article and script not in html else '')
    if site_script in html or '<body' not in html.lower():
        continue
    updated, count = re.subn(r"</head\s*>", tags + "</head>", html, count=1, flags=re.I)
    if not count:
        updated = html.replace("</body>", tags + "</body>", 1)
    if updated == html:
        updated = html + "\n" + tags
    path.write_text(updated, encoding="utf-8")
