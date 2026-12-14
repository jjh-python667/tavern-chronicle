import { useId, useState, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { generateClientId } from '../api/client';
import type { ModulePack } from '../types/api';

type Location = ModulePack['locations'][number];
type Clue = ModulePack['clues'][number];
type Check = NonNullable<Clue['check']>;
type Section = 'basic' | 'locations' | 'clues' | 'clocks' | 'npcTracks' | 'loreEntries' | 'destinyEvents' | 'deductions';
type Option = { value: string; label: string };

const NPC_ATTITUDES = [
  { value: 'hostile', label: '敌对' }, { value: 'wary', label: '警惕' },
  { value: 'neutral', label: '中立' }, { value: 'friendly', label: '友善' },
  { value: 'trusted', label: '信任' }
] as const;
const SECTIONS = [
  ['basic', '基本信息'], ['locations', '地点'], ['clues', '线索'],
  ['clocks', '时钟'], ['npcTracks', 'NPC'], ['loreEntries', '世界书'], ['destinyEvents', '命运'], ['deductions', '推理']
] as const;
const fieldClass = 'min-w-0 w-full rounded-md border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-2 text-xs text-[var(--text-main)]';
const fieldGrid = 'grid grid-cols-1 gap-3 sm:grid-cols-2';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1.5 text-[var(--text-muted)]">{label}{children}</label>;
}

function TextField({ label, value, onChange, multiline = false }: {
  label: string; value: string; onChange: (value: string) => void; multiline?: boolean;
}) {
  return <Field label={label}>{multiline
    ? <textarea rows={2} value={value} onChange={(e) => onChange(e.target.value)} className={`${fieldClass} resize-y`} />
    : <input value={value} onChange={(e) => onChange(e.target.value)} className={fieldClass} />}
  </Field>;
}

function NumberField({ label, value, min, max, onChange }: {
  label: string; value: number; min?: number; max?: number; onChange: (value: number) => void;
}) {
  return <Field label={label}>
    <input type="number" min={min} max={max} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} className={fieldClass} />
  </Field>;
}

function ListField({ label, value, onChange }: { label: string; value: string[]; onChange: (value: string[]) => void }) {
  const [input, setInput] = useState<string | null>(null);
  return <Field label={`${label}（逗号分隔）`}>
    <input value={input ?? value.join('，')} onBlur={() => setInput(null)} onChange={(e) => {
      setInput(e.target.value);
      onChange(e.target.value.split(/[,，]+/).map((item) => item.trim()).filter(Boolean));
    }} className={fieldClass} />
  </Field>;
}

function SelectField({ label, value, options, emptyLabel, onChange }: {
  label: string; value: string; options: readonly Option[]; emptyLabel?: string; onChange: (value: string) => void;
}) {
  return <Field label={label}>
    <select value={value} onChange={(e) => onChange(e.target.value)} className={fieldClass}>
      {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
      {value && !options.some((option) => option.value === value) && <option value={value}>未找到对应条目</option>}
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </Field>;
}

function References({ label, values, options, onChange }: {
  label: string; values: string[]; options: Option[]; onChange: (values: string[]) => void;
}) {
  const selected = values.map((id) => options.find((option) => option.value === id) ?? { value: id, label: '未找到对应条目' });
  return <div className="min-w-0 space-y-2">
    <SelectField label={label} value="" emptyLabel="选择要加入的条目" options={options.filter((option) => !values.includes(option.value))}
      onChange={(id) => { if (id) onChange([...values, id]); }} />
    {selected.length > 0 && <ul className="flex flex-wrap gap-1.5">
      {selected.map((option) => <li key={option.value} className="min-w-0 max-w-full">
        <button type="button" onClick={() => onChange(values.filter((id) => id !== option.value))}
          aria-label={`移除${label}「${option.label}」`}
          className="flex max-w-full items-center gap-1 rounded-md border border-[var(--border)] px-2 py-1 text-[var(--text-muted)] hover:text-[var(--danger)]">
          {option.label}<span aria-hidden="true">×</span>
        </button>
      </li>)}
    </ul>}
  </div>;
}

function EditorGroup({ title, itemLabel, onAdd, children }: {
  title: string; itemLabel: string; onAdd: () => void; children: ReactNode;
}) {
  return <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <button type="button" onClick={onAdd} className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] px-2.5 py-1.5 text-[var(--accent)] hover:border-[var(--accent)]">
        <Plus className="size-3.5" />添加{itemLabel}
      </button>
    </div>
    {children}
  </div>;
}

function Entry({ title, onRemove, children }: { title: string; onRemove: () => void; children: ReactNode }) {
  return <section className="min-w-0 space-y-3 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-3">
    <div className="flex items-start justify-between gap-2">
      <h4 className="min-w-0 font-semibold leading-6">{title}</h4>
      <button type="button" onClick={onRemove} aria-label={`删除${title}`} title="删除"
        className="grid size-7 shrink-0 place-items-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-panel)] hover:text-[var(--danger)]">
        <Trash2 className="size-3.5" />
      </button>
    </div>
    {children}
  </section>;
}

function withoutLocation(draft: ModulePack, removed: Location): ModulePack {
  const locations = draft.locations.filter((row) => row.id !== removed.id).map((row) => ({
    ...row, connectedTo: row.connectedTo?.filter((id) => id !== removed.id)
  }));
  return {
    ...draft,
    locations,
    scene: draft.scene.location === removed.name ? { ...draft.scene, location: locations[0]?.name ?? '' } : draft.scene,
    clues: draft.clues.map((clue) => clue.check ? { ...clue, check: {
      ...clue.check,
      locationId: clue.check.locationId === removed.id ? undefined : clue.check.locationId,
      revealsLocationId: clue.check.revealsLocationId === removed.id ? undefined : clue.check.revealsLocationId
    } } : clue),
    npcTracks: draft.npcTracks.map((npc) => npc.locationId === removed.id ? { ...npc, locationId: undefined } : npc)
  };
}

function withoutClue(draft: ModulePack, removedId: string): ModulePack {
  return {
    ...draft,
    clues: draft.clues.filter((clue) => clue.id !== removedId).map((clue) => clue.check ? { ...clue, check: {
      ...clue.check,
      requires: clue.check.requires === removedId ? undefined : clue.check.requires,
      requiresAll: clue.check.requiresAll?.filter((id) => id !== removedId),
      requiresAny: clue.check.requiresAny?.filter((id) => id !== removedId)
    } } : clue),
    locations: draft.locations.map((location) => location.lockedByClueId === removedId ? { ...location, lockedByClueId: undefined } : location),
    loreEntries: draft.loreEntries.map((entry) => entry.unlockClueId === removedId ? { ...entry, unlockClueId: null } : entry)
  };
}

export function ModuleEditor({ draft, onChange }: { draft: ModulePack; onChange: (draft: ModulePack) => void }) {
  const [section, setSection] = useState<Section>('basic');
  const sceneLocations = useId();
  const locations = draft.locations.map(({ id, name }) => ({ value: id, label: name }));
  const clues = draft.clues.map(({ id, title }) => ({ value: id, label: title }));
  const clocks = draft.clocks.map(({ id, title }) => ({ value: id, label: title }));

  return <div className="space-y-4">
    <nav aria-label="模组编辑内容" className="flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3">
      {SECTIONS.map(([value, label]) => <button type="button" key={value} onClick={() => setSection(value)} aria-pressed={section === value}
        className="rounded-md px-2.5 py-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:font-semibold aria-pressed:text-[var(--accent)]">
        {label}{value !== 'basic' && <span className="ml-1 tabular-nums">{(draft[value] ?? []).length}</span>}
      </button>)}
    </nav>

    {section === 'basic' && <div className="space-y-3">
      <div className={fieldGrid}>
        <TextField label="模组标题" value={draft.title} onChange={(title) => onChange({ ...draft, title })} />
        <TextField label="副标题" value={draft.subtitle} onChange={(subtitle) => onChange({ ...draft, subtitle })} />
        <SelectField label="规则系统" value={draft.rulesetPackId}
          options={[{ value: 'coc7e-subset', label: 'CoC 7e' }, { value: 'dnd5e-subset', label: 'D&D 5e' }]}
          onChange={(value) => onChange({ ...draft, rulesetPackId: value as ModulePack['rulesetPackId'] })} />
        <SelectField label="默认主持方式" value={draft.defaultMode}
          options={[{ value: 'ai_gm', label: 'AI 主持' }, { value: 'human_gm', label: '真人 KP' }]}
          onChange={(value) => onChange({ ...draft, defaultMode: value as ModulePack['defaultMode'] })} />
        <TextField label="建议人数" value={draft.recommendedPlayers} onChange={(recommendedPlayers) => onChange({ ...draft, recommendedPlayers })} />
        <TextField label="预计时长" value={draft.estimatedDuration} onChange={(estimatedDuration) => onChange({ ...draft, estimatedDuration })} />
        <Field label="开场地点">
          <input list={sceneLocations} value={draft.scene.location} className={fieldClass}
            onChange={(e) => onChange({ ...draft, scene: { ...draft.scene, location: e.target.value } })} />
          <datalist id={sceneLocations}>{locations.map(({ value, label }) => <option value={label} key={value} />)}</datalist>
        </Field>
        <TextField label="开场时间" value={draft.scene.time} onChange={(time) => onChange({ ...draft, scene: { ...draft.scene, time } })} />
        <TextField label="场景氛围" value={draft.scene.tension} onChange={(tension) => onChange({ ...draft, scene: { ...draft.scene, tension } })} />
        <ListField label="标签" value={draft.tags} onChange={(tags) => onChange({ ...draft, tags })} />
      </div>
      <TextField label="剧本简介" multiline value={draft.synopsis} onChange={(synopsis) => onChange({ ...draft, synopsis })} />
      <TextField label="开场白" multiline value={draft.openingNarration} onChange={(openingNarration) =>
        onChange({ ...draft, openingNarration, characterCard: { ...draft.characterCard, firstMes: openingNarration } })} />
    </div>}

    {section === 'locations' && <EditorGroup title="地点与连通路线" itemLabel="地点" onAdd={() => onChange({ ...draft, locations: [
      ...draft.locations, { id: generateClientId('loc'), name: '新地点', publicDescription: '', gmNotes: '' }
    ] })}>
      {draft.locations.map((location) => {
        const update = (patch: Partial<Location>) => onChange({ ...draft,
          locations: draft.locations.map((row) => row.id === location.id ? { ...row, ...patch } : row),
          scene: patch.name !== undefined && draft.scene.location === location.name ? { ...draft.scene, location: patch.name } : draft.scene
        });
        return <Entry key={location.id} title={location.name || '地点'} onRemove={() => onChange(withoutLocation(draft, location))}>
          <div className={fieldGrid}>
            <TextField label="地点名称" value={location.name} onChange={(name) => update({ name })} />
            <ListField label="地点别名" value={location.aliases ?? []} onChange={(aliases) => update({ aliases })} />
            <SelectField label="解锁所需线索" value={location.lockedByClueId ?? ''} options={clues} emptyLabel="无需线索"
              onChange={(id) => update({ lockedByClueId: id || undefined })} />
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={location.connectedTo !== undefined}
              onChange={(e) => update({ connectedTo: e.target.checked ? [] : undefined })} />
            仅允许沿指定路线前往其他地点
          </label>
          {location.connectedTo !== undefined && <References label="可前往地点" values={location.connectedTo}
            options={locations.filter(({ value }) => value !== location.id)} onChange={(connectedTo) => update({ connectedTo })} />}
          <TextField label="公开描述" multiline value={location.publicDescription} onChange={(publicDescription) => update({ publicDescription })} />
          <TextField label="场景氛围提示" value={location.tensionHint ?? ''} onChange={(tensionHint) => update({ tensionHint })} />
          <TextField label="KP 备注" multiline value={location.gmNotes} onChange={(gmNotes) => update({ gmNotes })} />
        </Entry>;
      })}
    </EditorGroup>}

    {section === 'clues' && <EditorGroup title="线索与前置条件" itemLabel="线索" onAdd={() => {
      const id = generateClientId('clue');
      onChange({ ...draft, clues: [...draft.clues, { id, title: '新线索', summary: '', triggerCondition: '' }], loreEntries: [
        ...draft.loreEntries, { title: '新线索详情', keys: [], content: '填写线索详情。', visibility: 'gm_secret', unlockClueId: id, priority: 100, enabled: true, constant: false }
      ] });
    }}>
      {draft.clues.map((clue) => {
        const update = (patch: Partial<Clue>) => onChange({ ...draft, clues: draft.clues.map((row) => row.id === clue.id ? { ...row, ...patch } : row) });
        const check = clue.check;
        const updateCheck = (patch: Partial<Check>) => { if (check) update({ check: { ...check, ...patch } }); };
        const prerequisiteOptions = clues.filter(({ value }) => value !== clue.id);
        const linkedLore = draft.loreEntries.some((entry) => entry.unlockClueId === clue.id);
        return <Entry key={clue.id} title={clue.title || '线索'} onRemove={() => onChange(withoutClue(draft, clue.id))}>
          <TextField label="线索标题" value={clue.title} onChange={(title) => update({ title })} />
          <TextField label="揭开后的摘要" multiline value={clue.summary} onChange={(summary) => update({ summary })} />
          <TextField label="触发条件说明" value={clue.triggerCondition} onChange={(triggerCondition) => update({ triggerCondition })} />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={Boolean(check)} onChange={(e) => update({ check: e.target.checked
              ? { keywords: [], skills: [], difficulty: 'regular' } : undefined })} />
            需要检定
          </label>
          {check && <div className={`${fieldGrid} rounded-md border border-[var(--border)] p-2.5`}>
            <ListField label="目标关键词" value={check.keywords} onChange={(keywords) => updateCheck({ keywords })} />
            <ListField label="检定技能" value={check.skills} onChange={(skills) => updateCheck({ skills })} />
            <ListField label="行动词（可选）" value={check.verbs ?? []} onChange={(verbs) => updateCheck({ verbs: verbs.length ? verbs : undefined })} />
            <SelectField label="最低难度" value={check.difficulty} options={[
              { value: 'regular', label: '常规' }, { value: 'hard', label: '困难' }, { value: 'extreme', label: '极难' }
            ]} onChange={(value) => updateCheck({ difficulty: value as Check['difficulty'] })} />
            <SelectField label="限定地点" value={check.locationId ?? ''} options={locations} emptyLabel="不限地点"
              onChange={(id) => updateCheck({ locationId: id || undefined })} />
            <SelectField label="成功后转场" value={check.revealsLocationId ?? ''} options={locations} emptyLabel="留在原地"
              onChange={(id) => updateCheck({ revealsLocationId: id || undefined })} />
            <References label="前置线索（全部满足）" values={[...new Set([...(check.requires ? [check.requires] : []), ...(check.requiresAll ?? [])])]}
              options={prerequisiteOptions} onChange={(ids) => updateCheck({ requires: undefined, requiresAll: ids.length ? ids : undefined })} />
            <References label="前置线索（满足任一）" values={check.requiresAny ?? []} options={prerequisiteOptions}
              onChange={(ids) => updateCheck({ requiresAny: ids.length ? ids : undefined })} />
            <SelectField label="成功后调整时钟" value={check.clockDelta?.clockId ?? ''} options={clocks} emptyLabel="不调整"
              onChange={(clockId) => updateCheck({ clockDelta: clockId ? { clockId, delta: check.clockDelta?.delta ?? 1 } : undefined })} />
            {check.clockDelta && <NumberField label="时钟变化量" value={check.clockDelta.delta} min={-12} max={12}
              onChange={(delta) => { if (check.clockDelta) updateCheck({ clockDelta: { ...check.clockDelta, delta } }); }} />}
            {draft.rulesetPackId === 'coc7e-subset' && <SelectField label="理智检定失败损失" value={check.sanFailureLoss ?? ''} emptyLabel="默认"
              options={['1d3', '1d4', '1d6'].map((value) => ({ value, label: value }))}
              onChange={(value) => updateCheck({ sanFailureLoss: (value || undefined) as Check['sanFailureLoss'] })} />}
          </div>}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <button type="button" onClick={() => setSection('loreEntries')} className="rounded text-[var(--accent)] hover:underline">
              {linkedLore ? '编辑关联世界书' : '去世界书关联线索'}
            </button>
            {!check && <span className="text-[var(--text-muted)]">无检定线索由世界书关键词触发。</span>}
          </div>
        </Entry>;
      })}
    </EditorGroup>}

    {section === 'clocks' && <EditorGroup title="剧情进度时钟" itemLabel="时钟" onAdd={() => onChange({ ...draft, clocks: [
      ...draft.clocks, { id: generateClientId('clock'), title: '新时钟', current: 0, max: 6, visibility: 'public' }
    ] })}>
      {draft.clocks.map((clock) => {
        const update = (patch: Partial<typeof clock>) => onChange({ ...draft, clocks: draft.clocks.map((row) => row.id === clock.id ? { ...row, ...patch } : row) });
        return <Entry key={clock.id} title={clock.title || '时钟'} onRemove={() => onChange({ ...draft,
          clocks: draft.clocks.filter((row) => row.id !== clock.id),
          clues: draft.clues.map((clue) => clue.check?.clockDelta?.clockId === clock.id ? { ...clue, check: { ...clue.check, clockDelta: undefined } } : clue)
        })}>
          <div className={fieldGrid}>
            <TextField label="时钟名称" value={clock.title} onChange={(title) => update({ title })} />
            <SelectField label="可见范围" value={clock.visibility} options={[{ value: 'public', label: '公开' }, { value: 'gm_only', label: '仅 KP' }]}
              onChange={(value) => update({ visibility: value as typeof clock.visibility })} />
            <NumberField label="初始进度" value={clock.current} min={0} max={clock.max} onChange={(current) => update({ current })} />
            <NumberField label="总刻度" value={clock.max} min={1} max={24} onChange={(max) => update({ max, current: Math.min(clock.current, max) })} />
          </div>
          <TextField label="完成备注" multiline value={clock.onCompleteNote ?? ''} onChange={(onCompleteNote) => update({ onCompleteNote })} />
        </Entry>;
      })}
    </EditorGroup>}

    {section === 'npcTracks' && <EditorGroup title="NPC 与关系" itemLabel="NPC" onAdd={() => onChange({ ...draft, npcTracks: [
      ...draft.npcTracks, { id: generateClientId('npc'), name: '新 NPC', attitude: 'neutral', publicSummary: '', gmAgenda: '' }
    ] })}>
      {draft.npcTracks.map((npc) => {
        const update = (patch: Partial<typeof npc>) => onChange({ ...draft, npcTracks: draft.npcTracks.map((row) => row.id === npc.id ? { ...row, ...patch } : row) });
        return <Entry key={npc.id} title={npc.name || 'NPC'} onRemove={() => onChange({ ...draft, npcTracks: draft.npcTracks.filter((row) => row.id !== npc.id) })}>
          <TextField label="NPC 姓名" value={npc.name} onChange={(name) => update({ name })} />
          <div className={fieldGrid}>
            <SelectField label="初始态度" value={npc.attitude} options={NPC_ATTITUDES} onChange={(value) => update({ attitude: value as typeof npc.attitude })} />
            <SelectField label="所在地点" value={npc.locationId ?? ''} options={locations} emptyLabel="未指定" onChange={(id) => update({ locationId: id || undefined })} />
          </div>
          <TextField label="公开简介" multiline value={npc.publicSummary} onChange={(publicSummary) => update({ publicSummary })} />
          <TextField label="KP 暗线" multiline value={npc.gmAgenda} onChange={(gmAgenda) => update({ gmAgenda })} />
        </Entry>;
      })}
    </EditorGroup>}

    {section === 'loreEntries' && <EditorGroup title="世界书条目" itemLabel="条目" onAdd={() => onChange({ ...draft, loreEntries: [
      ...draft.loreEntries, { title: '新条目', keys: [], content: '', visibility: 'public', priority: 100, enabled: true, constant: false }
    ] })}>
      {draft.loreEntries.map((entry, index) => {
        const update = (patch: Partial<typeof entry>) => onChange({ ...draft, loreEntries: draft.loreEntries.map((row, i) => i === index ? { ...row, ...patch } : row) });
        return <Entry key={index} title={entry.title || '条目'} onRemove={() => onChange({ ...draft, loreEntries: draft.loreEntries.filter((_, i) => i !== index) })}>
          <div className={fieldGrid}>
            <TextField label="条目标题" value={entry.title} onChange={(title) => update({ title })} />
            <SelectField label="可见范围" value={entry.visibility} options={[{ value: 'public', label: '公开' }, { value: 'gm_secret', label: 'KP 秘密' }]}
              onChange={(value) => update(value === 'public' ? { visibility: 'public', unlockClueId: null } : { visibility: 'gm_secret' })} />
            <ListField label="触发关键词" value={entry.keys} onChange={(keys) => update({ keys })} />
            <ListField label="次要关键词" value={entry.secondaryKeys ?? []}
              onChange={(keys) => update({ secondaryKeys: keys.length ? keys : undefined })} />
            {entry.visibility === 'gm_secret' && <SelectField label="解锁所需线索" value={entry.unlockClueId ?? ''} options={clues} emptyLabel="始终保密"
              onChange={(id) => update({ unlockClueId: id || null })} />}
            <NumberField label="优先级" value={entry.priority} onChange={(priority) => update({ priority })} />
          </div>
          <TextField label="正文" multiline value={entry.content} onChange={(content) => update({ content })} />
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={entry.enabled} onChange={(e) => update({ enabled: e.target.checked })} />启用</label>
            <label className="flex items-center gap-1.5"><input type="checkbox" checked={entry.constant} onChange={(e) => update({ constant: e.target.checked })} />常驻上下文</label>
          </div>
        </Entry>;
      })}
    </EditorGroup>}

    {section === 'destinyEvents' && <EditorGroup title="命运事件" itemLabel="事件" onAdd={() => {
      const ruleset = draft.rulesetPackId === 'dnd5e-subset' ? 'dnd5e-subset' : 'coc7e-subset';
      onChange({ ...draft, destinyEvents: [...(draft.destinyEvents ?? []), {
        id: generateClientId('destiny'),
        ruleset,
        kind: 'twist',
        title: '新的命运事件',
        subtitle: '模组事件',
        description: '写下这一幕如何打断桌子。',
        effectHint: '两个选项，各自写明技能、代价和好处。',
        choices: [
          { id: generateClientId('choice'), label: '正面应对', skill: ruleset === 'dnd5e-subset' ? '察觉' : '侦查', odds: ruleset === 'dnd5e-subset' ? 'DC 12' : '≤ 技能', cost: '暴露位置', payoff: '团队势头 +1', successMomentum: 1 },
          { id: generateClientId('choice'), label: '先退半步', skill: ruleset === 'dnd5e-subset' ? '隐匿' : '潜行', odds: ruleset === 'dnd5e-subset' ? 'DC 12' : '≤ 技能', cost: '错过细节', payoff: '羁绊 +1', successBond: 1 }
        ]
      }] });
    }}>
      {(draft.destinyEvents ?? []).map((card) => {
        const update = (patch: Partial<typeof card>) => onChange({
          ...draft,
          destinyEvents: (draft.destinyEvents ?? []).map((row) => row.id === card.id ? { ...row, ...patch } : row)
        });
        const choices = card.choices ?? [];
        return <Entry key={card.id} title={card.title || '命运事件'} onRemove={() => onChange({
          ...draft,
          destinyEvents: (draft.destinyEvents ?? []).filter((row) => row.id !== card.id)
        })}>
          <div className={fieldGrid}>
            <TextField label="标题" value={card.title} onChange={(title) => update({ title })} />
            <SelectField label="类型" value={card.kind} options={[
              { value: 'boon', label: '眷顾' }, { value: 'twist', label: '转折' },
              { value: 'hazard', label: '险情' }, { value: 'encounter', label: '遭遇' }, { value: 'interlude', label: '插曲' }
            ]} onChange={(value) => update({ kind: value as typeof card.kind })} />
          </div>
          <TextField label="场面" multiline value={card.description} onChange={(description) => update({ description })} />
          {choices.slice(0, 2).map((choice, index) => <div key={choice.id} className={fieldGrid}>
            <TextField label={`选项 ${index + 1}`} value={choice.label} onChange={(label) => update({
              choices: choices.map((row) => row.id === choice.id ? { ...row, label } : row)
            })} />
            <TextField label="技能" value={choice.skill} onChange={(skill) => update({
              choices: choices.map((row) => row.id === choice.id ? { ...row, skill } : row)
            })} />
          </div>)}
        </Entry>;
      })}
    </EditorGroup>}

    {section === 'deductions' && <EditorGroup title="推理组合" itemLabel="推理" onAdd={() => {
      const clueIds = draft.clues.slice(0, 2).map((clue) => clue.id);
      onChange({ ...draft, deductions: [...(draft.deductions ?? []), {
        id: generateClientId('deduction'),
        title: '新的推理',
        requiredClueIds: clueIds.length === 2 ? clueIds : ['clue_a', 'clue_b'],
        summary: '成立之后才能看见的答案。'
      }] });
    }}>
      {(draft.deductions ?? []).map((row) => {
        const update = (patch: Partial<typeof row>) => onChange({
          ...draft,
          deductions: (draft.deductions ?? []).map((item) => item.id === row.id ? { ...item, ...patch } : item)
        });
        return <Entry key={row.id} title={row.title || '推理'} onRemove={() => onChange({
          ...draft,
          deductions: (draft.deductions ?? []).filter((item) => item.id !== row.id)
        })}>
          <TextField label="标题" value={row.title} onChange={(title) => update({ title })} />
          <TextField label="需要的线索 ID，用逗号分开" value={row.requiredClueIds.join(', ')} onChange={(value) => update({
            requiredClueIds: value.split(/[,，]/).map((item) => item.trim()).filter(Boolean).slice(0, 3)
          })} />
          <TextField label="成立后的答案" multiline value={row.summary} onChange={(summary) => update({ summary })} />
        </Entry>;
      })}
    </EditorGroup>}
  </div>;
}
