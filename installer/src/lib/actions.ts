import * as claude from './claude.js';
import { writeShim } from './shim.js';
import { assertSafeInstallable, isMarketplaceSource, marketplaceNameFor, toInstallable } from './logic.js';
import type { Agent, Command, Hook, Installable, McpServer, Plugin, Skill, Sources } from './types.js';

interface InstallOptions {
  dryRun?: boolean;
}

// Single install pipeline that works for any installable (skill, plugin, or a
// bare {pluginName, source} pair). Marketplace sources go through
// `claude plugin marketplace add <owner>/<repo>` + `claude plugin install
// <pluginName>@<marketplace name>`; plugin-only sources get a per-plugin shim marketplace.
// Marketplace registrations and plugin installs are deduped per run.
export async function installItemsRespectingSource(
  items: Array<Skill | Agent | Hook | Command | McpServer | Plugin | Installable>,
  sources: Sources,
  { dryRun = false }: InstallOptions = {},
): Promise<void> {
  const installables: Installable[] = items.map((raw) => 'pluginName' in raw
    ? { pluginName: raw.pluginName, source: raw.source }
    : toInstallable(raw));
  // Validate everything up front so nothing is registered or written when any entry is unsafe.
  installables.forEach(assertSafeInstallable);
  installables.forEach((inst) => { if (isMarketplaceSource(inst, sources)) marketplaceNameFor(inst, sources); });

  if (!(await claude.claudeAvailable())) {
    throw new Error('`claude` is not on $PATH. Install Claude Code from https://claude.ai/code, then re-run.');
  }

  const registered = await claude.getRegisteredMarketplaces();
  const installedThisRun = new Set<string>();
  const shimsWritten = new Set<string>();

  for (const inst of installables) {

    if (isMarketplaceSource(inst, sources)) {
      const repoSlug = `${inst.source.owner}/${inst.source.repo}`;
      const marketplaceName = marketplaceNameFor(inst, sources);
      if (!registered.has(marketplaceName)) {
        await claude.addMarketplace(repoSlug, dryRun);
        registered.add(marketplaceName);
      }
      const target = `${inst.pluginName}@${marketplaceName}`;
      if (!installedThisRun.has(target)) {
        await claude.installPlugin(inst.pluginName, marketplaceName, dryRun);
        installedThisRun.add(target);
      }
    } else {
      const shimDir = writeShim(inst, shimsWritten, dryRun);
      if (!registered.has(inst.pluginName)) {
        await claude.addMarketplace(shimDir, dryRun);
        registered.add(inst.pluginName);
      }
      const target = `${inst.pluginName}@${inst.pluginName}`;
      if (!installedThisRun.has(target)) {
        await claude.installPlugin(inst.pluginName, inst.pluginName, dryRun);
        installedThisRun.add(target);
      }
    }
  }
}

// Back-compat alias — the CLI and existing tests still use this name.
export const installSkillsRespectingSource = installItemsRespectingSource;
