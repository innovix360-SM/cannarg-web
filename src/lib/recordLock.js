// Estado de bloqueo de un registro (paciente/médico) tras firmar.
// La verdad vive en el servidor (columna record_locked + RLS); este helper
// solo lo refleja en la UI.
export function isRecordLocked(record) {
  return record?.record_locked === true
}
