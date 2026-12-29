import { describe, test, expect } from 'vitest'
import { isServerPurged } from './serverPurged'

describe('isServerPurged', () => {
  test('true cuando server_purged === true', () => {
    expect(isServerPurged({ server_purged: true })).toBe(true)
  })
  test('false cuando server_purged === false', () => {
    expect(isServerPurged({ server_purged: false })).toBe(false)
  })
  test('false cuando el registro es null', () => {
    expect(isServerPurged(null)).toBe(false)
  })
  test('false cuando no está el campo', () => {
    expect(isServerPurged({})).toBe(false)
  })
})
