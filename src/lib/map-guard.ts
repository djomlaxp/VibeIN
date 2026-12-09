import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

// Google Maps is free only up to a number of map loads a month. Each map the
// app opens asks the database (use_google_map) whether this month's free loads
// are used up; if they are, or the database can't be asked, the map shows the
// free OpenStreetMap version instead, so Google never starts charging.
// null while waiting for the answer.
export function useGoogleMap() {
  const [google, setGoogle] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    supabase.rpc('use_google_map').then(({ data, error }) => {
      if (alive) setGoogle(!error && data === true);
    });
    return () => {
      alive = false;
    };
  }, []);
  return google;
}
