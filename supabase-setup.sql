-- BisaKok — Supabase (PostgreSQL) Setup dengan Auto-Hapus Riwayat > 30 Hari

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon_3d_url TEXT,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  category_id TEXT REFERENCES categories(id),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  short_description TEXT,
  price NUMERIC(12,0) NOT NULL,
  duration_minutes INT NOT NULL,
  badge TEXT,
  image_url TEXT,
  allowed_payments JSONB DEFAULT '["QRIS","DANA","COD","LATER"]'::jsonb,
  require_dp BOOLEAN DEFAULT FALSE,
  order_count INT DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS schedule_slots (
  date DATE PRIMARY KEY,
  capacity INT NOT NULL DEFAULT 4,
  booked INT NOT NULL DEFAULT 0,
  is_available BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS promos (
  code TEXT PRIMARY KEY,
  discount_type TEXT CHECK (discount_type IN ('FIXED', 'PERCENT')),
  discount_value NUMERIC(12,0) NOT NULL,
  max_discount NUMERIC(12,0),
  min_order_amount NUMERIC(12,0) DEFAULT 0,
  usage_limit INT,
  used_count INT DEFAULT 0,
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS bookings (
  booking_id TEXT PRIMARY KEY, -- INV-YYYYMMDD-XXXX
  customer JSONB NOT NULL,
  schedule JSONB NOT NULL,
  items JSONB NOT NULL,
  pricing JSONB NOT NULL,
  payment JSONB NOT NULL,
  order_status TEXT NOT NULL DEFAULT 'pending',
  status_history JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '30 days')
);

-- Fungsi pembersihan otomatis riwayat > 1 bulan (30 hari)
CREATE OR REPLACE FUNCTION cleanup_expired_bookings()
RETURNS void LANGUAGE sql AS $$
  DELETE FROM bookings WHERE created_at < NOW() - INTERVAL '30 days';
$$;

-- Jadwal otomatis harian jam 03:00 (aktifkan ekstensi pg_cron di Dashboard Supabase)
-- SELECT cron.schedule('bisakok-auto-cleanup-30d', '0 3 * * *', $$SELECT cleanup_expired_bookings();$$);
