import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronDown, Plus, Search, Users, UserRoundPen, X, Clock3, GraduationCap } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useApp } from '../store';
import { CardSkeleton } from '../components/Loading';
import { safeUrl } from '../utils/text';
import { pageSize, squadAction, squadError, useSquad, type Team, type Person } from '../services/squad';
import { Pager, SquadSheet, type Sheet, type Submit } from './SquadForms';
import './SquadUp.css';

const tabs = { people: 'Find Teammates', teams: 'Teams Recruiting', mine: 'My Teams' };
type Tab = keyof typeof tabs;
const filters = {
  skills: 'Skills',
  roles: 'Preferred role',
  experience: 'Experience',
  college: 'College',
  domains: 'Domain',
  availability: 'Availability',
};

function Skills({ text }: { text: string }) {
  return (
    <div className="sq-tags">
      {text
        .split(',')
        .filter((s) => s.trim())
        .map((s, i) => (
          <span key={i}>{s.trim()}</span>
        ))}
    </div>
  );
}

function PersonCard({ p, open, self }: { p: Person; open: (s: Sheet) => void; self: boolean }) {
  const avatar = safeUrl(p.avatar_url);
  return (
    <article className="pm-glass-card sq-person">
      <header>
        <div className="sq-avatar">
          {avatar ? <img loading="lazy" alt="" src={avatar} /> : p.name.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 grow">
          <h3>{p.name}</h3>
          <p>{p.college || 'Pixel Minds member'}</p>
        </div>
      </header>
      <Skills text={p.skills} />
      <div>
        <strong>Looking for</strong> a team as {p.roles}
      </div>
      <div className="sq-info">
        <GraduationCap size={17} /> {p.experience}
        <Clock3 size={16} />
        {p.availability}
      </div>
      <p>
        <strong>Interests</strong> · {p.domains}
      </p>
      <p>{p.intro}</p>
      <footer>
        <Link className="sq-button" to={'/profile?uid=' + p.user_id}>
          View Profile
        </Link>
        <button
          className="sq-primary"
          onClick={() => open(self ? { type: 'profile' } : { type: 'invite', person: p })}
        >
          {self ? 'Edit profile' : 'Connect'}
        </button>
      </footer>
    </article>
  );
}

type Controls = { uid?: string; open: (s: Sheet) => void; submit: Submit; busy: boolean };
function TeamCard({
  team: t,
  uid,
  open,
  submit,
  busy,
  dashboard,
}: { team: Team; dashboard: boolean } & Controls) {
  const owner = t.owner_id === uid;
  const payload = { id: t.id };
  const confirm = (label: string, message: string, action: string, user_id?: string) =>
    open({ type: 'confirm', label, message, action, payload: { ...payload, user_id } });
  const respond = (user_id?: string) => (
    <div className="sq-row">
      <button
        className="sq-primary"
        disabled={!t.recruiting}
        onClick={() => submit('accept', { ...payload, user_id }, 'Member accepted')}
      >
        Accept
      </button>
      <button onClick={() => submit('reject', { ...payload, user_id }, 'Declined')}>Reject</button>
    </div>
  );
  const members = t.members?.filter((m) => m.status === 'accepted');
  const pending = t.members?.filter((m) => m.status === 'pending');
  return (
    <article className="pm-glass-card">
      <div>
        <div className="sq-status">
          {t.recruiting
            ? t.remaining + ' open ' + (t.remaining === 1 ? 'position' : 'positions')
            : !t.remaining
              ? 'Team full'
              : 'Recruitment closed'}
        </div>
        <h3>{t.name}</h3>
        {t.opportunity_id && t.subject ? (
          <Link to={'/opportunities/' + t.opportunity_id}>{t.subject}</Link>
        ) : (
          <p>{t.subject || 'Opportunity unavailable'}</p>
        )}
      </div>
      <p>{t.description}</p>
      <Skills text={t.skills} />
      <div>
        <strong>{t.roles}</strong> · {t.experience}
      </div>
      <p>
        Led by <Link to={'/profile?uid=' + t.owner_id}>{t.owner_name}</Link>
        {t.deadline && ' · Until ' + new Date(t.deadline).toLocaleString()}
      </p>
      <fieldset disabled={busy} className="mt-auto">
        {dashboard && (owner || t.status === 'accepted') && (
          <>
            <strong>Accepted team members</strong>
            {!members?.length && <p>No teammates yet.</p>}
            {members?.map((m) => (
              <div className="sq-row" key={m.user_id}>
                <Link to={'/profile?uid=' + m.user_id}>{m.name}</Link>
                {owner && (
                  <button
                    onClick={() =>
                      confirm('Remove member', 'Remove ' + m.name + ' from this team?', 'remove', m.user_id)
                    }
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </>
        )}
        {dashboard && owner ? (
          <>
            {!!pending?.length && <strong>Applicants & invitations</strong>}
            {pending?.map((m) => (
              <div className="sq-applicant" key={m.user_id}>
                <Link to={'/profile?uid=' + m.user_id}>{m.name}</Link>
                {m.kind === 'request' ? (
                  respond(m.user_id)
                ) : (
                  <button
                    onClick={() =>
                      submit('remove', { ...payload, user_id: m.user_id }, 'Invitation cancelled')
                    }
                  >
                    Cancel invitation
                  </button>
                )}
              </div>
            ))}
            <div className="sq-row">
              <button onClick={() => open({ type: 'team', team: t })}>Edit</button>
              {t.open && (
                <button
                  onClick={() =>
                    confirm(
                      'Close recruitment',
                      'Close this post and cancel pending requests and invitations?',
                      'close',
                    )
                  }
                >
                  Close recruitment
                </button>
              )}
              <button
                className="sq-danger"
                onClick={() =>
                  confirm(
                    'Delete team',
                    'Permanently delete this post, its requests and all memberships?',
                    'delete',
                  )
                }
              >
                Delete
              </button>
            </div>
          </>
        ) : owner ? (
          <p>Your team · Manage in My Teams</p>
        ) : t.status === 'accepted' ? (
          <button onClick={() => confirm('Leave team', 'Leave ' + t.name + '?', 'leave')}>Leave team</button>
        ) : t.status === 'pending' ? (
          t.kind === 'invite' ? (
            respond(uid)
          ) : (
            <button onClick={() => submit('leave', payload, 'Request withdrawn')}>Withdraw request</button>
          )
        ) : t.status === 'rejected' ? (
          <p>Request declined</p>
        ) : (
          <button className="sq-primary" onClick={() => submit('request', payload, 'Join request sent')}>
            Request to join
          </button>
        )}
      </fieldset>
    </article>
  );
}

function Dashboard({ teams, controls, paged }: { teams: Team[]; controls: Controls; paged: boolean }) {
  const groups: [string, string, (t: Team) => boolean][] = [
    ['Teams I created', 'Create a team to start recruiting.', (t) => t.owner_id === controls.uid],
    [
      'Teams I joined',
      "You haven't joined a team yet. Find your teammates and start building!",
      (t) => t.status === 'accepted',
    ],
    ['Pending join requests', 'No outgoing requests.', (t) => t.status === 'pending' && t.kind === 'request'],
    ['Pending invitations', 'No invitations waiting.', (t) => t.status === 'pending' && t.kind === 'invite'],
  ];
  return groups.map(([label, empty, match]) => {
    const items = teams.filter(match);
    if (paged && !items.length) return null;
    return (
      <section key={label}>
        <h2>{label}</h2>
        {items.length ? (
          <div className="sq-grid">
            {items.map((t) => (
              <TeamCard key={t.id} team={t} dashboard {...controls} />
            ))}
          </div>
        ) : (
          <p>{empty}</p>
        )}
      </section>
    );
  });
}

export default function SquadUp() {
  const { user } = useAuth();
  const uid = user?.uid;
  const { say } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const opportunity = params.get('opportunity') || undefined;
  const [tab, setTab] = useState<Tab>('people');
  const [query, setQuery] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const [revision, refresh] = useState(0);
  const [sheet, setSheet] = useState<Sheet>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const mine = tab === 'mine';
  const scopeId = mine ? undefined : opportunity;
  const stats = useSquad('stats', uid, { opportunity: scopeId }, 0, !!scopeId, revision);
  const scope = scopeId && stats.data ? { id: scopeId, title: stats.data.title } : undefined;
  const results = useSquad(tab, uid, { ...query, opportunity: scopeId }, page, !mine || !!uid, revision);
  const rows = results.data?.slice(0, pageSize);
  function reset() {
    setPage(0);
    setQuery({});
    setFilter('');
    setError(undefined);
  }
  function update(key: string, value: string) {
    setPage(0);
    setQuery({ ...query, [key]: value });
  }
  function open(s?: Sheet) {
    if (!uid && s) return navigate('/login');
    setError(undefined);
    setSheet(s);
  }
  const submit: Submit = async (action, payload, message) => {
    if (!uid) return navigate('/login');
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await squadAction(action, payload);
      setSheet(undefined);
      say(message);
      if (action === 'create') {
        reset();
        setTab('mine');
      } else if (rows?.length === 1 && page > 0) setPage(page - 1);
      refresh((v) => v + 1);
    } catch (e) {
      setError(squadError(e));
    } finally {
      setBusy(false);
    }
  };
  const controls = { uid, open, submit, busy };
  const changePage = (n: number) => {
    setPage(n);
    window.scrollTo({ top: 0 });
  };
  return (
    <div className="squad">
      <div className="pm-glass-card sq-hero">
        <div>
          <h1>
            Squad<span>Up</span>
          </h1>
          <h2>Find your people. Build something amazing.</h2>
          <p>
            Connect with developers, designers and innovators. Find teammates for hackathons, competitions and
            projects.
          </p>
        </div>
        <div className="sq-actions">
          <button
            className="sq-primary"
            disabled={!!scopeId && !scope}
            onClick={() => open({ type: 'team' })}
          >
            <Plus size={18} /> Create team
          </button>
          <button onClick={() => open({ type: 'profile' })}>
            <UserRoundPen size={18} /> My profile
          </button>
        </div>
      </div>
      <div className="sq-tabs" role="group" aria-label="SquadUp sections">
        {(Object.keys(tabs) as Tab[]).map((key) => (
          <button
            key={key}
            aria-pressed={tab === key}
            onClick={() => {
              setTab(key);
              reset();
            }}
          >
            {tabs[key]}
          </button>
        ))}
      </div>
      {scopeId && (
        <div className="sq-row">
          <strong>{scope?.title || stats.error || 'Loading opportunity…'}</strong>
          <Link to="/find-team" onClick={reset}>
            All opportunities ×
          </Link>
        </div>
      )}
      {!mine && (
        <div className="sq-tools">
          <label className="sq-search">
            <Search size={19} />
            <input
              type="search"
              aria-label="Search"
              placeholder={
                tab === 'people' ? 'Search by name, college or skill' : 'Search by team, project or skill'
              }
              value={query.q || ''}
              onChange={(e) => update('q', e.target.value)}
            />
          </label>
          <div className="sq-chips">
            {Object.entries(filters)
              .slice(0, tab === 'people' ? 6 : 3)
              .map(([key, label]) => (
                <button
                  aria-expanded={filter === key}
                  className={query[key] ? 'sq-active' : ''}
                  key={key}
                  onClick={() => setFilter(key === filter ? '' : key)}
                >
                  {label}
                  {query[key] ? ' •' : ''}
                  <ChevronDown size={15} />
                </button>
              ))}
            {Object.values(query).some(Boolean) && <button onClick={reset}>Clear all</button>}
          </div>
          {filter && (
            <div className="sq-row">
              <input
                autoFocus
                key={filter}
                aria-label={filters[filter as keyof typeof filters]}
                placeholder={'Filter by ' + filters[filter as keyof typeof filters].toLowerCase()}
                value={query[filter] || ''}
                onChange={(e) => update(filter, e.target.value)}
              />
              <button onClick={() => setFilter('')} aria-label="Done">
                <X size={18} />
              </button>
            </div>
          )}
        </div>
      )}
      {error && !sheet && (
        <p role="alert" className="sticky top-24 z-10 rounded-xl bg-white p-3 shadow-lg dark:bg-slate-900">
          {error}
        </p>
      )}
      {mine && !uid ? (
        <div className="sq-empty pm-glass-card">
          <Link to="/login">Sign in to manage your teams and invitations</Link>
        </div>
      ) : results.error ? (
        <div className="sq-empty pm-glass-card" role="alert">
          {results.error} <button onClick={results.retry}>Retry</button>
        </div>
      ) : !rows ? (
        <div className="sq-grid" aria-label="Loading">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : mine ? (
        <Dashboard
          teams={rows as Team[]}
          controls={controls}
          paged={page > 0 || (results.data?.length ?? 0) > pageSize}
        />
      ) : !rows.length ? (
        <div className="sq-empty pm-glass-card">
          <Users size={32} />
          <h2>{tab === 'people' ? 'No teammates found' : 'No teams found'}</h2>
          <p>
            {Object.values(query).some(Boolean)
              ? 'Try a different search or clear your filters.'
              : tab === 'people'
                ? 'Set your profile to looking for teammates so people can discover you.'
                : 'Create a team to start recruiting.'}
          </p>
        </div>
      ) : (
        <div className="sq-grid">
          {tab === 'people'
            ? (rows as Person[]).map((p) => (
                <PersonCard key={p.user_id} p={p} open={open} self={uid === p.user_id} />
              ))
            : (rows as Team[]).map((t) => <TeamCard key={t.id} team={t} dashboard={false} {...controls} />)}
        </div>
      )}
      <Pager page={page} more={(results.data?.length ?? 0) > pageSize} onChange={changePage} />
      {sheet && (
        <SquadSheet
          key={sheet.type}
          sheet={sheet}
          scope={scope}
          close={() => open()}
          {...controls}
          error={error}
        />
      )}
    </div>
  );
}
