/* lib/fetch-marketplace.ts — fetches skills, agents, and mcpServers from one GitHub marketplace repo */

import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'fs';
import { join, dirname, basename }                                          from 'path';
import { fileURLToPath }                                                    from 'url';
import { parseFrontmatter, isWriteTool }                                                 from './frontmatter.js';
import { scanBody, mergeMetadataScan, truncate, FIELD_LIMITS }               from './injection-scan.js';
import { safeHttpUrl }                                                   from '../../shared/safe-url.js';
import { buildPreview }                                                  from './excerpt.js';
import type { Skill, Agent, McpServer, Command, Plugin, Bundle, MarketplaceResult, Hook } from './types.js';

const __dirname  = dirname(fileURLToPath(import.meta.url));
const CACHE_DIR  = join(__dirname, '../../.cache/trees');

const RAW_BASE = 'https://raw.githubusercontent.com';

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  return res.text();
}

/** Read a file preferring local copy (when root is set), falling back to remote URL. */
async function readFile(relativePath: string, remoteBaseUrl: string, root: string | null): Promise<string | null> {
  if (root && relativePath) {
    const localPath = join(root, relativePath);
    if (existsSync(localPath)) return readFileSync(localPath, 'utf8');
  }
  try {
    return await fetchText(`${remoteBaseUrl}/${relativePath}`);
  } catch {
    return null;
  }
}

// ── Git tree cache ──

const treeCache = new Map<string, Map<string, string> | null>();

function ghHeaders(): Record<string, string> {
  const h: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
  if (process.env['GITHUB_TOKEN']) h['Authorization'] = `Bearer ${process.env['GITHUB_TOKEN']}`;
  return h;
}

function cacheKey(owner: string, repo: string, ref: string): string {
  return `${owner}__${repo}__${ref}.json`.replace(/[^a-zA-Z0-9._-]/g, '_');
}

function readTreeCache(owner: string, repo: string, ref: string): Map<string, string> | null {
  const path = join(CACHE_DIR, cacheKey(owner, repo, ref));
  if (!existsSync(path)) return null;
  try {
    const entries = JSON.parse(readFileSync(path, 'utf8')) as Array<[string, string]>;
    return new Map(entries);
  } catch {
    return null;
  }
}

function writeTreeCache(owner: string, repo: string, ref: string, map: Map<string, string>): void {
  try {
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(join(CACHE_DIR, cacheKey(owner, repo, ref)), JSON.stringify([...map.entries()]));
  } catch { /* non-fatal */ }
}

async function getTree(remoteBase: string): Promise<Map<string, string> | null> {
  if (treeCache.has(remoteBase)) return treeCache.get(remoteBase)!;

  const m = remoteBase.match(/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)/);
  if (!m) { treeCache.set(remoteBase, null); return null; }
  const [, ghOwner, ghRepo, ghBranch] = m as [string, string, string, string];

  const cached = readTreeCache(ghOwner, ghRepo, ghBranch);
  if (cached) {
    treeCache.set(remoteBase, cached);
    return cached;
  }

  // raw.githubusercontent.com silently redirects master→main (and vice-versa), but
  // the Trees API requires the exact ref — so fall back to the alternate name on 404.
  const refsToTry = [ghBranch, ghBranch === 'master' ? 'main' : 'master'];

  for (const ref of refsToTry) {
    try {
      const res = await fetch(
        `https://api.github.com/repos/${ghOwner}/${ghRepo}/git/trees/${ref}?recursive=1`,
        { headers: ghHeaders() }
      );
      if (!res.ok) {
        if (res.status === 403 || res.status === 429) {
          console.warn(`  [warn] GitHub API rate limit hit fetching tree for ${ghOwner}/${ghRepo} — set GITHUB_TOKEN for higher limits`);
          treeCache.set(remoteBase, null); return null;
        }
        if (res.status === 404) continue; // try alternate branch name
        treeCache.set(remoteBase, null); return null;
      }
      const data = await res.json() as { tree?: Array<{ path: string; type: string }> };
      if (!data.tree) { treeCache.set(remoteBase, null); return null; }

      const map = new Map<string, string>();
      for (const entry of data.tree) map.set(entry.path, entry.type);
      treeCache.set(remoteBase, map);
      writeTreeCache(ghOwner, ghRepo, ref, map);
      return map;
    } catch {
      // network error on this ref — try the next one
    }
  }

  treeCache.set(remoteBase, null);
  return null;
}

interface DirEntry { name: string; isDir: boolean }

async function listDir(dirPath: string, remoteBase: string, root: string | null): Promise<DirEntry[]> {
  if (root && dirPath) {
    const localPath = join(root, dirPath);
    if (existsSync(localPath)) {
      return readdirSync(localPath, { withFileTypes: true })
        .map(e => ({ name: e.name, isDir: e.isDirectory() }));
    }
  }

  const tree = await getTree(remoteBase);
  if (!tree) return [];

  const prefix = dirPath ? `${dirPath}/` : '';
  const children = new Map<string, boolean>();
  for (const [path, type] of tree) {
    if (prefix && !path.startsWith(prefix)) continue;
    const rest = path.slice(prefix.length);
    if (!rest) continue;
    const slash = rest.indexOf('/');
    const name  = slash === -1 ? rest : rest.slice(0, slash);
    if (!name) continue;
    if (!children.has(name)) children.set(name, type === 'tree' && slash === -1);
    if (type === 'tree' && slash === -1) children.set(name, true);
  }
  return [...children.entries()].map(([name, isDir]) => ({ name, isDir }));
}

function normalisePath(p: string | null | undefined): string {
  return (p ?? '')
    .replace(/^\.?\/+/, '')
    .replace(/^\.$/, '')
    .replace(/\/?\.$/, '')
    .replace(/\/$/, '');
}

/**
 * Parse a GitHub repo reference (full URL or bare owner/repo slug) into a
 * raw.githubusercontent.com base URL. Returns null if not recognisable.
 */
function parseGitHubBase(ref: string, branch: string): string | null {
  const fullMatch = ref.match(/github\.com\/([^/]+)\/([^/]+)/);
  if (fullMatch) return `${RAW_BASE}/${fullMatch[1]}/${fullMatch[2]}/${branch}`;
  const slugMatch = ref.match(/^([^/]+)\/([^/]+)$/);
  if (slugMatch) return `${RAW_BASE}/${slugMatch[1]}/${slugMatch[2]}/${branch}`;
  return null;
}

interface ResolvedSource {
  pluginRoot: string;
  remoteBase: string;
  external?: boolean;
}

type PluginSourceDecl =
  | string
  | { source: 'url'; url: string; ref?: string; sha?: string }
  | { source: 'git-subdir'; url: string; path?: string; ref?: string; sha?: string }
  | { source: 'github'; repo: string; path?: string; ref?: string; sha?: string }
  | null
  | undefined;

/** `commands` may be a directory, a list of files, or a `{ name: { source } }` map. */
type CommandsDecl = string[] | string | Record<string, { source?: string } | string> | null | undefined;

interface PluginEntry {
  name: string;
  description?: string;
  category?: string | null;
  keywords?: string[];
  source?: PluginSourceDecl;
  skills?: string[] | string | null;
  agents?: string[] | string | null;
  mcpServers?: Record<string, McpConfig> | McpConfig[] | string | null;
  commands?: CommandsDecl;
  hooks?: string[] | string | Record<string, unknown> | null;
  homepage?: string | null;
  /** Set by fetchMarketplaceSkills, never read from the catalog entry itself. */
  marketplaceName?: string;
}

interface McpConfig {
  name?: string;
  description?: string;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
}

interface PluginJson {
  name?: string;
  version?: string;
  description?: string;
  category?: string;
  skills?: string[] | string | null;
  agents?: string[] | string | null;
  mcpServers?: Record<string, McpConfig> | McpConfig[] | string | null;
  commands?: CommandsDecl;
  hooks?: string[] | string | Record<string, unknown> | null;
}

function resolveSource(
  source: PluginSourceDecl,
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
  branch: string,
): ResolvedSource {
  const repoBase = `${RAW_BASE}/${owner}/${repo}/${branch}`;

  if (typeof source === 'string') {
    return { pluginRoot: normalisePath(source), remoteBase: repoBase };
  }

  if (source && source.source === 'url') {
    const url = source.url.replace(/\.git$/, '');
    const extBranch = source.sha || source.ref || 'main';
    const base = parseGitHubBase(url, extBranch);
    return { pluginRoot: '', remoteBase: base ?? url, external: true };
  }

  if (source && source.source === 'git-subdir') {
    const url = source.url.replace(/\.git$/, '');
    const extBranch = source.sha || source.ref || 'main';
    const subPath = normalisePath(source.path);
    const base = parseGitHubBase(url, extBranch);
    return { pluginRoot: subPath, remoteBase: base ?? url, external: true };
  }

  if (source && source.source === 'github') {
    const extBranch = source.sha || source.ref || 'main';
    const base = parseGitHubBase(source.repo, extBranch);
    return { pluginRoot: normalisePath(source.path), remoteBase: base ?? repoBase, external: true };
  }

  return { pluginRoot: `plugins/${pluginEntry.name}`, remoteBase: repoBase };
}

async function parseSkill(
  skillRelPath: string,
  pluginRoot: string,
  remoteBase: string,
  root: string | null,
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
): Promise<Skill | null> {
  const skillDir  = normalisePath(skillRelPath);
  // When the skill is declared at the plugin root ("./"), fall back to the plugin name
  const skillName = skillDir.split('/').pop()! || pluginEntry.name;
  // Use filter(Boolean) to avoid double-slash or leading-slash when skillDir is empty
  const skillPath = [...[pluginRoot, skillDir].filter(Boolean), 'SKILL.md'].join('/');

  const content = await readFile(skillPath, remoteBase, root);
  if (!content) return null;

  const frontmatter = parseFrontmatter(content);
  const tools       = Array.isArray(frontmatter.tools) ? frontmatter.tools as string[] : [];
  // `allowed-tools` is normalised into `tools` by parseFrontmatter. Entries may carry
  // a scope (e.g. `Edit(src/**)`, `Bash(git add:*)`); isWriteTool handles both.
  const readOnly    = tools.length > 0 && !tools.some(isWriteTool);
  const version     = String(frontmatter.version ?? '1.0');

  // Apply length limits before storing or scanning metadata
  const rawDesc     = (frontmatter.description as string | undefined) ?? pluginEntry.description ?? '';
  const rawKeywords = (pluginEntry.keywords ?? []) as string[];
  const description = truncate(rawDesc, FIELD_LIMITS.description);
  const keywords    = rawKeywords
    .slice(0, FIELD_LIMITS.maxKeywords)
    .map((k, i) => {
      const t = truncate(k, FIELD_LIMITS.keyword);
      if (t !== k)
        console.warn(`  [security] ${owner}/${repo} skill "${skillName}": keyword[${i}] truncated ("${k.slice(0, 20)}…")`);
      return t;
    });
  if (description !== rawDesc)
    console.warn(`  [security] ${owner}/${repo} skill "${skillName}": description truncated (${rawDesc.length} chars)`);
  if (rawKeywords.length > FIELD_LIMITS.maxKeywords)
    console.warn(`  [security] ${owner}/${repo} skill "${skillName}": keywords list truncated (${rawKeywords.length} items)`);

  const bodyScan   = scanBody(content, version);
  const scanResult = mergeMetadataScan(bodyScan, description, keywords);

  if (!scanResult.passed) {
    console.warn(`  [security] ${owner}/${repo} skill "${skillName}": ${scanResult.flags.map(f => `[${f.field}] ${f.detail}`).join('; ')}`);
  }

  // Preview text for the web UI. Withheld for flagged skills so the index never
  // republishes body text the scanner considers suspicious.
  const preview = scanResult.passed ? buildPreview(content) : null;

  return {
    name:           skillName,
    pluginName:     pluginEntry.name,
    version,
    description,
    category:       pluginEntry.category ?? null,
    keywords,
    tools,
    readOnly,
    skillPath,
    rawSkillUrl:    `${remoteBase}/${skillPath}`,
    installCommand: installCommandFor(pluginEntry, repo),
    source:         { owner, repo, repoUrl: `https://github.com/${owner}/${repo}` },
    scanResult,
    ...previewFields(preview),
  };
}

/** Index fields for a preview; empty when there is nothing (or nothing safe) to show. */
function previewFields(p: { excerpt: string; truncated: boolean } | null):
  { excerpt?: string; excerptTruncated?: true } {
  if (!p?.excerpt) return {};
  return p.truncated ? { excerpt: p.excerpt, excerptTruncated: true } : { excerpt: p.excerpt };
}

async function parseAgent(
  agentRelPath: string,
  pluginRoot: string,
  remoteBase: string,
  root: string | null,
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
): Promise<Agent | null> {
  const agentRel      = normalisePath(agentRelPath);
  const agentName     = agentRel.split('/').pop()!.replace(/\.md$/, '');
  const agentPathBase = pluginRoot ? `${pluginRoot}/${agentRel}` : agentRel;
  const fullAgentPath = agentPathBase.endsWith('.md') ? agentPathBase : `${agentPathBase}.md`;

  const content = await readFile(fullAgentPath, remoteBase, root);
  if (!content) return null;

  const frontmatter  = parseFrontmatter(content);
  const agentVersion = String((frontmatter.version as string | undefined) ?? '1.0');

  // Apply length limits before storing or scanning metadata
  const rawDesc   = (frontmatter.description as string | undefined) ?? '';
  const description = truncate(rawDesc, FIELD_LIMITS.description);
  if (description.length !== rawDesc.length)
    console.warn(`  [security] ${owner}/${repo} agent "${agentName}": description truncated (${rawDesc.length} chars)`);

  const bodyScan   = scanBody(content, agentVersion);
  const scanResult = mergeMetadataScan(bodyScan, description, []);

  if (!scanResult.passed) {
    console.warn(`  [security] ${owner}/${repo} agent "${agentName}": ${scanResult.flags.map(f => `[${f.field}] ${f.detail}`).join('; ')}`);
  }

  // parseFrontmatter normalises `tools` / `allowed-tools` into a string[]; an agent with
  // no tool list inherits every tool, so it is never read-only.
  const agentTools = Array.isArray(frontmatter.tools) ? frontmatter.tools as string[] : [];

  // Withheld for flagged agents, like skills.
  const preview = scanResult.passed ? buildPreview(content) : null;

  return {
    name:           (frontmatter.name as string | undefined) ?? agentName,
    pluginName:     pluginEntry.name,
    description,
    category:       (frontmatter.category as string | undefined) ?? pluginEntry.category ?? null,
    tools:          agentTools,
    readOnly:       agentTools.length > 0 && !agentTools.some(isWriteTool),
    background:     frontmatter.background === true || frontmatter.background === 'true',
    agentPath:      fullAgentPath,
    rawAgentUrl:    `${remoteBase}/${fullAgentPath}`,
    installCommand: installCommandFor(pluginEntry, repo),
    source:         { owner, repo, repoUrl: `https://github.com/${owner}/${repo}` },
    scanResult,
    ...previewFields(preview),
  };
}

function parseMcpServer(
  mcpEntry: McpConfig & { name: string },
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
): McpServer {
  return {
    name:           mcpEntry.name,
    pluginName:     pluginEntry.name,
    description:    mcpEntry.description ?? pluginEntry.description ?? '',
    category:       pluginEntry.category ?? null,
    command:        mcpEntry.command ?? '',
    args:           mcpEntry.args ?? [],
    env:            mcpEntry.env ?? {},
    installCommand: installCommandFor(pluginEntry, repo),
    source:         { owner, repo, repoUrl: `https://github.com/${owner}/${repo}` },
  };
}

async function discoverSkills(
  decl: string[] | string | null | undefined,
  pluginRoot: string,
  remoteBase: string,
  root: string | null,
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
): Promise<Skill[]> {
  const results: Skill[] = [];

  if (Array.isArray(decl)) {
    for (const sp of decl) {
      const skill = await parseSkill(sp, pluginRoot, remoteBase, root, pluginEntry, owner, repo);
      if (skill) results.push(skill);
    }
    return results;
  }

  const scanRel     = decl != null ? normalisePath(decl) : 'skills';
  const fullScanDir = [pluginRoot, scanRel].filter(Boolean).join('/');
  const entries     = await listDir(fullScanDir, remoteBase, root);
  for (const entry of entries.filter(e => e.isDir)) {
    const relPath = scanRel ? `${scanRel}/${entry.name}` : entry.name;
    const skill = await parseSkill(relPath, pluginRoot, remoteBase, root, pluginEntry, owner, repo);
    if (skill) results.push(skill);
  }
  return results;
}

async function discoverAgents(
  decl: string[] | string | null | undefined,
  pluginRoot: string,
  remoteBase: string,
  root: string | null,
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
): Promise<Agent[]> {
  const results: Agent[] = [];

  if (Array.isArray(decl)) {
    for (const ap of decl) {
      const agent = await parseAgent(ap, pluginRoot, remoteBase, root, pluginEntry, owner, repo);
      if (agent) results.push(agent);
    }
    return results;
  }

  const scanRel     = decl != null ? normalisePath(decl) : 'agents';
  const fullScanDir = [pluginRoot, scanRel].filter(Boolean).join('/');
  const entries     = await listDir(fullScanDir, remoteBase, root);
  for (const entry of entries.filter(e => !e.isDir && e.name.endsWith('.md'))) {
    const relPath = scanRel ? `${scanRel}/${entry.name}` : entry.name;
    const agent = await parseAgent(relPath, pluginRoot, remoteBase, root, pluginEntry, owner, repo);
    if (agent) results.push(agent);
  }
  return results;
}

async function discoverMcpServers(
  decl: Record<string, McpConfig> | McpConfig[] | string | null | undefined,
  pluginRoot: string,
  remoteBase: string,
  root: string | null,
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
): Promise<McpServer[]> {
  let data: Record<string, McpConfig> | McpConfig[] | null = null;

  if (typeof decl === 'string') {
    const filePath = normalisePath(decl);
    const fullPath = [pluginRoot, filePath].filter(Boolean).join('/');
    const text = await readFile(fullPath, remoteBase, root);
    try {
      const parsed = text ? JSON.parse(text) as Record<string, unknown> : null;
      if (parsed && !Array.isArray(parsed) && parsed['mcpServers']) {
        data = parsed['mcpServers'] as Record<string, McpConfig>;
      } else {
        data = parsed as McpConfig[] | null;
      }
    } catch { data = null; }
  } else if (decl !== null && decl !== undefined) {
    data = decl;
  }

  if (data === null) {
    const mcpJsonPath = [pluginRoot, '.mcp.json'].filter(Boolean).join('/');
    const text = await readFile(mcpJsonPath, remoteBase, root);
    if (text) {
      try {
        const parsed = JSON.parse(text) as Record<string, unknown>;
        data = (parsed['mcpServers'] ?? parsed) as Record<string, McpConfig>;
      } catch { /* leave data null */ }
    }
  }

  if (!data) return [];

  const entries: Array<McpConfig & { name: string }> = Array.isArray(data)
    ? (data as McpConfig[]).filter((m): m is McpConfig & { name: string } => !!m.name)
    : Object.entries(data).map(([name, cfg]) => ({ name, ...cfg }));

  return entries.map(m => parseMcpServer(m, pluginEntry, owner, repo));
}

async function parseCommand(
  commandRelPath: string,
  pluginRoot: string,
  remoteBase: string,
  root: string | null,
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
  nameOverride?: string,
): Promise<Command | null> {
  const cmdRel      = normalisePath(commandRelPath);
  const cmdName     = nameOverride ?? cmdRel.split('/').pop()!.replace(/\.md$/i, '');
  const cmdPathBase = pluginRoot ? `${pluginRoot}/${cmdRel}` : cmdRel;
  const fullCmdPath = cmdPathBase.endsWith('.md') ? cmdPathBase : `${cmdPathBase}.md`;

  const content = await readFile(fullCmdPath, remoteBase, root);
  if (!content) return null;

  const frontmatter = parseFrontmatter(content);
  const cmdTools    = Array.isArray(frontmatter.tools) ? frontmatter.tools as string[] : [];

  // Commands carry no scanResult of their own, but their body is still untrusted
  // text republished in the index: withhold the preview if the scan flags it.
  const description = (frontmatter.description as string | undefined) ?? '';
  const scan        = mergeMetadataScan(scanBody(content, '1.0'), description, []);
  const preview     = scan.passed ? buildPreview(content) : null;

  return {
    name:           cmdName,
    pluginName:     pluginEntry.name,
    description,
    category:       (frontmatter.category as string | undefined) ?? pluginEntry.category ?? null,
    readOnly:       cmdTools.length > 0 && !cmdTools.some(isWriteTool),
    commandPath:    fullCmdPath,
    rawCommandUrl:  `${remoteBase}/${fullCmdPath}`,
    installCommand: installCommandFor(pluginEntry, repo),
    source:         { owner, repo, repoUrl: `https://github.com/${owner}/${repo}` },
    ...previewFields(preview),
  };
}

async function discoverCommands(
  decl: CommandsDecl,
  pluginRoot: string,
  remoteBase: string,
  root: string | null,
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
): Promise<Command[]> {
  const results: Command[] = [];

  if (Array.isArray(decl)) {
    for (const cp of decl) {
      if (typeof cp !== 'string') continue;
      const cmd = await parseCommand(cp, pluginRoot, remoteBase, root, pluginEntry, owner, repo);
      if (cmd) results.push(cmd);
    }
    return results;
  }

  // Object form: { "<command name>": { "source": "./commands/x.md" } } (also accepts a bare path string).
  if (decl !== null && typeof decl === 'object') {
    for (const [name, spec] of Object.entries(decl)) {
      const source = typeof spec === 'string' ? spec : spec?.source;
      if (typeof source !== 'string' || !source) continue;
      const cmd = await parseCommand(source, pluginRoot, remoteBase, root, pluginEntry, owner, repo, name);
      if (cmd) results.push(cmd);
    }
    return results;
  }

  if (decl != null && typeof decl !== 'string') {
    console.warn(`  [warn] ${owner}/${repo} plugin "${pluginEntry.name}": unsupported commands declaration (${typeof decl}) ignored`);
    return results;
  }

  const scanRel     = decl != null ? normalisePath(decl) : 'commands';
  const fullScanDir = [pluginRoot, scanRel].filter(Boolean).join('/');
  const entries     = await listDir(fullScanDir, remoteBase, root);
  for (const entry of entries.filter(e => !e.isDir && e.name.endsWith('.md'))) {
    const relPath = scanRel ? `${scanRel}/${entry.name}` : entry.name;
    const cmd = await parseCommand(relPath, pluginRoot, remoteBase, root, pluginEntry, owner, repo);
    if (cmd) results.push(cmd);
  }
  return results;
}

async function parseHook(
  hookRelPath: string,
  pluginRoot: string,
  remoteBase: string,
  root: string | null,
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
): Promise<Hook | null> {
  const hookRel      = normalisePath(hookRelPath);
  const hookName     = hookRel.split('/').pop()!.replace(/\.md$/i, '');
  const hookPathBase = pluginRoot ? `${pluginRoot}/${hookRel}` : hookRel;
  const fullHookPath = hookPathBase.endsWith('.md') ? hookPathBase : `${hookPathBase}.md`;

  const content = await readFile(fullHookPath, remoteBase, root);
  if (!content) return null;

  const frontmatter = parseFrontmatter(content);
  const events: string[] = Array.isArray(frontmatter.events)
    ? (frontmatter.events as string[])
    : typeof frontmatter.trigger === 'string'
      ? [frontmatter.trigger as string]
      : typeof frontmatter.events === 'string'
        ? [(frontmatter.events as string)]
        : [];

  return {
    name:           (frontmatter.name as string | undefined) ?? hookName,
    pluginName:     pluginEntry.name,
    description:    (frontmatter.description as string | undefined) ?? '',
    category:       (frontmatter.category as string | undefined) ?? pluginEntry.category ?? null,
    events,
    hookPath:       fullHookPath,
    rawHookUrl:     `${remoteBase}/${fullHookPath}`,
    installCommand: installCommandFor(pluginEntry, repo),
    source:         { owner, repo, repoUrl: `https://github.com/${owner}/${repo}` },
  };
}

async function discoverHooks(
  decl: string[] | string | Record<string, unknown> | null | undefined,
  pluginRoot: string,
  remoteBase: string,
  root: string | null,
  pluginEntry: PluginEntry,
  owner: string,
  repo: string,
): Promise<Hook[]> {
  const results: Hook[] = [];

  function isWrappedHooksConfig(raw: unknown): raw is Record<string, unknown> & { hooks: Record<string, unknown> } {
    if (!raw || typeof raw !== 'object') return false;
    const obj = raw as Record<string, unknown>;
    const hooks = obj['hooks'];
    if (!hooks || typeof hooks !== 'object' || Array.isArray(hooks)) return false;

    const wrapperKeys = new Set(['hooks', 'description']);
    return Object.keys(obj).every((key) => wrapperKeys.has(key));
  }

  function asHookEventMap(raw: unknown): Record<string, unknown> | null {
    if (!raw || typeof raw !== 'object') return null;
    if (isWrappedHooksConfig(raw)) {
      return raw.hooks;
    }
    return raw as Record<string, unknown>;
  }

  function extractEvents(raw: unknown): string[] {
    const map = asHookEventMap(raw);
    if (!map) return [];
    return Object.entries(map)
      .filter(([, value]) => Array.isArray(value) && value.length > 0)
      .map(([event]) => event);
  }

  function extractCommandName(raw: unknown): string | null {
    const map = asHookEventMap(raw);
    if (!map) return null;
    const names = new Set<string>();
    for (const value of Object.values(map)) {
      if (!Array.isArray(value)) continue;
      for (const matcherEntry of value) {
        if (!matcherEntry || typeof matcherEntry !== 'object') continue;
        const hooks = (matcherEntry as Record<string, unknown>)['hooks'];
        if (!Array.isArray(hooks)) continue;
        for (const h of hooks) {
          if (!h || typeof h !== 'object') continue;
          const cmd = (h as Record<string, unknown>)['command'];
          if (typeof cmd !== 'string' || cmd.trim().length === 0) continue;
          const name = hookNameFromCommand(cmd);
          if (name.length > 0) names.add(name);
        }
      }
    }
    // Return a name only when all events use the same script; otherwise fall back to the file name.
    return names.size === 1 ? [...names][0]! : null;
  }

  function hookDescription(raw: unknown): string {
    if (!raw || typeof raw !== 'object') return pluginEntry.description ?? '';
    const desc = (raw as Record<string, unknown>)['description'];
    return typeof desc === 'string' ? desc : (pluginEntry.description ?? '');
  }

  function hookName(raw: unknown, hookConfigPath: string): string {
    const byCommand = extractCommandName(raw);
    if (byCommand) return byCommand;
    const file = basename(hookConfigPath).replace(/\.json$/i, '');
    if (file && file !== 'hooks') return file;
    return pluginEntry.name;
  }

  async function parseHookConfigFile(
    hookConfigRelPath: string,
  ): Promise<Hook | null> {
    const hookRel = normalisePath(hookConfigRelPath);
    const fullHookPath = [pluginRoot, hookRel].filter(Boolean).join('/');
    const text = await readFile(fullHookPath, remoteBase, root);
    if (!text) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      return null;
    }
    const events = extractEvents(parsed);
    if (events.length === 0) return null;
    return {
      name:           hookName(parsed, fullHookPath),
      pluginName:     pluginEntry.name,
      description:    hookDescription(parsed),
      category:       pluginEntry.category ?? null,
      events,
      hookPath:       fullHookPath,
      rawHookUrl:     `${remoteBase}/${fullHookPath}`,
      installCommand: installCommandFor(pluginEntry, repo),
      source:         { owner, repo, repoUrl: `https://github.com/${owner}/${repo}` },
    };
  }

  function parseInlineHooksConfig(raw: Record<string, unknown>): Hook | null {
    const events = extractEvents(raw);
    if (events.length === 0) return null;
    const hookPath = [pluginRoot, '.claude-plugin', 'plugin.json'].filter(Boolean).join('/');
    return {
      name:           hookName(raw, hookPath),
      pluginName:     pluginEntry.name,
      description:    hookDescription(raw),
      category:       pluginEntry.category ?? null,
      events,
      hookPath,
      rawHookUrl:     `${remoteBase}/${hookPath}`,
      installCommand: installCommandFor(pluginEntry, repo),
      source:         { owner, repo, repoUrl: `https://github.com/${owner}/${repo}` },
    };
  }

  async function parseHookPathSpec(spec: string): Promise<void> {
    const rel = normalisePath(spec);
    if (!rel) return;
    if (rel.endsWith('.json')) {
      const hook = await parseHookConfigFile(rel);
      if (hook) results.push(hook);
      return;
    }
    if (rel.endsWith('.md')) return;

    const jsonHook = await parseHookConfigFile(`${rel}/hooks.json`);
    if (jsonHook) results.push(jsonHook);
  }

  if (Array.isArray(decl)) {
    for (const hp of decl) {
      await parseHookPathSpec(hp);
    }
    return results;
  }

  if (decl && typeof decl === 'object') {
    const inlineHook = parseInlineHooksConfig(decl);
    if (inlineHook) results.push(inlineHook);
    return results;
  }

  if (typeof decl === 'string') {
    await parseHookPathSpec(decl);
    return results;
  }

  const defaultHook = await parseHookConfigFile('hooks/hooks.json');
  if (defaultHook) results.push(defaultHook);

  return results;
}

interface MarketplaceJson {
  name?: unknown;
  plugins?: PluginEntry[];
  bundles?: Bundle[];
}

/** Derive a hook name from its shell command: last token's file name, minus quotes, extension and underscores. */
export function hookNameFromCommand(cmd: string): string {
  const noVars = cmd.replace(/\$\{[^}]+\}/g, '');
  const tokens = noVars.trim().split(/\s+/);
  const candidate = (tokens[tokens.length - 1] ?? '').replace(/^["']+|["']+$/g, '');
  const file = candidate.split('/').pop() ?? '';
  return file.replace(/\.(py|sh|js|ts|mjs|cjs)$/i, '').replace(/_/g, '-').trim();
}

/**
 * The name Claude Code registers a marketplace under: the top-level `name` in its marketplace.json,
 * which is often not the repo name (`anthropics/skills` is `anthropic-agent-skills`). It is untrusted
 * and ends up in copy-paste commands, so anything but a plain identifier falls back to the repo name.
 */
export function marketplaceNameOf(name: unknown, repo: string): string {
  return typeof name === 'string' && /^[A-Za-z0-9_][\w.-]*$/.test(name) && !name.includes('..') ? name : repo;
}

function installCommandFor(pluginEntry: PluginEntry, repo: string): string {
  return `/plugin install ${pluginEntry.name}@${pluginEntry.marketplaceName ?? repo}`;
}

export async function fetchMarketplaceSkills(
  owner: string,
  repo: string,
  root: string | null,
  branchHint?: string,
): Promise<MarketplaceResult> {
  console.log(`  Fetching ${owner}/${repo}…`);

  // Repos may use either default branch name. An explicit `branch` in marketplaces.json wins;
  // otherwise probe remotely — also for the local repo, whose raw URLs must point at the
  // branch that actually exists on GitHub (raw.githubusercontent.com does not alias master/main).
  let branch = branchHint ?? 'main';
  if (!branchHint) {
    for (const candidate of ['main', 'master']) {
      const base = `${RAW_BASE}/${owner}/${repo}/${candidate}`;
      const found = await readFile('.claude-plugin/marketplace.json', base, null)
        ?? await readFile('.claude-plugin/plugin.json', base, null);
      if (found) { branch = candidate; break; }
    }
  }
  const baseUrl = `${RAW_BASE}/${owner}/${repo}/${branch}`;

  let marketplaceJson: MarketplaceJson;
  let isMarketplace = true;
  try {
    const text = await readFile('.claude-plugin/marketplace.json', baseUrl, root);
    if (!text) throw new Error('not found');
    marketplaceJson = JSON.parse(text) as MarketplaceJson;
  } catch {
    // Not a multi-plugin marketplace — try treating the repo as a single plugin
    try {
      const text2 = await readFile('.claude-plugin/plugin.json', baseUrl, root);
      if (!text2) throw new Error('not found');
      const pluginJson = JSON.parse(text2) as PluginJson;
      console.log(`  [info] No marketplace.json found — treating ${owner}/${repo} as a single plugin`);
      isMarketplace = false;
      marketplaceJson = {
        plugins: [{
          name:        pluginJson.name ?? repo,
          description: pluginJson.description,
          category:    pluginJson.category,
          skills:      pluginJson.skills,
          agents:      pluginJson.agents,
          mcpServers:  pluginJson.mcpServers,
          commands:    pluginJson.commands,
          source:      './',  // root of the repo
        }],
      };
    } catch (err) {
      console.warn(`  [warn] Could not fetch marketplace.json or plugin.json for ${owner}/${repo}: ${(err as Error).message}`);
      return { skills: [], agents: [], mcpServers: [], commands: [], hooks: [], bundles: [], plugins: [], isMarketplace: false };
    }
  }

  const skills:     Skill[]     = [];
  const agents:     Agent[]     = [];
  const mcpServers: McpServer[] = [];
  const commands:   Command[]   = [];
  const hooks:      Hook[] = [];
  const plugins:    Plugin[]    = [];

  const marketplaceName = marketplaceNameOf(marketplaceJson.name, repo);

  for (const catalogEntry of marketplaceJson.plugins ?? []) {
    const pluginEntry: PluginEntry = { ...catalogEntry, marketplaceName };
    const { pluginRoot, remoteBase, external } = resolveSource(
      pluginEntry.source, pluginEntry, owner, repo, branch
    );
    // For external repos, don't use local filesystem (it's the wrong repo)
    const effectiveRoot = external ? null : root;

    const pluginJsonPath = [pluginRoot, '.claude-plugin/plugin.json'].filter(Boolean).join('/');

    let pluginJson: PluginJson | null = null;
    try {
      const text = await readFile(pluginJsonPath, remoteBase, effectiveRoot);
      if (text) pluginJson = JSON.parse(text) as PluginJson;
    } catch {
      console.warn(`  [warn] Could not parse plugin.json at ${pluginJsonPath}`);
    }

    const skillsDecl   = pluginJson?.skills     ?? pluginEntry.skills     ?? null;
    const agentsDecl   = pluginJson?.agents     ?? pluginEntry.agents     ?? null;
    const mcpsDecl     = pluginJson?.mcpServers ?? pluginEntry.mcpServers ?? null;
    const commandsDecl = pluginJson?.commands   ?? pluginEntry.commands   ?? null;
    const hooksDecl    = pluginJson?.hooks      ?? pluginEntry.hooks      ?? null;

    const foundSkills     = await discoverSkills(skillsDecl, pluginRoot, remoteBase, effectiveRoot, pluginEntry, owner, repo);
    const foundAgents     = await discoverAgents(agentsDecl, pluginRoot, remoteBase, effectiveRoot, pluginEntry, owner, repo);
    const foundMcpServers = await discoverMcpServers(mcpsDecl, pluginRoot, remoteBase, effectiveRoot, pluginEntry, owner, repo);
    const foundCommands   = await discoverCommands(commandsDecl, pluginRoot, remoteBase, effectiveRoot, pluginEntry, owner, repo);
    const foundHooks      = await discoverHooks(hooksDecl, pluginRoot, remoteBase, effectiveRoot, pluginEntry, owner, repo);

    skills.push(...foundSkills);
    agents.push(...foundAgents);
    mcpServers.push(...foundMcpServers);
    commands.push(...foundCommands);
    hooks.push(...foundHooks);

    plugins.push({
      name:           pluginEntry.name,
      description:    pluginEntry.description ?? '',
      category:       pluginEntry.category ?? null,
      homepage:       safeHttpUrl(pluginEntry.homepage),
      skills:         foundSkills.map(s => s.name),
      agents:         foundAgents.map(a => a.name),
      mcpServers:     foundMcpServers.map(m => m.name),
      commands:       foundCommands.map(c => c.name),
      hooks:          foundHooks.map(h => h.name),
      installCommand: installCommandFor(pluginEntry, repo),
      source:         { owner, repo, repoUrl: `https://github.com/${owner}/${repo}` },
    });
  }

  skills.sort((a, b) => (a.category ?? '').localeCompare(b.category ?? '') || a.name.localeCompare(b.name));

  const bundles = (marketplaceJson.bundles ?? []).map(b => ({
    ...b,
    source: { owner, repo, repoUrl: `https://github.com/${owner}/${repo}` },
  }));

  console.log(`  ✓ ${plugins.length} plugins, ${skills.length} skills, ${agents.length} agents, ${mcpServers.length} MCP servers, ${commands.length} commands, ${hooks.length} hooks from ${owner}/${repo}`);
  return { plugins, skills, agents, mcpServers, commands, hooks, bundles, isMarketplace, ...(isMarketplace ? { marketplaceName } : {}) };
}
