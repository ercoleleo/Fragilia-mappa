"""Aggiorna ?v=... sui file del sito nelle pagine HTML, così dopo ogni pubblicazione
i browser scaricano subito i file nuovi invece di usare quelli vecchi in memoria.
Uso: python scripts/versione.py  (prima di ogni commit che cambia CSS, JS o immagini)"""
import re, time, pathlib
v = time.strftime("%Y%m%d%H%M")
root = pathlib.Path(__file__).resolve().parent.parent
pat = re.compile(r'((?:href|src)="(?!https?:|#|mailto:|tel:)[^"?#]+\.(?:css|js|svg|json))(?:\?v=\d+)?"')
for page in root.glob("*.html"):
    s = page.read_text(encoding="utf-8")
    n = pat.sub(lambda m: f'{m.group(1)}?v={v}"', s)
    if n != s:
        page.write_text(n, encoding="utf-8"); print(page.name, "->", v)
