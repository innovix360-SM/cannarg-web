-- Add back-side photo of REPROCANN credential to patients
ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS reprocann_credential_back TEXT;
