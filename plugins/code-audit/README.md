# code-audit

Three Claude Code skills that review a codebase and report what they find: REST API changes that break your clients, weak logging, and dead code. They don't edit your files. You read the report and decide what to change.

## Install

In Claude Code:

```
/plugin marketplace add dan323/easier-life-skills
/plugin install code-audit@easier-life-skills
```

## Use

Ask in your own words, or call a skill by name:

| Skill | Ask | What you get |
|---|---|---|
| `/code-audit:find-breaking-rest-api` | "What did we break in the API since v2.3.0?" | Each breaking change between two git revisions, with a severity and what clients must do |
| `/code-audit:improve-logging` | "Review our logging" | Failures that nobody logs, wrong levels and messages without context, with suggested code |
| `/code-audit:find-dead-code` | "Find dead code" | Unused imports, methods and classes, grouped by how sure the finding is |

If you name no versions, `find-breaking-rest-api` compares the latest version tag with your current commit.

## Example

[Traccar](https://github.com/traccar/traccar) is an open-source GPS tracking server written in Java. We compared two of its releases:

```
/code-audit:find-breaking-rest-api compare v6.16.0 with v6.18.1
```

The report listed 12 breaking changes. These are four of them, shortened, which we also checked in Traccar's code:

| Endpoint | Change | Severity | Client action |
|---|---|---|---|
| Excel downloads and emailed reports | Disabled by default | HIGH | The server admin sets `report.excel.enabled=true` |
| `POST /api/share/device`, `POST /api/share/group` | The response changed from plain text to JSON | MEDIUM | Read `token` from the JSON |
| `POST /api/share/device`, `POST /api/share/group` | 409 if the share already exists | MEDIUM | Use `GET` for the existing link, or `DELETE` it first |
| `/api/positions/csv` | Values with commas or quotes are now quoted | LOW | Use a real CSV parser |

Each change also gets its own section. This is the one for the response format:

> **POST /api/share/device and /api/share/group: response body [MEDIUM]**
> `api/resource/ShareResource.java:144`
>
> - **What changed:** The response was the bare token string and is now `{"token": "...", "expiration": ...}`.
> - **Why it breaks clients:** A client that uses the whole body as the token builds an invalid link.
> - **Client action required:** Read the `token` field.

Changes outside the REST API, such as server settings, links in emails or MCP tools, are listed separately and are not counted as breaking.

## Good to know

- **Languages:** we tried the skills on Java projects. They also have instructions for other languages, such as Python, JavaScript and TypeScript, but we haven't tested those on real projects yet.
- **Requirements:** git. For Java, `improve-logging` and `find-dead-code` also use `python3` to run a small script included in the plugin, [`java_facts.py`](scripts/java_facts.py). It only reads your files and makes no network requests. Without `python3`, the skills use plain searches instead.
- **Cost:** the skills run on Claude Sonnet and read a lot of code. In our trials, a logging or dead-code run on a real project cost between $0.25 and $1.15, and comparing two releases of an API cost between $0.83 and $0.95.
- **Check before you delete or change:** the findings come from reading the code, not from running it. Code that is only used from outside the repository can look unused.

## Problems and ideas

A wrong finding is the most useful thing you can report. Please [open an issue](https://github.com/dan323/easier-life-skills/issues) with the finding and the code it is about.

## License

[MIT](LICENSE)
