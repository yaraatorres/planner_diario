/* Painel e medição de uso do Meia Página.
   Serve igual para o Docker local e para o Supabase (SQL Editor). Pode rodar mais de uma vez.
   Ninguém lê as tabelas direto: o site só chama as funções abaixo. */

create table if not exists public.administradores (
    user_id uuid primary key references auth.users (id) on delete cascade,
    desde timestamptz not null default now()
);

-- só contagens: sem e-mail, sem IP e sem o texto das atividades
create table if not exists public.eventos (
    id bigint generated always as identity primary key,
    criado_em timestamptz not null default now(),
    tipo text not null check (tipo in ('visita', 'atividade', 'foco', 'entrou')),
    visitante uuid not null,
    aparelho text not null check (aparelho in ('celular', 'computador'))
);
create index if not exists eventos_criado_em on public.eventos (criado_em);
create index if not exists eventos_visitante on public.eventos (visitante, criado_em);

alter table public.administradores enable row level security;
alter table public.eventos enable row level security;
revoke all on public.administradores, public.eventos from public, anon, authenticated;

create or replace function public.sou_admin() returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.administradores where user_id = auth.uid());
$$;

create or replace function public.exigir_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
    if not public.sou_admin() then
        raise exception 'Acesso só para administradores' using errcode = '42501';
    end if;
end $$;

create or replace function public.registrar_evento(p_tipo text, p_visitante uuid, p_aparelho text) returns void
language plpgsql security definer set search_path = '' as $$
begin
    -- limite por navegador, para um defeito ou abuso simples não encher o banco
    if (select count(*) from public.eventos
        where visitante = p_visitante and criado_em > now() - interval '1 day') >= 200 then
        return;
    end if;
    insert into public.eventos (tipo, visitante, aparelho) values (p_tipo, p_visitante, p_aparelho);
end $$;

create or replace function public.admin_resumo(p_dias int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
    fuso constant text := 'America/Sao_Paulo';
    dias int := least(greatest(coalesce(p_dias, 30), 1), 365);
    hoje date := (now() at time zone fuso)::date;
    inicio timestamptz := ((hoje - (dias - 1))::timestamp) at time zone fuso;
    resposta jsonb;
begin
    perform public.exigir_admin();
    with e as (
        select tipo, visitante, aparelho, (criado_em at time zone fuso)::date as dia
        from public.eventos where criado_em >= inicio
    ), por_dia as (
        select d::date as dia,
               (select count(distinct visitante) from e where e.dia = d::date) as visitantes,
               (select count(*) from e where e.dia = d::date and tipo = 'atividade') as atividades,
               (select count(*) from e where e.dia = d::date and tipo = 'foco') as focos
        from generate_series((hoje - (dias - 1))::timestamp, hoje::timestamp, interval '1 day') d
    )
    select jsonb_build_object(
        'visitantes', (select count(distinct visitante) from e),
        'atividades', (select count(*) from e where tipo = 'atividade'),
        'focos', (select count(*) from e where tipo = 'foco'),
        'celular', (select count(distinct visitante) from e where aparelho = 'celular'),
        'computador', (select count(distinct visitante) from e where aparelho = 'computador'),
        'contas', (select count(*) from auth.users),
        'contas_novas', (select count(*) from auth.users where created_at >= inicio),
        'por_dia', (select jsonb_agg(to_jsonb(por_dia) order by dia) from por_dia)
    ) into resposta;
    return resposta;
end $$;

create or replace function public.admin_contas(p_busca text default '', p_pagina int default 0)
returns table (id uuid, email text, criada_em timestamptz, ultimo_acesso timestamptz, bloqueada boolean, admin boolean, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
    perform public.exigir_admin();
    return query
        select u.id, u.email::text, u.created_at, u.last_sign_in_at,
               coalesce(u.banned_until > now(), false),
               exists (select 1 from public.administradores a where a.user_id = u.id),
               count(*) over ()
        from auth.users u
        where strpos(lower(coalesce(u.email, '')), lower(coalesce(p_busca, ''))) > 0 or coalesce(p_busca, '') = ''
        order by u.created_at desc, u.id
        limit 20 offset 20 * greatest(coalesce(p_pagina, 0), 0);
end $$;

create or replace function public.admin_bloquear(p_id uuid, p_bloquear boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform public.exigir_admin();
    if exists (select 1 from public.administradores where user_id = p_id) then
        raise exception 'Não dá para bloquear quem administra' using errcode = '42501';
    end if;
    update auth.users set banned_until = case when p_bloquear then now() + interval '100 years' end where id = p_id;
end $$;

-- o Supabase libera funções novas para todos por padrão; aqui cada uma recebe só o necessário
revoke execute on function public.sou_admin(), public.exigir_admin(), public.registrar_evento(text, uuid, text),
    public.admin_resumo(int), public.admin_contas(text, int), public.admin_bloquear(uuid, boolean)
    from public, anon, authenticated;
grant execute on function public.registrar_evento(text, uuid, text) to anon, authenticated;
grant execute on function public.sou_admin(), public.admin_resumo(int), public.admin_contas(text, int),
    public.admin_bloquear(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';
