import { describe, test, expect } from 'vitest'
import { isRecordLocked } from './recordLock'

describe('isRecordLocked', () => {
  test('true cuando record_locked === true', () => {
    expect(isRecordLocked({ record_locked: true })).toBe(true)
  })
  test('false cuando record_locked === false', () => {
    expect(isRecordLocked({ record_locked: false })).toBe(false)
  })
  test('false cuando el registro es null', () => {
    expect(isRecordLocked(null)).toBe(false)
  })
  test('false cuando no está el campo', () => {
    expect(isRecordLocked({})).toBe(false)
  })
})
