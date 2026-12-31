import { supabase } from "@/api/supabaseClient"
import { auth } from "@/api/authClient"
import { createPageUrl } from "@/utils"

export async function resolveProfileRoute(email, userId) {
  // Direct queries without ORDER BY — avoids created_at sort failure on tables missing that column
  const patientQuery = userId
    ? supabase.from('patients').select('id').eq('id', userId).limit(1)
    : supabase.from('patients').select('id').eq('email', email).limit(1)

  // doctors: prefer id-based lookup (user_email may be null on partial rows)
  const doctorQuery = userId
    ? supabase.from('doctors').select('id').eq('id', userId).limit(1)
    : supabase.from('doctors').select('id').eq('user_email', email).limit(1)

  const [
    { data: patients, error: pErr },
    { data: dispensaries, error: dErr },
    { data: doctors, error: docErr },
    { data: desks, error: deskErr },
  ] = await Promise.all([
    patientQuery,
    supabase.from('dispensaries').select('id').eq('email', email).limit(1),
    doctorQuery,
    userId ? supabase.from('support_desk').select('id').eq('id', userId).limit(1) : Promise.resolve({ data: [], error: null }),
  ])

  const isPatient = !pErr && (patients?.length ?? 0) > 0
  const isDispensary = !dErr && (dispensaries?.length ?? 0) > 0
  const isDoctor = !docErr && (doctors?.length ?? 0) > 0
  const isDesk = !deskErr && (desks?.length ?? 0) > 0

  if (isDesk && !isPatient && !isDispensary && !isDoctor) {
    return createPageUrl("Buzon")
  }
  if (isDoctor && !isPatient && !isDispensary) {
    return createPageUrl("DoctorDashboard")
  }
  if (isPatient || isDispensary) {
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
