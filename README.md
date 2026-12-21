# Fragilia – mappa delle strutture private in Campania

Mappa ed elenco consultabile delle 733 strutture sociali a gestione privata per anziani,
disabili adulti e salute mentale autorizzate o accreditate dagli Ambiti territoriali
della Regione Campania (dati al 28/02/2026).

## Cosa c'è

| Percorso | Contenuto |
| --- | --- |
| `index.html`, `app.js`, `style.css` | La pagina: ricerca istantanea con suggerimenti, filtri, mappa interattiva |
| `collab.js` | Note, stati e appuntamenti condivisi tra le persone abilitate (Supabase): accesso con link via email, aggiornamenti in tempo reale, link a Google Calendar e file `.ics` |
| `supabase/schema.sql` | Tabelle e regole di accesso da eseguire una volta in Supabase; la lista `membri` decide chi può leggere e scrivere |
| `note-legali.html` | Note legali e privacy (bozza da completare e far verificare) |
| `strutture.json` | Le 733 strutture con coordinate sulla mappa |
| `campania.json` | Confini di comuni e province, già proiettati |
| `vendor/` | [GSAP](https://gsap.com) 3.15.1 con i plugin Flip e DrawSVG, per le animazioni (licenza GreenSock, gratuita), ospitato qui come il carattere |
| `fonts/` | Carattere Inter (SIL Open Font License), ospitato qui per non chiamare Google |
| `dati/strutture_campania.xlsx` | Lo stesso elenco in foglio di calcolo, con riepilogo e note |
| `dati/fonti/` | I PDF originali pubblicati dalla Regione e l'elenco delle RSA private accreditate (`Strutture-Private-Accreditate.csv`) |
| `scripts/sanitarie.js`, `scripts/dirette.js` | Aggiungono a `strutture.json` le RSA accreditate (rete sanitaria) e le strutture a gestione diretta di titolari privati; si possono rieseguire |
| `scripts/versione.py` | Aggiorna la versione dei file nelle pagine, da eseguire prima di pubblicare |

## Fonti

- Regione Campania, [Servizi residenziali e semi-residenziali](https://www.regione.campania.it/aree-tematiche/politiche-sociali/servizi-residenziali-semi-residenziali):
  elenchi SIS dei servizi autorizzati/accreditati dagli Ambiti territoriali, dati al 28/02/2026.
- Confini comunali: [openpolis/geojson-italy](https://github.com/openpolis/geojson-italy).

Sulla mappa ogni struttura è collocata nel proprio comune, non all'indirizzo esatto.

## Pubblicazione

Il sito è statico: GitHub Pages lo serve direttamente dalla radice del branch `main`
(Settings → Pages → Deploy from a branch → `main` / root).
Per provarlo in locale serve un piccolo server, perché il browser non carica i file
`.json` aperti con doppio clic: `python3 -m http.server` nella cartella, poi
`http://localhost:8000`.
