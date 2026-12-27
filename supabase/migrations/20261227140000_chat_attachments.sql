-- Additive: old VICBANGFIT clients keep using body and all previous messages remain unchanged.
alter table public.chat_messages
  add column if not exists attachment_type text,
  add column if not exists attachment_path text,
  add column if not exists attachment_duration_ms integer;

alter table public.chat_messages add constraint chat_attachment_valid check (
  (attachment_type is null and attachment_path is null and attachment_duration_ms is null)
  or (
    attachment_type is not null and attachment_type in ('photo','audio')
    and attachment_path is not null
    and (string_to_array(attachment_path,'/'))[1]=trainer_id::text
    and (string_to_array(attachment_path,'/'))[2]=client_id::text
    and (string_to_array(attachment_path,'/'))[3]=sender_id::text
    and cardinality(string_to_array(attachment_path,'/'))=4
    and (string_to_array(attachment_path,'/'))[4] ~ '^[0-9a-f-]{36}\.(jpg|png|webp|gif|m4a|mp3|webm|ogg|wav|aac)$'
    and (attachment_duration_ms is null or (attachment_type='audio' and attachment_duration_ms between 1 and 190000))
  )
);

create index if not exists chat_messages_recent_idx on public.chat_messages(trainer_id,client_id,created_at desc,id desc);
create index if not exists chat_messages_attachment_path_idx on public.chat_messages(attachment_path) where attachment_path is not null;

-- The bucket is intentionally private. Existing RLS rules on chat_messages remain unchanged.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('chat-attachments','chat-attachments',false,20971520,array[
  'image/jpeg','image/png','image/webp','image/gif',
  'audio/mp4','audio/m4a','audio/x-m4a','audio/mpeg','audio/webm','audio/ogg','audio/wav','audio/x-wav','audio/aac','video/mp4','video/webm'
])
on conflict(id) do nothing;

create policy "chat attachment upload by participant" on storage.objects
for insert to authenticated with check (
  bucket_id='chat-attachments'
  and cardinality(storage.foldername(name))=3
  and (storage.foldername(name))[3]=(select auth.uid())::text
  and exists (
    select 1 from public.trainer_clients tc
    where tc.trainer_id::text=(storage.foldername(objects.name))[1]
      and tc.client_id::text=(storage.foldername(objects.name))[2]
      and tc.status='active'
      and (tc.trainer_id=(select auth.uid()) or tc.client_id=(select auth.uid()))
  )
);

create policy "chat attachment read by participant" on storage.objects
for select to authenticated using (
  bucket_id='chat-attachments'
  and exists (
    select 1 from public.trainer_clients tc
    where tc.trainer_id::text=(storage.foldername(objects.name))[1]
      and tc.client_id::text=(storage.foldername(objects.name))[2]
      and tc.status='active'
      and (tc.trainer_id=(select auth.uid()) or tc.client_id=(select auth.uid()))
  )
  and (
    (storage.foldername(name))[3]=(select auth.uid())::text
    or exists(select 1 from public.chat_messages cm where cm.attachment_path=objects.name)
  )
);

-- A failed upload/insert may be cleaned up by its own sender, but sent attachments cannot be removed.
create policy "chat attachment cleanup own orphan" on storage.objects
for delete to authenticated using (
  bucket_id='chat-attachments'
  and (storage.foldername(name))[3]=(select auth.uid())::text
  and exists (
    select 1 from public.trainer_clients tc
    where tc.trainer_id::text=(storage.foldername(objects.name))[1]
      and tc.client_id::text=(storage.foldername(objects.name))[2]
      and tc.status='active'
      and (tc.trainer_id=(select auth.uid()) or tc.client_id=(select auth.uid()))
  )
  and not exists(select 1 from public.chat_messages cm where cm.attachment_path=objects.name)
);

-- Inbox summary is security invoker: owner and active relationship are checked by existing RLS.
create or replace function public.chat_trainer_inbox()
returns table(id uuid,trainer_id uuid,client_id uuid,sender_id uuid,body text,read_at timestamptz,created_at timestamptz,attachment_type text,attachment_path text,attachment_duration_ms integer,unread_count bigint)
language sql stable security invoker set search_path = ''
as $$
  select m.id,m.trainer_id,m.client_id,m.sender_id,m.body,m.read_at,m.created_at,
         m.attachment_type,m.attachment_path,m.attachment_duration_ms,
         (select count(*) from public.chat_messages u
           where u.trainer_id=tc.trainer_id and u.client_id=tc.client_id
             and u.sender_id<>auth.uid() and u.read_at is null)
  from public.trainer_clients tc
  cross join lateral (
    select cm.* from public.chat_messages cm
    where cm.trainer_id=tc.trainer_id and cm.client_id=tc.client_id
    order by cm.created_at desc,cm.id desc limit 1
  ) m
  where tc.trainer_id=auth.uid() and tc.status='active'
  order by m.created_at desc,m.id desc
$$;
revoke all on function public.chat_trainer_inbox() from public,anon;
grant execute on function public.chat_trainer_inbox() to authenticated;
