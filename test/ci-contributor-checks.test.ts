import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))
const ci = readFileSync(`${root}/.github/workflows/ci.yml`, 'utf8')
const contributing = readFileSync(`${root}/CONTRIBUTING.md`, 'utf8')
const dependabot = readFileSync(`${root}/.github/dependabot.yml`, 'utf8')
const packageJson = JSON.parse(readFileSync(`${root}/package.json`, 'utf8')) as {
  engines: { node: string }
  scripts: Record<string, string>
  devDependencies: Record<string, string>
}
const packageLock = JSON.parse(readFileSync(`${root}/package-lock.json`, 'utf8')) as {
  packages: Record<string, { devDependencies?: Record<string, string>; version?: string }>
}

function buildAndTestJob(): string {
  const job = /^  build-and-test:\n([\s\S]*?)(?=^  docker-build:)/m.exec(ci)?.[0]
  if (!job) throw new Error('build-and-test job not found in ci.yml')
  return job
}

function contributorChecksSection(): string {
  const section = /^## Running the checks CI runs\n([\s\S]*?)(?=^## )/m.exec(contributing)?.[0]
  if (!section) throw new Error('CI checks section not found in CONTRIBUTING.md')
  return section
}

describe('contributor guidance and CI maintenance checks', () => {
  it('documents the commands currently used by the build-and-test job', () => {
    const job = buildAndTestJob()
    const section = contributorChecksSection()

    for (const command of [
      'npm ci',
      'npm run audit:npm',
      'npm run lint',
      'npm run typecheck',
      'npm run audit:schema-drift',
      'npm run check:migrations',
      'npm run test:coverage',
      'npm run build',
    ]) {
      expect(job, `CI no longer runs ${command}`).toContain(`run: ${command}`)
      expect(section, `CONTRIBUTING.md does not list ${command}`).toContain(command)
    }

    expect(section).toMatch(/source of truth/i)
    expect(section).toMatch(/notes and expiry/i)
    expect(section).toMatch(/bootstrap schema and the corresponding migration/i)
    expect(section).toMatch(/deliberate gaps `0011` and `0014`/)
  })

  it('keeps the migration dry-run inside the full coverage suite only once', () => {
    const job = buildAndTestJob()
    const coverageRuns = job.match(/run:\s*npm run test:coverage\b/g) ?? []

    expect(coverageRuns).toHaveLength(1)
    expect(job).not.toMatch(/migration-dry-run\.test\.ts/)
    expect(packageJson.scripts['test:coverage']).toBe('vitest run --coverage')
    expect(contributorChecksSection()).toMatch(/migration-dry-run\.test\.ts.*runs once/s)
  })

  it('groups minor and patch Docker image updates', () => {
    const dockerEntry = /^  - package-ecosystem: "docker"\n([\s\S]*?)(?=\n  - package-ecosystem:|$)/m.exec(dependabot)?.[0]

    expect(dockerEntry, 'Docker ecosystem entry not found').toBeTruthy()
    expect(dockerEntry).toMatch(/groups:\s+dependencies:\s+patterns:\s+- "\*"\s+update-types:\s+- "minor"\s+- "patch"/)
    expect(dockerEntry).toMatch(/no separate grouping policy is intended/i)
  })

  it('keeps @types/node aligned with the lowest Node major and its lockfile entry', () => {
    const supportedMajor = /^>=(\d+)/.exec(packageJson.engines.node)?.[1]
    const typesMajor = /^\^(\d+)/.exec(packageJson.devDependencies['@types/node'])?.[1]
    const lockRoot = packageLock.packages['']
    const lockedTypesVersion = packageLock.packages['node_modules/@types/node']?.version

    expect(supportedMajor).toBeDefined()
    expect(typesMajor).toBe(supportedMajor)
    expect(lockRoot?.devDependencies?.['@types/node']).toBe(packageJson.devDependencies['@types/node'])
    expect(lockedTypesVersion?.split('.')[0]).toBe(supportedMajor)
    expect(contributing).toMatch(/major version of the `@types\/node` devDependency aligned with the lowest Node\.js major supported by `engines\.node`/)
  })

  it('documents the Node.js minimum and the versions exercised by CI', () => {
    expect(packageJson.engines.node).toBe('>=22')
    expect(contributing).toMatch(/Node\.js 22\+.*minimum in `package\.json`.*Node\.js 22 and 24/s)
    expect(contributing).not.toMatch(/Node\.js 20\+/)
  })
})
