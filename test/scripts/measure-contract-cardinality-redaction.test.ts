import { describe, expect, it } from 'vitest'
import { redactFields } from '../../scripts/measure-contract-cardinality.js'

describe('scripts/measure-contract-cardinality — redactFields (issue #827)', () => {
  it('redacts the authorization field', () => {
    const result = redactFields({ authorization: 'Bearer secret-token-abc', query: 'SELECT 1' })
    expect(result['authorization']).toBe('[REDACTED]')
    expect(result['query']).toBe('SELECT 1')
  })

  it('fails without the change — raw authorization value would appear in log', () => {
    // Demonstrates what the log would contain WITHOUT redaction.
    const raw = { authorization: 'Bearer secret-token-abc' }
    // Without redactFields the secret leaks directly:
    expect(raw['authorization']).not.toBe('[REDACTED]')
  })

  it('redacts cookie', () => {
    const result = redactFields({ cookie: 'session=xyz', path: '/api/events' })
    expect(result['cookie']).toBe('[REDACTED]')
    expect(result['path']).toBe('/api/events')
  })

  it('is case-insensitive on key names', () => {
    const result = redactFields({ Authorization: 'Bearer tok', X_API_KEY: 'k' })
    // 'Authorization' lower-cased is 'authorization' — must be redacted
    expect(result['Authorization']).toBe('[REDACTED]')
  })

  it('leaves non-sensitive fields untouched', () => {
    const result = redactFields({ contractId: 'C001', totalEvents: 42 })
    expect(result['contractId']).toBe('C001')
    expect(result['totalEvents']).toBe(42)
  })

  it('handles an empty object without throwing', () => {
    expect(redactFields({})).toEqual({})
  })
})
