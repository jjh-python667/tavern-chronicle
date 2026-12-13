import type { ModulePack } from './schema.js';

export interface ModuleValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  message: string;
}

export interface ModuleValidationReport {
  valid: boolean;
  issues: ModuleValidationIssue[];
}

export function validateModulePack(pack: ModulePack): ModuleValidationReport {
  const issues: ModuleValidationIssue[] = [];
  const locationIds = new Set<string>();
  const clueIds = new Set<string>();
  const clockIds = new Set<string>();
  const npcIds = new Set<string>();

  for (const loc of pack.locations ?? []) {
    if (locationIds.has(loc.id)) {
      issues.push({ severity: 'error', code: 'DUPLICATE_LOCATION_ID', message: `重复的地点 ID: ${loc.id}` });
    }
    locationIds.add(loc.id);
  }
  for (const clue of pack.clues ?? []) {
    if (clueIds.has(clue.id)) {
      issues.push({ severity: 'error', code: 'DUPLICATE_CLUE_ID', message: `重复的线索 ID: ${clue.id}` });
    }
    clueIds.add(clue.id);
  }
  for (const clk of pack.clocks ?? []) {
    if (clockIds.has(clk.id)) {
      issues.push({ severity: 'error', code: 'DUPLICATE_CLOCK_ID', message: `重复的进度时钟 ID: ${clk.id}` });
    }
    clockIds.add(clk.id);
    if (clk.current > clk.max) {
      issues.push({ severity: 'error', code: 'CLOCK_OVER_CAPACITY', message: `进度时钟「${clk.title}」的当前进度超过上限` });
    }
  }

  // Location graph integrity
  for (const loc of pack.locations ?? []) {
    for (const nextId of loc.connectedTo ?? []) {
      if (!locationIds.has(nextId)) {
        issues.push({
          severity: 'error',
          code: 'DANGLING_LOCATION_LINK',
          message: `地点「${loc.name}」的连通目标不存在: ${nextId}`
        });
      }
    }
    if (loc.lockedByClueId && !clueIds.has(loc.lockedByClueId)) {
      issues.push({
        severity: 'error',
        code: 'DANGLING_LOCATION_LOCK',
        message: `地点「${loc.name}」的解锁线索不存在: ${loc.lockedByClueId}`
      });
    }
  }

  // NPC track location references
  for (const npc of pack.npcTracks ?? []) {
    if (npcIds.has(npc.id)) {
      issues.push({ severity: 'error', code: 'DUPLICATE_NPC_ID', message: `重复的 NPC ID: ${npc.id}` });
    }
    npcIds.add(npc.id);
    if (npc.locationId && !locationIds.has(npc.locationId)) {
      issues.push({
        severity: 'warning',
        code: 'DANGLING_NPC_LOCATION',
        message: `NPC「${npc.name}」所在地点不存在: ${npc.locationId}`
      });
    }
  }

  // Clue DAG & lore secret linkage
  const secretLoreClueIds = new Set(
    (pack.loreEntries ?? [])
      .filter((l) => l.enabled && l.visibility === 'gm_secret' && Boolean(l.unlockClueId))
      .map((l) => l.unlockClueId!)
  );

  const deps = new Map<string, string[]>();
  for (const clue of pack.clues ?? []) {
    const gate = clue.check;
    const reqList = [
      ...(gate?.requires ? [gate.requires] : []),
      ...(gate?.requiresAll ?? []),
      ...(gate?.requiresAny ?? [])
    ];
    deps.set(clue.id, reqList);
    for (const reqId of reqList) {
      if (!clueIds.has(reqId)) {
        issues.push({
          severity: 'error',
          code: 'DANGLING_CLUE_PREREQ',
          message: `线索「${clue.title}」的前置线索不存在: ${reqId}`
        });
      }
    }
    if (gate?.locationId && !locationIds.has(gate.locationId)) {
      issues.push({
        severity: 'error',
        code: 'DANGLING_CLUE_LOCATION',
        message: `线索「${clue.title}」限定的地点不存在: ${gate.locationId}`
      });
    }
    if (gate?.revealsLocationId && !locationIds.has(gate.revealsLocationId)) {
      issues.push({
        severity: 'error',
        code: 'DANGLING_REVEAL_LOCATION',
        message: `线索「${clue.title}」揭示的地点不存在: ${gate.revealsLocationId}`
      });
    }
    if (gate?.clockDelta && !clockIds.has(gate.clockDelta.clockId)) {
      issues.push({
        severity: 'error',
        code: 'DANGLING_CLOCK_REF',
        message: `线索「${clue.title}」关联的进度时钟不存在: ${gate.clockDelta.clockId}`
      });
    }
    if (gate && !secretLoreClueIds.has(clue.id)) {
      issues.push({
        severity: 'warning',
        code: 'MISSING_SECRET_LORE',
        message: `线索「${clue.title}」配置了检定条件，但缺少对应启用的 GM 秘密世界书条目 (${clue.id})`
      });
    }
  }

  // Iterative DFS keeps long dependency chains independent of the JS call stack.
  const color = new Map<string, 1 | 2>();
  for (const id of clueIds) {
    if (color.has(id)) continue;
    color.set(id, 1);
    const stack = [{ id, nextDependency: 0 }];
    while (stack.length > 0) {
      const frame = stack[stack.length - 1];
      const dep = deps.get(frame.id)?.[frame.nextDependency];
      frame.nextDependency += 1;
      if (dep === undefined) {
        color.set(frame.id, 2);
        stack.pop();
      } else if (color.get(dep) === 1) {
        const start = stack.findIndex(entry => entry.id === dep);
        const cycle = [...stack.slice(start).map(entry => entry.id), dep].join(' -> ');
        issues.push({
          severity: 'error',
          code: 'CLUE_DAG_CYCLE',
          message: `线索前置依赖存在循环: ${cycle}`
        });
      } else if (clueIds.has(dep) && !color.has(dep)) {
        color.set(dep, 1);
        stack.push({ id: dep, nextDependency: 0 });
      }
    }
  }

  return {
    valid: !issues.some((i) => i.severity === 'error'),
    issues
  };
}
