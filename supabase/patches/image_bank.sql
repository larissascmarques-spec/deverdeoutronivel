create table don_private.bank_editors(email text primary key check(email=lower(trim(email))),created_at timestamptz not null default now());
alter table don_private.bank_editors enable row level security;
revoke all on don_private.bank_editors from public,anon,authenticated;
insert into don_private.bank_editors(email) values('talitafpublicitaria@gmail.com');
create function public.don_is_bank_editor(p_user_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=p_user_id and (lower(u.email)='larissasc.marques@gmail.com' or exists(select 1 from don_private.bank_editors e where e.email=lower(u.email))));
$$;
revoke all on function public.don_is_bank_editor(uuid) from public,anon,authenticated;
grant execute on function public.don_is_bank_editor(uuid) to service_role;
create or replace function public.don_user_has_access(p_user_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.don_is_bank_editor(p_user_id) or exists(select 1 from don_private.access_grants g join auth.users u on lower(u.email)=g.email where u.id=p_user_id and g.status='active');
$$;
create or replace function public.don_has_access() returns boolean language sql stable security definer set search_path='' as $$select public.don_user_has_access((select auth.uid()))$$;
create or replace function public.don_redeem_access_ticket(p_hash text) returns text language plpgsql security definer set search_path='' as $$
declare v_email text;begin
 update don_private.access_tickets t set consumed_at=now() from auth.users u where t.token_hash=p_hash and t.user_id=u.id and t.expires_at>now() and t.consumed_at is null and public.don_user_has_access(t.user_id) returning lower(u.email) into v_email;return v_email;
end $$;
create table don_private.bank_images(
 id uuid primary key default gen_random_uuid(),title text not null check(length(title) between 1 and 160),
 digest text not null unique check(digest ~ '^[a-f0-9]{64}$'),object_path text not null unique,
 byte_size bigint not null check(byte_size between 1 and 26214400),mime text not null check(mime in ('image/png','image/jpeg')),
 width int,height int,ready boolean not null default false,created_at timestamptz not null default now()
);
create table don_private.bank_exercises(
 id uuid primary key default gen_random_uuid(),image_id uuid not null references don_private.bank_images(id),
 year int not null check(year between 1 and 5),subject_id text not null check(subject_id in ('matematica','lingua-portuguesa','ciencias','historia','geografia')),
 skill_code text not null references public.don_bncc_skills(code),topic_label text not null check(length(topic_label) between 3 and 120),
 difficulty text not null check(difficulty in ('essencial','intermediario','desafiador')),content jsonb not null,
 approved boolean not null default false,review_id uuid,reviewed_at timestamptz,reviewed_by uuid references auth.users(id),
 updated_at timestamptz not null default now(),check(not approved or (review_id is not null and reviewed_at is not null and reviewed_by is not null))
);
create index bank_exercise_catalog on don_private.bank_exercises(year,subject_id,skill_code,difficulty) where approved;
create table don_private.bank_jobs(activity_id uuid primary key references public.don_activities(id),snapshots jsonb not null,lease uuid,lease_until timestamptz);
create index bank_job_snapshots on don_private.bank_jobs using gin(snapshots);
alter table don_private.bank_images enable row level security;
alter table don_private.bank_exercises enable row level security;
alter table don_private.bank_jobs enable row level security;
revoke all on don_private.bank_images,don_private.bank_exercises,don_private.bank_jobs from public,anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('dever-bank','dever-bank',false,26214400,array['image/png','image/jpeg']);
update storage.buckets set allowed_mime_types=array['application/pdf','image/png','image/jpeg','image/svg+xml','application/json'] where id='dever-activities';
alter table public.don_activities add column assembly_source text not null default 'legacy_ai' check(assembly_source in ('legacy_ai','bank'));
alter table public.don_activities drop constraint don_release_requires_review;
alter table public.don_activities add constraint don_release_requires_review check(status<>'completed' or (
 skill_code is not null and reviewed_revision is not null and reviewed_revision=revision and (
 (assembly_source='bank' and quality_checks @> '{"bank_reviewed":true,"files_checked":true}') or
 (assembly_source='legacy_ai' and generation_pass_id is not null and review_pass_id is not null and generation_pass_id<>review_pass_id and quality_checks @> '{"bncc":true,"calculations":true,"spelling":true,"clarity":true,"grade":true,"difficulty":true,"curiosity":true,"layout":true,"originality":true,"variety":true}'))));
create function public.don_bank_manage(p_user_id uuid,p_action text,p_data jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare i don_private.bank_images;e don_private.bank_exercises;v_id uuid;v_offset int:=greatest(0,least(coalesce((p_data->>'offset')::int,0),1000000));v_query text:=coalesce(p_data->>'query','');begin
 if not public.don_is_bank_editor(p_user_id) then raise exception 'FORBIDDEN';end if;
 if p_action='list' then return jsonb_build_object(
  'images',(select coalesce(jsonb_agg(t),'[]') from (select * from don_private.bank_images where ready and title ilike '%'||v_query||'%' order by created_at desc,id limit 50 offset v_offset)t),
  'exercises',(select coalesce(jsonb_agg(t),'[]') from (select * from don_private.bank_exercises order by updated_at desc,id limit 50 offset v_offset)t),
  'skills',(select coalesce(jsonb_agg(s),'[]') from public.don_bncc_skills s),
  'usage',(select jsonb_build_object('images',count(*) filter(where ready),'bytes',coalesce(sum(byte_size) filter(where ready),0),'exercises',(select count(*) from don_private.bank_exercises),'approved',(select count(*) from don_private.bank_exercises where approved)) from don_private.bank_images));
 elsif p_action='prepare_image' then
  insert into don_private.bank_images(title,digest,object_path,byte_size,mime) values(p_data->>'title',p_data->>'digest','images/'||gen_random_uuid()::text||case when p_data->>'mime'='image/jpeg' then '.jpg' else '.png' end,(p_data->>'byte_size')::bigint,p_data->>'mime') on conflict(digest) do nothing;
  select * into i from don_private.bank_images where digest=p_data->>'digest';return to_jsonb(i);
 elsif p_action='image' then select * into i from don_private.bank_images where id=(p_data->>'id')::uuid;return to_jsonb(i);
 elsif p_action='finalize_image' then
  update don_private.bank_images set ready=true,width=(p_data->>'width')::int,height=(p_data->>'height')::int where id=(p_data->>'id')::uuid and not ready returning * into i;
  return to_jsonb(i);
 elsif p_action='save_exercise' then
  if not exists(select 1 from don_private.bank_images where id=(p_data->>'image_id')::uuid and ready) then raise exception 'IMAGE_REQUIRED';end if;
  v_id:=coalesce(nullif(p_data->>'id','')::uuid,gen_random_uuid());
  insert into don_private.bank_exercises(id,image_id,year,subject_id,skill_code,topic_label,difficulty,content,approved,review_id,reviewed_at,reviewed_by)
  values(v_id,(p_data->>'image_id')::uuid,(p_data->>'year')::int,p_data->>'subject_id',p_data->>'skill_code',p_data->>'topic_label',p_data->>'difficulty',p_data->'content',coalesce((p_data->>'approved')::boolean,false),case when (p_data->>'approved')::boolean then gen_random_uuid() end,case when (p_data->>'approved')::boolean then now() end,case when (p_data->>'approved')::boolean then p_user_id end)
  on conflict(id) do update set image_id=excluded.image_id,year=excluded.year,subject_id=excluded.subject_id,skill_code=excluded.skill_code,topic_label=excluded.topic_label,difficulty=excluded.difficulty,content=excluded.content,approved=excluded.approved,review_id=excluded.review_id,reviewed_at=excluded.reviewed_at,reviewed_by=excluded.reviewed_by,updated_at=now() returning * into e;return to_jsonb(e);
 else raise exception 'INVALID_ACTION';end if;
end $$;
revoke all on function public.don_bank_manage(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.don_bank_manage(uuid,text,jsonb) to service_role;
create function public.don_bank_catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(t),'[]') from (select e.year,e.subject_id,e.skill_code||':'||e.topic_label as id,e.topic_label as label,e.difficulty,count(*) as count from don_private.bank_exercises e join don_private.bank_images i on i.id=e.image_id and i.ready where e.approved group by e.year,e.subject_id,e.skill_code,e.topic_label,e.difficulty)t;
$$;
revoke all on function public.don_bank_catalog() from public,anon,authenticated;
grant execute on function public.don_bank_catalog() to service_role;
create function public.don_bank_begin(p_user_id uuid,p_request jsonb,p_client_id uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;v_rows jsonb;v_count int:=(p_request->>'pageCount')::int;begin
 if not public.don_user_has_access(p_user_id) then raise exception 'FORBIDDEN';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,1));
 select id into v_id from public.don_activities where user_id=p_user_id and client_request_id=p_client_id;if found then return v_id;end if;
 if exists(select 1 from public.don_activities where user_id=p_user_id and status in ('awaiting','processing')) then raise exception 'ACTIVE_JOB';end if;
 select jsonb_agg(x.snapshot) into v_rows from (
 select to_jsonb(e)||jsonb_build_object('image',to_jsonb(i)) as snapshot from don_private.bank_exercises e join don_private.bank_images i on i.id=e.image_id and i.ready
 where e.approved and e.year=(p_request->>'year')::int and e.subject_id=p_request->>'subjectId' and e.difficulty=p_request->>'difficulty' and e.skill_code||':'||e.topic_label=p_request->>'topicId'
 order by (select count(*) from don_private.bank_jobs j join public.don_activities a on a.id=j.activity_id cross join lateral jsonb_array_elements(j.snapshots)s where a.user_id=p_user_id and s->>'id'=e.id::text),random() limit v_count)x;
 if coalesce(jsonb_array_length(v_rows),0)<>v_count then raise exception 'BANK_INSUFFICIENT';end if;
 insert into public.don_activities(user_id,client_request_id,request,skill_code,status,current_step,assembly_source)
 values(p_user_id,p_client_id,p_request,v_rows->0->>'skill_code','awaiting','preparing_content','bank') returning id into v_id;
 insert into don_private.bank_jobs(activity_id,snapshots) values(v_id,v_rows);return v_id;
end $$;
create function public.don_bank_claim(p_id uuid,p_user_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare j don_private.bank_jobs;begin
 if not public.don_user_has_access(p_user_id) or not exists(select 1 from public.don_activities where id=p_id and user_id=p_user_id and assembly_source='bank' and status in ('awaiting','processing')) then return null;end if;
 update don_private.bank_jobs set lease=gen_random_uuid(),lease_until=now()+interval '4 minutes' where activity_id=p_id and (lease is null or lease_until<now()) returning * into j;
 if not found then return null;end if;
 update public.don_activities set status='processing',current_step='organizing_files' where id=p_id;
 return to_jsonb(j);
end $$;
create function public.don_bank_finish(p_id uuid,p_user_id uuid,p_lease uuid,p_result jsonb) returns void language plpgsql security definer set search_path='' as $$
declare j don_private.bank_jobs;a public.don_activities;f jsonb;p jsonb;v_prefix text:=p_user_id::text||'/'||p_id::text||'/'||p_lease::text||'/';begin
 select * into j from don_private.bank_jobs where activity_id=p_id for update;
 if j.lease is distinct from p_lease or j.lease_until<now() then raise exception 'LEASE_MISMATCH';end if;
 select * into a from public.don_activities where id=p_id and user_id=p_user_id and assembly_source='bank';
 if not found or not public.don_user_has_access(p_user_id) then raise exception 'FORBIDDEN';end if;
 if jsonb_array_length(j.snapshots)<>(a.request->>'pageCount')::int or exists(select 1 from jsonb_array_elements(j.snapshots)s where coalesce((s->>'approved')::boolean,false) is not true or s->>'review_id' is null) then raise exception 'UNREVIEWED_BANK';end if;
 for f in select * from jsonb_array_elements(p_result->'files') loop
  if left(f->>'object_path',length(v_prefix))<>v_prefix or not exists(select 1 from storage.objects where bucket_id='dever-activities' and name=f->>'object_path') then raise exception 'MISSING_FILE';end if;
 end loop;
 for p in select * from jsonb_array_elements(p_result->'pages') loop
  if left(p->>'object_path',length(v_prefix))<>v_prefix or not exists(select 1 from storage.objects where bucket_id='dever-activities' and name=p->>'object_path') then raise exception 'MISSING_PAGE';end if;
 end loop;
 delete from public.don_activity_files where activity_id=p_id;delete from public.don_activity_pages where activity_id=p_id;
 insert into public.don_activity_files(activity_id,kind,object_path) select p_id,x->>'kind',x->>'object_path' from jsonb_array_elements(p_result->'files')x;
 insert into public.don_activity_pages(activity_id,page_number,object_path,width,height) select p_id,(x->>'page_number')::int,x->>'object_path',794,1123 from jsonb_array_elements(p_result->'pages')x;
 insert into public.don_answer_keys(activity_id,content) values(p_id,p_result->'answers') on conflict(activity_id) do update set content=excluded.content;
 update public.don_activities set status='completed',current_step='organizing_files',reviewed_revision=revision,quality_checks='{"bank_reviewed":true,"files_checked":true}',error_message=null where id=p_id;
 update don_private.bank_jobs set lease=null,lease_until=null where activity_id=p_id;
end $$;
create function public.don_bank_fail(p_id uuid,p_user_id uuid,p_lease uuid,p_error text) returns void language plpgsql security definer set search_path='' as $$begin
 if exists(select 1 from don_private.bank_jobs where activity_id=p_id and lease=p_lease) then
 update public.don_activities set status='failed',error_message=left(p_error,300) where id=p_id and user_id=p_user_id;
 update don_private.bank_jobs set lease=null,lease_until=null where activity_id=p_id;end if;
end $$;
create function public.don_bank_retry(p_id uuid,p_user_id uuid) returns boolean language plpgsql security definer set search_path='' as $$begin
 perform pg_advisory_xact_lock(hashtextextended(p_user_id::text,1));
 if not public.don_user_has_access(p_user_id) or exists(select 1 from public.don_activities where user_id=p_user_id and status in ('awaiting','processing')) then return false;end if;
 update public.don_activities set status='awaiting',error_message=null where id=p_id and user_id=p_user_id and status='failed' and assembly_source='bank';return found;
end $$;
revoke all on function public.don_bank_begin(uuid,jsonb,uuid),public.don_bank_claim(uuid,uuid),public.don_bank_finish(uuid,uuid,uuid,jsonb),public.don_bank_fail(uuid,uuid,uuid,text),public.don_bank_retry(uuid,uuid) from public,anon,authenticated;
grant execute on function public.don_bank_begin(uuid,jsonb,uuid),public.don_bank_claim(uuid,uuid),public.don_bank_finish(uuid,uuid,uuid,jsonb),public.don_bank_fail(uuid,uuid,uuid,text),public.don_bank_retry(uuid,uuid) to service_role;
