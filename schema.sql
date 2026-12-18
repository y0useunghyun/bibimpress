create schema if not exists private;
revoke all on schema private from public;

create table private.book_tickets (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '1 hour'
);

create domain public.bibim_name as text
  check (value in ('주희', '다영', '승현', '예슬', '희연', '태환', '혜린', '혜진', '명선', '승재', '연미'));

create table public.book_comments (
  id bigint generated always as identity primary key,
  book text not null check (book ~ '^book-[0-9]{1,3}$'),
  name public.bibim_name not null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table public.books (
  id bigint generated always as identity (start with 6) primary key,
  folder uuid not null unique,
  name public.bibim_name not null,
  title text not null check (char_length(btrim(title)) between 1 and 300),
  author text not null check (char_length(btrim(author)) between 1 and 300),
  publisher text not null default '' check (char_length(publisher) <= 100),
  body text not null check (char_length(btrim(body)) between 1 and 3000),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 31),
  created_at timestamptz not null default now()
);

alter table public.book_comments enable row level security;
alter table public.books enable row level security;
create policy "book_comments_read" on public.book_comments for select to anon using (true);
create policy "books_read" on public.books for select to anon using (true);
revoke all on public.book_comments, public.books from anon, authenticated;
grant select on public.book_comments, public.books to anon;

create function public.add_book_comment(p_book text, p_name text, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.book_comments where created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'slow_down';
  end if;
  insert into public.book_comments (book, name, body) values (p_book, p_name, btrim(p_body));
end;
$$;

create function public.start_book()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_folder uuid;
begin
  delete from private.book_tickets where created_at < now() - interval '1 day';
  if (select count(*) from private.book_tickets) >= 20 then
    raise exception 'slow_down';
  end if;
  insert into private.book_tickets default values returning id into v_folder;
  return v_folder;
end;
$$;

create function public.can_upload_book_photo(p_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_path ~ '^[0-9a-f-]{36}/([0-9]|[12][0-9]|30)\.jpeg$'
    and exists (
      select 1 from private.book_tickets
      where id::text = split_part(p_path, '/', 1) and expires_at > now()
    );
$$;

create function public.add_book(
  p_folder uuid, p_name text, p_title text, p_author text, p_publisher text, p_body text, p_photos jsonb
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  update private.book_tickets set expires_at = now() where id = p_folder and expires_at > now();
  if not found then
    raise exception 'expired';
  end if;
  insert into public.books (folder, name, title, author, publisher, body, photos)
  values (
    p_folder, p_name, btrim(p_title), btrim(p_author), btrim(coalesce(p_publisher, '')), btrim(p_body),
    (
      select coalesce(jsonb_agg(jsonb_build_object('n', photo.n, 'w', photo.w, 'h', photo.h) order by photo.n), '[]')
      from jsonb_to_recordset(p_photos) as photo(n int, w int, h int)
      where photo.n between 0 and 30 and photo.w between 1 and 4000 and photo.h between 1 and 4000
    )
  )
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.add_book_comment(text, text, text) from public, anon, authenticated;
revoke all on function public.start_book() from public, anon, authenticated;
revoke all on function public.can_upload_book_photo(text) from public, anon, authenticated;
revoke all on function public.add_book(uuid, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.add_book_comment(text, text, text) to anon;
grant execute on function public.start_book() to anon;
grant execute on function public.can_upload_book_photo(text) to anon;
grant execute on function public.add_book(uuid, text, text, text, text, text, jsonb) to anon;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('books', 'books', true, 2097152, array['image/jpeg']);

create policy "book_photos_add" on storage.objects for insert to anon
with check (bucket_id = 'books' and public.can_upload_book_photo(name));

create table public.guestbook (
  id bigint generated always as identity primary key,
  name text not null check (char_length(btrim(name)) between 1 and 20),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

alter table public.guestbook enable row level security;
create policy "guestbook_read" on public.guestbook for select to anon using (true);
revoke all on public.guestbook from anon, authenticated;
grant select on public.guestbook to anon;

create function public.add_guest(p_name text, p_body text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
begin
  if (select count(*) from public.guestbook where created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'slow_down';
  end if;
  insert into public.guestbook (name, body) values (btrim(p_name), btrim(p_body)) returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.add_guest(text, text) from public, anon, authenticated;
grant execute on function public.add_guest(text, text) to anon;
