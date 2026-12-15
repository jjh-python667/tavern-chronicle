import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Dices,
  Image as ImageIcon,
  Search,
  Sparkles,
  UserCheck
} from 'lucide-react';
import type { InvestigatorState } from '../types/api';
import { PORTRAIT_ARTWORK_MANIFEST } from '../utils/artworkManifest';
import { AvatarBadge } from './AvatarBadge';

interface RaceOption {
  id: string;
  name: string;
  en: string;
  speed: string;
  bonusText: string;
  bonuses: Record<string, number>;
  trait: string;
}

interface RoleOption {
  id: string;
  name: string;
  en: string;
  tag: string;
  summary: string;
  occupation: string;
  signatureSkills: string[];
  starterGear: string[];
}

interface BgOption {
  id: string;
  name: string;
  bonusSkill: string;
  note: string;
}

const DND_RACES: RaceOption[] = [
  { id: 'human', name: '人类', en: 'Human', speed: '30尺', bonusText: '全属性 +1', bonuses: { 力量: 1, 敏捷: 1, 体质: 1, 智力: 1, 感知: 1, 魅力: 1 }, trait: '全能适应 · 额外精通' },
  { id: 'high_elf', name: '高等精灵', en: 'High Elf', speed: '30尺', bonusText: '敏+2 智+1', bonuses: { 敏捷: 2, 智力: 1 }, trait: '黑暗视觉 · 戏法微光' },
  { id: 'hill_dwarf', name: '丘陵矮人', en: 'Hill Dwarf', speed: '25尺', bonusText: '体+2 感+1', bonuses: { 体质: 2, 感知: 1 }, trait: '坚韧体魄 · HP上限+1' },
  { id: 'halfling', name: '轻足半身人', en: 'Halfling', speed: '25尺', bonusText: '敏+2 魅+1', bonuses: { 敏捷: 2, 魅力: 1 }, trait: '幸运天眷 · 穿行掩体' },
  { id: 'dragonborn', name: '龙裔', en: 'Dragonborn', speed: '30尺', bonusText: '力+2 魅+1', bonuses: { 力量: 2, 魅力: 1 }, trait: '龙息吐息 · 元素抗性' },
  { id: 'tiefling', name: '提夫林', en: 'Tiefling', speed: '30尺', bonusText: '魅+2 智+1', bonuses: { 魅力: 2, 智力: 1 }, trait: '炼狱抗火 · 诡术奇术' },
  { id: 'half_elf', name: '半精灵', en: 'Half-Elf', speed: '30尺', bonusText: '魅+2 敏+1 感+1', bonuses: { 魅力: 2, 敏捷: 1, 感知: 1 }, trait: '交涉高手 · 魅惑抗性' },
  { id: 'half_orc', name: '半兽人', en: 'Half-Orc', speed: '30尺', bonusText: '力+2 体+1', bonuses: { 力量: 2, 体质: 1 }, trait: '不屈坚忍 · 残暴重击' }
];

const DND_CLASSES: RoleOption[] = [
  { id: 'fighter', name: '战士', en: 'Fighter', tag: '前排护卫', summary: '高血量重甲输出，稳扛战线', occupation: '战士 (Lv.1)', signatureSkills: ['运动', '近战攻击', '察觉'], starterGear: ['精良长剑', '锁子甲', '火把 x3'] },
  { id: 'wizard', name: '法师', en: 'Wizard', tag: '奥术爆发', summary: '奥秘辨识与元素控场，脆皮高回报', occupation: '法师 (Lv.1)', signatureSkills: ['奥秘', '调查', '察觉'], starterGear: ['橡木法杖', '法术书', '治疗药水 (2d4+2)'] },
  { id: 'rogue', name: '游荡者', en: 'Rogue', tag: '潜行开锁', summary: '高敏捷偷袭与侦察机关', occupation: '游荡者 (Lv.1)', signatureSkills: ['隐匿', '调查', '敏捷豁免'], starterGear: ['双持短剑', '盗贼工具', '烟雾弹'] },
  { id: 'cleric', name: '牧师', en: 'Cleric', tag: '治疗神术', summary: '救死扶伤、驱散亡灵与团队支柱', occupation: '牧师 (Lv.1)', signatureSkills: ['医药', '洞悉', '游说'], starterGear: ['晨星锤', '圣徽护符', '治疗药水 (2d4+2)'] },
  { id: 'ranger', name: '游侠', en: 'Ranger', tag: '野外追踪', summary: '荒野先驱与精准远射猎手', occupation: '游侠 (Lv.1)', signatureSkills: ['察觉', '运动', '隐匿'], starterGear: ['长弓与箭袋', '猎刀', '野营绳索'] },
  { id: 'bard', name: '吟游诗人', en: 'Bard', tag: '魅力控场', summary: '嘴炮交涉、激励队友、万金油辅助', occupation: '吟游诗人 (Lv.1)', signatureSkills: ['游说', '魅力欺瞒', '洞悉'], starterGear: ['鲁特琴', '细剑', '治疗药水 (2d4+2)'] }
];

const DND_BACKGROUNDS: BgOption[] = [
  { id: 'soldier', name: '退役士兵', bonusSkill: '运动', note: '军旅纪律与战术直觉' },
  { id: 'sage', name: '学院学者', bonusSkill: '奥秘', note: '熟读古籍与异界考据' },
  { id: 'urchin', name: '街头流浪儿', bonusSkill: '隐匿', note: '熟知暗巷与撬锁门道' },
  { id: 'noble', name: '落魄贵族', bonusSkill: '游说', note: '家族徽记与上流社交圈' }
];

const COC_ROLES: RoleOption[] = [
  { id: 'detective', name: '私家侦探', en: 'Private Eye', tag: '搜证全能', summary: '高侦查与心理学，擅长现场摸排与对质', occupation: '私家侦探', signatureSkills: ['侦查', '心理学', '追踪', '话术'], starterGear: ['手电筒', '随身笔记本', '便携撬锁组'] },
  { id: 'scholar', name: '民俗学者', en: 'Folklorist', tag: '考据破局', summary: '图书馆与历史神秘学拉满，看穿仪式文献', occupation: '民俗学者', signatureSkills: ['图书馆使用', '神秘学', '历史', '心理学'], starterGear: ['古籍抄本', '放大镜', '强光手电'] },
  { id: 'journalist', name: '调查记者', en: 'Journalist', tag: '社交聆听', summary: '话术、魅惑与聆听突出，套话一绝', occupation: '摄影记者', signatureSkills: ['聆听', '话术', '侦查', '心理学'], starterGear: ['旁轴相机', '录音笔记', '应急手电'] },
  { id: 'medic', name: '急诊法医', en: 'Forensic Medic', tag: '急救回春', summary: '急救与医学极高，能从死神手里抢回队友', occupation: '见习法医', signatureSkills: ['急救', '医学', '侦查', '心理学'], starterGear: ['医疗急救包', '无菌纱布', '镇静安神茶'] },
  { id: 'artisan', name: '古籍修复师', en: 'Archivist', tag: '秘文机械', summary: '擅长机关锁具、古老器物与细微观察', occupation: '古籍修复师', signatureSkills: ['图书馆使用', '侦查', '聆听', '神秘学'], starterGear: ['修复工具盒', '丝绸手套', '朱砂墨水'] },
  { id: 'veteran', name: '退伍散打手', en: 'Bodyguard', tag: '保镖扛线', summary: '高体格与格斗闪避，守护文职队友安全', occupation: '退伍老兵', signatureSkills: ['格斗', '闪避', '威吓', '侦查'], starterGear: ['战术手电', '防风打火机', '急救绷带'] }
];

const PERSONALITY_TRAITS = ['冷静理性', '热血护短', '嘴硬心软', '好奇心爆棚', '老练谨慎', '幽默破冰'];
const RANDOM_FIRST = ['沈清', '顾言', '陆遥', '林墨', '周衍', '苏晴', '苏晚', '叶岚', '秦川', '白露'];

async function portraitUrlToTinyDataUrl(src: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(undefined);
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - side) / 2);
        const sy = Math.max(0, (img.height - side) * 0.25);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = src;
  });
}

interface CharacterStudioWizardProps {
  rulesetPackId: string;
  initialName?: string;
  submitLabel: string;
  onNameChange?: (name: string) => void;
  onGenerate: (ruleset: string, name: string, occupation: string) => Promise<InvestigatorState>;
  onComplete: (inv: InvestigatorState) => Promise<void> | void;
  onCancel?: () => void;
}

export function CharacterStudioWizard({
  rulesetPackId,
  initialName = '',
  submitLabel,
  onNameChange,
  onGenerate,
  onComplete,
  onCancel
}: CharacterStudioWizardProps) {
  const isDnd = rulesetPackId === 'dnd5e-subset';
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [search, setSearch] = useState('');
  const [raceId, setRaceId] = useState(DND_RACES[0].id);
  const [bgId, setBgId] = useState(DND_BACKGROUNDS[0].id);
  const [roleId, setRoleId] = useState(isDnd ? DND_CLASSES[0].id : COC_ROLES[0].id);
  const [charName, setCharName] = useState(initialName || '新成员');
  const [baseInv, setBaseInv] = useState<InvestigatorState | null>(null);
  const [boostedSkills, setBoostedSkills] = useState<string[]>([]);
  const [selectedPortraitName, setSelectedPortraitName] = useState<string>('');
  const [portraitDataUrl, setPortraitDataUrl] = useState<string | undefined>(undefined);
  const [trait, setTrait] = useState(PERSONALITY_TRAITS[0]);
  const [busy, setBusy] = useState(false);

  const selectedRace = DND_RACES.find((r) => r.id === raceId) ?? DND_RACES[0];
  const selectedBg = DND_BACKGROUNDS.find((b) => b.id === bgId) ?? DND_BACKGROUNDS[0];
  const roleList = isDnd ? DND_CLASSES : COC_ROLES;
  const selectedRole = roleList.find((r) => r.id === roleId) ?? roleList[0];

  useEffect(() => {
    if (initialName.trim() && initialName.trim() !== charName) {
      setCharName(initialName.trim());
    }
  }, [initialName]);

  const effectiveOccupation = isDnd
    ? `${selectedRace.name}${selectedRole.name} (Lv.1)`
    : selectedRole.occupation;

  const filteredRaces = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return DND_RACES;
    return DND_RACES.filter(
      (r) => r.name.includes(q) || r.en.toLowerCase().includes(q) || r.trait.includes(q) || r.bonusText.includes(q)
    );
  }, [search]);

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roleList;
    return roleList.filter(
      (r) => r.name.includes(q) || r.en.toLowerCase().includes(q) || r.tag.includes(q) || r.summary.includes(q)
    );
  }, [roleList, search]);

  const portraitEntries = useMemo(() => Object.entries(PORTRAIT_ARTWORK_MANIFEST), []);

  const rollStats = async (occ = effectiveOccupation) => {
    setBusy(true);
    try {
      const rolled = await onGenerate(rulesetPackId, charName.trim() || '新角色', occ);
      setBaseInv(rolled);
      setBoostedSkills(selectedRole.signatureSkills.slice(0, 2));
    } finally {
      setBusy(false);
    }
  };

  const applyStandardArray = () => {
    const attrs: Record<string, number> = isDnd
      ? { 力量: 15, 敏捷: 14, 体质: 13, 智力: 12, 感知: 10, 魅力: 8 }
      : { 力量: 55, 体质: 65, 体型: 60, 敏捷: 60, 外貌: 50, 智力: 70, 意志: 60, 教育: 65 };
    const con = attrs.体质;
    const dex = attrs.敏捷;
    const maxHp = isDnd ? 10 + Math.floor((con - 10) / 2) : Math.max(8, Math.floor((con + 60) / 10));
    const maxSan = isDnd ? 0 : 60;
    const base: InvestigatorState = {
      id: `studio_${Date.now().toString(36)}`,
      name: charName.trim() || '新角色',
      occupation: effectiveOccupation,
      hp: maxHp,
      maxHp,
      san: maxSan,
      maxSan,
      mp: isDnd ? 0 : 12,
      maxMp: isDnd ? 0 : 12,
      luck: isDnd ? 10 : 60,
      ...(isDnd
        ? {
            ac: 12 + Math.floor((dex - 10) / 2),
            level: 1,
            spellSlots: { '1': { current: 2, max: 2 } }
          }
        : {}),
      attributes: attrs,
      skills: isDnd
        ? { 察觉: 3, 调查: 3, 隐匿: 4, 运动: 4, 奥秘: 3, 游说: 2, 洞悉: 2, 医药: 2, 敏捷豁免: 4, 近战攻击: 4 }
        : { 侦查: 60, 聆听: 55, 图书馆使用: 60, 心理学: 55, 潜行: 50, 闪避: 45, 话术: 50, 格斗: 50, 急救: 50, 神秘学: 35 },
      inventory: [...selectedRole.starterGear],
      conditions: [],
      notes: ''
    };
    setBaseInv(base);
    setBoostedSkills(selectedRole.signatureSkills.slice(0, 2));
  };

  // Compute finalized investigator applying race bonuses, skill specializations & portrait
  const builtInvestigator: InvestigatorState | null = useMemo(() => {
    if (!baseInv) return null;
    const copy = structuredClone(baseInv);
    copy.name = charName.trim() || '无名冒险者';
    copy.occupation = effectiveOccupation;

    if (isDnd) {
      copy.attributes = { ...(copy.attributes ?? {}) };
      for (const [k, delta] of Object.entries(selectedRace.bonuses)) {
        copy.attributes[k] = Math.min(20, (copy.attributes[k] ?? 10) + delta);
      }
      if (selectedRace.id === 'hill_dwarf') {
        copy.maxHp += 1;
        copy.hp = copy.maxHp;
      }
      const bgBonus = selectedBg.bonusSkill;
      copy.skills[bgBonus] = (copy.skills[bgBonus] ?? 0) + 2;
    }

    for (const sk of boostedSkills) {
      copy.skills[sk] = isDnd ? (copy.skills[sk] ?? 0) + 2 : Math.min(90, (copy.skills[sk] ?? 40) + 10);
    }

    if (selectedRole.starterGear.length > 0) {
      copy.inventory = Array.from(new Set([...copy.inventory, ...selectedRole.starterGear])).slice(0, 10);
    }
    if (portraitDataUrl) {
      copy.avatarDataUrl = portraitDataUrl;
    }
    const extraNote = isDnd
      ? `${selectedRace.name}·${selectedBg.name}｜性格：${trait}`
      : `${selectedRole.name}｜性格：${trait}`;
    copy.notes = copy.notes ? `${extraNote}；${copy.notes}` : extraNote;
    return copy;
  }, [baseInv, charName, effectiveOccupation, isDnd, selectedRace, selectedBg, boostedSkills, selectedRole, portraitDataUrl, trait]);

  const goStep2 = async () => {
    setStep(2);
    if (!baseInv) {
      await rollStats();
    }
  };

  const toggleBoostSkill = (sk: string) => {
    setBoostedSkills((prev) => {
      if (prev.includes(sk)) return prev.filter((x) => x !== sk);
      if (prev.length >= 2) return [prev[1], sk];
      return [...prev, sk];
    });
  };

  const pickPortrait = async (name: string, url: string) => {
    setSelectedPortraitName(name);
    const dataUrl = await portraitUrlToTinyDataUrl(url);
    setPortraitDataUrl(dataUrl);
  };

  return (
    <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-elevated)] p-3.5 space-y-3 text-xs">
      {/* Compact 3-Step Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
        <div className="font-semibold text-[var(--accent)] inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          3 步车卡工坊（{isDnd ? 'D&D 5e' : 'CoC 7e'}）
        </div>
        <div className="flex items-center gap-1 text-[10px] shrink-0">
          {[
            [1, '1. 身份'],
            [2, '2. 数值'],
            [3, '3. 立绘']
          ].map(([num, label]) => (
            <span
              key={num}
              className={`px-2 py-0.5 rounded-full font-medium whitespace-nowrap ${
                step === num
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                  : Number(num) < step
                    ? 'bg-[var(--success)]/15 text-[var(--success)]'
                    : 'bg-[var(--bg-panel)] text-[var(--text-muted)]'
              }`}
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Step 1: Race/Occupation/Background Card Picker */}
      {step === 1 && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="search"
              placeholder={isDnd ? '搜索种族、职业、特质（如 精灵 / 法师 / 幸运）…' : '搜索职业或擅长技能（如 侦探 / 急救 / 神秘学）…'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-input)] pl-8 pr-3 py-1.5 text-xs"
            />
          </div>

          {isDnd && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">选择奇幻种族 ({filteredRaces.length})</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
                {filteredRaces.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRaceId(r.id)}
                    className={`text-left rounded-lg border p-2 transition-colors cursor-pointer ${
                      raceId === r.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="font-semibold text-[var(--text-main)] truncate">{r.name}</div>
                    <div className="text-[10px] text-[var(--accent)] font-mono truncate">{r.bonusText}</div>
                    <div className="text-[9px] text-[var(--text-muted)] truncate">{r.trait}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
              {isDnd ? `选择冒险职业 (${filteredRoles.length})` : `选择调查员职业 (${filteredRoles.length})`}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
              {filteredRoles.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => {
                    setRoleId(role.id);
                    setBoostedSkills(role.signatureSkills.slice(0, 2));
                  }}
                  className={`text-left rounded-lg border p-2.5 space-y-1 transition-colors cursor-pointer ${
                    roleId === role.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-[var(--text-main)]">{role.name}</span>
                    <span className="px-1.5 py-0.2 rounded bg-[var(--bg-elevated)] border border-[var(--border)] text-[10px] text-[var(--accent)]">
                      {role.tag}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">{role.summary}</div>
                </button>
              ))}
            </div>
          </div>

          {isDnd && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[var(--text-muted)]">身世背景（额外 +2 技能熟练）</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {DND_BACKGROUNDS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBgId(b.id)}
                    className={`text-left rounded-lg border p-2 cursor-pointer ${
                      bgId === b.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] bg-[var(--bg-panel)]'
                    }`}
                  >
                    <div className="font-semibold text-[var(--text-main)]">{b.name}</div>
                    <div className="text-[10px] text-[var(--accent)]">+{b.bonusSkill}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            {onCancel ? (
              <button type="button" onClick={onCancel} className="px-3 py-1.5 rounded-lg border border-[var(--border)] cursor-pointer">
                取消
              </button>
            ) : (
              <span className="text-[10px] text-[var(--text-muted)]">已选：{effectiveOccupation}</span>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void goStep2()}
              className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              下一步：生成属性
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Name, Stats Roll / Standard Array & 2 Signature Skills */}
      {step === 2 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={charName}
              placeholder="角色名"
              onChange={(e) => {
                setCharName(e.target.value);
                onNameChange?.(e.target.value);
              }}
              className="flex-1 min-w-[140px] rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-3 py-1.5 text-xs font-medium"
            />
            <button
              type="button"
              onClick={() => {
                const picked = RANDOM_FIRST[Math.floor(Math.random() * RANDOM_FIRST.length)];
                setCharName(picked);
                onNameChange?.(picked);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] cursor-pointer"
            >
              随机取名
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void rollStats()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)] font-medium text-[11px] cursor-pointer"
            >
              <Dices className="w-3.5 h-3.5" />
              {isDnd ? '重掷 4d6k3' : '重掷 3d6×5'}
            </button>
            <button
              type="button"
              onClick={applyStandardArray}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] cursor-pointer"
            >
              稳健标准数组
            </button>
          </div>

          {builtInvestigator && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-panel)] p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[var(--accent)]">
                  HP {builtInvestigator.maxHp}
                  {isDnd
                    ? ` · AC ${builtInvestigator.ac ?? 12} · ${selectedRace.name}`
                    : ` · SAN ${builtInvestigator.san} · 幸运 ${builtInvestigator.luck}`}
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">{effectiveOccupation}</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center font-mono">
                {Object.entries(builtInvestigator.attributes ?? {}).map(([k, v]) => (
                  <div key={k} className="rounded border border-[var(--border)] bg-[var(--bg-elevated)] py-1">
                    <div className="text-[9px] text-[var(--text-muted)]">{k}</div>
                    <div className="text-xs font-bold text-[var(--text-main)]">{v}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-muted)]">
              点选 2 项招牌专精（已选 {boostedSkills.length}/2，{isDnd ? '熟练额外 +2' : '技能额外 +10%'}）
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(new Set([...selectedRole.signatureSkills, ...Object.keys(builtInvestigator?.skills ?? {})])).slice(0, 10).map((sk) => {
                const picked = boostedSkills.includes(sk);
                return (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => toggleBoostSkill(sk)}
                    className={`px-2.5 py-1 rounded-full border text-[11px] inline-flex items-center gap-1 cursor-pointer ${
                      picked
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                        : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)]'
                    }`}
                  >
                    {picked && <Check className="w-3 h-3" />}
                    <span>{sk}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button type="button" onClick={() => setStep(1)} className="px-3 py-1.5 rounded-lg border border-[var(--border)] inline-flex items-center gap-1 cursor-pointer">
              <ChevronLeft className="w-3.5 h-3.5" />
              上一步
            </button>
            <button
              type="button"
              disabled={!builtInvestigator || busy}
              onClick={() => setStep(3)}
              className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              下一步：挑选立绘与确认
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Hand-painted Portrait Picker, Personality Trait & Final Preview */}
      {step === 3 && builtInvestigator && (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-muted)] inline-flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
              挑选内置精美立绘头像（共 14 张手绘头像，亦可在入桌后随时上传自定义图片）
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-7 gap-2 max-h-36 overflow-y-auto p-0.5">
              {portraitEntries.map(([name, asset]) => {
                const picked = selectedPortraitName === name;
                return (
                  <button
                    key={asset.id}
                    type="button"
                    title={asset.alt}
                    onClick={() => void pickPortrait(name, asset.webp)}
                    className={`rounded-lg border p-1 flex flex-col items-center gap-0.5 cursor-pointer transition-colors ${
                      picked
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <img src={asset.webp} alt={asset.alt} className="w-10 h-10 rounded-full object-cover" />
                    <span className="text-[9px] text-[var(--text-muted)] truncate w-full text-center">{name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-muted)]">性格标签</div>
            <div className="flex flex-wrap gap-1.5">
              {PERSONALITY_TRAITS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTrait(t)}
                  className={`px-2.5 py-1 rounded-full border text-[11px] cursor-pointer ${
                    trait === t
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Card Summary */}
          <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-panel)] p-3 flex items-center gap-3">
            <AvatarBadge name={builtInvestigator.name} avatarDataUrl={builtInvestigator.avatarDataUrl} size="lg" />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="font-bold text-sm text-[var(--text-main)] truncate">{builtInvestigator.name}</div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">{builtInvestigator.occupation}</div>
              <div className="font-mono text-[10px] text-[var(--accent)]">
                HP {builtInvestigator.maxHp}
                {isDnd ? ` · AC ${builtInvestigator.ac ?? 12}` : ` · SAN ${builtInvestigator.san} · 幸运 ${builtInvestigator.luck}`}
                {' · '}专精：{boostedSkills.join(' / ') || '均衡'}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button type="button" onClick={() => setStep(2)} className="px-3 py-1.5 rounded-lg border border-[var(--border)] inline-flex items-center gap-1 cursor-pointer">
              <ChevronLeft className="w-3.5 h-3.5" />
              上一步
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onComplete(builtInvestigator);
                } finally {
                  setBusy(false);
                }
              }}
              className="px-4 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shadow-sm"
            >
              <UserCheck className="w-4 h-4" />
              {submitLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
