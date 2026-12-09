import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

// Likes on guests' clips: how many each clip has, and which ones I liked.
export function useClipLikes(reportIds: string[]) {
  const { session } = useAuth();
  const me = session?.user.id;
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<Set<string>>(new Set());
  const key = [...reportIds].sort().join(',');

  useEffect(() => {
    if (!key) return;
    supabase
      .from('clip_likes')
      .select('report_id, user_id')
      .in('report_id', key.split(','))
      .then(({ data }) => {
        const c: Record<string, number> = {};
        const m = new Set<string>();
        for (const l of data ?? []) {
          c[l.report_id] = (c[l.report_id] ?? 0) + 1;
          if (l.user_id === me) m.add(l.report_id);
        }
        setCounts(c);
        setMine(m);
      });
  }, [key, me]);

  // Returns false when the person has to log in first
  const toggle = useCallback(
    async (reportId: string) => {
      if (!me) return false;
      const liked = mine.has(reportId);
      setMine((s) => {
        const n = new Set(s);
        if (liked) n.delete(reportId);
        else n.add(reportId);
        return n;
      });
      setCounts((c) => ({ ...c, [reportId]: Math.max(0, (c[reportId] ?? 0) + (liked ? -1 : 1)) }));
      const { error } = liked
        ? await supabase.from('clip_likes').delete().eq('report_id', reportId).eq('user_id', me)
        : await supabase.from('clip_likes').insert({ report_id: reportId });
      if (error) {
        setMine((s) => {
          const n = new Set(s);
          if (liked) n.add(reportId);
          else n.delete(reportId);
          return n;
        });
        setCounts((c) => ({ ...c, [reportId]: Math.max(0, (c[reportId] ?? 0) + (liked ? 1 : -1)) }));
      }
      return true;
    },
    [me, mine],
  );

  return { counts, mine, toggle };
}
