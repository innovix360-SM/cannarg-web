import { supabase } from '@/api/supabaseClient'

const BUCKET = 'documents'

export async function uploadFile(file) {
  const ext = file.name ? file.name.split('.').pop() : 'bin'
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(fileName, file, { upsert: true })
  if (error) throw error
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(fileName)
  return { file_url: data.publicUrl, file_uri: data.publicUrl }
}

export async function getSignedUrl(fileUri) {
  const path = fileUri.split(`/${BUCKET}/`).pop()
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
  if (error) throw error
  return { signed_url: data.signedUrl }
}
