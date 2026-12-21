import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))
const workflow = readFileSync(`${root}/.github/workflows/ci.yml`, 'utf8')

function coverageScript(): string {
  const sectionStart = workflow.indexOf('#### Per-Module Coverage')
  const scriptStart = workflow.indexOf("node -e '\n", sectionStart)
  expect(scriptStart, 'per-module coverage script not found').toBeGreaterThan(-1)

  const contentStart = scriptStart + "node -e '\n".length
  const scriptEnd = workflow.indexOf("\n              '", contentStart)
  expect(scriptEnd, 'per-module coverage script closing quote not found').toBeGreaterThan(contentStart)
  return workflow.slice(contentStart, scriptEnd)
}

describe('CI per-module coverage summary (issue #733)', () => {
  it('assigns every coverage file to exactly one visible row and preserves aggregate totals', () => {
    const coverage = {
      '/repo/src/indexer/poller.ts': coverageData(3, 5),
      '/repo/src/auth.ts': coverageData(4, 6),
      '/repo/src/api/routes.ts': coverageData(5, 7),
      '/repo/src/db/index.ts': coverageData(6, 8),
      '/repo/src/stellar/rpc.ts': coverageData(7, 9),
      '/repo/src/cache/cache.ts': coverageData(8, 10),
      '/repo/src/lib/logger.ts': coverageData(9, 11),
      '/repo/src/telemetry.ts': coverageData(10, 12),
      '/repo/src/experimental/feature.ts': coverageData(11, 13),
      '/repo/scripts/check.ts': coverageData(12, 14),
      total: coverageData(75, 95),
    }
    const rows: string[] = []

    runInNewContext(coverageScript(), {
      require: (path: string) => {
        expect(path).toBe('./coverage/coverage-summary.json')
        return coverage
      },
      console: { log: (row: string) => rows.push(row) },
    })

    const columns = rows.map((row) => row.split('|').map((column) => column.trim()).filter(Boolean))
    expect(columns.map(([module]) => module)).toEqual([
      'src/indexer/',
      'src/auth.ts',
      'src/api/',
      'src/db/',
      'src/stellar/',
      'src/cache/',
      'src/lib/',
      'src root files',
      'src/other/',
      'outside src',
    ])
    expect(columns.reduce((sum, row) => sum + Number(row[5]), 0)).toBe(10)

    const lineTotals = columns.reduce(
      (totals, row) => {
        const match = /\((\d+)\/(\d+)\)/.exec(row[1] ?? '')
        expect(match, `missing line totals for ${row[0]}`).not.toBeNull()
        totals.covered += Number(match?.[1])
        totals.total += Number(match?.[2])
        return totals
      },
      { covered: 0, total: 0 }
    )
    expect(lineTotals).toEqual({ covered: 75, total: 95 })
  })
})

function coverageData(covered: number, total: number) {
  return {
    lines: { covered, total },
    functions: { covered, total },
    branches: { covered, total },
    statements: { covered, total },
  }
}
