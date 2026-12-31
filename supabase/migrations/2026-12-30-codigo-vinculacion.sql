-- Add código de vinculación (entered by patient during alta) to patients
ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS codigo_vinculacion TEXT;
