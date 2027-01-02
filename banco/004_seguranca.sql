/* Proteções extras. Rodar depois do 003_excluir_conta.sql, no Docker ou no Supabase (SQL Editor).
   Pode rodar mais de uma vez: não apaga contas nem planners.
   Se rodar de novo algum dos arquivos anteriores, rode este outra vez no fim. */

-- quem foi bloqueado no painel perde o acesso na hora, sem esperar o login vencer
create or replace function public.exigir_conta() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
    if not exists (select 1 from auth.users where id = auth.uid() and coalesce(banned_until <= now(), true)) then
        raise exception 'Entre na conta' using errcode = '42501';
    end if;
    return auth.uid();
end $$;

create or replace function public.planner_ler(p_revisao bigint default -1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
    eu uuid := public.exigir_conta();
    achado public.planners;
begin
    select * into achado from public.planners where user_id = eu;
    return jsonb_build_object('dono', eu, 'revisao', coalesce(achado.revisao, 0),
        'dados', case when coalesce(achado.revisao, 0) <> coalesce(p_revisao, -1) then coalesce(achado.dados, '{}') end);
end $$;

create or replace function public.planner_salvar(p_dados jsonb, p_revisao bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
    eu uuid := public.exigir_conta();
    nova bigint;
begin
    if p_dados is null or jsonb_typeof(p_dados) <> 'object' or octet_length(p_dados::text) > 2000000 then
        raise exception 'Planner inválido ou grande demais' using errcode = '22023';
    end if;
    if p_revisao = 0 then
        insert into public.planners (user_id, dados) values (eu, p_dados)
        on conflict (user_id) do nothing returning revisao into nova;
    else
        update public.planners set
            copia = case when copia is null or copia_em < now() - interval '1 day' then dados else copia end,
            copia_em = case when copia is null or copia_em < now() - interval '1 day' then now() else copia_em end,
            dados = p_dados, revisao = revisao + 1, atualizado_em = now()
        where user_id = eu and revisao = p_revisao returning revisao into nova;
    end if;
    return nova;
end $$;

create or replace function public.excluir_conta() returns void
language plpgsql security definer set search_path = '' as $$
declare
    -- bloqueado também não apaga: senão bastaria criar a conta de novo para voltar
    eu uuid := public.exigir_conta();
begin
    -- para o painel nunca ficar sem ninguém
    if public.sou_admin() then
        raise exception 'Quem administra o site não pode excluir a conta por aqui' using errcode = '42501';
    end if;
    -- o planner, as sessões e o resto do login vão junto (on delete cascade)
    delete from auth.users where id = eu;
end $$;

create or replace function public.registrar_evento(p_tipo text, p_visitante uuid, p_aparelho text) returns void
language plpgsql security definer set search_path = '' as $$
begin
    -- limite por navegador, para um defeito ou abuso simples não encher o banco
    if (select count(*) from public.eventos
        where visitante = p_visitante and criado_em > now() - interval '1 day') >= 200 then
        return;
    end if;
    -- limite do site inteiro, para quem inventa um navegador novo a cada pedido
    if (select count(*) from (select 1 from public.eventos
        where criado_em > now() - interval '1 day' limit 10000) recentes) >= 10000 then
        return;
    end if;
    insert into public.eventos (tipo, visitante, aparelho) values (p_tipo, p_visitante, p_aparelho);
    -- o painel mostra até um ano; o que é mais antigo não precisa ficar guardado
    delete from public.eventos where criado_em < now() - interval '366 days';
end $$;

-- as funções trocadas acima mantêm as permissões que já tinham; a nova só é usada por elas
revoke execute on function public.exigir_conta() from public, anon, authenticated;

notify pgrst, 'reload schema';
