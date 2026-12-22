-- The Malay of the learning content: notes, questions, missions, games and labs.
-- The website asks for the Malay of the texts that it shows. A user must send the exact English
-- text, so nobody can use this to list the questions or their explanations.
-- Run content_admin.sql first. Safe to run more than once.
begin;

do $$
begin
  if to_regprocedure('public.is_content_admin()') is null then
    raise exception 'Please run content_admin.sql first, then run this file again.';
  end if;
end;
$$;

create table if not exists public.content_translations (
  id text generated always as (md5(english)) stored primary key,
  english text not null,
  malay text not null,                    -- empty: an admin removed it
  edited boolean not null default false,  -- an admin changed it, so an SQL file must not replace it
  updated_at timestamptz not null default now()
);
alter table public.content_translations enable row level security;
revoke all on public.content_translations from anon, authenticated;

-- { English: Malay } for the texts that have Malay.
create or replace function public.translate(p_texts text[])
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Please log in first.';
  end if;
  if cardinality(p_texts) > 500 then
    raise exception 'Too many texts at once.';
  end if;
  return (
    select coalesce(jsonb_object_agg(c.english, c.malay), '{}'::jsonb)
    from public.content_translations c
    where c.id in (select md5(x) from unnest(p_texts) x) and c.malay <> ''
  );
end;
$$;

-- p_texts: { English: Malay }. An empty Malay removes it, and the text is shown in English.
create or replace function public.save_translations(p_texts jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_content_admin() then
    raise exception 'Only an admin can change the Malay text.';
  end if;
  if jsonb_typeof(p_texts) is distinct from 'object' then
    raise exception 'The Malay text is not in the right format.';
  end if;
  insert into public.content_translations (english, malay, edited)
  select x.key, btrim(coalesce(x.value, ''), E' \n\r\t'), true
  from jsonb_each_text(p_texts) x
  where btrim(x.key) <> ''
  on conflict (id) do update set malay = excluded.malay, edited = true, updated_at = now();
end;
$$;

revoke all on function public.translate(text[]), public.save_translations(jsonb) from public, anon, authenticated;
grant execute on function public.translate(text[]), public.save_translations(jsonb) to authenticated;

commit;

notify pgrst, 'reload schema';

select 'Malay content is ready' as result;
