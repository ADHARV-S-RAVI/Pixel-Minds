import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { squadAction, squadError, useSquad } from '../services/squad';

export function HackathonTeams({ id }: { id: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  // Legacy bundled examples don't have a corresponding database record.
  const linked = !id.startsWith('opp-');
  const { data, error, retry } = useSquad('stats', user?.uid, { opportunity: id }, 0, linked);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string>();
  async function toggle() {
    if (!user) return navigate('/login');
    if (!data || busy) return;
    setBusy(true);
    setFailure(undefined);
    try {
      await squadAction('interest', { opportunity_id: id, interested: !data.mine });
      retry();
    } catch (e) {
      setFailure(squadError(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="pm-glass-card my-6 space-y-4 rounded-3xl p-5 sm:p-6 text-[#0e1b33] dark:text-white">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <Users size={23} className="text-blue-600 dark:text-sky-400" /> Looking for teammates?
        </h2>
        <p className="mt-1 text-sm">Find students who are interested in participating in this hackathon.</p>
      </div>
      {linked &&
        (error ? (
          <button className="text-sm font-semibold" onClick={retry}>
            {error} Retry
          </button>
        ) : (
          <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                ['interested', 'Students interested'],
                ['looking', 'People looking for teammates'],
                ['teams', 'Teams recruiting'],
              ] as const
            ).map(([key, label]) => (
              <div
                key={key}
                className="flex items-center justify-between gap-3 rounded-2xl bg-blue-500/10 px-4 py-3 sm:flex-col-reverse sm:items-start sm:justify-end sm:gap-0"
              >
                <dt className="text-sm">{label}</dt>
                <dd className="text-xl font-bold">
                  {data ? (
                    data[key]
                  ) : (
                    <span className="block h-6 w-8 animate-pulse rounded-md bg-blue-300/50" />
                  )}
                </dd>
              </div>
            ))}
          </dl>
        ))}
      <div className="flex flex-wrap gap-2 text-sm font-bold">
        <Link
          className="inline-flex min-h-11 items-center rounded-full bg-blue-600 px-5 text-white"
          to={linked ? '/find-team?opportunity=' + encodeURIComponent(id) : '/find-team'}
        >
          Find Teammates
        </Link>
        {data && (
          <button
            className="min-h-11 rounded-full border border-blue-400 px-5"
            aria-pressed={data.mine}
            disabled={busy}
            onClick={toggle}
          >
            {data.mine ? 'Remove interest' : "I'm interested"}
          </button>
        )}
      </div>
      {linked && (
        <p className="text-sm">
          Mark your interest and turn on “Looking for teammates” in your SquadUp profile to appear here.
        </p>
      )}
      {failure && <p role="alert">{failure}</p>}
    </section>
  );
}
