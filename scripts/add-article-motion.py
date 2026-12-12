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
    if article and 'id="kontakt-k-clanku"' not in html:
        # Keep the contact inside the CMS article so loading and error screens stay clean.
        if parts == ("prispevok.html",):
            end = html.find("</article>", html.find('id="post-content"'))
        else:
            end = html.rfind("</main>")
        if end >= 0:
            label = "Napsat autorovi" if path.parts[0] == "cs" else "Napísať autorovi"
            contact = (
                '<aside id="kontakt-k-clanku" style="box-sizing:border-box;max-width:70ch;'
                'margin:2rem auto;padding:1rem 1.25rem;border-inline-start:3px solid #487357;'
                'background:#f1f5ee;color:#183c32;border-radius:8px">'
                f'<strong>{label}</strong><br>'
                '<a style="color:#16533c;overflow-wrap:anywhere;display:inline-block;padding:.4rem 0" '
                'href="mailto:kamgardensk@gmail.com">kamgardensk@gmail.com</a></aside>'
            )
            html = html[:end] + contact + html[end:]
    site_script = '<script src="/site-motion.js?v=1" defer></script>'
    tags = site_script + (script if article and script not in html else '')
    if site_script in html or '<body' not in html.lower():
        if html != path.read_text(encoding="utf-8"):
            path.write_text(html, encoding="utf-8")
        continue
    updated, count = re.subn(r"</head\s*>", tags + "</head>", html, count=1, flags=re.I)
    if not count:
        updated = html.replace("</body>", tags + "</body>", 1)
    if updated == html:
        updated = html + "\n" + tags
    path.write_text(updated, encoding="utf-8")
