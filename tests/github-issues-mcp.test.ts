// @vitest-environment node
import { describe, it, expect } from 'vitest';
// @ts-expect-error plain ESM JavaScript server, no type declarations
import { handle, callTool } from '../plugins/github-issues-mcp/server/index.mjs';

describe('github-issues MCP server', () => {
  it('initializes and lists tools with read-only hints', async () => {
    const init = await handle({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    expect(init.result.serverInfo.name).toBe('github-issues');
    const list = await handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const byName = Object.fromEntries(list.result.tools.map((t: any) => [t.name, t]));
    expect(byName.issue_list.annotations.readOnlyHint).toBe(true);
    expect(byName.issue_create.annotations.readOnlyHint).toBe(false);
  });

  it('passes user input as a single argv element (no shell interpolation)', async () => {
    let seen: string[] = [];
    const evil = '"; rm -rf / #';
    const res = await callTool('issue_create', { title: evil, body: '$(whoami)', labels: ['bug'] }, async (argv: string[]) => {
      seen = argv;
      return { ok: true, text: 'https://github.com/o/r/issues/1' };
    });
    expect(res.isError).toBe(false);
    expect(seen).toEqual(['issue', 'create', '--title', evil, '--body', '$(whoami)', '--label', 'bug']);
  });

  it('rejects invalid numbers, repos and states without running gh', async () => {
    const never = async () => { throw new Error('should not run'); };
    for (const [name, args] of [
      ['issue_view', { number: '1; ls' }],
      ['issue_view', { number: -3 }],
      ['issue_view', { number: 1, repo: '--web' }],
      ['issue_list', { state: 'bogus' }],
      ['issue_edit', { number: 1 }],
    ] as const) {
      const res = await callTool(name, args, never);
      expect(res.isError).toBe(true);
    }
  });

  it('reports gh failures as tool errors and unknown methods as JSON-RPC errors', async () => {
    const res = await callTool('pr_view', { number: 5, repo: 'o/r' }, async () => ({ ok: false, text: 'not found' }));
    expect(res.isError).toBe(true);
    expect(res.content[0].text).toBe('not found');
    const err = await handle({ jsonrpc: '2.0', id: 9, method: 'nope' });
    expect(err.error.code).toBe(-32601);
    expect(await handle({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeNull();
  });
});
