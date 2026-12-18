-- A failed dispatch rolls back its own transaction. Record only the operation
-- and a sanitized error class from the trusted server in a separate call.
create or replace function public.note_live_failure(who uuid, operation text, reason text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if operation is null or operation not in ('Activar','Ampliar','Finalizada','Cancelada','En vivo','Programada')
 or reason is null or reason not in ('Acceso','Canal','Conflicto','Vigencia','Servicio') then return; end if;
 insert into public.live_history(actor,bureau,action)
 select who,b.slug,'Error · '||operation||' · '||reason
 from public.bureaus b where b.account=who
 and not exists(select 1 from public.live_history h where h.actor=who
 and h.action='Error · '||operation||' · '||reason and h.at_time>now()-interval '10 seconds');
end $$;
revoke all on function public.note_live_failure(uuid,text,text) from public,anon,authenticated;
grant execute on function public.note_live_failure(uuid,text,text) to service_role;
