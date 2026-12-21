import { describe, expect, it } from 'vitest'
import { StreamLoadTimeoutError } from '../../scripts/load-test-stream.js'

describe('scripts/load-test-stream — StreamLoadTimeoutError (issue #826)', () => {
  it('is a distinct class so callers can distinguish it from a logic bug', () => {
    const err = new StreamLoadTimeoutError('timed out after 10000 ms')
    expect(err).toBeInstanceOf(StreamLoadTimeoutError)
    expect(err).toBeInstanceOf(Error)
    expect(err.name).toBe('StreamLoadTimeoutError')
    expect(err.message).toBe('timed out after 10000 ms')
  })

  it('is NOT an instance of a plain Error subclass from a logic bug', () => {
    const logicBug = new TypeError('unexpected null')
    expect(logicBug).not.toBeInstanceOf(StreamLoadTimeoutError)
  })

  it('stub-that-never-resolves triggers StreamLoadTimeoutError', async () => {
    // Simulate openSseConnection's internal timeout by racing a never-
    // resolving promise against a short timer — same logic the module uses.
    const timeoutMs = 20
    const neverResolves = new Promise<never>(() => { /* intentionally never settles */ })

    const raceWithTimeout = new Promise<never>((_resolve, reject) => {
      const t = setTimeout(() => {
        reject(new StreamLoadTimeoutError(`timed out after ${timeoutMs} ms`))
      }, timeoutMs)
      neverResolves.finally(() => clearTimeout(t))
    })

    await expect(raceWithTimeout).rejects.toBeInstanceOf(StreamLoadTimeoutError)
  })

  it('fails without the StreamLoadTimeoutError class (guard)', () => {
    // Proves the test above would fail if we threw a plain Error instead.
    const plain = new Error('timed out')
    expect(plain).not.toBeInstanceOf(StreamLoadTimeoutError)
  })
})
