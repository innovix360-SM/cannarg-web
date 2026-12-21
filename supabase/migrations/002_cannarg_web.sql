-- 002_cannarg_web.sql
-- Extend existing tables + create new ones for cannarg.org web portal
-- Idempotent: uses IF NOT EXISTS / DROP CONSTRAINT IF EXISTS

-- Extend profiles role enum
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('patient','doctor','admin','ong'));

-- Dispensaries: web portal columns
ALTER TABLE dispensaries
  ADD COLUMN IF NOT EXISTS type TEXT CHECK (type IN ('cultivador','ong','dispensario')),
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS province TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS lat FLOAT,
  ADD COLUMN IF NOT EXISTS lng FLOAT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS cover_url TEXT,
  ADD COLUMN IF NOT EXISTS products_available JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS average_rating FLOAT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_reviews INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS positive_reviews INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS negative_reviews INT DEFAULT 0;

-- Doctors: additional columns
ALTER TABLE doctors
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS specialty TEXT,
  ADD COLUMN IF NOT EXISTS province TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS photo_url TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS consultation_price FLOAT,
  ADD COLUMN IF NOT EXISTS degree_url TEXT,
  ADD COLUMN IF NOT EXISTS specialty_diploma_url TEXT,
  ADD COLUMN IF NOT EXISTS credentials_verified BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS user_email TEXT;

-- Patients: additional columns + source tracking for desktop sync-pull
ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS dni_number TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS date_of_birth DATE,
  ADD COLUMN IF NOT EXISTS medical_condition TEXT,
  ADD COLUMN IF NOT EXISTS points INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS profile_photo TEXT,
  ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS membership_tier TEXT CHECK (membership_tier IN ('bronce','plata','oro')),
  ADD COLUMN IF NOT EXISTS reprocann_number TEXT,
  ADD COLUMN IF NOT EXISTS reprocann_credential TEXT,
  ADD COLUMN IF NOT EXISTS dni_front_photo TEXT,
  ADD COLUMN IF NOT EXISTS dni_back_photo TEXT,
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'web' CHECK (source IN ('web','desktop'));

-- Messages
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT,
  sender_type TEXT CHECK (sender_type IN ('paciente','dispensario')),
  content TEXT NOT NULL,
  patient_id UUID,
  dispensary_id UUID REFERENCES dispensaries(id),
  dispensary_name TEXT,
  patient_name TEXT,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY messages_own ON messages FOR ALL
    USING (sender_id = auth.uid()::text OR patient_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Reviews
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL,
  dispensary_id UUID REFERENCES dispensaries(id),
  type TEXT CHECK (type IN ('positiva','negativa')),
  comment TEXT,
  patient_name TEXT,
  dispensary_name TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY reviews_own_insert ON reviews FOR INSERT WITH CHECK (patient_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY reviews_public_select ON reviews FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Rewards
CREATE TABLE IF NOT EXISTS rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL,
  dispensary_id UUID REFERENCES dispensaries(id),
  dispensary_name TEXT,
  points_redeemed INT,
  discount_description TEXT,
  status TEXT DEFAULT 'pendiente' CHECK (status IN ('pendiente','canjeado','vencido')),
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE rewards ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY rewards_own ON rewards FOR ALL USING (patient_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Transactions
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL,
  dispensary_id UUID REFERENCES dispensaries(id),
  dispensary_name TEXT,
  product_type TEXT CHECK (product_type IN ('flores','aceite','comestibles')),
  product_name TEXT,
  quantity FLOAT,
  unit TEXT,
  amount FLOAT,
  points_earned INT DEFAULT 1,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY transactions_own ON transactions FOR ALL USING (patient_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Reprocann certificates
CREATE TABLE IF NOT EXISTS reprocann_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID,
  patient_id UUID,
  patient_name TEXT,
  doctor_id UUID,
  doctor_name TEXT,
  certificate_url TEXT,
  document_hash TEXT,
  doctor_signature TEXT,
  server_signature TEXT,
  solana_tx_id TEXT,
  issued_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE reprocann_certificates ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY certs_own ON reprocann_certificates FOR SELECT
    USING (patient_id = auth.uid() OR doctor_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY certs_public_verify ON reprocann_certificates FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- App config
CREATE TABLE IF NOT EXISTS app_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  value TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY app_config_public ON app_config FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Admission requests + source tracking for desktop sync-pull
CREATE TABLE IF NOT EXISTS admission_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID,
  patient_name TEXT,
  patient_email TEXT,
  patient_dni TEXT,
  patient_phone TEXT,
  patient_province TEXT,
  patient_city TEXT,
  medical_condition TEXT,
  patient_notes TEXT,
  doctor_id UUID,
  doctor_name TEXT,
  status TEXT DEFAULT 'pending_assignment'
    CHECK (status IN ('pending_assignment','assigned','documentation_uploaded','signed','completed','rejected')),
  appointment_date TEXT,
  appointment_notes TEXT,
  documentation_url TEXT,
  documentation_hash TEXT,
  patient_signature TEXT,
  patient_public_key TEXT,
  doctor_signature TEXT,
  server_signature TEXT,
  solana_tx_id TEXT,
  signed_file_url TEXT,
  rejection_reason TEXT,
  source TEXT DEFAULT 'web' CHECK (source IN ('web','desktop')),
  desktop_linked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE admission_requests ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY ar_own ON admission_requests FOR ALL
    USING (patient_id = auth.uid() OR doctor_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Reprocann requests (workflow previo al certificado)
CREATE TABLE IF NOT EXISTS reprocann_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID,
  patient_name TEXT,
  patient_email TEXT,
  doctor_id UUID,
  doctor_name TEXT,
  status TEXT DEFAULT 'pending'
    CHECK (status IN ('pending','assigned','in_review','approved','rejected')),
  medical_condition TEXT,
  notes TEXT,
  document_url TEXT,
  source TEXT DEFAULT 'web' CHECK (source IN ('web','desktop')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE reprocann_requests ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY rr_own ON reprocann_requests FOR ALL
    USING (patient_id = auth.uid() OR doctor_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Orders
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL,
  dispensary_id UUID REFERENCES dispensaries(id),
  dispensary_name TEXT,
  patient_name TEXT,
  product_type TEXT CHECK (product_type IN ('flores','aceite','comestibles')),
  product_name TEXT,
  quantity FLOAT,
  unit TEXT,
  notes TEXT,
  status TEXT DEFAULT 'pendiente' CHECK (status IN ('pendiente','confirmado','en_preparacion','listo','entregado','cancelado')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY orders_own ON orders FOR ALL
    USING (patient_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY orders_dispensary ON orders FOR ALL
    USING (dispensary_id IN (
      SELECT id FROM dispensaries WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
    ));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Contracts (firma digital de alta ONG)
CREATE TABLE IF NOT EXISTS contracts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID,
  patient_name TEXT,
  dispensary_id UUID REFERENCES dispensaries(id),
  dispensary_name TEXT,
  document_hash TEXT,
  patient_signature TEXT,
  patient_public_key TEXT,
  server_signature TEXT,
  solana_tx_id TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending','signed','verified','rejected')),
  pdf_url TEXT,
  source TEXT DEFAULT 'web' CHECK (source IN ('web','desktop')),
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE contracts ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY contracts_own ON contracts FOR ALL
    USING (patient_id = auth.uid());
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY contracts_admin ON contracts FOR SELECT
    USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
