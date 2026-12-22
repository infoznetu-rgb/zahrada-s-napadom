"""Export only reviewed pages. Run from repository root with a fresh public/."""
from html import escape
from pathlib import Path
from shutil import copyfile
from urllib.parse import urljoin, urlsplit, unquote
from xml.etree import ElementTree as ET

from bs4 import BeautifulSoup

OUT = Path('public')
OUT.mkdir()
HOST = 'https://zahradasnapadom.sk'
SHOP = '/dielna-s-napadom/'
GALLERY = '/fotogaleria/'
ABOUT = '/o-projekte.html'
LEGAL = '/ochrana-sukromia.html'
BLOG = '/blog.html'
PROJECTS = [SHOP + slug + '/' for slug in (
    'kovana-zahradna-hojdacka', 'kovove-opory-pre-rastliny',
    'opory-pre-hortenzie-a-pivonie'
)] + ['/napady/terasova-hojdacia-lavicka/']
NAV = """
<div class="zn-nav" role="navigation" aria-label="Hlavná navigácia">
<a href="/"><img src="/brand-mark.svg" width="38" height="38" alt=""> Záhrada s nápadom</a>
<a href="/dielna-s-napadom/">Vlastná výroba</a>
<a href="/fotogaleria/">Fotogaléria</a>
<a href="/blog.html">Články</a>
<a href="/#kontakt">Kontakt</a></div>"""
FOOT = """
<div class="zn-foot" id="kontakt"><strong>Jozef Kameník</strong>
<a href="mailto:kamgardensk@gmail.com">kamgardensk@gmail.com</a>
<a href="/o-projekte.html">O projekte</a>
<a href="/ochrana-sukromia.html">Ochrana súkromia</a></div>"""
CSS = """
.zn-nav,.zn-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;
gap:12px 24px;padding:20px 4%;background:#faf8ef;color:#194832;font:600 16px/1.5 system-ui}
.zn-nav a,.zn-foot a{display:flex;align-items:center;gap:8px;color:inherit;text-decoration:none}
.zn-nav a:first-child{font-size:20px;margin-right:4vw}
.zn-nav a:hover,.zn-foot a:hover{text-decoration:underline}
.zn-foot{margin-top:48px}
.zn-wrap{width:min(1120px,90%);margin:40px auto;font:18px/1.6 system-ui;color:#203e30}
.zn-wrap h1{font: bold clamp(32px,5vw,62px)/1.12 Georgia,serif}
.zn-wrap h2{margin-top:2em}
.zn-wrap a{color:#205337}
.zn-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:22px}
.zn-list a{font-weight:bold;line-height:1.35;text-decoration:none}
.zn-list a:hover{text-decoration:underline}
.zn-list img{width:100%;aspect-ratio:3/2;object-fit:cover;border-radius:14px;display:block;margin-bottom:12px}
@media(max-width:650px){.zn-nav a:first-child{width:100%;justify-content:center;margin:0}.zn-nav{gap:10px 15px;font-size:14px}}
"""


def parse(html):
    return BeautifulSoup(html, 'html.parser')


def filename(route):
    return route[1:] + ('index.html' if route.endswith('/') else '')


def write(name, data):
    dest = OUT / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(data)


def asset(url, route='/'):
    target = urlsplit(urljoin(HOST + route, url))
    if target.netloc != urlsplit(HOST).netloc:
        return
    name = unquote(target.path.lstrip('/'))
    if '..' in Path(name).parts or Path(name).suffix.lower() not in {
        '.jpg', '.jpeg', '.svg', '.png', '.avif', '.webp', '.css', '.ico'
    }:
        raise ValueError((route, url))
    dest = OUT / name
    dest.parent.mkdir(parents=True, exist_ok=True)
    copyfile(name, dest)


def page(title, content):
    return parse(f'''<!doctype html><html lang="sk"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>{title} | Záhrada s nápadom</title><link rel="icon" href="/favicon.svg">
    <style>body{{margin:0;background:#fffef9}}</style></head>
    <body><main class="zn-wrap">{content}</main></body></html>''')


groups = {}
for line in Path('scripts/verejne-clanky.txt').read_text().splitlines():
    if line.startswith('# '):
        group = groups[line[2:]] = []
    elif line:
        group.append('/blog/' + line + '/')
articles = sum(groups.values(), [])
pages = {r: parse(Path(filename(r)).read_text()) for r in
         [SHOP, GALLERY, ABOUT, LEGAL, *PROJECTS, *articles]}


def cards(routes):
    result = '<div class="zn-list">'
    for route in routes:
        main = pages[route].main
        src = escape(urljoin(route, main.img['src']))
        title = escape(main.h1.get_text(' ', strip=True))
        result += f'<a href="{route}"><img loading="lazy" src="{src}" alt="">{title}</a>'
    return result + '</div>'


pages['/'] = page('Výrobky z dreva a kovu', '''
<h1>Z mojej dielne do záhrady</h1>
<p>Volám sa Jozef Kameník. Vyrábam záhradné hojdačky, lavičky a oceľové opory.
Pri každom projekte ukazujem, z čoho vznikol a ako vyzerá v záhrade.</p>
<div id="projekty">''' + cards(PROJECTS) + '''</div>
<p><a href="/fotogaleria/">Pozrieť všetky fotografie z dielne →</a></p>
<h2>Praktické články</h2>''' + cards([routes[0] for routes in groups.values()]) +
    '<p><a href="/blog.html">Všetky články →</a></p>')
adsense = parse(Path('index.html').read_text()).select_one('meta[name=google-adsense-account]')
if adsense:
    pages['/'].head.append(adsense)
pages[BLOG] = page('Články', '<h1>Články zo záhrady a dielne</h1>' +
                   ''.join(f'<h2>{name}</h2>' + cards(routes) for name, routes in groups.items()))
pages['/404.html'] = page('Stránka sa nenašla', '<h1>Stránka sa nenašla</h1><a href="/">Prejsť na úvod</a>')

shop = pages[SHOP]
shop.select_one('.dielna-album').replace_with(parse('''<section class="container">
<h1>Moja dielňa</h1><p><a href="/fotogaleria/">Fotogaléria všetkých realizácií →</a></p></section>'''))
about = pages[ABOUT]
about.select_one('meta[name=description]')['content'] = 'Jozef Kameník, jeho vlastné výrobky zo záhrady a dielne a kontakt na autora.'
pages[LEGAL].select_one('meta[name=description]')['content'] = 'Ochrana osobných údajov a kontaktné údaje prevádzkovateľa webu Záhrada s nápadom.'
for heading in about.select('h2'):
    if heading.text.strip() in ('Čo tu nájdeš', 'Komunita a bazár'):
        heading.find_next_sibling('p').decompose()
        heading.decompose()
pages[LEGAL].h1.insert_after(parse('''<p><strong>Aktuálna verzia webu</strong>
Zverejňujem vlastné projekty, fotografie a články. Kontakt je možný e-mailom.
Bazár, účty, komunitné formuláre, počítadlo a reklamy sú pozastavené.
Nižšie uvedené informácie o týchto funkciách sa týkajú predchádzajúceho spracúvania
alebo ich prípadného obnovenia.</p>'''))

for route, doc in pages.items():
    for tag in doc.select('header.site-header, footer, .project-contact-box, .related-links, '
                          '.workshop-next, #dynamic-workshop-projects, .opory-interest-jump, '
                          'link[rel=alternate], link[rel=manifest], link[rel=canonical], '
                          'meta[name=robots], meta[property="og:url"]'):
        tag.decompose()
    if route == GALLERY:
        doc.header.decompose()
    if doc.select_one('.opory-interest'):
        doc.select_one('.opory-interest').replace_with(parse(
            '<p class="container" id="nezavazny-zaujem">Záujem o opory? '
            '<a href="mailto:kamgardensk@gmail.com">Napíšte mi e-mail.</a></p>'))
    for image in doc.select('img[src=""]'):
        del image['src']
    for node in doc.find_all(string=lambda v: v and 'cez kontaktný formulár' in v):
        node.replace_with(node.replace('cez kontaktný formulár', 'e-mailom'))
    if route in articles:
        for heading in doc.select('h2'):
            if heading.text.strip().startswith('Súvisiace'):
                sibling = heading.find_next_sibling()
                if sibling and sibling.name == 'p' and sibling.a:
                    sibling.decompose()
                heading.decompose()
        for link in doc.select('a[href="/kalkulacka-lazury.html"]'):
            link.parent.decompose()
        for link in doc.select('a[href="/blog/pravy-uhol-metoda-3-4-5/"]'):
            link.unwrap()
        for link in doc.select('a[href="/blog/co-s-opadanym-listim/"]'):
            link.parent.string = 'Suché zdravé lístie môžeš využiť aj na listovku.'
    for script in doc.select('script'):
        if route == GALLERY and not script.get('src'):
            continue
        if route == GALLERY and script.get('src') == 'galeria.js':
            script.string = Path('fotogaleria/galeria.js').read_text().split('async function loadProjects')[0]
            del script['src']
        elif 'const btn=e.target.closest(".gallery-open")' not in script.text:
            script.decompose()
    if route == SHOP:
        for tag in doc.select('dialog'):
            tag.decompose()
    doc.main.insert_before(parse(NAV))
    doc.main.insert_after(parse(FOOT))
    doc.title.insert_after(parse(f'<style>{CSS}</style><link rel="canonical" href="{HOST}{route}">'))
    for tag in doc.select('[onerror]'):
        del tag['onerror']
    for tag in doc.select('a[href]'):
        url = urlsplit(urljoin(HOST + route, tag['href']))
        if url.netloc == urlsplit(HOST).netloc and url.path not in pages:
            if url.path.endswith(('.webp', '.jpg', '.jpeg', '.png')):
                asset(tag['href'], route)
            else:
                raise ValueError((route, tag['href']))
    for tag in doc.select('img[src]:not([src=""]),link[rel=stylesheet],link[rel=icon],meta[property="og:image"],meta[name="twitter:image"]'):
        asset(tag.get('src') or tag.get('href') or tag['content'], route)
    write(filename(route), str(doc))

for name in ['CNAME', 'robots.txt', 'ads.txt', '2bfa5ccde4a6649e558bc73b00b03636.txt']:
    copyfile(name, OUT / name)
for name in ['assets/hero-modelka.webp', 'assets/blog/12-listovka.webp']:
    asset(name)
write('sw.js', """self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (/^zahrada-(static|runtime)-v/.test(key)) await caches.delete(key);
  }
  await self.registration.unregister();
})()));""")
sitemap = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
for route in sorted(pages.keys() - {'/404.html'}):
    ET.SubElement(ET.SubElement(sitemap, 'url'), 'loc').text = HOST + route
ET.indent(sitemap)
write('sitemap.xml', ET.tostring(sitemap, encoding='unicode'))
rss = ET.Element('rss', version='2.0')
channel = ET.SubElement(rss, 'channel')
ET.SubElement(channel, 'title').text = 'Záhrada s nápadom'
ET.SubElement(channel, 'link').text = HOST + '/'
ET.SubElement(channel, 'description').text = 'Vlastná výroba a praktické články'
for route in PROJECTS + articles:
    item = ET.SubElement(channel, 'item')
    ET.SubElement(item, 'title').text = pages[route].h1.get_text(' ', strip=True)
    ET.SubElement(item, 'link').text = ET.SubElement(item, 'guid').text = HOST + route
ET.indent(rss)
write('rss.xml', ET.tostring(rss, encoding='unicode'))
print(len(sitemap), 'public URLs')

# Verify the artifact, including fragments and the absence of dynamic publishers.
expected = {filename(r) for r in pages}
actual = {str(f.relative_to(OUT)) for f in OUT.rglob('*.html')}
assert actual == expected
assert len(set(articles)) == len(articles)
assert {n.text for n in ET.parse(OUT / 'sitemap.xml').iterfind('.//{*}loc')} == {
    HOST + r for r in pages if r != '/404.html'
}
assert {n.text for n in ET.parse(OUT / 'rss.xml').iterfind('.//item/link')} == {
    HOST + r for r in PROJECTS + articles
}
for route in pages:
    result = parse((OUT / filename(route)).read_text())
    assert result.select_one('link[rel=canonical]')['href'] == HOST + route
    assert len(result.select('h1')) == 1 and result.select_one('#kontakt'), route
    assert not result.select('script[src], iframe, form:not([method=dialog])'), route
    for script in result.select('script'):
        assert 'fetch(' not in script.text and 'supabase' not in script.text
    for anchor in result.select('a[href]'):
        target = urlsplit(urljoin(HOST + route, anchor['href']))
        if target.hostname == urlsplit(HOST).hostname and target.fragment:
            assert pages[target.path].find(id=target.fragment), (route, target.fragment)

# Keep existing bookmarks for the gallery and the handmade swing.
for alias, target in {'galeria.html': GALLERY, 'projekty/hojdacia-lavicka.html': PROJECTS[-1]}.items():
    assert target in pages
    write(alias, f'''<!doctype html><html lang="sk"><meta charset="utf-8">
    <meta name="robots" content="noindex,follow"><link rel="canonical" href="{HOST}{target}">
    <meta http-equiv="refresh" content="0;url={target}"><title>Presmerovanie</title>
    <a href="{target}">Pokračovať na stránku</a></html>''')
