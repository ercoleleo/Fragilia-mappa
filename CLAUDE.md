# Note per Claude

Sito statico (GitHub Pages da `main`, nessuna build). Lavoro sul ramo `animazioni`, poi fast-forward di `main`.
Prima di pubblicare modifiche a CSS/JS/immagini: `python scripts/versione.py`.

## File da non leggere per intero
`.claude/settings.json` blocca la lettura di librerie (`vendor/`), caratteri, PDF, xlsx e dei grandi JSON di dati.
Per i dati usa script brevi con `node -e`, non la lettura del file.

`strutture.json`: array di oggetti, un oggetto per struttura.
- `n` nome · `t` tipologia · `a` area (Anziani | Anziani e disabili non autosufficienti | Disabili adulti | Salute mentale)
- `f` Residenziale | Diurno · `c` Accreditata | Solo autorizzata | Non indicato
- `m` comune · `p` provincia (sigla) · `k` posti
- `g` gestore · `gj` forma giuridica · `tel` `em` `pec` `ind` `cap` `iva` `dp` (data provvedimento)
- `amb` Ambito sociale (o "ASL xx · distretto" per le RSA) · `sis` codice univoco, chiave per note e appuntamenti su Supabase
- `x` `y` coordinate sulla mappa SVG (1000 × 979)
- `L`: assente = elenchi sociali regionali; "d" = gestione diretta di un titolare privato (`scripts/dirette.js`); "s" = RSA della rete sanitaria (`scripts/sanitarie.js`)

`campania.json`: `{w, h, comuni[] (path SVG), cn[] (nomi, stesso ordine), prov, lab, clab}`.
