begin;

-- Store preferences only. Identity, college and avatar stay in profiles.
create table public.squad_preferences (
  user_id uuid primary key references public.profiles on delete cascade,
  skills varchar(180) not null,
  roles varchar(120) not null,
  domains varchar(150) not null,
  experience varchar(80) not null,
  availability varchar(100) not null,
  intro varchar(320) not null,
  looking boolean not null default false,
  updated_at timestamptz not null default now()
);
create index squad_discovery on public.squad_preferences(updated_at desc, user_id) where looking;

create table public.squad_teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  name varchar(80) not null check (trim(name) <> ''),
  opportunity_id uuid references public.opportunities on delete cascade,
  project varchar(160),
  description varchar(600) not null check (trim(description) <> ''),
  skills varchar(180) not null,
  roles varchar(120) not null,
  experience varchar(80) not null,
  positions integer not null check (positions between 1 and 50),
  deadline timestamptz,
  open boolean not null default true,
  created_at timestamptz not null default now(),
  check (case when opportunity_id is null then coalesce(trim(project),'') <> '' else project is null end)
);
create index squad_owners on public.squad_teams(owner_id,created_at desc);
create index squad_opportunity on public.squad_teams(opportunity_id);
create index squad_recent on public.squad_teams(created_at desc,id) where open;

create table public.squad_members (
  team_id uuid references public.squad_teams on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  kind text not null check (kind in ('invite','request')),
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  primary key(team_id,user_id)
);
create index squad_inbox on public.squad_members(user_id,status,team_id);

-- Explicit interest, independent of registrations, bookmarks or other activity.
create table public.squad_interest (
  opportunity_id uuid references public.opportunities on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  primary key(opportunity_id,user_id)
);
create index squad_user_interest on public.squad_interest(user_id);

-- Default-deny RLS. Only the narrow RPCs below can access the underlying rows.
alter table public.squad_preferences enable row level security;
alter table public.squad_teams enable row level security;
alter table public.squad_members enable row level security;
alter table public.squad_interest enable row level security;
revoke all on public.squad_preferences,public.squad_teams,public.squad_members,public.squad_interest from public, anon, authenticated;

-- Internal projection shared by counts, search and the private dashboard.
create view public.squad_listings as
select t.*, coalesce(o.title,t.project) as subject,
       coalesce(nullif(p.full_name,''),p.username,'Pixel Member') as owner_name,
       t.positions - m.n as remaining,
       (t.open and (t.deadline is null or t.deadline>now()) and t.positions>m.n
        and not p.is_deactivated and not p.is_suspended
        and (t.opportunity_id is null or o.id is not null)) as recruiting
from public.squad_teams t
join public.profiles p on p.id=t.owner_id
left join public.opportunities o on o.id=t.opportunity_id and o.status='published'
cross join lateral (select count(*) n from public.squad_members sm where sm.team_id=t.id and sm.status='accepted') m;
revoke all on public.squad_listings from public, anon, authenticated;

create function public.squad_read(p_view text, f jsonb default '{}', page_no integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  opp uuid := nullif(f->>'opportunity','')::uuid;
  start_at int := least(greatest(page_no,0),10000)*12;
  result jsonb;
begin
  if me is not null and not exists(select from public.profiles where id=me and not is_suspended and not is_deactivated)
    then me := null; end if;
  if opp is not null and not exists(select from public.opportunities where id=opp and status='published')
    then raise exception 'Opportunity is unavailable.'; end if;
  if p_view='stats' and opp is not null then
    select jsonb_build_object('title',(select title from public.opportunities where id=opp),
      'interested',count(*),'looking',count(*) filter(where s.looking),
      'mine',coalesce(bool_or(i.user_id=me),false),
      'teams',(select count(*) from public.squad_listings where opportunity_id=opp and recruiting))
    into result from public.squad_interest i join public.profiles p on p.id=i.user_id
    left join public.squad_preferences s on s.user_id=i.user_id
    where i.opportunity_id=opp and not p.is_deactivated and not p.is_suspended;
  elsif p_view='people' then
    select jsonb_agg(r) into result from (
      select s.user_id, s.skills,s.roles,s.domains,s.experience,s.availability,s.intro,
        coalesce(nullif(p.full_name,''),p.username,'Pixel Member') as name,p.avatar_url,p.college
      from public.squad_preferences s join public.profiles p on p.id=s.user_id
      where s.looking and not p.is_deactivated and not p.is_suspended
        and (opp is null or exists(select from public.squad_interest i where i.user_id=s.user_id and i.opportunity_id=opp))
        and strpos(lower(concat_ws(' ',p.full_name,p.username,p.college,s.skills,s.roles,s.domains,s.intro)),lower(coalesce(f->>'q','')))>0
        and strpos(lower(coalesce(p.college,'')),lower(coalesce(f->>'college','')))>0
        and strpos(lower(s.skills),lower(coalesce(f->>'skills','')))>0
        and strpos(lower(s.roles),lower(coalesce(f->>'roles','')))>0
        and strpos(lower(s.experience),lower(coalesce(f->>'experience','')))>0
        and strpos(lower(s.domains),lower(coalesce(f->>'domains','')))>0
        and strpos(lower(s.availability),lower(coalesce(f->>'availability','')))>0
      order by s.updated_at desc,s.user_id limit 13 offset start_at
    ) r;
  elsif p_view='teams' then
    select jsonb_agg(r) into result from (
      select t.*,m.kind,m.status from public.squad_listings t
      left join public.squad_members m on m.team_id=t.id and m.user_id=me
      where t.recruiting and (opp is null or t.opportunity_id=opp)
        and strpos(lower(concat_ws(' ',t.name,t.subject,t.description,t.skills,t.roles)),lower(coalesce(f->>'q','')))>0
        and strpos(lower(t.skills),lower(coalesce(f->>'skills','')))>0
        and strpos(lower(t.roles),lower(coalesce(f->>'roles','')))>0
        and strpos(lower(t.experience),lower(coalesce(f->>'experience','')))>0
      order by t.created_at desc,t.id limit 13 offset start_at
    ) r;
  elsif me is null then raise exception 'Please sign in to use SquadUp.';
  elsif p_view='profile' then
    select to_jsonb(s) into result from public.squad_preferences s where user_id=me;
    return coalesce(result,'{}');
  elsif p_view='options' then
    select jsonb_agg(r) into result from (
      select id,name from public.squad_listings where owner_id=me and recruiting
      and (opp is null or opportunity_id=opp) order by created_at desc,id limit 13 offset start_at
    ) r;
  elsif p_view='mine' then
    select jsonb_agg(r) into result from (
      select t.*,m.kind,m.status,
        case when t.owner_id=me or m.status='accepted' then (
          select jsonb_agg(jsonb_build_object('user_id',a.user_id,'status',a.status,'kind',a.kind,
            'name',coalesce(nullif(p.full_name,''),p.username,'Pixel Member')) order by a.user_id)
          from public.squad_members a join public.profiles p on p.id=a.user_id
          where a.team_id=t.id and (a.status='accepted' or (a.status='pending' and t.owner_id=me))
            and not p.is_suspended and not p.is_deactivated
        ) end as members
      from public.squad_listings t left join public.squad_members m on m.team_id=t.id and m.user_id=me
      where t.owner_id=me or m.status in ('pending','accepted')
      order by t.created_at desc,t.id limit 13 offset start_at
    ) r;
  else raise exception 'Unknown SquadUp view.';
  end if;
  return coalesce(result,'[]');
end $$;
revoke all on function public.squad_read from public;
grant execute on function public.squad_read to anon,authenticated;

create function public.squad_action(action text, d jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  team uuid := (d->>'id')::uuid;
  target uuid := (d->>'user_id')::uuid;
  opp uuid := nullif(d->>'opportunity_id','')::uuid;
  owner uuid;
  applications public.squad_members;
  seats int;
  available boolean;
begin
  if not exists(select from public.profiles where id=me and not is_suspended and not is_deactivated)
    then raise exception 'Sign in with an active account.'; end if;
  if action='profile' then
    insert into public.squad_preferences(user_id,skills,roles,domains,experience,availability,intro,looking)
    values(me,trim(d->>'skills'),trim(d->>'roles'),trim(d->>'domains'),trim(d->>'experience'),
      trim(d->>'availability'),trim(d->>'intro'),(d->>'looking')::boolean)
    on conflict (user_id) do update set skills=excluded.skills,roles=excluded.roles,domains=excluded.domains,
      experience=excluded.experience,availability=excluded.availability,intro=excluded.intro,looking=excluded.looking,updated_at=now();
    return;
  end if;
  if opp is not null and not exists(select from public.opportunities where id=opp and status='published')
    then raise exception 'Choose a published opportunity.'; end if;
  if action='interest' then
    if (d->>'interested')::boolean then
      insert into public.squad_interest values(opp,me) on conflict do nothing;
    else delete from public.squad_interest where user_id=me and opportunity_id=opp; end if;
    return;
  end if;

  if action in ('create','edit') and nullif(d->>'deadline','')::timestamptz <= now()
    then raise exception 'Choose a future deadline.'; end if;
  if action='create' then
    insert into public.squad_teams(owner_id,name,project,opportunity_id,description,skills,roles,experience,positions,deadline)
    values(me,trim(d->>'name'),case when opp is null then trim(d->>'project') end,opp,trim(d->>'description'),
      trim(d->>'skills'),trim(d->>'roles'),trim(d->>'experience'),(d->>'positions')::int,nullif(d->>'deadline','')::timestamptz)
    returning id into team;
    if target is null then return; end if;
    action := 'invite';
  end if;

  -- Serialize edits and admissions, including simultaneous acceptances for the last place.
  select owner_id into owner from public.squad_teams where id=team for update;
  if not found then raise exception 'Team no longer exists.'; end if;
  select recruiting,positions-remaining into available,seats from public.squad_listings where id=team;
  if action in ('edit','close','delete','invite','remove') and owner<>me then raise exception 'Team owner only.'; end if;
  if action='edit' then
    if (d->>'positions')::int < seats then raise exception 'Keep enough positions for accepted members.'; end if;
    update public.squad_teams set name=trim(d->>'name'),project=case when opp is null then trim(d->>'project') end,
      opportunity_id=opp,description=trim(d->>'description'),skills=trim(d->>'skills'),roles=trim(d->>'roles'),
      experience=trim(d->>'experience'),positions=(d->>'positions')::int,deadline=nullif(d->>'deadline','')::timestamptz
      where id=team;
  elsif action='close' then
    update public.squad_teams set open=false where id=team;
    delete from public.squad_members where team_id=team and status='pending';
  elsif action='delete' then
    delete from public.squad_teams where id=team;
  elsif action in ('leave','remove') then
    delete from public.squad_members where team_id=team and status <> 'rejected'
      and user_id=case when action='leave' then me else target end;
  elsif action in ('invite','request') then
    if not available then raise exception 'Recruitment is closed or the team is full.'; end if;
    if action='request' then target:=me;
    elsif not exists(select from public.squad_preferences s join public.profiles p on p.id=s.user_id
      where s.user_id=target and s.looking and not p.is_suspended and not p.is_deactivated)
      then raise exception 'This person is no longer looking for a team.'; end if;
    if target=owner then raise exception 'Already the team owner.'; end if;
    insert into public.squad_members(team_id,user_id,kind) values(team,target,action)
      on conflict do nothing;
    if not found then raise exception 'A request or membership already exists.'; end if;
  elsif action in ('accept','reject') then
    select * into applications from public.squad_members where team_id=team and user_id=target and status='pending';
    if not found or (applications.kind='request' and owner<>me) or (applications.kind='invite' and target<>me)
      then raise exception 'Only the recipient can respond to a pending request.'; end if;
    if action='accept' and (not available or not exists(select from public.profiles where id=target and not is_deactivated and not is_suspended))
      then raise exception 'Recruitment is closed, full or the member is unavailable.'; end if;
    update public.squad_members set status=case when action='accept' then 'accepted' else 'rejected' end
      where team_id=team and user_id=target;
  else raise exception 'Unknown SquadUp action.';
  end if;
end $$;
revoke all on function public.squad_action from public,anon;
grant execute on function public.squad_action to authenticated;
commit;
