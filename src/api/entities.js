import { supabase } from './supabaseClient.js'

const FIELD_MAP = { created_date: 'created_at', updated_date: 'updated_at' }

const TABLE_MAP = {
  Patient: 'patients',
  Doctor: 'doctors',
  Dispensary: 'dispensaries',
  Order: 'orders',
  Transaction: 'transactions',
  Message: 'messages',
  Review: 'reviews',
  Reward: 'rewards',
  Contract: 'contracts',
  AdmissionRequest: 'admission_requests',
  ReprocannRequest: 'reprocann_requests',
  ReprocannCertificate: 'reprocann_certificates',
  AppConfig: 'app_config',
  DoctorSchedule: 'doctor_schedules',
  Appointment: 'appointments',
}

function parseSortParam(sortField = '-created_at') {
  const raw = sortField.startsWith('-') ? sortField.slice(1) : sortField
  return { field: FIELD_MAP[raw] ?? raw, ascending: !sortField.startsWith('-') }
}

function makeAdapter(table) {
  return {
    async list(sortField = '-created_at', limit = 200) {
      const { field, ascending } = parseSortParam(sortField)
      const { data, error } = await supabase
        .from(table).select('*').order(field, { ascending }).limit(limit)
      if (error) throw error
      return data ?? []
    },
    async filter(where = {}, sortField = '-created_at', limit = 200) {
      const { field, ascending } = parseSortParam(sortField)
      let q = supabase.from(table).select('*')
      for (const [k, v] of Object.entries(where)) q = q.eq(k, v)
      const { data, error } = await q.order(field, { ascending }).limit(limit)
      if (error) throw error
      return data ?? []
    },
    async get(id) {
      const { data, error } = await supabase
        .from(table).select('*').eq('id', id).single()
      if (error) throw error
      return data
    },
    async create(payload) {
      const { data, error } = await supabase
        .from(table).insert(payload).select().single()
      if (error) throw error
      if (!data) throw new Error(`${table}: insert succeeded but select returned null (RLS?)`)
      return data
    },
    async update(id, payload) {
      const { data, error } = await supabase
        .from(table).update(payload).eq('id', id).select().single()
      if (error) throw error
      return data
    },
    async delete(id) {
      const { error } = await supabase.from(table).delete().eq('id', id)
      if (error) throw error
    },
    async updateMany(where = {}, patch = {}) {
      const data = patch.$set ?? patch
      let q = supabase.from(table).update(data)
      for (const [k, v] of Object.entries(where)) q = q.eq(k, v)
      const { error } = await q
      if (error) throw error
    },
    subscribe(callback) {
      const channel = supabase.channel(`rt_${table}_${Date.now()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
          callback(payload.new ?? payload.old ?? payload)
        })
        .subscribe()
      return () => supabase.removeChannel(channel)
    },
  }
}

export const entities = Object.fromEntries(
  Object.entries(TABLE_MAP).map(([name, table]) => [name, makeAdapter(table)])
)
