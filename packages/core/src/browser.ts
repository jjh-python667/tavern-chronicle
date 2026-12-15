export { GEAR_CATALOG, gearEffectLabel, isMedicalEffect } from './gear-catalog.js';
export * from './bestiary.js';
export * from './recap.js';
export * from './play-modes.js';
export * from './destiny-deck.js';
export * from './templates.js';
export * from './diagnostics.js';
export * from './oracle-sparks.js';
export {
  DEDUCTION_DIFFICULTY_LIST,
  DEDUCTION_DIFFICULTY_MAP,
  DIRECTOR_TIER_LABELS,
  getDeductionDifficultyMeta
} from './director.js';
export {
  computeActiveContradictions,
  computePunchCardConflicts,
  isCurrentLocationSensorOffline,
  resolveActiveLoopSliceId
} from './meta-narrative.js';
export {
  ATMOSPHERE_PRESET_IDS,
  ATMOSPHERE_PRESET_META,
  MOTION_QUALITY_META,
  MOTION_STORAGE_KEYS,
  createVisibilityAwareLoop,
  getMotionCapabilities,
  isAtmospherePresetId,
  readMotionQualityPreference,
  resolveAtmospherePreset,
  resolveEffectiveMotionQuality,
  resolveSceneThemeTokens,
  writeMotionQualityPreference,
  type AtmospherePresetId,
  type AtmospherePresetMeta,
  type MotionCapabilities,
  type MotionPrefStorage,
  type MotionQuality,
  type MotionQualityMeta,
  type SceneThemeTokens,
  type VisibilityLoopController
} from './atmosphere.js';
