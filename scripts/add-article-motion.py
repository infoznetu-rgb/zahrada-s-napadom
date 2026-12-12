"""Attach the same lightweight enhancement to static and CMS article pages."""
from pathlib import Path
import re

script = '<script src="/article-motion.js?v=2" defer></script>'
sections = {"blog", "napady", "dielna-s-napadom", "recepty"}
for path in Path(".").rglob("*.html"):
    parts = path.parts[1:] if path.parts[0] == "cs" else path.parts
    detail = len(parts) >= 3 and parts[0] in sections and parts[-1] == "index.html"
    if not detail and parts != ("prispevok.html",):
        continue
    html = path.read_text(encoding="utf-8")
    if script in html:
        continue
    updated, count = re.subn(r"</head\s*>", script + "</head>", html, count=1, flags=re.I)
    if not count:
        updated = html.replace("</body>", script + "</body>", 1)
    if updated == html:
        updated = html + "\n" + script
    path.write_text(updated, encoding="utf-8")
