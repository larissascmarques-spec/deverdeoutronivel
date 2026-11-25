begin;
insert into don_private.bank_images(id,title,digest,object_path,byte_size,mime,width,height,ready) values('bbbb1111-1111-4111-8111-111111111111','Fixture transacional',repeat('f',64),'test-fixture.png',20,'image/png',100,100,true);
insert into don_private.bank_exercises(id,image_id,year,subject_id,skill_code,topic_label,difficulty,content,approved,review_id,reviewed_at,reviewed_by)
 select 'bbbb2222-2222-4222-8222-222222222222','bbbb1111-1111-4111-8111-111111111111',3,'matematica','EF03MA06','Fixture transacional','essencial','{}',true,gen_random_uuid(),now(),id from auth.users where lower(email)='larissasc.marques@gmail.com';
create temporary table bank_fixture(id uuid,owner_id uuid,lease uuid);
insert into bank_fixture(id,owner_id) select public.don_bank_begin(id,'{"year":3,"subjectId":"matematica","topicId":"EF03MA06:Fixture transacional","topicLabel":"Fixture transacional","difficulty":"essencial","pageCount":1,"extraContext":null,"visualReferenceVersion":"layout-aprovado-v1"}', 'bbbb3333-3333-4333-8333-333333333333'),id from auth.users where lower(email)='larissasc.marques@gmail.com';
do $$declare f record;j jsonb;v uuid;begin
 select * into f from bank_fixture;
 v:=public.don_bank_begin(f.owner_id,'{}','bbbb3333-3333-4333-8333-333333333333');if v<>f.id then raise exception 'Idempotency failed';end if;
 begin
 perform public.don_bank_begin(f.owner_id,'{"year":3,"subjectId":"matematica","topicId":"EF03MA06:Fixture transacional","topicLabel":"Fixture transacional","difficulty":"essencial","pageCount":3,"visualReferenceVersion":"layout-aprovado-v1"}',gen_random_uuid());
 raise exception 'Expected active job rejection';exception when others then if sqlerrm not like '%ACTIVE_JOB%' then raise;end if;end;
 j:=public.don_bank_claim(f.id,f.owner_id);if j is null then raise exception 'No claim';end if;
 if public.don_bank_claim(f.id,f.owner_id) is not null then raise exception 'Double claim';end if;
 if public.don_bank_claim(f.id,'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee') is not null then raise exception 'Cross-user claim';end if;
 begin perform public.don_bank_finish(f.id,f.owner_id,(j->>'lease')::uuid,'{"files":[],"pages":[],"answers":{"entries":[{"questionId":"fixture"}]}}');raise exception 'Expected incomplete-material rejection';exception when others then if sqlerrm not like '%Material incompleto%' then raise;end if;end;
 if has_function_privilege('authenticated','public.don_bank_manage(uuid,text,jsonb)','EXECUTE') or has_function_privilege('anon','public.don_bank_begin(uuid,jsonb,uuid)','EXECUTE') then raise exception 'Public bank mutation';end if;
 if has_table_privilege('authenticated','don_private.bank_exercises','SELECT') then raise exception 'Client can read source answer bank';end if;
 update public.don_activities set status='failed' where id=f.id;
 begin perform public.don_bank_begin(f.owner_id,'{"year":3,"subjectId":"matematica","topicId":"EF03MA06:Fixture transacional","topicLabel":"Fixture transacional","difficulty":"essencial","pageCount":3,"visualReferenceVersion":"layout-aprovado-v1"}',gen_random_uuid());raise exception 'Expected insufficient-bank rejection';exception when others then if sqlerrm not like '%BANK_INSUFFICIENT%' then raise;end if;end;
end $$;
select 'PASS: selection, idempotency, exclusive lease, cross-user isolation, missing files, bank privileges and insufficient-stock rejection' as result;
rollback;
