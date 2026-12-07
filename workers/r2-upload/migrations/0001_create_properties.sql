-- Kelwim Longo Imóveis — Schema SQLite (Cloudflare D1)
-- Aplicado via: npx wrangler d1 migrations apply kelwim-imoveis-db --local (ou --remote)

CREATE TABLE IF NOT EXISTS properties (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  headline TEXT,
  type TEXT NOT NULL CHECK (type IN ('Casa', 'Apartamento', 'Cobertura', 'Terreno')),
  purpose TEXT NOT NULL CHECK (purpose IN ('Venda', 'Aluguel')),
  neighborhood TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  area_m2 REAL NOT NULL CHECK (area_m2 > 0),
  built_area_m2 REAL,
  land_area_m2 REAL,
  suites INTEGER CHECK (suites IS NULL OR suites >= 0),
  bedrooms INTEGER NOT NULL DEFAULT 0 CHECK (bedrooms >= 0),
  bathrooms INTEGER NOT NULL DEFAULT 0 CHECK (bathrooms >= 0),
  parking_spaces INTEGER NOT NULL DEFAULT 0 CHECK (parking_spaces >= 0),
  furnished_status TEXT,
  iptu REAL,
  price REAL NOT NULL CHECK (price > 0),
  images TEXT NOT NULL DEFAULT '[]',
  description TEXT,
  latitude REAL,
  longitude REAL,
  is_hidden INTEGER NOT NULL DEFAULT 0 CHECK (is_hidden IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_properties_hidden_created
  ON properties (is_hidden, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_properties_filters
  ON properties (is_hidden, purpose, type, city, neighborhood, price);
