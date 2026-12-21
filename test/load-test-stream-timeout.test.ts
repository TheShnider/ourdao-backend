import http from 'node:http'
import { afterEach, describe, expect, it } from 'vitest'

import {
  LoadTestStreamTimeoutError,
  openSseConnection,
} from '../scripts/load-test-stream.js'

describe('load-test-stream downstream timeout', () => {
  let server: http.Server | undefined

  afterEach(async () => {
    if (!server) return
    const activeServer = server
    server = undefined
    await new Promise<void>((resolve, reject) => {
      activeServer.close((error) => error ? reject(error) : resolve())
    })
  })

  it('rejects with a typed timeout error when the downstream never responds', async () => {
    server = http.createServer(() => {})
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('expected TCP address')

    await expect(
      openSseConnection(`http://127.0.0.1:${address.port}`, () => {}, 10)
    ).rejects.toBeInstanceOf(LoadTestStreamTimeoutError)
  })
})
