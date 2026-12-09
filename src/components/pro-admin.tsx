import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';

import { formStyles } from '@/components/form';
import { Colors, Fonts, OwnerColors, Spacing } from '@/constants/theme';
import { useCity } from '@/lib/city';
import { supabase } from '@/lib/supabase';
import type { Venue } from '@/lib/types';
import { errorMessage } from '@/lib/vibe';

const DAY = 24 * 60 * 60 * 1000;

export function proActive(v: Pick<Venue, 'pro_until'>) {
  return !!v.pro_until && new Date(v.pro_until).getTime() > Date.now();
}

export function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}.`;
}

// Admin: owners pay for Pro outside the app (bank transfer or cash); once the
// money arrives the admin switches Pro on here for a month or a year. Paying
// again adds the time on top of what is left.
export function ProAdmin() {
  const { venues, reload } = useCity();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const owned = venues.filter((v) => v.owner_id).sort((a, b) => a.name.localeCompare(b.name));

  async function set(v: Venue, until: Date | null) {
    setBusy(v.id);
    const { error } = await supabase.rpc('admin_set_pro', { p_venue_id: v.id, p_until: until?.toISOString() ?? null });
    setError(error ? errorMessage(error) : null);
    await reload();
    setBusy(null);
  }

  function extend(v: Venue, days: number) {
    const from = proActive(v) ? new Date(v.pro_until!).getTime() : Date.now();
    return set(v, new Date(from + days * DAY));
  }

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Pro članarina</Text>
      <Text style={formStyles.hint}>
        Kad lokal plati (uplatom na račun ili gotovinom), ovde mu uključi Pro. Ako plati ponovo, novo vreme se dodaje na ono što je ostalo.
      </Text>
      {error && <Text style={formStyles.error}>{error}</Text>}
      {owned.length === 0 && <Text style={formStyles.hint}>Još nijedan lokal nema vlasnika.</Text>}
      {owned.map((v) => {
        const on = proActive(v);
        return (
          <View key={v.id} style={[styles.row, busy === v.id && { opacity: 0.5 }]}>
            <View style={{ flex: 1, minWidth: 140 }}>
              <Text style={styles.name}>{v.name}</Text>
              <Text style={[styles.status, on && { color: OwnerColors.accent }]}>
                {on ? `Pro do ${formatDate(v.pro_until!)}` : v.pro_until ? `Pro isteklo ${formatDate(v.pro_until)}` : 'Besplatno'}
              </Text>
            </View>
            <Small label="+1 mesec" disabled={!!busy} onPress={() => extend(v, 30)} />
            <Small label="+1 godina" disabled={!!busy} onPress={() => extend(v, 365)} />
            {on && <Small label="Isključi" disabled={!!busy} onPress={() => set(v, null)} />}
          </View>
        );
      })}
    </View>
  );
}

function Small({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={styles.small}>
      <Text style={styles.smallText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.two },
  title: { color: Colors.text, fontFamily: Fonts.displayBold, fontSize: 18 },
  name: { color: Colors.text, fontFamily: Fonts.bodyBold, fontSize: 15 },
  status: { color: Colors.textSecondary, fontFamily: Fonts.body, fontSize: 13 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two, padding: Spacing.two, borderRadius: 12, backgroundColor: Colors.backgroundElement },
  small: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: Colors.backgroundSelected },
  smallText: { color: Colors.text, fontFamily: Fonts.bodyBold, fontSize: 13 },
});
