import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))
const eslint = new ESLint({ cwd: root })

describe('generated coverage output is ignored by ESLint (issue #743)', () => {
  it('ignores coverage artifacts while keeping source files lintable', async () => {
    await expect(eslint.isPathIgnored(`${root}/coverage/index.html`)).resolves.toBe(true)
    await expect(eslint.isPathIgnored(`${root}/src/stellar/rpc.ts`)).resolves.toBe(false)
  })

  it('keeps coverage output out of version control', () => {
    expect(readFileSync(`${root}/.gitignore`, 'utf8')).toMatch(/^coverage\/$/m)
  })
})
