-- doctors carecía de created_at; el adapter de entidades ordena por created_at,
-- por lo que todo Doctor.filter() fallaba (DoctorDashboard/Doctors/BookDoctor).
ALTER TABLE doctors
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
