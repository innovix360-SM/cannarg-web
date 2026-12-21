// Shim: re-exports Supabase adapters with the same interface pages expect from @base44/sdk
import { entities } from './entities.js'
import { auth } from './authClient.js'

export const base44 = { entities, auth }
