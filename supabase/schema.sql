-- Schema per App Presenze Scuola di Ballo
create extension if not exists pgcrypto;

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  last_name text,
  first_name text,
  birth_date date,
  gender text check (gender in ('M','F')),
  phone text,
  notes text,
  sections text[] not null default '{}',
  active boolean not null default true,
  cert_expiry date,
  created_at timestamptz not null default now()
);

create table if not exists memberships (
  student_id uuid not null references students(id) on delete cascade,
  season text not null,
  quota_paid boolean not null default false,
  quota_amount numeric(10,2),
  quota_method text check (quota_method in ('carta','contanti')),
  quota_date date,
  iscrizione boolean not null default false,
  privacy boolean not null default false,
  primary key (student_id, season)
);

create table if not exists packages (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  section text not null check (section in ('bg','folk')),
  size int not null check (size > 0),
  price numeric(10,2) not null default 0,
  method text not null check (method in ('carta','contanti')),
  purchased_on date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists trainings (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('bg','folk')),
  date date not null,
  slot text not null check (slot in ('mattina','pomeriggio','sera')),
  group_name text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists attendances (
  id uuid primary key default gen_random_uuid(),
  training_id uuid not null references trainings(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  kind text not null check (kind in ('pacchetto','singolo')),
  amount numeric(10,2) not null default 0,
  method text check (method in ('carta','contanti')),
  package_owner_id uuid references students(id) on delete set null, -- pacchetto di un altro corsista (vuoto = il suo)
  created_at timestamptz not null default now(),
  unique (training_id, student_id)
);

create index if not exists attendances_student_idx on attendances(student_id);
alter table attendances add column if not exists package_owner_id uuid references students(id) on delete set null;
create index if not exists attendances_owner_idx on attendances(package_owner_id);
create index if not exists packages_student_idx on packages(student_id);
alter table trainings add column if not exists group_name text;
create index if not exists trainings_section_date_idx on trainings(section, date);

-- Ingressi residui per corsista e sezione
create or replace view student_balances with (security_invoker = on) as
select st.id as student_id, sec.section,
  coalesce((select sum(p.size) from packages p where p.student_id = st.id and p.section = sec.section), 0)::int as bought,
  coalesce((select count(*) from attendances a join trainings t on t.id = a.training_id
            where coalesce(a.package_owner_id, a.student_id) = st.id and t.section = sec.section and a.kind = 'pacchetto'), 0)::int as used
from students st cross join (values ('bg'), ('folk')) as sec(section);

-- Sicurezza: solo utenti autenticati
alter table students enable row level security;
alter table memberships enable row level security;
alter table packages enable row level security;
alter table trainings enable row level security;
alter table attendances enable row level security;

do $$
declare t text;
begin
  foreach t in array array['students','memberships','packages','trainings','attendances'] loop
    execute format('drop policy if exists "auth_all" on %I', t);
    execute format('create policy "auth_all" on %I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

revoke all on students, memberships, packages, trainings, attendances, student_balances from anon;
grant select, insert, update, delete on students, memberships, packages, trainings, attendances to authenticated;
grant select on student_balances to authenticated;
create table if not exists seasons (
  label text primary key,
  start_date date not null unique
);
alter table seasons enable row level security;
drop policy if exists "auth_all" on seasons;
create policy "auth_all" on seasons for all to authenticated using (true) with check (true);
revoke all on seasons from anon;
grant select, insert, update, delete on seasons to authenticated;

