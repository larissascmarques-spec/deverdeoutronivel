create function public.don_bank_collaborator(p_owner uuid,p_email text,p_hash text default null) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid;begin
 if not exists(select 1 from auth.users where id=p_owner and lower(email)='larissasc.marques@gmail.com') then raise exception 'FORBIDDEN';end if;
 if not exists(select 1 from don_private.bank_editors where email=lower(trim(p_email))) then return false;end if;
 if p_hash is not null then
  select id into u from auth.users where lower(email)=lower(trim(p_email));if u is null then return false;end if;
  insert into don_private.access_tickets(token_hash,user_id,expires_at) values(p_hash,u,now()+interval '30 minutes');
 end if;
 return true;
end $$;
revoke all on function public.don_bank_collaborator(uuid,text,text) from public,anon,authenticated;
grant execute on function public.don_bank_collaborator(uuid,text,text) to service_role;
