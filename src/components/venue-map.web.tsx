import { useEffect, useMemo, useRef } from 'react';

import { type MapMarker, mapHtml } from '@/lib/map-html';

// The map is written into public/map.html (a real page on our site) rather
// than an inline iframe, because Google only accepts the key from our address.
const HOST_PAGE = `${(process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '')}/map.html`;

export function VenueMap({ markers, onSelect }: { markers: MapMarker[]; onSelect: (id: string) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const html = useMemo(() => mapHtml(markers), [markers]);

  useEffect(() => {
    const send = () => frame.current?.contentWindow?.postMessage({ mapHtml: html }, location.origin);
    const listener = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || typeof e.data !== 'string') return;
      try {
        const data = JSON.parse(e.data);
        if (data.mapReady) send();
        else if (data.venue) onSelect(data.venue);
      } catch {}
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [html, onSelect]);

  return <iframe ref={frame} key={html} title="Mapa" src={HOST_PAGE} style={{ flex: 1, border: 0, width: '100%', height: '100%' }} />;
}
