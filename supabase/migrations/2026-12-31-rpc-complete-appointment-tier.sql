-- RPCs SECURITY DEFINER para que médico/paciente impacten sobre la fila bloqueada
-- de patients (record_locked) de forma acotada.

-- Médico marca el turno completado -> activa al paciente + médico de cabecera.
create or replace function public.complete_appointment(p_appointment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_patient_id uuid;
begin
  select patient_id into v_patient_id
  from appointments
  where id = p_appointment_id and doctor_id = auth.uid();

  if v_patient_id is null then
    raise exception 'appointment not found or not owned by caller';
  end if;

  update appointments set status = 'completed' where id = p_appointment_id;
  update patients set status = 'active', doctor_id = auth.uid() where id = v_patient_id;

  return v_patient_id;
end;
$$;

revoke all on function public.complete_appointment(uuid) from public;
grant execute on function public.complete_appointment(uuid) to authenticated;

-- Paciente cambia su tipo de afiliación (única acción self-service sobre su fila).
create or replace function public.set_membership_tier(p_tier text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_tier not in ('bronce','plata','oro') then
    raise exception 'invalid tier: %', p_tier;
  end if;
  update patients set membership_tier = p_tier where id = auth.uid();
end;
$$;

revoke all on function public.set_membership_tier(text) from public;
grant execute on function public.set_membership_tier(text) to authenticated;
