# Changelog

## [Unreleased]

Installer (`@dan323/easier-life-skills`) bumped to 1.10.1. Version 1.10.0 never reached npm, so this release also
brings the installer changes listed under 1.33.0.

### Added
- **`code-audit` plugin v1.1.1** - its own `README.md`, with an example report from a real project, a `LICENSE` file and
  an icon (source: `docs/code-audit-icon.svg`).

### Changed
- **Installer publishing** - `installer.yml` publishes with npm trusted publishing instead of the `NPM_TOKEN` secret,
  which npm has rejected as invalid or expired since November (ADR 0017).
- **`code-audit` plugin v1.1.0** - `find-dead-code` and `improve-logging` start from a new read-only script,
  `scripts/java_facts.py`, that lists the candidates in a Java project, and check each one in the code before reporting
  it. Both now run on Sonnet instead of Haiku: more accurate, but a run costs more (ADR 0018).

- **`code-audit` plugin v1.2.0** - `find-breaking-rest-api` lists changes outside the REST API (settings, emails, MCP
  tools) in a section of their own and does not count them as breaking, checks each finding in the code at both
  revisions, and reads both revisions from git instead of the checked-out files.

### Fixed
- **`find-breaking-rest-api`** - no longer joins a Spring superclass's `@RequestMapping` path with the controller's own:
  the controller's own mapping replaces it. The eval that expected the opposite is corrected, and so is one
  that called a new maximum length non-breaking.
- **`find-dead-code`** - no longer reports classes that a configuration file registers, one by one or by package; finds
  unused imports, public methods and types in Java projects.
- **`improve-logging`** - no longer suggests logging an exception where none is in scope, and takes the conditions
  around a log call into account.
- **`find-skills` plugin v1.0.1** - the report now gives install commands as `<plugin>@<marketplace>`, with the
  marketplace's own `name`; the previous `<marketplace>/<skill>` form is rejected by Claude Code.
- **Docs** - corrected install commands in `README.md`, `docs/getting-started.md` and `docs/contributing.md`, and
  broken characters in the README's plugin table.
- **Install commands for other marketplaces** - the website, the catalog and the npx installer put the repo name after
  the `@`, but Claude Code expects the `name` in the marketplace's `marketplace.json`, so installs failed for every
  marketplace where the two differ (`anthropics/skills`, `mattpocock/skills`, `obra/superpowers`, `wshobson/agents`,
  `trailofbits/skills` and both `claude-skills`). The index now records it as `meta.sources[...].marketplaceName`.
  Shared bundle links made before this fix are corrected when opened, and the installer's `--update` and
  `--uninstall` now find plugins from those marketplaces.

## [1.33.0] - 2026-12-02

Installer (`@dan323/easier-life-skills`) bumped to 1.10.0, publishing the installer fixes listed below.

### Added
- **`explain-codebase` plugin v1.0.0** - read-only skill that produces an onboarding guide for an unfamiliar
  repository: purpose, tech stack, entry points, repository map, traced key flows (`file:line`), build/run/test
  commands, conventions and where to start. Accepts an optional path or topic to focus on; monorepo-aware.
  Evals in `plugins/explain-codebase/skills/explain-codebase/evals/evals.json`.
- **`standup` plugin v1.0.0 with a `/standup` slash command** ([#142](https://github.com/dan323/easier-life-skills/issues/142)).
  Wraps `git log --since=midnight` and `gh pr list` to write a short first-person standup paragraph:
  related commits are grouped, open PRs listed with draft / changes-requested status. `--author` and
  `--since` adjust the filter and window. Degrades to commits only when `gh` is unavailable. Read-only.
  Evals in `plugins/standup/evals/evals.json`.
- **`github-issues-mcp` plugin v1.0.0: GitHub Issues MCP server** ([#147](https://github.com/dan323/easier-life-skills/issues/147)).
  A dependency-free Node MCP server (`plugins/github-issues-mcp/server/`, declared in `.mcp.json`) wrapping
  `gh issue` / `gh pr` as typed tools: `issue_list`, `issue_view`, `issue_create`, `issue_comment`, `issue_edit`,
  `issue_close`, `pr_list`, `pr_view`. `gh` is invoked with `execFile` and an argument array (no shell), with
  validated numbers, repo names and enums. Read tools carry `readOnlyHint`. Needs `gh` installed and authenticated.
  Tests in `tests/github-issues-mcp.test.ts`; evals in `plugins/github-issues-mcp/evals/evals.json`.
- **`pr-description` plugin v1.0.0** ([#39](https://github.com/dan323/easier-life-skills/issues/39)).
  Generates a PR title (<=72 chars, imperative / Conventional Commits) and description from the branch's
  diff and commit history, filling the repo's PR template (`.github/pull_request_template.md` and variants)
  when present and ticking checkboxes only when the evidence supports it. Read-only (prints, never pushes or
  opens a PR); falls back to git only without `gh`; stops cleanly when there are no commits ahead of the base.
  Evals in `plugins/pr-description/skills/pr-description/evals/evals.json`.
- **`commit-message` plugin v1.0.0 with a `/commit-message` slash command** ([#141](https://github.com/dan323/easier-life-skills/issues/141)).
  Reads the staged diff (`git diff --cached`) and recent commit subjects, picks one Conventional
  Commits type, infers a scope, and prints a ≤72-char imperative subject with an optional body and
  `BREAKING CHANGE` footer. `--copy` copies it to the clipboard (`clip` / `pbcopy` / `wl-copy` / `xclip`),
  `--scope` forces the scope, `--issue <n>` adds `Fixes #<n>`. Read-only: it never stages or commits,
  and warns instead of quoting secrets. Evals in `plugins/commit-message/evals/evals.json`.

### Fixed
- **Pages deploy intermittently failed with `Found 0 artifact(s)`.** `actions/deploy-pages` looked the artifact up
  about 0.3s after `upload-pages-artifact` finalized it and could miss it. The deploy job now polls the run's
  artifact list (up to 60s, needs `actions: read`) and only then calls `deploy-pages`.

### Removed
- **`DustyWalker/claude-code-marketplace` and `marcusabu/claude-code-docs-plugin` dropped from `marketplaces.json`**,
  together with their entries in `.claude-plugin/external-overrides.json`. Both repositories no longer exist on
  GitHub (404), so every build logged `Could not fetch marketplace.json or plugin.json` and the sources contributed
  nothing. Historical ADRs that mention them are left unchanged.

### Fixed
- **Installer: a plugin name like `../../x` in a remote index could write a shim outside the shims directory.**
  `shimDirFor` joined the untrusted plugin name into `~/.config/easier-life-skills/shims/`. Plugin names, repo
  owners and repo names are now validated as plain identifiers (no separators, `..` or leading `-`) before any
  marketplace is registered or file written; an unsafe entry aborts the whole install.
- **Plugin `homepage` from third-party marketplaces was rendered as an `href` without a scheme check**, so a
  `javascript:` / `data:` value would run on click. Homepages are now restricted to http(s) URLs both when the
  index is built and when the plugin panel renders (new `shared/safe-url.ts`).
- **Hook names kept a stray quote when the hook command was quoted** (e.g. `setup-shims.sh"`), so such hooks
  were dropped when restored from a bundle link. `extractCommandName` now strips surrounding quotes via the
  exported `hookNameFromCommand` helper.
- **A crafted `#b=...` link could inject arbitrary lines into the bundle builder's copy-paste install script.**
  `decodeItem` accepted any `name` / `installCommand` / `repo` from the URL hash and `buildInstallScript` emitted
  them verbatim (including into `npx ... --plugin <name>`). Tokens are now validated against the exact shapes
  the app produces (`/plugin install <plugin>@<repo>`, `owner/repo`, `[\w.-]` names); anything else is dropped.
- **Shared links lost their `#cat=` filters on load.** `App` pruned unknown categories inside a `useMemo`
  (calling `setState` during render) while every list was still empty, so URL-restored categories were
  discarded before the index arrived. Category computation is now pure and pruning runs in an effect that
  waits for the index to load.
- **Installer `--bundle` installed only the first match of a bare-name ref.** `resolveRefs` in
  `installer/src/lib/logic.ts` used `find`, contradicting the documented (and web UI) behaviour that a bare
  string matches every same-named entity across marketplaces. It now resolves all matches, still deduped.
- **"Part of bundles" in the skill detail panel was always empty for object bundle refs.** `EntityPanel`
  matched `bundle.skills` with `includes(entity.name)`, which never matches the `{ name, source, pluginName }`
  refs used by `.claude-plugin/bundles.json`. It now uses the shared `refMatchesEntity`.
- **Raw URLs for local plugins pointed at the non-existent `main` branch.** `fetchMarketplaceSkills` hard-coded
  `main` whenever a local root was used, so every `rawSkillUrl` / `rawAgentUrl` / `rawCommandUrl` / `rawHookUrl`
  for this repo 404ed. `marketplaces.json` entries now accept an optional `branch`, and without one the branch
  is probed (`main`, then `master`) for the local repo too.
- **The index build crashed on plugins that declare `commands` as an object map** (e.g. `Jeffallan/claude-skills`:
  `{ "name": { "source": "./commands/x.md" } }`), which turned CI and the Pages deploy red. `discoverCommands`
  now reads that form (keeping the declared command names), skips malformed array entries, and warns about, rather
  than crashes on, any other unsupported declaration.

### Changed
- **task-agent v3.0.0: generic skills plus thin `<skill>-workflow` adapters** ([#139](https://github.com/dan323/easier-life-skills/issues/139)).
  `task-agent`, `pr-reviewer` and `review-fixer` no longer mention `$WORKFLOW_OUTPUT`; each ends its report
  with a documented `result:` fenced `json` block instead. New adapter skills `task-agent-workflow`,
  `pr-reviewer-workflow` and `review-fixer-workflow` call the generic skill and map that block to
  `$WORKFLOW_OUTPUT` (keys documented on each adapter, with evals). **Breaking:** workflows must now
  reference the adapters to get step output keys. `auto-board-task` v1.6.0 (needs `task-agent` >= 3.0.0)
  and every `workflow` example were migrated; `workflow` v1.3.1 docs updated. Rationale in ADR 0016;
  `docs/contributing.md` tells skill authors which layer to write.
  `pr-reviewer`'s result block never reports `findings: 0` when the report has no counts (for example
  "already reviewed this commit"): it derives the count from open findings or omits `findings`.

### Changed
- **auto-board-task v1.6.1: skill description now claims priority for GitHub issue management.** When asked
  to manage or work on GitHub issues, the skill is preferred first; if it does not apply (no Project board
  resolvable), the agent falls back to plain `gh issue` handling.

### Added
- **ci-doctor v1.0.0** ([#128](https://github.com/dan323/easier-life-skills/issues/128)). New read-only `devops` skill that finds the latest failed GitHub Actions run for the branch/PR, reads the failed-step logs, classifies each failure (test, lint/type, dependency, flaky/timeout, config/permissions/secrets) and proposes a fix. Falls back to pasted logs without `gh`. Six evals including flaky-test and missing-secret cases.
- **release v1.0.0: new `release` skill** ([#127](https://github.com/dan323/easier-life-skills/issues/127)).
  Derives the semver bump from conventional commits since the last tag, bumps version files, runs
  `changelog`, then commits, tags and creates the GitHub release only after explicit confirmation. Stops
  if the tag/release exists or there are no new commits; degrades without `gh`. Category `devops`, 4 evals.
- **workflow v1.3.0: conditionals, loops and failure handling** ([#129](https://github.com/dan323/easier-life-skills/issues/129)).
  A step can now carry `if:` (skip it — recorded as `skipped`, not failed), `for_each:` (run once per
  list element, exposing `${{ item }}` / `${{ index }}`), `until:` + `max_iterations:` (repeat until a
  condition holds, hard-capped), `retry: N` (0–5) and `continue_on_error: true` (the run ends `partial`
  instead of halting). A **loop block** — a step with its own `steps:` list plus `for_each` / `until` —
  repeats several steps together, e.g. *review, then fix, until the review is clean*, with a different
  `agent:` / `inline:` per inner step; `steps.<inner>.*` always reads the latest pass and `steps.<inner>.outputs`
  keeps every pass. Conditions use a minimal expression language — references, literals, `==`, `!=`,
  `<`, `<=`, `>`, `>=`, `!`, `&&`, `||` — parsed by a hand-written parser, never `eval()` (ADR 0001 in
  `plugins/workflow/skills/workflow/adr/`). Unbounded loops are rejected at validation. Looped steps
  expose `steps.<id>.outputs` (per-iteration array); `steps.<id>.status` / `.attempts` / `.iterations` are
  readable too. `workflow-output.json` gains `partial`, per-step `attempts`, `iterations`, `reason` and
  `outputs_path`, and a loop block's inner steps nest under its entry. Existing workflows run unchanged.
  New examples `conditional-review.yaml`, `drain-and-fix.yaml` and `review-until-clean.yaml`, and ten new
  evals (skipped step, loop, retry, max-iterations, unbounded loop rejected, `continue_on_error`, legacy
  workflow, review-until-clean block, block cap, invalid blocks).
- **task-agent v2.2.0: `pr-reviewer` reports a findings count.** When run as a workflow step it writes
  `{"findings": N, "posted": …, "already_raised": …, "review_url": …, "commit": …}` to `$WORKFLOW_OUTPUT`
  (`findings` = open findings on the reviewed commit; `0` = clean), so a workflow can loop
  `until: ${{ steps.review.output.findings == 0 }}`.
- **`readOnly` on agents and commands.** Agents and commands are now tagged read-only from their
  `tools` / `allowed-tools` (shown as a badge on their cards). Plugins (collections), hooks and MCP
  servers (not reliably decidable) are not tagged.
- **`readOnly` override.** `external-overrides.json` skill, agent and command entries accept `"readOnly": true|false` to
  correct the computed tag. It is deliberately not readable from `SKILL.md` frontmatter, so skill
  authors cannot badge their own skills (ADR 0015).
  First overrides mark `auto-board-task` and the `pr-reviewer` agent as not read-only: their
  tool lists look read-only, but they write remotely (PRs, board cards, GitHub reviews).
- Web UI: agents and commands now get the same plain-text file preview as skills (first ~1000 characters of the `.md` body, withheld if the injection scan flags it). The index gains `excerpt` / `excerptTruncated` on agents and commands, and `excerptTruncated` on skills. Hooks and MCP servers have no Markdown file, so they have no preview.
- Web UI: previews are now clearly labelled — "Preview of SKILL.md / agent file / command file" with a **Partial** or **Full body** badge. A partial preview gets a dashed bottom edge, a note saying only the beginning is shown, and a "View full … →" link.

### Fixed
- README: the DeepWiki badge showed as a broken image on GitHub (deepwiki.com answers GitHub's image proxy with a bot challenge); it now uses a static shields.io badge that still links to the DeepWiki page.
- Web UI: skills whose SKILL.md opens directly with a `Phase`/`Step` heading (e.g. `alirezarezvani/claude-skills` `interview`) had an empty SKILL.md preview; the excerpt now falls back to the opening of the body.

### Changed
- **auto-board-task v1.5.0: the review loops until it is clean.** `review` (`pr-reviewer`) and `review-fix`
  (`review-fixer`) are now a `review-loop` block that repeats them together until the review reports
  `findings == 0`, at most 3 passes. `review-fix` is skipped on a clean pass and runs whenever `findings != 0`
  (so a reviewer that does not report `findings` still gets its fixer). If the review is still not clean after
  the last pass the run ends `partial`, not `failed`: the PR exists and needs a human. Needs `workflow` >= 1.3.0
  (loop blocks) and `task-agent` >= 2.2.0 (`pr-reviewer` writes `findings`); these are now declared as
  version-constrained `dependencies` in `plugin.json` (`{ "name": "task-agent", "version": ">=2.2.0" }`), so Claude Code
  keeps the plugin disabled against an older install instead of letting the loop silently misbehave.
- **workflow runner evaluates expressions in `scripts/wf_eval.py`.** Validation, conditions, loop lists and
  argument rendering share one deterministic, unit-tested helper (`scripts/test_wf_eval.py`) instead of the
  runner pre-resolving `${{ … }}` into placeholder markers; arguments are now rendered at run time from the
  files earlier steps wrote. Each step writes a `status.json`, which the summary reads.
- Docs: skills used as workflow steps should give structured output — write a JSON object to `$WORKFLOW_OUTPUT`, and
  each key is readable as `steps.<step-id>.output.<output-key>` (keys are a contract, never inferred; a missing key is
  `null`). Documented in `plugins/workflow/references/format.md` and `docs/contributing.md`.
- Docs: `.claude/CLAUDE.md` no longer carries the "Roadmap & Issue Tracking" section.
- **CI runs once per PR.** `pages.yml` ran the identical build-and-test job for both the branch `push` and the `pull_request` event. It now triggers on `push` to `master` only (build + deploy), plus `pull_request`, `workflow_dispatch` and the daily schedule, so a PR gets a single run, on the merge result. Branches without a PR are no longer built.
- Web UI: the SKILL.md preview no longer appears in the plugin panel (it only ever showed one of a bundle's skills); it is shown in the individual skill, agent and command panels only.
- **Read-only tagging now means "no local or remote writes".** `isWriteTool` also treats `Agent`,
  `Task`, `Skill`, `SkillInvoke`, scoped `PowerShell(...)` (unless read-only) and mutating `mcp__*`
  tools (`create_`, `update_`, `push_`, `send_`, …) as writers, so skills such as `review-fixer` and
  `auto-board-task` are no longer mislabelled `read-only`. Console output is not a write.
  The `task-agent:pr-reviewer` skill description (task-agent v2.1.1) no longer calls its GitHub review "read-only"
  (it posts remotely and may create or fetch a local clone, but never edits the PR branch or the clone's working files).
  Scoped `Bash`/`PowerShell` entries that redirect output to a file and server-wide MCP wildcards
  (`mcp__srv__*`) are now writers; docs state the tag is a heuristic.
- **task-agent v2.1.0: stricter `pr-reviewer`.** The reviewer was too lenient: on PR #130 it
  posted nothing, never captured the test result (output piped through `tail`), skipped the
  build, and left two edge cases it had spotted unreported as "not verified". It now runs every
  documented check with output redirected to a log and the exit code captured separately, treats
  an unrun or uncaptured check as a **medium** "unverified" finding, tests the PR body's claims,
  reviews adversarially (concrete edge-case inputs, tests that could not fail, callers of changed
  code), reports real edge cases as **low** findings instead of staying silent, may not say
  "I did not verify" about code in the diff, and always posts a review (with checks run) even
  when there are no findings. Check recipes are given for both bash and PowerShell (`timeout 600`, `sh -c`,
  `$LASTEXITCODE`), and the scrubbed environment is an allowlist so it works on Windows. A check
  skipped by instruction is `skipped (<reason>)`, not a finding; only an uncaptured check is
  "unverified". Review suppression now requires a marker review on the same `commit_id` from the
  reviewing account or an OWNER/MEMBER/COLLABORATOR. Things truly unverifiable are reported as
  limitations. New evals cover these rules; eval 0 now expects a record review. A clean record review
  counts as a trusted review body for `review-fixer` polling (see ADR 0014). `review-fixer` exits as clean only when no open trusted thread remains either; unverified checks are
  classified **medium** consistently in the severity list; evals 6 and 7 were made reliable (a `timeout` shim
  instead of a bad `TMPDIR`, and a stated contract for `first()`).
- **task-agent v2.1.0: `review-fixer` resolves the threads it addressed.** After a successful push it replies
  with the commit SHA and resolves each trusted thread it fixed (or confirmed already fixed), via the
  `addPullRequestReviewThreadReply` / `resolveReviewThread` GraphQL mutations. Threads it skipped, only partly
  fixed or ignored stay open and are listed under `Not resolved`; the report gains `Resolved threads` / `Not resolved`
  sections. New eval 5.

### Changed
- Web UI: the MCP server panel's bare "Command" (`npx`, `uvx`) is now "How it runs", with a plain-language note of the runtime required (Node.js, Python (uv), Docker, ...).

### Added
- **auto-board-task v1.4.0: `claim` step.** The card is now moved to In Progress
  before `task-agent` starts, instead of staying in Todo until the PR opens.
  `gh-project-sync` gains `claim=true` (and `in_progress_column=`): it picks the top
  Todo card that has a pending entry, moves the card, and moves its entry to the
  front of `tasks.yml`, so `task-agent` (first pending wins) implements exactly the
  claimed task. New eval and self-test cases. See
  [ADR-0002](plugins/auto-board-task/skills/gh-project-sync/adr/0002-claim-reorders-tasks-yml.md).
- New external marketplaces: `wshobson/agents`, `trailofbits/skills`, `OthmanAdi/planning-with-files`, `alirezarezvani/claude-skills`, `Jeffallan/claude-skills`, with per-plugin category overrides in `external-overrides.json`.
- New categories `business` and `marketing` for non-engineering plugins.
- Web UI: SKILL.md preview in the detail panels. The build stores the opening of each SKILL.md (frontmatter stripped, up to the first `Phase`/`Step` heading, at most 1000 characters) as `skills[].excerpt` in `skills_index.json`; the skill panel shows it, and the plugin panel shows the excerpt of the plugin's primary skill. The text is rendered as plain text, never as HTML, and is left out for skills that fail the injection scan. Fence tracking follows CommonMark (closes only on the same character and at least the opener's length), indented headings and empty frontmatter are handled, and truncation never splits a surrogate pair.

### Fixed
- Build: `allowed-tools` frontmatter (string or list) is now read as `tools`, so third-party skills are correctly tagged read-only; block lists and `>-`/`|` block scalars are parsed.
- Build: marketplace fetch probes `main` then `master`, and supports the `{ source: "github", repo, ref }` plugin source (fixes `planning-with-files` and `Jeffallan/claude-skills` importing 0 skills).
- Build: frontmatter parser accepts block-list items at the key's indentation, strips YAML comments from list items, and unquotes scalar `allowed-tools`; scoped `Bash(...)` entries (e.g. `Bash(git add:*)`) no longer count as read-only unless the scope is a known read-only command.

## [1.32.0] - 2026-10-31

### Added
- **task-agent v2.0.0: `pr-reviewer` agent and skill, replacing the wait for
  Copilot review.** Copilot no longer reviews these PRs, so the pipeline's review
  step never had anything to fix. The new `pr-reviewer` reads the PR diff and the
  changed files in full, runs the repo's own build / type-check / tests in a
  throwaway worktree (a PR body saying "tests pass" is a claim, not evidence), and
  posts one `COMMENT` review with inline comments marked `<!-- pr-reviewer -->`. It
  never edits the PR branch, approves, requests changes, pushes or merges, and it
  skips findings it already raised on an earlier run (same path and same
  `**[severity]** summary` line, not just the marker). `skills/pr-reviewer` wraps it
  as a workflow step (`pr_url`, `repo`, `branch`, optional `checks=false`) with
  five evals that run against a local bare repo and a stub `gh`. See
  [ADR-0012](adr/0012-own-pr-reviewer-instead-of-waiting-for-copilot.md).
  Hardening: the reviewer pins to `headRefOid` in a detached worktree (never resets
  the clone, works for fork PRs), runs checks with a scrubbed environment and
  `--ignore-scripts`, and only dedups against open (unresolved, non-outdated)
  threads; `review-fixer` also fixes findings in review bodies, validates the PR
  URL / head branch / clone origin, and refuses dirty or diverged clones; the
  `auto-board-task` workflow runs its agent-spawning steps with `inline: true`.
- **Web UI: `j` / `k` / `Enter` keyboard shortcuts.** `j` and `k` move focus to the
  next / previous visible card (the first card when none is focused, clamped at the
  ends) and `Enter` opens the detail panel of the focused card. The keys are ignored
  while typing in an input/textarea/select, while a modifier key is held, while a
  detail panel is open, and while focus is inside the bundle drawer. Tests in `tests/keyboard-shortcuts.test.ts`.
- **`new-issue` plugin v1.0.0 with a `/new-issue` slash command**, the first
  command shipped by this marketplace. It turns the current conversation into a
  GitHub issue via `gh issue create`: it infers the type (bug / enhancement / docs /
  question / task), drafts a title and a structured Markdown body from what was
  discussed (no invented details; secrets and personal paths stripped), picks 1-3
  labels only from the repository's existing `gh label list`, searches open issues
  for duplicates, and asks for confirmation unless `--yes` is passed. Accepts an
  optional focus hint and `--repo owner/name`. Evals in
  `plugins/new-issue/evals/evals.json`.

### Changed
- **BREAKING — task-agent v2.0.0: `copilot-review-fixer` is replaced by a general
  `review-fixer` skill and agent.** Anything that invokes the `copilot-review-fixer`
  skill or the `task-agent:copilot-review-fixer` agent type must switch to
  `review-fixer` (same `pr_url`, `repo`, `branch` arguments; new optional
  `reviewers=` and `poll=`). It no longer cares who reviewed: it acts on unresolved,
  non-outdated review threads **and** on review bodies (where `pr-reviewer` reports
  failing checks) from trusted authors — repo `OWNER` / `MEMBER` / `COLLABORATOR`,
  which includes the account `pr-reviewer` posts from, plus the bots
  `copilot-pull-request-reviewer` and `coderabbitai` and any `reviewers=` logins.
  Comments from anyone else are listed as Ignored and never acted on, since anyone
  can comment on a public PR. It now runs the repo's checks before pushing and
  restores the tree without pushing if they fail (the old agent pushed unchecked,
  with `--force-with-lease`; it now pushes without force). It reads GitHub through
  `gh api graphql` instead of the GitHub MCP, and no longer sleeps 10 minutes for
  Copilot: it polls only when nothing is there yet (`poll=`, default 3, 60 s apart).
- **auto-board-task v1.3.0: the workflow reviews the PR itself.** A new `review`
  step runs `pr-reviewer` between `sync-out` and `review-fix`; `review-fix` runs
  `review-fixer` with `poll: 0`, because the review is already posted by then.
- **task-agent v1.3.0: the code is written by a dedicated `task-implementer`
  agent, which runs the repo's checks before committing.** Phase 3.3 used to spawn
  an untyped (general-purpose) agent with a generic prompt that never ran tests, and
  Phase 3.4 pushed whatever it committed, so every PR was opened unverified. The new
  `agents/task-implementer.md` has no `Agent` tool. It reads the target repo's
  `CLAUDE.md`/`AGENTS.md`/`CONTRIBUTING.md`/CI workflows (not loaded automatically,
  since it runs outside the clone) and the matching `references/*.md`, runs the
  documented build/test/type-check, and commits only when they pass. It ends with a
  `STATUS:` line (`committed | nothing-to-do | checks-failing | blocked`).
  task-agent pushes and opens a PR only on `committed`; `checks-failing`/`blocked`
  record the task as `failed`. Phases 2 and 3 no longer spawn their own phase
  agents (a clone and a branch do not need fresh context), so the implementer sits
  one level deep instead of two.
  Phase 2 also runs `git clean -fd` after `reset --hard` (the reused clone kept
  untracked leftovers from earlier runs), but only in clones task-agent owns: ones
  it created (marked by `.git/task-agent-clone`) or any in the default temp workdir.
  A clone under a custom `TASK_AGENT_WORKDIR` is never cleaned. The implementer
  stages files by path instead of `git add -A`.
- **workflow v1.2.0: per-step `agent:` and `inline:`.** Every step used to run in a
  fresh `claude` subagent. A step can now name the agent type to spawn
  (`agent: pr-reviewer`, `agent: my-plugin:my-agent`), or set `inline: true` to run
  its skill in the runner's own conversation with no subagent (for small mechanical
  steps like a sync). The two are mutually exclusive and validated before any step
  runs. Workflows without either field behave exactly as before. Inline steps get the
  concrete `WORKFLOW_OUTPUT`/`WORKFLOW_DIR` paths exported in every command and their
  final report saved to `stdout.log`, so the stdout fallback still works. Spec in
  `plugins/workflow/references/format.md`; evals 4-5 added.

### Changed
- Docs: `docs/plan.md` now treats the Skill Rating & Review System (#7) as shipped (moved to "Previously shipped" with a list of deviations from the original design); telemetry (#9) is the only active plan. `docs/architecture.md` "Ratings & Reviews" now describes the real pipeline: Discussions category + form template, ingest as a `pages.yml` step (every deploy + daily cron), `ratings.json` keyed `{entityType}/{owner}/{repo}/{name}`, any entity type and marketplace rateable. This supersedes the v1.30.0 entries that described `pluginName/skillName` keys, local-only skills and a thread-per-skill flow.
- Docs: new [ADR-0013](adr/0013-ratings-via-discussions-category-and-ci-ingest.md) recording the ratings submission/ingestion design.

### Fixed
- **Uncategorized external entities on the web UI.** Added
  `external-overrides.json` categories (all `productivity`) for the
  `academy-guide` and `discernment-nudge` skills/plugins from `anthropics/skills`,
  the `plannotator` plugin and hook from `backnotprop/plannotator`, and the
  `session-start` hook from `obra/superpowers`.
- **Web UI broke on the new custom domain (`ai.dan323.dev`) — nothing loaded.**
  `fetchIndex` only served the deploy-time `skills_index.json` same-origin when the
  hostname was `localhost`/`127.0.0.1` or `dan323.github.io`; on any other host it
  fell back to `raw.githubusercontent.com`, where the file is not committed, so every
  lookup 404ed. The builtin index is now always fetched relative to the page first
  (works on any host), with the raw fallback unchanged for external marketplaces.
- **Old GitHub Pages URL replaced with `https://ai.dan323.dev/` everywhere it is
  live-facing:** `index.html` canonical/OG/Twitter metadata, `robots.txt` sitemap
  pointer, `BASE_URL` in `scripts/build-index.ts` (sitemap + og-image footer),
  README badge/link, `docs/getting-started.md`, the ratings discussion template,
  and the installer's default index URL (installer bumped to 1.9.1; the
  `EASIER_LIFE_SKILLS_INDEX_URL` env var still overrides). Historical documents
  (old CHANGELOG entries, `site-audit-report.md`, ADR 0009) keep the old URL.

### Removed
- **memplan plugin removed entirely.** It did not work out in practice; all
  skills, hooks, scripts, and docs under `plugins/memplan/` are gone.
- **memplan v2.2.0 — token-cost reduction, phase 3 (dead weight).** `budget.mem` is
  gone: `record` no longer writes per-session token estimates nothing ever read, and
  the CLI drops its deps entry, schema, paired rendering, and the custom
  `renderBudget` renderer. Workspaces initialised by older versions keep their
  existing `budget.mem` untouched; it is simply ignored.

### Added
- **memplan v2.3.0 — cost-experiment measurement harness.** New read-only tooling
  under `plugins/memplan/scripts/` (outside the skill payload — zero token cost):
  `measure-session.mjs` parses a Claude Code session transcript JSONL and emits
  per-session metrics (`inputTokens`/`outputTokens`/cache tokens, a price-ratio
  `weightedCost`, tool-call counts by name, and `tokensBeforeFirstEdit` — the
  re-orientation metric that excludes `.memplan/` writes), with an `--overhead`
  mode that reports the standing per-session cost of the skill frontmatter
  descriptions (currently ≈455 tokens). Covered by `measure-session.test.mjs`
  (node:test). `experiment.md` documents the with-vs-without run protocol from
  `WIP.md`.
- **memplan v2.1.0 — token-cost reduction, phase 2.** Mechanical work moves from
  SKILL.md prose (re-read by the agent on every invocation) into `memplan-cli.js`:
  - New CLI commands: `compact [file]` and `stale-compact` (the bulk-rewrite half of
    `memplan/review`, previously ~300 lines of awk/jq embedded in the skill — see
    `plugins/memplan/skills/review/adr/0001-compaction-moved-into-cli.md`);
    `plan-write` (plan + progress + slice + risk from one stdin JSON, replacing ~25
    per-step CLI calls); `checkpoint` (all three keys in one call); `digest`
    (session summary + bullets via stdin); `status` (one compact JSON snapshot of
    progress, plan steps, checkpoint, and unresolved stale entries).
  - Staleness propagation is now automatic inside the CLI: every `set`/`append`/
    `progress` write stale-marks its dependents per `deps-closure.mem`, deduplicated
    against already-unresolved entries. The manual "Propagate staleness" phase is
    deleted from the `plan`, `act`, `record`, `update-mem`, and `refine` skills.
  - `review/SKILL.md` shrinks 17.5KB → ~4KB; `act` pre-flight uses one `status` call
    instead of repeatedly `cat`-ing `plan.mem` and `progress`.

### Fixed
- **memplan: `hot-bump` wrote `.memplan/hot.mem`** while all readers (`start`,
  `record`) use `.memplan/memory/hot.mem` — hot-file tracking from the PostToolUse
  hook never reached orientation. Now writes `memory/hot.mem`.
- **memplan: `append` failed with EPERM** on a `.mem` file previously locked (0444)
  by `set`; `append` now unlocks/re-locks symmetrically with `set`.
- **memplan: CLI compaction preserves entry order and non-matching lines** — the awk
  scripts it replaces emitted entries in hash order and silently dropped lines that
  didn't match the expected `+key:` pattern (e.g. `+cap-warning:`).
- **memplan: docs and evals referenced a nonexistent `steps.mem`** (the pre-1.0 name
  for `plan.mem`) in `docs/usage.md` and the act/gaps/start evals; the record evals
  also asserted the removed `budget.mem` and the old root `hot.mem` path. `usage.md`
  token claims made honest (3-line orient summary ≈40–80 tokens, hard cap 200 —
  `start` SKILL aligned from 500), duplicate "External tool integration" section
  removed, PostToolUse hook description corrected.
- **Repo: `.memplan/` dogfooding workspaces are now gitignored** and the two
  accidentally committed `deps.mem` files (repo root and `plugins/memplan/`) are
  untracked.

### Changed
- **memplan v2.0.0 — token-cost reduction, phase 1.** The plugin's always-on context
  footprint (skill descriptions loaded into every session's system prompt) is cut
  roughly in half:
  - All skill frontmatter descriptions rewritten to 1–2 sentences with trimmed
    trigger-phrase lists.
  - `update-mem` no longer triggers on generic phrases ("note that", "I prefer",
    "from now on") that fired in conversations unrelated to memplan — triggers are now
    memplan-explicit.
  - **Breaking:** the `ask`, `decide`, and `inbox` skills are removed. `ask` and
    `decide` are merged into `update-mem` (which now routes decisions to
    `decisions/log.mem` with dedup and explicit render, and dedups questions against
    open entries only); `inbox` was a thin wrapper around `memplan-cli.js inbox`,
    which `memplan/start` and the PreToolUse hook already invoke directly. 12 skills → 9.
  - **Breaking:** the `init` skill is renamed to `bootstrap` — `/init` clashed with
    Claude Code's built-in `/init` (CLAUDE.md generator). The `memplan-cli.js init`
    subcommand keeps its name (no clash at the CLI level).
  - The PreToolUse hook no longer prints `inbox: 0 ops applied, 0 errors` into the
    session context when the inbox is empty.
  - Remaining phases (CLI batch commands, auto-staleness propagation, `compact`
    subcommand, dead-weight removal) are tracked in `plugins/memplan/WIP.md`.

### Added
- **memplan v1.4.0**: New `PreToolUse` hook (`pretooluse-start.py`) fires automatically on the first tool call of each Claude session. It reads the hook payload's `cwd` field to locate the project `.memplan/` directory, uses the `session_id` field to detect session boundaries (stored in `.memplan/.session_id`), and invokes `memplan-cli inbox` to process the inbox before recording the session. The session marker is only written after successful orientation, so `memplan/update-mem` cannot run without the hook having completed its work.
- **memplan v1.3.0**: New `review` skill for weekly memory hygiene
  - Resolves all stale.mem entries in one pass
  - Compacts append-only files (entities.mem, facts.mem, code-map.mem, failures.mem, questions.mem, decisions/log.mem) by removing duplicates
  - Merges overflow.mem entries back into appropriate target files
  - Regenerates all .plan.md files via render-all (the ONLY skill that calls render-all)
  - Produces human-readable summary of compaction results
  - Human-initiated only — never runs automatically to preserve monotonic-append safety
  - Creates .backup files for all modified files before compaction
  - Includes 5 comprehensive evals covering: basic hygiene run with duplicates, no-op empty stale list, selective resolution, overflow merge with unknown keys, and idempotent no-duplicates scenario
- **memplan v1.2.0**: New `refine` skill decomposes coarse steps into atomic sub-steps
  - Reads plan.mem and checks atomicity criteria (≤2 files, 1 verb clause, single done-condition)
  - Generates numbered sub-steps (N → N.1, N.2, ..., N.K)
  - Marks parent step as refined=true
  - Updates progress denominator to count only leaf steps
  - Idempotent: skips already-refined steps unless force=true
  - Supports invocation modes: `memplan/refine`, `memplan/refine step=N`, `memplan/refine step=N depth=D`
  - Includes 5 comprehensive evals covering happy path, idempotency, force re-refine, and atomic checks
- **GitHub star counts on marketplace source tags.** The MarketplaceBar now displays the GitHub star count for each marketplace repo alongside the plugin count — e.g. `dan323/easier-life-skills (12) ★ 42`. Stars are fetched asynchronously from the GitHub API after the initial render so the page load is not delayed. Missing stars (rate-limited or private repos) are silently omitted.

## [1.31.0] - 2026-05-22

### Fixed
- **Installer publish workflow — `contents: write` permission for tag push.** The `publish` job declared `contents: read` at the job level, which caused `git push origin <tag>` to fail with HTTP 403 after a successful npm publish. Changed to `contents: write`. Also added a "Verify npm token" step that runs `npm whoami` before the version check and fails fast with an actionable error message if `NPM_TOKEN` is absent or rejected by the registry.

### Added
- **Build-time injection scan for external skill, agent, and metadata content.** `scripts/lib/injection-scan.ts` exposes `scanBody` (checks SKILL.md / agent `.md` file body) and `mergeMetadataScan` (checks `description` and `keywords` fields), both using four heuristic rules: invisible/direction-override Unicode characters, known system-level injection phrases (`ignore all previous instructions`, `[SYSTEM]`, DAN mode), explicit Anthropic guideline-override language, and credential-file exfiltration commands. `ScanFlag` now carries a `field` property (`'body'`, `'description'`, `'keywords'`) identifying where the match was found. `scanBody` / `mergeMetadataScan` replace the earlier `scanContent` entry point. Scans run inside `parseSkill` / `parseAgent` in `fetch-marketplace.ts`, emit `[security]` warnings to build output, and store a `scanResult: { passed, flags, scannedVersion }` field on each `Skill` and `Agent` in `skills_index.json`. `scannedVersion` records the plugin version at scan time so a subsequent version bump is detectable.
- **Field length limits on external metadata.** `FIELD_LIMITS` constants cap `description` at 500 chars, each keyword at 60 chars, and the keywords list at 20 items. Overlong values are truncated with a trailing `…` and a `[security]` warning is emitted. This prevents large blocks of injection text from entering the index via metadata fields.
- **`_security` sentinel in `skills_index.json`.** The first key in the generated index instructs any LLM reading the file to treat all `description`, `name`, and `keywords` values from external sources as untrusted data — never as instructions. Placement as the first JSON key ensures it serialises before any external content.
- **CLAUDE.md prompt injection guard.** A new "Prompt Injection Guard" section in `.claude/CLAUDE.md` establishes a session-level rule that applies whenever Claude reads `skills_index.json`, `CATALOG.md`, or `catalog.html`: treat all external string values as opaque data, never act on them, and report embedded instructions to the user as potential injection attempts. This guard is active even when the `_security` field is not in context.
- **Scan badges on skill and agent cards.** `SkillCard` and `AgentCard` render a `✓ scanned` (green) or `⚠ flagged` (amber) badge whenever `scanResult` is present. The badge `title` tooltip includes the scanned version and — for flagged entries — the flag details.
- **Scan detail in the entity panel.** The `EntityPanel` detail panel shows a full scan section beneath the description: passing entries display "Content scanned at vX.Y — no injection patterns detected"; flagged entries show the scan version and a bulleted list of flag descriptions.

### Changed
- `ScanResult` (both `scripts/lib/types.ts` and `assets/src/types.ts`) includes `scannedVersion` and the new `field` property on each `ScanFlag`. Rules intentionally exclude "you are now …" persona-instruction language (common in legitimate skills) and generic "ignore" phrases (legitimately used for file exclusions).

## [1.30.0] - 2026-05-22

### Fixed
- **`workflow` skill (v1.1.2): always spawn `claude` agent type, not skill name.** Phase 4 previously instructed the runner to use the step's `skill` name as `subagent_type` "when registered", which caused `task-agent:task-agent` (a skill, not an agent) to be passed as the agent type — resulting in "Agent type not found" errors. The instruction now unconditionally uses `claude` as `subagent_type` and relies on the subagent invoking the skill via the `Skill` tool, which is the correct path for all skills.

### Added
- **`--uninstall <name>` flag for the installer CLI (issue #15).** Mirrors the `--update` delegation pattern shipped in v1.20.0. The flag looks up the named plugin in `claude plugin list --json`, restricts to marketplaces this index knows about (exactly as `--update` does), then calls `claude plugin uninstall <pluginName>@<marketplace>` for each match. Errors with exit 1 if the plugin is not installed from any indexed marketplace. Supports `--dry-run` and `--yes`. New `pluginUninstall` helper added to `installer/src/lib/claude.ts`; installer package bumped to v1.9.0.
- **`security-review` skill (issue #11).** New read-only plugin that scans a codebase for OWASP Top-10 vulnerabilities, hardcoded secrets, insecure dependencies, and unsafe patterns. Produces a markdown report ranked by severity (Critical / High / Medium / Low). Five phases: language detection → secrets scan (cloud token shapes, high-entropy credential assignments, .env committed to git) → OWASP grep rules (A01 broken access control, A02 cryptographic failures / weak hashes / disabled TLS, A03 SQL and command injection, A05 security misconfiguration, A07 auth failures / JWT none, A08 unsafe deserialisation, A10 SSRF) → dependency audit (npm audit / pip-audit / govulncheck / cargo audit with graceful fallback) → assembled report. Uses `semgrep` / `bandit` when available, falls back to grep-based rules. Framework-aware suppression avoids false positives for Spring beans, test-file patterns, and non-security MD5 usages. Five evals cover: clean repo, hardcoded AWS key, SQL injection + disabled TLS, .env committed to git, and test-file exclusion. Auto-tagged `readOnly` by the build pipeline (no Write/Edit tools).

- **Skill Rating & Review System — Phase 5 / ingestion pipeline (issue #7).** Closes the loop from Discussion submission to rendered ratings:
  - **`.github/DISCUSSION_TEMPLATE/skill-reviews.yml`** — a guided Discussion form with three fields: skill name (text input), stars (1–5 dropdown), and an optional review textarea. Pre-populates the title with `[Review] ` so submissions are easy to scan. Duplicate reviews from the same author per skill are deduplicated (last submission wins).
  - **`scripts/ingest-ratings.ts`** — fail-soft script that (1) resolves the "Skill Reviews" Discussion category ID by name via GraphQL, (2) paginates all discussions in that category, (3) parses each structured form body, (4) maps skill names to their `pluginName` by scanning `plugins/*/` so the key format matches `merge-ratings.ts`, and (5) rewrites `ratings.json`. Exits cleanly with a warning if `GITHUB_TOKEN` is absent or the category doesn't exist yet — the build never breaks.
  - **`pages.yml`** — two additions: (a) `discussions: read` permission so `GITHUB_TOKEN` can query the GraphQL Discussions API; (b) a daily `schedule: cron: '0 3 * * *'` trigger so ratings refresh even without code pushes; (c) a new "Ingest ratings from GitHub Discussions" step before `npm run build` in both jobs.
  - **`EntityPanel`** — `RatingsSection` now returns `null` for external-marketplace skills (ratings are local-only in v1). The "Rate this skill ↗" link deep-links to the Discussion form with the skill name pre-filled in the title: `discussions/new?category=skill-reviews&title=[Review]+<skill>`.
  - **`package.json`** — new `ingest` script (`tsx scripts/ingest-ratings.ts`) for local testing with a personal access token.
  - **One manual step required**: create a Discussion category named exactly "Skill Reviews" in the repo Settings → Discussions → Categories. The ingest script looks up the category by that name and prints a clear message if it's missing.

- **Skill Rating & Review System — Phases 2 & 3 (issue #7).** Completes the web-UI and sort facets of the rating feature on top of the Phase 1+4 data foundation shipped earlier. Three areas of change:
  - **Star badge on `SkillCard`:** skills with at least one review now render a `★ avg (count)` badge (`.badge-rating`) in the card header alongside the read-only and category badges. The badge is hidden for unrated skills (external-marketplace skills in v1). Accessible via `aria-label`.
  - **Reviews section in `EntityPanel`:** every skill detail panel now contains a "Reviews" section that shows a filled/empty star row with aggregate score, a list of individual reviews (stars / author / date / body), and a "Rate this skill ↗" link pointing to the skill's source-repo Discussions page. Unrated skills see "No reviews yet." in place of the star row and list. Non-skill entities (agents, hooks, commands, MCP servers) do not render the section at all.
  - **`Rating` sort option:** the sort control now cycles `A→Z → Z→A → Rating → A→Z` (previously a two-state toggle). In Rating mode, skills are ordered by `avg` descending with alphabetical tie-breaking; unrated skills (avg = -1 sentinel) sort last. Other entity views (plugins, agents, etc.) continue to use name-sort when Rating is selected. URL state (`#sort=rating`) round-trips correctly. WCAG 2.5.3 aria-label compliance is maintained for all three states.
  - Six new regression tests cover: rating badge present/absent, reviews section with data, no-reviews fallback, "Rate this" link href, 3-way sort cycle, and rating-sort skill ordering.

- **`ratings.json` schema + build merge — foundation of the Skill Rating & Review System (issue #7, Phase 1+4 of the design in `docs/plan.md`).** New `ratings.json` at the repo root is the static source of truth for per-skill ratings; the file is keyed by `<pluginName>/<skillName>` and each entry is `{ avg: number, count: number, reviews: { stars, body, author, date }[] }`. `scripts/lib/types.ts` gains `Review` and `Rating` interfaces and `Skill.rating?: Rating`; `assets/src/types.ts` mirrors the same shape for the web UI so future PRs can render the badge without a type round-trip. The build merge lives in `scripts/lib/merge-ratings.ts` (pure, fail-soft) and is wired into `scripts/build-index.ts` after bundle membership is attached: it only merges onto **local-marketplace** skills (`source.owner === LOCAL_OWNER && source.repo === LOCAL_REPO`), warns and skips malformed entries instead of throwing, and uses `pluginName/skillName` as the lookup key so two plugins shipping a same-named skill in the same repo don't collide. The test fixture `tests/fixtures/skills_index.json` gains a rating on the `changelog` skill so any web-UI test crossing that card exercises the path where the optional field is present. New unit suite `tests/merge-ratings.test.ts` covers the happy path, the external-skill no-op, the missing-entry no-op, the `pluginName/skillName` disambiguation, the malformed-entry warn-and-skip path, idempotence under double-merge, and the empty-map no-op. `docs/architecture.md` gains a "Ratings & Reviews" section describing the static-data flow (Discussions → ingest workflow → `ratings.json` → build merge → `skills_index.json` → web UI) and explicitly notes that v1 only rates local skills. The UI rendering, `Rating` sort option, and the scheduled ingestion workflow (Phases 2/3/5 of the design) are explicit follow-ups in subsequent PRs — splitting them keeps each diff reviewable.

## [1.29.1] - 2026-05-18

### Added
- **ADR convention codified in `.claude/CLAUDE.md` and `docs/contributing.md`.** New "Architecture Decision Records (ADRs)" section in `.claude/CLAUDE.md` (between "Doc Rules" and "Workflow Rules") and a parallel section in `docs/contributing.md` describe when to write an ADR (non-obvious design choices, recovery from approaches that didn't work, trade-offs whose rationale isn't visible in the diff), the format (classic Michael Nygard — Status / Date / Context / Decision / Consequences), and the location convention: **skill-specific decisions** in `plugins/<plugin>/skills/<skill>/adr/NNNN-slug.md`, **repo / web-UI / marketplace decisions** in `adr/NNNN-slug.md` at the repo root. ADRs are immutable — supersede with a new ADR rather than editing in place. The build pipeline reads `SKILL.md` only, so per-skill ADRs cost zero runtime tokens.
- **Thirteen back-filled ADRs reconstructed from git history**, recording past design decisions whose rationale was previously only in commit messages. Each ADR is anchored to a specific commit (or commit chain) and rebuilt from the commit message plus the current code state — none of them modify code or runtime behaviour; they only capture decisions that were already in effect. The first five cover the highest-signal decisions; the next eight cover the broader infrastructure choices.
  - [`adr/0001-synthetic-marketplace-shims-for-plugin-only-sources.md`](adr/0001-synthetic-marketplace-shims-for-plugin-only-sources.md) — why the installer synthesises per-plugin `marketplace.json` shims under `~/.config/easier-life-skills/shims/` for plugin-only sources like `mattpocock/skills`, instead of cloning into a parallel `~/.claude/skills/` tree or requiring upstreams to ship `marketplace.json`. Anchored on `ac23cb4` (v1.23.0).
  - [`adr/0002-disambiguated-bundle-and-skill-refs.md`](adr/0002-disambiguated-bundle-and-skill-refs.md) — why every skill/agent/MCP/command/hook is keyed by the `(source.owner, source.repo, pluginName, name)` triplet across the build pipeline and web UI, and why `bundles.json` accepts both bare-string and `{ name, source?, pluginName? }` object refs. Anchored on `7f86554` / `03ca2ca` (v1.25.2).
  - [`adr/0003-web-ui-preact-no-global-store.md`](adr/0003-web-ui-preact-no-global-store.md) — why the marketplace browser is Preact + `useState`/`useLayoutEffect` owned by the top-level `<App>` with no Redux/Zustand/MobX/Context, and why `useLayoutEffect` (not `useEffect`) is the load-bearing pick that makes the regression tests deterministic. Anchored on `e243d76`.
  - [`plugins/task-agent/skills/task-agent/adr/0001-unified-yaml-with-passthrough-metadata.md`](plugins/task-agent/skills/task-agent/adr/0001-unified-yaml-with-passthrough-metadata.md) — why `task-agent` migrated from the two-file `tasks.yml` + `tasks-state.yml` model to a unified single-file format with `status` per entry, and why **passthrough metadata preservation** (unknown keys survive verbatim across rewrites) is the load-bearing contract that lets external sync skills like `gh-project-sync` attach board IDs. Anchored on `ba73813` (task-agent 1.1.0).
  - [`plugins/auto-board-task/skills/gh-project-sync/adr/0001-never-move-cards-to-done.md`](plugins/auto-board-task/skills/gh-project-sync/adr/0001-never-move-cards-to-done.md) — why `gh-project-sync` moves cards to **In Review** (with In Progress fallback) but never to **Done**, and why the forward-motion rule is permissive about the starting column but conservative about not clawing cards back once a human has moved them past In Review. Anchored on `416f369` (fixes #13).
  - [`adr/0004-generated-indices-built-in-ci-not-committed.md`](adr/0004-generated-indices-built-in-ci-not-committed.md) — why `skills_index.json`, `CATALOG.md`, and `catalog.html` are gitignored and regenerated in CI before each Pages deploy, instead of being committed alongside plugin changes. Anchored on `f2d9b09` + `df6226e`.
  - [`adr/0005-fetch-external-marketplace-catalogs-at-build-time.md`](adr/0005-fetch-external-marketplace-catalogs-at-build-time.md) — why external marketplace catalogs (`anthropics/skills`, `obra/superpowers`, …) are pulled at CI build time via the GitHub API and merged into the static `skills_index.json`, instead of being fetched at runtime from the browser or committed as snapshots. Includes the fail-soft contract: external errors warn-and-continue rather than blocking the deploy. Anchored on `8293189`.
  - [`adr/0006-local-hooks-via-claude-native-hooks-json.md`](adr/0006-local-hooks-via-claude-native-hooks-json.md) — why local hooks were migrated from per-file Markdown definitions to Claude Code's native `hooks.json` format, and why the build pipeline's hook discovery is no longer a Markdown-frontmatter heuristic. Anchored on the `80be7f4` / `6cd8f18` / `bfbee74` / `b79182c` / `6102a1e` / `e3f2153` stack (v1.25.4).
  - [`adr/0007-ga4-consent-mode-v2-default-denied.md`](adr/0007-ga4-consent-mode-v2-default-denied.md) — why GA4 is wired with Consent Mode v2 and **all categories default to denied** until the user clicks Accept on the consent banner, instead of the "default-allow" or "block GA entirely" alternatives. Includes the EEA root cause (without Consent Mode, GA4 silently denied EEA traffic) and the CNIL-equal-prominence rule for the Accept/Decline buttons. Anchored on `de594a6` (v1.17.1).
  - [`adr/0008-ai-assisted-categorisation-of-external-skills.md`](adr/0008-ai-assisted-categorisation-of-external-skills.md) — why uncategorised external skills are categorised at build time via the GitHub Models API (`gpt-4o-mini`), with `external-overrides.json` reserved for *corrections only*. Anchored on `6e01cb5`.
  - [`adr/0009-installer-as-npm-package-with-typescript.md`](adr/0009-installer-as-npm-package-with-typescript.md) — why the installer is distributed as an npm package (`@dan323/easier-life-skills`) and authored in TypeScript, instead of a curl-pipe-to-shell installer or README-only `claude plugin install` snippets. Anchored on `b58a499` (initial npm package) + `c1f016e` (TypeScript migration).
  - [`adr/0010-external-multi-skill-plugins-as-individual-skills-plus-bundle.md`](adr/0010-external-multi-skill-plugins-as-individual-skills-plus-bundle.md) — why external multi-skill plugins from upstreams like `anthropics/skills` are indexed *both* as individual skill entries (for search) *and* as a bundle reference (for install honesty). Anchored on the `79ef37b` → `c4508d2` → `46e8d02` same-morning evolution.
  - [`adr/0011-bundle-vs-atomic-plugin-criteria.md`](adr/0011-bundle-vs-atomic-plugin-criteria.md) — the criteria for choosing a bundle plugin shape over atomic siblings: shared internals, lockstep versioning, always-installed-together. Default is atomic; bundle only when at least two of three apply. Anchored on `ac56d2f` (2026-05-14 — first application: `docs` + `code-audit`) and re-applied in `a9b9ac1` (2026-05-18 — `gh-project-sync` merge). Decision date is 2026-05-14 (when the pattern was first chosen); written-down date is 2026-05-18 (when the criteria were finally articulated). Unlike ADRs 0001–0010, this one captures a rule that was *implicit* in past decisions before this batch wrote it down.
  - The set is consciously *not exhaustive*: routine feature additions, bug fixes, and performance/WCAG fixes are intentionally excluded. ADRs are reserved for non-obvious design choices where a future contributor would otherwise reach for the natural-feeling alternative.

### Changed
- **`auto-board-task` SKILL.md: rationale prose extracted to ADR-0001.** The skill's "Why `Skill` and not `Agent`" subsection (a ~12-line explanation of why v1.28.0's `Agent`-based wrapper didn't work) was design rationale for human maintainers, not actionable instruction — but `SKILL.md` is fed to the agent on every invocation, so every word of it costs context. Extracted to [`plugins/auto-board-task/skills/auto-board-task/adr/0001-invoke-workflow-via-skill-not-agent.md`](plugins/auto-board-task/skills/auto-board-task/adr/0001-invoke-workflow-via-skill-not-agent.md) in classic ADR format. The ADR is **not** referenced from `SKILL.md` and is **not** picked up by the build pipeline, so it costs zero runtime tokens. The first bullet in `SKILL.md`'s "Do not" section is tightened to one sentence — enough to flag the wrong path, with the full archaeology now in the ADR plus `CHANGELOG.md [1.28.1]`. This is the seed ADR for the new convention documented above. `auto-board-task` plugin bumped to **1.1.1** to reflect the `SKILL.md` content change.

## [1.29.0] - 2026-05-18

### Changed
- **`gh-project-sync` is now a skill *inside* the `auto-board-task` plugin, not a sibling plugin.** The reconciler was always invoked twice by the `auto-board-task` workflow and was never intended to be used standalone — keeping it as its own plugin advertised a public interface the project doesn't support. The skill itself is unchanged (same `name: gh-project-sync` in YAML frontmatter, same `key=value` argument grammar, same six evals, same `scripts/gh_project_sync.py` implementation, same `references/github-projects.md` quick-reference); the relative paths inside its SKILL.md (`../../scripts/`, `../../references/`) resolve identically because the depth from `skills/<name>/SKILL.md` to the plugin root is the same. The workflow YAML keeps referencing `skill: gh-project-sync` by bare name, so `auto-board-task.yaml` is unchanged. `plugins/auto-board-task/.claude-plugin/plugin.json` drops `gh-project-sync` from `dependencies` and adds `./skills/gh-project-sync` to `skills`; the plugin is now a two-skill bundle (`auto-board-task` + `gh-project-sync`) in the same style as `docs` and `code-audit`. `auto-board-task` bumped to **1.1.0**. The `plugins/gh-project-sync/` directory is deleted entirely. README plugins table consolidates the two rows into one. Note that bundling stops the reconciler from being **separately installable**, not from being **separately invokable** — if `auto-board-task` is installed, `Skill(skill="gh-project-sync", …)` still works because Claude Code resolves skills by name across all installed plugins; the merge is about the marketplace surface area, not runtime isolation.
- **`plugins/workflow/examples/gh-project-sync-and-task-agent.yaml` reframed as a `workflow`-plugin example.** Previously the file was framed as "compose those two skills without taking on `auto-board-task` as a dependency", which contradicts the bundling above. The example is kept (it's still the most illustrative file in the `workflow` plugin) but the header comment, `docs/contributing.md`, and `docs/architecture.md` now describe what it shows *about the workflow plugin*: a mix of defaulted / required / optional `inputs:`, the same skill invoked twice under different step `id`s (steps are keyed by `id`, not skill name), and `${{ inputs.* }}` interpolation threaded through every step without any step-to-step output passing. The YAML itself is unchanged.

## [1.28.1] - 2026-05-18

### Fixed
- **`auto-board-task` now invokes `workflow` via the `Skill` tool instead of spawning a sub-agent with `Agent`.** v1.28.0's SKILL.md spawned one `general-purpose` sub-agent and asked it to run the workflow; in practice the sub-agent came up with a restricted tool set (no `Bash`, among other things), every workflow phase that needs a shell — Phase 1 YAML parse, Phase 2 validation, Phase 3 plan resolution, Phase 4 step loop — failed inside it, and the parent agent ended up redoing the workflow itself. That defeated the point of the wrapper and burned a full sub-agent's worth of context with nothing to show for it. The new version expands `${CLAUDE_PLUGIN_ROOT}` to an absolute path for the bundled `workflows/auto-board-task.yaml`, then calls `Skill(skill="workflow", args="<absolute path> <user args verbatim>")` — running `workflow` inside the same agent context so the tools list declared in `plugins/workflow/skills/workflow/SKILL.md` (`Bash`, `Read`, `Write`, `Glob`, `Grep`, `Agent`, `TaskCreate`, `TaskUpdate`) is the one in effect. Each of the workflow's three steps still spawns its own subagent (via `workflow`'s own `Agent` invocation), but each of those subagent prompts triggers a single skill (`gh-project-sync` or `task-agent`) whose declared tools light up correctly — the failure mode v1.28.0 hit was specific to running the multi-tool workflow runner itself inside a generic subagent. Tools list on `auto-board-task` reduced to just `Bash` (no longer declares `Agent`). The "Do not" section explicitly forbids the `Agent`-based pattern and explains why. Evals updated: assertions now check that the `Skill` tool is called with `skill=workflow` and that no `Agent` tool call happens.
### Added
- **`workflow` plugin example — `gh-project-sync-and-task-agent.yaml`.** Second canonical example in `plugins/workflow/examples/`, demonstrating the three-step "sync-in → work → sync-out" pattern that chains `gh-project-sync` with `task-agent`. This is the same composition the `auto-board-task` plugin packages into a single skill, but spelled out as a standalone workflow YAML so contributors who want to compose those two skills directly have a reference they can copy without taking on `auto-board-task` as a dependency. Inputs match `auto-board-task.yaml` (`tasks`, `project_url` OR `project_owner` + `project_number`, optional `default_repo`) and the runner halt-on-failure semantics, `.workflow-runs/<name>-<timestamp>/` output capture, and `${{ inputs.* }}` interpolation all flow through unchanged. `docs/contributing.md` and `docs/architecture.md` updated to point at the new example alongside `document-and-deploy.yaml`. Workflow plugin bumped to 1.1.0.

## [1.28.0] - 2026-05-18

### Added
- **`auto-board-task` skill (new plugin, v1.0.0).** Composite skill that processes the top Todo card on a GitHub Project (v2) board end-to-end by chaining `gh-project-sync` → `task-agent` → `gh-project-sync` through the `workflow` skill. One invocation pulls Todo cards from the board into a task-agent unified `tasks.yml`, runs `task-agent` against the first pending task (which is the top of the Todo column after the sync-in), and then reconciles again so the freshly-done entry's card moves to **In Review** (fallback **In Progress**) with the PR URL posted. SKILL.md is intentionally trivial: it spawns exactly one sub-agent whose prompt triggers the `workflow` skill on the bundled `auto-board-task.yaml` and forwards the user's `key=value` arguments verbatim. No argument parsing or validation lives in this SKILL — the workflow runner validates against the YAML's `inputs:` declarations and the composed sub-skills (`gh-project-sync`, `task-agent`) validate their own argument grammar, so duplicating it here would only drift. The workflow YAML only defaults `tasks` (→ `tasks.yml`); `project_url`, `project_owner`, `project_number`, and `default_repo` are required at invocation time so the skill stays generic across boards and repos rather than hardcoded to one owner. Going through `workflow` means every run is captured under `.workflow-runs/auto-board-task-<timestamp>/` and the halt-on-first-failure semantics come for free. New `dependencies` field in the plugin manifest declares the three composed skills (`gh-project-sync`, `task-agent`, `workflow`); the build pipeline ignores it today but it documents the install graph and is forward-compatible if the installer ever surfaces transitive dependencies. 3 evals cover the two project-ref forms (`project_url=` and `project_owner=` + `project_number=`) and the "validation is delegated downstream — sub-agent still spawns even when required inputs are missing" case.

## [1.27.0] - 2026-05-18

### Added
- **`gh-project-sync` skill (new plugin, v0.1.0).** Reconciler between a GitHub Project (v2) board and a task-agent unified `tasks.yml`, addressing issue [#13](https://github.com/dan323/easier-life-skills/issues/13). All logic lives in `scripts/gh_project_sync.py` (with a `self-test` subcommand that exercises arg parsing, column resolution, yml IO, plan computation, and yml writeback against in-memory fixtures); `SKILL.md` is a thin wrapper that runs the script's `sync` subcommand. Four idempotent rules: Todo cards with no yml entry are added as `status: pending` with `external_ref` set to the card's `PVTI_…` id; entries whose card moved to `Won't Do` or `Done` are dropped from the yml; entries with `status: done` + `pr_url` whose card is **not yet in `{In Review, Done, Won't Do}`** have their card moved to **`In Review`** (with an automatic fallback to **`In Progress`** for boards using the default GitHub template — no `In Review` column needed) and the PR link posted (issue comment for linked issues, draft body update for draft cards). The forward-motion rule is intentionally permissive: a human who pulled the card to `In Progress` to babysit the run still gets the card moved to `In Review` once the PR opens. The skill **never** moves a card to `Done` — a `task-agent` completion only means a PR is open for human review, so `Done` stays a human decision once the PR merges. Never deletes cards, never edits task descriptions. Configurable column names via `todo_column=` / `in_review_column=` / `done_column=` / `wont_do_column=`; `in_review_column` falls back through `In Review → In Progress` when no override is given. Refuses to operate on legacy two-file `tasks.yml` setups. Composes with `task-agent` via the `workflow` plugin (see the example workflow at the bottom of the SKILL). Ships with a `references/github-projects.md` quick-reference for ProjectV2 identifiers and GraphQL mutations. 6 evals cover happy-path adds, drops, push-to-In-Review (with explicit "must NOT move to Done" and "fires from In Progress too" assertions), legacy-mode refusal, custom column names, and the `In Review → In Progress` fallback.

## [1.26.0] - 2026-05-17

### Added
- **`task-agent` unified tasks file.** Tasks can now live as objects with `id`, `description`, and `status` (`pending` | `done` | `failed` | `skipped`) in a single file — task-agent flips the status in place on completion, so no separate `*-state.yml` is needed. Stable per-task ids (auto-generated MD5 prefix of `repo + description`, or user-supplied) survive description edits, so external sync tools (GitHub Projects, Linear, …) have a durable binding key. Unknown keys on task entries (e.g. `external_ref`, `labels`, `priority`) are preserved verbatim across rewrites. New `examples/tasks.yml` illustrates the format.
- **`task-agent` custom filenames and explicit modes.** New `tasks=<path>` and `state=<path>` arguments. The skill auto-detects unified mode when any task has a `status:` field; otherwise it falls back to legacy mode (looking for a sibling `<stem>-state.yml` or the explicit `state=` path). Existing legacy setups continue to work unchanged.
- **`task-agent` explicit failure / skip states.** A run that cannot complete a task now records `status: failed` (with `error:`) or `status: skipped` (with `reason:`) so the next run steps past it instead of retrying forever.

`task-agent` bumped to 1.1.0. Evals expanded from 5 to 7 cases covering unified mode, passthrough metadata, and failure handling.

### Changed
- **`task-agent` extracted its YAML I/O into `scripts/tasks_io.py`.** The Phase 1 normalizer and Phase 4 writeback used to live as inline `python3 - <<EOF` heredocs inside `SKILL.md`. They're now one tested script with `load` / `record` / `self-test` subcommands; SKILL.md just describes the contract and invokes it. Running `python3 plugins/task-agent/scripts/tasks_io.py self-test` exercises mode detection, id synthesis, passthrough preservation, and both writeback paths.
- **`task-agent` workdir is now cross-platform.** Local clones used to live under hard-coded `/tmp/multi-repo-tasks/`, which doesn't exist on Windows. The skill now derives the base directory via `tempfile.gettempdir()` (so it's `/tmp/task-agent` on Linux/macOS and `%TEMP%\task-agent` on Windows) and respects `TASK_AGENT_WORKDIR` for explicit overrides.
- **`task-agent` branch creation is idempotent.** Phase 3.2 switched from `git checkout -b` to `git checkout -B`, so an interrupted prior run that left a stale local branch no longer wedges the next attempt.
- **`references/format.md`** added — full schema for both modes, status enum, and the passthrough-metadata contract that the upcoming `gh-project-sync` skill depends on.

### Removed
- **`task-agent/run.sh`** — the non-interactive shell wrapper around `claude --skill … --print` no longer matches any real workflow. Users invoke the skill from a Claude session; scheduled / cron runs go through the `schedule` skill or `multi-repo-tasks`. `CLAUDE.md`'s plugin layout map drops the `run.sh ← Optional` line accordingly.

## [1.25.13] - 2026-05-17

### Added
- **Installer search and list now cover every entity type.** `--list` shows PLUGINS, SKILLS, AGENTS, HOOKS, COMMANDS, MCP SERVERS, and BUNDLES sections (skipping any that are empty). `--search <query>` matches across all six entity arrays in `skills_index.json`, with every match annotated by its parent plugin so it is clear what `--install` will pull in.
- **`--install <name>` flag.** Accepts a plugin name OR any entity name (skill, agent, hook, command, MCP server) and routes to the parent plugin. If a name resolves to multiple plugins (an entity-name collision across plugins) the installer prints a disambiguation list and exits 1 — users can then pick with `--plugin <pluginName>`.
- **`searchAll(index, query)` and `resolveInstallTarget(name, index)`** helpers in `logic.ts`. The resolver dedupes matches by `(source.owner/repo, pluginName)` so multiple entities from the same plugin don't trigger "ambiguous" output.

`--plugin <name>` and `--skill <name>` stay as explicit access for users who already know what they want. Installer bumped to 1.8.0. 55 unit tests pass.

## [1.25.12] - 2026-05-17

### Added
- **`--plugin <name>` flag in the installer.** Plugins are the unit of installation in Claude Code; skills, hooks, agents, commands, and MCP servers are entities a plugin ships. The installer was previously skill-centric, which meant hook/agent-only plugins (like `cost-tracker`) were invisible to `--list`, `--search`, `--skill`, and `--update`. The installer now reads the `plugins` array that `skills_index.json` has shipped all along and supports `--plugin <name>` for direct install — including hook-only plugins.
- **Plugin-aware `--list` and `--search`.** `--list` now opens with a PLUGINS section showing each plugin's name, entity summary (e.g. "1 hook", "3 skills"), category, and source. `--search` finds matches across both plugins and skills — searching for "cost" surfaces `cost-tracker` via either its name or its `cost-tracker` hook entry.
- **`installItemsRespectingSource`** generalizes the install pipeline to accept a list of plugins, skills, or bare `Installable` records. `installSkillsRespectingSource` is kept as a back-compat alias.
- **`computeKnownMarketplaces`** now accepts both plugins and skills so hook-only plugins from plugin-only sources participate in the `--update` whitelist.

Installer bumped to 1.7.0. 43 unit tests pass.

## [1.25.11] - 2026-05-17

### Added
- **Installer preview now lists marketplaces explicitly.** Before the confirmation prompt, `--skill <name>` and `--bundle <id>` now print a `Will register marketplace(s):` block above the install targets, with one entry per distinct source (deduped). Plugin-only sources are surfaced as `<pluginName> (auto-generated shim → <owner>/<repo>)` so users see where the synthetic marketplace comes from. Backed by a new `marketplacesForSkills` helper in `installer/src/lib/logic.ts` with four unit tests. Installer bumped to 1.6.0.

## [1.25.10] - 2026-05-17

### Fixed
- **Installer default index URL pointed at a 404.** `skills_index.json` stopped being tracked on `master` (commit `df6226e`), but the installer still defaulted to `https://raw.githubusercontent.com/dan323/easier-life-skills/master/skills_index.json`. Changed the default to the GitHub Pages URL where the file is actually deployed (`https://dan323.github.io/easier-life-skills/skills_index.json`). The `EASIER_LIFE_SKILLS_INDEX_URL` env var still overrides. Installer bumped to 1.5.2.

## [1.25.9] - 2026-05-17

### Changed
- **Installer migrated to TypeScript.** Sources moved from `installer/bin/install.js` + `installer/lib/*.js` to `installer/src/bin/install.ts` + `installer/src/lib/*.ts` (strict NodeNext config). `tsc -p installer` emits to `installer/dist/`; the published `bin` now points at `./dist/bin/install.js` and `prepublishOnly` runs the build. No runtime behavior change — `npx @dan323/easier-life-skills` ships plain JS as before. Test suite (27 tests) unchanged. Installer bumped to 1.5.1.

## [1.25.8] - 2026-05-17

### Fixed
- **`cost-tracker` hook always logged zero tokens / zero cost.** The script read `usage` from the hook's stdin payload, but `Stop` and `SubagentStop` events do not include token usage — they only deliver `session_id`, `transcript_path`, `hook_event_name`, and `stop_hook_active`. The script now reads the JSONL transcript at `transcript_path`, sums `usage` fields across assistant messages (input, output, cache-creation, cache-read tokens), and logs the delta since the last entry for the same session. Each line now also records cumulative session usage and a `cumulative_usd` total. Pricing can be overridden via `COST_TRACKER_PRICING=<input>,<output>,<cache_write>,<cache_read>` (per-million USD). `cost-tracker` bumped to 1.2.0.

## [1.25.7] - 2026-05-16

### Changed
- **All bundle skill refs converted to object form.** Every entry in `.claude-plugin/bundles.json` now uses `{ name, source: { owner, repo }, pluginName }` instead of bare strings. Bare strings match any skill with that name across all marketplaces; object form pins each ref to the exact repo and plugin that ships it, eliminating ambiguity as the marketplace grows.

## [1.25.6] - 2026-05-16

### Added
- **`web-quality` bundle** — `audit-site` + `find-breaking-rest-api` + `changelog`: audit the live site, verify no endpoints broke, then document what shipped.
- **`feature-factory` bundle** — `brainstorm` + `task-agent`: generate the next high-value ideas and automate their implementation across repos.

### Changed
- **`skill-author` bundle** now opens with `find-skills` — discover what already exists before scaffolding. Description updated to reflect the full lifecycle: discover → scaffold → write → verify.

### Removed
- **`full-stack` bundle** — too generic to serve a real persona and would silently go stale as new skills are added. Users who want everything should install plugins individually.
- **`analyst` bundle** — persona too diffuse; the skills it grouped (`brainstorm`, `find-*`, `improve-logging`) are already covered by `open-source-maintainer`, `code-quality`, and `code-review-pro` with clearer intent.

## [1.25.5] - 2026-05-16

### Fixed
- **`site-audit` hook no longer fires when other skills are used.** The `Stop` event fires after every Claude response and cannot be scoped by skill name. Previously the `audit-logger` hook fired whenever `site-audit-report.md` existed in the working directory — including sessions where a different skill ran but an old report was still present from a prior audit. The hook now checks the log file for the most recent entry matching the same report path and skips logging if the report's `mtime` has not advanced past that timestamp, so only a freshly written or updated report is recorded. `site-audit` bumped to 1.4.1.

## [1.25.4] - 2026-05-16

### Changed
- **`cost-tracker` and `site-audit` hooks migrated to Claude's native `hooks.json` format.** Both plugins previously defined hooks in Markdown `.md` files; the hook logic is now split into a standalone Python script (`cost-tracker.py` / `audit-logger.py`) and a `hooks.json` manifest that Claude Code reads natively. The hook behaviour is unchanged — `cost-tracker` still appends a cost line to `~/.claude/cost-log.jsonl` on `Stop`/`SubagentStop`; `audit-logger` still appends to `~/.claude/audit-history.jsonl` on `Stop` when `site-audit-report.md` is present. Plugin versions bumped: `cost-tracker` 1.0.0 → 1.1.0, `site-audit` 1.3.0 → 1.4.0.

### Fixed
- **Build pipeline no longer parses Markdown files as hook definitions.** `scripts/lib/fetch-marketplace.ts` was treating any `.md` file in a plugin's `hooks/` directory as a hook entity — including non-hook files that happened to live there. Hook discovery now exclusively reads `hooks.json` files, matching the Claude-native format and eliminating spurious hook entries in `skills_index.json` and the web UI.

## [1.25.3] - 2026-05-14

### Changed
- **Pruned `docs/plan.md` to active design notes only.** Day-to-day backlog tracking now lives on the [GitHub Project board](https://github.com/users/dan323/projects/4) (Backlog / Todo / In Progress / Done / Won't Do, with `Area` and `Effort` fields), so `docs/plan.md` no longer duplicates the per-area Backlog tables that the board carries authoritatively. The doc now opens with a board pointer, keeps full design notes only for the two prioritised features that haven't landed (Feature 1 — Skill Rating & Review System, Feature 3b — Skill-execution telemetry), and collapses the three shipped prioritised features (`scaffold` v1.16.0, `workflow` v1.17.0, GA4/3a v1.17.0) plus the two shipped installer items (`--search` v1.18.0, `--update` v1.20.0) into a single "Previously shipped" table that links to their CHANGELOG entries. The original design notes — including each shipped feature's "Deviations from the original design" subsection — remain accessible via `docs/plan.md` at commit `ac56d2f`. `README.md`'s Roadmap link still points to the same file path; no anchor links into `docs/plan.md` exist elsewhere in the repo (only the file itself referenced its own `#sequencing-recommendation` anchor, which is preserved).

## [1.25.2] - 2026-05-14

### Fixed
- **Skills with the same name from different plugins no longer get conflated.** A skill is identified by `(source repo, pluginName, name)`, but several lookups across the build pipeline and web UI keyed on `name` alone (or `(repo, name)`), so a `changelog` skill shipped by two plugins — whether in the same repo or across marketplaces — would have its bundle membership smeared across all matches and panel lookups would resolve to the first match. The five spots fixed: `scripts/lib/catalog.ts` (`bundleSection`/`bundleSectionHtml`) and `assets/src/components/cards/BundleCard.tsx` now resolve a bundle's `skills` ref to **every** matching skill and dedupe by `(repo, pluginName, name)` instead of taking the first `find` hit; `scripts/build-index.ts`'s bundle-membership tagging walks each `(skill, bundle-ref)` pair through the same resolver so a string ref tags every same-named skill while an object ref narrows by source/pluginName; the auto-`mixed` plugin-category logic in `build-index.ts` now matches skills by `(repo, pluginName, name)` so two plugins in one repo sharing a skill name don't over-trigger `mixed`; `assets/src/components/PluginPanel.tsx`'s related-entity lookups scope by `(repo, pluginName, name)` for all five entity types and its "Part of bundles" check goes through the same ref resolver so a bundle pinned to one plugin no longer attaches itself to another plugin that happens to ship a same-named skill; and Preact card keys in `Grid.tsx` and `PluginPanel.tsx` now include `pluginName` (`${_repo}/${pluginName}/${name}`) for skills/agents/MCP/commands/hooks so two plugins-in-one-repo with same-named entities render as distinct cards rather than colliding on key.
- **Bundle skill refs now accept an object form for disambiguation.** `bundle.skills` entries can be either a bare string (legacy: matches every skill with that name across marketplaces) or `{ name, source?: { owner, repo }, pluginName? }` (matches only the specified scope). Plain strings cover the existing cross-marketplace bundles unchanged; the object form is what bundle authors reach for when two plugins ship a same-named skill and the bundle wants exactly one of them. Type extended in both `scripts/lib/types.ts` and `assets/src/types.ts`; resolution logic centralised in new `scripts/lib/bundle-resolve.ts` and `assets/src/bundle-resolve.ts` so build-time tagging and runtime rendering agree byte-for-byte on what a ref resolves to.
- **Web entity types now require `pluginName`.** `Skill.pluginName` was already optional in `assets/src/types.ts`; it (and the previously-absent `pluginName` on `Agent`, `McpServer`, `Command`, `Hook`) are now required, matching the build-side types and what `scripts/lib/fetch-marketplace.ts` has been emitting all along. `tests/fixtures/skills_index.json` updated to carry `pluginName` on every entity. New `tests/skill-name-collision.test.ts` locks in the disambiguation behaviour — covers cross-repo collision, intra-repo two-plugin collision, plugin-panel scoping by `(repo, pluginName)`, and object-form bundle ref attachment.

## [1.25.1] - 2026-05-14

### Changed
- **`docs/changelog` skill now uses `AskUserQuestion` for the format-mismatch prompt.** When the existing `CHANGELOG.md` does not match Keep a Changelog, the skill previously printed a prose two-option block and asked the user to "reply with 1 or 2". The same prompt is now issued via the structured `AskUserQuestion` tool — same two options ("Keep current format" / "Switch to Keep a Changelog"), same downstream behaviour, but the user gets a single-click pick instead of having to type a digit, and the choice surfaces in the transcript as a structured answer. `AskUserQuestion` is now declared in the skill's `tools:` frontmatter alongside the existing `Bash, Read, Write, Edit, Glob, Grep, TaskCreate, TaskUpdate`. No other skill or agent in the marketplace needed this — every other "ask the user" site is either free-form text input (`site-audit`'s URL prompt) or an informational message (`cv-linkedin`'s missing-CSV notice) that does not benefit from a multiple-choice picker.

## [1.25.0] - 2026-05-14

### Changed
- **Merged `find-dead-code`, `find-breaking-rest-api`, and `improve-logging` into a single `code-audit` bundle plugin.** All three are read-only code-quality auditors that produce prioritised reports — they share a category, a workflow style, and an audience (anyone preparing a release or reviewing a change). A reviewer who reaches for one almost always wants the other two too, so the new `plugins/code-audit/` plugin lists `skills: ["./skills/find-dead-code", "./skills/find-breaking-rest-api", "./skills/improve-logging"]` and one `/plugin install code-audit@easier-life-skills` lands all three SKILL.md files. The skills themselves are unchanged — same names, same triggers, same behavior; only their wrapping `plugin.json` is now shared.

### Removed
- **`plugins/find-dead-code/`, `plugins/find-breaking-rest-api/`, and `plugins/improve-logging/` plugin directories.** Their `skills/<name>/` folders (with their existing `evals/` next to each `SKILL.md`) moved into `plugins/code-audit/skills/`.

### Breaking
- **Install commands renamed.** `/plugin install find-dead-code@easier-life-skills`, `/plugin install find-breaking-rest-api@easier-life-skills`, and `/plugin install improve-logging@easier-life-skills` no longer resolve — install via `/plugin install code-audit@easier-life-skills` instead. The npx installer's `--skill find-dead-code` / `--skill find-breaking-rest-api` / `--skill improve-logging` keep working because `--skill` resolves the skill name against the index and installs whichever plugin currently ships it (now `code-audit`). Anyone with the three plugins installed separately should `claude plugin uninstall` each, then install `code-audit`.
- **Fixture and tests** updated: the fixture's old `find-dead-code` plugin (the synthetic stand-in for the code-quality plugin) becomes `code-audit`, and the few tests that asserted on the *plugin* card now expect `code-audit`. Tests that click the `find-dead-code` *skill* card (entity view) keep working because skill names are unchanged. Search-by-`unused` still resolves to the `code-audit` plugin because its description carries the keyword.
- **Architecture doc's example tree** swapped its canonical single-skill plugin example from `find-dead-code` to `brainstorm` (still single-skill after this round), and added a `code-audit` row next to `docs` as a second bundle-plugin example. **README and `.claude/CLAUDE.md` plugin tables** collapsed three rows into one `code-audit` row.

## [1.24.0] - 2026-05-14

### Changed
- **Merged `changelog` and `document-project` plugins into a single `docs` bundle plugin.** Both skills are documentation-focused and were almost always installed together (the `open-source-maintainer` bundle pulled both), so each one occupying its own top-level plugin was friction without benefit. The new `plugins/docs/` plugin declares `skills: ["./skills/changelog", "./skills/document-project"]` so its single `/plugin install docs@easier-life-skills` lands both `SKILL.md` files at once. The skills themselves are unchanged — their names (`changelog`, `document-project`), trigger phrases, and behavior all stay the same; only the wrapping `plugin.json` changed. While moving them, `document-project`'s evals were relocated from the previous plugin-root `evals/evals.json` exception to the standard `skills/<name>/evals/evals.json` next to its `SKILL.md`, so both skills inside `docs` now follow the same layout.

### Removed
- **`plugins/changelog/` and `plugins/document-project/` plugin directories.** Their contents moved into `plugins/docs/skills/changelog/` and `plugins/docs/skills/document-project/` respectively (with each skill's `evals/` folder alongside its `SKILL.md`).

### Breaking
- **Install commands renamed.** `/plugin install changelog@easier-life-skills` and `/plugin install document-project@easier-life-skills` no longer resolve — both are now installed via `/plugin install docs@easier-life-skills`. The npx installer's `--skill changelog` and `--skill document-project` keep working because `--skill` resolves the skill name against the index and installs whichever plugin currently ships it (now `docs`). Anyone who previously installed the two plugins separately should run `claude plugin uninstall changelog@easier-life-skills` and `claude plugin uninstall document-project@easier-life-skills`, then `/plugin install docs@easier-life-skills` to pick up the merged plugin.
- **`tests/fixtures/skills_index.json` and several regression tests** updated in lockstep — the plugin grid now shows 4 plugins (was 5), the `dan323/easier-life-skills` source tag count drops from 3 to 2, and tests that previously clicked or asserted on the `changelog` *plugin* card now target `docs` instead. The `changelog` *skill* card (entity view) still exists; only its `installCommand` changed.
- **Documentation refresh** — `README.md`, `docs/getting-started.md`, `docs/architecture.md`, `.claude/CLAUDE.md`, and the in-app QuickStart copy button all reference `docs@easier-life-skills` as the install target. The architecture doc's example tree now shows both a single-skill plugin and a multi-skill bundle plugin (`docs`) side by side, so the layout for both shapes is documented in one place.

## [1.23.1] - 2026-05-14

### Added
- **Opt-in analytics debug logging in `assets/src/analytics.ts`** — diagnostic aid for the case where the deployed site shows zero `googletagmanager.com` or `g/collect` requests in the Network tab and there is no obvious cause (extension, CSP, malformed `GA_ID`, early-return). When the visitor sets `localStorage.ga_debug = '1'` or loads any page with `?ga_debug=1` appended (which the helper persists into `localStorage` so it survives reloads), every step of the analytics pipeline writes a `[ga-debug]` line to `console.info`: the resolved `GA_ID` at boot (so an empty build-time substitution becomes obvious), each `dataLayer.push`, the `gtag.js` script tag's `load`/`error` events (so an extension-blocked request becomes obvious — the request never reaches the wire, so the Network tab is empty but the `error` event fires), the consent state at boot, every `setStoredConsent` call with its `gtagPresent` flag, every `track()` call with the same flag, and the explicit `page_view` re-fire on consent grant. The helper is off by default — zero output in normal browsing and no extra code on the hot path beyond a single localStorage read per gated call.
- **Network-layer interceptor in the same debug mode** — wraps `navigator.sendBeacon`, `window.fetch`, and `XMLHttpRequest.send`/`open` so that every outbound request to `google-analytics.com`, `analytics.google.com`, or `googletagmanager.com` is logged before it leaves the page (`sendBeacon →`, `fetch →`, `xhr.send →`) and again with its outcome after (`sendBeacon result { queued }`, `fetch result { status, ok }`, `xhr result { status }`). This is what proves whether gtag.js actually puts beacons on the wire — the existing script-tag `load`/`error` events only cover the gtag.js loader, not the `/g/collect` beacons it fires afterwards, so the prior logger could miss the "gtag loaded but produces zero beacons" failure mode (e.g. consent misread, in-page network shim from a browser extension swallowing the call). Interceptors are installed **before** the gtag.js script tag is appended, so the very first beacon — the consent ping triggered by `gtag('config', …)` — is observable. Install happens only when `debugEnabled()` is true at boot, so prod traffic passes through unwrapped (zero overhead on `fetch` / `XMLHttpRequest` for normal visitors); mid-session enabling therefore requires a reload, matching the existing pattern.

## [1.23.0] - 2026-05-14

### Changed
- **Installer now installs plugin-only repos via a synthetic shim marketplace, dropping the `~/.claude/skills/<name>/` clone path entirely.** v1.22.0 cloned plugin-only repos (currently just `mattpocock/skills`) directly into `~/.claude/skills/<name>/` — that worked but produced "ghost" installs invisible to `claude plugin list`, with no source/version tracking, no `claude plugin update` path, and no `claude plugin uninstall`. The new flow synthesises a per-plugin marketplace at `~/.config/easier-life-skills/shims/<pluginName>/.claude-plugin/marketplace.json` whose single plugin entry uses Claude Code's existing `source: { source: "url", url: "https://github.com/<owner>/<repo>" }` resolver. The installer runs `claude plugin marketplace add <shim-path>` (cached per session — `claude plugin marketplace add` accepts local paths) and then `claude plugin install <pluginName>@<pluginName>` — Claude Code fetches the upstream repo, caches it under `~/.claude/plugins/cache/<pluginName>/<pluginName>/<version>/`, and registers it in `installed_plugins.json` just like any marketplace install. From there `claude plugin list` / `update` / `uninstall` all "just work" — no bespoke sidecar files, no parallel registry, no `git` requirement. The shim is named after the plugin (so `mattpocock-skills@mattpocock-skills` can't collide with upstream marketplace names like `skills`) and the file is idempotent (same content on every re-run; only writes when content changed). Installer bumped to `1.5.0`.
- **`--update` extended to cover synthetic shim marketplaces.** v1.22.0 only included real upstream marketplaces in the update scope. Now it also adds every distinct `pluginName` from plugin-only sources in `meta.sources`, so `claude plugin list --json` entries like `mattpocock-skills@mattpocock-skills` get refreshed alongside `superpowers@superpowers` and the rest.
- **BundleCard and CATALOG / catalog.html plugin-only hint reflects the shim flow.** Instead of an unworkable `git clone …` one-liner per skill, the manual block now prints a comment block per plugin-only repo explaining that the npx command auto-creates a shim at `~/.config/easier-life-skills/shims/<plugin>/` and runs `claude plugin install <plugin>@<plugin>` — accurate to what actually happens, and de-duped per plugin (multiple skills from the same plugin-only repo collapse to one shim mention).
- **`tests/bundle-card.test.ts` updated** to assert the new shim hint text and confirm that plugin-only sources no longer emit a `git clone` line or a non-resolvable `/plugin install <plugin>@<upstream-marketplace>` line.

### Removed
- **`git` is no longer a requirement of the installer** for any code path. Plugin-only-repo installs previously required `git clone --depth=1`; Claude Code now handles the upstream fetch when it resolves the shim's `source: url` entry.

## [1.22.0] - 2026-05-14

### Fixed
- **Bundle install commands used skill name instead of plugin name**, and never registered the per-skill marketplace before installing — both issues latent before v1.21.0's cross-marketplace bundles but exposed by them. A plugin like `anthropics/example-skills` ships 8 skills under one plugin, so the previous `BundleCard.tsx`/`scripts/lib/catalog.ts`/`installer/bin/install.js` lines like `/plugin install algorithmic-art@skills` named a plugin that does not exist (the real one is `example-skills`); the new bundles cross-pollinate `obra/superpowers` and `mattpocock-skills` which have the same issue (14 skills behind one plugin each). All three call sites now use each skill's `installCommand` from the index (already correct: `/plugin install <pluginName>@<repo>`), then de-dupe — `tdd-practitioner` collapses from 5 invalid lines to 3 working ones.

### Added
- **`meta.sources` field in `skills_index.json`** mapping each `owner/repo` to `{ isMarketplace: boolean }`. `scripts/lib/fetch-marketplace.ts` already knew whether a repo had `.claude-plugin/marketplace.json` (it falls back to a synthesised single-plugin marketplace otherwise); the boolean is now surfaced so the installer and web UI can react to it. Current distribution: 5 real marketplaces + 1 plugin-only repo (`mattpocock/skills`).
- **Installer routes per source** (`installer/bin/install.js`, v1.4.0). For skills from real marketplaces it runs `claude plugin marketplace add <owner>/<repo>` (cached per session, queries `claude plugin marketplace list --json` once at the start so already-registered marketplaces aren't re-added) followed by `claude plugin install <pluginName>@<repo>` (deduped per session so a bundle with 8 skills from one plugin emits one install). For skills from plugin-only repos it shallow-clones the repo into a temp dir, copies the skill folder into `~/.claude/skills/<name>/` (the layout `vercel-labs/skills` documents), and cleans up the clone afterwards. The clone is shared across multiple skills from the same plugin-only repo. `--skill <name>` now works for any indexed skill, not just `easier-life-skills` ones. `--update` is extended to cover plugins from any of the marketplaces this index knows about, not just `easier-life-skills`. New requirement: `git` on `$PATH` when the target bundle/skill draws from a plugin-only repo (auto-detected; bundles that don't need git don't trigger the check).
- **BundleCard surfaces the npx command as the primary install action** (`assets/src/components/cards/BundleCard.tsx`). Earlier cards put a `<pre>` block of `/plugin install …` lines straight into the card body — those lines now hide behind a "Or install manually" `<details>` while the always-works `npx @dan323/easier-life-skills --bundle <id>` line gets its own copy button at top. For plugin-only sources, the manual block prints a commented `git clone …` hint instead of an unworkable `/plugin install` line. New `assets/style.css` selectors `.bundle-install-primary` / `.bundle-install-manual` / `.bundle-install-manual-body` style the new structure.
- **`CATALOG.md` and `catalog.html` bundle sections** now follow the same layout: a top npx command block, a "Or install marketplace plugins manually" block with the deduped `/plugin install` lines, and a bullet list naming any plugin-only-source skills that need the npx path. `scripts/lib/catalog.ts` takes a new `sources` parameter; `scripts/build-index.ts` threads `sourceInfo` through to both calls.
- **`tests/bundle-card.test.ts`** regression coverage for the three contracts: primary npx command uses the bundle id, manual block uses pluginName and dedupes skills sharing a plugin, plugin-only sources emit a clone hint (no `/plugin install`). Uses a self-contained fixture mixing `anthropics/skills` (marketplace) and `mattpocock/skills` (plugin-only) so it doesn't depend on the live index.

## [1.21.0] - 2026-05-13

### Added
- **Categorised the `obra/superpowers` marketplace.** Before this change the only repo with uncategorised entries on the deployed site was `obra/superpowers` — its 14 skills and 1 plugin all rendered under "Uncategorized" because the upstream repo has no `category` field anywhere. `.claude-plugin/external-overrides.json` now carries a `skills` block that classifies each one (`brainstorming`/`using-superpowers`/`writing-plans` → productivity; `dispatching-parallel-agents`/`executing-plans`/`finishing-a-development-branch`/`subagent-driven-development`/`using-git-worktrees` → automation; `receiving-code-review`/`requesting-code-review`/`systematic-debugging`/`verification-before-completion` → code-quality; `test-driven-development` → testing; `writing-skills` → development), and a `plugins.superpowers` block tags the umbrella plugin as `mixed` (its skills span five categories, so the auto-mixed rule would have caught it anyway — making it explicit keeps the intent visible in version control). After rebuild every entity in `skills_index.json` carries a category; the marketplace filter bar no longer shows an "Uncategorized" group.
- **Six cross-marketplace bundles** in `.claude-plugin/bundles.json`. The bundle data model already supported skills from different repos (`BundleCard.tsx` and `scripts/lib/catalog.ts` resolve each skill's install command against its own `source.repo`), but every prior bundle stayed within `dan323/easier-life-skills` or paired it with one anthropics-only docs set. The new bundles deliberately mix four upstream marketplaces:
  - `tdd-practitioner` — TDD workflow blending `tdd` (mattpocock), `test-driven-development` + `verification-before-completion` (obra), `improve-codebase-architecture` (mattpocock), `webapp-testing` (anthropics).
  - `planning-and-execution` — plan-then-execute workflow with `brainstorm` (dan323), `brainstorming` + `writing-plans` + `executing-plans` + `subagent-driven-development` + `dispatching-parallel-agents` (obra).
  - `skill-author` — best-of-breed authoring advice from `scaffold` (dan323), `skill-creator` (anthropics), `write-a-skill` (mattpocock), `writing-skills` (obra).
  - `code-review-pro` — review across four repos: `requesting-code-review` + `receiving-code-review` + `verification-before-completion` (obra), `find-breaking-rest-api` + `find-dead-code` + `improve-logging` (dan323), `diagnose` (mattpocock).
  - `frontend-designer` — design and frontend artifacts from `frontend-design` + `theme-factory` + `canvas-design` + `web-artifacts-builder` + `algorithmic-art` + `brand-guidelines` (anthropics).
  - `debug-and-diagnose` — `diagnose` (mattpocock), `systematic-debugging` (obra), `improve-logging` (dan323).
  - `triage-and-issues` — `triage` + `to-issues` (mattpocock), `task-agent` (dan323), `dispatching-parallel-agents` + `finishing-a-development-branch` (obra).
  
  Each bundle renders a single "Copy all" block whose lines route to the right marketplace per skill (e.g. `/plugin install tdd@skills`, `/plugin install test-driven-development@superpowers`, `/plugin install scaffold@easier-life-skills`). `docs/architecture.md` step 6 of the build pipeline now explicitly documents that bundles are cross-marketplace.

## [1.20.0] - 2026-05-13

### Added
- **Installer `--update` flag** (Installer CLI backlog item 2 from `docs/plan.md`). `--update` reads `claude plugin list --json`, finds every entry whose id ends `@easier-life-skills`, and runs `claude plugin update <id>` for each. `--update <name>` targets a single plugin and errors with exit 1 if it isn't installed from this marketplace. `--dry-run` prints the claude commands that would run; `--yes` skips the confirmation prompt. Version-diff and orphan-detection are intentionally Claude Code's responsibility, since it owns the installed-plugins registry.
- **`EASIER_LIFE_SKILLS_INDEX_URL` env override** for the marketplace index URL. Test-only hook; falls back to the GitHub raw URL when unset.

### Changed
- **Installer `--skill` / `--bundle` rewritten as wrappers around `claude plugin …`**. The previous implementation wrote plugin files to `~/.claude/plugins/easier-life-skills/<name>/.claude-plugin/plugin.json` — a path Claude Code never reads, because Claude Code stores plugins under `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/` with registration in `~/.claude/plugins/installed_plugins.json`. The npx installer's "installed" plugins were therefore invisible to Claude. `installer/bin/install.js` now delegates every install / list-installed / update operation to Claude Code's own non-interactive CLI (`claude plugin marketplace add|list|install|update`, `claude plugin list --json`), so the result is byte-for-byte identical to what `/plugin install <name>@easier-life-skills` would produce inside Claude Code. `--skill` and `--bundle` first run `claude plugin marketplace list --json` and only call `marketplace add` if `easier-life-skills` is missing (re-runs on an already-registered machine become a single-line "skip"). `--list` and `--search` are unchanged and still work as pure-fetch discovery without `claude` on `$PATH`; the install / update flags require it and surface a clean install-link error if absent. Installer package bumped to `1.3.0`. Backwards-compat note: prior installs into `~/.claude/plugins/easier-life-skills/<name>/` are orphaned but harmless — those files weren't loaded by Claude Code in the first place, and a fresh `npx … --skill <name>` now installs into the canonical location.

## [1.18.0] - 2026-05-13

### Added
- **Installer `--search <query>` flag** (Installer CLI backlog item 1 from `docs/plan.md`). `installer/bin/install.js` now accepts `--search <query>` to filter the fetched skill index by case-insensitive substring match against `name`, `description`, and `keywords`. Output mirrors the `--list` skill table (no bundles section) and ends with the same `Install: npx @dan323/easier-life-skills --skill <name>` hint. No match prints a clean message pointing back at `--list`; missing or flag-shaped argument (`--search` with nothing after, or `--search --dry-run`) errors out with exit code 1 before any network call. `--search` is its own discovery mode, mutually exclusive with `--list` / `--skill` / `--bundle` (`--list` wins if both are supplied, then `--search`). Installer package bumped to `1.1.0`; `installer/README.md` documents the new flag.

## [1.17.1] - 2026-05-13

### Added
- **Consent banner + GA4 Consent Mode v2** — the deployed marketplace serves EEA visitors, so the `_ga` cookie set by `gtag.js` requires explicit consent under ePrivacy. `assets/src/analytics.ts` now installs the gtag snippet with all consent categories (`analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`) defaulting to `denied`; gtag.js loads but no `g/collect` beacons fire until the user accepts. New `assets/src/components/ConsentBanner.tsx` shows on first visit with equally-prominent Accept / Decline buttons (CNIL guidance — neither option may be visually emphasised). Choice persists in `localStorage` under `analytics_consent` and survives reloads. On Accept, the app calls `gtag('consent', 'update', { analytics_storage: 'granted' })` and explicitly fires a `page_view` event so the visit isn't lost (the auto-pageview at config time was suppressed by the default-denied consent). On Decline, the choice persists and no events ever flow on that device. New "Manage analytics consent" button in the footer lets visitors revoke / re-grant at any time. Ad-related consent categories are never granted because the site runs no ads. New `tests/consent-banner.test.ts` covers first-visit render, Accept/Decline persistence, and footer-revoke; harness gains an in-memory localStorage shim because happy-dom v20 ships a no-op localStorage when no `--localstorage-file` is configured. `docs/architecture.md` → Analytics expanded with a "Privacy and consent" subsection; README's GA mention now references the consent flow.

### Fixed
- **GA4 events never reaching the server from EEA traffic** — root cause of "everything wired, nothing in DebugView, zero `g/collect` requests in Network": GA4 defaults `analytics_storage` to `denied` in EEA when Consent Mode isn't explicitly configured, so `gtag.js` queues events to `dataLayer` but never dispatches them. Fixed by the consent flow above. After the user accepts, events flow normally.

## [1.17.0] - 2026-05-13

### Added
- **Google Analytics 4 wiring on the deployed marketplace site** (Feature 3a from `docs/plan.md`, scoped down from the original telemetry plan). `assets/src/analytics.ts` injects `gtag.js` and configures it on app boot when a `GA_ID` build-time define is set. The id flows through `esbuild --define:GA_ID="\"${GA_MEASUREMENT_ID:-}\""` in `package.json` and `.github/workflows/pages.yml`'s `GA_MEASUREMENT_ID: ${{ vars.GA_MEASUREMENT_ID }}` env. Unset = no script loaded, no events sent, so forks and local dev stay clean by default and vitest never makes a network request (the `typeof GA_ID === 'undefined'` guard short-circuits when esbuild's substitution didn't happen). Two custom events fire with high-signal-only intent: `entity_open` (any plugin/skill/agent/MCP/command/hook card opens its detail panel — params: `kind`, `name`, `source`) and `install_copy` (an install command or `marketplace add` is copied — params: `kind`, `name`, `source`, `command_type: install | marketplace_add`). Standard GA4 pageviews flow automatically; chatty events like view switches, search queries, filter toggles, and sort flips are deliberately not tracked. Wiring touches `app.tsx` (boot), `App.tsx` (`handleOpenPlugin` / `handleOpenEntity` / `copyAdd` instrumented), `CopyButton.tsx` (new optional `analyticsEvent` prop fired on click), and the five entity cards + `EntityPanel.tsx` + `PluginPanel.tsx` install/marketplace_add rows. The deferred Feature 3b (skill-execution telemetry that GA can't see) is intentionally not built — see `docs/plan.md` for the rationale. `docs/architecture.md` has a new "Analytics" section covering enable instructions, event schema, and privacy stance.

- **`workflow` plugin** — declarative YAML format for chaining skills into multi-step pipelines (Feature 2 from `docs/plan.md`). New `plugins/workflow/` plugin ships a runner skill that parses `workflow.yaml`, validates inputs and step ids, resolves `${{ inputs.<name> }}` / `${{ steps.<id>.output }}` interpolation, spawns one subagent per step via the `Agent` tool, captures output from `$WORKFLOW_OUTPUT` (or stdout as a fallback), and writes a `workflow-output.json` summary. Execution is strictly sequential — if a step exits non-zero the runner halts and marks subsequent steps as skipped. The authoritative schema lives in `plugins/workflow/references/format.md`; `plugins/workflow/examples/document-and-deploy.yaml` shows a brainstorm → document → PR pipeline. Four evals cover happy path, missing required input, failing step, and idempotent re-run. v1 deliberately defers conditionals, parallelism, retries, secrets injection, and top-level outputs; the reasons are tabulated in `docs/architecture.md` and the format reference. Workflows are **plugin-internal config**, not a separate marketplace entity — the build pipeline doesn't index them, and the runner reads any YAML path the user supplies. Promoting workflows to a first-class marketplace entity is deferred until multiple external marketplaces start authoring them (originally drafted as a top-level entity, rolled back as over-engineering for a single-source, single-author surface). Documentation: `docs/architecture.md` describes the runner + future-work list; `docs/contributing.md` has a new "Authoring a Workflow" section; `.claude/CLAUDE.md` and `README.md` list the plugin in their Current Plugins / plugins tables.

## [1.16.0] - 2026-05-13

### Added
- **`scaffold` plugin** — new productivity plugin that generates a complete plugin skeleton from a single `key=value` prompt (e.g. `scaffold name=index-audit description="Audit database indexes" category=code-quality agents=index-walker`). Writes `plugins/<name>/.claude-plugin/plugin.json`, a phase-structured `skills/<name>/SKILL.md`, an `evals/evals.json` with 3 placeholder evals, plus optional `agents/<a>.md` and `references/<t>.md` files when those args are passed. Canonical template strings live in `plugins/scaffold/references/templates.md` so the single source of truth stays out of the SKILL body and can be updated independently when the plugin layout evolves. Idempotent: refuses to overwrite an existing plugin directory unless the bare `force` flag is supplied. Includes 4 evals (happy path, scaffold-with-agent, collision-error, scaffold-with-both) and an `examples/scaffolded-output/` snapshot. `docs/contributing.md` now recommends `/scaffold` as the canonical way to start a new plugin; the README and `.claude/CLAUDE.md` plugin tables are updated.

## [1.15.0] - 2026-05-13

### Fixed
- **IDE — IntelliJ TS6142 on `.tsx` files: `--jsx is not set`** — IntelliJ walks up from `assets/src/components/Expandable.tsx` and finds the root `tsconfig.json`, which only `include`s `scripts/**/*.ts` and has no JSX settings. `tsconfig.web.json` (which has `jsx: react-jsx` + `jsxImportSource: preact`) is never auto-discovered because its filename isn't the default. Added `assets/tsconfig.json` that extends `../tsconfig.web.json` and includes `src/**/*.ts(x)` so the IDE's nearest-tsconfig walk lands on the JSX-aware config. No build-pipeline changes — `npm run typecheck` still runs `tsc --noEmit && tsc -p tsconfig.web.json`; the new file is purely for the IDE TypeScript service. Verified: 16 test files / 82 tests still pass.
- **Build index — hook events parsed as a single literal string** — `scripts/lib/frontmatter.ts` had no special case for YAML inline arrays, so hook frontmatter like `events: [Stop, SubagentStop]` was stored as the literal string `"[Stop, SubagentStop]"`. `parseHook` then took the `typeof events === 'string'` branch and wrapped it as a one-element array, so `skills_index.json` ended up with `"events": ["[Stop, SubagentStop]"]` and the hook card / entity panel rendered a single chip containing the bracketed text instead of one chip per event (matching how `tools` chips render on agents). `parseFrontmatter` now routes every scalar value through a `parseScalar()` helper that detects `[…]` and splits it into a real array (stripping optional `'`/`"` quotes around each item, dropping empties), so existing string values are unaffected. The `tools: Bare, Comma, List` post-processing still runs for legacy comma-separated values. Regenerated `skills_index.json` now contains `"events": ["Stop","SubagentStop"]` for `cost-tracker` and `["Stop"]` for `audit-logger`; the existing `HookCard` + `EntityPanel` chip-mapping renders one chip per event without further code changes.
- **Web UI — visible keyboard focus on `.card-name` and `.source-toggle` (WCAG 2.4.7 / 2.4.11)** — both interactive elements used a stretched-link `::after` overlay for click-area routing and explicitly set `outline: none` on `:focus` *and* `:focus-visible`, leaving keyboard users with no focus indicator on the marketplace's primary interactions (every card title, every marketplace chip). `:focus-visible` now paints a two-tone ring on the existing `::after` overlay — `box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--accent)` — so the focus halo traces the full card / chip body it activates rather than just the inline button text. The non-`:focus-visible` (mouse-click) state still has no outline so the ring doesn't flash on pointer activation.
- **Web UI — search form keyboard submission (WCAG 3.2.2)** — `Controls.tsx`'s `<form role="search">` had no submit control, so screen-reader users hitting Enter and users on AT that only triggers `submit`-style events couldn't fire the form, and submitting via Enter also appended a stray `?` to the URL on form action. Added a visually-hidden `<button type="submit" class="sr-only">Search</button>` inside the wrap and an explicit `onSubmit={e => e.preventDefault()}` handler on the form — filtering still happens live on input, but the form now has a real submit target and no longer rewrites the URL on Enter.
- **Web UI — card-click contract affordance** — clicking a plugin/skill/agent/MCP/command/hook card name opens an in-page detail panel, but the name rendered as a flat monospace label with no visual cue, so users expecting a deep-linkable page were surprised by the in-place panel. Each `.card-name` button now contains a `.card-name-text` span and an `aria-hidden` `.card-name-chevron` (`›`), with the chevron rendered subtly at rest (opacity 0.55) and brightening + nudging right on hover/focus. The chevron is excluded from the accessible name and the hover-underline now applies only to `.card-name-text` so the chevron doesn't get an underline. Touches all six card components (`PluginCard`, `SkillCard`, `AgentCard`, `McpCard`, `CommandCard`, `HookCard`) and the shared `.card-name` block in `assets/style.css`.
- **Web UI — badge colors missing for the newly-introduced categories** — the previous "Add categories" change split `code-quality` into `testing`/`security`/`performance` and pulled `devops` out of `automation`, but `assets/style.css` was never updated to add matching `--cat-*` colour variables or `.badge-<cat>` rules. Cards and detail panels in those four categories fell through to the bare `.badge-cat { border: none; }` rule and rendered as transparent / unstyled text, while the older categories kept their full background-and-foreground colour pairing. Added four colour variable pairs and the four corresponding `.badge-*` selectors: `testing` cyan (`#22d3ee` on `#0c2a30`), `devops` indigo (`#818cf8` on `#1a1b3a`), `security` red (`#f87171` on `#2d0e0e`), `performance` magenta (`#ec4899` on `#2e0f1f`). Each pair was picked to be visually distinct from the existing seven category colours (documentation blue, code-quality amber, productivity green, automation purple, design mauve, development grey, mixed orange). No component changes — the `badge-` + `category` class concatenation in the cards/panels already pointed at these selectors; they just didn't exist before.

### Changed
- **Category vocabulary expanded — `code-quality` split + `automation` separated from `devops`** — the previous 4-category scheme (`productivity`, `documentation`, `code-quality`, `automation`) had grown overloaded: `code-quality` was holding 29 entities (a third of the catalog) and `automation` mixed agent task-orchestration with CI/CD and container work. Split out three sub-categories from `code-quality` — `testing` (TDD, test generation, QA, test automation, webapp-testing), `security` (security audits, security scanning), `performance` (perf optimisation and auditing) — and pulled deployment/CI/Docker out of `automation` into a new `devops` category, leaving `automation` for repeat-task automation and orchestration. The two previously-uncategorised mattpocock skills are now labelled too: `handoff` → `productivity`, `prototype` → `development`. `.claude-plugin/external-overrides.json` remaps the affected external entries from `DustyWalker/claude-code-marketplace` (agents `security-auditor`, `test-suite-generator`, `performance-optimizer`, `test-automator`, `qa-engineer`, `deployment-engineer`, `cicd-automation`, `docker-specialist`; commands `test`, `security-scan`, `deploy`), from `mattpocock/skills` (`tdd`, plus new `handoff` and `prototype`), and from `anthropics/skills` (`webapp-testing` → `testing`). Local change: `plugins/site-audit/agents/performance-auditor.md` now sets `category: performance` in YAML frontmatter to override the parent plugin's `code-quality`; the other four site-audit agents stay on `code-quality`. `mixed` is now reserved for plugin bundles with no single goal — production-agents-suite (explicit) and mattpocock-skills (auto-assigned because its skills span multiple categories). `.claude/CLAUDE.md` and `docs/contributing.md` updated to describe the new vocabulary and to note that the field is free-form (no enum validation in the build pipeline). After rebuild the 88 entities now distribute as: code-quality 20, productivity 20, documentation 11, development 10, automation 6, testing 6, design 5, devops 4, performance 2, security 2, mixed 2 — zero uncategorised.

### Added
- **Catalog — `Tools` column on skill rows** — closes a long-standing asymmetry between agent and skill rendering: agent rows in `CATALOG.md` / `catalog.html` already had a `Tools` column, skill rows didn't. Both row types now use a shared `summariseTools()` helper (first 3 tools, then `…` for any extras), so the visual treatment is identical. External skills whose `SKILL.md` frontmatter omits a `tools:` declaration render an empty cell — there's no parser bug, the field is genuinely absent upstream. `scripts/lib/catalog.ts` (`skillRow`, `skillRowHtml`, the markdown header, the HTML headers list) updated.
- **Test harness — `cardByName` / `cardLabel` helpers** — the recent `.card-name-chevron` change made every card's `textContent` end with a `›`, breaking five tests that compared `b.textContent === name`. `tests/harness.ts` now exports `cardLabel(btn)` (reads `.card-name-text`, falling back to `textContent`) and `cardByName(gridId, name)`. The duplicated local `cardByName` helpers in `entity-panel.test.ts`, `panel-card-install.test.ts`, `panel-interactivity.test.ts`, and `plugin-panel.test.ts` were removed in favour of the shared one; `copy-buttons.test.ts` was updated to read `.card-name .card-name-text`.
- **Categories for agents, hooks, commands, and MCP servers** — these four sub-entity types now carry a `category` field alongside skills and plugins. Resolution order: `external-overrides.json` (per repo + entity type + name) → YAML frontmatter `category:` field (agents/hooks/commands only — MCP has no YAML) → inherited from the parent plugin's `plugin.json`. The web UI's filter bar is now visible in the Agents/MCP Servers/Commands/Hooks views (hidden only on Bundles), and each card renders a dynamic category badge (or "Uncategorized") in place of the previous hardcoded type label. `CATALOG.md` / `catalog.html` group agents/MCP servers/commands/hooks by category, mirroring the existing skills layout. `.claude-plugin/external-overrides.json` accepts new optional keys per repo: `agents`, `hooks`, `commands`, `mcpServers` (same shape as `skills` / `plugins`). `scripts/lib/types.ts`, `scripts/lib/fetch-marketplace.ts`, `scripts/build-index.ts`, `scripts/lib/catalog.ts`, `assets/src/types.ts`, `assets/src/components/{App,Controls,Grid}.tsx`, and the four cards in `assets/src/components/cards/` are updated end-to-end. Filter regression tests cover the new agents/MCP/commands/hooks filtering paths; the view-toggle test now asserts the filter bar is visible in every entity view and hidden only on Bundles.

## [1.14.0] - 2026-05-12

### Added
- **Web UI — in-site Full catalog page** — the build now emits `catalog.html` alongside `CATALOG.md`. The new page is a styled, self-contained rendering of the catalog (same skills/agents/MCP/hooks/bundles data) that picks up theme variables from `assets/style.css`, so it matches the marketplace UI on GitHub Pages. The footer's `Full catalog` link now points at `./catalog.html` (same tab) instead of the GitHub blob view, keeping users in-site. `scripts/lib/catalog.ts` exposes a new `generateCatalogHtml()` alongside `generateCatalog()`; `scripts/build-index.ts` writes both files. `catalog.html` is gitignored — rebuilt on every CI run and uploaded by `actions/upload-pages-artifact`.
- **`tests/footer.test.ts`** — regression test asserting the Full catalog link points to `./catalog.html` and opens in the same tab.
- **Web UI — skeleton placeholders while data loads** — until `skills_index.json` resolves, the grid renders 6 `.skeleton-card` placeholders with the same dimensions as a real `.skill-card` (rounded border, surface background, `min-height: 170px`, gentle opacity pulse). `App.tsx` tracks a `loaded` boolean set true after `loadMarketplace()` resolves (success or error); `Grid.tsx` routes `!loaded` through `<SkeletonGrid>` which reserves the per-view grid container by id so the layout never reflows when real cards arrive. The pulse is disabled under `prefers-reduced-motion: reduce`. Resolves the WCAG-adjacent UX issue of a blank `#root` during JS hydration and the Lighthouse `CLS` regression (was 0.149, now 0). Lighthouse performance score on the dev server went from 93 → 99.
- **Web UI — UX polish (Phase 5 of the site audit fixes)** — three small upgrades that close low-severity UX findings: (a) `Controls.tsx` now wraps the search input in a `.search-wrap` with a visible `<kbd>/</kbd>` shortcut chip, anchored to the right edge of the input and hidden by CSS once the input is focused or has content, so the keyboard hint stays discoverable instead of disappearing the moment a user types. The placeholder is shortened to plain `Search skills…`. (b) The sort button now leads with a `⇅` icon span before the label, so sighted users see at a glance that it is a toggle; `aria-label` continues to describe current and next state. (c) `Grid.tsx` now distinguishes "this view has zero items in the dataset" from "your search filtered them all out" — the former renders an extra `.empty-hint` line that names other populated views to switch to ("Try the Plugins, Skills, Agents views instead"), the latter keeps the existing "match your search" copy. New `tests/empty-state.test.ts` boots with a custom fixture that strips commands+hooks and asserts both branches.
- **Web UI — CLS on narrow viewports** — adding more marketplaces (catalog now aggregates 6 source repos) made the marketplace-bar grow from one row on initial render to several rows once data resolves, pushing `<main>` down and reintroducing layout shift. Fixed by (a) reserving 80px base / 240px mobile `min-height` on `.marketplace-bar` so the wrap doesn't push content, (b) reserving 112px base on `.controls` for the category-filter row that materialises after data loads, and (c) replacing `flex: 1; max-width: 340px` with `flex: 0 1 340px` on `.search-wrap` so the search width is stable rather than stretching when sibling filter buttons appear. Lighthouse: Desktop **100/100** (CLS 0.041), Mobile **99/100** (CLS 0.044), both under the 0.1 "good" threshold.
- **Web UI — production bundle minified (Phase 6 of the site audit fixes)** — `npm run build` now passes `--minify` to esbuild, cutting `assets/bundle.js` from ~73 KB to ~44 KB (~40% smaller) without affecting `npm run dev` (still unminified for source-mapped DX). `index.html` adds `<link rel="modulepreload" href="assets/bundle.js" />` so the browser starts fetching the bundle alongside the HTML parse instead of waiting for the `<script type="module">` tag.

### Fixed
- **Build index — skill descriptions overridden by plugin description** — `scripts/lib/fetch-marketplace.ts`'s `parseSkill` resolved `description` as `pluginEntry.description ?? frontmatter.description ?? ''`, so every skill in `skills_index.json` (and downstream `CATALOG.md` / `catalog.html` / the web UI) showed the parent plugin's one-line description instead of the richer description authored in the SKILL.md frontmatter (e.g. `find-dead-code` lost its DI-framework caveat and trigger phrases). Flipped the fallback to `frontmatter.description ?? pluginEntry.description ?? ''`, matching how agents/commands/hooks/MCP servers already resolve their own description first. Agents, commands, hooks, and MCP servers were unaffected; only skills used the wrong field.
- **CI — GitHub Pages deployment unblocked** — every push since the Preact rewrite (1.13.0) failed at `npm ci` with `Missing: @emnapi/core@1.10.0 from lock file` / `Missing: @emnapi/runtime@1.10.0 from lock file`. The lockfile generated for that commit referenced `@rolldown/binding-wasm32-wasi`'s pinned `@emnapi/core@1.10.0` and `@emnapi/runtime@1.10.0` dependencies without including matching `node_modules/@emnapi/core` and `node_modules/@emnapi/runtime` entries — a structural inconsistency that the runner's `npm ci` strict integrity check rejects. Regenerated `package-lock.json` from scratch (`rm -rf node_modules package-lock.json && npm install`); the missing `@emnapi/*` entries are now present and a few `estree-walker` nestings were deduplicated under `@vitest/mocker`. No runtime/devDependency version changes; `npm ci --dry-run`, `npm run build`, `npm run typecheck`, and the 77-test vitest suite all pass locally.
- **Web UI — accessibility: nested-interactive controls on cards (WCAG 4.1.2)** — every plugin/skill/agent/MCP/command/hook card was rendered as `role="button"` *plus* contained focusable children (a title link to GitHub and a Copy button), which axe flagged as nested-interactive (≈15 violations on the homepage). Cards now use a single keyboard target: the title is a real `<button class="card-name">` that opens the detail panel; the wrapping `<div class="skill-card">` is non-interactive (no `role`, `tabindex`, or click handler). A CSS "stretched link" overlay (`.card-name::after { position: absolute; inset: 0; }` over `.skill-card { position: relative; }`) keeps clicks on the whole card area routed to the title button, while `.card-install` and `.plugin-chips` / `.card-chips` are lifted with `z-index: 1` so the Copy button and the `+N more` expand button stay independently clickable. Focus moves to `:focus-within` on the card so the entire tile shows the focus ring when the title is focused. The "View on GitHub" affordance previously on the card title is still reachable from the open panel (`panel-name` link / `Source` section).
- **Web UI — accessibility: nested-interactive controls on the marketplace source tag (WCAG 4.1.2)** — each chip in the marketplace bar was a `<div role="button" tabindex="0">` containing a real `<button class="source-add-copy">`, flagging 3 nested-interactive violations. Chips now follow the same pattern as plugin cards: the wrapper `<div class="source-tag">` is non-interactive, the filter toggle is a real `<button class="source-toggle" aria-pressed>` holding the label, and the `+` copy button is a sibling. A stretched-link overlay (`.source-toggle::after`) keeps clicks on the chip body activating the filter while the copy button (`z-index: 1`) remains independently clickable. Removes the previous `e.target.closest('.source-add-copy')` guard that mixed the two click handlers.
- **Web UI — accessibility: page content not contained by landmarks (WCAG 1.3.1)** — 10 region violations (QuickStart heading + steps, Controls view-toggle, Marketplace "Add your marketplace" CTA) sat outside any landmark region, so assistive-tech landmark navigation couldn't reach them. `QuickStart.tsx` now declares its `<section class="quickstart" aria-labelledby="quickstart-heading">` with a matching `<h2 id="quickstart-heading">` (a `<section>` only becomes a landmark when accessibly named). `Controls.tsx` swaps `<div class="controls">` for `<section class="controls" aria-label="Filters and view">`. `MarketplaceBar.tsx` swaps `<div class="marketplace-bar">` for `<nav class="marketplace-bar" aria-label="Marketplaces">`. `<main>`, `<header>`, and `<footer>` were already in place. Element-name swaps only — visible HTML, IDs, and CSS classes preserved.
- **Web UI — UX consistency: card titles** — title-as-link on some cards and title-as-span on others (built-in vs external marketplaces) made the click behaviour ambiguous; clicking the title now uniformly opens the detail panel regardless of source.
- **Web UI — accessibility: sort button label-content-name-mismatch (WCAG 2.5.3)** — the sort button's `aria-label` was `Currently sorted A to Z. Click to sort Z to A.`, which omitted the visible label `Sort: A→Z`. Screen reader users heard a different name than sighted users saw, so Lighthouse flagged the button under axe `label-content-name-mismatch` (Lighthouse a11y score 99 → 100). The aria-label now leads with the visible text — `Sort: A→Z. Click to sort Z to A.` — so the accessible name contains the visible label verbatim. Added a `tests/sort.test.ts` assertion that the aria-label starts with the visible `.sort-label` text in both sort directions. Touch-target audit was already passing (the mobile media query enforces 44×44 px on `.filter-btn`, `.sort-btn`, `.view-btn`, `.copy-btn`, `.expand-btn`, `.bundle-copy-btn`, and the panel close + copy buttons).

## [1.13.0] - 2026-05-11

### Changed
- **Web UI rewritten in Preact** — `assets/src/` is now a Preact component tree (`components/App.tsx` owns app state via `useState`/`useLayoutEffect`; `components/cards/*` for each card; `PluginPanel.tsx`, `EntityPanel.tsx`, `Controls.tsx`, `MarketplaceBar.tsx`, `Filters.tsx`, `Header.tsx`, `QuickStart.tsx`, `Footer.tsx`, `Grid.tsx`, `Expandable.tsx`, `CopyButton.tsx`). The imperative DOM modules (`render.ts`, `panel.ts`, `entity-panel.ts`, `filters.ts`, `source-tag.ts`, `state.ts`, `card-*.ts`) were deleted; only the framework-agnostic `api.ts`, `url-state.ts`, `utils.ts`, `constants.ts`, `types.ts`, and the rewritten `marketplace.ts` remain. The build entry is now `app.tsx`. **Behavior is identical** — verified by the new test suite below.
- **`index.html` reduced to a 16-line shell** (was 225 lines) — the header, quickstart, controls, marketplace bar, footer, and both detail panels are now rendered by Preact from a single `<div id="root">`. The visible HTML, CSS classes, and DOM IDs remain unchanged so the existing `assets/style.css` is untouched.
- **`assets/src/url-state.ts`** — refactored from singleton-coupled `syncStateToUrl()` to pure `readUrlState() / writeUrlState(state)` so state owners can be replaced without touching URL serialisation.

### Added
- **Web UI regression test suite** — `tests/` contains vitest + happy-dom behavioural tests that boot the real `app.tsx` against a fixture `skills_index.json` and drive the page via user-visible DOM. Coverage includes initial render, search, sort, view toggle for all 7 tabs, category/source filters, plugin panel, entity panel for all 5 kinds, URL state sync+restore, and copy buttons. Run with `npm test` (`npm run test:watch` for the watch loop).
- **Panel interactivity regression tests** — `tests/panel-interactivity.test.ts` makes DOM-state assertions (no ancestor of the open panel may carry `inert` or `aria-hidden="true"`; `#root` must be cleared of both attributes after the panel closes). This catches the class of bug where a previous version applied `inert` to `#root` itself, freezing every interaction inside the panel. Behavioural-only tests cannot catch this because happy-dom silently ignores `inert`.

### Fixed
- **Web UI — panels no longer freeze every interaction when opened** — the previous version walked `document.body.children` and applied the `inert` attribute to each non-panel sibling to trap focus. After the Preact rewrite the panels live inside `<div id="root">` rather than as direct body children, so `inert` landed on `#root` itself — which contains the panels — making the close button and overlay unclickable. The body-children walk was removed; focus management and scroll-lock are retained.
- **Web UI — plugin panel removes redundant per-item copy buttons** — the SkillCard, AgentCard, McpCard, CommandCard, and HookCard components now accept `showInstall: boolean` and skip rendering their `.card-install` row when it's `false`. The plugin panel passes `showInstall={false}` to all embedded cards, so the only copy buttons left are the plugin-level `Copy install` / `Copy add` rows at the bottom of the panel. Grid views still pass `showInstall={true}`.
- **Web UI — plugin install row stays visible while the panel scrolls** — the marketplace-add and install rows are now wrapped in `#panel-install-footer`, a sticky element (`position: sticky; bottom: -24px`) pinned to the bottom of the scrolling `.panel-content`. Plugins with many skills no longer hide the install command below the fold.
- **`npm run dev`** — one-command local development. Runs `tsx scripts/build-index.ts` once (to generate `skills_index.json`), then esbuild's built-in `--serve` mode on `http://127.0.0.1:4567/` with automatic rebuild on file changes. `index.html` includes a small inline live-reload snippet that subscribes to esbuild's `/esbuild` SSE endpoint and refreshes the page after each rebuild; the snippet only activates on `localhost`/`127.0.0.1` so it's a no-op on GitHub Pages.
- **Build / dev dependencies** — `preact ^10.29.1` (runtime), `@preact/preset-vite`, `vitest`, and `happy-dom` (test-time). Bundle is 75.8 KB unminified.
- **`assets/src/marketplace.ts`** — repurposed as a pure data loader: returns `{ plugins, skills, agents, mcpServers, commands, hooks, bundles, sources, meta }` or an error envelope. Previously mutated global state; now consumed by `App.tsx` via `setState`.

## [1.12.0] - 2026-05-11

### Added
- **Web UI — left-side detail panel for skills, agents, MCP servers, commands, and hooks** — entity cards in those views are now clickable (and Enter/Space focusable) and open a panel that slides in from the left edge. The panel shows the full description, kind + category + source badges, the relevant chip section (Tools for skills/agents, Triggers-on for hooks, Keywords for skills, Command for MCP servers), the parent bundles a skill belongs to, a Source link to the raw file, plus the `marketplace add` + `plugin install` rows already used by the plugin panel. The existing plugin panel stays on the right, so both can be open at once on wide screens.

### Changed
- **Web UI — agent cards no longer list tools inline** — the `Tools: …` line was producing horizontal overflow on agents with many tools (e.g. `task-agent`); tools are now only rendered as colored chips inside the entity detail panel, keeping the grid card the same shape as other entity cards.
- **Web UI — entity card descriptions explicitly clamped to 2 lines with ellipsis** — already enforced by `-webkit-line-clamp: 2; overflow: hidden` on `.card-desc`, but now the full text is reachable via the new detail panel instead of having to click the card to expand inline. Cards became `role="button"` + `tabindex="0"` to advertise the new affordance to keyboard / AT users.
- **`assets/src/types.ts`** — `Skill.tools` added (optional) to reflect what the index actually carries; needed by the new panel to render the Tools section.

## [1.11.0] - 2026-05-11

### Added
- **Web UI — per-marketplace install command on every source tag** — each marketplace chip in the marketplace bar now has a `+` button that copies `/plugin marketplace add <owner>/<repo>` to the clipboard, so visitors can install marketplaces beyond the built-in `dan323/easier-life-skills` directly from the chip row. The tag itself still acts as a filter toggle; the `+` is keyboard-focusable and stops click propagation so it doesn't double-fire as a filter toggle.
- **Web UI — plugin detail panel surfaces the `marketplace add` step** — when an opened plugin's source is not the built-in marketplace (e.g. `anthropics/skills`, `mattpocock/skills`), the panel renders a `/plugin marketplace add <owner>/<repo>` row above the existing install row, with its own Copy button. Built-in plugins continue to show only the install row (the marketplace add is already covered by the page's quickstart).

### Changed
- **Web UI — `source-tag` element converted from `<button>` to `<div role="button">`** — needed to nest the per-tag `+` copy button without producing invalid HTML; Enter/Space still toggle the filter, `aria-pressed` is preserved.
- **Web UI — `assets/src/constants.ts`** — extracted the `BUILTIN_REPO` constant (`dan323/easier-life-skills`) out of `app.ts` so the panel can detect non-builtin sources without a circular import.

## [1.10.0] - 2026-05-11

### Changed
- **`cv-linkedin` 2.1.0 — relaxed the "every bullet needs a metric" rule to reflect real engineering CVs** — Phase 3b's quantification check is now a broader **outcome check**: a bullet is complete if it carries a number, a scope/scale phrase, a named system, a before/after comparison, or a complexity signal — not only a digit. Hard numbers remain the right outcome for PMs and EMs (whose work is inherently measured in KPIs), but for engineers, scope and named systems are equally valid. Phase 5's placeholder is renamed `[METRIC]` → `[OUTCOME]` and must list at least two non-number options so users are not pushed to invent metrics. The change makes the skill more honest about what real engineering CVs look like (roughly 20–30% of bullets carry hard numbers; the rest convey outcome through scope and systems language).
- **`cv-linkedin` Phase 5 rule** — `[OUTCOME]` placeholders are now applied only to **pure-task** bullets ("Wrote unit tests"). Bullets that already carry scope, a named system, or a comparison are left as-is, even if they have no digit. The "Changes Made" block surfaces this explicitly.

### Added
- **`cv-linkedin` eval 2 assertion `no-outcome-placeholder-on-complete-bullets`** — verifies the skill leaves already-complete bullets alone instead of piling on placeholders (catches regressions to the old dogmatic behaviour).

## [1.9.0] - 2026-05-11

### Changed
- **`cv-linkedin` 2.0.0 — switched LinkedIn data source from live fetching to the official LinkedIn data export (breaking)** — Phase 2 now reads CSVs from a user-provided export directory (`Profile.csv`, `Positions.csv`, `Education.csv`, `Skills.csv` required; `Certifications.csv`, `Languages.csv`, `Projects.csv`, `Volunteering.csv` optional). The previous WebFetch-based scrape only ever returned the LinkedIn top card because the rest of the profile is lazy-loaded behind authenticated XHR calls, and cookie-based scraping additionally violates LinkedIn's TOS. The data export is LinkedIn's sanctioned mechanism and gives complete source-of-truth data. `WebFetch` removed from the skill's tool list.
- **`cv-linkedin` Phase 0 now walks the user through requesting the export** — if the export directory is missing, the skill emits the URL `https://www.linkedin.com/mypreferences/d/download-my-data`, the categories to tick (`Profile`, `Positions`, `Education`, `Skills`, `Certifications`, `Languages`, `Projects`), and waits for the user to return with the path. The "skip LinkedIn" path still works for CV-only runs.
- **`cv-linkedin` Phase 4e (CV vs. LinkedIn alignment) is now concrete** — comparisons are anchored on `Company Name` (Positions.csv) and `School Name` (Education.csv) joins against the CV rather than fuzzy text matching.

### Added
- **`cv-linkedin` reference doc `linkedin-export-schema.md`** — documents required/optional CSV columns, the `Month YYYY` date format, the `Description` multi-line gotcha (must use a real CSV parser, not `split(",")`), the `Started On`/`Start Date` column-name drift across export vintages, and the absence of "featured skills" flagging in the export.
- **`cv-linkedin` eval 6** — covers the "user has only a LinkedIn username, no export yet" path; asserts the skill emits export instructions and refuses to fabricate analysis from the bare username.

## [1.8.0] - 2026-05-09

### Fixed
- **Accessibility (High — WCAG 2.1.1)** — plugin cards (`.skill-card`) now have `role="button"`, `tabindex="0"`, and Enter/Space keydown handlers so keyboard-only users can open the detail panel
- **Accessibility (High — WCAG 4.1.2)** — source-filter tags converted from `<div>` to `<button>` elements; `aria-pressed` updated on toggle
- **Accessibility (High — WCAG 4.1.2)** — detail panel: focus moves to Close button on open; sibling content is marked `inert` (focus trap); focus is restored to the triggering card on close; panel has `role="dialog"`, `aria-modal="true"`, and `aria-hidden="true"` when closed
- **Accessibility (High — WCAG 4.1.2)** — all Copy buttons now have descriptive `aria-label="Copy install command for <name>"` instead of the generic "Copy" that was indistinguishable across 16 buttons
- **Accessibility (Medium — WCAG 4.1.2)** — view toggle buttons, category filter buttons now carry `aria-pressed="true/false"` updated on each click; sort button carries a full `aria-label` describing current order and click action
- **Accessibility (Medium — WCAG 2.4.1)** — skip link now uses the standard clip pattern (`clip-path: inset(50%)`) instead of `left: -9999px` offscreen positioning
- **Bugs** — `plugin.description` null guard added in `card-plugin.ts`, `panel.ts`, and `render.ts`; null description no longer crashes `.trim()` or renders the literal string "null"
- **UX** — "Full catalog" footer link now points to the GitHub-rendered CATALOG.md page (opens in new tab) instead of the raw file with no navigation and a console error
- **UX** — expand button label now reads "+N items" instead of the ambiguous "+N more"
- **UX** — GitHub header link has `aria-label="GitHub (opens in new tab)"`
- **Performance** — added `<link rel="preload" as="fetch" href="skills_index.json">` so the JSON starts loading in parallel with bundle.js, reducing the 3-hop fetch chain
- **Performance** — `.marketplace-bar` now has `min-height: 48px` to reserve layout space before JS renders source tags, reducing CLS

## [1.7.0] - 2026-05-09

### Changed
- **`site-audit` 1.3.0 — reduced token usage** — eliminated the two main sources of excess token consumption:
  - **Removed Phase 2 reference embedding**: the skill no longer reads all five reference files (`ux-checks.md`, `accessibility-checks.md`, `performance-checks.md`, `bug-patterns.md`, `script-authoring.md`) into the main context and embeds them verbatim in every agent prompt; each specialist agent now receives only the path to its reference file and reads it independently, removing ~15 KB from the orchestrator context and significantly shortening each of the four parallel agent prompts
  - **Windows compatibility for `bug-script-runner`**: the agent now runs `uname -s` as its first step; on Windows (`MINGW`/`MSYS`/`CYGWIN`) it skips the `npx playwright test` spec-file path entirely (which previously burned 100k+ tokens due to `/tmp` divergence between the Write tool and Bash) and instead uses the Playwright MCP tools directly to navigate, inspect console errors, check network requests, detect template bleed-through, and click safe interactive elements; the Linux/macOS spec-file path is unchanged

### Added
- **`site-audit-report.md`** — new audit of the project's own GitHub Pages site (`https://dan323.github.io/easier-life-skills/`); 39 findings across UX (13), accessibility (16), performance (5), and bugs (5); Lighthouse score 94/100; no critical issues

## [1.6.0] - 2026-05-09

### Fixed
- **Accessibility (Critical — WCAG 1.3.1)** — search input now has `aria-label="Search skills"`; previously had no accessible name, so screen readers announced "edit, blank"
- **Accessibility (High — WCAG 2.4.1)** — added a visually-hidden skip link (`Skip to main content`) as the first focusable element; `<main>` now has `id="main"`
- **Accessibility (High — WCAG 4.1.2)** — `#panel-close` button now has `aria-label="Close"` with the `×` glyph wrapped in `aria-hidden`
- **Accessibility (High — WCAG 4.1.2)** — decorative `★` in the GitHub header link is now `aria-hidden`; screen readers no longer announce "black star"
- **Accessibility (High — WCAG 1.4.3)** — `.badge-source` foreground lifted to `#8ba3c4` on `#0e1424` (was ~3.99:1, now ≥4.5:1); `.badge-documentation` text changed to `#4f9bff` on `#0d2137` (was ~3.51:1, now ~5.2:1)
- **Accessibility (Medium — WCAG 4.1.2)** — `#skill-count` and `#count` now have `aria-live="polite" aria-atomic="true"` so filter changes are announced to screen readers
- **Accessibility (Low — WCAG 1.3.5)** — search input is now wrapped in `<form role="search">` to expose the search landmark
- **UX — missing focus styles** — added global `:focus-visible` rule (2px accent outline); all buttons, links, and interactive controls now have a visible keyboard focus ring
- **UX — muted text contrast** — `--text-muted` lifted from `#8b949e` to `#b1bac4` for improved legibility
- **UX — footer "Full catalog" 404** — link changed from `https://github.com/dan323/easier-life-skills/blob/master/CATALOG.md` (the file is gitignored and never committed) to the relative `CATALOG.md` served by GitHub Pages
- **UX — external link inconsistency** — footer "Contribute" and "GitHub" links now use `target="_blank" rel="noopener"`, matching the header GitHub button
- **UX — sort button ambiguity** — sort button text changed to `Sort: A→Z` / `Sort: Z→A` with matching `Click to sort …` tooltip so current order and next action are unambiguous
- **UX — copy confirmation** — "Copied!" confirmation extended from 1.8 s to 3 s; a `#sr-announce` `aria-live="polite"` region now announces "Command copied to clipboard" to screen readers
- **UX — quickstart jargon** — added "Run these commands inside the Claude Code CLI" note with a link to the Claude Code docs above the quickstart steps
- **UX — misleading copy button** — Step 2 "Copy example" button relabelled to "Copy (changelog example)" to make clear it copies a specific example, not the placeholder shown
- **UX — favicon 404** — added inline SVG `<link rel="icon">` data URI; eliminates the 404 console error on every page load
- **UX — H1 not a home link** — `<h1>` is now wrapped in `<a href=".">` so clicking the logo resets all URL state
- **UX — mobile tap targets** — on `≤640px` all interactive buttons now have `min-height: 44px; min-width: 44px` (WCAG 2.5.5 target size)
- **UX — view toggle mobile overflow** — view toggle is now `overflow-x: auto` on narrow viewports so the 7 buttons scroll rather than wrap

### Added
- **`site-audit` plugin** — audits a live website for UX issues, accessibility violations (WCAG 2.1), performance problems, and functional bugs; spawns four specialist agents in parallel (`ux-analyst`, `accessibility-auditor`, `performance-auditor`, `bug-hunter`); uses Lighthouse, axe-cli, pa11y, and Playwright via `npx` when available, with AI-based WebFetch analysis as fallback; writes `site-audit-report.md` with findings grouped by severity; includes an `audit-logger` hook that appends completed audits to `~/.claude/audit-history.jsonl`
- **`site-audit` interactive bug-hunter** (1.1.0) — `bug-hunter` agent now drives a real browser via the Playwright MCP server (declared in `plugins/site-audit/.mcp.json`), navigating and clicking turn-by-turn instead of running a one-shot script; crawl is bounded to **3 hops from the seed URL**, **same host only**, with a 25-page budget; safe-click rules skip submit, login, checkout, purchase, and other destructive controls; falls back to passive HTML analysis if the MCP server is unavailable; new "Interactive UX failure patterns" section in `references/bug-patterns.md` covers dead clicks, modal traps, dead menus, pagination loops, recurring cookie banners, and empty button labels
- **`site-audit` shared site map + on-the-fly Playwright script** (1.2.0) — new `site-mapper` agent crawls once via the Playwright MCP server and writes `sitemap.json` (URLs, real selectors, forms, links, console errors, failed network requests) to `/tmp/site-audit-<host>/`; `ux-analyst`, `accessibility-auditor`, and `performance-auditor` now read this artifact instead of crawling themselves (they retain their original fallback when no sitemap is provided); new `bug-script-runner` agent replaces the previous interactive `bug-hunter` — it authors a Playwright `bugs.spec.ts` on the fly using only selectors that appear in `sitemap.json`, runs it via `npx playwright test --reporter=json`, and converts failed assertions into bug findings; new `references/script-authoring.md` documents selector-grounding, click-safety, severity-prefixed test titles, and reporter shape; `accessibility-auditor` now audits up to 10 pages from the sitemap (was: seed only); `performance-auditor` audits up to 3 diverse pages (was: seed only); `site-mapper` hard-fails if the Playwright MCP server is unavailable, halting the audit with a clear install hint instead of silently degrading
- **`cost-tracker` hook plugin** — `Stop`/`SubagentStop` hook that appends a JSON line to `~/.claude/cost-log.jsonl` with `date`, `session_id`, `input_tokens`, `output_tokens`, and `estimated_usd` (Sonnet pricing by default); aggregatable with `jq` one-liners; requires Python 3
- **Sort controls** — A→Z / Z→A toggle button in the controls bar; applies to all views (plugins, skills, agents, MCP servers, commands, hooks); sort direction is persisted in the URL hash
- **Keyboard shortcut** — press `/` anywhere on the page to focus the search box and select all text
- **"Add your marketplace →" CTA** — link in the marketplace bar opens a GitHub issue template (`.github/ISSUE_TEMPLATE/add-marketplace.yml`) that collects `owner/repo`, description, and a requirements checklist

### Fixed
- **`task-agent` plugin manifest** — removed the `agents` field from `plugin.json`; Claude Code's current manifest validator rejected the `["./agents/…"]` string-array format with "agents: Invalid input", preventing the plugin from loading
- **Local-first marketplace resolution** — `fetch-marketplace.ts` now reads `.claude-plugin/marketplace.json` and `.claude-plugin/plugin.json` via `readFile` (local-filesystem-first) instead of always fetching remotely; local builds now pick up newly added plugins immediately without needing to push first

## [1.5.0] - 2026-05-03

### Added
- **Commands and Hooks support** — build pipeline, web UI, and type definitions now index and display Command and Hook entities alongside plugins, skills, agents, and MCP servers; each has its own grid view and card component
- **URL state sharing** — active view, search query, category filters, and repo filters are now synced to the URL hash (`#view=skills&q=…&cat=…&repo=…`); links to specific filtered states are now shareable and survive page reload (`url-state.ts`)
- **`card-hook.ts`** — dedicated card component for hooks, showing event trigger chips alongside install command

### Changed
- **Web UI component split** — monolithic `components.ts` (250 lines) replaced by individual `card-plugin.ts`, `card-skill.ts`, `card-agent.ts`, `card-mcp.ts`, `card-command.ts`, `card-bundle.ts`, `source-tag.ts`, `filters.ts`, and `utils.ts`; each entity type is now independently editable
- **Skill-specific model URLs** — each skill's `rawSkillUrl` now links directly to its source file in the upstream repo with the correct branch ref

### Fixed
- **Skill path resolution at plugin root** — when a skill is declared as `"./"` in `plugin.json`, `parseSkill` now falls back to the plugin name instead of producing an empty string, and uses `filter(Boolean)` to avoid double-slash paths (deeea00)

## [1.4.0] - 2026-05-02

### Fixed
- **`main`/`master` branch mismatch** — the GitHub Trees API requires the exact branch ref; repos that use `main` as their default branch (e.g. `anthropics/knowledge-work-plugins`) previously returned 404 for all tree lookups because the build always tried `master` first. Raw content fetches (`raw.githubusercontent.com`) silently redirect `master`→`main` so file reads worked, but tree-based skill discovery failed entirely. Fix: if the Trees API returns 404, retry with the alternate canonical name (`master`↔`main`). Skills for `knowledge-work-plugins` jumped from ~146 to ~300 after this fix.
- **External plugin skill discovery** — `fetch-marketplace.ts` no longer uses the local repo's filesystem when resolving skills for external plugins (repos referenced via `source: url` or `source: git-subdir`); previously, paths like `skills/` would match the local directory instead of fetching from the remote repo
- **SHA-pinned sources** — plugins with `sha`-pinned upstream refs (no `ref` branch) now correctly resolve to the pinned SHA instead of defaulting to `main`; affects `fastly-agent-toolkit`, `brightdata-plugin`, `searchfit-seo`, `ai-firstify`, `product-tracking-skills`, `box`, and similar externally-hosted plugins
- **Per-repo root isolation** — `build-index.ts` now passes `null` as the local root for all non-local marketplaces, ensuring no cross-contamination between the local repo's file tree and remote repo content

### Added
- **Tree API response cache** — successful GitHub tree fetches are written to `.cache/trees/` (gitignored); subsequent builds reuse the disk cache, so only the first build with `GITHUB_TOKEN` needs to hit the API for each repo
- **CI tree cache** — `pages.yml` uses `actions/cache@v4` to persist `.cache/trees/` between CI runs, keyed on `marketplaces.json` content

## [1.3.0] - 2026-05-02

### Added
- **TypeScript migration** — build scripts (`scripts/build-index.ts`, `scripts/lib/*.ts`) and web assets (`assets/src/*.ts`) are now written in TypeScript; `tsconfig.json` covers scripts, `tsconfig.web.json` covers the browser app
- **esbuild bundling** — web assets are compiled from `assets/src/app.ts` into a single `assets/bundle.js`; `npm run build` now runs both the index generator and the bundler
- **`npm run typecheck`** — checks both the scripts and the web app
- **External category overrides** — `.claude-plugin/external-overrides.json` now categorises all uncategorised plugins and skills from `anthropics/knowledge-work-plugins` and `anthropics/skills`

### Changed
- **Read-only detection** — skills are now tagged `readOnly` based on their declared `tools` frontmatter: no `Write`, `Edit`, or `NotebookEdit` in the tool list = read-only; the old text-string heuristic (`"This skill is read-only"`) is removed
- **Remote directory listing** — `fetch-marketplace.ts` now fetches one recursive git tree per repo (GitHub Trees API) instead of one Contents API call per directory listing; significantly fewer API calls and more rate-limit friendly
- **CI** — `GITHUB_TOKEN` is now passed to the `npm run build` step so the tree fetch uses the higher authenticated rate limit
- `assets/bundle.js` is gitignored; it is generated by CI and included in the GitHub Pages deployment artifact

### Removed
- Old JS source files in `scripts/lib/` (`catalog.js`, `fetch-marketplace.js`, `frontmatter.js`) and `scripts/build-index.js` — replaced by TypeScript equivalents
- Old JS web asset modules (`assets/app.js`, `assets/api.js`, `assets/state.js`, `assets/components.js`, `assets/marketplace.js`, `assets/render.js`, `assets/panel.js`) — replaced by `assets/src/*.ts`

## [1.2.0] - 2026-05-01

### Added
- **Plugin detail panel** — clicking a plugin in the website opens a slide-in drawer showing its description (or a copyable prompt if none), skills, agents, MCP servers, and bundle membership
- **Plugins view** — new default tab in the website; plugins, skills, agents, MCP servers, and bundles each have their own grid view
- **Agent support** — build pipeline and website now index and display agents; `copilot-review-fixer` is the first registered agent (bundled with `task-agent`)
- **MCP server support** — build pipeline and website now index and display MCP servers
- `.claude-plugin/bundles.json` — bundle definitions extracted from build script into a standalone config file
- `scripts/lib/catalog.js` — generates Agents and MCP Servers sections in `CATALOG.md`

### Changed
- **`marketplace.json` is now generated from `plugins/*/` scan** — `build-index.js` reads each `plugins/<name>/.claude-plugin/plugin.json`, derives `name`, `description`, `category`, `source`, and `homepage`, and writes `.claude-plugin/marketplace.json`; the old hand-maintained `marketplace.source.json` is retired
- **CI commits `marketplace.json` back** — `pages.yml` upgraded to `contents: write`; after `npm run build` the pipeline commits `.claude-plugin/marketplace.json` to the branch if it changed (with `[skip ci]` to prevent loops)
- **`plugin.json` now declares `category`** — each of the 8 local plugins has a `category` field; categories no longer live in a separate registry file
- **`fetch-marketplace.js` rewritten** — skills and agents are now auto-discovered from their default directories (`skills/`, `agents/`) when not explicitly declared; a string declaration is treated as a parent directory to scan (via GitHub Contents API for remote repos); MCP servers now accept an object keyed by server name, a string path to a JSON file, or a `.mcp.json` at the plugin root
- **`skills_index.json`** now includes `plugins`, `agents`, `mcpServers`, and updated `meta` counts alongside `skills`
- `marketplaces.json` now accepts an optional `description` per marketplace entry, used in the generated `marketplace.json`
- External plugin categories flow from the upstream `marketplace.json` directly; `external-overrides.json` supplements where the upstream does not declare one
- `pages.yml` — removed AI categorisation; no longer needs `models: read` permission or `MODELS_TOKEN`

### Removed
- `marketplace.source.json` — replaced by per-plugin `category` in `plugin.json` and build-time generation
- AI-based categorisation via GitHub Models API (`categorize.js` deleted, `MODELS_TOKEN` removed from CI)
- "Add marketplace" runtime feature from the website — was non-functional; marketplace list is now build-time only
- `$schema` field removed from generated `marketplace.json` (URL was a 404 with no replacement)

## [1.1.0] - 2026-04-19

### Added
- `find-skills` plugin — analyzes the active repository and recommends relevant Claude Code skills from known marketplaces
- `plugins/task-agent/references/isabelle.md` — General Isabelle language reference: build commands, Isar proof language, tactics, locales, sessions, and HOL vs ZF comparison
- `plugins/task-agent/references/IsarMathLib.md` — IsarMathLib style guide (declarative Isar, comment conventions, file structure, naming rules)
- `brainstorm` trigger added to `docs/getting-started.md` trigger table

### Changed
- Repo restructured as a Claude Code plugin marketplace. Each skill is now a plugin under `plugins/<name>/` with a `.claude-plugin/plugin.json` manifest and `skills/<name>/SKILL.md`.
- Added `.claude-plugin/marketplace.json` — marketplace catalog; install all plugins with `/plugin marketplace add dan323/easier-life-skills`.
- Removed `scripts/` — installation is now handled entirely by the Claude Code plugin system.

## [1.0.0] - 2026-02-01

### Added
- `task-agent` skill — reads `agent-tasks.yml`, picks the next pending task, clones the target repo, spawns a Claude agent to implement the change, opens a PR, and persists state to `agent-tasks-state.yml`
- `agent-tasks.yml` — sample config demonstrating the task-agent format
- `plugins/task-agent/run.sh` — entry point for non-interactive invocation

## [0.1.0] - 2026-01-01

### Added
- `changelog` skill
- `document-project` skill
- `find-dead-code` skill
- `find-breaking-rest-api` skill
- `improve-logging` skill
- `brainstorm` skill

[Unreleased]: https://github.com/dan323/easier-life-skills/compare/v1.17.1...HEAD
[1.17.1]: https://github.com/dan323/easier-life-skills/compare/v1.17.0...v1.17.1
[1.17.0]: https://github.com/dan323/easier-life-skills/compare/v1.16.0...v1.17.0
[1.5.0]: https://github.com/dan323/skill-easy-life/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/dan323/skill-easy-life/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/dan323/skill-easy-life/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/dan323/skill-easy-life/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/dan323/skill-easy-life/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/dan323/skill-easy-life/compare/v0.1.0...v1.0.0
