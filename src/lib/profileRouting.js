import { entities } from "@/api/entities"
import { auth } from "@/api/authClient"
import { createPageUrl } from "@/utils"

export async function resolveProfileRoute(email) {
  const [patients, dispensaries, doctors] = await Promise.all([
    entities.Patient.filter({ email }),
    entities.Dispensary.filter({ email }),
    entities.Doctor.filter({ user_email: email }),
  ])

  if (doctors.length > 0 && patients.length === 0 && dispensaries.length === 0) {
    return createPageUrl("DoctorDashboard")
  }
  if (patients.length > 0 || dispensaries.length > 0) {
    return createPageUrl("Home")
  }
  return null
}

export async function saveProfileType(profileType) {
  try {
    await auth.updateMe({ role: profileType })
  } catch {
    // Non-blocking
  }
}
