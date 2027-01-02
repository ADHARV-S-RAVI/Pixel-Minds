import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Json } from '../types/database';

export type Preferences = {
  skills: string;
  roles: string;
  domains: string;
  experience: string;
  availability: string;
  intro: string;
  looking: boolean;
};
export type Person = Preferences & {
  user_id: string;
  name: string;
  avatar_url: string | null;
  college: string | null;
};
export type Member = {
  user_id: string;
  name: string;
  kind: 'invite' | 'request';
  status: 'pending' | 'accepted';
};
export type Team = {
  id: string;
  name: string;
  subject: string | null;
  project: string | null;
  opportunity_id: string | null;
  owner_id: string;
  owner_name: string;
  skills: string;
  roles: string;
  experience: string;
  positions: number;
  remaining: number;
  description: string;
  deadline: string | null;
  recruiting: boolean;
  open: boolean;
  members?: Member[] | null;
  status?: Member['status'] | 'rejected';
  kind?: Member['kind'];
};
export type Stats = { title: string; interested: number; looking: number; mine: boolean; teams: number };
export type Fields = Record<string, Json | undefined>;
type Views = {
  people: Person[];
  teams: Team[];
  mine: Team[];
  options: Pick<Team, 'id' | 'name'>[];
  profile: Partial<Preferences>;
  stats: Stats;
};
export const pageSize = 12;

export function squadError(error: unknown) {
  const e = error as { code?: string; message?: string };
  if (e.code === 'P0001') return e.message;
  if (e.code === '23514' || e.code === '22001') return 'Check the field lengths and required values.';
  return 'Could not reach SquadUp. Please try again.';
}

export async function squadAction(action: string, d: Fields) {
  const { error } = await supabase.rpc('squad_action', { action, d });
  if (error) throw error;
}

// Ignore stale results after navigation, sign-out or a faster search.
export function useSquad<K extends keyof Views>(
  view: K,
  uid: string | undefined,
  filters: Fields = {},
  page = 0,
  enabled = true,
  revision = 0,
) {
  const [retry, setRetry] = useState(0);
  const json = JSON.stringify(filters);
  const key = JSON.stringify([view, uid, json, page, retry, revision, enabled]);
  const [state, setState] = useState<{ key: string; data?: Views[K]; error?: string }>();
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const { data, error } = await supabase
            .rpc('squad_read', { p_view: String(view), f: JSON.parse(json) as Json, page_no: page })
            .abortSignal(controller.signal);
          if (error) throw error;
          if (!controller.signal.aborted) setState({ key, data: data as unknown as Views[K] });
        } catch (error) {
          if (!controller.signal.aborted) setState({ key, error: squadError(error) });
        }
      },
      view === 'people' || view === 'teams' ? 280 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [view, key, json, page, enabled]);
  return { ...(state?.key === key ? state : {}), retry: () => setRetry((x) => x + 1) };
}
