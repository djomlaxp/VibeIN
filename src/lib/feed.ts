import type { Post, Venue, VibeReport } from './types';

// Newest report of a venue that still has a playable clip
export function latestClip(reports: VibeReport[], venueId: string) {
  const now = Date.now();
  return reports.find(
    (r) => r.venue_id === venueId && r.video_path && (r.archived || !r.video_expires_at || new Date(r.video_expires_at).getTime() > now),
  );
}

// Music people heard most recently at a venue
export function latestGenre(reports: VibeReport[], venueId: string) {
  return reports.find((r) => r.venue_id === venueId && r.music_genre)?.music_genre ?? null;
}

export function latestPost(posts: Post[], venueId: string) {
  return posts.find((p) => p.venue_id === venueId);
}

// Ads on the home feed: the newest post with a picture or video from each
// venue whose VibeIN Pro is paid up. Venues the person saved come first.
export function sponsoredPosts(posts: Post[], venues: Venue[], favorites: Set<string>, max = 6) {
  const now = Date.now();
  const pro = new Set(venues.filter((v) => v.pro_until && new Date(v.pro_until).getTime() > now).map((v) => v.id));
  const seen = new Set<string>();
  const picked = posts.filter((p) => {
    if (!p.media_path || !pro.has(p.venue_id) || seen.has(p.venue_id)) return false;
    seen.add(p.venue_id);
    return true;
  });
  return [...picked.filter((p) => favorites.has(p.venue_id)), ...picked.filter((p) => !favorites.has(p.venue_id))].slice(0, max);
}

export type FeedItem = { kind: 'venue'; venue: Venue } | { kind: 'ad'; post: Post };

// One ad after every two live venues; ads left over go at the end
export function mixFeed(live: Venue[], ads: Post[]): FeedItem[] {
  const items: FeedItem[] = [];
  let a = 0;
  live.forEach((venue, i) => {
    items.push({ kind: 'venue', venue });
    if (i % 2 === 1 && a < ads.length) items.push({ kind: 'ad', post: ads[a++] });
  });
  while (a < ads.length) items.push({ kind: 'ad', post: ads[a++] });
  return items;
}
