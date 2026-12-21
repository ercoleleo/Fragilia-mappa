-- Fragilia: note, stati e appuntamenti condivisi.
-- Da incollare una volta in Supabase → SQL Editor → New query → Run.
-- Prima di eseguire, sostituisci le due email in fondo con quelle vere (in minuscolo).

-- Chi può leggere e scrivere: solo le email in questa lista.
create table if not exists public.membri (
  email text primary key check (email = lower(email))
);

create table if not exists public.note (
  id uuid primary key default gen_random_uuid(),
  sis text not null,
  testo text not null check (char_length(testo) between 1 and 4000),
  autore_email text not null default lower(auth.jwt() ->> 'email'),
  creata_il timestamptz not null default now()
);
create index if not exists note_sis on public.note (sis);

create table if not exists public.stati (
  sis text primary key,
  stato text not null check (stato in ('da_contattare', 'contattata', 'visita_fissata', 'scartata')),
  aggiornato_da text not null default lower(auth.jwt() ->> 'email'),
  aggiornato_il timestamptz not null default now()
);

create table if not exists public.appuntamenti (
  id uuid primary key default gen_random_uuid(),
  sis text not null,
  tipo text not null check (tipo in ('chiamata', 'visita', 'promemoria')),
  inizio timestamptz not null,
  durata_min int not null default 30 check (durata_min between 5 and 600),
  testo text not null default '' check (char_length(testo) <= 2000),
  autore_email text not null default lower(auth.jwt() ->> 'email'),
  creato_il timestamptz not null default now()
);
create index if not exists appuntamenti_inizio on public.appuntamenti (inizio);

-- vero solo per chi ha fatto l'accesso con un'email presente in "membri"
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membri where email = lower(auth.jwt() ->> 'email'))
$$;
revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- Il sito è pubblico: chi non ha fatto l'accesso non vede nulla.
revoke all on public.membri, public.note, public.stati, public.appuntamenti from anon;
grant select on public.membri to authenticated;
grant select, insert, delete on public.note to authenticated;
grant select, insert, update on public.stati to authenticated;
grant select, insert, update, delete on public.appuntamenti to authenticated;

alter table public.membri enable row level security;
alter table public.note enable row level security;
alter table public.stati enable row level security;
alter table public.appuntamenti enable row level security;

drop policy if exists "membri leggono" on public.membri;
create policy "membri leggono" on public.membri for select to authenticated using (public.is_member());

drop policy if exists "leggono" on public.note;
drop policy if exists "scrivono a proprio nome" on public.note;
drop policy if exists "cancellano le proprie" on public.note;
create policy "leggono" on public.note for select to authenticated using (public.is_member());
create policy "scrivono a proprio nome" on public.note for insert to authenticated
  with check (public.is_member() and autore_email = lower(auth.jwt() ->> 'email'));
create policy "cancellano le proprie" on public.note for delete to authenticated
  using (public.is_member() and autore_email = lower(auth.jwt() ->> 'email'));

drop policy if exists "leggono" on public.stati;
drop policy if exists "impostano" on public.stati;
drop policy if exists "aggiornano" on public.stati;
create policy "leggono" on public.stati for select to authenticated using (public.is_member());
create policy "impostano" on public.stati for insert to authenticated
  with check (public.is_member() and aggiornato_da = lower(auth.jwt() ->> 'email'));
create policy "aggiornano" on public.stati for update to authenticated
  using (public.is_member())
  with check (public.is_member() and aggiornato_da = lower(auth.jwt() ->> 'email'));

drop policy if exists "leggono" on public.appuntamenti;
drop policy if exists "fissano a proprio nome" on public.appuntamenti;
drop policy if exists "modificano i propri" on public.appuntamenti;
drop policy if exists "cancellano i propri" on public.appuntamenti;
create policy "leggono" on public.appuntamenti for select to authenticated using (public.is_member());
create policy "fissano a proprio nome" on public.appuntamenti for insert to authenticated
  with check (public.is_member() and autore_email = lower(auth.jwt() ->> 'email'));
create policy "modificano i propri" on public.appuntamenti for update to authenticated
  using (public.is_member() and autore_email = lower(auth.jwt() ->> 'email'))
  with check (public.is_member() and autore_email = lower(auth.jwt() ->> 'email'));
create policy "cancellano i propri" on public.appuntamenti for delete to authenticated
  using (public.is_member() and autore_email = lower(auth.jwt() ->> 'email'));

-- aggiornamenti in tempo reale tra te e Nicola
do $$ begin
  alter publication supabase_realtime add table public.note, public.stati, public.appuntamenti;
exception when duplicate_object then null; end $$;

-- ⬇️ SOSTITUISCI con le due email vere, in minuscolo
insert into public.membri (email) values
  ('la-tua-email@esempio.it'),
  ('email-di-nicola@esempio.it')
on conflict do nothing;
