import { describe, it, expect, vi, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchMarketplaceSkills, marketplaceNameOf } from '../scripts/lib/fetch-marketplace.ts';

describe('marketplace name in install commands', () => {
  const dirs: string[] = [];
  afterEach(() => { vi.unstubAllGlobals(); dirs.splice(0).forEach(d => rmSync(d, { recursive: true, force: true })); });

  const run = async (file: string, json: unknown) => {
    const root = mkdtempSync(join(tmpdir(), 'fm-name-')); dirs.push(root);
    mkdirSync(join(root, '.claude-plugin'), { recursive: true });
    writeFileSync(join(root, '.claude-plugin', file), JSON.stringify(json));
    const pdir = join(root, 'plugins', 'demo');
    mkdirSync(join(pdir, 'commands'), { recursive: true });
    mkdirSync(join(pdir, 'skills', 's'), { recursive: true });
    writeFileSync(join(pdir, 'commands', 'a.md'), '---\ndescription: a\n---\nBody\n');
    writeFileSync(join(pdir, 'skills', 's', 'SKILL.md'), '---\nname: s\ndescription: s\n---\nBody\n');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 404 })));
    return fetchMarketplaceSkills('o', 'r', root, 'main');
  };
  const plugins = [{ name: 'demo', source: './plugins/demo', skills: ['./skills/s'], commands: ['./commands/a.md'] }];

  it('uses the marketplace name, not the repo name, for plugins and what they contain', async () => {
    const res = await run('marketplace.json', { name: 'my-market', plugins });
    expect(res.marketplaceName).toBe('my-market');
    expect(res.skills).toHaveLength(1);
    expect(res.commands).toHaveLength(1);
    for (const e of [...res.plugins, ...res.skills, ...res.commands]) {
      expect(e.installCommand).toBe('/plugin install demo@my-market');
    }
  });

  it('ignores a marketplaceName that a catalog entry sets for itself', async () => {
    const res = await run('marketplace.json', { name: 'my-market', plugins: [{ ...plugins[0], marketplaceName: 'other' }] });
    expect(res.plugins[0]!.installCommand).toBe('/plugin install demo@my-market');
  });

  it('reports no marketplace name for a plugin-only repo', async () => {
    const res = await run('plugin.json', { name: 'solo' });
    expect(res.isMarketplace).toBe(false);
    expect(res.marketplaceName).toBeUndefined();
  });

  it('falls back to the repo name when the name is missing or not a plain identifier', () => {
    expect(marketplaceNameOf('claude-code-workflows', 'agents')).toBe('claude-code-workflows');
    for (const bad of [undefined, 42, '', '-x', '../x', 'a b', 'a;rm -rf ~', 'a\nb', 'a\n']) {
      expect(marketplaceNameOf(bad, 'agents')).toBe('agents');
    }
  });
});
