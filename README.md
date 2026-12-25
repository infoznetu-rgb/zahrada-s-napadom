# Záhrada s nápadom

GitHub Pages nasadzuje iba priečinok `public/` vytvorený zo schváleného výberu.
Pôvodné stránky v koreňovom priečinku a podpriečinkoch slúžia ako zdroje a archív.
Nezverejňujte celý repozitár. Archív nie je súkromné úložisko.
Pôvodný stav zachováva aj vetva `backup/pred-adsense-minimum-20261215`.

## Publikovanie

Články vyberá zoznam `scripts/verejne-clanky.txt`. Projekty a stále stránky určuje
`scripts/public-site.py`. Pridanie súboru alebo záznamu do databázy samo o sebe
nič nezverejní. Staršie postupy pre RSS a obrázky sú odložené v `archive/`.
Nasadenie po zmene vetvy main vytvorí sitemapu aj RSS z rovnakého výberu.

V čistom pracovnom priečinku s Pythonom 3.11 alebo novším spustite

```sh
python3 -m pip install beautifulsoup4==4.13.5
python3 scripts/public-site.py
python3 -m http.server --directory public
```

Pred ďalším zostavením presuňte predošlý priečinok public mimo projektu.
Pri zmene výberu aktualizujte aj referenčné kópie súborov sitemap.xml a rss.xml
v koreni z výstupu v public. Kontroly pri zostavení preveria stránky, odkazy,
lokálne obrázky, navigáciu, sitemapu, RSS, meta popisy, JSON-LD a zhodu účtu s ads.txt.

Doplnenia návodov sú v scripts/prakticke-rady.json podľa názvu adresára článku.
Článok o búrke má samostatný obsah v scripts/po-burke.html a informácie o
súkromí sú v scripts/sukromie.html. Súbor scripts/fotografie.json mapuje staršie
odkazy na schválené lokálne kópie z assets/dielna. Zostavenie nesťahuje obsah
z databázy. Pri plánovanej zmene počtu stránok upravte aj kontrolu počtu v skripte.


## Administrácia

Pri zostavení sa po verejných kontrolách pridá samostatná administračná aplikácia
na `/admin/`. Je mimo sitemap a verejnej navigácie, má vlastný manifest a
používa pôvodné Supabase prihlásenie a rolu správcu. Neprenáša sa celý archív.
Aktuálny katalóg verejných článkov sa vytvára zo skontrolovaných stránok.
Databázové koncepty a galéria sa nezobrazujú automaticky na verejnom webe;
počas kontroly AdSense je priame publikovanie pozastavené.
Nahrané médiá v pôvodnom verejnom buckete nie sú súkromné.
