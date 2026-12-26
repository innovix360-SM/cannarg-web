import { supabase } from '@/api/supabaseClient'

const BUCKET = 'documents'

function compressToDataUrl(file, maxPx = 1200, quality = 0.80) {
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      const scale = Math.min(1, maxPx / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      const reader = new FileReader()
      reader.onload = (e) => resolve(e.target.result)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(file)
    }
    img.src = url
  })
}

export async function uploadFile(file) {
  const dataUrl = await compressToDataUrl(file)
  if (!dataUrl) throw new Error('No se pudo leer el archivo')
  return { file_url: dataUrl, file_uri: dataUrl }
}

export async function getSignedUrl(fileUri) {
  if (!fileUri) return { signed_url: null }
  // base64 data URIs already contain the data — return as-is
  if (fileUri.startsWith('data:')) return { signed_url: fileUri }
  // Legacy Supabase storage URLs
  const path = fileUri.split(`/${BUCKET}/`).pop()
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
  if (error) throw error
  return { signed_url: data.signedUrl }
}
