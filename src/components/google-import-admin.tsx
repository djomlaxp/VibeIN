import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { formStyles } from '@/components/form';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { GOOGLE_MAPS_KEY } from '@/lib/map-html';
import { supabase } from '@/lib/supabase';
import type { VenueType } from '@/lib/types';
import { CITY, errorMessage, VENUE_TYPE_LABELS } from '@/lib/vibe';

// Admin: find the cafes, bars, clubs and restaurants Google knows in the city
// and add the ones VibeIN does not have yet, so the list matches the map.
// Runs in the browser with the site's Google key (Places API (New) must be on).

const CENTER = { lat: 44.8708, lng: 20.6403 };
// The city is covered by a 5x5 grid of circles; a circle that comes back full
// (Google gives at most 20 places per search) is split into four smaller ones.
const GRID = 5;
const STEP_M = 900;
const MAX_DEPTH = 2;
const SEARCHES: { types: string[] }[] = [
  { types: ['cafe', 'coffee_shop', 'tea_house'] },
  { types: ['bar', 'pub', 'night_club', 'wine_bar'] },
  { types: ['restaurant'] },
];
// Fast food stays out, as decided for the first list (2026-10).
const EXCLUDED = ['fast_food_restaurant', 'hamburger_restaurant', 'sandwich_shop', 'meal_takeaway', 'meal_delivery', 'bakery', 'gas_station', 'supermarket', 'grocery_store', 'hotel', 'lodging'];
const CLUB = ['bar', 'pub', 'night_club', 'wine_bar', 'cocktail_bar', 'lounge_bar', 'sports_bar'];
const CAFE = ['cafe', 'coffee_shop', 'tea_house', 'cafeteria', 'dessert_shop', 'confectionery'];

type Found = { id: string; name: string; type: VenueType; lat: number; lng: number; address: string | null };

declare global {
  interface Window {
    google?: any;
    __vibeinGoogle?: () => void;
  }
}

function loadGoogle(): Promise<any> {
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google);
  return new Promise((resolve, reject) => {
    window.__vibeinGoogle = () => resolve(window.google);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_KEY)}&loading=async&callback=__vibeinGoogle&language=sr-Latn&region=RS`;
    s.onerror = () => reject(new Error('Google se nije učitao'));
    document.head.appendChild(s);
  });
}

function offset(lat: number, lng: number, dNorthM: number, dEastM: number) {
  return { lat: lat + dNorthM / 111320, lng: lng + dEastM / (111320 * Math.cos((lat * Math.PI) / 180)) };
}

function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dy = (a.lat - b.lat) * 111320;
  const dx = (a.lng - b.lng) * 111320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'dj')
    .replace(/[^a-z0-9]/g, '');

function venueType(primary: string | undefined, types: string[]): VenueType {
  if (primary && CLUB.includes(primary)) return 'club';
  if (primary && CAFE.includes(primary)) return 'cafe';
  if (types.includes('night_club')) return 'club';
  if (types.includes('restaurant') || (primary ?? '').endsWith('_restaurant')) return 'restaurant';
  if (types.some((t) => CLUB.includes(t))) return 'club';
  return 'cafe';
}

// "Nikole Tesle 2, Pančevo 26000, Serbia" -> "Nikole Tesle 2, Pančevo"
function shortAddress(a: string | undefined) {
  if (!a) return null;
  const street = a.split(',')[0].trim();
  return street && !/^\d{5}/.test(street) ? `${street}, ${CITY}` : null;
}

export function GoogleImportAdmin() {
  const [status, setStatus] = useState<string | null>(null);
  const [found, setFound] = useState<Found[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (Platform.OS !== 'web' || !GOOGLE_MAPS_KEY) return null;

  async function search() {
    setBusy(true);
    setError(null);
    setFound(null);
    try {
      const google = await loadGoogle();
      const { Place } = await google.maps.importLibrary('places');
      const places = new Map<string, any>();
      let calls = 0;

      async function circle(center: { lat: number; lng: number }, radius: number, types: string[], depth: number) {
        calls++;
        setStatus(`Pretražujem Google... (${calls} pretraga, ${places.size} mesta)`);
        const { places: res } = await Place.searchNearby({
          fields: ['id', 'displayName', 'location', 'primaryType', 'types', 'formattedAddress', 'businessStatus'],
          locationRestriction: { center, radius },
          includedTypes: types,
          excludedPrimaryTypes: EXCLUDED,
          maxResultCount: 20,
        });
        for (const p of res) places.set(p.id, p);
        if (res.length >= 20 && depth < MAX_DEPTH) {
          const d = radius / 2;
          for (const [n, e] of [[-d, -d], [-d, d], [d, -d], [d, d]]) await circle(offset(center.lat, center.lng, n, e), radius / 1.6, types, depth + 1);
        }
      }

      const half = (GRID - 1) / 2;
      for (const s of SEARCHES)
        for (let i = 0; i < GRID; i++)
          for (let j = 0; j < GRID; j++) await circle(offset(CENTER.lat, CENTER.lng, (i - half) * STEP_M, (j - half) * STEP_M), STEP_M * 0.75, s.types, 0);

      const { data: existing, error: dbError } = await supabase.from('venues_with_coords').select('name, lat, lng').eq('city', CITY);
      if (dbError) throw dbError;
      const ours = (existing ?? []) as { name: string; lat: number; lng: number }[];

      const fresh: Found[] = [];
      for (const p of places.values()) {
        if (p.businessStatus && p.businessStatus !== 'OPERATIONAL') continue;
        const name: string = p.displayName ?? '';
        const loc = { lat: p.location.lat(), lng: p.location.lng() };
        if (!name) continue;
        const n = norm(name);
        const dup = [...ours, ...fresh].some((v) => {
          const d = distanceM(v, loc);
          const m = norm(v.name);
          return d < 15 || (d < 150 && n && m && (n.includes(m) || m.includes(n)));
        });
        if (dup) continue;
        fresh.push({ id: p.id, name, type: venueType(p.primaryType, p.types ?? []), ...loc, address: shortAddress(p.formattedAddress) });
      }
      fresh.sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name, 'sr'));
      setFound(fresh);
      setStatus(`Google zna ${places.size} mesta u gradu. Novih za VibeIN: ${fresh.length}.`);
    } catch (e: any) {
      setError(`Pretraga nije uspela: ${e?.message ?? e}. Proveri da je u Google Cloud uključen "Places API (New)".`);
      setStatus(null);
    }
    setBusy(false);
  }

  async function addAll() {
    if (!found?.length) return;
    setBusy(true);
    setError(null);
    const rows = found.map((f) => ({ name: f.name, type: f.type, address: f.address, city: CITY, location: `SRID=4326;POINT(${f.lng} ${f.lat})` }));
    for (let i = 0; i < rows.length; i += 50) {
      const { error } = await supabase.from('venues').insert(rows.slice(i, i + 50));
      if (error) {
        setError(`${errorMessage(error)} (${error.message})`);
        setBusy(false);
        return;
      }
    }
    setStatus(`Dodato ${rows.length} mesta. Osveži aplikaciju da ih vidiš na listi i mapi.`);
    setFound(null);
    setBusy(false);
  }

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Mesta sa Google-a</Text>
      <Text style={formStyles.hint}>
        Pronalazi kafiće, barove, klubove i restorane u gradu koje Google zna, a VibeIN nema. Brza hrana se ne dodaje. Pre dodavanja možeš da izbaciš mesta koja ne želiš.
      </Text>
      {error && <Text style={formStyles.error}>{error}</Text>}
      {status && <Text style={styles.text}>{status}</Text>}
      {!found && (
        <Pressable disabled={busy} onPress={search} style={[styles.button, busy && { opacity: 0.5 }]}>
          <Text style={styles.buttonText}>{busy ? 'Tražim...' : 'Pronađi nova mesta'}</Text>
        </Pressable>
      )}
      {found && found.length > 0 && (
        <>
          {found.map((f) => (
            <View key={f.id} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{f.name}</Text>
                <Text style={formStyles.hint}>
                  {VENUE_TYPE_LABELS[f.type]}
                  {f.address ? ` · ${f.address}` : ''}
                </Text>
              </View>
              <Pressable onPress={() => setFound(found.filter((x) => x.id !== f.id))} hitSlop={8} aria-label={`Izbaci ${f.name}`}>
                <Text style={styles.remove}>Izbaci</Text>
              </Pressable>
            </View>
          ))}
          <Pressable disabled={busy} onPress={addAll} style={[styles.button, busy && { opacity: 0.5 }]}>
            <Text style={styles.buttonText}>{busy ? 'Dodajem...' : `Dodaj ${found.length} mesta`}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  title: { color: Colors.text, fontFamily: Fonts.displayBold, fontSize: 18 },
  text: { color: Colors.text, fontFamily: Fonts.body },
  name: { color: Colors.text, fontFamily: Fonts.bodyBold, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.two, borderRadius: 12, backgroundColor: Colors.backgroundElement },
  remove: { color: Colors.textSecondary, fontFamily: Fonts.bodyBold },
  button: { padding: Spacing.three, borderRadius: 999, alignItems: 'center', backgroundColor: Colors.accent },
  buttonText: { color: Colors.onAccent, fontFamily: Fonts.bodyBold, fontSize: 16 },
});
