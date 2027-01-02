/* Atividades salvas na conta. Rodar depois do 001_painel.sql, no Docker ou no Supabase (SQL Editor).
   Pode rodar mais de uma vez: não apaga nada.
   Cada pessoa só alcança o próprio planner, e o painel não mostra o conteúdo de ninguém. */

create table if not exists public.planners (
    user_id uuid primary key references auth.users (id) on delete cascade,
    dados jsonb not null,
    revisao bigint not null default 1,
    atualizado_em timestamptz not null default now(),
    -- como estava até um dia atrás, para socorrer um engano ou defeito
    copia jsonb,
    copia_em timestamptz not null default now()
);

alter table public.planners enable row level security;
revoke all on public.planners from public, anon, authenticated;

-- devolve os dados só quando mudaram desde a revisão que o aparelho já tem
create or replace function public.planner_ler(p_revisao bigint default -1) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
    eu uuid := auth.uid();
    achado public.planners;
begin
    if eu is null then raise exception 'Entre na conta' using errcode = '42501'; end if;
    select * into achado from public.planners where user_id = eu;
    return jsonb_build_object('dono', eu, 'revisao', coalesce(achado.revisao, 0),
        'dados', case when coalesce(achado.revisao, 0) <> coalesce(p_revisao, -1) then coalesce(achado.dados, '{}') end);
end $$;

-- grava só se ninguém gravou antes; devolve a nova revisão, ou nulo se for preciso ler de novo
create or replace function public.planner_salvar(p_dados jsonb, p_revisao bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
    eu uuid := auth.uid();
    nova bigint;
begin
    if eu is null then raise exception 'Entre na conta' using errcode = '42501'; end if;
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

revoke execute on function public.planner_ler(bigint), public.planner_salvar(jsonb, bigint) from public, anon, authenticated;
grant execute on function public.planner_ler(bigint), public.planner_salvar(jsonb, bigint) to authenticated;

notify pgrst, 'reload schema';
