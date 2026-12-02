// Minimal MCP server (stdio, newline-delimited JSON-RPC 2.0) exposing gh issue / gh pr as tools.
// No dependencies: shells out to `gh` with execFile and an argument array (never through a shell).
import { execFile } from 'node:child_process';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { tools } from './tools.mjs';

const PROTOCOL = '2025-06-18';
const SUPPORTED = ['2025-06-18', '2025-03-26', '2024-11-05'];

export function runGh(argv) {
  return new Promise(resolve => {
    execFile('gh', argv, { maxBuffer: 10 * 1024 * 1024, timeout: 60_000, windowsHide: true }, (err, stdout, stderr) => {
      if (err) resolve({ ok: false, text: (stderr || err.message || 'gh failed').trim() });
      else resolve({ ok: true, text: stdout.trim() });
    });
  });
}

export async function callTool(name, args, run = runGh) {
  const tool = tools.find(t => t.name === name);
  if (!tool) return { isError: true, content: [{ type: 'text', text: `Unknown tool: ${name}` }] };
  let argv;
  try {
    argv = tool.build(args && typeof args === 'object' ? args : {});
  } catch (e) {
    return { isError: true, content: [{ type: 'text', text: `Invalid arguments: ${e.message}` }] };
  }
  const r = await run(argv);
  return { isError: !r.ok, content: [{ type: 'text', text: r.text || '(no output)' }] };
}

export async function handle(msg, run = runGh) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }
  const { id, method, params } = msg;
  if (id === undefined || id === null) return null; // notification: never respond
  if (typeof method !== 'string') return { jsonrpc: '2.0', id, error: { code: -32600, message: 'Invalid Request' } };
  const ok = result => ({ jsonrpc: '2.0', id, result });
  switch (method) {
    case 'initialize':
      return ok({ protocolVersion: SUPPORTED.includes(params?.protocolVersion) ? params.protocolVersion : PROTOCOL, capabilities: { tools: {} }, serverInfo: { name: 'github-issues', version: '1.0.0' } });
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({
        tools: tools.map(t => ({
          name: t.name,
          description: t.description,
          inputSchema: t.inputSchema,
          annotations: { readOnlyHint: !t.mutating },
        })),
      });
    case 'tools/call':
      return ok(await callTool(params?.name, params?.arguments, run));
    default:
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rl = createInterface({ input: process.stdin });
  rl.on('line', async line => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
      return;
    }
    if (Array.isArray(msg)) {
      if (msg.length === 0) {
        process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } }) + '\n');
        return;
      }
      const out = (await Promise.all(msg.map(m => handle(m)))).filter(Boolean);
      if (out.length) process.stdout.write(JSON.stringify(out) + '\n');
      return;
    }
    const res = await handle(msg);
    if (res) process.stdout.write(JSON.stringify(res) + '\n');
  });
}
