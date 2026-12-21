import { afterEach, describe, expect, it, vi } from 'vitest'

import { logFailure } from '../scripts/measure-contract-cardinality.js'

describe('measure-contract-cardinality error logging', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('redacts authorization and signed-payload fields before logging', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    logFailure({
      authorization: 'Bearer sensitive-token',
      context: { signedPayload: 'sensitive-payload' },
      event: 'query-failed',
    })

    expect(errorSpy).toHaveBeenCalledOnce()
    expect(errorSpy.mock.calls[0]?.[1]).toEqual({
      authorization: '[REDACTED]',
      context: { signedPayload: '[REDACTED]' },
      event: 'query-failed',
    })
  })
})
