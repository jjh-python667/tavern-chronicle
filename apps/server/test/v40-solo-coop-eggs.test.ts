import { describe, expect, it } from 'vitest';
import { FixedDiceSource } from '@tavern/core';
import { createServerApp } from '../src/app.js';
import { MockLlmAdapter } from '../src/llm/mock.js';

async function collectNarration(
  adapter: MockLlmAdapter,
  sys: string,
  user: string,
  swipeIndex = 0
): Promise<string> {
  const chunks: string[] = [];
  const full = await adapter.streamNarration(
    {
      messages: [
        { role: 'system', content: sys },
        { role: 'user', content: user }
      ],
      temperature: 0.7,
      maxTokens: 400,
      swipeIndex,
      mode: 'ai_gm'
    },
    (chunk) => chunks.push(chunk)
  );
  expect(chunks.join('')).toBe(full);
  return full;
}

describe('v4.0 Solo Endless Fun, Co-Op Synergy, All-11 World Themes & Easter Egg Storyteller', () => {
  const adapter = new MockLlmAdapter();

  it('gives Celadon Pawnshop and Sky Ark dedicated world prose instead of generic Manor or Goblin prose', async () => {
    const celadonAmbient = await collectNarration(
      adapter,
      '战役: 青瓷雨夜：古镇当铺的第七口箱\n场景: 永安当铺大堂 (算盘余响 · 青瓷映灯)',
      '推进场景'
    );
    expect(celadonAmbient).toMatch(/青瓷|永安典|青石巷|油纸灯笼|算盘|戏腔|樟木/);
    expect(celadonAmbient).not.toMatch(/布莱克伍德|维多利亚/);

    // Sky Ark is D&D 5e (has AC & 法术位) — must still match sky_ark, NOT dnd_ruins!
    const skyArkAmbient = await collectNarration(
      adapter,
      '战役: 云海方舟：风蚀浮空城遗迹 (dnd5e, AC 15, 法术位 3/3)\n场景: 风车悬桥集市 (风起云涌)',
      '推进场景'
    );
    expect(skyArkAmbient).toMatch(/云海|云端|空岛|信风号|风车|浮空|晚霞|红隼云盗|星象仪/);
    expect(skyArkAmbient).not.toMatch(/哥布林|太阳石废墟/);

    const trainDialogue = await collectNarration(
      adapter,
      '战役: 雾港特快 · 雾港末班车\n场景: 三号餐车',
      '[玩家/角色发言] 侦探: 这趟午夜特快到底藏着什么古怪？'
    );
    expect(trainDialogue).toMatch(/列车长|蒸汽|车厢|雾气|红茶|包厢|铁轨|末班特快/);

    const academyDialogue = await collectNarration(
      adapter,
      '战役: 星坠学院：失控的秘法钟楼\n场景: 观星长廊',
      '[玩家/角色发言] 学徒: 钟楼顶上好像在闪光。'
    );
    expect(academyDialogue).toMatch(/钟楼|星辉|星屑|星象|法杖|魔纹/);
  });

  it('produces reactive solo camp banter, dynamic random encounters, and co-op combos per world', async () => {
    const celadonCamp = await collectNarration(
      adapter,
      '战役: 青瓷雨夜：古镇当铺的第七口箱\n场景: 后院戏台回廊',
      '[玩家/角色发言] 顾长风: 【篝火幕间】我们在后院戏台回廊避雨歇口气，和更夫老宋搭档闲聊。'
    );
    expect(celadonCamp).toMatch(/青溪镇|灯笼|桂花糕|茶|芭蕉|评弹/);

    const skyArkEncounter = await collectNarration(
      adapter,
      '战役: 云海方舟：风蚀浮空城遗迹\n场景: 风车悬桥集市',
      '[玩家/角色发言] 岚风·空刃: 【突发奇遇 · 场景突变】顺着这道意外奇遇探查风车栈桥！'
    );
    expect(skyArkEncounter).toContain('【突发奇遇');
    expect(skyArkEncounter).toMatch(/云端|风燕|红隼云盗|发条|信号烟/);

    const campusCoop = await collectNarration(
      adapter,
      '战役: 子夜四〇四：旧实验楼怪谈\n场景: 三楼走廊',
      '[玩家/角色发言] 陈默: 【搭档合击】我请苏晴帮我打掩护，一起并肩配合推进！'
    );
    expect(campusCoop).toMatch(/掩护|手电|默契|搭档|联动/);

    const orpheusCamp = await collectNarration(
      adapter,
      '战役: 零秒乘客：俄耳甫斯号\n场景: 沙龙甲板\n[元叙事叙述滤镜 · 德尔菲-99 (disguised)]',
      '[玩家/角色发言] 纪未明: 【篝火幕间】按下对讲机与搭档闲聊打气。'
    );
    expect(orpheusCamp).toMatch(/23:59:60|对讲机|打孔卡|德尔菲/);
  });

  it('reacts vividly to tabletop mini-game results and hidden easter eggs across worlds', async () => {
    const lockpick = await collectNarration(
      adapter,
      '战役: 布莱克伍德庄园的回声\n场景: 书房',
      '[玩家/角色发言] 调查员: 我完成了黄铜拨针开锁，拨动锁芯让全部弹子落位！'
    );
    expect(lockpick).toMatch(/咔哒|锁芯|弹子|机括/);

    const runeCircuit = await collectNarration(
      adapter,
      '战役: 星坠学院：失控的秘法钟楼\n场景: 秘法回廊',
      '[玩家/角色发言] 新生: 我理顺了现场符文星阵的能量回路，星阵连通！'
    );
    expect(runeCircuit).toMatch(/星阵|能量回路|共鸣/);

    const liarsDice = await collectNarration(
      adapter,
      '战役: 灰岩哨站：哥布林遗迹\n场景: 灰岩营地',
      '[玩家/角色发言] 战士: 我在酒馆吹牛骰盅开盅获胜，顺势向旁人套近乎！'
    );
    expect(liarsDice).toMatch(/骰盅|博弈|笑声/);

    const cipherWheel = await collectNarration(
      adapter,
      '战役: 雾港末班车\n场景: 餐车',
      '[玩家/角色发言] 记者: 我借着密文转轮破译出了隐藏暗语！'
    );
    expect(cipherWheel).toMatch(/密文转轮|棘轮|暗语|破译/);

    const scrollZeroEgg = await collectNarration(
      adapter,
      '战役: 云海方舟\n场景: 「信风号」甲板栈桥',
      '[玩家/角色发言] 领航员: 我在船舱角落试着寻找《零号羊皮卷》的秘闻彩蛋！'
    );
    expect(scrollZeroEgg).toContain('【隐藏彩蛋');
    expect(scrollZeroEgg).toContain('零号羊皮卷');

    const radiatorEgg = await collectNarration(
      adapter,
      '战役: 子夜四〇四：旧实验楼怪谈\n场景: 四楼走廊',
      '[玩家/角色发言] 陈默: 我对着冰凉的暖气片轻敲三下试试回声。'
    );
    expect(radiatorEgg).toContain('【隐藏彩蛋');

    const owlCookieEgg = await collectNarration(
      adapter,
      '战役: 微光鼠堡：失落的橡果钟\n场景: 钟楼阁楼',
      '[玩家/角色发言] 鼠侠: 我托起一块温热的肉桂脆饼分享给猫头鹰领主！'
    );
    expect(owlCookieEgg).toContain('【隐藏彩蛋');
    expect(owlCookieEgg).toMatch(/猫头鹰|银色绒羽|点心/);

    const catEgg = await collectNarration(
      adapter,
      '战役: 青瓷雨夜：古镇当铺的第七口箱\n场景: 青石烟雨码头',
      '[玩家/角色发言] 顾长风: 我停下脚步轻轻摸猫喂猫。'
    );
    expect(catEgg).toContain('【隐藏彩蛋');
    expect(catEgg).toMatch(/黑猫|幸运铜币/);
  });

  it('preserves playtest-sim faceMatch quality across all newly enriched themes', async () => {
    const worlds = [
      '战役: 青瓷雨夜：古镇当铺的第七口箱\n场景: 永安当铺大堂',
      '战役: 云海方舟：风蚀浮空城遗迹\n场景: 风车悬桥集市',
      '战役: 雾港末班车：失踪的第七节车厢\n场景: 餐车',
      '战役: 星坠学院：失控的秘法钟楼\n场景: 观星长廊'
    ];

    for (const sys of worlds) {
      const succ = await collectNarration(adapter, sys, '[规则检定结果] 检定「侦查」结果=成功 等级=regular');
      expect(succ).toMatch(/发现|看穿|成功|线索|端倪|稳住/);

      const crit = await collectNarration(adapter, sys, '[规则检定结果] 检定「侦查」结果=成功 等级=critical');
      expect(crit).toMatch(/大成功|惊艳|先机|完美|暴击|电光石火|准得/);

      const fail = await collectNarration(adapter, sys, '[规则检定结果] 检定「侦查」结果=失败 等级=failure');
      expect(fail).toMatch(/没能|未能|一无所获|落空|受阻|失败/);

      const fumble = await collectNarration(adapter, sys, '[规则检定结果] 检定「侦查」结果=失败 等级=fumble');
      expect(fumble).toMatch(/大失败|踩滑|踢翻|碎|惊动|闪避不及|失控/);
    }
  });

  it('routes solo camp, random encounter, mini-game and easter-egg prompts cleanly to SPEAK in proposeIntent', async () => {
    const prompts = [
      '【篝火幕间】在营地烤火，和搭档闲聊往事。',
      '【突发奇遇 · 场景突变】顺着眼前的奇遇展开探索！',
      '【搭档合击】和同伴互相打掩护推进！',
      '我用密文转轮破译了隐藏暗语！',
      '寻找隐藏彩蛋《零号羊皮卷》'
    ];
    for (const text of prompts) {
      const proposal = await adapter.proposeIntent({
        messages: [],
        actorId: 'inv_1',
        availableSkills: ['侦查', '聆听', '说服'],
        userInput: text,
        temperature: 0.4,
        maxTokens: 200
      });
      expect(proposal.actionType).toBe('SPEAK');
    }
  });

  it('enforces strict Fog-of-War zero secret leaks during solo banter, encounters, co-op combo & easter-egg turns', async () => {
    const { app, repo } = await createServerApp({
      dbPath: ':memory:',
      rng: new FixedDiceSource({ d100Results: [24, 35, 42], notationTotals: [14, 15] })
    });
    try {
      const launchRes = await app.inject({
        method: 'POST',
        url: '/api/modules/mod_celadon_pawnshop/launch',
        payload: { mode: 'ai_gm', playStyle: 'classic' }
      });
      expect(launchRes.statusCode, launchRes.body).toBe(200);
      const campaignId = launchRes.json().campaign.id as string;
      const branchId = launchRes.json().campaign.activeBranchId as string;
      const room = repo.getCampaignRoom(campaignId);

      const joinRes = await app.inject({
        method: 'POST',
        url: '/api/rooms/join',
        payload: { roomCode: room.roomCode, playerName: '独行客' }
      });
      expect(joinRes.statusCode, joinRes.body).toBe(200);
      const guestToken = joinRes.json().token as string;

      const inputs = [
        '【篝火幕间】我们在青石烟雨码头歇口气，和搭档闲聊古镇旧事。',
        '【突发奇遇 · 民俗异象】顺着突如其来的红纸船奇遇细看四周！',
        '【搭档合击】与同伴一拍合击互相打掩护！',
        '我拨响七三九算盘暗语，寻找隐藏彩蛋《零号羊皮卷》！'
      ];

      for (const input of inputs) {
        const turnRes = await app.inject({
          method: 'POST',
          url: `/api/campaigns/${campaignId}/turns`,
          headers: { 'x-seat-token': guestToken },
          payload: {
            branchId,
            expectedRevisionId: repo.getBranch(branchId)!.headRevisionId,
            input
          }
        });
        expect(turnRes.statusCode, turnRes.body).toBe(200);
        // Zero GM secrets leaked in narration or response payload!
        expect(turnRes.body).not.toContain('SECRET_CP_');
        expect(turnRes.body).not.toContain('clk_cp_seven_boxes');
        expect(turnRes.body).not.toContain('青瓷覆莲归北位');
        expect(turnRes.body).not.toContain('【GM秘密】');
      }

      const guestState = await app.inject({
        method: 'GET',
        url: `/api/campaigns/${campaignId}/state?audience=player`,
        headers: { 'x-seat-token': guestToken }
      });
      expect(guestState.statusCode).toBe(200);
      expect(guestState.body).not.toContain('SECRET_CP_');
      expect(guestState.body).not.toContain('clk_cp_seven_boxes');
      expect(guestState.body).not.toContain('青瓷覆莲归北位');
      expect(guestState.body).not.toContain('【GM秘密】');

      const timeline = guestState.json().timeline as Array<{ activeNarration?: { content?: string } }>;
      const allNarration = timeline.map((t) => t.activeNarration?.content ?? '').join('\n');
      expect(allNarration).toContain('【突发奇遇');
      expect(allNarration).toContain('【隐藏彩蛋');
    } finally {
      await app.close();
    }
  });
});
