-- Tabela de categorias: lista oficial usada no cadastro e nos filtros.
-- Rodar no SQL Editor do Supabase (projeto tqlkrlokfhusbyncoysp).

create table if not exists public.categorias (
  id bigint generated always as identity primary key,
  nome text not null unique,
  criado_em timestamptz not null default now()
);

-- Preenche com as categorias que já existem nas peças (grafia exata, para a chave estrangeira valer).
insert into public.categorias (nome)
select distinct categoria
from public.pecas
where categoria is not null and categoria <> ''
on conflict (nome) do nothing;

-- Peça só pode usar categoria cadastrada. Renomear propaga; apagar categoria em uso é bloqueado.
alter table public.pecas
  drop constraint if exists pecas_categoria_fkey,
  add constraint pecas_categoria_fkey
    foreign key (categoria) references public.categorias (nome)
    on update cascade on delete restrict;

alter table public.categorias enable row level security;

drop policy if exists "categorias: leitura publica" on public.categorias;
create policy "categorias: leitura publica"
  on public.categorias for select
  using (true);

drop policy if exists "categorias: admin escreve" on public.categorias;
create policy "categorias: admin escreve"
  on public.categorias for all
  to authenticated
  using ((select papel()) = 'admin')
  with check ((select papel()) = 'admin');
