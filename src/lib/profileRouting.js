import { base44 } from "@/api/base44Client";
import { createPageUrl } from "@/utils";

/**
 * Determina el tipo de perfil de un usuario ya registrado y devuelve
 * la ruta correspondiente a su área.
 * Devuelve null si el usuario todavía no tiene ningún perfil.
 */
export async function resolveProfileRoute(email) {
  const [patients, dispensaries, doctors] = await Promise.all([
    base44.entities.Patient.filter({ email }),
    base44.entities.Dispensary.filter({ email }),
    base44.entities.Doctor.filter({ user_email: email }),
  ]);

  // Médico
  if (doctors.length > 0 && patients.length === 0 && dispensaries.length === 0) {
    return createPageUrl("DoctorDashboard");
  }

  // Paciente o ONG / Cultivador
  if (patients.length > 0 || dispensaries.length > 0) {
    return createPageUrl("Home");
  }

  return null;
}

/**
 * Guarda el tipo de perfil elegido en el registro del usuario.
 */
export async function saveProfileType(profileType) {
  try {
    await base44.auth.updateMe({ profile_type: profileType });
  } catch {
    // No bloqueamos el registro si falla el guardado del tipo de perfil
  }
}