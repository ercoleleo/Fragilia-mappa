# Note e appuntamenti condivisi — design

## Why
Two people (the owner and Nicola) are working through the 733 facilities by phone and visits.
They want the site to be their shared tracker: notes on each facility, a status, and appointments
that land in Google Calendar. Nicola also needs a link to the site.

## Goals
- Notes per facility: dated entries with author ("ho chiamato, visita fissata per domani").
- A status per facility, shared: Da contattare · Contattata · Visita fissata · Scartata.
- Appointments (chiamata / visita / promemoria, date, time, duration, note) per facility,
  shared, with one-click "Aggiungi a Google Calendar" and an `.ics` download.
- "Prossimi appuntamenti" strip at the top; status ring on map pins, status tag in the list,
  "Con note" filter.
- Changes by one person appear for the other without reloading.
- Site published at a public link to send to Nicola.

## Non-goals
- Fully automatic Google Calendar sync via Google sign-in (possible step two).
- Roles/permissions beyond "invited or not". No editing others' notes (delete own only).

## Anti-goals
- Notes or appointments readable by anyone who is not invited. The site and repo are public:
  private data must never be in the repo and must be unreadable without login.
- Breaking the public map for visitors who don't log in.

## Constraints
- Static site on GitHub Pages, no build step, no CDN calls (fonts and GSAP are self-hosted).
- Facility key: the SIS code (`sis`), unique across all 733 records.

## Approaches
1. **Supabase (picked).** Hosted Postgres + email magic-link login + realtime, callable from a
   static page. Free tier is ample. Access enforced in the database (row-level security), so the
   public anon key in the page is safe.
2. Google Sheet + Google sign-in. Ties into automatic Calendar later, but needs a Google Cloud
   OAuth client, shows an "unverified app" warning, and Sheets is a weak database for realtime.
3. Notes only in each browser. Rejected: Nicola must see and add to the same notes.

## Design
- **Data (Supabase, schema `public`):**
  - `membri(email text primary key)` — allow-list; only these emails can read/write.
  - `note(id, sis, testo, autore_email, creata_il)`.
  - `stati(sis primary key, stato, aggiornato_da, aggiornato_il)` — last write wins.
  - `appuntamenti(id, sis, tipo, inizio timestamptz, durata_min, testo, autore_email, creato_il)`.
  - RLS on every table: allowed only when `auth.jwt()->>'email'` is in `membri`.
    Insert sets author from the JWT; delete only your own rows.
- **Login:** "Accedi" in the nav → email field → magic link. Supabase Site URL / redirect set to
  the Pages URL. Session kept by supabase-js.
- **UI:**
  - Detail panel gains a "Note" section (status segmented control, note box, timeline) and
    "Fissa appuntamento" (type, date, time, duration, note → saved, then Google Calendar
    link + `.ics`). Logged out: a single line "Accedi per vedere e aggiungere note".
  - Pins with a status get a thin ring in a status color; list rows get a status tag;
    a "Con note" chip filter.
  - "Prossimi appuntamenti" strip under the header (next 5, both people's), clickable → selects
    the facility.
- **Realtime:** subscribe to the three tables; update UI on insert/update/delete.
- **Calendar link:** `calendar.google.com/calendar/render?action=TEMPLATE&text&dates&details&location`;
  `.ics` built client-side.
- **Libraries:** supabase-js UMD build self-hosted in `vendor/`.
- **Publishing:** merge `animazioni` into `main`, enable GitHub Pages from `main` / root.

## Needs the owner (can't be done by Claude)
- Create a free Supabase project and paste its Project URL + anon key.
- Run the provided SQL once in Supabase's SQL editor (creates tables, RLS, invites both emails).
- Enable GitHub Pages in repo Settings (or merge and let Claude guide).

## Left to the builder
- Exact copy, status colors (distinct from the four area colors), timeline styling, how the
  strip collapses on phones.
