import { WebView } from 'react-native-webview';

import { useGoogleMap } from '@/lib/map-guard';
import { type MapMarker, mapHtml } from '@/lib/map-html';

// showMe: the visitor's own position (blue dot + button); asks for location access.
export function VenueMap({ markers, onSelect, showMe = true }: { markers: MapMarker[]; onSelect: (id: string) => void; showMe?: boolean }) {
  const google = useGoogleMap();
  if (google == null) return null;
  return (
    <WebView
      originWhitelist={['*']}
      geolocationEnabled
      source={{ html: mapHtml(markers, showMe, google), baseUrl: 'https://vibein.app/' }}
      style={{ flex: 1, backgroundColor: 'transparent' }}
      onMessage={(e) => {
        const { venue } = JSON.parse(e.nativeEvent.data);
        if (venue) onSelect(venue);
      }}
    />
  );
}
