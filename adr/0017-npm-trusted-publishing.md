# ADR 0017 — Publish the installer with npm trusted publishing

- **Status**: Accepted
- **Date**: 2026-12-29
- **Scope**: `.github/workflows/installer.yml`

## Context

`installer.yml` published to npm with a token stored in the `NPM_TOKEN` secret. The registry rejected it from
2026-11-21 at the latest, so installer 1.10.0 never reached npm and users stayed on 1.9.1. Tokens expire, and nothing
warns before they do.

## Decision

Publish with npm trusted publishing (OIDC). npm accepts a publish from `.github/workflows/installer.yml` in this
repository without a stored token. The publish job uses Node 24, because trusted publishing needs Node 22.14 and npm
11.5.1 or later.

## Consequences

- No npm secret to renew or leak; `NPM_TOKEN` can be deleted.
- The package settings on npmjs.com must list this repository and the file name `installer.yml`, with `npm publish`
  allowed. Renaming the workflow file breaks publishing until that setting is changed.
