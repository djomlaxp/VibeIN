import { useEffect, useMemo, useRef } from 'react';

import { useGoogleMap } from '@/lib/map-guard';
import { type MapMarker, mapHtml } from '@/lib/map-html';

// The map is written into public/map.html (a real page on our site) rather
// than an inline iframe, because Google only accepts the key from our address.
const HOST_PAGE = `${(process.env.EXPO_BASE_URL ?? '').replace(/\/$/, '')}/map.html`;

// showMe: the visitor's own position (blue dot + button); asks for location access.
export function VenueMap({ markers, onSelect, showMe = true }: { markers: MapMarker[]; onSelect: (id: string) => void; showMe?: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const google = useGoogleMap();
  const html = useMemo(() => (google == null ? '' : mapHtml(markers, showMe, google)), [markers, showMe, google]);

  useEffect(() => {
    if (!html) return;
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

  if (!html) return null;
  return <iframe ref={frame} key={html} title="Mapa" src={HOST_PAGE} allow="geolocation" style={{ flex: 1, border: 0, width: '100%', height: '100%' }} />;
}
