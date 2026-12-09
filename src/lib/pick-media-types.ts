export const MAX_POST_VIDEO_SECONDS = 30;

// What the post-media storage bucket accepts
export const MAX_POST_MEDIA_BYTES = 50 * 1024 * 1024;

export type PickedMedia = {
  uri: string; // for the preview on the form
  kind: 'image' | 'video';
  mime: string;
  ext: string;
  size: number;
  body: () => Promise<Blob | ArrayBuffer>;
};
