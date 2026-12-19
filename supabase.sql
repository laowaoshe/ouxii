-- Run once on a new Supabase project.
begin;
create table public.profiles(
 id uuid primary key references auth.users on delete cascade,
 name text not null check(length(trim(name)) between 1 and 45), dob date not null check(age(current_date,dob) >= interval '18 years' and age(current_date,dob)<interval '120 years'),
 gender text not null check(gender in ('Woman','Man','Nonbinary')),preference text not null check(preference in ('Woman','Man','Nonbinary','Everyone')),
 city text not null check(length(trim(city)) between 1 and 150),lat float8 check(lat between -90 and 90),lon float8 check(lon between -180 and 180),
 photos text[] not null default '{}' check(cardinality(photos)<=6),bio text not null default '' check(length(bio)<=350),interests text[] not null default '{}',radius int not null default 30 check(radius between 1 and 250),video text not null default ''
);
-- Reject cross-account object paths and remote tracking URLs.
create function public.check_media() returns trigger language plpgsql set search_path='' as $$
declare item text;
begin
 foreach item in array new.photos loop
  if item is null or (item !~ ('^'||new.id::text||'/[0-9a-f-]{36}$') and item !~ '^https://lh[0-9]+[.]googleusercontent[.]com/') then raise exception 'Invalid photo source'; end if;
 end loop;
 if new.video<>'' and new.video !~ ('^'||new.id::text||'/[0-9a-f-]{36}$') then raise exception 'Invalid video source'; end if;
 return new;
end; $$;
create trigger validate_media before insert or update on public.profiles for each row execute function public.check_media();
create table public.reactions(actor uuid references public.profiles on delete cascade, recipient uuid references public.profiles on delete cascade, kind text not null check(kind in ('like','super','pass','report','block')), primary key(actor,recipient),check(actor<>recipient));
create table public.matches(id uuid primary key default gen_random_uuid(),a uuid not null references public.profiles on delete cascade,b uuid not null references public.profiles on delete cascade,unique(a,b),check(a<b));
create table public.messages(id bigint generated always as identity primary key,room uuid not null references public.matches on delete cascade,sender uuid not null references public.profiles on delete cascade,body text not null check(length(trim(body)) between 1 and 1500),created_at timestamptz default now());
create index messages_room on public.messages(room,id);
alter table public.profiles enable row level security;
alter table public.reactions enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;
revoke all on public.profiles,public.reactions,public.matches,public.messages from anon,authenticated;
grant select,insert,update on public.profiles to authenticated;
grant select on public.matches to authenticated;
grant select,insert on public.messages to authenticated;
create policy own_profile on public.profiles for all to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy participants on public.matches for select to authenticated using(auth.uid() in(a,b));
create policy read_chat on public.messages for select to authenticated using(exists(select from public.matches where id=room));
create policy send_chat on public.messages for insert to authenticated with check(sender=auth.uid() and exists(select from public.matches where id=room));
alter publication supabase_realtime add table public.messages;

-- Never return raw birth dates or coordinates, even to a match.
create function public.browse(chats boolean,km_limit int,min_age int,max_age int,city_filter text)
returns table(id uuid,name text,age int,city text,photos text[],video text,bio text,interests text[],km int,room uuid)
language sql stable security definer set search_path='' as $$
 with pool as (select p.id,p.name,date_part('year',age(p.dob))::int as years,p.city,p.photos,p.video,p.bio,p.interests,m.id room,
 lower(trim(split_part(p.city,',',1)))=lower(trim(split_part(u.city,',',1))) as local_city,
 case when p.lat is not null and u.lat is not null and p.lon is not null and u.lon is not null then
 greatest(1,round(12742*asin(sqrt(least(1,power(sin(radians(p.lat-u.lat)/2),2)+cos(radians(u.lat))*cos(radians(p.lat))*power(sin(radians(p.lon-u.lon)/2),2)))))::int) end as distance
 from public.profiles u join public.profiles p on u.id<>p.id
 left join public.matches m on m.a=least(u.id,p.id) and m.b=greatest(u.id,p.id)
 where u.id=auth.uid() and ((chats and m.id is not null) or (not chats and cardinality(p.photos)>0 and
 (u.preference='Everyone' or u.preference=p.gender) and (p.preference='Everyone' or p.preference=u.gender)
 and not exists(select from public.reactions r where (r.actor=u.id and r.recipient=p.id) or (r.actor=p.id and r.recipient=u.id and r.kind in ('block','report'))))))
 select q.id,q.name,q.years,q.city,q.photos,q.video,q.bio,q.interests,q.distance,q.room from pool q
 where chats or (q.years between greatest(18,min_age) and max_age and (city_filter='' or lower(q.city) like lower(city_filter)||'%') and
 ((q.distance is null and q.local_city) or q.distance<=least(km_limit,250))) order by q.local_city desc,q.distance,q.id limit 100;
$$;
create function public.react_to(target uuid,action text) returns uuid language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid(); lo uuid:=least(actor_id,target); hi uuid:=greatest(actor_id,target); result uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended(lo::text||hi::text,0));
 if action in ('block','report') then
  delete from public.matches where a=lo and b=hi;
  insert into public.reactions values(actor_id,target,action) on conflict(actor,recipient) do update set kind=excluded.kind where reactions.kind<>'report';
  return null;
 end if;
 if exists(select from public.reactions where actor=target and recipient=actor_id and kind in ('block','report')) then return null; end if;
 insert into public.reactions values(actor_id,target,action);
 if action in ('like','super') and exists(select from public.reactions where actor=target and recipient=actor_id and kind in ('like','super')) then
  insert into public.matches(a,b) values(lo,hi) returning id into result;
 end if;
 return result;
end; $$;
create function public.delete_me() returns void language sql security definer set search_path='' as $$delete from auth.users where id=auth.uid()$$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('media','media',false,10000000,array['image/jpeg','video/mp4']);
create function public.visible_media(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles p join public.profiles u on u.id=auth.uid() where p.id::text=split_part(path,'/',1) and (path=any(p.photos) or p.video=path) and not exists(select from public.reactions where actor in(u.id,p.id) and recipient in(u.id,p.id) and kind in('report','block')))
$$;
create policy own_media on storage.objects for all to authenticated using(bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='media' and (storage.foldername(name))[1]=auth.uid()::text);
create policy view_media on storage.objects for select to authenticated using(bucket_id='media' and public.visible_media(name));
revoke execute on function public.browse(boolean,int,int,int,text),public.react_to(uuid,text),public.delete_me(),public.visible_media(text) from public,anon;
grant execute on function public.browse(boolean,int,int,int,text),public.react_to(uuid,text),public.delete_me(),public.visible_media(text) to authenticated;
commit;
