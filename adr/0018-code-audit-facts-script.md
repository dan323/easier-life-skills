# ADR 0018 — A script collects the facts, the code-audit skills judge them

- **Status**: Accepted
- **Date**: 2026-12-29
- **Scope**: `plugins/code-audit`

## Context

`find-dead-code` and `improve-logging` gave the model search commands that show single lines. In a trial on open-source
Java projects they reported a class as unregistered although `application.properties` registered its package, proposed
to log an exception where none exists, and skipped the unused imports. Each mistake needs facts from more than one line
or file, and collecting those is slow and unreliable for a model but simple for a program.

## Decision

`scripts/java_facts.py` lists the candidates for Java with the facts needed to judge them: references across the
repository, configuration files and documentation that name a class, the exception in scope, and the conditions around a
log call. The skills must open the code behind each candidate before they report it.

It uses the Python 3 standard library only, like the other helper scripts here. It matches names, not types, so it needs
no build of the audited project.

Both skills run on Sonnet instead of Haiku. With the same script, Haiku found the same candidates but reported many of
them without checking them.

Rejected: requiring PMD or a compiled project, because the skills should work on a fresh clone without setup; and only
adding more instructions, because the model would still have to collect the facts itself.

## Consequences

- A run costs more: about $0.25 to $1.15 instead of $0.01 to $0.06 in the trial of 2026-12-30.
- Java gets better results than the other languages, which still use the search commands.
- Without `python3` the skills fall back to those commands and say so.
- An unused method that shares its name with a used one is not found.
