import { useEffect, useMemo, useState } from 'react';
import { getPublishedOpportunities } from '../services/opportunities';
import type { Opportunity } from '../types';

// Most catalogs fit on one page. Only fetch urgent and missing saved items
// for larger catalogs. Bookmarking a loaded card just re-ranks locally.
export function useRecommendationPool(saved: string[]) {
  const [base, setBase] = useState<Opportunity[]>();
  const [more, setMore] = useState(false);
  const [extra, setExtra] = useState<Opportunity[]>([]);
  useEffect(() => {
    let active = true;
    getPublishedOpportunities(0, 100).then(async page => {
      if (!active) return;
      setBase(page.opportunities);
      if (!page.lastDoc) return;
      const urgent = await getPublishedOpportunities(0, 100, undefined, undefined, { sortBy: 'deadline' });
      if (!active) return;
      const combined = [...page.opportunities, ...urgent.opportunities];
      setBase(Array.from(new Map(combined.map(item => [item.id, item])).values()));
      setMore(true);
    }).catch(() => { if (active) setBase(previous => previous ?? []); });
    return () => { active = false; };
  }, []);

  const missing = useMemo(() => {
    if (!more || !base) return '';
    const loaded = new Set(base.map(item => item.id));
    return saved.filter(id => !loaded.has(id) && /^[a-f0-9-]{36}$/i.test(id)).slice(0, 100).join(',');
  }, [base, saved, more]);

  useEffect(() => {
    if (!missing) return;
    let active = true;
    getPublishedOpportunities(0, 100, undefined, undefined, { savedIds: missing.split(',') })
      .then(page => { if (active) setExtra(page.opportunities); })
      .catch(() => { if (active) setExtra([]); });
    return () => { active = false; };
  }, [missing]);
  return useMemo(() => base && missing ? [...base, ...extra] : base, [base, missing, extra]);
}
