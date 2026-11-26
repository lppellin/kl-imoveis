-- Kelwim Longo Imóveis — Schema PostgreSQL (Supabase)
-- Execute este script no SQL Editor do projeto Supabase (dev ou conta do cliente).

create extension if not exists pgcrypto;

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  headline text,
  type text not null check (type in ('Casa', 'Apartamento', 'Cobertura', 'Terreno')),
  purpose text not null check (purpose in ('Venda', 'Aluguel')),
  neighborhood text not null,
  city text not null,
  state text not null,
  area_m2 numeric not null check (area_m2 > 0),
  built_area_m2 numeric,
  land_area_m2 numeric,
  suites integer check (suites is null or suites >= 0),
  bedrooms integer not null default 0 check (bedrooms >= 0),
  bathrooms integer not null default 0 check (bathrooms >= 0),
  parking_spaces integer not null default 0 check (parking_spaces >= 0),
  furnished_status text,
  iptu numeric,
  price numeric not null check (price > 0),
  images text[] not null default '{}',
  description text,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.properties
  add column if not exists is_hidden boolean not null default false;

create or replace function public.set_properties_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_properties_updated_at on public.properties;
create trigger trg_properties_updated_at
before update on public.properties
for each row
execute function public.set_properties_updated_at();

alter table public.properties enable row level security;

-- Leitura pública para o catálogo do site
drop policy if exists "properties_select_public" on public.properties;
create policy "properties_select_public"
  on public.properties
  for select
  to anon, authenticated
  using (true);

-- ATENÇÃO (DEV vs PRODUÇÃO):
-- As policies abaixo liberam escrita via anon para o fluxo de dev com login simples (admin/admin).
-- Antes do deploy em produção com dados reais, troque "to anon, authenticated" por "to authenticated"
-- e ative o Supabase Auth no login do painel admin.
drop policy if exists "properties_insert_dev" on public.properties;
create policy "properties_insert_dev"
  on public.properties
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "properties_update_dev" on public.properties;
create policy "properties_update_dev"
  on public.properties
  for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "properties_delete_dev" on public.properties;
create policy "properties_delete_dev"
  on public.properties
  for delete
  to anon, authenticated
  using (true);

-- Seed inicial (idempotente por code)
insert into public.properties (
  code, title, headline, type, purpose, neighborhood, city, state,
  area_m2, built_area_m2, land_area_m2, suites, bedrooms, bathrooms,
  parking_spaces, furnished_status, iptu, price, images, description
)
values
  (
    'KL-101',
    'Casa para venda',
    'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
    'Casa',
    'Venda',
    'Cruzeiro',
    'Rio dos Cedros',
    'SC',
    250,
    250,
    450,
    1,
    2,
    2,
    2,
    'Mobília parcial',
    100,
    400000,
    array[
      'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=80'
    ],
    E'Excelente casa disponível para venda com acabamento de alto padrão.\n\nSe você busca uma casa espaçosa e confortável para viver com a sua família em uma das regiões que mais valorizam na cidade, esse imóvel é perfeito para você.\n\nVocê estará a poucos minutos de escolas, supermercados, farmácias, hospital e toda infraestrutura que o bairro pode te oferecer.\n\nCasa:\n* 03 dormitórios sendo 01 suíte com Closet;\n* 02 vagas de garagem coberta;\n* Cozinha com móveis sob medida;\n* Sala de estar;\n* Banheiro social;\n* Ampla área de festas;\n* Ampla varanda com banheiro externo;\n\nImóvel com documentação OK, apto para financiamento bancário, trazendo agilidade e segurança na sua negociação!\n\nGostou e quer saber mais? Entre em contato.'
  ),
  (
    'KL-102',
    'Apartamento moderno',
    'Apartamento com 3 quartos em Balneário Camboriú, no Centro',
    'Apartamento',
    'Venda',
    'Centro',
    'Balneário Camboriú',
    'SC',
    112,
    112,
    null,
    1,
    3,
    2,
    2,
    'Mobiliado',
    180,
    890000,
    array[
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1484154218962-a197022b5858?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80'
    ],
    E'Apartamento moderno no coração de Balneário Camboriú, a poucas quadras do mar, com sacada integrada e churrasqueira a carvão.\n\n* 03 dormitórios sendo 01 suíte;\n* 02 vagas de garagem;\n* Área de lazer completa no condomínio;\n\nAgende sua visita!'
  ),
  (
    'KL-103',
    'Casa em condomínio',
    'Casa em condomínio na Praia Brava, Itajaí',
    'Casa',
    'Venda',
    'Praia Brava',
    'Itajaí',
    'SC',
    210,
    210,
    360,
    1,
    3,
    3,
    2,
    'Sem mobília',
    220,
    1250000,
    array[
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=900&q=80'
    ],
    'Casa em condomínio fechado na Praia Brava com amplo terreno e área gourmet.'
  ),
  (
    'KL-104',
    'Apartamento para alugar',
    'Apartamento para locação no bairro Pioneiros',
    'Apartamento',
    'Aluguel',
    'Pioneiros',
    'Balneário Camboriú',
    'SC',
    85,
    85,
    null,
    1,
    2,
    2,
    1,
    'Mobiliado',
    95,
    4200,
    array[
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80'
    ],
    E'Apartamento pronto para morar no bairro Pioneiros, próximo à Praia Central e ao comércio local.\n\n* Totalmente mobiliado e equipado;\n* 01 vaga de garagem privativa;\n* Condomínio com salão de festas e academia.'
  ),
  (
    'KL-105',
    'Cobertura duplex',
    'Cobertura duplex na Barra Sul, Balneário Camboriú',
    'Cobertura',
    'Venda',
    'Barra Sul',
    'Balneário Camboriú',
    'SC',
    260,
    260,
    null,
    2,
    4,
    4,
    3,
    'Mobília parcial',
    420,
    2450000,
    array[
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1600573472591-ee6b68d14c68?auto=format&fit=crop&w=900&q=80'
    ],
    E'Cobertura duplex exclusiva na Barra Sul com terraço privativo e vista panorâmica.\n\n* 04 dormitórios sendo 02 suítes;\n* 03 vagas de garagem;\n* Espaço gourmet privativo com piscina.'
  ),
  (
    'KL-106',
    'Casa térrea ampla',
    'Casa térrea ampla no bairro Fazenda, Itajaí',
    'Casa',
    'Venda',
    'Fazenda',
    'Itajaí',
    'SC',
    165,
    165,
    320,
    1,
    3,
    2,
    2,
    'Mobília parcial',
    130,
    680000,
    array[
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=900&q=80'
    ],
    'Casa térrea ampla no bairro Fazenda, próxima ao comércio e vias de acesso.'
  ),
  (
    'KL-107',
    'Apartamento mobiliado',
    'Apartamento mobiliado em Meia Praia, Itapema',
    'Apartamento',
    'Aluguel',
    'Meia Praia',
    'Itapema',
    'SC',
    98,
    98,
    null,
    1,
    2,
    2,
    1,
    'Mobiliado',
    110,
    3800,
    array[
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=900&q=80'
    ],
    E'Apartamento amplo e mobiliado para locação anual em Meia Praia.\n\n* Excelente localização;\n* Sacada com churrasqueira;\n* 01 vaga de garagem.'
  ),
  (
    'KL-108',
    'Casa para venda',
    'Casa com 3 quartos no bairro Ariribá, Balneário Camboriú',
    'Casa',
    'Venda',
    'Ariribá',
    'Balneário Camboriú',
    'SC',
    180,
    180,
    340,
    1,
    3,
    2,
    2,
    'Mobília parcial',
    150,
    920000,
    array[
      'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=900&q=80'
    ],
    'Casa espaçosa no bairro Ariribá com excelente padrão construtivo.'
  ),
  (
    'KL-109',
    'Terreno residencial',
    'Terreno residencial plano na Vila Real, Balneário Camboriú',
    'Terreno',
    'Venda',
    'Vila Real',
    'Balneário Camboriú',
    'SC',
    360,
    null,
    360,
    null,
    0,
    0,
    0,
    null,
    80,
    540000,
    array[
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=900&q=80'
    ],
    E'Terreno plano e murado pronto para construir na Vila Real.\n\n* 360 m² de área total;\n* Documentação em dia, escritura pública.'
  ),
  (
    'KL-110',
    'Casa para alugar',
    'Casa para locação no bairro Ressacada, Itajaí',
    'Casa',
    'Aluguel',
    'Ressacada',
    'Itajaí',
    'SC',
    140,
    140,
    280,
    1,
    2,
    2,
    2,
    'Sem mobília',
    90,
    3500,
    array[
      'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=900&q=80'
    ],
    'Casa bem localizada no bairro Ressacada, ideal para família.'
  )
on conflict (code) do nothing;
