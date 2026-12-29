// Estado de purga de un registro (paciente/médico): sus datos y documentos ya
// fueron borrados del servidor y quedan solo en custodia local de la ONG (Etapa 3).
// La verdad vive en el servidor (columna server_purged); este helper lo refleja.
export function isServerPurged(record) {
  return record?.server_purged === true
}
