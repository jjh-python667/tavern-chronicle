import type { LlmSettings } from '@tavern/core';
import type { IntentProposal, LlmAdapter, ProposeIntentInput, StreamNarrationInput } from './adapter.js';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Built-in zero-key Chinese AI-GM Demo Adapter.
 * Strictly reads ONLY the projected `messages` passed into it (never queries DB),
 * ensuring Fog-of-War isolation tests apply identically to Mock and real LLMs.
 */
export class MockLlmAdapter implements LlmAdapter {
  readonly modelId = 'local-mock-chronicle-v1';

  async proposeIntent(input: ProposeIntentInput): Promise<IntentProposal> {
    const text = input.userInput.trim();
    const pickSkill = (candidates: string[], fallback: string) =>
      candidates.find((s) => input.availableSkills.includes(s)) ?? fallback;

    const clue = input.lockedClues?.find((c) => c.skills?.length);
    const skill = clue?.skills?.find((s) => s === 'SAN' || input.availableSkills.includes(s));
    if (clue && skill) {
      return {
        actionType: skill === 'SAN' ? 'SAN_CHECK' : 'ATTEMPT_CHECK',
        payload: { skillName: skill, difficulty: clue.difficulty },
        onSuccess: { clueId: clue.clueId, locationId: input.destination?.id }
      };
    }
    if (input.destination) {
      return { actionType: 'SPEAK', payload: { locationId: input.destination.id } };
    }
    if (/暗格|密信|机关|夹层/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['侦查'], input.availableSkills[0] ?? '侦查'),
          difficulty: 'hard',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false
        }
      };
    }
    if (/观察|查看|检查|搜索|调查|翻找|扫视|察觉/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['侦查', '察觉', '调查'], input.availableSkills[0] ?? '侦查'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          stakes: '能否捕捉现场细微痕迹。',
          reason: text
        }
      };
    }
    if (/倾听|偷听|听一听|声响|声音|脚步/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['聆听'], input.availableSkills[0] ?? '聆听'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          stakes: '辨别楼上或阴影处的细微动静。',
          reason: text
        }
      };
    }
    if (/撬锁|开锁|锁芯/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['撬锁'], input.availableSkills[0] ?? '撬锁'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          stakes: '失败可能折断撬锁工具并留下划痕。',
          reason: text
        }
      };
    }
    if (/书架|资料|典籍|笔记|日记|翻阅/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['图书馆使用'], input.availableSkills[0] ?? '图书馆使用'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          reason: text
        }
      };
    }
    if (/潜行|悄悄|屏住呼吸|摸过去/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['潜行'], input.availableSkills[0] ?? '潜行'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          reason: text
        }
      };
    }
    if (/询问|说服|套话|交涉|质问/.test(text)) {
      return {
        actionType: 'ATTEMPT_CHECK',
        payload: {
          actorId: input.actorId,
          skillName: pickSkill(['话术', '心理学'], input.availableSkills[0] ?? '话术'),
          difficulty: 'regular',
          bonusDice: 0,
          penaltyDice: 0,
          pushed: false,
          reason: text
        }
      };
    }

    return {
      actionType: 'SPEAK',
      payload: {
        actorId: input.actorId,
        text
      }
    };
  }

  async streamNarration(input: StreamNarrationInput, onDelta: (chunk: string) => void): Promise<string> {
    const sys = input.messages.find((m) => m.role === 'system')?.content ?? '';
    const lastUser = [...input.messages].reverse().find((m) => m.role === 'user')?.content ?? '';
    const swipe = input.swipeIndex ?? 0;

    let full = '';
    const checkMatch = lastUser.match(/\[规则检定结果\]\s*([^\n]+)/);
    const sanMatch = lastUser.match(/\[理智检定\]\s*([^\n]+)/);
    const clueMatch = lastUser.match(/\[线索公开\]\s*([^\n]+)/);
    const kpAssistMatch = lastUser.match(/\[KP 辅助草稿请求\]\s*([^\n]+)/);
    const npcMatch = lastUser.match(/\[AI 队友扮演请求\]\s*([^\n]+)/);
    const summaryMatch = lastUser.includes('[长团剧情纪要请求]');

    if (summaryMatch) {
      const recentFacts = sys.match(/已确认正史事实:\s*([^\n]+)/)?.[1] ?? '无新增正史';
      const clues = sys.match(/已公开线索:\s*([^\n]+)/)?.[1] ?? '仍在调查初期';
      full = `【当前阶段剧情纪要】\n• 已知线索：${clues}\n• 重要正史：${recentFacts}\n• 下一步焦点：队伍正围绕当前现场的异常声响与线索进一步追查，建议留意各自理智与幸运余量。`;
    } else if (kpAssistMatch) {
      const hint = kpAssistMatch[1].trim();
      full = `【AI 副手场景草稿】${hint ? `顺着「${hint}」的走向，` : ''}昏暗走廊里的空气骤然沉了下来。你们能清晰感到一股来自门缝后的寒意正贴着地面蔓延开来，微弱的光影在墙面晃动。\n\n[建议检定：可要求在场调查员进行【侦查】或【聆听】检定，决定谁先捕捉到异常来源。]`;
    } else if (npcMatch) {
      full = `${npcMatch[1]}压低声音凑到队伍最前方，指着前方阴影低声提醒：“别急着直接冲进去，刚才那阵响动听起来不对劲……要不先让侦查高的同学看一眼门后？”`;
    } else if (checkMatch) {
      const line = checkMatch[1];
      const succeeded = line.includes('结果=成功');
      const rollMatch = line.match(/骰出\s*(1d(?:100|20)=\d+(?:\s*\([^)]+\)\s*=\s*\d+)?)/);
      const rollLabel = rollMatch ? rollMatch[1] : '本次检定';
      if (succeeded) {
        const variants = [
          `你的判断精准而敏锐（基于已裁决 ${rollLabel}）。在光影交错之间，你捕捉到了常人极易忽略的异常痕迹——微弱的刮擦声、残留的灰尘纹理与一处可疑的松动接缝正指向下一步线索。`,
          `【备选叙事 #${swipe + 1} · ${rollLabel}】风声在门外低吼，却掩盖不住你的冷静。视线缓缓扫过阴暗角落，关键细节顺理成章地浮出水面。`,
          `【备选叙事 #${swipe + 1} · ${rollLabel}】你屏息凝神，指尖触及的瞬间便已确认了异常之处，前方似乎还有未被掀开的隐秘等待揭晓。`
        ];
        full = variants[swipe % variants.length];
      } else {
        const variants = [
          `环境光线与回响干扰了你的判断（基于已裁决 ${rollLabel} 失败）。你一时未能找出实质破绽，反而在寂静中发出了轻微的声响。`,
          `【备选叙事 #${swipe + 1} · ${rollLabel}】你的视线在阴影间游移了片刻，却始终隔着一层滞涩感，眼下暂未有所斩获，四周的压力却似乎更重了几分。`
        ];
        full = variants[swipe % variants.length];
      }
    } else if (sanMatch) {
      const line = sanMatch[1];
      const lossMatch = line.match(/理智损失\s*(\d+)/);
      const loss = lossMatch ? lossMatch[1] : '0';
      full = `一股违背常理的寒意顺着脊椎猛然窜上后脑（理智损失 ${loss}）。你的太阳穴突突直跳，耳边仿佛响起低沉而遥远的呢喃，提醒着你这座宅邸绝非寻常之地。`;
    } else {
      const variants = [
        `木地板在你的脚步下发出低微的吱呀声。阴影随煤油灯火苗晃动，屋内的空气凝滞得仿佛静止了一般，正等待你做出更深入的探查（可尝试使用 /rc 侦查 或描述具体调查对象）。`,
        `【备选叙事 #${swipe + 1}】雨点急促地敲击着百叶窗，微弱的穿堂风带起桌角泛黄的纸页。老宅深处似乎正有一双无形的眼睛，静静注视着你的每一步举动。`
      ];
      full = variants[swipe % variants.length];
    }

    const scene = lastUser.match(/\[场景切换\] 地点: ([^·\n]+)/)?.[1]?.trim();
    if (scene && !checkMatch && !sanMatch) full = '你们抵达了' + scene + '。';
    if (clueMatch) full = (sanMatch ? full + '\n' : '') + '【线索已揭示】' + clueMatch[1];

    // Stream word/chunk smoothly
    const chunkSize = 8;
    let emitted = '';
    for (let i = 0; i < full.length; i += chunkSize) {
      if (input.signal?.aborted) break;
      const piece = full.slice(i, i + chunkSize);
      emitted += piece;
      onDelta(piece);
      await sleep(8);
    }
    return emitted;
  }

  async testConnection(_settings: LlmSettings): Promise<{ ok: boolean; detail: string }> {
    return { ok: true, detail: '本地演示模型 (Mock) 已就绪，无需 API Key 即可完整体验流式叙事与裁决。' };
  }
}
