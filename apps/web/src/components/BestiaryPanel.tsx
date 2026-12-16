import { Plate } from './Plate';
import { createEnemyFromTemplate, listBestiaryByRuleset } from '@tavern/core/browser';
import type { BestiaryTemplate, InvestigatorState } from '../types/api';

export default function BestiaryPanel({
  rulesetPackId,
  customBestiary,
  enemies,
  isStreaming,
  onSpawnEnemy
}: {
  rulesetPackId: string;
  customBestiary: BestiaryTemplate[];
  enemies: InvestigatorState[];
  isStreaming: boolean;
  onSpawnEnemy: (monster: InvestigatorState) => Promise<void>;
}) {
  const builtinBestiary = listBestiaryByRuleset(rulesetPackId);
  const importedBestiary = customBestiary.filter((t) => t.rulesetPackId === rulesetPackId);
  const bestiary: BestiaryTemplate[] = [...importedBestiary, ...builtinBestiary];

  const handleSpawn = async (tpl: BestiaryTemplate) => {
    if (isStreaming) return;
    const sameCount = enemies.filter((e) => e.id.includes(tpl.id)).length;
    const uniqueId = `enemy_${tpl.id}_${Date.now().toString(36).slice(-4)}`;
    const monster: InvestigatorState =
      createEnemyFromTemplate(tpl.id, String(sameCount + 1), uniqueId) ?? {
        id: uniqueId,
        name: sameCount > 0 ? `${tpl.name} #${sameCount + 1}` : tpl.name,
        occupation: `敌对单位 · ${tpl.threat}`,
        hp: tpl.hp,
        maxHp: tpl.hp,
        san: 30,
        maxSan: 30,
        luck: 30,
        mp: 6,
        maxMp: 6,
        ...(tpl.ac !== undefined ? { ac: tpl.ac } : {}),
        isEnemy: true,
        defaultAttack: { ...tpl.defaultAttack },
        attributes: { ...tpl.attributes },
        skills: { ...tpl.skills },
        inventory: [],
        conditions: [],
        notes: tpl.summary
      };
    await onSpawnEnemy(monster);
  };

  return (
    <div className="space-y-1.5 pt-1.5 border-t border-[var(--border)]">
      <div className="text-[10px] text-[var(--text-muted)]">
        点选一键生成真实敌人入场（攻击将自动扣除敌方血量）：
      </div>
      {bestiary.map((tpl) => (
        <div
          key={tpl.id}
          className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] p-2 flex items-center justify-between gap-2"
        >
          <div className="min-w-0">
            <div className="font-semibold text-[11px] flex items-center gap-1.5">
              <Plate standee inspect family="bestiary" name={tpl.id} className="size-10 rounded-full"/>
              <span>{tpl.name}</span>
              <span className="px-1 rounded text-[10px]" style={{color: tpl.threat === '低危' ? 'var(--success)' : tpl.threat === '中危' ? 'var(--accent)' : 'var(--danger)'}}>
                {tpl.threat}
              </span>
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                HP {tpl.hp}{tpl.ac ? ` · AC ${tpl.ac}` : ''}
              </span>
            </div>
            <div className="text-[10px] text-[var(--text-muted)] truncate">{tpl.summary}</div>
          </div>
          <button
            type="button"
            disabled={isStreaming}
            onClick={() => void handleSpawn(tpl)}
            className="px-2 py-1 rounded bg-[var(--danger)] text-white text-[10px] font-semibold cursor-pointer disabled:opacity-40 shrink-0"
          >
            + 刷怪
          </button>
        </div>
      ))}
    </div>
  );
}
