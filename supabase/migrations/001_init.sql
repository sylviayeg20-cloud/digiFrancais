\
-- DigiFrançais schema (Supabase Postgres)
-- Run this in Supabase SQL Editor.

-- Extensions
create extension if not exists "pgcrypto";

-- Enums
do $$ begin
  if not exists (select 1 from pg_type where typname = 'bucket_enum') then
    create type bucket_enum as enum ('beginner','intermediate','expert');
  end if;
  if not exists (select 1 from pg_type where typname = 'input_mode_enum') then
    create type input_mode_enum as enum ('text','voice');
  end if;
  if not exists (select 1 from pg_type where typname = 'review_prompt_type_enum') then
    create type review_prompt_type_enum as enum ('recognition','cloze','production');
  end if;
exception when duplicate_object then null;
end $$;

-- Updated-at helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  display_name text,
  locale text default 'en',
  timezone text default 'Africa/Accra',

  consent_at timestamptz,
  self_bucket bucket_enum,
  placement_bucket bucket_enum,
  active_bucket bucket_enum,

  condition_cell smallint check (condition_cell between 0 and 3),
  condition_pronunciation boolean,
  condition_prompts boolean,
  condition_assigned_at timestamptz,
  condition_method text,

  xp int not null default 0,
  level int not null default 1,
  day_streak int not null default 0,
  best_streak int not null default 0,
  last_active_date date,

  is_admin boolean not null default false
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', new.email))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Study assignments (2x2 factorial)
-- cell mapping:
-- 0 = pron OFF, prompts OFF
-- 1 = pron ON,  prompts OFF
-- 2 = pron OFF, prompts ON
-- 3 = pron ON,  prompts ON
create table if not exists public.study_assignments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  user_id uuid not null references public.profiles(id) on delete cascade,
  bucket bucket_enum not null,
  cell smallint not null check (cell between 0 and 3),

  pronunciation_enabled boolean not null,
  prompts_enabled boolean not null,

  method text not null default 'balanced',
  seed text,

  unique(user_id)
);

create index if not exists idx_study_assignments_bucket_cell on public.study_assignments(bucket, cell);
create index if not exists idx_study_assignments_user on public.study_assignments(user_id);

-- Prompt library
create table if not exists public.prompts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  title text not null,
  description text,
  body text not null,

  bucket bucket_enum,
  category text,
  tags text[] not null default '{}',

  is_public boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null
);

drop trigger if exists trg_prompts_updated_at on public.prompts;
create trigger trg_prompts_updated_at
before update on public.prompts
for each row execute function public.set_updated_at();

create index if not exists idx_prompts_bucket on public.prompts(bucket);
create index if not exists idx_prompts_created_at on public.prompts(created_at desc);

create table if not exists public.prompt_likes (
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (prompt_id, user_id)
);

create table if not exists public.prompt_uses (
  id uuid primary key default gen_random_uuid(),
  prompt_id uuid not null references public.prompts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists idx_prompt_uses_prompt on public.prompt_uses(prompt_id, created_at desc);

-- Prompt stats view (for easy list queries)
create or replace view public.prompt_stats as
select
  p.*,
  coalesce(pl.like_count, 0) as like_count,
  coalesce(pu.use_count, 0) as use_count
from public.prompts p
left join (
  select prompt_id, count(*)::int as like_count
  from public.prompt_likes
  group by prompt_id
) pl on pl.prompt_id = p.id
left join (
  select prompt_id, count(*)::int as use_count
  from public.prompt_uses
  group by prompt_id
) pu on pu.prompt_id = p.id;


-- Conversations and messages
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  user_id uuid not null references public.profiles(id) on delete cascade,
  bucket bucket_enum not null,
  title text not null,
  topic text,
  prompt_id uuid references public.prompts(id),
  last_message_at timestamptz
);

drop trigger if exists trg_conversations_updated_at on public.conversations;
create trigger trg_conversations_updated_at
before update on public.conversations
for each row execute function public.set_updated_at();

create index if not exists idx_conversations_user_last on public.conversations(user_id, last_message_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,

  role text not null check (role in ('user','assistant','system')),
  input_mode input_mode_enum not null default 'text',
  text text,
  audio_url text,
  audio_duration_ms int,
  client_message_id text
);

create index if not exists idx_messages_conversation_time on public.messages(conversation_id, created_at);
create index if not exists idx_messages_user on public.messages(user_id);

create or replace function public.bump_conversation_last_message()
returns trigger
language plpgsql
as $$
begin
  update public.conversations
  set last_message_at = greatest(coalesce(last_message_at, new.created_at), new.created_at),
      updated_at = now()
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists trg_bump_last_message on public.messages;
create trigger trg_bump_last_message
after insert on public.messages
for each row execute function public.bump_conversation_last_message();

-- Pronunciation attempts
create table if not exists public.pronunciation_attempts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  user_id uuid not null references public.profiles(id) on delete cascade,
  conversation_id uuid,
  message_id uuid references public.messages(id) on delete set null,

  reference_text text,
  asr_transcript text,

  overall_score int check (overall_score between 0 and 100),
  subscores jsonb,
  strengths jsonb,
  improvements jsonb,
  coach_tip text
);

create index if not exists idx_pron_attempts_user_time on public.pronunciation_attempts(user_id, created_at desc);

-- Vocab items + SRS
create table if not exists public.vocab_items (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  user_id uuid not null references public.profiles(id) on delete cascade,
  bucket bucket_enum not null,

  french text not null,
  english text,
  example text,

  source_message_id uuid references public.messages(id) on delete set null
);

create index if not exists idx_vocab_items_user_created on public.vocab_items(user_id, created_at desc);
create index if not exists idx_vocab_items_user_bucket on public.vocab_items(user_id, bucket);

create table if not exists public.vocab_srs (
  vocab_item_id uuid primary key references public.vocab_items(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  due_at timestamptz not null,
  interval_days int not null default 0,
  ease_factor numeric(3,2) not null default 2.50,
  repetitions int not null default 0,

  last_reviewed_at timestamptz,
  last_result boolean,
  last_confidence int
);

drop trigger if exists trg_vocab_srs_updated_at on public.vocab_srs;
create trigger trg_vocab_srs_updated_at
before update on public.vocab_srs
for each row execute function public.set_updated_at();

create index if not exists idx_vocab_srs_user_due on public.vocab_srs(user_id, due_at);

create table if not exists public.review_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  user_id uuid not null references public.profiles(id) on delete cascade,
  vocab_item_id uuid not null references public.vocab_items(id) on delete cascade,

  result boolean not null,
  confidence int,
  response_ms int,
  prompt_type review_prompt_type_enum
);

create index if not exists idx_review_logs_user_time on public.review_logs(user_id, created_at desc);

-- Event log (research instrumentation)
create table if not exists public.event_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),

  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid,
  event_name text not null,
  payload jsonb not null default '{}'::jsonb
);

create index if not exists idx_event_log_user_time on public.event_log(user_id, created_at desc);
create index if not exists idx_event_log_name_time on public.event_log(event_name, created_at desc);

-- -------------------------------------------------------------------
-- Randomization logic
-- -------------------------------------------------------------------

create or replace function public.pick_balanced_cell(p_bucket bucket_enum)
returns smallint
language plpgsql
security definer
set search_path = public
as $$
declare
  c0 int;
  c1 int;
  c2 int;
  c3 int;
  m int;
  choices smallint[];
begin
  select
    count(*) filter (where cell = 0),
    count(*) filter (where cell = 1),
    count(*) filter (where cell = 2),
    count(*) filter (where cell = 3)
  into c0, c1, c2, c3
  from public.study_assignments
  where bucket = p_bucket;

  m := least(c0, c1, c2, c3);
  choices := array[]::smallint[];
  if c0 = m then choices := array_append(choices, 0); end if;
  if c1 = m then choices := array_append(choices, 1); end if;
  if c2 = m then choices := array_append(choices, 2); end if;
  if c3 = m then choices := array_append(choices, 3); end if;

  -- tie-break uniformly at random
  return choices[1 + floor(random() * array_length(choices, 1))::int];
end;
$$;

create or replace function public.pick_hash_cell(p_user uuid, p_bucket bucket_enum, p_seed text)
returns smallint
language sql
immutable
as $$
  select (('x' || substr(encode(digest(p_user::text || ':' || p_bucket::text || ':' || p_seed, 'sha256'), 'hex'), 1, 2))::bit(8)::int % 4)::smallint;
$$;

create or replace function public.cell_to_flags(p_cell smallint, out pronunciation_enabled boolean, out prompts_enabled boolean)
returns record
language plpgsql
as $$
begin
  pronunciation_enabled := (p_cell in (1,3));
  prompts_enabled := (p_cell in (2,3));
end;
$$;

-- Complete onboarding RPC: sets consent/bucket and assigns condition.
create or replace function public.complete_onboarding(
  p_consent boolean,
  p_self_bucket bucket_enum,
  p_placement_bucket bucket_enum,
  p_method text default 'balanced',
  p_seed text default 'v1'
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid;
  bucket bucket_enum;
  cell smallint;
  pron boolean;
  pr boolean;
begin
  uid := auth.uid();
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  bucket := coalesce(p_placement_bucket, p_self_bucket);

  if p_method = 'hash' then
    cell := public.pick_hash_cell(uid, bucket, p_seed);
  else
    cell := public.pick_balanced_cell(bucket);
  end if;

  select pronunciation_enabled, prompts_enabled into pron, pr
  from public.cell_to_flags(cell);

  -- Write assignment (idempotent per user)
  insert into public.study_assignments(user_id, bucket, cell, pronunciation_enabled, prompts_enabled, method, seed)
  values (uid, bucket, cell, pron, pr, p_method, p_seed)
  on conflict (user_id) do update set
    bucket = excluded.bucket,
    cell = excluded.cell,
    pronunciation_enabled = excluded.pronunciation_enabled,
    prompts_enabled = excluded.prompts_enabled,
    method = excluded.method,
    seed = excluded.seed;

  update public.profiles
  set
    consent_at = case when p_consent then coalesce(consent_at, now()) else consent_at end,
    self_bucket = p_self_bucket,
    placement_bucket = p_placement_bucket,
    active_bucket = bucket,
    condition_cell = cell,
    condition_pronunciation = pron,
    condition_prompts = pr,
    condition_assigned_at = coalesce(condition_assigned_at, now()),
    condition_method = p_method
  where id = uid;

  return (select * from public.profiles where id = uid);
end;
$$;

-- -------------------------------------------------------------------
-- RLS
-- -------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.study_assignments enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.pronunciation_attempts enable row level security;
alter table public.vocab_items enable row level security;
alter table public.vocab_srs enable row level security;
alter table public.review_logs enable row level security;
alter table public.prompts enable row level security;
alter table public.prompt_likes enable row level security;
alter table public.prompt_uses enable row level security;
alter table public.event_log enable row level security;

-- Profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
using (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid());

-- Assignments policies (read own)
drop policy if exists "assignments_select_own" on public.study_assignments;
create policy "assignments_select_own"
on public.study_assignments for select
using (user_id = auth.uid());

-- Conversations policies
drop policy if exists "conversations_crud_own" on public.conversations;
create policy "conversations_crud_own"
on public.conversations for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- Messages policies
drop policy if exists "messages_crud_own" on public.messages;
create policy "messages_crud_own"
on public.messages for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- Pronunciation policies
drop policy if exists "pron_select_own" on public.pronunciation_attempts;
create policy "pron_select_own"
on public.pronunciation_attempts for select
using (user_id = auth.uid());

drop policy if exists "pron_insert_own" on public.pronunciation_attempts;
create policy "pron_insert_own"
on public.pronunciation_attempts for insert
with check (user_id = auth.uid());

-- Vocab policies
drop policy if exists "vocab_crud_own" on public.vocab_items;
create policy "vocab_crud_own"
on public.vocab_items for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "srs_crud_own" on public.vocab_srs;
create policy "srs_crud_own"
on public.vocab_srs for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "review_logs_insert_own" on public.review_logs;
create policy "review_logs_insert_own"
on public.review_logs for insert
with check (user_id = auth.uid());

drop policy if exists "review_logs_select_own" on public.review_logs;
create policy "review_logs_select_own"
on public.review_logs for select
using (user_id = auth.uid());

-- Prompts policies:
-- Anyone signed-in can read public prompts
drop policy if exists "prompts_read_public" on public.prompts;
create policy "prompts_read_public"
on public.prompts for select
using (is_public = true);

-- Prompt creator can CRUD their prompts
drop policy if exists "prompts_crud_own" on public.prompts;
create policy "prompts_crud_own"
on public.prompts for all
using (created_by = auth.uid())
with check (created_by = auth.uid());

-- Likes/uses are per-user
drop policy if exists "prompt_likes_crud_own" on public.prompt_likes;
create policy "prompt_likes_crud_own"
on public.prompt_likes for all
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "prompt_uses_insert_own" on public.prompt_uses;
create policy "prompt_uses_insert_own"
on public.prompt_uses for insert
with check (user_id = auth.uid());

drop policy if exists "prompt_uses_select_own" on public.prompt_uses;
create policy "prompt_uses_select_own"
on public.prompt_uses for select
using (user_id = auth.uid());

-- Event log policies
drop policy if exists "event_insert_own" on public.event_log;
create policy "event_insert_own"
on public.event_log for insert
with check (user_id = auth.uid());

drop policy if exists "event_select_own" on public.event_log;
create policy "event_select_own"
on public.event_log for select
using (user_id = auth.uid());

-- Admin (service-role bypasses RLS by default; in-app admin export is checked at app layer)
