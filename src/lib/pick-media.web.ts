import { MAX_POST_VIDEO_SECONDS, type PickedMedia } from '@/lib/pick-media-types';

export { MAX_POST_VIDEO_SECONDS, type PickedMedia } from '@/lib/pick-media-types';

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'];

function chooseFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = TYPES.join(',');
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

function videoSeconds(url: string): Promise<number> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.onloadedmetadata = () => resolve(video.duration);
    video.onerror = () => resolve(0);
    video.src = url;
  });
}

// Lets a Pro owner choose a picture or a video (up to 30 s) from the computer.
// Returns the reason in words when the file can't be used.
export async function pickPostMedia(): Promise<PickedMedia | string | null> {
  const file = await chooseFile();
  if (!file) return null;
  if (file.type && !TYPES.includes(file.type)) return 'Ovaj format nije podržan. Slika treba da bude JPG, PNG ili WebP, a video MP4, MOV ili WebM.';
  const kind = file.type.startsWith('video') ? 'video' : 'image';
  const uri = URL.createObjectURL(file);
  if (kind === 'video') {
    const seconds = await videoSeconds(uri);
    if (seconds > MAX_POST_VIDEO_SECONDS + 0.5) {
      URL.revokeObjectURL(uri);
      return `Ovaj video traje ${Math.round(seconds)} sekundi, a najviše može ${MAX_POST_VIDEO_SECONDS}. Skrati ga pa probaj ponovo.`;
    }
  }
  const ext = file.name.split('.').pop()?.toLowerCase() || (kind === 'video' ? 'mp4' : 'jpg');
  return { uri, kind, mime: file.type || (kind === 'video' ? 'video/mp4' : 'image/jpeg'), ext, size: file.size, body: async () => file };
}
