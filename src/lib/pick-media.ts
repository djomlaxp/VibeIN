import * as ImagePicker from 'expo-image-picker';

import { MAX_POST_VIDEO_SECONDS, type PickedMedia } from '@/lib/pick-media-types';

export { MAX_POST_VIDEO_SECONDS, type PickedMedia } from '@/lib/pick-media-types';

// Lets a Pro owner choose a picture or a video (up to 30 s) from the phone.
export async function pickPostMedia(): Promise<PickedMedia | string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images', 'videos'],
    videoMaxDuration: MAX_POST_VIDEO_SECONDS,
    allowsEditing: true,
    quality: 0.8,
  });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const kind = asset.type === 'video' ? 'video' : 'image';
  if (kind === 'video' && (asset.duration ?? 0) > MAX_POST_VIDEO_SECONDS * 1000 + 500) {
    return `Video može da traje najviše ${MAX_POST_VIDEO_SECONDS} sekundi.`;
  }
  const mime = asset.mimeType || (kind === 'video' ? 'video/mp4' : 'image/jpeg');
  const ext = asset.fileName?.split('.').pop()?.toLowerCase() || mime.split('/')[1].replace('quicktime', 'mov').replace('jpeg', 'jpg');
  return {
    uri: asset.uri,
    kind,
    mime,
    ext,
    size: asset.fileSize ?? 0,
    body: async () => (await fetch(asset.uri)).arrayBuffer(),
  };
}
