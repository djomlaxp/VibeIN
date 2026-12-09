import { useVideoPlayer, VideoView } from 'expo-video';
import { Volume2, VolumeX } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { postMediaUrl } from '@/lib/supabase';

type Props = { kind: 'image' | 'video'; path?: string; uri?: string; style?: StyleProp<ViewStyle> };

// A Pro post's picture, or its video playing in a loop like on Instagram:
// silent at first, tap the speaker for sound.
export function PostMedia({ kind, path, uri, style }: Props) {
  const source = uri ?? postMediaUrl(path!);
  return (
    <View style={[styles.frame, style]}>
      {kind === 'image' ? <Image source={{ uri: source }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <LoopingVideo uri={source} />}
    </View>
  );
}

function LoopingVideo({ uri }: { uri: string }) {
  const [muted, setMuted] = useState(true);
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  function toggle() {
    player.muted = !muted;
    setMuted(!muted);
  }
  const Icon = muted ? VolumeX : Volume2;
  return (
    <>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="cover" nativeControls={false} playsInline surfaceType="textureView" />
      </View>
      <Pressable onPress={toggle} aria-label={muted ? 'Uključi zvuk' : 'Isključi zvuk'} style={styles.sound} hitSlop={8}>
        <Icon size={16} color="#fff" />
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 4 / 5, maxHeight: 520, borderRadius: 12, overflow: 'hidden', backgroundColor: '#000' },
  sound: { position: 'absolute', right: 10, bottom: 10, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
});
