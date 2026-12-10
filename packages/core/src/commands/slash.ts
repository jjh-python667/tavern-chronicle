import type { ActionType, CheckDifficulty } from '../types.js';

export type SlashParseResult =
  | { kind: 'direct'; actionType: ActionType; payload: Record<string, unknown> }
  | { kind: 'invalid'; error: string }
  | { kind: 'natural_language'; text: string };

export function parseSlashCommand(rawInput: string, actorId: string): SlashParseResult {
  const input = rawInput.trim();
  if (!input.startsWith('/') && !input.startsWith('.')) {
    return { kind: 'natural_language', text: input };
  }

  // Normalize leading dot (SealDice style .rc / .r / .sc) to slash
  const normalized = '/' + input.slice(1).trim();
  const [cmdRaw, ...restParts] = normalized.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const rest = restParts.join(' ').trim();

  if (cmd === '/r' || cmd === '/rh') {
    const secret = cmd === '/rh';
    const match = rest.match(/^([^\s]+)(?:\s+(.+))?$/);
    const notation = match?.[1] || '1d100';
    const label = match?.[2]?.trim();
    return {
      kind: 'direct',
      actionType: 'ROLL_DICE',
      payload: { notation, label, secret }
    };
  }

  if (cmd === '/rc' || cmd === '/ra') {
    let difficulty: CheckDifficulty = 'regular';
    let bonusDice = 0;
    let penaltyDice = 0;
    let pushed = false;
    const tokens = rest.split(/\s+/).filter(Boolean);
    const skillParts: string[] = [];

    for (const tok of tokens) {
      const lower = tok.toLowerCase();
      if (tok === '困难' || lower === 'hard') {
        difficulty = 'hard';
      } else if (tok === '极难' || lower === 'extreme') {
        difficulty = 'extreme';
      } else if (tok === '常规' || lower === 'regular') {
        difficulty = 'regular';
      } else if (/^\+[12]$/.test(tok)) {
        bonusDice = parseInt(tok.slice(1), 10);
      } else if (/^-[12]$/.test(tok)) {
        penaltyDice = parseInt(tok.slice(1), 10);
      } else if (lower === 'b' || lower === 'b1' || tok === '奖励' || tok === '奖励骰' || tok === '优势' || lower === 'adv') {
        bonusDice = 1;
      } else if (lower === 'b2') {
        bonusDice = 2;
      } else if (lower === 'p' || lower === 'p1' || tok === '惩罚' || tok === '惩罚骰' || tok === '劣势' || lower === 'dis') {
        penaltyDice = 1;
      } else if (lower === 'p2') {
        penaltyDice = 2;
      } else if (tok === '孤注一掷' || lower === 'push' || lower === 'pushed') {
        pushed = true;
      } else {
        skillParts.push(tok);
      }
    }

    const skillName = skillParts.join(' ') || '侦查';
    return {
      kind: 'direct',
      actionType: 'ATTEMPT_CHECK',
      payload: {
        actorId,
        skillName,
        difficulty,
        bonusDice,
        penaltyDice,
        pushed
      }
    };
  }

  if (cmd === '/st' && rest) {
    const skills: Record<string, number> = {};
    const attributes: Record<string, number> = {};
    const statPatch: Record<string, number> = {};
    const pairs = Array.from(rest.matchAll(/([\u4e00-\u9fa5a-zA-Z]+)[:=\s]*(\d+)/g));
    if (pairs.length === 0) {
      return { kind: 'invalid', error: '录卡格式示例：.st 侦查70 聆听60 hp12 san65 幸运55' };
    }
    const statMap: Record<string, string> = {
      hp: 'hp',
      生命: 'hp',
      san: 'san',
      理智: 'san',
      mp: 'mp',
      魔法: 'mp',
      luck: 'luck',
      幸运: 'luck'
    };
    const attrKeys = new Set(['力量', '体质', '体型', '敏捷', '外貌', '智力', '意志', '教育', 'str', 'dex', 'con', 'int', 'wis', 'cha', 'siz', 'app', 'pow', 'edu']);
    for (const m of pairs) {
      const key = m[1];
      const val = Math.max(0, Math.min(99, parseInt(m[2], 10)));
      const lower = key.toLowerCase();
      if (statMap[lower]) {
        statPatch[statMap[lower]] = val;
      } else if (attrKeys.has(lower)) {
        attributes[key] = val;
      } else {
        skills[key] = val;
      }
    }
    return {
      kind: 'direct',
      actionType: 'UPDATE_INVESTIGATOR',
      payload: {
        actorId,
        ...statPatch,
        ...(Object.keys(attributes).length > 0 ? { attributes } : {}),
        ...(Object.keys(skills).length > 0 ? { skills } : {})
      }
    };
  }

  if (cmd === '/burn') {
    const parts = rest.split(/\s+/).filter(Boolean);
    const amount = parts[0] ? parseInt(parts[0], 10) : NaN;
    if (!Number.isFinite(amount) || amount < 1) {
      return { kind: 'invalid', error: '烧幸运格式：/burn 消耗数值 [技能名]，例如 /burn 5 侦查' };
    }
    return {
      kind: 'direct',
      actionType: 'BURN_LUCK',
      payload: {
        actorId,
        amount,
        skillName: parts.slice(1).join(' ') || '技能检定'
      }
    };
  }

  if (cmd === '/sc') {
    if (!rest) {
      return {
        kind: 'direct',
        actionType: 'SAN_CHECK',
        payload: { actorId, successLoss: '0', failureLoss: '1d6', reason: '直面不可名状之物' }
      };
    }
    const match = rest.match(/^([^\s/]+)\/([^\s]+)(?:\s+(.+))?$/);
    if (!match || !match[1] || !match[2]) {
      return {
        kind: 'invalid',
        error: '理智检定格式错误，应为 /sc 成功损失/失败损失 [原因]，例如 /sc 1/1d6'
      };
    }
    const successLoss = match[1];
    const failureLoss = match[2];
    const reason = match[3]?.trim() || '直面不可名状之物';
    return {
      kind: 'direct',
      actionType: 'SAN_CHECK',
      payload: { actorId, successLoss, failureLoss, reason }
    };
  }

  if (cmd === '/hp' || cmd === '/san' || cmd === '/mp' || cmd === '/luck') {
    const stat = cmd.slice(1) as 'hp' | 'san' | 'mp' | 'luck';
    const match = rest.match(/^([+-]?\d+)(?:\s+(.+))?$/);
    if (match) {
      return {
        kind: 'direct',
        actionType: 'ADJUST_STAT',
        payload: {
          actorId,
          stat,
          delta: parseInt(match[1], 10),
          reason: match[2]?.trim() ?? ''
        }
      };
    }
  }

  if (cmd === '/item') {
    if (rest.startsWith('-')) {
      return {
        kind: 'direct',
        actionType: 'REMOVE_ITEM',
        payload: { actorId, item: rest.slice(1).trim() }
      };
    }
    const item = rest.startsWith('+') ? rest.slice(1).trim() : rest;
    if (item) {
      return {
        kind: 'direct',
        actionType: 'ADD_ITEM',
        payload: { actorId, item }
      };
    }
  }

  if (cmd === '/fact' && rest) {
    return {
      kind: 'direct',
      actionType: 'ESTABLISH_FACT',
      payload: { fact: rest }
    };
  }

  if (cmd === '/reveal' && rest) {
    const [clueId, ...titleParts] = rest.split(/\s+/);
    const title = titleParts.join(' ') || clueId;
    return {
      kind: 'direct',
      actionType: 'REVEAL_CLUE',
      payload: { clueId, title, summary: title }
    };
  }

  return { kind: 'natural_language', text: rawInput.trim() };
}
