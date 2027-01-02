import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { pageSize, useSquad, type Fields, type Person, type Team } from '../services/squad';

export type Sheet =
  | { type: 'profile' }
  | { type: 'invite'; person: Person }
  | { type: 'team'; team?: Team; person?: Person }
  | { type: 'confirm'; label: string; message: string; action: string; payload: Fields };
export type Scope = { id: string; title: string };
export type Submit = (action: string, payload: Fields, message: string) => void;

export function Pager({
  page,
  more,
  onChange,
}: {
  page: number;
  more: boolean;
  onChange: (page: number) => void;
}) {
  if (!page && !more) return null;
  return (
    <div className="sq-row justify-center">
      <button disabled={!page} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span>Page {page + 1}</span>
      <button disabled={!more} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </div>
  );
}

function fields(form: FormData) {
  const values: Record<string, string> = {};
  form.forEach((value, key) => {
    values[key] = String(value).trim();
  });
  return values;
}

function ProfileForm({ submit }: { submit: Submit }) {
  const { user, userProfile } = useAuth();
  const { data, error, retry } = useSquad('profile', user?.uid);
  if (error) return <button onClick={retry}>{error} Retry</button>;
  if (!data) return <p>Loading your preferences…</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        submit('profile', { ...fields(form), looking: form.has('looking') }, 'SquadUp profile saved');
      }}
    >
      <p>Your name, avatar and college come from your Pixel Minds profile.</p>
      <label>
        Skills
        <input
          name="skills"
          required
          maxLength={180}
          defaultValue={data.skills}
          placeholder="Python, React, Figma"
        />
      </label>
      <label>
        Preferred roles
        <input
          name="roles"
          required
          maxLength={120}
          defaultValue={data.roles}
          placeholder="Frontend developer, designer"
        />
      </label>
      <label>
        Interested domains
        <input
          name="domains"
          required
          maxLength={150}
          defaultValue={data.domains}
          placeholder="AI, education, health"
        />
      </label>
      <div className="sq-pair">
        <label>
          Experience level
          <input
            name="experience"
            required
            maxLength={80}
            defaultValue={data.experience}
            placeholder="Beginner"
          />
        </label>
        <label>
          Availability
          <input
            name="availability"
            required
            maxLength={100}
            defaultValue={data.availability}
            placeholder="Weekends"
          />
        </label>
      </div>
      <label>
        Short introduction
        <textarea
          name="intro"
          required
          maxLength={320}
          defaultValue={data.intro ?? userProfile?.bio?.slice(0, 320)}
          placeholder="What would you like to build?"
        />
      </label>
      <label className="sq-check">
        <input type="checkbox" name="looking" defaultChecked={data.looking} /> Looking for teammates
      </label>
      <p>
        When checked, anyone can see your card, including your college and preferences, and find you on
        opportunities you mark as interested.
      </p>
      <button className="sq-primary">Save profile</button>
    </form>
  );
}

function OpportunityPicker({
  selected,
  select,
  project,
}: {
  selected?: Scope;
  project?: string | null;
  select: (scope?: Scope) => void;
}) {
  const [q, setQ] = useState('');
  const [options, setOptions] = useState<Scope[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (selected || !q.trim()) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const { data, error } = await supabase
        .from('opportunities')
        .select('id,title')
        .eq('status', 'published')
        .ilike('title', '%' + q.trim().replace(/[%_]/g, '') + '%')
        .order('title')
        .limit(6)
        .abortSignal(controller.signal);
      if (!controller.signal.aborted) {
        setFailed(!!error);
        setOptions(data ?? []);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, selected]);
  if (selected)
    return (
      <div>
        Related opportunity
        <button type="button" className="w-full" onClick={() => select(undefined)}>
          {selected.title} <X size={18} aria-label="Remove link" />
        </button>
      </div>
    );
  return (
    <>
      <label>
        Related opportunity (optional)
        <input
          type="search"
          value={q}
          maxLength={100}
          onChange={(e) => {
            setQ(e.target.value);
            setOptions(undefined);
          }}
          placeholder="Search Pixel Minds by title"
        />
      </label>
      {q.trim() &&
        (!options
          ? 'Searching…'
          : failed
            ? 'Search failed. Please try again.'
            : !options.length
              ? 'No matching opportunities.'
              : options.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      select(o);
                      setQ('');
                    }}
                  >
                    {o.title}
                  </button>
                )))}
      <label>
        Hackathon or project name
        <input name="project" defaultValue={project ?? ''} required maxLength={160} />
      </label>
    </>
  );
}

function localDate(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function TeamForm({
  team,
  scope,
  person,
  submit,
}: {
  team?: Team;
  scope?: Scope;
  person?: Person;
  submit: Submit;
}) {
  const [minimumDeadline] = useState(() => localDate(new Date().toISOString()));
  const [linked, setLinked] = useState<Scope | undefined>(
    team
      ? team.opportunity_id
        ? { id: team.opportunity_id, title: team.subject || 'Unavailable' }
        : undefined
      : scope,
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const deadline = String(form.get('deadline'));
        submit(
          team ? 'edit' : 'create',
          {
            ...fields(form),
            deadline: deadline ? new Date(deadline).toISOString() : null,
            opportunity_id: linked?.id ?? null,
            id: team?.id,
            user_id: person?.user_id,
          },
          team
            ? 'Recruitment updated'
            : person
              ? 'Team created and invitation sent'
              : 'Recruitment published',
        );
      }}
    >
      {person && <p>Invite {person.name} when you publish this team.</p>}
      <label>
        Team name
        <input name="name" maxLength={80} defaultValue={team?.name} required />
      </label>
      <fieldset disabled={!!team?.opportunity_id && !team.subject}>
        <OpportunityPicker project={team?.project} key={linked?.id} selected={linked} select={setLinked} />
      </fieldset>
      <label>
        Description
        <textarea
          name="description"
          maxLength={600}
          defaultValue={team?.description}
          required
          placeholder="What are you building?"
        />
      </label>
      <label>
        Required skills
        <input name="skills" maxLength={180} defaultValue={team?.skills} required />
      </label>
      <label>
        Preferred roles
        <input name="roles" maxLength={120} defaultValue={team?.roles} required />
      </label>
      <div className="sq-pair">
        <label>
          Experience required
          <input
            name="experience"
            maxLength={80}
            defaultValue={team?.experience}
            placeholder="Any level"
            required
          />
        </label>
        <label>
          Positions (excl. owner)
          <input
            name="positions"
            type="number"
            min={team ? Math.max(1, team.positions - team.remaining) : 1}
            max={50}
            defaultValue={team?.positions ?? 2}
            required
          />
        </label>
      </div>
      <label>
        Recruitment deadline (optional)
        <input
          name="deadline"
          type="datetime-local"
          min={minimumDeadline}
          defaultValue={team?.deadline ? localDate(team.deadline) : ''}
        />
      </label>
      <button className="sq-primary">
        {team ? 'Save changes' : person ? 'Publish and invite' : 'Publish team'}
      </button>
    </form>
  );
}

function Invite({
  person,
  scope,
  submit,
  open,
}: {
  person: Person;
  scope?: Scope;
  submit: Submit;
  open: (s: Sheet) => void;
}) {
  const { user } = useAuth();
  const [page, setPage] = useState(0);
  const { data, error, retry } = useSquad('options', user?.uid, { opportunity: scope?.id }, page);
  return (
    <div className="grid gap-3">
      <p>
        Invite {person.name} to a team{scope ? ' for ' + scope.title : ''}. They can respond in My Teams.
      </p>
      {error ? (
        <button onClick={retry}>{error} Retry</button>
      ) : !data ? (
        'Loading teams…'
      ) : (
        data.slice(0, pageSize).map((team) => (
          <button
            key={team.id}
            onClick={() => submit('invite', { id: team.id, user_id: person.user_id }, 'Invitation sent')}
          >
            Invite to {team.name}
          </button>
        ))
      )}
      <Pager page={page} more={(data?.length ?? 0) > pageSize} onChange={setPage} />
      <button className="sq-primary" onClick={() => open({ type: 'team', person })}>
        Create team and invite
      </button>
    </div>
  );
}

export function SquadSheet({
  sheet,
  scope,
  close,
  open,
  submit,
  busy,
  error,
}: {
  sheet: Sheet;
  scope?: Scope;
  close: () => void;
  open: (s: Sheet) => void;
  submit: Submit;
  busy: boolean;
  error?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (error) alert.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  const title =
    sheet.type === 'profile'
      ? 'My SquadUp profile'
      : sheet.type === 'invite'
        ? 'Connect'
        : sheet.type === 'team'
          ? sheet.team
            ? 'Edit team'
            : 'Create team'
          : sheet.label;
  let body: ReactNode;
  if (sheet.type === 'profile') body = <ProfileForm submit={submit} />;
  else if (sheet.type === 'invite') body = <Invite {...sheet} open={open} scope={scope} submit={submit} />;
  else if (sheet.type === 'team') body = <TeamForm {...sheet} scope={scope} submit={submit} />;
  else
    body = (
      <>
        <p>{sheet.message}</p>
        <button className="sq-danger" onClick={() => submit(sheet.action, sheet.payload, 'Team updated')}>
          {sheet.label}
        </button>
      </>
    );
  return (
    <dialog
      ref={dialog}
      aria-labelledby="sq-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <header>
        <h2 id="sq-title">{title}</h2>
        <button aria-label="Close" disabled={busy} onClick={close}>
          <X size={20} />
        </button>
      </header>
      <fieldset disabled={busy}>{body}</fieldset>
      {error && (
        <p ref={alert} role="alert">
          {error}
        </p>
      )}
    </dialog>
  );
}
