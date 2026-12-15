import { describe, expect, it } from 'vitest';
import {
  ATMOSPHERE_PRESET_IDS,
  ATMOSPHERE_PRESET_META,
  MOTION_QUALITY_META,
  MOTION_STORAGE_KEYS,
  ModulePackSchema,
  createVisibilityAwareLoop,
  getMotionCapabilities,
  readMotionQualityPreference,
  resolveAtmospherePreset,
  resolveEffectiveMotionQuality,
  resolveSceneThemeTokens,
  writeMotionQualityPreference
} from '../src/index.js';

describe('Atmosphere presets, theme tokens, motion tiers & visibility loop', () => {
  it('maps all 7 core stories + 4 extra modules deterministically and handles unknown fallback & custom override', () => {
    const expectedBindings: Array<[string, string, string]> = [
      ['失窃的星铜怀表', 'tutorial', 'warm_rain_dust'],
      ['子夜四〇四', 'campus', 'cold_fog_flicker'],
      ['雾港末班车', 'train', 'steam_drift'],
      ['灰岩哨站', 'dnd_ruins', 'torch_embers'],
      ['星坠学院', 'dnd_academy', 'stardust_motes'],
      ['布莱克伍德庄园', 'manor', 'manor_storm'],
      ['零秒乘客：俄耳甫斯号', 'orpheus', 'orpheus_abyss'],
      ['青瓷雨夜：古镇当铺的第七口箱', 'celadon_town', 'celadon_rain'],
      ['雾灯守望塔：沉雾中的回声', 'lighthouse', 'lighthouse_gale'],
      ['微光鼠堡：失落的橡果钟', 'acorn_bell', 'firefly_glade'],
      ['云海方舟：风蚀浮空城遗迹', 'sky_ark', 'sky_wind_gold']
    ];

    for (const [campaignName, artTheme, expectedPreset] of expectedBindings) {
      expect(resolveAtmospherePreset({ campaignName })).toBe(expectedPreset);
      expect(resolveAtmospherePreset({ artTheme })).toBe(expectedPreset);
    }

    // Custom module metadata overrides keyword heuristics cleanly
    expect(
      resolveAtmospherePreset({
        campaignName: '子夜四〇四',
        modulePreset: 'orpheus_abyss'
      })
    ).toBe('orpheus_abyss');

    // Unknown theme / unsupported custom preset safely falls back by ruleset
    expect(
      resolveAtmospherePreset({
        campaignName: '未知原创城邦',
        location: '无名广场',
        rulesetPackId: 'dnd5e-subset',
        modulePreset: 'non_existent_preset'
      })
    ).toBe('torch_embers');
    expect(
      resolveAtmospherePreset({
        campaignName: '未知原创故事',
        location: '陌生街道',
        rulesetPackId: 'coc7e-subset'
      })
    ).toBe('warm_rain_dust');

    // Every preset exposes non-empty metadata + dark/light CSS variables
    for (const id of ATMOSPHERE_PRESET_IDS) {
      const meta = ATMOSPHERE_PRESET_META[id];
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.darkTheme.accent).toMatch(/^#/);
      expect(meta.lightTheme.accent).toMatch(/^#/);
    }

    // Blind zone shifts scene tokens to low-saturation muted tones without breaking structure
    const normal = resolveSceneThemeTokens('orpheus_abyss', 'dark');
    const offline = resolveSceneThemeTokens('orpheus_abyss', 'dark', { blindZoneOffline: true });
    expect(offline.accent).not.toBe(normal.accent);
    expect(offline.tint).toContain('rgba');
  });

  it('validates optional atmospherePreset metadata on ModulePackSchema', () => {
    const parsed = ModulePackSchema.safeParse({
      id: 'mod_custom_atmo',
      title: '自定义氛围剧本',
      openingNarration: '雨滴敲打舷窗。',
      scene: { location: '底层甲板', time: '23:59', tension: '诡异' },
      characterCard: { id: 'c1', name: '守密人' },
      atmospherePreset: 'orpheus_abyss'
    });
    expect(parsed.success).toBe(true);

    const invalid = ModulePackSchema.safeParse({
      id: 'mod_custom_bad',
      title: '错误氛围剧本',
      openingNarration: '测试',
      scene: { location: '甲板', time: '00:00' },
      characterCard: { id: 'c1', name: 'KP' },
      atmospherePreset: 'invalid_preset_name'
    });
    expect(invalid.success).toBe(false);
  });

  it('enforces 3-tier motion defaults, mobile halving, prefers-reduced-motion downgrade & manual override', () => {
    expect(Object.keys(MOTION_QUALITY_META)).toEqual(['cinema', 'balanced', 'static']);

    // Default desktop vs narrow mobile
    expect(
      resolveEffectiveMotionQuality({
        prefersReducedMotion: false,
        isNarrowViewport: false
      })
    ).toBe('cinema');
    expect(
      resolveEffectiveMotionQuality({
        prefersReducedMotion: false,
        isNarrowViewport: true
      })
    ).toBe('balanced');

    // Legacy static flag & explicit persistence
    expect(
      resolveEffectiveMotionQuality({
        legacyEnabled: '0',
        prefersReducedMotion: false,
        isNarrowViewport: false
      })
    ).toBe('static');
    expect(
      resolveEffectiveMotionQuality({
        storedQuality: 'balanced',
        prefersReducedMotion: false,
        isNarrowViewport: false
      })
    ).toBe('balanced');

    // prefers-reduced-motion automatically downgrades even if stored was cinema, unless overridden
    expect(
      resolveEffectiveMotionQuality({
        storedQuality: 'cinema',
        userOverrideReduced: false,
        prefersReducedMotion: true,
        isNarrowViewport: false
      })
    ).toBe('static');
    expect(
      resolveEffectiveMotionQuality({
        storedQuality: 'cinema',
        userOverrideReduced: true,
        prefersReducedMotion: true,
        isNarrowViewport: false
      })
    ).toBe('cinema');

    // Mobile narrow caps particles by half, limits DPR, and disables pointer parallax
    const desktopCinema = getMotionCapabilities('cinema', false, false);
    const mobileCinema = getMotionCapabilities('cinema', true, true);
    expect(desktopCinema.parallaxEnabled).toBe(true);
    expect(desktopCinema.maxParallaxPx).toBeLessThanOrEqual(8);
    expect(mobileCinema.parallaxEnabled).toBe(false);
    expect(mobileCinema.maxParticles).toBeLessThanOrEqual(desktopCinema.maxParticles / 2);

    const staticCaps = getMotionCapabilities('static', false, false);
    expect(staticCaps.canvasEnabled).toBe(false);
    expect(staticCaps.kenBurnsEnabled).toBe(false);
    expect(staticCaps.stateFiltersEnabled).toBe(false);
    expect(staticCaps.maxParticles).toBe(0);
  });

  it('pauses on hidden, prevents duplicate rAF loops on resume, and cleans up on dispose', () => {
    let hidden = false;
    let nowMs = 1000;
    let nextId = 1;
    let framesRendered = 0;
    const pending = new Map<number, (now: number) => void>();

    const loop = createVisibilityAwareLoop({
      targetFps: 30,
      isHidden: () => hidden,
      getNow: () => nowMs,
      requestFrame: (cb) => {
        const id = nextId++;
        pending.set(id, cb);
        return id;
      },
      cancelFrame: (id) => {
        pending.delete(id);
      },
      onFrame: () => {
        framesRendered += 1;
      }
    });

    const flushFrame = (dtMs = 40) => {
      nowMs += dtMs;
      const entries = [...pending.entries()];
      for (const [id, cb] of entries) {
        pending.delete(id);
        cb(nowMs);
      }
    };

    loop.syncVisibility();
    expect(pending.size).toBe(1);
    expect(loop.isRunning()).toBe(true);

    flushFrame();
    expect(framesRendered).toBe(1);
    expect(pending.size).toBe(1);

    // Tab hidden / screen locked -> immediately cancels rAF and skips rendering
    hidden = true;
    loop.syncVisibility();
    expect(pending.size).toBe(0);
    expect(loop.isRunning()).toBe(false);

    // Tab visible again with duplicate visibilitychange fires -> strictly 1 scheduled handle
    hidden = false;
    loop.syncVisibility();
    loop.syncVisibility();
    expect(pending.size).toBe(1);
    flushFrame();
    expect(framesRendered).toBe(2);

    // Dispose cancels handles and prevents future scheduling
    loop.dispose();
    expect(pending.size).toBe(0);
    expect(loop.isRunning()).toBe(false);
    loop.start();
    loop.syncVisibility();
    expect(pending.size).toBe(0);
  });

  it('persists 3-tier motion quality across reloads and syncs reduced-motion override & legacy flags', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      }
    };

    // Initial desktop defaults to cinema; narrow viewport defaults to balanced
    expect(readMotionQualityPreference(storage, { prefersReducedMotion: false, isNarrowViewport: false }).quality).toBe('cinema');
    expect(readMotionQualityPreference(storage, { prefersReducedMotion: false, isNarrowViewport: true }).quality).toBe('balanced');

    // Switch through balanced -> static -> cinema and confirm persistence + legacy mirror
    writeMotionQualityPreference(storage, 'balanced', false);
    expect(store.get(MOTION_STORAGE_KEYS.quality)).toBe('balanced');
    expect(store.get(MOTION_STORAGE_KEYS.legacyEnabled)).toBe('1');
    expect(readMotionQualityPreference(storage, { prefersReducedMotion: false, isNarrowViewport: false }).quality).toBe('balanced');

    writeMotionQualityPreference(storage, 'static', false);
    expect(store.get(MOTION_STORAGE_KEYS.quality)).toBe('static');
    expect(store.get(MOTION_STORAGE_KEYS.legacyEnabled)).toBe('0');
    expect(store.get(MOTION_STORAGE_KEYS.overrideReduced)).toBe('0');
    expect(readMotionQualityPreference(storage, { prefersReducedMotion: false, isNarrowViewport: false }).quality).toBe('static');

    // System prefers-reduced-motion forces static unless explicitly overridden by user
    writeMotionQualityPreference(storage, 'cinema', false);
    expect(readMotionQualityPreference(storage, { prefersReducedMotion: true, isNarrowViewport: false }).quality).toBe('static');

    // Manual override while reduced-motion is enabled persists across simulated reloads
    writeMotionQualityPreference(storage, 'cinema', true);
    expect(store.get(MOTION_STORAGE_KEYS.overrideReduced)).toBe('1');
    const restored = readMotionQualityPreference(storage, { prefersReducedMotion: true, isNarrowViewport: false });
    expect(restored.quality).toBe('cinema');
    expect(restored.userOverrideReduced).toBe(true);
  });
});
