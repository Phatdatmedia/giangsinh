-- Run this in the Supabase SQL Editor.
create table if not exists public.christmas_cards (
  slug text primary key,
  photo_url text,
  photo_caption text,
  password text,
  title text,
  message text,
  signoff text,
  signature text,
  open_count bigint not null default 0
);
alter table public.christmas_cards add column if not exists open_count bigint not null default 0;
alter table public.christmas_cards enable row level security;

-- Public can read the one published card; only authenticated admins may edit.
drop policy if exists "Read published Christmas card" on public.christmas_cards;
create policy "Read published Christmas card" on public.christmas_cards for select to anon, authenticated using (slug = 'my-love');
drop policy if exists "Admins manage Christmas cards" on public.christmas_cards;
create policy "Admins manage Christmas cards" on public.christmas_cards for all to authenticated using (true) with check (true);

create or replace function public.record_christmas_open(card_slug text)
returns void language sql security definer set search_path = public
as $$ update public.christmas_cards set open_count = open_count + 1 where slug = card_slug; $$;
revoke all on function public.record_christmas_open(text) from public;
grant execute on function public.record_christmas_open(text) to anon, authenticated;

create or replace function public.get_christmas_open_count(card_slug text)
returns bigint language sql security definer set search_path = public
as $$ select coalesce((select open_count from public.christmas_cards where slug = card_slug), 0); $$;
revoke all on function public.get_christmas_open_count(text) from public;
grant execute on function public.get_christmas_open_count(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('christmas-photos', 'christmas-photos', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true;
create policy "Admins upload Christmas photos" on storage.objects for insert to authenticated with check (bucket_id = 'christmas-photos');
create policy "Public read Christmas photos" on storage.objects for select to anon, authenticated using (bucket_id = 'christmas-photos');

-- Private bucket for consented webcam recordings. The Edge Function uses service role internally.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('christmas-recordings', 'christmas-recordings', false, 26214400, array['video/webm','video/mp4'])
on conflict (id) do update set public = false, file_size_limit = 26214400, allowed_mime_types = array['video/webm','video/mp4'];

-- Table grants required in addition to RLS policies for the admin upsert.
grant usage on schema public to anon, authenticated;
grant select on public.christmas_cards to anon, authenticated;
grant insert, update on public.christmas_cards to authenticated;
notify pgrst, 'reload schema';
