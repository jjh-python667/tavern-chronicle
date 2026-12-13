import { useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, Swords, WandSparkles } from 'lucide-react';
import type { InvestigatorState } from '../types/api';
import { COC_DEFENSE_EXPLAINERS } from '../utils/beginnerGuide';

export interface QuickAttackPreset {
  seq: number;
  targetActorId?: string;
  attackName?: string;
  damage?: string;
  skillName?: string;
}

interface Props {
  actor: InvestigatorState;
  targets: InvestigatorState[];
  isDnd: boolean;
  busy: boolean;
  beginnerMode?: boolean;
  attackPreset?: QuickAttackPreset | null;
  act: (action: string, payload?: Record<string, unknown>) => Promise<boolean>;
}

export function QuickActions({ actor, targets, isDnd, busy, beginnerMode = false, attackPreset, act }: Props) {
  const [mode, setMode] = useState<'attack' | 'cast' | null>(null);
  const [defense, setDefense] = useState('dodge');
  const [targetId, setTargetId] = useState('');
  const [level, setLevel] = useState('0');
  const [attackNameDraft, setAttackNameDraft] = useState('');
  const [damageDraft, setDamageDraft] = useState('');

  // Prefer enemies first in target list
  const orderedTargets = [...targets].sort((a, b) => Number(Boolean(b.isEnemy)) - Number(Boolean(a.isEnemy)));
  const firstAliveEnemy = orderedTargets.find((t) => t.isEnemy && t.hp > 0);
  const target = orderedTargets.find((t) => t.id === targetId);
  const slots = Object.entries(actor.spellSlots ?? {});
  const skills = Object.keys(actor.skills);
  const combatSkill = skills.find((name) => /格斗|斗殴|射击|武器/.test(name));
  const casting = mode === 'cast';
  const depleted = level !== '0' && !actor.spellSlots?.[level]?.current;

  useEffect(() => {
    if (!attackPreset) return;
    setMode('attack');
    if (attackPreset.targetActorId) {
      setTargetId(attackPreset.targetActorId);
    } else if (firstAliveEnemy && !targetId) {
      setTargetId(firstAliveEnemy.id);
    }
    if (attackPreset.attackName) setAttackNameDraft(attackPreset.attackName);
    if (attackPreset.damage) setDamageDraft(attackPreset.damage);
  }, [attackPreset?.seq]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? '').trim();
    if (casting) {
      await act('CAST_SPELL', {
        spellName: value('spell'), slotLevel: Number(level), concentration: fields.has('concentration')
      });
      return;
    }
    const attack = {
      ...(target ? { targetActorId: target.id } : { targetName: value('name') }),
      damageNotation: value('damage')
    };
    if (isDnd) {
      await act('RESOLVE_DND_ATTACK', {
        ...attack, attackName: value('attack'), attackBonus: Number(value('bonus')),
        ...(!target && { targetAc: Number(value('ac')) }),
        advantage: value('roll') === 'adv', disadvantage: value('roll') === 'dis'
      });
    } else {
      await act('RESOLVE_COC_COMBAT', {
        ...attack, attackSkill: value('attack'), defenseMode: defense,
        defenseSkill: defense === 'fight_back' ? '格斗' : '闪避',
        ...(defense === 'fight_back' && { counterDamageNotation: value('counter') }),
        ...(!target && defense !== 'none' && { defenseSkillValue: Number(value('defenseValue')) })
      });
    }
  }

  return <div className="sheet-actions" onKeyDown={event => {
    if (event.key === 'Escape' && mode) {
      event.stopPropagation();
      setMode(null);
    }
  }}>
    {isDnd && slots.length > 0 && <div className="slot-list">
      <span>法术位</span>
      {slots.map(([lv, pool]) => (
        <button key={lv} type="button" title={lv + ' 环 · 选择法术'} disabled={busy || !pool.current || actor.hp === 0}
          onClick={() => { setLevel(lv); setMode('cast'); }}>
          {lv} 环
          <span className="slot-dots" aria-hidden="true">
            {Array.from({ length: Math.min(10, pool.max) }, (_, i) => <i key={i} data-filled={i < pool.current} />)}
          </span>
          <span className="font-mono">{pool.current}/{pool.max}</span>
        </button>
      ))}
    </div>}
    <div className="sheet-buttons">
      <button type="button" aria-expanded={mode === 'attack'} onClick={() => {
        if (mode !== 'attack' && !targetId && firstAliveEnemy) setTargetId(firstAliveEnemy.id);
        setMode(mode === 'attack' ? null : 'attack');
      }}>
        <Swords size={14} />快捷攻击<ChevronDown size={13} />
      </button>
      {isDnd && <button type="button" aria-expanded={casting} onClick={() => setMode(casting ? null : 'cast')}>
        <WandSparkles size={14} />施法<ChevronDown size={13} />
      </button>}
    </div>
    {mode && <form key={`${mode}_${attackPreset?.seq ?? 0}`} className="quick-action-form" onSubmit={submit}>
      {casting ? <>
        <label className="col-span-2">法术名称<input name="spell" required pattern=".*\S.*" maxLength={80} placeholder="输入法术名" /></label>
        <label>环阶<select value={level} onChange={e => setLevel(e.target.value)}>
          <option value="0">戏法</option>
          {slots.map(([lv, pool]) => <option key={lv} value={lv} disabled={!pool.current}>{lv} 环 · 余 {pool.current}</option>)}
        </select></label>
        <label className="flex items-center gap-1 self-end h-7"><input type="checkbox" name="concentration" />维持专注</label>
      </> : <>
        <label className={target ? 'col-span-2' : ''}>目标<select value={target?.id ?? ''} onChange={e => setTargetId(e.target.value)}>
          <option value="">场外目标</option>
          {orderedTargets.map(t => (
            <option key={t.id} value={t.id}>
              {t.isEnemy ? `[敌] ${t.name} (HP ${t.hp}/${t.maxHp}${t.ac ? ` AC${t.ac}` : ''})` : t.name}
            </option>
          ))}
        </select></label>
        {!target && <label>名称<input name="name" defaultValue="敌对目标" required pattern=".*\S.*" maxLength={64} /></label>}
        {isDnd ? <>
          <label>攻击名称<input name="attack" defaultValue={attackNameDraft || '武器攻击'} maxLength={64} required pattern=".*\S.*" /></label>
          <label>命中加值<input name="bonus" type="number" min="-10" max="30" required defaultValue={String(actor.skills['近战攻击'] ?? actor.skills['远程攻击'] ?? 4)} /></label>
          <label>掷骰<select name="roll"><option>平骰</option><option value="adv">优势</option><option value="dis">劣势</option></select></label>
          {!target && <label>目标 AC<input name="ac" type="number" min="1" max="40" defaultValue="12" required /></label>}
        </> : <>
          <label>攻击技能<select name="attack" defaultValue={(attackPreset?.skillName && skills.includes(attackPreset.skillName) ? attackPreset.skillName : combatSkill) ?? ''} required>
            <option value="" disabled>选择技能</option>
            {skills.map(skill => <option key={skill} value={skill}>{skill} · {actor.skills[skill]}</option>)}
          </select></label>
          <label>对方应对<select value={defense} onChange={e => setDefense(e.target.value)}>
            <option value="dodge">闪避</option><option value="fight_back">反击</option><option value="none">无防御</option>
          </select></label>
          {!target && defense !== 'none' && <label>防御技能值<input key={defense} name="defenseValue" type="number" min="1" max="99"
            defaultValue={defense === 'dodge' ? 35 : 40} required /></label>}
        </>}
        <label>伤害骰<input name="damage" required defaultValue={damageDraft || (isDnd ? '1d8+2' : '1d3')} /></label>
        {!isDnd && defense === 'fight_back' && <label>反击伤害骰<input name="counter" required defaultValue="1d3" /></label>}
      </>}
      <button type="submit" disabled={busy || (casting && (depleted || actor.hp === 0))}>
        {casting ? '施放法术' : isDnd ? '发起攻击' : '发起对抗'}
      </button>
      {beginnerMode && (
        <div className="col-span-2 rounded-md border border-[var(--border)] bg-[var(--bg-panel)] px-2 py-1.5 text-[10px] leading-relaxed text-[var(--text-muted)]">
          {casting
            ? level === '0'
              ? '戏法不消耗法术位，可无限施放；勾选「维持专注」后同时只能保持 1 个专注法术，受伤须过体质豁免否则中断。'
              : `消耗 1 个 ${level} 环法术位（长休后回满）；勾选「维持专注」后受伤须通过体质豁免，否则法术中断。`
            : isDnd
              ? '机制：掷 1d20 + 命中加值 ≥ 目标 AC 即命中（骰出 20 暴击伤害骰翻倍）。优势掷 2 颗取高，劣势取低。'
              : COC_DEFENSE_EXPLAINERS[defense] ?? COC_DEFENSE_EXPLAINERS.dodge}
        </div>
      )}
    </form>}
  </div>;
}
