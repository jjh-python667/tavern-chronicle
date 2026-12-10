import { describe, expect, it } from 'vitest';
import { parseSlashCommand } from '../src/index.js';

describe('SealDice-compatible Slash Command Parser', () => {
  it('parses /rc and .rc with difficulty and bonus/penalty dice', () => {
    expect(parseSlashCommand('/rc 侦查 困难 +1', 'inv_1')).toEqual({
      kind: 'direct',
      actionType: 'ATTEMPT_CHECK',
      payload: {
        actorId: 'inv_1',
        skillName: '侦查',
        difficulty: 'hard',
        bonusDice: 1,
        penaltyDice: 0,
        pushed: false
      }
    });

    expect(parseSlashCommand('.ra 潜行 极难 -2', 'inv_1')).toEqual({
      kind: 'direct',
      actionType: 'ATTEMPT_CHECK',
      payload: {
        actorId: 'inv_1',
        skillName: '潜行',
        difficulty: 'extreme',
        bonusDice: 0,
        penaltyDice: 2,
        pushed: false
      }
    });
  });

  it('parses /r, /rh, /sc, /hp, /fact, /reveal', () => {
    expect(parseSlashCommand('/rh 1d100 暗骰潜行', 'inv_1')).toEqual({
      kind: 'direct',
      actionType: 'ROLL_DICE',
      payload: { notation: '1d100', label: '暗骰潜行', secret: true }
    });
    expect(parseSlashCommand('/sc 1/1d6 目睹星之彩', 'inv_1')).toEqual({
      kind: 'direct',
      actionType: 'SAN_CHECK',
      payload: { actorId: 'inv_1', successLoss: '1', failureLoss: '1d6', reason: '目睹星之彩' }
    });
    expect(parseSlashCommand('/sc', 'inv_1')).toEqual({
      kind: 'direct',
      actionType: 'SAN_CHECK',
      payload: { actorId: 'inv_1', successLoss: '0', failureLoss: '1d6', reason: '直面不可名状之物' }
    });
    expect(parseSlashCommand('/sc 0/', 'inv_1').kind).toBe('invalid');
    expect(parseSlashCommand('/hp -3 跌落楼梯', 'inv_1')).toEqual({
      kind: 'direct',
      actionType: 'ADJUST_STAT',
      payload: { actorId: 'inv_1', stat: 'hp', delta: -3, reason: '跌落楼梯' }
    });
    expect(parseSlashCommand('/fact 艾琳收下了铜币', 'inv_1')).toEqual({
      kind: 'direct',
      actionType: 'ESTABLISH_FACT',
      payload: { fact: '艾琳收下了铜币' }
    });
    expect(parseSlashCommand('我小心翼翼推开书房木门。', 'inv_1')).toEqual({
      kind: 'natural_language',
      text: '我小心翼翼推开书房木门。'
    });
  });
});
