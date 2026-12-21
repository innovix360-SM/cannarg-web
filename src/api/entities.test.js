import { describe, test, expect, vi, beforeEach } from 'vitest'

const { mockChain, mockSupabase } = vi.hoisted(() => {
  const mockChain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    single: vi.fn().mockResolvedValue({ data: { id: '1' }, error: null }),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    // Makes chain thenable so `await chain` resolves for delete().eq() pattern
    then(resolve) { return Promise.resolve({ data: null, error: null }).then(resolve) },
  }
  const mockSupabase = { from: vi.fn().mockReturnValue(mockChain) }
  return { mockChain, mockSupabase }
})

vi.mock('./supabaseClient.js', () => ({ supabase: mockSupabase }))

import { entities } from './entities.js'

beforeEach(() => {
  vi.clearAllMocks()
  mockSupabase.from.mockReturnValue(mockChain)
  mockChain.select.mockReturnThis()
  mockChain.eq.mockReturnThis()
  mockChain.order.mockReturnThis()
  mockChain.limit.mockResolvedValue({ data: [], error: null })
  mockChain.single.mockResolvedValue({ data: { id: '1' }, error: null })
  mockChain.insert.mockReturnThis()
  mockChain.update.mockReturnThis()
  mockChain.delete.mockReturnThis()
})

describe('entity adapter', () => {
  test('filter with one field calls .eq() once', async () => {
    await entities.Patient.filter({ email: 'a@b.com' })
    expect(mockChain.eq).toHaveBeenCalledWith('email', 'a@b.com')
    expect(mockChain.eq).toHaveBeenCalledTimes(1)
  })

  test('filter with two fields calls .eq() twice', async () => {
    await entities.Doctor.filter({ is_verified: true, province: 'Mendoza' })
    expect(mockChain.eq).toHaveBeenCalledTimes(2)
  })

  test('sort -created_date maps to created_at DESC', async () => {
    await entities.Dispensary.filter({}, '-created_date', 4)
    expect(mockChain.order).toHaveBeenCalledWith('created_at', { ascending: false })
  })

  test('sort without prefix maps to ASC', async () => {
    await entities.Patient.filter({}, 'full_name', 10)
    expect(mockChain.order).toHaveBeenCalledWith('full_name', { ascending: true })
  })

  test('create calls insert and returns data', async () => {
    mockChain.single.mockResolvedValueOnce({ data: { id: '99', full_name: 'Juan' }, error: null })
    const result = await entities.Patient.create({ full_name: 'Juan' })
    expect(mockChain.insert).toHaveBeenCalledWith({ full_name: 'Juan' })
    expect(result.id).toBe('99')
  })

  test('update calls update().eq() and returns data', async () => {
    mockChain.single.mockResolvedValueOnce({ data: { id: '5', status: 'active' }, error: null })
    const result = await entities.Patient.update('5', { status: 'active' })
    expect(mockChain.update).toHaveBeenCalledWith({ status: 'active' })
    expect(mockChain.eq).toHaveBeenCalledWith('id', '5')
    expect(result.id).toBe('5')
  })

  test('delete calls delete().eq()', async () => {
    await entities.Patient.delete('42')
    expect(mockChain.delete).toHaveBeenCalled()
    expect(mockChain.eq).toHaveBeenCalledWith('id', '42')
  })

  test('all 13 entity names are defined', () => {
    const expected = [
      'Patient', 'Doctor', 'Dispensary', 'Order', 'Transaction', 'Message',
      'Review', 'Reward', 'Contract', 'AdmissionRequest', 'ReprocannRequest',
      'ReprocannCertificate', 'AppConfig',
    ]
    for (const name of expected) {
      expect(entities[name], `entities.${name} should exist`).toBeDefined()
    }
  })
})
