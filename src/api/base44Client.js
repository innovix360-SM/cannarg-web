// Shim: re-exports Supabase adapters with the same interface pages expect from @base44/sdk
import { entities } from './entities.js'
import { auth } from './authClient.js'
import { uploadFile, getSignedUrl } from '../lib/uploadFile.js'

export const base44 = {
  entities,
  auth,
  integrations: {
    Core: {
      UploadPublicFile: ({ file }) => uploadFile(file),
      UploadFile: ({ file }) => uploadFile(file),
      UploadPrivateFile: ({ file }) => uploadFile(file),
      CreateFileSignedUrl: ({ file_uri }) => getSignedUrl(file_uri),
    },
  },
}
