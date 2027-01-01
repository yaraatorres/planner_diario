#!/bin/sh
# Só no Docker local: cria os papéis que o Supabase já traz prontos.
set -e
psql -v ON_ERROR_STOP=1 -v senha="$POSTGRES_PASSWORD" --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role authenticator login noinherit password :'senha';
grant anon, authenticated, service_role to authenticator;
create role supabase_auth_admin login noinherit createrole password :'senha';
create schema auth authorization supabase_auth_admin;
grant create on database postgres to supabase_auth_admin;
alter role supabase_auth_admin set search_path = 'auth';
grant usage on schema public to anon, authenticated, service_role;
grant usage on schema auth to anon, authenticated, service_role;
SQL
