# Software Bill of Materials (SBOM)

This document explains how to retrieve and use the Software Bill of Materials (SBOM) for `ourdao-backend` Docker images.

## What is an SBOM?

A Software Bill of Materials (SBOM) is an inventory of software components, dependencies, and packages included in an application or container image. For `ourdao-backend`, the SBOM includes the base image contents, npm dependencies, and application code.

SBOMs support vulnerability management, license compliance, supply-chain tracking, and audit trails.

## SBOM Generation

CI builds and loads the Docker image, then runs `aquasecurity/trivy-action` against that loaded image with `format: cyclonedx`. Trivy produces a CycloneDX document (`sbom.json`), and CI uploads it as a workflow artifact named `sbom-<commit-sha>`.

Docker Buildx SBOM attestations are not used in CI. Buildx attestations cannot be loaded into the local Docker image store used by this workflow, so the CI implementation uses Trivy against the already-loaded image instead.

## Retrieving the SBOM

### GitHub Actions Artifact

For a CI build, download `sbom-<commit-sha>.json` from the workflow run's artifacts. Artifacts are retained for 90 days.

### Generate Locally

Build the image and run Trivy against the local image:

```bash
docker build -t ourdao-backend:local .
trivy image --format cyclonedx --output sbom.json ourdao-backend:local
```

This is the local equivalent of CI's Trivy-based generation. Docker Buildx attestation commands such as `docker buildx imagetools inspect --format '{{json .SBOM}}'` and `docker buildx build --sbom=true` are not the workflow used by CI and may not contain a locally available SBOM.

## SBOM Format

CI produces **CycloneDX JSON**, not SPDX JSON. CycloneDX fields include:

- `bomFormat`: `"CycloneDX"`
- `specVersion`: the CycloneDX specification version
- `metadata`: information about the SBOM and creation context
- `components`: the software components in the image
  - `name`: component name
  - `version`: component version
  - `purl`: optional package URL
  - `licenses`: license entries associated with a component

The SPDX-specific fields `spdxVersion`, `packages[].licenseConcluded`, and `externalRefs` are not CycloneDX field names.

## Using the SBOM

### Vulnerability Scanning

The generated CycloneDX document can be used with compatible scanners:

```bash
trivy sbom sbom.json
grype sbom:sbom.json
```

### License Auditing

CycloneDX license expressions vary by component:

```bash
jq '.components[] | {name: .name, version: .version, licenses: .licenses}' sbom.json
```

### Answering "Does This Image Contain X?"

```bash
jq '.components[] | select(.name == "openssl")' sbom.json
```

## Base Image Pinning

The Dockerfile pins the base image by digest rather than tag:

```dockerfile
FROM node:22-alpine@sha256:0a7108bf6c7bf5de370ffb1a3ed6be93d405b43ff159f681a8d18c0e2bc2e402 AS build
```

A digest is immutable and helps ensure the SBOM describes the deployed image exactly.

To update the base image, pull `node:22-alpine`, inspect `RepoDigests`, update the Dockerfile `FROM` lines, and rebuild.

## Deployed Image SBOM Lookup

To find the SBOM for a running deployment:

1. Get the deployed image's commit SHA from `GET /version` (`commit`).
2. Open the GitHub Actions run for that commit.
3. Download `sbom-<commit-sha>.json`.

The SBOM is not necessarily available by inspecting a deployed image as a Buildx attestation.

## SBOM Contents Baseline

The baseline application version is read from `package.json` when this document is regenerated; the current baseline is `ourdao-backend@0.2.0`. Counts and component names can vary with the base image and lockfile, so package counts should be treated as informational rather than pinned to a historical commit.

- **Application**: the version declared in `package.json`
- **Base image packages**: depend on the pinned base-image contents
- **npm dependencies**: depend on `package-lock.json`

Regenerate local counts from the CycloneDX document when documenting a new reference point.

## Provenance vs. SBOM

Docker Buildx attestations can provide SBOM and provenance metadata. CI currently generates a CycloneDX SBOM with Trivy and does not rely on Buildx attestations. Provenance remains disabled.

## Related

- `.github/workflows/ci.yml` — CI job generating the SBOM and uploading the artifact
- `Dockerfile` — Base image digest pinning
- `docs/DEPENDENCY-LICENSES.md` — License policy for npm dependencies
- [CycloneDX Specification](https://cyclonedx.org/specification/overview/) — SBOM format standard
