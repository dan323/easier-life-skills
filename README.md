# easier-life-skills

[![Claude Code Marketplace](https://ai.dan323.dev/badge.svg)](https://ai.dan323.dev/)
[![Ask DeepWiki](https://img.shields.io/badge/Ask-DeepWiki-blue)](https://deepwiki.com/dan323/easier-life-skills)

A Claude Code plugin marketplace with reusable skill plugins for [Claude Code](https://claude.ai/code) and GitHub Copilot. Each skill gives an AI agent detailed, phase-by-phase instructions for performing a specialized development task — generating changelogs, auditing logging, finding dead code, and more.

## Quick Start

### Claude Code (recommended)

```
/plugin marketplace add dan323/easier-life-skills
/plugin install docs@easier-life-skills
```

The marketplace browser at the bottom of this README also surfaces plugins from other Claude Code marketplaces. To install those, add their marketplace alongside this one. The part after `@` is the `name` in that marketplace's `marketplace.json`, which is not always the repository name — for example:

```
/plugin marketplace add anthropics/skills
/plugin install document-skills@anthropic-agent-skills
```

Or copy the right command directly from the [marketplace browser](#marketplace-browser): every source tag has a `+` button that copies its `/plugin marketplace add …` line, and every plugin detail panel shows both the `marketplace add` and `plugin install` commands you need.

## Start here

Not sure which one to try? These two are good first picks. Everything else is listed under [Plugins](#plugins).

**[`code-audit`](plugins/code-audit/.claude-plugin/plugin.json)**: find breaking REST API changes, weak logging and dead code before your users do. The three skills report what they find and do not change your files.

```
/plugin install code-audit@easier-life-skills
```

Then ask: *"Find breaking API changes since the last release"*, *"Review our logging"* or *"Find dead code"*.

**[`auto-board-task`](plugins/auto-board-task/skills/auto-board-task/SKILL.md)**: take the top card of a GitHub Project from Todo to a reviewed pull request. It needs two other plugins:

```
/plugin install workflow@easier-life-skills
/plugin install task-agent@easier-life-skills
/plugin install auto-board-task@easier-life-skills
```

## Plugins

### Skills

| Plugin                                                                                            | What it does                                                                                                            |
|---------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|
| [`docs`](plugins/docs/.claude-plugin/plugin.json)                                                  | Documentation bundle — `changelog` ([SKILL](plugins/docs/skills/changelog/SKILL.md)) and `document-project` ([SKILL](plugins/docs/skills/document-project/SKILL.md))   |
| [`code-audit`](plugins/code-audit/.claude-plugin/plugin.json)                                      | Code-quality bundle — `find-dead-code` ([SKILL](plugins/code-audit/skills/find-dead-code/SKILL.md)), `find-breaking-rest-api` ([SKILL](plugins/code-audit/skills/find-breaking-rest-api/SKILL.md)), and `improve-logging` ([SKILL](plugins/code-audit/skills/improve-logging/SKILL.md)) |
| [`brainstorm`](plugins/brainstorm/skills/brainstorm/SKILL.md)                                     | Suggest the 5 most valuable features or improvements to build next                                                      |
| [`task-agent`](plugins/task-agent/skills/task-agent/SKILL.md)                                     | Read tasks from a YAML file (unified single-file format with `id`/`status`, or legacy two-file mode), implement one per run via an agent and open a PR; the `pr-reviewer` and `review-fixer` skills (usable on their own) then review the PR and fix the review comments; thin `task-agent-workflow` / `pr-reviewer-workflow` / `review-fixer-workflow` adapters expose their results to `workflow` runs (used by `auto-board-task`) |
| [`find-skills`](plugins/find-skills/skills/find-skills/SKILL.md)                                  | Analyze the active repository and recommend relevant Claude Code skills from known marketplaces                         |
| [`scaffold`](plugins/scaffold/skills/scaffold/SKILL.md)                                           | Generate a complete plugin skeleton (`plugin.json`, `SKILL.md`, evals, optional agents/references) from a single prompt |
| [`release`](plugins/release/skills/release/SKILL.md)                                              | Cut a release: semver bump from conventional commits, version files, `changelog`, git tag and GitHub release — confirms before anything outward-facing |
| [`workflow`](plugins/workflow/skills/workflow/SKILL.md)                                           | Run multi-step skill workflows declared in workflow YAML — `${{ … }}` interpolation, `if` conditions, `for_each` / `until` loops (also over groups of steps, e.g. review→fix until clean), `retry`          |
| [`auto-board-task`](plugins/auto-board-task/skills/auto-board-task/SKILL.md)                      | Process the top Todo card on a GitHub Project end-to-end — bundles the `gh-project-sync` board ⇄ `tasks.yml` reconciler and chains it with `task-agent` via the `workflow` skill so one invocation pulls the board into `tasks.yml`, claims the top Todo card (**In Progress**), opens a PR for exactly that task, and syncs the card to **In Review** with the PR link |
| [`security-review`](plugins/security-review/skills/security-review/SKILL.md)                     | Scan a codebase for OWASP Top-10 vulnerabilities, hardcoded secrets, insecure dependencies, and unsafe patterns. Read-only report ranked by severity (Critical / High / Medium / Low) |
| [`pr-description`](plugins/pr-description/skills/pr-description/SKILL.md) | Generate a PR title and description from the branch's diff and commits, following the repo's PR template if one exists. Read-only; falls back to git only without `gh` |
| [`ci-doctor`](plugins/ci-doctor/skills/ci-doctor/SKILL.md) | Diagnose failing GitHub Actions runs: fetches failed-step logs (`gh run view --log-failed`), classifies each failure (test, lint/type, dependency, flaky/timeout, config/secrets) and proposes a fix. Read-only; falls back to pasted logs without `gh` |
| [`explain-codebase`](plugins/explain-codebase/skills/explain-codebase/SKILL.md) | Onboarding guide for an unfamiliar repo: purpose, stack, entry points, architecture map, key flows, and build/test commands. Read-only |

### Agents

| Agent                                                                       | Plugin       | What it does                                                                          |
|-----------------------------------------------------------------------------|--------------|---------------------------------------------------------------------------------------|
| [`review-fixer`](plugins/task-agent/agents/review-fixer.md)                 | `task-agent` | Applies fixes for unresolved PR review comments from trusted reviewers (repo members, `pr-reviewer`, allowlisted bots), runs the repo's checks, and pushes |
| [`pr-reviewer`](plugins/task-agent/agents/pr-reviewer.md)                   | `task-agent` | Reviews a PR (correctness, tests, repo conventions, safety), verifies its checks in a throwaway worktree, and posts one `COMMENT` review with inline comments |

### Commands

| Command                                                 | Plugin      | What it does                                                                                                                                                    |
|---------------------------------------------------------|-------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|
| [`/new-issue`](plugins/new-issue/commands/new-issue.md) | `new-issue` | Create a GitHub issue from the current conversation — title, body and labels (from the repo's existing set) inferred from what was discussed; wraps `gh issue create` |
| [`/commit-message`](plugins/commit-message/commands/commit-message.md) | `commit-message` | Generate a conventional commit message (feat/fix/chore…) from the staged diff; prints it or copies it to the clipboard with `--copy`; never commits |
| [`/standup`](plugins/standup/commands/standup.md) | `standup` | Summarise today's git commits and open PRs into a standup-ready paragraph; wraps `git log --since=midnight` and `gh pr list`; read-only |

### MCP Servers

| Server | Plugin | What it does |
|--------|--------|--------------|
| `github-issues` | [`github-issues-mcp`](plugins/github-issues-mcp/.mcp.json) | Typed tools over `gh issue` / `gh pr` (list, view, create, comment, edit, close issues; list/view PRs) so agents skip shell commands. Requires an authenticated `gh` |

## Marketplace Browser

Browse and search skills, agents, commands, hooks, and MCP servers from **multiple Claude Code marketplaces** (this one, `anthropics/skills`, `mattpocock/skills`, `obra/superpowers`, `wshobson/agents` and more) at the interactive marketplace:

**https://ai.dan323.dev/**

| Action                          | What it does                                                                                          |
|---------------------------------|-------------------------------------------------------------------------------------------------------|
| Press **`/`**                   | Focus the search box                                                                                  |
| Toggle **A→Z / Z→A**             | Flip sort direction                                                                                   |
| Click a **source tag**           | Filter results down to that marketplace                                                              |
| Click the **`+`** on a tag       | Copy `/plugin marketplace add <owner>/<repo>` to your clipboard                                       |
| Click a **plugin card**          | Open a detail panel; for non-builtin sources the panel shows both the `marketplace add` and `plugin install` commands |

The list of aggregated marketplaces is defined in [`marketplaces.json`](marketplaces.json); a PR adding your own marketplace there will surface it on the next build.

The deployed site uses **Google Analytics 4** for aggregate engagement metrics (panel opens and install-command copies). Visitors see a consent banner on first visit with equally-prominent Accept / Decline buttons (Consent Mode v2; default-denied until accepted; revocable from the footer at any time). No PII is captured and forks/local dev have it off by default — see [`docs/architecture.md` → Analytics](docs/architecture.md#analytics) for details and how to wire your own GA4 id.

## Bundles

Install a curated set of skills in one go:

| Bundle                 | Skills                                                                     |
|------------------------|----------------------------------------------------------------------------|
| Backend Developer      | `find-breaking-rest-api`, `find-dead-code`, `improve-logging` (all via `code-audit`), `changelog` (via `docs`) |
| Open Source Maintainer | `changelog`, `document-project` (via `docs`), `brainstorm`, `find-skills`              |
| Code Quality Reviewer  | `find-dead-code`, `improve-logging`, `find-breaking-rest-api` (all via `code-audit`)   |
| Full Stack             | all skills                                                                 |

## Schema Compatibility

This marketplace follows the [Anthropic plugin schema](https://anthropic.com/claude-code/marketplace.schema.json). Each `plugin.json` declares which skills and MCP servers the plugin provides:

```json
{
  "name": "task-agent",
  "description": "...",
  "author": { "name": "dan323" },
  "category": "automation",
  "skills": ["./skills/task-agent"]
}
```

Sub-agents live in `plugins/<name>/agents/` and are auto-discovered by Claude Code from that directory — they do not need to be listed in `plugin.json`.

## Documentation

- [Getting Started](docs/getting-started.md)
- [Architecture](docs/architecture.md)
- [Contributing a Skill](docs/contributing.md)
- [Roadmap](docs/plan.md)
