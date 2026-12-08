-- Seed inicial (idempotente por code)
INSERT OR IGNORE INTO properties (
  id, code, title, headline, type, purpose, neighborhood, city, state,
  area_m2, built_area_m2, land_area_m2, suites, bedrooms, bathrooms,
  parking_spaces, furnished_status, iptu, price, images, description,
  latitude, longitude, is_hidden
)
VALUES
  (
    '00000000-0000-4000-8000-000000000101',
    'KL-101',
    'Casa para venda',
    'Casa com 3 quartos em Rio dos Cedros, no bairro Cruzeiro',
    'Casa',
    'Venda',
    'Cruzeiro',
    'Rio dos Cedros',
    'SC',
    250, 250, 450, 1, 2, 2, 2,
    'Mobília parcial', 100, 400000, '[]',
    'Excelente casa disponível para venda com acabamento de alto padrão.' || char(10) || char(10) ||
    'Se você busca uma casa espaçosa e confortável para viver com a sua família em uma das regiões que mais valorizam na cidade, esse imóvel é perfeito para você.' || char(10) || char(10) ||
    'Você estará a poucos minutos de escolas, supermercados, farmácias, hospital e toda infraestrutura que o bairro pode te oferecer.' || char(10) || char(10) ||
    'Casa:' || char(10) ||
    '* 03 dormitórios sendo 01 suíte com Closet;' || char(10) ||
    '* 02 vagas de garagem coberta;' || char(10) ||
    '* Cozinha com móveis sob medida;' || char(10) ||
    '* Sala de estar;' || char(10) ||
    '* Banheiro social;' || char(10) ||
    '* Ampla área de festas;' || char(10) ||
    '* Ampla varanda com banheiro externo;' || char(10) || char(10) ||
    'Imóvel com documentação OK, apto para financiamento bancário, trazendo agilidade e segurança na sua negociação!' || char(10) || char(10) ||
    'Gostou e quer saber mais? Entre em contato.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'KL-102',
    'Apartamento moderno',
    'Apartamento com 3 quartos em Balneário Camboriú, no Centro',
    'Apartamento',
    'Venda',
    'Centro',
    'Balneário Camboriú',
    'SC',
    112, 112, NULL, 1, 3, 2, 2,
    'Mobiliado', 180, 890000, '[]',
    'Apartamento moderno no coração de Balneário Camboriú, a poucas quadras do mar, com sacada integrada e churrasqueira a carvão.' || char(10) || char(10) ||
    '* 03 dormitórios sendo 01 suíte;' || char(10) ||
    '* 02 vagas de garagem;' || char(10) ||
    '* Área de lazer completa no condomínio;' || char(10) || char(10) ||
    'Agende sua visita!',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000103',
    'KL-103',
    'Casa em condomínio',
    'Casa em condomínio na Praia Brava, Itajaí',
    'Casa',
    'Venda',
    'Praia Brava',
    'Itajaí',
    'SC',
    210, 210, 360, 1, 3, 3, 2,
    'Sem mobília', 220, 1250000, '[]',
    'Casa em condomínio fechado na Praia Brava com amplo terreno e área gourmet.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000104',
    'KL-104',
    'Apartamento para alugar',
    'Apartamento para locação no bairro Pioneiros',
    'Apartamento',
    'Aluguel',
    'Pioneiros',
    'Balneário Camboriú',
    'SC',
    85, 85, NULL, 1, 2, 2, 1,
    'Mobiliado', 95, 4200, '[]',
    'Apartamento pronto para morar no bairro Pioneiros, próximo à Praia Central e ao comércio local.' || char(10) || char(10) ||
    '* Totalmente mobiliado e equipado;' || char(10) ||
    '* 01 vaga de garagem privativa;' || char(10) ||
    '* Condomínio com salão de festas e academia.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000105',
    'KL-105',
    'Cobertura duplex',
    'Cobertura duplex na Barra Sul, Balneário Camboriú',
    'Cobertura',
    'Venda',
    'Barra Sul',
    'Balneário Camboriú',
    'SC',
    260, 260, NULL, 2, 4, 4, 3,
    'Mobília parcial', 420, 2450000, '[]',
    'Cobertura duplex exclusiva na Barra Sul com terraço privativo e vista panorâmica.' || char(10) || char(10) ||
    '* 04 dormitórios sendo 02 suítes;' || char(10) ||
    '* 03 vagas de garagem;' || char(10) ||
    '* Espaço gourmet privativo com piscina.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000106',
    'KL-106',
    'Casa térrea ampla',
    'Casa térrea ampla no bairro Fazenda, Itajaí',
    'Casa',
    'Venda',
    'Fazenda',
    'Itajaí',
    'SC',
    165, 165, 320, 1, 3, 2, 2,
    'Mobília parcial', 130, 680000, '[]',
    'Casa térrea ampla no bairro Fazenda, próxima ao comércio e vias de acesso.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000107',
    'KL-107',
    'Apartamento mobiliado',
    'Apartamento mobiliado em Meia Praia, Itapema',
    'Apartamento',
    'Aluguel',
    'Meia Praia',
    'Itapema',
    'SC',
    98, 98, NULL, 1, 2, 2, 1,
    'Mobiliado', 110, 3800, '[]',
    'Apartamento amplo e mobiliado para locação anual em Meia Praia.' || char(10) || char(10) ||
    '* Excelente localização;' || char(10) ||
    '* Sacada com churrasqueira;' || char(10) ||
    '* 01 vaga de garagem.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000108',
    'KL-108',
    'Casa para venda',
    'Casa com 3 quartos no bairro Ariribá, Balneário Camboriú',
    'Casa',
    'Venda',
    'Ariribá',
    'Balneário Camboriú',
    'SC',
    180, 180, 340, 1, 3, 2, 2,
    'Mobília parcial', 150, 920000, '[]',
    'Casa espaçosa no bairro Ariribá com excelente padrão construtivo.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000109',
    'KL-109',
    'Terreno residencial',
    'Terreno residencial plano na Vila Real, Balneário Camboriú',
    'Terreno',
    'Venda',
    'Vila Real',
    'Balneário Camboriú',
    'SC',
    360, NULL, 360, NULL, 0, 0, 0,
    NULL, 80, 540000, '[]',
    'Terreno plano e murado pronto para construir na Vila Real.' || char(10) || char(10) ||
    '* 360 m² de área total;' || char(10) ||
    '* Documentação em dia, escritura pública.',
    NULL, NULL, 0
  ),
  (
    '00000000-0000-4000-8000-000000000110',
    'KL-110',
    'Casa para alugar',
    'Casa para locação no bairro Ressacada, Itajaí',
    'Casa',
    'Aluguel',
    'Ressacada',
    'Itajaí',
    'SC',
    140, 140, 280, 1, 2, 2, 2,
    'Sem mobília', 90, 3500, '[]',
    'Casa bem localizada no bairro Ressacada, ideal para família.',
    NULL, NULL, 0
  );
