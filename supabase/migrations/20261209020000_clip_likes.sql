-- Guests like a clip in the full-screen live view; the venue owner sees how
-- many likes each clip got in VibeIN Biznis.
create table if not exists clip_likes (
  report_id uuid not null references vibe_reports (id) on delete cascade,
  user_id uuid not null default auth.uid() references profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);
alter table clip_likes enable row level security;
grant select on clip_likes to anon, authenticated;
grant insert, delete on clip_likes to authenticated;

drop policy if exists "clip likes are public" on clip_likes;
create policy "clip likes are public" on clip_likes for select using (true);
drop policy if exists "users like clips" on clip_likes;
create policy "users like clips" on clip_likes for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "users unlike clips" on clip_likes;
create policy "users unlike clips" on clip_likes for delete to authenticated using (user_id = auth.uid());
