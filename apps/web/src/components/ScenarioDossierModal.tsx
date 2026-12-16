import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ALL_TAXONOMY_MODULE_IDS,
  DIFFICULTY_PACING_CURVES,
  SCENARIO_CATEGORIES,
  SCENARIO_RADAR_AXES,
  SCENARIO_TAXONOMY_SEEDS,
  normalizeDifficultyTier,
  resolveScenarioTaxonomy,
  type DifficultyTierKey,
  type RadarAxisKey,
  type ScenarioClassificationInput
} from '@tavern/core/browser';
import {
  Compass,
  GitCompareArrows,
  Play,
  ShieldAlert,
  Sparkles,
  Star,
  UserCheck,
  X
} from 'lucide-react';
import { resolvePosterArtwork } from '../utils/artworkManifest';
import { ArtworkBackdrop } from './ArtworkBackdrop';
import { Plate } from './Plate';
import { ScenarioRadarChart, categoryAccentCssVar, categoryBadgeStyle } from './ScenarioRadarChart';
import type { SceneArtTheme } from './SceneIllustration';

const POSTER_THEME_BY_ID: Record<string, SceneArtTheme> = {
  mod_orpheus_zero_second: 'orpheus',
  mod_midnight_dorm_404: 'campus',
  mod_celadon_pawnshop: 'celadon_town',
  mod_sky_ark: 'sky_ark',
  mod_mist_harbor_express: 'train',
  mod_starfall_academy: 'dnd_academy',
  mod_fog_lighthouse: 'lighthouse',
  mod_acorn_bell: 'acorn_bell',
  mod_blackwood_manor: 'manor',
  mod_greystone_ruins: 'dnd_ruins',
  mod_tutorial_watch: 'tutorial'
};

const TIER_ORDER: DifficultyTierKey[] = ['story', 'classic', 'hardcore'];

function renderStars(count: number): string {
  const n = Math.max(1, Math.min(5, Math.round(count)));
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

function formatScore(n: number): string {
  return Number.isInteger(n) ? `${n}.0` : n.toFixed(1);
}

export interface ScenarioDossierModalProps {
  open: boolean;
  scenario: ScenarioClassificationInput & {
    synopsis?: string;
    recommendedPlayers?: string;
    defaultMode?: 'ai_gm' | 'human_gm' | 'tavern';
  };
  initialTier?: DifficultyTierKey | string | null;
  onClose: () => void;
  /** Optional launch handler to start the campaign directly with the previewed tier */
  onLaunch?: (tier: DifficultyTierKey) => Promise<void> | void;
  launchBusy?: boolean;
}

export function ScenarioDossierModal({
  open,
  scenario,
  initialTier = 'classic',
  onClose,
  onLaunch,
  launchBusy = false
}: ScenarioDossierModalProps) {
  const [tier, setTier] = useState<DifficultyTierKey>(() => normalizeDifficultyTier(initialTier));
  const [activeAxis, setActiveAxis] = useState<RadarAxisKey>('deduction');
  const [compareModuleId, setCompareModuleId] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    setTier(normalizeDifficultyTier(initialTier));
    setCompareModuleId('');
  }, [open, scenario.id, initialTier]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const trigger = document.activeElement;
    document.querySelector<HTMLButtonElement>('[aria-label="关闭剧本难度雷达档案"]')?.focus({preventScroll:true});
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({preventScroll:true});
    };
  }, [open]);

  const profile = useMemo(
    () => resolveScenarioTaxonomy(scenario, tier),
    [scenario, tier]
  );

  // Focus the scenario's highest signature axis when opening a new scenario
  useEffect(() => {
    if (!open) return;
    if (profile.topAxes[0]) {
      setActiveAxis(profile.topAxes[0].axis.key);
    }
  }, [open, scenario.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const compareProfile = useMemo(
    () => (compareModuleId ? resolveScenarioTaxonomy(compareModuleId, tier) : null),
    [compareModuleId, tier]
  );

  const groupedCompareOptions = useMemo(() => {
    return SCENARIO_CATEGORIES.map((cat) => ({
      category: cat,
      items: ALL_TAXONOMY_MODULE_IDS
        .filter((id) => id !== profile.moduleId && SCENARIO_TAXONOMY_SEEDS[id]?.category === cat.id)
        .map((id) => SCENARIO_TAXONOMY_SEEDS[id])
    })).filter((g) => g.items.length > 0);
  }, [profile.moduleId]);

  if (!open) return null;

  const activeAxisMeta =
    SCENARIO_RADAR_AXES.find((a) => a.key === activeAxis) ?? SCENARIO_RADAR_AXES[0];
  const posterTheme = POSTER_THEME_BY_ID[profile.moduleId];
  const isCommunity = profile.moduleId.startsWith('mod_comm_');
  const curve = DIFFICULTY_PACING_CURVES[tier];

  const activeVal = profile.adjustedRadar[activeAxis];
  const baseVal = profile.baseRadar[activeAxis];
  const tierDelta = Math.round((activeVal - baseVal) * 10) / 10;
  const catTone = categoryAccentCssVar(profile.category.id);
  const catBadge = categoryBadgeStyle(profile.category.id);

  const modalContent = (
    <div
      className="desk-overlay fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-2 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="scenario-dossier-title"
        onClick={(e) => e.stopPropagation()}
        className="chronicle-beat-in flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-panel)] shadow-[0_28px_72px_rgba(0,0,0,0.72)]"
      >
        {/* Theatrical Dossier Header */}
        <div
          className="relative shrink-0 overflow-hidden border-b border-[var(--border)] px-4 py-3 sm:px-5 sm:py-3.5"
          style={{
            background: `linear-gradient(125deg, color-mix(in srgb, ${catTone} 14%, transparent), var(--bg-panel) 55%, var(--bg-elevated))`
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-[2.5px]"
            style={{
              background: `linear-gradient(90deg, transparent, ${catTone}, transparent)`
            }}
          />
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {/* Thumbnail */}
              <div className="hidden sm:block relative h-14 w-24 shrink-0 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] shadow-sm">
                {posterTheme ? (
                  <ArtworkBackdrop
                    asset={resolvePosterArtwork(posterTheme)}
                    fallbackTheme={posterTheme}
                    alt={profile.title}
                    priority
                  />
                ) : isCommunity ? (
                  <Plate name={profile.moduleId} family="community" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-2xl">
                    {profile.category.badge}
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold"
                    style={catBadge}
                  >
                    <span>{profile.category.badge}</span>
                    <span>{profile.category.label}</span>
                  </span>
                  {profile.secondaryCategory && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
                      {profile.secondaryCategory.badge} 兼 {profile.secondaryCategory.shortLabel}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] text-[var(--text-main)]">
                    {profile.tone.badge} {profile.tone.label} · {profile.pace.label}
                  </span>
                </div>

                <h2
                  id="scenario-dossier-title"
                  className="font-chronicle truncate text-base font-bold text-[var(--text-main)] sm:text-lg"
                >
                  {profile.title}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent)]">
                    <Sparkles className="h-3 w-3" />
                    {profile.archetypeLabel}
                  </span>
                  <span>·</span>
                  <span>
                    综合挑战 <strong className="font-mono text-[var(--text-main)]">{formatScore(profile.compositeChallenge)} / 5.0</strong>
                  </span>
                  <span>·</span>
                  <span className="font-mono text-[var(--warning)]" title={`当前档位难度 ${profile.effectiveStarRating} 星`}>
                    {renderStars(profile.effectiveStarRating)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="关闭剧本难度雷达档案"
              className="shrink-0 rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-main)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Two-Column Dossier Content */}
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-4">
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            {/* LEFT: Interactive 6-Axis Radar Atelier */}
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-elevated)]/70 p-3.5 lg:col-span-5">
              {/* Live 3-Tier Difficulty Switcher */}
              <div className="w-full space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--text-main)]">实时切换难度档位预览</span>
                  <span className="text-[10px] text-[var(--text-muted)]">虚线 = 经典基准</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {TIER_ORDER.map((t) => {
                    const meta = DIFFICULTY_PACING_CURVES[t];
                    const active = tier === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTier(t)}
                        className={`rounded-lg border px-2 py-1.5 text-center text-[11px] font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        {meta.badge} {meta.label.replace('档', '')}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Main Full SVG Radar Chart */}
              <div className="flex w-full items-center justify-center py-1">
                <ScenarioRadarChart
                  scores={profile.adjustedRadar}
                  baselineScores={tier !== 'classic' ? profile.baseRadar : undefined}
                  compareScores={compareProfile?.adjustedRadar}
                  accentColor={catTone}
                  compareColor="var(--radar-compare)"
                  variant="full"
                  activeAxis={activeAxis}
                  onSelectAxis={setActiveAxis}
                  title={`${profile.title}（${curve.label}）六维难度雷达`}
                />
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center justify-center gap-3 text-[10.5px] text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: catTone }}
                  />
                  <span>本剧本（{curve.label}）</span>
                </span>
                {tier !== 'classic' && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-0 w-3.5 border-t border-dashed border-[var(--text-muted)]" />
                    <span>经典基准</span>
                  </span>
                )}
                {compareProfile && (
                  <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--radar-compare)' }}>
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--radar-compare)' }} />
                    <span>对比：{compareProfile.title.split('：')[0]}</span>
                  </span>
                )}
              </div>

              {/* Side-by-Side Scenario Comparison Selector */}
              <div className="w-full space-y-1 border-t border-[var(--border)]/70 pt-2.5">
                <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-main)]">
                  <GitCompareArrows className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>叠加对比另一剧本雷达</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="选择要对比的剧本"
                    value={compareModuleId}
                    onChange={(e) => setCompareModuleId(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-input)] px-2.5 py-1.5 text-[11px] text-[var(--text-main)]"
                  >
                    <option value="">不对比（仅看当前剧本）</option>
                    {groupedCompareOptions.map((g) => (
                      <optgroup key={g.category.id} label={`${g.category.badge} ${g.category.label}`}>
                        {g.items.map((item) => (
                          <option key={item.moduleId} value={item.moduleId}>
                            {item.title} ({item.starRating}★)
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  {compareModuleId && (
                    <button
                      type="button"
                      onClick={() => setCompareModuleId('')}
                      className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] px-2 py-1.5 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer shrink-0"
                    >
                      清除
                    </button>
                  )}
                </div>
              </div>

              {/* Fair Dice Guarantee Footnote */}
              <p className="w-full rounded-lg border border-[var(--border)]/70 bg-[var(--bg-panel)]/70 px-2.5 py-1.5 text-[10px] leading-relaxed text-[var(--text-muted)]">
                <strong className="text-[var(--text-main)]">公平骰点承诺：</strong>
                难度档位仅调节 AI 隐形导演提示节奏、危机时钟速率与代价推进（Fail-Forward），<strong>绝不暗改真实骰点概率</strong>。
              </p>
            </div>

            {/* RIGHT: Axis Breakdown, Suitability & Pacing Notes */}
            <div className="flex flex-col gap-3 lg:col-span-7">
              {/* Interactive Selected Axis Spotlight Card */}
              <div
                className="rounded-xl border p-3 space-y-1.5"
                style={{
                  borderColor: catBadge.borderColor,
                  backgroundColor: catBadge.backgroundColor
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-main)]">
                    <span className="text-base">{activeAxisMeta.icon}</span>
                    <span>{activeAxisMeta.label}</span>
                    <span className="text-[10.5px] font-normal text-[var(--text-muted)]">
                      — {activeAxisMeta.description}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-xs font-bold">
                    <span style={{ color: catTone }}>
                      {formatScore(activeVal)} / 5.0
                    </span>
                    {tierDelta !== 0 && (
                      <span
                        className={`rounded px-1.5 py-0.2 text-[10px] ${
                          tierDelta > 0
                            ? 'bg-[var(--danger)]/15 text-[var(--danger)]'
                            : 'bg-[var(--success)]/15 text-[var(--success)]'
                        }`}
                      >
                        {tierDelta > 0 ? `+${formatScore(tierDelta)}` : formatScore(tierDelta)}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-main)]">
                  {profile.axisNotes[activeAxis]}
                </p>
                {compareProfile && (
                  <div className="border-t border-[var(--border)]/50 pt-1.5 text-[11px] text-[var(--text-muted)]">
                    <span className="font-semibold" style={{ color: 'var(--radar-compare)' }}>
                      对比 · {compareProfile.title.split('：')[0]}（{formatScore(compareProfile.adjustedRadar[activeAxis])}）：
                    </span>
                    <span>{compareProfile.axisNotes[activeAxis]}</span>
                  </div>
                )}
              </div>

              {/* 6-Axis Interactive Bars */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/60 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--text-main)]">六维难度构成（点击或悬停任一维度查看详解）</span>
                  <span className="text-[10px] text-[var(--text-muted)]">1.0 轻松 → 5.0 极限</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SCENARIO_RADAR_AXES.map((axis) => {
                    const val = profile.adjustedRadar[axis.key];
                    const cmpVal = compareProfile?.adjustedRadar[axis.key];
                    const pct = Math.round((val / 5) * 100);
                    const cmpPct = cmpVal ? Math.round((cmpVal / 5) * 100) : 0;
                    const selected = activeAxis === axis.key;
                    return (
                      <button
                        key={axis.key}
                        type="button"
                        onMouseEnter={() => setActiveAxis(axis.key)}
                        onClick={() => setActiveAxis(axis.key)}
                        aria-pressed={selected}
                        className={`rounded-lg border p-2 text-left cursor-pointer transition-colors ${
                          selected
                            ? 'border-[var(--accent)] bg-[var(--bg-panel)] shadow-xs'
                            : 'border-[var(--border)]/70 bg-[var(--bg-panel)]/65 hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span className="font-semibold text-[var(--text-main)]">
                            {axis.icon} {axis.label}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-[var(--text-main)]">
                            {formatScore(val)}
                            {cmpVal !== undefined && (
                              <span className="ml-1 text-[10px]" style={{ color: 'var(--radar-compare)' }}>
                                vs {formatScore(cmpVal)}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]/50 relative">
                          <div
                            className="h-full rounded-full motion-safe:transition-all motion-safe:duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: catTone
                            }}
                          />
                          {cmpVal !== undefined && (
                            <div
                              className="absolute top-0 bottom-0 w-1 rounded-full shadow-xs"
                              style={{ left: `calc(${cmpPct}% - 2px)`, backgroundColor: 'var(--radar-compare)' }}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Suitability, Solo Friendly, Pacing & Multi-Endings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/60 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--text-main)]">
                    <UserCheck className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>推荐人群与单人适配</span>
                  </div>
                  <p className="leading-relaxed text-[var(--text-muted)]">{profile.bestFor}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10.5px]">
                    <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-panel)] border border-[var(--border)] px-1.5 py-0.5">
                      <Star className="h-3 w-3 text-amber-400" />
                      单人友好 {profile.soloFriendly}/5
                    </span>
                    <span className="rounded bg-[var(--bg-panel)] border border-[var(--border)] px-1.5 py-0.5 text-[var(--text-muted)]">
                      {scenario.recommendedPlayers || profile.difficultyProfile.recommendedParty}
                    </span>
                    <span className="rounded bg-[var(--bg-panel)] border border-[var(--border)] px-1.5 py-0.5 text-[var(--text-muted)]">
                      {scenario.estimatedDuration || profile.pace.durationHint}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/60 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--text-main)]">
                    <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>当前档位节奏（{curve.badge} {curve.label}）</span>
                  </div>
                  <p className="leading-relaxed text-[var(--text-muted)]">
                    {profile.difficultyProfile.difficultyNotes[tier]}
                  </p>
                  <div className="flex flex-wrap gap-1.5 text-[10px] text-[var(--text-muted)]">
                    <span className="rounded bg-[var(--bg-panel)] px-1.5 py-0.5 border border-[var(--border)]">
                      危机流速 ×{curve.clockSpeedMultiplier}
                    </span>
                    <span className="rounded bg-[var(--bg-panel)] px-1.5 py-0.5 border border-[var(--border)]">
                      {curve.hintCadenceTurns > 0 ? `卡关 ${curve.hintCadenceTurns} 轮轻提示` : '纯手动零提示'}
                    </span>
                    <span className="rounded bg-[var(--bg-panel)] px-1.5 py-0.5 border border-[var(--border)]">
                      {curve.devilsBargainAvailable ? '支持恶魔交易' : '关闭恶魔交易'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Multi-Endings & Taste Tags (Spoiler-Free) */}
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)]/50 p-3 space-y-1.5 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-main)]">
                    <Compass className="h-3.5 w-3.5 text-[var(--accent)]" />
                    <span>分支潜力与氛围标签</span>
                  </span>
                  <span className="text-[10.5px] text-[var(--accent)] font-medium">
                    {profile.difficultyProfile.endingCount} 重结局方向 · {profile.difficultyProfile.easterEggCount} 枚可发现彩蛋
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {profile.vibeKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-full border px-2 py-0.5 text-[10px] font-medium"
                      style={catBadge}
                    >
                      #{kw}
                    </span>
                  ))}
                  {profile.difficultyProfile.endingHighlights.map((ending) => (
                    <span
                      key={ending}
                      className="rounded-full border border-[var(--border)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]"
                    >
                      ✦ {ending}
                    </span>
                  ))}
                </div>
                {scenario.synopsis && (
                  <p className="pt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                    {scenario.synopsis}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--bg-elevated)]/80 px-4 py-2.5 text-xs sm:px-5">
          <span className="text-[11px] text-[var(--text-muted)]">
            按 <kbd className="rounded border border-[var(--border)] bg-[var(--bg-panel)] px-1 font-mono text-[10px]">Esc</kbd> 关闭档案
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] px-3 py-1.5 text-xs hover:border-[var(--accent)] cursor-pointer"
            >
              返回列表
            </button>
            {onLaunch && (
              <button
                type="button"
                disabled={launchBusy}
                onClick={() => void onLaunch(tier)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-[var(--accent-fg)] shadow-sm hover:brightness-105 cursor-pointer disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>
                  {launchBusy ? '正在部署剧场...' : `以「${curve.label}」3 秒开团`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
}
