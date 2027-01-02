/* A própria pessoa apaga a conta. Rodar depois do 002_planner.sql, no Docker ou no Supabase (SQL Editor).
   Só cria a função; rodar este arquivo não apaga nada. */

create or replace function public.excluir_conta() returns void
language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null then raise exception 'Entre na conta' using errcode = '42501'; end if;
    -- para o painel nunca ficar sem ninguém
    if public.sou_admin() then
        raise exception 'Quem administra o site não pode excluir a conta por aqui' using errcode = '42501';
    end if;
    -- o planner, as sessões e o resto do login vão junto (on delete cascade)
    delete from auth.users where id = auth.uid();
end $$;

revoke execute on function public.excluir_conta() from public, anon, authenticated;
grant execute on function public.excluir_conta() to authenticated;

notify pgrst, 'reload schema';
