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

  const destinyIds = new Set<string>();
  for (const card of pack.destinyEvents ?? []) {
    if (destinyIds.has(card.id)) {
      issues.push({ severity: 'error', code: 'DUPLICATE_DESTINY_ID', message: `重复的命运事件 ID: ${card.id}` });
    }
    destinyIds.add(card.id);
    if (card.ruleset !== pack.rulesetPackId && pack.rulesetPackId !== 'freeform-tavern') {
      issues.push({
        severity: 'error',
        code: 'DESTINY_RULESET_MISMATCH',
        message: `命运事件「${card.title}」的规则与模组不一致`
      });
    }
    if (card.choices && (card.choices.length < 2 || card.choices.length > 3)) {
      issues.push({
        severity: 'error',
        code: 'DESTINY_CHOICE_COUNT',
        message: `命运事件「${card.title}」需要 2 到 3 个选项`
      });
    }
  }

  const deductionIds = new Set<string>();
  for (const row of pack.deductions ?? []) {
    if (deductionIds.has(row.id)) {
      issues.push({ severity: 'error', code: 'DUPLICATE_DEDUCTION_ID', message: `重复的推理 ID: ${row.id}` });
    }
    deductionIds.add(row.id);
    for (const clueId of row.requiredClueIds) {
      if (!clueIds.has(clueId)) {
        issues.push({
          severity: 'error',
          code: 'DANGLING_DEDUCTION_CLUE',
          message: `推理「${row.title}」引用了不存在的线索: ${clueId}`
        });
      }
    }
    if (row.unlockClueId && !clueIds.has(row.unlockClueId)) {
      issues.push({
        severity: 'error',
        code: 'DANGLING_DEDUCTION_UNLOCK',
        message: `推理「${row.title}」要解锁的线索不存在: ${row.unlockClueId}`
      });
    }
    if (row.clockAdvance && !clockIds.has(row.clockAdvance.clockId)) {
      issues.push({
        severity: 'error',
        code: 'DANGLING_DEDUCTION_CLOCK',
        message: `推理「${row.title}」要推动的时钟不存在: ${row.clockAdvance.clockId}`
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

export interface ModuleReachabilityReport {
  deadlockFree: boolean;
  reachableLocationIds: string[];
  unreachableLocationIds: string[];
  reachableClueIds: string[];
  unreachableClueIds: string[];
  unbackedSkillClueIds: string[];
}

/**
 * Fixed-point reachability auditor verifying that every location and clue in a ModulePack
 * can be unlocked from the opening scene without location/prerequisite deadlocks,
 * and that preset investigators cover required check skills.
 */
export function auditModuleReachability(pack: ModulePack): ModuleReachabilityReport {
  const locations = pack.locations ?? [];
  const clues = pack.clues ?? [];
  const locById = new Map(locations.map((l) => [l.id, l]));

  const reachableLocs = new Set<string>();
  const reachableClues = new Set<string>();

  // Match starting scene location, or if starting scene is a hub foyer outside `locations`,
  // all unlocked locations are initially reachable (matching server prepareIntent behavior).
  const startLoc = locations.find((l) => l.name === pack.scene.location);
  if (startLoc) {
    reachableLocs.add(startLoc.id);
  } else {
    for (const loc of locations) {
      if (!loc.lockedByClueId) reachableLocs.add(loc.id);
    }
  }

  let progressed = true;
  while (progressed) {
    progressed = false;

    // Expand unlocked connected locations
    for (const locId of Array.from(reachableLocs)) {
      const loc = locById.get(locId);
      if (!loc) continue;
      for (const nextId of loc.connectedTo ?? locById.keys()) {
        const nextLoc = locById.get(nextId);
        if (!nextLoc || reachableLocs.has(nextId)) continue;
        if (!nextLoc.lockedByClueId || reachableClues.has(nextLoc.lockedByClueId)) {
          reachableLocs.add(nextId);
          progressed = true;
        }
      }
    }

    // If starting scene wasn't in `locations`, newly unlocked locations also become directly reachable
    if (!startLoc) {
      for (const loc of locations) {
        if (!reachableLocs.has(loc.id) && (!loc.lockedByClueId || reachableClues.has(loc.lockedByClueId))) {
          reachableLocs.add(loc.id);
          progressed = true;
        }
      }
    }

    // Unlock clues whose location & prerequisite gates are satisfied
    for (const clue of clues) {
      if (reachableClues.has(clue.id)) continue;
      const gate = clue.check;
      if (gate?.locationId && !reachableLocs.has(gate.locationId)) continue;
      if (gate?.requires && !reachableClues.has(gate.requires)) continue;
      if (gate?.requiresAll && !gate.requiresAll.every((req) => reachableClues.has(req))) continue;
      if (gate?.requiresAny && gate.requiresAny.length > 0 && !gate.requiresAny.some((req) => reachableClues.has(req))) {
        continue;
      }
      if (gate?.clockDelta && !pack.clocks.some(clock => clock.id === gate.clockDelta?.clockId)) continue;
      if (gate?.revealsLocationId) {
        const target = locById.get(gate.revealsLocationId);
        if (!target || (target.lockedByClueId && target.lockedByClueId !== clue.id &&
          !reachableClues.has(target.lockedByClueId))) continue;
      }
      reachableClues.add(clue.id);
      progressed = true;

      if (gate?.revealsLocationId && locById.has(gate.revealsLocationId) && !reachableLocs.has(gate.revealsLocationId)) {
        reachableLocs.add(gate.revealsLocationId);
      }
    }
  }

  const presetSkills = new Set<string>(pack.rulesetPackId === 'coc7e-subset' ? ['SAN', '幸运'] : []);
  for (const inv of pack.presetInvestigators ?? []) {
    for (const sk of Object.keys(inv.skills ?? {})) {
      presetSkills.add(sk);
    }
  }

  const unbackedSkillClueIds: string[] = [];
  if ((pack.presetInvestigators ?? []).length > 0) {
    for (const clue of clues) {
      const skills = clue.check?.skills ?? [];
      if (skills.length > 0 && !skills.some((sk) => presetSkills.has(sk))) {
        unbackedSkillClueIds.push(clue.id);
      }
    }
  }

  const unreachableLocationIds = locations.filter((l) => !reachableLocs.has(l.id)).map((l) => l.id);
  const unreachableClueIds = clues.filter((c) => !reachableClues.has(c.id)).map((c) => c.id);

  return {
    deadlockFree:
      unreachableLocationIds.length === 0 &&
      unreachableClueIds.length === 0 &&
      unbackedSkillClueIds.length === 0,
    reachableLocationIds: Array.from(reachableLocs),
    unreachableLocationIds,
    reachableClueIds: Array.from(reachableClues),
    unreachableClueIds,
    unbackedSkillClueIds
  };
}
