import { router, useLocalSearchParams } from 'expo-router';
import { ImagePlus, Sparkles, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Choice, Field, SubmitButton, formStyles } from '@/components/form';
import { PostMedia } from '@/components/post-media';
import { proActive } from '@/components/pro-admin';
import { Fonts, OwnerColors, Spacing, useColors } from '@/constants/theme';
import { useAuth } from '@/lib/auth';
import { pickPostMedia, MAX_POST_VIDEO_SECONDS, type PickedMedia } from '@/lib/pick-media';
import { MAX_POST_MEDIA_BYTES } from '@/lib/pick-media-types';
import { POST_MEDIA_BUCKET, supabase } from '@/lib/supabase';
import type { Post, Venue } from '@/lib/types';
import { POST_TYPE_LABELS, errorMessage } from '@/lib/vibe';

const DURATIONS: ['1' | '7' | '30' | 'none', string][] = [
  ['1', 'Danas'],
  ['7', '7 dana'],
  ['30', '30 dana'],
  ['none', 'Bez roka'],
];

const PLACEHOLDERS: Record<Post['type'], string> = {
  promo: 'npr. Petak: 2 za 1 do ponoći',
  event: 'npr. Subota: DJ Marko od 22h',
  prices: 'npr. Nove cene pića',
  giveaway: 'npr. Osvoji bocu šampanjca',
  info: 'npr. Nedeljom radimo od 12h',
};

// The verified owner posts a promotion, an event, drink prices, a prize game
// or a notice. Pro venues can add a picture or a video up to 30 seconds.
export default function NewPostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const { session } = useAuth();
  const [pro, setPro] = useState(false);
  const [type, setType] = useState<Post['type']>('promo');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [days, setDays] = useState<(typeof DURATIONS)[number][0]>('7');
  const [media, setMedia] = useState<PickedMedia | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('venues')
      .select('pro_until')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => setPro(!!data && proActive(data as Pick<Venue, 'pro_until'>)));
  }, [id]);

  async function choose() {
    setError(null);
    const picked = await pickPostMedia();
    if (typeof picked === 'string') return setError(picked);
    if (picked && picked.size > MAX_POST_MEDIA_BYTES) {
      return setError(`Fajl ima ${Math.round(picked.size / 1024 / 1024)} MB, a najviše može 50 MB. Smanji kvalitet pa probaj ponovo.`);
    }
    if (picked) setMedia(picked);
  }

  async function publish() {
    if (!session) return;
    let validTo: string | null = null;
    if (days === '1') validTo = new Date(new Date().setHours(23, 59, 59, 0) + 6 * 60 * 60 * 1000).toISOString();
    else if (days !== 'none') validTo = new Date(Date.now() + Number(days) * 24 * 60 * 60 * 1000).toISOString();
    setBusy(true);
    setError(null);
    let mediaPath: string | null = null;
    if (media) {
      mediaPath = `${id}/${Date.now()}.${media.ext}`;
      const { error: uploadError } = await supabase.storage
        .from(POST_MEDIA_BUCKET)
        .upload(mediaPath, await media.body(), { contentType: media.mime });
      if (uploadError) {
        setBusy(false);
        return setError('Slika ili video nisu poslati, pokušaj ponovo.');
      }
    }
    const { error } = await supabase.from('posts').insert({
      venue_id: id,
      author_id: session.user.id,
      type,
      title: title.trim(),
      body: body.trim() || null,
      valid_to: validTo,
      media_path: mediaPath,
      media_kind: media?.kind ?? null,
    });
    setBusy(false);
    if (error) {
      if (mediaPath) await supabase.storage.from(POST_MEDIA_BUCKET).remove([mediaPath]);
      setError(errorMessage(error));
    } else router.back();
  }

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={formStyles.content}>
      <Choice label="Vrsta" options={Object.entries(POST_TYPE_LABELS) as [Post['type'], string][]} value={type} onChange={setType} />

      {pro ? (
        <View style={{ gap: Spacing.one }}>
          <Text style={[styles.label, { color: colors.text }]}>Slika ili video (nije obavezno)</Text>
          {media ? (
            <View>
              <PostMedia kind={media.kind} uri={media.uri} />
              <Pressable onPress={() => setMedia(null)} aria-label="Ukloni" style={styles.remove} hitSlop={8}>
                <X size={18} color="#fff" />
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={choose} style={[styles.pick, { borderColor: colors.backgroundSelected }]}>
              <ImagePlus size={28} color={colors.accent} />
              <Text style={[styles.pickText, { color: colors.text }]}>Dodaj sliku ili video</Text>
              <Text style={formStyles.hint}>Video najviše {MAX_POST_VIDEO_SECONDS} sekundi</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <Pressable onPress={() => router.push({ pathname: '/owner', params: { venue: id } })} style={styles.proHint}>
          <Sparkles size={18} color={OwnerColors.accent} />
          <Text style={styles.proHintText}>Slike i video do {MAX_POST_VIDEO_SECONDS} sekundi u objavama imaju VibeIN Pro članovi.</Text>
        </Pressable>
      )}

      <Field label="Naslov" placeholder={PLACEHOLDERS[type]} value={title} onChangeText={setTitle} maxLength={80} />
      <Field label="Detalji (nije obavezno)" placeholder="Ko svira, cene, pravila nagradne igre, rezervacije..." value={body} onChangeText={setBody} multiline />
      <Choice label="Koliko dugo da se prikazuje" options={DURATIONS} value={days} onChange={setDays} />
      {days === '1' && <Text style={formStyles.hint}>Prikazuje se do 6 ujutru sledećeg dana.</Text>}
      {error && <Text style={formStyles.error}>{error}</Text>}
      <SubmitButton title="Objavi" onPress={publish} busy={busy} disabled={title.trim().length < 3} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: Fonts.bodyBold, fontSize: 15 },
  pick: { alignItems: 'center', justifyContent: 'center', gap: Spacing.one, paddingVertical: Spacing.four, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed' },
  pickText: { fontFamily: Fonts.bodyBold, fontSize: 15 },
  remove: { position: 'absolute', top: 10, right: 10, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  proHint: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three, borderRadius: 12, backgroundColor: OwnerColors.background },
  proHintText: { flex: 1, color: OwnerColors.text, fontFamily: Fonts.body, fontSize: 14, lineHeight: 20 },
});
