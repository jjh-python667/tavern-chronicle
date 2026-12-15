import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILTIN_MODULE_PACKS, ModulePackSchema, TUTORIAL_MODULE_PACK, type ModulePack } from '@tavern/core';

let cachedCommunityModules: ModulePack[] | null = null;

function resolveCommunityModulesDir(): string | null {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    process.env.COMMUNITY_MODULES_DIR?.trim(),
    // Packaged Tauri sidecar: resources/server/server.mjs -> resources/community-modules
    path.resolve(here, '..', 'community-modules'),
    // Monorepo dev/dist: apps/server/(src|dist)/modules -> repoRoot/content/community-modules
    path.resolve(here, '..', '..', '..', '..', 'content', 'community-modules'),
    // Direct cwd fallback
    path.resolve(process.cwd(), 'content', 'community-modules')
  ].filter((p): p is string => Boolean(p));

  for (const dir of candidates) {
    try {
      if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
        return dir;
      }
    } catch {
      // ignore inaccessible candidate path
    }
  }
  return null;
}

/**
 * Loads validated community expansion `.trpg.json` modules from disk (cached once per process)
 * without bundling ~500 KB of scenario JSON into the browser JS chunks.
 */
export function loadCommunityModulePacks(): ModulePack[] {
  if (cachedCommunityModules !== null) {
    return cachedCommunityModules;
  }
  const dir = resolveCommunityModulesDir();
  if (!dir) {
    cachedCommunityModules = [];
    return cachedCommunityModules;
  }

  const reservedIds = new Set<string>([
    TUTORIAL_MODULE_PACK.id,
    ...BUILTIN_MODULE_PACKS.map((m) => m.id)
  ]);
  const loaded: ModulePack[] = [];
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.trpg.json'))
    .sort((a, b) => a.localeCompare(b));

  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      const parsed = ModulePackSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) continue;
      const pack = parsed.data;
      if (pack.rulesetPackId === 'freeform-tavern' || pack.defaultMode === 'tavern') continue;
      if (reservedIds.has(pack.id)) continue;
      reservedIds.add(pack.id);
      loaded.push(pack);
    } catch {
      // Skip malformed community JSON without disrupting server startup
    }
  }

  // Deterministic ordering: CoC 7e modules first, then D&D 5e, preserving filename order within each ruleset
  loaded.sort((a, b) => {
    const rank = (r: string) => (r === 'coc7e-subset' ? 0 : r === 'dnd5e-subset' ? 1 : 2);
    return rank(a.rulesetPackId) - rank(b.rulesetPackId);
  });

  cachedCommunityModules = loaded;
  return cachedCommunityModules;
}

export function resetCommunityModuleCacheForTest(): void {
  cachedCommunityModules = null;
}
