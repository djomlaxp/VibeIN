-- Pro owners can add a picture or a video (up to 30 seconds) to their posts,
-- like on Instagram. Two more kinds of post: drink prices and prize games.
-- Run after vibein-pro-i-mape.sql (it needs venues.pro_until).

alter type post_type add value if not exists 'prices';
alter type post_type add value if not exists 'giveaway';

alter table posts add column if not exists media_path text;
alter table posts add column if not exists media_kind text;
alter table posts drop constraint if exists posts_media_kind_check;
alter table posts add constraint posts_media_kind_check check (media_kind in ('image', 'video'));

-- True when the signed-in user owns this verified venue and its Pro is paid up
create or replace function owns_pro_venue(p_venue_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from venues
    where id = p_venue_id and owner_id = auth.uid() and verified and pro_until > now()
  );
$$;
grant execute on function owns_pro_venue(uuid) to authenticated;

-- A picture or video on a post needs Pro (admins may always add one)
create or replace function check_post_media() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.media_path is not null
    and (tg_op = 'INSERT' or new.media_path is distinct from old.media_path)
    and not owns_pro_venue(new.venue_id) and not coalesce(is_admin(), false) then
    raise exception 'pro_required';
  end if;
  return new;
end;
$$;
drop trigger if exists posts_media_pro on posts;
create trigger posts_media_pro before insert or update on posts
  for each row execute function check_post_media();

-- Files live in the public 'post-media' bucket under <venue id>/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-media', 'post-media', true, 50 * 1024 * 1024,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'video/mp4', 'video/quicktime', 'video/webm'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "pro owners upload post media" on storage.objects;
create policy "pro owners upload post media" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-media' and (
    exists (select 1 from venues v where v.id::text = (storage.foldername(name))[1]
      and v.owner_id = auth.uid() and v.verified and v.pro_until > now())
    or is_admin()));

drop policy if exists "owners delete post media" on storage.objects;
create policy "owners delete post media" on storage.objects for delete to authenticated
  using (bucket_id = 'post-media' and (
    exists (select 1 from venues v where v.id::text = (storage.foldername(name))[1] and v.owner_id = auth.uid())
    or is_admin()));
