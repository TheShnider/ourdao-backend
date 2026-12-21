import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('..', import.meta.url))
const workflow = readFileSync(`${root}/.github/workflows/ci.yml`, 'utf8')
const deployment = readFileSync(`${root}/docs/DEPLOYMENT.md`, 'utf8')
const dockerBuild = /^  docker-build:\n([\s\S]*)$/m.exec(workflow)?.[0]

describe('CI publishes the verified Docker image (issue #742)', () => {
  it('runs on main and semantic-version tag pushes', () => {
    expect(workflow).toMatch(/push:\s+branches: \[main\]\s+tags: \['v\*\.\*\.\*', '\[0-9\]\*\.\[0-9\]\*\.\[0-9\]\*'\]/)
  })

  it('grants package write permission only to the Docker job', () => {
    expect(dockerBuild).toContain('packages: write')
    expect(workflow.slice(0, workflow.indexOf('jobs:'))).not.toContain('packages: write')
  })

  it('pushes the same locally scanned image only after its vulnerability and smoke gates', () => {
    expect(dockerBuild).toBeTruthy()
    const policyIndex = dockerBuild?.indexOf('Enforce vulnerability policy (fail on HIGH/CRITICAL)') ?? -1
    const smokeIndex = dockerBuild?.indexOf('worker entrypoint boots and exits 0 on SIGTERM') ?? -1
    const reindexIndex = dockerBuild?.indexOf('node dist/indexer/reindex.js rebuilds derived tables') ?? -1
    const publishIndex = dockerBuild?.indexOf('Publish verified image to GHCR') ?? -1

    expect(policyIndex).toBeGreaterThan(-1)
    expect(smokeIndex).toBeGreaterThan(policyIndex)
    expect(reindexIndex).toBeGreaterThan(smokeIndex)
    expect(publishIndex).toBeGreaterThan(reindexIndex)
    expect(dockerBuild).toContain('docker tag "$IMAGE" "$GHCR_IMAGE:$COMMIT_SHA"')
    expect(dockerBuild).toContain('docker push "$GHCR_IMAGE:$COMMIT_SHA"')
    expect(dockerBuild).toContain('docker tag "$IMAGE" "$GHCR_IMAGE:$REF_NAME"')
    expect(dockerBuild).toContain('docker push "$GHCR_IMAGE:$REF_NAME"')
    expect(dockerBuild).toContain('docker/build-push-action')
  })

  it('documents how to pull a commit or release image and its architecture', () => {
    expect(deployment).toContain('ghcr.io/ourdao/ourdao-backend:<commit-sha>')
    expect(deployment).toContain('ghcr.io/ourdao/ourdao-backend:vX.Y.Z')
    expect(deployment).toContain('linux/amd64')
    expect(deployment).toMatch(/package visibility\s+to \*\*Public\*\*/)
  })
})
