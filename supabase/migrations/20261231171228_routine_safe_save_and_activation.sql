-- Keep the current assignment until a complete replacement is explicitly activated.
-- All RPCs use caller privileges and the existing trainer RLS policies.
create or replace function app_private.routine_is_complete(p_id uuid)
returns boolean language sql stable set search_path = '' as $$
 select exists(select 1 from public.workout_days d where d.routine_id=p_id and not d.is_archived)
 and not exists(
  select 1 from public.workout_days d where d.routine_id=p_id and not d.is_archived
  and not (
   (d.cardio_enabled and d.cardio_minutes between 1 and 300)
   or exists(select 1 from public.workout_exercises e where e.workout_day_id=d.id and not e.is_archived)
  )
 )
 and not exists(
  select 1 from public.workout_days d join public.workout_exercises e on e.workout_day_id=d.id
  where d.routine_id=p_id and not d.is_archived and not e.is_archived
  and not exists(select 1 from public.workout_sets s where s.workout_exercise_id=e.id and not s.is_archived)
 );
$$;

-- An atomic save for explicit edits of the active routine. Keep identifiers for unchanged
-- exercises and their sets, archive removed rows, and rollback the entire edit on any error.
create or replace function public.save_active_routine_changes(p_routine_id uuid,p_expected_updated_at timestamptz,p_name text,p_goal text,p_days jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
 r public.routines; j jsonb; x jsonb; d public.workout_days; e public.workout_exercises;
 day_id uuid; ex_id uuid; old_ex_id uuid; old_day_id uuid; day_no int:=0; ex_no int; n int; i int;
 previous_flag text;
begin
 if auth.uid() is null or not app_private.is_trainer() then raise exception 'No autorizado'; end if;
 select * into r from public.routines where id=p_routine_id and trainer_id=auth.uid();
 if not found or not app_private.is_assigned_trainer(r.client_id) then raise exception 'Rutina no disponible'; end if;
 perform pg_advisory_xact_lock(hashtextextended(r.trainer_id::text||':'||r.client_id::text,0));
 select * into r from public.routines where id=p_routine_id and trainer_id=auth.uid() for update;
 if not found or r.status<>'active' or r.shared_source_routine_id is not null or r.updated_at is distinct from p_expected_updated_at then
  raise exception 'La rutina cambió. Vuelve a abrirla antes de guardar.';
 end if;
 if nullif(btrim(p_name),'') is null or jsonb_typeof(p_days) is distinct from 'array' or jsonb_array_length(p_days) not between 1 and 31 then raise exception 'Rutina incompleta'; end if;
 previous_flag:=current_setting('vicbangfit.routine_atomic',true);
 perform set_config('vicbangfit.routine_atomic','on',true);
 -- Archive temporarily to free unique positions; everything is invisible to other sessions until commit.
 update public.workout_sets s set is_archived=true where not s.is_archived and s.workout_exercise_id in
  (select w.id from public.workout_exercises w join public.workout_days a on a.id=w.workout_day_id where a.routine_id=r.id and not a.is_archived and not w.is_archived);
 update public.workout_exercises w set is_archived=true where not w.is_archived and w.workout_day_id in
  (select a.id from public.workout_days a where a.routine_id=r.id and not a.is_archived);
 update public.workout_days set is_archived=true where routine_id=r.id and not is_archived;
 for j in select value from jsonb_array_elements(p_days) loop
  day_no:=day_no+1; old_day_id:=nullif(j->>'id','')::uuid; day_id:=null;
  d:=jsonb_populate_record(null::public.workout_days,j);
  if nullif(btrim(d.name),'') is null or jsonb_typeof(j->'exercises') is distinct from 'array' then raise exception 'Día inválido'; end if;
  if old_day_id is not null then
   select id into day_id from public.workout_days where id=old_day_id and routine_id=r.id and is_archived;
   if day_id is null then raise exception 'Día ajeno o duplicado'; end if;
   update public.workout_days set day_number=day_no,name=d.name,weekday=d.weekday,reminder_time=d.reminder_time,
    cardio_enabled=coalesce(d.cardio_enabled,false),cardio_machine=d.cardio_machine,cardio_minutes=d.cardio_minutes,
    cardio_intensity=d.cardio_intensity,cardio_timing=d.cardio_timing,cardio_speed=d.cardio_speed,cardio_incline=d.cardio_incline,
    cardio_resistance=d.cardio_resistance,cardio_notes=d.cardio_notes,is_archived=false where id=day_id;
  else
   insert into public.workout_days(routine_id,day_number,name,weekday,reminder_time,cardio_enabled,cardio_machine,cardio_minutes,cardio_intensity,cardio_timing,cardio_speed,cardio_incline,cardio_resistance,cardio_notes)
    values(r.id,day_no,d.name,d.weekday,d.reminder_time,coalesce(d.cardio_enabled,false),d.cardio_machine,d.cardio_minutes,d.cardio_intensity,d.cardio_timing,d.cardio_speed,d.cardio_incline,d.cardio_resistance,d.cardio_notes) returning id into day_id;
  end if;
  ex_no:=0;
  for x in select value from jsonb_array_elements(j->'exercises') loop
   ex_no:=ex_no+1; old_ex_id:=nullif(x->>'id','')::uuid; ex_id:=null;
   e:=jsonb_populate_record(null::public.workout_exercises,x);
   n:=(x->>'sets')::int;
   if e.exercise_id is null or n is null or n not between 1 and 100 then raise exception 'Ejercicio o series inválidas'; end if;
   if old_ex_id is not null then
    -- Reuse only an exercise on the same day, with the same exercise identity.
    if not exists(select 1 from public.workout_exercises where id=old_ex_id and workout_day_id=day_id and is_archived) then raise exception 'Ejercicio ajeno o duplicado'; end if;
    select id into ex_id from public.workout_exercises where id=old_ex_id and workout_day_id=day_id and exercise_id=e.exercise_id and is_archived;
   end if;
   if ex_id is null then
    insert into public.workout_exercises(workout_day_id,exercise_id,exercise_order,rest_seconds,notes)
    values(day_id,e.exercise_id,ex_no,e.rest_seconds,e.notes) returning id into ex_id;
   else
    update public.workout_exercises set exercise_order=ex_no,rest_seconds=e.rest_seconds,notes=e.notes,is_archived=false where id=ex_id;
   end if;
   for i in 1..n loop
    -- Prefer the exact active set captured at the start; never delete sets with logs.
    update public.workout_sets set is_archived=false,target_reps_min=(x->>'min')::int,target_reps_max=(x->>'max')::int,target_rir=(x->>'rir')::numeric
    where id=(select s.id from public.workout_sets s where s.workout_exercise_id=ex_id and s.set_number=i and s.id in
       (select value::uuid from jsonb_array_elements_text(coalesce(x->'set_ids','[]'::jsonb))) order by s.created_at desc limit 1);
    if not found then
     insert into public.workout_sets(workout_exercise_id,set_number,target_reps_min,target_reps_max,target_rir)
      values(ex_id,i,(x->>'min')::int,(x->>'max')::int,(x->>'rir')::numeric);
    end if;
   end loop;
  end loop;
 end loop;
 if not app_private.routine_is_complete(r.id) then raise exception 'Faltan días, ejercicios o series. No se modificó la rutina anterior.'; end if;
 update public.routines set name=p_name,goal=p_goal,updated_at=now() where id=r.id;
 perform public.sync_shared_routine(r.id);
 perform set_config('vicbangfit.routine_atomic',coalesce(previous_flag,''),true);
 return r.id;
end $$;
revoke all on function public.save_active_routine_changes(uuid,timestamptz,text,text,jsonb) from public, anon;
grant execute on function public.save_active_routine_changes(uuid,timestamptz,text,text,jsonb) to authenticated;

-- Explicit activation: all children must be valid before replacing the current routine.
create or replace function public.activate_routine_block(p_routine_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare r public.routines; old_id uuid; previous_flag text;
begin
 if auth.uid() is null or not app_private.is_trainer() then raise exception 'No autorizado'; end if;
 select * into r from public.routines where id=p_routine_id and trainer_id=auth.uid();
 if not found or not app_private.is_assigned_trainer(r.client_id) then raise exception 'Rutina no encontrada o sin permisos'; end if;
 perform pg_advisory_xact_lock(hashtextextended(r.trainer_id::text||':'||r.client_id::text,0));
 select * into r from public.routines where id=p_routine_id and trainer_id=auth.uid() for update;
 if not found then raise exception 'Rutina no encontrada'; end if;
 if r.status='active' then return; end if;
 if r.status<>'draft' then raise exception 'Solo se puede activar un borrador'; end if;
 if not app_private.routine_is_complete(r.id) then raise exception 'Borrador incompleto: revisa todos los días, ejercicios y series. La rutina anterior sigue activa.'; end if;
 previous_flag:=current_setting('vicbangfit.routine_atomic',true);
 perform set_config('vicbangfit.routine_atomic','on',true);
 for old_id in select id from public.routines where trainer_id=r.trainer_id and client_id=r.client_id and status='active' order by id loop
  perform public.detach_shared_routine(old_id);
 end loop;
 update public.routines set status='completed',updated_at=now() where trainer_id=r.trainer_id and client_id=r.client_id and status='active' and id<>r.id;
 update public.routines set status='active',start_date=current_date,end_date=current_date+27,updated_at=now() where id=r.id;
 perform set_config('vicbangfit.routine_atomic',coalesce(previous_flag,''),true);
end $$;

-- Expiry is a review milestone, not a reason to remove the client's plan.
create or replace function app_private.process_routine_blocks()
returns integer language plpgsql set search_path = '' as $$
begin
 insert into public.notifications(user_id,type,title,body,data)
 select r.trainer_id,'routine_block_ending','Bloque de entrenamiento a punto de terminar',
  coalesce(p.full_name,p.email,'Cliente')||' termina su bloque «'||r.name||'» en 3 días. Prepara el siguiente; el actual seguirá activo.',
  jsonb_build_object('routine_id',r.id,'client_id',r.client_id,'end_date',r.end_date,'action','create_next_routine')
 from public.routines r left join public.profiles p on p.id=r.client_id
 where r.status='active' and r.end_date=current_date+3 and not exists
  (select 1 from public.notifications n where n.user_id=r.trainer_id and n.type='routine_block_ending' and n.data->>'routine_id'=r.id::text and n.data->>'end_date'=r.end_date::text);
 insert into public.notifications(user_id,type,title,body,data)
 select r.trainer_id,'routine_block_complete','Bloque pendiente de revisión',
  coalesce(p.full_name,p.email,'Cliente')||' ha terminado la duración prevista de «'||r.name||'». Su rutina sigue activa hasta que actives la siguiente.',
  jsonb_build_object('routine_id',r.id,'client_id',r.client_id,'start_date',r.start_date,'end_date',r.end_date,'action','create_next_routine')
 from public.routines r left join public.profiles p on p.id=r.client_id
 where r.status='active' and r.end_date<current_date and not exists
  (select 1 from public.notifications n where n.user_id=r.trainer_id and n.type='routine_block_complete' and n.data->>'routine_id'=r.id::text and n.data->>'end_date'=r.end_date::text);
 return 0;
end $$;

-- Old app builds cannot remove active content using separate, non-atomic requests.
create or replace function app_private.guard_active_routine_contents()
returns trigger language plpgsql set search_path='' as $$
declare rid uuid; parent_id uuid; previous_parent uuid; active_found boolean;
begin
 if current_user not in ('authenticated','anon') or current_setting('vicbangfit.routine_atomic',true)='on' then
  if TG_OP='DELETE' then return old; else return new; end if;
 end if;
 -- Detaching a shared routine changes only linkage metadata, not content.
 if TG_OP='UPDATE' and (to_jsonb(new)-'updated_at'-'shared_source_day_id'-'shared_source_exercise_id'-'shared_source_set_id')=
  (to_jsonb(old)-'updated_at'-'shared_source_day_id'-'shared_source_exercise_id'-'shared_source_set_id') then return new; end if;
 if TG_TABLE_NAME='workout_days' then
  if TG_OP<>'INSERT' then previous_parent:=old.routine_id; end if;
  if TG_OP<>'DELETE' then parent_id:=new.routine_id; end if;
  active_found:=exists(select 1 from public.routines where id in (parent_id,previous_parent) and status='active');
 elsif TG_TABLE_NAME='workout_exercises' then
  if TG_OP<>'INSERT' then previous_parent:=old.workout_day_id; end if;
  if TG_OP<>'DELETE' then parent_id:=new.workout_day_id; end if;
  active_found:=exists(select 1 from public.workout_days d join public.routines r on r.id=d.routine_id where d.id in (parent_id,previous_parent) and r.status='active');
 else
  if TG_OP<>'INSERT' then previous_parent:=old.workout_exercise_id; end if;
  if TG_OP<>'DELETE' then parent_id:=new.workout_exercise_id; end if;
  active_found:=exists(select 1 from public.workout_exercises e join public.workout_days d on d.id=e.workout_day_id join public.routines r on r.id=d.routine_id where e.id in (parent_id,previous_parent) and r.status='active');
 end if;
 if active_found then raise exception 'Rutina activa protegida. Actualiza VICBANGFIT para guardar cambios de forma segura.'; end if;
 if TG_OP='DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists guard_active_routine_contents on public.workout_days;
create trigger guard_active_routine_contents before insert or update or delete on public.workout_days for each row execute function app_private.guard_active_routine_contents();
drop trigger if exists guard_active_routine_contents on public.workout_exercises;
create trigger guard_active_routine_contents before insert or update or delete on public.workout_exercises for each row execute function app_private.guard_active_routine_contents();
drop trigger if exists guard_active_routine_contents on public.workout_sets;
create trigger guard_active_routine_contents before insert or update or delete on public.workout_sets for each row execute function app_private.guard_active_routine_contents();

-- A direct legacy UPDATE cannot abandon an active assignment. The dedicated archive
-- action remains available only through an explicit, confirmed RPC.
create or replace function app_private.guard_active_routine_status()
returns trigger language plpgsql set search_path='' as $$
begin
 if current_user in ('authenticated','anon') and current_setting('vicbangfit.routine_atomic',true) is distinct from 'on' then
  if TG_OP='INSERT' then
   if new.status='active' then raise exception 'Activa primero un borrador completo'; end if;
  elsif TG_OP='DELETE' then
   if old.status='active' then raise exception 'No se puede eliminar una rutina activa'; end if;
  elsif (old.status='active' and (new.status<>old.status or new.client_id<>old.client_id or new.trainer_id<>old.trainer_id)) or (new.status='active' and old.status<>new.status) then
   raise exception 'Utiliza Activar rutina o Archivar con confirmación';
  end if;
 end if;
 if TG_OP='DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists guard_active_routine_status on public.routines;
create trigger guard_active_routine_status before insert or update or delete on public.routines for each row execute function app_private.guard_active_routine_status();

create or replace function public.archive_routine_safely(p_routine_id uuid,p_confirm_no_active boolean default false)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.routines; previous_flag text;
begin
 if auth.uid() is null or not app_private.is_trainer() then raise exception 'No autorizado'; end if;
 select * into r from public.routines where id=p_routine_id and trainer_id=auth.uid();
 if not found or not app_private.is_assigned_trainer(r.client_id) then raise exception 'Rutina no disponible'; end if;
 perform pg_advisory_xact_lock(hashtextextended(r.trainer_id::text||':'||r.client_id::text,0));
 select * into r from public.routines where id=p_routine_id and trainer_id=auth.uid() for update;
 if not found then raise exception 'Rutina no disponible'; end if;
 if r.status='active' and p_confirm_no_active is distinct from true then raise exception 'El cliente se quedaría sin rutina activa'; end if;
 previous_flag:=current_setting('vicbangfit.routine_atomic',true);
 perform set_config('vicbangfit.routine_atomic','on',true);
 perform public.detach_shared_routine(r.id);
 update public.routines set status='archived',updated_at=now() where id=r.id;
 perform set_config('vicbangfit.routine_atomic',coalesce(previous_flag,''),true);
end $$;
revoke all on function public.archive_routine_safely(uuid,boolean) from public, anon;
grant execute on function public.archive_routine_safely(uuid,boolean) to authenticated;

-- Shared assignment and synchronization also run atomically under their existing authorization checks.
CREATE OR REPLACE FUNCTION public.sync_shared_routine(p_source uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare src public.routines; dst public.routines; d public.workout_days; e public.workout_exercises;
 did uuid; eid uuid; n integer:=0; previous_flag text;
begin
 if auth.uid() is null or not app_private.is_trainer() then raise exception 'Solo el entrenador puede compartir rutinas'; end if;
 select * into src from public.routines where id=p_source and trainer_id=auth.uid() for update;
 if not found or src.shared_source_routine_id is not null or src.status<>'active' or not app_private.is_assigned_trainer(src.client_id) then raise exception 'Rutina principal no disponible'; end if;
 if not app_private.routine_is_complete(src.id) then raise exception 'La rutina principal está incompleta'; end if;
 previous_flag:=current_setting('vicbangfit.routine_atomic',true);
 perform set_config('vicbangfit.routine_atomic','on',true);
 for dst in select * from public.routines where shared_source_routine_id=src.id and trainer_id=auth.uid() and status='active' order by id for update loop
  if not app_private.is_assigned_trainer(dst.client_id) then raise exception 'Desvincula primero los clientes que ya no están asignados'; end if;
  update public.routines set name=src.name,goal=src.goal,start_date=src.start_date,end_date=src.end_date,block_number=src.block_number,updated_at=now() where id=dst.id;
  -- Archive removals; never delete records referenced by individual workout logs.
  update public.workout_days t set is_archived=true where t.routine_id=dst.id and t.shared_source_day_id is not null and not exists(select 1 from public.workout_days x where x.id=t.shared_source_day_id and x.routine_id=src.id and not x.is_archived);
  for d in select * from public.workout_days where routine_id=src.id and not is_archived order by day_number loop
   insert into public.workout_days(routine_id,shared_source_day_id,day_number,name,notes,weekday,reminder_time,cardio_enabled,cardio_machine,cardio_minutes,cardio_intensity,cardio_timing,cardio_incline,cardio_speed,cardio_resistance,cardio_notes,is_archived) values(dst.id,d.id,d.day_number,d.name,d.notes,d.weekday,d.reminder_time,d.cardio_enabled,d.cardio_machine,d.cardio_minutes,d.cardio_intensity,d.cardio_timing,d.cardio_incline,d.cardio_speed,d.cardio_resistance,d.cardio_notes,false)
   on conflict(routine_id,shared_source_day_id) do update set day_number=excluded.day_number,name=excluded.name,notes=excluded.notes,weekday=excluded.weekday,reminder_time=excluded.reminder_time,cardio_enabled=excluded.cardio_enabled,cardio_machine=excluded.cardio_machine,cardio_minutes=excluded.cardio_minutes,cardio_intensity=excluded.cardio_intensity,cardio_timing=excluded.cardio_timing,cardio_incline=excluded.cardio_incline,cardio_speed=excluded.cardio_speed,cardio_resistance=excluded.cardio_resistance,cardio_notes=excluded.cardio_notes,is_archived=excluded.is_archived returning id into did;
   update public.workout_exercises t set is_archived=true where t.workout_day_id=did and t.shared_source_exercise_id is not null and not exists(select 1 from public.workout_exercises x where x.id=t.shared_source_exercise_id and x.workout_day_id=d.id and not x.is_archived);
   for e in select * from public.workout_exercises where workout_day_id=d.id and not is_archived order by exercise_order loop
   insert into public.workout_exercises(workout_day_id,shared_source_exercise_id,exercise_id,exercise_order,rest_seconds,tempo,notes,is_archived) values(did,e.id,e.exercise_id,e.exercise_order,e.rest_seconds,e.tempo,e.notes,false)
   on conflict(workout_day_id,shared_source_exercise_id) do update set exercise_id=excluded.exercise_id,exercise_order=excluded.exercise_order,rest_seconds=excluded.rest_seconds,tempo=excluded.tempo,notes=excluded.notes,is_archived=excluded.is_archived returning id into eid;
    update public.workout_sets t set is_archived=true where t.workout_exercise_id=eid and t.shared_source_set_id is not null and not exists(select 1 from public.workout_sets x where x.id=t.shared_source_set_id and x.workout_exercise_id=e.id and not x.is_archived);
   insert into public.workout_sets(workout_exercise_id,shared_source_set_id,set_number,target_reps_min,target_reps_max,target_rir,is_warmup,notes,is_archived)
   select eid,st.id,st.set_number,st.target_reps_min,st.target_reps_max,st.target_rir,st.is_warmup,st.notes,false
   from public.workout_sets st where st.workout_exercise_id=e.id and not st.is_archived
   on conflict(workout_exercise_id,shared_source_set_id) do update set set_number=excluded.set_number,target_reps_min=excluded.target_reps_min,target_reps_max=excluded.target_reps_max,target_rir=excluded.target_rir,is_warmup=excluded.is_warmup,notes=excluded.notes,is_archived=excluded.is_archived;
   end loop;
  end loop;
  n:=n+1;
 end loop;
 perform set_config('vicbangfit.routine_atomic',coalesce(previous_flag,''),true);
 return n;
end; $function$
;
CREATE OR REPLACE FUNCTION public.share_training_routine(p_source uuid, p_clients uuid[], p_link boolean, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare src public.routines; cid uuid; rid uuid; old_id uuid; created_ids uuid[]:='{}'; previous_flag text;
begin
 if auth.uid() is null or not app_private.is_trainer() then raise exception 'Solo el entrenador puede compartir rutinas'; end if;
 select * into src from public.routines where id=p_source and trainer_id=auth.uid() for update;
 if not found or src.status<>'active' or src.shared_source_routine_id is not null or not app_private.is_assigned_trainer(src.client_id) then raise exception 'Selecciona la rutina principal activa del grupo'; end if;
 if p_request is null or p_clients is null or cardinality(p_clients)<1 or cardinality(p_clients)>100 or p_link is null then raise exception 'Selecciona entre 1 y 100 clientes'; end if;
 -- Validate the entire selection before writing anything. No gender-based restrictions.
 if exists(select 1 from unnest(p_clients) c where c is null or c=src.client_id or not exists(select 1 from public.trainer_clients tc where tc.client_id=c and tc.trainer_id=auth.uid() and tc.status='active' and tc.service_training)) then raise exception 'Solo puedes elegir clientes propios con entrenamiento activo'; end if;
 if not app_private.routine_is_complete(src.id) then raise exception 'La rutina principal está incompleta'; end if;
 previous_flag:=current_setting('vicbangfit.routine_atomic',true);
 perform set_config('vicbangfit.routine_atomic','on',true);
 for cid in select distinct c from unnest(p_clients) c order by c loop
  rid:=null;
  select id into rid from public.routines where trainer_id=auth.uid() and client_id=cid and (shared_request_id=p_request or (p_link and shared_source_routine_id=src.id and status='active')) limit 1;
  if rid is null then
   -- Explicitly confirmed in the assignment dialog; all previous history is retained.
   for old_id in select id from public.routines where trainer_id=auth.uid() and client_id=cid and status='active' order by id loop
    perform public.detach_shared_routine(old_id);
   end loop;
   update public.routines set status='archived',updated_at=now() where trainer_id=auth.uid() and client_id=cid and status='active';
   insert into public.routines(trainer_id,client_id,name,goal,status,start_date,end_date,block_number,shared_source_routine_id,shared_request_id)
    values(auth.uid(),cid,src.name,src.goal,'active',src.start_date,src.end_date,src.block_number,src.id,p_request) returning id into rid;
  end if;
  created_ids:=array_append(created_ids,rid);
 end loop;
 perform public.sync_shared_routine(src.id);
 if not p_link then
  update public.routines set shared_source_routine_id=null where id=any(created_ids) and shared_request_id=p_request;
 end if;
 perform set_config('vicbangfit.routine_atomic',coalesce(previous_flag,''),true);
 return to_jsonb(created_ids);
end; $function$
;
