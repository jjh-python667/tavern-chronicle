export const ATMOSPHERE_PRESET_IDS = [
  'warm_rain_dust',
  'cold_fog_flicker',
  'steam_drift',
  'torch_embers',
  'stardust_motes',
  'manor_storm',
  'orpheus_abyss',
  'celadon_rain',
  'lighthouse_gale',
  'firefly_glade',
  'sky_wind_gold'
] as const;

export type AtmospherePresetId = (typeof ATMOSPHERE_PRESET_IDS)[number];

export interface SceneThemeTokens {
  accent: string;
  glow: string;
  tint: string;
}

export interface AtmospherePresetMeta {
  id: AtmospherePresetId;
  label: string;
  description: string;
  darkTheme: SceneThemeTokens;
  lightTheme: SceneThemeTokens;
}

export const ATMOSPHERE_PRESET_META: Record<AtmospherePresetId, AtmospherePresetMeta> = {
  warm_rain_dust: {
    id: 'warm_rain_dust',
    label: '暖雨微尘 · 钟表工作台',
    description: '窗外细雨光痕与缓慢沉浮的暖黄铜尘',
    darkTheme: {
      accent: '#e2ab53',
      glow: 'rgba(226, 171, 83, 0.20)',
      tint: 'rgba(42, 30, 14, 0.24)'
    },
    lightTheme: {
      accent: '#9f671e',
      glow: 'rgba(159, 103, 30, 0.14)',
      tint: 'rgba(180, 122, 46, 0.09)'
    }
  },
  cold_fog_flicker: {
    id: 'cold_fog_flicker',
    label: '冷雾微闪 · 校园实验楼',
    description: '冷青低雾与极偶发老旧荧光灯微闪',
    darkTheme: {
      accent: '#e06c75',
      glow: 'rgba(103, 212, 232, 0.18)',
      tint: 'rgba(16, 30, 44, 0.30)'
    },
    lightTheme: {
      accent: '#b43c44',
      glow: 'rgba(66, 128, 146, 0.14)',
      tint: 'rgba(92, 120, 138, 0.10)'
    }
  },
  steam_drift: {
    id: 'steam_drift',
    label: '蒸汽掠影 · 雾港列车',
    description: '缓慢漂移的蒸汽寒雾与窗外掠过暖色光斑',
    darkTheme: {
      accent: '#93c5fd',
      glow: 'rgba(147, 197, 253, 0.20)',
      tint: 'rgba(22, 34, 52, 0.28)'
    },
    lightTheme: {
      accent: '#2c5a8a',
      glow: 'rgba(44, 90, 138, 0.14)',
      tint: 'rgba(100, 130, 160, 0.10)'
    }
  },
  torch_embers: {
    id: 'torch_embers',
    label: '火烬呼吸 · 灰岩哨站',
    description: '缓慢升腾的稀疏火烬与底部暖火呼吸光晕',
    darkTheme: {
      accent: '#f59e0b',
      glow: 'rgba(249, 115, 22, 0.22)',
      tint: 'rgba(46, 22, 10, 0.26)'
    },
    lightTheme: {
      accent: '#b45309',
      glow: 'rgba(194, 65, 12, 0.14)',
      tint: 'rgba(184, 98, 42, 0.09)'
    }
  },
  stardust_motes: {
    id: 'stardust_motes',
    label: '秘法星尘 · 星坠学院',
    description: '低速漂浮星尘光点、星座连线与柔紫微光',
    darkTheme: {
      accent: '#a78bfa',
      glow: 'rgba(167, 139, 250, 0.22)',
      tint: 'rgba(28, 22, 54, 0.30)'
    },
    lightTheme: {
      accent: '#6d28d9',
      glow: 'rgba(109, 40, 217, 0.13)',
      tint: 'rgba(109, 40, 217, 0.08)'
    }
  },
  manor_storm: {
    id: 'manor_storm',
    label: '夜雨远雷 · 古宅壁炉',
    description: '斜织夜雨与极低频远雷微弱闪白',
    darkTheme: {
      accent: '#d6a354',
      glow: 'rgba(148, 184, 224, 0.19)',
      tint: 'rgba(18, 24, 38, 0.30)'
    },
    lightTheme: {
      accent: '#8a5a1b',
      glow: 'rgba(84, 110, 140, 0.14)',
      tint: 'rgba(94, 110, 128, 0.10)'
    }
  },
  orpheus_abyss: {
    id: 'orpheus_abyss',
    label: '深海闰秒 · 俄耳甫斯号',
    description: '深海压迫暗涌与极克制 CRT 细扫描线',
    darkTheme: {
      accent: '#38bdf8',
      glow: 'rgba(56, 189, 248, 0.21)',
      tint: 'rgba(8, 22, 34, 0.34)'
    },
    lightTheme: {
      accent: '#0e7490',
      glow: 'rgba(14, 116, 144, 0.14)',
      tint: 'rgba(22, 78, 99, 0.09)'
    }
  },
  celadon_rain: {
    id: 'celadon_rain',
    label: '江南烟雨 · 青瓷灯笼',
    description: '青石烟雨、绯红灯影与漂浮雾霭',
    darkTheme: {
      accent: '#2dd4bf',
      glow: 'rgba(45, 212, 191, 0.19)',
      tint: 'rgba(16, 36, 36, 0.28)'
    },
    lightTheme: {
      accent: '#0f766e',
      glow: 'rgba(15, 118, 110, 0.13)',
      tint: 'rgba(20, 110, 102, 0.09)'
    }
  },
  lighthouse_gale: {
    id: 'lighthouse_gale',
    label: '灯塔狂澜 · 探照海雾',
    description: '孤岛海风暴雨与缓缓扫过的琥珀光束',
    darkTheme: {
      accent: '#fbbf24',
      glow: 'rgba(251, 191, 36, 0.20)',
      tint: 'rgba(16, 28, 42, 0.30)'
    },
    lightTheme: {
      accent: '#b45309',
      glow: 'rgba(180, 83, 9, 0.14)',
      tint: 'rgba(72, 108, 128, 0.09)'
    }
  },
  firefly_glade: {
    id: 'firefly_glade',
    label: '林间萤火 · 微光鼠堡',
    description: '柔和金绿萤火微点与林间暮雾呼吸',
    darkTheme: {
      accent: '#a3e635',
      glow: 'rgba(163, 230, 53, 0.19)',
      tint: 'rgba(22, 36, 20, 0.26)'
    },
    lightTheme: {
      accent: '#4d7c0f',
      glow: 'rgba(77, 124, 15, 0.13)',
      tint: 'rgba(77, 124, 15, 0.08)'
    }
  },
  sky_wind_gold: {
    id: 'sky_wind_gold',
    label: '云海流金 · 魔导飞艇',
    description: '云海暖金晚风流痕与金色星尘微粒',
    darkTheme: {
      accent: '#fbbf24',
      glow: 'rgba(251, 191, 36, 0.22)',
      tint: 'rgba(42, 28, 14, 0.24)'
    },
    lightTheme: {
      accent: '#b45309',
      glow: 'rgba(180, 83, 9, 0.15)',
      tint: 'rgba(202, 138, 4, 0.09)'
    }
  }
};

export function isAtmospherePresetId(value: unknown): value is AtmospherePresetId {
  return typeof value === 'string' && (ATMOSPHERE_PRESET_IDS as readonly string[]).includes(value);
}

export function resolveAtmospherePreset(input: {
  campaignName?: string;
  location?: string;
  rulesetPackId?: string;
  modulePreset?: string | null;
  artTheme?: string | null;
}): AtmospherePresetId {
  if (isAtmospherePresetId(input.modulePreset)) {
    return input.modulePreset;
  }

  const theme = input.artTheme ?? '';
  if (theme === 'orpheus') return 'orpheus_abyss';
  if (theme === 'tutorial') return 'warm_rain_dust';
  if (theme === 'campus') return 'cold_fog_flicker';
  if (theme === 'train') return 'steam_drift';
  if (theme === 'dnd_ruins') return 'torch_embers';
  if (theme === 'dnd_academy') return 'stardust_motes';
  if (theme === 'manor') return 'manor_storm';
  if (theme === 'celadon_town') return 'celadon_rain';
  if (theme === 'lighthouse') return 'lighthouse_gale';
  if (theme === 'acorn_bell') return 'firefly_glade';
  if (theme === 'sky_ark') return 'sky_wind_gold';

  const corpus = `${input.campaignName ?? ''} ${input.location ?? ''}`;
  if (/零秒乘客|俄耳甫斯|闰秒|orpheus|德尔菲/i.test(corpus)) return 'orpheus_abyss';
  if (/星铜怀表|钟表|新手实训|储藏室/.test(corpus)) return 'warm_rain_dust';
  if (/四〇四|404|实验楼|校园|宿舍|值班室/.test(corpus)) return 'cold_fog_flicker';
  if (/雾港|列车|特快|餐车|站台/.test(corpus)) return 'steam_drift';
  if (/星坠|学院|秘法|钟楼|奥术/.test(corpus)) return 'stardust_motes';
  if (/布莱克伍德|庄园|古宅/.test(corpus)) return 'manor_storm';
  if (/青瓷|永安典|当铺|江南|戏台/.test(corpus)) return 'celadon_rain';
  if (/雾灯|灰岬|灯塔|海蚀洞/.test(corpus)) return 'lighthouse_gale';
  if (/微光鼠堡|橡果钟|水车磨坊|树根集市/.test(corpus)) return 'firefly_glade';
  if (/云海方舟|信风号|浮空城/.test(corpus)) return 'sky_wind_gold';
  if (/灰岩|太阳石|地城|遗迹|哥布林/.test(corpus)) return 'torch_embers';

  return input.rulesetPackId === 'dnd5e-subset' ? 'torch_embers' : 'warm_rain_dust';
}

export function resolveSceneThemeTokens(
  preset: AtmospherePresetId,
  themeMode: 'dark' | 'light',
  opts?: { blindZoneOffline?: boolean; inCombat?: boolean; lowSanity?: boolean }
): SceneThemeTokens {
  if (opts?.blindZoneOffline) {
    return themeMode === 'light'
      ? { accent: '#3d6b5c', glow: 'rgba(61, 107, 92, 0.14)', tint: 'rgba(210, 222, 218, 0.34)' }
      : { accent: '#6fb39c', glow: 'rgba(92, 148, 128, 0.20)', tint: 'rgba(18, 30, 28, 0.42)' };
  }
  const base = themeMode === 'light' ? ATMOSPHERE_PRESET_META[preset].lightTheme : ATMOSPHERE_PRESET_META[preset].darkTheme;
  if (opts?.inCombat) {
    return themeMode === 'light'
      ? { accent: '#b91c1c', glow: 'rgba(185, 28, 28, 0.15)', tint: base.tint }
      : { accent: '#f87171', glow: 'rgba(220, 38, 38, 0.22)', tint: 'rgba(42, 14, 16, 0.28)' };
  }
  if (opts?.lowSanity) {
    return themeMode === 'light'
      ? { accent: base.accent, glow: 'rgba(147, 51, 234, 0.14)', tint: 'rgba(88, 28, 135, 0.08)' }
      : { accent: base.accent, glow: 'rgba(192, 132, 252, 0.22)', tint: 'rgba(38, 16, 48, 0.30)' };
  }
  return base;
}

export type MotionQuality = 'cinema' | 'balanced' | 'static';

export interface MotionQualityMeta {
  id: MotionQuality;
  label: string;
  shortLabel: string;
  description: string;
}

export const MOTION_QUALITY_META: Record<MotionQuality, MotionQualityMeta> = {
  cinema: {
    id: 'cinema',
    label: '电影完整',
    shortLabel: '电影',
    description: '微呼吸 + Canvas 氛围粒子 + 状态光晕 + 桌面 2.5D 轻视差'
  },
  balanced: {
    id: 'balanced',
    label: '轻盈均衡',
    shortLabel: '均衡',
    description: '低粒子密度 + 禁用视差 + 轻量过渡（移动端默认推荐）'
  },
  static: {
    id: 'static',
    label: '纯静态省电',
    shortLabel: '静景',
    description: '彻底关闭 Canvas 循环与位移动画，仅保留静态底图与主题色调'
  }
};

export const MOTION_STORAGE_KEYS = {
  quality: 'tavern_motion_quality',
  overrideReduced: 'tavern_motion_user_override',
  legacyEnabled: 'tavern_epic_bg_enabled'
} as const;

export interface MotionPrefStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function resolveEffectiveMotionQuality(input: {
  storedQuality?: string | null;
  userOverrideReduced?: boolean;
  legacyEnabled?: string | null;
  prefersReducedMotion: boolean;
  isNarrowViewport: boolean;
}): MotionQuality {
  if (input.prefersReducedMotion && !input.userOverrideReduced) {
    return 'static';
  }
  if (input.storedQuality === 'cinema' || input.storedQuality === 'balanced' || input.storedQuality === 'static') {
    return input.storedQuality;
  }
  if (input.legacyEnabled === '0' || input.legacyEnabled === 'false') {
    return 'static';
  }
  return input.isNarrowViewport ? 'balanced' : 'cinema';
}

export function readMotionQualityPreference(
  storage: MotionPrefStorage,
  env: { prefersReducedMotion: boolean; isNarrowViewport: boolean }
): { quality: MotionQuality; userOverrideReduced: boolean } {
  const userOverrideReduced = storage.getItem(MOTION_STORAGE_KEYS.overrideReduced) === '1';
  const quality = resolveEffectiveMotionQuality({
    storedQuality: storage.getItem(MOTION_STORAGE_KEYS.quality),
    userOverrideReduced,
    legacyEnabled: storage.getItem(MOTION_STORAGE_KEYS.legacyEnabled),
    prefersReducedMotion: env.prefersReducedMotion,
    isNarrowViewport: env.isNarrowViewport
  });
  return { quality, userOverrideReduced };
}

export function writeMotionQualityPreference(
  storage: MotionPrefStorage,
  quality: MotionQuality,
  prefersReducedMotion: boolean
): void {
  storage.setItem(MOTION_STORAGE_KEYS.quality, quality);
  storage.setItem(MOTION_STORAGE_KEYS.legacyEnabled, quality === 'static' ? '0' : '1');
  if (quality === 'static') {
    storage.setItem(MOTION_STORAGE_KEYS.overrideReduced, '0');
  } else if (prefersReducedMotion) {
    storage.setItem(MOTION_STORAGE_KEYS.overrideReduced, '1');
  }
}

export interface MotionCapabilities {
  quality: MotionQuality;
  canvasEnabled: boolean;
  kenBurnsEnabled: boolean;
  parallaxEnabled: boolean;
  stateFiltersEnabled: boolean;
  transitionsEnabled: boolean;
  maxParticles: number;
  maxDpr: number;
  maxParallaxPx: number;
}

export function getMotionCapabilities(
  quality: MotionQuality,
  isNarrowViewport: boolean,
  isCoarsePointer: boolean
): MotionCapabilities {
  if (quality === 'static') {
    return {
      quality,
      canvasEnabled: false,
      kenBurnsEnabled: false,
      parallaxEnabled: false,
      stateFiltersEnabled: false,
      transitionsEnabled: false,
      maxParticles: 0,
      maxDpr: 1,
      maxParallaxPx: 0
    };
  }
  if (quality === 'balanced') {
    return {
      quality,
      canvasEnabled: true,
      kenBurnsEnabled: false,
      parallaxEnabled: false,
      stateFiltersEnabled: true,
      transitionsEnabled: true,
      maxParticles: isNarrowViewport ? 12 : 20,
      maxDpr: 1.25,
      maxParallaxPx: 0
    };
  }
  return {
    quality,
    canvasEnabled: true,
    kenBurnsEnabled: true,
    parallaxEnabled: !isNarrowViewport && !isCoarsePointer,
    stateFiltersEnabled: true,
    transitionsEnabled: true,
    maxParticles: isNarrowViewport ? 20 : 40,
    maxDpr: isNarrowViewport ? 1.25 : 1.5,
    maxParallaxPx: 7
  };
}

export interface VisibilityLoopController {
  start: () => void;
  pause: () => void;
  syncVisibility: () => void;
  isRunning: () => boolean;
  dispose: () => void;
}

/**
 * Shared visibility-aware rAF loop controller guaranteeing:
 * - Zero duplicate loops when visibility events fire back-to-back
 * - Immediate cancellation when hidden/locked
 * - Clean disposal cancelling pending handles and refusing post-unmount frames
 */
export function createVisibilityAwareLoop(opts: {
  onFrame: (now: number, step: number) => void;
  isHidden: () => boolean;
  requestFrame: (cb: (now: number) => void) => number;
  cancelFrame: (id: number) => void;
  targetFps?: number;
  getNow?: () => number;
}): VisibilityLoopController {
  const fps = Math.max(10, Math.min(60, opts.targetFps ?? 30));
  const minIntervalMs = 1000 / fps - 1;
  const getNow = opts.getNow ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));

  let rafId = 0;
  let lastFrame = 0;
  let disposed = false;

  const cancelPending = () => {
    if (rafId !== 0) {
      opts.cancelFrame(rafId);
      rafId = 0;
    }
  };

  const tick = (now: number) => {
    rafId = 0;
    if (disposed || opts.isHidden()) return;
    if (lastFrame === 0) {
      lastFrame = now;
      opts.onFrame(now, 1);
    } else {
      const elapsed = now - lastFrame;
      if (elapsed >= minIntervalMs) {
        const step = Math.min(3, Math.max(0.25, elapsed * 0.06));
        lastFrame = now;
        opts.onFrame(now, step);
      }
    }
    if (!disposed && !opts.isHidden()) {
      rafId = opts.requestFrame(tick);
    }
  };

  const start = () => {
    if (disposed || opts.isHidden()) return;
    cancelPending();
    lastFrame = 0;
    rafId = opts.requestFrame(tick);
  };

  const pause = () => {
    cancelPending();
  };

  const syncVisibility = () => {
    if (disposed) {
      cancelPending();
      return;
    }
    if (opts.isHidden()) {
      cancelPending();
    } else {
      start();
    }
  };

  const dispose = () => {
    disposed = true;
    cancelPending();
  };

  return {
    start,
    pause,
    syncVisibility,
    isRunning: () => !disposed && rafId !== 0,
    dispose
  };
}
