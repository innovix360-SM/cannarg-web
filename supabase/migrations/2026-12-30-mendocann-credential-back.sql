-- Add back-side photo of REPRO-MENDOZA credential to patients
ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS mendocann_credential_back TEXT;
