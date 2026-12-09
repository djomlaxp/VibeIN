import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

// The VibeIN project. The publishable key is meant to ship inside the app;
// access is controlled by row level security in supabase/migrations.
// Override both in .env to point the app at another Supabase project.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://solrsdvwszkwwmaiidyd.supabase.co';
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_aay2OBQCrw1xFYaaeJXsMA_6MGGOf1j';

// Read before createClient consumes the tokens in the URL: on web the
// PASSWORD_RECOVERY event fires before any screen can subscribe to it.
export const openedFromRecoveryLink =
  Platform.OS === 'web' && typeof window !== 'undefined' && window.location.hash.includes('type=recovery');

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

export const VIDEO_BUCKET = 'vibe-videos';

export function videoUrl(path: string) {
  return supabase.storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl;
}

// Clips the admin put on the welcome screen in place of the example animations
export const WELCOME_BUCKET = 'welcome';

export function welcomeClipUrl(path: string) {
  return supabase.storage.from(WELCOME_BUCKET).getPublicUrl(path).data.publicUrl;
}

// Pictures and short videos on Pro venues' posts, under <venue id>/<file>
export const POST_MEDIA_BUCKET = 'post-media';

export function postMediaUrl(path: string) {
  return supabase.storage.from(POST_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

// Private: documents that prove someone owns a venue, readable only by admins
export const CLAIM_DOCS_BUCKET = 'claim-docs';
