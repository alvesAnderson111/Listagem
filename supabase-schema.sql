-- Execute este script no SQL Editor do Supabase para criar a tabela de produção em 1 clique.

create table if not exists public.producao (
  data text primary key,
  pares integer not null check (pares >= 0),
  observacao text not null default '',
  origem text not null default 'manual' check (origem in ('manual', 'muse')),
  updated_at timestamptz not null default now()
);

-- Índice para ordenação cronológica decrescente e filtros por prefixo YYYY-MM / YYYY
create index if not exists idx_producao_data_desc on public.producao (data desc);

-- Segurança: mantenha RLS habilitado para bloquear acesso anônimo público;
-- o backend Next.js acessa usando SUPABASE_SERVICE_ROLE_KEY.
alter table public.producao enable row level security;

-- Permissões explícitas para o service_role (SELECT, INSERT, UPDATE, DELETE)
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.producao to service_role;
